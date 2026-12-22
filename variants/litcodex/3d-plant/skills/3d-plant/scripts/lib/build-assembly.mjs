// Builds an assembly folder from a sized plant graph in one call (probe the parts, lay out, route, assemble), and keeps a
// finished one for reuse: the check and export tests share one build of the dosing skid across test files and processes,
// one CAD job at a time (a lock folder in the temp directory), and rebuild when a source file of the plant skill changed.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXIT, runCad } from '../../../../lib/cad/cad.mjs';
import { layoutPlant } from '../layout.mjs';
import { planOf, routePlant } from '../route.mjs';
import { ASSEMBLE, probeParts } from './probe.mjs';

const SKILL = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OWN = new Set(['check-plant.mjs', 'export.mjs', 'rebuild.mjs', 'build-assembly.mjs', 'check_plant.py', 'export_cad.py', 'cadio.py']);

/** Runs the whole pipeline into `dir`. Resolves to { code, result, stderr } of the assemble job (0, or 5 on a clash). */
export async function buildAssembly(sized, dir, { lab = false, timeoutS = 900 } = {}) {
  mkdirSync(dir, { recursive: true });
  const sizedPath = join(dir, 'sized.json');
  writeFileSync(sizedPath, JSON.stringify(sized));
  const parts = await probeParts(sizedPath, join(dir, 'parts.json'), { lab });
  const layout = layoutPlant(sized, parts, { lab });
  const plan = planOf(routePlant(sized, parts, layout));
  writeFileSync(join(dir, 'layout.json'), JSON.stringify(layout));
  writeFileSync(join(dir, 'plan.json'), JSON.stringify(plan));
  return runCad(ASSEMBLE, ['build', sizedPath, join(dir, 'parts.json'), join(dir, 'layout.json'), join(dir, 'plan.json'), dir, ...(lab ? ['--lab'] : [])], { timeoutS });
}

/** A short key that changes when any file the assembly depends on changes (size and mtime of the skill's sources). */
function sourceKey() {
  const h = createHash('sha1');
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (e.name === '__pycache__' || e.name === 'examples' || e.name === 'references' || OWN.has(e.name)) continue;
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(mjs|py)$/u.test(e.name)) { const s = statSync(p); h.update(`${p}:${s.size}:${Math.round(s.mtimeMs)}\n`); }
    }
  };
  walk(join(SKILL, 'scripts'));
  walk(join(SKILL, 'parts'));
  walk(join(SKILL, 'data'));
  return h.digest('hex').slice(0, 10);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * A built assembly folder for `name`, reused when one made from the same sources exists. `files` (name -> text) are written
 * beside it (plant.json, assumptions.md). Throws when the build fails for a reason other than a clash.
 */
export async function cachedAssembly(name, sized, files = {}, opts = {}) {
  const dir = join(tmpdir(), `3ds-fixture-${name}-${sourceKey()}`);
  const done = join(dir, '.done');
  if (existsSync(done)) return dir;
  const lock = `${dir}.lock`;
  const until = Date.now() + 25 * 60 * 1000;
  for (;;) {
    try { mkdirSync(lock); break; } catch {
      if (existsSync(done)) return dir;
      try { if (Date.now() - statSync(lock).mtimeMs > 30 * 60 * 1000) { rmSync(lock, { recursive: true, force: true }); continue; } } catch { continue; }
      if (Date.now() > until) throw new Error(`another process holds ${lock}`);
      await sleep(1000);
    }
  }
  try {
    if (existsSync(done)) return dir;
    rmSync(dir, { recursive: true, force: true });
    const r = await buildAssembly(sized, dir, opts);
    if (r.code !== EXIT.ok) throw new Error(`assembly of ${name} failed (exit ${r.code}): ${r.stderr.slice(-600)} ${JSON.stringify(r.result?.clashes ?? '')}`);
    for (const [f, text] of Object.entries(files)) writeFileSync(join(dir, f), text);
    writeFileSync(done, new Date().toISOString());
    return dir;
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}
