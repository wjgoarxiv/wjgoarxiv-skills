// The look fixes from the first evaluation, one test per scripted piece: the softbox for metal (studio_env.py), haze and
// a far ground (atmosphere.py), and scanned textures that follow the part (use_asset.py). All need Blender.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findBlender, runJob } from '../plugins/3dscenes/lib/scene-run.mjs';

const root = new URL('..', import.meta.url).pathname;
const look = join(root, 'plugins/3dscenes/skills/3d-lookdev/scripts');
const assets = join(root, 'plugins/3dscenes/skills/3d-assets/scripts');
const blender = (() => { try { return findBlender(); } catch { return null; } })();
const real = { skip: blender ? false : 'Blender not found (set THREEDSCENES_BLENDER)', timeout: 600000 };
const quiet = () => {};
const run = (o) => runJob({ ...o, args: o.args === undefined ? undefined : JSON.stringify(o.args) }, { log: quiet });
const checks = (r) => Object.fromEntries((r.receipt?.checks ?? []).map((c) => [c.name, c]));
const tmp = () => mkdtempSync(join(tmpdir(), '3dscenes-fix-'));
const job = (dir, name, body) => { const p = join(dir, name); writeFileSync(p, body); return p; };

// A grey world at 0.15, a diffuse floor, a mirror-like steel sphere, a camera that sees sphere, floor and some sky.
const SCENE = `import bpy
from mathutils import Vector
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
s = bpy.context.scene
s.render.engine = "CYCLES"; s.render.resolution_x = 96; s.render.resolution_y = 96
s.view_settings.view_transform = "Standard"
w = bpy.data.worlds.new("w"); w.use_nodes = True; s.world = w
w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.3, 0.3, 0.3, 1)
w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.15
bpy.ops.mesh.primitive_plane_add(size=20); bpy.context.object.name = "floor"
fm = bpy.data.materials.new("matte"); fm.use_nodes = True
fm.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = 0.0   # purely diffuse
bpy.context.object.data.materials.append(fm)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.5, location=(0, 0, 0.5)); sp = bpy.context.object; sp.name = "ball"
bpy.ops.object.shade_smooth()
m = bpy.data.materials.new("steel"); m.use_nodes = True
p = m.node_tree.nodes["Principled BSDF"]; p.inputs["Metallic"].default_value = 1.0; p.inputs["Roughness"].default_value = 0.05
sp.data.materials.append(m)
bpy.ops.object.camera_add(location=(0, -4, 1.6)); cam = bpy.context.object; s.camera = cam
cam.rotation_euler = (Vector((0, 0, 0.9)) - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 28
`;

const pixel = (png, x, y) => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', png, '-vf', `crop=1:1:${x}:${y}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: 'buffer' });
  return [...r.stdout.subarray(0, 3)];
};
const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

test('studio_env: polished metal reflects the studio, while the background and the floor keep the look they had', real, async () => {
  const d = tmp();
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=white:s=64x32', '-frames:v', '1', join(d, 'studio.png')]);
  await run({ job: job(d, 'make.py', SCENE), in: 'none', out: join(d, 'v1.blend') });
  const env = await run({ job: join(look, 'studio_env.py'), in: join(d, 'v1.blend'), out: join(d, 'v2.blend'), args: { file: join(d, 'studio.png'), strength: 1.0 } });
  assert.match(checks(env).studio_env.evidence, /for glossy rays at radiance 1\.0 \(world strength 0\.15\).*background are unchanged/u);
  // The same render twice: render.py draft, 8 samples at the scene's 96 px.
  const shot = async (blend, name) => {
    const r = await run({ job: join(look, 'render.py'), in: blend, out: d, tier: 'draft', args: { still: name, scale: 100, samples: 8 } });
    return join(r.runDir, name);
  };
  const before = await shot(join(d, 'v1.blend'), 'before.png');
  const after = await shot(join(d, 'v2.blend'), 'after.png');
  const ball = [48, 56];     // the sphere's lower half mirrors the world; the top row shows the sky
  assert.ok(lum(pixel(after, ...ball)) > 3 * lum(pixel(before, ...ball)) + 20, `ball ${pixel(before, ...ball)} -> ${pixel(after, ...ball)}`);
  assert.deepEqual(pixel(after, 4, 2), pixel(before, 4, 2), 'the visible background is a camera ray: unchanged');
  assert.ok(Math.abs(lum(pixel(after, 90, 90)) - lum(pixel(before, 90, 90))) < 6, 'a purely diffuse floor is lit by the old world');
  const twice = await run({ job: join(look, 'studio_env.py'), in: join(d, 'v2.blend'), out: join(d, 'v3.blend'), args: { file: join(d, 'studio.png') } });
  assert.notEqual(twice.code, 0, 'a world that already separates glossy rays is refused');
  assert.equal(twice.receipt.verdict, 'fail');
});

