import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const dir = join(root, 'plugins/video-covers/skills/agentvfx');
const P = await import(join(dir, 'web-bindings/live-panel.js'));
const { checkPage, finalHits } = await import(join(dir, 'web-bindings/check-panel.mjs'));
const { freeze, readValues } = await import(join(dir, 'web-bindings/freeze.mjs'));

// A template as `agentvfx export-web` writes it: { fx: { INPUTS, X_AGENTVFX } }.
const fx = {
  INPUTS: [
    { NAME: 'groundColor', TYPE: 'color', DEFAULT: [0.02, 0.02, 0.04, 1] },
    { NAME: 'pitch', TYPE: 'float', MIN: 8, MAX: 80, DEFAULT: 30 },
    { NAME: 'tideSpeed', TYPE: 'float', MIN: 0, MAX: 3, DEFAULT: 0.6 },
    { NAME: 'kickPush', TYPE: 'float', MIN: 0, MAX: 4, DEFAULT: 1 },
    { NAME: 'bloomAmount', TYPE: 'float', MIN: 0, MAX: 2, DEFAULT: 0.5 },
    { NAME: 'tearAmount', TYPE: 'float', MIN: 0, MAX: 1, DEFAULT: 0 },
    { NAME: 'invert', TYPE: 'bool', DEFAULT: false },
    { NAME: 'screenMode', TYPE: 'long', MIN: 0, MAX: 2, DEFAULT: 1, VALUES: [0, 1, 2], LABELS: ['dots', 'lines', 'ascii'] },
    { NAME: 'center', TYPE: 'point2D', DEFAULT: [0.25, 0.75] },
    { NAME: 'cell0', TYPE: 'long', MIN: 0, MAX: 1499999999, DEFAULT: 0 },
    { NAME: 'inputImage', TYPE: 'image' },
  ],
  X_AGENTVFX: { audioBind: { kickPush: 'bass' }, presets: { a: { pitch: 50, invert: true }, b: {} } },
};

test('inputs are grouped by function, in a fixed order, and unsettable inputs get no control', () => {
  const { groups, entries } = P.inputGroups(fx);
  assert.deepEqual(groups.map((g) => g.name), ['Colour', 'Motion', 'Audio response', 'Glitch / FX', 'Post', 'Layout']);
  const where = (key) => groups.find((g) => g.params.some((p) => p.key === key)).name;
  assert.equal(where('groundColor'), 'Colour');
  assert.equal(where('tideSpeed'), 'Motion');
  assert.equal(where('kickPush'), 'Audio response', 'a parameter the template binds to audio');
  assert.equal(where('tearAmount'), 'Glitch / FX');
  assert.equal(where('bloomAmount'), 'Post');
  assert.equal(where('pitch'), 'Layout');
  assert.equal(entries.cell0, undefined, 'collage cell contents are not for a slider');
  assert.equal(entries.inputImage, undefined);
  assert.equal(P.groupOf('halftoneSize'), 'Layout', 'halftone is not a tone');
});

test('each input type becomes the right control, with its range, unit-free value and starting value', () => {
  const { groups, initial } = P.inputGroups(fx, { preset: 'a', params: { tideSpeed: 1.5 } });
  const param = (key) => groups.flatMap((g) => g.params).find((p) => p.key === key);
  assert.deepEqual([param('pitch').min, param('pitch').max, param('pitch').value, param('pitch').step], [8, 80, 50, 0.5], 'preset a over the default');
  assert.equal(param('tideSpeed').value, 1.5, 'a page param over the preset');
  assert.equal(param('invert').type, 'toggle');
  assert.equal(param('invert').value, true);
  assert.equal(param('groundColor').type, 'color');
  assert.equal(param('groundColor').value, '#05050a');
  assert.deepEqual([param('screenMode').type, param('screenMode').options, param('screenMode').value], ['select', ['dots', 'lines', 'ascii'], 'lines']);
  assert.deepEqual([param('center.x').value, param('center.y').value], [0.25, 0.75]);
  assert.equal(initial.pitch, 50);
});

