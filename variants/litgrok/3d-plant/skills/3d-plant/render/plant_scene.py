"""Scene setup for rendering a 3d-plant assembly: materials by role, tag plates and line stencils as real text, fluid
colour bands, the plant room and the camera presets. A job (plant_render.py) calls these in order; each returns plain data
for the report, so a dry run can check the setup without rendering.

Frames: the exported glTF is in metres and Blender turns it Z-up, which puts every part where assembly.json (millimetres,
Z up, the skid frame's top at Z = 0) says it is. `check_frame` proves it against the part boxes before anything is placed.
"""
import math
import re

import bpy
import bmesh
from mathutils import Matrix, Vector

import industrial
import plant_room

# A solid is named `<owner>.<id> <material>`; a lab part's solids carry a part label before the material (`CH-101.01 castor-wheel#rubber`).
LEAF = re.compile(r"^(?P<owner>.+?)\.(?P<id>[A-Za-z]*\d+) (?:[^#]*#)?(?P<mat>[\w-]+?)(?:\.\d{3})?$")

# Lab part material words that industrial.pick has no recipe for, by what they are made of. A word it knows (stainless, brass,
# rubber, ptfe, glass, paint-white / -blue / -grey / -red) keeps its own recipe.
LAB_RECIPES = {
    "stainless-brushed": ("stainless-brushed", {"roughness": 0.38}),
    "aluminium": ("stainless-brushed", {"tone": (0.86, 0.87, 0.89), "roughness": 0.36}),
    "cast-iron": ("steel-painted", {"color": (0.03, 0.03, 0.035), "wear": 0.8, "name": "cast-iron"}),
    "anodised-black": ("steel-painted", {"color": (0.012, 0.012, 0.014), "wear": 0.2, "gloss": 0.5, "name": "anodised-black"}),
    "sapphire": ("glass", {"thin": True}),
    "water": ("water", {}),
    "water-clear": ("water-clear", {}),
    "concrete": ("steel-painted", {"color": (0.30, 0.295, 0.28), "wear": 0.0, "gloss": 0.85, "name": "concrete"}),
    "peek": ("pvc", {"color": (0.45, 0.33, 0.18), "name": "peek"}),
    "vinyl-red": ("pvc", {"color": (0.45, 0.03, 0.025), "name": "vinyl-red"}),
    "plastic-black": ("pvc", {"color": (0.02, 0.02, 0.022), "name": "plastic-black"}),
    "plastic-yellow": ("pvc", {"color": (0.65, 0.45, 0.03), "name": "plastic-yellow"}),
    "paint-green": ("steel-painted", {"color": (0.015, 0.10, 0.045), "wear": 0.4, "name": "paint-green"}),
    "paint-black": ("steel-painted", {"color": (0.012, 0.012, 0.014), "wear": 0.4, "name": "paint-black"}),
    "paint-brown": ("steel-painted", {"color": (0.08, 0.035, 0.012), "wear": 0.4, "name": "paint-brown"}),
    "laminate": ("steel-painted", {"color": (0.02, 0.022, 0.025), "wear": 0.1, "gloss": 0.3, "dusty": 0.0, "name": "laminate"}),
    "display": ("steel-painted", {"color": (0.003, 0.006, 0.008), "wear": 0.0, "gloss": 0.08, "dusty": 0.0, "name": "display"}),
    "dial": ("steel-painted", {"color": (0.8, 0.8, 0.78), "wear": 0.0, "gloss": 0.4, "name": "dial"}),
}
MM = 0.001

# Pipe colour-code bands (BS 1710 / EN-style families). A plant's own code replaces this table with `bands` in the job args.
FLUID_BANDS = {
    "NAOCL": ((0.30, 0.04, 0.50), "violet: acids, alkalis and oxidants"), "NAOH": ((0.30, 0.04, 0.50), "violet"),
    "HCL": ((0.30, 0.04, 0.50), "violet"), "H2SO4": ((0.30, 0.04, 0.50), "violet"),
    "CW": ((0.02, 0.30, 0.06), "green: water"), "DW": ((0.02, 0.30, 0.06), "green: water"), "W": ((0.02, 0.30, 0.06), "green: water"),
    "SW": ((0.02, 0.30, 0.06), "green: water"), "AIR": ((0.04, 0.20, 0.55), "blue: air"), "IA": ((0.04, 0.20, 0.55), "blue: air"),
    "N2": ((0.55, 0.60, 0.65), "grey: inert gas"), "CO2": ((0.55, 0.60, 0.65), "grey"), "NG": ((0.70, 0.52, 0.04), "yellow ochre: gas"),
    "ST": ((0.60, 0.62, 0.64), "silver-grey: steam"), "OIL": ((0.20, 0.09, 0.03), "brown: oil"),
}


def new_collection(name, parent=None):
    c = bpy.data.collections.new(name)
    (parent or bpy.context.scene.collection).children.link(c)
    return c


def link(obj, coll):
    coll.objects.link(obj)
    return obj


def world_box(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs if o.type == "MESH" for c in o.bound_box]
    return Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts))), Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))


# 1. import and frame ------------------------------------------------------------------------------------------------

def import_glb(path):
    """Imports the assembly glTF and returns its mesh objects. Existing objects are removed first."""
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.import_scene.gltf(filepath=path)
    bpy.context.view_layer.update()
    return [o for o in bpy.data.objects if o.type == "MESH"]


def check_frame(meshes, assembly, tol_mm=3.0):
    """Compares the imported boxes of every equipment tag with assembly.json's boxes. Returns (ok, worst_mm, lines)."""
    by_owner = {}
    for o in meshes:
        m = LEAF.match(o.name)
        if m:
            by_owner.setdefault(m["owner"], []).append(o)
    worst, lines = 0.0, []
    for p in assembly["parts"]:
        objs = by_owner.get(p["id"])
        if not objs or p["role"] == "frame" and False:
            continue
        lo, hi = world_box(objs)
        want = [v * MM for v in p["box"]]
        got = [*lo, *hi]
        d = max(abs(a - b) for a, b in zip(got, want)) * 1000
        worst = max(worst, d)
        if d > tol_mm:
            lines.append(f"{p['id']}: imported box differs from assembly.json by {d:.1f} mm")
    return worst <= tol_mm, worst, lines


def place_from_plan(meshes, plan):
    """Puts each placed part where plan.json (route.mjs) says: translation `at` and a turn of `rotZ` degrees about Z, in
    millimetres. The export's glTF carries the solids of equipment, instruments and inline items in their own part frames;
    the pipe runs are already in place. Returns the number of parts moved."""
    place = {p["id"]: p for p in plan["parts"]}
    moved = set()
    for o in meshes:
        m = LEAF.match(o.name)
        p = place.get(m["owner"]) if m else None
        if not p:
            continue
        o.matrix_world = Matrix.Translation(Vector(p["at"]) * MM) @ Matrix.Rotation(math.radians(p.get("rotZ", 0)), 4, "Z") @ o.matrix_world
        moved.add(p["id"])
    bpy.context.view_layer.update()
    return len(moved)


# 2. materials by role -----------------------------------------------------------------------------------------------

def leaf_info(obj):
    m = LEAF.match(obj.name)
    return (m["owner"], m["id"], m["mat"]) if m else (None, None, None)


