#!/usr/bin/env node
// The real shapes of the plant's parts as flat line drawings, for the P&ID they came from: each piece of equipment, inline item
// and instrument projected square on from the CAD model with its hidden lines removed. lit-schematic's outlines.mjs puts them on
// the lines of the P&ID in place of the symbols. Needs the CAD kernel, not Blender.
//
//   outlines.mjs <assembly dir> --plant plant.json --out <dir> [--top TAG,TAG] [--only TAG,TAG]
//
// <assembly dir> is what route.mjs wrote (assembly.json, assembly.step, plan.json). Parts are seen from the front (x, z); the ones
// named after --top from above (x, y). Items with no tag go by their id in plant.json (I3). Writes <dir>/outlines.json (schema
// lit.part-outlines.v1, described in parts/jobs/outline_parts.py).
// Exit codes: 0 ok, 2 usage, a missing file or an unknown tag, 3 job error, 4 timeout, 5 a part has no outline.
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXIT, runCad } from '../../../lib/cad/cad.mjs';

const JOB = join(dirname(fileURLToPath(import.meta.url)), '..', 'parts', 'jobs', 'outline_parts.py');
const VALUES = ['--plant', '--out', '--top', '--only'];

export async function main(argv) {
  const arg = (k) => { const i = argv.indexOf(k); return i < 0 ? undefined : argv[i + 1]; };
  const dir = argv.find((a, i) => !a.startsWith('--') && !VALUES.includes(argv[i - 1]));
  if (!dir || !arg('--plant') || !arg('--out')) {
    console.error('usage: outlines.mjs <assembly dir> --plant plant.json --out <dir> [--top TAG,TAG] [--only TAG,TAG]');
    return EXIT.usage;
  }
  for (const f of [join(dir, 'assembly.json'), join(dir, 'assembly.step'), join(dir, 'plan.json'), arg('--plant')]) {
    if (!existsSync(f)) { console.log(`outlines: ${f} not found; pass the folder route.mjs wrote and the drawing's plant.json`); return EXIT.usage; }
  }
  const extra = ['--top', '--only'].flatMap((k) => (arg(k) ? [k, arg(k)] : []));
  const r = await runCad(JOB, [resolve(dir), resolve(arg('--plant')), resolve(arg('--out')), ...extra], { timeoutS: 900, log: console.log });
  if (r.result?.error) { console.log(`outlines: ${r.result.error}`); return EXIT.usage; }
  if (!r.result) { console.log(`outlines: ${r.stderr.trim().split('\n').slice(-3).join(' ')}`); return r.code || EXIT.job; }
  console.log(`outlines: ${r.result.parts} parts${r.result.top.length ? `, from above: ${r.result.top.join(', ')}` : ''}`);
  if (r.result.plain.length) console.log(`outlines: silhouette only, no hidden-line result in a minute: ${r.result.plain.join(', ')}`);
  if (r.result.missing.length) console.log(`outlines: no outline for ${r.result.missing.join(', ')}; they stay symbols`);
  console.log(join(resolve(arg('--out')), 'outlines.json'));
  return r.code;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
