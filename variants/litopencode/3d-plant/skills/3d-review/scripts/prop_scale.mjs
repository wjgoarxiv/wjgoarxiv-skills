#!/usr/bin/env node
// Props against known real-world sizes. A library prop that was scaled by eye (a stump at 4 m, a mug at 3 cm) breaks the
// whole scene, and the brief's own size check cannot catch a prop the brief never listed. This reads scene_report.json,
// joins each object with its descendants into one prop, finds the row of prop-sizes.json that its name matches, and
// compares the prop's height and largest extent with that row's range. Props that share a base name (fern, fern.001,
// fern_03) are also compared with each other: one more than 3 times off the family median is flagged, which catches a
// copy whose scale was typed with a wrong digit. A prop with no row is reported as `unknown`, never as passed.
// Usage: prop_scale.mjs --report scene_report.json [--table extra.json] [--only stump,fern] [--include-hidden]
// Exit 5 on any fail.
import { readFileSync } from 'node:fs';
import { fmt, readJson, size, union } from '../../../lib/checks/scene.mjs';

const BASE_TABLE = JSON.parse(readFileSync(new URL('../references/prop-sizes.json', import.meta.url), 'utf8')).props;
const FAMILY_RATIO = 3;

const words = (name) => name.toLowerCase().split(/[^a-z]+/u).filter(Boolean);
const baseOf = (name) => name.toLowerCase().replace(/\.\d+$/u, '').replace(/[_\-\s]*\d+$/u, '');

/** The table row a name matches (longest matching word wins), or null. */
export function rowFor(name, table = BASE_TABLE) {
  let best = null; let len = 0;
  for (const row of table) {
    for (const w of words(name)) {
      if (row.names.includes(w) && w.length > len) { best = row; len = w.length; }
    }
  }
  return best;
}

/** Report objects joined with their descendants: [{ name, box, dims }]. Only roots with a name match or a family. */
export function propsOf(report, { includeHidden = false } = {}) {
  const objs = (report.objects ?? []).filter((o) => includeHidden || !o.hidden);
  const byName = new Map(objs.map((o) => [o.name, o]));
  const rootOf = (o) => { let cur = o; while (cur.parent && byName.has(cur.parent)) cur = byName.get(cur.parent); return cur; };
  const groups = new Map();
  for (const o of objs) {
    if (!o.bounds) continue;
    const root = rootOf(o);
    groups.set(root.name, [...(groups.get(root.name) ?? []), o]);
  }
  return [...groups].map(([name, list]) => {
    const box = union(list.map((o) => o.bounds));
    return { name, box, dims: size(box), parts: list.map((o) => o.name) };
  });
}

/** One row per prop: { name, status: pass|fail|unknown, line }. */
export function checkPropScale(report, { table = BASE_TABLE, only, includeHidden = false } = {}) {
  const props = propsOf(report, { includeHidden }).filter((p) => !only || only.some((w) => words(p.name).includes(w) || p.parts.some((n) => words(n).includes(w))));
  const rows = []; const unknown = [];
  for (const p of props) {
    // The root may be a bare empty named after the file; the mesh inside may carry the telling name.
    const via = [p.name, ...p.parts].find((n) => rowFor(n, table));
    const row = via && rowFor(via, table);
    const label = via && via !== p.name ? `${p.name} (${via})` : p.name;
    if (!row) { unknown.push(p.name); continue; }
    const [h, longest] = [p.dims[2], Math.max(...p.dims)];
    const problems = [];
    const [h0, h1] = row.height_m ?? [0, Infinity];
    const [l0, l1] = row.longest_m ?? [0, Infinity];
    if (h < h0 || h > h1) problems.push(`height ${fmt(h)} m, expected ${h0}-${h1} m`);
    if (longest < l0 || longest > l1) problems.push(`largest side ${fmt(longest)} m, expected ${l0}-${l1} m`);
    if (problems.length) {
      const mid = Math.sqrt(l0 * l1); const f = mid / longest;
      rows.push({ name: p.name, status: 'fail', factor: f, line: `props: fail ${label} ${problems.join('; ')} (scale by about ${fmt(f)} to sit mid-range)` });
    } else {
      rows.push({ name: p.name, status: 'pass', line: `props: pass ${label} height ${fmt(h)} m, largest side ${fmt(longest)} m` });
    }
  }
  const families = new Map();
  for (const p of props) families.set(baseOf(p.name), [...(families.get(baseOf(p.name)) ?? []), p]);
  for (const [base, list] of families) {
    if (list.length < 3) continue;
    const sizes = list.map((p) => Math.max(...p.dims)).sort((a, b) => a - b);
    const med = sizes[Math.floor(sizes.length / 2)];
    for (const p of list) {
      const s = Math.max(...p.dims);
      if (s > med * FAMILY_RATIO || s < med / FAMILY_RATIO) {
        rows.push({ name: p.name, status: 'fail', line: `props: fail ${p.name} is ${fmt(s / med)}x the median of its ${list.length} ${base} copies (${fmt(med)} m)` });
      }
    }
  }
  if (unknown.length) rows.push({ name: unknown.join(','), status: 'unknown', line: `props: unknown ${unknown.join(', ')} (no size row, checked for nothing)` });
  return rows;
}

function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  if (!arg('--report')) {
    console.error('usage: prop_scale.mjs --report scene_report.json [--table extra.json] [--only stump,fern] [--include-hidden]');
    process.exit(2);
  }
  const extra = arg('--table') ? readJson(arg('--table')).props ?? [] : [];
  const names = new Set(extra.flatMap((r) => r.names));
  const table = [...BASE_TABLE.filter((r) => !r.names.some((n) => names.has(n))), ...extra];
  const rows = checkPropScale(readJson(arg('--report')), { table, only: arg('--only')?.split(','), includeHidden: argv.includes('--include-hidden') });
  for (const r of rows) console.log(r.line);
  if (!rows.length) console.log('props: none found in the report');
  process.exit(rows.some((r) => r.status === 'fail') ? 5 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
