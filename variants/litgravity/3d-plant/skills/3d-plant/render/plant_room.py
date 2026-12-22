"""The room round a rendered plant, and what is inside a view cell. Everything here is dressing for the picture: it is on no
drawing, it is not in the STEP file, and every object's name starts with `room:` or `contents:` so a report can say so.

A closed room (four walls, a ceiling, windows with daylight behind them, lit fittings, doors, signs) is what lets a camera
look in any direction, gives metal something real to reflect, and gives the picture a cool daylight against warm lamps.
"""
import math
import random

import bpy
import bmesh
from mathutils import Matrix, Vector

import industrial
import plant_scene as ps

UP = Vector((0, 0, 1))


def emission(name, color, strength, clouds=False):
    b = industrial.Mat(name)
    e = b.node("ShaderNodeEmission")
    if clouds:  # a bright overcast sky with some blue in it
        geo = b.node("ShaderNodeNewGeometry")
        puff = b.rng(b.noise(b.stretched(geo.outputs["Position"], 0.5, 0.5, 1.1), 1.0, 6.0), 0.42, 0.62, 0.0, 1.0)
        b.put(e.inputs["Color"], b.mix(puff, color, (0.92, 0.95, 1.0)))
    else:
        e.inputs["Color"].default_value = tuple(color) + (1.0,)
    e.inputs["Strength"].default_value = strength
    return b.finish(e)


def block(name, lo, hi, mat, coll, bevel=0.0):
    lo, hi = Vector(lo), Vector(hi)
    ob = ps.box_mesh(f"room:{name}", *(hi - lo), mat, coll, bevel=bevel)
    ob.location = (lo + hi) / 2
    return ob


class Wall:
    """One wall in its own frame: `u` runs along it to the right as seen from inside the room, `z` up, `d` out of the wall into the room."""

    def __init__(self, name, origin, u, n, length):
        self.name, self.o, self.u, self.n, self.length = name, Vector(origin), Vector(u), Vector(n), length

    def at(self, u, z, d=0.0):
        return self.o + self.u * u + UP * z + self.n * d

    def box(self, name, u0, u1, z0, z1, d0, d1, mat, coll, bevel=0.0):
        a, b = self.at(u0, z0, d0), self.at(u1, z1, d1)
        return block(f"{self.name}-{name}", [min(x, y) for x, y in zip(a, b)], [max(x, y) for x, y in zip(a, b)], mat, coll, bevel)

    def text(self, name, body, u, z, d, size, mat, coll):
        t = ps.text_object(f"room:{self.name}-{name}", body, size, coll, mat, extrude=0.0003, props={"plant_text": "room"})
        t.matrix_world = ps.frame_matrix(self.at(u, z, d), self.n)
        return t


def windows(wall, spans, sill, head, h, mats, coll, sky):
    """The wall's masonry with an opening per span, a frame with mullions in each opening and the sky behind it."""
    t = 0.24
    wall.box("masonry-low", 0, wall.length, 0, sill, -t, 0, mats["wall"], coll)
    wall.box("masonry-top", 0, wall.length, head, h, -t, 0, mats["wall"], coll)
    edges = [0.0] + [v for s in spans for v in s] + [wall.length]
    for i in range(0, len(edges), 2):
        if edges[i + 1] - edges[i] > 1e-3:
            wall.box(f"masonry-pier{i}", edges[i], edges[i + 1], sill, head, -t, 0, mats["wall"], coll)
    f = 0.05
    for k, (a, b) in enumerate(spans):
        for nm, u0, u1, z0, z1 in (("sill", a, b, sill, sill + f), ("head", a, b, head - f, head), ("l", a, a + f, sill, head), ("r", b - f, b, sill, head)):
            wall.box(f"window{k}-{nm}", u0, u1, z0, z1, -0.16, -0.10, mats["frame"], coll, bevel=0.003)
        n = max(1, round((b - a) / 0.95))
        for m in range(1, n):
            u = a + (b - a) * m / n
            wall.box(f"window{k}-mullion{m}", u - 0.02, u + 0.02, sill, head, -0.15, -0.11, mats["frame"], coll, bevel=0.003)
        wall.box(f"window{k}-board", a - 0.04, b + 0.04, sill - 0.03, sill, -0.12, 0.05, mats["frame"], coll, bevel=0.003)
    if spans:  # one sky per wall, far wider than the wall, so a slanting look through a window still ends on it
        pane = wall.box("sky", -5, wall.length + 5, sill - 4, head + 5, -0.92, -0.90, sky, coll)
        pane.visible_shadow = False  # the sun shines through it


