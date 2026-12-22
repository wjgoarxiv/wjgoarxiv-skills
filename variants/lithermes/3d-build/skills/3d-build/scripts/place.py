"""Job: normalise placed assets to real size, ground them and check them against their neighbours.

Run with lib/scene-run.mjs run place.py --in scene_vN.blend --out scene_vN+1.blend --args '<json>':
    {"items": [{"name": "chair", "size_m": {"z": 0.9}, "support": "floor", "at": [1.2, 0.4], "facing_deg": 90}]}
size_m takes one axis (x, y, z or max) from the brief; the object and its children scale uniformly so that axis
matches. support names the object it stands on (its top at that spot), or leave it out for the ground at z = 0.
at moves the footprint centre in x, y; facing_deg turns it about world z from the orientation it came in with.
A single mesh gets its scale baked into the data and its origin moved to bottom-centre. Each item prints one
`placed:` line; the receipt fails an item that missed its size or its support by more than the tolerance.
"""
import math

import bpy
from mathutils import Matrix, Vector

from scene_io import world_bounds, write_json

args = ctx.args  # noqa: F821
tol = float(args.get("tol") or 0.001)
AX = {"x": 0, "y": 1, "z": 2}
rows = []


def bounds(o):
    bpy.context.view_layer.update()
    return world_bounds(o, bpy.context.evaluated_depsgraph_get())


def overlap(a, b, eps=0.002):
    return all(min(a[1][i], b[1][i]) - max(a[0][i], b[0][i]) > eps for i in range(3))


for item in args.get("items", []):
    obj = bpy.data.objects.get(item["name"])
    if obj is None:
        rows.append({"name": item["name"], "ok": False, "line": f"placed: fail {item['name']} not in the scene"})
        continue
    b = bounds(obj)
    if "facing_deg" in item:
        # Turn about world Z from the orientation as it came in, so imported roots with a Y-up fix keep it.
        obj.matrix_world = Matrix.Rotation(math.radians(item["facing_deg"]), 4, "Z") @ obj.matrix_world
        b = bounds(obj)
    size = item.get("size_m") or {}
    if size:
        axis, target = next(iter(size.items()))
        dims = [b[1][i] - b[0][i] for i in range(3)]
        measured = max(dims) if axis == "max" else dims[AX[axis]]
        k = target / measured
        obj.scale = obj.scale * k
        if obj.type == "MESH" and not obj.children and obj.data.users == 1:
            obj.data.transform(Matrix.Diagonal(Vector(obj.scale)).to_4x4())
            obj.scale = (1, 1, 1)
        b = bounds(obj)
    if obj.type == "MESH" and not obj.children and obj.data.users == 1:
        base = Vector(((b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2, b[0][2]))
        local = obj.matrix_world.inverted() @ base
        obj.data.transform(Matrix.Translation(-local))
        obj.location = base
        b = bounds(obj)
    support_z, support = 0.0, item.get("support")
    if support:
        s = bpy.data.objects.get(support)
        sb = bounds(s) if s else None
        support_z = sb[1][2] if sb else 0.0
    at = item.get("at")
    move = Vector(((at[0] - (b[0][0] + b[1][0]) / 2) if at else 0, (at[1] - (b[0][1] + b[1][1]) / 2) if at else 0, support_z - b[0][2]))
    obj.location = obj.location + move
    b = bounds(obj)
    dims = [b[1][i] - b[0][i] for i in range(3)]
    gap = b[0][2] - support_z
    size_ok = True
    if size:
        measured = max(dims) if axis == "max" else dims[AX[axis]]
        size_ok = abs(measured - target) <= max(tol, 0.01 * target)
    own = set(obj.children_recursive)
    hits = [o.name for o in bpy.context.scene.objects if o is not obj and o not in own and o.name != support
            and o.type == "MESH" and (ob := bounds(o)) and overlap(b, ob)]
    ok = size_ok and abs(gap) <= tol
    line = (f"placed: {'pass' if ok else 'fail'} {obj.name} {' x '.join(f'{d:.3f}' for d in dims)} m on {support or 'ground'}"
            f" (gap {gap:.4f} m), " + (f"turned {item['facing_deg']} deg about z" if "facing_deg" in item else "orientation as imported")
            + (f", intersects {', '.join(hits)}" if hits else ""))
    print(line)
    rows.append({"name": obj.name, "ok": ok, "dims_m": dims, "gap_m": gap, "intersects": hits, "line": line})

write_json(ctx, "placed.json", rows)  # noqa: F821
bad = [r for r in rows if not r["ok"]]
warn = [r for r in rows if r.get("intersects")]
ctx.check("placed", "fail" if bad else ("degraded" if warn else "pass"),  # noqa: F821
          " · ".join(r["line"] for r in rows) or "placed: nothing to place")
