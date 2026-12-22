import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { main, readSvg } from '../plugins/3dscenes/skills/3d-plant/scripts/from-svg.mjs';
import { parseLineNumber, validate } from '../plugins/3dscenes/skills/3d-plant/scripts/lib/graph.mjs';

// The worked example's drawing, made by lit-schematic's own dosing-skid example and kept beside the skill.
const SVG = readFileSync('plugins/3dscenes/skills/3d-plant/examples/dosing-skid/pid-dosing-skid.svg', 'utf8');
const dir = mkdtempSync(join(tmpdir(), '3ds-graph-'));
const quiet = (fn) => {
  const [log, err] = [console.log, console.error];
  const out = [];
  console.log = console.error = (...a) => out.push(a.join(' '));
  try { return { code: fn(), out: out.join('\n') }; } finally { [console.log, console.error] = [log, err]; }
};

const kindsOf = (g, l) => l.items.map((id) => g.inline.find((i) => i.id === id).kind);
const byNumber = (g, n) => g.lines.find((l) => l.number === n);

test('plant graph: line numbers give size, fluid, sequence and class', () => {
  assert.deepEqual(parseLineNumber('1"-NAOCL-102-P1'), { number: '1"-NAOCL-102-P1', size_in: 1, fluid: 'NAOCL', seq: '102', class: 'P1' });
  assert.equal(parseLineNumber('1/2"-NAOCL-103-P2').size_in, 0.5);
  assert.equal(parseLineNumber('1 1/2"-CW-201-A1A').size_in, 1.5);
  assert.deepEqual(parseLineNumber('TO DRAIN'), { number: 'TO DRAIN' });
});

test('plant graph: the dosing skid P&ID reads in full, every symbol and line kept and every end resolved', () => {
  const { graph: g, problems } = readSvg(SVG);
  assert.deepEqual(problems, []);
  const syms = (SVG.match(/<g [^>]*data-sym="/gu) ?? []).length;
  assert.equal(g.equipment.length + g.inline.length + g.instruments.length + g.terminals.length, syms, 'every symbol is in the graph');
  assert.equal(g.lines.length, new Set([...SVG.matchAll(/data-line-id="([^"]+)"/gu)].map((m) => m[1])).size, 'every line is in the graph');
  assert.deepEqual(g.equipment.map((e) => e.tag).sort(), ['P-101A', 'P-101B', 'TK-101', 'V-102']);
  const tank = g.equipment.find((e) => e.tag === 'TK-101');
  assert.equal(tank.name, 'Hypochlorite tank');
  assert.ok(tank.info.includes('2.5 m3, HDPE'));
  assert.equal(g.source.title, 'Sodium hypochlorite dosing skid');
});

test('plant graph: lines run port to port with their inline items in flow order', () => {
  const { graph: g } = readSvg(SVG);
  const suction = byNumber(g, '1"-NAOCL-102-P1');
  assert.deepEqual([suction.from, suction.to].map((e) => `${e.ref}:${e.port}`), ['TK-101:right@0.9', 'P-101A:suction']);
  assert.deepEqual(kindsOf(g, suction), ['valve.ball', 'valve.ball', 'line.filter']);
  assert.equal(suction.size_in, 1);
  const branch = byNumber(g, '1"-NAOCL-104-P1');
  assert.equal(branch.from.ref, `tap:${suction.id}`);
  assert.equal(`${branch.to.ref}:${branch.to.port}`, 'P-101B:suction');
  assert.deepEqual(kindsOf(g, branch), ['valve.ball', 'line.filter']);
  const header = byNumber(g, '1/2"-NAOCL-103-P2');
  assert.equal(`${header.from.ref}:${header.from.port}`, 'P-101B:discharge');
  assert.ok(g.terminals.some((t) => t.id === header.to.ref && t.kind === 'terminal.offpage'));
  assert.deepEqual(kindsOf(g, header), ['valve.check', 'valve.ball', 'flow.coriolis', 'valve.backpressure']);
  const dischargeA = byNumber(g, '1/2"-NAOCL-105-P2');
  assert.equal(`${dischargeA.from.ref}:${dischargeA.from.port}`, 'P-101A:discharge');
  assert.equal(dischargeA.to.ref, `tap:${header.id}`);
  const relief = byNumber(g, '1/2"-NAOCL-106-P2');
  assert.equal(`${relief.from.ref}:${relief.from.port}`, 'PSV-101:outlet');
  assert.equal(`${relief.to.ref}:${relief.to.port}`, 'TK-101:right@0.1');
  assert.equal(g.lines.filter((l) => l.kind === 'signal-electric').length, 4);
  assert.ok(g.lines.some((l) => l.kind === 'signal-electric' && l.to.ref === 'P-101A' && l.to.port === 'signal'));
});

test('plant graph: a drawing with a missing valve, or with no kit data, is refused with exit 2 and the reason', () => {
  const broken = SVG.replace(/<g data-sym="valve\.check"[\s\S]*?<\/g>/u, '');
  const r = readSvg(broken);
  assert.ok(r.problems.some((p) => /holds no inline symbol/u.test(p)), r.problems.join('\n'));
  const f = join(dir, 'broken.svg');
  writeFileSync(f, broken);
  assert.equal(quiet(() => main([f])).code, 2);
  const plain = join(dir, 'plain.svg');
  writeFileSync(plain, '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10"/></svg>');
  const p = quiet(() => main([plain]));
  assert.equal(p.code, 2);
  assert.match(p.out, /carries no lit-schematic data/u);
});

test('plant graph: the validator names unknown refs, missing ports and duplicate tags', () => {
  const { graph } = readSvg(SVG);
  const g = structuredClone(graph);
  g.lines[0].to = { ref: 'X-999', port: 'a' };
  g.equipment[1].tag = g.equipment[0].tag;
  const out = validate(g).join('\n');
  assert.match(out, /unknown ref X-999/u);
  assert.match(out, /used by/u);
});
