#!/usr/bin/env node
// Photoreal renders of an exported plant: industrial materials by manifest role, tag plates and line-number stencils as real
// Blender text objects, fluid colour bands, a plant room (HDRI, floor with bund, drain and markings) and three camera
// presets: hero 3/4, operator eye level (1.6 m) and valve macro.
//
//   render.mjs <export dir> --out <dir> [--assembly <dir>] [--plant plant.json] [--shots hero,operator,macro]
//              [--size 1600x1067] [--samples 128] [--tier draft|final] [--macro <tag>] [--exposure -0.25]
//              [--dry-run] [--no-fetch] [--gate] [--scene plant_v1.blend]
//   render.mjs <export dir> --out <pictures dir> --cutouts [--assembly <dir>] [--only R-101,I3] [--samples 128]
//
// <export dir> is what export.mjs wrote (manifest.json and the glTF). --assembly is the folder route.mjs wrote (assembly.json,
// plan.json; plant.json is looked for there, in the export folder and beside the assembly folder); it defaults to the export folder when that holds assembly.json. HDRIs and the floor
// and wall scans come from Poly Haven through 3d-assets into the user cache and are never copied into this repository; --no-fetch uses
// what the cache holds and falls back to plain colours. --dry-run builds the whole scene, writes plant_report.json (materials
// per manifest role, every text object, bands, cameras) and renders nothing. --gate runs 3d-review's frame gate and exposure
// check on every render and fails when either does. --scene also saves the built scene (never over an existing file), for a
// camera move or another shot through 3d-lookdev; with --dry-run it is saved without rendering. --cutouts renders each tagged
// part, valve and instrument alone on a transparent ground instead of the shots, with parts.json saying where its ports are: the
// pictures lit-schematic's pictures.mjs puts on the lines of the P&ID. Lines the drawing marks as a hose are dressed as hoses.
//
// Writes into --out: <shot>.png, plant_report.json and runs/<run>/ (the launcher's log and receipt).
// Exit codes: 0 ok, 2 usage or unreadable input, 3 job error, 4 timeout, 5 a render check or gate failed.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runJob, EXIT } from '../../../lib/scene-run.mjs';
import { filesDir } from '../../3d-assets/scripts/cache.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PLUGIN = join(HERE, '..', '..', '..');
const JOB = join(HERE, '..', 'render', 'plant_render.py');
const FETCH = join(PLUGIN, 'skills', '3d-assets', 'scripts', 'fetch.mjs');
const CHECKS = join(PLUGIN, 'lib', 'checks');
export const SHOTS = ['hero', 'operator', 'macro'];

// What the plant room needs from the libraries (Poly Haven, CC0). The ids are defaults, not requirements.
export const ASSET_IDS = { hdri: 'empty_warehouse_01', studio: 'studio_small_09', floor: 'concrete_floor_painted', wall: 'concrete_wall_008', sky: 'kloofendal_48d_partly_cloudy_puresky' };

const cachePath = (id, file) => join(filesDir('polyhaven', id), file);

/** Paths of the library assets in the cache, fetching what is missing through 3d-assets unless `fetch` is false. */
export function ensureAssets({ ids = ASSET_IDS, fetch = true, log = () => {} } = {}) {
  const want = {
    sky: [ids.sky, `${ids.sky}_2k.hdr`, ['--type', 'hdri']],
    hdri: [ids.hdri, `${ids.hdri}_2k.hdr`, ['--type', 'hdri']],
    studio: [ids.studio, `${ids.studio}_2k.hdr`, ['--type', 'hdri']],
  };
  const out = {};
  const get = (id, extra) => {
    log(`assets: fetching ${id} through 3d-assets`);
    const r = spawnSync(process.execPath, [FETCH, 'get', '--source', 'polyhaven', ...extra, '--id', id, '--scene-dir', mkdtempSync(join(tmpdir(), '3ds-assets-')), '--role', 'mid'], { encoding: 'utf8', timeout: 300000 });
    if (r.status !== 0) log(`assets: ${id} not fetched (${(r.stdout + r.stderr).trim().split('\n').pop()})`);
  };
  for (const [key, [id, file, extra]] of Object.entries(want)) {
    if (!existsSync(cachePath(id, file)) && fetch) get(id, extra);
    if (existsSync(cachePath(id, file))) out[key] = cachePath(id, file);
    else log(`assets: no ${key} (${id}); a plain colour stands in`);
  }
  for (const [key, id] of [['floor', ids.floor], ['wall', ids.wall]]) {
    if (!id) continue;
    const maps = { diffuse: `${id}_Diffuse_2k.jpg`, rough: `${id}_Rough_2k.jpg`, normal: `${id}_nor_gl_2k.jpg` };
    const have = () => Object.values(maps).every((f) => existsSync(cachePath(id, f)));
    if (!have() && fetch) get(id, ['--type', 'texture', '--maps', 'Diffuse,Rough,nor_gl']);
    if (have()) out[key] = Object.fromEntries(Object.entries(maps).map(([k, f]) => [k, cachePath(id, f)]));
    else log(`assets: no ${key} scan (${id}); a plain paint stands in`);
  }
  return out;
}

