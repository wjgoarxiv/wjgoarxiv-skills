// Semantic checks in the figures plugin: what a drawing means, beyond where its lines sit.
// lit-schematic: LOOP.FINAL, LOOP.SPARE, NOZZLE.PAIRS, FLOW.PANELS.
// lit-diagram-drawer: SEQUENCE_UNANSWERED and the boundary-label clearance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('../plugins/figures/skills/', import.meta.url).pathname;
const schematic = join(root, 'lit-schematic');
const drawer = join(root, 'lit-diagram-drawer');
const { check } = await import(join(schematic, 'scripts/lib/qa-core.mjs'));
const S = await import(join(schematic, 'scripts/lib/pid.mjs'));
const { createSheet } = await import(join(schematic, 'scripts/lib/sheet.mjs'));
const { createFigure } = await import(join(schematic, 'scripts/lib/figure.mjs'));
const { createIsoView } = await import(join(schematic, 'scripts/lib/iso.mjs'));
const { visualQuality } = await import(join(drawer, 'scripts/visual-quality.mjs'));

const codes = (svg) => check(svg).findings.filter((f) => f.level === 'FAIL').map((f) => f.code);

function pumpSheet({ both }) {
  const sheet = createSheet({ size: 'A3', title: 'Loop test', number: 'T-1', rev: 'A', date: '2026-12-15', project: 'Test', owner: 'test', drawn: 'T' });
  const pumpA = sheet.add(S.pump({ x: 100, y: 100, type: 'metering', tag: 'P-11A' }));
  const pumpB = sheet.add(S.pump({ x: 100, y: 160, type: 'metering', tag: 'P-11B' }));
  const fic = sheet.add(S.instrument({ x: 180, y: 130, tag: 'FIC-1', location: 'dcs' }));
  sheet.signal({ from: fic.port('bottom'), to: pumpB.port('signal') });
  if (both) sheet.signal({ from: fic.port('left'), to: pumpA.port('signal'), via: [[103, 130]] });
  return sheet.render({ desc: 'loop test' });
}

test('LOOP.SPARE fails a controller that drives only one pump of a duty/standby pair', () => {
  assert.ok(codes(pumpSheet({ both: false })).includes('LOOP.SPARE'));
  assert.ok(!codes(pumpSheet({ both: true })).includes('LOOP.SPARE'));
});

test('LOOP.FINAL fails a controller whose output reaches nothing', () => {
  const sheet = createSheet({ size: 'A3', title: 'Loop test', number: 'T-2', rev: 'A', date: '2026-12-15', project: 'Test', owner: 'test', drawn: 'T' });
  const ft = sheet.add(S.instrument({ x: 120, y: 100, tag: 'FT-2' }));
  const fic = sheet.add(S.instrument({ x: 120, y: 140, tag: 'FIC-2', location: 'dcs' }));
  sheet.signal({ from: ft.port('bottom'), to: fic.port('top') });
  assert.ok(codes(sheet.render({ desc: 'no final element' })).includes('LOOP.FINAL'));
});

function cutaway({ outlet }) {
  const v = createIsoView({ azimuth: 40, elevation: 24 });
  const body = v.lathe({ name: 'drum', origin: [0, 0, 0], axis: 'z', profile: [[0, 0], [0, 20], [60, 20], [60, 0]], tone: 'stainless' });
  v.pipe({ name: 'water inlet', points: [[0, 0, 64], [0, 0, 74], [30, 0, 74]], r: 2, tone: 'stainless' });
  if (outlet) v.pipe({ name: 'water outlet', points: [[0, 0, -4], [0, 0, -14], [30, 0, -14]], r: 2, tone: 'stainless' });
  v.callout({ part: body, text: 'Drum' });
  const fig = createFigure({ width: 120, height: 80, mode: 'iso', title: 'Nozzle test', desc: 'nozzle test' });
  fig.panel(null, [0, 0, 120, 80]).iso(v);
  return fig.render();
}

test('NOZZLE.PAIRS fails a fluid that goes in and never leaves', () => {
  assert.ok(codes(cutaway({ outlet: false })).includes('NOZZLE.PAIRS'));
  assert.ok(!codes(cutaway({ outlet: true })).includes('NOZZLE.PAIRS'));
});

