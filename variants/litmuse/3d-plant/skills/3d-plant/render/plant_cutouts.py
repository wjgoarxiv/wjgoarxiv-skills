"""Pictures of the plant's parts for the drawing they came from: each piece of equipment, inline item and instrument alone on a
transparent ground, seen square-on enough that its ports lie where a line can meet them. lit-schematic's pictures.mjs puts them
on the lines of the P&ID in place of the symbols.

parts.json (schema lit.part-pictures.v1) gives, per part: file, px [w, h], mm [w, h] (the picture's size in the real world), ports
{name: [x, y]} as fractions from the picture's top left (inline items and instruments: `axis`, the point on the line), role and kind.
A part with no tag finds its symbol by its kind and its place in the order they were drawn."""
import json
import math
import os

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

import plant_scene as ps

SCHEMA = "lit.part-pictures.v1"
MARGIN = 1.02


def view_direction(role, size, ports_dir_x):
    """From the part to the camera, in the part's own frame (front -Y): equipment from the front, a little from the side its ports are on
    and above, tall things flatter; valves and instruments square on, so the line runs level through them."""
    if role == "inline":
        return Vector((0, -1, 0.26))
    if role == "instrument":
        return Vector((0, -1, 0.12))
    side = -1 if ports_dir_x < 0 else 1
    if size.z > 2.2 * max(size.x, size.y):
        return Vector((0.25 * side, -1, 0.14))
    return Vector((0.42 * side, -1, 0.34))


def line_ends(assembly, graph):
    """{part id: {port name: (point in metres, outward direction)}} for every line that ends on a port of that part."""
    boxes = {p["id"]: p["box"] for p in assembly["parts"]}
    out = {}

    def gap(point, box):
        return sum(max(box[i] - point[i], 0, point[i] - box[i + 3]) ** 2 for i in range(3))
    for g in graph.get("lines", []):
        run = assembly["lines"].get(g["id"])
        if not run or len(run["points"]) < 2:
            continue
        for end in ("from", "to"):
            ref, name = (g.get(end) or {}).get("ref"), (g.get(end) or {}).get("port")
            if ref not in boxes or not name:
                continue
            a, b = sorted((run["points"][:2], run["points"][-1:-3:-1]), key=lambda e: gap(e[0], boxes[ref]))[0]
            out.setdefault(ref, {})[name] = (Vector(a) * ps.MM, (Vector(b) - Vector(a)).normalized())
    return out


def cut(scene, assembly, graph, plan, out_dir, px=(1200, 520), only=None):
    """Renders the pictures into `out_dir` and writes parts.json. The room lights them and is not seen. Returns the parts done."""
    os.makedirs(out_dir, exist_ok=True)
    room = bpy.data.collections.get("Room")
    for o in room.objects if room else []:
        o.visible_camera = False
    scene.render.film_transparent = True
    scene.cycles.film_transparent_glass = True
    scene.render.image_settings.color_mode, scene.render.image_settings.compression = "RGBA", 100
    cam = bpy.data.objects.new("cam-cutout", bpy.data.cameras.new("cam-cutout"))
    cam.data.type = "ORTHO"
    cam.data.clip_start = 0.01
    scene.collection.objects.link(cam)
    scene.camera = cam

    place = {p["id"]: p for p in plan["parts"]}
    ends = line_ends(assembly, graph)
    dressed = {}
    for o in bpy.data.objects:
        if o.type not in ("MESH", "FONT", "CURVE") or (room and o.name in room.objects):
            continue
        # a solid is `<owner>.<n> <material>`, what a cell holds is `contents:<owner>-...`, a lit screen carries its owner
        owner = ps.leaf_info(o)[0] or o.get("plant_screen") or (o.name[9:].rsplit("-", 1)[0].removesuffix("-lamp") if o.name.startswith("contents:") else None)
        dressed.setdefault(owner, []).append(o)
    everything = [o for objs in dressed.values() for o in objs]
    done = {}
    for part in assembly["parts"]:
        pid, role = part["id"], part["role"]
        if role not in ("equipment", "inline", "instrument") or pid not in dressed or (only and pid not in only):
            continue
        for o in everything:
            o.hide_render = True
        for o in dressed[pid]:
            o.hide_render = False
        here = place.get(pid, {"at": [0, 0, 0], "rotZ": 0})
        turn = Matrix.Rotation(math.radians(here.get("rotZ") or 0), 3, "Z")
        lo, hi = Vector(part["box"][:3]) * ps.MM, Vector(part["box"][3:]) * ps.MM
        ports = ends.get(pid, {})
        lean = sum((turn.transposed() @ d).x for _, d in ports.values())
        d = (turn @ view_direction(role, hi - lo, lean)).normalized()
        cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        bpy.context.view_layer.update()
        r = cam.matrix_world.to_3x3()
        pts = [r.transposed() @ (o.matrix_world @ v.co) for o in dressed[pid] if o.type == "MESH" for v in o.data.vertices]
        x0, x1 = min(p.x for p in pts), max(p.x for p in pts)
        y0, y1 = min(p.y for p in pts), max(p.y for p in pts)
        cam.location = r @ Vector(((x0 + x1) / 2, (y0 + y1) / 2, max(p.z for p in pts) + 1.0))
        cam.data.clip_end = max(p.z for p in pts) - min(p.z for p in pts) + 2.0
        w, h = (x1 - x0) * MARGIN, (y1 - y0) * MARGIN
        k = px[0 if role == "equipment" else 1] / max(w, h)
        scene.render.resolution_x, scene.render.resolution_y = max(8, round(w * k)), max(8, round(h * k))
        cam.data.ortho_scale = max(w, h)
        bpy.context.view_layer.update()

        def seen(point):
            v = world_to_camera_view(scene, cam, point)
            return [round(v.x, 4), round(1 - v.y, 4)]
        done[pid] = {"file": f"{pid}.png", "px": [scene.render.resolution_x, scene.render.resolution_y], "mm": [round(w * 1000, 1), round(h * 1000, 1)],
                     "ports": {n: seen(p) for n, (p, _) in ports.items()}, "role": role, "kind": part["kind"]}
        if role != "equipment":
            done[pid]["axis"] = seen(Vector(here["at"]) * ps.MM)
        scene.render.filepath = os.path.join(out_dir, f"{pid}.png")
        bpy.ops.render.render(write_still=True)
    with open(os.path.join(out_dir, "parts.json"), "w") as f:
        json.dump({"schema": SCHEMA, "parts": done}, f, indent=1)
    return done
