"""Job: apply one look variant, refuse it if it touched anything outside its declared parameters, then render it.

Run by variants.mjs (one run per variant) with --args '{"name": "warm", "job": "/abs/warm.py", "params": [...], "still": "warm.png"}'.
params are state paths the variant may change, for example "objects/Key/data", "world/strength", "view/look",
"materials/oak". Every other path in the snapshot (object transforms, camera lens and focus, light settings, world,
exposure, view transform, render size and seed, unlinked material inputs) must stay as it was.
"""
import os
import runpy

import bpy

from render import run as render_run


def snapshot():
    s = {}
    scene = bpy.context.scene
    for o in scene.objects:
        k = f"objects/{o.name}"
        s[f"{k}/location"] = tuple(round(v, 6) for v in o.location)
        s[f"{k}/rotation"] = tuple(round(v, 6) for v in o.rotation_euler)
        s[f"{k}/scale"] = tuple(round(v, 6) for v in o.scale)
        s[f"{k}/hide_render"] = o.hide_render
        d = o.data
        if o.type == "CAMERA":
            s[f"{k}/data/lens"] = round(d.lens, 5)
            s[f"{k}/data/dof"] = (d.dof.use_dof, round(d.dof.aperture_fstop, 5), round(d.dof.focus_distance, 5),
                                  d.dof.focus_object.name if d.dof.focus_object else None)
        if o.type == "LIGHT":
            for p in ("energy", "shadow_soft_size", "size", "angle", "temperature", "use_temperature", "spot_size"):
                if hasattr(d, p):
                    s[f"{k}/data/{p}"] = round(getattr(d, p), 5) if isinstance(getattr(d, p), float) else getattr(d, p)
            s[f"{k}/data/color"] = tuple(round(v, 5) for v in d.color)
    w = scene.world
    if w and w.use_nodes:
        for n in w.node_tree.nodes:
            if n.type == "BACKGROUND":
                s["world/strength"] = round(n.inputs["Strength"].default_value, 5)
                s["world/color"] = tuple(round(v, 5) for v in n.inputs["Color"].default_value)
    v = scene.view_settings
    s["view/view_transform"], s["view/look"], s["view/exposure"] = v.view_transform, v.look, round(v.exposure, 5)
    r = scene.render
    s["render/size"] = (r.resolution_x, r.resolution_y, r.resolution_percentage)
    s["render/engine"] = r.engine
    s["render/camera"] = scene.camera.name if scene.camera else None
    for m in bpy.data.materials:
        if m.use_nodes and m.node_tree:
            for n in m.node_tree.nodes:
                for i in n.inputs:
                    if not i.is_linked and hasattr(i, "default_value"):
                        dv = i.default_value
                        s[f"materials/{m.name}/{n.name}/{i.name}"] = tuple(round(x, 5) for x in dv) if hasattr(dv, "__len__") else (
                            round(dv, 5) if isinstance(dv, float) else dv)
    return s


a = ctx.args  # noqa: F821
params = a.get("params") or []
before = snapshot()
runpy.run_path(a["job"], init_globals={"ctx": ctx}, run_name="__main__")  # noqa: F821
after = snapshot()
changed = sorted(k for k in set(before) | set(after) if before.get(k) != after.get(k))
outside = [k for k in changed if not any(k == p or k.startswith(p.rstrip("/") + "/") for p in params)]
if outside:
    ctx.check("variant", "fail", f"variants: refused {a['name']} changed outside its parameters: "  # noqa: F821
              + "; ".join(f"{k} {before.get(k)} -> {after.get(k)}" for k in outside[:6]))
elif not changed:
    ctx.check("variant", "fail", f"variants: refused {a['name']} changed nothing")  # noqa: F821
else:
    render_run(ctx, {"still": a.get("still", f"{a['name']}.png"), "samples": a.get("samples", 64)})  # noqa: F821
    ctx.check("variant", "pass", f"variants: {a['name']} changed {', '.join(changed[:8])}")  # noqa: F821
    print(os.path.join(ctx.run_dir, a.get("still", f"{a['name']}.png")))  # noqa: F821
