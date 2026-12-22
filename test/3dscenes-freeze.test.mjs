import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { capture } from '../plugins/3dscenes/lib/web/capture.mjs';
import { findChrome } from '../plugins/3dscenes/lib/web/deps.mjs';
import { readFrame } from '../plugins/3dscenes/lib/checks/pixels.mjs';
import { bundleRuntime, checkFinal, freeze, readValues } from '../plugins/3dscenes/skills/3d-web/scripts/freeze.mjs';
import { ensureDeps } from '../plugins/3dscenes/lib/web/deps.mjs';

const KIT = new URL('../plugins/3dscenes/skills/3d-web/assets/kit/', import.meta.url).pathname;
const FREEZE = new URL('../plugins/3dscenes/skills/3d-web/scripts/freeze.mjs', import.meta.url).pathname;
const tmp = () => mkdtempSync(join(tmpdir(), '3dscenes-freeze-'));
const chrome = findChrome();
const real = { skip: process.env.THREEDSCENES_SKIP_BROWSER ? 'THREEDSCENES_SKIP_BROWSER is set' : chrome ? false : 'no Chrome or Chromium found', timeout: 300000 };
const VALUES = { exposure: 0.6, tone: 'Neutral', key: 4, keyAzimuth: -50, fill: 0.5, shadow: 0.7, fov: 42, orbit: 25, dolly: 0.8 };

/** A one-box GLB, so the starter page has something to light. */
function boxGlb() {
  const p = [], n = [], idx = [];
  const faces = [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]];
  for (const [nn, u, v] of faces) {
    const b = p.length / 3;
    for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(...[0, 1, 2].map((i) => (nn[i] + u[i] * a + v[i] * c) * 0.5)); n.push(...nn); }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const pos = Buffer.from(new Float32Array(p).buffer), nor = Buffer.from(new Float32Array(n).buffer), ind = Buffer.from(new Uint16Array(idx).buffer);
  const bin = Buffer.concat([pos, nor, ind, Buffer.alloc(0)]);
  const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, rotation: [0, 0.3826834, 0, 0.9238795], translation: [0, 0.5, 0] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.8, 0.25, 0.15, 1], roughness: 0.4, metallicFactor: 0 } }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 24, type: 'VEC3', min: [-0.5, -0.5, -0.5], max: [0.5, 0.5, 0.5] }, { bufferView: 1, componentType: 5126, count: 24, type: 'VEC3' }, { bufferView: 2, componentType: 5123, count: 36, type: 'SCALAR' }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pos.length, target: 34962 }, { buffer: 0, byteOffset: pos.length, byteLength: nor.length, target: 34962 }, { buffer: 0, byteOffset: pos.length + nor.length, byteLength: ind.length, target: 34963 }],
    buffers: [{ byteLength: bin.length }] };
  const js = Buffer.from(JSON.stringify(json));
  const jsPad = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
  const binPad = Buffer.concat([bin, Buffer.alloc((4 - bin.length % 4) % 4)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jsPad.length + 8 + binPad.length, 8);
  const c1 = Buffer.alloc(8); c1.writeUInt32LE(jsPad.length, 0); c1.writeUInt32LE(0x4e4f534a, 4);
  const c2 = Buffer.alloc(8); c2.writeUInt32LE(binPad.length, 0); c2.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, c1, jsPad, c2, binPad]);
}

/** A work site made from the kit page, with the panel module copied beside it the way a hand-built site would. */
function workSite() {
  const dir = tmp();
  copyFileSync(join(KIT, 'page.html'), join(dir, 'index.html'));
  mkdirSync(join(dir, 'kit'));
  copyFileSync(join(KIT, 'live-controls.js'), join(dir, 'kit', 'live-controls.js'));
  writeFileSync(join(dir, 'box.glb'), boxGlb());
  return dir;
}
const writeValues = (v) => { const f = join(tmp(), 'values.json'); writeFileSync(f, JSON.stringify(v)); return f; };
const run = (...args) => spawnSync(process.execPath, [FREEZE, ...args], { encoding: 'utf8' });
const pixels = (path) => Buffer.from(readFrame(path, { maxW: 0 }).data);

test('freeze: the kit page keeps its panel code between markers and its tunable defaults in one values object', () => {
  const src = readFileSync(join(KIT, 'page.html'), 'utf8');
  assert.match(src, /const TUNED = \/\* live-controls:values \*\/ \{.*\} \/\* live-controls:values-end \*\/;/u);
  assert.equal((src.match(/live-controls:start/gu) ?? []).length, (src.match(/live-controls:end/gu) ?? []).length);
  const outside = src.replace(/[ \t]*(?:\/\*|<!--) live-controls:start (?:\*\/|-->)[\s\S]*?(?:\/\*|<!--) live-controls:end (?:\*\/|-->)[ \t]*\n?/gu, '');
  for (const word of ['createControls', 'mountPanel', 'data-live-controls', 'live-controls.js', 'live-panel.js']) assert.ok(!outside.includes(word), `${word} sits outside the markers`);
  assert.match(outside, /const apply = \(v, key\)/u);
});

