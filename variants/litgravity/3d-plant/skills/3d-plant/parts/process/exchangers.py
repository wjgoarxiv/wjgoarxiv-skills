"""Heat exchangers: shell-and-tube (fixed tubesheet, floating head, U-tube; exchanger.general is the fixed type), gasketed
plate exchanger and forced-draft air cooler.

Shell-and-tube: axis along X, front channel on -X. Size keys D_mm (shell OD), L_mm (overall length, head to head).
Ports: shell-in on top near the rear, shell-out on the bottom near the front (counter-current to the tubes, as the symbol draws it), tube-in on the front cover (axial; on a
U-tube, radial on top of the channel) and tube-out on the rear cover (axial; on a U-tube, axial on the front cover).
Plate: size L_mm (frame length), W_mm, H_mm; four nozzles on the fixed frame plate's -X face (hot-in, hot-out at
-Y; cold-in, cold-out at +Y). Air cooler: L_mm x W_mm x H_mm, header nozzles `in` at the -X header, `out` at +X.
"""
import math

from build123d import Axis

from common import part
from . import _kit as k
from .vessels import apply_nozzles, floor_gap, make_nozzle, nozzle_for, shell_role, flange_role, stub
from ._kit import X, Y, Z, Asm, bx, cbox, cone, cyl, p, size_of, tube, union


def lay_x(shape, z):
    """A shape built about the Z axis, turned to lie along X with its axis at height z."""
    return shape.rotate(Axis.Y, 90).moved(k.Location((0, 0, z)))


def shelltube(item, flavor):
    s = item.get("size") or {}
    D = float(size_of(item, "D_mm", 324))
    Lt = float(size_of(item, "L_mm", 2440))
    R = D / 2
    t = float(s.get("wall_mm") or max(6.0, 0.015 * D))
    material = s.get("material", "CS")
    role, frole = shell_role(material), flange_role(material)
    b = 0.25 * R
    hs = floor_gap(item, D)
    zc = hs + R
    asm = Asm()
    L = Lt - 2 * b
    outer = lay_x(k.capsule(R, L, b, b, 0), zc).moved(k.Location((-L / 2, 0, 0)))
    inner = lay_x(k.capsule(R - t, L, b - t * 0.5, b - t * 0.5, 0), zc).moved(k.Location((-L / 2, 0, 0)))
    if flavor == "floating":
        outer = outer.fuse(cyl(R * 1.12, 0.16 * L, (L / 2 - 0.16 * L, 0, zc), X))
        inner = inner.fuse(cyl(R * 1.12 - t, 0.16 * L - 2 * t, (L / 2 - 0.16 * L + t, 0, zc), X))
    names = list(item["ports"]) if item.get("ports") else ["tube-in", "tube-out", "shell-in", "shell-out"]
    xf, xr = -L / 2 - b, L / 2 + b
    where = {
        "shell-in": ((0.2 * L, 0, zc + R), Z),
        "shell-out": ((-0.2 * L, 0, zc - R), (0, 0, -1)),
        "tube-in": ((xf, 0, zc), (-1, 0, 0)),
        "tube-out": ((xr, 0, zc), X),
    }
    if flavor == "utube":
        where["tube-in"] = ((-0.42 * L, 0, zc + R), Z)
        where["tube-out"] = ((xf, 0, zc), (-1, 0, 0))
    nozzles = {}
    for n in names:
        if n not in where:
            raise ValueError(f"exchanger: no port {n!r}")
        at, d = where[n]
        nozzles[n] = make_nozzle(at, d, *nozzle_for(item, n, D), material)
    apply_nozzles(asm, outer, inner, nozzles, role, frole)
    # bolted flange rings at the channel and rear head joints
    for sx in (-L / 2 + 0.06 * L, L / 2 - 0.06 * L):
        ring = tube(R * 1.22, R - 2, 34.0, (sx - 17, 0, zc), X)
        asm.add("steel", ring)
        for a in range(16):
            ang = 2 * math.pi * (a + 0.5) / 16
            asm.add("steel", cyl(8.0, 56.0, (sx - 28, R * 1.12 * math.cos(ang), zc + R * 1.12 * math.sin(ang)), X))
    sw = max(120.0, 0.3 * R)
    for sx in (-0.3 * L, 0.3 * L):
        sad = bx(sx - sw / 2, sx + sw / 2, -0.866 * R, 0.866 * R, 0, zc - 0.5 * R) - cyl(R, sw + 2, (sx - sw / 2 - 1, 0, zc), X)
        pad = bx(sx - sw / 2 - 40, sx + sw / 2 + 40, -0.866 * R - 40, 0.866 * R + 40, 0, 16)
        asm.add("paint-dark", sad, pad)
    return asm


