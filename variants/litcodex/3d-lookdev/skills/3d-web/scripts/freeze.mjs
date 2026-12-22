#!/usr/bin/env node
// Freeze a tuned 3d-web site into a final one with no control panel in it. The work copy keeps the panel; the final
// folder gets the chosen values as plain constants, every live-controls:start..end block removed, and the panel module
// files (live-controls.js, live-panel.js) left out. The final folder is always a new one, never the work copy.
//
// The final folder runs on any static server: freeze copies the kit files the page imports into ./kit/ and the pinned
// three.js files it reaches into ./vendor/ (only the addons actually imported, followed through their own imports).
// The path tracer stack is copied only with --with-trace. --no-bundle leaves the runtime out (a page served by the
// capture harness, which provides /vendor/ and /kit/ itself).
//
// Usage:
//   freeze.mjs <work-site-dir> --values values.json --out <final-dir> [--with-trace] [--no-bundle]
//   freeze.mjs check <dir>
// values.json is a key -> value object (the panel's Export gives { values: {...} }, which is accepted too). Every key
// must already be in the page's `live-controls:values` object; unknown keys are refused.
// Exit codes: 0 ok, 2 usage or a refused input, 5 the final check found panel code.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const PANEL_FILES = new Set(['live-controls.js', 'live-panel.js']);
const TEXT = /\.(html?|m?js|css|json|txt|svg|md|map)$/iu;
const BLOCK = /[ \t]*(?:\/\*|<!--)[ \t]*live-controls:start[ \t]*(?:\*\/|-->)[\s\S]*?(?:\/\*|<!--)[ \t]*live-controls:end[ \t]*(?:\*\/|-->)[ \t]*\r?\n?/gu;
const VALUES = /(\/\*\s*live-controls:values\s*\*\/)([\s\S]*?)(\/\*\s*live-controls:values-end\s*\*\/)/u;
const HITS = ['createControls(', 'mountPanel(', 'data-live-controls', 'live-controls.js', 'live-panel.js', 'live-controls:start'];

export class FreezeError extends Error { constructor(msg, code = 2) { super(msg); this.code = code; } }

function* walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p); else yield p;
  }
}

/** Reads the values file: a flat key -> value object, or the panel's export with the object under `values`. */
export function readValues(file) {
  let data;
  try { data = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new FreezeError(`freeze: ${file} is not readable JSON (${e.message})`); }
  if (data && typeof data.values === 'object' && data.values && !Array.isArray(data.values)) data = data.values;
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new FreezeError(`freeze: ${file} must be a JSON object of key to value`);
  for (const [k, v] of Object.entries(data)) {
    if (!(v === null || ['number', 'string', 'boolean'].includes(typeof v))) throw new FreezeError(`freeze: value for "${k}" must be a number, string, boolean or null`);
  }
  return data;
}

const literal = (o) => `{ ${Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(', ')} }`;

/** Writes the final site for `work` into the new folder `out`; returns { files, removed, valuesIn, values }. */
export function freeze(work, values, out) {
  work = resolve(work); out = resolve(out);
  if (!existsSync(work) || !statSync(work).isDirectory()) throw new FreezeError(`freeze: ${work} is not a folder`);
  if (out === work || out.startsWith(work + sep) || work.startsWith(out + sep)) throw new FreezeError('freeze: the final folder must be a new folder outside the work site, never the work copy');
  if (existsSync(out) && readdirSync(out).length) throw new FreezeError(`freeze: ${out} already exists and is not empty; give a new folder`);
  const plan = [];
  const keys = new Set();
  let valuesIn = null;
  for (const src of walk(work)) {
    const rel = relative(work, src);
    if (PANEL_FILES.has(basename(src))) { plan.push({ rel, drop: true }); continue; }
    if (!TEXT.test(src)) { plan.push({ rel, src }); continue; }
    let text = readFileSync(src, 'utf8');
    const starts = (text.match(/live-controls:start/gu) ?? []).length;
    const ends = (text.match(/live-controls:end/gu) ?? []).length;
    text = text.replace(BLOCK, '');
    if (starts !== ends || /live-controls:(start|end)/u.test(text)) throw new FreezeError(`freeze: ${rel} has unbalanced live-controls:start / live-controls:end markers`);
    const m = VALUES.exec(text);
    if (m) {
      if (valuesIn) throw new FreezeError(`freeze: more than one live-controls:values object (${valuesIn} and ${rel})`);
      let known;
      try { known = JSON.parse(m[2]); } catch (e) { throw new FreezeError(`freeze: the live-controls:values object in ${rel} is not plain JSON (${e.message})`); }
      for (const k of Object.keys(known)) keys.add(k);
      const unknown = Object.keys(values).filter((k) => !(k in known));
      if (unknown.length) throw new FreezeError(`freeze: unknown keys in the values file: ${unknown.join(', ')}; the page declares ${Object.keys(known).join(', ')}`);
      valuesIn = rel;
      text = text.replace(VALUES, (_, a, __, c) => `${a} ${literal({ ...known, ...values })} ${c}`);
    }
    plan.push({ rel, text });
  }
  if (!valuesIn) throw new FreezeError('freeze: no live-controls:values object found in the site; the page has nothing to freeze (start from the kit page)');
  for (const p of plan) {
    if (p.drop) continue;
    const dest = join(out, p.rel);
    mkdirSync(dirname(dest), { recursive: true });
    if (p.text !== undefined) writeFileSync(dest, p.text); else copyFileSync(p.src, dest);
  }
  mkdirSync(out, { recursive: true });
  return { files: plan.filter((p) => !p.drop).length, removed: plan.filter((p) => p.drop).map((p) => p.rel), valuesIn, keys: [...keys] };
}


