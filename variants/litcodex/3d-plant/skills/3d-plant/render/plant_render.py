"""Job: light and render an exported 3d-plant assembly.

Run by scripts/render.mjs through lib/scene-run.mjs (never by hand). Reads the export folder's glTF, the assembly's
assembly.json and the plant graph plant.json, then:

  1. imports the glTF and proves it sits where assembly.json says (check_frame);
  2. gives every solid a material from its manifest material word, its piece code and its owner's kind (industrial.pick);
  3. sets a tag plate for every physical tag, the line number as text on each numbered line, the drawing's off-page text at
     the battery limits (all Blender text objects), colour bands and flow arrows on the process lines;
  4. builds the closed room (floor, bund, drain, walls with windows, ceiling, doors, signs), what a view cell holds, the
     lights and the world: dressing, on no drawing and in no CAD file;
  5. places the hero, operator and macro cameras and renders each, or with "dry_run" stops after writing the report.

args (JSON): glb, assembly, plant, shots ["hero","operator","macro"], size [w, h], samples, exposure, dry_run, macro (tag),
plan (plan.json, applies each part's `at` and `rotZ` when the glTF is unplaced), bands {FLUID: [[r,g,b], "why"]}, assets {hdri, studio, sky, floor and wall {diffuse, rough, normal}, hdri_rotation}, hero {az, el}, cutouts {px [equipment, other],
only [ids]} (part pictures for the drawing instead of the shots: plant_cutouts.py).
Writes plant_report.json (frame check, material counts per manifest word, every text object, bands, cameras).
"""
import fcntl
import json
import os
import tempfile
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

import industrial
import plant_cutouts
import plant_room
import plant_scene as ps
from budget import apply_budget, line

args = ctx.args  # noqa: F821
LOCK = os.path.join(tempfile.gettempdir(), "3dscenes-render.lock")


def load(path):
    with open(path) as f:
        return json.load(f)


assembly = load(args["assembly"])
graph = load(args["plant"])
scene = bpy.context.scene
t0 = time.time()

meshes = ps.import_glb(args["glb"])
ok, worst, problems = ps.check_frame(meshes, assembly)
placed = 0
if not ok and args.get("plan"):
    placed = ps.place_from_plan(meshes, load(args["plan"]))
    ok, worst, problems = ps.check_frame(meshes, assembly)
ctx.check("frame", "pass" if ok else "fail", f"frame: {len(meshes)} solids imported{f', {placed} parts placed from plan.json' if placed else ''}; boxes match assembly.json within {worst:.2f} mm" if ok else "frame: " + "; ".join(problems[:4]))  # noqa: F821

kinds = {p["id"]: p["kind"] for p in assembly["parts"]}
parts = {p["id"]: p for p in assembly["parts"]}
mats, unmatched = ps.assign_materials(meshes, kinds, welded=not assembly.get("lab"))
ps.skid_deck(meshes)
n_assigned = sum(sum(v.values()) for v in mats.values())
ctx.check("materials", "pass" if not unmatched else "fail",  # noqa: F821
          f"materials: {n_assigned} of {len(meshes)} solids by manifest role, {len(mats)} manifest materials, {len(industrial._CACHE)} materials made" + (f"; unmatched {unmatched[:3]}" if unmatched else ""))

items = {n["tag"]: n for k in ("equipment", "inline", "instruments") for n in graph.get(k, []) if n.get("tag")}
tags = [t for t in items if t in parts and parts[t]["role"] not in ("terminal", "frame")]
lines_graph = {ln["id"]: ln for ln in graph.get("lines", [])}

coll_hoses = ps.new_collection("Hoses")
meshes, hosed = ps.hoses(meshes, assembly, lines_graph, coll_hoses)
full = assembly
assembly = {**assembly, "lines": {k: v for k, v in assembly["lines"].items() if k not in hosed}}   # a hose carries no stencil and no band

coll_plates = ps.new_collection("Plates")
coll_text = ps.new_collection("Stencils")
coll_bands = ps.new_collection("Bands")
coll_room = ps.new_collection("Room")
coll_lights = ps.new_collection("Lights")
coll_cams = ps.new_collection("Cameras")

