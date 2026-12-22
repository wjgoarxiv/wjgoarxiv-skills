import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXIT, cadPython, runCad } from '../plugins/3dscenes/lib/cad/cad.mjs';
import { readSvg } from '../plugins/3dscenes/skills/3d-plant/scripts/from-svg.mjs';
import { sizePlant } from '../plugins/3dscenes/skills/3d-plant/scripts/size.mjs';
import { layoutPlant } from '../plugins/3dscenes/skills/3d-plant/scripts/layout.mjs';
import { planOf, routePlant } from '../plugins/3dscenes/skills/3d-plant/scripts/route.mjs';
import { endJoinsOf } from '../plugins/3dscenes/skills/3d-plant/scripts/lib/plan.mjs';
import { findRoute } from '../plugins/3dscenes/skills/3d-plant/scripts/lib/router.mjs';
import { ASSEMBLE, probeParts } from '../plugins/3dscenes/skills/3d-plant/scripts/lib/probe.mjs';

const EX = 'plugins/3dscenes/skills/3d-plant/examples';
// Runs for real when the kernel is installed (or THREEDSCENES_REAL=1 asks for the install); skips with the reason otherwise.
const real = existsSync(cadPython()) || process.env.THREEDSCENES_REAL === '1' ? {} : { skip: 'CAD kernel not installed (THREEDSCENES_REAL=1 installs it)' };

const sizedOf = (dir, file) => sizePlant(readSvg(readFileSync(`${EX}/${dir}/${file}`, 'utf8')).graph).sized;
const sub = (a, b) => a.map((v, i) => v - b[i]);

let dosing; // { g, dir, parts, layout, w, plan, build, assembly }
before(async () => {
  if (real.skip) return;
  const g = sizedOf('dosing-skid', 'pid-dosing-skid.svg');
  const dir = mkdtempSync(join(tmpdir(), '3ds-assemble-'));
  const sizedPath = join(dir, 'sized.json');
  writeFileSync(sizedPath, JSON.stringify(g));
  const parts = await probeParts(sizedPath, join(dir, 'parts.json'));
  const layout = layoutPlant(g, parts);
  const w = routePlant(g, parts, layout);
  const plan = planOf(w);
  for (const [name, doc] of [['layout', layout], ['plan', plan]]) writeFileSync(join(dir, `${name}.json`), JSON.stringify(doc));
  const build = await runCad(ASSEMBLE, ['build', sizedPath, join(dir, 'parts.json'), join(dir, 'layout.json'), join(dir, 'plan.json'), dir], { timeoutS: 900 });
  dosing = { g, dir, sizedPath, parts, layout, plan, build, assembly: build.code === EXIT.ok || build.code === EXIT.rejected ? JSON.parse(readFileSync(join(dir, 'assembly.json'), 'utf8')) : null };
}, { timeout: 1200000 });

