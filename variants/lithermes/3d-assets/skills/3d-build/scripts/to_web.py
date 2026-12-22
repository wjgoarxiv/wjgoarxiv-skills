"""Job: hand a Blender scene to the web as one GLB laid out by section. Never saves the scene.

    --args '{"file": "/abs/out/scene.glb",
             "sections": [{"name": "desk", "objects": ["desk", "leg*"], "max_tris": 20000}, ...],
             "exclude": ["calibration*", "helper*"], "min_size_m": 0.005, "cameras": true, "bake": true, "bake_px": 1024}'

Order of work, cheapest loss first: excluded objects are left out, faces nobody can see (downward faces resting on the
object's own lowest point) are cut, parts smaller than min_size_m are dropped, and only then is a section decimated to
its triangle budget, never below half its triangles (min_decimate_ratio) and never if a part's bounds move by more
than 2 %. Each section becomes one named node in the file, so the web side can find it and the hand-off can
be counted. Materials whose node trees hold more than a Principled BSDF fed by image textures are flagged for baking
(base colour, roughness, metallic and normal travel; node effects, Cycles lights and simulations do not). With
"bake": true (the default) each flagged material's colour is baked in Cycles into a bake_px image on the object's UVs
(a smart UV projection when it has none), so the web shows the colour Blender shows; roughness and metallic keep their
plain values. "bake": false only reports. Writes
handoff.json beside the GLB; 3d-web/scripts/gltf.mjs sections counts the file against it.
"""
import fnmatch
import json
import os

import bmesh
import bpy


a = ctx.args  # noqa: F821
out = os.path.abspath(a["file"])
min_size = float(a.get("min_size_m", 0.005))
excluded = [o for o in bpy.data.objects if any(fnmatch.fnmatch(o.name, p) for p in a.get("exclude", []))]
TRAVELS = {"BSDF_PRINCIPLED", "TEX_IMAGE", "NORMAL_MAP", "MAPPING", "TEX_COORD", "OUTPUT_MATERIAL", "UVMAP", "SEPARATE_COLOR", "SEPARATE_RGB"}


def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons) if o.type == "MESH" else 0


def bake_reason(mat):
    if not mat or not mat.use_nodes:
        return None
    nodes = mat.node_tree.nodes
    extra = sorted({n.type for n in nodes} - TRAVELS)
    if any(n.type == "TEX_IMAGE" and n.projection != "FLAT" for n in nodes):
        extra.append("box-projected images")
    if any(n.type == "TEX_COORD" and any(o.is_linked for o in n.outputs if o.name != "UV") for n in nodes):
        extra.append("non-UV coordinates")
    return f"{mat.name} uses {', '.join(extra)}" if extra else None


dg = bpy.context.evaluated_depsgraph_get()
report = {"file": out, "sections": [], "excluded": [o.name for o in excluded], "dropped_small": [], "cut_faces": 0, "bake_needed": []}
claimed = set()
for sec in a["sections"]:
    objs = [o for o in bpy.data.objects if o not in excluded and o.name not in claimed and o.type == "MESH"
            and any(fnmatch.fnmatch(o.name, p) for p in sec["objects"])]
    claimed.update(o.name for o in objs)
    row = {"name": sec["name"], "objects": [], "tris_before": 0, "tris_after": 0, "decimate_ratio": 1.0}
    kept = []
    for o in objs:
        ev = o.evaluated_get(dg)
        mesh = bpy.data.meshes.new_from_object(ev, depsgraph=dg)
        o.modifiers.clear()
        o.data = mesh
        row["tris_before"] += tris(o)
        if max(o.dimensions) < min_size:
            report["dropped_small"].append(o.name)
            continue
        bm = bmesh.new()
        bm.from_mesh(mesh)
        zmin = min(v.co.z for v in bm.verts)
        cut = [f for f in bm.faces if f.normal.z < -0.95 and f.calc_center_median().z < zmin + 0.001]
        if cut and len(cut) < len(bm.faces):
            bmesh.ops.delete(bm, geom=cut, context="FACES_ONLY")
            report["cut_faces"] += len(cut)
        bm.to_mesh(mesh)
        bm.free()
        kept.append(o)
        for slot in o.material_slots:
            reason = bake_reason(slot.material)
            if reason and reason not in report["bake_needed"]:
                report["bake_needed"].append(reason)
    now = sum(tris(o) for o in kept)
    floor_ratio = float(a.get("min_decimate_ratio", 0.5))
    if sec.get("max_tris") and now > sec["max_tris"] and sec["max_tris"] / now < floor_ratio:
        # Collapsing more than half the triangles of a modelled part shreds it; report the budget instead.
        row["refused"] = f"needs ratio {sec['max_tris'] / now:.2f}, below {floor_ratio}; raise max_tris or simplify the model by hand"
    elif sec.get("max_tris") and now > sec["max_tris"]:
        ratio = sec["max_tris"] / now
        row["decimate_ratio"] = round(ratio, 4)
        before = {o.name: o.dimensions.copy() for o in kept}
        for o in kept:
            m = o.modifiers.new("web_decimate", "DECIMATE")
            m.ratio = ratio
        dg.update()
        for o in kept:
            mesh = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
            o.modifiers.clear()
            o.data = mesh
        bpy.context.view_layer.update()
        moved = [o.name for o in kept if any(abs(o.dimensions[i] - before[o.name][i]) > 0.02 * max(before[o.name][i], 1e-4) for i in range(3))]
        if moved:
            row["shape_changed"] = moved
    clash = bpy.data.objects.get(sec["name"])
    if clash:
        clash.name = sec["name"] + "_src"  # the section node takes the name the web side looks for; the scene is not saved
    root = bpy.data.objects.new(sec["name"], None)
    bpy.context.scene.collection.objects.link(root)
    for o in kept:
        mw = o.matrix_world.copy()
        o.parent = root
        o.matrix_world = mw
    row["objects"] = [o.name for o in kept]
    row["tris_after"] = sum(tris(o) for o in kept)
    report["sections"].append(row)

