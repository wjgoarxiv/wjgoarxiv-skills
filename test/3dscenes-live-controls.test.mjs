import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { capture, openPage } from '../plugins/3dscenes/lib/web/capture.mjs';
import { ensureDeps, findChrome } from '../plugins/3dscenes/lib/web/deps.mjs';
import { readFrame } from '../plugins/3dscenes/lib/checks/pixels.mjs';

const FIX = new URL('./fixtures/3dscenes/web/live-controls', import.meta.url).pathname;
const KIT = new URL('../plugins/3dscenes/skills/3d-web/assets/kit/', import.meta.url).pathname;
const tmp = () => mkdtempSync(join(tmpdir(), '3dscenes-live-'));
const chrome = findChrome();
const real = { skip: process.env.THREEDSCENES_SKIP_BROWSER ? 'THREEDSCENES_SKIP_BROWSER is set' : chrome ? false : 'no Chrome or Chromium found', timeout: 300000 };

/** Opens the fixture, runs fn(page), always closes the browser. */
async function withPage(fn, { pageDir = FIX, query = '' } = {}) {
  const s = await openPage({ pageDir, query, size: [800, 480], vendor: ensureDeps({ log() {} }), chrome });
  try { return await fn(s.page, s); } finally { await s.close(); }
}
const pixels = (path) => Buffer.from(readFrame(path, { maxW: 0 }).data);

test('live-controls: the panel builds its groups, controls and the window.__liveControls report from the config', real, async () => {
  await withPage(async (page) => {
    assert.deepEqual(await page.evaluate(() => { const { groups, params, presets, compare, hidden } = window.__liveControls; return { groups, params, presets, compare, hidden }; }),
      { groups: ['Light', 'Look'], params: 4, presets: true, compare: true, hidden: false });
    assert.equal(await page.locator('#live-controls[data-live-controls] details').count(), 2);
    assert.equal(await page.locator('#live-controls input[type=range]').count(), 1);
    assert.equal(await page.locator('#live-controls select[data-key=mode]').count(), 1);
    assert.equal(await page.locator('#live-controls input[type=color]').count(), 1);
    assert.equal(await page.locator('#live-controls input[type=checkbox]').count(), 1);
    // every control has a label that points at it, and the value is shown with its unit
    assert.equal(await page.getByLabel('Glow').count(), 1);
    assert.equal(await page.getByLabel('Tint').count(), 1);
    assert.match(await page.locator('output').first().textContent(), /^0\.50 x$/u);
    assert.equal(await page.getByRole('region', { name: 'Fixture controls' }).count(), 1);
  });
});

test('live-controls: set() and the inputs fire onChange with the key; reset by double-click and per group', real, async () => {
  await withPage(async (page) => {
    await page.evaluate(() => { window.panel.set('glow', 0.9); window.panel.set('mode', 'hard'); window.panel.set('grain', true); window.panel.set('tint', '#112233'); });
    assert.deepEqual(await page.evaluate(() => window.calls), [['glow', 0.9], ['mode', 'hard'], ['grain', true], ['tint', '#112233']]);
    assert.deepEqual(await page.evaluate(() => ({ ...window.panel.values })), { glow: 0.9, mode: 'hard', grain: true, tint: '#112233' });
    assert.equal(await page.getByLabel('Glow').inputValue(), '0.9');
    await page.getByLabel('Glow').fill('0.3');
    assert.deepEqual((await page.evaluate(() => window.calls)).at(-1), ['glow', 0.3]);
    await page.getByLabel('Glow').dblclick();
    assert.equal(await page.evaluate(() => window.panel.values.glow), 0.5);
    await page.getByRole('button', { name: 'Reset Look' }).click();
    assert.deepEqual(await page.evaluate(() => ({ ...window.panel.values })), { glow: 0.5, mode: 'hard', grain: false, tint: '#203040' });
    await page.evaluate(() => window.panel.set('glow', 99));
    assert.equal(await page.evaluate(() => window.panel.values.glow), 1, 'values clamp to the range');
    await assert.rejects(page.evaluate(() => window.panel.set('nope', 1)), /unknown parameter/u);
  });
});

