// strobe-reel: the plate composition check reports a centred object on flat ground as such, and leaves a cropped,
// off-centre or textured plate alone. Synthetic plates only; the CLI case needs ffmpeg and is skipped without it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const { plateStats, report } = await import(path.join(KIT, 'engine/plate-check.mjs'));

const W = 160, H = 90, SLAB = 'centred object on flat ground', OTHER = 'not a centred object on flat ground';
// ground 60 with a little deterministic grain, a lighter box at [x0,x1) x [y0,y1)
const plate = ({ box, ground = 60, grain = 3, check = 0 } = {}) => {
  const g = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = ground + ((x * 7 + y * 13) % (2 * grain + 1)) - grain;
    if (check && ((x >> 2) + (y >> 2)) % 2) v += check;
    if (box && x >= box[0] && x < box[2] && y >= box[1] && y < box[3]) v = 200;
    g[y * W + x] = v;
  }
  return g;
};
const centred = [48, 22, 112, 68]; // 40% of the width, 51% of the height, in the middle

test('a centred object on flat ground is reported as one, with its fill and clear edges', () => {
  const a = plateStats(plate({ box: centred }), W, H);
  assert.equal(a.kind, SLAB);
  assert.deepEqual(a.subject.edges, []);
  assert.ok(Math.abs(a.subject.fill - (64 * 46) / (W * H)) < 0.01, `fill ${a.subject.fill}`);
  assert.deepEqual(a.subject.box, [0.3, 0.244, 0.7, 0.756]);
  assert.ok(a.rimFlat >= 0.99, `rim flat ${a.rimFlat}`); assert.equal(a.dark, 0, 'grey 60 of 255 is not near black');
  assert.match(report(a, 'slab'), /subject fills 20% of the frame.*touches no edge.*centred object on flat ground/s);
});

test('a subject the frame crops, an off-centre one and a textured ground are left alone', () => {
  const cropped = plateStats(plate({ box: [48, 22, 160, 90] }), W, H);
  assert.equal(cropped.kind, OTHER); assert.deepEqual(cropped.subject.edges.sort(), ['bottom', 'right']);
  const aside = plateStats(plate({ box: [8, 22, 72, 68] }), W, H);
  assert.equal(aside.kind, OTHER); assert.ok(aside.subject.offCentre[0] < -0.2, `centre ${aside.subject.offCentre}`);
  const rough = plateStats(plate({ box: centred, check: 40 }), W, H);
  assert.equal(rough.kind, OTHER); assert.ok(rough.rimFlat < 0.9, `rim flat ${rough.rimFlat}`);
  const tiny = plateStats(plate({ box: [78, 43, 82, 47] }), W, H);
  assert.equal(tiny.kind, OTHER, 'a speck is no subject worth naming');
});

test('a plate that matches its rim everywhere has no subject, and the numbers gate nothing', () => {
  const a = plateStats(plate(), W, H);
  assert.equal(a.subject, null); assert.match(a.kind, /no subject/);
  assert.equal(report(a, 'empty'), 'empty  ' + a.kind + '; 0% of the frame near black');
  assert.equal(plateStats(plate({ ground: 10, grain: 2 }), W, H).dark, 1, 'a black plate is all near black');
  assert.ok(!('pass' in a) && !('ok' in a), 'information, not a verdict');
});

const framed = (t, d) => Buffer.concat([Buffer.alloc(4), Buffer.from(t), d, Buffer.alloc(4)]);
const png = (g, w, h) => { // 8-bit grey PNG
  const chunk = (t, d) => { const b = framed(t, d); b.writeUInt32BE(d.length, 0); b.writeUInt32BE(zlib.crc32(b.subarray(4, b.length - 4)), b.length - 4); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8;
  const raw = Buffer.alloc((w + 1) * h); for (let y = 0; y < h; y++) Buffer.from(g.subarray(y * w, (y + 1) * w)).copy(raw, y * (w + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
};

test('the command reads a rendered plate file and reports the same numbers', { skip: spawnSync('ffmpeg', ['-version']).status !== 0 && 'no ffmpeg' }, () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'plate-check-'));
  try {
    const slab = path.join(dir, 'slab.png'), crop = path.join(dir, 'crop.png');
    writeFileSync(slab, png(plate({ box: centred }), W, H)); writeFileSync(crop, png(plate({ box: [48, 22, 160, 90] }), W, H));
    const r = spawnSync(process.execPath, [path.join(KIT, 'engine/plate-check.mjs'), slab, crop, '--json'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const [a, b] = JSON.parse(r.stdout);
    assert.deepEqual([a.file, a.kind], ['slab.png', SLAB]); assert.deepEqual([b.file, b.kind], ['crop.png', OTHER]);
    const none = spawnSync(process.execPath, [path.join(KIT, 'engine/plate-check.mjs')], { encoding: 'utf8' });
    assert.equal(none.status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('hw.py offers env(), which lights a shot with a Blender HDRI and keeps the look sky for the camera', async () => {
  const { readFileSync } = await import('node:fs');
  const hw = readFileSync(new URL('../plugins/video-covers/skills/lit-strobe-reel/engine/hw.py', import.meta.url), 'utf8');
  const body = hw.slice(hw.indexOf('def env('), hw.indexOf('exec(compile(open(PACK)'));
  assert.match(body, /def env\(name="studio", strength=1\.0, turn=0\.0, seen=False\)/);
  assert.match(body, /studiolights.+world/);
  assert.match(body, /Is Camera Ray/);
});
