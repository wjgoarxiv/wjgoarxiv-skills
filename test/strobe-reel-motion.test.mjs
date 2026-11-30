// strobe-reel: the motion measure (ratio and rhythm maths on synthetic series) and the film's frame size setting.
// No Blender, Chrome or ffmpeg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const { holdRatio, cutsOf, rhythm, segments, lumaJumps, causal, analyse, report } = await import(path.join(KIT, 'engine/motion.mjs'));
const { sizeOf, Bad } = await import(path.join(KIT, 'engine/check.mjs'));

// a film of 60 frames at 60 fps: still, a cut at 20, still, a cut at 40 with a flash (the picture goes bright), still
const series = () => {
  const diff = Array(60).fill(0.001), luma = Array(60).fill(0.2);
  diff[0] = 0; diff[20] = 0.4; diff[40] = 0.6; for (let i = 40; i < 60; i++) luma[i] = 0.7;
  return { width: 160, height: 90, fps: 60, frames: 60, seconds: 1, diff, luma };
};

test('hold ratio is the share of frames below the threshold, the first frame left out', () => {
  assert.equal(holdRatio([0, 0.001, 0.001, 0.5, 0.5]), 0.5);
  assert.equal(holdRatio([0, 0.1, 0.2], 0.05), 0);
  assert.equal(holdRatio([0, 0.001, 0.002], 0.05), 1);
  assert.equal(holdRatio([0]), 0);
  assert.equal(holdRatio(series().diff), 57 / 59);
});

test('cuts are the frames where the change peaks at or above the threshold, each counted once', () => {
  assert.deepEqual(cutsOf(series().diff), [20, 40]);
  assert.deepEqual(cutsOf([0, 0.02, 0.3, 0.3, 0.02, 0.5, 0.2]), [3, 5], 'a plateau counts once, at its last frame');
  assert.deepEqual(cutsOf([0, 0.05, 0.09]), [], 'below the threshold is no cut');
  assert.deepEqual(cutsOf([0, 0.05, 0.09], 0.05), [2]);
  assert.deepEqual(cutsOf([0, 0, 0, 0.9]), [3], 'the last frame can be a cut');
});

test('rhythm gives the gaps, their spread, and zero spread for a metronome', () => {
  const r = rhythm([0, 0.4, 0.8, 1.2]);
  assert.deepEqual(r.intervals, [0.4, 0.4, 0.4]); assert.equal(r.cv, 0); assert.equal(r.median, 0.4); assert.equal(r.count, 4);
  const u = rhythm([0, 0.1, 0.5, 2.5]);
  assert.deepEqual(u.intervals, [0.1, 0.4, 2]); assert.equal(u.min, 0.1); assert.equal(u.max, 2); assert.equal(u.median, 0.4); assert.equal(u.mean, 0.833); assert.equal(u.cv, 1.001);
  assert.deepEqual(rhythm([3]).intervals, []); assert.deepEqual(rhythm([]).intervals, []);
});

test('segments split the film at the cuts and give each shot its own hold share', () => {
  const d = series().diff, s = segments(d, cutsOf(d));
  assert.deepEqual(s.map((q) => [q.start, q.frames]), [[0, 20], [20, 20], [40, 20]]);
  assert.equal(s.reduce((a, q) => a + q.frames, 0), 60);
  assert.equal(s[0].hold, 1); assert.equal(s[0].peak, 0.001);
  assert.equal(s[1].peak, 0.001, "a cut's own jump belongs to the shot it ends");
  const moving = Array(10).fill(0.05); moving[0] = 0;
  assert.equal(segments(moving, [])[0].hold, 0);
  assert.deepEqual(segments([0, 0, 0], []).map((q) => q.frames), [3]);
});

test('luminance jumps are whole-frame brightness steps, and causal sorts them against the beat grid', () => {
  const l = series().luma, j = lumaJumps(l);
  assert.deepEqual(j, [{ frame: 40, delta: 0.5 }]);
  assert.deepEqual(lumaJumps([0.5, 0.2, 0.5], 0.25).map((q) => q.delta), [-0.3, 0.3]);
  assert.deepEqual(lumaJumps([0.5, 0.45]), []);
  let c = causal(j, [0, 24, 48], 2); assert.equal(c.onBeat, 0); assert.equal(c.offBeat, 1); assert.equal(c.onBeatShare, 0);
  c = causal(j, [0, 24, 41, 48], 2); assert.equal(c.onBeat, 1); assert.equal(c.onBeatShare, 1);
  c = causal([], [0, 24]); assert.equal(c.jumps, 0); assert.equal(c.onBeatShare, 1, 'no jumps leave nothing off the grid');
});

