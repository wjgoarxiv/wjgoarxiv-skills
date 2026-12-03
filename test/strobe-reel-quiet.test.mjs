// strobe-reel quiet films: a film's own track, the soft lens drawn under sharp type, a scope from the sound.
// No Blender, Chrome or ffmpeg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { readTrack } from '../plugins/video-covers/skills/lit-strobe-reel/engine/audio.mjs';
import { phase, soften } from '../plugins/video-covers/skills/lit-strobe-reel/engine/quiet.mjs';

const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const run = (dir) => spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), dir, '--check'], { encoding: 'utf8' });
const pcm = (sr, ch, n, bits = 16) => {
  const bytes = bits / 8, b = Buffer.alloc(44 + n * ch * bytes);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * ch * bytes, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(ch, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * ch * bytes, 28);
  b.writeUInt16LE(ch * bytes, 32); b.writeUInt16LE(bits, 34); b.write('data', 36); b.writeUInt32LE(n * ch * bytes, 40);
  if (bits === 16) for (let i = 0; i < n; i++) { b.writeInt16LE(1000, 44 + i * ch * 2); if (ch > 1) b.writeInt16LE(-1000, 46 + i * ch * 2); }
  return b;
};
function withFilm(edit, files, fn) {
  const dir = mkdtempSync(path.join(tmpdir(), 'strobe-quiet-'));
  try {
    const c = JSON.parse(readFileSync(path.join(KIT, 'films/lorem-ipsum/film.json'), 'utf8')); edit(c);
    writeFileSync(path.join(dir, 'film.json'), JSON.stringify(c));
    for (const [n, b] of Object.entries(files)) writeFileSync(path.join(dir, n), b);
    return fn(run(dir));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('track names a wav inside the film folder', () => {
  withFilm((c) => { c.track = 'song.wav'; }, { 'song.wav': pcm(48000, 2, 4800) }, (r) => assert.equal(r.status, 0, r.stderr));
  withFilm((c) => { c.track = 'none.wav'; }, {}, (r) => { assert.equal(r.status, 2); assert.match(r.stderr, /track/); });
  withFilm((c) => { c.track = '../song.wav'; }, {}, (r) => { assert.equal(r.status, 2); assert.match(r.stderr, /inside the film folder/); });
  withFilm((c) => { c.track = 'song.mp3'; }, { 'song.mp3': 'x' }, (r) => { assert.equal(r.status, 2); assert.match(r.stderr, /wav/); });
});

test('readTrack keeps the channels, fits the film length and gives a mono mix for the levels', () => {
  const t = readTrack(pcm(48000, 2, 100), 150);
  assert.equal(t.channels, 2);
  assert.equal(t.data.length, 300);
  assert.equal(t.mono.length, 150);
  assert.equal(t.mono[0], 0);
  assert.equal(t.data[299], 0);
  assert.equal(readTrack(pcm(48000, 1, 100), 40).mono.length, 40);
});

test('readTrack refuses what the engine cannot play', () => {
  assert.throws(() => readTrack(pcm(44100, 2, 10), 10), /48 kHz/);
  assert.throws(() => readTrack(pcm(48000, 2, 10, 24), 10), /16-bit/);
});

test('phase pairs each sample with a later one', () => {
  assert.deepEqual(phase([0, 0.1, 0.2, 0.3], 2), [[0, 0.2], [0.1, 0.3]]);
  assert.deepEqual(phase([0.5], 3), []);
});

test('soften is a page function that reaches only page globals', () => {
  const src = soften.toString();
  assert.match(src, /^function soften\(/);
  assert.doesNotMatch(src, /\bimport\b|\brequire\(/);
  assert.match(readFileSync(path.join(KIT, 'make.mjs'), 'utf8'), /\+soften\+phase/);
});
