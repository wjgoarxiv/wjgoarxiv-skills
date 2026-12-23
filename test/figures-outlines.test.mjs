// Part outlines on a P&ID (lit-schematic's outlines.mjs): the symbols go, everything a reader or a checker reads stays, and the
// sheet is black line work with no picture in it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { readSvg } from '../plugins/3dscenes/skills/3d-plant/scripts/from-svg.mjs';

const kit = resolve('plugins/figures/skills/lit-schematic/scripts');
const S = await import(join(kit, 'lib/pid.mjs'));
const { createSheet } = await import(join(kit, 'lib/sheet.mjs'));
const { check } = await import(join(kit, 'lib/qa-core.mjs'));
const { outlineDrawing, readParts, sizes } = await import(join(kit, 'outlines.mjs'));
const work = mkdtempSync(join(tmpdir(), 'outlines-'));
after(() => rmSync(work, { recursive: true, force: true }));

// ------------------------------------------------------------------ fixtures

/** A tank feeding a pump through a gate valve, the pump running to a hose. */
function drawing(tankPort = 0.8) {
  const sheet = createSheet({ size: 'A3', title: 'Water transfer', number: 'PID-1', rev: 'A', date: '2026-12-23' });
  const tank = sheet.add(S.unit({ kind: 'vessel.tank', x: 70, y: 130, w: 40, h: 60, tag: 'TK-101', name: 'Tank', ports: { 'right@0.9': ['right', tankPort] } }));
  const pump = sheet.add(S.unit({ kind: 'pump.centrifugal', x: 190, y: 170, w: 40, h: 24, tag: 'P-101', name: 'Pump', ports: { suction: ['left', 0.5], discharge: ['right', 0.25] } }));
  const feed = sheet.pipe({ from: tank.port('right@0.9'), to: pump.port('suction'), via: [[150, tank.port('right@0.9').y], [150, 170]], kind: 'process-major', number: '2"-W-101-A1' });
  sheet.inline(feed, S.valve, { type: 'gate', at: [120, tank.port('right@0.9').y] });
  const out = sheet.add(S.offPage({ x: 290, y: 164, text: 'TO USER' }));
  sheet.pipe({ from: pump.port('discharge'), to: out.port('in'), kind: 'utility', number: '1"-W-102-A1', hose: true });
  return sheet.render({ desc: 'A tank, a gate valve, a pump and a hose.' });
}
/** A plain rectangle w x h real mm, with the inner lines given. */
const box = (w, h, more, inner = []) => {
  const ring = [[0, 0], [w, 0], [w, h], [0, h]];
  return { view: 'front', mm: [w, h], silhouette: [ring], outer: [[...ring, ring[0]]], inner, ports: {}, ...more };
};
const PARTS = {
  // the tank's inner lines: one long, the same again 1 mm beside it (0.04 mm on the sheet) and one too short to see
  'TK-101': box(1000, 1500, { ports: { 'right@0.9': [1, 0.8] }, role: 'equipment', kind: 'vessel.tank' }, [[[0, 300], [1000, 300]], [[0, 301], [990, 301]], [[500, 900], [505, 900]]]),
  'P-101': box(800, 480, { ports: { suction: [0, 0.5], discharge: [1, 0.25] }, role: 'equipment', kind: 'pump.centrifugal' }),
  I1: box(200, 300, { role: 'inline', kind: 'valve.gate', axis: [0.5, 0.75] }),
};
function folder(name, parts, schema = 'lit.part-outlines.v1') {
  const dir = join(work, name);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'outlines.json'), JSON.stringify({ schema, parts }));
  return dir;
}
const placed = (name, parts = PARTS, svg = drawing()) => outlineDrawing(svg, readParts(folder(name, parts)));
const groupOf = (svg, id) => svg.split(`data-outline-of="${id}"`)[1].split('</g>')[0];

// ------------------------------------------------------------------ tests

