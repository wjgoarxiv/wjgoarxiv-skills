"""What every inline item shares: the line it sits on (read from the sized item's flange and face-to-face), flanged or
tube ends, the a and b ports on the pipe axis at x = -/+ face_to_face / 2, and flange pairs with studs and a gasket.

Frame: origin on the pipe axis at the item's midpoint, flow along +X, Z up; a faces -X and b faces +X.
Sized item: size.flange (B16.5 row from size.mjs) and size.face_to_face_mm for a flanged line; size.face_to_face_mm
alone (60 mm) for a tube line, whose OD is size.od_mm (default 3/8 in). size.nps, od_mm, wall_mm override what the
flange implies.
"""
import math

import standards as std
from build123d import Axis

from . import _kit as k
from ._kit import X, Y, Z, bx, cbox, cone, cyl, p, tube, union


class IP:
    def __init__(self, item, nps_default=2.0):
        s = item.get("size") or {}
        fl = s.get("flange")
        self.flanged = bool(fl)
        self.cls = 150
        if fl:
            nps = s.get("nps") or std.nps_of_flange_od(fl["od"], 150)
            if nps is None:
                nps = std.nps_of_flange_od(fl["od"], 300)
                self.cls = 300 if nps else 150
            self.nps = nps or nps_default
            self.od = float(s.get("od_mm") or std.PIPE[self.nps][0])
            self.wall = float(s.get("wall_mm") or std.PIPE[self.nps][1][40])
            self.fl = std.flange(self.nps, self.cls)
            self.ftf = float(s.get("face_to_face_mm") or std.face_to_face("globe", self.nps))
        else:
            self.nps = None
            self.od = float(s.get("od_mm") or 9.53)
            self.wall = float(s.get("wall_mm") or 0.89)
            self.fl = None
            self.ftf = float(s.get("face_to_face_mm") or 60)
        self.bore = self.od - 2 * self.wall
        self.half = self.ftf / 2
        self.u = self.od  # the unit every proportion is scaled by

    @property
    def y_flange(self):
        """Depth of a flanged end (raised face and disc) before the body starts."""
        return self.fl["rf"] + self.fl["tf"] if self.flanged else self.ftf * 0.16


def end_solids(ip, weld_od=None, neck=None, sign=(-1, 1)):
    """The two end connections: weld-neck flanges (or integral flanges of `weld_od` over `neck` mm) or tube nuts."""
    out = []
    for sg in sign:
        x = sg * ip.half
        if ip.flanged:
            f, _ = k.flange_solid(ip.fl["nps"], ip.cls, ip.wall, (x, 0, 0), (sg, 0, 0), weld_od=weld_od, neck=neck)
            out.append(f)
        else:
            nl = ip.ftf * 0.2
            nut = cyl(ip.od * 0.78, nl, (x, 0, 0), (-sg, 0, 0)) - cyl(ip.bore / 2, nl + 1, (x + sg * 0.5, 0, 0), (-sg, 0, 0))
            out.append(nut)
    return out


def end_depth(ip, neck=None):
    if ip.flanged:
        return neck if neck is not None else max(ip.fl["neck"], ip.fl["rf"] + ip.fl["tf"] + 8)
    return ip.ftf * 0.2


def end_ports(asm, ip, dz_b=0.0):
    asm.port("a", p((-ip.half, 0, 0), (-1, 0, 0), ip.od))
    asm.port("b", p((ip.half, 0, dz_b), (1, 0, 0), ip.od))


def end_bores(ip, depth=None):
    """Blind bores cut from each end into a body, so the end faces show the pipe bore."""
    dep = depth or ip.half * 0.7
    return [cyl(ip.bore / 2, dep, (-ip.half - 0.01, 0, 0), X), cyl(ip.bore / 2, dep, (ip.half + 0.01, 0, 0), (-1, 0, 0))]


def body_radius(ip, f=0.62):
    return max(f * ip.od, ip.bore / 2 + 7.0)


def hex_nut(r_across, length, at, d=Z):
    pts = [(r_across * math.cos(math.radians(60 * i)), r_across * math.sin(math.radians(60 * i))) for i in range(6)]
    from build123d import Face, Solid, Vector, Wire
    face = Face(Wire.make_polygon([Vector(x, y, 0) for x, y in pts], close=True))
    return k.place(Solid.extrude(face, Vector(0, 0, length)), at, d)


def flange_pair(asm, ip, gap=3.0, role="steel", studs=True, thick_scale=1.0):
    """A bolted joint at the item's centre: two flanges face to face with a gasket between, studs and nuts. Returns the
    x extent (half of it) the pair occupies so the caller can lay pipe up to it."""
    f = ip.fl
    t = f["rf"] + f["tf"]
    half_gap = gap / 2
    y = min(max(f["neck"], t + 8), ip.half - half_gap)  # a short item gets a short weld neck
    for sg in (-1, 1):
        fl, _ = k.flange_solid(f["nps"], ip.cls, ip.wall, (sg * half_gap, 0, 0), (-sg, 0, 0), neck=y)
        asm.add(role, fl)
    asm.add("rubber", tube(f["rfd"] / 2, ip.bore / 2, gap, (-half_gap, 0, 0), X))
    if studs:
        nutl = f["bolt"] * 0.8
        xb = t + half_gap
        for a in range(f["bolts"]):
            ang = 2 * math.pi * (a + 0.5) / f["bolts"]
            yy, zz = f["bc"] / 2 * math.cos(ang), f["bc"] / 2 * math.sin(ang)
            asm.add("steel", cyl(f["bolt"] / 2, 2 * (xb + nutl + 3), (-(xb + nutl + 3), yy, zz), X),
                    cyl(f["bolt"] * 0.85, nutl, (-xb - nutl, yy, zz), X), cyl(f["bolt"] * 0.85, nutl, (xb, yy, zz), X))
    return t + half_gap


def spool(asm, ip, role, inner=0.0, rb=None):
    """Pipe between the two end flanges (the line's own OD), so a flange-pair item reads as a piece of pipe."""
    y = end_depth(ip)
    L = 2 * (ip.half - y + 1.0)
    asm.add(role, tube(ip.od / 2, ip.bore / 2, L, (-ip.half + y - 1.0, 0, 0), X))
