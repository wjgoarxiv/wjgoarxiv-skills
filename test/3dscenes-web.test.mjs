import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { preflight } from '../plugins/3dscenes/skills/3d-web/assets/kit/preflight.js';
import { countOutputPasses } from '../plugins/3dscenes/skills/3d-web/assets/kit/hooks.js';
import { judge, loadBudgets } from '../plugins/3dscenes/lib/web/perf.mjs';
import { checkDecoder, checkLoaders, checkSections } from '../plugins/3dscenes/skills/3d-web/scripts/gltf.mjs';
import { capture, SOFTWARE } from '../plugins/3dscenes/lib/web/capture.mjs';
import { findChrome } from '../plugins/3dscenes/lib/web/deps.mjs';

const FIX = new URL('./fixtures/3dscenes/web/', import.meta.url).pathname;
const tmp = () => mkdtempSync(join(tmpdir(), '3dscenes-web-'));
const chrome = findChrome();
const real = { skip: process.env.THREEDSCENES_SKIP_BROWSER ? 'THREEDSCENES_SKIP_BROWSER is set' : chrome ? false : 'no Chrome or Chromium found', timeout: 300000 };
const sceneOf = (objs) => ({ traverseVisible: (fn) => objs.forEach(fn) });
const run = async (page, o = {}) => {
  const lines = [];
  try { await capture({ pageDir: join(FIX, page), out: join(tmp(), 'shot.png'), size: [320, 200], log: (l) => lines.push(l), ...o }); return { code: 0, lines }; } catch (e) { return { code: e.code, msg: e.message, lines }; }
};

test('preflight: an unsupported material, points and an unknown light are refused; ambient light only warns', () => {
  const bad = preflight(sceneOf([
    { isMesh: true, name: 'toon', material: { type: 'MeshToonMaterial' } },
    { isMesh: true, name: 'ok', material: [{ type: 'MeshPhysicalMaterial' }] },
    { isPoints: true, type: 'Points', name: 'dust' },
    { isLight: true, type: 'AmbientLight', name: 'amb' },
  ]));
  assert.equal(bad.ok, false);
  assert.equal(bad.problems.length, 2);
  assert.match(bad.problems[0], /^toon: MeshToonMaterial is not traced/u);
  assert.match(bad.warnings[0], /AmbientLight adds nothing/u);
  assert.equal(preflight(sceneOf([{ isMesh: true, material: { type: 'MeshStandardMaterial' } }, { isLight: true, type: 'RectAreaLight' }])).ok, true);
});

test('colour: one output conversion counts 1; an OutputPass twice or renderOutput() with the default transform counts 2', () => {
  assert.equal(countOutputPasses({}), 1);
  assert.equal(countOutputPasses({ composer: { passes: [{ isOutputPass: true }, { isOutputPass: true }] } }), 2);
  const ro = { isRenderOutputNode: true, getChildren: () => [] };
  assert.equal(countOutputPasses({ pipeline: { outputColorTransform: true, outputNode: { getChildren: () => [ro] } } }), 2);
  assert.equal(countOutputPasses({ pipeline: { outputColorTransform: false, outputNode: ro } }), 1);
});

test('perf: over the triangle budget fails; a software rasteriser is invalid, never pass', () => {
  const b = loadBudgets();
  const stats = { p50: 8, p95: 12, info: { triangles: 2_000_000, calls: 10, geometries: 5, textures: 4 } };
  assert.equal(judge(stats, b.desktop).status, 'fail');
  assert.match(judge(stats, b.desktop).lines[1], /over budget on triangles/u);
  assert.equal(judge({ ...stats, info: { ...stats.info, triangles: 1000 } }, b.desktop).status, 'pass');
  assert.equal(judge(stats, b.desktop, { software: true }).status, 'invalid');
  assert.ok(SOFTWARE.test('Google SwiftShader'));
  assert.ok(!SOFTWARE.test('apple metal-3'));
});

test('gltf: a Draco file without its loader wired fails; a decoder URL serving HTML fails; a missing section fails', async () => {
  const g = { extensionsRequired: ['KHR_draco_mesh_compression', 'KHR_texture_transform'] };
  assert.equal(checkLoaders(g, 'const l = new GLTFLoader();').ok, false);
  assert.equal(checkLoaders(g, 'l.setDRACOLoader(new DRACOLoader().setDecoderPath("/draco/"));').ok, true);
  const html = await checkDecoder('http://x/draco_decoder.js', async () => new Response('<!DOCTYPE html><title>404</title>', { status: 200 }));
  assert.equal(html.ok, false);
  assert.match(html.line, /with an HTML page/u);
  assert.equal((await checkDecoder('http://x/d.js', async () => new Response('var DracoDecoderModule=1;', { status: 200 }))).ok, true);
  const file = { nodes: [{ name: 'desk_set', children: [1] }, { name: 'desk' }] };
  assert.equal(checkSections(file, { sections: [{ name: 'desk_set', objects: ['desk'] }] }).ok, true);
  const miss = checkSections(file, { sections: [{ name: 'desk_set', objects: ['desk'] }, { name: 'armchair', objects: ['chair'] }] });
  assert.equal(miss.ok, false);
  assert.match(miss.lines[1], /armchair is missing from the file/u);
});

test('capture: a page that never signals ready fails with the timeout code', real, async () => {
  const r = await run('never-ready', { timeoutS: 4 });
  assert.equal(r.code, 4, r.msg);
  assert.match(r.msg, /never signalled ready/u);
});

test('capture: a page with two output conversions is refused', real, async () => {
  const r = await run('two-outputs');
  assert.equal(r.code, 5, r.msg);
  assert.ok(r.lines.some((l) => /output passes 2/u.test(l)), r.lines.join('\n'));
});

test('capture: the trace preflight refuses an unsupported material in the browser', real, async () => {
  const r = await run('unsupported');
  assert.equal(r.code, 5, r.msg);
  assert.match(r.msg, /trace preflight refused: .*MeshToonMaterial/u);
});

test('capture: a page over the mobile triangle budget fails perf', real, async () => {
  const r = await run('heavy', { perf: 'mobile' });
  assert.equal(r.code, 5, r.msg);
  assert.ok(r.lines.some((l) => /over budget on triangles/u.test(l)), r.lines.join('\n'));
  assert.ok(r.lines.some((l) => /^gpu: /u.test(l)));
});
