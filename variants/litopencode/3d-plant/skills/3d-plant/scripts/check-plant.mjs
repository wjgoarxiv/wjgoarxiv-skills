#!/usr/bin/env node
// The round-trip gate: does the 3D model say what the drawing says?
//
//   check-plant.mjs <assembly dir> --against plant.json [--no-geometry] [--strict] [--json report.json]
//
// <assembly dir> is what route.mjs wrote (assembly.json, assembly.step, clash.json). The gate rebuilds the plant graph from the
// assembly and diffs it against plant.json (a drawing's graph, sized or not):
//   - parts: every drawing item that is built is in the model with the same kind and a tag plate that reads the drawing's tag,
//     and nothing is in the model that the drawing lacks;
//   - lines: every piping line is there, its pipe is one joined run, its ends meet the parts (or the tee) the drawing joins
//     them to, its line number reads as drawn, and the inline items stand on it in the drawing's order;
//   - clashes: the OCCT common volume between solids of parts that are not joined, recomputed from assembly.step;
//   - maintenance clearance between equipment, valve handwheel height (0.9 to 1.5 m), pipe support spans;
//   - names: the STEP's part names against assembly.json; solids that do not read back as valid B-reps (a warning).
// Signal lines and shared-display instruments carry no solid by design; the gate says so in a note, it does not fail on them.
//
// Spans and handwheel heights the router itself reported (a finding recorded in assembly.json) are warnings: listed, and
// they do not stop the gate. The same problem with no recorded finding fails, and --strict makes every warning fail.
//
// Output: one finding per line, `FAIL <rule> <text>`, `warn <rule> <text>`, `note <rule> <text>`, then a verdict line.
// Exit codes: 0 pass, 2 usage or unreadable input, 3 the geometry job failed, 5 at least one finding (a warning with --strict).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCad } from '../../../lib/cad/cad.mjs';
import { validate } from './lib/graph.mjs';
import { diffGraph, engineeringChecks } from './lib/rebuild.mjs';

const JOB = join(dirname(fileURLToPath(import.meta.url)), '..', 'parts', 'jobs', 'check_plant.py');
const BOX_TOL = 0.5; // mm between a part's box in the STEP and in assembly.json

const fail = (rule, text) => ({ level: 'fail', rule, subject: '', text });
const warn = (rule, text) => ({ level: 'warn', rule, subject: '', text });
const key = (a, b) => [a, b].sort().join(' + ');

/** Compares the STEP (as check_plant.py read it) with assembly.json and adds the clashes. */
function geometryFindings(a, geo) {
  const out = [];
  for (const l of geo.unknown) out.push(fail('step-name', `the STEP holds a part named "${l}" that assembly.json does not list`));
  for (const id of geo.missing_parts) out.push(fail('step-name', `part ${a.parts.find((p) => p.id === id)?.tag ?? id} is in assembly.json but not in the STEP under that name`));
  for (const id of geo.missing_lines) out.push(fail('step-name', `line ${id} is in assembly.json but not in the STEP under that name`));
  if (geo.solids !== a.solids.length) out.push(fail('step-solids', `the STEP holds ${geo.solids} solids, assembly.json lists ${a.solids.length}`));
  for (const p of a.parts) {
    const t = geo.top[p.id];
    if (!t) continue;
    const d = Math.max(...p.box.map((v, i) => Math.abs(v - t.box[i])));
    if (d > BOX_TOL) out.push(fail('step-box', `${p.tag ?? p.id}: its box in the STEP differs from assembly.json by ${d.toFixed(1)} mm`));
  }
  // a solid that does not read back as a valid B-rep: the assembler's own STEP, so the cause is upstream; named, not hidden
  for (const x of geo.invalid ?? []) out.push(warn('step-invalid', `a ${x.solid || 'unnamed'} solid in ${x.part} is not a valid B-rep when assembly.step is read back`));
  return out;
}

