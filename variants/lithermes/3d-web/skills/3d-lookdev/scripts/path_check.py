"""Job: check a camera move over its whole range, not just the frames someone looked at.

Run with lib/scene-run.mjs run path_check.py --in scene_vN.blend --out <root> --args '<json>':
    must_see   object names that must stay whole in frame (required; or "brief": path to brief.json, whose objects
               with must_see true are used, matched by id or id.xxx)
    start, end frame range (default: the scene's)      samples   frames sampled evenly (default 48)
    safe       safe-area margins [left, right, bottom, top] as frame fractions (default 0.05 each; asymmetric is fine)
    fill       allowed share of the safe area per object [min, max] (default [0.02, 1.0])
    near       [metres, share]: fail a frame where things closer than that hide more than that share of the picture (a walk
               past a cabinet or a post; default off, a close-up is near by intent)
    loop       true for a loop: the last frame must flow into the first without a jump
    sheet      false to skip the low-size Workbench frames for the contact sheet (default: render them)
For each sampled frame and object it reports cut edges, safe-area fill, near/far clipping, the object behind the
camera, and the camera inside any mesh. Writes path_report.json, path_frames/ and one `path:` check.
"""
import json
import os

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from scene_io import world_bounds, write_json

args = ctx.args  # noqa: F821
scene = bpy.context.scene
cam = scene.camera
if cam is None:
    raise ValueError("the scene has no active camera")

names = list(args.get("must_see") or [])
if args.get("brief"):
    with open(args["brief"]) as f:
        brief = json.load(f)
    ids = [o["id"] for o in brief.get("objects", []) if o.get("must_see")]
    names += [o.name for o in scene.objects for i in ids if o.name == i or o.name.startswith(i + ".")]
names = sorted(set(names))
if not names:
    raise ValueError("path_check needs a must-see list (must_see or brief) for a camera move")
missing = [n for n in names if n not in bpy.data.objects]
if missing:
    raise ValueError(f"must-see objects not in the scene: {', '.join(missing)}")

start, end = int(args.get("start", scene.frame_start)), int(args.get("end", scene.frame_end))
n = max(2, int(args.get("samples", 48)))
frames = sorted({round(start + (end - start) * i / (n - 1)) for i in range(n)})
sl, sr, sb, st = args.get("safe") or [0.05, 0.05, 0.05, 0.05]
fill_min, fill_max = args.get("fill") or [0.02, 1.0]
near_m, near_max = args.get("near") or [0.0, 1.0]
clip_s, clip_e = cam.data.clip_start, cam.data.clip_end


