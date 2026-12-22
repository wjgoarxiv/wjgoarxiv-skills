#!/usr/bin/env node
// Layout as a relation graph checked by numbers. The brief's `relations` list holds typed statements over its object
// ids; each is scored from world bounds (and an object's `forward` vector, for facing) against the tolerances in
// tolerances.json or the brief. The vocabulary and its parameters are in 3d-director/references/relations.md.
// Usage: layout.mjs --brief brief.json --report scene_report.json   (exit 2 on a bad relation list, 5 when one fails)
import { boxOf, centre, fmt, readJson, tolerances } from './scene.mjs';

// Relation name -> [minimum ids, maximum ids].
export const ARITY = { on: [2, 2], beside: [2, 2], facing: [2, 2], aligned: [2, 2], between: [3, 3], 'apart-by': [2, 2],
  symmetric: [2, 2], repeated: [3, Infinity] };
const AXIS = { x: 0, y: 1, z: 2 };

/** Problems with the relation list itself: unknown names, wrong arity, ids the brief does not declare. */
export function validateRelations(brief) {
  const ids = new Set((brief.objects ?? []).map((o) => o.id));
  const red = [];
  (brief.relations ?? []).forEach((r, i) => {
    const where = `relations[${i}]`;
    if (!ARITY[r.rel]) return red.push(`${where}: unknown relation ${r.rel}`);
    const args = r.ids ?? [];
    const [lo, hi] = ARITY[r.rel];
    if (args.length < lo || args.length > hi) red.push(`${where}: ${r.rel} takes ${lo === hi ? lo : `${lo} or more`} ids, got ${args.length}`);
    for (const id of args) if (!ids.has(id)) red.push(`${where}: ${id} is not a brief object`);
    if (r.rel === 'apart-by' && !(r.d > 0)) red.push(`${where}: apart-by needs d in metres`);
  });
  return red;
}

const xyDist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

function score(r, boxes, tol, report) {
  const [a, b, c] = r.ids.map((id) => boxes[id]);
  const ca = centre(a);
  switch (r.rel) {
    case 'on': {
      const gap = a.min[2] - b.max[2];
      const m = tol.on_margin_m;
      const inside = ca[0] >= b.min[0] - m && ca[0] <= b.max[0] + m && ca[1] >= b.min[1] - m && ca[1] <= b.max[1] + m;
      return { ok: Math.abs(gap) <= tol.on_gap_m && inside, detail: `gap ${fmt(gap)} m, centre ${inside ? 'over' : 'off'} the support` };
    }
    case 'beside': {
      const zOverlap = Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2]);
      const gap = Math.max(b.min[0] - a.max[0], a.min[0] - b.max[0], b.min[1] - a.max[1], a.min[1] - b.max[1]);
      return { ok: zOverlap > 0 && gap >= -tol.contact_m && gap <= tol.beside_max_gap_m, detail: `side gap ${fmt(gap)} m` };
    }
    case 'facing': {
      const obj = (report.objects ?? []).find((o) => o.name === r.ids[0] || o.name.startsWith(`${r.ids[0]}.`));
      const f = obj?.forward;
      if (!f) return { ok: false, detail: `${r.ids[0]} has no forward vector in the report` };
      const cb = centre(b);
      const to = [cb[0] - ca[0], cb[1] - ca[1]];
      const ang = Math.abs((Math.atan2(to[1], to[0]) - Math.atan2(f[1], f[0])) * 180 / Math.PI);
      const deg = Math.min(ang, 360 - ang);
      return { ok: deg <= (r.tol_deg ?? tol.facing_deg), detail: `off by ${fmt(deg)} deg` };
    }
    case 'aligned': {
      const i = AXIS[r.axis ?? 'x'];
      const d = Math.abs(ca[i] - centre(b)[i]);
      return { ok: d <= tol.aligned_m, detail: `${r.axis ?? 'x'} offset ${fmt(d)} m` };
    }
    case 'between': {
      const pb = centre(b); const pc = centre(c);
      const v = [pc[0] - pb[0], pc[1] - pb[1]];
      const len2 = v[0] ** 2 + v[1] ** 2;
      const t = ((ca[0] - pb[0]) * v[0] + (ca[1] - pb[1]) * v[1]) / len2;
      const off = Math.abs((ca[0] - pb[0]) * v[1] - (ca[1] - pb[1]) * v[0]) / Math.sqrt(len2);
      return { ok: t > 0 && t < 1 && off <= tol.between_offset_m, detail: `along ${fmt(t)}, off the line ${fmt(off)} m` };
    }
    case 'apart-by': {
      const d = xyDist(ca, centre(b));
      return { ok: Math.abs(d - r.d) <= (r.tol ?? tol.apart_by_rel * r.d), detail: `${fmt(d)} m apart, wanted ${fmt(r.d)} m` };
    }
    case 'symmetric': {
      const i = AXIS[r.axis ?? 'x'];
      const plane = r.plane ?? 0;
      const mirror = [...ca]; mirror[i] = 2 * plane - ca[i];
      const d = Math.hypot(...mirror.map((v, k) => v - centre(b)[k]));
      return { ok: d <= tol.symmetric_m, detail: `mirror misses by ${fmt(d)} m` };
    }
    case 'repeated': {
      const pts = r.ids.map((id) => centre(boxes[id]));
      const steps = pts.slice(1).map((p, k) => xyDist(p, pts[k]));
      const mean = steps.reduce((s, v) => s + v, 0) / steps.length;
      const worst = Math.max(...steps.map((s) => Math.abs(s - mean)));
      return { ok: worst <= tol.repeated_rel * mean, detail: `spacing ${steps.map(fmt).join('/')} m` };
    }
    default:
      return { ok: false, detail: 'unknown relation' };
  }
}

/** { red, rows }: red lists a bad relation list; rows carry one result per relation. */
export function checkLayout(brief, report) {
  const red = validateRelations(brief);
  if (red.length) return { red, rows: [] };
  const tol = tolerances(brief);
  const byId = Object.fromEntries((brief.objects ?? []).map((o) => [o.id, o]));
  const rows = (brief.relations ?? []).map((r) => {
    const label = `${r.rel}(${r.ids.join(', ')})`;
    const boxes = Object.fromEntries(r.ids.map((id) => [id, boxOf(report, byId[id])]));
    const missing = r.ids.filter((id) => !boxes[id]);
    if (missing.length) return { label, ok: false, line: `relation fail: ${label} ${missing.join(', ')} not in the scene` };
    const s = score(r, boxes, tol, report);
    return { label, ...s, line: `relation ${s.ok ? 'pass' : 'fail'}: ${label} ${s.detail}` };
  });
  return { red, rows };
}

function main(argv) {
  const arg = (k) => argv[argv.indexOf(k) + 1];
  if (!argv.includes('--brief') || !argv.includes('--report')) {
    console.error('usage: layout.mjs --brief brief.json --report scene_report.json');
    process.exit(2);
  }
  const { red, rows } = checkLayout(readJson(arg('--brief')), readJson(arg('--report')));
  if (red.length) {
    for (const r of red) console.error(`relations: ${r}`);
    process.exit(2);
  }
  console.log(`relations: ${rows.filter((r) => r.ok).length}/${rows.length} pass`);
  for (const r of rows) console.log(r.line);
  process.exit(rows.every((r) => r.ok) ? 0 : 5);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