test('atmosphere: haze is a closed layer with volume density 3 / visibility, and the far ground shares the material at larger tiles', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'make.py', `${SCENE}
tile = bpy.data.materials.new("leaves"); tile.use_nodes = True
mp = tile.node_tree.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (0.5, 0.5, 0.5)
bpy.data.objects["floor"].data.materials.clear(); bpy.data.objects["floor"].data.materials.append(tile)
`), in: 'none', out: join(d, 'v1.blend') });
  const r = await run({ job: join(look, 'atmosphere.py'), in: join(d, 'v1.blend'), out: join(d, 'v2.blend'),
    args: { haze: { visibility_m: 150, height_m: 8, size_m: 200 }, far_ground: { from: 'floor', size_m: 500, z_m: -0.02, tile_mult: 4 } } });
  const c = r.receipt.checks.filter((x) => x.name === 'atmosphere').map((x) => x.evidence).join('\n');
  assert.match(c, /haze layer 200 m wide, 8 m tall, visibility 150 m \(density 0\.0200 per m\)/u);
  assert.match(c, /far ground 500 m square under floor at z -0\.02 m, material leaves\.001_far \(tiles 4x larger\)/u);
  const verify = await run({ job: job(d, 'verify.py', `import bpy
h = bpy.data.objects["haze_layer"]
assert len(h.data.polygons) == 6 and abs(h.dimensions.x - 200) < 1e-3 and abs(h.dimensions.z - 8.5) < 1e-4, tuple(h.dimensions)
vol = [n for n in h.data.materials[0].node_tree.nodes if n.type == "VOLUME_SCATTER"][0]
assert abs(vol.inputs["Density"].default_value - 0.02) < 1e-6
assert not h.visible_shadow
far = bpy.data.objects["floor_far"]
assert abs(far.dimensions.x - 500) < 1e-3 and abs(far.location.z + 0.02) < 1e-6, (tuple(far.dimensions), far.location.z)
sc = [n for n in far.data.materials[0].node_tree.nodes if n.type == "MAPPING"][0].inputs["Scale"].default_value
assert abs(sc[0] - 0.125) < 1e-6, tuple(sc)
near = [n for n in bpy.data.objects["floor"].data.materials[0].node_tree.nodes if n.type == "MAPPING"][0].inputs["Scale"].default_value
assert abs(near[0] - 0.5) < 1e-6, "the near tile must stay as it was"
ctx.check("verify", "pass", "haze layer, far ground and near tile as expected")  # noqa: F821
`), in: join(d, 'v2.blend'), out: d });
  assert.equal(checks(verify).verify.status, 'pass');
  const budget = await run({ job: join(look, 'budget.py'), in: join(d, 'v2.blend'), out: join(d, 'v3.blend') });
  assert.match(checks(budget).budget.evidence, /classes volume .* volume 4 /u, 'the layer raises volume bounces');
});