def long_axis(obj):
    d = [max(c[i] for c in obj.bound_box) - min(c[i] for c in obj.bound_box) for i in range(3)]
    return max(range(3), key=lambda i: d[i]), max(d)


def water_surface():
    """A bath's water: a deep blue-green with a near-mirror surface (a sheet, not a lens: the bath's floor shows through it only as colour)."""
    if "water" in bpy.data.materials:
        return bpy.data.materials["water"]
    m = industrial.Mat("water")
    return m.finish(m.principled(Base_Color=(0.012, 0.12, 0.20), Roughness=0.05, Specular_IOR_Level=0.8))


def clear_water():
    """Water in a clear-walled bath: it refracts for the camera and lets light through to what stands in it."""
    if "water-clear" in bpy.data.materials:
        return bpy.data.materials["water-clear"]
    m = industrial.Mat("water-clear")
    wet = m.principled(Base_Color=(0.955, 0.985, 0.985), Roughness=0.0, IOR=1.33, Transmission_Weight=1.0)
    ray, through, mix = m.node("ShaderNodeLightPath"), m.node("ShaderNodeBsdfTransparent"), m.node("ShaderNodeMixShader")
    through.inputs["Color"].default_value = (0.93, 0.98, 0.985, 1)
    m.nt.links.new(ray.outputs["Is Shadow Ray"], mix.inputs[0])
    m.nt.links.new(wet.outputs[0], mix.inputs[1])
    m.nt.links.new(through.outputs[0], mix.inputs[2])
    return m.finish(mix)


def assign_materials(meshes, kinds, overrides=None, welded=True):
    """One recipe per solid from its manifest material word (the last word of its name), its element code and its owner's
    kind. `welded` off leaves the weld heat tint out: lab tube is joined by compression fittings. Returns
    { material word: { recipe: count } } and the list of objects no rule matched."""
    overrides = overrides or {}
    report, unmatched = {}, []
    for o in meshes:
        owner, ident, mat = leaf_info(o)
        if mat is None:
            unmatched.append(o.name)
            continue
        piece = re.match(r"^[^.]+\.([A-Za-z]+)\d+$", owner)       # a pipe-run member: L4.pp39.01 is solid 01 of piece pp39 of line L4
        element = piece.group(1) if piece else None
        kind = kinds.get(owner)
        recipe, opts = overrides.get(mat) or LAB_RECIPES.get(mat) or industrial.pick(mat, element=element, kind=kind)
        axis, length = long_axis(o)
        opts = dict(opts)
        if not welded and opts.get("weld"):
            opts["weld"] = False
        if recipe in ("stainless-brushed", "stainless-pickled", "steel-painted", "galvanised", "aluminium-clad", "hdpe", "pvc", "ptfe", "rubber", "brass", "glass"):
            opts["axis"] = axis
        if recipe == "stainless-pickled" and opts.get("weld"):
            o["weld_w"] = min(0.45, 0.014 / max(length, 0.02))
        material = water_surface() if recipe == "water" else clear_water() if recipe == "water-clear" else industrial.make(recipe, **opts)
        if not o.material_slots:
            o.data.materials.append(material)
        o.material_slots[0].link = "OBJECT"
        o.material_slots[0].material = material
        for s in o.material_slots[1:]:
            s.material = material
        report.setdefault(mat, {}).setdefault(recipe, 0)
        report[mat][recipe] += 1
    return report, unmatched


def checker_plate(name="checker-plate"):
    """Galvanised floor plate with raised diamond lugs: the lugs lie at +45 and -45 degrees in alternate 9 cm squares, 12 x 40 mm,
    on a 25 mm pitch, found from the world position so every deck panel carries the same pattern."""
    m = industrial.Mat(name)
    geo = m.node("ShaderNodeNewGeometry")
    sep = m.node("ShaderNodeSeparateXYZ")
    m.put(sep.inputs[0], geo.outputs["Position"])
    x, y = sep.outputs[0], sep.outputs[1]
    r2 = 0.70711
    u = m.math("MULTIPLY", m.math("ADD", x, y), r2)
    v = m.math("MULTIPLY", m.math("SUBTRACT", x, y), r2)

    def lugs(a, b):
        ridge = m.math("SINE", m.math("MULTIPLY", a, 2 * math.pi / 0.025))
        length = m.math("SINE", m.math("MULTIPLY", b, 2 * math.pi / 0.10))
        return m.rng(m.math("MULTIPLY", ridge, length), 0.35, 0.65, 0.0, 1.0)

    cell = m.node("ShaderNodeTexChecker")
    cv = m.node("ShaderNodeCombineXYZ")
    m.put(cv.inputs[0], x)
    m.put(cv.inputs[1], y)
    m.put(cell.inputs["Vector"], cv.outputs[0])
    m.put(cell.inputs["Scale"], 1.0 / 0.09)
    h = m.mixf(cell.outputs["Fac"], lugs(u, v), lugs(v, u))
    n = m.bevel(0.0005)
    bump = m.bump(h, 0.7, 0.0012, n)
    vec = geo.outputs["Position"]
    spangle = m.rng(m.noise(vec, 140.0, 4.0), 0.3, 0.7, 0.0, 1.0)
    col = m.mix(spangle, (0.20, 0.21, 0.215), (0.28, 0.29, 0.30))
    wear = m.rng(m.noise(vec, 9.0, 5.0), 0.4, 0.7, 0.0, 1.0)
    col = m.mix(m.math("MULTIPLY", wear, 0.5), col, (0.22, 0.22, 0.21))
    rough = m.mixf(h, m.rng(m.noise(vec, 40.0, 3.0), 0.3, 0.7, 0.34, 0.5), 0.28)
    return m.finish(m.principled(Base_Color=col, Metallic=1.0, Roughness=rough, Normal=bump))


def skid_deck(meshes):
    """Puts the checker plate on the skid's deck plate (the `steel` solid of the skid frame). Returns how many solids it took."""
    mat = checker_plate()
    n = 0
    for o in meshes:
        owner, ident, word = leaf_info(o)
        if owner == "skid-frame" and word == "steel":
            o.material_slots[0].link = "OBJECT"
            o.material_slots[0].material = mat
            n += 1
    return n


# 3. text: tag plates and line stencils -------------------------------------------------------------------------------

def frame_matrix(origin, normal, up=Vector((0, 0, 1))):
    """Object matrix whose Z is `normal`, X points to the viewer's right looking at the surface, Y is up on it."""
    n = Vector(normal).normalized()
    right = up.cross(n)
    if right.length < 1e-4:
        right = Vector((1, 0, 0))
    right.normalize()
    upv = n.cross(right).normalized()
    m = Matrix(((right.x, upv.x, n.x, origin.x), (right.y, upv.y, n.y, origin.y), (right.z, upv.z, n.z, origin.z), (0, 0, 0, 1)))
    return m


def text_object(name, body, size, coll, mat, extrude=0.0004, align="CENTER", spacing=1.1, props=None):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.align_x = align
    cu.align_y = "CENTER"
    cu.space_line = spacing
    cu.bevel_depth = 0.00004
    ob = bpy.data.objects.new(name, cu)
    ob.data.materials.append(mat)
    for k, v in (props or {}).items():
        ob[k] = v
    link(ob, coll)
    return ob


