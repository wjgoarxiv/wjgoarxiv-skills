"""Tube, fittings and small valves: compression fitting, tube run, needle, mini ball, check, relief, regulator.

Inline frame: origin at the midpoint on the tube axis, flow along +X, Z up; ports a (-X) and b (+X).
"""
import math

from build123d import Edge, Face, Plane, Solid, Vector, Wire

from common import part

from .kit import CAP, Asm, box, cyl, dial_x, fuse, gauge, hexprism, inline_ends, knob, lathe, one, opt, place, port, stub, tube_spec


def tv(v):
    return (v.X, v.Y, v.Z)


@part("lab.compression-fitting")
def compression_fitting(item=None):
    """Two-ferrule compression union (style 'union', default) or tee (style 'tee', branch up the +Z axis)."""
    item = item or {}
    t = tube_spec(opt(item, "tube", 0.25))
    style = opt(item, "style", "union")
    if style not in ("union", "tee"):
        raise ValueError(f"compression-fitting: style {style!r} is not 'union' or 'tee'")
    a = Asm("lab.compression-fitting")
    af, n, b = t["af"], t["nut"], t["body"]
    if style == "union":
        a.add("body", "stainless", hexprism(af * 0.96, b, at=(-b / 2, 0, 0), z=(1, 0, 0)))
        ports = inline_ends(a, b / 2, t["key"])
    else:
        bt = af * 1.3
        a.add("body", "stainless", fuse([cyl(af * 0.58, bt, at=(-bt / 2, 0, 0), z=(1, 0, 0)), cyl(af * 0.58, bt / 2 + 1)]))
        ports = inline_ends(a, bt / 2, t["key"])
        a.add("nut-c", "stainless", place(hexprism(af, n), (0, 0, bt / 2), (0, 0, 1)))
        a.add("tube-c", "stainless", place(stub(t["od"], t["wall"], n + 12.0), (0, 0, bt / 2), (0, 0, 1)))
        ports["c"] = port((0, 0, bt / 2 + n + 12.0), (0, 0, 1), t["od"])
    return a.part(ports, tag=item.get("tag"), notes=f"{t['key']} in compression {style}")


def bend_wire(points, radius):
    """Wire of straight edges joined by tangent arcs of `radius` at each interior point. Returns (wire, start tangent,
    end tangent). Raises ValueError when a leg is too short for the radius."""
    pts = [Vector(*p) for p in points]
    legs = []
    for i in range(len(pts) - 1):
        d = pts[i + 1] - pts[i]
        if d.length < 1e-6:
            raise ValueError("tube-run: two path points coincide")
        legs.append(d.normalized())
    cuts = []
    for i in range(1, len(pts) - 1):
        u, v = legs[i - 1], legs[i]
        phi = math.acos(max(-1.0, min(1.0, u.dot(v))))
        if phi < 1e-6:
            cuts.append(0.0)
            continue
        if phi > math.pi - 1e-3:
            raise ValueError("tube-run: the path doubles back on itself")
        cuts.append(radius * math.tan(phi / 2))
    for i, leg in enumerate(legs):
        need = (cuts[i - 1] if i > 0 else 0) + (cuts[i] if i < len(cuts) else 0)
        if need > (pts[i + 1] - pts[i]).length + 1e-6:
            raise ValueError(f"tube-run: leg {i + 1} is {(pts[i + 1] - pts[i]).length:.1f} mm long but the bends at its ends need {need:.1f} mm for radius {radius} mm")
    edges, cur = [], pts[0]
    for i in range(1, len(pts) - 1):
        u, v, d = legs[i - 1], legs[i], cuts[i - 1]
        if d == 0.0:
            continue
        a, b = pts[i] - u * d, pts[i] + v * d
        edges.append(Edge.make_line(cur, a))
        n = (v - u * u.dot(v)).normalized()
        c = a + n * radius
        m = c + (pts[i] - c).normalized() * radius
        edges.append(Edge.make_three_point_arc(a, m, b))
        cur = b
    edges.append(Edge.make_line(cur, pts[-1]))
    return Wire(edges), legs[0], legs[-1]


@part("lab.tube-run")
def tube_run(item=None):
    """A bent instrument tube along `path` (points in mm, default an L), swept as an annulus. The bend radius defaults to
    1.5x the tube's minimum and is refused below the minimum (data/standards.mjs TUBE)."""
    item = item or {}
    t = tube_spec(opt(item, "tube", 0.25))
    radius = float(opt(item, "radius", max(t["minBend"] * 1.5, 15.0)))
    if radius < t["minBend"]:
        raise ValueError(f"tube-run: bend radius {radius:g} mm is below the minimum bend radius {t['minBend']} mm for {t['key']} in tube (OD {t['od']} mm)")
    path = opt(item, "path", [(-100, 0, 0), (0, 0, 0), (0, 0, 100)])
    wire, t0, t1 = bend_wire(path, radius)
    start, end = Vector(*path[0]), Vector(*path[-1])
    plane = Plane(origin=start, z_dir=t0)
    face = Face(Wire.make_circle(t["od"] / 2, plane), [Wire.make_circle(t["od"] / 2 - t["wall"], plane)])
    body = one(Solid.sweep(face, wire))
    a = Asm("lab.tube-run")
    caps = [place(cyl(t["od"] / 2, CAP), tv(start), tv(t0)), place(cyl(t["od"] / 2, CAP), tv(end - t1 * CAP), tv(t1))]
    a.add("tube", "stainless", one(body.fuse(*caps)))
    ports = {"a": port(tv(start), tv(t0 * -1), t["od"]), "b": port(tv(end), tv(t1), t["od"])}
    return a.part(ports, tag=item.get("tag"), notes=f"{t['key']} in tube, bend radius {radius} mm, minimum {t['minBend']} mm")


