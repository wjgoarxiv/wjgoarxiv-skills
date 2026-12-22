"""Shared building blocks for the process parts: primitives placed by point and direction, B16.5 weld-neck flanges and
nozzles, 2:1 ellipsoidal heads, handwheels and the role-coloured assembly every maker returns through.

Everything is millimetres, Z up. A "role" names a material class (paint, steel, stainless, ...): the part's solids are
fused per role and coloured by it, and the role is the node name in the exported glTF so lookdev can pick a shader.
"""
import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from build123d import AngularDirection, Axis, Color, Compound, Edge, Face, Location, Plane, Solid, Vector, Wire  # noqa: E402

import standards as std  # noqa: E402
from common import Part, Port  # noqa: E402

X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)

# role -> (r, g, b) in sRGB; the first word of a role is its material class.
ROLES = {
    "paint-grey": (0.60, 0.65, 0.66),     # vessel and tank shells, carbon steel with a light grey coat
    "paint-blue": (0.12, 0.30, 0.58),     # valve bodies, pump casings
    "paint-green": (0.18, 0.45, 0.32),    # compressors
    "paint-teal": (0.10, 0.45, 0.50),     # motors
    "paint-red": (0.78, 0.12, 0.08),      # handwheels, levers, safety valves
    "paint-yellow": (0.92, 0.72, 0.10),   # gas cylinder shoulders, actuators
    "paint-orange": (0.90, 0.42, 0.10),
    "paint-dark": (0.16, 0.17, 0.19),     # baseplates, frames
    "paint-white": (0.88, 0.89, 0.88),    # HDPE tank, instrument housings, unit boxes
    "steel": (0.50, 0.52, 0.55),          # flanges, bolts, stems
    "stainless": (0.80, 0.81, 0.82),      # stainless shells, tubes, gauges
    "brass": (0.78, 0.60, 0.25),
    "rubber": (0.04, 0.04, 0.045),
    "glass": (0.62, 0.80, 0.88),
    "plastic-grey": (0.55, 0.58, 0.60),   # PVC-U
    "concrete": (0.55, 0.54, 0.52),
}


# ---------------------------------------------------------------- primitives

def _frame(at, d, x=None):
    d = Vector(*d).normalized()
    if x is None:
        x = Vector(1, 0, 0) if abs(d.Z) > 0.999 else Vector(0, 0, 1).cross(d).normalized()
    return Plane(origin=at, x_dir=x, z_dir=d)


def place(shape, at=(0, 0, 0), d=Z, x=None):
    """Moves a shape built at the origin along +Z so it starts at `at` and points along `d`."""
    return shape.moved(Location(_frame(at, d, x)))


def cyl(r, length, at=(0, 0, 0), d=Z):
    return Solid.make_cylinder(r, length, _frame(at, d))


def tube(ro, ri, length, at=(0, 0, 0), d=Z):
    return cyl(ro, length, at, d) - cyl(ri, length, at, d)


def cone(r1, r2, length, at=(0, 0, 0), d=Z):
    return Solid.make_cone(r1, r2, length, _frame(at, d))


def sphere(r, at=(0, 0, 0)):
    return Solid.make_sphere(r, Plane(origin=at))


def bx(x0, x1, y0, y1, z0, z1):
    return Solid.make_box(x1 - x0, y1 - y0, z1 - z0, Plane(origin=(x0, y0, z0)))


def cbox(cx, cy, z0, lx, ly, h):
    """Box centred on (cx, cy) in plan, from z0 up by h."""
    return bx(cx - lx / 2, cx + lx / 2, cy - ly / 2, cy + ly / 2, z0, z0 + h)


def torus(R, r, at=(0, 0, 0), d=Z):
    return Solid.make_torus(R, r, _frame(at, d))


def lathe(pts):
    """Solid of revolution about Z from a closed (r, z) polygon."""
    wire = Wire.make_polygon([Vector(r, 0, z) for r, z in pts], close=True)
    return Solid.revolve(Face(wire), 360, Axis.Z)


def union(*shapes):
    shapes = [s for s in shapes if s is not None]
    out = shapes[0]
    for s in shapes[1:]:
        out = out.fuse(s)
    return out


def cut(shape, *tools):
    for t in tools:
        shape = shape - t
    return shape


def ring_pattern(n, radius, f, phase=0.5):
    """f(angle, x, y) for n points on a circle; phase 0.5 straddles the centre lines."""
    return [f(a, radius * math.cos(a), radius * math.sin(a)) for a in (2 * math.pi * (k + phase) / n for k in range(n))]


# ---------------------------------------------------------------- ellipsoidal heads and shells

