#!/usr/bin/env node
// Measured size against the brief. Each brief object with `size_m` ({ x, y, z, max }, metres) is compared with the
// world bounds of the scene objects it stands for; outside the tolerance (relative, default 10 %) is a fail. A hero mesh
// whose object scale is not applied fails too. An object marked `needs_scale` has no true size, so it is reported as
// degraded and checked for nothing but existence.
// Usage: scale.mjs --brief brief.json --report scene_report.json   (exit 5 on any fail)
import { boxOf, fmt, objectsFor, readJson, size, tolerances } from './scene.mjs';

const AXES = { x: 0, y: 1, z: 2 };

/** One row per measured axis: { id, axis, target, built, status, line }. */
export function checkScale(brief, report) {
  const tol = tolerances(brief);
  const rows = [];
  for (const obj of brief.objects ?? []) {
    const box = boxOf(report, obj);
    if (!box) {
      rows.push({ id: obj.id, status: 'fail', line: `scale: fail ${obj.id} not in the scene` });
      continue;
    }
    if (obj.needs_scale) {
      rows.push({ id: obj.id, status: 'degraded', line: `scale: degraded ${obj.id} needs_scale (proportions only)` });
      continue;
    }
    const dims = size(box);
    const rel = obj.tol ?? tol.size_rel;
    for (const [axis, target] of Object.entries(obj.size_m ?? {})) {
      const built = axis === 'max' ? Math.max(...dims) : dims[AXES[axis]];
      if (built === undefined) continue;
      const ok = Math.abs(built - target) <= rel * target;
      rows.push({ id: obj.id, axis, target, built, status: ok ? 'pass' : 'fail',
        line: `scale: ${ok ? 'pass' : 'fail'} ${obj.id} ${axis} target ${fmt(target)} m built ${fmt(built)} m` });
    }
    if (obj.role === 'hero') {
      for (const o of objectsFor(report, obj).filter((o) => o.type === 'MESH' && o.scale)) {
        if (o.scale.some((s) => Math.abs(Math.abs(s) - 1) > tol.scale_unapplied) || o.scale.some((s) => s < 0)) {
          rows.push({ id: obj.id, status: 'fail', line: `scale: fail ${o.name} has unapplied scale ${o.scale.map(fmt).join(',')}` });
        }
      }
    }
  }
  return rows;
}

function main(argv) {
  const arg = (k) => argv[argv.indexOf(k) + 1];
  if (!argv.includes('--brief') || !argv.includes('--report')) {
    console.error('usage: scale.mjs --brief brief.json --report scene_report.json');
    process.exit(2);
  }
  const rows = checkScale(readJson(arg('--brief')), readJson(arg('--report')));
  for (const r of rows) console.log(r.line);
  process.exit(rows.some((r) => r.status === 'fail') ? 5 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