def spread(length, width, gap, margin=0.8, keep=()):
    """Window spans of one width, evenly spaced along a wall, leaving out any that would cut into a `keep` interval."""
    n = max(1, int((length - 2 * margin + gap) / (width + gap)))
    if length < 2 * margin + width:
        return []
    step = (length - 2 * margin - width) / max(1, n - 1) if n > 1 else 0.0
    first = margin if n > 1 else (length - width) / 2
    out = [(first + i * step, first + i * step + width) for i in range(n)]
    return [s for s in out if not any(s[0] < b and s[1] > a for a, b in keep)]


def roller_door(wall, u0, u1, h, coll):
    """A steel roller shutter: curved slats 75 mm high between guide rails under a curtain box."""
    steel = industrial.make("galvanised", axis=0)
    me = bpy.data.meshes.new("room:roller")
    bm = bmesh.new()
    rows, per = int(h / 0.075), 6
    prev = None
    for i in range(rows * per + 1):
        z = i * 0.075 / per
        d = 0.03 + 0.014 * abs(math.sin(math.pi * i / per))
        cur = [bm.verts.new(wall.at(u, z, d)) for u in (u0, u1)]
        if prev:
            bm.faces.new((prev[0], prev[1], cur[1], cur[0]))
        prev = cur
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("room:roller-door", me)
    ob.data.materials.append(steel)
    ps.link(ob, coll)
    for nm, a, b in (("l", u0 - 0.1, u0 + 0.02), ("r", u1 - 0.02, u1 + 0.1)):
        wall.box(f"roller-rail-{nm}", a, b, 0, h + 0.05, 0, 0.09, steel, coll, bevel=0.004)
    wall.box("roller-box", u0 - 0.15, u1 + 0.15, h, h + 0.38, 0, 0.36, steel, coll, bevel=0.01)


def door(wall, u0, coll, color, width=0.95):
    leaf, frame = industrial.paint_plain(color, 0.35, "door"), industrial.paint_plain((0.10, 0.11, 0.115), 0.4, "door-frame")
    wall.box("door-frame", u0 - 0.06, u0 + width + 0.06, 0, 2.16, 0, 0.03, frame, coll, bevel=0.004)
    wall.box("door-leaf", u0, u0 + width, 0.01, 2.1, 0.03, 0.055, leaf, coll, bevel=0.003)
    metal = industrial.make("stainless-brushed", axis=2)
    wall.box("door-kick", u0 + 0.05, u0 + width - 0.05, 0.05, 0.28, 0.055, 0.057, metal, coll)
    ps.cylinder_between("room:door-handle", wall.at(u0 + 0.10, 1.02, 0.10), wall.at(u0 + 0.24, 1.02, 0.10), 0.010, metal, coll)
    ps.cylinder_between("room:door-spindle", wall.at(u0 + 0.10, 1.02, 0.05), wall.at(u0 + 0.10, 1.02, 0.10), 0.010, metal, coll)


SIGNS = {  # ISO 7010 colour families: what the colour says, then the words
    "fire": ((0.48, 0.015, 0.015), (0.85, 0.85, 0.85)), "must": ((0.01, 0.09, 0.33), (0.85, 0.85, 0.85)),
    "safe": ((0.0, 0.17, 0.07), (0.85, 0.85, 0.85)), "warn": ((0.75, 0.48, 0.01), (0.015, 0.015, 0.015)),
}


