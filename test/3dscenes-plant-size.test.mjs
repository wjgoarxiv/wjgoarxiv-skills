import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSvg } from '../plugins/3dscenes/skills/3d-plant/scripts/from-svg.mjs';
import { assumptionsMarkdown, benchLedger, readInfo, shellFor, sizePlant } from '../plugins/3dscenes/skills/3d-plant/scripts/size.mjs';
import { flange, nps, supportSpan, valveLength } from '../plugins/3dscenes/skills/3d-plant/data/standards.mjs';

const { graph } = readSvg(readFileSync('plugins/3dscenes/skills/3d-plant/examples/dosing-skid/pid-dosing-skid.svg', 'utf8'));

test('standards: published dimensions come back exactly, and sizes outside the tables are refused', () => {
  assert.equal(nps(2).od, 60.3);
  assert.equal(nps(2).wall[40], 3.91);
  assert.equal(nps(1).wall[80], 4.55);
  assert.equal(flange(2, 150).od, 152.4);
  assert.equal(flange(2, 150).bolts, 4);
  assert.equal(flange(4, 150).bolts, 8);
  assert.equal(valveLength('gate', 2), 178);
  assert.equal(valveLength('globe', 4), 292);
  assert.equal(supportSpan(2), 3.0);
  assert.throws(() => nps(7), /not a standard pipe size/u);
  assert.throws(() => flange(0.125, 150), RangeError);
});

test('size: equipment info on the drawing becomes numbers', () => {
  assert.deepEqual(readInfo(['2.5 m3, HDPE', 'Atmospheric']), { volume_m3: 2.5, pressure_barg: 0, material: 'HDPE' });
  const pump = readInfo(['0-40 L/h at 6 barg', 'Duty']);
  assert.equal(pump.flow_m3h, 0.04);
  assert.equal(pump.pressure_barg, 6);
  assert.equal(readInfo(['1 L, PVC-U, graduated']).volume_m3, 0.001);
});