test('live-controls: presets save, load and delete through the buttons and survive in localStorage', real, async () => {
  await withPage(async (page) => {
    await page.evaluate(() => { window.panel.set('glow', 0.8); window.panel.set('mode', 'hard'); });
    await page.getByLabel('Preset name').fill('warm');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('live-controls-fixture'))), { warm: { glow: 0.8, mode: 'hard', tint: '#203040', grain: false } });
    await page.evaluate(() => { window.panel.set('glow', 0.1); window.panel.set('mode', 'soft'); });
    await page.getByRole('button', { name: 'Load', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => [window.panel.values.glow, window.panel.values.mode]), [0.8, 'hard']);
    assert.deepEqual(await page.evaluate(() => window.panel.listPresets()), ['warm']);
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    assert.deepEqual(await page.evaluate(() => window.panel.listPresets()), []);
    assert.equal(await page.getByLabel('Saved presets').locator('option').count(), 0);
    // a second panel with the same key sees what the first saved
    await page.evaluate(() => window.panel.savePreset('kept'));
    await page.reload();
    await page.waitForFunction(() => window.__3d?.isReady === true);
    assert.deepEqual(await page.evaluate(() => window.panel.listPresets()), ['kept']);
    assert.equal(await page.getByLabel('Saved presets').inputValue(), 'kept');
  });
});

test('live-controls: export fills the JSON box and import reads it back, presets and values', real, async () => {
  await withPage(async (page) => {
    await page.evaluate(() => { window.panel.set('glow', 0.7); window.panel.savePreset('a'); window.panel.set('glow', 0.2); window.panel.savePreset('b'); });
    await page.getByRole('button', { name: 'Export' }).click();
    const text = await page.getByLabel('Presets as JSON').inputValue();
    const data = JSON.parse(text);
    assert.equal(data.storageKey, 'live-controls-fixture');
    assert.equal(data.values.glow, 0.2);
    assert.deepEqual(Object.keys(data.presets).sort(), ['a', 'b']);
    await page.evaluate(() => { localStorage.clear(); window.panel.set('glow', 1); });
    await page.getByLabel('Presets as JSON').fill(text);
    await page.getByRole('button', { name: 'Import' }).click();
    assert.deepEqual(await page.evaluate(() => window.panel.listPresets().sort()), ['a', 'b']);
    assert.equal(await page.evaluate(() => window.panel.values.glow), 0.2);
    await page.getByLabel('Presets as JSON').fill('{nope');
    await page.getByRole('button', { name: 'Import' }).click();
    assert.match(await page.locator('.lc-note[role=status]').textContent(), /Not valid JSON/u);
  });
});

test('live-controls: compare swaps to the opening values and back without losing the current ones; Pin as before moves the snapshot', real, async () => {
  await withPage(async (page) => {
    await page.evaluate(() => { window.panel.set('glow', 0.9); window.panel.set('mode', 'hard'); });
    await page.evaluate(() => window.panel.compare(true));
    assert.deepEqual(await page.evaluate(() => [window.panel.values.glow, window.panel.values.mode, window.panel.comparing]), [0.5, 'soft', true]);
    assert.equal(await page.getByLabel('Glow').inputValue(), '0.5');
    assert.equal(await page.getByRole('button', { name: 'Showing before' }).getAttribute('aria-pressed'), 'true');
    await page.evaluate(() => window.panel.compare(false));
    assert.deepEqual(await page.evaluate(() => [window.panel.values.glow, window.panel.values.mode, window.panel.comparing]), [0.9, 'hard', false]);
    // the B key toggles; pinning makes the current look the new before
    await page.keyboard.press('b');
    assert.equal(await page.evaluate(() => window.panel.values.glow), 0.5);
    await page.keyboard.press('b');
    assert.equal(await page.evaluate(() => window.panel.values.glow), 0.9);
    await page.getByRole('button', { name: 'Pin as before' }).click();
    await page.evaluate(() => window.panel.set('glow', 0.1));
    await page.keyboard.press('b');
    assert.equal(await page.evaluate(() => window.panel.values.glow), 0.9);
    // editing while "before" shows first brings the current values back, so nothing is lost
    await page.evaluate(() => window.panel.set('mode', 'soft'));
    assert.deepEqual(await page.evaluate(() => [window.panel.values.glow, window.panel.values.mode, window.panel.comparing]), [0.1, 'soft', false]);
  });
});