/** The routing rules every assembled plant meets: orthogonal legs, an elbow per turn, items in the drawing's order, spans, handwheels. */
function checkRules(run, { minLines = 1, handwheels = false } = {}) {
  const { g, plan, assembly } = run;
  const pipeLines = Object.values(plan.lines);
  assert.ok(pipeLines.length >= minLines, `${pipeLines.length} routed lines`);
  for (const ln of pipeLines) {
    const pts = ln.points;
    for (let i = 0; i + 1 < pts.length; i++) {
      const d = sub(pts[i + 1], pts[i]).filter((v) => Math.abs(v) > 0.6).length;
      assert.equal(d, 1, `${ln.id} segment ${i} is not along one axis`);
    }
    const elbows = plan.pieces.filter((p) => p.line === ln.id && p.type === 'elbow').length;
    assert.equal(elbows, pts.length - 2, `${ln.id}: an elbow at each of its ${pts.length - 2} turns`);
    // tubing bends at or above the table minimum
    if (ln.spec.form === 'tube') for (const p of plan.pieces.filter((q) => q.line === ln.id && q.type === 'elbow')) assert.ok(p.R >= ln.spec.minBend - 0.01, `${ln.id} bends at ${p.R} below ${ln.spec.minBend}`);
    // inline items in the order plant.json lists them
    const src = g.lines.find((l) => l.id === ln.id);
    const want = (src.items ?? []).filter((id) => id !== src.from.ref && id !== src.to.ref);
    const got = ln.elements.filter((e) => e.kind === 'item').map((e) => e.id);
    assert.deepEqual(got, want, `${ln.id} item order`);
    // taps stand on the parent line between the same two items
    for (const t of ln.elements.filter((e) => e.kind === 'tee')) assert.ok(plan.lines[t.child], `tap ${t.child} is a routed line`);
    // supports at no more than the span, unless the line says it found no place
    if (!ln.findings.some((f) => f.rule === 'span')) {
      const marks = [0, ...ln.supports.map((s) => s.s).sort((a, b) => a - b), ln.length_mm];
      for (let i = 0; i + 1 < marks.length; i++) assert.ok(marks[i + 1] - marks[i] <= ln.span_mm + 1, `${ln.id}: ${marks[i + 1] - marks[i]} mm between supports, span ${ln.span_mm}`);
    }
    // handwheels between 0.9 and 1.5 m above the floor, except where the line reports it cannot
    for (const e of ln.elements.filter((q) => q.handwheel_mm != null)) {
      const ok = e.handwheel_mm >= 900 && e.handwheel_mm <= 1500;
      assert.ok(ok || ln.findings.some((f) => f.rule === 'handwheel' && f.item === e.id), `${ln.id} ${e.id} handwheel at ${e.handwheel_mm} mm`);
    }
  }
  if (handwheels) assert.ok(pipeLines.some((l) => l.elements.some((e) => e.handwheel_mm != null)), 'some valve has a handwheel to check');
  // the assembly records every finding the plan made, so nothing is hidden
  for (const ln of pipeLines) assert.deepEqual(assembly.lines[ln.id].findings, ln.findings);
  // every pipe piece joins at least one neighbour, so no pipe floats
  for (const p of assembly.pieces.filter((q) => q.role !== 'support')) assert.ok((assembly.joins[p.id] ?? []).length >= 1, `${p.id} is joined`);
}

test('assembly: the dosing skid builds as one STEP (AP242) and a glTF with zero clashes between parts that are not connected', { ...real, timeout: 900000 }, () => {
  assert.equal(dosing.build.code, EXIT.ok, `${dosing.build.stderr.slice(-800)}\n${JSON.stringify(dosing.build.result?.clashes)}`);
  assert.deepEqual(dosing.build.result.clashes, []);
  assert.deepEqual(dosing.build.result.clash_stats.boolean_failures, []);
  assert.ok(dosing.build.result.clash_stats.booleans > 0, 'the boolean check ran on the pairs whose boxes overlap');
  const step = readFileSync(join(dosing.dir, 'assembly.step'), 'utf8');
  assert.match(step.slice(0, 2000), /AP242|ap242/u);
  assert.equal(readFileSync(join(dosing.dir, 'assembly.glb')).subarray(0, 4).toString(), 'glTF');
  const a = dosing.assembly;
  assert.equal(a.step_schema, 'AP242DIS');
  for (const s of a.solids) assert.ok(s.owner && s.part && s.role && s.box.length === 6, `solid record complete: ${JSON.stringify(s)}`);
  for (const tag of ['TK-101', 'V-102', 'P-101A', 'P-101B', 'PSV-101', 'FE-101']) assert.ok(a.solids.some((s) => s.owner === tag), `${tag} is in the assembly`);
  for (const l of dosing.plan.lines ? Object.keys(dosing.plan.lines) : []) assert.ok(a.solids.some((s) => s.owner === l), `line ${l} has solids`);
  assert.ok(a.pieces.some((p) => p.role === 'support'));
  assert.match(dosing.plan.note, /not a hydraulic design/u);
});

test('layout: flow runs left to right, the pumps sit beside the tank, the duty and standby pump stand side by side with 1 m between', { ...real }, () => {
  const at = Object.fromEntries(dosing.layout.equipment.map((e) => [e.tag, e]));
  assert.ok(at['TK-101'].at[0] < at['P-101A'].at[0] && at['TK-101'].at[0] < at['P-101B'].at[0]);
  assert.equal(at['P-101A'].at[0], at['P-101B'].at[0]);
  const gap = Math.abs(at['P-101A'].footprint[1] - at['P-101B'].footprint[3]);
  assert.ok(gap >= 1000 - 1 || Math.abs(at['P-101A'].footprint[3] - at['P-101B'].footprint[1]) >= 1000 - 1, `pump clearance ${gap}`);
  assert.equal(dosing.layout.frame.kind, 'skid');
  for (const e of dosing.layout.equipment) assert.ok(e.rules.length > 0, `${e.tag} records the rule it was placed by`);
});

