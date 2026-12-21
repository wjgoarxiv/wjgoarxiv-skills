#!/usr/bin/env node
// Static check for a live agentvfx page.
//
//   node check-panel.mjs <page.html | folder holding demo.html> [--json]
//       The work copy: does it ship the shared control panel? Passes when the page (or a local module it imports) calls
//       mountPanel( or createControls(, and the modules it imports from this folder sit next to it. Exit 0 pass, 1 fail.
//   node check-panel.mjs <folder | page.html> --final [--json]
//       The delivery check: the folder (a page's own folder) holds no trace of the panel. Exit 0 pass, 5 when any is left.
//       Run it on the output of freeze.mjs, never on the work copy.
//
// A page that is a rendered clip (an MP4) has no page to check and never needs the panel.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CALL = /\b(?:LiveControls\.)?(?:mountPanel|createControls)\s*\(/u;
const IMPORT = /(?:from\s*|import\s*\(?\s*)["'](\.\/[^"']+\.js)["']/gu;
const SCRIPT_SRC = /<script[^>]*\bsrc=["'](\.\/?[^"']+)["']/giu;

// What a delivered folder must not contain: the panel's calls, its modules, its marker, its page hook.
export const TRACES = [
  ["createControls(", /\bcreateControls\s*\(/u],
  ["mountPanel(", /\bmountPanel\s*\(/u],
  ["data-live-controls", /data-live-controls/u],
  ["live-controls.js", /live-controls\.js/u],
  ["live-panel.js", /live-panel\.js/u],
  ["live-controls:start marker", /live-controls:start/u],
  ["__liveControls", /__liveControls/u],
];

/** Every trace left in a folder, as { file, line, trace }; a file named like a panel module is a trace too. */
export function finalHits(dir) {
  const hits = [];
  const walk = (d) => {
    for (const entry of readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, entry.name);
      if (entry.isDirectory()) { walk(f); continue; }
      const rel = path.relative(dir, f);
      if (/^live-(panel|controls)\.js$/u.test(entry.name)) hits.push({ file: rel, line: 0, trace: "the panel module file itself" });
      const bytes = readFileSync(f);
      if (bytes.includes(0)) continue; // binary: a clip, an image, audio
      bytes.toString("utf8").split("\n").forEach((text, i) => {
        for (const [trace, re] of TRACES) if (re.test(text)) hits.push({ file: rel, line: i + 1, trace });
      });
    }
  };
  walk(dir);
  return hits;
}

/** Check a page's source; `read(rel)` returns a local file's text or null. Returns { ok, calls, missing }. */
export function checkPage(text, read) {
  const seen = new Set();
  const queue = [{ text }];
  let calls = 0;
  const missing = [];
  const need = new Set();
  while (queue.length) {
    const { text: body } = queue.pop();
    calls += (body.match(new RegExp(CALL.source, "gu")) ?? []).length;
    const refs = [...body.matchAll(IMPORT)].map((m) => m[1]).concat([...body.matchAll(SCRIPT_SRC)].map((m) => m[1]));
    for (const rel of refs) {
      const name = rel.replace(/^\.\//u, "");
      if (/^live-(panel|controls)\.js$/u.test(name)) need.add(name);
      if (seen.has(name) || /^live-(panel|controls)\.js$/u.test(name)) continue; // the panel's own modules define the calls
      seen.add(name);
      const next = read(name);
      if (next !== null) queue.push({ text: next });
    }
  }
  if (calls && !(need.has("live-panel.js") || need.has("live-controls.js"))) missing.push("an import of ./live-panel.js or ./live-controls.js");
  for (const name of need) if (read(name) === null) missing.push(`${name} next to the page`);
  return { ok: calls > 0 && missing.length === 0, calls, missing };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [target, ...flags] = process.argv.slice(2);
  if (!target || !existsSync(target)) {
    process.stderr.write("usage: node check-panel.mjs <page.html | folder holding demo.html> [--json] [--final]\n");
    process.exit(2);
  }
  if (flags.includes("--final")) {
    const dir = statSync(target).isDirectory() ? target : path.dirname(target);
    const hits = finalHits(dir);
    process.stdout.write(flags.includes("--json") ? `${JSON.stringify({ folder: dir, final: hits.length === 0, hits })}\n`
      : hits.length ? `${hits.map((h) => `FAIL ${h.file}${h.line ? `:${h.line}` : ""}: ${h.trace}`).join("\n")}\nFAIL ${dir}: ${hits.length} trace(s) of the live panel; this folder is not a deliverable\n`
        : `PASS ${dir}: no trace of the live panel\n`);
    process.exit(hits.length ? 5 : 0);
  }
  const file = statSync(target).isDirectory() ? path.join(target, "demo.html") : target;
  const dir = path.dirname(file);
  const read = (rel) => { const f = path.join(dir, rel); return existsSync(f) ? readFileSync(f, "utf8") : null; };
  const result = checkPage(readFileSync(file, "utf8"), read);
  process.stdout.write(flags.includes("--json") ? `${JSON.stringify({ page: file, ...result })}\n`
    : `${result.ok ? "PASS" : "FAIL"} ${file}: ${result.calls ? `${result.calls} call(s) that create the panel` : "no call to mountPanel( or createControls("}${result.missing.length ? `; missing ${result.missing.join(", ")}` : ""}\n`);
  process.exit(result.ok ? 0 : 1);
}
