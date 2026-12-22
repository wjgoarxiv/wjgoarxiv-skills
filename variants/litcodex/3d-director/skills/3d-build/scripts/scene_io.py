"""Shared scene reading for the 3d-build jobs: world bounds from evaluated geometry, object rows and JSON writing."""
import json
import os

import bpy
from mathutils import Vector


def world_bounds(obj, depsgraph=None, children=True):
    """World-space (min, max) of an object's evaluated geometry (modifiers applied), with its children by default.
    Hidden objects count the same as visible ones. Returns None for objects with no geometry."""
    depsgraph = depsgraph or bpy.context.evaluated_depsgraph_get()
    pts = []
    stack = [obj]
    while stack:
        o = stack.pop()
        if o.type in {"MESH", "CURVE", "SURFACE", "FONT", "META"}:
            ev = o.evaluated_get(depsgraph)
            try:
                me = ev.to_mesh()
            except RuntimeError:
                me = None
            if me is not None:
                mw = ev.matrix_world
                pts += [mw @ v.co for v in me.vertices]
                ev.to_mesh_clear()
        elif o.type == "EMPTY" and o.instance_type == "COLLECTION" and o.instance_collection:
            for c in o.instance_collection.all_objects:
                b = world_bounds(c, depsgraph, children=False)
                if b:
                    pts += [o.matrix_world @ Vector(b[0]), o.matrix_world @ Vector(b[1])]
        if children:
            stack += list(o.children)
    if not pts:
        return None
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    return lo, hi


def forward(obj):
    """World direction of the object's local -Y axis, the side Blender's front view looks at."""
    v = obj.matrix_world.to_3x3() @ Vector((0, -1, 0))
    return [round(c, 5) for c in v.normalized()]


def tri_count(obj, depsgraph):
    if obj.type != "MESH":
        return 0
    ev = obj.evaluated_get(depsgraph)
    me = ev.to_mesh()
    n = sum(len(p.vertices) - 2 for p in me.polygons)
    ev.to_mesh_clear()
    return n


def r(v, n=5):
    return [round(float(x), n) for x in v]


def object_row(obj, depsgraph):
    b = world_bounds(obj, depsgraph, children=False)
    return {
        "name": obj.name,
        "type": obj.type,
        "parent": obj.parent.name if obj.parent else None,
        "collection": obj.users_collection[0].name if obj.users_collection else None,
        "hidden": obj.hide_render or obj.hide_get(),
        "location": r(obj.matrix_world.translation),
        "rotation_euler": r(obj.rotation_euler),
        "scale": r(obj.scale),
        "dimensions": r(obj.dimensions),
        "bounds": {"min": r(b[0]), "max": r(b[1])} if b else None,
        "forward": forward(obj),
        "materials": [s.material.name if s.material else None for s in getattr(obj, "material_slots", [])],
        "tris": tri_count(obj, depsgraph),
        "modifiers": [m.type for m in getattr(obj, "modifiers", [])],
    }


def camera_row(scene):
    cam = scene.camera
    if not cam:
        return None
    d = cam.data
    return {
        "name": cam.name,
        "location": r(cam.matrix_world.translation),
        "forward": r(cam.matrix_world.to_3x3() @ Vector((0, 0, -1))),
        "lens_type": d.type,
        "focal_mm": round(d.lens, 3),
        "motion_blur": {"use": scene.render.use_motion_blur, "shutter": scene.render.motion_blur_shutter},
        "sensor_mm": round(d.sensor_width, 3),
        "clip": [d.clip_start, d.clip_end],
        "dof": {
            "use": d.dof.use_dof,
            "fstop": round(d.dof.aperture_fstop, 3),
            "focus_m": round((d.dof.focus_object.matrix_world.translation - cam.matrix_world.translation).length, 4)
            if d.dof.focus_object else round(d.dof.focus_distance, 4),
            "focus_object": d.dof.focus_object.name if d.dof.focus_object else None,
            "blades": d.dof.aperture_blades,
        },
    }


def light_row(obj):
    d = obj.data
    size = {"POINT": d.shadow_soft_size, "SPOT": d.shadow_soft_size, "SUN": getattr(d, "angle", 0.0)}.get(d.type)
    if d.type == "AREA":
        size = max(d.size, d.size_y if d.shape in {"RECTANGLE", "ELLIPSE"} else d.size)
    use_t = bool(getattr(d, "use_temperature", False))
    return {
        "name": obj.name,
        "type": d.type,
        "location": r(obj.matrix_world.translation),
        "forward": r(obj.matrix_world.to_3x3() @ Vector((0, 0, -1))),
        "energy": round(d.energy, 4),
        "size": round(float(size or 0.0), 6),
        "color": r(d.color, 4),
        "temperature_k": round(d.temperature) if use_t else None,
        "hidden": obj.hide_render,
    }


def world_row(scene):
    w = scene.world
    if not w:
        return {"name": None, "strength": 0.0, "texture": None}
    strength, texture = None, None
    if w.use_nodes and w.node_tree:
        for n in w.node_tree.nodes:
            if n.type == "BACKGROUND":
                strength = n.inputs["Strength"].default_value
            if n.type == "TEX_ENVIRONMENT" and n.image:
                texture = n.image.filepath
    return {"name": w.name, "strength": round(float(strength if strength is not None else 1.0), 4), "texture": texture}


def write_json(ctx, name, data, kind="report"):
    path = os.path.join(ctx.run_dir, name)
    with open(path, "w") as f:
        json.dump(data, f, indent=2)
    ctx.output(path, kind)
    return path
