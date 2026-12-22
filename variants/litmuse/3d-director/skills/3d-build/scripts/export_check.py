"""Job: export a scene to glTF and prove the file by importing it back in a second run.

Two modes, run by scripts/export.mjs (or by hand through lib/scene-run.mjs):
    {"mode": "export", "file": "/abs/chair.glb", "objects": ["chair"]}   writes the file and export_spec.json
    {"mode": "verify", "file": "/abs/chair.glb", "spec": "/abs/export_spec.json", "tol": 0.01}
The export sets units and axes explicitly (metres, +Y up in the file, modifiers applied). The verify run starts from an
empty scene, imports the file, and compares extents in metres, triangle counts, material names and UV layers per
mesh with the spec; it writes export_check.json, names the importer it used, and fails on any mismatch.
"""
import json
import os

import bpy

from scene_io import r, write_json

args = ctx.args  # noqa: F821
mode = args.get("mode")
dg = bpy.context.evaluated_depsgraph_get


def mesh_rows(objs):
    rows = {}
    for o in objs:
        if o.type != "MESH":
            continue
        ev = o.evaluated_get(dg())
        me = ev.to_mesh()
        mw = ev.matrix_world
        pts = [mw @ v.co for v in me.vertices]
        lo = [min(p[i] for p in pts) for i in range(3)] if pts else [0, 0, 0]
        hi = [max(p[i] for p in pts) for i in range(3)] if pts else [0, 0, 0]
        rows[o.name] = {"extent_m": r([hi[i] - lo[i] for i in range(3)]), "tris": sum(len(p.vertices) - 2 for p in me.polygons),
                        "materials": sorted(s.material.name for s in o.material_slots if s.material), "uv_layers": len(me.uv_layers)}
        ev.to_mesh_clear()
    return rows


def importer():
    try:
        import addon_utils
        for m in addon_utils.modules():
            if m.__name__.endswith("io_scene_gltf2"):
                return f"glTF importer {'.'.join(map(str, m.bl_info.get('version', ())))}"
    except Exception:
        pass
    return "glTF importer (version unknown)"


if mode == "export":
    names = args.get("objects") or []
    objs = [o for o in bpy.context.scene.objects if not names or o.name in names]
    for o in bpy.context.scene.objects:
        o.select_set(o in objs)
    bpy.ops.export_scene.gltf(filepath=args["file"], export_format="GLB", use_selection=bool(names), export_apply=True, export_yup=True)
    spec_path = write_json(ctx, "export_spec.json", {"file": args["file"], "meshes": mesh_rows(objs)})  # noqa: F821
    ctx.output(args["file"], "export")  # noqa: F821
    ctx.check("export", "pass", f"wrote {os.path.basename(args['file'])} and {os.path.basename(spec_path)}")  # noqa: F821
elif mode == "verify":
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=args["file"])
    with open(args["spec"]) as f:
        spec = json.load(f)["meshes"]
    got = mesh_rows(bpy.context.scene.objects)
    tol = float(args.get("tol") or 0.01)
    problems = []
    for name, want in spec.items():
        have = got.get(name)
        if not have:
            problems.append(f"{name}: missing after import")
            continue
        for i, axis in enumerate("xyz"):
            a, b = want["extent_m"][i], have["extent_m"][i]
            if abs(a - b) > max(tol * max(a, b), 0.001):
                problems.append(f"{name}: {axis} extent {b:.4f} m, source {a:.4f} m (x{b / a if a else float('inf'):.3g})")
        if have["tris"] != want["tris"]:
            problems.append(f"{name}: {have['tris']} triangles, source {want['tris']}")
        if have["materials"] != want["materials"]:
            problems.append(f"{name}: materials {have['materials']}, source {want['materials']}")
        if want["uv_layers"] and not have["uv_layers"]:
            problems.append(f"{name}: UVs lost")
    report = {"file": args["file"], "importer": importer(), "problems": problems, "meshes": got}
    write_json(ctx, "export_check.json", report)  # noqa: F821
    ctx.check("export_check", "fail" if problems else "pass",  # noqa: F821
              f"export_check.json ({report['importer']}): " + ("; ".join(problems) if problems else f"{len(spec)} meshes match"))
else:
    raise ValueError('mode must be "export" or "verify"')
