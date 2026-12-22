#!/usr/bin/env node
// Reads a lit-schematic P&ID or PFD (SVG) into plant.json. It uses only the data the kit writes into the drawing
// (data-sym, data-tag, data-ports on symbols; data-line, data-line-id, data-number on lines; equipment-info text), so
// no figures code is loaded. Line ends are matched to symbol ports by position on the sheet.
//
// Usage: from-svg.mjs drawing.svg [--out plant.json]
// Exit codes: 0 ok, 2 the file is not a kit drawing or the graph does not validate (each problem printed).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { SCHEMA, parseLineNumber, roleOf, validate } from './lib/graph.mjs';

const TOL = 0.6; // mm on the sheet
const unesc = (s) => s.replace(/&quot;/gu, '"').replace(/&lt;/gu, '<').replace(/&gt;/gu, '>').replace(/&#39;/gu, "'").replace(/&amp;/gu, '&');
const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w:-]+)="([^"]*)"/gu)].map((m) => [m[1], unesc(m[2])]));
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= TOL;

/** Points of an SVG path: every coordinate pair that ends a command (enough for the kit's M/L/H/V/Q/A lines). */
function pathPoints(d) {
  const pts = [];
  for (const m of d.matchAll(/([MLHVQCA])([^MLHVQCAZz]*)/giu)) {
    const n = m[2].trim().split(/[\s,]+/u).filter(Boolean).map(Number);
    const last = pts[pts.length - 1] ?? [0, 0];
    const c = m[1].toUpperCase();
    if (c === 'H') pts.push([n[n.length - 1], last[1]]);
    else if (c === 'V') pts.push([last[0], n[n.length - 1]]);
    else if (c === 'M' || c === 'L') for (let i = 0; i + 1 < n.length; i += 2) pts.push([n[i], n[i + 1]]);
    else pts.push([n[n.length - 2], n[n.length - 1]]);
  }
  return pts;
}

function onSegment(p, a, b) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0;
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) <= TOL;
}

