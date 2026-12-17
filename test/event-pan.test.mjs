import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const skill = join(root, 'plugins/video-covers/skills/lit-typographic-motion');
const { validateTreatment } = await import(join(skill, 'engine/node/treatment.mjs'));
const { buildScore, PAN, panBalance, Stem } = await import(join(skill, 'engine/node/score.mjs'));
const { main } = await import(join(skill, 'scripts/motion.mjs'));
const base = JSON.parse(readFileSync(join(root, 'test/fixtures/stage-treatment.json'), 'utf8'));
const SR = 48000;

const withPan = (pan, index = 2) => ({ ...base, sound: { ...base.sound, events: base.sound.events.map((e, i) => (i === index ? { ...e, pan } : e)) } });
const valid = (t) => validateTreatment(t, { examples: [] });
const energy = (x, from = 0, to = x.length) => { let e = 0; for (let i = from; i < to; i++) e += x[i] * x[i]; return e; };
const db = (a, b) => 10 * Math.log10(a / b);

test('a path of keys is accepted, and an event without one is unchanged', () => {
  assert.doesNotThrow(() => valid(withPan([[13.9, 0], [14.6, 1]])));
  assert.doesNotThrow(() => valid(withPan([[14.2, 0.5]])));
  assert.doesNotThrow(() => valid(base));
});

test('a malformed pan path is refused by the treatment validator, naming the key', () => {
  const bad = (pan, re) => assert.throws(() => valid(withPan(pan)), re);
  bad([[14.5, 0], [14.2, 1]], /sound\.events\[2\]\.pan\[1\].*strictly increasing/su);
  bad([[14.2, 0], [14.2, 1]], /strictly increasing/u);
  bad([[14.2, -0.1], [14.6, 1]], /sound\.events\[2\]\.pan\[0\].*0 to 1/su);
  bad([[14.2, 0], [14.6, 1.5]], /sound\.events\[2\]\.pan\[1\].*0 to 1/su);
  bad(Array.from({ length: 33 }, (_, i) => [14 + i * 0.01, 0.5]), /at most 32 keys/u);
  bad('left to right', /sound\.events\[2\]\.pan.*\[\[t, x\]/su);
  bad([[14.2]], /sound\.events\[2\]\.pan\[0\]/u);
  bad([], /sound\.events\[2\]\.pan/u);
  assert.doesNotThrow(() => valid(withPan(Array.from({ length: 32 }, (_, i) => [14 + i * 0.01, 0.5]))));
});

test('exit 16: the sound command refuses a treatment whose pan path runs backwards', async () => {
  const out = mkdtempSync(join(tmpdir(), 'event-pan-'));
  try {
    writeFileSync(join(out, 'treatment.json'), JSON.stringify(withPan([[14.5, 0], [14.2, 1]])));
    let stderr = '';
    const code = await main(['sound', '--out', out], { env: process.env, stdout: { write() {} }, stderr: { write: (s) => { stderr += s; } } });
    assert.equal(code, 16);
    assert.match(stderr, /sound\.events\[2\]\.pan/u);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test('balance is (2x - 1) x 0.65, interpolated in time and held at the first and last keys', () => {
  assert.equal(PAN.maxBalance, 0.65);
  const path = [[2, 0], [4, 1]];
  assert.ok(Math.abs(panBalance(path, 2) + 0.65) < 1e-12);
  assert.ok(Math.abs(panBalance(path, 3)) < 1e-12);
  assert.ok(Math.abs(panBalance(path, 4) - 0.65) < 1e-12);
  assert.ok(Math.abs(panBalance(path, 1) + 0.65) < 1e-12, 'held before the first key');
  assert.ok(Math.abs(panBalance(path, 9) - 0.65) < 1e-12, 'held after the last key');
  assert.ok(Math.abs(panBalance(path, 2.5) - (2 * 0.25 - 1) * 0.65) < 1e-12);
  assert.ok(Math.abs(panBalance([[5, 0.75]], 0) - 0.325) < 1e-12, 'a single key holds');
});

test('an event panned from 0 to 1 is left-heavy in its first half, right-heavy in its second, and as loud as the centred one', () => {
  const n = SR; // one second
  const mono = Float64Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * 220 * i) / SR) * (1 - i / n));
  const path = [[0, 0], [1, 1]];
  const moving = new Stem(n);
  moving.addPanned(0, mono, path, 1);
  const centred = new Stem(n);
  centred.add(0, mono, 0, 1);
  const h = n / 2;
  assert.ok(energy(moving.L, 0, h) > energy(moving.R, 0, h), 'left energy leads in the first half');
  assert.ok(energy(moving.R, h, n) > energy(moving.L, h, n), 'right energy leads in the second');
  const total = (s) => energy(s.L) + energy(s.R);
  assert.ok(Math.abs(db(total(moving), total(centred))) < 0.1, `total ${db(total(moving), total(centred)).toFixed(3)} dB from the centred event`);
  // A path held at the centre is the centred event.
  const held = new Stem(n);
  held.addPanned(0, mono, [[0, 0.5]], 1);
  assert.ok(Math.abs(db(energy(held.L), energy(centred.L))) < 0.01);
});

test('a scored film renders a panned tap across the frame, records panPath, and leaves the other events centred', () => {
  const frameCount = base.durationSec * 30;
  const panned = withPan([[14.2, 0], [14.6, 1]]);
  const a = buildScore({ treatment: panned, frameCount, fps: 30, cutTimes: base.beats.slice(1).map((b) => b.t0) });
  const events = a.cues.filter((c) => c.kind === 'event');
  assert.deepEqual(events.map((c) => c.panPath ?? null), [null, null, [[14.2, 0], [14.6, 1]], null]);
  const L = a.stems.events.left;
  const R = a.stems.events.right;
  const s = (t) => Math.round(t * SR);
  assert.ok(energy(L, s(14.2), s(14.4)) > energy(R, s(14.2), s(14.4)), 'first half: left');
  assert.ok(energy(R, s(14.4), s(14.6)) > energy(L, s(14.4), s(14.6)), 'second half: right');
  // The unpanned events keep their own fixed pan (the 16.2 s tap sits right of centre at 0.1).
  assert.ok(energy(R, s(16.2), s(16.5)) > energy(L, s(16.2), s(16.5)));
  const plain = buildScore({ treatment: base, frameCount, fps: 30, cutTimes: base.beats.slice(1).map((b) => b.t0) });
  assert.ok(plain.cues.every((c) => !('panPath' in c)));
});

test('the sound command writes panPath into sound-cues.json', async () => {
  const out = mkdtempSync(join(tmpdir(), 'event-pan-'));
  try {
    writeFileSync(join(out, 'treatment.json'), JSON.stringify(withPan([[14.2, 0], [14.6, 1]])));
    let stdout = '';
    const code = await main(['sound', '--out', out], { env: process.env, stdout: { write: (s) => { stdout += s; } }, stderr: { write() {} } });
    assert.equal(code, 0, stdout);
    const cues = JSON.parse(readFileSync(join(out, 'sound-cues.json'), 'utf8')).cues;
    assert.deepEqual(cues.filter((c) => c.kind === 'event').map((c) => c.panPath ?? null), [null, null, [[14.2, 0], [14.6, 1]], null]);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