def sign(wall, u, z, kind, body, coll, size=0.055):
    back, ink = SIGNS[kind]
    t = wall.text(f"sign-text-{body[:8]}", body, u, z, 0.0085, size, industrial.paint_plain(ink, 0.5, f"sign-ink-{kind}"), coll)
    w, h = ps.text_width(t)
    wall.box(f"sign-{body[:8]}", u - w / 2 - size, u + w / 2 + size, z - h / 2 - size * 0.8, z + h / 2 + size * 0.8, 0.002, 0.008, industrial.paint_plain(back, 0.35, f"sign-{kind}"), coll, bevel=0.001)


def extinguisher(wall, u, coll):
    red, black = industrial.paint_plain((0.42, 0.01, 0.01), 0.22, "extinguisher"), industrial.make("rubber", axis=2)
    a, b = wall.at(u, 0.55, 0.13), wall.at(u, 0.98, 0.13)
    ps.cylinder_between("room:extinguisher", a, b, 0.075, red, coll, verts=48)
    ps.cylinder_between("room:extinguisher-neck", b, b + UP * 0.07, 0.022, black, coll, verts=24)
    ps.cylinder_between("room:extinguisher-hose", b + UP * 0.05 + wall.u * 0.03, a + UP * 0.12 + wall.u * 0.095, 0.010, black, coll)
    sign(wall, u, 1.55, "fire", "FIRE\nEXTINGUISHER", coll, 0.04)


def switchboard(wall, u0, coll, doors=3):
    """A row of floor-standing electrical cabinets with vents, handles and pilot lamps."""
    grey, dark = industrial.paint_plain((0.42, 0.43, 0.42), 0.35, "cabinet"), industrial.paint_plain((0.02, 0.02, 0.022), 0.5, "cabinet-dark")
    metal = industrial.make("stainless-brushed", axis=2)
    wall.box("cabinet-plinth", u0, u0 + 0.8 * doors, 0, 0.1, 0.05, 0.42, dark, coll)
    for k in range(doors):
        a = u0 + 0.8 * k
        wall.box(f"cabinet{k}", a + 0.002, a + 0.798, 0.1, 2.0, 0.03, 0.44, grey, coll, bevel=0.004)
        wall.box(f"cabinet{k}-door", a + 0.02, a + 0.78, 0.13, 1.97, 0.44, 0.458, grey, coll, bevel=0.004)
        wall.box(f"cabinet{k}-handle", a + 0.70, a + 0.73, 0.98, 1.14, 0.458, 0.485, metal, coll, bevel=0.003)
        for j in range(7):
            wall.box(f"cabinet{k}-louvre{j}", a + 0.2, a + 0.6, 0.30 + j * 0.03, 0.312 + j * 0.03, 0.456, 0.462, dark, coll)
        for j, c in enumerate(((0.02, 0.9, 0.15), (0.9, 0.35, 0.02), (0.9, 0.02, 0.02))):
            p = wall.at(a + 0.28 + 0.12 * j, 1.62, 0.458)
            lit = emission(f"pilot-{j}", c, 3.0 if j == 0 else 0.15)
            ps.cylinder_between(f"room:pilot-{k}-{j}", p, p + wall.n * 0.014, 0.012, lit, coll, verts=20)
        wall.box(f"cabinet{k}-label", a + 0.27, a + 0.53, 1.76, 1.82, 0.458, 0.46, industrial.make("plate-steel"), coll)


