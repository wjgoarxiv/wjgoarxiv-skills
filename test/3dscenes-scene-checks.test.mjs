import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDof, sharpZone } from '../plugins/3dscenes/lib/checks/dof.mjs';
import { checkScale } from '../plugins/3dscenes/lib/checks/scale.mjs';
import { checkLayout, validateRelations } from '../plugins/3dscenes/lib/checks/layout.mjs';
import { checkContacts, classify, selfTest } from '../plugins/3dscenes/lib/checks/contact.mjs';
import { gateProblems } from '../plugins/3dscenes/lib/checks/fixes.mjs';
import { deliverProblems, parseCritique, ROWS } from '../plugins/3dscenes/lib/checks/critique.mjs';
import { blindLines, lintReview } from '../plugins/3dscenes/lib/checks/blind.mjs';

const box = (min, max) => ({ min, max });
const obj = (name, min, max, extra = {}) => ({ name, type: 'MESH', bounds: box(min, max), scale: [1, 1, 1], ...extra });

test('dof: a 20 m building at f/1.8 from 30 m on a long lens reads as a miniature; a cup at f/2.8 from 0.5 m does not', () => {
  const building = checkDof({ focal_mm: 85, fstop: 1.8, focus_m: 30 }, 20);
  assert.equal(building.status, 'fail', building.line);
  assert.match(building.line, /^dof: fail miniature/u);
  const cup = checkDof({ focal_mm: 100, fstop: 2.8, focus_m: 0.5 }, 0.1);
  assert.equal(cup.status, 'pass', cup.line);
  assert.equal(checkDof({ focal_mm: 85, fstop: 1.8, focus_m: 30 }, 20, undefined, { miniatureOk: true }).status, 'pass');
  // Known optics: 50 mm f/8 focused past its hyperfocal distance (about 11.2 m) is sharp to infinity.
  const z = sharpZone({ focal_mm: 50, fstop: 8, focus_m: 12, width_px: 1920 });
  assert.ok(Math.abs(z.hyperfocal_m - 11.16) < 0.01, String(z.hyperfocal_m));
  assert.equal(z.far_m, Infinity);
});

test('scale: a platform built at half its length fails, the right size passes, needs_scale is degraded', () => {
  const brief = { objects: [{ id: 'platform', role: 'hero', size_m: { x: 4, z: 0.5 } }, { id: 'ref', needs_scale: true }] };
  const half = { objects: [obj('platform', [0, 0, 0], [2, 1, 0.5]), obj('ref', [5, 5, 0], [6, 6, 1])] };
  const rows = checkScale(brief, half);
  assert.ok(rows.some((r) => r.axis === 'x' && r.status === 'fail' && r.line.startsWith('scale: fail platform x')), rows.map((r) => r.line).join('\n'));
  assert.ok(rows.some((r) => r.status === 'degraded' && r.id === 'ref'));
  const right = { objects: [obj('platform', [0, 0, 0], [4.1, 1, 0.5]), obj('ref', [5, 5, 0], [6, 6, 1])] };
  assert.ok(checkScale(brief, right).every((r) => r.status !== 'fail'));
  const unapplied = { objects: [obj('platform', [0, 0, 0], [4, 1, 0.5], { scale: [2, 1, 1] }), obj('ref', [5, 5, 0], [6, 6, 1])] };
  assert.ok(checkScale(brief, unapplied).some((r) => /unapplied scale/u.test(r.line)));
});

test('layout: a lamp off its desk fails on(lamp, desk); on the desk it passes; bad relation lists are refused', () => {
  const brief = { objects: [{ id: 'lamp' }, { id: 'desk' }], relations: [{ rel: 'on', ids: ['lamp', 'desk'] }] };
  const desk = obj('desk', [0, 0, 0], [1.4, 0.7, 0.75]);
  const off = checkLayout(brief, { objects: [desk, obj('lamp', [2, 0.2, 0], [2.2, 0.4, 0.5])] });
  assert.equal(off.rows[0].ok, false, off.rows[0].line);
  const on = checkLayout(brief, { objects: [desk, obj('lamp', [0.2, 0.2, 0.75], [0.4, 0.4, 1.2])] });
  assert.equal(on.rows[0].ok, true, on.rows[0].line);
  assert.deepEqual(validateRelations({ objects: [{ id: 'a' }], relations: [{ rel: 'on', ids: ['a', 'ghost'] }, { rel: 'hovers', ids: ['a'] }] }).length, 2);
  assert.match(validateRelations({ objects: [{ id: 'a' }, { id: 'b' }], relations: [{ rel: 'between', ids: ['a', 'b'] }] })[0], /takes 3 ids/u);
});

