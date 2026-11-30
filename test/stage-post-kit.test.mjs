import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const engine = join(root, 'plugins/video-covers/skills/lit-typographic-motion/engine');
const { applyPost, postFor, postProblem } = await import(join(engine, 'node/film-post.mjs'));
const { blendFrames } = await import(join(engine, 'node/blend.mjs'));
const { validateTreatment } = await import(join(engine, 'node/treatment.mjs'));
const { filmQaRules, parseFilmLog } = await import(join(engine, 'node/film-qa.mjs'));
const { cellsFromRgba } = await import(join(root, 'plugins/video-covers/skills/lit-typographic-motion/engine/core/flash.mjs'));
const { FramePool } = await import(join(engine, 'node/stage-capture.mjs'));
const { encodePng, rgbaToRgb } = await import(join(engine, 'node/png.mjs'));
const base = JSON.parse(readFileSync(join(root, 'test/fixtures/stage-treatment.json'), 'utf8'));

const W = 256;
const H = 128;
const flat = (v) => {
  const b = Buffer.alloc(W * H * 4, v);
  for (let i = 3; i < b.length; i += 4) b[i] = 255;
  return b;
};
const stats = (rgba, ref = 0) => {
  let s = 0;
  let s2 = 0;
  const n = W * H;
  for (let i = 0; i < rgba.length; i += 4) {
    const v = rgba[i] - ref;
    s += v;
    s2 += v * v;
  }
  return { mean: s / n, sd: Math.sqrt(s2 / n - (s / n) ** 2) };
};
// Grain's sd on a flat grey frame, in 8-bit code values: the type path's shape (uniform noise mixed
// 0.6 / 0.4 from two scales, weighted 0.55 + 1.2 l (1 - l)) works out to this.
const expectedSd = (grain, v) => {
  const l = v / 255;
  return Math.sqrt(0.6 ** 2 + 0.4 ** 2) * Math.sqrt(1 / 12) * grain * (0.55 + 1.2 * l * (1 - l)) * 255;
};

test('the kit is off unless a treatment asks for it', () => {
  assert.equal(postFor({}), null);
  assert.equal(postFor({ post: {} }), null);
  assert.equal(postFor({ post: { grain: 0, halation: 0, ca: 0 } }), null);
  assert.deepEqual(postFor({ post: { grain: 0.05 } }), { halation: 0, ca: 0, grain: 0.05 });
  const t = validateTreatment(base, { examples: [] });
  assert.equal('post' in t, false);
  assert.equal(postFor(t), null);
});

test('the validator takes the type path\'s fields in range and names the field it refuses', () => {
  const check = (post, extra = {}) => validateTreatment({ ...base, ...extra, post }, { examples: [] });
  assert.deepEqual(check({ halation: 0.4, ca: 1.5, grain: 0.05 }).post, { halation: 0.4, ca: 1.5, grain: 0.05 });
  assert.deepEqual(check({}).post, {});
  assert.throws(() => check({ grain: 1.5 }), /post\.grain/u);
  assert.throws(() => check({ grain: -0.1 }), /post\.grain/u);
  assert.throws(() => check({ halation: 2 }), /post\.halation/u);
  assert.throws(() => check({ ca: -1 }), /post\.ca/u);
  assert.throws(() => check({ grain: '0.05' }), /post\.grain/u);
  assert.throws(() => check({ grain: null }), /post\.grain/u);
  assert.throws(() => check({ vignette: 0.2 }), /post\.vignette/u);
  assert.throws(() => check([0.05]), /post/u);
  assert.equal(postProblem({ grain: 0.05 }), null);
});