def lab_wall(wall, u0, u1, coll):
    """What hangs behind a lab bench: socket trunking and wall cupboards with a shelf of bottles under them."""
    white, seam = industrial.paint_plain((0.62, 0.63, 0.62), 0.3, "cupboard"), industrial.paint_plain((0.05, 0.05, 0.05), 0.6, "seam")
    metal = industrial.make("stainless-brushed", axis=0)
    wall.box("trunking", u0, u1, 1.12, 1.24, 0, 0.05, white, coll, bevel=0.004)
    u = u0 + 0.3
    while u < u1 - 0.3:
        wall.box(f"socket-{u:.1f}", u, u + 0.146, 1.137, 1.223, 0.05, 0.058, white, coll, bevel=0.003)
        for du in (0.035, 0.111):
            p = wall.at(u + du, 1.18, 0.058)
            ps.cylinder_between("room:socket-hole", p, p + wall.n * 0.0006, 0.019, seam, coll, verts=24)
        u += 0.75
    n = max(2, int((u1 - u0) * 0.55 / 0.6))
    for k in range(n):
        a = u0 + 0.25 + k * 0.6
        wall.box(f"cupboard{k}", a + 0.002, a + 0.598, 1.85, 2.55, 0, 0.33, white, coll, bevel=0.003)
        wall.box(f"cupboard{k}-door", a + 0.006, a + 0.594, 1.856, 2.544, 0.332, 0.35, white, coll, bevel=0.003)
        wall.box(f"cupboard{k}-pull", a + 0.47, a + 0.57, 1.88, 1.892, 0.35, 0.37, metal, coll, bevel=0.002)
    s0, s1 = u0 + 0.25 + n * 0.6 + 0.15, u1 - 0.25
    if s1 - s0 > 0.5:
        wall.box("shelf", s0, s1, 1.85, 1.875, 0, 0.26, white, coll, bevel=0.002)
        rnd = random.Random(4)
        glassy = [industrial.paint_plain(c, 0.12, f"bottle-{i}") for i, c in enumerate(((0.10, 0.03, 0.005), (0.55, 0.57, 0.56), (0.02, 0.07, 0.16)))]
        cap = industrial.paint_plain((0.01, 0.06, 0.25), 0.4, "bottle-cap")
        u = s0 + 0.08
        while u < s1 - 0.08:
            r, hh = rnd.uniform(0.032, 0.048), rnd.uniform(0.13, 0.22)
            p = wall.at(u, 1.875, 0.13)
            ps.cylinder_between("room:bottle", p, p + UP * hh, r, rnd.choice(glassy), coll, verts=40)
            ps.cylinder_between("room:bottle-neck", p + UP * hh, p + UP * (hh + 0.035), r * 0.45, cap, coll, verts=24)
            u += r * 2 + rnd.uniform(0.02, 0.09)


def crates(box_lo, box_hi, floor_z, coll, taken):
    """Storage boxes on the bench's under-shelf, only where nothing of the rig runs."""
    colours = [industrial.paint_plain(c, 0.45, f"crate-{i}") for i, c in enumerate(((0.03, 0.12, 0.30), (0.30, 0.31, 0.31)))]
    lid = industrial.paint_plain((0.55, 0.56, 0.55), 0.4, "crate-lid")
    shelf = max((b[1].z for name, b in taken if "shelf" in name), default=None)
    if shelf is None:
        return 0
    n = 0
    for k, x in enumerate((-0.62, -0.22, 0.42)):
        cx, cy = (box_lo.x + box_hi.x) / 2 + x, (box_lo.y + box_hi.y) / 2
        lo, hi = Vector((cx - 0.18, cy - 0.13, shelf + 0.001)), Vector((cx + 0.18, cy + 0.13, shelf + 0.18))
        if any(all(lo[i] < b[1][i] and hi[i] > b[0][i] for i in range(3)) for _, b in taken):
            continue
        block(f"crate{k}", lo, (hi.x, hi.y, hi.z - 0.02), colours[k % 2], coll, bevel=0.008)
        block(f"crate{k}-lid", (lo.x - 0.008, lo.y - 0.008, hi.z - 0.02), (hi.x + 0.008, hi.y + 0.008, hi.z), lid, coll, bevel=0.004)
        n += 1
    return n


