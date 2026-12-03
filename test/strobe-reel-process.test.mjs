// strobe-reel process: a version-2 film states its motif and one rule, may carry the user's reference frames, is
// reviewed at three phases of every block, and is warned when one kind of block runs three times in a row.
// No Blender, Chrome or ffmpeg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadFilm, sheetFrames } from '../plugins/video-covers/skills/lit-strobe-reel/engine/check.mjs';
import { measure } from '../plugins/video-covers/skills/lit-strobe-reel/engine/refs.mjs';

const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const base = () => JSON.parse(readFileSync(path.join(KIT, 'films/lorem-ipsum/film.json'), 'utf8'));
async function load(edit, files = []) {
  const dir = mkdtempSync(path.join(tmpdir(), 'strobe-process-'));
  try {
    for (const f of files) { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); writeFileSync(path.join(dir, f), 'x'); }
    const c = base(); edit(c); writeFileSync(path.join(dir, 'film.json'), JSON.stringify(c));
    return { film: await loadFilm(dir), dir };
  } catch (e) { return { error: e.message, dir }; }
  finally { rmSync(dir, { recursive: true, force: true }); }
}
const v2 = (c) => Object.assign(c, { version: 2, motif: 'a key left on a dark table', rule: 'every cut lands on the key' });

test('a version-2 film names its motif and its one rule', async () => {
  assert.equal((await load(v2)).error, undefined);
  assert.match((await load((c) => { v2(c); delete c.motif; })).error, /"motif"/);
  assert.match((await load((c) => { v2(c); c.rule = ' '; })).error, /"rule"/);
  assert.match((await load((c) => { v2(c); c.rule = 'one. two. three.'; })).error, /"rule".*one sentence/);
  assert.match((await load((c) => { c.version = 3; })).error, /"version"/);
  assert.equal((await load(() => {})).error, undefined, 'a film without version is version 1 and needs neither');
});

test('refs takes one to four images inside the film folder', async () => {
  const one = await load((c) => { c.refs = ['refs/a.jpg']; }, ['refs/a.jpg']);
  assert.equal(one.error, undefined);
  assert.deepEqual(one.film.refs, [path.join(one.dir, 'refs/a.jpg')]);
  const four = ['a.jpg', 'b.png', 'c.webp', 'd.jpeg'].map((f) => 'refs/' + f);
  assert.equal((await load((c) => { c.refs = four; }, four)).error, undefined);
  assert.match((await load((c) => { c.refs = []; })).error, /"refs"/);
  assert.match((await load((c) => { c.refs = [...four, 'refs/e.jpg']; }, [...four, 'refs/e.jpg'])).error, /"refs"/);
  assert.match((await load((c) => { c.refs = ['../outside.jpg']; })).error, /inside the film folder/);
  assert.match((await load((c) => { c.refs = ['refs/missing.jpg']; })).error, /no refs\/missing\.jpg/);
  assert.match((await load((c) => { c.refs = ['refs/a.txt']; }, ['refs/a.txt'])).error, /image/);
});

test('the sheet samples three phases (frames 2, 12 and 22) of every block', async () => {
  const { film } = await load(() => {});
  const blocks = film.order, frames = sheetFrames(film.map);
  assert.equal(frames.length, blocks.length * 3);
  const first = film.map.find((m) => m.block === blocks[1]).beat;
  assert.deepEqual(frames.slice(3, 6), [first * 24 + 2, first * 24 + 12, first * 24 + 22]);
});

test('a version-2 film is warned when one kind of block runs three times in a row', async () => {
  const run = await load((c) => { v2(c); c.acts = [{ label: 'Lorem', blocks: ['key', 'impact', 'crop', 'panels', 'dial'] }]; });
  assert.equal(run.error, undefined);
  assert.equal(run.film.warnings.length, 1);
  assert.match(run.film.warnings[0], /impact, crop, panels/);
  const mixed = await load((c) => { v2(c); c.acts = [{ label: 'Lorem', blocks: ['impact', 'key', 'crop', 'dial', 'panels'] }]; });
  assert.deepEqual(mixed.film.warnings, []);
  assert.deepEqual((await load(() => {})).film.warnings, [], 'version 1 films are not warned');
  const take = await load((c) => { v2(c); c.pack = 'train'; c.acts = [{ label: 'Wait', blocks: ['empty', 'approach', 'pass', 'tail', 'clunk'] }]; });
  assert.equal(take.error, undefined); assert.deepEqual(take.film.warnings, [], 'one continuous take is not a run of blocks');
});

test('measure reads the main colours and the contrast of an image', () => {
  const px = Buffer.alloc(100 * 3);
  for (let i = 0; i < 100; i++) px.set(i < 75 ? [10, 10, 10] : [240, 240, 240], i * 3);
  const m = measure(px);
  assert.equal(m.palette[0].hex, '#000000');
  assert.equal(m.palette[0].share, 0.75);
  assert.equal(m.palette[1].hex, '#f0f0f0');
  assert.ok(m.contrast > 0.8, String(m.contrast));
  assert.ok(measure(Buffer.alloc(300, 128)).contrast < 0.01);
});

test('make.mjs new writes a version-2 skeleton with the motif and rule given', () => {
  const dir = path.join(mkdtempSync(path.join(tmpdir(), 'strobe-new-')), 'film');
  try {
    const r = spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), 'new', dir, '--pack', 'keys', '--motif', 'a key left on a dark table', '--rule', 'every cut lands on the key'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const c = JSON.parse(readFileSync(path.join(dir, 'film.json'), 'utf8'));
    assert.equal(c.version, 2); assert.equal(c.motif, 'a key left on a dark table'); assert.equal(c.rule, 'every cut lands on the key');
    const blank = path.join(path.dirname(dir), 'blank');
    assert.equal(spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), 'new', blank, '--pack', 'keys'], { encoding: 'utf8' }).status, 0);
    const c2 = JSON.parse(readFileSync(path.join(blank, 'film.json'), 'utf8'));
    assert.equal(c2.version, 2); assert.equal(c2.motif, ''); assert.equal(c2.rule, '');
    assert.ok(existsSync(blank));
  } finally { rmSync(path.dirname(dir), { recursive: true, force: true }); }
});

test('the banned list names the tells found so far', () => {
  const md = readFileSync(path.join(KIT, 'references/banned.md'), 'utf8');
  for (const t of [/white-noise shake/i, /every frame/i, /one curve/i, /three times in a row/i]) assert.match(md, t);
});
