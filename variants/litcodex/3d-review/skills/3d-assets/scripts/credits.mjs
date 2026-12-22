#!/usr/bin/env node
// credits.md is generated from assets.json, never written by hand: one line per asset with its author, source link
// and licence, CC-BY authors first because they must be credited.
// Usage: credits.mjs <scene dir>
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readAssets } from './licence.mjs';

export function creditsText(rows) {
  const by = rows.filter((r) => /^CC-BY/u.test(r.licence ?? ''));
  const rest = rows.filter((r) => !by.includes(r));
  const line = (r) => `- ${r.name ?? r.id} by ${r.author || 'unknown author'}, ${r.source} (${r.url}), ${r.licence || 'licence unknown'}, retrieved ${r.retrieved}`;
  return ['# Credits', '', 'Generated from assets.json by 3d-assets/scripts/credits.mjs.', '',
    ...(by.length ? ['## Attribution required', '', ...by.map(line), ''] : []),
    ...(rest.length ? ['## Other assets', '', ...rest.map(line), ''] : []),
    ...(rows.some((r) => r.source === 'polyhaven') ? ['Poly Haven assets: CC0, found through the Poly Haven API (polyhaven.com).', ''] : []),
  ].join('\n');
}

export function writeCredits(sceneDir) {
  const rows = readAssets(sceneDir);
  writeFileSync(join(sceneDir, 'credits.md'), creditsText(rows));
  return rows.length;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  if (!process.argv[2]) { console.error('usage: credits.mjs <scene dir>'); process.exit(2); }
  console.log(`credits: ${writeCredits(process.argv[2])} assets -> ${join(process.argv[2], 'credits.md')}`);
}
