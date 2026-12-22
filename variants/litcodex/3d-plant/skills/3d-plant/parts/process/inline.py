"""Inline items other than valves: rupture-disk holder, flow elements (orifice, venturi, magnetic, coriolis, vortex,
turbine, ultrasonic, thermal), rotameter, mass-flow controller, strainer, reducers, flange pair, sight glass and
(spectacle) blinds. All sit on the pipe axis with a and b exactly face-to-face apart (a reducer's small end and
an eccentric reducer's offset aside), flanged to B16.5 or, on a tube line, with compression nuts.
"""
import math

import standards as std
from build123d import Axis, Solid, Wire, Plane, Vector

from common import part
from . import _kit as k
from ._inline import IP, body_radius, end_bores, end_depth, end_ports, end_solids, flange_pair
from ._kit import X, Y, Z, Asm, bx, cbox, cone, cyl, lathe, p, sphere, tube, union


def spool(asm, ip, pipe_role="steel", end_role="steel", weld_od=None, neck=None):
    """The two end connections and the pipe between them; returns the depth of an end."""
    for s in end_solids(ip, weld_od=weld_od, neck=neck):
        asm.add(end_role, s)
    y = end_depth(ip, neck)
    asm.add(pipe_role, tube(ip.od / 2, ip.bore / 2, 2 * (ip.half - y) + 2.0, (-(ip.half - y) - 1.0, 0, 0), X))
    end_ports(asm, ip)
    return y


def pair_spool(asm, ip, gap):
    """Pipe ends for an item whose body is a flange pair: plain (butt-weld) ends, a stub each side up to the weld neck of
    the mid flanges. Returns the half length occupied by the pair."""
    f = ip.fl
    y = min(max(f["neck"], f["rf"] + f["tf"] + 8), ip.half - gap / 2)
    n = ip.half - gap / 2 - y
    if n > 1.0:
        for sg in (-1, 1):
            asm.add("steel", tube(ip.od / 2, ip.bore / 2, n, (sg * ip.half if sg < 0 else ip.half - n, 0, 0), X))
    end_ports(asm, ip)
    return y


def transmitter(asm, u, z, r=None, h=None, role="paint-white"):
    """Field transmitter head standing on z: neck, housing with a cover and a cable gland."""
    r = r or 0.8 * u
    h = h or 1.1 * u
    asm.add(role, cyl(r * 0.45, 0.5 * u, (0, 0, z)), cyl(r, h, (0, 0, z + 0.5 * u)), cyl(r * 0.85, 0.3 * u, (0, 0, z + 0.5 * u + h)))
    asm.add("stainless", cyl(r * 0.8, 0.04 * u + 1.0, (0, 0, z + 0.5 * u + h + 0.3 * u)))
    asm.add("brass", cyl(0.17 * u, 0.5 * u, (r, 0, z + 0.5 * u + h * 0.55), X))
    return p((0, 0, z + 0.8 * u + h + 0.05 * u), Z)


# ---------------------------------------------------------------- relief, flange pair, blinds, sight glass

