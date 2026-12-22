#!/usr/bin/env node
// Metrics for finding the layer that owns a look problem. The same framing is captured as albedo only, clay under the
// key light, clay under key and sky, before grade, without post, and final (3d-review/references/layers.md); this
// script measures each capture so a gap can be pinned to the layer where it first appears. It reports luma
// percentiles, local contrast on an 8x8 grid, the clipped fraction and a halo profile across strong edges, and can lay
// the captures side by side on one sheet.
// Usage: layers.mjs <a.png> [<b.png> ...] [--sheet layers.png]
import { spawnSync } from 'node:child_process';
import { cell, luma, mean, percentiles, r3, readFrame, std } from './pixels.mjs';

/** Halo: how far the brighter side of strong horizontal edges overshoots its own plateau, averaged. */
export function halo(y, w, h) {
  let over = 0; let n = 0;
  for (let j = 0; j < h; j++) {
    for (let i = 4; i < w - 5; i++) {
      const a = y[j * w + i]; const b = y[j * w + i + 1];
      if (Math.abs(b - a) < 0.25) continue;
      const dir = b > a ? 1 : -1;
      const near = dir > 0 ? y[j * w + i + 1] : y[j * w + i];
      const plateau = dir > 0 ? (y[j * w + i + 4] + y[j * w + i + 5]) / 2 : (y[j * w + i - 3] + y[j * w + i - 4]) / 2;
      over += Math.max(0, near - plateau);
      n++;
    }
  }
  return n ? over / n : 0;
}

/** One measurement row for a frame. */
export function measure(frame) {
  const y = luma(frame);
  const p = percentiles(y, [1, 50, 99]);
  const local = [];
  for (let gy = 0; gy < 8; gy++) for (let gx = 0; gx < 8; gx++) local.push(std(cell(y, frame.width, frame.height, 8, gx, gy)));
  let clipped = 0;
  for (const v of y) if (v >= 0.99) clipped++;
  return { ...p, localContrast: mean(local), clipped: clipped / y.length, halo: halo(y, frame.width, frame.height) };
}

export function sheet(files, out, height = 360) {
  const inputs = files.flatMap((f) => ['-i', f]);
  const scaled = files.map((_, i) => `[${i}:v]scale=-2:${height}[s${i}]`).join(';');
  const stack = files.length > 1 ? `${files.map((_, i) => `[s${i}]`).join('')}hstack=inputs=${files.length}` : '[s0]null';
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', `${scaled};${stack}`, '-frames:v', '1', out]);
  if (r.status !== 0) throw new Error(`ffmpeg sheet failed: ${r.stderr}`);
}

function main(argv) {
  const files = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--sheet');
  if (!files.length) { console.error('usage: layers.mjs <a.png> [<b.png> ...] [--sheet layers.png]'); process.exit(2); }
  try {
    let first = null;
    for (const f of files) {
      const m = measure(readFrame(f));
      const delta = first ? ` · p1 ${r3(m.p1 - first.p1) >= 0 ? '+' : ''}${r3(m.p1 - first.p1)} vs ${files[0]}` : '';
      console.log(`layers: ${f} · p1 ${r3(m.p1)} p50 ${r3(m.p50)} p99 ${r3(m.p99)} · local contrast ${r3(m.localContrast)} · clipped ${r3(m.clipped)} · halo ${r3(m.halo)}${delta}`);
      first ??= m;
    }
    if (argv.includes('--sheet')) {
      const out = argv[argv.indexOf('--sheet') + 1];
      sheet(files, out);
      console.log(`layers: sheet ${out}`);
    }
  } catch (e) {
    console.error(`layers: ${e.message}`);
    process.exit(2);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
