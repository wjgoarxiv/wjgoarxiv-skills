#!/usr/bin/env node
// Freeze a work copy into a final folder: the live control panel is a production tool and never ships.
//
//   freeze-controls.mjs <work-dir> --values values.json --out <final-dir>
//   freeze-controls.mjs check <dir>
//
// Marker convention (references/live-controls.md):
//   const TUNED = /* live-controls:values */ { "exposure": 0 } /* live-controls:values-end */;
//   /* live-controls:start */ ...panel-only code... /* live-controls:end */      (JS and CSS)
//   <!-- live-controls:start --> ... <!-- live-controls:end -->                   (HTML)
// Freeze writes the chosen values (a JSON object of key -> value, what the panel exports) into the values marker,
// deletes every start..end block, leaves out the panel module file, and writes a NEW folder. It then runs the
// final check on that folder. Exit: 0 ok, 2 usage or a refused input (unknown keys, unbalanced markers), 5 the
// final check found a trace of the panel.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { scanFinal, walkFiles } from "./interface-probe-live.mjs";

export const EXIT = Object.freeze({ ok: 0, refused: 2, leftover: 5 });

const MODULE_FILE = /^live-(?:controls|panel)(?:\.min)?\.m?js$/u;
const TEXT_FILE = /\.(?:html?|m?js|cjs|jsx?|tsx?|css|svg|json|md|txt|vue|svelte)$/iu;
const VALUES = /\/\*\s*live-controls:values\s*\*\/([\s\S]*?)\/\*\s*live-controls:values-end\s*\*\//gu;
const BLOCK_START = /\/\*\s*live-controls:start\s*\*\/|<!--\s*live-controls:start\s*-->/gu;
const BLOCK = /(?:\/\*\s*live-controls:start\s*\*\/[\s\S]*?\/\*\s*live-controls:end\s*\*\/|<!--\s*live-controls:start\s*-->[\s\S]*?<!--\s*live-controls:end\s*-->)/gu;
const BLOCK_ON_OWN_LINES = new RegExp(`^[ \\t]*${BLOCK.source}[ \\t]*\\r?\\n`, "gmu");
const BLOCK_END = /\/\*\s*live-controls:end\s*\*\/|<!--\s*live-controls:end\s*-->/gu;

class Refused extends Error {}

const isPlainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

function readValuesFile(file) {
  let parsed;
  try { parsed = JSON.parse(readFileSync(file, "utf8")); } catch (error) { throw new Refused(`values file ${file}: ${error.message}`); }
  if (!isPlainObject(parsed)) throw new Refused(`values file ${file} must be a JSON object of key to value`);
  return parsed;
}

// Rewrites the values markers of one file. Returns { text, known: Set of keys the markers declare, used: Set }.
function writeValues(text, values, where) {
  const known = new Set();
  const used = new Set();
  const out = text.replace(VALUES, (_all, body) => {
    let current;
    try { current = JSON.parse(body); } catch (error) { throw new Refused(`${where}: the object between the live-controls:values markers is not JSON (${error.message})`); }
    if (!isPlainObject(current)) throw new Refused(`${where}: the live-controls:values markers must wrap one object literal`);
    for (const key of Object.keys(current)) {
      known.add(key);
      if (Object.hasOwn(values, key)) used.add(key);
    }
    const next = { ...current };
    for (const key of Object.keys(current)) if (Object.hasOwn(values, key)) next[key] = values[key];
    return `/* live-controls:values */ ${JSON.stringify(next)} /* live-controls:values-end */`;
  });
  return { text: out, known, used };
}

function removeBlocks(text, where) {
  const starts = (text.match(BLOCK_START) ?? []).length;
  const ends = (text.match(BLOCK_END) ?? []).length;
  const blocks = (text.match(BLOCK) ?? []).length;
  if (starts !== ends || starts !== blocks) throw new Refused(`${where}: unbalanced or mismatched live-controls:start / live-controls:end markers (${starts} start, ${ends} end)`);
  return text.replace(BLOCK_ON_OWN_LINES, "").replace(BLOCK, "");
}

