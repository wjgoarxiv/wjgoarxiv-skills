import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkCamera } from '../plugins/3dscenes/lib/checks/camera.mjs';
import { checkLights } from '../plugins/3dscenes/lib/checks/lights.mjs';
import { scan } from '../plugins/3dscenes/lib/checks/fireflies.mjs';
import { chain, validate } from '../plugins/3dscenes/skills/3d-lookdev/scripts/post.mjs';
import { encode } from '../plugins/3dscenes/skills/3d-lookdev/scripts/encode.mjs';
import { variants } from '../plugins/3dscenes/skills/3d-lookdev/scripts/variants.mjs';
import { findBlender, runJob } from '../plugins/3dscenes/lib/scene-run.mjs';

const root = new URL('..', import.meta.url).pathname;
const look = join(root, 'plugins/3dscenes/skills/3d-lookdev/scripts');
const build = join(root, 'plugins/3dscenes/skills/3d-build/scripts');
const tmp = () => mkdtempSync(join(tmpdir(), '3dscenes-look-'));
const quiet = () => {};
const camAt = (extra = {}) => ({ name: 'Camera', location: [0, -3, 1], forward: [0, 1, 0], focal_mm: 50, sensor_mm: 36,
  dof: { use: false, fstop: 2.8, focus_m: 3, focus_object: null }, ...extra });

test('camera: a product shot at 50 mm with depth of field off fails twice; the brief can override', () => {
  const rows = checkCamera({ shot: { type: 'product' } }, { camera: camAt() });
  assert.equal(rows.filter((r) => r.status === 'fail').length, 2, rows.map((r) => r.line).join('\n'));
  assert.ok(rows.every((r) => r.line.startsWith('camera: ')));
  const ok = checkCamera({ shot: { type: 'product', focal_mm: 50, dof: false } }, { camera: camAt() });
  assert.ok(ok.every((r) => r.status === 'pass'), ok.map((r) => r.line).join('\n'));
  const good = checkCamera({ shot: { type: 'product' } }, { camera: camAt({ focal_mm: 100, dof: { use: true, fstop: 5.6, focus_m: 1, focus_object: 'tumbler' } }) });
  assert.ok(good.every((r) => r.status === 'pass'));
});

test('lights: a zero-radius point light on the camera axis fails twice; a candle at 6500 K fails; the mood line is printed', () => {
  const report = { camera: camAt(), world: { strength: 0.3 }, lights: [
    { name: 'Flash', type: 'POINT', location: [0, -2, 1], energy: 100, size: 0, temperature_k: null },
    { name: 'Candle', type: 'POINT', location: [2, 0, 1], energy: 5, size: 0.01, temperature_k: 6500 },
    { name: 'Key', type: 'AREA', location: [2, -2, 3], energy: 400, size: 1, temperature_k: 5600 }] };
  const rows = checkLights(report);
  const flash = rows.filter((r) => r.status === 'fail' && r.line.includes('Flash'));
  assert.equal(flash.length, 2, rows.map((r) => r.line).join('\n'));
  assert.ok(rows.some((r) => r.status === 'fail' && r.line.includes('Candle at 6500 K')));
  assert.ok(!rows.some((r) => r.status === 'fail' && r.line.includes('Key')));
  assert.match(rows.at(-1).line, /^lights: mood Key 400 W beside world strength 0\.3/u);
});

test('post: values over a cap and unknown passes are refused; the image passes keep their order with grain last', () => {
  assert.deepEqual(validate({ chromatic_aberration: { px: 1 }, grain: { strength: 4 } }), []);
  assert.match(validate({ chromatic_aberration: { px: 3 } })[0], /chromatic_aberration\.px 3 is outside its cap/u);
  assert.match(validate({ sharpen: { amount: 1 } })[0], /unknown pass sharpen/u);
  assert.match(validate({ tonemap: { view_transform: 'Raw' } })[0], /not one of/u);
  const { steps, graph } = chain({ grain: { strength: 4 }, soften: { sigma_px: 0.4 }, vignette: { strength: 0.2 }, grade: { saturation: 1.1 },
    chromatic_aberration: { px: 1 } }, { width: 1920, height: 1080 });
  assert.deepEqual(steps, ['grade', 'vignette', 'chromatic_aberration', 'soften', 'grain(1px)']);
  assert.ok(graph.indexOf('noise') > graph.indexOf('gblur') && graph.indexOf('gblur') > graph.indexOf('rgbashift'));
  assert.deepEqual(chain({ grain: { strength: 4, off: true } }, { width: 100, height: 100 }).steps, []);
  assert.equal(chain({ grain: { strength: 4 } }, { width: 3840, height: 2160, sensorMm: 18 }).steps[0], 'grain(3px)');
});

