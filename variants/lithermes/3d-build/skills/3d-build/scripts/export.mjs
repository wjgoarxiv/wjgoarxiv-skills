#!/usr/bin/env node
// Export a scene to GLB and check it by importing it back in a second Blender run (export_check.py, both modes).
// Usage: export.mjs --in scene_vN.blend --file out/chair.glb [--objects chair,table] [--tol 0.01]
// Exit codes as the launcher: 0 match, 2 usage, 3 job error, 4 timeout, 5 the re-import does not match.
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runJob } from '../../../lib/scene-run.mjs';

const JOB = fileURLToPath(new URL('./export_check.py', import.meta.url));

/** { code, exportRun, verifyRun } */
export async function exportAndCheck({ input, file, objects = [], tol = 0.01, log = console.log, blender }) {
  const out = resolve(file);
  const root = dirname(out);
  const first = await runJob({ job: JOB, in: input, out: root, slug: 'export', requirePass: true,
    args: JSON.stringify({ mode: 'export', file: out, objects }) }, { log, blender });
  if (first.code !== 0) return { code: first.code, exportRun: first };
  const spec = join(first.runDir, 'export_spec.json');
  const second = await runJob({ job: JOB, in: 'none', out: root, slug: 'export-check', requirePass: true,
    args: JSON.stringify({ mode: 'verify', file: out, spec, tol }) }, { log, blender });
  return { code: second.code, exportRun: first, verifyRun: second };
}

async function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  if (!arg('--in') || !arg('--file') || !existsSync(arg('--in'))) {
    console.error('usage: export.mjs --in scene_vN.blend --file out/name.glb [--objects a,b] [--tol 0.01]');
    process.exit(2);
  }
  const r = await exportAndCheck({ input: resolve(arg('--in')), file: arg('--file'), objects: arg('--objects')?.split(',') ?? [], tol: Number(arg('--tol') ?? 0.01) });
  process.exit(r.code);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