test('routing rules: orthogonal legs, an elbow at every turn, inline items in the drawing order, supports within the span, handwheels at 0.9 to 1.5 m', { ...real }, () => {
  checkRules(dosing, { minLines: 12, handwheels: true });
});

test('routing: a port boxed in by a wall exits 5 and names the line and the part that blocks it', { ...real, timeout: 900000 }, () => {
  const { g, parts, layout } = dosing;
  const f = layout.frame.extents;
  // a full-height wall across the whole frame between the left terminal and the tank
  const wall = { id: 'wall-W1', box: [f[0] + 200, f[1] - 500, -200, f[0] + 260, f[3] + 500, 30000] };
  const boxed = { ...layout, obstacles: [wall] };
  assert.throws(() => routePlant(g, parts, boxed), (e) => e.code === 5 && /line L1\b/u.test(e.message) && /wall-W1/u.test(e.message), 'exits 5 naming L1 and the wall');
});

/** Sizes, probes, lays out, routes and builds one example; returns what the checks read. */
async function assemble(dir, file, lab) {
  const g = sizedOf(dir, file);
  const out = mkdtempSync(join(tmpdir(), `3ds-${dir}-`));
  const sizedPath = join(out, 'sized.json');
  writeFileSync(sizedPath, JSON.stringify(g));
  const parts = await probeParts(sizedPath, join(out, 'parts.json'), { lab });
  const layout = layoutPlant(g, parts, { lab });
  const plan = planOf(routePlant(g, parts, layout));
  // the same drawing routed again gives the same pipework
  const again = planOf(routePlant(g, parts, layoutPlant(g, parts, { lab })));
  assert.deepEqual(again, plan, `${dir}: two runs route identically`);
  writeFileSync(join(out, 'layout.json'), JSON.stringify(layout));
  writeFileSync(join(out, 'plan.json'), JSON.stringify(plan));
  const build = await runCad(ASSEMBLE, ['build', sizedPath, join(out, 'parts.json'), join(out, 'layout.json'), join(out, 'plan.json'), out, ...(lab ? ['--lab'] : [])], { timeoutS: 900 });
  assert.equal(build.code, EXIT.ok, `${dir}: build exit ${build.code}: ${build.stderr.slice(-600)} ${JSON.stringify(build.result?.clashes?.slice(0, 3))}`);
  assert.deepEqual(build.result.clashes, [], `${dir}: no clashes`);
  assert.deepEqual(build.result.clash_stats.boolean_failures, []);
  assert.equal(readFileSync(join(out, 'assembly.glb')).subarray(0, 4).toString(), 'glTF');
  return { g, plan, layout, build, assembly: JSON.parse(readFileSync(join(out, 'assembly.json'), 'utf8')) };
}

for (const [dir, file, lab, minLines] of [['filtration-skid', 'pid-filtration-skid.svg', false, 8], ['co2-compression', 'pid-co2-compression.svg', false, 15], ['hydrate-view-cell', 'pid-hydrate-view-cell.svg', true, 8],
  ['reactor-feed-train', 'pid-reactor-feed-train.svg', false, 10], ['hydrate-gc', 'pid-hydrate-gc.svg', true, 10]]) {
  test(`assembly: ${dir} routes and builds with zero clashes, meets the routing rules and gives the same result twice`, { ...real, timeout: 1500000 }, async () => {
    if (lab && process.env.THREEDSCENES_LAB_ASSEMBLY === '0') return;
    const r = await assemble(dir, file, lab);
    checkRules(r, { minLines });
    assert.equal(r.layout.frame.kind, lab ? 'bench' : 'skid');
    if (lab) {
      // a floor-standing piece stands outside the bench, a bench piece on its top
      const f = r.layout.frame, bx0 = f.at[0] - f.length / 2, bx1 = f.at[0] + f.length / 2, by0 = f.at[1] - f.depth / 2, by1 = f.at[1] + f.depth / 2;
      for (const e of r.layout.equipment.filter((q) => /chiller|gas-cylinder|fume-hood/u.test(q.kind) || q.rules.some((x) => /floor beside/u.test(x)))) {
        const q = e.footprint;
        assert.ok(q[2] <= bx0 || q[0] >= bx1 || q[3] <= by0 || q[1] >= by1, `${e.tag} stands inside the bench footprint`);
      }
    }
  });
}