def build_shelltube(item, flavor):
    asm = shelltube(item, flavor)
    return asm.build(item.get("tag") or flavor, flavor=flavor)


part("exchanger.shelltube", "exchanger.general")(lambda item: build_shelltube(item, "fixed"))
part("exchanger.floating")(lambda item: build_shelltube(item, "floating"))
part("exchanger.utube")(lambda item: build_shelltube(item, "utube"))


# ---------------------------------------------------------------- plate exchanger

@part("exchanger.plate")
def plate(item):
    s = item.get("size") or {}
    L = float(size_of(item, "L_mm", 600))
    W = float(size_of(item, "W_mm", 300))
    H = float(size_of(item, "H_mm", 900))
    nps = size_of(item, "nozzle_nps", 1.5 if W < 400 else 2)
    asm = Asm()
    foot = 90.0
    tp = max(24.0, 0.05 * L)
    zb, zt = foot, foot + H
    # frame: fixed plate at -X, pressure plate near +X, carrying bar over and guide bar under, two feet
    asm.add("paint-blue", bx(-L / 2, -L / 2 + tp, -W / 2, W / 2, zb, zt))
    pack = 0.62 * L
    xp = -L / 2 + tp
    asm.add("stainless", bx(xp, xp + pack, -W / 2 + 14, W / 2 - 14, zb + 14, zt - 14))
    for i in range(1, 12):  # plate edges
        x = xp + pack * i / 12
        asm.add("steel", bx(x - 1.0, x + 1.0, -W / 2 + 10, W / 2 - 10, zb + 8, zt - 8))
    xm = xp + pack + 10
    asm.add("paint-blue", bx(xm, xm + tp, -W / 2, W / 2, zb, zt))
    asm.add("paint-dark", bx(-L / 2 - 20, L / 2, -34, 34, zt + 14, zt + 62), bx(-L / 2 - 20, L / 2, -34, 34, zb - 62, zb - 14))
    # the bars rest on both frame plates and end in a cross beam between the two end posts
    for x0 in (-L / 2, xm):
        asm.add("paint-dark", bx(x0, x0 + tp, -34, 34, zt - 1, zt + 15), bx(x0, x0 + tp, -34, 34, zb - 15, zb + 1))
    asm.add("paint-dark", bx(L / 2 - 70, L / 2, -W / 2 - 14, W / 2 + 14, zt + 14, zt + 62), bx(L / 2 - 70, L / 2, -W / 2 - 14, W / 2 + 14, zb - 62, zb - 14))
    for sy in (-1, 1):
        asm.add("paint-dark", bx(L / 2 - 70, L / 2, sy * (W / 2 + 14) - 30, sy * (W / 2 + 14) + 30, 0, zt + 80))
    asm.add("paint-dark", bx(-L / 2 - 20, -L / 2 + 120, -W / 2 - 30, W / 2 + 30, 0, zb + 20))
    for yy in (-W / 2 + 40, W / 2 - 40):
        for zz in (zb + 0.18 * H, zt - 0.18 * H):
            asm.add("steel", cyl(10.0, xm + tp + 60 - (-L / 2) , (-L / 2 - 10, yy, zz), X))
            asm.add("steel", cyl(20.0, 30.0, (xm + tp, yy, zz), X))
    f = k.std.flange(nps, 150)
    nozzles = {}
    pos = {"hot-in": (-0.28 * W, zt - 0.14 * H), "hot-out": (-0.28 * W, zb + 0.14 * H),
           "cold-in": (0.28 * W, zb + 0.14 * H), "cold-out": (0.28 * W, zt - 0.14 * H)}
    for n in (item.get("ports") or list(pos)):
        if n not in pos:
            raise ValueError(f"plate exchanger: no port {n!r}")
        yy, zz = pos[n]
        nz = k.nozzle((-L / 2, yy, zz), (-1, 0, 0), nps, f["neck"] + 70.0, 150, embed=tp * 0.9)
        asm.add("paint-blue", nz["neck"] - nz["bore"])
        asm.add("steel", nz["flange"])
        asm.port(n, nz["port"])
    return asm.build(item.get("tag") or "plate", L_mm=L, W_mm=W, H_mm=H)


