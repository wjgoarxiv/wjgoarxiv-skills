#!/usr/bin/env node
// Render noise the denoiser left behind, in the subject area. Fireflies are isolated pixels far brighter than every
// neighbour; black holes are patches that went near-black where the subject should have light (too few bounces through
// glass or a volume). The subject area is a box in frame fractions (x, y, w, h); the default is the middle 60 %.
// Usage: fireflies.mjs <frame.png> [--box 0.2,0.2,0.6,0.6] [--max-fireflies 3]   (exit 5 on a fail)
import { readFrame, toLinear } from './pixels.mjs';

/** { fireflies, holes, status, line } */
export function scan(frame, { box = [0.2, 0.2, 0.6, 0.6], maxFireflies = 3, ratio = 4, floor = 0.35, holeLuma = 0.004, cellPx = 8 } = {}) {
  const { width: w, height: h, data } = frame;
  const y = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) y[i] = 0.2126 * toLinear(data[i * 3]) + 0.7152 * toLinear(data[i * 3 + 1]) + 0.0722 * toLinear(data[i * 3 + 2]);
  const x0 = Math.max(1, Math.floor(box[0] * w)); const y0 = Math.max(1, Math.floor(box[1] * h));
  const x1 = Math.min(w - 1, Math.ceil((box[0] + box[2]) * w)); const y1 = Math.min(h - 1, Math.ceil((box[1] + box[3]) * h));
  let fireflies = 0;
  for (let j = y0; j < y1; j++) {
    for (let i = x0; i < x1; i++) {
      const v = y[j * w + i];
      if (v < floor) continue;
      let peak = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (di || dj) peak = Math.max(peak, y[(j + dj) * w + i + di]);
      if (v > ratio * Math.max(peak, 0.01)) fireflies++;
    }
  }
  let holes = 0; let cells = 0;
  for (let j = y0; j + cellPx <= y1; j += cellPx) {
    for (let i = x0; i + cellPx <= x1; i += cellPx) {
      let s = 0;
      for (let dj = 0; dj < cellPx; dj++) for (let di = 0; di < cellPx; di++) s += y[(j + dj) * w + i + di];
      cells++;
      if (s / (cellPx * cellPx) < holeLuma) holes++;
    }
  }
  const holeShare = cells ? holes / cells : 0;
  const bad = fireflies > maxFireflies || holeShare > 0.02;
  return { fireflies, holes, holeShare, status: bad ? 'fail' : 'pass',
    line: `fireflies: ${bad ? 'fail' : 'pass'} ${fireflies} isolated hot pixels, ${(holeShare * 100).toFixed(1)} % near-black cells in the subject area` };
}

function main(argv) {
  const file = argv.find((a) => !a.startsWith('--') && argv[argv.indexOf(a) - 1] !== '--box' && argv[argv.indexOf(a) - 1] !== '--max-fireflies');
  if (!file) { console.error('usage: fireflies.mjs <frame.png> [--box x,y,w,h] [--max-fireflies 3]'); process.exit(2); }
  const arg = (k) => argv[argv.indexOf(k) + 1];
  const r = scan(readFrame(file, { maxW: 100000 }), {
    box: argv.includes('--box') ? arg('--box').split(',').map(Number) : undefined,
    maxFireflies: argv.includes('--max-fireflies') ? Number(arg('--max-fireflies')) : undefined,
  });
  console.log(r.line);
  process.exit(r.status === 'fail' ? 5 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
