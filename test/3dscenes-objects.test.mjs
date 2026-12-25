// 3d-lookdev: several objects in one run under one camera and light, on a clear ground that the post chain keeps.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apply, chain } from '../plugins/3dscenes/skills/3d-lookdev/scripts/post.mjs';
import { findBlender, runJob } from '../plugins/3dscenes/lib/scene-run.mjs';

const render = new URL('../plugins/3dscenes/skills/3d-lookdev/scripts/render.py', import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), '3dscenes-objects-'));
after(() => rmSync(dir, { recursive: true, force: true }));
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const real = { skip: !findBlender() ? 'Blender not found (set THREEDSCENES_BLENDER)' : !hasFfmpeg ? 'ffmpeg not found' : false, timeout: 600000 };
const rgba = (file) => {
  const [w, h] = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout.trim().split(',').map(Number);
  return { w, h, data: spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 }).stdout };
};
const corners = ({ w, h, data }) => [0, w - 1, (h - 1) * w, h * w - 1].map((i) => data[i * 4 + 3]);
const clear = ({ data }) => { let n = 0; for (let i = 3; i < data.length; i += 4) n += data[i] === 0; return n; };

const SCENE = `import bpy
from mathutils import Vector
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
s = bpy.context.scene
s.render.engine = "CYCLES"; s.render.resolution_x = 640; s.render.resolution_y = 480
def paint(o, rgb):
    m = bpy.data.materials.new(o.name); m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*rgb, 1); o.data.materials.append(m)
bpy.ops.mesh.primitive_plane_add(size=10); bpy.context.object.name = "Floor"
bpy.ops.mesh.primitive_cube_add(size=0.5, location=(0, 0, 0.25)); box = bpy.context.object; box.name = "Box"; paint(box, (0.05, 0.3, 0.28))
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=(0, 0, 0.62)); knob = bpy.context.object; knob.name = "Knob"; paint(knob, (0.6, 0.2, 0.08))
knob.parent = box; knob.matrix_parent_inverse = box.matrix_world.inverted()
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.3, location=(0, 0, 0.3), segments=64, ring_count=32); ball = bpy.context.object; ball.name = "Ball"; paint(ball, (0.6, 0.2, 0.08))
bpy.ops.mesh.primitive_cone_add(radius1=0.3, depth=0.6, location=(0, 0, 0.3), vertices=64); part = bpy.context.object; part.name = "cone part"; paint(part, (0.1, 0.2, 0.5))
kit = bpy.data.collections.new("Cone kit"); s.collection.children.link(kit); part.users_collection[0].objects.unlink(part); kit.objects.link(part)
bpy.ops.mesh.primitive_cube_add(size=0.5, location=(3, 0, 0.25)); bpy.context.object.name = "Far"
bpy.ops.object.light_add(type="AREA", location=(1.5, -1.5, 2.5)); l = bpy.context.object; l.data.energy = 120; l.data.size = 1
l.rotation_euler = (Vector((0, 0, 0.3)) - l.location).to_track_quat("-Z", "Y").to_euler()
bpy.ops.object.camera_add(location=(1.4, -2.2, 1.3)); c = bpy.context.object; c.data.lens = 60; s.camera = c
c.rotation_euler = (Vector((0, 0, 0.33)) - c.location).to_track_quat("-Z", "Y").to_euler()
`;
let blend;
const scene = async () => {
  if (blend) return blend;
  const job = join(dir, 'scene.py'); writeFileSync(job, SCENE);
  const r = await runJob({ job, in: 'none', out: join(dir, 'scene_v1.blend'), slug: 'scene' }, { log: () => {} });
  assert.equal(r.code, 0, JSON.stringify(r.receipt));
  return (blend = join(dir, 'scene_v1.blend'));
};
const go = async (args) => {
  const r = await runJob({ job: render, in: await scene(), out: join(dir, 'out'), slug: 'objects', seed: 1, args: JSON.stringify({ samples: 32, scale: 100, ...args }) }, { log: () => {} });
  return { ...r, checks: Object.fromEntries((r.receipt?.checks ?? []).map((c) => [c.name, c])) };
};

