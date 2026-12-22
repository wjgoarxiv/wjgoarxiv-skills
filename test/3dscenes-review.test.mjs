import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findBlender, runJob } from '../plugins/3dscenes/lib/scene-run.mjs';
import { reviewSheets } from '../plugins/3dscenes/skills/3d-review/scripts/review_sheet.mjs';

const root = new URL('..', import.meta.url).pathname;
const P = join(root, 'plugins/3dscenes');
const quiet = () => {};
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
const blender = findBlender();
const real = { skip: blender ? false : 'Blender not found (set THREEDSCENES_BLENDER)', timeout: 600000 };

const ROWS = ['Shape and proportion', 'Completeness against the brief', 'Materials', 'Light and mood', 'Composition and camera', 'Motion', 'Technical warnings'];
const critique = (version, verdicts) => `# critique_v${version}\n\nScene: scene_v${version}.blend\n\n| Row | Verdict | Evidence |\n| --- | --- | --- |\n`
  + ROWS.map((r, i) => `| ${r} | ${verdicts[i] ?? 'pass'} | ${r === 'Motion' ? 'still' : `views/front.png; check line ${i}`} |`).join('\n') + '\n';

test('review: views leave the scene untouched, the sheet comes in three forms, and delivery binds to the render receipt', real, async () => {
  const d = mkdtempSync(join(tmpdir(), '3dscenes-review-'));
  writeFileSync(join(d, 'make.py'), `import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
s = bpy.context.scene; s.render.engine = "CYCLES"; s.render.resolution_x = s.render.resolution_y = 128
bpy.ops.mesh.primitive_plane_add(size=10)
bpy.ops.mesh.primitive_monkey_add(location=(0, 0, 1)); bpy.context.object.name = "hero"
bpy.ops.object.camera_add(location=(0, -5, 1.5), rotation=(1.35, 0, 0)); s.camera = bpy.context.object
bpy.ops.object.light_add(type="AREA", location=(2, -2, 3)); bpy.context.object.data.size = 1; bpy.context.object.data.energy = 300
`);
  await runJob({ job: join(d, 'make.py'), in: 'none', out: join(d, 'scene_v1.blend') }, { log: quiet });
  const before = sha(join(d, 'scene_v1.blend'));
  const v = await runJob({ job: join(P, 'skills/3d-review/scripts/views.py'), in: join(d, 'scene_v1.blend'), out: join(d, 'review'),
    args: JSON.stringify({ size: 128, samples: 4 }) }, { log: quiet });
  assert.equal(v.code, 0, JSON.stringify(v.receipt?.run));
  assert.equal(sha(join(d, 'scene_v1.blend')), before, 'review never writes the scene');
  const views = ['shot', 'front', 'three_quarter', 'side', 'top'].map((n) => join(v.runDir, 'views', `${n}.png`));
  assert.ok(views.every((f) => existsSync(f)), 'five views rendered');
  const s = reviewSheets(views, join(d, 'review.png'));
  assert.equal(s.code, 0, s.lines.join('\n'));
  assert.ok(['review.png', 'review_mirror.png', 'review_small.png'].every((f) => existsSync(join(d, f))));

  const final = await runJob({ job: join(P, 'skills/3d-lookdev/scripts/render.py'), in: join(d, 'scene_v1.blend'), out: d,
    args: JSON.stringify({ still: 'final.png', samples: 4 }) }, { log: quiet });
  assert.equal(final.code, 0);
  const deliver = (file) => spawnSync('node', [join(P, 'lib/checks/critique.mjs'), 'deliver', '--receipt', join(final.runDir, 'receipt.json'), '--critique', file], { encoding: 'utf8' });
  writeFileSync(join(d, 'critique_v1.md'), critique(1, ['pass', 'pass', 'fix']));
  const open = deliver(join(d, 'critique_v1.md'));
  assert.equal(open.status, 5);
  assert.match(open.stderr, /Materials is open/u);
  writeFileSync(join(d, 'critique_v1.md'), critique(1, ['pass', 'pass', 'pass', 'pass', 'pass', 'n/a', 'pass']));
  const ok = deliver(join(d, 'critique_v1.md'));
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /deliver: ok, bound to critique_v1\.md/u);
});