test('fireflies: isolated hot pixels in the subject fail; a smooth frame passes', () => {
  const w = 64; const h = 64; const data = new Uint8Array(w * h * 3).fill(90);
  const clean = scan({ width: w, height: h, data: data.slice() });
  assert.equal(clean.status, 'pass', clean.line);
  for (const [x, y] of [[20, 20], [30, 25], [40, 40], [25, 35], [35, 30]]) data.fill(255, (y * w + x) * 3, (y * w + x) * 3 + 3);
  const hot = scan({ width: w, height: h, data });
  assert.equal(hot.status, 'fail');
  assert.match(hot.line, /^fireflies: fail 5 isolated hot pixels/u);
});

test('encode: a sequence with a deleted frame fails before encoding; a whole one encodes and ffprobe agrees', () => {
  const d = tmp();
  for (let i = 1; i <= 12; i++) {
    spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=0x${(40 + i * 10).toString(16)}6080:s=160x90`, '-frames:v', '1', join(d, `frame_${String(i).padStart(4, '0')}.png`)]);
  }
  const whole = encode({ frames: join(d, 'frame_%04d.png'), start: 1, end: 12, fps: 12, out: join(d, 'a.mp4') });
  assert.equal(whole.code, 0, whole.lines.join('\n'));
  assert.match(whole.lines[0], /^encode: pass 12 frames 160x90 at 12 fps/u);
  rmSync(join(d, 'frame_0007.png'));
  const gap = encode({ frames: join(d, 'frame_%04d.png'), start: 1, end: 12, fps: 12, out: join(d, 'b.mp4') });
  assert.equal(gap.code, 5);
  assert.match(gap.lines[0], /missing frames 7/u);
  assert.ok(!existsSync(join(d, 'b.mp4')));
});

test('encode: one frame that flashes in a moving shot is refused by number, and the smooth move passes', () => {
  const d = tmp();
  const frame = (dir, i, extra = '') => spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=320x90:d=1', '-frames:v', '1', '-vf', `crop=160:90:${i * 4}:0${extra}`, join(dir, `frame_${String(i).padStart(4, '0')}.png`)]);
  for (let i = 1; i <= 16; i++) frame(d, i);
  const run = (out) => encode({ frames: join(d, 'frame_%04d.png'), start: 1, end: 16, fps: 8, out: join(d, out) });
  const smooth = run('a.mp4');
  assert.equal(smooth.code, 0, smooth.lines.join('\n'));
  frame(d, 9, ',eq=brightness=0.25');
  const flash = run('b.mp4');
  assert.equal(flash.code, 5);
  assert.deepEqual(flash.lines, ['encode: fail bad frames 9 flicker']);
  assert.ok(!existsSync(join(d, 'b.mp4')));
});

test('variants: more than four candidates and a fourth round are refused before any render', async () => {
  const d = tmp();
  const job = join(d, 'v.py'); writeFileSync(job, 'pass\n');
  const five = { variants: Array.from({ length: 5 }, (_, i) => ({ name: `v${i}`, job, params: ['world/strength'] })) };
  assert.equal((await variants({ scene: 'x.blend', spec: five, round: 1, out: d, log: quiet })).code, 2);
  const r = await variants({ scene: 'x.blend', spec: { variants: [five.variants[0]] }, round: 4, out: d, log: quiet });
  assert.equal(r.code, 2);
  assert.match(r.lines[0], /round 4/u);
});

const blender = findBlender();
const real = { skip: blender ? false : 'Blender not found (set THREEDSCENES_BLENDER)', timeout: 600000 };
const job = (dir, name, body) => { const p = join(dir, name); writeFileSync(p, body); return p; };
const run = (o) => runJob(o, { log: quiet });
const checks = (r) => Object.fromEntries((r.receipt?.checks ?? []).map((c) => [c.name, c]));

const SCENE = `import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
s = bpy.context.scene
s.render.engine = "CYCLES"; s.render.resolution_x = 160; s.render.resolution_y = 90
bpy.ops.mesh.primitive_plane_add(size=10); bpy.context.object.name = "floor"
bpy.ops.mesh.primitive_cube_add(size=0.4, location=(0, 0, 0.2)); c = bpy.context.object; c.name = "box"
m = bpy.data.materials.new("plastic"); c.data.materials.append(m)
bpy.ops.object.camera_add(location=(0, -3, 1.2), rotation=(1.3, 0, 0)); s.camera = bpy.context.object
bpy.ops.object.light_add(type="AREA", location=(1.5, -1.5, 2.5)); k = bpy.context.object; k.name = "Key"; k.data.energy = 300; k.data.size = 1
`;

test('budget: a glass fixture gets raised transmission bounces in its receipt; a plain scene stays low', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'plain.py', SCENE), in: 'none', out: join(d, 'plain_v1.blend') });
  await run({ job: job(d, 'glass.py', `${SCENE}
g = bpy.data.materials.new("glass"); g.use_nodes = True
g.node_tree.nodes["Principled BSDF"].inputs["Transmission Weight"].default_value = 1.0
c.data.materials[0] = g
`), in: 'none', out: join(d, 'glass_v1.blend') });
  const plain = await run({ job: join(look, 'budget.py'), in: join(d, 'plain_v1.blend'), out: join(d, 'plain_v2.blend') });
  const glass = await run({ job: join(look, 'budget.py'), in: join(d, 'glass_v1.blend'), out: join(d, 'glass_v2.blend') });
  assert.match(checks(plain).budget.evidence, /classes plain .* transmission 4 /u);
  assert.match(checks(glass).budget.evidence, /classes glass .* transmission 12 /u);
});

test('materials: constant roughness and metallic 0.5 on the hero fail twice', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'make.py', `${SCENE}
m.use_nodes = True; p = m.node_tree.nodes["Principled BSDF"]; p.inputs["Metallic"].default_value = 0.5; p.inputs["Roughness"].default_value = 0.4
`), in: 'none', out: join(d, 'scene_v1.blend') });
  const r = await run({ job: join(build, 'material_audit.py'), in: join(d, 'scene_v1.blend'), out: d, args: JSON.stringify({ heroes: ['box'] }) });
  const c = checks(r).materials;
  assert.equal(c.status, 'fail');
  assert.match(c.evidence, /^materials: 2 fails/u);
  assert.match(c.evidence, /flat-roughness/u);
  assert.match(c.evidence, /half-metal/u);
});

test('materials: a liquid level stands at the bottom whichever way the part came in', real, async () => {
  const d = tmp();
  // the same tube modelled upright, brought in as glTF does (the mesh turned over and the object turned back), and a tank on its side
  const level = job(d, 'level.py', `import bpy, math
import industrial
from mathutils import Matrix
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
s = bpy.context.scene
ctx.use_gpu()
TURN = {"upright": Matrix(), "gltf": Matrix.Rotation(-math.pi / 2, 4, "X"), "over": Matrix.Rotation(math.pi, 4, "X"), "side": Matrix.Rotation(math.pi / 2, 4, "Y")}
AXIS = {"upright": 2, "gltf": 1, "over": 2, "side": 2}
spots = []
for r, recipe in enumerate(("glass", "hdpe")):
    for c, (name, turn) in enumerate(TURN.items()):
        side = name == "side"
        bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=0.6, location=(0, 0, 0))
        o = bpy.context.object
        if not side:
            o.data.transform(turn.inverted())
        at = (c * 0.8, 0, r * 0.8)
        o.matrix_world = Matrix.Translation(at) @ turn
        o.data.materials.append(industrial.make(recipe, level=0.6, axis=AXIS[name]))
        half = 0.2 if side else 0.3
        spots.append((recipe, name, at[0], at[2] - half * 0.7, at[2] + half * 0.7))
w = bpy.data.worlds.new("w"); s.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
cam = bpy.data.cameras.new("c"); co = bpy.data.objects.new("c", cam); s.collection.objects.link(co); s.camera = co
cam.type = "ORTHO"; cam.ortho_scale = 3.2; co.location = (1.2, -4, 0.4); co.rotation_euler = (math.pi / 2, 0, 0)
s.render.engine = "CYCLES"; s.cycles.samples = 16; s.view_settings.view_transform = "Standard"
s.render.resolution_x, s.render.resolution_y = 320, 160
s.render.filepath = ctx.args["png"]
bpy.ops.render.render(write_still=True)
im = bpy.data.images.load(ctx.args["png"]); px = list(im.pixels)
def yellow(x, z):
    u, v = int((x - 1.2 + 1.6) * 100), int((z - 0.4 + 0.8) * 100)
    k = [px[4 * ((v + j) * 320 + u + i) + n] for n in range(3) for i in (-2, 0, 2) for j in (-1, 0, 1)]
    r, g, b = sum(k[:9]), sum(k[9:18]), sum(k[18:])
    return (r + g - 2 * b) / (r + g + b)
for recipe, name, x, lo, hi in spots:
    a, b = yellow(x, lo), yellow(x, hi)
    ctx.check(f"{recipe}-{name}", "pass" if a > b + 0.02 else "fail", f"{recipe} {name}: yellow {a:.3f} at the bottom, {b:.3f} at the top")
`);
  const r = await run({ job: level, in: 'none', out: d, args: JSON.stringify({ png: join(d, 'level.png') }) });
  const rows = Object.values(checks(r));
  assert.equal(rows.length, 8, JSON.stringify(r.receipt));
  assert.deepEqual(rows.filter((c) => c.status !== 'pass').map((c) => c.evidence), []);
});

test('lights from a real scene: a zero-size point light on the camera axis is flagged twice', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'make.py', `${SCENE}
from mathutils import Vector
bpy.ops.object.light_add(type="POINT"); f = bpy.context.object; f.name = "Flash"; f.data.shadow_soft_size = 0
bpy.context.view_layer.update(); cm = s.camera.matrix_world; f.location = cm.translation + cm.to_3x3() @ Vector((0, 0, -0.5))
`), in: 'none', out: join(d, 'scene_v1.blend') });
  const i = await run({ job: join(build, 'inspect_scene.py'), in: join(d, 'scene_v1.blend'), out: d });
  const report = JSON.parse(readFileSync(join(i.runDir, 'scene_report.json'), 'utf8'));
  const rows = checkLights(report);
  assert.equal(rows.filter((x) => x.status === 'fail' && x.line.includes('Flash')).length, 2, rows.map((x) => x.line).join('\n'));
});

test('path: a move that cuts a chair leg around frame 40 fails; the steady shot passes', real, async () => {
  const d = tmp();
  const chair = `import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
s = bpy.context.scene; s.frame_start, s.frame_end = 1, 80; s.render.resolution_x, s.render.resolution_y = 320, 180
parts = []
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.45)); seat = bpy.context.object; seat.scale = (0.45, 0.45, 0.05)
for x in (-0.2, 0.2):
    for y in (-0.2, 0.2):
        bpy.ops.mesh.primitive_cylinder_add(radius=0.02, depth=0.45, location=(x, y, 0.22)); parts.append(bpy.context.object)
