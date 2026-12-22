"""Job: write scene_report.json before any edit (run with lib/scene-run.mjs run inspect_scene.py --in scene.blend --out <root>).

Reports the Blender version, units, camera, render size and every object with its world bounds (evaluated, hidden
objects included), forward vector, materials and triangle count. Big scenes are filtered with job arguments:
    --args '{"types": ["MESH"], "names": ["chair", "desk"], "max_objects": 300}'
The report says how many objects it skipped and why, so a filtered report is never mistaken for the whole scene.
"""
import bpy

from scene_io import camera_row, light_row, object_row, world_row, write_json

args = ctx.args  # noqa: F821 - ctx comes from boot.py
scene = bpy.context.scene
depsgraph = bpy.context.evaluated_depsgraph_get()
types = set(args.get("types") or [])
names = args.get("names") or []
limit = int(args.get("max_objects") or 500)

rows, skipped = [], {"type": 0, "name": 0, "limit": 0}
for obj in scene.objects:
    if types and obj.type not in types:
        skipped["type"] += 1
        continue
    if names and not any(obj.name == n or obj.name.startswith(n + ".") for n in names):
        skipped["name"] += 1
        continue
    if len(rows) >= limit:
        skipped["limit"] += 1
        continue
    rows.append(object_row(obj, depsgraph))

us = scene.unit_settings
report = {
    "blender": bpy.app.version_string,
    "file": bpy.data.filepath or None,
    "units": {"system": us.system, "scale_length": us.scale_length, "length_unit": us.length_unit},
    "frame": {"start": scene.frame_start, "end": scene.frame_end, "fps": scene.render.fps / scene.render.fps_base},
    "render": {"engine": scene.render.engine, "width": scene.render.resolution_x, "height": scene.render.resolution_y,
               "percent": scene.render.resolution_percentage, "view_transform": scene.view_settings.view_transform,
               "look": scene.view_settings.look, "exposure": scene.view_settings.exposure},
    "camera": camera_row(scene),
    "world": world_row(scene),
    "lights": [light_row(o) for o in scene.objects if o.type == "LIGHT"],
    "objects": rows,
    "skipped": skipped,
}
write_json(ctx, "scene_report.json", report)  # noqa: F821
note = ", ".join(f"{v} by {k}" for k, v in skipped.items() if v) or "none"
ctx.check("inspect", "pass" if not any(skipped.values()) else "degraded",  # noqa: F821
          f"scene_report.json: {len(rows)} objects, skipped {note}")
