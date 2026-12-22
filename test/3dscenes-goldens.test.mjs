import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findBlender, runJob } from '../plugins/3dscenes/lib/scene-run.mjs';
import { readFrame } from '../plugins/3dscenes/lib/checks/pixels.mjs';
import { findChrome, PINS } from '../plugins/3dscenes/lib/web/deps.mjs';
import { capture } from '../plugins/3dscenes/lib/web/capture.mjs';

const G = new URL('./fixtures/3dscenes/goldens/', import.meta.url).pathname;
const tmp = () => mkdtempSync(join(tmpdir(), '3dscenes-golden-'));
const blender = findBlender();
const chrome = findChrome();
const browserOff = process.env.THREEDSCENES_SKIP_BROWSER ? 'THREEDSCENES_SKIP_BROWSER is set' : chrome ? false : 'no Chrome or Chromium found';

/** Mean absolute difference (0-1) and the fraction of pixels off by more than 16/255. */
export function compare(a, b) {
  const fa = readFrame(a, { maxW: 0 });
  const fb = readFrame(b, { maxW: 0 });
  assert.deepEqual([fa.width, fa.height], [fb.width, fb.height], 'golden size changed');
  let sum = 0; let off = 0;
  for (let i = 0; i < fa.data.length; i += 3) {
    const d = Math.max(Math.abs(fa.data[i] - fb.data[i]), Math.abs(fa.data[i + 1] - fb.data[i + 1]), Math.abs(fa.data[i + 2] - fb.data[i + 2]));
    sum += d; if (d > 16) off += 1;
  }
  const n = fa.data.length / 3;
  return { mean: sum / n / 255, off: off / n };
}
const SAME = ({ mean, off }) => mean < 0.01 && off < 0.005;

/** Compares with the baseline for this key, or writes it when UPDATE_GOLDENS=1 with a reason. Returns false to skip. */
function judgeGolden(t, shot, key) {
  const base = join(G, `${key}.png`);
  if (process.env.UPDATE_GOLDENS) {
    assert.ok(process.env.GOLDEN_REASON, 'UPDATE_GOLDENS needs GOLDEN_REASON');
    copyFileSync(shot, base);
    appendFileSync(join(G, 'REBASELINE.md'), `- ${new Date().toISOString().slice(0, 10)} ${key}: ${process.env.GOLDEN_REASON}\n`);
    return true;
  }
  if (!existsSync(base)) { t.skip(`golden: no baseline for ${key}; make one with UPDATE_GOLDENS=1 GOLDEN_REASON=...`); return false; }
  const c = compare(shot, base);
  assert.ok(SAME(c), `golden: ${key} differs, mean ${c.mean.toFixed(4)}, ${(c.off * 100).toFixed(2)} % pixels off`);
  return true;
}

test('golden: Blender Workbench fixture matches its baseline, and turning the light breaks the match', { skip: blender ? false : 'Blender not found (set THREEDSCENES_BLENDER)', timeout: 300000 }, async (t) => {
  const root = tmp();
  const run = async (light) => {
    const r = await runJob({ job: join(G, 'golden_scene.py'), in: 'none', out: root, slug: 'golden', requirePass: true, args: JSON.stringify({ light_deg: light }) }, { blender: blender.path, log: () => {} });
    assert.equal(r.code, 0);
    return join(r.runDir, 'golden.png');
  };
  const shot = await run(0);
  const ver = spawnSync(blender.path, ['--version'], { encoding: 'utf8' }).stdout.match(/Blender (\d+\.\d+)/u)[1];
  if (!judgeGolden(t, shot, `blender-workbench.blender-${ver}.cpu`)) return;
  assert.equal(SAME(compare(await run(120), shot)), false, 'a turned light must not match');
});

test('golden: three.js fixture matches its baseline, and a brighter light breaks the match', { skip: browserOff, timeout: 300000 }, async (t) => {
  const d = tmp();
  const shot = async (light, name) => {
    const r = await capture({ pageDir: join(G, '../web/golden'), out: join(d, name), query: `light=${light}`, size: [320, 200], log: () => {} });
    return { file: r.shots[0], backend: r.state.backend };
  };
  const a = await shot(3, 'a.png');
  if (!judgeGolden(t, a.file, `three-golden.three-${PINS.three}.${a.backend}`)) return;
  const b = await shot(8, 'b.png');
  assert.equal(SAME(compare(b.file, a.file)), false, 'a brighter light must not match');
});
