#!/usr/bin/env node
// The confirmation sheet: what was read from a drawing, drawn over the drawing itself. Equipment and tagged items get
// a box and their tag, lines are traced in colour with their number, items marked uncertain (confidence below 0.8)
// are dashed red, and a side list names every line end. The user confirms or corrects this before anything is built.
//
// Usage: overlay.mjs plant.json drawing.png|drawing.svg --out overlay.svg
// The graph's coordinates are in the drawing's own units (sheet mm for SVG, pixels for a picture read by the model);
// graph.sheet gives the drawing size in those units. Exit codes: 0 ok, 2 bad input.
import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { validate } from './lib/graph.mjs';

const esc = (s) => String(s).replace(/&/gu, '&amp;').replace(/</gu, '&lt;').replace(/>/gu, '&gt;').replace(/"/gu, '&quot;');
const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml' };
const COLOURS = ['#0072b2', '#009e73', '#cc79a7', '#e69f00', '#56b4e9', '#d55e00'];

/** Builds the overlay SVG text. */
export function overlaySvg(graph, image, mime) {
  const s = graph.sheet ?? { x: 0, y: 0, w: 1000, h: 700 };
  const unit = Math.max(s.w, s.h) / 400; // stroke and text scale with the drawing
  const listW = s.w * 0.32;
  const doubt = (n) => (n.confidence ?? 1) < 0.8;
  const parts = [];
  parts.push(`<image href="data:${mime};base64,${image.toString('base64')}" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" opacity="0.55"/>`);
  graph.lines.forEach((l, k) => {
    if (!l.path?.length) return;
    const c = doubt(l) ? '#d00' : COLOURS[k % COLOURS.length];
    const d = l.path.map((seg) => `M${seg.map((p) => p.join(' ')).join('L')}`).join('');
    parts.push(`<path d="${d}" fill="none" stroke="${c}" stroke-width="${unit * 0.9}" stroke-opacity="0.85"${doubt(l) ? ` stroke-dasharray="${unit * 2} ${unit}"` : ''}/>`);
    const p = l.path[0][0];
    parts.push(`<text x="${p[0] + unit}" y="${p[1] - unit}" font-size="${unit * 2.6}" fill="${c}" font-family="sans-serif" font-weight="bold">${esc(l.id)}</text>`);
  });
  for (const n of [...graph.equipment, ...graph.inline, ...graph.instruments]) {
    if (!n.box?.length) continue;
    const [x0, y0, x1, y1] = n.box;
    const c = doubt(n) ? '#d00' : '#111';
    parts.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="none" stroke="${c}" stroke-width="${unit * 0.6}"${doubt(n) ? ` stroke-dasharray="${unit * 2} ${unit}"` : ''}/>`);
    if (n.tag) parts.push(`<text x="${x0}" y="${y0 - unit * 0.8}" font-size="${unit * 2.6}" fill="${c}" font-family="sans-serif" font-weight="bold" paint-order="stroke" stroke="#fff" stroke-width="${unit * 0.8}">${esc(n.tag)}</text>`);
  }
  const name = (e) => (e?.ref ? `${e.ref}${e.port ? `:${e.port}` : ''}` : 'UNRESOLVED');
  const rows = graph.lines.filter((l) => !l.kind?.startsWith('signal')).map((l) => `${doubt(l) ? '? ' : ''}${l.id}  ${l.number ?? l.kind}  ${name(l.from)} → ${name(l.to)}${l.items.length ? `  [${l.items.length} inline]` : ''}`);
  const lx = s.x + s.w + unit * 4, lh = unit * 3.4;
  parts.push(`<text x="${lx}" y="${s.y + unit * 5}" font-size="${unit * 3.4}" font-family="sans-serif" font-weight="bold">Read from the drawing: confirm or correct</text>`);
  rows.forEach((r, i) => parts.push(`<text x="${lx}" y="${s.y + unit * 10 + i * lh}" font-size="${unit * 2.4}" font-family="monospace" fill="${r.startsWith('?') ? '#d00' : '#111'}">${esc(r)}</text>`));
  const W = s.w + listW, H = Math.max(s.h, unit * 12 + rows.length * lh);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${s.x} ${s.y} ${W} ${H}" width="${Math.round(W * 4)}" height="${Math.round(H * 4)}"><rect x="${s.x}" y="${s.y}" width="${W}" height="${H}" fill="#fff"/>${parts.join('')}</svg>`;
}

export function main(argv) {
  const [gfile, img] = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--out');
  const i = argv.indexOf('--out');
  if (!gfile || !img || i < 0) { console.error('usage: overlay.mjs plant.json drawing.png|drawing.svg --out overlay.svg'); return 2; }
  const mime = MIME[extname(img).toLowerCase()];
  if (!mime) { console.log(`overlay: ${img} is not a PNG, JPEG or SVG`); return 2; }
  let graph;
  try { graph = JSON.parse(readFileSync(gfile, 'utf8')); } catch (e) { console.log(`overlay: ${gfile} is not readable JSON (${e.message})`); return 2; }
  const bad = validate(graph).filter((p) => !/end not resolved/u.test(p)); // unresolved ends are shown, not refused
  if (bad.length) { bad.forEach((b) => console.log(`overlay: ${b}`)); return 2; }
  writeFileSync(argv[i + 1], overlaySvg(graph, readFileSync(img), mime));
  console.error(`overlay: ${argv[i + 1]} (${graph.lines.length} lines, ${graph.equipment.length} equipment)`);
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)));
