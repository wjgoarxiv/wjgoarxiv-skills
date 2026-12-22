// Part pictures on a P&ID (lit-schematic's pictures.mjs): the symbols go, everything a reader or a checker reads stays.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { deflateSync } from 'node:zlib';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { readSvg } from '../plugins/3dscenes/skills/3d-plant/scripts/from-svg.mjs';
import { inkGrid, pngRows } from '../plugins/figures/skills/lit-schematic/scripts/lib/png.mjs';

const kit = resolve('plugins/figures/skills/lit-schematic/scripts');
const S = await import(join(kit, 'lib/pid.mjs'));
const { createSheet } = await import(join(kit, 'lib/sheet.mjs'));
const work = mkdtempSync(join(tmpdir(), 'pictures-'));
after(() => rmSync(work, { recursive: true, force: true }));
const run = (script, ...args) => spawnSync(process.execPath, [join(kit, script), ...args], { encoding: 'utf8' });

// ------------------------------------------------------------------ fixtures

const CRC = Array.from({ length: 256 }, (_, k) => { let c = k; for (let i = 0; i < 8; i += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};
/** A solid RGBA picture. */
function png(w, h) {
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 4, 200).map((v, i) => (i % 4 === 3 ? 255 : v))]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.concat(Array(h).fill(row)))), chunk('IEND', Buffer.alloc(0))]);
}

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
const PARTS = {
  'TK-101': { px: [80, 120], mm: [1000, 1500], ports: { 'right@0.9': [1, 0.8] }, role: 'equipment', kind: 'vessel.tank' },
  'P-101': { px: [80, 48], mm: [800, 480], ports: { suction: [0, 0.5], discharge: [1, 0.25] }, role: 'equipment', kind: 'pump.centrifugal' },
  I1: { px: [60, 90], mm: [200, 300], ports: {}, role: 'inline', kind: 'valve.gate', axis: [0.5, 0.75] },
};
function folder(name, parts) {
  const dir = join(work, name);
  mkdirSync(dir, { recursive: true });
  for (const [id, p] of Object.entries(parts)) writeFileSync(join(dir, `${id}.png`), png(...p.px));
  writeFileSync(join(dir, 'parts.json'), JSON.stringify({ schema: 'lit.part-pictures.v1', parts: Object.fromEntries(Object.entries(parts).map(([id, p]) => [id, { file: `${id}.png`, ...p }])) }));
  return dir;
}
const file = (name, svg) => { const f = join(work, name); writeFileSync(f, svg); return f; };

// ------------------------------------------------------------------ tests

test('pictures.mjs: each part gets its picture, QA still passes and the plant read from the sheet is the same', () => {
  const svg = file('d.svg', drawing()), out = join(work, 'p.svg');
  const r = run('pictures.mjs', svg, '--parts', folder('all', PARTS), '--out', out);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /3 of 3 placed/u);
  assert.match(r.stdout, /symbols kept: terminal\.offpage/u);
  const pictured = readFileSync(out, 'utf8');
  assert.ok((pictured.match(/<image /gu) ?? []).length >= 3);
  const qa = run('qa.mjs', out);
  assert.match(qa.stdout, /QA PASS/u, qa.stdout);
  const strip = ({ graph }) => ({ equipment: graph.equipment.map((e) => [e.tag, e.kind, e.ports]), inline: graph.inline.map((e) => [e.kind, e.box]), lines: graph.lines.map((l) => [l.number, l.from, l.to, l.items, l.hose]) });
  assert.deepEqual(strip(readSvg(pictured)), strip(readSvg(readFileSync(svg, 'utf8'))));
});

test('pictures.mjs: a line that misses its port in the picture is a warning, and --sizes gives the place that fits', () => {
  const dir = folder('ports', PARTS);
  const r = run('pictures.mjs', file('off.svg', drawing(0.4)), '--parts', dir, '--out', join(work, 'off-p.svg'));
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout + r.stderr, /TK-101\.right@0\.9: the line meets the box .* away from the port/u);
  const s = run('pictures.mjs', join(work, 'off.svg'), '--parts', dir, '--sizes');
  assert.match(s.stdout, /TK-101 .*"right@0\.9": \["right", 0\.800\]/u);
});

test('pictures.mjs: a part with no picture keeps its symbol and is named; a wrong folder is a usage error', () => {
  const { I1, ...rest } = PARTS;
  const r = run('pictures.mjs', file('some.svg', drawing()), '--parts', folder('some', rest), '--out', join(work, 'some-p.svg'));
  assert.match(r.stdout, /symbols kept: .*valve\.gate/u);
  assert.equal(run('pictures.mjs', join(work, 'some.svg'), '--parts', work, '--out', join(work, 'x.svg')).status, 2);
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

test('png.mjs: pngRows gives every row and inkGrid still reads the ink from them', () => {
  const p = png(12, 8);
  assert.equal([...pngRows(p)].length, 8);
  assert.ok(inkGrid(p, 2, 2));
});