// A drawing with a motor on a compressor, laid out from hand-written part boxes: no CAD kernel needed.
const shaftPlant = (motorShaftZ) => {
  const g = {
    sheet: { w: 420, h: 297 }, inline: [], instruments: [], terminals: [],
    equipment: [{ id: 'K-101', tag: 'K-101', kind: 'compressor.reciprocating', box: [140, 110, 160, 130] }, { id: 'M-101', tag: 'M-101', kind: 'drive.motor', box: [146, 142, 154, 150] },
      { id: 'V-101', tag: 'V-101', kind: 'vessel.vertical', box: [40, 110, 60, 160] }],
    lines: [{ id: 'S1', kind: 'signal-mechanical', from: { ref: 'M-101', port: 'shaft' }, to: { ref: 'K-101', port: 'drive' } }],
  };
  const parts = { lab: false, equipment: {
    'K-101': { box: [-350, -200, 0, 350, 200, 460], ports: { drive: { at: [350, 0, 210], dir: [1, 0, 0], od: 40 } } },
    'M-101': { box: [-300, -260, 0, 300, 260, 730], ports: { shaft: { at: [-300, 0, motorShaftZ], dir: [-1, 0, 0], od: 50 } } },
    'V-101': { box: [-500, -500, 0, 500, 500, 2000], ports: {} },
  } };
  return { g, parts };
};

test('layout: a motor stands on the shaft line of the compressor the drawing joins it to; the lower machine is lifted', () => {
  for (const [z, lifted, by] of [[283, 'K-101', 73], [150, 'M-101', 60]]) {
    const { g, parts } = shaftPlant(z);
    const lay = layoutPlant(g, parts);
    const at = Object.fromEntries(lay.equipment.map((e) => [e.id, e.at]));
    const tip = (id, port) => at[id].map((v, i) => v + parts.equipment[id].ports[port].at[i]);
    const [k, m] = [tip('K-101', 'drive'), tip('M-101', 'shaft')];
    assert.ok(Math.abs(m[0] - k[0] - 4) < 1e-6 && Math.abs(m[1] - k[1]) < 1e-6 && Math.abs(m[2] - k[2]) < 1e-6, `tips ${k} and ${m}`);
    assert.deepEqual(lay.plinths.map((p) => [p.for, Math.round(p.height)]), [[lifted, by]]);
    assert.deepEqual(lay.couplings.map((c) => [c.id, c.machine, c.driver, c.od0, c.od1]), [['coupling-M-101', 'K-101', 'M-101', 40, 50]]);
    const foot = Object.fromEntries(lay.equipment.map((e) => [e.id, e.footprint]));
    assert.ok(foot['K-101'][0] - foot['V-101'][2] >= 999, 'the pair keeps the maintenance clearance to its neighbour');
    assert.ok(lay.frame.extents[2] >= foot['M-101'][2] + 399, 'the frame carries the motor too');
  }
  const { g, parts } = shaftPlant(283);
  g.lines = [];
  assert.deepEqual(layoutPlant(g, parts).couplings, [], 'no shaft line on the drawing, no coupling');
});

test('router: a valve keeps clear of a pipe above it by its height, and may run close over a pipe below it', () => {
  const valve = { kind: 'item', id: 'V', len: 200, gl: 60, gr: 60, half: 60, up: 460, down: 60, hand: null };
  const job = (z) => ({ start: { p: [0, 0, 500], d: [1, 0, 0], use: 0 }, goal: { type: 'port', p: [3000, 0, 500], d: [-1, 0, 0], use: 0 }, e: 76, w: 55, pr: 30, elems: [valve],
    obstacles: [{ id: 'other', owner: 'other', box: [600, -2000, z - 30, 2400, 2000, z + 30] }], region: [-500, -3000, 60, 3500, 3000, 3000] });
  const onLeg = (r) => { const i = r.legs.findIndex((l) => l.m === 1); return [r.points[i], r.points[i + 1]]; };
  const above = findRoute(job(800)); // 300 mm over the straight run: the pipe passes under it, the valve does not
  assert.ok(above.ok);
  const [a, b] = onLeg(above);
  const under = Math.min(a[0], b[0]) < 2400 && Math.max(a[0], b[0]) > 600 && Math.abs(a[1]) < 2000 && a[2] < 770;
  assert.ok(!under || 770 - a[2] >= 460, `the valve's leg runs from ${a} to ${b}, under the pipe at 800`);
  assert.deepEqual(findRoute(job(380)).points, [[0, 0, 500], [3000, 0, 500]], 'a pipe 90 mm below the run leaves the straight route open');
});