test('freeze: writes a new folder with the values as constants, no panel code and no panel file; the work copy is untouched', () => {
  const work = workSite();
  const before = readFileSync(join(work, 'index.html'), 'utf8');
  const out = join(tmp(), 'final');
  const r = run(work, '--values', writeValues(VALUES), '--out', out);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /freeze check: pass/u);
  const page = readFileSync(join(out, 'index.html'), 'utf8');
  const m = /live-controls:values \*\/ (\{.*\}) \/\* live-controls:values-end/u.exec(page);
  assert.deepEqual(JSON.parse(m[1]), { ...JSON.parse(/live-controls:values \*\/ (\{.*\}) \/\* live-controls:values-end/u.exec(before)[1]), ...VALUES });
  assert.ok(existsSync(join(out, 'box.glb')) && readFileSync(join(out, 'box.glb')).equals(readFileSync(join(work, 'box.glb'))), 'other files are copied byte for byte');
  assert.ok(!existsSync(join(out, 'kit', 'live-controls.js')), 'the panel module is left out');
  assert.equal(readFileSync(join(work, 'index.html'), 'utf8'), before, 'the work copy is not edited');
  assert.equal(checkFinal(out).ok, true);
  assert.equal(run('check', out).status, 0);
});

test('freeze: the panel export format is accepted; unknown keys, an existing output folder and the work folder itself are refused with exit 2', () => {
  const work = workSite();
  assert.deepEqual(readValues(writeValues({ storageKey: 'x', values: { exposure: 1 }, presets: {} })), { exposure: 1 });
  const bad = run(work, '--values', writeValues({ exposure: 1, glow: 3, sparkle: 1 }), '--out', join(tmp(), 'final'));
  assert.equal(bad.status, 2);
  assert.match(bad.stdout, /unknown keys in the values file: glow, sparkle/u);
  const taken = tmp();
  writeFileSync(join(taken, 'keep.txt'), 'x');
  assert.equal(run(work, '--values', writeValues(VALUES), '--out', taken).status, 2);
  assert.equal(run(work, '--values', writeValues(VALUES), '--out', work).status, 2);
  assert.equal(run(work, '--values', writeValues(VALUES), '--out', join(work, 'final')).status, 2);
  assert.equal(run(work).status, 2);
});

test('freeze: a site with no values object or with unbalanced markers is refused', () => {
  const none = tmp();
  writeFileSync(join(none, 'index.html'), '<script>createControls({})</script>');
  assert.throws(() => freeze(none, {}, join(tmp(), 'o')), /no live-controls:values object/u);
  const open = tmp();
  writeFileSync(open + '/index.html', '<script>/* live-controls:start */ createControls({})\nconst T = /* live-controls:values */ {"a":1} /* live-controls:values-end */;</script>');
  assert.throws(() => freeze(open, {}, join(tmp(), 'o')), /unbalanced/u);
});

test('freeze check: every leftover panel string is listed with file and line and exits 5', () => {
  const dir = tmp();
  writeFileSync(join(dir, 'index.html'), '<div data-live-controls></div>\n<script>\nmountPanel(x);\n/* live-controls:start */\n</script>\n');
  writeFileSync(join(dir, 'live-panel.js'), 'export const x = 1;\n');
  writeFileSync(join(dir, 'app.js'), "import { createControls } from './live-controls.js';\ncreateControls({});\n");
  const r = run('check', dir);
  assert.equal(r.status, 5);
  for (const hit of ['index.html:1: data-live-controls', 'index.html:3: mountPanel(', 'index.html:4: live-controls:start', 'live-panel.js: the panel module file', 'app.js:1: live-controls.js', 'app.js:2: createControls(']) assert.ok(r.stdout.includes(hit), `${hit}\n${r.stdout}`);
  assert.equal(run('check', join(dir, 'nope')).status, 2);
  const clean = tmp();
  writeFileSync(join(clean, 'index.html'), '<p>ok</p>');
  assert.equal(run('check', clean).status, 0);
});

