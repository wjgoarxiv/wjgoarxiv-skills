import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const root = new URL('..', import.meta.url).pathname;
const skill = join(root, 'plugins/video-covers/skills/video-review');
const review = join(skill, 'scripts/review.mjs');
const lib = (name) => import(join(skill, 'lib', name));
const cadence = await lib('cadence.mjs');
const colorTags = await lib('color-tags.mjs');
const spikes = await lib('spikes.mjs');
const { timecode } = await lib('report.mjs');
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
const needs = { skip: !hasFfmpeg && 'ffmpeg not on PATH' };

const tmp = mkdtempSync(join(tmpdir(), 'video-review-'));
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }));

const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
const ffmpeg = (...args) => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args]);
  assert.equal(r.status, 0, r.stderr?.toString());
};
const BT709 = 'setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv,format=yuv420p';
const run = (args, opts = {}) => spawnSync(process.execPath, [review, ...args], { encoding: 'utf8', ...opts });
// Run `check` into a fresh folder and return the report entries by id.
const check = (file, name) => {
  const out = join(tmp, `review-${name}`);
  const r = run(['check', file, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
  return { r, out, entries: Object.fromEntries(report.entries.map((e) => [e.id, e])) };
};

// ---- pure ----

test('timecodes read mm:ss.ff, ff being the frame within the second', () => {
  assert.equal(timecode(0.5, 30), '00:00.15');
  assert.equal(timecode(65.0, 60), '01:05.00');
  assert.equal(timecode(1.5, 60), '00:01.30');
});

test('the cadence pattern builder spreads n new frames over p and keeps every phase once', () => {
  assert.deepEqual(cadence.patternBits(1, 2), [0, 1]);
  assert.equal(cadence.patternBits(5, 12).reduce((a, b) => a + b), 5);
  assert.deepEqual(cadence.rotations([1, 0, 1, 0, 0]).map((r) => r.join('')).sort(), ['00101', '01001', '01010', '10010', '10100']);
  const patterns = cadence.buildPatterns();
  assert.deepEqual(patterns.map((p) => p.name), ['1 new in 2', '1 new in 3', '1 new in 4', '1 new in 5', '2 new in 5', '5 new in 6', '5 new in 12']);
  assert.deepEqual(patterns.map((p) => p.phases.length), [2, 3, 4, 5, 5, 6, 12]);
  for (const p of patterns) {
    assert.ok(p.window >= cadence.CADENCE.minWindow && p.window % p.p === 0, p.name);
    for (const bits of p.phases) assert.equal(bits.reduce((a, b) => a + b), p.n, p.name);
  }
});

test('a repeat pattern at any phase is one merged range; fresh frames and still frames are not lower-rate material', () => {
  const alternate = (n, phase = 0) => [null, ...Array.from({ length: n - 1 }, (_, i) => ((i + phase) % 2 ? 'same' : 'new'))];
  for (const phase of [0, 1]) {
    const ranges = cadence.matchRepeats(alternate(100, phase));
    assert.equal(ranges.length, 1);
    assert.deepEqual([ranges[0].from, ranges[0].to], [0, 99]);
    assert.deepEqual([...ranges[0].patterns], ['1 new in 2']);
  }
  assert.deepEqual(cadence.matchRepeats([null, ...Array(99).fill('new')]), []);
  assert.deepEqual(cadence.matchRepeats([null, ...Array(99).fill('same')]), []);
  assert.deepEqual(cadence.matchRepeats([null, ...Array(99).fill(null)]), []);
  // 24 fps on a 60 fps timeline: new, same, new, same, same, repeated
  const pulldown = [null, ...Array.from({ length: 59 }, (_, i) => ([0, 0, 1, 0, 1][(i + 1) % 5] ? 'new' : 'same'))];
  assert.ok(cadence.matchRepeats(pulldown)[0].patterns.has('2 new in 5')); // a 12-step window of it also fits 5 new in 12
  // a pattern that breaks halfway is two ranges, not one
  const broken = alternate(100);
  for (let i = 40; i < 60; i++) broken[i] = 'new';
  assert.equal(cadence.matchRepeats(broken).length, 2);
});

test('presentation-time steps are flagged only when they stray from one frame period by more than 0.15 frame', () => {
  const even = Array.from({ length: 10 }, (_, i) => i / 30);
  assert.deepEqual(cadence.irregularSteps(even, 30), []);
  const slip = [...even];
  slip[5] += 0.004; // 0.12 frame late: inside the tolerance
  assert.deepEqual(cadence.irregularSteps(slip, 30), []);
  slip[6] += 0.012; // now 0.36 frame late at step 6 and the step into it is long
  assert.deepEqual(cadence.irregularSteps(slip, 30), [6, 7]);
});

test('colour tags: the trace is parsed, an unspecified value is unread, and a disagreeing side is named', () => {
  const trace = ['video_full_range_flag  0 = 0', 'colour_primaries 00000001 = 1', 'transfer_characteristics 00000010 = 2', 'matrix_coefficients 00000001 = 1'].join('\n');
  assert.deepEqual(colorTags.parseTrace(trace), { primaries: 1, transfer: null, matrix: 1, range: 0 });
  const good = { primaries: 1, transfer: 1, matrix: 1, range: 0 };
  assert.equal(colorTags.judgeColorTags({ bitstream: good, container: good }).status, 'PASS');
  const odd = colorTags.judgeColorTags({ bitstream: good, container: { ...good, primaries: 5 } });
  assert.equal(odd.status, 'WARN');
  assert.match(odd.detail, /^container \(primaries bt470bg, want bt709\)/u);
  assert.doesNotMatch(odd.detail, /first coded picture \(/u);
  const part = colorTags.judgeColorTags({ bitstream: { ...good, transfer: null }, container: good });
  assert.equal(part.status, 'INFO');
  assert.match(part.detail, /^partial/u);
});

test('spikes: an isolated change stands out, a steady rhythm does not, a flat run is found', () => {
  const quiet = new Float64Array(30).fill(0.2);
  assert.deepEqual(spikes.findSpikes(quiet), []);
  const one = Float64Array.from(quiet);
  one[12] = 9;
  assert.deepEqual(spikes.findSpikes(one), [12]);
  const busy = new Float64Array(30).fill(8);
  busy[12] = 12; // loud, but not 4.5 times its neighbours
  assert.deepEqual(spikes.findSpikes(busy), []);
  const frame = (v, wobble = 0) => Buffer.from(Array.from({ length: 16 }, (_, i) => v + (i === 0 ? wobble : 0)));
  const proxy = { width: 4, height: 4, count: 6, data: Buffer.concat([frame(10, 200), frame(100), frame(100, 2), frame(100), frame(40, 200), frame(40, 200)]) };
  assert.deepEqual(spikes.findFlatRuns(proxy), [{ from: 1, to: 3 }]);
});

// ---- exit codes ----

test('exit 22 on a missing input, and nothing is written', () => {
  const out = join(tmp, 'review-nothing');
  const r = run(['check', join(tmp, 'absent.mp4'), '--out', out]);
  assert.equal(r.status, 22);
  assert.match(r.stderr, /not found/u);
  assert.equal(existsSync(out), false);
});

test('exit 23 on an existing --out, which is left as it was', () => {
  const input = join(tmp, 'clip.mp4');
  writeFileSync(input, 'not a video');
  const out = join(tmp, 'review-exists');
  mkdirSync(out);
  writeFileSync(join(out, 'keep.txt'), 'mine');
  const r = run(['check', input, '--out', out]);
  assert.equal(r.status, 23);
  assert.deepEqual(readdirSync(out), ['keep.txt']);
});

test('exit 12 when ffmpeg is not on the PATH, and nothing is written', () => {
  const input = join(tmp, 'clip12.mp4');
  writeFileSync(input, 'not a video');
  const out = join(tmp, 'review-no-ffmpeg');
  const r = run(['check', input, '--out', out], { env: { PATH: '' } });
  assert.equal(r.status, 12);
  assert.equal(existsSync(out), false);
});

test('without --out the review never lands in the input file\'s folder', () => {
  const input = join(tmp, 'clip-default.mp4');
  writeFileSync(input, 'not a video');
  const r = run(['check', input], { cwd: tmp });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--out/u);
  assert.equal(existsSync(join(tmp, 'review-clip-default')), false);
});

test('an unknown subcommand is a usage error', () => {
  assert.equal(run(['nope']).status, 2);
});

// ---- real clips ----

test('a BT.709-tagged clip passes COLOR-TAGS; the same picture with bt470bg in the container only warns, naming the container', needs, () => {
  const tagged = join(tmp, 'tagged.mp4');
  ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=2', '-vf', BT709, '-c:v', 'libx264', tagged);
  const before = sha(tagged);
  const good = check(tagged, 'tagged');
  assert.equal(sha(tagged), before, 'the user\'s file was only read');
  assert.equal(good.entries['COLOR-TAGS'].status, 'PASS', good.entries['COLOR-TAGS'].detail);
  const remuxed = join(tmp, 'remuxed.mp4');
  ffmpeg('-i', tagged, '-c', 'copy', '-color_primaries', 'bt470bg', remuxed);
  const odd = check(remuxed, 'remuxed').entries['COLOR-TAGS'];
  assert.equal(odd.status, 'WARN');
  assert.match(odd.detail, /container \(primaries bt470bg/u);
  assert.doesNotMatch(odd.detail, /first coded picture \(/u);
});

test('a 60 fps clip made from 30 fps frames warns CADENCE over the whole clip; a native 60 fps clip passes', needs, () => {
  const doubled = join(tmp, 'doubled.mp4');
  ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=2', '-vf', `fps=60,${BT709}`, '-c:v', 'libx264', doubled);
  const { entries } = check(doubled, 'doubled');
  assert.equal(entries.CADENCE.status, 'WARN', entries.CADENCE.detail);
  assert.match(entries.CADENCE.detail, /lower-rate material at a higher rate/u);
  const [[from, to]] = entries.CADENCE.frames;
  assert.ok(from <= 2 && to >= 117, `range ${from}-${to} covers the 120 frames`);
  const native = join(tmp, 'native.mp4');
  ffmpeg('-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=60:d=2', '-vf', BT709, '-c:v', 'libx264', native);
  const ok = check(native, 'native').entries;
  assert.equal(ok.CADENCE.status, 'PASS', ok.CADENCE.detail);
  assert.equal(ok.SPIKES.status, 'PASS', ok.SPIKES.detail);
});

test('one white 8x8 patch for one frame is one local flash at that time; a steady clip has none', needs, () => {
  const make = (file, extra) => ffmpeg('-f', 'lavfi', '-i', 'smptebars=s=192x108:r=30:d=2', '-vf', `${extra}format=yuv420p`, '-c:v', 'libx264', '-crf', '12', file);
  const flash = join(tmp, 'flash.mp4');
  make(flash, "drawbox=x=8:y=8:w=8:h=8:color=white:t=fill:enable='eq(n,15)',");
  const steady = join(tmp, 'steady.mp4');
  make(steady, '');
  const hit = check(flash, 'flash').entries;
  assert.equal(hit.SPIKES.status, 'WARN');
  assert.match(hit.SPIKES.detail, /^1 local flash at 00:00\.15/u, hit.SPIKES.detail);
  assert.ok(hit.SPIKES.frames.includes(15));
  assert.equal(hit['FLASH-AUDIT'].status, 'INFO');
  const calm = check(steady, 'steady').entries;
  assert.equal(calm.SPIKES.status, 'PASS', calm.SPIKES.detail);
  assert.equal(calm['FLASH-AUDIT'].status, 'INFO');
  assert.match(calm['FLASH-AUDIT'].detail, /general: 0 flash/u);
});

test('check writes report.json and report.txt into review-<slug> in the working directory', needs, () => {
  const work = join(tmp, 'work');
  mkdirSync(work);
  const input = join(tmp, 'My Clip.mp4');
  ffmpeg('-f', 'lavfi', '-i', 'smptebars=s=192x108:r=30:d=1', '-vf', 'format=yuv420p', '-c:v', 'libx264', input);
  const r = run(['check', input], { cwd: work });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(readdirSync(work), ['review-my-clip']);
  assert.deepEqual(readdirSync(join(work, 'review-my-clip')).sort(), ['report.json', 'report.txt']);
  const txt = readFileSync(join(work, 'review-my-clip/report.txt'), 'utf8');
  for (const id of ['COLOR-TAGS', 'CADENCE', 'SPIKES', 'FLASH-AUDIT']) assert.match(txt, new RegExp(`^${id}\\s+(PASS|WARN|INFO)\\s`, 'mu'));
  const again = run(['check', input], { cwd: work });
  assert.equal(again.status, 23);
  assert.ok(!readdirSync(tmp).includes('review-my-clip'));
});

// ---- sheets and study ----

const { decodePng } = await lib('png.mjs');
const { firstLookFrames } = await lib('first-look.mjs');
const { parseWordsPlan, wordsFrames } = await lib('words.mjs');
const { overviewFrames, stripFrames } = await lib('sheets.mjs');
const { skippedSpikes, spanFrames } = await lib('study.mjs');
const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const png = (file) => {
  const buf = readFileSync(file);
  assert.ok(buf.subarray(0, 8).equals(SIG), `${file} has a PNG signature`);
  return decodePng(buf);
};
const px = (img, x, y) => [...img.pixels.subarray((y * img.width + x) * img.channels, (y * img.width + x) * img.channels + 3)];
// frame n is a flat grey of luma 3n, so a tile's grey says which frame it shows
const level = (n) => Math.max(0, Math.min(255, Math.round(((3 * n - 16) * 255) / 219)));
const ramp = (file, frames = 60) => ffmpeg('-f', 'lavfi', '-i', `color=c=black:s=320x180:r=30:d=${frames / 30}`, '-vf', "geq=lum='3*N':cb=128:cr=128,format=yuv420p", '-c:v', 'libx264', '-qp', '0', file);
const entriesOf = (dir) => Object.fromEntries(JSON.parse(readFileSync(join(dir, 'report.json'), 'utf8')).entries.map((e) => [e.id, e]));

test('first look: 16 mid-slot frames over the first 6 s, or the first third of a shorter film', () => {
  const long = firstLookFrames({ duration: 20, fps: 60, count: 1200 });
  assert.equal(long.length, 16);
  assert.ok(long.every((f) => f.time < 6));
  assert.ok(long.every((f, i) => i === 0 || f.frame > long[i - 1].frame), 'strictly increasing');
  assert.equal(long[0].time, 0.1875); // the middle of the first 0.375 s slot
  assert.equal(long[0].frame, 11);
  assert.equal(long[15].frame, Math.floor(5.8125 * 60));
  const mid = firstLookFrames({ duration: 12, fps: 30, count: 360 });
  assert.equal(mid[15].time, 3.875); // window 4 s, slot 0.25 s
  const short = firstLookFrames({ duration: 3, fps: 30, count: 90 });
  assert.ok(short.every((f) => f.time < 1), 'the first third');
});

test('overview and strip frames: 36 evenly spaced; seven either side of the centre', () => {
  const o = overviewFrames(600);
  assert.equal(o.length, 36);
  assert.deepEqual([o[0], o[35]], [0, 599]);
  assert.ok(o.every((f, i) => i === 0 || f > o[i - 1]));
  assert.deepEqual(overviewFrames(10), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  assert.deepEqual(stripFrames(30, 60), Array.from({ length: 15 }, (_, i) => 23 + i));
  assert.deepEqual(stripFrames(2, 60), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test('a words plan: [{ line, from, to }], or a rehearsal object whose lines carry a text and a visible window', () => {
  const plain = [{ line: 'one', from: 0.5, to: 1 }];
  assert.deepEqual(parseWordsPlan(plain), [{ line: 'one', from: 0.5, to: 1 }]);
  const rehearsal = { lines: [{ text: 'two', start: 1, end: 2.5 }, { copy: 'three', visible: [3, 4] }, { line: 'four', at: 5, duration: 1.5 }] };
  assert.deepEqual(parseWordsPlan(rehearsal), [{ line: 'two', from: 1, to: 2.5 }, { line: 'three', from: 3, to: 4 }, { line: 'four', from: 5, to: 6.5 }]);
  assert.throws(() => parseWordsPlan([{ line: 'x' }]), /line 1/u);
  assert.throws(() => parseWordsPlan({ nothing: 1 }), /array/u);
  assert.throws(() => parseWordsPlan([{ line: 'x', from: 2, to: 1 }]), /line 1/u);
});

test('five frames per line: just before, first, middle, last, just after', () => {
  const times = Array.from({ length: 60 }, (_, i) => i / 30);
  assert.deepEqual(wordsFrames(times, 0.5, 1), [14, 15, 22, 29, 30]);
  assert.deepEqual(wordsFrames(times, 0, 0.1), [0, 0, 1, 2, 3]); // nothing before the first frame
  assert.deepEqual(wordsFrames(times, 1.5, 2), [44, 45, 52, 59, 59]); // nothing after the last
});

test('study: the span is a half-open run of frames; an odd skipped frame is found, a sampled one is not', () => {
  const times = Array.from({ length: 60 }, (_, i) => i / 30);
  assert.deepEqual(spanFrames(times, 0.5, 1.5), { first: 15, last: 44, count: 30 });
  const changes = new Float64Array(60).fill(0.3);
  changes[15] = 60;
  changes[16] = 60; // appears and vanishes at frame 15
  assert.deepEqual(skippedSpikes(changes, new Set([0, 2, 4, 14, 16, 18]), 0, 59).map((s) => s.frame), [15]);
  assert.deepEqual(skippedSpikes(changes, new Set([15]), 0, 59), []);
  const steady = new Float64Array(60).fill(30); // a busy film: the neighbours change as much
  assert.deepEqual(skippedSpikes(steady, new Set(), 0, 59), []);
});

test('sheets: the overview, a strip in frame order with its centre outlined, a words row and the detail files', needs, () => {
  const clip = join(tmp, 'ramp.mp4');
  ramp(clip);
  const plan = join(tmp, 'plan.json');
  writeFileSync(plan, JSON.stringify([{ line: 'one', from: 0.5, to: 1 }, { line: 'two', from: 1.5, to: 2 }]));
  const out = join(tmp, 's');
  const r = run(['sheets', clip, '--at', '1.0', '--words', plan, '--detail', '100,50', '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(readdirSync(out).sort(), ['crop-30.png', 'overview.png', 'report.json', 'report.txt', 'scanline-50.png', 'strip-30.png', 'words-1.png']);
  const e = entriesOf(out);
  assert.equal(e.overview.frames.length, 36);
  assert.deepEqual(e['strip-30'].frames, [23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37]);
  assert.deepEqual(e['words-1'].frames, [14, 15, 22, 29, 30, 44, 45, 52, 59, 59]);

  // the strip image shows those frames in that order: 5 columns, tile centres read left to right, top to bottom
  const strip = png(join(out, 'strip-30.png'));
  const overview = png(join(out, 'overview.png'));
  assert.equal(overview.width, 6 * 192);
  assert.equal(overview.height, 6 * 108);
  const cell = (img, cols, w, h, k) => ({ x: (k % cols) * w, y: Math.floor(k / cols) * h });
  const tw = 192; const th = 108;
  const greys = e['strip-30'].frames.map((_, k) => { const c = cell(strip, 5, tw, th, k); return px(strip, c.x + tw / 2, c.y + th / 2)[0]; });
  greys.forEach((g, k) => assert.ok(Math.abs(g - level(23 + k)) <= 4, `strip tile ${k}: ${g} vs ${level(23 + k)}`));
  const corner = (k) => { const c = cell(strip, 5, tw, th, k); return px(strip, c.x, c.y); };
  assert.deepEqual(corner(7), [255, 64, 0], 'the centre tile is outlined');
  assert.notDeepEqual(corner(6), [255, 64, 0]);

  const words = png(join(out, 'words-1.png'));
  const rowGreys = [14, 15, 22, 29, 30].map((f, k) => px(words, k * tw + tw / 2, th / 2)[0]);
  rowGreys.forEach((g, k) => assert.ok(Math.abs(g - level([14, 15, 22, 29, 30][k])) <= 4, `words tile ${k}`));

  const crop = png(join(out, 'crop-30.png'));
  assert.deepEqual([crop.width, crop.height], [128, 128]); // native pixels, never scaled
  assert.ok(Math.abs(px(crop, 64, 64)[0] - level(30)) <= 4);
  const scan = png(join(out, 'scanline-50.png'));
  assert.equal(scan.width, 320);
  assert.equal(scan.height, e['scanline-50'].frames.length * 6);
  assert.equal(scan.height, 15 * 6);
  e['scanline-50'].frames.forEach((f, k) => { for (const dy of [0, 5]) assert.ok(Math.abs(px(scan, 10, k * 6 + dy)[0] - level(f)) <= 4); });
});

test('sheets: a time past the end exits 22 and writes nothing; so does a detail point outside the picture', needs, () => {
  const clip = join(tmp, 'ramp.mp4');
  const out = join(tmp, 's-late');
  const r = run(['sheets', clip, '--at', '5', '--out', out]);
  assert.equal(r.status, 22);
  assert.match(r.stderr, /past the end/u);
  assert.equal(existsSync(out), false);
  assert.equal(run(['sheets', clip, '--at', '1', '--detail', '9999,5', '--out', join(tmp, 's-det')]).status, 22);
  assert.equal(run(['sheets', clip, '--at', '1', '--detail', 'x', '--out', join(tmp, 's-det2')]).status, 2);
  const late = join(tmp, 'plan-late.json');
  writeFileSync(late, JSON.stringify([{ line: 'x', from: 9, to: 10 }]));
  assert.equal(run(['sheets', clip, '--words', late, '--out', join(tmp, 's-words')]).status, 22);
  assert.equal(run(['sheets', clip, '--at', '1', '--out', out, '--bogus']).status, 2);
});

test('study: tile count is ceil(span / every), tiles are stamped sheets, first-look is a 4 x 4 of mid-slot frames', needs, () => {
  const clip = join(tmp, 'ramp.mp4');
  const out = join(tmp, 't');
  const r = run(['study', clip, '--every', '4', '--span', '0.5,1.5', '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  const study = JSON.parse(readFileSync(join(out, 'study.json'), 'utf8'));
  assert.equal(study.tiles.length, Math.ceil(30 / 4));
  assert.deepEqual(study.tiles.map((t) => t.frame), [15, 19, 23, 27, 31, 35, 39, 43]);
  assert.deepEqual(study.tiles.map((t) => t.sheet), Array(8).fill(1));
  assert.ok(Math.abs(study.tiles[1].time - 19 / 30) < 1e-5);
  assert.deepEqual(study.checks, []);
  assert.equal(existsSync(join(out, 'study-checks.png')), false);
  const sheet = png(join(out, 'study-1.png'));
  assert.equal(sheet.width, 5 * 192);
  const g = [0, 1, 2].map((k) => px(sheet, k * 192 + 96, 60)[0]);
  g.forEach((v, k) => assert.ok(Math.abs(v - level(15 + 4 * k)) <= 4, `tile ${k}`));
  const look = png(join(out, 'first-look.png'));
  assert.equal(look.width % 4, 0);
  assert.equal(look.height % 4, 0);
  assert.equal(study.firstLook.frames.length, 16);
  assert.deepEqual(study.firstLook.frames, firstLookFrames({ duration: study.frames / 30, fps: 30, count: study.frames }).map((f) => f.frame));
  const lw = look.width / 4; const lh = look.height / 4;
  study.firstLook.frames.forEach((f, k) => {
    const got = px(look, Math.floor((k % 4) * lw + lw / 2), Math.floor(Math.floor(k / 4) * lh + lh / 2))[0];
    assert.ok(Math.abs(got - level(f)) <= 4, `first look slot ${k}: frame ${f} got ${got} want ${level(f)}`);
  });
});

test('study: a frame between samples that appears and vanishes is listed in study-checks.png', needs, () => {
  const clip = join(tmp, 'odd.mp4');
  ffmpeg('-f', 'lavfi', '-i', 'smptebars=s=192x108:r=30:d=2', '-vf', "drawbox=x=0:y=0:w=iw:h=ih:color=red:t=fill:enable='eq(n,15)',format=yuv420p", '-c:v', 'libx264', '-crf', '12', clip);
  const out = join(tmp, 't-odd');
  assert.equal(run(['study', clip, '--every', '2', '--out', out]).status, 0);
  const study = JSON.parse(readFileSync(join(out, 'study.json'), 'utf8'));
  assert.deepEqual(study.checks.map((c) => c.frame), [15]);
  assert.ok(study.checks[0].in > 4 && study.checks[0].out > 4);
  png(join(out, 'study-checks.png'));
  assert.equal(entriesOf(out)['study-checks'].status, 'WARN');
  const sampled = join(tmp, 't-sampled');
  assert.equal(run(['study', clip, '--every', '1', '--out', sampled]).status, 0);
  assert.deepEqual(JSON.parse(readFileSync(join(sampled, 'study.json'), 'utf8')).checks, []);
});

test('study: a bad --every or --span is a usage error, a span past the end is 22', needs, () => {
  const clip = join(tmp, 'ramp.mp4');
  assert.equal(run(['study', clip, '--every', '0', '--out', join(tmp, 't1')]).status, 2);
  assert.equal(run(['study', clip, '--span', '2,1', '--out', join(tmp, 't2')]).status, 2);
  assert.equal(run(['study', clip, '--span', '9,10', '--out', join(tmp, 't3')]).status, 22);
  assert.equal(run(['study', clip, '--out', join(tmp, 't')]).status, 23);
});