test('router: a free end on a region edge off the half-millimetre lattice is reached', () => {
  const r = findRoute({ start: { p: [0, 0, 500], d: [0, 0, 1], use: 0 }, goal: { type: 'free', arrive: [1, 0, 0], use: 0, minFinal: 40, fix: { x: 1000.25 } }, e: 76, w: 55, pr: 30, elems: [], obstacles: [], region: [-500, -500, 60, 1000.25, 500, 3000] });
  assert.ok(r.ok, r.reason);
  assert.equal(r.points.at(-1)[0], 1000.25);
});

test('layout: gas cylinders beside a bench stand clear of each other, also when the bench pushes one of them out', () => {
  const eq = (id, x, y) => ({ id, tag: id, kind: 'gas.cylinder', box: [x, y, x + 10, y + 40] });
  const cyl = { maker: 'lab.gas-cylinder-2stage', box: [-115, -115, 0, 254, 115, 1300], ports: { outlet: { at: [254, 0, 1205], dir: [1, 0, 0], od: 6.35 } }, solids: [] };
  const cell = { maker: 'lab.view-cell', box: [-110, -70, 0, 110, 70, 400], ports: { left: { at: [-110, 0, 200], dir: [-1, 0, 0], od: 6.35 } }, solids: [] };
  const g = { sheet: { w: 420, h: 297 }, equipment: [eq('G1', 30, 200), eq('G2', 60, 200), eq('G3', 90, 200), { id: 'R1', tag: 'R1', kind: 'vessel.jacketed', box: [240, 150, 260, 200] }], inline: [], instruments: [], terminals: [],
    lines: [{ id: 'L1', kind: 'process-minor', from: { ref: 'G3', port: 'outlet' }, to: { ref: 'R1', port: 'left' }, items: [] }] };
  const lay = layoutPlant(g, { lab: true, equipment: { G1: cyl, G2: cyl, G3: cyl, R1: cell }, inline: {}, instruments: {}, terminals: {} }, { lab: true });
  const f = lay.equipment.filter((e) => e.id.startsWith('G')).map((e) => e.footprint);
  const bench = [lay.frame.at[0] - lay.frame.length / 2, lay.frame.at[1] - lay.frame.depth / 2, lay.frame.at[0] + lay.frame.length / 2, lay.frame.at[1] + lay.frame.depth / 2];
  const all = [...f, bench];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const [a, b] = [all[i], all[j]], gap = Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3]);
    assert.ok(gap >= 149.9, `pieces ${i} and ${j} stand ${Math.round(gap)} mm apart`);
  }
});

test('lines that tap each other at one point are joined end to end; taps at two different points are not', () => {
  const L = (id, from, to) => ({ id, kind: 'process-minor', from, to, items: [] });
  const g = (at) => ({ lines: [L('L1', { ref: 'tap:L2', at: [208, 90] }, { ref: 'V', port: 'left' }), L('L2', { ref: 'G', port: 'outlet' }, { ref: 'tap:L1', at }), L('L4', { ref: 'H', port: 'outlet' }, { ref: 'tap:L1', at: [208, 130] })] });
  assert.deepEqual([...endJoinsOf(g([208, 90]))], [['L1', { mate: 'L2', first: true }], ['L2', { mate: 'L1', first: false }]]);
  assert.equal(endJoinsOf(g([208, 150])).size, 0);
});

test('router: a free end near its start is not reached by way of the ceiling', () => {
  // a relief valve's short line up from a nozzle: something fills the space right over the nozzle, and the next free height is a little above
  const r = findRoute({ start: { p: [0, 0, 1700], d: [0, 0, 1], use: 0 }, goal: { type: 'free', arrive: [1, 0, 0], use: 0, minFinal: 40, zmin: 1900 }, e: 36, w: 30, pr: 6, elems: [],
    obstacles: [{ id: 'x', owner: 'x', box: [600, -20, 1900, 700, 20, 2000] }], region: [-2000, -300, 32, 2000, 300, 3500] });
  assert.ok(r.ok, r.reason);
  assert.ok(Math.max(...r.points.map((p) => p[2])) < 2400, `the line climbs to ${Math.max(...r.points.map((p) => p[2]))}`);
});