def enclose(bounds, floor_z, h, coll, assets, lab=False, power=1.0):
    """Four walls, a ceiling and daylight round the rectangle `bounds` (x0, x1, y0, y1, inside faces). Returns the walls by name."""
    x0, x1, y0, y1 = bounds
    scan = (assets or {}).get("wall") or {}
    paint = (0.40, 0.43, 0.44) if lab else (0.34, 0.35, 0.35)
    if scan:
        wall_mat = industrial.wall_scan(scan["diffuse"], scan.get("rough"), scan.get("normal"), paint=paint, cover=0.85 if lab else 0.3)
    else:
        wall_mat = industrial.wall_paint(paint)
    mats = {"wall": wall_mat, "frame": industrial.paint_plain((0.05, 0.055, 0.06), 0.35, "window-frame")}
    sky = emission("sky", (0.20, 0.42, 0.85), 2.2 if lab else 3.0, clouds=True)
    walls = {
        "back": Wall("wall-back", (x0, y1, floor_z), (1, 0, 0), (0, -1, 0), x1 - x0),
        "front": Wall("wall-front", (x1, y0, floor_z), (-1, 0, 0), (0, 1, 0), x1 - x0),
        "left": Wall("wall-left", (x0, y0, floor_z), (0, 1, 0), (1, 0, 0), y1 - y0),
        "right": Wall("wall-right", (x1, y1, floor_z), (0, -1, 0), (-1, 0, 0), y1 - y0),
    }
    sill, head = (1.05, 2.45) if lab else (2.35, 3.65)
    dado_h = 0.0 if lab else 1.2
    dado = industrial.paint_plain((0.018, 0.075, 0.066), 0.38, "dado")
    stripe = industrial.paint_plain((0.55, 0.56, 0.55), 0.4, "dado-line")
    for name, w in walls.items():
        spans = [] if lab and name in ("back", "right") else spread(w.length, 1.5 if lab else 1.9, 0.9 if lab else 1.3)
        windows(w, spans, sill, head, h, mats, coll, sky)
        if dado_h:
            w.box("dado", 0, w.length, 0, dado_h, 0, 0.004, dado, coll)
            w.box("dado-line", 0, w.length, dado_h, dado_h + 0.035, 0, 0.005, stripe, coll)
        else:
            w.box("skirting", 0, w.length, 0, 0.1, 0, 0.012, mats["frame"], coll, bevel=0.003)
    ceil = industrial.paint_plain((0.62, 0.63, 0.62) if lab else (0.42, 0.43, 0.43), 0.9, "ceiling")
    block("ceiling", (x0 - 0.3, y0 - 0.3, floor_z + h), (x1 + 0.3, y1 + 0.3, floor_z + h + 0.1), ceil, coll)
    if not lab:  # rolled beams across the hall
        beam = industrial.paint_plain((0.10, 0.11, 0.115), 0.45, "beam")
        n = max(2, int((x1 - x0) / 2.6))
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            for nm, hw, za, zb in (("top", 0.09, 0.0, 0.014), ("web", 0.006, 0.014, 0.25), ("foot", 0.09, 0.25, 0.264)):
                block(f"beam{i}-{nm}", (x - hw, y0, floor_z + h - zb), (x + hw, y1, floor_z + h - za), beam, coll)
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.angle, sun.color = (4.0 if lab else 9.0) * power, math.radians(0.6), (1.0, 0.93, 0.82)
    ob = bpy.data.objects.new("sun", sun)
    ob.rotation_euler = Vector((0.62, 0.42, -0.66)).to_track_quat("-Z", "Y").to_euler()
    ps.link(ob, coll)
    return walls


YARD_ABOVE = 8.0  # metres: a plant taller than this stands outdoors, as columns do


