#!/usr/bin/env node
// Freeze a work copy into a final folder: the live control panel is a production tool and never ships.
//
//   freeze-controls.mjs <work-dir> --values values.json --out <final-dir>
//   freeze-controls.mjs check <dir>
//   ... --only src/App.jsx,src/theme.css     inside an app repository: read just these files, relative to the dir
//
// With --only the frozen copies land in the new folder under the same relative paths, and the output lists which
// file to write back and which panel file to delete; the repository itself is never written.
//
// Marker convention (references/live-controls.md):
//   const TUNED = /* live-controls:values */ { "exposure": 0 } /* live-controls:values-end */;
//   /* live-controls:start */ ...panel-only code... /* live-controls:end */      (JS and CSS)
//   <!-- live-controls:start --> ... <!-- live-controls:end -->                   (HTML)
// Freeze writes the chosen values (a JSON object of key -> value, what the panel exports) into the values marker,
// deletes every start..end block, leaves out the panel module file, and writes a NEW folder. It then runs the
// final check on that folder. Exit: 0 ok, 2 usage or a refused input (unknown keys, unbalanced markers, markers in a
// file that is not UTF-8), 5 the final check found a trace of the panel or a file it could not read.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { realPlace, scanFinal, walkFiles } from "./interface-probe-live.mjs";

export const EXIT = Object.freeze({ ok: 0, refused: 2, leftover: 5 });

const MODULE_FILE = /^live-(?:controls|panel)(?:\.min)?\.m?js$/u;
// Folders a build writes at the top of a project, and hidden ones anywhere.
const BUILT = /^(?:dist|build|out|coverage)\/|(?:^|\/)\.[^/]+\//u;
const CODE_FILE = /\.(?:html?|m?js|cjs|jsx?|tsx?|css|vue|svelte)$/iu;
const TEXT_FILE = /\.(?:html?|m?js|cjs|jsx?|tsx?|css|svg|json|md|txt|vue|svelte)$/iu;
const VALUES = /\/\*\s*live-controls:values\s*\*\/([\s\S]*?)\/\*\s*live-controls:values-end\s*\*\//gu;
const BLOCK_START = /\/\*\s*live-controls:start\s*\*\/|<!--\s*live-controls:start\s*-->/gu;
// A block stops at the first end marker, whatever follows it on the line.
const BLOCK = /(?:\/\*\s*live-controls:start\s*\*\/(?:(?!live-controls:end)[\s\S])*\/\*\s*live-controls:end\s*\*\/|<!--\s*live-controls:start\s*-->(?:(?!live-controls:end)[\s\S])*<!--\s*live-controls:end\s*-->)/gu;
const BLOCK_ON_OWN_LINES = new RegExp(`^[ \\t]*${BLOCK.source}[ \\t]*\\r?\\n`, "gmu");
const BLOCK_END = /\/\*\s*live-controls:end\s*\*\/|<!--\s*live-controls:end\s*-->/gu;

class Refused extends Error {}

// Text that is not valid UTF-8 would come back changed, so such a file is copied, or refused when it needs an edit.
const UTF8 = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
function readMarked(file, rel) {
  const bytes = readFileSync(file);
  if (!bytes.includes("live-controls:") || bytes.includes(0)) return null;
  try { return UTF8.decode(bytes); } catch { throw new Refused(`${rel}: has panel markers but is not saved as UTF-8; save it as UTF-8 first`); }
}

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

// The files --only names, as absolute paths. Each must be a real file whose true place is inside the folder.
function pickFiles(root, only) {
  const names = [...new Set(only.split(",").map((name) => name.trim()).filter(Boolean))];
  if (!names.length) throw new Refused("--only needs at least one file");
  const realRoot = realpathSync(root);
  return names.map((name) => {
    const file = resolve(root, name);
    if (isAbsolute(name) || !file.startsWith(root + sep)) throw new Refused(`--only ${name}: name a file inside ${root}, relative to it`);
    if (!existsSync(file) || !statSync(file).isFile()) throw new Refused(`--only ${name}: no such file in ${root}`);
    if (!realpathSync(file).startsWith(realRoot + sep)) throw new Refused(`--only ${name}: a link that leads outside ${root}`);
    return file;
  });
}

