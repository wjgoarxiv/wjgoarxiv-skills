"""Building blocks for the lab-apparatus parts (exact B-rep, build123d, millimetres).

Every maker builds its sub-assemblies in a local frame (axis = Z) and places them with `place`. Parts are returned as a
Compound whose children are labelled "<name>#<material>"; the material key reads in MATERIALS (colour and PBR hints for
the glTF contact sheet and for lookdev).

Port rule for lab parts: a port point always lies on a face of the part. Where a hose or tube joins, the stub ends in a
closed face (tube stubs carry a 0.3 mm end cap, hose barbs are solid), so the router's tube starts on that face.
"""
import math

from build123d import Axis, Color, Compound, Edge, Face, Location, Plane, Solid, Vector, Wire

from common import Part, Port

CAP = 0.3  # mm, the closed end face of a tube stub

# Fractional OD instrument tube: key (inches) -> (OD, wall, minimum bend radius), mm. Mirrors data/standards.mjs TUBE;
# test/3dscenes-plant-lab.test.mjs fails when the two drift apart.
TUBE = {0.125: (3.18, 0.71, 9.5), 0.25: (6.35, 0.89, 14.3), 0.375: (9.53, 0.89, 23.8), 0.5: (12.7, 1.24, 38.1)}
# Compression-fitting nut across flats and nut length, mm.
NUT_AF = {0.125: 7.9, 0.25: 11.1, 0.375: 14.3, 0.5: 19.1}
NUT_L = {0.125: 8.5, 0.25: 10.4, 0.375: 12.5, 0.5: 14.5}
BODY_L = {0.125: 5.5, 0.25: 7.6, 0.375: 9.0, 0.5: 10.5}

MATERIALS = {
    # key: (rgba, metallic, roughness, transmission)
    "stainless": ((0.74, 0.75, 0.77, 1), 1.0, 0.30, 0),
    "stainless-brushed": ((0.66, 0.67, 0.69, 1), 1.0, 0.48, 0),
    "brass": ((0.80, 0.60, 0.22, 1), 1.0, 0.32, 0),
    "aluminium": ((0.80, 0.81, 0.83, 1), 1.0, 0.40, 0),
    "anodised-black": ((0.05, 0.05, 0.06, 1), 0.9, 0.42, 0),
    "cast-iron": ((0.10, 0.10, 0.11, 1), 0.7, 0.55, 0),
    "glass": ((0.86, 0.93, 0.96, 1), 0.0, 0.03, 0.95),
    "sapphire": ((0.80, 0.90, 1.00, 1), 0.0, 0.02, 0.95),
    "ptfe": ((0.93, 0.93, 0.90, 1), 0.0, 0.50, 0),
    "peek": ((0.74, 0.62, 0.42, 1), 0.0, 0.45, 0),
    "rubber": ((0.03, 0.03, 0.035, 1), 0.0, 0.70, 0),
    "vinyl-red": ((0.65, 0.07, 0.06, 1), 0.0, 0.50, 0),
    "plastic-black": ((0.04, 0.04, 0.045, 1), 0.0, 0.40, 0),
    "plastic-grey": ((0.42, 0.44, 0.46, 1), 0.0, 0.45, 0),
    "plastic-yellow": ((0.85, 0.68, 0.08, 1), 0.0, 0.45, 0),
    "paint-white": ((0.86, 0.87, 0.86, 1), 0.0, 0.40, 0),
    "paint-ivory": ((0.80, 0.80, 0.77, 1), 0.0, 0.42, 0),
    "paint-teal": ((0.0, 0.42, 0.40, 1), 0.0, 0.38, 0),
    "paint-blue": ((0.10, 0.28, 0.52, 1), 0.2, 0.38, 0),
    "paint-grey": ((0.52, 0.54, 0.56, 1), 0.2, 0.42, 0),
    "paint-green": ((0.08, 0.32, 0.20, 1), 0.2, 0.35, 0),
    "paint-red": ((0.62, 0.08, 0.06, 1), 0.2, 0.35, 0),
    "paint-black": ((0.03, 0.03, 0.035, 1), 0.2, 0.35, 0),
    "paint-brown": ((0.30, 0.17, 0.08, 1), 0.2, 0.35, 0),
    "laminate": ((0.17, 0.18, 0.19, 1), 0.0, 0.30, 0),
    "display": ((0.01, 0.025, 0.03, 1), 0.0, 0.08, 0),
    "dial": ((0.93, 0.93, 0.90, 1), 0.0, 0.45, 0),
    "water": ((0.12, 0.40, 0.62, 0.6), 0.0, 0.05, 0.6),
    "water-clear": ((0.80, 0.92, 0.96, 0.25), 0.0, 0.05, 0.9),
}