test('analyse puts the numbers together, with the film map when there is one', () => {
  const m = series(), plain = analyse(m);
  assert.equal(plain.cuts.count, 2); assert.deepEqual(plain.cuts.times, [0.333, 0.667]); assert.equal(plain.cuts.rhythm.median, 0.333);
  assert.equal(plain.motion.hold, 0.966); assert.equal(plain.luminance.jumps, 1); assert.equal(plain.causalStrobe, undefined);
  assert.equal(plain.shots.length, 3); assert.equal(plain.video.seconds, 1);
  // 150 bpm: a beat is 0.4 s, 24 frames at 60 fps; the map is two blocks of one and two beats
  const map = [{ block: 'a' }, { block: 'b' }, { block: 'b' }], a = analyse({ ...m, frames: 60, seconds: 1 }, { map, bpm: 150 });
  assert.equal(a.causalStrobe.beatFrames, 24); assert.equal(a.causalStrobe.offBeat, 1);
  assert.deepEqual(a.causalStrobe.jumpsByBlock, { b: 1 }); assert.deepEqual(a.causalStrobe.quietBlocks, ['a']); assert.equal(a.causalStrobe.beatsWithJump, 1);
  assert.deepEqual(a.causalStrobe.offBeatJumps, [{ t: 0.667, block: 'b', delta: 0.5 }]);
  assert.equal(a.cuts.medianInBeats, 0.833);
  assert.match(report(a, 'x'), /causal 0 of 1 brightness steps/);
});

test('size: 16:9 whole pixels from 640 to 3840 wide, 1280 x 720 when left out, a wrong one named', () => {
  const bad = (m) => { throw new Bad(m); };
  assert.deepEqual(sizeOf(undefined, bad), [1280, 720]);
  for (const s of [[640, 360], [1280, 720], [1920, 1080], [2560, 1440], [3840, 2160]]) assert.deepEqual(sizeOf(s, bad), s);
  for (const [s, re] of [[[1280, 800], /not 16:9 \(try 1280 x 720\)/], [[1920, 1000], /not 16:9/], [[320, 180], /640 to 3840/], [[4096, 2304], /640 to 3840/], [[1280.5, 720], /whole pixels/], [['1280', '720'], /whole pixels/], [[1280], /\[width, height\]/], ['1280x720', /\[width, height\]/], [null, /\[width, height\]/]])
    assert.throws(() => sizeOf(s, bad), (e) => e instanceof Bad && re.test(e.message), JSON.stringify(s));
});

test('a film names its size in film.json: --check prints it, a wrong one exits 2 and writes nothing', () => {
  const src = JSON.parse(readFileSync(path.join(KIT, 'films/lorem-ipsum/film.json'), 'utf8')), tmp = mkdtempSync(path.join(tmpdir(), 'strobe-size-'));
  const run = (size) => { writeFileSync(path.join(tmp, 'film.json'), JSON.stringify(size === undefined ? src : { ...src, size })); return spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), tmp, '--check'], { encoding: 'utf8' }); };
  try {
    let r = run(); assert.equal(r.status, 0, r.stderr); const base = JSON.parse(r.stdout); assert.deepEqual(base.size, [1280, 720]); assert.equal(base.fps, 60);
    r = run([1920, 1080]); assert.equal(r.status, 0, r.stderr); const big = JSON.parse(r.stdout);
    assert.deepEqual(big.size, [1920, 1080]); assert.equal(big.fps, base.fps, 'the size never touches the tempo'); assert.equal(big.beats, base.beats); assert.deepEqual(big.map, base.map);
    r = run([1280, 800]); assert.equal(r.status, 2); assert.match(r.stderr, /film\.json: size: 1280 x 800 is not 16:9/);
    r = run([100, 56]); assert.equal(r.status, 2); assert.match(r.stderr, /640 to 3840/);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('the size reaches the capture, the page, the Blender plates and the encode, and 1280 x 720 is no longer written in them', () => {
  const rd = (f) => readFileSync(path.join(KIT, f), 'utf8'), html = rd('engine/reel.html'), render = rd('engine/render.mjs'), hw = rd('engine/hw.py'), make = rd('make.mjs');
  assert.match(html, /const\[W,H\]=CFG\.size\|\|\[1280,720\]/); assert.match(html, /ZS=W\/DW/);
  assert.equal(html.match(/setTransform\(ZS,0,0,ZS,0,0\)/g).length, 3); assert.ok(!/setTransform\(2\/3/.test(html), 'the 2D canvas scales by W/1920');
  assert.match(html, /gc\.width=W;gc\.height=H/);
  assert.match(render, /process\.env\.REEL_SIZE/); assert.ok(!/W=1280,H=720/.test(render));
  assert.match(render, /W\*H\/\(1280\*720\)/, 'the encode bitrate follows the pixel count');
  assert.match(hw, /resolution_percentage = \*CFG\.get\("size", \(1280, 720\)\), PCT/);
  assert.match(make, /REEL_SIZE=cfg\.size\.join\("x"\)/); assert.match(make, /\.\.\.cfg\.size\[0\]!==1280\?\{size:cfg\.size\}:\{\}/, 'plates of a 1280 film keep their key');
  assert.match(rd('packs/tape/scenes.js'), /y\*ZS,W,12\*ZS/);
});