test('router: a long way round in a narrow window gives way to a short way in a wider one', () => {
  // the first window sees the middle panel of a wall and its top; the ends of the wall, much nearer than its top, lie outside that window
  const r = findRoute({ start: { p: [0, 0, 1000], d: [0, 0, 1], use: 0 }, goal: { type: 'free', arrive: [1, 0, 0], use: 0, minFinal: 40, fix: { x: 6000 } }, e: 76, w: 55, pr: 30, elems: [],
    obstacles: [[-500, 500], [500, 1200], [-1200, -500]].map(([y0, y1], i) => ({ id: `wall${i}`, owner: `wall${i}`, box: [400, y0, 0, 500, y1, 4500] })), region: [-1000, -4000, 60, 6000, 4000, 5400] });
  assert.ok(r.ok, r.reason);
  assert.ok(Math.max(...r.points.map((p) => p[2])) < 2000, `over the wall: ${JSON.stringify(r.points)}`);
});

test('router: above the height a tower can carry a line only near that tower; a line crosses the plant low and climbs beside it', () => {
  const job = { start: { p: [10000, 0, 800], d: [0, 0, 1], use: 100 }, goal: { type: 'port', p: [1000, 0, 20000], d: [1, 0, 0], use: 100 }, e: 114, w: 60, elems: [], obstacles: [{ box: [-900, -900, 0, 900, 900, 24000], id: 'C-101', owner: 'C-101' }], region: [-3000, -3000, 0, 12000, 3000, 26000] };
  const crossing = (r) => Math.max(...r.points.slice(1).map((q, i) => (Math.abs(q[0] - r.points[i][0]) > 2000 ? q[2] : 0)));
  assert.ok(crossing(findRoute(job)) > 6000, 'without the rule it crosses in mid-air');
  const r = findRoute({ ...job, high: { z: 6000, near: [[-1900, -1900, 1900, 1900]] } });
  assert.ok(r.ok && crossing(r) <= 6000, JSON.stringify(r.points));
});

test('layout: a condenser stands above its drum, the reboiler beside its tower, and a piece lifted high stands on steel', () => {
  const g = sizedOf('distillation-pfd', 'pfd-distillation.svg');
  const port = (at, dir) => ({ at, dir, od: 88.9 });
  const parts = { lab: false, equipment: {}, inline: {}, instruments: {}, terminals: {} };
  for (const e of g.equipment) {
    const s = e.size, t = e.kind.split('.')[0];
    const W = s.D_mm ?? s.W_mm, L = s.L_mm ?? s.D_mm, H = t === 'exchanger' ? 1100 : s.H_mm ?? 2500, z = t === 'exchanger' ? 700 : 1500;
    const feet = t === 'exchanger' ? [-0.3 * L, 0.3 * L] : [0];
    const box = [-L / 2, -W / 2, 0, L / 2, W / 2, H];
    const ports = t === 'pump' ? { suction: port([-L / 2, 0, 240], [-1, 0, 0]), discharge: port([0, 0, 500], [0, 0, 1]) }
      : { left: port([-L / 2, 0, z], [-1, 0, 0]), top: port([0, 0, H], [0, 0, 1]), bottom: port([0, 0, 800], [0, 0, -1]), 'bottom@0.15': port([0, 0, 800], [0, 0, -1]), 'tube-in': port([-L / 2, 0, z], [-1, 0, 0]), 'tube-out': port([L / 2, 0, z], [1, 0, 0]), 'shell-out': port([0, 0, 330], [0, 0, -1]) };
    parts.equipment[e.id] = { box, ports, maker: e.kind, solids: feet.map((x) => ({ box: feet.length > 1 ? [x - 100, -W / 2, 0, x + 100, W / 2, 500] : box })) };
  }
  const lay = layoutPlant(g, parts), of = (tag) => lay.equipment.find((e) => e.tag === tag);
  const z = (tag, p) => of(tag).at[2] + parts.equipment[of(tag).id].ports[p].at[2];
  assert.ok(z('E-102', 'tube-out') - z('D-101', 'left') >= 500, 'the condensate runs down into the drum');
  assert.equal(of('E-103').column, of('C-101').column + 1);
  const under = lay.plinths.filter((q) => q.for === of('E-102').id);
  assert.equal(under.filter((q) => q.style === 'trestle').length, 2);
  assert.equal(under.filter((q) => q.style === 'tie').length, 4);
  assert.equal(of('C-101').at[1] - lay.equipment.find((e) => e.tag === 'E-101').at[1], 0, 'pieces that stand alone share one line through their axes');
});
