// stage-lint: reads a stage page's source and reports, as information only, three faults that first films
// share (and which hand-off helper it calls, with the source of its p): stagger steps that are all the same, a cross-fade whose two opacities add to more than 1, and one blur
// value over every layer. Pure Node, no browser. It gates nothing: the exit code is 0 for any page it could open.
//
//   node stage-lint.mjs <stage/index.html | the stage folder> [--json]
//
// It reads the conventions the stage recipes use (stage-recipes/*/recipe.md) and says "not readable" for a page
// written another way:
//   stagger    a numeric array named *delay*, *start*, *stagger* or *offset* with 4+ entries; stagger(i, each, { count })
//              with a literal count; `const delay = <arithmetic in i>`
//   crossfade  two neighbouring `X.style.opacity = <arithmetic in one variable>` (or setAttribute("opacity", ...))
//              lines, one rising and one falling with that variable, evaluated across 0..1 with the kit's eases
//   handoff    a call of orderReveal, blockCut or seamSplit (stage-kit.js): the helper and where its p comes from. It is "ok"
//              when that expression reads the clock t (inline, or the const it names), "check" when it does not or cannot be
//              read: a p that changes between two captures of one frame fails the determinism replay (exit 18)
//   tune       the page's live-tuning block (window.litTune, references/stage.md, Tune): how many groups and params
//              tune.mjs would show ("check" for a block with no param). A page without a block gets no finding; the CLI says so
//              on a line of its own (result.tune is null), so older pages and the recipes read as before
//   blur       blur(<n>px) literals in CSS and strings (a selector list or a loop counts as several layers),
//              blur(${...}px) as computed per layer, and createDof() with the fstop passed to its render
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

await import("../stage/stage-kit.js");
const KIT = globalThis.LitStage;
export const FADE_SUM_LIMIT = 1.05;