test('size: every part of the dosing skid gets dimensions, the tank keeps its 2.5 m3, and every guess is in the ledger', () => {
  const { sized, assumptions } = sizePlant(graph);
  const tank = sized.equipment.find((e) => e.tag === 'TK-101');
  const v = Math.PI / 4 * (tank.size.D_mm / 1000) ** 2 * (tank.size.H_mm / 1000);
  assert.ok(Math.abs(v - 2.5) / 2.5 < 0.01, `tank volume ${v.toFixed(3)} m3`);
  assert.equal(tank.size.material, 'HDPE');
  const suction = sized.lines.find((l) => l.number === '1"-NAOCL-102-P1');
  assert.deepEqual([suction.size.od_mm, suction.size.wall_mm, suction.size.material], [33.4, 4.55, 'PVC-U']);
  const header = sized.lines.find((l) => l.number === '1/2"-NAOCL-103-P2');
  assert.equal(header.size.od_mm, 21.3);
  for (const e of sized.equipment) assert.ok(e.size && (e.size.D_mm || e.size.L_mm), `${e.tag} sized`);
  for (const l of sized.lines.filter((l) => !l.kind.startsWith('signal'))) assert.ok(l.size?.od_mm, `${l.id} sized`);
  for (const i of sized.inline) assert.ok(i.size?.face_to_face_mm > 0, `${i.tag ?? i.id} sized`);
  const ball = sized.inline.find((i) => sized.lines.find((l) => l.number === '1"-NAOCL-102-P1').items[0] === i.id);
  assert.equal(ball.size.face_to_face_mm, 127);
  assert.ok(assumptions.some((a) => a.ref === suction.id && /PVC-U/u.test(a.value)), 'the line material guess is logged');
  assert.ok(assumptions.some((a) => a.ref === 'P-101A' && a.what === 'footprint'));
  const md = assumptionsMarkdown(sized, assumptions);
  assert.match(md, /^# Assumptions for Sodium hypochlorite dosing skid/u);
  assert.equal((md.match(/^\| (?!Item|---)/gmu) ?? []).length, assumptions.length);
});

test('size: every example P&ID and PFD sizes, small-bore lines with threaded ends', () => {
  for (const name of ['dosing-skid', 'hydrate-view-cell', 'co2-compression', 'distillation-pfd', 'filtration-skid', 'gas-mixing-manifold', 'hydrate-gc', 'reactor-feed-train']) {
    const g = JSON.parse(readFileSync(`plugins/3dscenes/skills/3d-plant/examples/${name}/plant.json`, 'utf8'));
    const { sized, assumptions } = sizePlant(g);
    for (const i of sized.inline) assert.ok(i.size, `${name} ${i.tag ?? i.id}`);
    for (const i of sized.inline.filter((i) => i.size.ends === 'threaded')) assert.ok(assumptions.some((a) => a.ref === (i.tag ?? i.id) && a.value === 'threaded NPT'));
  }
});

test('size: a line with a non-standard size is refused, not guessed', () => {
  const g = structuredClone(graph);
  g.lines.find((l) => l.size_in).size_in = 7;
  assert.throws(() => sizePlant(g), /NPS 7 is not a standard pipe size/u);
});

const example = (name) => JSON.parse(readFileSync(`plugins/3dscenes/skills/3d-plant/examples/${name}/plant.json`, 'utf8'));
const sizeOf = (r, tag) => r.sized.equipment.find((e) => e.tag === tag).size;

test('size: a diameter, a height, an area and a power printed on the drawing decide the size, and the ledger never says they are missing', () => {
  const d = sizePlant(example('distillation-pfd'));
  assert.deepEqual([sizeOf(d, 'C-101').D_mm, sizeOf(d, 'C-101').H_mm], [1800, 24000]);
  const drum = sizeOf(d, 'D-101');
  assert.ok(Math.abs(Math.PI / 4 * drum.D_mm ** 2 * drum.L_mm * 1e-9 - 8) < 0.05, 'the drum holds its 8 m3 at the length it is built with');
  assert.equal(sizeOf(d, 'E-102').material, 'CS', 'CS shell, SS316 tubes: the shell is what is seen');
  for (const [tag, area] of [['E-101', 35], ['E-102', 120], ['E-103', 95]]) {
    const x = shellFor(area), s = sizeOf(d, tag);
    assert.equal(s.D_mm, x.D_mm);
    assert.ok(x.tubes * Math.PI * 0.01905 * x.tube_mm / 1000 >= area, `${tag} carries its area`);
    assert.ok(s.L_mm / s.D_mm >= 6 && s.L_mm / s.D_mm <= 13, `${tag} ${s.L_mm / s.D_mm}`);
  }
  assert.ok(sizeOf(d, 'E-102').D_mm > sizeOf(d, 'E-101').D_mm);
  assert.ok(sizeOf(d, 'P-101A').L_mm > 900, 'an 11 kW pump is larger than the smallest frame');
  const c = sizePlant(example('co2-compression'));
  assert.ok(sizeOf(c, 'K-101').L_mm >= 2000, 'a 450 kW compressor');
  assert.ok(sizeOf(c, 'M-101').L_mm >= 1500, 'its motor takes the power of the machine it drives');
  for (const [r, tags] of [[d, ['C-101', 'E-101', 'E-102', 'E-103', 'P-101A', 'P-102A', 'D-101']], [c, ['E-101', 'E-102', 'K-101', 'K-102', 'M-101']]]) {
    for (const a of r.assumptions.filter((x) => tags.includes(x.ref) && x.what !== 'material')) assert.doesNotMatch(a.rule, /no (volume|size|duty|area|power|diameter) on the drawing/u, `${a.ref} ${a.what}`);
  }
});

test('size: a bore, a cartridge length and a cylinder volume are read too', () => {
  assert.equal(sizeOf(sizePlant(example('adsorption-rig')), 'C-101').id_mm, 26);
  const f = sizeOf(sizePlant(example('filtration-skid')), 'F-101A');
  assert.ok(f.H_mm > 1016, 'a 40 in cartridge fits inside');
  assert.ok(Math.abs(Math.PI / 4 * f.D_mm ** 2 * f.H_mm * 1e-6 - 100) < 1, 'and the vessel still holds 100 L');
  const small = sizeOf(sizePlant(example('gas-mixing-manifold')), 'GC-101'), big = sizeOf(sizePlant(example('hydrate-view-cell')), 'GC-101');
  assert.ok(small.D_mm < big.D_mm && small.H_mm < big.H_mm, '10 L against 40 L');
  assert.equal(readInfo(['0.3 L, SS316', '20 MPa']).pressure_barg, 200);
});

test('size: on a bench the ledger names the bench parts and tubes that are built, not the plant rules', () => {
  const { sized, assumptions } = sizePlant(example('gas-mixing-manifold'));
  const parts = { equipment: { [sized.equipment.find((e) => e.tag === 'AN-101').id]: { maker: 'lab.analyser', box: [-150, -215, 0, 150, 234, 190] } }, inline: {}, lines: { L2: { tube: 0.25 } } };
  const md = benchLedger(assumptionsMarkdown(sized, assumptions), sized, parts);
  assert.match(md, /\| AN-101 \| size \| 300 x 449 x 190 mm \| the bench part lab\.analyser/u);
  assert.doesNotMatch(md, /AN-101 \| envelope/u);
  assert.match(md, /\| L2 \| size and material \| SS316 tube, 6\.35 x/u);
  assert.doesNotMatch(md, /\| L2 \| material and schedule/u);
});