function twoPanels({ upflowInB }) {
  const fig = createFigure({ width: 'double', height: 70, title: 'Flow test', desc: 'flow test' });
  const a = fig.panel('a', [0, 0, 88, 70]);
  const c = a.canvas({ box: [0, 7, 88, 66] });
  const col = c.add(S.vessel({ x: 44, y: 36, w: 9, h: 30, name: 'Column' }));
  const src = c.add(S.vent({ x: 20, y: 12, text: 'Feed' }));
  const sink = c.add(S.vent({ x: 70, y: 60, text: 'Out' }));
  c.stream({ from: src.port('in'), to: col.port('top'), role: 'gas' });
  c.stream({ from: col.port('bottom'), to: sink.port('in'), role: 'gas' });
  fig.key(['gas'], [4, 66]);
  const b = fig.panel('b', [92, 0, 86, 70]);
  const v = createIsoView({ azimuth: 40, elevation: 24 });
  const tube = v.lathe({ name: 'column', origin: [0, 0, 0], axis: 'z', profile: [[0, 0], [0, 10], [100, 10], [100, 0]], tone: 'glass' });
  const top = [[0, 0, 104], [0, 0, 112], [24, 0, 112]];
  const bottom = [[0, 0, -4], [0, 0, -12], [24, 0, -12]];
  v.pipe({ name: 'column inlet', points: upflowInB ? bottom : top, r: 2, tone: 'stainless' });
  v.pipe({ name: 'column outlet', points: upflowInB ? top : bottom, r: 2, tone: 'stainless' });
  v.callout({ part: tube, text: 'Column' });
  b.iso(v);
  return fig.render();
}

test('FLOW.PANELS fails a unit fed from the top in one panel and from the bottom in another', () => {
  assert.ok(codes(twoPanels({ upflowInB: true })).includes('FLOW.PANELS'));
  assert.ok(!codes(twoPanels({ upflowInB: false })).includes('FLOW.PANELS'));
});

test('the three lit-schematic examples pass QA, the semantic checks included', () => {
  const out = mkdtempSync(join(tmpdir(), 'schematic-examples-'));
  try {
    for (const [dir, file, script] of [
      ['pid-dosing-skid', 'pid-dosing-skid.svg', 'build.mjs'],
      ['journal-adsorption-rig', 'journal-adsorption-rig.svg', 'build.mjs'],
      ['iso-heat-exchanger', 'iso-heat-exchanger.svg', 'build.mjs'],
    ]) {
      execFileSync(process.execPath, [join(schematic, 'examples', dir, script), out], { stdio: 'pipe' });
      const result = check(readFileSync(join(out, file), 'utf8'));
      assert.equal(result.verdict, 'PASS', `${dir}: ${result.findings.map((f) => `${f.code} ${f.message}`).join('; ')}`);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

const example = (name) => readFileSync(join(drawer, 'examples', name, 'after.html'), 'utf8');

test('SEQUENCE_UNANSWERED fails a request with no reply, and data-async exempts it', () => {
  const html = example('04-oauth-sequence');
  assert.ok(!visualQuality(html).issues.some((i) => i.startsWith('SEQUENCE_UNANSWERED')));
  const lastReply = /<path d="M540 548 H190"[^>]*\/><text[^>]*>session cookie<\/text>/;
  assert.match(html, lastReply);
  const cut = html.replace(lastReply, '');
  assert.ok(visualQuality(cut).issues.some((i) => i.startsWith('SEQUENCE_UNANSWERED Browser->Application')));
  const async = cut.replace('data-label="callback + code"', 'data-label="callback + code" data-async="true"');
  assert.ok(!visualQuality(async).issues.some((i) => i.startsWith('SEQUENCE_UNANSWERED')));
});

test('a label sitting on a boundary stroke fails OUTLINE_TEXT_COLLISION', () => {
  const html = example('01-service-architecture');
  assert.ok(!visualQuality(html).issues.some((i) => i.startsWith('OUTLINE_TEXT_COLLISION')));
  const onStroke = html.replace('<text x="172" y="322"', '<text x="190" y="322"');
  assert.notEqual(onStroke, html);
  assert.ok(visualQuality(onStroke).issues.some((i) => i.startsWith('OUTLINE_TEXT_COLLISION HTTPS')));
});