def yard(box_lo, box_hi, floor_z, coll, keep=(), apron=14.0):
    """An open yard for a tall plant: a concrete apron, a wall of precast panels between posts round it, gravel beyond, and the
    sun. The sky comes from the world (`world_setup` with `outdoor`). Returns the apron's rectangle (x0, x1, y0, y1)."""
    xs, ys = [p.x for p in keep], [p.y for p in keep]
    x0, x1 = min([box_lo.x - apron] + [v - 2 for v in xs]), max([box_hi.x + apron] + [v + 2 for v in xs])
    y0, y1 = min([box_lo.y - apron] + [v - 2 for v in ys]), max([box_hi.y + apron] + [v + 2 for v in ys])
    b = industrial.Mat("gravel")
    geo = b.node("ShaderNodeNewGeometry")
    pos = geo.outputs["Position"]
    col = b.mix(b.rng(b.noise(pos, 0.15, 5.0), 0.35, 0.65, 0.0, 1.0), (0.16, 0.15, 0.13), (0.11, 0.125, 0.07))
    gravel = b.finish(b.principled(Base_Color=col, Roughness=0.95, Normal=b.bump(b.noise(pos, 28.0, 4.0), 0.6, 0.02)))
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    block("ground", (cx - 400, cy - 400, floor_z - 0.12), (cx + 400, cy + 400, floor_z - 0.04), gravel, coll)
    panel, post = industrial.wall_paint((0.36, 0.36, 0.34), "precast"), industrial.paint_plain((0.28, 0.28, 0.27), 0.8, "precast-post")
    for name, o, u, n, length in (("back", (x0, y1), (1, 0), (0, -1), x1 - x0), ("front", (x1, y0), (-1, 0), (0, 1), x1 - x0),
                                  ("left", (x0, y0), (0, 1), (1, 0), y1 - y0), ("right", (x1, y1), (0, -1), (-1, 0), y1 - y0)):
        w = Wall(f"yard-{name}", (*o, floor_z), (*u, 0), (*n, 0), length)
        w.box("panel", 0, length, 0, 2.4, -0.12, 0, panel, coll)
        w.box("coping", 0, length, 2.4, 2.46, -0.16, 0.04, post, coll, bevel=0.006)
        for k in range(int(length / 3) + 1):
            w.box(f"post{k}", k * 3 - 0.09, k * 3 + 0.09, 0, 2.5, -0.18, 0.06, post, coll, bevel=0.006)
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy, sun.angle, sun.color = 5.0, math.radians(0.6), (1.0, 0.95, 0.87)
    ob = bpy.data.objects.new("sun", sun)
    ob.rotation_euler = Vector((0.55, 0.60, -0.72)).to_track_quat("-Z", "Y").to_euler()
    ps.link(ob, coll)
    return x0, x1, y0, y1


def fitting(loc, length, coll, lit, body, ceiling_z, rods=True):
    """A linear light fitting: a white housing with a lit diffuser under it, on two rods from the ceiling."""
    x, y, z = loc
    block("fitting-body", (x - length / 2, y - 0.07, z + 0.02), (x + length / 2, y + 0.07, z + 0.075), body, coll, bevel=0.006)
    block("fitting-lit", (x - length / 2 + 0.02, y - 0.055, z + 0.012), (x + length / 2 - 0.02, y + 0.055, z + 0.0199), lit, coll)
    if rods:
        for sx in (-1, 1):
            p = Vector((x + sx * length * 0.35, y, z + 0.07))
            ps.cylinder_between("room:fitting-rod", p, Vector((p.x, p.y, ceiling_z)), 0.004, body, coll, verts=8)


# what a view cell holds ------------------------------------------------------------------------------------------------

SCREENS = {  # what a maker's display shows when it runs: rows of (left text, right text), or one large reading with its unit and small texts
    "lab.gc-7890": {"color": (0.25, 0.55, 1.0), "rows": (("Oven Temp", "60.0"), ("Front Inlet", "150.0"), ("Front Det", "200.0"), ("Aux Valve", "LOAD"))},
    "lab.chiller-lowtemp": {"color": (0.15, 1.0, 0.75), "reading": ("PV", "2.0", "\u00b0C", "SV  2.0")},
}