def rupture(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    if ip.flanged:
        gap = 12.0
        pair_spool(asm, ip, gap)
        flange_pair(asm, ip, gap=gap)
        h = ip.fl["rfd"] / 2 + 3
        asm.add("stainless", cyl(h, gap - 1.0, (-(gap - 1.0) / 2, 0, 0), X) - cyl(ip.bore / 2 - 2, gap, (-gap / 2, 0, 0), X))
        asm.add("paint-yellow", bx(-(gap - 3.0) / 2, (gap - 3.0) / 2, -0.18 * u, 0.18 * u, h - 3, h + 0.9 * u))
    else:
        spool(asm, ip, "stainless", "brass")
        asm.add("stainless", cyl(ip.od * 1.1, ip.ftf * 0.3, (-ip.ftf * 0.15, 0, 0), X) - cyl(ip.bore / 2, ip.ftf * 0.3 + 2, (-ip.ftf * 0.15 - 1, 0, 0), X))
    return asm.build(item.get("tag") or "rupture", face_to_face_mm=ip.ftf)


def line_flange(item, blind=None):
    ip, asm = IP(item), Asm()
    u = ip.u
    if ip.flanged:
        gap = 3.0 if blind is None else 14.0
        pair_spool(asm, ip, gap)
        flange_pair(asm, ip, gap=gap)
        if blind is not None:
            r_b = ip.fl["rfd"] / 2 + 6
            plate = cyl(r_b, gap - 0.4, (-(gap - 0.4) / 2, 0, 0), X)
            if blind == "closed":
                asm.add("steel", plate)
            else:  # spectacle blind turned to the open eye: ring in the line, blank beside it
                ring = cyl(r_b, gap - 0.4, (-(gap - 0.4) / 2, 0, 0), X) - cyl(ip.bore / 2 - 1, gap, (-gap / 2, 0, 0), X)
                asm.add("steel", ring)
            arm = bx(-(gap - 0.4) / 2, (gap - 0.4) / 2, -0.12 * u, 0.12 * u, r_b - 2, r_b + 0.9 * u)
            asm.add("steel", arm)
            if blind == "open":
                blank = cyl(r_b, gap - 0.4, (-(gap - 0.4) / 2, 0, 2 * r_b + 0.5 * u), X)
                asm.add("steel", blank, bx(-(gap - 0.4) / 2, (gap - 0.4) / 2, -0.12 * u, 0.12 * u, r_b + 0.5 * u, 2 * r_b + 0.5 * u))
    else:
        spool(asm, ip, "stainless", "brass")
        asm.add("brass", cyl(ip.od * 0.95, ip.ftf * 0.3, (-ip.ftf * 0.15, 0, 0), X) - cyl(ip.bore / 2, ip.ftf * 0.3 + 2, (-ip.ftf * 0.15 - 1, 0, 0), X))
    return asm.build(item.get("tag") or "flange", face_to_face_mm=ip.ftf)


def sightglass(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    y = spool(asm, ip)
    Lg = 2 * (ip.half - y) * 0.82
    ro = ip.od * 0.62
    asm.add("stainless", cyl(ro * 1.28, 0.1 * Lg + 6, (-Lg / 2 - 6, 0, 0), X) - cyl(ro * 0.78, 0.1 * Lg + 8, (-Lg / 2 - 7, 0, 0), X),
            cyl(ro * 1.28, 0.1 * Lg + 6, (Lg / 2 - 0.1 * Lg, 0, 0), X) - cyl(ro * 0.78, 0.1 * Lg + 8, (Lg / 2 - 0.1 * Lg - 1, 0, 0), X))
    asm.add("glass", tube(ro, ro * 0.82, Lg, (-Lg / 2, 0, 0), X))
    for ang in (45, 135, 225, 315):
        a = math.radians(ang)
        asm.add("steel", cyl(0.05 * u, Lg + 16, (-Lg / 2 - 8, ro * 1.1 * math.cos(a), ro * 1.1 * math.sin(a)), X))
    return asm.build(item.get("tag") or "sightglass", face_to_face_mm=ip.ftf)


# ---------------------------------------------------------------- reducers, strainer

def reducer(item, ecc=False):
    ip = IP(item)
    asm = Asm()
    nps_b = std.smaller(ip.nps) if ip.flanged else None
    od_b = std.PIPE[nps_b][0] if nps_b else ip.od * 0.7
    wall_b = std.PIPE[nps_b][1][40] if nps_b else ip.wall
    dz = -(ip.od - od_b) / 2 if ecc else 0.0
    ya = min(end_depth(ip), 0.35 * ip.ftf)
    yb = min(max(std.flange(nps_b, ip.cls)["neck"], 12) if nps_b else ya, 0.35 * ip.ftf)
    half = ip.half
    if ip.flanged:
        fa, _ = k.flange_solid(ip.fl["nps"], ip.cls, ip.wall, (-half, 0, 0), (-1, 0, 0), neck=ya)
        fb, _ = k.flange_solid(nps_b, ip.cls, wall_b, (half, 0, dz), (1, 0, 0), neck=yb)
        asm.add("steel", fa, fb)
    else:
        nl = ip.ftf * 0.2
        asm.add("brass", cyl(ip.od * 0.78, nl, (-half, 0, 0), X) - cyl(ip.bore / 2, nl + 1, (-half - 0.5, 0, 0), X),
                cyl(od_b * 0.78, nl, (half, 0, dz), (-1, 0, 0)) - cyl(od_b / 2 - wall_b, nl + 1, (half + 0.5, 0, dz), (-1, 0, 0)))
    x0, x1 = -half + ya - 0.5, half - yb + 0.5
    L = x1 - x0

    def cone_between(r0, r1, dz1):
        w0 = Wire.make_circle(r0, Plane(origin=(x0, 0, 0), z_dir=(1, 0, 0)))
        w1 = Wire.make_circle(r1, Plane(origin=(x1, 0, dz1), z_dir=(1, 0, 0)))
        return Solid.make_loft([w0, w1], ruled=True)
    outer = cone_between(ip.od / 2, od_b / 2, dz)
    inner = cone_between(ip.bore / 2, od_b / 2 - wall_b, dz)
    asm.add("steel", outer - inner)
    asm.port("a", p((-half, 0, 0), (-1, 0, 0), ip.od))
    asm.port("b", p((half, 0, dz), (1, 0, 0), od_b))
    return asm.build(item.get("tag") or "reducer", face_to_face_mm=ip.ftf, nps_small=nps_b)


def strainer(item):
    """Y-strainer: pipe body, angled screen leg with a flanged cap and a drain plug."""
    ip, asm = IP(item), Asm()
    u = ip.u
    rb = body_radius(ip, 0.7)
    y = ip.y_flange + 6 if ip.flanged else ip.ftf * 0.2
    L = 2 * (ip.half - y)
    d = (math.cos(math.radians(-45)), 0, math.sin(math.radians(-45)))
    x_leg = -0.12 * ip.ftf
    leg = cyl(rb * 0.95, 1.5 * u + 0.1 * ip.ftf, (x_leg, 0, 0), d)
    body = union(cyl(rb, L + 1, (-(ip.half - y) - 0.5, 0, 0), X), leg)
    for c in end_bores(ip, ip.half * 0.55):
        body = body - c
    asm.add("paint-blue", body)
    tip = (x_leg + d[0] * (1.5 * u + 0.1 * ip.ftf), 0, d[2] * (1.5 * u + 0.1 * ip.ftf))
    asm.add("paint-blue", cyl(rb * 1.25, 0.2 * u, tuple(t - 0.1 * u * c for t, c in zip(tip, d)), d))
    asm.add("steel", cyl(0.2 * u, 0.4 * u, tuple(t + 0.1 * u * c for t, c in zip(tip, d)), d))
    for s in end_solids(ip, weld_od=2 * rb, neck=ip.y_flange + 6 if ip.flanged else None):
        asm.add("paint-blue" if ip.flanged else "brass", s)
    end_ports(asm, ip)
    return asm.build(item.get("tag") or "strainer", face_to_face_mm=ip.ftf)


# ---------------------------------------------------------------- flow elements

def orifice(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    if ip.flanged:
        gap = 8.0
        pair_spool(asm, ip, gap)
        flange_pair(asm, ip, gap=gap)
        r = ip.fl["od"] / 2
        asm.add("stainless", cyl(ip.fl["rfd"] / 2 + 3, gap - 1.0, (-(gap - 1.0) / 2, 0, 0), X) - cyl(ip.bore * 0.35, gap, (-gap / 2, 0, 0), X),
                bx(-(gap - 1.0) / 2, (gap - 1.0) / 2, -0.2 * u, 0.2 * u, ip.fl["rfd"] / 2 - 2, r + 0.9 * u))
        t = ip.fl["rf"] + ip.fl["tf"]
        for sg in (-1, 1):
            asm.add("steel", cyl(0.17 * u, 0.5 * u, (sg * (gap / 2 + t * 0.5), 0, r - 6), Z), cyl(0.07 * u, 0.4 * u + 6, (sg * (gap / 2 + t * 0.5), 0, r + 0.4 * u - 6), Z))
    else:
        spool(asm, ip, "stainless", "brass")
        asm.add("stainless", cyl(ip.od * 1.1, ip.ftf * 0.22, (-ip.ftf * 0.11, 0, 0), X) - cyl(ip.bore / 2, ip.ftf, (-ip.ftf * 0.2, 0, 0), X))
    return asm.build(item.get("tag") or "orifice", face_to_face_mm=ip.ftf)


def venturi(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    y = end_depth(ip)
    for s in end_solids(ip):
        asm.add("steel", s)
    end_ports(asm, ip)
    x0, x1 = -ip.half + y - 0.5, ip.half - y + 0.5
    L = x1 - x0
    ro, ri = ip.od / 2, ip.bore / 2
    rt = ri * 0.55
    xs = [x0, x0 + 0.12 * L, x0 + 0.38 * L, x0 + 0.5 * L, x0 + 0.58 * L, x1]

    def prof(rr, rth):
        pts = [(xs[0], rr), (xs[1], rr), (xs[2], rth), (xs[3], rth), (xs[4], rth), (xs[5], rr)]
        return pts
    outer = prof(ro * 1.05, ro * 0.62)
    inner = prof(ri, rt)
    poly = [(r, x) for x, r in outer] + [(r, x) for x, r in reversed(inner)]
    asm.add("steel", lathe(poly).rotate(Axis.Y, 90))
    for xp, rr in ((xs[1] * 0.5 + xs[0] * 0.5 + 0.06 * L, ro * 1.05), (xs[3], ro * 0.62)):
        asm.add("steel", tube(rr + 0.18 * u, rr - 1, 0.1 * u + 4, (xp - 0.05 * u - 2, 0, 0), X))
        asm.add("steel", cyl(0.1 * u, 0.5 * u, (xp, 0, rr + 0.1 * u), Z))
    return asm.build(item.get("tag") or "venturi", face_to_face_mm=ip.ftf)


def magnetic(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    spool(asm, ip, "steel", "steel")
    r = ip.od * 0.85
    asm.add("paint-blue", cyl(r, ip.ftf * 0.5, (-ip.ftf * 0.25, 0, 0), X), cbox(0, 0, 0, 0.46 * ip.ftf, 2 * r, r + 0.45 * u))
    transmitter(asm, u, r + 0.45 * u - 2, 0.9 * u, 1.0 * u)
    return asm.build(item.get("tag") or "magnetic", face_to_face_mm=ip.ftf)


def coriolis(item):
    """Straight process spool with the sensor case hung below and the transmitter on a neck above."""
    ip, asm = IP(item), Asm()
    u = ip.u
    spool(asm, ip, "stainless", "steel")
    H = max(1.7 * u, 0.4 * ip.ftf)
    asm.add("stainless", cbox(0, 0, -ip.od / 2 - H + 2, 0.62 * ip.ftf, 1.3 * ip.od, H))
    asm.add("stainless", cyl(0.45 * u, 0.4 * u + 2, (0, 0, ip.od / 2 - 2)))
    transmitter(asm, u, ip.od / 2 + 0.3 * u, 0.85 * u, 1.0 * u)
    return asm.build(item.get("tag") or "coriolis", face_to_face_mm=ip.ftf)


def vortex(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    spool(asm, ip, "steel", "steel")
    r = body_radius(ip, 0.62)
    asm.add("paint-blue", cyl(r, ip.ftf * 0.34, (-ip.ftf * 0.17, 0, 0), X))
    asm.add("stainless", cyl(0.38 * u, 1.3 * u + r, (0, 0, 0), Z))
    transmitter(asm, u, r + 1.3 * u - 0.2 * u, 0.75 * u, 0.95 * u)
    return asm.build(item.get("tag") or "vortex", face_to_face_mm=ip.ftf)


def turbine(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    spool(asm, ip, "stainless", "steel")
    r = body_radius(ip, 0.7)
    asm.add("stainless", cyl(r, ip.ftf * 0.48, (-ip.ftf * 0.24, 0, 0), X), cyl(0.36 * u, r + 0.5 * u, (0, 0, 0), Z))
    asm.add("paint-dark", cyl(0.2 * u, 0.9 * u, (0, 0, r + 0.45 * u)), cyl(0.3 * u, 0.4 * u, (0, 0, r + 1.3 * u)))
    asm.add("brass", cyl(0.15 * u, 0.5 * u, (0, 0, r + 1.6 * u)))
    return asm.build(item.get("tag") or "turbine", face_to_face_mm=ip.ftf)


def ultrasonic(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    spool(asm, ip, "steel", "steel")
    for sx in (-0.23, 0.23):
        asm.add("paint-dark", cbox(sx * ip.ftf, 0, ip.od / 2 - 2, 0.2 * ip.ftf, 0.7 * u, 0.5 * u))
    asm.add("steel", bx(-0.23 * ip.ftf, 0.23 * ip.ftf, -0.08 * u, 0.08 * u, ip.od / 2 + 0.3 * u, ip.od / 2 + 0.45 * u))
    for sx in (-0.23, 0.23):
        asm.add("steel", cyl(ip.od / 2 + 3, 0.06 * ip.ftf, ((sx - 0.03) * ip.ftf, 0, 0), X) - cyl(ip.od / 2 - 1, 0.07 * ip.ftf, ((sx - 0.03) * ip.ftf - 1, 0, 0), X))
    asm.add("paint-white", cbox(0, 0, ip.od / 2 + 0.45 * u, 0.28 * ip.ftf, 0.8 * u, 0.9 * u))
    return asm.build(item.get("tag") or "ultrasonic", face_to_face_mm=ip.ftf)


def thermal(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    spool(asm, ip, "steel", "steel")
    asm.add("stainless", cyl(0.42 * u, ip.od / 2 + 0.7 * u, (0, 0, 0), Z), cyl(0.7 * u, 0.2 * u, (0, 0, ip.od / 2 + 0.55 * u)))
    transmitter(asm, u, ip.od / 2 + 0.75 * u, 0.75 * u, 0.9 * u)
    return asm.build(item.get("tag") or "thermal", face_to_face_mm=ip.ftf)


def rotameter(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    spool(asm, ip, "steel", "steel")
    H = max(3.5 * u, 1.4 * ip.ftf)
    r = max(0.5 * u, 0.12 * ip.ftf)
    zb = ip.od / 2 + 0.2 * u
    asm.add("stainless", cbox(0, 0, ip.od / 2 - 3, 0.28 * ip.ftf, 1.0 * r * 2, zb - ip.od / 2 + 3 + 0.4 * u))
    zb2 = zb + 0.4 * u
    asm.add("stainless", cyl(r * 1.35, 0.4 * u, (0, 0, zb2)), cyl(r * 1.35, 0.4 * u, (0, 0, zb2 + H + 0.4 * u)))
    asm.add("glass", tube(r, r * 0.7, H, (0, 0, zb2 + 0.4 * u)))
    asm.add("paint-red", cyl(r * 0.5, 0.12 * u + 2, (0, 0, zb2 + 0.4 * u + H * 0.45)))
    asm.add("paint-white", bx(r * 1.1, r * 1.1 + 4, -0.22 * u, 0.22 * u, zb2 + 0.4 * u, zb2 + 0.4 * u + H))
    asm.add("steel", cyl(0.06 * r, H + 2, (0, 0, zb2 + 0.4 * u - 1)))  # guide rod the float rides on
    for sg in (-1, 1):  # tie rods between the end fittings, clear of the scale
        asm.add("steel", cyl(0.05 * u, H + 0.4 * u, (sg * r * 1.04, sg * r * 0.6, zb2 + 0.2 * u)))
    asm.add("steel", cyl(0.1 * u, ip.od / 2 + 0.2 * u, (0, 0, zb2 + H + 0.8 * u - 1.0)))
    return asm.build(item.get("tag") or "rotameter", face_to_face_mm=ip.ftf)


def mfc(item):
    ip, asm = IP(item), Asm()
    u = ip.u
    f = ip.ftf
    y = end_depth(ip)
    for s in end_solids(ip):
        asm.add("steel" if ip.flanged else "brass", s)
    end_ports(asm, ip)
    w = max(0.36 * f, 1.2 * ip.od)
    hb = 0.26 * f
    L = 2 * (ip.half - y) + 2
    asm.add("stainless", cbox(0, 0, -hb * 0.5, L, w, hb) - cyl(ip.bore / 2, 0.6 * L, (-L / 2 - 1, 0, 0), X) - cyl(ip.bore / 2, 0.6 * L, (L / 2 + 1, 0, 0), (-1, 0, 0)))
    asm.add("paint-dark", cbox(-0.12 * L, 0, hb * 0.5, 0.34 * L, w * 0.8, 0.14 * f))
    asm.add("brass", cyl(0.14 * w, 0.15 * f, (0.22 * L, 0, hb * 0.5)))
    z0 = hb * 0.5 + 0.14 * f
    asm.add("paint-white", cbox(0, 0, z0, 0.62 * L, w, 0.46 * f))
    asm.add("paint-dark", cbox(0, 0, z0 + 0.46 * f, 0.5 * L, 0.7 * w, 0.03 * f))
    zt = z0 + 0.49 * f
    asm.add("brass", cyl(0.07 * f, 0.07 * f, (0.12 * L, 0, zt)))
    asm.port("signal", p((0.12 * L, 0, zt + 0.07 * f), Z))
    return asm.build(item.get("tag") or "mfc", face_to_face_mm=ip.ftf)


# ---------------------------------------------------------------- registration

part("relief.rupture")(rupture)
part("line.flange")(line_flange)
part("line.blind")(lambda item: line_flange(item, "closed"))
part("line.blind-open")(lambda item: line_flange(item, "open"))
part("line.sightglass")(sightglass)
part("line.reducer")(reducer)
part("line.reducer-eccentric")(lambda item: reducer(item, True))
part("line.filter")(strainer)
part("flow.orifice")(orifice)
part("flow.venturi")(venturi)
part("flow.magnetic")(magnetic)
part("flow.coriolis")(coriolis)
part("flow.vortex")(vortex)
part("flow.turbine")(turbine)
part("flow.ultrasonic")(ultrasonic)
part("flow.thermal")(thermal)
part("flow.rotameter")(rotameter)
part("flow.mfc")(mfc)
