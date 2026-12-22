"""Job: audit the materials on hero objects for the flat values that read as CG.

Run with lib/scene-run.mjs run material_audit.py --in scene_vN.blend --out <root> --args '{"heroes": ["tumbler"]}'
(no heroes: every visible mesh). Per Principled BSDF it reports:
    fail  roughness is one constant on a hero (real surfaces vary: drive it with a texture or a mix)
    fail  metallic between 0 and 1 without a mask (a surface is metal or it is not)
    fail  a data map (roughness, metallic, normal, height) read as sRGB colour instead of Non-Color
    warn  base colour outside a real albedo range (about 0.02 to 0.9 linear)
    warn  a hero mesh with sharp edges and no bevel
It writes material_audit.json and one `materials:` check.
"""
import math

import bmesh
import bpy

from scene_io import write_json

args = ctx.args  # noqa: F821
heroes = args.get("heroes") or [o.name for o in bpy.context.scene.objects if o.type == "MESH" and not o.hide_render]
DATA_INPUTS = {"Roughness", "Metallic", "Normal", "Specular IOR Level", "Coat Roughness", "Alpha"}
rows = []


def add(obj, mat, kind, severity, detail):
    rows.append({"object": obj, "material": mat, "kind": kind, "severity": severity, "detail": detail})


def upstream_images(sock, seen=None):
    """Image texture nodes feeding a socket, through any chain of nodes."""
    seen = seen if seen is not None else set()
    found = []
    for link in sock.links:
        n = link.from_node
        if n.name in seen:
            continue
        seen.add(n.name)
        if n.type == "TEX_IMAGE":
            found.append(n)
        for i in n.inputs:
            found += upstream_images(i, seen)
    return found


for name in heroes:
    obj = bpy.data.objects.get(name)
    if obj is None or obj.type != "MESH":
        add(name, None, "missing", "fail", "not a mesh in the scene")
        continue
    mats = [s.material for s in obj.material_slots if s.material]
    if not mats:
        add(name, None, "no-material", "fail", "no material assigned")
    for mat in mats:
        if not (mat.use_nodes and mat.node_tree):
            add(name, mat.name, "no-nodes", "fail", "material has no node tree")
            continue
        for n in mat.node_tree.nodes:
            if n.type != "BSDF_PRINCIPLED":
                continue
            rough, metal, base = n.inputs["Roughness"], n.inputs["Metallic"], n.inputs["Base Color"]
            if not rough.is_linked:
                add(name, mat.name, "flat-roughness", "fail", f"roughness is a constant {rough.default_value:.2f}")
            if not metal.is_linked and 0.01 < metal.default_value < 0.99:
                add(name, mat.name, "half-metal", "fail", f"metallic {metal.default_value:.2f} without a mask")
            if not base.is_linked:
                c = base.default_value
                y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
                if y < 0.02 or y > 0.9:
                    add(name, mat.name, "albedo", "warn", f"base colour luminance {y:.3f} linear is outside 0.02-0.9")
            for inp in n.inputs:
                if inp.name in DATA_INPUTS and inp.is_linked:
                    for img_node in upstream_images(inp):
                        if img_node.image and img_node.image.colorspace_settings.name not in {"Non-Color", "Raw", "Linear Rec.709", "Linear"}:
                            add(name, mat.name, "colour-space", "fail",
                                f"{img_node.image.name} feeds {inp.name} as {img_node.image.colorspace_settings.name}; set Non-Color")
    if not any(m.type == "BEVEL" for m in obj.modifiers):
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        sharp = sum(1 for e in bm.edges if e.is_manifold and (e.calc_face_angle(0) or 0) > math.radians(60))
        bm.free()
        if sharp:
            add(name, None, "no-bevel", "warn", f"{sharp} sharp edges and no bevel (card: bevel)")

write_json(ctx, "material_audit.json", rows)  # noqa: F821
fails = [r for r in rows if r["severity"] == "fail"]
text = "; ".join(f"{r['object']}{'/' + r['material'] if r['material'] else ''} {r['kind']}: {r['detail']}" for r in rows) or "no flat values"
ctx.check("materials", "fail" if fails else "pass",  # noqa: F821
          f"materials: {len(fails)} fails, {len(rows) - len(fails)} warnings over {len(heroes)} objects · {text}")