test('live-controls: H hides and shows the panel, typing in the preset name does not; ?controls=0 starts hidden', real, async () => {
  await withPage(async (page) => {
    await page.keyboard.press('h');
    assert.equal(await page.evaluate(() => window.__liveControls.hidden), true);
    assert.equal(await page.locator('#live-controls').isVisible(), false);
    await page.keyboard.press('h');
    assert.equal(await page.locator('#live-controls').isVisible(), true);
    await page.getByLabel('Preset name').fill('hbh');
    assert.equal(await page.getByLabel('Preset name').inputValue(), 'hbh');
    assert.equal(await page.locator('#live-controls').isVisible(), true);
  });
  await withPage(async (page) => {
    assert.equal(await page.evaluate(() => window.__liveControls.hidden), true);
    assert.equal(await page.locator('#live-controls').isVisible(), false);
    assert.equal(await page.evaluate(() => window.__liveControls.params), 4, 'a hidden panel is still built');
    await page.keyboard.press('h');
    assert.equal(await page.locator('#live-controls').isVisible(), true);
  }, { query: 'controls=0' });
});

test('live-controls: a capture of a page with the panel carries no panel pixels and the panel does not move the piece', real, async () => {
  const dir = tmp();
  const withPanel = join(dir, 'with.png');
  const without = join(dir, 'without.png');
  const lines = [];
  await capture({ pageDir: FIX, out: withPanel, size: [800, 480], log: (l) => lines.push(l) });
  await capture({ pageDir: FIX, out: without, query: 'controls=0', size: [800, 480], log: () => {} });
  assert.ok(pixels(withPanel).equals(pixels(without)), 'the capture with the panel differs from the capture with controls=0');
  assert.ok(lines.some((l) => /console: 0 errors/u.test(l)), lines.join('\n'));
  // positive control: before the harness hides it, the same page really shows the panel over the canvas
  await withPage(async (page) => {
    const raw = join(dir, 'raw.png');
    await page.locator('canvas').screenshot({ path: raw });
    assert.ok(!pixels(raw).equals(pixels(without)), 'the visible panel should change the pixels');
    const box = await page.locator('#live-controls').boundingBox();
    assert.ok(box.width > 200 && box.x + box.width >= 799, 'the panel sits on the right edge');
    await page.evaluate(() => window.__liveControls.hide());
    await page.locator('canvas').screenshot({ path: raw });
    assert.ok(pixels(raw).equals(pixels(without)));
  });
});

test('live-controls: the module is dependency-free and does not name three or any import', () => {
  const src = readFileSync(join(KIT, 'live-controls.js'), 'utf8');
  assert.ok(!/^\s*import\s/mu.test(src), 'no import statements');
  assert.ok(!/\bTHREE\b|from\s+['"]three|require\(/u.test(src), 'does not use three or require');
  assert.match(src, /window\.LiveControls = \{ createControls \}/u);
});

test('3d-web starter page: wires Light, Camera controls that apply live, and still captures cleanly', real, async () => {
  const dir = tmp();
  copyFileSync(join(KIT, 'page.html'), join(dir, 'index.html'));
  const src = readFileSync(join(dir, 'index.html'), 'utf8');
  assert.match(src, /createControls\(/u);
  const lines = [];
  const r = await capture({ pageDir: dir, out: join(dir, 'starter.png'), size: [640, 400], log: (l) => lines.push(l) });
  assert.deepEqual(r.shots, [join(dir, 'starter.png')]);
  assert.ok(lines.some((l) => /output passes 1/u.test(l)), lines.join('\n'));
  await withPage(async (page) => {
    const rep = await page.evaluate(() => window.__liveControls);
    assert.deepEqual(rep.groups, ['Light', 'Camera']);
    assert.ok(rep.params >= 5 && rep.presets && rep.compare);
    await page.getByLabel('Exposure').fill('1');
    assert.equal(await page.evaluate(() => window.__3d.state().colour.exposure), 2);
    await page.getByLabel('Tone curve').selectOption('Neutral');
    assert.equal(await page.evaluate(() => window.__3d.state().colour.toneMapping), 'Neutral');
    await page.getByLabel('Orbit').fill('45');
    await page.getByLabel('Field of view').fill('50');
    assert.equal(await page.evaluate(() => window.__3d.state().colour.outputPasses), 1);
  }, { pageDir: dir });
});
