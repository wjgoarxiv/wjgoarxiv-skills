// Whole examples through route.mjs with the real kernel: what holds the pipes up, and nozzles that take the size of their lines.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { cadPython } from '../plugins/3dscenes/lib/cad/cad.mjs';
import { readSvg } from '../plugins/3dscenes/skills/3d-plant/scripts/from-svg.mjs';
import { sizePlant } from '../plugins/3dscenes/skills/3d-plant/scripts/size.mjs';

const PLANT = new URL('../plugins/3dscenes/skills/3d-plant/', import.meta.url).pathname;
// Runs for real when the kernel is installed (or THREEDSCENES_REAL=1 asks for the install); skips with the reason otherwise.
const real = existsSync(cadPython()) || process.env.THREEDSCENES_REAL === '1' ? {} : { skip: 'CAD kernel not installed (THREEDSCENES_REAL=1 installs it)' };
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));

async function built(name, ...flags) {
  const ex = join(PLANT, 'examples', name), dir = mkdtempSync(join(tmpdir(), '3ds-route-'));
  const g = sizePlant(readSvg(readFileSync(join(ex, readdirSync(ex).find((f) => f.endsWith('.svg'))), 'utf8')).graph).sized;
  writeFileSync(join(dir, 'sized.json'), JSON.stringify(g));
  await promisify(execFile)(process.execPath, [join(PLANT, 'scripts/route.mjs'), join(dir, 'sized.json'), ...flags, '--out', join(dir, 'asm')], { maxBuffer: 1e8 })
    .catch((e) => assert.fail(`${name} exits ${e.code}: ${e.stderr.slice(-600)}`));
  const [asm, parts, plan] = ['assembly', 'parts', 'plan'].map((f) => json(join(dir, 'asm', `${f}.json`)));
  for (const l of g.lines) if (l.kind.startsWith('process')) assert.ok(asm.lines[l.id], `${name}: ${l.id} is routed`);
  assert.deepEqual(asm.clash.clashes, [], `${name}: no clashes`);
  return { g, asm, parts, plan };
}

/** Every pipe that ends on an exchanger, tower or drum meets a nozzle of its own size; a pump keeps the nozzles of its frame. */
function nozzlesFollowLines({ g, asm, parts }) {
  let seen = 0;
  for (const l of g.lines) for (const end of [l.from, l.to]) {
    const eq = g.equipment.find((e) => e.id === end.ref), spec = asm.lines[l.id]?.spec;
    if (!eq || spec?.form !== 'pipe' || eq.kind.startsWith('pump')) continue;
    assert.ok(Math.abs(parts.equipment[eq.id].ports[end.port].od - spec.od) < 0.5, `${l.id} (${spec.od} mm) on ${eq.tag} ${end.port} (${parts.equipment[eq.id].ports[end.port].od} mm)`);
    seen++;
  }
  assert.ok(seen >= 8, `${seen} nozzles compared`);
}

describe('whole examples', { concurrency: true, timeout: 900000 }, () => {
  test('distillation: brackets on the tower hold the upright pipes within the span, and nozzles take the size of their lines', { ...real }, async () => {
    const run = await built('distillation-pfd');
    nozzlesFollowLines(run);
    const tower = run.g.equipment.find((e) => e.tag === 'C-101');
    for (const id of ['L3', 'L11']) { // the overhead line down, the reflux line up
      const at = run.asm.lines[id].supports.filter((s) => s.tower === tower.id).map((s) => s.s);
      assert.ok(at.length >= 4, `${id}: ${at.length} brackets`);
      at.slice(1).forEach((s, i) => assert.ok(s - at[i] <= run.asm.lines[id].span_mm + 1, `${id}: ${s - at[i]} mm between brackets`));
    }
  });

  test('compression: a line whose nozzle another line boxed in still gets there', { ...real }, async () => nozzlesFollowLines(await built('co2-compression')));

  test('bench: tube off the bench stands on slim posts beside it, clear of the cylinders', { ...real }, async () => {
    const { plan } = await built('gas-mixing-manifold', '--lab');
    const posts = plan.pieces.filter((p) => p.type === 'support');
    assert.ok(posts.length >= 4, `${posts.length} posts`);
    assert.ok(posts.every((p) => p.light && Math.hypot(p.post[0] - p.at[0], p.post[1] - p.at[1]) <= 361));
  });
});