test('grain is the same bytes for the same frame index, in any process, and differs between frames', () => {
  const src = flat(128);
  const post = { halation: 0, ca: 0, grain: 0.06 };
  const a = applyPost(src, W, H, 12, post);
  assert.ok(a.equals(applyPost(src, W, H, 12, post)), 'the same frame twice');
  assert.ok(!a.equals(applyPost(src, W, H, 13, post)), 'the next frame draws other grain');
  const code = `
    import { applyPost } from ${JSON.stringify(join(engine, 'node/film-post.mjs'))};
    import { createHash } from 'node:crypto';
    const b = Buffer.alloc(${W * H * 4}, 128); for (let i = 3; i < b.length; i += 4) b[i] = 255;
    process.stdout.write(createHash('sha256').update(applyPost(b, ${W}, ${H}, 12, { halation: 0, ca: 0, grain: 0.06 })).digest('hex'));`;
  const other = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
  assert.equal(other.status, 0, other.stderr);
  assert.equal(other.stdout, createHash('sha256').update(a).digest('hex'), 'a second process draws the same grain');
});

test('grain keeps its amount after the 16-sub-frame blend, where grain drawn before the blend would lose three quarters', () => {
  const grain = 0.06;
  const post = { halation: 0, ca: 0, grain };
  const sub = Array.from({ length: 16 }, () => flat(128));
  const blended = blendFrames(sub);
  const after = stats(applyPost(blended, W, H, 7, post), 128);
  const want = expectedSd(grain, 128);
  assert.ok(Math.abs(after.sd - want) / want < 0.1, `sd ${after.sd.toFixed(2)} against the requested ${want.toFixed(2)}`);
  assert.ok(Math.abs(after.mean) < 0.3, `grain adds no brightness (mean shift ${after.mean.toFixed(2)})`);
  const before = stats(blendFrames(sub.map((f, i) => applyPost(f, W, H, 100 + i, post))), 128);
  assert.ok(before.sd < after.sd / 2.5, `grain drawn inside the blend is ${before.sd.toFixed(2)}, a quarter of ${after.sd.toFixed(2)}`);
});

test('grain scales with the requested amount and is strongest in the mid tones', () => {
  const sd = (grain, v) => stats(applyPost(flat(v), W, H, 1, { halation: 0, ca: 0, grain }), v).sd;
  assert.ok(Math.abs(sd(0.1, 128) / sd(0.05, 128) - 2) < 0.2);
  assert.ok(sd(0.06, 128) > sd(0.06, 16) * 1.3);
});

test('halation warms the glow round a highlight and leaves a dark frame alone; ca fringes red and blue apart at the edge', () => {
  const frame = (paint) => {
    const b = Buffer.alloc(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      [b[o], b[o + 1], b[o + 2]] = paint(x, y);
      b[o + 3] = 255;
    }
    return b;
  };
  const px = (b, x, y) => [...b.subarray((y * W + x) * 4, (y * W + x) * 4 + 3)];
  const lit = frame((x, y) => (x >= 118 && x < 138 && y >= 54 && y < 74 ? [255, 255, 255] : [8, 8, 8]));
  const glow = applyPost(lit, W, H, 0, { halation: 0.6, ca: 0, grain: 0 });
  const near = px(glow, 112, 64);
  assert.ok(near[0] > 8 + 6 && near[0] > near[2] + 6, `a warm glow beside the highlight: ${near}`);
  assert.deepEqual(px(glow, 4, 4), [8, 8, 8], 'far from it nothing changes');
  assert.ok(applyPost(lit, W, H, 0, { halation: 0, ca: 0, grain: 0 }).equals(lit), 'every field at neutral is a copy');
  const dark = frame(() => [8, 8, 8]);
  assert.ok(applyPost(dark, W, H, 0, { halation: 0.6, ca: 0, grain: 0 }).equals(dark));
  const line = frame((x) => (x >= 226 && x < 230 ? [255, 255, 255] : [0, 0, 0]));
  // ca is pixels at 1080p, so on this 128-px-high frame it takes a large value to move a pixel.
  const fringed = applyPost(line, W, H, 0, { halation: 0, ca: 40, grain: 0 });
  const inner = px(fringed, 223, 64);
  const outer = px(fringed, 233, 64);
  assert.ok(inner[0] > inner[2] + 20, `red leans toward the centre: ${inner}`);
  assert.ok(outer[2] > outer[0] + 20, `blue leans outward: ${outer}`);
  const centre = frame((x) => (x >= 126 && x < 130 ? [255, 255, 255] : [0, 0, 0]));
  assert.deepEqual(px(applyPost(centre, W, H, 0, { halation: 0, ca: 40, grain: 0 }), 128, 64), [255, 255, 255], 'no fringe at the centre');
});