test('freeze: the work page checks as failing and its frozen copy renders the same pixels as the work page tuned to the same values', real, async () => {
  const work = workSite();
  const out = join(tmp(), 'final');
  assert.equal(run('check', work).status, 5, 'the work copy carries the panel');
  assert.equal(run(work, '--values', writeValues(VALUES), '--out', out).status, 0);
  const dir = tmp();
  const lines = [];
  const finalPng = join(dir, 'final.png');
  await capture({ pageDir: out, out: finalPng, query: 'model=box.glb', size: [640, 400], log: (l) => lines.push(l) });
  assert.ok(lines.some((l) => /output passes 1/u.test(l)) && lines.some((l) => /console: 0 errors/u.test(l)), lines.join('\n'));
  // the frozen page has no panel for the harness to hide, and still answers with a ready signal and no report
  const { openPage } = await import('../plugins/3dscenes/lib/web/capture.mjs');
  const { ensureDeps } = await import('../plugins/3dscenes/lib/web/deps.mjs');
  const vendor = ensureDeps({ log() {} });
  const frozen = await openPage({ pageDir: out, query: 'model=box.glb', size: [640, 400], vendor, chrome });
  try {
    assert.equal(await frozen.page.evaluate(() => ({ r: window.__liveControls ?? null, n: document.querySelectorAll('[data-live-controls], #live-controls').length })).then((x) => JSON.stringify(x)), '{"r":null,"n":0}');
    assert.equal(await frozen.page.evaluate(() => window.__3d.state().colour.toneMapping), 'Neutral');
  } finally { await frozen.close(); }
  // the work page, tuned by dragging the panel to the same values, then hidden
  const workPng = join(dir, 'work.png');
  const w = await openPage({ pageDir: work, query: 'model=box.glb', size: [640, 400], vendor, chrome });
  try {
    const { page } = w;
    await page.getByLabel('Exposure').fill('0.6');
    await page.getByLabel('Tone curve').selectOption('Neutral');
    await page.getByLabel('Key light').fill('4');
    await page.getByLabel('Key direction').fill('-50');
    await page.getByLabel('Room fill').fill('0.5');
    await page.getByLabel('Floor shadow').fill('0.7');
    await page.getByLabel('Field of view').fill('42');
    await page.getByLabel('Orbit').fill('25');
    await page.getByLabel('Dolly (distance)').fill('0.8');
    await page.evaluate(() => { window.__3d.pause(true); window.__liveControls.hide(); });
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__3d.frame());
    await page.locator('canvas').screenshot({ path: workPng });
  } finally { await w.close(); }
  const a = pixels(workPng), b = pixels(finalPng);
  assert.equal(a.length, b.length);
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  assert.ok(sum / a.length < 0.5, `mean absolute difference ${sum / a.length}`);
  // control: the untuned page really looks different, so the comparison can fail
  const plain = join(dir, 'plain.png');
  await capture({ pageDir: work, out: plain, query: 'model=box.glb&controls=0', size: [640, 400], log: () => {} });
  let d = 0;
  const c = pixels(plain);
  for (let i = 0; i < c.length; i++) d += Math.abs(c[i] - b[i]);
  assert.ok(d / c.length > 5, 'tuned and untuned pages should differ');
});

test('freeze bundle: the final folder carries the kit and the three.js files it reaches, never the panel, and the path tracer only on request', { timeout: 600000 }, () => {
  const d = mkdtempSync(join(tmpdir(), '3ds-bundle-'));
  mkdirSync(join(d, 'work'));
  copyFileSync('plugins/3dscenes/skills/3d-web/assets/kit/page.html', join(d, 'work', 'index.html'));
  freeze(join(d, 'work'), {}, join(d, 'final'));
  const nm = ensureDeps({ log: () => {} });
  const copied = bundleRuntime(join(d, 'final'), { nodeModules: nm });
  for (const f of ['kit/hooks.js', 'kit/env.js', 'vendor/three/build/three.webgpu.js', 'vendor/three/build/three.core.js',
    'vendor/three/examples/jsm/loaders/GLTFLoader.js', 'vendor/three/examples/jsm/utils/BufferGeometryUtils.js',
    'vendor/three/examples/jsm/controls/OrbitControls.js']) assert.ok(copied.includes(f), `bundled ${f}`);
  assert.ok(!copied.some((f) => /live-controls|live-panel|trace\.js|pathtracer/u.test(f)), copied.join(', '));
  assert.ok(checkFinal(join(d, 'final')).ok);
  assert.doesNotMatch(readFileSync(join(d, 'final', 'index.html'), 'utf8'), /"\/vendor\/|from '\/kit\//u, 'relative paths only');
  const traced = bundleRuntime(join(d, 'final'), { nodeModules: nm, withTrace: true });
  assert.ok(traced.includes('kit/trace.js') && traced.some((f) => f.startsWith('vendor/three-gpu-pathtracer/src/')));
});
