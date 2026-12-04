// strobe-reel quiet films: a film's own track, the soft lens drawn under sharp type, a scope from the sound.
// No Blender, Chrome or ffmpeg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

test('readTrack ramps a cut track down over its last 50 ms, and leaves a short one alone', () => {
  const t = readTrack(pcm(48000, 2, 96000), 48000);
  assert.equal(t.data[2 * (48000 - 2400) - 2], 1000);
  assert.ok(Math.abs(t.data[2 * 47999]) <= 1 && Math.abs(t.mono[47999]) <= 1);
  assert.ok(t.data[2 * 47000] > 0 && t.data[2 * 47000] < 1000);
  assert.equal(readTrack(pcm(48000, 1, 1000), 1000).mono[999], 1000);
});

test('readTrack takes 16-bit WAVE_FORMAT_EXTENSIBLE and refuses broken or wide fmt chunks', () => {
  const ext = (sub) => { const b = pcm(48000, 2, 10), x = Buffer.alloc(b.length + 24); b.copy(x, 0, 0, 20); x.writeUInt32LE(40, 16); b.copy(x, 20, 20, 36);
    x.writeUInt16LE(0xfffe, 20); x.writeUInt16LE(22, 36); x.writeUInt16LE(16, 38); x.writeUInt32LE(3, 40); x.writeUInt16LE(sub, 44); b.copy(x, 60, 36); x.writeUInt32LE(x.length - 8, 4); return x; };
  assert.equal(readTrack(ext(1), 10).channels, 2);
  assert.throws(() => readTrack(ext(3), 10), /16-bit/);
  const three = pcm(48000, 3, 10); assert.throws(() => readTrack(three, 10), /mono or stereo/);
  const short = pcm(48000, 2, 10); short.writeUInt32LE(8, 16); assert.throws(() => readTrack(short, 10), /fmt/);
});

test('phase with no lag or a negative one gives no figure', () => {
  assert.deepEqual(phase([0.1, 0.2, 0.3], -1), []);
  assert.deepEqual(phase([0.1, 0.2], 0), [[0.1, 0.1], [0.2, 0.2]]);
});

test('soften draws with its own alpha and composite, whatever the scene left set', () => {
  assert.match(soften.toString(), /x\.save\(\);[^]*x\.globalAlpha\s*=\s*1[^]*x\.globalCompositeOperation\s*=\s*'source-over'[^]*x\.drawImage\(s\[0\]/);
});

test('filmSamples gives the soundtrack length without writing the sound', async () => {
  const { loadFilm } = await import(path.join(KIT, 'engine/check.mjs'));
  const { filmSamples, soundtrack } = await import(path.join(KIT, 'engine/audio.mjs'));
  const film = await loadFilm(path.join(KIT, 'films/lorem-ipsum'));
  assert.equal(filmSamples(film), soundtrack(film).length);
  assert.doesNotMatch(readFileSync(path.join(KIT, 'make.mjs'), 'utf8'), /readTrack\([^)]*synth\.length/);
});

test('a pack may not declare a name the engine puts on the page', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'strobe-clash-'));
  try {
    const c = JSON.parse(readFileSync(path.join(KIT, 'films/lorem-ipsum/film.json'), 'utf8'));
    writeFileSync(path.join(dir, 'film.json'), JSON.stringify(c));
    const pk = path.join(dir, 'pack'), src = path.join(KIT, 'packs', c.pack || 'keys');
    mkdirSync(pk);
    for (const f of ['cues.mjs', 'data.mjs', 'scenes.js', 'shots.py']) writeFileSync(path.join(pk, f), readFileSync(path.join(src, f)));
    writeFileSync(path.join(pk, 'scenes.js'), readFileSync(path.join(src, 'scenes.js'), 'utf8') + '\nconst soften=1;\n');
    const r = run(dir);
    assert.equal(r.status, 2, r.stdout);
    assert.match(r.stderr, /soften/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
