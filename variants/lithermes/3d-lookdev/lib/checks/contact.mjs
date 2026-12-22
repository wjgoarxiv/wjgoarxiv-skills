#!/usr/bin/env node
// Contact classes for declared pairs: apart, touching, intersecting or containing, with the gap or overlap in metres.
// It reads world bounds that inspect.py takes from evaluated geometry with children, so overhangs count, and it never
// skips an object because it is hidden. Before it judges a scene it classifies its own fixtures and refuses to run if
// any answer is wrong.
// Usage: contact.mjs --report scene_report.json --pairs a:b,c:d [--brief brief.json]   (exit 5 when a pair breaks its
//        expected class; pairs may also come from the brief's `contacts` list: [{ "a": "cup", "b": "table", "expect": "touching" }])
import { readFileSync } from 'node:fs';
import { boxOf, fmt, readJson, tolerances } from './scene.mjs';

/** { class, gap_m, overlap_m } for two boxes, with `eps` as the touching band. */
export function classify(a, b, eps = tolerances().contact_m) {
  const sep = [0, 1, 2].map((i) => Math.max(b.min[i] - a.max[i], a.min[i] - b.max[i]));
  const inside = (p, q) => [0, 1, 2].every((i) => p.min[i] >= q.min[i] - eps && p.max[i] <= q.max[i] + eps);
  const maxSep = Math.max(...sep);
  if (maxSep > eps) {
    const gap = Math.hypot(...sep.map((s) => Math.max(s, 0)));
    return { class: 'apart', gap_m: gap, overlap_m: 0 };
  }
  if (maxSep >= -eps) return { class: 'touching', gap_m: Math.max(maxSep, 0), overlap_m: Math.max(-maxSep, 0) };
  if (inside(a, b) || inside(b, a)) return { class: 'containing', gap_m: 0, overlap_m: -maxSep };
  return { class: 'intersecting', gap_m: 0, overlap_m: -maxSep };
}

const FIXTURES = JSON.parse(readFileSync(new URL('./fixtures/contact.json', import.meta.url), 'utf8')).pairs;

/** The fixture answers that come out wrong; empty means the checker may run. */
export function selfTest(fn = classify) {
  return FIXTURES.filter((f) => fn(f.a, f.b).class !== f.class).map((f) => `${f.name}: expected ${f.class}, got ${fn(f.a, f.b).class}`);
}

/** Rows for declared pairs; throws when the fixtures fail. */
export function checkContacts(report, pairs, brief = {}) {
  const wrong = selfTest();
  if (wrong.length) throw new Error(`contact: refused, fixtures fail: ${wrong.join('; ')}`);
  const eps = tolerances(brief).contact_m;
  return pairs.map(({ a, b, expect }) => {
    const ba = boxOf(report, a);
    const bb = boxOf(report, b);
    if (!ba || !bb) return { a, b, status: 'fail', line: `contact: fail ${a}-${b} missing from the scene` };
    const r = classify(ba, bb, eps);
    const amount = r.class === 'apart' ? `gap ${fmt(r.gap_m)} m` : r.overlap_m > 0 ? `overlap ${fmt(r.overlap_m)} m` : 'flush';
    const status = expect && expect !== r.class ? 'fail' : 'pass';
    return { a, b, ...r, status, line: `contact: ${status} ${a}-${b} ${r.class} (${amount})${expect ? `, expected ${expect}` : ''}` };
  });
}

function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  if (!arg('--report')) {
    console.error('usage: contact.mjs --report scene_report.json [--pairs a:b,c:d] [--brief brief.json]');
    process.exit(2);
  }
  const brief = arg('--brief') ? readJson(arg('--brief')) : {};
  const pairs = arg('--pairs')
    ? arg('--pairs').split(',').map((p) => { const [a, b, expect] = p.split(':'); return { a, b, expect }; })
    : brief.contacts ?? [];
  let rows;
  try {
    rows = checkContacts(readJson(arg('--report')), pairs, brief);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
  for (const r of rows) console.log(r.line);
  process.exit(rows.some((r) => r.status === 'fail') ? 5 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
