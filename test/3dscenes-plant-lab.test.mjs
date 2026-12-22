import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXIT, cadPython, runCad } from '../plugins/3dscenes/lib/cad/cad.mjs';
import { TUBE } from '../plugins/3dscenes/skills/3d-plant/data/standards.mjs';

const JOB = new URL('../plugins/3dscenes/skills/3d-plant/parts/jobs/check_lab.py', import.meta.url).pathname;
// Runs for real when the kernel is installed (or THREEDSCENES_REAL=1 asks for the install); skips with the reason otherwise.
const real = existsSync(cadPython()) || process.env.THREEDSCENES_REAL === '1' ? {} : { skip: 'CAD kernel not installed (THREEDSCENES_REAL=1 installs it)' };

const WANT = ['lab.view-cell', 'lab.jacketed-glass-reactor', 'lab.stand', 'lab.clamp', 'lab.tube-run', 'lab.compression-fitting', 'lab.needle-valve',
  'lab.ball-valve-mini', 'lab.mfc', 'lab.pressure-transducer', 'lab.thermocouple', 'lab.circulating-bath', 'lab.chiller', 'lab.daq',
  'lab.gas-cylinder-2stage', 'lab.syringe-pump', 'lab.bench', 'lab.fume-hood'];

test('plant lab parts: every kind builds valid, every port sits on a face, the STEP and glTF grid are written', { ...real, timeout: 900000 }, async () => {
  const out = mkdtempSync(join(tmpdir(), '3ds-lab-'));
  const r = await runCad(JOB, [out]);
  assert.equal(r.code, EXIT.ok, `${r.stderr.slice(-800)}\n${JSON.stringify(r.result?.failures)}`);
  assert.deepEqual(r.result.failures, []);
  for (const k of WANT) assert.ok(r.result.kinds.includes(k), `${k} is not registered`);
  for (const k of r.result.kinds) {
    const d = r.result.details[k];
    assert.ok(d.ports >= 1 && d.port_worst_mm < 0.5, `${k}: ports ${d.ports}, worst ${d.port_worst_mm} mm`);
    assert.ok(existsSync(join(out, `${k}.step`)), `${k}.step missing`);
    assert.match(readFileSync(join(out, `${k}.step`), 'utf8').slice(0, 3000), /FILE_SCHEMA/u);
  }
  assert.equal(readFileSync(r.result.grid).subarray(0, 4).toString(), 'glTF');
  assert.ok(statSync(r.result.grid).size > 1e6);
  const manifest = JSON.parse(readFileSync(join(out, 'lab-grid.manifest.json'), 'utf8'));
  assert.equal(manifest.items.length, r.result.kinds.length);
});

test('plant lab parts: a bend radius below the table minimum is refused with a ValueError that names it; the table matches standards.mjs', { ...real, timeout: 900000 }, async () => {
  const out = mkdtempSync(join(tmpdir(), '3ds-lab-tube-'));
  const r = await runCad(JOB, [out, '--only', 'lab.tube-run', '--no-grid']);
  assert.equal(r.code, EXIT.ok, `${r.stderr.slice(-800)}\n${JSON.stringify(r.result?.failures)}`);
  for (const [key, t] of Object.entries(TUBE)) {
    assert.deepEqual(r.result.tube_table[key], { od: t.od, wall: t.wall, minBend: t.minBend }, `tube ${key} drifted from standards.mjs`);
    assert.match(r.result.tube_refusals[key], new RegExp(`minimum bend radius ${t.minBend} mm`, 'u'));
  }
});

test('plant lab parts: the lab examples\' kinds all map to a lab kind or are listed as unmapped on purpose', { ...real, timeout: 900000 }, async () => {
  const out = mkdtempSync(join(tmpdir(), '3ds-lab-map-'));
  const r = await runCad(JOB, [out, '--only', 'lab.tube-run', '--no-grid']);
  assert.equal(r.code, EXIT.ok, JSON.stringify(r.result?.failures));
  const m = r.result.example_kinds_mapped;
  assert.equal(m['gas.cylinder'], 'lab.gas-cylinder-2stage');
  assert.equal(m['vessel.jacketed'], 'lab.view-cell');
  assert.equal(m['flow.mfc'], 'lab.mfc');
  assert.equal(m['pump.positive'], 'lab.syringe-pump');
  assert.equal(m['valve.needle'], 'lab.needle-valve');
});

test('plant lab parts: a planted open shape and a stray port are rejected with exit 5 and named', { ...real, timeout: 900000 }, async () => {
  const out = mkdtempSync(join(tmpdir(), '3ds-lab-bad-'));
  const r = await runCad(JOB, [out, '--plant-fault', '--only', 'lab.fault', '--no-grid']);
  assert.equal(r.code, EXIT.rejected, r.stderr.slice(-800));
  assert.ok(r.result.failures.some((f) => /lab\.fault: no volume/u.test(f)), JSON.stringify(r.result.failures));
  assert.ok(r.result.failures.some((f) => /lab\.fault: port x: .*from a face/u.test(f)), JSON.stringify(r.result.failures));
});