def text_width(ob):
    bpy.context.view_layer.update()
    return ob.dimensions.x, ob.dimensions.y


def box_mesh(name, sx, sy, sz, mat, coll, bevel=0.0006):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    r = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=r["verts"])
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    ob.data.materials.append(mat)
    link(ob, coll)
    if bevel:
        m = ob.modifiers.new("bevel", "BEVEL")
        m.width = bevel
        m.segments = 2
        m.limit_method = "ANGLE"
    return ob


def cylinder_between(name, a, b, radius, mat, coll, verts=12):
    d = b - a
    ob = bpy.data.objects.new(name, bpy.data.meshes.new(name))
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=radius, radius2=radius, depth=d.length)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.materials.append(mat)
    ob.matrix_world = Matrix.Translation((a + b) / 2) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    link(ob, coll)
    return ob


def cast(depsgraph, origin, direction, dist=6.0):
    ok, loc, nor, _, ob, _ = bpy.context.scene.ray_cast(depsgraph, origin, direction, distance=dist)
    return (loc, nor, ob) if ok else (None, None, None)


PLATE_CLASS = {  # tag text height (m) and plate margin (m) by the size of the thing the plate names
    "big": (0.034, 0.012), "mid": (0.017, 0.006), "tag": (0.0115, 0.0045),
}
UP = Vector((0, 0, 1))


READ_THROUGH = ("sapphire", "glass", "display", "dial")  # material words of what someone looks at or through


def windows_of(key, lo, hi, right):
    """Where the owner's own windows, displays and dials are, seen from the front: [(x0, x1, z0, z1)] along `right` and up, 8 mm wider all
    round. A glass body is no window."""
    out = []
    for o in bpy.data.objects:
        owner, _, mat = leaf_info(o)
        if owner != key or mat not in READ_THROUGH:
            continue
        a, b = world_box([o])
        if (b - a).z > 0.6 * (hi - lo).z:
            continue
        xs = [Vector((x, y, 0)).dot(right) for x in (a.x, b.x) for y in (a.y, b.y)]
        out.append((min(xs) - 0.008, max(xs) + 0.008, a.z - 0.008, b.z + 0.008))
    return out


def make_plate(key, role, title, info, part, dg, coll, face):
    """One plate for one thing: a stainless plate, `title` as a Blender text object (role tag or label), `info` as a second
    text object under it, fixed to the owner's own surface on stand-off rivets where a flat enough stretch faces the
    viewer (found with ray casts), or hung from the body on a wire. Returns the report row."""
    mat_plate, mat_ink, mat_rivet = industrial.make("plate-steel"), industrial.make("engraving-black"), industrial.make("stainless-brushed", axis=2)
    lo, hi = Vector(part["box"][:3]) * MM, Vector(part["box"][3:]) * MM
    size, centre = hi - lo, (lo + hi) / 2
    right = UP.cross(face).normalized()
    along_face = abs(size.dot(Vector((abs(face.x), abs(face.y), 0)))) / 2
    along_right = abs(size.dot(Vector((abs(right.x), abs(right.y), 0))))
    cls = "big" if max(size) > 1.4 else "mid" if part["role"] == "equipment" and role == "tag" else "tag"
    s1, margin = PLATE_CLASS[cls]
    thick = 0.0018 if cls != "tag" else 0.0012
    tag_ob = text_object(f"{role}:{key}", title, s1, coll, mat_ink, props={"plant_text": role, "plant_tag": key})
    w1, h1 = text_width(tag_ob)
    info_ob, w2, h2 = None, 0.0, 0.0
    if info:
        info_ob = text_object(f"info:{key}", "\n".join(info), s1 * 0.42, coll, mat_ink, spacing=1.15, props={"plant_text": "info", "plant_tag": key})
        w2, h2 = text_width(info_ob)
    pw = max(w1, w2) + 3.2 * margin
    ph = h1 + (h2 + s1 * 0.25 if info_ob else 0.0) + 2 * margin
    plate = box_mesh(f"plate:{key}", pw, ph, thick, mat_plate, coll)
    plate["plant_plate"] = key
    z0 = lo.z + size.z * (0.52 if cls == "big" else 0.5)
    windows = windows_of(key, lo, hi, right)

    def covers(c):
        x = c.dot(right)
        return any(x - pw / 2 < b and x + pw / 2 > a and c.z - ph / 2 < z1 and c.z + ph / 2 > z_0 for a, b, z_0, z1 in windows)

    stand = None
    tries = []
    why = "small part: hung"
    if cls != "tag" and min(along_right, 2 * along_face) > 0.25:
        for frac in (0.0, 0.25, -0.25, 0.5, -0.5):
            for dz in (0.0, 0.07, -0.07, 0.14, -0.14, 0.25, -0.25, 0.4, -0.4, 0.6):
                c = Vector((centre.x, centre.y, z0 + dz)) + right * (frac * along_right * 0.5)
                if covers(c):
                    why = "over a window or a display"
                    tries.append(f"{frac:+.2f}/{dz:+.2f}: {why}")
                    continue
                start = c + face * (along_face + 1.5)
                probes = []
                for ox, oy in ((0, 0), (-pw / 2, 0), (pw / 2, 0), (0, -ph / 2), (0, ph / 2)):
                    loc, nor, ob = cast(dg, start + right * ox + UP * oy, -face)
                    if loc is None or not ob.name.startswith(key + ".") or nor.dot(face) < 0.5:
                        probes = None
                        why = f"ray at ({ox:+.2f},{oy:+.2f}) hit {ob.name if ob else 'nothing'}"
                        tries.append(f"{frac:+.2f}/{dz:+.2f}: {why}")
                        break
                    probes.append(((start - loc).length, loc, nor))
                if probes and max(p[0] for p in probes) - min(p[0] for p in probes) < 0.014:
                    stand = (probes, c)
                    break
                if probes:
                    why = f"surface not flat: {1000 * (max(p[0] for p in probes) - min(p[0] for p in probes)):.1f} mm over the plate"
                    tries.append(f"{frac:+.2f}/{dz:+.2f}: {why}")
            if stand:
                break
    if stand:
        probes, c = stand
        near = min(probes, key=lambda p: p[0])
        n = Vector((probes[0][2].x, probes[0][2].y, 0.0)).normalized()
        gap = max(p[0] for p in probes) - near[0] + 0.0025
        origin = near[1] + n * gap
        mounting = "riveted"
    else:
        # hung on a wire from a point on the body's front, a hand's width off the surface
        n = face
        top = Vector((centre.x, centre.y, hi.z - 0.35 * size.z))
        loc, nor, ob = cast(dg, top + face * (along_face + 1.0), -face)
        attach = loc if loc is not None and ob.name.startswith(key + ".") else Vector((centre.x, centre.y - along_face, top.z))
        origin = attach + n * 0.014 + Vector((0, 0, -0.02 - ph / 2))
        if covers(origin):
            # it hangs clear of what the thing is read by: the nearest height on the body that leaves it open, else under the body
            steps = [k * 0.005 for k in range(1, 200)]
            free = [origin.z + s * d for d in steps for s in (1, -1) if lo.z + ph / 2 <= origin.z + s * d <= hi.z - ph / 2]
            z = next((z for z in free if not covers(Vector((origin.x, origin.y, z)))), lo.z - 0.02 - ph / 2)
            hits = [cast(dg, Vector((centre.x, centre.y, z)) + right * ox + UP * oz + face * (along_face + 1.0), -face)
                    for ox in (-0.5 * pw, -0.25 * pw, 0.0, 0.25 * pw, 0.5 * pw) for oz in (-0.5 * ph, 0.0, 0.5 * ph, 0.5 * ph + 0.02)]
            front = max([h[0].dot(face) for h in hits if h[0] is not None and h[2].name.startswith(key + ".")], default=attach.dot(face))
            on_body = hits[11][0] if hits[11][0] is not None and hits[11][2].name.startswith(key + ".") else None
            attach = on_body if on_body is not None else Vector((origin.x, origin.y, z + ph / 2 + 0.02)) + face * (front - origin.dot(face))
            origin = Vector((origin.x, origin.y, z)) + face * (front + 0.004 - origin.dot(face))
        mounting = "hung"
        cylinder_between(f"wire:{key}", attach, origin + Vector((0, 0, ph / 2)), 0.0005, mat_rivet, coll, verts=6)
    mw = frame_matrix(origin, n)
    plate.matrix_world = mw
    z_text = thick / 2 + 0.0004
    y_tag = ph / 2 - margin - h1 / 2 if info_ob else 0.0
    tag_ob.matrix_world = mw @ Matrix.Translation((0, y_tag, z_text))
    if info_ob:
        info_ob.matrix_world = mw @ Matrix.Translation((0, -ph / 2 + margin + h2 / 2 + 0.0004, z_text))
    if mounting == "riveted":
        probes, c = stand
        for sx in (-1, 1):
            for sy in (-1, 1):
                p = origin + right * (sx * (pw / 2 - 0.005)) + UP * (sy * (ph / 2 - 0.005))
                loc, nor, ob = cast(dg, p + n * 0.3, -n)
                base = loc if loc is not None else p - n * gap
                cylinder_between(f"rivet:{key}", base, p, 0.0028, mat_rivet, coll, verts=10)
    return {"key": key, "role": role, "body": title, "class": cls, "mounting": mounting, "why": why, "tries": tries[:8], "plate_mm": [round(pw * 1000, 1), round(ph * 1000, 1)],
            "text_mm": round(s1 * 1000, 1), "covers_window": covers(origin), "info": info, "center": [round(v, 4) for v in plate.matrix_world.translation],
            "normal": [round(v, 3) for v in n]}