/** Resolves the input folders. Throws an Error with .code 2 when a needed file is missing. */
export function resolveInputs(exportDir, { assembly, plant } = {}) {
  const bad = (m) => Object.assign(new Error(m), { code: EXIT.usage });
  const dir = resolve(exportDir);
  const manifestPath = join(dir, 'manifest.json');
  if (!existsSync(manifestPath)) throw bad(`${dir} has no manifest.json: pass the folder export.mjs wrote`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const glb = join(dir, manifest.glb);
  if (!existsSync(glb)) throw bad(`${glb} is missing`);
  const asm = resolve(assembly ?? dir);
  if (!existsSync(join(asm, 'assembly.json'))) throw bad(`${asm} has no assembly.json: pass --assembly <folder route.mjs wrote>`);
  const plantPath = plant ? resolve(plant) : [join(asm, 'plant.json'), join(dir, 'plant.json'), join(asm, '..', 'plant.json')].find(existsSync);
  if (!plantPath || !existsSync(plantPath)) throw bad('no plant.json (the drawing\'s graph): pass --plant <file>, or put it beside assembly.json or its folder');
  const plan = join(asm, 'plan.json');
  return { glb, manifest, assembly: join(asm, 'assembly.json'), plan: existsSync(plan) ? plan : null, plant: plantPath };
}

/** Runs the gate on one render: the frame gate, then the exposure check. Resolves to the printed lines and whether both passed. */
export function gateFrame(png, key = 'normal') {
  const lines = [];
  let ok = true;
  for (const [script, extra] of [['frame.mjs', []], ['exposure.mjs', ['--key', key]]]) {
    const r = spawnSync(process.execPath, [join(CHECKS, script), png, ...extra], { encoding: 'utf8' });
    lines.push(...(r.stdout + r.stderr).trim().split('\n').filter(Boolean).map((l) => `${png.split('/').pop()}: ${l}`));
    if (r.status !== 0) ok = false;
  }
  return { ok, lines };
}

/**
 * Reads the macro's tag plate back from the pixels with tesseract and compares it with the tag it was made from. Resolves to
 * { status: 'pass' | 'fail' | 'not run', line }.
 */
export function readPlate(png, px, tag) {
  if (spawnSync('tesseract', ['--version'], { encoding: 'utf8' }).status !== 0) return { status: 'not run', line: 'read: not run (tesseract not found)' };
  const [x0, y0, x1, y1] = px;
  const padX = Math.round((x1 - x0) * 0.08);
  const padY = Math.round((y1 - y0) * 0.15);
  const crop = join(dirname(png), `${tag}-plate.png`);
  const c = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', `crop=${x1 - x0 + 2 * padX}:${y1 - y0 + 2 * padY}:${Math.max(0, x0 - padX)}:${Math.max(0, y0 - padY)},format=gray`, crop], { encoding: 'utf8' });
  if (c.status !== 0) return { status: 'not run', line: `read: not run (ffmpeg: ${c.stderr.trim().split('\n').pop()})` };
  const norm = (t) => t.toUpperCase().replace(/[^A-Z0-9-]/gu, '');
  const texts = [];
  for (const psm of ['7', '6', '11']) {
    texts.push(spawnSync('tesseract', [crop, '-', '--psm', psm], { encoding: 'utf8' }).stdout ?? '');
    if (norm(texts.at(-1)).includes(norm(tag))) return { status: 'pass', line: `read: macro plate reads "${tag}" from the pixels (tesseract psm ${psm}: ${JSON.stringify(texts.at(-1).trim())})` };
  }
  return { status: 'fail', line: `read: macro plate should read "${tag}", tesseract read ${JSON.stringify(texts.map((t) => t.trim()))}` };
}

/** Sets up and (unless dryRun) renders. Resolves to { code, report, files, runDir, gate }. */
export async function renderPlant(exportDir, out, o = {}) {
  const log = o.log ?? console.log;
  const inputs = resolveInputs(exportDir, o);
  if (o.cutouts && !inputs.plan) throw Object.assign(new Error('--cutouts needs plan.json beside assembly.json: pass the folder route.mjs wrote with --assembly'), { code: EXIT.usage });
  const outDir = resolve(out);
  mkdirSync(outDir, { recursive: true });
  const shots = (o.shots ?? SHOTS).filter(Boolean);
  for (const s of shots) if (!SHOTS.includes(s)) throw Object.assign(new Error(`unknown shot ${s}; use ${SHOTS.join(', ')}`), { code: EXIT.usage });
  const [w, h] = (o.size ?? '1600x1067').split('x').map(Number);
  // a dry run is only a check and needs no scans, but a saved scene is rendered later and must carry them
  const assets = o.dryRun && !o.scene && o.assets === undefined ? {} : (o.assets ?? ensureAssets({ fetch: o.fetch !== false, log }));
  const args = {
    glb: inputs.glb, assembly: inputs.assembly, plan: inputs.plan, plant: inputs.plant, shots, size: [w, h], assets,
    dry_run: !!o.dryRun, ...(o.samples ? { samples: Number(o.samples) } : {}), ...(o.macro ? { macro: o.macro } : {}),
    ...(o.cutouts ? { cutouts: { ...(o.only ? { only: o.only } : {}) } } : {}),
    ...(o.exposure !== undefined ? { exposure: Number(o.exposure) } : {}), ...(o.bands ? { bands: o.bands } : {}),
  };
  const r = await runJob({ job: JOB, in: 'none', out: o.scene ? resolve(o.scene) : outDir, slug: 'plant-render', tier: o.tier ?? 'draft', timeout: String(o.timeout ?? 1800), args: JSON.stringify(args) }, { blender: o.blender, log });
  const result = { code: r.code, runDir: r.runDir, files: {}, report: null, gate: [] };
  if (r.code !== EXIT.ok) return result;
  const reportSrc = join(r.runDir, 'plant_report.json');
  if (existsSync(reportSrc)) {
    copyFileSync(reportSrc, join(outDir, 'plant_report.json'));
    result.report = JSON.parse(readFileSync(reportSrc, 'utf8'));
  }
  const pictures = join(r.runDir, 'cutouts');
  if (o.cutouts && existsSync(pictures)) for (const f of readdirSync(pictures)) copyFileSync(join(pictures, f), join(outDir, f));
  for (const s of o.dryRun || o.cutouts ? [] : shots) {
    const src = join(r.runDir, `${s}.png`);
    if (!existsSync(src)) continue;
    copyFileSync(src, join(outDir, `${s}.png`));
    result.files[s] = join(outDir, `${s}.png`);
    if (o.gate) {
      const g = gateFrame(result.files[s]);
      result.gate.push(...g.lines);
      if (!g.ok) result.code = EXIT.rejected;
    }
  }
  if (result.report && result.report.frame && !result.report.frame.ok) result.code = EXIT.rejected;
  if (o.gate && result.files.macro && result.report?.macro_plate_px) {
    const rd = readPlate(result.files.macro, result.report.macro_plate_px, result.report.macro);
    result.gate.push(rd.line);
    if (rd.status === 'fail') result.code = EXIT.rejected;
  }
  return result;
}

function summary(r, log) {
  const rep = r.report;
  if (!rep) return;
  log(`frame: ${rep.solids} solids, boxes within ${rep.frame.worst_mm} mm of assembly.json${rep.frame.placed_from_plan ? ` (${rep.frame.placed_from_plan} parts placed from plan.json)` : ''}`);
  for (const [mat, recipes] of Object.entries(rep.materials)) log(`material: ${mat} -> ${Object.entries(recipes).map(([k, n]) => `${k} x${n}`).join(', ')}`);
  const count = (role) => rep.text_objects.filter((t) => t.role === role).length;
  log(`text: ${count('tag')} tag plates, ${count('info')} info texts, ${count('stencil')} line stencils, ${count('label')} battery-limit labels (Blender text objects)`);
  log(`bands: ${rep.bands.count} colour bands on ${rep.bands.lines.join(', ')} (${rep.bands.fluids.join(', ')})`);
}

export async function main(argv) {
  const opts = { positional: [] };
  const flags = new Set(['--dry-run', '--no-fetch', '--gate', '--cutouts']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (flags.has(a)) opts[a.slice(2).replace(/-([a-z])/gu, (_, c) => c.toUpperCase())] = true;
    else if (a.startsWith('--')) opts[a.slice(2)] = argv[++i];
    else opts.positional.push(a);
  }
  if (!opts.positional[0] || !opts.out) {
    console.error('usage: render.mjs <export dir> --out <dir> [--assembly <dir>] [--plant plant.json] [--shots hero,operator,macro] [--size 1600x1067] [--samples n] [--tier draft|final] [--macro <tag>] [--exposure -0.25] [--dry-run] [--no-fetch] [--gate] [--scene plant_v1.blend] | --cutouts [--only <id,id>]');
    return EXIT.usage;
  }
  try {
    const r = await renderPlant(opts.positional[0], opts.out, {
      assembly: opts.assembly, plant: opts.plant, shots: opts.shots?.split(','), size: opts.size, samples: opts.samples, tier: opts.tier, macro: opts.macro,
      exposure: opts.exposure, dryRun: !!opts.dryRun, fetch: !opts.noFetch, gate: !!opts.gate, scene: opts.scene, timeout: opts.timeout, cutouts: !!opts.cutouts, only: opts.only?.split(','),
    });
    summary(r, console.log);
    if (opts.cutouts && r.code === EXIT.ok) console.log(`cutouts: part pictures and parts.json in ${resolve(opts.out)}`);
    for (const [s, f] of Object.entries(r.files)) console.log(`render: ${s} ${f}`);
    r.gate.forEach((l) => console.log(l));
    return r.code;
  } catch (e) {
    console.log(`render: ${e.message}`);
    return e.code ?? EXIT.job;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(await main(process.argv.slice(2)));
