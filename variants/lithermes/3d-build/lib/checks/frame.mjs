#!/usr/bin/env node
// The cheap frame gate every frame passes before anyone critiques it. It catches a black frame (the camera inside
// something), a flat frame, a column or row band far off its neighbours (a failed tile or a broken buffer), and bad
// framing when a subject mask exists: the subject's share of the frame and edges it touches. For interactive pages,
// two captures taken apart must differ. A report may only describe frames listed in the capture manifest.
// Usage: frame.mjs <frame.png> [--mask mask.png | --alpha] [--fill 0.08,0.85] [--edges-ok]
//        frame.mjs --pair a.png b.png            liveness: the two captures must differ
//        frame.mjs --lint report.md --manifest manifest.json
// Exit codes: 0 pass; 2 bad usage or unreadable file; 5 black, 6 flat, 7 band, 8 framing, 9 no change, 10 report names
// a frame that is not in the manifest.
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { cell, luma, mean, percentiles, r3, readFrame, std } from './pixels.mjs';

export const CODES = { black: 5, flat: 6, band: 7, framing: 8, still: 9, report: 10 };

/** Black, flat and band findings for one frame: [{ code, line }]. */
export function gate(frame) {
  const y = luma(frame);
  const p = percentiles(y, [5, 50, 95, 99]);
  const found = [];
  if (mean(y) < 0.02 && p.p99 < 0.08) found.push({ code: 'black', line: `frame: fail black (mean ${r3(mean(y))}, p99 ${r3(p.p99)})` });
  else if (p.p95 - p.p5 < 0.04) found.push({ code: 'flat', line: `frame: fail flat (p5-p95 spread ${r3(p.p95 - p.p5)})` });
  const n = 8;
  for (const dir of ['column', 'row']) {
    const bands = Array.from({ length: n }, (_, k) => {
      const vals = Array.from({ length: n }, (_, j) => (dir === 'column' ? cell(y, frame.width, frame.height, n, k, j) : cell(y, frame.width, frame.height, n, j, k))).flat();
      return { m: mean(vals), s: std(vals) };
    });
    bands.forEach((b, k) => {
      const nb = [bands[k - 1], bands[k + 1]].filter(Boolean);
      if (b.s < 0.004 && nb.every((o) => Math.abs(o.m - b.m) > 0.35)) found.push({ code: 'band', line: `frame: fail band (${dir} ${k + 1} of ${n} is flat at ${r3(b.m)}, its neighbours are not)` });
    });
  }
  return found;
}

/** Fill share and edge touches of a subject mask (values over half are subject). */
export function framing(mask, width, height, { fill = [0.08, 0.85], edgesOk = false } = {}) {
  let count = 0; let x0 = width; let y0 = height; let x1 = -1; let y1 = -1;
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      if (mask[j * width + i] > 127) { count++; x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    }
  }
  const share = count / (width * height);
  const found = [];
  if (!count) return [{ code: 'framing', line: 'frame: fail framing (no subject in the mask)' }];
  if (share < fill[0] || share > fill[1]) found.push({ code: 'framing', line: `frame: fail framing (subject fills ${r3(share)}, wanted ${fill[0]}-${fill[1]})` });
  const touches = [x0 === 0 && 'left', x1 === width - 1 && 'right', y0 === 0 && 'top', y1 === height - 1 && 'bottom'].filter(Boolean);
  if (touches.length && !edgesOk) found.push({ code: 'framing', line: `frame: fail framing (subject touches the ${touches.join(', ')} edge)` });
  return found.length ? found : [{ code: null, line: `frame: framing ok (fills ${r3(share)})` }];
}

/** Mean absolute difference of two frames of the same size, 0..1. */
export function difference(a, b) {
  if (a.width !== b.width || a.height !== b.height) return 1;
  let s = 0;
  for (let i = 0; i < a.data.length; i++) s += Math.abs(a.data[i] - b.data[i]);
  return s / a.data.length / 255;
}

/** Frame files a report names that the capture manifest does not list. */
export function reportProblems(reportText, manifest) {
  const listed = new Set((Array.isArray(manifest) ? manifest : manifest.frames ?? []).map((f) => basename(typeof f === 'string' ? f : f.path)));
  const named = [...reportText.matchAll(/[\w./-]+\.(?:png|jpe?g|exr|webp)/giu)].map((m) => basename(m[0]));
  return [...new Set(named.filter((n) => !listed.has(n)))];
}

function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  const done = (found) => {
    for (const f of found) console.log(f.line);
    const bad = found.find((f) => f.code);
    if (!bad) console.log('frame: pass');
    process.exit(bad ? CODES[bad.code] : 0);
  };
  try {
    if (argv.includes('--pair')) {
      const [a, b] = [arg('--pair'), argv[argv.indexOf('--pair') + 2]];
      const d = difference(readFrame(a), readFrame(b));
      return done(d > 0.002 ? [{ code: null, line: `frame: live (captures differ by ${r3(d)})` }] : [{ code: 'still', line: `frame: fail still (captures differ by ${r3(d)})` }]);
    }
    if (argv.includes('--lint')) {
      const missing = reportProblems(readFileSync(arg('--lint'), 'utf8'), JSON.parse(readFileSync(arg('--manifest'), 'utf8')));
      return done(missing.map((m) => ({ code: 'report', line: `frame: fail report names ${m}, which is not in the capture manifest` })));
    }
    const file = argv.find((a) => !a.startsWith('--') && existsSync(a));
    if (!file) { console.error('usage: frame.mjs <frame.png> [--mask m.png | --alpha] | --pair a b | --lint report.md --manifest m.json'); process.exit(2); }
    const frame = readFrame(file, { alpha: argv.includes('--alpha') });
    const found = gate(frame);
    const fill = arg('--fill') ? arg('--fill').split(',').map(Number) : undefined;
    if (arg('--mask')) {
      const m = readFrame(arg('--mask'), { maxW: frame.width });
      found.push(...framing(luma(m).map((v) => v * 255), m.width, m.height, { fill, edgesOk: argv.includes('--edges-ok') }));
    } else if (frame.alpha) {
      found.push(...framing(frame.alpha, frame.width, frame.height, { fill, edgesOk: argv.includes('--edges-ok') }));
    }
    return done(found);
  } catch (e) {
    console.error(`frame: ${e.message}`);
    process.exit(2);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
