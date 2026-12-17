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