test('use_asset: several parts share one scan, each with the pattern along its own long side, and without "grain" nothing is turned', real, async () => {
  const d = tmp();
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x8a5a3a:s=16x16', '-frames:v', '1', join(d, 'wood.png')]);
  await run({ job: job(d, 'make.py', `import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.mesh.primitive_cube_add(size=1); b = bpy.context.object; b.name = "top"; b.dimensions = (1.4, 0.7, 0.04); bpy.ops.object.transform_apply(scale=True)
bpy.ops.mesh.primitive_cube_add(size=1, location=(3, 0, 0)); l = bpy.context.object; l.name = "leg"; l.dimensions = (0.05, 0.05, 0.7); bpy.ops.object.transform_apply(scale=True)
bpy.ops.mesh.primitive_cube_add(size=1, location=(6, 0, 0)); r = bpy.context.object; r.name = "rail"; r.dimensions = (0.05, 0.6, 0.05); bpy.ops.object.transform_apply(scale=True)
`), in: 'none', out: join(d, 'v1.blend') });
  const maps = { 'Base Color': join(d, 'wood.png') };
  const ok = await run({ job: join(assets, 'use_asset.py'), in: join(d, 'v1.blend'), out: join(d, 'v2.blend'),
    args: { kind: 'texture', targets: ['top', 'leg', 'rail'], grain: 'long', maps, scale_m: 1.0 } });
  const line = checks(ok).asset.evidence;
  assert.match(line, /on top; grain along local X \(U\)/u);
  assert.match(line, /on leg; grain along local Z \(U\)/u);
  assert.match(line, /on rail; grain along local Y \(U\)/u);
  const verify = await run({ job: job(d, 'verify.py', `import bpy
from mathutils import Euler
mats = {n: bpy.data.objects[n].data.materials[0] for n in ("top", "leg", "rail")}
assert len({m.name for m in mats.values()}) == 3, "one material per distinct axis"
def row0(m):
    mp = [n for n in m.node_tree.nodes if n.type == "MAPPING"][0]
    return Euler(tuple(mp.inputs["Rotation"].default_value)).to_matrix()[0]
assert abs(row0(mats["top"])[0]) > 0.999 and abs(row0(mats["leg"])[2]) > 0.999 and abs(row0(mats["rail"])[1]) > 0.999
ctx.check("verify", "pass", "texture U runs along each part's long side")  # noqa: F821
`), in: join(d, 'v2.blend'), out: d });
  assert.equal(checks(verify).verify.status, 'pass');
  const same = await run({ job: join(assets, 'use_asset.py'), in: join(d, 'v1.blend'), out: join(d, 'v3.blend'),
    args: { kind: 'texture', targets: ['top', 'leg'], maps, scale_m: 1.0 } });
  assert.doesNotMatch(checks(same).asset.evidence, /grain along/u, 'without "grain" the texture keeps its default orientation');
});

test('use_asset: a USD model comes in as real meshes under one named root, without the empty physics scopes', real, async () => {
  const d = tmp();
  writeFileSync(join(d, 'mug.usda'), `#usda 1.0
(
    defaultPrim = "Root"
    metersPerUnit = 1
    upAxis = "Z"
)
def Xform "Root" {
    def Scope "PhysicsMaterials"
    {
        def Xform "steel"
        {
        }
    }
    def Xform "Geometry" {
        def Xform "body" (
            instanceable = true
            prepend references = </Proto>
        )
        {
        }
    }
}
class Xform "Proto" {
    def Mesh "shell" {
        int[] faceVertexCounts = [4, 4]
        int[] faceVertexIndices = [0, 1, 2, 3, 4, 5, 6, 7]
        point3f[] points = [(0, 0, 0), (0.1, 0, 0), (0.1, 0.1, 0), (0, 0.1, 0), (0, 0, 0.2), (0.1, 0, 0.2), (0.1, 0.1, 0.2), (0, 0.1, 0.2)]
    }
}
`);
  const ok = await run({ job: join(assets, 'use_asset.py'), in: 'none', out: join(d, 'v1.blend'), args: { kind: 'model', file: join(d, 'mug.usda'), name: 'mug' } });
  assert.match(checks(ok).asset.evidence, /from mug\.usda, roots mug$/u);
  const placed = await run({ job: join(root, 'plugins/3dscenes/skills/3d-build/scripts/place.py'), in: join(d, 'v1.blend'), out: join(d, 'v2.blend'),
    args: { items: [{ name: 'mug', size_m: { z: 0.2 }, at: [5, 5] }] } });
  assert.ok(placed.receipt.checks.every((c) => c.status === 'pass'), JSON.stringify(placed.receipt.checks));
});