export function freeze(workDir, valuesFile, outDir) {
  const work = resolve(workDir);
  const out = resolve(outDir);
  if (!existsSync(work) || !statSync(work).isDirectory()) throw new Refused(`work dir not found: ${work}`);
  const realWork = realpathSync(work);
  const realOutParent = existsSync(out) ? realpathSync(out) : existsSync(dirname(out)) ? join(realpathSync(dirname(out)), basename(out)) : out;
  if (realOutParent === realWork || realOutParent.startsWith(realWork + sep) || realWork.startsWith(realOutParent + sep)) {
    throw new Refused("--out must be a new folder outside the work dir, never the work dir itself");
  }
  if (existsSync(out) && readdirSync(out).length) throw new Refused(`--out ${out} already exists and is not empty; freeze writes a new folder`);
  const values = readValuesFile(valuesFile);

  const staged = [];
  const known = new Set();
  const used = new Set();
  let blocksRemoved = 0;
  let markers = 0;
  for (const file of walkFiles(work)) {
    const rel = relative(work, file);
    if (MODULE_FILE.test(basename(file))) { staged.push({ rel, skipped: true }); continue; }
    if (!TEXT_FILE.test(file)) { staged.push({ rel, file }); continue; }
    const original = readFileSync(file, "utf8");
    if (original.includes("\u0000")) { staged.push({ rel, file }); continue; }
    const written = writeValues(original, values, rel);
    markers += (original.match(VALUES) ?? []).length;
    written.known.forEach((key) => known.add(key));
    written.used.forEach((key) => used.add(key));
    const stripped = removeBlocks(written.text, rel);
    blocksRemoved += (written.text.match(BLOCK) ?? []).length;
    staged.push({ rel, text: stripped });
  }
  if (markers === 0) throw new Refused("no /* live-controls:values */ ... /* live-controls:values-end */ marker in the work dir; the page has nowhere to take the chosen values");
  const unknown = Object.keys(values).filter((key) => !known.has(key));
  if (unknown.length) throw new Refused(`unknown key(s) in the values file, not in any live-controls:values object: ${unknown.join(", ")}`);

  for (const item of staged) {
    if (item.skipped) continue;
    const target = join(out, item.rel);
    mkdirSync(dirname(target), { recursive: true });
    if (item.text !== undefined) writeFileSync(target, item.text);
    else copyFileSync(item.file, target);
  }
  return { out, files: staged.filter((item) => !item.skipped).length, removedFiles: staged.filter((item) => item.skipped).map((item) => item.rel), blocksRemoved, keysSet: [...used] };
}

// The final check: one line per trace; exit 5 when there is any.
export function checkFinal(dir) {
  const root = resolve(dir);
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new Refused(`folder not found: ${root}`);
  return scanFinal(walkFiles(root), root);
}

function main(argv) {
  const write = (line) => process.stdout.write(`${line}\n`);
  try {
    if (argv[0] === "check") {
      if (!argv[1] || argv.length > 2) throw new Refused("usage: freeze-controls.mjs check <dir>");
      const hits = checkFinal(argv[1]);
      for (const hit of hits) write(`${hit.file}:${hit.line} still has ${hit.pattern}`);
      write(hits.length ? `FAIL: ${hits.length} trace(s) of the live control panel in ${argv[1]}` : `OK: no trace of the live control panel in ${argv[1]}`);
      return hits.length ? EXIT.leftover : EXIT.ok;
    }
    let work = null;
    let values = null;
    let out = null;
    for (let index = 0; index < argv.length; index += 1) {
      const arg = argv[index];
      if (arg === "--values") values = argv[++index];
      else if (arg === "--out") out = argv[++index];
      else if (!arg.startsWith("--") && work === null) work = arg;
      else throw new Refused(`unknown argument ${arg}`);
    }
    if (!work || !values || !out) throw new Refused("usage: freeze-controls.mjs <work-dir> --values values.json --out <final-dir> | freeze-controls.mjs check <dir>");
    const result = freeze(work, values, out);
    const hits = checkFinal(result.out);
    write(`Frozen ${result.files} file(s) to ${result.out}; set ${result.keysSet.length} value(s), removed ${result.blocksRemoved} panel block(s)${result.removedFiles.length ? ` and ${result.removedFiles.join(", ")}` : ""}.`);
    for (const hit of hits) write(`${hit.file}:${hit.line} still has ${hit.pattern}`);
    if (hits.length) { write(`FAIL: ${hits.length} trace(s) of the live control panel are left; mark that code between live-controls:start and live-controls:end in the work copy and freeze again.`); return EXIT.leftover; }
    write("OK: the final check found no trace of the live control panel.");
    return EXIT.ok;
  } catch (error) {
    if (error instanceof Refused) { write(`REFUSED: ${error.message}`); return EXIT.refused; }
    throw error;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) process.exitCode = main(process.argv.slice(2));
