#!/usr/bin/env node
// Look candidates under fixed conditions. For a taste goal ("warmer", "more like dusk"), up to four variants, each a
// small job that may change only the state paths it declares; all render with the same camera, seed, size and
// exposure, side by side on one sheet. A variant that changes anything else is refused and left off the sheet. Three
// rounds at most: after that, pick from what exists or keep the current look.
// variants.json: { "goal": "warmer", "variants": [{ "name": "warm-key", "job": "warm_key.py", "params": ["objects/Key/data"] }] }
// Usage: variants.mjs --scene scene_vN.blend --variants variants.json --round 1 --out work/variants-r1 [--seed 1]
// Exit codes: 0 all rendered, 2 usage (more than 4 variants, round over 3, a job the lint refuses), 5 a variant refused.
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lintJob } from '../../../lib/lint-bpy.mjs';
import { runJob } from '../../../lib/scene-run.mjs';
import { grid } from './sheet.mjs';

const JOB = fileURLToPath(new URL('./variant.py', import.meta.url));
export const MAX_VARIANTS = 4;
export const MAX_ROUNDS = 3;

export async function variants({ scene, spec, round, out, seed = 1, log = console.log, blender }) {
  const lines = [];
  const list = spec.variants ?? [];
  if (round > MAX_ROUNDS) return { code: 2, lines: [`variants: refused round ${round}; after ${MAX_ROUNDS} rounds pick a winner or keep the current look`] };
  if (!list.length || list.length > MAX_VARIANTS) return { code: 2, lines: [`variants: refused ${list.length} variants; give 1 to ${MAX_VARIANTS}`] };
  for (const v of list) {
    if (!v.name || !v.job || !Array.isArray(v.params) || !v.params.length) return { code: 2, lines: [`variants: refused ${v.name ?? '?'} needs name, job and params`] };
    const lint = lintJob(readFileSync(v.job, 'utf8'));
    if (lint.refused.length) return { code: 2, lines: [`variants: refused ${v.name}: ${lint.refused.join('; ')}`] };
  }
  mkdirSync(out, { recursive: true });
  const stills = []; let refused = 0;
  for (const v of list) {
    const r = await runJob({ job: JOB, in: scene, out, slug: `variant-${v.name}`, seed, tier: 'draft',
      args: JSON.stringify({ name: v.name, job: resolve(v.job), params: v.params, still: `${v.name}.png` }) }, { log, blender });
    const c = r.receipt?.checks?.find((x) => x.name === 'variant');
    if (r.code !== 0 || !c) { lines.push(`variants: fail ${v.name} run exited ${r.code}`); refused++; continue; }
    lines.push(c.evidence);
    if (c.status === 'pass') stills.push(join(r.runDir, `${v.name}.png`)); else refused++;
  }
  const sheetPath = join(out, 'variants.png');
  if (stills.length) lines.push(grid(stills, sheetPath, { cols: Math.min(4, stills.length), tileW: 480 }).line);
  lines.push(`variants: round ${round}/${MAX_ROUNDS} goal "${spec.goal ?? ''}" · ${stills.length} rendered, ${refused} refused · ${stills.length ? 'sheet variants.png' : 'no sheet'}`);
  return { code: refused ? 5 : 0, lines, sheet: stills.length ? sheetPath : null };
}

async function main(argv) {
  const arg = (k) => argv[argv.indexOf(k) + 1];
  if (!['--scene', '--variants', '--round', '--out'].every((k) => argv.includes(k))) {
    console.error('usage: variants.mjs --scene scene_vN.blend --variants variants.json --round 1 --out dir [--seed 1]');
    process.exit(2);
  }
  const specPath = resolve(arg('--variants'));
  const spec = JSON.parse(readFileSync(specPath, 'utf8'));
  for (const v of spec.variants ?? []) v.job = resolve(dirname(specPath), v.job);
  const r = await variants({ scene: resolve(arg('--scene')), spec, round: Number(arg('--round')), out: resolve(arg('--out')),
    seed: Number(arg('--seed') ?? 1) || 1, log: () => {} });
  for (const l of r.lines) console.log(l);
  process.exit(r.code);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
