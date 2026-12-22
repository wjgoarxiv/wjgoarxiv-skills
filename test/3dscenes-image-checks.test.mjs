import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { luma, readFrame, toLinear, writePng } from '../plugins/3dscenes/lib/checks/pixels.mjs';
import { difference, framing, gate, reportProblems } from '../plugins/3dscenes/lib/checks/frame.mjs';
import { judge } from '../plugins/3dscenes/lib/checks/exposure.mjs';
import { seamProblems, seamRatios } from '../plugins/3dscenes/lib/checks/tiling.mjs';
import { measure } from '../plugins/3dscenes/lib/checks/layers.mjs';
import { compare } from '../plugins/3dscenes/skills/3d-review/scripts/patches.mjs';

const ffmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const skip = ffmpeg ? false : 'ffmpeg not found';
const dir = mkdtempSync(join(tmpdir(), '3dscenes-img-'));
const W = 64; const H = 64;

// A frame from a function (x, y) -> [r, g, b] in 0..255, written as a PNG and read back through ffmpeg.
function png(name, fn, w = W, h = H) {
  const data = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(fn(x, y).map((v) => Math.max(0, Math.min(255, Math.round(v)))), (y * w + x) * 3);
  const p = join(dir, name);
  writePng(p, w, h, data);
  return p;
}
const grey = (v) => [v, v, v];
const scene = (x, y) => grey(40 + 150 * (x / W) + 30 * Math.sin(y / 3));

test('frame gate: an all-black frame fails, an ordinary frame passes, a flat column band fails', { skip }, () => {
  assert.equal(gate(readFrame(png('black.png', () => grey(1))))[0].code, 'black');
  assert.deepEqual(gate(readFrame(png('ok.png', scene))), []);
  const band = gate(readFrame(png('band.png', (x, y) => (x >= 24 && x < 32 ? grey(250) : scene(x, y)))));
  assert.ok(band.some((f) => f.code === 'band'), JSON.stringify(band));
});

test('frame gate: framing from a mask, liveness of two captures, and a report naming a frame not captured', { skip }, () => {
  const centred = new Uint8Array(W * H).map((_, i) => ((i % W) > 16 && (i % W) < 48 && i / W > 16 && i / W < 48 ? 255 : 0));
  assert.equal(framing(centred, W, H)[0].code, null);
  const cut = new Uint8Array(W * H).map((_, i) => ((i % W) < 30 ? 255 : 0));
  assert.match(framing(cut, W, H).map((f) => f.line).join('\n'), /touches the left/u);
  const a = readFrame(join(dir, 'ok.png'));
  assert.equal(difference(a, a), 0);
  assert.ok(difference(a, readFrame(join(dir, 'band.png'))) > 0.002);
  assert.deepEqual(reportProblems('Frame 0001.png shows the cup; frame 0099.png shows the lid.', { frames: [{ path: 'shots/0001.png' }] }), ['0099.png']);
});

test('exposure: 8 % clipped white fails a normal key; masking the emitter passes; 3 % passes high key only', { skip }, () => {
  const clip = (_x, y) => (y < Math.round(H * 0.08) ? grey(255) : grey(115));
  const y = luma(readFrame(png('clip.png', clip)));
  const normal = judge(y, 'normal');
  assert.ok(normal.problems.some((p) => p.startsWith('clipped')), normal.problems.join('; '));
  const mask = Array.from(y, (_, i) => (Math.floor(i / W) < Math.round(H * 0.08) ? 1 : 0));
  assert.deepEqual(judge(y, 'normal', mask).problems, []);
  const y3 = luma(readFrame(png('clip3.png', (_x, row) => (row < 2 ? grey(255) : grey(170)))));
  assert.ok(judge(y3, 'normal').problems.some((p) => p.startsWith('clipped')));
  assert.ok(!judge(y3, 'high').problems.some((p) => p.startsWith('clipped')));
});

test('tiling: a texture that wraps passes the seam check, one with a mismatched edge fails', { skip }, () => {
  const wraps = readFrame(png('wrap.png', (x, y) => grey(128 + 60 * Math.sin((2 * Math.PI * x) / W) * Math.cos((2 * Math.PI * y) / H))));
  assert.deepEqual(seamProblems(seamRatios(luma(wraps), wraps.width, wraps.height)), []);
  const ramp = readFrame(png('ramp.png', (x) => grey(30 + (200 * x) / W)));
  assert.match(seamProblems(seamRatios(luma(ramp), ramp.width, ramp.height)).join(';'), /left\/right/u);
});

test('layers: lifted blacks show a raised 1st percentile', { skip }, () => {
  const base = measure(readFrame(png('deep.png', scene)));
  const lifted = measure(readFrame(png('lifted.png', (x, y) => scene(x, y).map((v) => 40 + v * 0.85))));
  assert.ok(lifted.p1 > base.p1 + 0.05, `${lifted.p1} vs ${base.p1}`);
});

test('patches: identical images differ by nothing; a brighter copy reports the right linear ratio', { skip }, () => {
  const ref = readFrame(png('ref.png', () => grey(100)));
  const same = compare(ref, ref, [{ name: 'wall', x: 0.2, y: 0.2, w: 0.3, h: 0.3 }]);
  assert.deepEqual(same[0].ratio.map((r) => Math.round(r * 1000) / 1000), [1, 1, 1]);
  const bright = readFrame(png('bright.png', () => grey(140)));
  const r = compare(ref, bright, [{ name: 'wall', x: 0.2, y: 0.2, w: 0.3, h: 0.3 }]);
  assert.ok(Math.abs(r[0].luminance - toLinear(140) / toLinear(100)) < 0.01, String(r[0].luminance));
  const anchored = compare(ref, bright, [{ name: 'card', x: 0, y: 0, w: 0.2, h: 0.2 }, { name: 'wall', x: 0.5, y: 0.5, w: 0.2, h: 0.2 }], 'card');
  assert.ok(Math.abs(anchored[1].luminance - 1) < 0.01, 'anchoring on a neutral patch removes a pure exposure gap');
});
