// Runs the assemble job's `probe` step: builds each part of a sized plant once at the origin and writes parts.json
// (boxes, ports, handwheel height) that layout and routing read. Needs the CAD kernel (lib/cad/cad.mjs).
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCad } from '../../../../lib/cad/cad.mjs';

export const ASSEMBLE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'parts', 'jobs', 'assemble.py');

/** Probes the parts of `sizedPath` into `outPath`. Resolves to the parts object; throws with code and stderr on failure. */
export async function probeParts(sizedPath, outPath, { lab = false, timeoutS = 600 } = {}) {
  const r = await runCad(ASSEMBLE, ['probe', sizedPath, outPath, ...(lab ? ['--lab'] : [])], { timeoutS });
  if (r.code !== 0) throw Object.assign(new Error(`probe failed (exit ${r.code}): ${r.stderr.slice(-600)}`), { code: r.code });
  const parts = JSON.parse(readFileSync(outPath, 'utf8'));
  if (parts.errors?.length) throw Object.assign(new Error(`no part for: ${parts.errors.map((e) => `${e.id} (${e.kind}): ${e.why}`).join('; ')}`), { code: 5 });
  return parts;
}