body_lo, body_hi = ps.world_box([o for o in meshes])
frame = parts.get("frame")
floor_z = frame["box"][2] * ps.MM if frame else body_lo.z
hero_args = args.get("hero", {})
plates = ps.tag_plates(tags, parts, items, coll_plates)
labels = ps.terminal_labels(parts, graph, coll_plates, solids=assembly.get("solids", []))
by_key = {p["key"]: p for p in plates + labels}

macro_tag = args.get("macro") or next((t for t in tags if kinds.get(t, "").startswith("valve.")), tags[0])
# what the hero shot fills its frame with: tagged equipment, valves and instruments (not vents, off-page lines or the skid frame)
frame_points = [Vector((b[i], b[j], b[k])) * ps.MM for b in (parts[t]["box"] for t in tags) for i in (0, 3) for j in (1, 4) for k in (2, 5)]
cams = ps.presets(body_lo, body_hi, floor_z, by_key, macro_tag, coll_cams, points=frame_points, **{k: hero_args[k] for k in ("hero_az", "hero_el") if k in hero_args})
bands_table = {k.upper(): (tuple(v[0]), v[1]) for k, v in (args.get("bands") or {}).items()}
bands_table = {**ps.FLUID_BANDS, **bands_table}
stencils, bands = ps.pipe_markings(assembly, lines_graph, coll_text, coll_bands, cams["hero"].location.copy(), bands_table)
numbers = {ln["number"] for ln in assembly["lines"].values() if ln.get("number")}
# a line whose straight runs are all taken up by elbows, valves and supports has no room for its number: name it, do not fail on it
bare = sorted(numbers - {ln["number"] for ln in assembly["lines"].values() if ln.get("number") and ps.free_intervals(ln["points"], ln["spec"], ln.get("elements", []), ln.get("supports", []))})
ctx.check("text", "pass" if {s["body"] for s in stencils} == numbers - set(bare) and {p["key"] for p in plates} == set(tags) else "fail",  # noqa: F821
          f"text: {len(plates)} tag plates of {len(tags)} tags, {len(stencils)} line stencils for {len(numbers)} line numbers, {len(labels)} battery-limit labels, {len(bands)} colour bands" + (f"; no straight run long enough for {', '.join(bare)}" if bare else ""))

assets = args.get("assets") or {}
assets = {k: v for k, v in assets.items() if not isinstance(v, str) or os.path.exists(v)}
if isinstance(assets.get("floor"), dict):
    assets["floor"] = {k: v for k, v in assets["floor"].items() if os.path.exists(v)}
if isinstance(assets.get("wall"), dict):
    assets["wall"] = {k: v for k, v in assets["wall"].items() if os.path.exists(v)}
lab = bool(assembly.get("lab"))
room = ps.room(body_lo, body_hi, coll_room, assets, floor_z, lab=lab, keep=[c.location for c in cams.values()])
if not room["outdoor"]:
    ps.lights(body_lo, body_hi, floor_z, coll_lights, lab=lab, ceiling_z=room["bounds"][5])
coll_contents = ps.new_collection("Contents")
contents = plant_room.cell_contents(meshes, kinds, coll_contents)
lit = plant_room.screens(meshes, assembly["parts"], ps.new_collection("Screens"))
crates = 0
if lab:
    crates = plant_room.crates(body_lo, body_hi, floor_z, coll_room, [(o.name, ps.world_box([o])) for o in meshes])
world = ps.world_setup(scene, assets, room_strength=0.6 if room["outdoor"] else 0.055 if lab else 0.1, outdoor=room["outdoor"])
bpy.context.view_layer.update()

