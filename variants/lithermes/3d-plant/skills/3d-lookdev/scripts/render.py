"""Job: render a still or an image sequence at a ladder tier, one GPU render at a time.

Run with lib/scene-run.mjs run render.py --in scene_vN.blend --out <root> --tier draft|final --seed 1 --args '<json>':
    {"still": "still.png"}                                   one frame (the current frame, or "frame": n)
    {"sequence": "frames", "start": 1, "end": 120}          frames/frame_0001.png ...; existing frames are kept,
                                                             so a run that died resumes where it stopped
    {"sequence": ..., "estimate_only": true}                 render one frame, print the estimate, stop
    "scale": 50, "samples": 128, "engine": "CYCLES"          optional overrides
Draft renders at half size with draft samples; final at full size. Cycles gets the ray budget from budget.py. Before a
sequence goes on, one frame is timed and `estimate: <s>/frame x <n> frames = <total>` is printed and recorded. The
receipt records the engine, the device that actually rendered, the size, the samples and the seconds per frame.
"""
import fcntl
import os
import tempfile
import time

import bpy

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


def run(ctx, args):
    scene = bpy.context.scene
    with open(LOCK, "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        budget = prepare(ctx, scene, args)
        if budget:
            ctx.check("budget", "pass", line(budget))
        w, h = size_of(scene)
        samples = scene.cycles.samples if scene.render.engine == "CYCLES" else scene.eevee.taa_render_samples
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