# ---------------------------------------------------------------- air cooler

@part("exchanger.aircooler")
def aircooler(item):
    L = float(size_of(item, "L_mm", 3000))
    W = float(size_of(item, "W_mm", 1600))
    H = float(size_of(item, "H_mm", 1500))
    nps = size_of(item, "nozzle_nps", 3)
    asm = Asm()
    hl = 0.5 * H  # leg height under the bundle
    bh = 0.22 * H  # bundle box height
    zb = hl
    for sx in (-1, 1):
        for sy in (-1, 1):
            asm.add("paint-dark", cbox(sx * (L / 2 - 110), sy * (W / 2 - 110), 0, 180.0, 180.0, zb))
    asm.add("paint-dark", cbox(0, 0, zb - 30, L - 100, W + 0, 30.0))
    for sy in (-1, 1):
        asm.add("paint-dark", bx(-L / 2 + 140, L / 2 - 140, sy * (W / 2 - 110) - 50, sy * (W / 2 - 110) + 50, 0.18 * zb, 0.18 * zb + 60))
    # tube bundle box with header boxes at both ends
    hx = 0.075 * L
    asm.add("stainless", cbox(0, 0, zb, L - 2 * hx, W, bh))
    for i in range(1, 20):
        asm.add("steel", cbox(0, 0, zb + bh * i / 20, L - 2 * hx + 4, W + 4, 3.0))
    for sx in (-1, 1):
        asm.add("paint-blue", cbox(sx * (L / 2 - hx / 2), 0, zb, hx, W, bh))
    # plenum and fan: fan ring under the bundle, fan on a spider, motor below
    rr = 0.38 * W
    asm.add("paint-blue", tube(rr + 60, rr, 0.18 * H, (0, 0, zb - 0.18 * H)))
    asm.add("paint-blue", cone(rr + 220, rr + 60, 0.0 + 120.0, (0, 0, zb - 0.18 * H - 120.0), Z) - cone(rr + 200, rr, 122.0, (0, 0, zb - 0.18 * H - 121.0), Z))
    zf = zb - 0.18 * H + 60
    asm.add("paint-dark", cyl(0.1 * rr, 0.08 * H, (0, 0, zf - 20)))
    for a in range(4):
        blade = bx(0.1 * rr, rr - 12, -90, 90, zf, zf + 8).rotate(Axis.Z, 90 * a)
        asm.add("paint-orange", blade)
    asm.add("paint-dark", bx(-rr - 60, rr + 60, -30, 30, zf - 120, zf - 90), bx(-30, 30, -rr - 60, rr + 60, zf - 120, zf - 90))
    asm.add("paint-teal", cyl(0.2 * rr, 0.14 * H, (0, 0, zf - 120 - 0.14 * H)))
    asm.add("steel", cyl(0.04 * rr, 122.0, (0, 0, zf - 121)))  # fan shaft from the motor through the spider to the hub
    # nozzles on the headers
    f = k.std.flange(nps, 150)
    for n in (item.get("ports") or ["in", "out"]):
        if n not in ("in", "out"):
            raise ValueError(f"air cooler: no port {n!r}")
        sg = -1 if n == "in" else 1
        zz = zb + bh * (0.7 if n == "in" else 0.3)
        nz = k.nozzle((sg * L / 2, 0, zz), (sg, 0, 0), nps, f["neck"] + 70.0, 150, embed=hx * 0.7)
        asm.add("paint-blue", nz["neck"] - nz["bore"])
        asm.add("steel", nz["flange"])
        asm.port(n, nz["port"])
    return asm.build(item.get("tag") or "aircooler", L_mm=L, W_mm=W, H_mm=H)