test('stepFor gives a step near a 200th of the range, and a colour survives the round trip', () => {
  assert.equal(P.stepFor(0, 1), 0.005);
  assert.equal(P.stepFor(8, 80), 0.5);
  assert.equal(P.stepFor(0, 3200), 20);
  assert.equal(P.toHex([1, 0.5, 0]), '#ff8000');
  assert.deepEqual(P.fromHex('#ff8000', 0.5).map((v) => +v.toFixed(3)), [1, 0.502, 0, 0.5]);
});

test('a changed control becomes the params fx.set takes', () => {
  const { entries } = P.inputGroups(fx);
  assert.deepEqual(P.paramFor(entries.pitch, 'pitch', { pitch: 12 }), { pitch: 12 });
  assert.deepEqual(P.paramFor(entries.screenMode, 'screenMode', { screenMode: 'ascii' }), { screenMode: 2 });
  assert.deepEqual(P.paramFor(entries['center.y'], 'center.y', { 'center.x': 0.1, 'center.y': 0.9 }), { center: [0.1, 0.9] });
  assert.deepEqual(P.paramFor(entries.groundColor, 'groundColor', { groundColor: '#ffffff' }), { groundColor: [1, 1, 1, 1] });
});

test('the template presets become full panel values for the Presets list', () => {
  const sets = P.presetValues(fx);
  assert.deepEqual(Object.keys(sets), ['a', 'b']);
  assert.equal(sets.a.pitch, 50);
  assert.equal(sets.b.pitch, 30);
  assert.equal(sets.a.invert, true);
});

test('importing the module changes nothing, and the panel needs a page', () => {
  assert.equal(typeof globalThis.window, 'undefined');
  assert.deepEqual(Object.keys(P).sort(), ['GROUP_ORDER', 'fromHex', 'groupOf', 'inputGroups', 'mountPanel', 'paramFor', 'presetValues', 'stepFor', 'toHex']);
  assert.throws(() => P.mountPanel({ set() {} }, { templates: {}, template: 'x' }), /unknown template x/u);
});

test('check-panel passes a page that mounts the panel with both modules beside it, and fails the rest', () => {
  const page = '<script type="module">import { mountPanel } from "./live-panel.js";\nmountPanel(fx, { templates, template: "lattice" });</script>';
  const files = { 'live-panel.js': 'x', 'live-controls.js': 'x' };
  const read = (rel) => files[rel] ?? null;
  assert.equal(checkPage(page, read).ok, true);
  assert.equal(checkPage(page, () => null).ok, false);
  assert.match(checkPage(page, () => null).missing.join(), /live-panel\.js next to the page/u);
  assert.equal(checkPage('<script type="module">import { AgentVfx } from "./agentvfx.js";</script>', read).ok, false);
  const viaModule = checkPage('<script type="module" src="./main.js"></script>', (rel) => (rel === 'main.js' ? 'import { mountPanel } from "./live-panel.js"; mountPanel(a, b);' : files[rel] ?? null));
  assert.equal(viaModule.ok, true);
});

