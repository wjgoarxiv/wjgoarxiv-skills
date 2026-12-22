"""Golden fixture: a fixed Workbench still built from an empty scene. args: {"light_deg": 0} turns the studio light."""
import math
import os

import bpy

a = ctx.args  # noqa: F821
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
scene = bpy.context.scene
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.6, location=(-0.55, 0, 0), segments=48, ring_count=24)
bpy.ops.object.shade_smooth()
bpy.ops.mesh.primitive_cube_add(size=0.7, location=(0.6, 0, 0), rotation=(0, 0, 0.6))
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
scene.collection.objects.link(cam)
cam.location = (0, -3.2, 0.6)
cam.rotation_euler = (math.radians(80), 0, 0)
scene.camera = cam
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "OBJECT"
scene.display.shading.use_world_space_lighting = True
scene.display.shading.studiolight_rotate_z = math.radians(float(a.get("light_deg", 0)))
scene.render.resolution_x = scene.render.resolution_y = 160
scene.render.resolution_percentage = 100
scene.render.filepath = os.path.join(ctx.run_dir, "golden.png")  # noqa: F821
bpy.ops.render.render(write_still=True)
ctx.output(scene.render.filepath, "image")  # noqa: F821
ctx.check("golden", "pass", f"golden: rendered with Blender {bpy.app.version_string} Workbench")  # noqa: F821
