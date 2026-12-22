#!/usr/bin/env node
// Checks a scene brief before any work starts: schema, output, engine, licence mode, a size or needs_scale on every
// hero, what was seen on photos of every real hero in a Blender picture, and relations that name declared ids with the
// right arity. Usage: brief.mjs check brief.json
// Exit codes: 0 ok, 2 usage, 5 the brief is incomplete.
import { readFileSync } from 'node:fs';
import { validateRelations } from '../../../lib/checks/layout.mjs';

const ENGINES = ['blender', 'three', 'solid'];
const KINDS = ['still', 'clip', 'web'];
const SEEN = 3; // details from photos per real hero

/** Problems with a brief; empty means ready. */
export function briefProblems(b) {
  const p = [];
  if (b.schema !== '3dscenes.brief.v1') p.push('schema must be 3dscenes.brief.v1');
  if (!b.goal) p.push('goal is missing');
  if (!KINDS.includes(b.output?.kind)) p.push(`output.kind must be one of ${KINDS.join(', ')}`);
  if (!ENGINES.includes(b.engine)) p.push(`engine must be one of ${ENGINES.join(', ')}`);
  if (!['noncommercial', 'commercial'].includes(b.licence_mode ?? 'noncommercial')) p.push('licence_mode must be noncommercial or commercial');
  const objs = b.objects ?? [];
  if (!objs.length) p.push('objects is empty');
  const ids = new Set();
  for (const o of objs) {
    if (!o.id) { p.push('an object has no id'); continue; }
    if (ids.has(o.id)) p.push(`object id ${o.id} is declared twice`);
    ids.add(o.id);
    const sized = o.size_m && Object.values(o.size_m).some((v) => Number(v) > 0);
    if (o.role === 'hero' && !sized && !o.needs_scale) p.push(`hero ${o.id} has no size_m and no needs_scale`);
    const seen = (o.seen ?? []).filter((d) => String(d).trim()).length;
    if (o.role === 'hero' && b.engine === 'blender' && ['still', 'clip'].includes(b.output?.kind) && !o.invented && seen < SEEN) {
      p.push(`hero ${o.id} has ${seen} details in seen; look at photos of the real thing and list at least ${SEEN} (references/brief.md), or set invented`);
    }
  }
  if (!objs.some((o) => o.role === 'hero')) p.push('no object has role hero');
  if (b.relations?.length) p.push(...validateRelations(b));
  return p;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, file] = process.argv.slice(2);
  if (cmd !== 'check' || !file) { console.error('usage: brief.mjs check brief.json'); process.exit(2); }
  const b = JSON.parse(readFileSync(file, 'utf8'));
  const p = briefProblems(b);
  const heroes = (b.objects ?? []).filter((o) => o.role === 'hero').map((o) => `${o.id} ${o.needs_scale ? 'needs_scale' : Object.entries(o.size_m ?? {}).map(([k, v]) => `${k} ${v} m`).join(' ')}`);
  console.log(p.length ? `brief: fail ${p.join('; ')}` : `brief: pass ${b.engine} ${b.output.kind} · heroes ${heroes.join(', ')} · ${(b.relations ?? []).length} relations · licence ${b.licence_mode ?? 'noncommercial'}${b.assumed?.length ? ` · assumed ${b.assumed.join(', ')}` : ''}`);
  for (const o of (b.objects ?? []).filter((x) => !p.length && x.role === 'hero' && x.seen?.length)) console.log(`final: ${o.id} must show, sharp and lit: ${o.seen.join('; ')}`);
  process.exit(p.length ? 5 : 0);
}