test('outlines.mjs: each part gets its outline, QA passes and the plant read from the sheet is the same', () => {
  const r = placed('all');
  assert.equal(r.placed, 3);
  assert.deepEqual(r.warnings, []);
  assert.deepEqual(r.without.map((s) => s.kind), ['terminal.offpage']);
  const qa = check(r.svg).findings.filter((f) => f.level === 'FAIL');
  assert.deepEqual(qa, []);
  const strip = ({ graph }) => ({ equipment: graph.equipment.map((e) => [e.tag, e.kind, e.ports]), inline: graph.inline.map((e) => [e.kind, e.box]), lines: graph.lines.map((l) => [l.number, l.from, l.to, l.items, l.hose]) });
  assert.deepEqual(strip(readSvg(r.svg)), strip(readSvg(drawing())));
});

test('outlines.mjs: the sheet holds no picture and no shading, and the parts and hoses are black and white', () => {
  const { svg } = placed('black');
  for (const word of ['<image', 'data:image/png', 'Gradient', '<use']) assert.ok(!svg.slice(svg.indexOf('data-outlines=')).includes(word), word);
  const art = svg.slice(svg.indexOf('data-outlines='));
  assert.deepEqual([...new Set(art.match(/#[0-9a-f]{3,6}\b/giu))].sort(), ['#000000', '#ffffff']);
  assert.match(art, /data-hose-of=/u);
});

test('outlines.mjs: two line weights in a part; lines too short or too close to another to be read are left out', () => {
  const tank = groupOf(placed('weights').svg, 'TK-101');
  assert.deepEqual([...new Set([...tank.matchAll(/stroke-width="([\d.]+)"/gu)].map((m) => m[1]))].sort(), ['0.18', '0.35']);
  const inner = /stroke-width="0\.18" d="([^"]+)"/u.exec(tank)[1];
  assert.equal(inner.match(/M/gu).length, 1, inner);
});

test('outlines.mjs: a line that misses its port is a warning, and sizes gives the place that fits', () => {
  const parts = readParts(folder('ports', PARTS));
  const svg = drawing(0.4);
  assert.ok(outlineDrawing(svg, parts).warnings.some((w) => /TK-101\.right@0\.9: the line meets the box .* away from the port/u.test(w)));
  assert.ok(sizes(svg, parts).some((s) => /TK-101 .*"right@0\.9": \["right", 0\.800\]/u.test(s)));
});

test('outlines.mjs: a part with no outline keeps its symbol and is named; another schema is refused', () => {
  const { I1, ...rest } = PARTS;
  assert.ok(placed('some', rest).without.some((s) => s.kind === 'valve.gate'));
  assert.throws(() => readParts(folder('old', PARTS, 'lit.part-pictures.v1')), /schema must be lit\.part-outlines\.v1/u);
});

test('SKILL.md: the reader picks symbols or outlines, once, with a rule for skipping and for runs with nobody to ask', () => {
  const skill = readFileSync(join(kit, '..', 'SKILL.md'), 'utf8');
  const question = skill.split('\n').find((l) => l.includes('`Style`'));
  assert.ok(question, 'the Style question');
  assert.match(question, /Real shapes, line projection \(Recommended\)/u);
  assert.match(question, /ISA symbols/u);
  assert.match(skill, /Skip a question when the prompt already names its answer/u);
  assert.match(skill, /pick the Recommended option of each question/u);
});

test('a hose is marked on the drawing and read into the plant graph; a pipe is not', () => {
  const { graph } = readSvg(drawing());
  assert.deepEqual(graph.lines.map((l) => [l.number, l.hose === true]), [['2"-W-101-A1', false], ['1"-W-102-A1', true]]);
});

test('a symbol of several boxes is read with its first box, four numbers', () => {
  for (const name of ['co2-compression', 'dosing-skid', 'hydrate-gc', 'reactor-feed-train']) {
    const dir = `plugins/3dscenes/skills/3d-plant/examples/${name}`;
    const graph = JSON.parse(readFileSync(`${dir}/plant.json`, 'utf8'));
    for (const e of [...graph.equipment, ...graph.inline, ...graph.instruments]) assert.ok(e.box.length === 4 && e.box.every(Number.isFinite), `${name} ${e.id}: ${e.box}`);
    assert.deepEqual(readSvg(readFileSync(`${dir}/${graph.source.file}`, 'utf8'), { file: graph.source.file }).graph, graph, `${name}: plant.json is what from-svg reads`);
  }
});