def points(obj, dg, limit=4000):
    pts = []
    for o in [obj] + list(obj.children_recursive):
        if o.type != "MESH":
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        step = max(1, len(me.vertices) // limit)
        pts += [ev.matrix_world @ me.vertices[i].co for i in range(0, len(me.vertices), step)]
        ev.to_mesh_clear()
    if not pts:
        b = world_bounds(obj, dg)
        if b:
            pts = [Vector((x, y, z)) for x in (b[0][0], b[1][0]) for y in (b[0][1], b[1][1]) for z in (b[0][2], b[1][2])]
    return pts


def inside_mesh(o, p, dg):
    """True when point p sits inside the closed mesh o (odd number of hits along one ray)."""
    b = world_bounds(o, dg, children=False)
    if not b or not all(b[0][i] <= p[i] <= b[1][i] for i in range(3)):
        return False
    ev = o.evaluated_get(dg)
    tree = BVHTree.FromObject(ev, dg)
    inv = ev.matrix_world.inverted()
    origin, d = inv @ p, (inv.to_3x3() @ Vector((0.5774, 0.5774, 0.5774))).normalized()
    hits = 0
    while hits < 64:
        loc, _n, _i, _dist = tree.ray_cast(origin, d)
        if loc is None:
            break
        hits += 1
        origin = loc + d * 1e-5
    return hits % 2 == 1


def blocked(dg):
    """Share of a 16 x 9 grid of view rays that meet something nearer than `near_m`, and what most of them meet."""
    tr, br, bl, tl = (cam.matrix_world @ v for v in cam.data.view_frame(scene=scene))
    eye, hit = cam.matrix_world.translation, {}
    for i in range(16):
        for j in range(9):
            u, v = (i + 0.5) / 16, (j + 0.5) / 9
            d = (bl.lerp(br, u).lerp(tl.lerp(tr, u), v) - eye).normalized()
            ok, _, _, _, ob, _ = scene.ray_cast(dg, eye, d, distance=near_m)
            if ok:
                hit[ob.name] = hit.get(ob.name, 0) + 1
    return sum(hit.values()) / 144, max(hit, key=hit.get, default="")


rows, fails, cam_track = [], [], []
for f in frames:
    scene.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get()
    cam_track.append((f, cam.matrix_world.translation.copy(), cam.matrix_world.to_quaternion()))
    cam_pos = cam.matrix_world.translation
    inside = [o.name for o in scene.objects if o.type == "MESH" and not o.hide_render and inside_mesh(o, cam_pos, dg)]
    if inside:
        fails.append(f"frame {f}: camera inside {', '.join(inside)}")
    if near_m:
        share, what = blocked(dg)
        if share > near_max:
            fails.append(f"frame {f}: {what} stands within {near_m} m of the lens and hides {share:.0%} of the picture (allowed {near_max:.0%})")
    for name in names:
        obj = bpy.data.objects[name]
        pts = [world_to_camera_view(scene, cam, p) for p in points(obj, dg)]
        front = [p for p in pts if p.z > 0]
        row = {"frame": f, "object": name}
        if not front:
            row["status"] = "behind"
            fails.append(f"frame {f}: {name} is behind the camera")
        else:
            out = [p for p in front if not (0 <= p.x <= 1 and 0 <= p.y <= 1)]
            near = [p for p in front if p.z < clip_s]
            far = [p for p in front if p.z > clip_e]
            xs = [min(max(p.x, 0), 1) for p in front]
            ys = [min(max(p.y, 0), 1) for p in front]
            safe_w, safe_h = 1 - sl - sr, 1 - sb - st
            share = ((max(xs) - min(xs)) * (max(ys) - min(ys))) / (safe_w * safe_h)
            outside_safe = min(xs) < sl or max(xs) > 1 - sr or min(ys) < sb or max(ys) > 1 - st
            row.update({"cut_share": round(len(out) / len(front), 4), "fill": round(share, 4), "outside_safe": outside_safe,
                        "clipped_near": len(near), "clipped_far": len(far), "behind_share": round(1 - len(front) / len(pts), 4)})
            if len(out) == len(front):
                fails.append(f"frame {f}: {name} is out of frame")
            elif out or len(front) < len(pts):
                fails.append(f"frame {f}: {name} cut at the frame edge ({len(out) + len(pts) - len(front)} of {len(pts)} points outside)")
            if near or far:
                fails.append(f"frame {f}: {name} clipped by the camera's {'near' if near else 'far'} plane")
            if share < fill_min or share > fill_max:
                fails.append(f"frame {f}: {name} fills {share:.0%} of the safe area (allowed {fill_min:.0%}-{fill_max:.0%})")
            row["status"] = "ok"
        rows.append(row)

loop_note = ""
if args.get("loop") and len(cam_track) > 2:
    scene.frame_set(end)
    p_end = cam.matrix_world.translation.copy()
    scene.frame_set(start)
    p_start = cam.matrix_world.translation.copy()
    steps = []
    for f in range(start, end):
        scene.frame_set(f)
        a = cam.matrix_world.translation.copy()
        scene.frame_set(f + 1)
        steps.append((cam.matrix_world.translation - a).length)
    mean_step = sum(steps) / len(steps) if steps else 0
    seam = (p_start - p_end).length
    loop_note = f", loop seam {seam:.4f} m vs mean step {mean_step:.4f} m"
    if seam > 3 * mean_step + 1e-4:
        fails.append(f"loop pops at the seam: the camera jumps {seam:.3f} m from frame {end} to {start} (mean step {mean_step:.3f} m)")

if args.get("sheet", True):
    folder = os.path.join(ctx.run_dir, "path_frames")  # noqa: F821
    os.makedirs(folder, exist_ok=True)
    r = scene.render
    keep = (r.engine, r.resolution_percentage, r.filepath)
    r.engine, r.resolution_percentage = "BLENDER_WORKBENCH", max(1, round(32000 / max(1, r.resolution_x)))
    for f in frames:
        scene.frame_set(f)
        r.filepath = os.path.join(folder, f"f_{f:04d}.png")
        bpy.ops.render.render(write_still=True)
    r.engine, r.resolution_percentage, r.filepath = keep
    ctx.output(folder, "frames")  # noqa: F821

write_json(ctx, "path_report.json", {"frames": frames, "must_see": names, "rows": rows, "fails": fails})  # noqa: F821
uniq = list(dict.fromkeys(x.split(": ", 1)[1] for x in fails))
cut_frames = sorted({int(x.split()[1].rstrip(":")) for x in fails if x.startswith("frame ")})
summary = (f"path: {'fail' if fails else 'pass'} {len(frames)} frames {start}-{end} x {len(names)} must-see objects{loop_note}"
           + (f" · failing frames {cut_frames[0]}-{cut_frames[-1]} ({len(cut_frames)} sampled) · " + "; ".join(uniq[:6]) if fails else ""))
ctx.check("path", "fail" if fails else "pass", summary)  # noqa: F821
