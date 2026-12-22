#!/usr/bin/env node
// Match a reference with numbers. It samples the same relative patches in a reference and a render in linear light,
// anchors exposure on one neutral patch, and prints each patch's render/reference ratio per channel, so a colour or
// level gap is a measured number, not an impression. It can draw the boxes on both images side by side to show what
// was sampled. Keep patches away from edges, text and specular highlights.
// Usage: patches.mjs --ref ref.png --render render.png --patches patches.json [--anchor <name>] [--sheet patches.png]
// patches.json: [{ "name": "wall", "x": 0.1, "y": 0.2, "w": 0.1, "h": 0.1 }, ...]   (relative to the image, 0..1)
// Exit 5 when any anchored patch is more than 15 % off in luminance.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { r3, readFrame, toLinear } from '../../../lib/checks/pixels.mjs';

/** Mean linear RGB of a relative box. */
export function sample(frame, { x, y, w, h }) {
  const s = [0, 0, 0]; let n = 0;
  const x0 = Math.floor(x * frame.width); const x1 = Math.max(x0 + 1, Math.floor((x + w) * frame.width));
  const y0 = Math.floor(y * frame.height); const y1 = Math.max(y0 + 1, Math.floor((y + h) * frame.height));
  for (let j = y0; j < y1; j++) {
    for (let i = x0; i < x1; i++) {
      const o = (j * frame.width + i) * 3;
      for (let c = 0; c < 3; c++) s[c] += toLinear(frame.data[o + c]);
      n++;
    }
  }
  return s.map((v) => v / n);
}

const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Rows { name, ratio: [r, g, b], luminance } of render/reference, scaled so the anchor patch matches. */
export function compare(ref, render, patches, anchor) {
  const rows = patches.map((p) => ({ name: p.name, ref: sample(ref, p), out: sample(render, p) }));
  const a = anchor ? rows.find((r) => r.name === anchor) : null;
  if (anchor && !a) throw new Error(`no patch named ${anchor}`);
  const k = a ? lum(a.ref) / Math.max(lum(a.out), 1e-6) : 1;
  return rows.map((r) => ({
    name: r.name,
    ratio: r.out.map((v, c) => (v * k) / Math.max(r.ref[c], 1e-6)),
    luminance: (lum(r.out) * k) / Math.max(lum(r.ref), 1e-6),
  }));
}

function boxes(patches, w, h) {
  return patches.map((p) => `drawbox=x=${Math.round(p.x * w)}:y=${Math.round(p.y * h)}:w=${Math.round(p.w * w)}:h=${Math.round(p.h * h)}:color=red@0.9:t=3`).join(',');
}

function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  if (!arg('--ref') || !arg('--render') || !arg('--patches')) {
    console.error('usage: patches.mjs --ref ref.png --render render.png --patches patches.json [--anchor name] [--sheet out.png]');
    process.exit(2);
  }
  try {
    const patches = JSON.parse(readFileSync(arg('--patches'), 'utf8'));
    const ref = readFrame(arg('--ref'), { maxW: 1024 });
    const render = readFrame(arg('--render'), { maxW: ref.width });
    const rows = compare(ref, render, patches, arg('--anchor'));
    console.log(`patches: ${rows.length} sampled in linear light${arg('--anchor') ? `, anchored on ${arg('--anchor')}` : ''}`);
    for (const r of rows) console.log(`patches: ${r.name} luminance x${r3(r.luminance)} · rgb x${r.ratio.map(r3).join(' / ')}`);
    if (arg('--sheet')) {
      const fr = `[0:v]scale=${ref.width}:${ref.height},${boxes(patches, ref.width, ref.height)}[a];[1:v]scale=${ref.width}:${ref.height},${boxes(patches, ref.width, ref.height)}[b];[a][b]hstack=inputs=2`;
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', arg('--ref'), '-i', arg('--render'), '-filter_complex', fr, '-frames:v', '1', arg('--sheet')]);
      if (r.status !== 0) throw new Error(`ffmpeg sheet failed: ${r.stderr}`);
      console.log(`patches: sheet ${arg('--sheet')}`);
    }
    process.exit(rows.some((r) => Math.abs(r.luminance - 1) > 0.15) ? 5 : 0);
  } catch (e) {
    console.error(`patches: ${e.message}`);
    process.exit(2);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