test('the worker applies the kit after the analysis: audit inputs stay the page\'s frame, the film frame carries the grain', async () => {
  const src = flat(128);
  const png = encodePng(rgbaToRgb(src, W, H), W, H, 3, { level: 1 });
  const pool = new FramePool(2);
  try {
    const plain = await pool.analyze(png, W, H);
    const kit = await pool.analyze(png, W, H, { halation: 0, ca: 0, grain: 0.06, frame: 9 });
    assert.equal(plain.film, null);
    assert.equal(kit.rgbaSha256, plain.rgbaSha256, 'the determinism hash reads the picture before the kit');
    assert.deepEqual([kit.luminanceP995, kit.busy], [plain.luminanceP995, plain.busy]);
    assert.ok(kit.rgba.equals(plain.rgba));
    assert.ok(kit.film.equals(applyPost(src, W, H, 9, { halation: 0, ca: 0, grain: 0.06 })), 'the film frame is exactly the kit on frame 9');
    assert.equal(kit.filmCells.R.length, plain.cells.R.length);
  } finally {
    await pool.close();
  }
});

test('the encode check warns when the grain is too fine for 8 bits or the stream too thin, and stays silent without grain', () => {
  const log = (kbps, fmt = 'yuv420p') => `Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), ${fmt}(tv, bt709, progressive), 1920x1080 [SAR 1:1 DAR 16:9], ${kbps} kb/s, 60 fps, 60 tbr, 15360 tbn (default)`;
  const rules = (kbps, grain) => filmQaRules(parseFilmLog(log(kbps), { durationSec: 4 }), { fps: 60, hasAudio: false, grain });
  assert.deepEqual(parseFilmLog(log(24000), { durationSec: 4 }).video, { pixFmt: 'yuv420p', width: 1920, height: 1080, kbps: 24000 });
  assert.equal(rules(24000, 0).find((r) => r.id === 'FILM-GRAIN'), undefined);
  assert.equal(rules(24000, 0.05).find((r) => r.id === 'FILM-GRAIN').status, 'PASS');
  assert.match(rules(4000, 0.05).find((r) => r.id === 'FILM-GRAIN').detail, /too few bits/u);
  assert.match(rules(24000, 0.01).find((r) => r.id === 'FILM-GRAIN').detail, /rounds away/u);
  assert.equal(rules(24000, 0.01).find((r) => r.id === 'FILM-GRAIN').status, 'WARN');
  assert.match(rules(62000, 0.05).find((r) => r.id === 'FILM-GRAIN').detail, /MB a minute/u);
});

test('grain is luminance-neutral at the flash audit\'s cell scale on a real frame size, so it cannot read as a flash', () => {
  const FW = 1920;
  const FH = 1080;
  const full = (v) => {
    const b = Buffer.alloc(FW * FH * 4, v);
    for (let i = 3; i < b.length; i += 4) b[i] = 255;
    return b;
  };
  for (const v of [16, 128, 235]) {
    const plain = cellsFromRgba(full(v), FW, FH);
    const kit = cellsFromRgba(applyPost(full(v), FW, FH, 5, { halation: 0, ca: 0, grain: 0.05 }), FW, FH);
    // The audit's cells are 6 px square and its window a quarter of the frame: a cell may wobble, the window mean may not.
    let worst = 0;
    let drift = 0;
    for (const c of ['R', 'G', 'B']) plain[c].forEach((p, i) => { worst = Math.max(worst, Math.abs(p - kit[c][i])); drift += (kit[c][i] - p) / plain[c].length / 3; });
    assert.ok(Math.abs(drift) < 0.0005, `at grey ${v} the frame's mean moves ${drift.toFixed(6)} in linear light`);
    assert.ok(worst < 0.02, `at grey ${v} the biggest cell moves ${worst.toFixed(5)} (the audit steps at 0.1)`);
  }
});