def tag_plates(tags, parts, graph_items, coll, facing=(0.0, -1.0, 0.0)):
    """One tag plate per physical tag, the drawing's name and data under the tag where it gives them."""
    face = Vector(facing).normalized()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    rows = []
    for tag in tags:
        item = graph_items.get(tag, {})
        info = [str(item["name"]).upper()] if item.get("name") else []
        info += [str(x) for x in item.get("info", [])][:2]
        rows.append(make_plate(tag, "tag", tag, info, parts[tag], dg, coll, face))
    return rows


def terminal_labels(parts, graph, coll, facing=(0.0, -1.0, 0.0), solids=()):
    """Battery-limit boards: the drawing's off-page text (FROM UNLOADING, TO INJECTION POINT) on a plate at the nozzle. A lab terminal
    is a bulkhead plate on a post: its label hangs from that plate (a vent says what the drawing says, ATM)."""
    face = Vector(facing).normalized()
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    rows = []
    for t in graph.get("terminals", []):
        text = " ".join(t.get("text", []))
        if t["id"] not in parts or not text:
            continue
        part = parts[t["id"]]
        plates = [s["box"] for s in solids if s["id"] == t["id"] and "bulkhead-plate" in s["role"]]
        if plates:
            part = dict(part, box=plates[0])
        if t["kind"] == "terminal.offpage" or plates and t["kind"] == "terminal.vent":
            rows.append(make_plate(t["id"], "label", text, [], part, dg, coll, face))
    return rows


def free_intervals(points, spec, elements, supports, end_trim=0.17):
    """Straight, unobstructed stretches of a pipe run, in metres: [(a, b, start point, direction)], from the run's polyline
    (millimetres), minus the elbow radius at each corner, the pieces at the two ends and everything sitting on the run."""
    pts = [Vector(p) * MM for p in points]
    r = float(spec.get("r", 54)) * MM
    obstacles = []
    for e in elements:
        at = Vector(e["at"]) * MM
        half = (e.get("flange") or {}).get("half", 60) * MM + 0.01 if e["kind"] == "item" else 0.05
        obstacles.append((at, half))
    for s in supports:
        obstacles.append((Vector(s["at"]) * MM, 0.04))
    out = []
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        d = b - a
        length = d.length
        if length < 1e-6:
            continue
        u = d / length
        lo = end_trim if i == 0 else r + 0.01
        hi = length - (end_trim if i == len(pts) - 2 else r + 0.01)
        spans = [(lo, hi)]
        for at, half in obstacles:
            t = (at - a).dot(u)
            if abs((at - a - u * t).length) > 0.06 or t < -half or t > length + half:
                continue
            nxt = []
            for s0, s1 in spans:
                if t + half <= s0 or t - half >= s1:
                    nxt.append((s0, s1))
                else:
                    if t - half > s0:
                        nxt.append((s0, t - half))
                    if t + half < s1:
                        nxt.append((t + half, s1))
            spans = nxt
        out += [(s0, s1, a, u) for s0, s1 in spans if s1 - s0 > 0.03]
    return out


def facing_frame(point, u, cam_pos, radius):
    """Matrix on the surface of a pipe at `point` (on its axis, direction `u`): X along the run (read toward the viewer's
    right, or upward on a vertical run), Z out of the pipe toward the camera, origin on the surface."""
    to_cam = cam_pos - point
    n = to_cam - u * to_cam.dot(u)
    if n.length < 1e-3:
        n = Vector((0, -1, 0))
    n.normalize()
    if abs(u.z) > 0.9:
        right = Vector((0, 0, 1))
    else:
        cam_right = (point - cam_pos).cross(Vector((0, 0, 1))).normalized()
        right = u if u.dot(cam_right) >= 0 else -u
    up = n.cross(right).normalized()
    m = Matrix(((right.x, up.x, n.x, 0), (right.y, up.y, n.y, 0), (right.z, up.z, n.z, 0), (0, 0, 0, 1)))
    m.translation = point + n * (radius + 0.0003)
    return m