def screens(meshes, parts, coll):
    """Lit readings on the displays of instruments that would be switched on. The numbers are dressing. Returns the owners lit."""
    lit = []

    def text(owner, body, x, y, z, size, mat, align="LEFT"):
        o = ps.text_object(f"screen:{owner}", body, size, coll, mat, extrude=0.0, align=align, props={"plant_screen": owner})
        o.data.align_y, o.data.bevel_depth = "BOTTOM_BASELINE", 0.0
        o.rotation_euler, o.location = (math.pi / 2, 0, 0), (x, y - 0.0004, z)
    for p in parts:
        show = SCREENS.get(p.get("maker"))
        panes = [o for o in meshes if ps.leaf_info(o)[0] == p["id"] and ps.leaf_info(o)[2] == "display"]
        if not show or len(panes) != 1:
            continue
        a, b = ps.world_box(panes)
        if (b - a).y > 0.01:   # it faces another way than the front
            continue
        mat, h = emission(f"screen-{p['maker']}", show["color"], 2.5), (b - a).z
        for k, (left, right) in enumerate(show.get("rows", ())):
            z = b.z - h * (0.25 + 0.21 * k)
            text(p["id"], left, a.x + 0.007, a.y, z, 0.185 * h, mat)
            text(p["id"], right, b.x - 0.007, a.y, z, 0.185 * h, mat, "RIGHT")
        if "reading" in show:
            name, value, unit, small = show["reading"]
            text(p["id"], name, a.x + 0.010, a.y, b.z - 0.32 * h, 0.19 * h, mat)
            text(p["id"], value, b.x - 0.028, a.y, a.z + 0.22 * h, 0.64 * h, mat, "RIGHT")
            text(p["id"], unit, b.x - 0.024, a.y, a.z + 0.22 * h, 0.21 * h, mat)
            text(p["id"], small, a.x + 0.010, a.y, a.z + 0.16 * h, 0.16 * h, mat)
        lit.append(p["id"])
    return lit