// ---- a small arithmetic evaluator: numbers, one variable, + - * /, parentheses and a whitelist of functions ----
const FUNCS = {
  "Math.min": Math.min, "Math.max": Math.max, "Math.abs": Math.abs, "Math.pow": Math.pow, "Math.sqrt": Math.sqrt,
  "Math.sin": Math.sin, "Math.cos": Math.cos, String: (x) => x, Number: (x) => x,
  clamp: KIT.clamp, smoothstep: KIT.smoothstep, lerp: KIT.lerp, stagger: KIT.stagger,
};
const funcOf = (name) => FUNCS[name] ?? KIT.ease[/^(?:LitStage\.)?ease\.(\w+)$/u.exec(name)?.[1]];
const TOKEN = /\s*(\d*\.?\d+(?:e[-+]?\d+)?|[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*|[-+*/(),])/iuy;

/** Compile one expression: { vars: Set, run(env) }, or null when it uses anything outside the whitelist. */
export function compile(source) {
  const text = String(source).trim().replace(/\.toFixed\(\d*\)\s*$/u, "").replace(/^`\$\{([\s\S]*)\}`$/u, "$1");
  const tokens = [];
  for (let pos = 0; ;) {
    TOKEN.lastIndex = pos;
    const m = TOKEN.exec(text);
    if (!m) { if (text.slice(pos).trim()) return null; break; }
    tokens.push(m[1]);
    pos = TOKEN.lastIndex;
  }
  if (!tokens.length) return null;
  const vars = new Set();
  let i = 0;
  const peek = () => tokens[i];
  const take = (t) => (tokens[i] === t ? (i++, true) : false);
  const primary = () => {
    const tok = tokens[i++];
    if (tok === undefined) throw new Error("end");
    if (/^[\d.]/u.test(tok)) return () => Number(tok);
    if (tok === "(") { const e = sum(); if (!take(")")) throw new Error(")"); return e; }
    if (tok === "-") { const e = primary(); return (env) => -e(env); }
    if (!/^[A-Za-z_$]/u.test(tok)) throw new Error(tok);
    if (take("(")) {
      const fn = funcOf(tok);
      if (typeof fn !== "function") throw new Error(tok);
      const args = [];
      if (!take(")")) {
        do args.push(sum()); while (take(","));
        if (!take(")")) throw new Error(")");
      }
      return (env) => fn(...args.map((a) => a(env)));
    }
    if (tok === "Math.PI") return () => Math.PI;
    vars.add(tok);
    return (env) => env[tok];
  };
  const product = () => { let l = primary(); while (peek() === "*" || peek() === "/") { const op = tokens[i++]; const r = primary(); const a = l; l = op === "*" ? (e) => a(e) * r(e) : (e) => a(e) / r(e); } return l; };
  const sum = () => { let l = product(); while (peek() === "+" || peek() === "-") { const op = tokens[i++]; const r = product(); const a = l; l = op === "+" ? (e) => a(e) + r(e) : (e) => a(e) - r(e); } return l; };
  try {
    const run = sum();
    return i === tokens.length ? { vars, run } : null;
  } catch {
    return null;
  }
}

// ---- source reading ----
const blank = (s) => s.replace(/[^\n]/gu, " ");
const stripComments = (src) => src.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//gu, blank).replace(/(^|[\s;{}])\/\/[^\n]*/gu, (m, a) => a + blank(m.slice(a.length)));
const lineOf = (src, index) => src.slice(0, index).split("\n").length;
const fmt = (n) => (Math.round(n * 1000) / 1000).toString();
const finding = (rule, status, detail, line) => ({ rule, status, detail, ...(line ? { line } : {}) });

function stagger(src) {
  const out = [];
  for (const m of src.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*\[([^[\]]*)\]/gu)) {
    if (!/delay|start|stagger|offset/iu.test(m[1])) continue;
    const values = m[2].split(",").map((v) => v.trim()).filter(Boolean).map(Number);
    if (values.length < 4 || !values.every(Number.isFinite)) continue;
    const sorted = [...values].sort((x, y) => x - y);
    const steps = sorted.slice(1).map((v, k) => v - sorted[k]);
    const same = steps.every((s) => Math.abs(s - steps[0]) < 1e-6);
    const lo = Math.min(...steps);
    const hi = Math.max(...steps);
    out.push(same
      ? finding("stagger", "fault", `${m[1]}: ${values.length} elements at identical steps of ${fmt(steps[0])} s`, lineOf(src, m.index))
      : finding("stagger", "ok", `${m[1]}: ${values.length} elements, steps ${fmt(lo)} to ${fmt(hi)} s (largest is ${fmt(hi / Math.max(lo, 1e-9))}x the smallest)`, lineOf(src, m.index)));
  }
  for (const m of src.matchAll(/\bstagger\(\s*[\w$.]+\s*,\s*(\d*\.?\d+)\s*(?:,\s*\{([^}]*)\})?\s*\)/gu)) {
    const count = Number(/count\s*:\s*(\d+)/u.exec(m[2] ?? "")?.[1]);
    out.push(count >= 4
      ? finding("stagger", "fault", `stagger(i, ${m[1]}, { count: ${count} }) gives ${count} elements identical steps of ${m[1]} s`, lineOf(src, m.index))
      : finding("stagger", "check", `stagger(i, ${m[1]}) steps by ${m[1]} s for every element; shape the delays with an ease or a hand-set array if there are 4 or more (count not readable)`, lineOf(src, m.index)));
  }
  for (const m of src.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$]*(?:delay|start|offset)[A-Za-z_$]*)\s*=\s*([^;\n]+)/giu)) {
    if (/stagger\(/u.test(m[2])) continue;
    const f = compile(m[2]);
    if (!f || f.vars.size !== 1) continue;
    const [v] = f.vars;
    const at = (x) => f.run({ [v]: x });
    const steps = [at(1) - at(0), at(2) - at(1), at(3) - at(2)];
    if (steps.every((s) => Math.abs(s - steps[0]) < 1e-6 && Math.abs(s) > 1e-6)) out.push(finding("stagger", "check", `${m[1]} is linear in ${v}: every element steps by ${fmt(Math.abs(steps[0]))} s (count not readable)`, lineOf(src, m.index)));
  }
  return out.length ? out : [finding("stagger", "not readable", "no delay or start array, stagger() call or delay expression found")];
}

