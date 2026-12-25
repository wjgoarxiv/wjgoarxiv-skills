"""Job: render a still or an image sequence at a ladder tier, one GPU render at a time.

Run with lib/scene-run.mjs run render.py --in scene_vN.blend --out <root> --tier draft|final --seed 1 --args '<json>':
    {"still": "still.png"}                                   one frame (the current frame, or "frame": n)
    {"sequence": "frames", "start": 1, "end": 120}          frames/frame_0001.png ...; existing frames are kept,
                                                             so a run that died resumes where it stopped
    {"sequence": ..., "estimate_only": true}                 render one frame, print the estimate, stop
    "scale": 50, "samples": 128, "engine": "CYCLES"          optional overrides
    "transparent": true                                      no sky or backdrop colour: a PNG with alpha
    {"objects": ["Cup", "Bowl"], "transparent": true, "hide": ["Floor"]}
                                                             one picture per object, objects/<name>.png, or with
                                                             "sequence" one folder of frames per object
An entry of "objects" is an object with its children, or a collection. All share the camera, the light, the seed and the
exposure; while one is rendered the others are hidden, so build them all at the same place. "hide" names what stays out
of every picture. An object that leaves the frame fails unless "edges_ok" is true; a transparent picture whose corners
are filled fails too.
Draft renders at half size with draft samples; final at full size. Cycles gets the ray budget from budget.py. Before a
sequence goes on, one frame is timed and `estimate: <s>/frame x <n> frames = <total>` is printed and recorded. The
receipt records the engine, the device that actually rendered, the size, the samples and the seconds per frame.
"""
import fcntl
import os
import re
import tempfile
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

from budget import apply_budget, line

LOCK = os.path.join(tempfile.gettempdir(), "3dscenes-render.lock")


def device_used(scene):
    if scene.render.engine != "CYCLES":
        return f"{scene.render.engine} (GPU through the viewport API)"
    if scene.cycles.device != "GPU":
        return "Cycles CPU"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    names = [d.name for d in prefs.devices if d.use and d.type != "CPU"]
    return f"Cycles GPU {prefs.compute_device_type}: {', '.join(names) or 'none enabled'}"


def prepare(ctx, scene, args):
    scene.render.engine = args.get("engine", scene.render.engine)
    scene.render.resolution_percentage = int(args.get("scale") or (100 if ctx.tier == "final" else 50))
    scene.render.image_settings.file_format = "PNG"
    if args.get("transparent"):
        scene.render.film_transparent = True
        scene.render.image_settings.color_mode = "RGBA"
    budget = None
    if scene.render.engine == "CYCLES":
        ctx.use_gpu()
        overrides = {k: args[k] for k in ("samples", "clamp_indirect", "clamp_direct", "adaptive_threshold") if k in args}
        budget = apply_budget(scene, ctx.tier, overrides)
        scene.cycles.seed = int(ctx.seed)
    elif "samples" in args:
        scene.eevee.taa_render_samples = int(args["samples"])
    return budget


def size_of(scene):
    p = scene.render.resolution_percentage / 100
    return round(scene.render.resolution_x * p), round(scene.render.resolution_y * p)


def render_frame(scene, frame, path):
    scene.frame_set(frame)
    scene.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    return time.time() - t


def members(name):
    """The objects one name stands for: a collection, or an object with everything below it."""
    if name in bpy.data.objects:
        top = bpy.data.objects[name]
        return [top, *top.children_recursive]
    if name in bpy.data.collections:
        return list(bpy.data.collections[name].all_objects)
    raise ValueError(f"no object or collection is called {name}")


def leaves_frame(scene, group):
    """True when a corner of a visible part's box is outside the picture or behind the camera."""
    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    for o in group:
        if o.hide_render or o.type not in {"MESH", "CURVE", "SURFACE", "FONT", "META", "CURVES", "VOLUME"}:
            continue
        e = o.evaluated_get(deps)
        for corner in e.bound_box:
            p = world_to_camera_view(scene, scene.camera, e.matrix_world @ Vector(corner))
            if not (0 <= p.x <= 1 and 0 <= p.y <= 1 and p.z > 0):
                return True
    return False


def corner_alpha(path):
    image = bpy.data.images.load(path, check_existing=False)
    w, h = image.size
    alpha = [image.pixels[(y * w + x) * 4 + 3] for x, y in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1))]
    bpy.data.images.remove(image)
    return max(alpha)


def conditions(scene):
    """What must be the same for every object: the camera, the exposure and the seed."""
    camera = [round(v, 5) for row in scene.camera.matrix_world for v in row]
    return {"camera": camera, "lens": round(scene.camera.data.lens, 4), "exposure": round(scene.view_settings.exposure, 4),
            "seed": scene.cycles.seed if scene.render.engine == "CYCLES" else None}


