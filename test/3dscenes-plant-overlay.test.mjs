import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readSvg } from '../plugins/3dscenes/skills/3d-plant/scripts/from-svg.mjs';
import { overlaySvg } from '../plugins/3dscenes/skills/3d-plant/scripts/overlay.mjs';
import { connections, score } from '../plugins/3dscenes/skills/3d-plant/scripts/lib/compare.mjs';

const SVG = readFileSync('plugins/3dscenes/skills/3d-plant/examples/dosing-skid/pid-dosing-skid.svg', 'utf8');
const { graph } = readSvg(SVG);

test('compare: the true graph scores 1.0 against itself; a read that drops a valve and a line loses exactly those', () => {
  const self = score(graph, graph);
  for (const k of ['tags', 'connections', 'inline']) assert.deepEqual([self[k].recall, self[k].precision], [1, 1], k);
  const read = structuredClone(graph);
  const dropped = read.lines.find((l) => l.number === '1/2"-NAOCL-106-P2');
  read.lines = read.lines.filter((l) => l !== dropped);
  read.instruments = read.instruments.filter((n) => n.tag !== 'PI-102');
  const s = score(read, graph);
  assert.deepEqual(s.tags.missing, ['PI-102']);
  // The dropped relief line, and the pressure gauge's connection, whose instrument is no longer read.
  assert.deepEqual(s.connections.missing.sort(), ['PI-102 — tap(1/2"-NAOCL-103-P2)', 'PSV-101 — TK-101']);
  assert.ok(s.connections.recall < 1);
  assert.ok(connections(graph).has('P-101A — TK-101'));
});

test('overlay: the confirmation sheet carries the drawing, a box per tagged item, every process line and uncertain items in red', () => {
  const g = structuredClone(graph);
  g.lines[2].confidence = 0.4;
  const out = overlaySvg(g, Buffer.from(SVG), 'image/svg+xml');
  assert.match(out, /^<svg [^>]*viewBox="/u);
  assert.match(out, /href="data:image\/svg\+xml;base64,/u);
  for (const t of ['TK-101', 'P-101A', 'P-101B', 'V-102', 'PSV-101']) assert.ok(out.includes(`>${t}</text>`), t);
  assert.equal((out.match(/<path d="M/gu) ?? []).length, g.lines.filter((l) => l.path?.length).length);
  assert.match(out, /stroke="#d00"[^>]*stroke-dasharray/u);
  assert.match(out, /Read from the drawing: confirm or correct/u);
  assert.ok(out.includes('P-101A:discharge'));
});