const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../assets/kit');
const SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)['"]([^'"]+)['"]/gu;
const BUILD = ['three.webgpu.js', 'three.core.js', 'three.tsl.js'];

/** Copies what the final page needs to run without the harness: kit modules (never the panel) and the pinned three.js
 * build plus every addon file reached from the page and the kit. Returns the list of copied paths, relative to out. */
export function bundleRuntime(out, { nodeModules, kit = KIT, withTrace = false } = {}) {
  const copied = [];
  const put = (src, rel) => {
    const dest = join(out, rel);
    if (existsSync(dest)) return false;
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(src, dest);
    copied.push(rel);
    return true;
  };
  const queue = [];
  const scan = (file) => { for (const m of readFileSync(file, 'utf8').matchAll(SPEC)) queue.push([file, m[1]]); };
  for (const f of walk(out)) if (/\.(html?|m?js)$/u.test(f)) scan(f);
  for (const b of BUILD) put(join(nodeModules, 'three/build', b), `vendor/three/build/${b}`);
  const jsm = join(nodeModules, 'three/examples/jsm');
  while (queue.length) {
    const [from, spec] = queue.shift();
    let src = null, rel = null;
    const addon = /^three\/(?:addons|examples\/jsm)\/(.+)$/u.exec(spec);
    if (addon) { src = join(jsm, addon[1]); rel = `vendor/three/examples/jsm/${addon[1]}`; }
    else if (/^\.\.?\//u.test(spec)) {
      const abs = resolve(dirname(from), spec);
      const outJsm = join(resolve(out), 'vendor/three/examples/jsm');
      if (abs.startsWith(jsm + sep)) { src = abs; rel = `vendor/three/examples/jsm/${relative(jsm, abs)}`; }
      else if (abs.startsWith(outJsm + sep)) { src = join(jsm, relative(outJsm, abs)); rel = `vendor/three/examples/jsm/${relative(outJsm, abs)}`; }
      else if (abs.startsWith(resolve(out) + sep)) {
        const r = relative(resolve(out), abs);
        if (r.startsWith(`kit${sep}`) && !PANEL_FILES.has(basename(r)) && (withTrace || !/^kit\/(trace|preflight)\.js$/u.test(r))) { src = join(kit, r.slice(4)); rel = r; }
      } else if (abs.startsWith(kit + sep)) { src = abs; rel = `kit/${relative(kit, abs)}`; }
    }
    if (!src || !rel || !existsSync(src)) continue;
    if (put(src, rel)) scan(join(out, rel));
  }
  if (withTrace) {
    for (const pkg of ['three-gpu-pathtracer/src', 'three-mesh-bvh/src']) {
      for (const f of walk(join(nodeModules, pkg))) put(f, `vendor/${pkg}/${relative(join(nodeModules, pkg), f)}`);
    }
  }
  return copied;
}

/** The final check: every hit as `file:line: what`, in a folder that must carry no panel. */
export function checkFinal(dir) {
  dir = resolve(dir);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) throw new FreezeError(`freeze check: ${dir} is not a folder`);
  const hits = [];
  let files = 0;
  for (const f of walk(dir)) {
    const rel = relative(dir, f);
    files++;
    if (PANEL_FILES.has(basename(f))) hits.push(`${rel}: the panel module file is in the final folder`);
    if (!TEXT.test(f)) continue;
    readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      for (const h of HITS) if (line.includes(h)) hits.push(`${rel}:${i + 1}: ${h}`);
    });
  }
  return { ok: hits.length === 0, hits, files };
}

export async function main(argv) {
  try {
    if (argv[0] === 'check' && argv[1]) {
      const r = checkFinal(argv[1]);
      r.hits.forEach((h) => console.log(`freeze check: ${h}`));
      console.log(`freeze check: ${r.ok ? 'pass' : 'fail'}, ${r.hits.length} panel hits in ${r.files} files`);
      return r.ok ? 0 : 5;
    }
    const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
    if (argv[0] && !argv[0].startsWith('--') && arg('--values') && arg('--out')) {
      const r = freeze(argv[0], readValues(arg('--values')), arg('--out'));
      console.log(`freeze: ${r.files} files written to ${resolve(arg('--out'))}; values set in ${r.valuesIn}; left out: ${r.removed.join(', ') || 'no panel file'}`);
      if (!argv.includes('--no-bundle')) {
        const { ensureDeps } = await import('../../../lib/web/deps.mjs');
        const copied = bundleRuntime(resolve(arg('--out')), { nodeModules: ensureDeps({ log: () => {} }), withTrace: argv.includes('--with-trace') });
        console.log(`freeze: bundled ${copied.length} runtime files (kit and three.js${argv.includes('--with-trace') ? ', path tracer' : ''}), so the folder runs on any static server`);
      }
      const c = checkFinal(arg('--out'));
      c.hits.forEach((h) => console.log(`freeze check: ${h}`));
      console.log(`freeze check: ${c.ok ? 'pass' : 'fail'}, ${c.hits.length} panel hits in ${c.files} files`);
      return c.ok ? 0 : 5;
    }
  } catch (e) { console.log(e.message); return e.code ?? 2; }
  console.error('usage: freeze.mjs <work-site-dir> --values values.json --out <final-dir> | freeze.mjs check <dir>');
  return 2;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(await main(process.argv.slice(2)));