test('layout: between, apart-by, symmetric, repeated, aligned and facing score from bounds', () => {
  const objects = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
  const report = { objects: [
    obj('a', [0, 0, 0], [1, 1, 1], { forward: [1, 0, 0] }), obj('b', [2, 0, 0], [3, 1, 1]),
    obj('c', [4, 0, 0], [5, 1, 1]), obj('d', [-3, 0, 0], [-2, 1, 1]),
  ] };
  const rel = (r) => checkLayout({ objects, relations: [r] }, report).rows[0].ok;
  assert.equal(rel({ rel: 'between', ids: ['b', 'a', 'c'] }), true);
  assert.equal(rel({ rel: 'apart-by', ids: ['a', 'b'], d: 2 }), true);
  assert.equal(rel({ rel: 'apart-by', ids: ['a', 'b'], d: 3 }), false);
  assert.equal(rel({ rel: 'symmetric', ids: ['b', 'd'], axis: 'x', plane: 0 }), true);
  assert.equal(rel({ rel: 'repeated', ids: ['a', 'b', 'c'] }), true);
  assert.equal(rel({ rel: 'aligned', ids: ['a', 'b'], axis: 'y' }), true);
  assert.equal(rel({ rel: 'facing', ids: ['a', 'b'] }), true);
  assert.equal(rel({ rel: 'facing', ids: ['a', 'd'] }), false);
});

test('contact: the four fixture pairs classify, and hiding an object leaves the answer unchanged', () => {
  assert.deepEqual(selfTest(), []);
  const report = { objects: [obj('cup', [0.1, 0.1, 0.75], [0.18, 0.18, 0.85]), obj('table', [0, 0, 0], [1.2, 0.6, 0.75])] };
  const seen = checkContacts(report, [{ a: 'cup', b: 'table', expect: 'touching' }]);
  report.objects[1].hidden = true;
  const hidden = checkContacts(report, [{ a: 'cup', b: 'table', expect: 'touching' }]);
  assert.equal(seen[0].class, 'touching');
  assert.deepEqual(hidden.map((r) => r.line), seen.map((r) => r.line));
});

test('contact: a checker whose fixtures fail refuses to run', () => {
  const broken = () => ({ class: 'apart' });
  assert.ok(selfTest(broken).length >= 3);
  assert.equal(classify(box([0, 0, 0], [1, 1, 1]), box([3, 0, 0], [4, 1, 1])).class, 'apart');
});

test('fixes: an open item without a waiver fails the done gate; waived or applied items pass; identical renders fail', () => {
  assert.match(gateProblems({ items: [{ id: 'F1', status: 'open' }] })[0], /F1: open with no waiver/u);
  assert.deepEqual(gateProblems({ items: [{ id: 'F1', status: 'open', waiver: 'User accepts the soft shadow.' }] }), []);
  const same = () => 'abc';
  assert.match(gateProblems({ before: 'v1.png', after: 'v2.png', items: [{ id: 'F1', status: 'applied' }] }, same)[0], /identical/u);
  let n = 0;
  assert.deepEqual(gateProblems({ before: 'v1.png', after: 'v2.png', items: [{ id: 'F1', status: 'applied' }] }, () => String(n++)), []);
});

const critique = (verdicts, scene = 'scene_v2.blend') => [`# Critique v2`, `Scene: ${scene}`, '', '| Row | Verdict | Evidence |', '| --- | --- | --- |',
  ...ROWS.map((r, i) => `| ${r} | ${verdicts[i] ?? 'pass'} | ${verdicts[i] === 'blank' ? '' : 'scale: pass tumbler z'} |`)].join('\n').replace(/\| blank \|/gu, '| pass |');

