import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { findBlender, runJob } from '../plugins/3dscenes/lib/scene-run.mjs';
import { glbJson, solid } from '../plugins/3dscenes/skills/3d-build/scripts/solid.mjs';
import { exportAndCheck } from '../plugins/3dscenes/skills/3d-build/scripts/export.mjs';

const root = new URL('..', import.meta.url).pathname;
const scripts = join(root, 'plugins/3dscenes/skills/3d-build/scripts');
const tmp = () => mkdtempSync(join(tmpdir(), '3dscenes-build-'));
const quiet = () => {};

test('every generator helper in geo.py has a card with all four parts, and every public helper is classified', () => {
  const src = readFileSync(join(scripts, 'geo.py'), 'utf8');
  const list = (name) => [...src.match(new RegExp(`^${name} = \\(([^)]*)\\)`, 'mu'))[1].matchAll(/"(\w+)"/gu)].map((m) => m[1]);
  const generators = list('GENERATORS');
  const utilities = list('UTILITIES');
  const publicDefs = [...src.matchAll(/^def ([a-z]\w*)\(/gmu)].map((m) => m[1]);
  assert.deepEqual(publicDefs.filter((d) => !generators.includes(d) && !utilities.includes(d)), [], 'unclassified public helper');
  for (const g of generators) {
    const card = join(root, 'plugins/3dscenes/skills/3d-build/references/cards', `${g}.md`);
    assert.ok(existsSync(card), `card for ${g}`);
    const md = readFileSync(card, 'utf8');
    for (const h of ['## What it does', '## Parameters', '## Facts to fill from the brief', '## Worked call']) assert.ok(md.includes(h), `${g}: ${h}`);
    assert.match(md, new RegExp(`card: ${g}`, 'u'), `${g}: worked call names its card`);
  }
});

// A GLB with only a JSON chunk: enough for the modeller checks.
const glb = (json) => {
  const body = Buffer.from(JSON.stringify(json).padEnd(Math.ceil(JSON.stringify(json).length / 4) * 4, ' '));
  const head = Buffer.alloc(20);
  head.write('glTF', 0, 'latin1'); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + body.length, 8);
  head.writeUInt32LE(body.length, 12); head.write('JSON', 16, 'latin1');
  return Buffer.concat([head, body]);
};

function fakeModeller(dir, behaviour) {
  const p = join(dir, 'sculta');
  writeFileSync(p, `#!/usr/bin/env node
const fs = require('fs'); const a = process.argv.slice(2); const out = a[a.indexOf('--out') + 1];
const b = ${JSON.stringify(behaviour)};
if (b.exit) { console.error('error: boolean failed at line 4'); process.exit(b.exit); }
fs.writeFileSync(out, Buffer.from(${JSON.stringify([...glb({ asset: { version: '2.0', extras: { boolean_approximate: behaviour.approximate ?? false } }, nodes: [{ name: 'body' }, { name: 'lid' }] })])}));
`);
  chmodSync(p, 0o755);
  return p;
}

test('solid: a modeller exiting 3 fails with its message; approximate booleans and missing parts fail; named parts pass', async () => {
  const d = tmp();
  writeFileSync(join(d, 'part.sculta'), 'box(1,1,1)\n');
  const failed = await solid({ program: join(d, 'part.sculta'), out: join(d, 'p.glb'), modeller: fakeModeller(d, { exit: 3 }) });
  assert.equal(failed.code, 3);
  assert.match(failed.lines[0], /exited 3: error: boolean failed at line 4/u);
  assert.equal((await solid({ program: join(d, 'part.sculta'), out: join(d, 'p.glb'), modeller: fakeModeller(d, { approximate: true }) })).code, 3);
  assert.equal((await solid({ program: join(d, 'part.sculta'), out: join(d, 'p.glb'), parts: ['body', 'hinge'], modeller: fakeModeller(d, {}) })).code, 5);
  const ok = await solid({ program: join(d, 'part.sculta'), out: join(d, 'p.glb'), parts: ['body', 'lid'], modeller: fakeModeller(d, {}) });
  assert.equal(ok.code, 0, ok.lines.join('\n'));
  assert.match(ok.lines[0], /^solid: pass 2 named parts/u);
  assert.deepEqual(glbJson(readFileSync(join(d, 'p.glb'))).nodes.map((n) => n.name), ['body', 'lid']);
  assert.equal((await solid({ program: join(d, 'part.sculta'), out: join(d, 'p.glb'), modeller: null })).code, 2);
});