// The p argument of each hand-off helper call (orderReveal(el, p, ...), blockCut(out, inc, p, ...), seamSplit(out, inc, p, ...)).
const HANDOFF_P = { orderReveal: 1, blockCut: 2, seamSplit: 2 };
function topLevelArgs(src, open) {
  const args = [];
  let depth = 0, start = open + 1;
  for (let i = open; i < src.length; i++) {
    const ch = src[i];
    if ("([{".includes(ch)) depth++;
    else if (")]}".includes(ch)) { depth--; if (depth === 0) { args.push(src.slice(start, i).trim()); break; } } else if (ch === "," && depth === 1) { args.push(src.slice(start, i).trim()); start = i + 1; }
  }
  return args;
}
function handoff(src) {
  const out = [];
  for (const m of src.matchAll(/(?<![\w$.])(?:LitStage\.)?(orderReveal|blockCut|seamSplit)\s*\(/gu)) {
    if (/\bfunction\s+$/u.test(src.slice(Math.max(0, m.index - 12), m.index))) continue;
    const arg = topLevelArgs(src, m.index + m[0].length - 1)[HANDOFF_P[m[1]]];
    if (arg === undefined) { out.push(finding("handoff", "check", `${m[1]}: no p argument found in the call`, lineOf(src, m.index))); continue; }
    const named = /^[A-Za-z_$][\w$]*$/u.test(arg) ? new RegExp(`\\b(?:const|let|var)\\s+${arg.replace(/\$/gu, "\\$")}\\s*=\\s*([^;\\n]+)`, "u").exec(src) : null;
    const expr = named ? named[1].trim() : arg;
    out.push(/\bt\b/u.test(expr)
      ? finding("handoff", "ok", `${m[1]} p from ${expr}`, lineOf(src, m.index))
      : finding("handoff", "check", `${m[1]} p is ${expr}, not driven by t: the same frame must give the same p, so draw it from the clock (at(t, ...))`, lineOf(src, m.index)));
  }
  return out;
}

function crossfade(src) {
  const writes = [];
  for (const m of src.matchAll(/([A-Za-z_$][\w$.[\]]*)\.style\.opacity\s*=\s*([^;\n]+)/gu)) writes.push({ at: m.index, target: m[1], expr: m[2] });
  for (const m of src.matchAll(/([A-Za-z_$][\w$.[\]]*)\.setAttribute\(\s*["']opacity["']\s*,\s*([^;\n]+?)\)\s*(?=;|\n|<|$)/gu)) writes.push({ at: m.index, target: m[1], expr: m[2] });
  writes.sort((a, b) => a.at - b.at);
  const out = [];
  let unread = 0;
  for (let k = 1; k < writes.length; k++) {
    const a = writes[k - 1];
    const b = writes[k];
    if (a.target === b.target || lineOf(src, b.at) - lineOf(src, a.at) > 3) continue;
    const fa = compile(a.expr);
    const fb = compile(b.expr);
    if (!fa || !fb) { unread++; continue; }
    if (fa.vars.size !== 1 || fb.vars.size !== 1 || [...fa.vars][0] !== [...fb.vars][0] || [...fa.vars][0] === "t") continue;
    const v = [...fa.vars][0];
    const [a0, a1, b0, b1] = [fa.run({ [v]: 0 }), fa.run({ [v]: 1 }), fb.run({ [v]: 0 }), fb.run({ [v]: 1 })];
    if (!((a0 > a1 && b0 < b1) || (a0 < a1 && b0 > b1))) continue;
    const sums = Array.from({ length: 101 }, (_, n) => fa.run({ [v]: n / 100 }) + fb.run({ [v]: n / 100 }));
    const mid = sums[50];
    const where = `${a.target} / ${b.target}`;
    out.push(mid > FADE_SUM_LIMIT
      ? finding("crossfade", "fault", `${where}: opacities add to ${fmt(mid)} at the midpoint (limit ${FADE_SUM_LIMIT}), most ${fmt(Math.max(...sums))}`, lineOf(src, a.at))
      : finding("crossfade", "ok", `${where}: opacities add to ${fmt(mid)} at the midpoint, most ${fmt(Math.max(...sums))}, least ${fmt(Math.min(...sums))}`, lineOf(src, a.at)));
  }
  if (out.length) return out;
  return [finding("crossfade", "not readable", unread ? `${unread} neighbouring opacity lines use arithmetic outside the readable set` : "no pair of neighbouring X.style.opacity lines driven by one variable found")];
}

function blur(src) {
  const out = [];
  if (/\bcreateDof\(/u.test(src)) {
    const render = /\.render\(\s*[\w$]+\s*,\s*[\w$]+\s*,\s*\{([^}]*)\}/u.exec(src);
    const arg = /fstop\s*(?::\s*([\w$.]+))?\s*(?:,|$)/u.exec(render?.[1] ?? "");
    const named = arg?.[1] && arg[1] !== "fstop" ? new RegExp(`\\b(?:const|let|var)\\s+${arg[1].replace(/\$/gu, "\\$")}\\s*=\\s*(\\d*\\.?\\d+)`, "u").exec(src)?.[1] : null;
    const f = Number(/^\d*\.?\d+$/u.test(arg?.[1] ?? "") ? arg[1] : named);
    if (!arg) out.push(finding("blur", "check", "createDof is used but no fstop reaches its render, so the frame draws sharp"));
    else if (Number.isFinite(f)) out.push(f >= 16 ? finding("blur", "check", `createDof at f/${f}: the lens is stopped down, so little blurs`) : finding("blur", "ok", `createDof at f/${f}: thin-lens blur per pixel, growing with distance from the focal plane`));
    else out.push(finding("blur", "ok", "createDof with a computed fstop: thin-lens blur per pixel, growing with distance from the focal plane"));
    return out;
  }
  const found = [];
  for (const m of src.matchAll(/blur\(/gu)) {
    const rest = src.slice(m.index + 5);
    const arg = rest.slice(0, rest.indexOf(")"));
    const lit = /^\s*(\d*\.?\d+)\s*px\s*$/u.exec(arg);
    const before = src.slice(Math.max(0, m.index - 200), m.index);
    const sel = /([^{}]+)\{[^{}]*$/u.exec(before)?.[1]?.trim();
    const loop = /(?:\.forEach|\.map|\bfor)\s*\(/u.test(before.split("\n").slice(-3).join("\n"));
    found.push({ line: lineOf(src, m.index), value: lit ? Number(lit[1]) : null, layers: sel && !/[();=]/u.test(sel) ? sel.split(",").length : loop ? 2 : 1 });
  }
  for (const m of src.matchAll(/stdDeviation["']?\s*[=:,]\s*["']?(\d*\.?\d+)/gu)) found.push({ line: lineOf(src, m.index), value: Number(m[1]), layers: 1 });
  if (!found.length) return [finding("blur", "not readable", "no blur() or feGaussianBlur found")];
  const computed = found.filter((f) => f.value === null);
  const values = found.filter((f) => f.value !== null);
  const distinct = [...new Set(values.map((f) => f.value))];
  const layers = values.reduce((s, f) => s + f.layers, 0);
  if (computed.length) return [finding("blur", "ok", `${computed.length} blur value(s) computed per layer, ${values.length} literal`, computed[0].line)];
  if (distinct.length === 1 && layers >= 2) return [finding("blur", "fault", `one blur value (${distinct[0]}px) on ${layers} layers`, values[0].line)];
  if (distinct.length === 1) return [finding("blur", "check", `one blur(${distinct[0]}px) and no per-layer value: a flat blur over everything is not a depth of field`, values[0].line)];
  return [finding("blur", "ok", `${distinct.length} different blur values (${distinct.map((v) => `${v}px`).join(", ")})`, values[0].line)];
}

/** The live-tuning block: groups and params of the `const TUNE = [...]` the page hands to window.litTune. */
function tune(src) {
  if (!/\bwindow\.litTune\s*=/u.test(src)) return [];
  const start = /\b(?:const|let|var)\s+TUNE\s*=\s*\[/u.exec(src);
  if (!start) return [finding("tune", "ok", "window.litTune is set; its groups are not in a `const TUNE = [...]` the lint can read", lineOf(src, src.search(/\bwindow\.litTune\s*=/u)))];
  let depth = 0;
  let end = src.length;
  for (let i = start.index + start[0].length - 1; i < src.length; i++) {
    if (src[i] === "[") depth++;
    else if (src[i] === "]" && --depth === 0) { end = i; break; }
  }
  const block = src.slice(start.index, end);
  const params = (block.match(/\bkey\s*:\s*["']/gu) ?? []).length;
  const groups = (block.match(/\bname\s*:\s*["']/gu) ?? []).length;
  return [params
    ? finding("tune", "ok", `${params} live control(s) in ${groups} group(s)`, lineOf(src, start.index))
    : finding("tune", "check", "window.litTune is set but TUNE lists no param: the panel would be empty", lineOf(src, start.index))];
}

/** Lint a page's source text. Returns { readable, findings: [{ rule, status: ok | check | fault | not readable, detail, line? }] }. */
export function lintStage(source) {
  const src = stripComments(String(source));
  const scripts = [...src.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/giu)];
  const readable = scripts.some((m) => m[1].trim().length > 0) || /<style/iu.test(src);
  const findings = readable ? [...stagger(src), ...crossfade(src), ...blur(src), ...handoff(src), ...tune(src)] : [finding("all", "not readable", "no inline script or style: the page keeps its code somewhere the lint does not read")];
  return { readable, findings, tune: readable && /\bwindow\.litTune\s*=/u.test(src) ? findings.find((f) => f.rule === "tune") : null };
}

/** The page's own source plus the local scripts it names (a /lit/ route or an absolute URL is the renderer's, not read). */
export function readPage(file) {
  const page = statSync(file).isDirectory() ? path.join(file, existsSync(path.join(file, "stage")) ? "stage" : "", "index.html") : file;
  let text = readFileSync(page, "utf8");
  for (const m of text.matchAll(/<script[^>]*\bsrc=["']([^"']+)["'][^>]*>/giu)) {
    const target = path.join(path.dirname(page), m[1]);
    if (!/^(?:\/|[a-z]+:)/iu.test(m[1]) && existsSync(target)) text += `\n<script>\n${readFileSync(target, "utf8")}\n</script>`;
  }
  return { page, text };
}

export function formatReport(page, { findings, readable, tune }) {
  const lines = findings.map((f) => `  ${f.rule.padEnd(10)} ${f.status.padEnd(12)} ${f.detail}${f.line ? ` (line ${f.line})` : ""}`);
  if (readable && !tune) lines.push(`  ${"tune".padEnd(10)} ${"none".padEnd(12)} no window.litTune block: tune.mjs would show no live controls for this page (references/stage.md, Tune)`);
  return [`stage-lint: ${page} (information only; it gates nothing)`, ...lines].join("\n");
}

if (process.argv[1] && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(path.resolve(process.argv[1]))) {
  const [target, ...flags] = process.argv.slice(2);
  if (!target || !existsSync(target)) {
    process.stderr.write(`usage: node ${path.relative(process.cwd(), fileURLToPath(import.meta.url))} <stage/index.html | stage folder> [--json]\n`);
    process.exit(2);
  }
  const { page, text } = readPage(target);
  const result = lintStage(text);
  process.stdout.write(flags.includes("--json") ? `${JSON.stringify({ page, ...result }, null, 2)}\n` : `${formatReport(page, result)}\n`);
}