for p in parts: p.parent = seat; p.matrix_parent_inverse = seat.matrix_world.inverted()
seat.name = "chair"
bpy.ops.object.camera_add(location=(0, -3, 0.25), rotation=(1.5708, 0, 0)); cam = bpy.context.object; s.camera = cam
`;
  await run({ job: job(d, 'steady.py', chair), in: 'none', out: join(d, 'steady_v1.blend') });
  await run({ job: job(d, 'move.py', `${chair}
for f, x in ((1, 0), (30, 0), (40, 1.05), (50, 0), (80, 0)):
    cam.location.x = x; cam.keyframe_insert("location", frame=f)
`), in: 'none', out: join(d, 'move_v1.blend') });
  const steady = await run({ job: join(look, 'path_check.py'), in: join(d, 'steady_v1.blend'), out: d, args: JSON.stringify({ must_see: ['chair'], samples: 12, sheet: false }) });
  assert.equal(checks(steady).path.status, 'pass', checks(steady).path.evidence);
  const move = await run({ job: join(look, 'path_check.py'), in: join(d, 'move_v1.blend'), out: d, args: JSON.stringify({ must_see: ['chair'], samples: 80 }) });
  const p = checks(move).path;
  assert.equal(p.status, 'fail');
  assert.match(p.evidence, /chair cut at the frame edge/u);
  const rep = JSON.parse(readFileSync(join(move.runDir, 'path_report.json'), 'utf8'));
  const cut = rep.fails.filter((x) => x.includes('cut at the frame edge')).map((x) => Number(x.split(' ')[1].replace(':', '')));
  assert.ok(cut.includes(40) && !cut.includes(1) && !cut.includes(80), String(cut));
  assert.ok(existsSync(join(move.runDir, 'path_frames', 'f_0040.png')), 'contact-sheet frames rendered');
  const neverLooked = await run({ job: join(look, 'path_check.py'), in: join(d, 'move_v1.blend'), out: d, args: '{}' });
  assert.equal(neverLooked.code, 3, 'a move without a must-see list is an error');
});

// a small window in a big box on a table, a camera four metres off, and optionally a screen right in front of the window
const RIG = `import bpy
from mathutils import Vector
s = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
def box(name, lo, hi):
    bpy.ops.mesh.primitive_cube_add(size=1, location=[(a + b) / 2 for a, b in zip(lo, hi)])
    o = bpy.context.object
    o.name, o.scale = name, [b - a for a, b in zip(lo, hi)]
