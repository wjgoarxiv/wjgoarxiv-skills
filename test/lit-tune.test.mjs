import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const skill = join(root, 'plugins/video-covers/skills/lit-typographic-motion');
const { validateTreatment } = await import(join(skill, 'engine/node/treatment.mjs'));
const { scaffoldHtml } = await import(join(skill, 'engine/node/scaffold.mjs'));
const { lintStage } = await import(join(skill, 'engine/node/stage-lint.mjs'));
const { stageRouter } = await import(join(skill, 'engine/node/stage-serve.mjs'));
const { startTune, injectTune } = await import(join(skill, 'scripts/tune.mjs'));
const fixture = join(root, 'test/fixtures/stage-treatment.json');
const html = () => scaffoldHtml(validateTreatment(JSON.parse(readFileSync(fixture, 'utf8')), { examples: [] }));

test('the scaffold declares a TUNE block grouped by function and hands it to window.litTune', () => {
  const page = html();
  assert.match(page, /const TUNE = \[/u);
  for (const group of ['Timing', 'Easing', 'Type', 'Colour']) assert.match(page, new RegExp(`name: "${group}"`, 'u'));
  assert.match(page, /window\.litTune = \{ title: "Film", storageKey: "lit-tune-swiss-signal", groups: TUNE, values: V \}/u);
  const found = lintStage(page).findings.find((f) => f.rule === 'tune');
  assert.equal(found.status, 'ok');
  assert.match(found.detail, /9 live control\(s\) in 4 group\(s\)/u);
});

test('the scaffold keeps the capture identical: nothing in it loads the panel, and the defaults reproduce the old numbers', () => {
  const page = html();
  assert.doesNotMatch(page, /live-controls|\/lit\/tune|createControls/u);
  assert.match(page, /type\.style\.transform = `translateY\(\$\{\(1 - e\) \* V\.typeRise\}px\)\$\{V\.typeScale === 1 \? "" : ` scale\(\$\{V\.typeScale\}\)`\}`/u);
  assert.match(page, /\{ key: "typeRise"[^}]*value: 24,/u, 'the rise default is the old 24 px');
  assert.match(page, /\{ key: "typeDelay"[^}]*value: 0\.1,/u, 'the delay default is the old 0.1 s');
  assert.match(page, /\{ key: "typeDur"[^}]*value: T\.dur\.hero,/u, 'the entrance default is the style\'s own');
  assert.match(page, /\{ key: "handoff"[^}]*value: 1,/u);
});

test('stage-lint reports a TUNE block when there is one, and nothing extra for a page without one', () => {
  const none = lintStage('<script>const a = 1;</script>');
  assert.equal(none.findings.find((f) => f.rule === 'tune'), undefined, 'older pages and recipes read as before');
  assert.equal(none.tune, null);
  const empty = lintStage('<script>const TUNE = [];\nwindow.litTune = { groups: TUNE };</script>');
  assert.equal(empty.tune.status, 'check');
  assert.equal(lintStage(html()).tune.status, 'ok');
});

test('the renderer never serves the panel: its router has no route for tune.js or live-controls.js', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lit-tune-router-'));
  try {
    mkdirSync(join(dir, 'stage'));
    writeFileSync(join(dir, 'stage/index.html'), '<!doctype html>');
    const router = stageRouter({ stageDir: join(dir, 'stage'), faces: [] });
    for (const url of ['/lit/tune.js', '/lit/live-controls.js']) assert.equal(router.route(`http://lit.stage${url}`).kind, 'missing', url);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('tune.mjs serves the page with the player added, the panel module and the renderer routes, and 404s the rest', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lit-tune-run-'));
  let live;
  try {
    cpSync(fixture, join(dir, 'treatment.json'));
    mkdirSync(join(dir, 'stage'));
    writeFileSync(join(dir, 'stage/index.html'), html());
    live = await startTune({ out: dir, env: { ...process.env, LITCLAUDE_CACHE_DIR: join(dir, 'no-cache') } });
    const base = live.url.replace(/\/index\.html$/u, '');
    const page = await (await fetch(live.url)).text();
    assert.match(page, /<script type="module" src="\/lit\/tune\.js"><\/script>\n<\/body>/u);
    assert.match(page, /window\.__litTuneKey="lit-tune-lit-tune-run-/u);
    const driver = await fetch(`${base}/lit/tune.js`);
    assert.equal(driver.status, 200);
    assert.match(await driver.text(), /createControls/u);
    assert.match(await (await fetch(`${base}/lit/live-controls.js`)).text(), /export function createControls/u);
    assert.equal((await fetch(`${base}/lit/style.css`)).status, 200);
    assert.equal((await fetch(`${base}/lit/stage-kit.js`)).status, 200);
    assert.equal((await fetch(`${base}/nope.js`)).status, 404);
    assert.equal((await fetch(`${base}/../treatment.json`)).status, 404);
    assert.equal(live.server.address().address, '127.0.0.1');
  } finally {
    if (live) await live.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('injectTune adds the player before </body>, or at the end of a page that has none', () => {
  assert.match(injectTune('<body>x</body>', 'k'), /<script type="module" src="\/lit\/tune\.js"><\/script>\n<\/body>$/u);
  assert.match(injectTune('<p>x</p>', 'k'), /tune\.js"><\/script>\n$/u);
});

test('the skill says the panel is the default, that the renderer never loads it, and how to opt out', () => {
  const md = readFileSync(join(skill, 'SKILL.md'), 'utf8');
  assert.match(md, /\*\*Tune live \(stage path, the default\)\.\*\*/u);
  assert.match(md, /The renderer never loads the panel/u);
  assert.match(md, /"no controls" \/ "컨트롤 빼줘"/u);
  assert.match(md, /scripts\/tune\.mjs/u);
  assert.match(readFileSync(join(skill, 'references/stage.md'), 'utf8'), /^## Tune$/mu);
});
