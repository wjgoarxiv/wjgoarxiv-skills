// design:frontend-ui-ux ref-compare: pairs a probe screenshot with the closest user reference. No browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { paletteDistance, rankRefs, refsAllowed } from '../plugins/design/skills/frontend-ui-ux/scripts/ref-compare.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const SCRIPT = path.join(ROOT, 'plugins/design/skills/frontend-ui-ux/scripts/ref-compare.mjs');
const stats = (palette, bg, lum) => ({ palette, bg, lum });
const DARK = [[[17, 17, 19], 0.7], [[236, 236, 238], 0.2], [[242, 193, 78], 0.1]];
const LIGHT = [[[250, 248, 244], 0.75], [[20, 20, 20], 0.2], [[200, 40, 40], 0.05]];

test('identical palettes have zero distance and opposite ones a large distance', () => {
  assert.equal(paletteDistance(DARK, DARK), 0);
  assert.ok(paletteDistance(DARK, LIGHT) > 0.3, String(paletteDistance(DARK, LIGHT)));
  assert.equal(paletteDistance(DARK, LIGHT), paletteDistance(LIGHT, DARK), 'symmetric');
});

test('the closest reference ranks first', () => {
  const shot = stats(DARK, 0.7, 0.15);
  const refs = [{ file: 'light.png', ...stats(LIGHT, 0.75, 0.85) }, { file: 'dark.png', ...stats(DARK, 0.6, 0.2) }];
  const ranked = rankRefs(shot, refs);
  assert.deepEqual(ranked.map((r) => r.file), ['dark.png', 'light.png']);
  assert.ok(ranked[0].distance < ranked[1].distance);
});

test('a reference folder inside the plugin is refused', () => {
  const plugin = path.join(ROOT, 'plugins/design');
  assert.equal(refsAllowed(path.join(plugin, 'skills/frontend-ui-ux/references'), plugin), false);
  assert.equal(refsAllowed(path.join(ROOT, 'some-project/.design/refs'), plugin), true);
  const r = spawnSync(process.execPath, [SCRIPT, path.join(ROOT, 'missing-probe'), path.join(plugin, 'skills')], { encoding: 'utf8' });
  assert.equal(r.status, 2, r.stdout + r.stderr);
  assert.match(r.stderr, /outside the plugin/);
});

test('usage is printed without arguments', () => {
  const r = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /usage/);
});
