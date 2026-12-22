import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXIT, cadPython, runCad } from '../plugins/3dscenes/lib/cad/cad.mjs';
import { readSvg } from '../plugins/3dscenes/skills/3d-plant/scripts/from-svg.mjs';
import { assumptionsMarkdown, sizePlant } from '../plugins/3dscenes/skills/3d-plant/scripts/size.mjs';
import { ASSEMBLE } from '../plugins/3dscenes/skills/3d-plant/scripts/lib/probe.mjs';
import { cachedAssembly } from '../plugins/3dscenes/skills/3d-plant/scripts/lib/build-assembly.mjs';

const SKILL = 'plugins/3dscenes/skills/3d-plant';
const CHECK = `${SKILL}/scripts/check-plant.mjs`;
// Runs for real when the kernel is installed (or THREEDSCENES_REAL=1 asks for the install); skips with the reason otherwise.
const real = existsSync(cadPython()) || process.env.THREEDSCENES_REAL === '1' ? {} : { skip: 'CAD kernel not installed (THREEDSCENES_REAL=1 installs it)' };

let dir, plantPath, assembly;
before(async () => {
  if (real.skip) return;
  const graph = readSvg(readFileSync(`${SKILL}/examples/dosing-skid/pid-dosing-skid.svg`, 'utf8')).graph;
  const { sized, assumptions } = sizePlant(graph);
  dir = await cachedAssembly('dosing', sized, { 'plant.json': JSON.stringify(graph), 'assumptions.md': assumptionsMarkdown(sized, assumptions) });
  plantPath = join(dir, 'plant.json');
  assembly = JSON.parse(readFileSync(join(dir, 'assembly.json'), 'utf8'));
}, { timeout: 1800000 });

const gate = (d, ...args) => {
  const r = spawnSync(process.execPath, ['--max-old-space-size=1024', CHECK, d, '--against', plantPath, ...args], { encoding: 'utf8' });
  return { code: r.status, lines: r.stdout.split('\n').filter(Boolean), out: r.stdout, err: r.stderr };
};
const fails = (r) => r.lines.filter((l) => l.startsWith('FAIL '));

/** A copy of the assembly folder holding only a changed assembly.json, checked without the STEP. */
const planted = (mutate) => {
  const a = structuredClone(assembly);
  mutate(a);
  const d = mkdtempSync(join(tmpdir(), '3ds-fault-'));
  writeFileSync(join(d, 'assembly.json'), JSON.stringify(a));
  return gate(d, '--no-geometry');
};
const dropPart = (a, id) => {
  a.parts = a.parts.filter((p) => p.id !== id);
  a.solids = a.solids.filter((s) => s.id !== id);
  delete a.joins[id];
  for (const k of Object.keys(a.joins)) a.joins[k] = a.joins[k].filter((o) => o !== id);
  for (const ln of Object.values(a.lines)) ln.elements = ln.elements.filter((e) => e.id !== id);
};
const rename = (a, from, to) => {
  const sw = (v) => (v === from ? to : v);
  for (const p of a.parts) if (p.id === from) { p.id = to; p.tag = to; }
  for (const s of a.solids) if (s.id === from) { s.id = to; s.owner = to; }
  a.joins = Object.fromEntries(Object.entries(a.joins).map(([k, v]) => [sw(k), v.map(sw)]));
  for (const ln of Object.values(a.lines)) for (const e of ln.elements) e.id = sw(e.id);
};

