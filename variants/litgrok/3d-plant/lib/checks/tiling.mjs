#!/usr/bin/env node
// Seams and visible repetition. For a tileable texture it compares the left edge with the right and the top with the
// bottom against the ordinary step between neighbouring columns and rows inside the image: a seam is an edge step
// several times larger than that. For a render it counts grid cells that are near copies of each other, which is how
// a texture repeated too small shows up.
// Usage: tiling.mjs seam <texture.png>        exit 5 when an edge does not wrap
//        tiling.mjs repeat <render.png> [--grid 8]   exit 5 when more than 10 % of textured cell pairs are near copies
import { luma, mean, r3, readFrame, std } from './pixels.mjs';

/** { horizontal, vertical }: edge step divided by the interior step, for each wrap direction. */
export function seamRatios(y, w, h) {
  const colStep = (a, b) => { let s = 0; for (let j = 0; j < h; j++) s += Math.abs(y[j * w + a] - y[j * w + b]); return s / h; };
  const rowStep = (a, b) => { let s = 0; for (let i = 0; i < w; i++) s += Math.abs(y[a * w + i] - y[b * w + i]); return s / w; };
  const inCols = mean(Array.from({ length: w - 1 }, (_, i) => colStep(i, i + 1)));
  const inRows = mean(Array.from({ length: h - 1 }, (_, j) => rowStep(j, j + 1)));
  return {
    horizontal: colStep(w - 1, 0) / Math.max(inCols, 1e-4), horizontalStep: colStep(w - 1, 0),
    vertical: rowStep(h - 1, 0) / Math.max(inRows, 1e-4), verticalStep: rowStep(h - 1, 0),
  };
}

export function seamProblems(r) {
  const out = [];
  if (r.horizontal > 3 && r.horizontalStep > 0.02) out.push(`left/right edges step ${r3(r.horizontal)}x the interior`);
  if (r.vertical > 3 && r.verticalStep > 0.02) out.push(`top/bottom edges step ${r3(r.vertical)}x the interior`);
  return out;
}

/** Share of textured cell pairs that are near copies (correlation over 0.97). */
export function repeatShare(y, w, h, n = 8) {
  const cw = Math.floor(w / n); const ch = Math.floor(h / n);
  const cells = [];
  for (let gy = 0; gy < n; gy++) {
    for (let gx = 0; gx < n; gx++) {
      const v = [];
      for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) v.push(y[(gy * ch + j) * w + gx * cw + i]);
      const m = mean(v); const s = std(v);
      if (s > 0.03) cells.push(v.map((x) => (x - m) / s));
    }
  }
  let pairs = 0; let copies = 0;
  for (let a = 0; a < cells.length; a++) {
    for (let b = a + 1; b < cells.length; b++) {
      pairs++;
      let c = 0;
      for (let k = 0; k < cells[a].length; k++) c += cells[a][k] * cells[b][k];
      if (c / cells[a].length > 0.97) copies++;
    }
  }
  return pairs ? copies / pairs : 0;
}

function main(argv) {
  const [cmd, file] = argv;
  if (!['seam', 'repeat'].includes(cmd) || !file) { console.error('usage: tiling.mjs seam <texture.png> | repeat <render.png> [--grid 8]'); process.exit(2); }
  try {
    const f = readFrame(file, { maxW: 512 });
    const y = luma(f);
    if (cmd === 'seam') {
      const p = seamProblems(seamRatios(y, f.width, f.height));
      console.log(p.length ? `tiling: fail seam · ${p.join('; ')}` : 'tiling: pass seam');
      process.exit(p.length ? 5 : 0);
    }
    const n = argv.includes('--grid') ? Number(argv[argv.indexOf('--grid') + 1]) : 8;
    const share = repeatShare(y, f.width, f.height, n);
    console.log(`tiling: ${share > 0.1 ? 'fail' : 'pass'} repeat · ${r3(share)} of textured cell pairs are near copies`);
    process.exit(share > 0.1 ? 5 : 0);
  } catch (e) {
    console.error(`tiling: ${e.message}`);
    process.exit(2);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