box("cell", (-0.2, -0.2, 0.9), (0.2, 0.2, 1.4))
box("window", (-0.03, -0.21, 1.12), (0.03, -0.2, 1.18))
box("table", (-1, -0.5, 0), (1, 0.5, 0.9))
if ctx.args.get("screen"):
    box("screen", (-0.6, -0.4, 0.9), (0.6, -0.38, 2.2))
if ctx.args.get("room"):
    s["room_bounds"] = ctx.args["room"]
c = bpy.data.objects.new("start", bpy.data.cameras.new("start"))
c.location = (1.5, -3.5, 1.6)
s.collection.objects.link(c)
s.camera = c
s.render.resolution_x, s.render.resolution_y = 1280, 720
`;
// the size of the window in the picture, the camera's place and the clear view, per frame
const MEASURE = `import bpy, json, os
from bpy_extras.object_utils import world_to_camera_view as view
from mathutils import Vector
s = bpy.context.scene
rows = []
w = bpy.data.objects["window"]
for f in range(s.frame_start, s.frame_end + 1):
    s.frame_set(f)
    c = s.camera
    p = [view(s, c, w.matrix_world @ Vector(v)) for v in w.bound_box]
    at = c.matrix_world.translation
    rows.append({"h": max(q.y for q in p) - min(q.y for q in p), "x": sum(q.x for q in p) / 8, "y": sum(q.y for q in p) / 8, "at": list(at)})