def ellipse_arc(a, b, z0, a0, a1, clockwise=False):
    """Quarter ellipse in the XZ plane centred at (0, 0, z0): semi-axes a (radial) and b (vertical), angles in degrees."""
    plane = Plane(origin=(0, 0, z0), x_dir=(1, 0, 0), z_dir=(0, -1, 0))
    return Edge.make_ellipse(a, b, plane, a0, a1, angular_direction=AngularDirection.CLOCKWISE if clockwise else AngularDirection.COUNTER_CLOCKWISE)


def capsule(R, straight, b_top, b_bot, z0=0.0):
    """Vertical body of revolution: cylinder radius R from z0 to z0+straight with ellipsoidal ends of depth b_top and
    b_bot (b = 0 gives a flat end). Axis Z."""
    edges = []
    z1 = z0 + straight
    if b_bot > 0:
        edges.append(ellipse_arc(R, b_bot, z0, 270, 360))
    edges.append(Edge.make_line((R, 0, z0), (R, 0, z1)))
    if b_top > 0:
        # Drawn from the pole outward (90 to 0, clockwise): a head whose arc ends on the axis reads back from a STEP file with
        # zero area, and the solid is lost; one that starts on the axis survives the round trip.
        edges.append(ellipse_arc(R, b_top, z1, 90, 0, clockwise=True))
        edges.append(Edge.make_line((0, 0, z1 + b_top), (0, 0, z0 - b_bot)))
    else:
        edges.append(Edge.make_line((R, 0, z1), (0, 0, z1)))
        edges.append(Edge.make_line((0, 0, z1), (0, 0, z0 - b_bot)))
    if b_bot <= 0:
        edges.insert(0, Edge.make_line((0, 0, z0), (R, 0, z0)))
    # Two half revolutions glued: a head face that holds the pole of a surface of revolution inside it (a nozzle off the axis cuts
    # its hole there) comes back from a STEP file with the wrong outline and the solid is invalid; split in two, the pole sits
    # on the edge between the faces and the solid survives the write-read cycle.
    half = Solid.revolve(Face(Wire(edges)), 180, Axis.Z)
    return half.fuse(half.rotate(Axis.Z, 180), glue=True)


def head_z(R, b, x):
    """Height of a 2:1 ellipsoidal head's outer surface above its tangent line at horizontal offset x from the axis."""
    return b * math.sqrt(max(0.0, 1 - (x / R) ** 2))


# ---------------------------------------------------------------- flanges and nozzles

def flange_solid(nps, cls=150, wall=None, at=(0, 0, 0), d=X, bore=None, weld_od=None, neck=None):
    """B16.5 weld-neck flange: its raised face at `at`, facing along `d` (the body extends back along -d), bored to the
    pipe bore, with the bolt holes straddling the centre lines. The weld end has the pipe OD, or `weld_od` over `neck`
    mm of length (a valve body's integral flange). Returns (solid, neck length)."""
    f = std.flange(nps, cls)
    od = std.PIPE[f["nps"]][0]
    w = wall if wall is not None else std.PIPE[f["nps"]][1][40]
    br = bore / 2 if bore else od / 2 - w
    rf, tf = f["rf"], f["tf"]
    y = neck if neck is not None else max(f["neck"], rf + tf + 8)
    wr = (weld_od or od) / 2
    pts = [(br, 0), (f["rfd"] / 2, 0), (f["rfd"] / 2, -rf), (f["od"] / 2, -rf), (f["od"] / 2, -(rf + tf)), (wr if weld_od else f["hub"] / 2, -(rf + tf)),
           (wr, -y), (br, -y)]
    body = lathe(pts)
    holes = ring_pattern(f["bolts"], f["bc"] / 2, lambda a, px, py: cyl(f["bolt"] / 2 + 1.6, rf + tf + 2, (px, py, -(rf + tf) - 1), Z))
    body = body - Compound(children=holes)
    return place(body, at, d), y


def nozzle(at, d, nps, length, cls=150, wall=None, embed=60.0):
    """A flanged nozzle on a shell. `at` is where its axis meets the shell surface, `length` runs from there to the
    flange face along the unit direction `d`. Returns dict(neck, bore, flange, port, od): `neck` is a solid pipe from
    `embed` inside the shell to the flange weld end (fuse it into the outer body before hollowing), `bore` the cylinder
    to cut through the shell and neck, `flange` the weld-neck flange solid, `port` the Port at the face centre."""
    d = Vector(*d).normalized()
    f = std.flange(nps, cls)
    od, w = std.PIPE[f["nps"]][0], wall or std.PIPE[f["nps"]][1][80 if cls == 300 else 40]
    p0 = Vector(*at)
    flange, y = flange_solid(f["nps"], cls, w, p0 + d * length, d)
    start = p0 - d * embed
    neck = cyl(od / 2, embed + length - y + 0.0, start, d)
    bore = cyl(od / 2 - w, embed + length + 1, start, d)
    face = p0 + d * length
    return {"neck": neck, "bore": bore, "flange": flange, "od": od, "nps": f["nps"],
            "port": Port((face.X, face.Y, face.Z), (d.X, d.Y, d.Z), od)}


