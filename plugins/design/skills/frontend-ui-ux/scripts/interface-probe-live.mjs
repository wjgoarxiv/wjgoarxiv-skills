// Live-controls check for the interface probe. A work copy ships a live control panel by default
// (references/live-controls.md); this module fails a page without one unless the brief opted out.
// A final deliverable is the opposite: with --final the panel must be gone (LC-002), see freeze-controls.mjs.
//
//   staticLiveControls(files)  source check: the page creates the panel with at least one group
//   readLiveControls()         runs inside the page: reads window.__liveControls and the panel root
//   liveFinding(...)           the one finding shape (rule LC-001, HIGH, measured)
//   scanFinal(files, root)     final check: every trace of the panel left in the files
//   decideFinalControls(...)   the --final result (rule LC-002, HIGH, measured)
//
// The rule lives here, not in interface-probe-rules.mjs, so the shared rule table and the static
// fallback stay as they were; interface-probe.mjs merges LIVE_RULE where it prints fixes.
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, realpathSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

export const LIVE_RULE = Object.freeze({
  id: "LC-001",
  title: "No live control panel",
  severity: "HIGH",
  tier: "measured",
  threshold: { minParams: 1, presets: true, compare: true, hiddenWithControlsOff: true },
  fix: "Copy kit/live-controls.js beside the page and call createControls({ storageKey, groups, onChange }) with the major parameters, or record the opt-out with --no-live-controls when the brief says no controls.",
});

