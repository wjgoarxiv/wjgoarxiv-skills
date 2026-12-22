"""Job: render review views of a scene from cameras framed on its bounds, at draft quality, without saving anything.

Run with lib/scene-run.mjs run views.py --in scene_vN.blend --out <root> [--args '<json>'] (never with a .blend --out:
review reads a scene and leaves it as it was). Arguments:
    objects   names to frame (default: every visible mesh except large ground planes)
    views     any of front, three_quarter, side, back, top (default: front, three_quarter, side, top)
    size      long side in pixels (default 512)      samples   Cycles samples (default 32)
The shot camera is rendered too (`shot.png`) when the scene has one. Writes views/<name>.png and one `views:` check.
"""
import math
import os

import bpy
from mathutils import Vector

from scene_io import world_bounds

args = ctx.args  # noqa: F821
scene = bpy.context.scene
dg = bpy.context.evaluated_depsgraph_get()
DIRS = {"front": (0, -1, 0.25), "three_quarter": (0.75, -1, 0.45), "side": (1, 0, 0.2), "back": (0, 1, 0.25), "top": (0, 0, 1)}

names = args.get("objects")
objs = [bpy.data.objects[n] for n in names] if names else [
    o for o in scene.objects if o.type == "MESH" and not o.hide_render and not (o.dimensions.z < 1e-4 and max(o.dimensions) > 5)]
boxes = [b for b in (world_bounds(o, dg) for o in objs) if b]
if not boxes:
    raise ValueError("nothing to frame: no visible meshes")
lo = Vector([min(b[0][i] for b in boxes) for i in range(3)])
hi = Vector([max(b[1][i] for b in boxes) for i in range(3)])
centre, radius = (lo + hi) / 2, max((hi - lo).length / 2, 1e-3)

size = int(args.get("size", 512))
r = scene.render
r.resolution_x = r.resolution_y = size
r.resolution_percentage = 100
r.image_settings.file_format = "PNG"
if r.engine == "CYCLES":
    scene.cycles.samples = int(args.get("samples", 32))
    scene.cycles.use_denoising = True
    ctx.use_gpu()  # noqa: F821
folder = os.path.join(ctx.run_dir, "views")  # noqa: F821
os.makedirs(folder, exist_ok=True)
made = []
shot = scene.camera
if shot:
    r.filepath = os.path.join(folder, "shot.png")
    bpy.ops.render.render(write_still=True)
    made.append("shot")

cam_data = bpy.data.cameras.new("review_cam")
cam_data.lens = 50
cam_data.clip_end = max(1000.0, radius * 50)
cam = bpy.data.objects.new("review_cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
half_fov = math.atan(cam_data.sensor_width / (2 * cam_data.lens))
dist = radius / math.sin(half_fov) * 1.08
for name in args.get("views") or ["front", "three_quarter", "side", "top"]:
    d = Vector(DIRS[name]).normalized()
    cam.location = centre + d * dist
    cam.rotation_euler = (0, 0, 0) if name == "top" else (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam_data.clip_start = max(0.001, dist - radius * 2) if dist > radius * 2 else 0.001
    r.filepath = os.path.join(folder, f"{name}.png")
    bpy.ops.render.render(write_still=True)
    made.append(name)

ctx.output(folder, "views")  # noqa: F821
ctx.check("views", "pass", f"views: {', '.join(made)} at {size} px, framed on {len(objs)} objects "  # noqa: F821
          f"({(hi - lo).x:.3f} x {(hi - lo).y:.3f} x {(hi - lo).z:.3f} m); scene not saved")
