"""Job: render every industrial recipe (industrial.py) on a pipe-like cylinder, one row under a studio HDRI, with its name
in real text under it. A look-development check: if a recipe reads as CG here, it will on the plant.

Run with lib/scene-run.mjs run material_swatches.py --in none --out <root> --args '{"hdri": "<studio .hdr>", "out": "swatches.png"}'
    optional: "width", "height", "samples", "recipes": [names]
"""
import math
import os

import bpy
from mathutils import Vector

import industrial

args = ctx.args  # noqa: F821
W, H = int(args.get("width", 1800)), int(args.get("height", 700))
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
scene = bpy.context.scene

NAMES = args.get("recipes") or ["stainless-brushed", "stainless-pickled", "steel-painted", "galvanised", "aluminium-clad", "hdpe",
                                "pvc", "glass", "ptfe", "rubber", "brass"]
OPTS = {"stainless-pickled": {"weld": True}, "steel-painted": {"color": industrial.PAINTS["paint-blue"], "wear": 0.8},
        "glass": {"level": 0.6, "thin": True}, "hdpe": {"level": 0.6}, "aluminium-clad": {"ring_pitch": 0.17}}


def cylinder(name, x, radius=0.045, length=0.34, axis=2):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=radius, depth=length, location=(x, 0, radius + 0.02))
    o = bpy.context.object
    o.name = name
    bpy.ops.object.shade_smooth()
    o["weld_w"] = 0.02 / length * 2
    if args.get("tilt"):
        o.rotation_euler = (math.radians(float(args["tilt"])), 0, 0)
    return o


gap = 0.15
x0 = -gap * (len(NAMES) - 1) / 2
for i, name in enumerate(NAMES):
    o = cylinder(name, x0 + i * gap)
    o.data.materials.append(industrial.make(name, **OPTS.get(name, {})))
    t = bpy.data.curves.new(f"label-{name}", "FONT")
    t.body, t.size, t.align_x, t.extrude = name, 0.011, "CENTER", 0.0004
    to = bpy.data.objects.new(f"label-{name}", t)
    to.location = (x0 + i * gap, -0.12, 0.003)
    to.data.materials.append(industrial.make("engraving-black"))
    scene.collection.objects.link(to)

bpy.ops.mesh.primitive_plane_add(size=4, location=(0, 0, 0))
floor = bpy.context.object
fm = bpy.data.materials.new("floor")
fm.use_nodes = True
fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.2, 0.2, 0.21, 1)
fm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.6
floor.data.materials.append(fm)

world = bpy.data.worlds.new("w")
world.use_nodes = True
nt = world.node_tree
env = nt.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(args["hdri"], check_existing=True)
nt.links.new(env.outputs[0], nt.nodes["Background"].inputs["Color"])
nt.nodes["Background"].inputs["Strength"].default_value = float(args.get("strength", 1.0))
scene.world = world

cam_d = bpy.data.cameras.new("cam")
cam_d.lens = 50
cam = bpy.data.objects.new("cam", cam_d)
scene.collection.objects.link(cam)
scene.camera = cam
span = gap * len(NAMES)
cam.location = Vector((0, -span * 1.55, 0.2))
cam.rotation_euler = (Vector((0, 0, 0.1)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.render.engine = "CYCLES"
scene.cycles.samples = int(args.get("samples", 96))
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 12
scene.cycles.transmission_bounces = 12
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.view_settings.view_transform = "AgX"
ctx.use_gpu()  # noqa: F821
path = os.path.join(ctx.run_dir, args.get("out", "swatches.png"))  # noqa: F821
scene.render.filepath = path
bpy.ops.render.render(write_still=True)
ctx.output(path, "still")  # noqa: F821
ctx.check("swatches", "pass", f"swatches: {len(NAMES)} recipes {W}x{H}")  # noqa: F821