# Cylinder paint by gas code (a common colour code; the cylinder's own label always governs in a lab).
GAS_PAINT = {"CH4": "paint-red", "H2": "paint-red", "N2": "paint-black", "CO2": "paint-grey", "HE": "paint-brown",
             "AR": "paint-green", "O2": "paint-green", "AIR": "paint-black"}


def opt(item, key, default):
    """Reads an override from the sized item: item['size'][key], then item[key], else the default."""
    item = item or {}
    s = item.get("size") or {}
    if key in s and s[key] is not None:
        return s[key]
    if key in item and item[key] is not None:
        return item[key]
    return default


def tube_spec(key):
    k = float(key)
    if k not in TUBE:
        raise ValueError(f"tube size {key} in is not in the tube table ({', '.join(str(x) for x in TUBE)})")
    od, wall, bend = TUBE[k]
    return {"key": k, "od": od, "wall": wall, "minBend": bend, "af": NUT_AF[k], "nut": NUT_L[k], "body": BODY_L[k]}


def one(x):
    """A boolean result as one shape (build123d returns a ShapeList from some operations)."""
    if isinstance(x, (list, tuple)) or type(x).__name__ == "ShapeList":
        return x[0] if len(x) == 1 else Compound(list(x))
    return x


def cut(a, *bs):
    for b in bs:
        a = one(a.cut(b))
    return a


def common(a, b):
    return one(a.intersect(b))


def place(shape, at=(0, 0, 0), z=(0, 0, 1), x=None):
    """Moves a shape built around the origin with axis Z onto a frame: origin `at`, axis `z`, optional x direction."""
    z = tuple(float(c) for c in z)
    if x is None and abs(z[2]) > 0.999999:
        x = (1, 0, 0)
    plane = Plane(origin=at, z_dir=z, x_dir=x) if x is not None else Plane(origin=at, z_dir=z)
    return shape.moved(Location(plane))


def cyl(r, h, at=(0, 0, 0), z=(0, 0, 1)):
    return Solid.make_cylinder(r, h, Plane(origin=at, z_dir=z))


def tube(ro, ri, h, at=(0, 0, 0), z=(0, 0, 1)):
    return cut(cyl(ro, h, at, z), cyl(ri, h, at, z))


def box(x0, x1, y0, y1, z0, z1):
    return Solid.make_box(x1 - x0, y1 - y0, z1 - z0, Plane(origin=(x0, y0, z0)))


def cbox(cx, cy, z0, sx, sy, h):
    """A box from a centre in plan, a base height z0, plan size sx x sy and height h."""
    return box(cx - sx / 2, cx + sx / 2, cy - sy / 2, cy + sy / 2, z0, z0 + h)


def rbox(x0, x1, y0, y1, z0, z1, r):
    """A box with its four vertical edges rounded."""
    b = box(x0, x1, y0, y1, z0, z1)
    return one(b.fillet(r, b.edges().filter_by(Axis.Z)))


def sphere(r, at=(0, 0, 0)):
    return Solid.make_sphere(r).moved(Location(at))


def lathe(profile, at=(0, 0, 0), z=(0, 0, 1)):
    """Solid of revolution. `profile` is a list of (r, z) points of a closed polygon in the half plane r >= 0, turned
    about the axis; arcs are written as ('arc', (rm, zm), (r, z)) three-point entries."""
    edges, cur = [], None
    first = profile[0]
    cur = first
    for p in list(profile[1:]) + [first]:
        if p and p[0] == "arc":
            _, m, e = p
            edges.append(Edge.make_three_point_arc(Vector(cur[0], 0, cur[1]), Vector(m[0], 0, m[1]), Vector(e[0], 0, e[1])))
            cur = e
        else:
            if abs(cur[0] - p[0]) > 1e-9 or abs(cur[1] - p[1]) > 1e-9:
                edges.append(Edge.make_line(Vector(cur[0], 0, cur[1]), Vector(p[0], 0, p[1])))
            cur = p
    solid = Solid.revolve(Face(Wire(edges)), 360, Axis.Z)
    return place(solid, at, z) if (at != (0, 0, 0) or tuple(z) != (0, 0, 1)) else solid