def flow_arrow(name, point, u, radius, cam_pos, mat, coll):
    """A flat vinyl arrow on the pipe, pointing the way the fluid flows (the run's drawn direction)."""
    m = facing_frame(point, u, cam_pos, radius)
    along = m.col[0].to_3d()
    pts = [(0.022, 0.0), (-0.012, 0.011), (-0.012, -0.011)] if along.dot(u) >= 0 else [(-0.022, 0.0), (0.012, 0.011), (0.012, -0.011)]
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, 0.0)) for x, y in pts]
    face = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[face])
    bmesh.ops.translate(bm, vec=(0, 0, 0.0007), verts=[v for v in r["geom"] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    ob.data.materials.append(mat)
    ob.matrix_world = m
    link(ob, coll)
    return ob


def pipe_markings(assembly, lines_graph, coll_text, coll_bands, cam_pos, bands_table, max_stencils=2):
    """For every numbered line: its number as text on the straightest free stretches (facing the hero camera), and colour
    bands with a flow arrow at the ends of the free stretches. Returns (stencil rows, band rows)."""
    mat_ink = industrial.make("engraving-black")
    stencils, bands = [], []
    arrow_mat = industrial.band_paint((0.75, 0.75, 0.72), "arrow-white")
    for lid, ln in assembly["lines"].items():
        number = ln.get("number")
        g = lines_graph.get(lid, {})
        fluid = g.get("fluid")
        spans = free_intervals(ln["points"], ln["spec"], ln.get("elements", []), ln.get("supports", []))
        radius = float(ln["spec"]["od"]) * MM / 2
        spans.sort(key=lambda s: s[1] - s[0], reverse=True)
        if number:
            for k, (s0, s1, a, u) in enumerate(spans[:max_stencils]):
                span = s1 - s0
                size = min(radius * 0.95, 0.016)
                ob = text_object(f"stencil:{lid}:{k}", number, size, coll_text, mat_ink, extrude=0.0011, props={"plant_text": "stencil", "plant_line": lid})
                w, h = text_width(ob)
                if w > span - 0.02:
                    size = max(0.005, size * (span - 0.02) / w)
                    ob.data.size = size
                    w, h = text_width(ob)
                mid = a + u * ((s0 + s1) / 2)
                m = facing_frame(mid, u, cam_pos, radius)
                ob.matrix_world = m
                stencils.append({"line": lid, "body": number, "object": ob.name, "size_mm": round(size * 1000, 1), "at": [round(v, 3) for v in m.translation]})
        if fluid and g.get("kind", "").startswith("process"):
            col, why = bands_table.get(str(fluid).upper(), ((0.5, 0.5, 0.5), "unlisted fluid"))
            mat = industrial.band_paint(col, f"band-{fluid}")
            for (s0, s1, a, u) in spans:
                if s1 - s0 < 0.22:
                    continue
                spots = [s0 + 0.04] + ([s1 - 0.04] if s1 - s0 > 0.5 else [])
                for t in spots:
                    c = a + u * t
                    ob = cylinder_between(f"band:{lid}", c - u * 0.015, c + u * 0.015, radius * 1.012 + 0.0003, mat, coll_bands, verts=40)
                    bands.append({"line": lid, "fluid": fluid, "colour": why, "at": [round(v, 3) for v in c]})
                if s1 - s0 >= 0.4:
                    flow_arrow(f"arrow:{lid}", a + u * (spots[0] + 0.06), u, radius, cam_pos, arrow_mat, coll_bands)
    return stencils, bands


# hoses -----------------------------------------------------------------------------------------------------------------

HOSE_OD = 1.7         # hose outside diameter over the line's own
OVER_BARB = 0.024     # how far a hose is pushed over the barb it ends on


def hose_path(points, blocked, step=0.01):
    """A hose laid along a routed run: the run's points resampled every centimetre and relaxed, its two ends held straight, as far as it
    stays out of the boxes in `blocked`."""
    line = [points[0]]
    for a, b in zip(points, points[1:]):
        n = max(1, round((b - a).length / step))
        line += [a.lerp(b, i / n) for i in range(1, n + 1)]
    hold = min(5, (len(line) - 2) // 2)
    free = [p for p in line]
    best = free

    def clear(path):
        return not any(all(lo[i] < p[i] < hi[i] for i in range(3)) for p in path[hold:-hold or None] for lo, hi in blocked)
    for k in range(1, 401):
        nxt = list(free)
        for i in range(hold, len(free) - hold):
            nxt[i] = free[i].lerp((free[i - 1] + free[i + 1]) / 2, 0.7)
        free = nxt
        if k % 25 == 0:
            if not clear(free):
                break
            best = free
        elif k < 25:
            best = free
    return best


def hoses(meshes, assembly, lines_graph, coll):
    """Rubber hoses with a clamp at each end in place of the rigid tube of every line the drawing marks as a hose. The STEP keeps the tube.
    Returns (the solids left, the lines dressed)."""
    done = []
    rubber, clamp = industrial.Mat("hose-rubber"), industrial.make("stainless-brushed", axis=2)
    skin = rubber.finish(rubber.principled(Base_Color=(0.018, 0.018, 0.020), Roughness=0.48, Specular_IOR_Level=0.45))
    for lid, g in lines_graph.items():
        run = assembly["lines"].get(lid)
        if not g.get("hose") or not run:
            continue
        gone = [o for o in meshes if (leaf_info(o)[0] or "").startswith(lid + ".")]
        meshes = [o for o in meshes if o not in gone]
        for o in gone:
            bpy.data.objects.remove(o, do_unlink=True)
        r = run["spec"]["od"] * MM * HOSE_OD / 2
        pts = [Vector(p) * MM for p in run["points"]]
        ends = {(g.get(e) or {}).get("ref") for e in ("from", "to")}
        blocked = [([v * MM - r for v in s["box"][:3]], [v * MM + r for v in s["box"][3:]]) for s in assembly.get("solids", [])
                   if s["owner"] not in ends and s["id"] not in ends and not str(s["id"]).startswith(lid + ".")]
        u0, u1 = (pts[1] - pts[0]).normalized(), (pts[-2] - pts[-1]).normalized()
        path = [pts[0] - u0 * OVER_BARB, *hose_path(pts, blocked), pts[-1] - u1 * OVER_BARB]
        cu = bpy.data.curves.new(f"hose:{lid}", "CURVE")
        cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = "3D", r, 8, True
        sp = cu.splines.new("POLY")
        sp.points.add(len(path) - 1)
        for q, p in zip(sp.points, path):
            q.co = (*p, 1)
        sp.use_smooth = True
        cu.materials.append(skin)
        link(bpy.data.objects.new(cu.name, cu), coll)
        for p, u in ((pts[0], u0), (pts[-1], u1)):
            at = p - u * OVER_BARB / 2
            cylinder_between(f"clamp:{lid}", at - u * 0.0045, at + u * 0.0045, r * 1.09, clamp, coll, verts=48)
            screw = box_mesh(f"clamp-screw:{lid}", 0.016, 0.008, 0.010, clamp, coll)
            screw.matrix_world = Matrix.Translation(at + Vector((0, 0, r * 1.09 + 0.003))) @ u.to_track_quat("Z", "Y").to_matrix().to_4x4()
        done.append(lid)
    return meshes, done


# 4. the plant room --------------------------------------------------------------------------------------------------

def hazard(name="hazard"):
    m = industrial.Mat(name)
    tc = m.node("ShaderNodeTexCoord")
    mp = m.node("ShaderNodeMapping", vector_type="POINT")
    m.put(mp.inputs["Vector"], tc.outputs["Object"])
    mp.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(45))
    mp.inputs["Scale"].default_value = (1 / 0.09,) * 3
    w = m.node("ShaderNodeTexWave", wave_type="BANDS", bands_direction="X", wave_profile="SAW")
    m.put(w.inputs["Vector"], mp.outputs[0])
    w.inputs["Scale"].default_value = 1.0
    sep = m.rng(w.outputs["Fac"], 0.49, 0.51, 0.0, 1.0)
    col = m.mix(sep, (0.78, 0.55, 0.02), (0.02, 0.02, 0.02))
    wear = m.rng(m.noise(tc.outputs["Object"], 25.0, 5.0), 0.45, 0.7, 0.0, 0.5)
    col = m.mix(wear, col, (0.12, 0.12, 0.11))
    return m.finish(m.principled(Base_Color=col, Roughness=0.5))


def room(box_lo, box_hi, coll, assets, floor_z, margin=None, lab=False, keep=()):
    """A closed room round the plant: floor, four walls with daylight behind their windows, a ceiling, doors and signs. A plant
    hall also has a bund with a floor drain round the plant, safety lines and insulated, aluminium-clad pipework along the back wall. `margin` is how far the room reaches past the plant to the left, right, front and back; it grows until
    every point in `keep` (the cameras) stands 0.8 m inside. A plant over 8 m tall stands in an open yard instead. A lab (`lab` on) is a 3.2 m high room with wall cupboards, not a
    plant hall. Leaves the room and the plant's box on the scene (`room_bounds`, `subject_box`) for a camera move to plan with."""
    outdoor = not lab and box_hi.z - floor_z > plant_room.YARD_ABOVE
    ml, mr, mf, mb = margin or ((1.7, 2.4, 3.2, 1.6) if lab else (3.8, 4.6, 5.5, 3.6))
    rx0, rx1, ry0, ry1 = box_lo.x - ml, box_hi.x + mr, box_lo.y - mf, box_hi.y + mb
    rx0, rx1 = min([rx0] + [p.x - 0.8 for p in keep]), max([rx1] + [p.x + 0.8 for p in keep])
    ry0, ry1 = min([ry0] + [p.y - 0.8 for p in keep]), max([ry1] + [p.y + 0.8 for p in keep])
    if outdoor:
        rx0, rx1, ry0, ry1 = plant_room.yard(box_lo, box_hi, floor_z, coll, keep)
    cx, cy = (rx0 + rx1) / 2, (ry0 + ry1) / 2
    hx, hy = (rx1 - rx0) / 2, (ry1 - ry0) / 2
    tex = (assets or {}).get("floor") or {}
    floor_mat = industrial.wall_scan(tex["diffuse"], tex.get("rough"), tex.get("normal"), tile_m=3.7, paint=(0.30, 0.295, 0.28), cover=0.75, name="yard-concrete") if outdoor and tex else industrial.floor_epoxy(tex.get("diffuse"), tex.get("rough"), tex.get("normal"), tile_m=2.2, tint=(0.6, 0.62, 0.6))
    out = {"floor": bool(tex), "outdoor": outdoor}
    fl = box_mesh("room:floor", hx * 2, hy * 2, 0.02, floor_mat, coll, bevel=0.0)
    fl.location = (cx, cy, floor_z - 0.01)
    # a tall column stands well under the ceiling, and so does the highest camera
    wall_h = max([3.2 if lab else 5.6, box_hi.z - floor_z + (0.6 if lab else 1.2)] + [p.z - floor_z + 0.8 for p in keep])
    walls = None if outdoor else plant_room.enclose((rx0, rx1, ry0, ry1), floor_z, wall_h, coll, assets, lab)
    out["bounds"] = [rx0, rx1, ry0, ry1, floor_z, floor_z + wall_h]
    bpy.context.scene["room_bounds"] = out["bounds"]
    bpy.context.scene["subject_box"] = [*box_lo, *box_hi]
    if lab:
        w = walls["back"]
        plant_room.lab_wall(w, max(0.3, box_lo.x - rx0 - 0.3), min(w.length - 0.3, box_hi.x - rx0 + 0.6), coll)
        plant_room.door(walls["right"], walls["right"].length * 0.55, coll, (0.30, 0.33, 0.34))
        plant_room.sign(walls["right"], walls["right"].length * 0.55 + 0.47, 2.4, "safe", "EXIT", coll, 0.09)
        plant_room.sign(w, 0.75, 1.75, "must", "EYE PROTECTION\nMUST BE WORN", coll, 0.042)
        plant_room.extinguisher(walls["left"], walls["left"].length - 0.45, coll)
        return out
    # bund kerb around the skid, hazard-striped on top
    m = 0.55
    x0, x1 = box_lo.x - m, box_hi.x + m
    y0, y1 = box_lo.y - m, box_hi.y + m
    kerb = industrial.paint_plain((0.20, 0.21, 0.20), 0.7, "kerb")
    haz = hazard()
    kh, kw = 0.09, 0.12
    for name, c, s in (("front", ((x0 + x1) / 2, y0, floor_z + kh / 2), (x1 - x0 + kw, kw, kh)), ("rear", ((x0 + x1) / 2, y1, floor_z + kh / 2), (x1 - x0 + kw, kw, kh)),
                       ("west", (x0, (y0 + y1) / 2, floor_z + kh / 2), (kw, y1 - y0, kh)), ("east", (x1, (y0 + y1) / 2, floor_z + kh / 2), (kw, y1 - y0, kh))):
        k = box_mesh(f"room:kerb-{name}", *s, kerb, coll, bevel=0.004)
        k.location = c
        t = box_mesh(f"room:kerb-top-{name}", s[0] * 1.0005, s[1] * 1.0005, 0.0012, haz, coll, bevel=0.0)
        t.location = (c[0], c[1], floor_z + kh + 0.0006)
    # floor drain with galvanised grating inside the bund at the front, and a drain channel line
    gr = industrial.grating("room:drain-grating", 0.5, 0.5)
    gr.data.materials.append(industrial.make("galvanised", axis=0))
    gr.location = (box_lo.x + 0.9, y0 + 0.5, floor_z + 0.004)
    coll.objects.link(gr)
    pit = box_mesh("room:drain-pit", 0.5, 0.5, 0.05, industrial.paint_plain((0.01, 0.01, 0.01), 0.9, "pit"), coll, bevel=0.0)
    pit.location = (gr.location.x, gr.location.y, floor_z - 0.002)
    frame = box_mesh("room:drain-frame", 0.54, 0.54, 0.006, industrial.make("galvanised", axis=0), coll, bevel=0.0008)
    frame.location = (gr.location.x, gr.location.y, floor_z + 0.001)
    # safety lines 1.2 m outside the bund, worn yellow paint
    line_mat = industrial.paint_plain((0.62, 0.45, 0.02), 0.6, "floor-line")
    gap = 1.25
    lw = 0.10
    for name, c, s in (("front", ((x0 + x1) / 2, y0 - gap, floor_z + 0.0006), (x1 - x0 + 2 * gap, lw, 0.0012)), ("west", (x0 - gap, (y0 + y1) / 2 - 0.0, floor_z + 0.0006), (lw, y1 - y0 + gap, 0.0012)),
                       ("east", (x1 + gap, (y0 + y1) / 2, floor_z + 0.0006), (lw, y1 - y0 + gap, 0.0012))):
        ln = box_mesh(f"room:line-{name}", *s, line_mat, coll, bevel=0.0)
        ln.location = c
    if outdoor:
        return out
    w = walls["back"]
    plant_room.switchboard(w, w.length - 3.4, coll)
    plant_room.sign(w, w.length - 2.2, 2.2, "warn", "DANGER  400 V", coll, 0.05)
    plant_room.sign(w, w.length * 0.30, 1.75, "must", "EYE PROTECTION\nMUST BE WORN", coll, 0.075)
    plant_room.door(walls["left"], walls["left"].length * 0.62, coll, (0.02, 0.16, 0.08))
    plant_room.sign(walls["left"], walls["left"].length * 0.62 + 0.47, 2.28, "safe", "EXIT", coll, 0.10)
    plant_room.extinguisher(walls["left"], walls["left"].length * 0.62 - 0.6, coll)
    r = walls["right"]
    plant_room.roller_door(r, r.length / 2 - 1.3, r.length / 2 + 1.3, 2.28, coll)
    plant_room.sign(r, r.length / 2 - 2.1, 1.7, "warn", "KEEP CLEAR", coll, 0.075)
    plant_room.sign(walls["front"], walls["front"].length * 0.35, 1.75, "fire", "NO SMOKING\nNO NAKED FLAMES", coll, 0.07)
    plant_room.sign(walls["front"], walls["front"].length * 0.68, 1.75, "safe", "FIRST AID", coll, 0.09)
    # insulated header and a cable tray along the back wall
    clad = industrial.make("aluminium-clad", axis=0, ring_pitch=1.1)
    by = ry1 - 0.62
    for k, (z, r) in enumerate(((4.15, 0.14), (4.57, 0.09))):
        a, b = Vector((rx0 + 0.3, by, floor_z + z)), Vector((rx1 - 0.3, by, floor_z + z))
        cyl = cylinder_between(f"room:clad-{k}", a, b, r, clad, coll, verts=48)
        for sx in range(-int((hx - 0.4) / 1.5), int((hx - 0.4) / 1.5) + 1):
            cylinder_between(f"room:clad-hanger-{k}-{sx}", Vector((cx + sx * 1.5, by, floor_z + z + r)), Vector((cx + sx * 1.5, by, floor_z + wall_h)), 0.008, industrial.make("galvanised", axis=2), coll, verts=8)
    tray = grating("room:tray", 2 * hx - 0.6, 0.3, coll)
    tray.location = (cx, by + 0.4, floor_z + 3.85)
    return out


def grating(name, width, depth, coll):
    g = industrial.grating(name, width, depth, pitch=0.04, rod_pitch=0.2, bar_h=0.03)
    g.data.materials.append(industrial.make("galvanised", axis=0))
    coll.objects.link(g)
    return g


# 5. light and cameras ------------------------------------------------------------------------------------------------

def world_setup(scene, assets, room_strength=0.1, studio_strength=0.3, outdoor=False):
    """Room HDRI for diffuse light and the background; a softbox studio HDRI for glossy rays, so metal reflects clean
    broad boxes instead of the room's clutter. Without images a neutral grey stands in. `outdoor` puts the sky round
    the plant instead, for light, background and reflections."""
    w = bpy.data.worlds.new("plant-room")
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    room_img = (assets or {}).get("sky" if outdoor else "hdri")
    studio_img = None if outdoor else (assets or {}).get("studio")
    if room_img:
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        env.image = bpy.data.images.load(room_img, check_existing=True)
        nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
        mp.inputs["Rotation"].default_value = (0.0, 0.0, math.radians((assets or {}).get("hdri_rotation", 200.0)))
        nt.links.new(mp.outputs[0], env.inputs["Vector"])
        col = env.outputs["Color"]
    else:
        col = None
    if studio_img and col is not None:
        env2 = nt.nodes.new("ShaderNodeTexEnvironment")
        env2.image = bpy.data.images.load(studio_img, check_existing=True)
        mp2 = nt.nodes.new("ShaderNodeMapping")
        mp2.inputs["Rotation"].default_value = (0.0, 0.0, math.radians((assets or {}).get("studio_rotation", 20.0)))
        nt.links.new(tc.outputs["Generated"], mp2.inputs["Vector"])
        nt.links.new(mp2.outputs[0], env2.inputs["Vector"])
        lp = nt.nodes.new("ShaderNodeLightPath")
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        sc = nt.nodes.new("ShaderNodeMath")
        sc.operation = "MULTIPLY"
        sc.inputs[1].default_value = studio_strength / max(room_strength, 1e-3)
        nt.links.new(env2.outputs["Color"], sc.inputs[0])
        sc2 = nt.nodes.new("ShaderNodeVectorMath")
        sc2.operation = "SCALE"
        nt.links.new(env2.outputs["Color"], sc2.inputs[0])
        sc2.inputs["Scale"].default_value = studio_strength / max(room_strength, 1e-3)
        nt.links.new(lp.outputs["Is Glossy Ray"], mix.inputs[0])
        nt.links.new(col, mix.inputs[6])
        nt.links.new(sc2.outputs[0], mix.inputs[7])
        col = mix.outputs[2]
    if col is not None:
        nt.links.new(col, bg.inputs["Color"])
    else:
        bg.inputs["Color"].default_value = (0.35, 0.50, 0.75, 1.0) if outdoor else (0.5, 0.52, 0.52, 1.0)
    bg.inputs["Strength"].default_value = room_strength
    nt.links.new(bg.outputs[0], out.inputs[0])
    scene.world = w
    return {"outdoor": outdoor, "hdri": bool(room_img), "studio": bool(studio_img and room_img)}


def area_light(name, loc, target, size, watts, kelvin, coll, shape="RECTANGLE", size_y=None):
    d = bpy.data.lights.new(name, "AREA")
    d.shape = shape
    d.size = size
    if shape == "RECTANGLE":
        d.size_y = size_y or size
    d.energy = watts
    try:
        d.use_temperature = True
        d.temperature = kelvin
    except AttributeError:
        pass
    ob = bpy.data.objects.new(name, d)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    ob.visible_camera = False
    link(ob, coll)
    return ob


def lights(box_lo, box_hi, floor_z, coll, power=0.22, lab=False, ceiling_z=None):
    """Linear LED fittings (5000 K) in two rows along the plant, one every 2.5 m or so, so a long train is lit along its whole
    length: each is a lit fitting a camera can see with an area light under it. Three softboxes no camera sees shape the metal: a
    big one from the front right, a weak one from the left, a cool one behind that edges steel and tubing. A lab has a 3.2 m
    ceiling: its fittings sit on it, so the bench top, glass and tubing get the strong top light and the shadows a real lab has."""
    cx, cy = (box_lo.x + box_hi.x) / 2, (box_lo.y + box_hi.y) / 2
    span = box_hi.x - box_lo.x
    ceiling_z = ceiling_z if ceiling_z is not None else floor_z + (3.2 if lab else 5.6)
    if lab:
        top, fit, w_fit, dys = ceiling_z - 0.09, 1.2, 34, (-1.3, 0.35)
        n = max(2, int(math.ceil(span / 1.4)))
        xs = [cx + (i - (n - 1) / 2) * min(1.4, span / n) for i in range(n)]
    else:
        # above a plant taller than the usual 5 m, or a fitting would hang in front of its top; the light on the floor stays the same
        top = floor_z + max(5.0, min(box_hi.z - floor_z + 0.6, ceiling_z - floor_z - 0.3))
        fit, w_fit, dys = 1.5, 1150 * power * ((top - floor_z) / 5.0) ** 2, (-1.6, 1.6)
        n = max(2, int(math.ceil(span / 2.5)))
        w_fit *= (2.0 / n) ** 0.5  # more fittings along a long plant, each a little dimmer: the light under any one stays what two give
        xs = [cx + (i - (n - 1) / 2) * min(2.5, span / n) for i in range(n)]
    lit = plant_room.emission("fitting-lit", (1.0, 0.97, 0.92), 9.0)
    body = industrial.paint_plain((0.6, 0.6, 0.6), 0.4, "fitting")
    for j, dy in enumerate(dys):
        for i, x in enumerate(xs):
            plant_room.fitting((x, cy + dy, top), fit, coll, lit, body, ceiling_z, rods=not lab)
            area_light(f"lamp-{j}-{i}", (x, cy + dy, top), (x, cy + dy, floor_z), fit, w_fit, 5000, coll, size_y=0.18)
    if lab:  # the softboxes stand on the open side in front of the bench, below the ceiling
        area_light("softbox-key", (cx + 2.2, cy - 2.6, floor_z + 2.3), (cx, cy - 0.3, 1.0), 1.2, 80, 5600, coll, size_y=0.9)
        area_light("softbox-fill", (cx - 2.4, cy - 2.2, floor_z + 1.9), (cx, cy, 1.0), 2.0, 25, 6500, coll, size_y=1.4)
        area_light("rim-back", (cx - 1.6, cy + 1.2, floor_z + 2.5), (cx, cy - 0.2, 1.0), 0.8, 90, 7000, coll, size_y=0.5)
    else:
        area_light("softbox-key", (cx + 4.4, cy - 4.4, floor_z + 3.6), (cx, cy - 0.5, 1.0), 1.5, 1700 * power, 5600, coll, size_y=1.0)
        area_light("softbox-fill", (cx - 4.6, cy - 3.0, floor_z + 2.4), (cx, cy, 1.0), 3.0, 500 * power, 6500, coll, size_y=2.0)
        area_light("rim-back", (cx - 3.0, cy + 3.8, floor_z + 3.0), (cx, cy, 1.0), 1.2, 2000 * power, 7000, coll, size_y=0.8)


def make_camera(name, loc, target, lens, coll, fstop=None, focus=None, sensor=36.0):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.sensor_width = sensor
    cd.clip_start = 0.05
    cd.clip_end = 1500.0
    ob = bpy.data.objects.new(name, cd)
    ob.location = loc
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    link(ob, coll)
    if fstop:
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = fstop
        cd.dof.aperture_blades = 7
        if focus is not None:
            e = bpy.data.objects.new(f"{name}-focus", None)
            e.location = focus
            link(e, coll)
            cd.dof.focus_object = e
    return ob


def _frame_offsets(loc, target, lens, corners, aspect=2 / 3, sensor=36.0):
    """Extents of `corners` in the frame of a camera at `loc` looking at `target`: (left, right, down, up) as fractions of the
    half-width and half-height (sensor fit on the long side), and the camera's right and up axes. None when a corner is behind."""
    f = (Vector(target) - Vector(loc)).normalized()
    r = f.cross(Vector((0, 0, 1))).normalized()
    u = r.cross(f)
    hx = (sensor / 2) / lens
    xs, ys = [], []
    for c in corners:
        v = c - loc
        z = v.dot(f)
        if z <= 0.05:
            return None
        xs.append(v.dot(r) / z / hx)
        ys.append(v.dot(u) / z / (hx * aspect))
    return (min(xs), max(xs), min(ys), max(ys)), r, u


def presets(skid_lo, skid_hi, floor_z, plates, macro_tag, coll, hero_az=-36.0, hero_el=14.0, points=None):
    """hero 3/4 from front right; operator eye level (1.6 m above the floor) square to the pump manifold; valve macro on a
    tagged valve's plate with its focus on the plate. Returns { name: camera object } and the cameras' placements."""
    c = (skid_lo + skid_hi) / 2
    diag = (skid_hi - skid_lo).length
    target = Vector((c.x, c.y, (skid_lo.z + skid_hi.z) / 2))
    az, el = math.radians(hero_az), math.radians(hero_el)
    d = diag * 0.3
    away = Vector((-math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    # a close shot: `points` are the corners of the equipment, valves and instruments, and those fill the frame. Vent stacks, off-page
    # lines and the skid's far corners may run out of it. Start close, centre the aim on what is seen, back off until it fits.
    corners = points or [Vector((x, y, z)) for x in (skid_lo.x, skid_hi.x) for y in (skid_lo.y, skid_hi.y) for z in (skid_lo.z, skid_hi.z)]
    f = -away
    right = f.cross(Vector((0, 0, 1))).normalized()
    up = right.cross(f)
    aim = target

    def centred(axis, depths):
        # the camera keeps its direction, so sliding it along `axis` moves every corner the same way and the off-centre sum only falls:
        # halving finds the slide that centres them, and a corner close to the lens cannot throw the aim off
        at = [(v - aim).dot(axis) for v in corners]
        lo, hi = min(at), max(at)
        for _ in range(40):
            t = (lo + hi) / 2
            off = [(a - t) / z for a, z in zip(at, depths)]
            lo, hi = (t, hi) if max(off) + min(off) > 0 else (lo, t)
        return (lo + hi) / 2

    for _ in range(160):
        depths = [(v - aim).dot(f) + d for v in corners]
        seen = None
        if min(depths) > 0.05:
            target = aim + right * centred(right, depths) + up * centred(up, depths)
            seen = _frame_offsets(target + away * d, target, 28.0, corners)
        if seen and max(abs(v) for v in seen[0]) <= 0.93:
            break
        d *= 1.03
    hero_loc = target + away * d
    cams = {"hero": make_camera("cam-hero", hero_loc, target, 28.0, coll, fstop=11.0, focus=target)}
    if seen:
        cams["hero"]["fill"] = [round(v, 4) for v in seen[0]]
    # on a skid the operator stands before the manifold, right of the middle; a bench is narrow enough to be seen whole
    x0, x1 = min(v.x for v in corners), max(v.x for v in corners)
    if x1 - x0 < 3.0:
        man = Vector(((x0 + x1) / 2, c.y, floor_z + 1.0))
        op_loc = Vector(((x0 + x1) / 2 + 0.3, skid_lo.y - 2.1, 1.6 + floor_z))
    else:
        man = Vector((c.x + 1.35, c.y - 0.5, floor_z + 0.95))
        op_loc = Vector((c.x + 1.0, skid_lo.y - 2.6, 1.6 + floor_z))
    cams["operator"] = make_camera("cam-operator", op_loc, man, 28.0, coll, fstop=8.0, focus=man)
    if macro_tag in plates:
        p = plates[macro_tag]
        pc = Vector(p["center"])
        n = Vector(p["normal"])
        up = Vector((0, 0, 1))
        right = up.cross(n).normalized()
        loc = pc + n * 0.5 + right * 0.06 + up * 0.04
        cams["macro"] = make_camera("cam-macro", loc, pc + right * -0.012, 100.0, coll, fstop=9.0, focus=pc)
    return cams
