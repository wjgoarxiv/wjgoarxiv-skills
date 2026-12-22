// Ground relief from a height map, and the web hand-off's colour bake. Both need Blender; they skip with a reason
// when it is absent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { findBlender } from '../plugins/3dscenes/lib/scene-run.mjs';

const P = resolve('plugins/3dscenes');
const blender = (() => { try { return findBlender(); } catch { return null; } })();
const skip = blender ? false : 'Blender is not installed';
const run = (job, input, out, args) => spawnSync('node', [join(P, 'lib/scene-run.mjs'), 'run', job, '--in', input, '--out', out, '--args', JSON.stringify(args)],
  { encoding: 'utf8', env: { ...process.env, THREEDSCENES_BLENDER: blender?.path ?? '' } });

const SETUP = `import bpy
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.mesh.primitive_plane_add(size=2); bpy.context.object.name = "ground"
bpy.ops.mesh.primitive_cube_add(size=0.2, location=(0, 0, 0.1)); leg = bpy.context.object; leg.name = "leg"
m = bpy.data.materials.new("walnut"); m.use_nodes = True; nt = m.node_tree
noise = nt.nodes.new("ShaderNodeTexNoise"); ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color = (0.10, 0.05, 0.02, 1); ramp.color_ramp.elements[1].color = (0.25, 0.12, 0.05, 1)
nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
leg.data.materials.append(m)
ctx.check("setup", "pass", "plane and a procedural leg")  # noqa: F821
`;

test('relief turns a height map into geometry; the hand-off bakes procedural colour so it is not white on the web', { skip, timeout: 600000 }, () => {
  const d = mkdtempSync(join(tmpdir(), '3ds-surf-'));
  writeFileSync(join(d, 'setup.py'), SETUP);
  assert.equal(run(join(d, 'setup.py'), 'none', join(d, 'v1.blend'), {}).status, 0);
  // A 64 px height map: a bright square in a dark field.
  const px = Array.from({ length: 64 * 64 }, (_, i) => ((i % 64 > 20 && i % 64 < 44 && i / 64 > 20 && i / 64 < 44) ? 255 : 0));
  const pgm = Buffer.concat([Buffer.from('P5 64 64 255\n'), Buffer.from(px)]);
  writeFileSync(join(d, 'h.pgm'), pgm);
  spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(d, 'h.pgm'), join(d, 'h.png')]);
  const r = run(join(P, 'skills/3d-assets/scripts/use_asset.py'), join(d, 'v1.blend'), join(d, 'v2.blend'),
    { kind: 'texture', target: 'ground', maps: { Roughness: join(d, 'h.png') }, scale_m: 2, relief: { map: join(d, 'h.png'), height_m: 0.05 }, variation: 0.2 });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /relief 0\.05 m at subdivision level \d+/u);
  assert.match(r.stdout, /variation 0\.2/u);
  const glb = join(d, 'web', 'set.glb');
  const w = run(join(P, 'skills/3d-build/scripts/to_web.py'), join(d, 'v2.blend'), join(d, 'web'),
    { file: glb, sections: [{ name: 'leg', objects: ['leg'] }, { name: 'ground', objects: ['ground'] }] });
  assert.equal(w.status, 0, w.stdout + w.stderr);
  assert.match(w.stdout, /baked colour of [1-9]\d* object materials/u);
  assert.doesNotMatch(w.stdout, /bake needed/u);
  const json = readFileSync(glb).toString('latin1');
  assert.match(json, /walnut_baked/u, 'the leg carries the baked material');
  assert.match(json, /image\/png/u, 'the baked colour travels as an image');
});
