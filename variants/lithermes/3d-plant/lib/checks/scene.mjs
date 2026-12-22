// Shared helpers for the scene checks: tolerances, boxes from a scene report, and brief objects mapped to scene objects.
// A scene report (scene_report.json, written by 3d-build/scripts/inspect.py) lists objects with world-space `bounds`
// { min: [x, y, z], max: [x, y, z] } in metres. A brief object `id` matches report objects named `id`, `id.001` and so
// on, or the names in its `match` list; hidden objects count the same as visible ones.
import { existsSync, readFileSync } from 'node:fs';

export const TOL = JSON.parse(readFileSync(new URL('./tolerances.json', import.meta.url), 'utf8'));
export const tolerances = (brief) => ({ ...TOL, ...(brief?.tolerances ?? {}) });

/** Read a JSON file named on the command line; a missing one ends the check with exit 2, never a pass. */
export function readJson(p) {
  if (existsSync(p)) return JSON.parse(readFileSync(p, 'utf8'));
  console.error(`missing: ${p}; scene-run.mjs prints each file it made on a \`wrote:\` line`);
  process.exit(2);
}

export function union(boxes) {
  if (!boxes.length) return null;
  const min = [0, 1, 2].map((i) => Math.min(...boxes.map((b) => b.min[i])));
  const max = [0, 1, 2].map((i) => Math.max(...boxes.map((b) => b.max[i])));
  return { min, max };
}

export const size = (b) => [0, 1, 2].map((i) => b.max[i] - b.min[i]);
export const centre = (b) => [0, 1, 2].map((i) => (b.min[i] + b.max[i]) / 2);

const matches = (name, id, list) => (list ? list.includes(name) : name === id || name.startsWith(`${id}.`));

/** The report objects a brief object stands for. */
export function objectsFor(report, obj) {
  const id = typeof obj === 'string' ? obj : obj.id;
  const list = typeof obj === 'string' ? undefined : obj.match;
  return (report.objects ?? []).filter((o) => o.bounds && matches(o.name, id, list));
}

/** World bounds of a brief object, or null when nothing in the scene matches it. */
export function boxOf(report, obj) {
  return union(objectsFor(report, obj).map((o) => o.bounds));
}

export const fmt = (n) => (Number.isFinite(n) ? (Math.round(n * 1000) / 1000).toString() : String(n));
