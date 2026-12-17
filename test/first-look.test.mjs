import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const engine = join(root, 'plugins/video-covers/skills/lit-typographic-motion/engine');
const { firstLookFrames, FIRST_LOOK, stillsPlan, writeStills, firstLookPng } = await import(join(engine, 'node/stills.mjs'));
const { checkAnswers } = await import(join(engine, 'node/look.mjs'));
const { decodePng } = await import(join(engine, 'node/png.mjs'));

const strictlyIncreasing = (a) => a.every((v, i) => i === 0 || v > a[i - 1]);

test('a 20 s 60 fps film: 16 frames, one from the middle of each slot of the first 6 s, strictly increasing', () => {
  const frames = firstLookFrames({ fps: 60, frameCount: 1200 });
  assert.equal(frames.length, 16);
  assert.ok(strictlyIncreasing(frames));
  assert.ok(frames.every((f) => f / 60 < 6), 'all under 6 s');
  // Slot k spans [k * 22.5, (k + 1) * 22.5) frames; its middle is (k + 0.5) * 22.5.
  frames.forEach((f, k) => assert.ok(Math.abs(f - (k + 0.5) * 22.5) <= 0.5, `slot ${k}: frame ${f}`));
  assert.equal(FIRST_LOOK.frames, 16);
  assert.equal(FIRST_LOOK.spanSec, 6);
});

test('a film shorter than 18 s is read over its first third; exactly 18 s reads 6 s', () => {
  const short = firstLookFrames({ fps: 30, frameCount: 12 * 30 });
  assert.equal(short.length, 16);
  assert.ok(strictlyIncreasing(short));
  assert.ok(short.every((f) => f / 30 < 4), 'a 12 s film looks at its first 4 s');
  assert.ok(short.at(-1) / 30 > 3.8, 'and reaches the end of that third');
  const edge = firstLookFrames({ fps: 30, frameCount: 18 * 30 });
  assert.ok(edge.at(-1) / 30 < 6 && edge.at(-1) / 30 > 5.7);
});

test('a very short or low-rate film still gives 16 strictly increasing frames inside the film', () => {
  const tiny = firstLookFrames({ fps: 24, frameCount: 20 });
  assert.equal(tiny.length, 16);
  assert.ok(strictlyIncreasing(tiny));
  assert.ok(tiny.every((f) => f >= 0 && f < 20));
});

test('the stills plan captures the first-look frames too', () => {
  const plan = stillsPlan({ beats: [{ t0: 0, t1: 10 }, { t0: 10, t1: 20 }], fps: 60, frameCount: 1200, cuts: [600] });
  assert.deepEqual(plan.firstLook, firstLookFrames({ fps: 60, frameCount: 1200 }));
  for (const f of plan.firstLook) assert.ok(plan.all.has(f));
});

test('writeStills writes stills/first-look.png, 4 x 4 and unlabelled, and lists it in the index', () => {
  const out = mkdtempSync(join(tmpdir(), 'first-look-'));
  try {
    const width = 64, height = 36, fps = 30, frameCount = 600;
    const plan = stillsPlan({ beats: [{ t0: 0, t1: 10 }, { t0: 10, t1: 20 }], fps, frameCount, cuts: [300] });
    const frames = new Map([...plan.all].map((f) => [f, Buffer.alloc(width * height * 4, f % 250)]));
    const { index } = writeStills({ out, plan, frames, width, height, fps, frameCount, round: 1, stillsOnly: true, path: 'stage' });
    const entry = index.files.find((f) => f.file === 'stills/first-look.png');
    assert.equal(entry.kind, 'first-look');
    assert.deepEqual(entry.frames, plan.firstLook);
    assert.ok(index.files.some((f) => f.file === 'stills/sheet.png'));
    // Four tiles across and down: 16 tiles in 4 columns.
    const png = firstLookPng(plan.firstLook.map(() => Buffer.alloc(width * height * 4, 90)), width, height);
    const img = decodePng(png);
    const tw = 480, th = 270, gap = 12;
    assert.equal(img.width, 4 * tw + 5 * gap);
    assert.equal(img.height, 4 * th + 5 * gap);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

// ---- look round 1 needs firstLook ----

const FILES = ['stills/sheet.png', 'stills/first-look.png', 'stills/beat-01.png', 'stills/beat-02.png', 'stills/board.png'];
const answers = () => Array.from({ length: 10 }, (_, i) => {
  const q = i + 1;
  return {
    q,
    verdict: q === 7 ? 'none' : [4, 8, 9].includes(q) ? 'no' : 'yes',
    frame: q === 10 ? 'stills/beat-02.png' : 'stills/beat-01.png',
    observed: `Observation number ${q}: the hero lands on the left third under warm key light.`,
    ...(q === 1 ? { by: 'blind', sentence: 'A small creature tries to catch something and finally does.' } : {}),
  };
});

function withBoard(fn) {
  const out = mkdtempSync(join(tmpdir(), 'first-look-look-'));
  try {
    mkdirSync(join(out, 'stills'));
    for (const f of FILES) writeFileSync(join(out, f), 'x');
    writeFileSync(join(out, 'treatment.json'), JSON.stringify({ register: 'rich', story: { beat: 1 } }));
    writeFileSync(join(out, 'rehearsal.json'), '{}');
    const stills = { index: { files: FILES.map((file) => ({ file })), round: 1 } };
    return fn((doc, round = 1) => checkAnswers(doc, { round, stills: { index: { ...stills.index, round } }, out }));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}
const round1 = (extra = {}) => ({ viewed: FILES, answers: answers(), weakestBeat: 1, change: 'Moved the hop onto the beat.', rehearsal: 'rehearsal.json', firstLook: { sentence: 'A lamp warms up in a dark room.', by: 'blind' }, ...extra });

test('look refuses round 1 without firstLook, and with a by other than blind or self', () => withBoard((check) => {
  const { firstLook, ...without } = round1();
  assert.throws(() => check(without), /LOOK_REFUSED: round 1 needs firstLook/u);
  assert.throws(() => check(round1({ firstLook: { sentence: 'A lamp warms up in a dark room.', by: 'model' } })), /firstLook\.by must be blind .*or self/u);
  assert.throws(() => check(round1({ firstLook: { sentence: 'A lamp warms up in a dark room.' } })), /firstLook\.by must be blind .*or self/u);
  assert.throws(() => check(round1({ firstLook: { sentence: '', by: 'blind' } })), /firstLook\.sentence/u);
  assert.throws(() => check(round1({ firstLook: { sentence: '<the sentence from first-look.png>', by: 'blind' } })), /firstLook\.sentence/u);
}));

test('look records firstLook in round 1 (blind or self) and does not ask for it in round 2', () => withBoard((check) => {
  assert.deepEqual(check(round1()).firstLook, { sentence: 'A lamp warms up in a dark room.', by: 'blind' });
  assert.equal(check(round1({ firstLook: { sentence: ' A lamp warms up in a dark room. ', by: 'self' } })).firstLook.by, 'self');
  const { weakestBeat, change, rehearsal, firstLook, ...later } = round1();
  assert.equal(check(later, 2).firstLook, undefined);
}));
