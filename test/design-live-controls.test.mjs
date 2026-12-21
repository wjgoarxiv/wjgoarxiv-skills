// design:frontend-ui-ux live controls: the interface probe fails a work copy with no live panel (LC-001) unless the brief opted out;
// with --final it fails a delivered page that still has one (LC-002); freeze-controls.mjs turns the first into the second. No browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { decideFinalControls, decideLiveControls, judgeRendered, readLiveControls, scanFinal, staticLiveControls, withControlsOff } from '../plugins/design/skills/frontend-ui-ux/scripts/interface-probe-live.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const SKILL = path.join(ROOT, 'plugins/design/skills/frontend-ui-ux');
const PROBE = path.join(SKILL, 'scripts/interface-probe.mjs');

const page = (body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>t</title></head><body><h1>t</h1>${body}</body></html>`;
const WITH_PANEL = page(`<script type="module">import { createControls } from './live-controls.js';
createControls({ title: 'Page', storageKey: 'k', groups: [{ name: 'Colour', params: [] }], onChange() {} });</script>`);
const EMPTY_GROUPS = page(`<script>LiveControls.createControls({ storageKey: 'k', groups: [], onChange() {} });</script>`);
const IMPORT_ONLY = page(`<script type="module">import { createControls } from './live-controls.js';</script>`);
const OPTED_OUT = page('<meta name="live-controls" content="off">');

function project(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'live-controls-'));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), text);
  }
  return dir;
}

function probe(dir, ...extra) {
  const run = spawnSync(process.execPath, [PROBE, path.join(dir, 'index.html'), '--static', '--json', '--out', path.join(dir, 'out'), ...extra], { encoding: 'utf8' });
  const json = JSON.parse(run.stdout.slice(run.stdout.indexOf('{')));
  return { json, live: json.findings.filter((f) => f.rule === 'LC-001'), status: json.manifest.live_controls };
}

test('the source check needs a createControls call with at least one group', () => {
  const one = (html, extra = {}) => { const dir = project({ 'index.html': html, ...extra }); return staticLiveControls([path.join(dir, 'index.html')], dir); };
  assert.equal(one(WITH_PANEL).found, true);
  assert.match(one(WITH_PANEL).at, /^index\.html:\d+$/u);
  assert.equal(one(EMPTY_GROUPS).found, false);
  assert.match(one(EMPTY_GROUPS).problem, /without a group/u);
  assert.equal(one(IMPORT_ONLY).found, false);
  assert.match(one(IMPORT_ONLY).problem, /no createControls/u);
  assert.equal(one(page('<script>function createControls(opts) { return opts.groups; }</script>')).found, false, 'a definition is not a use');
  assert.equal(one(OPTED_OUT).optOut, 'index.html');
});

test('the module file itself never counts as a page that uses it', () => {
  const dir = project({ 'live-controls.js': 'export function createControls(o) {}\n// createControls({ groups: [{ name: "x" }] })\n' });
  assert.equal(staticLiveControls([path.join(dir, 'live-controls.js')], dir).found, false);
});

test('a page with no panel fails with LC-001 HIGH, a page with one passes, an opt-out is recorded', () => {
  const none = probe(project({ 'index.html': page('<p>hi</p>') }));
  assert.equal(none.live.length, 1);
  assert.equal(none.live[0].severity, 'HIGH');
  assert.equal(none.status.status, 'fail');
  const ok = probe(project({ 'index.html': WITH_PANEL, 'live-controls.js': 'export function createControls() {}\n' }));
  assert.equal(ok.live.length, 0);
  assert.equal(ok.status.status, 'not-verified', 'source alone cannot read window.__liveControls');
  assert.ok(ok.json.manifest.not_verified.some((n) => n.rule === 'LC-001'));
  const flag = probe(project({ 'index.html': page('<p>hi</p>') }), '--no-live-controls');
  assert.equal(flag.live.length, 0);
  assert.equal(flag.status.status, 'opt-out');
  const meta = probe(project({ 'index.html': OPTED_OUT }));
  assert.equal(meta.status.status, 'opt-out');
});

test('the rendered read must show params, presets, before/after and a hidden panel', () => {
  const good = { present: true, params: 3, groups: ['Colour'], presets: true, compare: true, rootFound: true, visible: false };
  assert.equal(judgeRendered(good), null);
  assert.match(judgeRendered({ ...good, present: false }).value, /not set/u);
  assert.match(judgeRendered({ ...good, params: 0 }).value, /params 0/u);
  assert.match(judgeRendered({ ...good, compare: false }).value, /compare false/u);
  assert.match(judgeRendered({ ...good, visible: true }).value, /visible with \?controls=0/u);
  const source = { found: true, at: 'index.html:3', problem: null, optOut: null };
  assert.equal(decideLiveControls({ source, rendered: good }).status, 'pass');
  assert.equal(decideLiveControls({ source, rendered: { ...good, params: 0 } }).status, 'fail');
  assert.equal(decideLiveControls({ source: { ...source, found: false, problem: 'x' }, rendered: good }).status, 'fail', 'both halves must pass');
  assert.equal(decideLiveControls({ source: null, rendered: good }).status, 'pass', 'a URL target has only the rendered read');
  assert.equal(decideLiveControls({ optOut: 'flag', source: null, rendered: null }).status, 'opt-out');
});

test('the probe opens the page with the panel hidden, and the in-page read is self-contained', () => {
  assert.equal(withControlsOff('http://127.0.0.1:4000/index.html'), 'http://127.0.0.1:4000/index.html?controls=0');
  assert.equal(withControlsOff('http://x/p?a=1#top'), 'http://x/p?a=1&controls=0#top');
  assert.equal(typeof readLiveControls, 'function');
  assert.doesNotMatch(readLiveControls.toString(), /\bimport\b|\brequire\b/u);
  const probeSource = readFileSync(PROBE, 'utf8');
  assert.match(probeSource, /\["open", withControlsOff\(url\)\]/u);
});

test('the skill says it: default rule, opt-out, groups in the reply, the reference and the probe flag', () => {
  const skill = readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8');
  assert.match(skill, /### Live controls by default/u);
  assert.match(skill, /--no-live-controls/u);
  assert.match(skill, /references\/live-controls\.md/u);
  assert.match(skill, /groups and parameters in one short reply line/u);
  const ref = readFileSync(path.join(SKILL, 'references/live-controls.md'), 'utf8');
  for (const word of ['accent', 'type scale', 'spacing density', 'radius', 'motion speed', 'value ranges', '?controls=0', 'LC-001']) {
    assert.ok(ref.toLowerCase().includes(word.toLowerCase()), word);
  }
  const playbook = readFileSync(path.join(ROOT, 'plugins/design/skills/visual-qa/references/capture-playbook.md'), 'utf8');
  assert.match(playbook, /live-controls panel counts/u);
});

// ---- freeze: tune with the panel, freeze, deliver ----------------------------------------------------
const FREEZE = path.join(SKILL, 'scripts/freeze-controls.mjs');
const WORK_PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>t</title></head><body><h1>t</h1>
<!-- live-controls:start -->
<p class="note">panel help</p>
<!-- live-controls:end -->
<script type="module">
/* live-controls:start */
import { createControls } from './live-controls.js';
/* live-controls:end */
const TUNED = /* live-controls:values */ { "accent": "#2f6f4f", "radius": 8 } /* live-controls:values-end */;
function apply(v) { document.documentElement.style.setProperty('--c-accent', v.accent); }
apply(TUNED);
/* live-controls:start */
createControls({ title: 'Page', storageKey: 'k', groups: [{ name: 'Colour', params: [{ key: 'accent', value: TUNED.accent }] }], onChange: apply });
/* live-controls:end */
</script></body></html>
`;
const MODULE = 'export function createControls() { document.body.setAttribute("data-live-controls", ""); }\n';

function freezeRun(...args) {
  const run = spawnSync(process.execPath, [FREEZE, ...args], { encoding: 'utf8' });
  return { code: run.status, out: run.stdout };
}
function workDir(extra = {}) {
  return project({ 'index.html': WORK_PAGE, 'live-controls.js': MODULE, 'assets/logo.bin': 'a\u0000b', ...extra });
}
const valuesFile = (obj) => { const dir = mkdtempSync(path.join(tmpdir(), 'values-')); const file = path.join(dir, 'values.json'); writeFileSync(file, JSON.stringify(obj)); return file; };
const freshOut = () => path.join(mkdtempSync(path.join(tmpdir(), 'final-')), 'final');

test('freeze writes the values, drops every panel block and the module, and the final check passes', () => {
  const work = workDir();
  const out = freshOut();
  const run = freezeRun(work, '--values', valuesFile({ accent: '#b3541e', radius: 20 }), '--out', out);
  assert.equal(run.code, 0, run.out);
  assert.match(run.out, /^OK: /mu);
  const html = readFileSync(path.join(out, 'index.html'), 'utf8');
  assert.match(html, /\/\* live-controls:values \*\/ \{"accent":"#b3541e","radius":20\} \/\* live-controls:values-end \*\//u);
  assert.doesNotMatch(html, /createControls|live-controls\.js|live-controls:start|panel help/u);
  assert.match(html, /apply\(TUNED\);/u, 'the page keeps applying its tuned values');
  assert.equal(existsSync(path.join(out, 'live-controls.js')), false);
  assert.equal(readFileSync(path.join(out, 'assets/logo.bin'), 'utf8'), 'a\u0000b', 'other files are copied as they are');
  assert.match(readFileSync(path.join(work, 'index.html'), 'utf8'), /createControls/u, 'the work copy is left alone');
  assert.equal(freezeRun('check', out).code, 0);
  assert.equal(freezeRun('check', work).code, 5, 'the work copy is not a deliverable');
});

test('keys left out of the values file keep their tuned value', () => {
  const out = freshOut();
  assert.equal(freezeRun(workDir(), '--values', valuesFile({ radius: 3 }), '--out', out).code, 0);
  assert.match(readFileSync(path.join(out, 'index.html'), 'utf8'), /\{"accent":"#2f6f4f","radius":3\}/u);
});

test('freeze refuses unknown keys, a missing values marker, unpaired markers and a used folder, each with exit 2', () => {
  const unknown = freezeRun(workDir(), '--values', valuesFile({ accent: '#fff', glow: 1, blur: 2 }), '--out', freshOut());
  assert.equal(unknown.code, 2);
  assert.match(unknown.out, /glow, blur/u);
  const noMarker = freezeRun(workDir({ 'index.html': page('<p>x</p>') }), '--values', valuesFile({}), '--out', freshOut());
  assert.equal(noMarker.code, 2);
  assert.match(noMarker.out, /no \/\* live-controls:values \*\//u);
  const unpaired = freezeRun(workDir({ 'index.html': WORK_PAGE.replace('/* live-controls:end */\nconst', 'const') }), '--values', valuesFile({}), '--out', freshOut());
  assert.equal(unpaired.code, 2);
  assert.match(unpaired.out, /unbalanced/u);
  const used = freshOut();
  mkdirSync(used, { recursive: true });
  writeFileSync(path.join(used, 'x.txt'), 'x');
  assert.equal(freezeRun(workDir(), '--values', valuesFile({}), '--out', used).code, 2);
  const work = workDir();
  assert.equal(freezeRun(work, '--values', valuesFile({}), '--out', path.join(work, 'final')).code, 2, 'never inside or in place');
  assert.equal(freezeRun(work, '--values', valuesFile({}), '--out', work).code, 2);
  assert.deepEqual(readdirSync(work).sort(), ['assets', 'index.html', 'live-controls.js'], 'a refused freeze writes nothing');
  assert.equal(freezeRun().code, 2);
});

test('a trace outside a marked block fails the freeze with exit 5 and one line per hit', () => {
  const stray = WORK_PAGE.replace('<h1>t</h1>', '<h1>t</h1><script src="live-panel.js"></script>');
  const run = freezeRun(workDir({ 'index.html': stray }), '--values', valuesFile({}), '--out', freshOut());
  assert.equal(run.code, 5);
  assert.match(run.out, /^index\.html:\d+ still has live-panel\.js$/mu);
  assert.match(run.out, /FAIL: 1 trace/u);
});

test('the final check names each pattern it looks for', () => {
  for (const pattern of ['createControls(', 'mountPanel(', 'data-live-controls', 'live-controls.js', 'live-panel.js', 'live-controls:start']) {
    const dir = project({ 'a/b.html': `<p>ok</p>\n<x ${pattern}>\n` });
    const run = freezeRun('check', dir);
    assert.equal(run.code, 5, pattern);
    assert.ok(run.out.includes(`a/b.html:2 still has ${pattern}`), pattern);
  }
  assert.equal(freezeRun('check', project({ 'index.html': page('<p>clean</p>') })).code, 0);
  assert.equal(freezeRun('check', path.join(tmpdir(), 'no-such-folder-live')).code, 2);
});

test('--final fails any trace of the panel (LC-002), skips LC-001, and passes a frozen folder', () => {
  const work = workDir();
  const asFinal = probe(work, '--final');
  assert.equal(asFinal.json.manifest.mode, 'final');
  assert.equal(asFinal.live.length, 0, 'LC-001 does not run in final mode');
  const lc2 = asFinal.json.findings.filter((f) => f.rule === 'LC-002');
  assert.equal(lc2.length, 1);
  assert.equal(lc2[0].severity, 'HIGH');
  assert.equal(asFinal.status.status, 'fail');
  const out = freshOut();
  assert.equal(freezeRun(workDir(), '--values', valuesFile({ radius: 12 }), '--out', out).code, 0);
  const frozen = probe(out, '--final');
  assert.equal(frozen.json.findings.filter((f) => f.rule === 'LC-002').length, 0);
  assert.equal(frozen.status.status, 'not-verified', 'source alone cannot read the rendered page');
  assert.ok(frozen.json.manifest.not_verified.some((n) => n.rule === 'LC-002'));
  const workDefault = probe(work);
  assert.equal(workDefault.json.manifest.mode, 'work');
  assert.equal(workDefault.json.findings.filter((f) => f.rule === 'LC-002').length, 0, 'work mode is as before');
  assert.equal(workDefault.status.status, 'not-verified');
  const bare = probe(project({ 'index.html': page('<p>hi</p>') }), '--final');
  assert.equal(bare.json.findings.filter((f) => f.rule === 'LC-002').length, 0, 'a page with no panel is what final wants');
  assert.equal(bare.live.length, 0);
});

test('the final decision reads source hits and the rendered page', () => {
  const hit = [{ file: 'index.html', line: 4, pattern: 'createControls(' }];
  assert.equal(decideFinalControls({ source: hit, rendered: null }).status, 'fail');
  assert.match(decideFinalControls({ source: hit, rendered: null }).finding.value, /index\.html:4 createControls\(/u);
  assert.equal(decideFinalControls({ source: [], rendered: { present: true, rootFound: true } }).status, 'fail');
  assert.equal(decideFinalControls({ source: [], rendered: { present: false, rootFound: true } }).finding.selector, '[data-live-controls]');
  assert.equal(decideFinalControls({ source: [], rendered: { present: false, rootFound: false } }).status, 'pass');
  assert.equal(decideFinalControls({ source: null, rendered: { present: false, rootFound: false } }).status, 'pass', 'a URL target has only the rendered read');
  assert.equal(decideFinalControls({ source: [], rendered: null }).status, 'not-verified');
  const dir = project({ 'a.html': 'mountPanel(x)\n', 'b.png': 'createControls(\u0000' });
  assert.deepEqual(scanFinal([path.join(dir, 'a.html'), path.join(dir, 'b.png')], dir), [{ file: 'a.html', line: 1, pattern: 'mountPanel(' }], 'binary files are not read');
});

test('the skill and reference describe tune, freeze, deliver, the markers and LC-002', () => {
  const skill = readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8');
  assert.match(skill, /tune, freeze, deliver/iu);
  assert.match(skill, /freeze-controls\.mjs <work-dir> --values values\.json --out <final-dir>/u);
  assert.match(skill, /interface-probe\.mjs <final-dir> --final/u);
  assert.match(skill, /LC-002/u);
  const ref = readFileSync(path.join(SKILL, 'references/live-controls.md'), 'utf8');
  for (const word of ['live-controls:values', 'live-controls:values-end', 'live-controls:start', 'live-controls:end', 'freeze-controls.mjs check', 'LC-002', '--final', 'exits 5', 'exit 2']) {
    assert.ok(ref.includes(word), word);
  }
});