def plain(mat, name, default):
    p = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    sock = p.inputs[name] if p else None
    return sock.default_value if sock is not None and not sock.is_linked else default


def bake_colour(o, mat, px):
    """Bake what `mat` shows as diffuse colour on `o` into an image, and give `o` a plain material that uses it."""
    me = o.data
    if not me.uv_layers:
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.02)
        bpy.ops.object.mode_set(mode="OBJECT")
    src = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    flat = bpy.data.materials.new(f"{mat.name}_baked")
    flat.use_nodes = True
    p = flat.node_tree.nodes["Principled BSDF"]
    base = src.inputs["Base Color"] if src else None
    if base is not None and base.is_linked:
        # Route what feeds Base Color into an emission shader and bake EMIT: the plain colour, metal included (a
        # diffuse bake records black for a metallic surface).
        img = bpy.data.images.new(f"{o.name}_{mat.name}_colour", px, px)
        work = mat.copy()
        o.material_slots[[s.material for s in o.material_slots].index(mat)].material = work
        nt = work.node_tree
        wsrc = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        emit = nt.nodes.new("ShaderNodeEmission")
        nt.links.new(wsrc.inputs["Base Color"].links[0].from_socket, emit.inputs["Color"])
        out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output)
        nt.links.new(emit.outputs["Emission"], out.inputs["Surface"])
        node = nt.nodes.new("ShaderNodeTexImage")
        node.image = img
        nt.nodes.active = node
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type="EMIT", margin=8, use_clear=True)
        img.pack()
        tex = flat.node_tree.nodes.new("ShaderNodeTexImage")
        tex.image = img
        flat.node_tree.links.new(tex.outputs["Color"], p.inputs["Base Color"])
        work_slot = work
    else:
        p.inputs["Base Color"].default_value = base.default_value if base is not None else (0.8, 0.8, 0.8, 1)
        work_slot = mat
    p.inputs["Roughness"].default_value = plain(mat, "Roughness", 0.5)
    p.inputs["Metallic"].default_value = plain(mat, "Metallic", 0.0)
    o.material_slots[[s.material for s in o.material_slots].index(work_slot)].material = flat


report["baked"] = []
if report["bake_needed"] and a.get("bake", True):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 1
    scene.cycles.device = "CPU"
    px = int(a.get("bake_px", 1024))
    for r_ in [bpy.data.objects[s["name"]] for s in report["sections"]]:
        for o in r_.children_recursive:
            for mat in {s.material for s in o.material_slots if s.material and bake_reason(s.material)}:
                bake_colour(o, mat, px)
                report["baked"].append(f"{o.name}/{mat.name}")

bpy.ops.object.select_all(action="DESELECT")
roots = [bpy.data.objects[s["name"]] for s in report["sections"]]
for r_ in roots:
    r_.select_set(True)
    for c in r_.children_recursive:
        c.select_set(True)
if a.get("cameras", True) and bpy.context.scene.camera:
    bpy.context.scene.camera.select_set(True)
os.makedirs(os.path.dirname(out), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_apply=True, export_yup=True,
                          export_cameras=bool(a.get("cameras", True)), export_lights=False)
report["bytes"] = os.path.getsize(out)
handoff_path = os.path.splitext(out)[0] + ".handoff.json"
with open(handoff_path, "w") as f:
    json.dump(report, f, indent=2)
ctx.output(out, "glb")  # noqa: F821
ctx.output(handoff_path, "report")  # noqa: F821
over = [s["name"] for s in report["sections"] if a["sections"][[x["name"] for x in a["sections"]].index(s["name"])].get("max_tris", 1e12) < s["tris_after"]]
empty = [s["name"] for s in report["sections"] if not s["objects"]]
broken = [f"{s['name']} ({', '.join(s['shape_changed'])})" for s in report["sections"] if s.get("shape_changed")]
refused = [f"{s['name']} {s['refused']}" for s in report["sections"] if s.get("refused")]
status = "fail" if empty or over or broken else ("degraded" if report["bake_needed"] and not report["baked"] else "pass")
ctx.check("handoff", status, (  # noqa: F821
    f"handoff: {len(report['sections'])} sections, "
    + ", ".join(f"{s['name']} {s['tris_before']}->{s['tris_after']} tris" for s in report["sections"])
    + f"; cut {report['cut_faces']} unseen faces, dropped {len(report['dropped_small'])} small parts, left out {len(report['excluded'])}"
    + (f"; empty sections {', '.join(empty)}" if empty else "") + (f"; over budget {', '.join(over)}" if over else "")
    + (f"; decimation refused: {'; '.join(refused)}" if refused else "")
    + (f"; decimation changed the shape of {', '.join(broken)}" if broken else "")
    + (f"; baked colour of {len(report['baked'])} object materials" if report["baked"] else "")
    + (f"; bake needed: {'; '.join(report['bake_needed'])}" if report["bake_needed"] and not report["baked"] else "")
    + f" -> {os.path.basename(out)} {report['bytes'] / 1048576:.2f} MB"))