export function freeze(workDir, valuesFile, outDir, only = null) {
  const work = resolve(workDir);
  const out = resolve(outDir);
  if (!existsSync(work) || !statSync(work).isDirectory()) throw new Refused(`work dir not found: ${work}`);
  const realWork = realpathSync(work);
  const realOut = realPlace(out);
  if (realOut === realWork || realOut.startsWith(realWork + sep) || realWork.startsWith(realOut + sep)) {
    throw new Refused("--out must be a new folder outside the work dir, never the work dir itself");
  }
  if (existsSync(out) && readdirSync(out).length) throw new Refused(`--out ${out} already exists and is not empty; freeze writes a new folder`);
  const values = readValuesFile(valuesFile);

  const staged = [];
  const known = new Set();
  const used = new Set();
  let blocksRemoved = 0;
  let markers = 0;
  for (const file of only === null ? walkFiles(work) : pickFiles(work, only)) {
    const rel = relative(work, file);
    if (MODULE_FILE.test(basename(file))) { staged.push({ rel, skipped: true }); continue; }
    if (!TEXT_FILE.test(file)) { staged.push({ rel, file }); continue; }
    const original = readMarked(file, rel);
    if (original === null) { staged.push({ rel, file }); continue; }
    const written = writeValues(original, values, rel);
    markers += (original.match(VALUES) ?? []).length;
    written.known.forEach((key) => known.add(key));
    written.used.forEach((key) => used.add(key));
    const stripped = removeBlocks(written.text, rel);
    blocksRemoved += (written.text.match(BLOCK) ?? []).length;
    staged.push({ rel, text: stripped });
  }
  if (markers === 0) throw new Refused(`no /* live-controls:values */ ... /* live-controls:values-end */ marker in the ${only === null ? "work dir" : "files --only names"}; the page has nowhere to take the chosen values`);
  const unknown = Object.keys(values).filter((key) => !known.has(key));
  if (unknown.length) throw new Refused(`unknown key(s) in the values file, not in any live-controls:values object: ${unknown.join(", ")}`);

  const others = only === null ? null : otherUsers(work, staged.map((item) => item.rel));

  for (const item of staged) {
    if (item.skipped) continue;
    const target = join(out, item.rel);
    mkdirSync(dirname(target), { recursive: true });
    if (item.text !== undefined) writeFileSync(target, item.text);
    else copyFileSync(item.file, target);
  }
  const names = staged.filter((item) => !item.skipped).map((item) => item.rel);
  return { out, files: names.length, names, removedFiles: staged.filter((item) => item.skipped).map((item) => item.rel), blocksRemoved, keysSet: [...used], others };
}

// The final check: one line per trace; exit 5 when there is any.
export function checkFinal(dir, only = null, skipped = []) {
  const root = resolve(dir);
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new Refused(`folder not found: ${root}`);
  return scanFinal(only === null ? walkFiles(root) : pickFiles(root, only), root, skipped);
}

// Source files --only did not name that still carry the panel: they break once its module is deleted.
function otherUsers(work, named) {
  const closed = [];
  const files = walkFiles(work, [], closed).map((file) => relative(work, file))
    .filter((rel) => CODE_FILE.test(rel) && !named.includes(rel) && !MODULE_FILE.test(basename(rel)) && !BUILT.test(rel.split(sep).join("/")));
  return { users: [...new Set(scanFinal(files.map((rel) => join(work, rel)), work, closed).map((hit) => hit.file))], closed: closed.map((name) => (isAbsolute(name) ? relative(work, name) : name)) };
}

export function main(args, write = (line) => process.stdout.write(`${line}\n`)) {
  try {
    const argv = [...args];
    const onlyAt = argv.indexOf("--only");
    const only = onlyAt === -1 ? null : argv.splice(onlyAt, 2)[1] ?? "";
    if (argv[0] === "check") {
      if (!argv[1] || argv.length > 2) throw new Refused("usage: freeze-controls.mjs check <dir> [--only file,...]");
      const skipped = [];
      const hits = checkFinal(argv[1], only, skipped);
      for (const hit of hits) write(`${hit.file}:${hit.line} still has ${hit.pattern}`);
      for (const name of skipped) write(`${name} could not be read`);
      if (skipped.length && !hits.length) { write(`FAIL: ${skipped.length} file(s) in ${argv[1]} not checked`); return EXIT.leftover; }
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
    if (!work || !values || !out) throw new Refused("usage: freeze-controls.mjs <work-dir> --values values.json --out <final-dir> [--only file,...] | freeze-controls.mjs check <dir> [--only file,...]");
    const result = freeze(work, values, out, only);
    const skipped = [];
    const hits = checkFinal(result.out, null, skipped);
    write(`Frozen ${result.files} file(s) to ${result.out}; set ${result.keysSet.length} value(s), removed ${result.blocksRemoved} panel block(s)${result.removedFiles.length ? ` and ${result.removedFiles.join(", ")}` : ""}.`);
    if (only !== null) {
      for (const name of result.names) write(`write back ${name}`);
      for (const name of result.removedFiles) write(`delete ${name}`);
      for (const name of result.others.closed) write(`could not look into ${name}; check it for the panel yourself`);
      for (const name of result.others.users) write(`${name} still uses the panel and --only does not name it; freeze it too before deleting the panel file`);
    }
    for (const hit of hits) write(`${hit.file}:${hit.line} still has ${hit.pattern}`);
    if (hits.length) { write(`FAIL: ${hits.length} trace(s) of the live control panel are left; mark that code between live-controls:start and live-controls:end in the work copy and freeze again.`); return EXIT.leftover; }
    if (skipped.length) { write(`FAIL: could not read ${skipped.join(", ")} in the new folder, so the final check is not complete.`); return EXIT.leftover; }
    write("OK: the final check found no trace of the live control panel.");
    return EXIT.ok;
  } catch (error) {
    if (error instanceof Refused) { write(`REFUSED: ${error.message}`); return EXIT.refused; }
    throw error;
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) process.exitCode = main(process.argv.slice(2));