const blender = findBlender();
const real = { skip: blender ? false : 'Blender not found (set THREEDSCENES_BLENDER)', timeout: 300000 };
const job = (dir, name, body) => { const p = join(dir, name); writeFileSync(p, body); return p; };
const run = (o) => runJob(o, { log: quiet });
const checks = (r) => Object.fromEntries(r.receipt.checks.map((c) => [c.name, c]));

test('validate: a flipped face fails; a scene that is fine passes', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'make.py', `import bpy, bmesh
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
for name, flip in (("good", False), ("bad", True)):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    if flip: bm.faces.ensure_lookup_table(); bm.faces[0].normal_flip()
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    o.location = (0 if flip else 3, 0, 0.5)
`), in: 'none', out: join(d, 'scene_v1.blend') });
  const v = await run({ job: join(scripts, 'validate.py'), in: join(d, 'scene_v1.blend'), out: d, args: JSON.stringify({ watertight: ['good', 'bad'] }) });
  assert.equal(checks(v).geometry.status, 'fail');
  assert.match(checks(v).geometry.evidence, /bad flipped-normals/u);
  assert.doesNotMatch(checks(v).geometry.evidence, /good flipped/u);
});

test('geo: an unseeded scatter raises; a tree built from a spec changes count when its input changes', real, async () => {
  const d = tmp();
  const bad = await run({ job: job(d, 'bad.py', `import bpy, geo
bpy.ops.mesh.primitive_plane_add(size=2); t = bpy.context.object
bpy.ops.mesh.primitive_ico_sphere_add(radius=0.02); s = bpy.context.object
geo.scatter(t, s, density=50)
`), in: 'none', out: d });
  assert.equal(bad.code, 3);
  assert.match(bad.receipt.run.error.message, /explicit seed/u);
  const live = await run({ job: job(d, 'live.py', `import bpy, geo
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.mesh.primitive_plane_add(size=2); t = bpy.context.object
bpy.ops.mesh.primitive_ico_sphere_add(radius=0.02); s = bpy.context.object
mod, est = geo.scatter(t, s, density=50, seed=7)
n1 = geo.count_instances(t)
geo.set_input(mod, "Density", 100)
n2 = geo.count_instances(t)
geo.set_input(mod, "Density", 50)
n3 = geo.count_instances(t)
ctx.check("scatter", "pass" if n1 > 0 and n2 > n1 and n3 == n1 else "fail", f"card: scatter · seed=7 · counts {n1} {n2} {n3} (estimate {est})")
posts = bpy.data.objects.new("posts", bpy.data.meshes.new("posts")); bpy.context.scene.collection.objects.link(posts)
spec = {"inputs": [{"name": "Count", "type": "INT", "default": 5}],
  "nodes": [{"id": "line", "type": "GeometryNodeMeshLine", "inputs": {"Offset": (0.5, 0, 0)}},
            {"id": "post", "type": "GeometryNodeMeshCylinder", "inputs": {"Radius": 0.03, "Depth": 0.5}},
            {"id": "inst", "type": "GeometryNodeInstanceOnPoints"}],
  "links": [["group_in", "Count", "line", "Count"], ["line", "Mesh", "inst", "Points"], ["post", "Mesh", "inst", "Instance"], ["inst", "Instances", "group_out", "Geometry"]]}
m = posts.modifiers.new("posts", "NODES"); m.node_group = geo.build_node_group("posts", spec)
a = geo.count_instances(posts); geo.set_input(m, "Count", 8); b = geo.count_instances(posts)
ctx.check("tree", "pass" if (a, b) == (5, 8) else "fail", f"card: build_node_group · posts {a} then {b}")
`), in: 'none', out: d });
  assert.equal(live.code, 0, JSON.stringify(live.receipt.run));
  assert.equal(checks(live).scatter.status, 'pass', checks(live).scatter.evidence);
  assert.equal(checks(live).tree.status, 'pass', checks(live).tree.evidence);
});

