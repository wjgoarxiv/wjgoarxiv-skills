import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const skill = join(root, 'plugins/figures/skills/lit-schematic');
const { renderInteractive, stripPanel } = await import(join(skill, 'scripts/lib/interactive.mjs'));
const { checkPage } = await import(join(skill, 'scripts/lib/page-check.mjs'));

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g data-group="shell"><rect data-part="p" width="5" height="5"/></g></svg>';
const views = [{ id: 'a', label: 'Front', svg, explode: { shell: [1, 1] } }, { id: 'b', label: 'Top', svg, explode: { shell: [1, 1] } }];
const layers = [{ group: 'shell', label: 'Shell' }];
const page = (over = {}) => renderInteractive({ title: 'Test machine', views, layers, order: ['shell'], tune: true, ...over });
const finalPage = (over = {}) => page({ tune: false, ...over });

test('the tuning copy (tune: true) ships the live control panel, grouped by function, inline and offline', () => {
  const html = page();
  assert.match(html, /createControls\(\{/u);
  for (const group of ['Camera', 'Explode', 'Layers', 'Callouts', 'Page']) assert.match(html, new RegExp(`name: "${group}"`, 'u'));
  for (const key of ['explode', 'speed', 'stagger', 'labelScale', 'leaders', 'accent', 'highlight', 'figure']) assert.match(html, new RegExp(`key: "${key}"`, 'u'), key);
  assert.match(html, /"layer:" \+ l\.group/u);
  assert.match(html, /"storageKey":"lit-schematic-test-machine-v1"/u);
  assert.match(html, /@media print\{#live-controls\{display:none!important\}\}/u);
  assert.doesNotMatch(html, /<script[^>]*\bsrc=/u, 'one self-contained file');
  assert.equal(checkPage(html).verdict, 'PASS');
  assert.equal(checkPage(html).controls, 'tuning copy');
  assert.equal(checkPage(html, { final: true }).verdict, 'FAIL', 'a tuning copy is not what you deliver');
});

test('the panel module is inlined in its own scope, so the page script still sees the global CSS object', () => {
  const html = page();
  assert.match(html, /<script>\(function\(\)\{\n\/\/ Live controls/u);
  assert.doesNotMatch(html, /^export /mu);
});

test('the default page has no panel at all: no call, no module, no styles, no storage key, no marker', () => {
  const html = finalPage();
  for (const trace of [/createControls/u, /LiveControls/u, /__liveControls/u, /live-controls\.js/u, /live-controls:start/u, /#live-controls/u, /live-panel/u, /data-live-controls/u, /storageKey/u, /lit-schematic-test-machine-v1/u, /Camera/u]) assert.doesNotMatch(html, trace, String(trace));
  assert.doesNotMatch(html, /data-controls/u);
  assert.match(html, /<html lang="en">/u);
  assert.match(html, /live-controls:values \*\/ \{\} \/\* live-controls:values-end/u);
  assert.ok(html.length < page().length / 1.5, 'the module is not carried');
  const result = checkPage(html, { final: true });
  assert.deepEqual([result.verdict, result.controls, result.findings], ['PASS', 'none', []]);
  assert.equal(checkPage(html).verdict, 'PASS');
});

test('a partly built panel fails the check, and so does any trace under --final, one finding per trace', () => {
  const stripped = page().replace(/createControls/gu, 'x');
  assert.equal(checkPage(stripped).verdict, 'FAIL');
  assert.equal(checkPage(stripped).findings[0].code, 'PAGE.CONTROLS');
  const traced = checkPage(finalPage().replace('</body>', '<script>mountPanel(fx, {}); window.__liveControls = 1;</script><div data-live-controls></div><script src="./live-panel.js"></script></body>'), { final: true });
  assert.equal(traced.verdict, 'FAIL');
  assert.deepEqual(traced.findings.filter((f) => f.code === 'PAGE.FINAL').map((f) => f.message.replace('the page still carries ', '')), ['mountPanel(', 'data-live-controls', 'live-panel.js', '__liveControls']);
});

test('freeze: the chosen values become one constant, the page behaves as the panel set them, and the final page carries no panel', () => {
  const values = { view: 'Top', explode: 40, speed: 2, stagger: 20, labelScale: 1.5, leaders: false, accent: '#cc0000', highlight: 0.3, figure: 80, 'layer:shell': false };
  const tuning = page({ tuned: values });
  const final = finalPage({ tuned: values });
  assert.match(final, /live-controls:values \*\/ \{"view":"Top","explode":40,[^]*"layer:shell":false\} \/\* live-controls:values-end/u);
  assert.equal(checkPage(final, { final: true }).verdict, 'PASS');
  assert.equal(stripPanel(tuning).replace(/,"storageKey":"[^"]*"/u, ''), final, 'taking the panel blocks (and its storage key) out of the tuning copy gives the final page');
  // The apply code stays in the final page; only the panel's own code is gone.
  for (const fn of ['scrub(v / 100)', 'pace = v', 'stagger = v', 'no-leaders', 'applyKey(key, v)', 'for (const [key, v] of Object.entries(TUNED))']) assert.ok(final.includes(fn), fn);
  // The tuning copy opens the panel on the tuned values, not on the defaults.
  assert.match(tuning, /const tv = \(key, fallback\) => \(key in TUNED \? TUNED\[key\] : fallback\)/u);
  assert.match(tuning, /value: pace, unit: "x"/u);
  assert.match(tuning, /value: Math\.round\(\(progress\[data\.order\[0\]\] \|\| 0\) \* 100\)/u);
});

test('freeze refuses a tuned key the page has no control for, a bad value and a missing view', () => {
  assert.throws(() => finalPage({ tuned: { explode: 40, nope: 1 } }), /nope \(unknown key\)/u);
  assert.throws(() => finalPage({ tuned: { 'layer:gone': true } }), /layer:gone \(unknown key\)/u);
  assert.throws(() => finalPage({ tuned: { explode: 400 } }), /explode \(value 400 is not allowed\)/u);
  assert.throws(() => finalPage({ tuned: { view: 'Side' } }), /view \(value "Side" is not allowed\)/u);
  assert.throws(() => finalPage({ tuned: { accent: 'red' } }), /accent/u);
  assert.throws(() => finalPage({ tuned: [1] }), /tuned is an object/u);
});

test('qa.mjs --page --final exits 5 on a tuning copy, 0 on the final page, and --page alone accepts both', () => {
  const dir = mkdtempSync(join(tmpdir(), 'figures-page-'));
  const files = { tuning: join(dir, 'tuning.html'), final: join(dir, 'final.html') };
  writeFileSync(files.tuning, page());
  writeFileSync(files.final, finalPage());
  const qa = (file, ...flags) => spawnSync(process.execPath, [join(skill, 'scripts/qa.mjs'), file, '--page', ...flags], { encoding: 'utf8' });
  const bad = qa(files.tuning, '--final');
  assert.equal(bad.status, 5);
  assert.match(bad.stdout, /PAGE FAIL .*\n  FAIL PAGE\.FINAL: the page still carries createControls\(/u);
  const good = qa(files.final, '--final');
  assert.equal(good.status, 0);
  assert.match(good.stdout, /PAGE PASS/u);
  assert.equal(qa(files.tuning).status, 0);
  assert.equal(qa(files.final).status, 0);
});

test('the check refuses a page that names an external address', () => {
  const result = checkPage(page().replace('</body>', '<script src="https://cdn.example.com/x.js"></script></body>'));
  assert.equal(result.verdict, 'FAIL');
  assert.equal(result.findings[0].code, 'PAGE.OFFLINE');
});

test('the page shortcuts (E, 1..n) do not fire while typing in the panel', () => {
  assert.match(page(), /closest\("input,button,select,textarea"\)/u);
});

test('the skill says the delivered page has no panel, the tuning copy has it, and the final check fails a page with one', () => {
  const md = readFileSync(join(skill, 'SKILL.md'), 'utf8');
  assert.match(md, /is written \*\*without the control panel\*\* by default: that is the page you hand over/u);
  assert.match(md, /`tune: true`/u);
  assert.match(md, /pass them as `tuned: values`/u);
  assert.match(md, /he static SVG, PDF and PNG and the motion loop never carry the panel/u);
  assert.match(md, /qa\.mjs page\.html --page --final` passing/u);
  const outputs = readFileSync(join(skill, 'references/cutaway-outputs.md'), 'utf8');
  assert.match(outputs, /Live control panel, on the tuning copy only/u);
  assert.match(outputs, /\*\*Freeze\*\*/u);
  assert.match(outputs, /qa\.mjs page\.html --page --final/u);
  const api = readFileSync(join(skill, 'references/kit-api.md'), 'utf8');
  assert.match(api, /order, duration, stagger, hint, text, tune, tuned \}\)/u);
  assert.match(api, /`tune: true` writes a tuning copy/u);
});