test('the skill makes the panel the default for live pages and keeps clips panel-free', () => {
  const md = readFileSync(join(dir, 'SKILL.md'), 'utf8');
  assert.match(md, /### Live controls \(tune with the panel, deliver without it\)/u);
  assert.match(md, /Colour, Motion, Audio response \(/u);
  assert.match(md, /A rendered clip \(step 4\), a silent loop \(step 7\) and any still never show it/u);
  assert.match(md, /"no controls", "컨트롤 빼줘"/u);
  assert.match(md, /check-panel\.mjs/u);
});

// A work folder as the skill describes it: a page with the TUNED constant and the panel block, the runtime, the templates, the two panel modules.
const bindings = join(dir, 'web-bindings');
const PAGE = [
  '<script type="module">',
  'import { AgentVfx } from "./agentvfx.js";',
  'import templates from "./templates.js";',
  'const TUNED = /* live-controls:values */ {} /* live-controls:values-end */;',
  'const fx = await AgentVfx.mount(hero, { templates, template: "lattice", preset: "a", params: TUNED });',
  '/* live-controls:start */',
  'import { mountPanel } from "./live-panel.js";',
  'mountPanel(fx, { templates, template: "lattice", preset: "a", params: TUNED });',
  '/* live-controls:end */',
  'window.__ready = true;',
  '</script>',
  '',
].join('\n');
function workDir() {
  const w = mkdtempSync(join(tmpdir(), 'agentvfx-freeze-'));
  writeFileSync(join(w, 'demo.html'), PAGE);
  writeFileSync(join(w, 'agentvfx.js'), 'export const AgentVfx = {};\n');
  writeFileSync(join(w, 'templates.js'), `export default ${JSON.stringify({ lattice: { fx } })};\n`);
  for (const f of ['live-panel.js', 'live-controls.js']) copyFileSync(join(bindings, f), join(w, f));
  return w;
}
const valuesFile = (values) => { const f = join(mkdtempSync(join(tmpdir(), 'agentvfx-values-')), 'values.json'); writeFileSync(f, JSON.stringify(values)); return f; };
const run = (script, ...args) => spawnSync(process.execPath, [join(bindings, script), ...args], { encoding: 'utf8' });

test('freeze turns the panel values into params, drops the panel block and modules, and leaves the work folder alone', async () => {
  const work = workDir();
  const out = join(mkdtempSync(join(tmpdir(), 'agentvfx-out-')), 'final');
  const before = readFileSync(join(work, 'demo.html'), 'utf8');
  const result = await freeze({ workDir: work, valuesFile: valuesFile({ storageKey: 'x', values: { pitch: 20, groundColor: '#ffffff', screenMode: 'ascii', 'center.x': 0.1, invert: true }, presets: {} }), outDir: out });
  assert.equal(result.ok, true);
  assert.deepEqual(result.params, { pitch: 20, groundColor: [1, 1, 1, 1], screenMode: 2, center: [0.1, 0.75], invert: true }, 'a point keeps the axis the file did not name');
  const page = readFileSync(join(out, 'demo.html'), 'utf8');
  assert.match(page, /const TUNED = \/\* live-controls:values \*\/ \{"pitch":20,.*\} \/\* live-controls:values-end \*\/;/u);
  assert.match(page, /params: TUNED \}\);\nwindow\.__ready = true;/u, 'the page keeps its own mount and its later code');
  assert.doesNotMatch(page, /mountPanel|live-panel|live-controls:start|import \{ mountPanel/u);
  assert.equal(existsSync(join(out, 'live-panel.js')), false);
  assert.equal(existsSync(join(out, 'live-controls.js')), false);
  assert.equal(readFileSync(join(out, 'templates.js'), 'utf8'), readFileSync(join(work, 'templates.js'), 'utf8'), 'other files are copied as they are');
  assert.equal(readFileSync(join(work, 'demo.html'), 'utf8'), before, 'the work folder is never edited');
  assert.deepEqual(finalHits(out), []);
  assert.ok(finalHits(work).length > 0, 'the work copy still carries the panel');
});

test('freeze refuses keys the template has no control for, an existing or inner out folder, and a page without the markers', async () => {
  const work = workDir();
  const out = join(mkdtempSync(join(tmpdir(), 'agentvfx-out-')), 'final');
  await assert.rejects(freeze({ workDir: work, valuesFile: valuesFile({ values: { pitch: 20, nope: 1, cell0: 3 } }), outDir: out }), /no control for: nope, cell0/u);
  assert.equal(existsSync(out), false, 'nothing is written when a key is refused');
  const res = run('freeze.mjs', work, '--values', valuesFile({ pitch: 1, nope: 1 }), '--out', out);
  assert.equal(res.status, 2);
  assert.match(res.stderr, /nope/u);
  await assert.rejects(freeze({ workDir: work, valuesFile: valuesFile({}), outDir: join(work, 'inner') }), /new folder outside the work dir/u);
  await assert.rejects(freeze({ workDir: work, valuesFile: valuesFile({}), outDir: work }), /new folder outside the work dir/u);
  mkdirSync(out); writeFileSync(join(out, 'x'), '1');
  await assert.rejects(freeze({ workDir: work, valuesFile: valuesFile({}), outDir: out }), /already holds files/u);
  const bare = workDir();
  writeFileSync(join(bare, 'demo.html'), PAGE.replace(/\/\* live-controls:values \*\/.*\/\* live-controls:values-end \*\//u, '{}'));
  await assert.rejects(freeze({ workDir: bare, valuesFile: valuesFile({}), outDir: join(tmpdir(), `agentvfx-never-${process.pid}`) }), /marker/u);
  assert.deepEqual(readValues('{"pitch":3}'), { pitch: 3 });
  assert.deepEqual(readValues('{"values":{"pitch":3}}'), { pitch: 3 });
});

test('freeze fails with exit 5 and keeps no folder when a call to the panel sits outside the markers', () => {
  const work = workDir();
  writeFileSync(join(work, 'demo.html'), `${PAGE}<script type="module">import { mountPanel } from "./live-panel.js"; mountPanel(fx, {});</script>\n`);
  const out = join(mkdtempSync(join(tmpdir(), 'agentvfx-out-')), 'final');
  const res = run('freeze.mjs', work, '--values', valuesFile({ pitch: 20 }), '--out', out);
  assert.equal(res.status, 5);
  assert.match(res.stdout, /FAIL demo\.html:\d+: mountPanel\(/u);
  assert.equal(existsSync(out), false);
});

test('the final check fails a folder with any trace of the panel (exit 5, one line per hit) and passes the frozen one', async () => {
  const work = workDir();
  const traced = run('check-panel.mjs', work, '--final');
  assert.equal(traced.status, 5);
  assert.match(traced.stdout, /FAIL live-panel\.js: the panel module file itself/u);
  assert.match(traced.stdout, /FAIL demo\.html:\d+: mountPanel\(/u);
  assert.match(traced.stdout, /FAIL demo\.html:\d+: live-controls:start marker/u);
  for (const [text, trace] of [['createControls({})', 'createControls('], ['<div data-live-controls></div>', 'data-live-controls'], ['x = window.__liveControls', '__liveControls'], ['<script src="live-controls.js">', 'live-controls.js']]) {
    const d = mkdtempSync(join(tmpdir(), 'agentvfx-final-'));
    writeFileSync(join(d, 'demo.html'), text);
    const r = run('check-panel.mjs', join(d, 'demo.html'), '--final');
    assert.equal(r.status, 5, trace);
    assert.ok(r.stdout.includes(`demo.html:1: ${trace}`), trace);
  }
  const out = join(mkdtempSync(join(tmpdir(), 'agentvfx-out-')), 'final');
  assert.equal(run('freeze.mjs', work, '--values', valuesFile({ pitch: 20 }), '--out', out).status, 0);
  for (const cmd of [['check-panel.mjs', out, '--final'], ['freeze.mjs', 'check', out]]) {
    const ok = run(...cmd);
    assert.equal(ok.status, 0, cmd.join(' '));
    assert.match(ok.stdout, /^PASS /u);
  }
  assert.equal(run('check-panel.mjs', work).status, 0, 'the work copy still passes the work check, so the panel works there');
});

test('the skill and the bindings README say tune, freeze, deliver and that a deliverable with the panel fails the final check', () => {
  const md = readFileSync(join(dir, 'SKILL.md'), 'utf8');
  assert.match(md, /#### Freeze \(tune, freeze, deliver\)/u);
  assert.match(md, /freeze\.mjs out\/web --values values\.json --out out\/web-final/u);
  assert.match(md, /check-panel\.mjs out\/web-final --final/u);
  assert.match(md, /a deliverable that fails the final check is not done/u);
  assert.match(md, /live-controls:start/u);
  const readme = readFileSync(join(bindings, 'README.md'), 'utf8');
  assert.match(readme, /### Tune, freeze, deliver/u);
  assert.match(readme, /node freeze\.mjs <work-dir> --values values\.json --out <final-dir>/u);
});