test('place: a chair 100 times too large ends at brief height, on the floor', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'make.py', `import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.mesh.primitive_plane_add(size=10); bpy.context.object.name = "floor"
bpy.ops.mesh.primitive_cube_add(size=1, location=(2, 1, 60)); c = bpy.context.object; c.name = "chair"; c.scale = (45, 45, 90)
`), in: 'none', out: join(d, 'scene_v1.blend') });
  const p = await run({ job: join(scripts, 'place.py'), in: join(d, 'scene_v1.blend'), out: join(d, 'scene_v2.blend'),
    args: JSON.stringify({ items: [{ name: 'chair', size_m: { z: 0.9 }, support: 'floor', at: [0, 0] }] }) });
  assert.equal(checks(p).placed.status, 'pass', checks(p).placed.evidence);
  const i = await run({ job: join(scripts, 'inspect_scene.py'), in: join(d, 'scene_v2.blend'), out: d });
  const report = JSON.parse(readFileSync(join(i.runDir, 'scene_report.json'), 'utf8'));
  const chair = report.objects.find((o) => o.name === 'chair');
  assert.ok(Math.abs(chair.bounds.max[2] - chair.bounds.min[2] - 0.9) < 0.001, JSON.stringify(chair.bounds));
  assert.ok(Math.abs(chair.bounds.min[2]) < 0.001);
  assert.deepEqual(chair.scale, [1, 1, 1], 'scale baked into the mesh');
  assert.ok(existsSync(join(d, 'scene_v1.blend')), 'v1 left as it was');
});

test('export: a GLB re-imports with matching extents; a 100x unit error is caught', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'make.py', `import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.mesh.primitive_cube_add(size=1); c = bpy.context.object; c.name = "box"; c.scale = (0.4, 0.3, 0.9)
bpy.ops.object.transform_apply(scale=True)
m = bpy.data.materials.new("oak"); c.data.materials.append(m)
`), in: 'none', out: join(d, 'scene_v1.blend') });
  const ok = await exportAndCheck({ input: join(d, 'scene_v1.blend'), file: join(d, 'box.glb'), log: quiet });
  assert.equal(ok.code, 0, JSON.stringify(ok.verifyRun?.receipt.checks));
  const spec = join(ok.exportRun.runDir, 'export_spec.json');
  const s = JSON.parse(readFileSync(spec, 'utf8'));
  s.meshes.box.extent_m = s.meshes.box.extent_m.map((v) => v * 100);
  writeFileSync(join(d, 'wrong_spec.json'), JSON.stringify(s));
  const wrong = await run({ job: join(scripts, 'export_check.py'), in: 'none', out: d, requirePass: true,
    args: JSON.stringify({ mode: 'verify', file: join(d, 'box.glb'), spec: join(d, 'wrong_spec.json') }) });
  assert.equal(wrong.code, 5);
  assert.match(checks(wrong).export_check.evidence, /x0\.01/u);
});

test('validate: a boolean that cut nothing is flagged against the step before', real, async () => {
  const d = tmp();
  await run({ job: job(d, 'make.py', `import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
bpy.ops.mesh.primitive_cube_add(size=1); bpy.context.object.name = "block"
bpy.ops.mesh.primitive_cylinder_add(radius=0.1, depth=2, location=(5, 0, 0)); bpy.context.object.name = "cutter"
`), in: 'none', out: join(d, 'scene_v1.blend') });
  const before = await run({ job: join(scripts, 'validate.py'), in: join(d, 'scene_v1.blend'), out: d, args: JSON.stringify({ names: ['block'] }) });
  await run({ job: job(d, 'cut.py', `import bpy, geo
b = bpy.data.objects["block"]; m = b.modifiers.new("hole", "BOOLEAN"); m.operation = "DIFFERENCE"; m.object = bpy.data.objects["cutter"]
geo.apply_modifiers(b)
`), in: join(d, 'scene_v1.blend'), out: join(d, 'scene_v2.blend') });
  const after = await run({ job: join(scripts, 'validate.py'), in: join(d, 'scene_v2.blend'), out: d,
    args: JSON.stringify({ names: ['block'], previous: join(before.runDir, 'validate.json'), changed: ['block'] }) });
  assert.equal(checks(after).geometry.status, 'fail');
  assert.match(checks(after).geometry.evidence, /block no-op/u);
});