@part("lab.needle-valve")
def needle_valve(item=None):
    """Panel-style 1/4 in needle (metering) valve: hex body, bonnet, packing nut, fluted handle."""
    item = item or {}
    key = opt(item, "tube", 0.25)
    a = Asm("lab.needle-valve")
    a.add("body", "stainless", hexprism(19, 38, at=(-19, 0, 0), z=(1, 0, 0)))
    ports = inline_ends(a, 19, key)
    a.add("bonnet", "stainless", hexprism(16, 12, at=(0, 0, 8)))
    a.add("packing-nut", "stainless", cyl(5.5, 8, at=(0, 0, 20)))
    a.add("stem", "stainless", cyl(3.0, 10, at=(0, 0, 28)))
    a.add("handle", "plastic-black", place(knob(15, 24, flutes=14), (0, 0, 32)))
    a.add("handle-cap", "vinyl-red", cyl(6, 1.6, at=(0, 0, 56)))
    return a.part(ports, tag=item.get("tag"), notes="needle valve, 1/4 in compression")


@part("lab.ball-valve-mini")
def ball_valve_mini(item=None):
    """40-series style mini ball valve: cylindrical body, hex end caps, stem nut and a lever with a vinyl grip (open)."""
    item = item or {}
    key = opt(item, "tube", 0.25)
    a = Asm("lab.ball-valve-mini")
    a.add("body", "stainless", cyl(10.5, 34, at=(-17, 0, 0), z=(1, 0, 0)))
    for s in (-1, 1):
        a.add("end-cap", "stainless", hexprism(17, 6, at=(s * 17, 0, 0), z=(s, 0, 0)))
    ports = inline_ends(a, 23, key)
    a.add("stem-neck", "stainless", cyl(6, 9, at=(0, 0, 8)))
    a.add("stem-nut", "stainless", hexprism(12, 4, at=(0, 0, 14)))
    a.add("lever", "stainless", box(-8, 20, -4.5, 4.5, 18, 21))
    a.add("grip", "vinyl-red", cyl(5.2, 26, at=(18, 0, 19.5), z=(1, 0, 0)))
    return a.part(ports, tag=item.get("tag"), notes="mini ball valve, lever open along the flow")


@part("lab.check-valve")
def check_valve(item=None):
    """Inline poppet check valve: hex body with a centre band."""
    item = item or {}
    a = Asm("lab.check-valve")
    a.add("body", "stainless", hexprism(16, 34, at=(-17, 0, 0), z=(1, 0, 0)))
    a.add("band", "stainless-brushed", cyl(11.5, 6, at=(-3, 0, 0), z=(1, 0, 0)))
    ports = inline_ends(a, 17, opt(item, "tube", 0.25))
    return a.part(ports, tag=item.get("tag"), notes="poppet check valve, flow +X")


@part("lab.relief-valve")
def relief_valve(item=None):
    """Proportional relief valve: hex body, tall spring bonnet, adjusting nut and cap. Ports inlet (-X) and outlet (+X)."""
    item = item or {}
    a = Asm("lab.relief-valve")
    a.add("body", "stainless", hexprism(19, 40, at=(-20, 0, 0), z=(1, 0, 0)))
    ports = inline_ends(a, 20, opt(item, "tube", 0.25))
    a.add("riser", "stainless", cyl(12, 24, at=(0, 0, 0)))
    a.add("spring-bonnet", "stainless-brushed", cyl(14.5, 38, at=(0, 0, 24)))
    a.add("adjusting-nut", "stainless", hexprism(24, 8, at=(0, 0, 62)))
    a.add("cap", "stainless", cyl(9, 12, at=(0, 0, 70)))
    ports = {"inlet": ports["a"], "outlet": ports["b"]}
    return a.part(ports, tag=item.get("tag"), notes="relief valve, inlet -X, outlet +X")


@part("lab.regulator")
def regulator(item=None):
    """Single-stage pressure regulator, 1/4 in compression: brass body, bonnet, fluted T-handle, one dial gauge on +Y."""
    item = item or {}
    a = Asm("lab.regulator")
    a.add("body", "brass", cyl(16, 46, at=(-23, 0, 0), z=(1, 0, 0)))
    ports = inline_ends(a, 23, opt(item, "tube", 0.25))
    a.add("bonnet", "brass", lathe([(0, 10), (26, 10), (26, 36), (21, 46), (0, 48)], at=(0, 0, 0)))
    a.add("handle", "plastic-black", place(knob(13, 22, flutes=12), (0, 0, 46)))
    a.addall(gauge(d=40, depth=16, stem_r=3.5, stem_len=10), at=(0, 15, 0), z=(0, 1, 0), x=dial_x((0, 1, 0), (0, 0, 1)))
    return a.part(ports, tag=item.get("tag"), notes="single-stage regulator with outlet gauge")