path = os.path.join(ctx.run_dir, "rows.json")
json.dump(rows, open(path, "w"))
ctx.output(path, "rows")
`;
const measured = async (d, scene) => JSON.parse(readFileSync(join((await run({ job: job(d, 'measure.py', MEASURE), in: scene, out: d })).runDir, 'rows.json'), 'utf8'));

test('move: a push ends square and close on its target, grows it evenly, and is refused when something stands in front', real, async () => {
  const d = tmp();
  const make = job(d, 'rig.py', RIG);
  const mv = (from, to, args) => run({ job: join(look, 'move.py'), in: join(d, from), out: join(d, to), args: JSON.stringify(args) });
  await Promise.all([run({ job: make, in: 'none', out: join(d, 'open_v1.blend') }), run({ job: make, in: 'none', out: join(d, 'shut_v1.blend'), args: '{"screen":true}' })]);
  const [ok, shut, bare] = await Promise.all([
    mv('open_v1.blend', 'open_v2.blend', { move: 'push', target: ['window'], seconds: 4, fill: 0.6 }),
    mv('shut_v1.blend', 'shut_v2.blend', { move: 'push', target: ['window'], seconds: 4 }),
    mv('open_v1.blend', 'open_v3.blend', { move: 'push', seconds: 4 })]);
  assert.equal(ok.code, 0);
  assert.equal(shut.code, 3, 'a covered target has no end view');
  assert.match(JSON.stringify(shut.receipt), /screen in front of it/u);
  assert.equal(bare.code, 3, 'a push without a target is an error');
  const rows = await measured(d, join(d, 'open_v2.blend'));
  assert.equal(rows.length, 96);
  const end = rows.at(-1);
  assert.ok(Math.abs(end.h - 0.6) < 0.06, `the window fills ${end.h} of the height`);
  assert.ok(Math.abs(end.x - 0.5) < 0.02 && Math.abs(end.y - 0.5) < 0.03, `the window sits at ${end.x}, ${end.y}`);
  // it is on its way by the middle: the old move still stood near the start there
  const zoom = (i) => Math.log(rows[i].h / rows[0].h) / Math.log(end.h / rows[0].h);
  assert.ok(zoom(47) > 0.4 && zoom(47) < 0.6, `half way in time is ${zoom(47)} of the way in size`);
  const steps = rows.slice(1).map((r, i) => Math.log(r.h / rows[i].h));
  assert.ok(Math.max(...steps) < 0.09, `the window grows at most ${Math.max(...steps)} per frame`);
});

test('move: an orbit walks round at eye height inside the room, and a cabinet in front of the lens fails the path check', real, async () => {
  const d = tmp();
  const make = job(d, 'rig.py', RIG);
  await Promise.all([run({ job: make, in: 'none', out: join(d, 'room_v1.blend'), args: '{"room":[-3,3,-2.6,2.6,0,4]}' }), run({ job: make, in: 'none', out: join(d, 'tight_v1.blend'), args: '{"room":[-1.2,1.2,-2.6,2.6,0,4]}' })]);
  const orbit = (from, to) => run({ job: join(look, 'move.py'), in: join(d, from), out: join(d, to), args: '{"move":"orbit","seconds":4}' });
  const [ok, tight] = await Promise.all([orbit('room_v1.blend', 'room_v2.blend'), orbit('tight_v1.blend', 'tight_v2.blend')]);
  assert.equal(ok.code, 0);
  assert.equal(tight.code, 3, 'no path between the subject and the walls');
  const rows = await measured(d, join(d, 'room_v2.blend'));
  for (const { at: [x, y, z] } of rows) {
    assert.ok(Math.abs(z - 1.6) < 1e-3 && Math.abs(x) <= 2.56 && Math.abs(y) <= 2.16, `camera at ${x}, ${y}, ${z}`);
    assert.ok(Math.abs(x) > 1.3 || Math.abs(y) > 0.8, `camera too near the table at ${x}, ${y}`);
  }
  const blockade = job(d, 'cabinet.py', `import bpy
