"""Job: list geometry problems after a build step, and compare with the step before.

Run with lib/scene-run.mjs run validate.py --in scene_vN.blend --out <root> [--args '<json>'].
Arguments:
    names        only these objects (default: every mesh)
    watertight   objects that must be closed solids: non-manifold edges on them are errors
    previous     path to the validate.json of the step before; volume and topology are compared with it
    changed      objects this step was meant to change; one whose volume and topology did not move is flagged
    tol          distance tolerance in metres (default 0.0005)

Severity: error fails the step (flipped normals, missing images, non-manifold on a watertight object, an expected
change that did not happen); warn is listed in the evidence (non-manifold elsewhere, loose parts, zero-area faces,
unapplied or negative scale, empty material slots, floating objects). Anything not measured is named as skipped.
"""
import json
import os

import bmesh
import bpy

from scene_io import r, world_bounds, write_json

args = ctx.args  # noqa: F821
tol = float(args.get("tol") or 0.0005)
watertight = set(args.get("watertight") or [])
changed = set(args.get("changed") or [])
names = args.get("names") or []
depsgraph = bpy.context.evaluated_depsgraph_get()
objs = [o for o in bpy.context.scene.objects if o.type == "MESH" and (not names or o.name in names)]

issues, skipped, stats = [], [], {}


def add(obj, kind, severity, detail):
    issues.append({"object": obj, "kind": kind, "severity": severity, "detail": detail})


bounds = {o.name: world_bounds(o, depsgraph, children=False) for o in objs}
for o in objs:
    ev = o.evaluated_get(depsgraph)
    me = ev.to_mesh()
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.transform(o.matrix_world)
    nm = [e for e in bm.edges if not e.is_manifold and not e.is_wire]
    flipped = [e for e in bm.edges if e.is_manifold and not e.is_contiguous]
    zero = [f for f in bm.faces if f.calc_area() < tol * tol]
    loose = [v for v in bm.verts if not v.link_edges] + [e for e in bm.edges if e.is_wire]
    islands, seen = 0, set()
    for v in bm.verts:
        if v.index in seen:
            continue
        islands += 1
        stack = [v]
        while stack:
            x = stack.pop()
            if x.index in seen:
                continue
            seen.add(x.index)
            stack += [e.other_vert(x) for e in x.link_edges]
    volume = abs(bm.calc_volume()) if not nm else None
    stats[o.name] = {"verts": len(bm.verts), "edges": len(bm.edges), "faces": len(bm.faces), "islands": islands,
                     "volume_m3": round(volume, 9) if volume is not None else None}
    if volume is None:
        skipped.append(f"{o.name}: volume (not closed)")
    if nm:
        add(o.name, "non-manifold", "error" if o.name in watertight else "warn", f"{len(nm)} non-manifold edges")
    if flipped:
        add(o.name, "flipped-normals", "error", f"{len(flipped)} edges join faces with opposite normals")
    if zero:
        add(o.name, "zero-area", "warn", f"{len(zero)} faces under {tol} m on a side")
    if loose:
        add(o.name, "loose", "warn", f"{len(loose)} loose vertices or wire edges")
    if islands > 1 and o.name in watertight:
        add(o.name, "parts", "warn", f"{islands} separate parts")
    if any(abs(abs(s) - 1) > 1e-4 for s in o.scale) or any(s < 0 for s in o.scale):
        add(o.name, "scale", "warn", f"object scale {r(o.scale, 4)} not applied")
    for i, slot in enumerate(o.material_slots):
        if slot.material is None:
            add(o.name, "empty-slot", "warn", f"material slot {i} is empty")
    b = bounds[o.name]
    if b and b[0][2] > tol * 10:
        below = [n for n, ob in bounds.items() if n != o.name and ob and ob[1][2] <= b[0][2] + tol * 10 and ob[1][2] >= b[0][2] - 0.05
                 and ob[0][0] <= b[1][0] and ob[1][0] >= b[0][0] and ob[0][1] <= b[1][1] and ob[1][1] >= b[0][1]]
        if not below:
            add(o.name, "floating", "warn", f"lowest point at {b[0][2]:.4f} m with nothing under it")
    bm.free()
    ev.to_mesh_clear()

for img in bpy.data.images:
    if img.source == "FILE" and not img.packed_file and img.filepath:
        if not os.path.exists(bpy.path.abspath(img.filepath)):
            add(img.name, "missing-image", "error", f"{img.filepath} not found")

previous = args.get("previous")
if previous:
    with open(previous) as f:
        before = json.load(f).get("stats", {})
    for name, now in stats.items():
        was = before.get(name)
        if not was:
            continue
        same = all(was.get(k) == now.get(k) for k in ("verts", "edges", "faces", "islands")) and was.get("volume_m3") == now.get("volume_m3")
        if same and name in changed:
            add(name, "no-op", "error", "this step was meant to change it, but its volume and topology are unchanged")
    for name in changed - set(stats):
        add(name, "no-op", "error", "expected to change, but it is not in the scene")
else:
    skipped.append("delta against the previous step (no previous validate.json given)")

errors = [i for i in issues if i["severity"] == "error"]
write_json(ctx, "validate.json", {"issues": issues, "skipped": skipped, "stats": stats})  # noqa: F821
summary = "; ".join(f"{i['object']} {i['kind']}: {i['detail']}" for i in issues) or "no issues"
ctx.check("geometry", "fail" if errors else "pass",  # noqa: F821
          f"validate.json: {len(errors)} errors, {len(issues) - len(errors)} warnings · {summary}"
          + (f" · skipped: {'; '.join(skipped)}" if skipped else ""))