test('check-plant: the dosing skid passes; the spans and the handwheel the router reported are warnings, not findings', { ...real, timeout: 600000 }, () => {
  const r = gate(dir);
  assert.equal(r.code, 0, r.out + r.err);
  assert.deepEqual(fails(r), []);
  // the router's recorded findings (which lines it found no support place or handwheel height for) are exactly the warnings
  const recorded = Object.values(assembly.lines).flatMap((ln) => ln.findings.filter((x) => ['span', 'handwheel'].includes(x.rule)).map((x) => `${x.rule} line ${ln.id}`));
  assert.ok(recorded.length > 0, 'the dosing assembly carries router findings to report as warnings');
  const warns = r.lines.filter((l) => l.startsWith('warn ') && !l.startsWith('warn step-invalid '));
  assert.deepEqual(warns.map((l) => l.split(' ').slice(1, 4).join(' ').replace(':', '')).sort(), [...recorded].sort());
  assert.match(r.lines.at(-1), new RegExp(`^check-plant: pass · 0 finding\\(s\\), ${recorded.length + r.lines.filter((l) => l.startsWith('warn step-invalid ')).length} warning\\(s\\)`, 'u'));
  assert.match(r.lines.at(-1), /\d+ overlap tests on the STEP/u);
  assert.ok(r.lines.some((l) => /^note not-modelled 4 signal line/u.test(l)), 'signal lines are named as not modelled');
  // the same assembly with the warnings counted as findings stops the gate
  const strict = gate(dir, '--no-geometry', '--strict');
  assert.equal(strict.code, 5);
  assert.equal(fails(strict).length, 0);
  assert.match(strict.lines.at(-1), /^check-plant: FAIL/u);
});

test('check-plant fault 1, a missing valve: the part is named and the line it was on has a gap', { ...real }, () => {
  const r = planted((a) => dropPart(a, 'I3'));
  assert.equal(r.code, 5);
  assert.ok(fails(r).some((l) => /^FAIL missing-part I3 \(valve\.ball\) on line L4 is on the drawing but not in the model/u.test(l)), r.out);
  assert.ok(fails(r).some((l) => /^FAIL line-split line L4 /u.test(l)), 'the pipe of L4 is cut in two where the valve stood');
  assert.ok(!r.lines.some((l) => /clash|tag-plate|item-order/u.test(l.split(' ')[1] ?? '')), 'no other fault is reported');
});

test('check-plant fault 2, swapped inline order: the order the model has and the order the drawing has are both printed', { ...real }, () => {
  const r = planted((a) => { rename(a, 'I3', 'I-tmp'); rename(a, 'I4', 'I3'); rename(a, 'I-tmp', 'I4'); });
  assert.equal(r.code, 5);
  const f = fails(r);
  assert.equal(f.length, 1, r.out);
  assert.match(f[0], /^FAIL item-order line L4 .*inline order in the model is I4 > I3 > I5; the drawing has I3 > I4 > I5/u);
});

test('check-plant fault 3, an unconnected line: the end that is not joined is named', { ...real }, () => {
  const r = planted((a) => {
    const end = Object.keys(a.joins).find((k) => k.startsWith('L4.') && a.joins[k].includes('TK-101'));
    a.joins[end] = a.joins[end].filter((o) => o !== 'TK-101');
    a.joins['TK-101'] = (a.joins['TK-101'] ?? []).filter((o) => o !== end);
  });
  assert.equal(r.code, 5);
  const f = fails(r);
  assert.equal(f.length, 1, r.out);
  assert.match(f[0], /^FAIL line-unconnected line L4 .*: not joined to TK-101 in the model/u);
});

test('check-plant fault 4, a clash: an object through a pump is found on the STEP even when the recorded result was wiped', { ...real, timeout: 900000 }, async () => {
  // a wall that is not on the drawing, placed through P-101A, assembled for real (the build itself exits 5)
  const plan = JSON.parse(readFileSync(join(dir, 'plan.json'), 'utf8'));
  plan.obstacles = [...(plan.obstacles ?? []), { id: 'wall-X', box: [1380, 10, 50, 1440, 110, 200] }];
  const d = mkdtempSync(join(tmpdir(), '3ds-clash-'));
  writeFileSync(join(d, 'plan.json'), JSON.stringify(plan));
  const build = await runCad(ASSEMBLE, ['build', join(dir, 'sized.json'), join(dir, 'parts.json'), join(dir, 'layout.json'), join(d, 'plan.json'), d], { timeoutS: 900 });
  assert.equal(build.code, EXIT.rejected, build.stderr.slice(-400));
  // the build's own record is cleared, so only the check on assembly.step can find it
  const a = JSON.parse(readFileSync(join(d, 'assembly.json'), 'utf8'));
  assert.ok(a.clash.clashes.length > 0, 'the build recorded the clash');
  a.clash.clashes = [];
  writeFileSync(join(d, 'assembly.json'), JSON.stringify(a));
  const r = gate(d);
  assert.equal(r.code, 5, r.out);
  assert.ok(fails(r).some((l) => /^FAIL clash (wall-X and P-101A|P-101A and wall-X) overlap by \d+ mm3 \(OCCT common volume, recomputed from assembly\.step\)/u.test(l)), r.out);
  assert.ok(!r.lines.some((l) => /^FAIL (missing-part|item-order|line-|tag-plate)/u.test(l)), 'only the clash is reported');
});