/** Parses the drawing text into { graph, problems } or { error }. */
export function readSvg(svg, { file = 'drawing.svg' } = {}) {
  const syms = [], segs = [], texts = [];
  const stack = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>([^<]*)/gu)) {
    const [, close, tag, raw, self, after] = m;
    if (close) { if (tag === 'g') stack.pop(); continue; }
    const a = attrs(raw);
    const inSym = stack.findLast((s) => s);
    if (tag === 'g') {
      let sym = null;
      if (stack.some((s) => s?.legend)) sym = null;
      else if (a['data-sym']) {
        const ports = {};
        for (const p of (a['data-ports'] ?? '').split(';').filter(Boolean)) {
          const cut = p.lastIndexOf(':');
          const [x, y, dx, dy] = p.slice(cut + 1).split(',').map(Number);
          ports[p.slice(0, cut)] = { at: [x, y], dir: [dx, dy] };
        }
        sym = { kind: a['data-sym'], tag: a['data-tag'], box: (a['data-box'] ?? '').split('|')[0].split(/\s+/u).map(Number), ports, text: [] };
        syms.push(sym);
      } else if (a['data-legend-item'] !== undefined || a['data-legend-glyph'] !== undefined) sym = { legend: true };
      if (!self) stack.push(sym);
      continue;
    }
    if (tag === 'path' && a['data-line-id'] && !stack.some((s) => s?.legend)) {
      segs.push({ id: a['data-line-id'], kind: a['data-line'], number: a['data-number'], hose: a['data-hose'] !== undefined, pts: pathPoints(a.d ?? '') });
    }
    if (tag === 'text') {
      const t = { label: a['data-label'], x: Number(a.x), y: Number(a.y), within: a['data-within'], bold: a['font-weight'] === 'bold', value: unesc(after).trim(), titleField: a['data-titleblock-value'] };
      if (inSym && !inSym.legend && t.value) inSym.text.push(t.value);
      texts.push(t);
    }
  }
  if (!syms.length && !segs.length) return { error: `${file} carries no lit-schematic data (data-sym / data-line); draw it with lit-schematic or read it as a picture (references/drawing-to-graph.md)` };

  // Equipment info columns: in each info band, texts sharing an x form one column, headed by the bold tag.
  const info = new Map(), cols = new Map();
  for (const t of texts.filter((t) => t.label === 'equipment-info')) {
    const k = `${t.within}|${t.x}`;
    if (!cols.has(k)) cols.set(k, []);
    cols.get(k).push(t);
  }
  for (const col of cols.values()) {
    col.sort((a, b) => a.y - b.y);
    const head = col.find((t) => t.bold);
    if (head) info.set(head.value, col.filter((t) => t !== head).map((t) => t.value));
  }

  const count = {};
  const nodes = syms.map((s) => {
    const r = roleOf(s.kind);
    count[r] = (count[r] ?? 0) + 1;
    return { ...s, id: s.tag ?? `${{ inline: 'I', instrument: 'J', terminal: 'T', equipment: 'E' }[r]}${count[r]}` };
  });
  const portAt = (p) => {
    for (const n of nodes) for (const [name, q] of Object.entries(n.ports)) if (near(p, q.at)) return { node: n, port: name };
    return null;
  };

  // Lines: segments grouped by id, in drawing order (the kit draws each line from its start to its end).
  const byId = new Map();
  for (const s of segs) { if (!byId.has(s.id)) byId.set(s.id, []); byId.get(s.id).push(s); }
  const lines = [], unresolved = [];
  for (const [id, parts] of byId) {
    const first = parts[0], last = parts[parts.length - 1];
    const start = first.pts[0], end = last.pts[last.pts.length - 1];
    const resolveEnd = (p) => {
      const hit = portAt(p);
      if (hit && roleOf(hit.node.kind) !== 'inline') return { ref: hit.node.id, port: hit.port };
      for (const [oid, oparts] of byId) {
        if (oid === id) continue;
        for (const s of oparts) for (let k = 0; k + 1 < s.pts.length; k++) if (onSegment(p, s.pts[k], s.pts[k + 1])) return { ref: `tap:${oid}`, at: p };
      }
      return hit ? { ref: hit.node.id, port: hit.port } : null;
    };
    const from = resolveEnd(start), to = resolveEnd(end);
    // Inline items: a symbol whose ports touch both sides of a gap between consecutive segments, in drawing order.
    const items = [];
    for (let k = 0; k + 1 < parts.length; k++) {
      const a = parts[k].pts[parts[k].pts.length - 1], b = parts[k + 1].pts[0];
      if (near(a, b)) continue;
      const n = nodes.find((n) => roleOf(n.kind) === 'inline' && Object.values(n.ports).some((q) => near(q.at, a)) && Object.values(n.ports).some((q) => near(q.at, b)));
      if (n) items.push(n.id); else unresolved.push(`${id}: gap ${a.join(',')} to ${b.join(',')} holds no inline symbol`);
    }
    if (!from) unresolved.push(`${id}: start at ${start.join(',')} meets no port or line`);
    if (!to) unresolved.push(`${id}: end at ${end.join(',')} meets no port or line`);
    lines.push({ id, kind: first.kind, ...parseLineNumber(first.number), ...(first.hose ? { hose: true } : {}), from, to, items, path: parts.map((p) => p.pts) });
  }

  const pack = (n) => ({ id: n.id, kind: n.kind, ...(n.tag ? { tag: n.tag } : {}), box: n.box, ports: n.ports, ...(n.text.length ? { text: n.text } : {}) });
  const equipment = nodes.filter((n) => roleOf(n.kind) === 'equipment').map((n) => {
    const more = info.get(n.tag) ?? [];
    return { ...pack(n), ...(more.length ? { name: more[0], info: more.slice(1) } : {}) };
  });
  const inline = nodes.filter((n) => roleOf(n.kind) === 'inline').map(pack);
  // An inline symbol at the end of a line (a relief valve, say) is that line's last item.
  for (const i of inline) {
    if (lines.some((l) => l.items.includes(i.id))) continue;
    const l = lines.find((l) => l.to?.ref === i.id) ?? lines.find((l) => l.from?.ref === i.id);
    if (l) { if (l.to?.ref === i.id) l.items.push(i.id); else l.items.unshift(i.id); }
  }
  const title = texts.find((t) => t.titleField === 'title')?.value;
  const vb = /viewBox="([^"]+)"/u.exec(svg)?.[1].split(/[\s,]+/u).map(Number);
  const graph = {
    schema: SCHEMA,
    source: { kind: 'lit-schematic-svg', file: file && basename(file), sha256: createHash('sha256').update(svg).digest('hex'), ...(title ? { title } : {}) },
    units: { sheet: 'mm' },
    ...(vb?.length === 4 ? { sheet: { x: vb[0], y: vb[1], w: vb[2], h: vb[3] } } : {}),
    equipment, inline,
    instruments: nodes.filter((n) => roleOf(n.kind) === 'instrument').map(pack),
    terminals: nodes.filter((n) => roleOf(n.kind) === 'terminal').map(pack),
    lines,
    ...(unresolved.length ? { unresolved } : {}),
  };
  return { graph, problems: [...unresolved, ...validate(graph)] };
}

export function main(argv) {
  const file = argv.find((a, i) => !a.startsWith('--') && argv[i - 1] !== '--out');
  if (!file) { console.error('usage: from-svg.mjs drawing.svg [--out plant.json]'); return 2; }
  const r = readSvg(readFileSync(file, 'utf8'), { file });
  if (r.error) { console.log(r.error); return 2; }
  const i = argv.indexOf('--out');
  const text = JSON.stringify(r.graph, null, 1);
  if (i >= 0) writeFileSync(argv[i + 1], text); else console.log(text);
  const g = r.graph;
  console.error(`from-svg: ${g.equipment.length} equipment, ${g.inline.length} inline, ${g.instruments.length} instruments, ${g.terminals.length} terminals, ${g.lines.length} lines; ${r.problems.length ? `${r.problems.length} problems` : 'valid'}`);
  for (const p of r.problems) console.error(`from-svg: ${p}`);
  return r.problems.length ? 2 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)));