test('three objects: three pictures, one camera and exposure, clear corners, an estimate that holds', real, async () => {
  const r = await go({ objects: ['Box', 'Ball', 'Cone kit'], hide: ['Floor', 'Far'], transparent: true });
  assert.equal(r.code, 0, JSON.stringify(r.checks));
  const shots = ['Box', 'Ball', 'Cone-kit'].map((n) => rgba(join(r.runDir, 'objects', `${n}.png`)));
  for (const s of shots) {
    assert.deepEqual([s.w, s.h], [640, 480]);
    assert.deepEqual(corners(s), [0, 0, 0, 0]);
    assert.ok(clear(s) > s.w * s.h * 0.4 && clear(s) < s.w * s.h * 0.98, 'one object stands in each picture');
  }
  assert.equal(new Set(shots.map((s) => clear(s))).size, 3, 'three different objects');
  assert.match(r.checks.objects.evidence, /same camera, exposure and seed for Box, Ball, Cone kit · camera \[.+\] · lens 60\.0 · exposure 0\.0 · seed 1/u);
  const [, per, objects, frames] = r.checks.estimate.evidence.match(/([\d.]+) s\/frame x (\d+) objects x (\d+) frames/u).map(Number);
  assert.deepEqual([objects, frames], [3, 1]);
  const all = Number(r.checks.render.evidence.match(/([\d.]+) s in all/u)[1]);
  assert.ok(per * 3 <= all * 2 && per * 3 >= all / 2, `estimate ${per * 3} s, measured ${all} s`);
});

test('a floor left in, an object out of the frame and an unknown name are named; a plain still is unchanged', real, async () => {
  const floor = await go({ objects: ['Box'], hide: ['Far', 'Ball', 'Cone kit'], transparent: true, samples: 4, scale: 25 });
  assert.equal(floor.checks.alpha?.status, 'fail', JSON.stringify(floor.checks));
  const far = await go({ objects: ['Far'], hide: ['Floor'], samples: 4, scale: 25 });
  assert.match(far.checks.framing?.evidence ?? '', /Far frame 1 leaves the frame/u);
  const lost = await go({ objects: ['Cup'] });
  assert.notEqual(lost.code, 0);
  const still = await go({ still: 'plain.png', samples: 4, scale: 25 });
  assert.deepEqual(Object.keys(still.checks), ['budget', 'render']);
  assert.deepEqual(corners(rgba(join(still.runDir, 'plain.png'))), [255, 255, 255, 255]);
});

test('post keeps the alpha of a cut-out, without a dark rim, and the usual chain is as before', { skip: !hasFfmpeg && 'ffmpeg not found' }, () => {
  const cut = join(dir, 'cut.png');
  // A light disc on clear black, as Blender writes it.
  spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=black:s=200x200,format=rgba,geq=r=\'if(lt(hypot(X-100,Y-100),60),220,0)\':g=\'if(lt(hypot(X-100,Y-100),60),220,0)\':b=\'if(lt(hypot(X-100,Y-100),60),220,0)\':a=\'if(lt(hypot(X-100,Y-100),60),255,0)\'', '-frames:v', '1', cut]);
  const config = { grade: { saturation: 1.05 }, vignette: { strength: 0.2 }, soften: { sigma_px: 0.6 }, grain: { strength: 2 } };
  const out = join(dir, 'cut-post.png');
  const r = apply({ input: cut, out, config, alpha: true });
  assert.equal(r.code, 0, r.lines.join('\n'));
  assert.match(r.lines.join('\n'), /post: skipped vignette/u);
  const after = rgba(out);
  assert.deepEqual(corners(after), [0, 0, 0, 0]);
  assert.equal(after.data[(100 * 200 + 100) * 4 + 3], 255);
  let darkest = 255;
  for (let i = 0; i < after.data.length; i += 4) if (after.data[i + 3] > 40) darkest = Math.min(darkest, after.data[i]);
  assert.ok(darkest > 195, `the rim falls to ${darkest}`);
  assert.equal(apply({ input: cut, out: join(dir, 'cut.mp4'), config, alpha: true }).code, 2);
  assert.equal(chain(config, { width: 1920, height: 1080 }).graph, '[0:v]format=rgb24,eq=saturation=1.05:contrast=1,vignette=angle=0.5655,gblur=sigma=0.6,noise=alls=2:allf=u[out]');
  assert.ok(readFileSync(`${out}.post.json`, 'utf8').includes('soften'));
});
