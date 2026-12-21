#!/usr/bin/env node
// Freeze a tuned live agentvfx page: the chosen values become plain constants and the control panel is gone.
//
//   node freeze.mjs <work-dir> --values values.json --out <final-dir> [--template lattice] [--json]
//   node freeze.mjs check <dir>                 the same delivery check as `check-panel.mjs <dir> --final`
//
// The work dir is the folder you tuned in (demo.html, agentvfx.js, templates.js, live-panel.js, live-controls.js). Its page
// marks what the panel owns, so a program can take it out:
//
//   const TUNED = /* live-controls:values */ {} /* live-controls:values-end */;
//   const fx = await AgentVfx.mount(canvas, { templates, template: "lattice", preset: "cobalt-fine", params: TUNED });
//   /* live-controls:start */
//   import { mountPanel } from "./live-panel.js";
//   mountPanel(fx, { templates, template: "lattice", preset: "cobalt-fine", params: TUNED });
//   /* live-controls:end */
//
// (in HTML outside a script the markers are <!-- live-controls:start --> and <!-- live-controls:end -->).
// values.json is what the panel's Export gives: { "values": { key: value } }, or the values object alone. Freeze turns each
// panel value into the template param it sets, writes them between the values markers, removes every start..end block,
// leaves live-panel.js and live-controls.js out, and writes the result to a NEW folder; the work dir is never touched.
// A key the template has no control for is refused and named. The result is then checked; any trace of the panel left
// (a call outside the markers, a hand-added import) fails it and the folder is removed.
//
// Exit 0 done, 2 bad input (unknown keys, missing markers, folder already there), 5 a trace of the panel is left.
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { finalHits } from "./check-panel.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const TEXT = /\.(?:html?|m?js|css)$/iu;
const PANEL_FILE = /^live-(?:panel|controls)\.js$/u;
const VALUES = /(\/\*\s*live-controls:values\s*\*\/)[\s\S]*?(\/\*\s*live-controls:values-end\s*\*\/)/u;
const BLOCKS = [
  /[ \t]*\/\*\s*live-controls:start\s*\*\/[\s\S]*?\/\*\s*live-controls:end\s*\*\/[ \t]*\n?/gu,
  /[ \t]*<!--\s*live-controls:start\s*-->[\s\S]*?<!--\s*live-controls:end\s*-->[ \t]*\n?/gu,
];

class Refusal extends Error {}
const refuse = (message) => { throw new Refusal(message); };

/** Text of every file under dir, keyed by path relative to dir. */
function listFiles(dir, base = dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(f, base) : [path.relative(base, f)];
  });
}

/** The values object from a panel export or a bare values file. */
export function readValues(text) {
  let data;
  try { data = JSON.parse(text); } catch (error) { refuse(`the values file is not JSON: ${error.message}`); }
  const values = data && typeof data.values === "object" && data.values !== null && !Array.isArray(data.values) ? data.values : data;
  if (!values || typeof values !== "object" || Array.isArray(values)) refuse("the values file holds no object of key to value");
  return values;
}

/** The template and preset the page gave mountPanel; `--template` overrides the first. */
export function pageTemplate(texts) {
  const found = new Set();
  let preset = null;
  for (const text of texts) {
    for (const call of text.matchAll(/mountPanel\s*\(([^)]*)\)/gu)) {
      const t = /template\s*:\s*["']([^"']+)["']/u.exec(call[1]);
      if (t) found.add(t[1]);
      const p = /preset\s*:\s*["']([^"']+)["']/u.exec(call[1]);
      if (p) preset = p[1];
    }
  }
  return { templates: [...found], preset };
}

