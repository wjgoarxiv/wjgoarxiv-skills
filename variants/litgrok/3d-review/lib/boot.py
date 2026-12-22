"""Runs inside Blender around one job script (started by lib/scene-run.mjs, never by hand).

It writes probe.json (Blender version, render engine ids, devices, feature flags) into the run folder, gives the job a
`ctx` object, runs it, saves the scene to --save when one is given, and writes job_result.json with the checks and
outputs the job reported. Any exception becomes one `@@3dscenes` JSON line with its type, message and the traceback
lines that fall inside the job file, then the process exits 3.

A job script uses:
    ctx.args        dict of the job's own arguments (from --args JSON)
    ctx.run_dir     the fresh run folder for this call; write renders and reports here
    ctx.root        the scene root (where runs/ and probe.json live)
    ctx.tier        "draft" or "final"
    ctx.seed        integer seed for anything random
    ctx.probe       the probe dict
    ctx.check(name, status, evidence)   status is "pass", "fail" or "degraded"
    ctx.output(path, kind)              kind: still, frame, clip, export, mesh, plate, texture, report
    ctx.use_gpu()   switches Cycles to the best GPU backend the probe found and returns the device actually used
"""
import json
import os
import re
import runpy
import sys
import time
import traceback

sys.dont_write_bytecode = True  # no __pycache__ inside the installed plugin

import bpy

TAG = "@@3dscenes"


def emit(obj):
    sys.stdout.write(f"{TAG} {json.dumps(obj)}\n")
    sys.stdout.flush()


def parse(argv):
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    out = {}
    for i in range(0, len(args) - 1, 2):
        out[args[i].lstrip("-")] = args[i + 1]
    return out


def enum_ids(obj, prop):
    """Valid values of an enum property on a live object. Many enums (engines, view transforms, device backends) are
    filled at run time, so the type's static item list is empty; assigning a bad value makes Blender list them."""
    try:
        setattr(obj, prop, "__3dscenes_probe__")
    except TypeError as e:
        found = re.search(r"in \((.*)\)", str(e))
        if found:
            return re.findall(r"'([^']+)'", found.group(1))
    except Exception:
        pass
    try:
        return [e.identifier for e in obj.bl_rna.properties[prop].enum_items]
    except Exception:
        return []


def probe():
    p = {"blender": bpy.app.version_string, "version": list(bpy.app.version)}
    p["engines"] = enum_ids(bpy.context.scene.render, "engine")
    p["view_transforms"] = enum_ids(bpy.context.scene.view_settings, "view_transform")
    devices, backends = [], []
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        backends = enum_ids(prefs, "compute_device_type")
        for backend in backends:
            if backend == "NONE":
                continue
            try:
                prefs.compute_device_type = backend
                prefs.refresh_devices()
                devices += [{"name": d.name, "type": d.type} for d in prefs.devices if d.type == backend]
            except Exception:
                pass
    except Exception:
        pass
    p["cycles_backends"] = backends
    p["devices"] = devices
    def has(t, prop):
        return prop in t.bl_rna.properties

    p["features"] = {
        "compositing_node_group": has(bpy.types.Scene, "compositing_node_group"),
        "scene_node_tree": has(bpy.types.Scene, "node_tree"),
        "mesh_use_auto_smooth": has(bpy.types.Mesh, "use_auto_smooth"),
        "strips": has(bpy.types.SequenceEditor, "strips"),
        "light_temperature": has(bpy.types.Light, "temperature"),
        "compositor_nodes": sorted(n for n in dir(bpy.types) if n.startswith("CompositorNode")),
    }
    return p


class Ctx:
    def __init__(self, opts, probe_data):
        self.args = json.loads(opts.get("args") or "{}")
        self.run_dir = opts["run"]
        self.root = opts.get("root") or self.run_dir
        self.tier = opts.get("tier") or "draft"
        self.seed = int(opts.get("seed") or 0)
        self.probe = probe_data
        self.checks = []
        self.outputs = []
        self.device = None

    def check(self, name, status, evidence=""):
        if status not in ("pass", "fail", "degraded"):
            raise ValueError(f"check {name}: status must be pass, fail or degraded, not {status}")
        self.checks.append({"name": name, "status": status, "evidence": str(evidence)})
        emit({"type": "check", "name": name, "status": status, "evidence": str(evidence)})
        sys.stdout.flush()

    def output(self, path, kind):
        self.outputs.append({"path": os.path.abspath(path), "kind": kind})

    def use_gpu(self):
        scene = bpy.context.scene
        found = [d for d in self.probe.get("devices", []) if d["type"] != "CPU"]
        if not found:
            scene.cycles.device = "CPU"
            self.device = "CPU"
            return self.device
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = found[0]["type"]
        prefs.refresh_devices()
        for d in prefs.devices:
            d.use = d.type == found[0]["type"]
        scene.cycles.device = "GPU"
        self.device = f"{found[0]['type']}:{found[0]['name']}"
        return self.device


def job_frames(tb, job):
    rows = [f"{os.path.basename(f.filename)}:{f.lineno}: {(f.line or '').strip()}"
            for f in traceback.extract_tb(tb) if os.path.abspath(f.filename) == job]
    return rows[-3:]


def add_script_paths():
    """Jobs import the plugin's helpers (`import geo`) from each skill's scripts/ folder, and the job's own folder."""
    plugin = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    skills = os.path.join(plugin, "skills")
    if os.path.isdir(skills):
        for s in sorted(os.listdir(skills)):
            d = os.path.join(skills, s, "scripts")
            if os.path.isdir(d) and d not in sys.path:
                sys.path.insert(0, d)
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "scripts")
    if os.path.isdir(here) and here not in sys.path:
        sys.path.insert(0, here)


def main():
    opts = parse(sys.argv)
    job = os.path.abspath(opts["job"])
    add_script_paths()
    sys.path.insert(0, os.path.dirname(job))
    started = time.time()
    probe_data = probe()
    with open(os.path.join(opts["run"], "probe.json"), "w") as f:
        json.dump(probe_data, f, indent=2)
    ctx = Ctx(opts, probe_data)
    result: dict = {"checks": ctx.checks, "outputs": ctx.outputs}
    try:
        runpy.run_path(job, init_globals={"ctx": ctx}, run_name="__main__")
        save = opts.get("save") or ""
        if save:
            bpy.ops.wm.save_as_mainfile(filepath=save, check_existing=False, copy=False)
            ctx.output(save, "scene")
    except BaseException as e:  # noqa: BLE001 - every failure must become one tagged line
        if isinstance(e, SystemExit) and not e.code:
            pass
        else:
            err = {"type": "error", "error": type(e).__name__, "message": str(e)[:500], "where": job_frames(e.__traceback__, job)}
            result.update(error=err, device=ctx.device, seconds=round(time.time() - started, 3))
            with open(os.path.join(opts["run"], "job_result.json"), "w") as f:
                json.dump(result, f, indent=2)
            emit(err)
            sys.stderr.flush()
            os._exit(3)
    result.update(device=ctx.device, seconds=round(time.time() - started, 3))
    with open(os.path.join(opts["run"], "job_result.json"), "w") as f:
        json.dump(result, f, indent=2)
    emit({"type": "ok", "checks": len(ctx.checks), "outputs": len(ctx.outputs)})


main()
