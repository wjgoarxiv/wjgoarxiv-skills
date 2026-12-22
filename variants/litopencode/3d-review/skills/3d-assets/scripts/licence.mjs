#!/usr/bin/env node
// The licence travels with the asset. Labels from each source map to SPDX ids; the brief's licence mode decides what
// may be fetched, before any download: CC0 and CC-BY (and BY-SA) pass in both modes, NonCommercial passes only in
// noncommercial, NoDerivatives may be placed but never modified, and an unknown licence is refused in commercial and
// warned about in noncommercial. Every fetched asset gets a row in the scene's assets.json.
// Usage: licence.mjs lint <scene dir> [--placed name,name]   (exit 5 when a placed asset has no row or no licence)
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const LABELS = [
  [/cc0|public domain|creative commons zero/iu, 'CC0-1.0'],
  [/attribution[- ]non-?commercial[- ]share-?alike|by-nc-sa/iu, 'CC-BY-NC-SA-4.0'],
  [/attribution[- ]non-?commercial[- ]no-?deriv|by-nc-nd/iu, 'CC-BY-NC-ND-4.0'],
  [/attribution[- ]non-?commercial|by-nc/iu, 'CC-BY-NC-4.0'],
  [/attribution[- ]no-?deriv|by-nd/iu, 'CC-BY-ND-4.0'],
  [/attribution[- ]share-?alike|by-sa/iu, 'CC-BY-SA-4.0'],
  [/attribution|cc[- ]by\b|\bby\b/iu, 'CC-BY-4.0'],
];

/** SPDX id for a source's licence label, or null when it is not recognised. */
export function toSpdx(label) {
  if (!label) return null;
  if (/^(CC0-1\.0|CC-BY(-NC)?(-SA|-ND)?-\d\.\d)$/u.test(label)) return label;
  return LABELS.find(([re]) => re.test(label))?.[1] ?? null;
}

/** { ok, warn, noModify, line } for a licence under a mode ('noncommercial' default, or 'commercial'). */
export function allowed(spdx, mode = 'noncommercial') {
  const noModify = /-ND-/u.test(spdx ?? '');
  if (!spdx) {
    return mode === 'commercial'
      ? { ok: false, line: 'licence: refused unknown licence in commercial mode' }
      : { ok: true, warn: true, line: 'licence: warning unknown licence; allowed in noncommercial mode, check it before sharing' };
  }
  if (/-NC-/u.test(spdx) && mode === 'commercial') return { ok: false, noModify, line: `licence: refused ${spdx} is noncommercial only` };
  return { ok: true, noModify, line: `licence: ${spdx} ok in ${mode} mode${noModify ? ' (no derivatives: place as is, never modify)' : ''}` };
}

export const assetsPath = (sceneDir) => join(sceneDir, 'assets.json');
export const readAssets = (sceneDir) => (existsSync(assetsPath(sceneDir)) ? JSON.parse(readFileSync(assetsPath(sceneDir), 'utf8')) : []);

/** Adds or replaces the row for source+id. Row: { source, id, name, url, author, licence, retrieved, files: [{ path, sha256, bytes }] }. */
export function addAsset(sceneDir, row) {
  const rows = readAssets(sceneDir).filter((r) => !(r.source === row.source && r.id === row.id));
  rows.push(row);
  writeFileSync(assetsPath(sceneDir), `${JSON.stringify(rows, null, 2)}\n`);
  return rows;
}

/** Problems: placed assets without a row, rows with a blank licence. */
export function lintAssets(sceneDir, placed = []) {
  const rows = readAssets(sceneDir);
  const problems = rows.filter((r) => !r.licence).map((r) => `${r.source}/${r.id} has no licence`);
  for (const p of placed) if (!rows.some((r) => r.id === p || r.name === p)) problems.push(`${p} is placed but has no assets.json row`);
  return problems;
}

function main(argv) {
  if (argv[0] === 'lint' && argv[1]) {
    const placed = argv.includes('--placed') ? argv[argv.indexOf('--placed') + 1].split(',') : [];
    const problems = lintAssets(argv[1], placed);
    for (const p of problems) console.log(`licence: fail ${p}`);
    if (!problems.length) console.log(`licence: pass ${readAssets(argv[1]).length} assets, every one with a licence`);
    process.exit(problems.length ? 5 : 0);
  }
  console.error('usage: licence.mjs lint <scene dir> [--placed a,b]');
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
