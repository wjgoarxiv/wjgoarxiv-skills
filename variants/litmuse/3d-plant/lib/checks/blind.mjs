#!/usr/bin/env node
// Review without seeing images. Every number in the brief becomes one check line, measured from the evaluated scene
// (scene_report.json and the other check outputs, flattened into `measured`), and the critique rows that need eyes are
// printed as `unverified: blind`. The lint fails when a numeric brief field has no check line.
// Usage: blind.mjs --brief brief.json [--measured measured.json]   (measured: { "<brief path>": <number> })
// Exit 5 when a measured value misses its target or a numeric field has no line.
import { readFileSync } from 'node:fs';
import { fmt } from './scene.mjs';

const SKIP = new Set(['tol', 'tol_deg', 'tolerances', 'schema']);
const EYES = ['Materials', 'Light and mood', 'Composition and camera', 'Motion'];

/** Every numeric leaf of the brief as [path, value]; arrays of objects are keyed by their `id` when they have one. */
export function numericFields(node, path = '') {
  if (typeof node === 'number') return [[path, node]];
  if (!node || typeof node !== 'object') return [];
  const entries = Array.isArray(node) ? node.map((v, i) => [v?.id ?? String(i), v]) : Object.entries(node);
  return entries.filter(([k]) => !SKIP.has(k)).flatMap(([k, v]) => numericFields(v, path ? `${path}.${k}` : k));
}

/** { lines, red }: one line per numeric field, then the eye-only rows. */
export function blindLines(brief, measured = {}, rel = 0.1) {
  const lines = [];
  const red = [];
  for (const [path, target] of numericFields(brief)) {
    const built = measured[path];
    if (built === undefined) {
      lines.push(`check ${path}: target ${fmt(target)} built ? unverified: blind (not measured)`);
      continue;
    }
    const ok = target === 0 ? Math.abs(built) <= rel : Math.abs(built - target) <= rel * Math.abs(target);
    lines.push(`check ${path}: target ${fmt(target)} built ${fmt(built)} ${ok ? 'pass' : 'fix'}`);
    if (!ok) red.push(path);
  }
  for (const row of EYES) lines.push(`${row}: unverified: blind`);
  return { lines, red };
}

/** Numeric brief fields with no check line in a review text; empty means the lint passes. */
export function lintReview(brief, text) {
  return numericFields(brief).map(([p]) => p).filter((p) => !text.includes(`check ${p}:`));
}

function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  if (!arg('--brief')) {
    console.error('usage: blind.mjs --brief brief.json [--measured measured.json]');
    process.exit(2);
  }
  const brief = JSON.parse(readFileSync(arg('--brief'), 'utf8'));
  const measured = arg('--measured') ? JSON.parse(readFileSync(arg('--measured'), 'utf8')) : {};
  const { lines, red } = blindLines(brief, measured);
  for (const l of lines) console.log(l);
  const missing = lintReview(brief, lines.join('\n'));
  process.exit(red.length || missing.length ? 5 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
