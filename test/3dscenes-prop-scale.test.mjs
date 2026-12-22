// Library props against known real-world sizes (3d-review prop_scale.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { checkPropScale, rowFor } from '../plugins/3dscenes/skills/3d-review/scripts/prop_scale.mjs';

const mesh = (name, w, d, h, extra = {}) => ({ name, type: 'MESH', hidden: false, parent: null, bounds: { min: [0, 0, 0], max: [w, d, h] }, ...extra });
const lines = (rows) => rows.map((r) => r.line).join('\n');

test('prop scale: a stump scaled ten times too big fails with a factor, a stump at its real size passes', () => {
  const big = checkPropScale({ objects: [mesh('stump', 10, 10, 4)] });
  assert.equal(big[0].status, 'fail', lines(big));
  assert.match(big[0].line, /^props: fail stump height 4 m, expected 0\.2-0\.8 m/u);
  assert.ok(big[0].factor < 0.2, `factor ${big[0].factor}`);
  const ok = checkPropScale({ objects: [mesh('tree_stump_01', 1.4, 1.6, 0.57)] });
  assert.equal(ok[0].status, 'pass', lines(ok));
});

test('prop scale: a mesh inside an empty is judged as one prop, the most specific name wins, unknown objects are not passed', () => {
  const report = { objects: [
    { name: 'Sketchfab_model', type: 'EMPTY', hidden: false, parent: null, bounds: null },
    mesh('tumbler_body', 0.07, 0.07, 0.22, { parent: 'Sketchfab_model' }),
    mesh('tumbler_lid', 0.07, 0.07, 0.03, { parent: 'Sketchfab_model', bounds: { min: [0, 0, 0.22], max: [0.07, 0.07, 0.25] } }),
    mesh('ground', 6, 6, 0.05),
  ] };
  const rows = checkPropScale(report);
  const tumbler = rows.find((r) => /tumbler/u.test(r.line) && r.status !== 'unknown');
  assert.equal(tumbler.status, 'pass', lines(rows));
  assert.match(tumbler.line, /height 0\.25 m/u);
  assert.ok(rows.some((r) => r.status === 'unknown' && /ground/u.test(r.line)), lines(rows));
  assert.equal(rowFor('tree_stump_01').names[0], 'stump', 'stump beats tree');
});

test('prop scale: one fern of five that is 6x its siblings is flagged as a family outlier even inside the table range', () => {
  const ferns = ['fern', 'fern.001', 'fern.002', 'fern.003'].map((n) => mesh(n, 0.5, 0.5, 0.4));
  const rows = checkPropScale({ objects: [...ferns, mesh('fern.004', 3, 3, 1.1)] }, { table: [] });
  const bad = rows.filter((r) => r.status === 'fail');
  assert.equal(bad.length, 1, lines(rows));
  assert.match(bad[0].line, /fern\.004 is 6x the median of its 5 fern copies/u);
});

test('prop scale: the CLI exits 5 on a fail, 0 on a pass, and --table adds a row', () => {
  const d = mkdtempSync(join(tmpdir(), 'props-'));
  const run = (report, ...more) => {
    writeFileSync(join(d, 'r.json'), JSON.stringify({ objects: report }));
    return spawnSync('node', [resolve('plugins/3dscenes/skills/3d-review/scripts/prop_scale.mjs'), '--report', join(d, 'r.json'), ...more], { encoding: 'utf8' });
  };
  assert.equal(run([mesh('stump', 10, 10, 4)]).status, 5);
  assert.equal(run([mesh('stump', 0.6, 0.6, 0.4)]).status, 0);
  writeFileSync(join(d, 't.json'), JSON.stringify({ props: [{ names: ['gnome'], height_m: [0.1, 0.5], longest_m: [0.1, 0.5] }] }));
  const r = run([mesh('gnome', 1, 1, 1.4)], '--table', join(d, 't.json'));
  assert.equal(r.status, 5, r.stdout);
  assert.match(r.stdout, /props: fail gnome/u);
});

test('native size: the union of the position bounds is read in Blender axes; a file without bounds is refused', async () => {
  const { nativeSize } = await import('../plugins/3dscenes/skills/3d-assets/scripts/native_size.mjs');
  const gltf = { meshes: [{ primitives: [{ attributes: { POSITION: 0 } }, { attributes: { POSITION: 1 } }] }],
    accessors: [{ min: [-0.5, 0, -0.8], max: [0.5, 0.4, 0.8] }, { min: [0, 0, 0], max: [0.2, 0.57, 0.2] }] };
  assert.deepEqual(nativeSize(gltf), { width: 1, depth: 1.6, height: 0.57 });
  assert.equal(nativeSize({ meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }], accessors: [{}] }), null);
});