def default_nozzle_nps(D):
    """Nozzle size for a vessel of outside diameter D (mm)."""
    for lim, n in ((350, 0.75), (700, 1.5), (1300, 2), (2200, 3), (3200, 4)):
        if D < lim:
            return n
    return 6


def flange_pair_end(nps, cls, wall, x_face, d_sign, od=None):
    """A flange at an inline item's end: face at x = x_face, facing outward (d_sign = -1 for the a end)."""
    return flange_solid(nps, cls, wall, (x_face, 0, 0), (d_sign, 0, 0))


# ---------------------------------------------------------------- handwheels, levers, small hardware

def handwheel(r, z, spokes=4, rim=None):
    """Handwheel of radius r centred on the Z axis at height z: a chamfered rim, a hub and spokes."""
    rim = rim or max(1.6, r * 0.07)
    w, h = rim * 1.0, rim * 0.8
    rim_s = lathe([(r - 2 * w, z - h * 0.6), (r - 1.4 * w, z - h), (r - 0.6 * w, z - h), (r, z - h * 0.4), (r, z + h * 0.4),
                   (r - 0.6 * w, z + h), (r - 1.4 * w, z + h), (r - 2 * w, z + h * 0.6)])
    parts = [rim_s, cyl(r * 0.16, r * 0.30, (0, 0, z - r * 0.15))]
    for kk in range(spokes):
        a = 360 / spokes * kk
        s = cyl(max(1.2, r * 0.035), r - 2 * w - r * 0.08 + 1.0, (r * 0.08, 0, z), X)
        parts.append(s.rotate(Axis.Z, a))
    return union(*parts)


def lever(length, z, width, thick, grip=None, ang=0.0):
    """Quarter-turn lever on the Z axis at height z: a flat bar from a boss, with a grip sleeve (returned separately)."""
    bar = bx(-length * 0.12, length, -width / 2, width / 2, z, z + thick)
    boss = cyl(width * 0.8, thick * 2.2, (0, 0, z - thick * 0.6))
    bar = union(bar, boss).rotate(Axis.Z, ang)
    sleeve = None
    if grip:
        sleeve = cyl(width * 0.62, grip, (length - grip, 0, z - width * 0.12), X).moved(Location((0, 0, 0)))
        sleeve = sleeve.rotate(Axis.Z, ang)
    return bar, sleeve


# ---------------------------------------------------------------- assembly

class Asm:
    """Collects shapes by role, fuses each role into solids, colours them and returns the Part's compound."""

    def __init__(self):
        self.roles = {}
        self.ports = {}
        self.meta = {}

    def add(self, role, *shapes):
        self.roles.setdefault(role, []).extend(s for s in shapes if s is not None)
        return self

    def port(self, name, p):
        self.ports[name] = p
        return p

    def build(self, label, **meta):
        solids = []
        for role, shapes in self.roles.items():
            if not shapes:
                continue
            fused = union(*shapes) if len(shapes) > 1 else shapes[0]
            for s in fused.solids():
                s.color = Color(*ROLES[role])
                s.label = role
                solids.append(s)
        shape = Compound(children=solids, label=label)
        m = {"roles": sorted(self.roles), **self.meta, **meta}
        return Part(shape, dict(self.ports), m)


def size_of(item, key, default):
    v = (item.get("size") or {}).get(key)
    return default if v in (None, 0) else v


def line_nps(item, name):
    """The NPS of the line the drawing brings to this port, or None (a tube, or a part built on its own)."""
    return ((item.get("ports") or {}).get(name) or {}).get("nps")


def under(item, nps, cls, least=330.0, only=None):
    """Height over the floor of the face of a nozzle that points down: at least `least`, and enough for the pipe on it to turn, that is
    its mating flange, the reducer to the line size, a long-radius elbow and 25 mm clear under the pipe (route.mjs counts the same). `only` limits it to one port."""
    f = std.flange(nps, cls)
    nozzle, need = std.PIPE[f["nps"]][0], least
    for name, line in (item.get("ports") or {}).items():
        if (only and name != only) or not (name.startswith("bottom") or name == "shell-out") or not (line or {}).get("elbow90_mm"):
            continue
        step = abs(line["od_mm"] - nozzle)
        reducer = 50.8 + 0.6 * step if step > 0.5 else 0.0
        need = max(need, math.ceil(max(f["neck"], f["rf"] + f["tf"] + 8) + reducer + line["elbow90_mm"] + line["od_mm"] / 2 + 30.0))
    return float(need)


def p(at, d, od=0.0):
    return Port(tuple(float(round(v, 4)) for v in at), tuple(float(v) for v in d), od)
