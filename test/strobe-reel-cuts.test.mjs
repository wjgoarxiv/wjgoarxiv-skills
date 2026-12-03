// strobe-reel: transitions between blocks ("cuts") and the flow block are checked by name. No Blender, Chrome or ffmpeg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const { loadFilm, CUT_KINDS } = await import(path.join(KIT, 'engine/check.mjs'));
const { CORE } = await import(path.join(KIT, 'engine/blocks.mjs'));
const { blockCues } = await import(path.join(KIT, 'engine/audio.mjs'));

const base = { seed: 7, words: ['Ink', 'Bend', 'Rest'], sub: ['묻히고', '굽히고', '쉰다'], acts: [{ label: 'Ink', blocks: ['impact', 'crop', 'panels'] }, { label: 'Rest', blocks: ['flow', 'lock'] }] };
async function load(extra) {
  const dir = mkdtempSync(path.join(tmpdir(), 'cuts-'));
  try { writeFileSync(path.join(dir, 'film.json'), JSON.stringify({ ...base, ...extra })); return await loadFilm(dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}
const refuses = async (extra, re) => assert.rejects(load(extra), re);

test('six transition kinds, in a fixed order the page relies on', () => {
  assert.deepEqual(CUT_KINDS, ['push', 'whip', 'wipe', 'zoom', 'leak', 'luma']);
});
test('a film may put a transition on any block but the first', async () => {
  const film = await load({ cuts: { crop: { kind: 'push' }, panels: { kind: 'zoom', beats: 2 }, flow: { kind: 'luma', beats: 0.25 } } });
  assert.deepEqual(Object.keys(film.cfg.cuts), ['crop', 'panels', 'flow']);
  assert.equal((await load({})).cfg.cuts, undefined);
});
test('a wrong transition is refused by name', async () => {
  await refuses({ cuts: [] }, /"cuts" maps a block/);
  await refuses({ cuts: { crop: { kind: 'spin' } } }, /cuts\.crop\.kind must be one of push, whip, wipe, zoom, leak, luma/);
  await refuses({ cuts: { crop: 'push' } }, /cuts\.crop\.kind/);
  await refuses({ cuts: { crop: { kind: 'push', beats: 0.1 } } }, /cuts\.crop\.beats must be 0\.25 to 2/);
  await refuses({ cuts: { crop: { kind: 'push', beats: 3 } } }, /cuts\.crop\.beats must be 0\.25 to 2/);
  await refuses({ cuts: { crop: { kind: 'push', beats: 1.5 } } }, /cuts\.crop\.beats is longer than the block \(1 beat/);
  await refuses({ cuts: { slash: { kind: 'push' } } }, /cuts\.slash: the film has no block "slash"/);
  await refuses({ cuts: { impact: { kind: 'push' } } }, /cuts\.impact: the first block has nothing to cut from/);
});
test('flow is a core block of two beats with its own sound', async () => {
  assert.equal(CORE.flow, 2);
  const film = await load({});
  assert.equal(typeof blockCues(film).flow, 'function');
  assert.ok(film.map.filter((m) => m.block === 'flow').length === 2);
  assert.deepEqual(film.plates, {}, 'flow needs no Blender plate');
});