/** Panel values to the params `fx.set` and `mount` take, through the panel's own mapping. Refuses unknown keys. */
export async function paramsFor(values, { workDir, template, preset }) {
  // The panel's own mapping, loaded from a scratch copy marked as a module so Node has nothing to warn about.
  const scratch = mkdtempSync(path.join(tmpdir(), "agentvfx-freeze-"));
  let panel;
  try {
    writeFileSync(path.join(scratch, "package.json"), '{"type":"module"}\n');
    for (const f of ["live-panel.js", "live-controls.js"]) copyFileSync(path.join(here, f), path.join(scratch, f));
    panel = await import(pathToFileURL(path.join(scratch, "live-panel.js")).href);
  } finally { rmSync(scratch, { recursive: true, force: true }); }
  const source = readFileSync(path.join(workDir, "templates.js"), "utf8");
  let templates;
  try { templates = (await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`)).default; } catch (error) { refuse(`templates.js does not load: ${error.message}`); }
  const spec = templates?.[template];
  if (!spec) refuse(`templates.js has no template ${template}`);
  const { entries, initial } = panel.inputGroups(spec.fx, { preset });
  const unknown = Object.keys(values).filter((k) => !entries[k]);
  if (unknown.length) refuse(`the values file has keys that ${template} has no control for: ${unknown.join(", ")}`);
  const all = { ...initial, ...values };
  const params = {};
  for (const key of Object.keys(values)) Object.assign(params, panel.paramFor(entries[key], key, all));
  return params;
}

export async function freeze({ workDir, valuesFile, outDir, template }) {
  if (!existsSync(workDir) || !statSync(workDir).isDirectory()) refuse(`${workDir} is not a folder`);
  if (path.resolve(outDir) === path.resolve(workDir) || path.resolve(outDir).startsWith(path.resolve(workDir) + path.sep)) refuse("--out must be a new folder outside the work dir; freezing never edits in place");
  if (existsSync(outDir) && readdirSync(outDir).length) refuse(`${outDir} already holds files; give a new folder`);
  const values = readValues(readFileSync(valuesFile, "utf8"));
  const files = listFiles(workDir);
  const texts = new Map(files.filter((f) => TEXT.test(f) && !PANEL_FILE.test(path.basename(f))).map((f) => [f, readFileSync(path.join(workDir, f), "utf8")]));
  const found = pageTemplate([...texts.values()]);
  const name = template ?? found.templates[0];
  if (found.templates.length > 1 && !template) refuse(`the page mounts the panel for more than one template (${found.templates.join(", ")}); pass --template`);
  if (!name) refuse("no mountPanel( call with a template was found between the live-controls markers; pass --template");
  const params = await paramsFor(values, { workDir, template: name, preset: found.preset });
  let marked = 0;
  const written = [];
  for (const [file, text] of texts) {
    let next = text;
    if (VALUES.test(next)) { marked += 1; next = next.replace(VALUES, (_, a, b) => `${a} ${JSON.stringify(params)} ${b}`); }
    for (const re of BLOCKS) next = next.replace(re, "");
    if (/live-controls:(?:start|end)/u.test(next)) refuse(`${file} has a live-controls:start without its :end (or the reverse)`);
    if (next !== text) written.push(file);
    texts.set(file, next);
  }
  if (!marked) refuse("no /* live-controls:values */ ... /* live-controls:values-end */ marker found in the page; add the TUNED constant first");
  mkdirSync(outDir, { recursive: true });
  for (const file of files) {
    if (PANEL_FILE.test(path.basename(file))) continue;
    const to = path.join(outDir, file);
    mkdirSync(path.dirname(to), { recursive: true });
    if (texts.has(file)) writeFileSync(to, texts.get(file));
    else cpSync(path.join(workDir, file), to);
  }
  const hits = finalHits(outDir);
  if (hits.length) {
    rmSync(outDir, { recursive: true, force: true });
    return { ok: false, hits, template: name, params };
  }
  return { ok: true, hits, template: name, params, changed: written, outDir };
}

async function main(argv) {
  const args = argv.slice(2);
  if (args[0] === "check") {
    const dir = args[1];
    if (!dir || !existsSync(dir)) { process.stderr.write("usage: node freeze.mjs check <dir>\n"); return 2; }
    const hits = finalHits(dir);
    process.stdout.write(hits.length ? `${hits.map((h) => `FAIL ${h.file}${h.line ? `:${h.line}` : ""}: ${h.trace}`).join("\n")}\nFAIL ${dir}: ${hits.length} trace(s) of the live panel; this folder is not a deliverable\n` : `PASS ${dir}: no trace of the live panel\n`);
    return hits.length ? 5 : 0;
  }
  const value = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };
  const workDir = args.find((a, i) => !a.startsWith("--") && !["--values", "--out", "--template"].includes(args[i - 1]));
  const [valuesFile, outDir] = [value("--values"), value("--out")];
  if (!workDir || !valuesFile || !outDir || !existsSync(valuesFile)) {
    process.stderr.write("usage: node freeze.mjs <work-dir> --values values.json --out <final-dir> [--template name] [--json]\n       node freeze.mjs check <dir>\n");
    return 2;
  }
  try {
    const result = await freeze({ workDir, valuesFile, outDir, template: value("--template") });
    if (!result.ok) {
      process.stdout.write(`${result.hits.map((h) => `FAIL ${h.file}${h.line ? `:${h.line}` : ""}: ${h.trace}`).join("\n")}\nFAIL freeze: the panel is still referenced outside the live-controls markers; ${outDir} was not kept\n`);
      return 5;
    }
    process.stdout.write(args.includes("--json") ? `${JSON.stringify({ out: outDir, template: result.template, params: result.params, changed: result.changed })}\n`
      : `PASS froze ${Object.keys(result.params).length} param(s) of ${result.template} into ${outDir} (${result.changed.join(", ") || "no page changed"}); no trace of the live panel\n`);
    return 0;
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    process.stderr.write(`freeze: ${error.message}\n`);
    return 2;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv);