def cell_contents(meshes, kinds, coll, facing=(0.0, -1.0, 0.0), fill=0.54, frames=480, seed=3):
    """Water, a crust of crystals at its surface and rising bubbles behind the windows of every cell with two opposed sapphire
    windows, and a lamp at the back window, which is how such a cell is looked into. Returns the owners it filled."""
    face = Vector(facing)
    owners = {}
    for o in meshes:
        owner, _, mat = ps.leaf_info(o)
        if mat == "sapphire":
            owners.setdefault(owner, []).append(o)
    done = []
    for owner, panes in owners.items():
        if len(panes) != 2:
            continue
        boxes = sorted((ps.world_box([p]) for p in panes), key=lambda b: ((b[0] + b[1]) / 2).dot(face))
        back, front = ((b[0] + b[1]) / 2 for b in boxes)
        axis = (front - back).normalized()
        if abs(axis.dot(face)) < 0.9:
            continue
        pane_t = min(boxes[0][1] - boxes[0][0])
        r = max(boxes[0][1] - boxes[0][0]) / 2 * 0.74
        half = (front - back).length / 2 - pane_t / 2 - 0.0003
        mid, side = (front + back) / 2, UP.cross(axis).normalized()
        level = (2 * fill - 1) * r
        place = Matrix.Translation(mid) @ Matrix((side, UP, axis)).transposed().to_4x4()   # local x to the side, y up, z to the viewer
        rnd = random.Random(seed)
        water = industrial.Mat("contents-water")
        wm = water.finish(water.principled(Base_Color=(0.90, 0.97, 0.98), Roughness=0.0, IOR=1.33, Transmission_Weight=1.0))
        # the water fills the view bore up to a level with a slight ripple and a meniscus at the wall
        bm = bmesh.new()
        n = 48
        a0 = math.asin(max(-1, min(1, level / r)))
        ring = [(r * 0.995 * math.cos(math.pi - a0 + (math.pi + 2 * a0) * i / n), r * 0.995 * math.sin(math.pi - a0 + (math.pi + 2 * a0) * i / n)) for i in range(n + 1)]
        half_w = r * 0.995 * math.cos(a0)
        top = []
        for i in range(1, 16):
            x = half_w * (1 - 2 * i / 16)
            top.append((x, level + 0.00025 * math.sin(7 * x / r) + 0.0009 * math.exp(-(half_w - abs(x)) / (0.09 * r))))
        prof = ring + top
        ends = [[bm.verts.new((x, y, z)) for x, y in prof] for z in (-half, half)]
        bm.faces.new(ends[0])
        bm.faces.new(ends[1])
        for i in range(len(prof)):
            j = (i + 1) % len(prof)
            bm.faces.new((ends[0][i], ends[0][j], ends[1][j], ends[1][i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(f"contents:{owner}-water")
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(me.name, me)
        ob.data.materials.append(wm)
        ob.matrix_world = place
        ps.link(ob, coll)
        # crystals: a ragged, frosty crust along the surface, thicker to the sides
        ice = industrial.Mat("contents-crystals")
        frost = ice.node("ShaderNodeMixShader")   # lit from behind, frost glows: light goes through it diffused, never as a lens
        through, front_lit = ice.node("ShaderNodeBsdfTranslucent"), ice.node("ShaderNodeBsdfDiffuse")
        through.inputs["Color"].default_value = front_lit.inputs["Color"].default_value = (0.88, 0.94, 0.97, 1.0)
        frost.inputs[0].default_value = 0.35
        ice.nt.links.new(through.outputs[0], frost.inputs[1])
        ice.nt.links.new(front_lit.outputs[0], frost.inputs[2])
        glow = ice.node("ShaderNodeEmission")      # what many bounces between the crystals add, which the ray budget cuts short
        glow.inputs["Color"].default_value, glow.inputs["Strength"].default_value = (0.80, 0.91, 1.0, 1.0), 0.75
        lit = ice.node("ShaderNodeAddShader")
        ice.nt.links.new(frost.outputs[0], lit.inputs[0])
        ice.nt.links.new(glow.outputs[0], lit.inputs[1])
        im = ice.finish(lit)
        bm = bmesh.new()
        for _ in range(210):
            x = rnd.uniform(-1, 1) * half_w * 0.98
            pile = 0.0011 + 0.0022 * (abs(x) / half_w) ** 2
            s = rnd.uniform(0.0005, 0.0013)
            v = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=s)["verts"]
            c = Vector((x, level + rnd.uniform(-0.6, 1.0) * pile, rnd.uniform(-0.1, 0.8) * half))
            for q in v:
                q.co = q.co * rnd.uniform(0.7, 1.25) + c
        me = bpy.data.meshes.new(f"contents:{owner}-crystals")
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(me.name, me)
        ob.data.materials.append(im)
        ob.matrix_world = place
        ps.link(ob, coll)
        # bubbles rise from below and stop at the crust; each run starts at its own time, so any stretch of frames shows some at every height
        air = industrial.Mat("contents-bubble")
        am = air.finish(air.principled(Base_Color=(1, 1, 1), Roughness=0.0, IOR=1.0 / 1.33, Transmission_Weight=1.0))
        for k in range(26):
            s = rnd.uniform(0.00035, 0.0011)
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=3, radius=s)
            for f in bm.faces:
                f.smooth = True
            me = bpy.data.meshes.new(f"contents:{owner}-bubble")
            bm.to_mesh(me)
            bm.free()
            ob = bpy.data.objects.new(me.name, me)
            ob.data.materials.append(am)
            ps.link(ob, coll)
            x = rnd.uniform(-0.72, 0.72) * r
            depth = rnd.uniform(0.1, 0.9) * half
            y0, y1 = -math.sqrt(r * r - x * x) * 0.92 + s, level - 0.0012 - s
            run = int(150 * (0.0008 / s) ** 0.5)
            start = 1 - rnd.randrange(run)
            while start < frames:
                for f, y in ((start, y0), (start + run - 1, y1)):
                    ob.location = place @ Vector((x, y, depth))
                    ob.keyframe_insert("location", frame=f)
                start += run
        # the lamp: a frosted disc in a black housing, a finger's width behind the back window's bolts
        out = -axis
        rear = back + out * (pane_t / 2 + 0.024)
        housing = industrial.make("steel-painted", **ps.LAB_RECIPES["anodised-black"][1])
        ps.cylinder_between(f"contents:{owner}-lamp-body", rear + out * 0.002, rear + out * 0.03, r * 2.2, housing, coll, verts=64)
        ps.cylinder_between(f"contents:{owner}-lamp", rear, rear + out * 0.002, r * 1.9, emission("contents-lamp", (0.92, 0.97, 1.0), 2.6), coll, verts=64)
        done.append(owner)
    bpy.context.scene.frame_set(1)
    return done
