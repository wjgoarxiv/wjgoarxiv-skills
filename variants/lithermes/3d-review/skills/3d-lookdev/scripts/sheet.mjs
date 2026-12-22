#!/usr/bin/env node
// A contact sheet: frames tiled in a grid, in the order given, each scaled to one tile size.
// Usage: sheet.mjs --out sheet.png [--cols 6] [--tile-w 320] <frame.png ...>   or   sheet.mjs --dir frames/ --out sheet.png
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Tiles `files` into `out`; returns { code, line }. */
export function grid(files, out, { cols = 6, tileW = 320 } = {}) {
  if (!files.length) return { code: 2, line: 'sheet: no frames' };
  const c = Math.min(cols, files.length);
  const rows = Math.ceil(files.length / c);
  const inputs = files.flatMap((f) => ['-i', f]);
  const scaled = files.map((_, i) => `[${i}:v]scale=${tileW}:-2,setsar=1[t${i}]`).join(';');
  const blanks = rows * c - files.length;
  // xstack needs every slot filled: split the first tile and black out the copies.
  const first = blanks ? '[u0]' : '[t0]';
  const pad = blanks
    ? `;[t0]split=${blanks + 1}[u0]${Array.from({ length: blanks }, (_, i) => `[s${i}]`).join('')};`
      + Array.from({ length: blanks }, (_, i) => `[s${i}]drawbox=c=black:t=fill[b${i}]`).join(';')
    : '';
  const labels = [first, ...files.slice(1).map((_, i) => `[t${i + 1}]`), ...Array.from({ length: blanks }, (_, i) => `[b${i}]`)].join('');
  const layout = Array.from({ length: rows * c }, (_, i) => {
    const x = i % c; const y = Math.floor(i / c);
    return `${x ? Array.from({ length: x }, () => 'w0').join('+') : '0'}_${y ? Array.from({ length: y }, () => 'h0').join('+') : '0'}`;
  }).join('|');
  const graph = rows * c === 1 ? `${scaled};[t0]null[out]` : `${scaled}${pad};${labels}xstack=inputs=${rows * c}:layout=${layout}[out]`;
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', ...inputs, '-filter_complex', graph, '-map', '[out]', '-frames:v', '1', out], { encoding: 'utf8' });
  if (r.status !== 0) return { code: 3, line: `sheet: fail ffmpeg: ${r.stderr.trim().split('\n').at(-1)}` };
  return { code: 0, line: `sheet: ${files.length} frames in ${rows} x ${c} -> ${out}` };
}

function main(argv) {
  const arg = (k) => argv[argv.indexOf(k) + 1];
  if (!argv.includes('--out')) { console.error('usage: sheet.mjs --out sheet.png [--cols 6] [--tile-w 320] (--dir frames/ | <frame.png ...>)'); process.exit(2); }
  const flags = new Set(['--out', '--cols', '--tile-w', '--dir']);
  const files = argv.includes('--dir')
    ? readdirSync(arg('--dir')).filter((f) => f.endsWith('.png')).sort().map((f) => join(arg('--dir'), f))
    : argv.filter((a, i) => !flags.has(a) && !flags.has(argv[i - 1]));
  const r = grid(files, arg('--out'), { cols: Number(arg('--cols') ?? 6) || 6, tileW: Number(arg('--tile-w') ?? 320) || 320 });
  console.log(r.line);
  process.exit(r.code);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