test('critique: delivering from a version with an open fix fails; all pass from the same version is accepted', () => {
  const receipt = { scene: { path: 'work/scene_v2.blend' } };
  const open = parseCritique(critique(['pass', 'pass', 'fix']), 'critique_v2.md');
  assert.deepEqual(deliverProblems(receipt, open), ['Materials is open']);
  const ok = parseCritique(critique([]), 'critique_v2.md');
  assert.deepEqual(deliverProblems(receipt, ok), []);
  const older = parseCritique(critique([], 'scene_v1.blend'), 'critique_v1.md');
  assert.ok(deliverProblems(receipt, older).some((r) => /v1 but the render comes from v2/u.test(r)));
});

test('critique: a row without evidence counts as fix, and only Motion may be n/a', () => {
  const noEvidence = parseCritique(critique(['blank']), 'critique_v2.md');
  assert.deepEqual(noEvidence.open, ['Shape and proportion']);
  const na = parseCritique(critique(['pass', 'pass', 'n/a', 'pass', 'pass', 'n/a']), 'critique_v2.md');
  assert.deepEqual(na.open, ['Materials']);
});

test('blind: a brief with three numbers yields three check lines, and the lint names a missing one', () => {
  const brief = { schema: 'x', objects: [{ id: 'tumbler', size_m: { z: 0.2, x: 0.085 }, tol: 0.05 }], output: { width: 2048 } };
  const { lines, red } = blindLines(brief, { 'objects.tumbler.size_m.z': 0.21, 'objects.tumbler.size_m.x': 0.2 });
  assert.equal(lines.filter((l) => l.startsWith('check ')).length, 3);
  assert.deepEqual(red, ['objects.tumbler.size_m.x']);
  assert.ok(lines.includes('Materials: unverified: blind'));
  assert.deepEqual(lintReview(brief, lines.join('\n')), []);
  assert.deepEqual(lintReview(brief, lines.slice(1).join('\n')), ['objects.tumbler.size_m.z']);
});

test('brief: a hero without size or needs_scale and a relation to an undeclared id fail; a sized brief passes', async () => {
  const { briefProblems } = await import('../plugins/3dscenes/skills/3d-director/scripts/brief.mjs');
  const ok = { schema: '3dscenes.brief.v1', goal: 'g', output: { kind: 'still' }, engine: 'blender', objects: [{ id: 'tumbler', role: 'hero', size_m: { z: 0.2 }, seen: ['rolled rim', 'seam', 'foot ring'] }, { id: 'desk', role: 'support' }], relations: [{ rel: 'on', ids: ['tumbler', 'desk'] }] };
  assert.deepEqual(briefProblems(ok), []);
  assert.deepEqual(briefProblems({ ...ok, objects: [{ id: 'tumbler', role: 'hero', needs_scale: true, invented: true }, ok.objects[1]] }), []);
  const bad = briefProblems({ ...ok, engine: 'unity', objects: [{ id: 'lamp', role: 'hero', invented: true }], relations: [{ rel: 'on', ids: ['lamp', 'desk'] }] });
  assert.deepEqual(bad, ['engine must be one of blender, three, solid', 'hero lamp has no size_m and no needs_scale', 'relations[0]: desk is not a brief object']);
});

test('brief: a Blender picture of a real thing needs three details seen on photos of it; web pages, solids and invented things do not', async () => {
  const { briefProblems } = await import('../plugins/3dscenes/skills/3d-director/scripts/brief.mjs');
  const brief = (hero, more = {}) => ({ schema: '3dscenes.brief.v1', goal: 'g', output: { kind: 'still' }, engine: 'blender', objects: [{ id: 'pot', role: 'hero', size_m: { z: 0.17 }, ...hero }], ...more });
  assert.match(briefProblems(brief({})).join(), /hero pot has 0 details in seen; look at photos of the real thing and list at least 3/u);
  assert.match(briefProblems(brief({ seen: ['steel hinge bracket', '  '] })).join(), /has 1 details/u);
  assert.match(briefProblems(brief({}, { output: { kind: 'clip' } })).join(), /details in seen/u);
  assert.deepEqual(briefProblems(brief({ seen: ['hinge bracket', 'spout lip', 'fluted knob'] })), []);
  assert.deepEqual(briefProblems(brief({ invented: true })), []);
  assert.deepEqual(briefProblems(brief({}, { output: { kind: 'web' }, engine: 'three' })), []);
  assert.deepEqual(briefProblems(brief({}, { engine: 'solid' })), []);
});
