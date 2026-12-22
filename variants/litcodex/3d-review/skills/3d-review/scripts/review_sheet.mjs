#!/usr/bin/env node
// The reviewer's sheet in three forms: full size, mirrored (a flipped image shows lopsided shapes and composition the
// eye has got used to) and small (a thumbnail shows whether the picture still reads at a glance).
// Usage: review_sheet.mjs --out review.png [--cols 3] <view.png ...>
//   writes review.png, review_mirror.png and review_small.png
import { spawnSync } from 'node:child_process';
import { grid } from '../../3d-lookdev/scripts/sheet.mjs';

export function reviewSheets(files, out, { cols = 3 } = {}) {
  const lines = [];
  const g = grid(files, out, { cols, tileW: 512 });
  lines.push(g.line);
  if (g.code !== 0) return { code: g.code, lines };
  const base = out.replace(/\.png$/u, '');
  for (const [suffix, vf] of [['_mirror', 'hflip'], ['_small', 'scale=iw/4:-2']]) {
    const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', out, '-vf', vf, '-frames:v', '1', `${base}${suffix}.png`], { encoding: 'utf8' });
    if (r.status !== 0) return { code: 3, lines: [...lines, `sheet: fail ${suffix}: ${r.stderr.trim()}`] };
    lines.push(`sheet: ${base}${suffix}.png`);
  }
  return { code: 0, lines };
}

function main(argv) {
  const i = argv.indexOf('--out');
  if (i < 0) { console.error('usage: review_sheet.mjs --out review.png [--cols 3] <view.png ...>'); process.exit(2); }
  const flags = new Set(['--out', '--cols']);
  const files = argv.filter((a, k) => !flags.has(a) && !flags.has(argv[k - 1]));
  const r = reviewSheets(files, argv[i + 1], { cols: Number(argv[argv.indexOf('--cols') + 1]) || 3 });
  for (const l of r.lines) console.log(l);
  process.exit(r.code);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