function clashFindings(a, geo) {
  const seen = new Set();
  const out = [];
  const add = (c, source) => {
    const k = key(c.a, c.b);
    if (seen.has(k)) return;
    seen.add(k);
    out.push(fail('clash', `${c.a} and ${c.b} overlap by ${Math.round(c.volume_mm3)} mm3 (OCCT common volume, ${source})`));
  };
  for (const c of a.clash?.clashes ?? []) add(c, 'recorded when the assembly was built');
  for (const c of geo?.clashes ?? []) add(c, 'recomputed from assembly.step');
  for (const b of [...(a.clash?.boolean_failures ?? []), ...(geo?.clash_stats?.boolean_failures ?? [])]) out.push(fail('clash', `the overlap test of ${b.a} and ${b.b} failed: ${b.why}`));
  return out;
}

/** Runs every check. Resolves to { findings, geometry } and never throws for a failed check. */
export async function checkPlant(dir, graph, { geometry = true, timeoutS = 600 } = {}) {
  const a = JSON.parse(readFileSync(join(dir, 'assembly.json'), 'utf8'));
  const findings = [...diffGraph(a, graph), ...engineeringChecks(a)];
  let geo = null;
  if (geometry) {
    const stepFile = join(dir, a.step ?? 'assembly.step');
    if (!existsSync(stepFile)) findings.push(fail('step-name', `${stepFile} is missing`));
    else {
      const r = await runCad(JOB, [dir], { timeoutS });
      if (!r.result) throw Object.assign(new Error(`geometry job failed (exit ${r.code}): ${r.stderr.slice(-600)}`), { code: r.code === 0 ? 3 : r.code });
      geo = r.result;
      findings.push(...geometryFindings(a, geo));
    }
  }
  findings.push(...clashFindings(a, geo));
  return { findings, geometry: geo, assembly: a };
}

export const verdict = (findings, strict = false) => {
  const n = (l) => findings.filter((x) => x.level === l).length;
  const bad = n('fail') + (strict ? n('warn') : 0);
  return { bad, fails: n('fail'), warns: n('warn'), notes: n('note') };
};

export const lineOf = (x) => `${x.level === 'fail' ? 'FAIL' : x.level} ${x.rule} ${x.text}`;

export async function main(argv) {
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const dir = argv.find((x, i) => !x.startsWith('--') && !['--against', '--json'].includes(argv[i - 1]));
  const against = arg('--against');
  if (!dir || !against) { console.error('usage: check-plant.mjs <assembly dir> --against plant.json [--no-geometry] [--strict] [--json report.json]'); return 2; }
  let graph;
  try { graph = JSON.parse(readFileSync(against, 'utf8')); } catch (e) { console.log(`check-plant: ${against} is not readable JSON (${e.message})`); return 2; }
  const bad = validate(graph);
  if (bad.length) { bad.forEach((b) => console.log(`check-plant: ${against}: ${b}`)); return 2; }
  if (!existsSync(join(dir, 'assembly.json'))) { console.log(`check-plant: ${join(dir, 'assembly.json')} not found; run route.mjs first`); return 2; }
  let r;
  try { r = await checkPlant(dir, graph, { geometry: !argv.includes('--no-geometry') }); } catch (e) { console.log(`check-plant: ${e.message}`); return e.code ?? 3; }
  const strict = argv.includes('--strict');
  const v = verdict(r.findings, strict);
  for (const x of r.findings) console.log(lineOf(x));
  console.log(`check-plant: ${v.bad ? 'FAIL' : 'pass'} · ${v.fails} finding(s), ${v.warns} warning(s)${strict && v.warns ? ' counted as findings (--strict)' : ''}, ${v.notes} note(s) · ${r.assembly.parts.length} parts, ${Object.keys(r.assembly.lines).length} lines${r.geometry ? `, ${r.geometry.clash_stats.booleans} overlap tests on the STEP` : ', geometry not rechecked'}`);
  if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify({ pass: !v.bad, ...v, findings: r.findings }, null, 1));
  return v.bad ? 5 : 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(await main(process.argv.slice(2)));