def run_objects(ctx, scene, args, facts):
    names = list(args["objects"])
    files = {n: re.sub(r"[^\w.-]+", "-", n) for n in names}
    if not names or len(set(files.values())) != len(names):
        raise ValueError("objects needs at least one name, and no name twice")
    groups = {n: members(n) for n in names}
    for a in names:
        for b in names:
            if a < b and set(groups[a]) & set(groups[b]):
                raise ValueError(f"{a} and {b} share an object: name the parts once")
    for name in args.get("hide", []):
        for o in members(name):
            o.hide_render = True
    was = {o: o.hide_render for g in groups.values() for o in g}
    frames = [int(args.get("frame", scene.frame_current))]
    if "sequence" in args:
        frames = list(range(int(args.get("start", scene.frame_start)), int(args.get("end", scene.frame_end)) + 1))
        folder = os.path.join(ctx.root, args["sequence"])
        path = {(n, f): os.path.join(folder, files[n], f"frame_{f:04d}.png") for n in names for f in frames}
    else:
        folder = os.path.join(ctx.run_dir, "objects")
        path = {(n, f): os.path.join(folder, f"{files[n]}.png") for n in names for f in frames}
    todo = [key for key in path if not os.path.exists(path[key])]
    secs, first, cut, filled, moved = [], {}, [], [], []

    def show(name):
        for n, group in groups.items():
            for o in group:
                o.hide_render = was[o] if n == name else True

    if todo:
        # A first render also loads kernels and textures. A tiny one takes that time, so the estimate is honest.
        show(todo[0][0])
        keep = scene.render.resolution_percentage
        scene.render.resolution_percentage = max(1, keep // 10)
        render_frame(scene, todo[0][1], os.path.join(tempfile.mkdtemp(prefix="3dscenes-warm-"), "warm.png"))
        scene.render.resolution_percentage = keep
    for i, (name, f) in enumerate(todo):
        show(name)
        os.makedirs(os.path.dirname(path[name, f]), exist_ok=True)
        scene.frame_set(f)
        if leaves_frame(scene, groups[name]):
            cut.append(f"{name} frame {f}")
        now = conditions(scene)
        if first.setdefault(f, now) != now:
            moved.append(name)
        secs.append(render_frame(scene, f, path[name, f]))
        if args.get("transparent") and corner_alpha(path[name, f]) > 0.004:
            filled.append(name)
        if i == 0:
            est = (f"estimate: {secs[0]:.2f} s/frame x {len(names)} objects x {len(frames)} frames = {secs[0] * len(todo) / 60:.1f} min "
                   f"({len(path) - len(todo)} already rendered)")
            print(est, flush=True)
            ctx.check("estimate", "pass", est)
            if args.get("estimate_only"):
                break
    for o, hidden in was.items():
        o.hide_render = hidden
    if "sequence" in args:
        ctx.output(folder, "frames")
    else:
        for n in names:
            if os.path.exists(path[n, frames[0]]):
                ctx.output(path[n, frames[0]], "render")
    done = sum(os.path.exists(p) for p in path.values())
    ctx.check("objects", "fail" if moved else "pass",
              f"objects: the camera or the exposure changed for {', '.join(sorted(set(moved)))}" if moved
              else f"objects: same camera, exposure and seed for {', '.join(names)} · " + " · ".join(f"{k} {v}" for k, v in (first.get(frames[0]) or conditions(scene)).items()))
    if cut and not args.get("edges_ok"):
        ctx.check("framing", "fail", f"objects: {', '.join(cut[:6])} leaves the frame")
    if filled:
        ctx.check("alpha", "fail", f"objects: the corners behind {', '.join(sorted(set(filled)))} are not transparent; name the floor or backdrop in \"hide\"")
    per = sum(secs) / len(secs) if secs else 0.0
    ctx.check("render", "pass" if done == len(path) or args.get("estimate_only") else "fail",
              f"render: {ctx.tier} objects {done}/{len(path)} pictures {facts} · {per:.2f} s/frame · {sum(secs):.1f} s in all")


def run(ctx, args):
    scene = bpy.context.scene
    with open(LOCK, "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        budget = prepare(ctx, scene, args)
        if budget:
            ctx.check("budget", "pass", line(budget))
        w, h = size_of(scene)
        samples = scene.cycles.samples if scene.render.engine == "CYCLES" else scene.eevee.taa_render_samples
        if "objects" in args:
            run_objects(ctx, scene, args, f"{w}x{h} · {scene.render.engine} · {device_used(scene)} · samples {samples}")
            return
        if "still" in args:
            path = os.path.join(ctx.run_dir, args["still"])
            secs = render_frame(scene, int(args.get("frame", scene.frame_current)), path)
            ctx.output(path, "render")
            ctx.check("render", "pass", f"render: {ctx.tier} still {w}x{h} · {scene.render.engine} · {device_used(scene)} · "
                                        f"samples {samples} · {secs:.2f} s/frame")
            return
        folder = os.path.join(ctx.root, args["sequence"])
        os.makedirs(folder, exist_ok=True)
        start, end = int(args.get("start", scene.frame_start)), int(args.get("end", scene.frame_end))
        frames = list(range(start, end + 1))
        todo = [f for f in frames if not os.path.exists(os.path.join(folder, f"frame_{f:04d}.png"))]
        secs = []
        for i, f in enumerate(todo):
            secs.append(render_frame(scene, f, os.path.join(folder, f"frame_{f:04d}.png")))
            if i == 0:
                est = f"estimate: {secs[0]:.2f} s/frame x {len(todo)} frames = {secs[0] * len(todo) / 60:.1f} min ({len(frames) - len(todo)} already rendered)"
                print(est, flush=True)
                ctx.check("estimate", "pass", est)
                if args.get("estimate_only"):
                    break
        per = sum(secs) / len(secs) if secs else 0.0
        ctx.output(folder, "frames")
        done = sum(1 for f in frames if os.path.exists(os.path.join(folder, f"frame_{f:04d}.png")))
        ctx.check("render", "pass" if done == len(frames) or args.get("estimate_only") else "fail",
                  f"render: {ctx.tier} sequence {done}/{len(frames)} frames {w}x{h} · {scene.render.engine} · "
                  f"{device_used(scene)} · samples {samples} · {per:.2f} s/frame")


if __name__ == "__main__":
    run(ctx, ctx.args)  # noqa: F821
