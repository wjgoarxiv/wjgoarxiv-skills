import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EXIT, cadPython, runCad } from '../plugins/3dscenes/lib/cad/cad.mjs';
import { sizePlant } from '../plugins/3dscenes/skills/3d-plant/scripts/size.mjs';

const PLANT = 'plugins/3dscenes/skills/3d-plant';
const EXAMPLES = ['co2-compression', 'distillation-pfd', 'dosing-skid', 'filtration-skid', 'gas-mixing-manifold', 'hydrate-gc', 'hydrate-view-cell', 'reactor-feed-train'];
const graphs = EXAMPLES.map((n) => ({ name: n, graph: JSON.parse(readFileSync(`${PLANT}/examples/${n}/plant.json`, 'utf8')) }));

const real = existsSync(cadPython()) || process.env.THREEDSCENES_REAL === '1' ? {} : { skip: 'CAD kernel not installed (THREEDSCENES_REAL=1 installs it)' };

// Kinds that carry no hardware: signal lines and logic blocks.
const hardware = (k) => !k.startsWith('logic.') && !k.startsWith('lab.');
const usedKinds = () => {
  const s = new Set();
  for (const { graph } of graphs) for (const g of ['equipment', 'inline', 'instruments', 'terminals']) for (const n of graph[g] ?? []) if (hardware(n.kind)) s.add(n.kind);
  return [...s].sort();
};

test('parts: every process kind builds valid, with ports on its surface, STEP and glTF written, and every example item builds with its own ports', { ...real, timeout: 1800000 }, async () => {
  const out = mkdtempSync(join(tmpdir(), '3ds-parts-'));
  // size.mjs refuses a plant with a line outside the flange table (a 3/8 in process line); those plants are covered by
  // their kinds through the catalogue, and the ones that size are built item by item with their own ports.
  const sizedFiles = [];
  for (const { name, graph } of graphs) {
    try {
      const f = join(out, `${name}.json`);
      writeFileSync(f, JSON.stringify(sizePlant(graph).sized));
      sizedFiles.push(f);
    } catch (e) {
      if (!(e instanceof RangeError)) throw e;
    }
  }
  assert.ok(sizedFiles.length >= 4, `only ${sizedFiles.length} example plants size`);
  const r = await runCad(`${PLANT}/parts/jobs/check_parts.py`, [join(out, 'parts'), '--sized', ...sizedFiles], { timeoutS: 1500 });
  assert.equal(r.code, EXIT.ok, `${JSON.stringify(r.result?.failures?.slice(0, 5))} ${r.stderr.slice(-800)}`);
  assert.deepEqual(r.result.failures, []);
  const have = new Set(r.result.kinds);
  for (const k of usedKinds()) assert.ok(have.has(k), `no maker built for ${k}`);
  for (const k of ['valve.gate.piston', 'valve.threeway', 'valve.angle', 'valve.safety', 'relief.rupture', 'flow.rotameter', 'line.reducer-eccentric', 'exchanger.plate', 'exchanger.aircooler', 'vessel.tank', 'gas.cylinder']) {
    assert.ok(have.has(k), `${k} missing from the parts library`);
  }
  const files = readdirSync(join(out, 'parts'));
  assert.ok(files.filter((f) => f.endsWith('.step')).length >= 60, 'one STEP per part');
  assert.ok(files.includes('parts.glb') && files.includes('layout.json'));
  const step = readFileSync(join(out, 'parts', 'vessel.vertical.step'), 'utf8').slice(0, 1500);
  assert.match(step, /AP242|ap242|AUTOMOTIVE_DESIGN/u);
});