from mathutils import Vector
s = bpy.context.scene
s.frame_set(48)
m = s.camera.matrix_world
bpy.ops.mesh.primitive_cube_add(size=0.4, location=m @ Vector((0, 0, -0.45)))
bpy.context.object.name = "cabinet"
`);
  await run({ job: blockade, in: join(d, 'room_v2.blend'), out: join(d, 'room_v3.blend') });
  const check = (scene) => run({ job: join(look, 'path_check.py'), in: join(d, scene), out: d, args: JSON.stringify({ must_see: ['window'], samples: 24, sheet: false, fill: [0, 1], near: [0.6, 0.25] }) });
  const [clear, hidden] = await Promise.all([check('room_v2.blend'), check('room_v3.blend')]);
  assert.equal(checks(clear).path.status, 'pass', checks(clear).path.evidence);
  assert.match(checks(hidden).path.evidence, /cabinet stands within 0\.6 m of the lens and hides \d+% of the picture/u);
});

test('render: a sequence prints its estimate first, records the device, and a deleted frame stops the encode', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'make.py', `${SCENE}
s.frame_start, s.frame_end = 1, 4
`), in: 'none', out: join(d, 'scene_v1.blend') });
  const seen = [];
  const r = await runJob({ job: join(look, 'render.py'), in: join(d, 'scene_v1.blend'), out: d, seed: 3,
    args: JSON.stringify({ sequence: 'frames', start: 1, end: 4, samples: 8 }) }, { log: (l) => seen.push(l) });
  assert.equal(r.code, 0, JSON.stringify(r.receipt?.run));
  const c = checks(r);
  assert.match(c.estimate.evidence, /^estimate: [\d.]+ s\/frame x 4 frames/u);
  assert.match(c.render.evidence, /sequence 4\/4 frames 80x45 · CYCLES · Cycles (GPU|CPU)/u);
  assert.ok(seen.findIndex((l) => l.includes('estimate:')) >= 0, 'estimate line shown while running');
  rmSync(join(d, 'frames', 'frame_0003.png'));
  const gap = encode({ frames: join(d, 'frames', 'frame_%04d.png'), start: 1, end: 4, fps: 4, out: join(d, 'film.mp4') });
  assert.equal(gap.code, 5);
  const resumed = await run({ job: join(look, 'render.py'), in: join(d, 'scene_v1.blend'), out: d, args: JSON.stringify({ sequence: 'frames', start: 1, end: 4, samples: 8 }) });
  assert.match(checks(resumed).estimate.evidence, /x 1 frames .*\(3 already rendered\)/u);
  const fin = encode({ frames: join(d, 'frames', 'frame_%04d.png'), start: 1, end: 4, fps: 4, out: join(d, 'film.mp4') });
  assert.equal(fin.code, 0, fin.lines.join('\n'));
});

test('variants: one that also moves the camera is refused; a light-only one renders onto the sheet', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'make.py', SCENE), in: 'none', out: join(d, 'scene_v1.blend') });
  const warm = job(d, 'warm.py', 'import bpy\nk = bpy.data.objects["Key"].data\nk.use_temperature = True\nk.temperature = 3200\n');
  const sneaky = job(d, 'sneaky.py', 'import bpy\nbpy.data.objects["Key"].data.energy = 600\nbpy.context.scene.camera.location.x += 0.3\n');
  const r = await variants({ scene: join(d, 'scene_v1.blend'), round: 1, out: join(d, 'v'), log: quiet, spec: { goal: 'warmer', variants: [
    { name: 'warm', job: warm, params: ['objects/Key/data'] }, { name: 'sneaky', job: sneaky, params: ['objects/Key/data'] }] } });
  assert.equal(r.code, 5, r.lines.join('\n'));
  assert.ok(r.lines.some((l) => /refused sneaky changed outside its parameters: objects\/Camera\/location/u.test(l)), r.lines.join('\n'));
  assert.ok(r.lines.some((l) => l === 'variants: round 1/3 goal "warmer" · 1 rendered, 1 refused · sheet variants.png'), r.lines.join('\n'));
  assert.ok(existsSync(join(d, 'v', 'variants.png')));
});

test('post: post.py sets bloom and the view transform in Blender; post.mjs applies the image passes with grain last', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'make.py', SCENE), in: 'none', out: join(d, 'scene_v1.blend') });
  const config = { bloom: { threshold: 2, strength: 0.2 }, exposure: { stops: 0.3 }, tonemap: { view_transform: 'AgX' },
    grade: { saturation: 1.05 }, vignette: { strength: 0.15 }, grain: { strength: 4 } };
  const p = await run({ job: join(look, 'post.py'), in: join(d, 'scene_v1.blend'), out: join(d, 'scene_v2.blend'), args: JSON.stringify({ config }) });
  assert.match(checks(p).post.evidence, /^post: blender denoise .* -> bloom \(compositor glare.* -> exposure \+0\.30 stops -> tonemap AgX/u);
  const still = await run({ job: join(look, 'render.py'), in: join(d, 'scene_v2.blend'), out: d, args: JSON.stringify({ still: 'still.png', samples: 8 }) });
  assert.equal(still.code, 0);
  writeFileSync(join(d, 'post.json'), JSON.stringify(config));
  const out = join(d, 'final.png');
  const r = spawnSync('node', [join(look, 'post.mjs'), 'apply', '--in', join(still.runDir, 'still.png'), '--out', out, '--config', join(d, 'post.json')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /^post: bloom \(blender\) -> exposure \(blender\) -> tonemap \(blender\) -> grade -> vignette -> grain\(1px\) \(grain last\)/u);
  const rec = JSON.parse(readFileSync(`${out}.post.json`, 'utf8'));
  assert.ok(rec.order.at(-1).startsWith('grain'));
  writeFileSync(join(d, 'bad.json'), JSON.stringify({ chromatic_aberration: { px: 4 } }));
  assert.equal(spawnSync('node', [join(look, 'post.mjs'), 'check', join(d, 'bad.json')]).status, 2);
});