def hexprism(af, h, at=(0, 0, 0), z=(0, 0, 1), chamfer=True):
    """Hex bar across flats `af`, length `h`; with `chamfer` the corners are turned at 30 degrees like a nut."""
    rc = af / math.sqrt(3)
    pts = [Vector(rc * math.cos(math.radians(60 * k)), rc * math.sin(math.radians(60 * k)), 0) for k in range(6)]
    prism = Solid.extrude(Face(Wire.make_polygon(pts, close=True)), Vector(0, 0, h))
    if chamfer:
        r0 = af / 2 * 0.97
        c = (rc - r0) * math.tan(math.radians(30))
        turn = lathe([(0, 0), (r0, 0), (rc + 0.01, c), (rc + 0.01, h - c), (r0, h), (0, h)])
        prism = common(prism, turn)
    return place(prism, at, z) if (at != (0, 0, 0) or tuple(z) != (0, 0, 1)) else prism


def socket_cap(r_head, h_head, af_socket, at=(0, 0, 0), z=(0, 0, 1)):
    """Socket-head cap screw head (the visible part) with its hex socket."""
    head = cyl(r_head, h_head)
    head = one(head.fillet(0.4, [e for e in head.edges() if abs(e.center().Z - h_head) < 1e-6]))
    head = cut(head, hexprism(af_socket, h_head * 0.6, at=(0, 0, h_head * 0.4), chamfer=False))
    return place(head, at, z)


def hex_bolt(af, h, at=(0, 0, 0), z=(0, 0, 1)):
    return hexprism(af, h, at, z)


def ring_positions(radius, n, phase=0.0):
    return [(radius * math.cos(math.radians(phase + 360.0 * k / n)), radius * math.sin(math.radians(phase + 360.0 * k / n))) for k in range(n)]


def fuse(shapes):
    shapes = [s for s in shapes if s is not None]
    out = shapes[0]
    for s in shapes[1:]:
        out = one(out.fuse(s))
    return out


def stub(od, wall, length):
    """Tube stub from the origin along +Z: hollow, closed by a CAP-thick end face so the port lies on the part."""
    return cut(cyl(od / 2, length), cyl(od / 2 - wall, length - CAP))


def fitting_end(tube_key, length=12.0, body=False):
    """One compression end in local frame (axis +Z outward, origin at the host face): nut, tube stub, and with `body`
    the male hex body below the host face. Returns (shapes, port_at_local_z, od)."""
    t = tube_spec(tube_key)
    shapes = [("nut", "stainless", hexprism(t["af"], t["nut"])), ("tube", "stainless", stub(t["od"], t["wall"], t["nut"] + length))]
    if body:
        shapes.append(("fitting-body", "stainless", hexprism(t["af"] + 1.6, t["body"] + 2.0, at=(0, 0, -(t["body"] + 2.0)))))
    return shapes, t["nut"] + length, t["od"]


def barb(r_tip, length, ridges=3):
    """Hose barb from the origin along +Z: a solid olive with `ridges` serrations; the tip face carries the port."""
    pts = [(0, 0), (r_tip + 0.8, 0)]
    pitch = length / (ridges + 0.5)
    z = pitch * 0.5
    for _ in range(ridges):
        pts += [(r_tip + 0.2, z), (r_tip + 1.5, z + pitch * 0.25), (r_tip + 1.5, z + pitch * 0.45), (r_tip + 0.2, z + pitch * 0.55)]
        z += pitch
    pts += [(r_tip - 0.2, length - 1.0), (r_tip - 1.0, length), (0, length)]
    return lathe(pts)


def knob(r, h, flutes=0):
    """Round handle with a skirt: local +Z, origin at the base."""
    pts = [(0, 0), (r * 0.8, 0), (r, h * 0.15), (r, h * 0.85), (r * 0.85, h), (0, h)]
    k = lathe(pts)
    for a in range(flutes):
        ang = 360.0 * a / flutes
        notch = cyl(r * 0.07, h, at=(r * 1.0 * math.cos(math.radians(ang)), r * 1.0 * math.sin(math.radians(ang)), 0))
        k = cut(k, notch)
    return k


