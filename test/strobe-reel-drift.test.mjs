// strobe-reel "shake": "drift": a camera that moves like a hand (smooth, layered) instead of jumping every frame.
// No Blender, Chrome or ffmpeg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { drift } from '../plugins/video-covers/skills/lit-strobe-reel/engine/post.mjs';

const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
function check(edit) {
  const dir = mkdtempSync(path.join(tmpdir(), 'strobe-drift-'));
  try { const c = JSON.parse(readFileSync(path.join(KIT, 'films/lorem-ipsum/film.json'), 'utf8')); edit(c); writeFileSync(path.join(dir, 'film.json'), JSON.stringify(c)); return spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), dir, '--check'], { encoding: 'utf8' }); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}

test('shake is "drift" by default (it won its blind test 6 of 6) and "white" brings back the old shake', () => {
  assert.equal(JSON.parse(check(() => {}).stdout).shake, 'drift');
  assert.equal(JSON.parse(check((c) => { c.shake = 'white'; }).stdout).shake, 'white');
  const r = check((c) => { c.shake = 'handheld'; });
  assert.equal(r.status, 2); assert.match(r.stderr, /"shake"/);
});

test('drift is the same for the same frame and seed, and stays within its amplitude', () => {
  assert.deepEqual(drift(40, 12, 7), drift(40, 12, 7));
  assert.notDeepEqual(drift(40, 12, 7), drift(40, 12, 8));
  for (let f = 0; f < 400; f++) for (const v of drift(f, 12, 7)) assert.ok(Math.abs(v) <= 12 + 1e-9, `${f}: ${v}`);
});

test('drift moves smoothly: frame-to-frame steps are a fraction of white noise', () => {
  let d = 0, w = 0, prev = drift(0, 10, 3);
  for (let f = 1; f < 600; f++) { const c = drift(f, 10, 3); d += Math.hypot(c[0] - prev[0], c[1] - prev[1]); prev = c; }
  for (let f = 1; f < 600; f++) w += Math.hypot((Math.random() - Math.random()) * 20, (Math.random() - Math.random()) * 20) / 2;
  assert.ok(d / 599 < 0.3 * (w / 599), `drift step ${(d / 599).toFixed(2)} vs white ${(w / 599).toFixed(2)}`);
});

test('a held frame still drifts a little', () => {
  const xs = Array.from({ length: 200 }, (_, f) => drift(f, 0, 3)[0]);
  const span = Math.max(...xs) - Math.min(...xs);
  assert.ok(span > 0.3 && span <= 3, String(span));
});

test('"white" keeps the white-noise shake on the page', () => {
  const html = readFileSync(path.join(KIT, 'engine/reel.html'), 'utf8');
  assert.match(html, /CFG\.shake==='drift'\?drift\(f,o\.sh,CFG\.seed\)/);
  assert.match(html, /\(rnd\(f\)-\.5\)\*2\*o\.sh/);
});
