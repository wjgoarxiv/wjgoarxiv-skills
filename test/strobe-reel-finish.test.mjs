// strobe-reel "finish": "cause": lens effects only where something in the frame causes them. No Blender, Chrome or ffmpeg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { causeFinish, resolvePost } from '../plugins/video-covers/skills/lit-strobe-reel/engine/post.mjs';

const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const run = (dir) => spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), dir, '--check'], { encoding: 'utf8' });
function withFilm(edit, fn) {
  const dir = mkdtempSync(path.join(tmpdir(), 'strobe-finish-'));
  try { const c = JSON.parse(readFileSync(path.join(KIT, 'films/lorem-ipsum/film.json'), 'utf8')); edit(c); writeFileSync(path.join(dir, 'film.json'), JSON.stringify(c)); return fn(run(dir)); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}
const refuses = (edit, re) => withFilm(edit, (r) => { assert.equal(r.status, 2, r.stdout + r.stderr); assert.match(r.stderr, re); });
const accepts = (edit) => withFilm(edit, (r) => { assert.equal(r.status, 0, r.stderr); });
const LENS = { ca: 1.2, grain: 0.06, dust: 0.6, hal: 0.5 };

test('finish takes only "cause"', () => {
  accepts((c) => { c.finish = 'cause'; });
  accepts((c) => { delete c.finish; });
  refuses((c) => { c.finish = 'film'; }, /"finish"/);
  refuses((c) => { c.finish = true; }, /"finish"/);
});

test('post.halTint is three numbers from 0 to 1', () => {
  accepts((c) => { c.post = { halTint: [0.2, 0.1, 0.05] }; });
  refuses((c) => { c.post = { halTint: [0.2, 0.1] }; }, /halTint/);
  refuses((c) => { c.post = { halTint: [0.2, 0.1, 2] }; }, /halTint/);
  refuses((c) => { c.post = { halTint: 'warm' }; }, /halTint/);
});

test('aberration is only what a scene adds above the lens default', () => {
  const hit = causeFinish(resolvePost(LENS, {}, { ca: 7 }), LENS, {}, { ca: 7 });
  assert.ok(Math.abs(hit.ca - 5.8) < 1e-9);
  assert.equal(causeFinish(resolvePost(LENS, {}, {}), LENS, {}, {}).ca, 0);
  assert.equal(causeFinish(resolvePost(LENS, { ca: 1.6 }, { ca: 0.6 }), LENS, { ca: 1.6 }, { ca: 0.6 }).ca, 0);
});

test('dust is off and grain stays within a quarter of the film grain', () => {
  const film = { grain: 0.08, dust: 0.3 };
  for (const block of [{}, { grain: 0.018 }, { grain: 0.5 }]) {
    const r = causeFinish(resolvePost(LENS, film, block), LENS, film, block);
    assert.equal(r.dust, 0);
    assert.ok(r.grain >= 0.06 - 1e-9 && r.grain <= 0.1 + 1e-9, String(r.grain));
  }
  assert.equal(causeFinish(resolvePost(LENS, film, { grain: 0 }), LENS, film, { grain: 0 }).grain, 0, 'a print block keeps its clean dots');
});

test('halation turns warm, with the look tint when it names one', () => {
  const r = causeFinish(resolvePost(LENS, {}, {}), LENS, {}, {});
  assert.equal(r.hw, 1);
  assert.ok(r.htint[0] > r.htint[1] && r.htint[1] > r.htint[2], 'default tint runs red to blue');
  assert.deepEqual(causeFinish(resolvePost(LENS, { halTint: [0.1, 0.2, 0.3] }, {}), LENS, { halTint: [0.1, 0.2, 0.3] }, {}).htint, [0.1, 0.2, 0.3]);
});

test('without finish the page never calls causeFinish', () => {
  const html = readFileSync(path.join(KIT, 'engine/reel.html'), 'utf8');
  assert.match(html, /CFG\.finish==='cause'/);
});