// The module itself (and any copy of it) only defines createControls; it is not a page that uses it.
const MODULE_FILE = /^live-controls(\.min)?\.m?js$/u;
const CALL = /(?<!function\s+)(?:\bLiveControls\s*\.\s*createControls|(?<![\w$.])createControls)\s*\(/gu;
// At least one group: an inline array that opens an object, or a named value (groups: spec, groups).
const GROUPS = /\bgroups\s*(?::\s*(?:\[\s*\{|[A-Za-z_$][\w$.]*)|[,}])/u;
const OPT_OUT_META = /<meta\s+[^>]*name\s*=\s*["']live-controls["'][^>]*content\s*=\s*["'](?:off|none|0|false)["']|<meta\s+[^>]*content\s*=\s*["'](?:off|none|0|false)["'][^>]*name\s*=\s*["']live-controls["']/iu;

const lineOf = (text, index) => text.slice(0, index).split("\n").length;

// files: absolute source paths (the page and its scripts). Returns { optOut, found, at, problem }.
export function staticLiveControls(files, root = "") {
  let optOut = null;
  let weak = null;
  for (const file of files) {
    if (MODULE_FILE.test(basename(file))) continue;
    let text;
    try { text = readFileSync(file, "utf8"); } catch { continue; }
    if (OPT_OUT_META.test(text)) optOut = optOut ?? (root ? relative(root, file) : file);
    for (const match of text.matchAll(CALL)) {
      const where = `${root ? relative(root, file) : file}:${lineOf(text, match.index)}`;
      // The call's argument is the next few hundred characters; groups must appear inside it.
      if (GROUPS.test(text.slice(match.index, match.index + 6000))) return { optOut, found: true, at: where, problem: null };
      weak = weak ?? where;
    }
  }
  if (weak) return { optOut, found: false, at: weak, problem: "createControls( is called without a group" };
  return { optOut, found: false, at: null, problem: "no createControls( call in the page source" };
}

// Evaluated in the page (the probe stringifies it, so it must be self-contained).
export function readLiveControls() {
  const state = window.__liveControls;
  const root = document.querySelector("[data-live-controls]");
  const box = root ? root.getBoundingClientRect() : null;
  const style = root ? getComputedStyle(root) : null;
  const visible = Boolean(root && box.width > 0 && box.height > 0 && style.display !== "none" && style.visibility !== "hidden");
  return {
    present: Boolean(state && typeof state === "object"),
    params: state && Number.isFinite(state.params) ? state.params : 0,
    groups: state && Array.isArray(state.groups) ? state.groups.slice(0, 12).map(String) : [],
    presets: Boolean(state && state.presets === true),
    compare: Boolean(state && state.compare === true),
    rootFound: Boolean(root),
    visible,
  };
}

// The URL the probe opens: the panel starts hidden so it never sits in a screenshot or a measurement.
export function withControlsOff(url) {
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("controls", "0");
    return parsed.href;
  } catch {
    return url;
  }
}

export function liveFinding({ selector, value, note }) {
  return {
    rule: LIVE_RULE.id,
    severity: LIVE_RULE.severity,
    tier: LIVE_RULE.tier,
    viewport: note ? "static" : "1440",
    selector,
    value,
    threshold: "a panel with at least one parameter, presets and before/after, hidden with ?controls=0",
    ...(note ? { note } : {}),
  };
}

// Judges the rendered read (readLiveControls output at 1440 opened with ?controls=0).
export function judgeRendered(read) {
  if (!read?.present) return liveFinding({ selector: "window.__liveControls", value: "not set: the page never created a live panel" });
  if (read.params < 1) return liveFinding({ selector: "window.__liveControls", value: `params ${read.params}` });
  if (!read.presets || !read.compare) return liveFinding({ selector: "window.__liveControls", value: `presets ${read.presets}, compare ${read.compare}` });
  if (read.visible) return liveFinding({ selector: "[data-live-controls]", value: "panel visible with ?controls=0, so it would sit in every screenshot" });
  return null;
}

// Combines the opt-out, the static source check and the rendered read into the probe's result:
// { status: "pass" | "opt-out" | "fail" | "not-verified", finding?, reason? }.
// A small fix (scope "fix") needs no panel: { status: "not-applicable" }.
export function decideLiveControls({ optOut, source, rendered, scope = "new" }) {
  if (scope === "fix") return { status: "not-applicable", reason: "fix" };
  const optedOut = optOut ?? source?.optOut ?? null;
  if (optedOut) return { status: "opt-out", reason: typeof optedOut === "string" && optedOut !== "flag" ? `meta in ${optedOut}` : "--no-live-controls" };
  if (source && !source.found) return { status: "fail", finding: liveFinding({ selector: source.at ?? "page source", value: source.problem, note: "static source check; not rendered" }) };
  if (rendered) {
    const finding = judgeRendered(rendered);
    return finding ? { status: "fail", finding } : { status: "pass", groups: rendered.groups, params: rendered.params };
  }
  if (source?.found) return { status: "not-verified", reason: `panel created at ${source.at}; no browser read of window.__liveControls` };
  return { status: "not-verified", reason: "no page source and no rendered read" };
}

// The files the static check reads: the project's source files plus the resolved page itself
// (a built dist/ page lives in a folder the source walk skips).
export function liveSourceFiles(target, listSourceFiles) {
  const files = new Set(target.sourceRoot && existsSync(target.sourceRoot) ? listSourceFiles(target.sourceRoot) : []);
  if (target.root && target.page) {
    const page = join(target.root, target.page);
    if (existsSync(page)) {
      files.add(page);
      // Scripts the page loads from beside it (a built bundle is skipped by the source walk).
      const text = readFileSync(page, "utf8");
      for (const m of text.matchAll(/<script[^>]*\ssrc\s*=\s*["']([^"':]+)["']/giu)) {
        const script = join(dirname(page), m[1].split(/[?#]/u)[0]);
        if (existsSync(script)) files.add(script);
      }
    }
  }
  return [...files].sort();
}

// ---- Final mode (--final): the delivered page carries no panel -------------------------------------
export const FINAL_RULE = Object.freeze({
  id: "LC-002",
  title: "Live control panel left in a final deliverable",
  severity: "HIGH",
  tier: "measured",
  fix: "Freeze the work copy: node scripts/freeze-controls.mjs <work-dir> --values values.json --out <final-dir>, then deliver that folder.",
});

// The traces freeze-controls.mjs removes; one hit per line and pattern, shared by the probe and the freeze check.
export const FINAL_PATTERNS = Object.freeze(["createControls(", "mountPanel(", "data-live-controls", "live-controls.js", "live-panel.js", "live-controls:start",
  "live-controls.mjs", "live-controls.min.js", "live-controls.min.mjs", "live-panel.mjs", "live-panel.min.js", "live-panel.min.mjs",
  // an import that leaves the extension to the build
  "/live-controls'", '/live-controls"', "/live-panel'", '/live-panel"']);
const SKIP_DIRS = new Set(["node_modules", ".git"]);

// Where a path really is, links followed. The part that does not exist yet is added as it is written.
export function realPlace(path) {
  const rest = [];
  let at = resolve(path);
  while (!existsSync(at)) { rest.unshift(basename(at)); at = dirname(at); }
  return join(realpathSync(at), ...rest);
}

// Every file under dir, sorted; skip is a list of absolute paths (a directory or a file) left out. A folder that
// cannot be opened is added to `closed` when a list is given, and is an error otherwise.
export function walkFiles(dir, skip = [], closed = null) {
  const out = [];
  const visit = (current) => {
    let entries;
    try { entries = readdirSync(current, { withFileTypes: true }); } catch (error) { if (!closed) throw error; closed.push(current); return; }
    for (const entry of entries) {
      const full = join(current, entry.name);
      if (skip.includes(full)) continue;
      if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) visit(full); } else if (entry.isFile()) out.push(full);
    }
  };
  visit(dir);
  return out.sort();
}

function isBinary(file) {
  const head = Buffer.alloc(8192);
  const fd = openSync(file, "r");
  try { return head.subarray(0, readSync(fd, head, 0, head.length, 0)).includes(0); } finally { closeSync(fd); }
}

// Returns [{ file, line, pattern }]. A binary file is not read; a file that cannot be read is named in `skipped`.
export function scanFinal(files, root = "", skipped = []) {
  const hits = [];
  for (const file of files) {
    let text;
    try {
      if (isBinary(file)) continue;
      text = readFileSync(file, "utf8");
    } catch { skipped.push(root ? relative(root, file) : file); continue; }
    const lines = text.split("\n");
    lines.forEach((content, index) => {
      for (const pattern of FINAL_PATTERNS) if (content.includes(pattern)) hits.push({ file: root ? relative(root, file) : file, line: index + 1, pattern });
    });
  }
  return hits;
}

export function finalFinding({ selector, value, note }) {
  return {
    rule: FINAL_RULE.id,
    severity: FINAL_RULE.severity,
    tier: FINAL_RULE.tier,
    viewport: note ? "static" : "1440",
    selector,
    value,
    threshold: "no createControls(, mountPanel(, data-live-controls, live-controls.js, live-panel.js, import of either or live-controls:start in the delivered files, and no panel in the page",
    ...(note ? { note } : {}),
  };
}

// source: the scanFinal hits (null when no source was read) and skipped: what it could not read; rendered: the readLiveControls output at 1440.
// Returns { status: "pass" | "fail" | "not-verified", finding?, reason? }.
export function decideFinalControls({ source, rendered, skipped = [] }) {
  if (source?.length) {
    const first = source[0];
    const list = source.slice(0, 5).map((hit) => `${hit.file}:${hit.line} ${hit.pattern}`).join("; ");
    return { status: "fail", finding: finalFinding({ selector: `${first.file}:${first.line}`, value: `${source.length} trace(s) of the panel: ${list}`, note: "static source check; not rendered" }) };
  }
  if (rendered?.present || rendered?.rootFound) {
    return { status: "fail", finding: finalFinding({ selector: rendered.rootFound ? "[data-live-controls]" : "window.__liveControls", value: "the rendered page still has a live panel" }) };
  }
  if (skipped.length) return { status: "not-verified", reason: `could not read ${skipped.slice(0, 5).join(", ")}${skipped.length > 5 ? ` and ${skipped.length - 5} more` : ""}` };
  if (rendered) return { status: "pass" };
  if (source) return { status: "not-verified", reason: "source holds no panel trace; no browser read of the rendered page" };
  return { status: "not-verified", reason: "no page source and no rendered read" };
}