test('check-plant fault 5, a wrong tag plate: the plate text and the drawing text are both printed', { ...real }, () => {
  const r = planted((a) => { a.parts.find((p) => p.id === 'TK-101').tag = 'TK-110'; });
  assert.equal(r.code, 5);
  const f = fails(r);
  assert.equal(f.length, 1, r.out);
  assert.match(f[0], /^FAIL tag-plate tag plate of TK-101 reads "TK-110", the drawing says "TK-101"/u);
});

test('check-plant: a line with supports removed fails its span (no router finding to hide behind); a part pushed within the clearance fails the clearance', { ...real }, () => {
  const bare = Object.values(assembly.lines).find((ln) => ln.supports.length && !ln.findings.length && ln.length_mm > ln.span_mm + 1);
  assert.ok(bare, 'the dosing assembly has a supported line with no router finding');
  const r = planted((a) => { a.lines[bare.id].supports = []; });
  assert.equal(r.code, 5);
  assert.ok(fails(r).some((l) => new RegExp(`^FAIL span line ${bare.id}: ${Math.round(bare.length_mm)} mm of pipe from 0 mm along the line has no support, the table span is ${Math.round(bare.span_mm)} mm$`, 'u').test(l)), r.out);
  const c = planted((a) => { const p = a.parts.find((q) => q.id === 'P-101B'); p.box = p.box.map((v, i) => (i === 1 || i === 4 ? v + 800 : v)); });
  assert.ok(fails(c).some((l) => /^FAIL clearance /u.test(l)), c.out);
});

test('check-plant: the CLI refuses a missing assembly and a graph that is not a plant graph with exit 2', () => {
  const none = gate(mkdtempSync(join(tmpdir(), '3ds-empty-')));
  assert.equal(none.code, 2, none.out);
  const d = mkdtempSync(join(tmpdir(), '3ds-nograph-'));
  writeFileSync(join(d, 'plant.json'), '{"schema":"x"}');
  const r = spawnSync(process.execPath, [CHECK, d, '--against', join(d, 'plant.json')], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stdout, /schema must be 3dscenes\.plant\.v1/u);
});

test('check-plant: a motor whose shaft the drawing joins to a compressor must be coupled to it', async () => {
  const { diffGraph, engineeringChecks } = await import('../plugins/3dscenes/skills/3d-plant/scripts/lib/rebuild.mjs');
  const graph = { equipment: [{ id: 'K-1', kind: 'compressor.reciprocating' }, { id: 'M-1', kind: 'drive.motor' }], lines: [{ id: 'S1', kind: 'signal-mechanical', from: { ref: 'M-1', port: 'shaft' }, to: { ref: 'K-1', port: 'drive' } }] };
  const part = (id, kind, role, box) => ({ id, tag: role === 'equipment' ? id : null, kind, role, box });
  const model = (gap) => ({
    parts: [part('K-1', 'compressor.reciprocating', 'equipment', [0, 0, 0, 700, 400, 400]), part('M-1', 'drive.motor', 'equipment', [704 + gap, 0, 0, 1300 + gap, 400, 400]), part('coupling-M-1', 'coupling', 'coupling', [655, 100, 100, 750, 300, 300])],
    pieces: [], lines: {}, solids: [], joins: { 'coupling-M-1': ['K-1', 'M-1'], 'K-1': ['M-1'] },
  });
  assert.deepEqual(diffGraph(model(0), graph), []);
  assert.deepEqual(engineeringChecks(model(0)), [], 'the coupled pair needs no maintenance clearance between its two machines');
  const uncoupled = model(0);
  uncoupled.parts.pop();
  uncoupled.joins = {};
  for (const a of [uncoupled, model(500)]) assert.deepEqual(diffGraph(a, graph).map((x) => [x.level, x.rule, x.subject]), [['fail', 'shaft', 'S1']]);
  assert.equal(engineeringChecks(uncoupled)[0].rule, 'clearance');
});