report = {
    "frame": {"ok": ok, "worst_mm": round(worst, 2), "problems": problems, "placed_from_plan": placed}, "solids": len(meshes),
    "materials": mats, "materials_made": sorted({k[0] for k in industrial._CACHE}),
    "weld_tint": sum(1 for o in meshes if "weld_w" in o), "unmatched": unmatched, "tags": tags, "plates": plates, "labels": labels, "stencils": stencils,
    "bands": {"count": len(bands), "lines": sorted({b["line"] for b in bands}), "fluids": sorted({b["fluid"] for b in bands})},
    "text_objects": [{"name": o.name, "role": o.get("plant_text"), "body": o.data.body, "tag": o.get("plant_tag"), "line": o.get("plant_line")}
                     for o in bpy.data.objects if o.type == "FONT"],
    "macro": macro_tag, "cameras": {k: {"location": [round(v, 3) for v in c.location], "lens": c.data.lens, "fstop": c.data.dof.aperture_fstop if c.data.dof.use_dof else None, **({"fill": list(c["fill"])} if "fill" in c else {})} for k, c in cams.items()},
    "world": world, "room": [round(v, 3) for v in room["bounds"]],
    # what the picture shows that is on no drawing and in no CAD file
    "dressing": {"room": len(coll_room.objects), "contents": contents, "crates": crates, "hoses": hosed, "screens": lit}, "assets": {k: (v if isinstance(v, str) else sorted(v)) for k, v in assets.items() if k in ("hdri", "studio", "sky", "floor", "wall")},
    "seconds_setup": round(time.time() - t0, 1),
}
report_path = os.path.join(ctx.run_dir, "plant_report.json")  # noqa: F821
with open(report_path, "w") as f:
    json.dump(report, f, indent=1)
ctx.output(report_path, "report")  # noqa: F821

# set in a dry run too, so a saved scene opens with the plant's own size, engine and exposure
w, h = (args.get("size") or [1600, 1067])
scene.render.engine = "CYCLES"
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = int(w), int(h), 100
scene.render.image_settings.file_format = "PNG"
scene.view_settings.view_transform = "AgX"
try:
    scene.view_settings.look = args.get("look", "AgX - Medium High Contrast")
except TypeError:
    pass
scene.view_settings.exposure = float(args.get("exposure", -0.25))
scene.camera = cams["hero"]

if args.get("dry_run"):
    ctx.check("dry-run", "pass", f"dry-run: scene set up in {report['seconds_setup']} s, nothing rendered")  # noqa: F821
else:
    tier = ctx.tier  # noqa: F821
    with open(LOCK, "w") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        ctx.use_gpu()  # noqa: F821
        budget = apply_budget(scene, tier, {"samples": int(args["samples"])} if args.get("samples") else {})
        ctx.check("budget", "pass", line(budget))  # noqa: F821
        ctx.check("look", "pass", f"look: {scene.view_settings.view_transform} / {scene.view_settings.look} · exposure {scene.view_settings.exposure:+.2f}")  # noqa: F821
        if "cutouts" in args:
            t = time.time()
            cut = args["cutouts"]
            made = plant_cutouts.cut(scene, full, graph, load(args["plan"]), os.path.join(ctx.run_dir, "cutouts"), tuple(cut.get("px") or (1200, 520)), cut.get("only"))  # noqa: F821
            ctx.check("cutouts", "pass" if made else "fail", f"cutouts: {len(made)} part pictures · samples {scene.cycles.samples} · {time.time() - t:.0f} s")  # noqa: F821
        for shot in [] if "cutouts" in args else args.get("shots", ["hero", "operator", "macro"]):
            cam = cams.get(shot)
            if cam is None:
                ctx.check(f"render-{shot}", "fail", f"render: no camera for {shot}")  # noqa: F821
                continue
            scene.camera = cam
            path = os.path.join(ctx.run_dir, f"{shot}.png")  # noqa: F821
            scene.render.filepath = path
            t = time.time()
            bpy.ops.render.render(write_still=True)
            ctx.output(path, "still")  # noqa: F821
            ctx.check(f"render-{shot}", "pass", f"render: {shot} {w}x{h} · samples {scene.cycles.samples} · {time.time() - t:.0f} s")  # noqa: F821
            if shot == "macro" and f"plate:{macro_tag}" in bpy.data.objects:
                # where the macro's tag plate falls in the picture, so the plate's text can be read back from the pixels
                plate = bpy.data.objects[f"plate:{macro_tag}"]
                pts = [world_to_camera_view(scene, cam, plate.matrix_world @ Vector(c)) for c in plate.bound_box]
                report["macro_plate_px"] = [round(min(p.x for p in pts) * w), round((1 - max(p.y for p in pts)) * h), round(max(p.x for p in pts) * w), round((1 - min(p.y for p in pts)) * h)]
                with open(report_path, "w") as f:
                    json.dump(report, f, indent=1)