def gauge(d=50.0, depth=20.0, stem_r=3.5, stem_len=10.0, kind="bourdon"):
    """Dial pressure gauge, local frame: axis +Z is the dial normal, origin at the stem's seat on the host; the dial faces
    +Z at the far end. Returns [(label, material, shape)] of: stem, case, dial, needle, ticks."""
    r = d / 2
    out = [("gauge-stem", "brass", cyl(stem_r, stem_len)),
           ("gauge-socket", "brass", hexprism(stem_r * 3.0, 4.0, at=(0, 0, 0)))]
    z0 = stem_len
    case = one(tube(r, r - 2.5, depth, at=(0, 0, z0)).fuse(cyl(r - 2.4, 1.5, at=(0, 0, z0))))
    out.append(("gauge-case", "stainless", case))
    bezel = tube(r + 0.6, r - 3.2, 3.0, at=(0, 0, z0 + depth - 2.5))
    out.append(("gauge-bezel", "stainless-brushed", bezel))
    out.append(("gauge-dial", "dial", cyl(r - 2.5, 0.8, at=(0, 0, z0 + depth - 5.0))))
    zt = z0 + depth - 4.2
    for k in range(11):
        a = math.radians(225 - 27 * k)
        tick = box(r * 0.72, r * 0.86, -0.5, 0.5, 0, 0.5)
        out.append((f"gauge-tick{k}", "plastic-black", place(tick, at=(0, 0, zt), z=(0, 0, 1), x=(math.cos(a), math.sin(a), 0))))
    a = math.radians(225 - 27 * 3.6)
    out.append(("gauge-needle", "paint-red", place(box(-r * 0.12, r * 0.74, -0.7, 0.7, 0, 0.9), at=(0, 0, zt + 0.5), x=(math.cos(a), math.sin(a), 0))))
    out.append(("gauge-hub", "stainless", cyl(2.4, 2.2, at=(0, 0, zt))))
    return out


class Asm:
    """Collects labelled, materialled shapes for one part and builds the compound and the meta."""

    def __init__(self, name):
        self.name = name
        self.items = []
        self.materials = {}

    def add(self, label, material, shape):
        if shape is None:
            return
        rgba, *_ = MATERIALS[material]
        full, n = f"{label}#{material}", 1
        while full in self.materials:
            n += 1
            full = f"{label}.{n}#{material}"
        s = shape.moved(Location((0, 0, 0)))
        s.label = full
        s.color = Color(*rgba)
        self.items.append(s)
        self.materials[full] = material
        return s

    def addall(self, triples, at=(0, 0, 0), z=(0, 0, 1), x=None):
        """Adds local-frame (label, material, shape) triples placed on a frame."""
        for label, material, shape in triples:
            self.add(label, material, place(shape, at, z, x))

    def part(self, ports, **meta):
        comp = Compound(children=self.items, label=self.name)
        meta = {"materials": self.materials, **meta}
        return Part(comp, ports, meta)


def port(at, d, size=0.0):
    return Port(tuple(round(float(c), 4) for c in at), tuple(float(c) for c in d), float(size))


def sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def add3(a, b):
    return tuple(x + y for x, y in zip(a, b))


def mul(a, k):
    return tuple(x * k for x in a)


def cross(a, b):
    return (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])


def dial_x(normal, up):
    """x direction that makes a gauge face read unmirrored for a viewer on the `normal` side with `up` as screen up."""
    return cross(up, normal)


def unit(v):
    n = math.sqrt(sum(c * c for c in v))
    return tuple(c / n for c in v)


def inline_ends(asm, x_face, tube_key, stub_len=12.0):
    """Adds a compression nut and tube stub on each side of an inline body whose end faces sit at +-x_face. Returns the
    two ports (a at -X, b at +X)."""
    t = tube_spec(tube_key)
    for side, name in ((-1, "a"), (1, "b")):
        at = (side * x_face, 0, 0)
        asm.add(f"nut-{name}", "stainless", place(hexprism(t["af"], t["nut"]), at, (side, 0, 0)))
        asm.add(f"tube-{name}", "stainless", place(stub(t["od"], t["wall"], t["nut"] + stub_len), at, (side, 0, 0)))
    reach = x_face + t["nut"] + stub_len
    return {"a": port((-reach, 0, 0), (-1, 0, 0), t["od"]), "b": port((reach, 0, 0), (1, 0, 0), t["od"])}


def prism_x(pts_yz, x0, x1):
    """A polygon given in (y, z) extruded along +X from x0 to x1."""
    face = Face(Wire.make_polygon([Vector(x0, y, z) for y, z in pts_yz], close=True))
    return Solid.extrude(face, Vector(x1 - x0, 0, 0))
