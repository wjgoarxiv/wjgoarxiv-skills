"""Rotating equipment on baseplates: end-suction centrifugal pump, rotary (gear) positive-displacement pump, diaphragm
metering pump (each with its motor), reciprocating and centrifugal compressors (skid, no motor: the `drive` port is the
coupling hub) and the standalone electric motor.

Frame: origin at the baseplate centre on the floor, shaft line along X, suction/inlet on -X, driver on +X, Z up.
Size keys L_mm, W_mm, H_mm are the footprint and height of the baseplate-and-motor envelope (size.mjs); the
nozzle size follows from L unless size.nozzle_nps is given.
"""
import math

import standards as std
from build123d import Axis

from common import part
from . import _kit as k
from .exchangers import lay_x
from .vessels import stub
from ._kit import X, Y, Z, Asm, bx, cbox, cone, cyl, p, size_of, tube, union


def baseplate(asm, L, W, hb, holes=True):
    plate = bx(-L / 2, L / 2, -W / 2, W / 2, 0, hb)
    if holes:
        hx, hy = L / 2 - 0.05 * L - 12, W / 2 - 0.1 * W
        for sx in (-1, 1):
            for sy in (-1, 1):
                plate = plate - cyl(9.0, hb + 2, (sx * hx, sy * hy, -1))
    asm.add("paint-dark", plate)
    # drip rim
    asm.add("paint-dark", bx(-L / 2, L / 2, -W / 2, -W / 2 + 8, hb, hb + 12), bx(-L / 2, L / 2, W / 2 - 8, W / 2, hb, hb + 12),
            bx(-L / 2, -L / 2 + 8, -W / 2, W / 2, hb, hb + 12), bx(L / 2 - 8, L / 2, -W / 2, W / 2, hb, hb + 12))


def motor(asm, x0, x1, zc, Rm, hb, terminal=True, role="paint-teal", W=None):
    """Foot-mounted motor from x0 to x1 about the line z = zc; returns the top of its terminal box."""
    length = x1 - x0
    asm.add(role, cyl(Rm, length * 0.84, (x0 + 0.07 * length, 0, zc), X))
    asm.add(role, cyl(Rm * 0.9, 0.09 * length, (x0, 0, zc), X), cyl(Rm * 0.9, 0.12 * length, (x1 - 0.12 * length, 0, zc), X) - cyl(Rm * 0.6, 0.03 * length, (x1 - 0.02 * length, 0, zc), X))
    for i in range(8):  # cooling fins as rings
        asm.add(role, tube(Rm * 1.035, Rm * 0.98, 0.014 * length, (x0 + length * (0.14 + 0.07 * i), 0, zc), X))
    asm.add("paint-dark", cyl(Rm * 0.6, 0.02 * length, (x1 - 0.02 * length, 0, zc), X) - cyl(Rm * 0.25, 0.03 * length, (x1 - 0.021 * length, 0, zc), X))
    fw = 2 * Rm * 0.9
    for sx in (0.22, 0.62):
        xx = x0 + length * sx
        asm.add("paint-dark", bx(xx, xx + 0.16 * length, -Rm * 0.95, Rm * 0.95, hb, zc - Rm * 0.55))
    top = zc + Rm
    if terminal:
        tb = 0.5 * Rm
        asm.add(role, cbox(x0 + 0.5 * length, 0, zc + Rm * 0.7, 1.1 * tb * 1.2, tb * 1.4, Rm * 0.7 + tb * 0.9))
        asm.add("paint-dark", cbox(x0 + 0.5 * length, 0, zc + Rm * 1.4 + tb * 0.9 - 2, 1.1 * tb * 1.3, tb * 1.5, 6.0))
        asm.add("brass", cyl(tb * 0.28, tb * 0.4, (x0 + 0.5 * length + 0.55 * tb * 1.2, 0, zc + Rm * 1.1), X))
        top = zc + Rm * 1.4 + tb * 0.9 + 4
    return top


def pump_nps(item, L):
    return size_of(item, "nozzle_nps", 0.75 if L < 500 else 1 if L < 750 else 2 if L < 1100 else 3)


@part("pump.centrifugal")
def centrifugal(item):
    L = float(size_of(item, "L_mm", 900))
    W = float(size_of(item, "W_mm", 400))
    H = float(size_of(item, "H_mm", 450))
    s = item.get("size") or {}
    asm = Asm()
    hb = max(25.0, 0.06 * H)
    Rm = 0.30 * H
    foot = 0.07 * H
    zc = hb + foot + Rm
    nps = pump_nps(item, L)
    fs = std.flange(nps, 150)
    Ln = fs["neck"] + 60.0
    baseplate(asm, L, W, hb)
    xm0 = -L / 2 + 0.56 * L
    top = motor(asm, xm0, L / 2 - 0.03 * L, zc, Rm, hb)
    # casing: suction cover, volute, back cover; bearing frame; coupling guard
    xc0 = -L / 2 + Ln
    rv = 0.9 * Rm
    wv = 0.11 * L
    asm.add("paint-blue", cyl(rv, wv, (xc0, 0, zc), X), cone(0.42 * rv, rv, 0.05 * L, (xc0 - 0.05 * L, 0, zc), X),
            cyl(0.72 * rv, 0.03 * L, (xc0 + wv, 0, zc), X))
    asm.add("paint-blue", bx(xc0 - 0.02 * L, xc0 + wv + 0.03 * L, -0.4 * rv, 0.4 * rv, hb, zc - rv * 0.6))
    xb0 = xc0 + wv + 0.03 * L
    xb1 = xb0 + 0.14 * L
    asm.add("paint-blue", cyl(0.5 * Rm, xb1 - xb0, (xb0, 0, zc), X), cyl(0.58 * Rm, 0.03 * L, (xb0 + 0.02 * L, 0, zc), X))
    asm.add("paint-dark", bx(xb0 + 0.025 * L, xb0 + 0.1 * L, -0.45 * Rm, 0.45 * Rm, hb, zc - 0.4 * Rm))
    asm.add("paint-yellow", tube(0.62 * Rm, 0.58 * Rm, xm0 - xb1 + 0.02 * L, (xb1 - 0.01 * L, 0, zc), X), bx(xb1 - 0.01 * L, xm0 + 0.01 * L, -0.62 * Rm, 0.62 * Rm, zc, zc + 0.64 * Rm) - cyl(0.58 * Rm, xm0 - xb1 + 0.04 * L, (xb1 - 0.02 * L, 0, zc), X))
    asm.add("steel", cyl(0.1 * Rm, xm0 - xb0, (xb0, 0, zc), X))
    nozzles = {}
    names = list(item["ports"]) if item.get("ports") else ["suction", "discharge", "signal"]
    sux = k.nozzle((xc0 - 0.05 * L, 0, zc), (-1, 0, 0), nps, Ln - 0.05 * L + 0.0, 150, embed=40.0)
    # suction neck is a cone-to-pipe: the flange face lands on the baseplate's -X edge
    dnps = 2 if nps == 3 else std.smaller(nps) if nps > 1 else nps
    dfs = std.flange(dnps, 150)
    dis = k.nozzle((xc0 + 0.4 * wv, 0, zc + rv - 4), Z, dnps, dfs["neck"] + 70.0, 150, embed=60.0)
    for n in names:
        if n == "suction":
            asm.add("paint-blue", sux["neck"] - sux["bore"])
            asm.add("steel", sux["flange"])
            asm.port(n, sux["port"])
        elif n == "discharge":
            asm.add("paint-blue", dis["neck"] - dis["bore"])
            asm.add("steel", dis["flange"])
            asm.port(n, dis["port"])
        elif n == "signal":
            asm.port(n, p((xm0 + 0.5 * (L / 2 - 0.03 * L - xm0), 0, top), Z))
        else:
            raise ValueError(f"pump.centrifugal: no port {n!r}")
    return asm.build(item.get("tag") or "pump", L_mm=L, W_mm=W, H_mm=H)


@part("pump.positive")
def positive(item):
    L = float(size_of(item, "L_mm", 700))
    W = float(size_of(item, "W_mm", 400))
    H = float(size_of(item, "H_mm", 500))
    asm = Asm()
    hb = max(25.0, 0.06 * H)
    Rm = 0.27 * H
    zc = hb + 0.07 * H + Rm
    nps = pump_nps(item, L)
    fs = std.flange(nps, 150)
    baseplate(asm, L, W, hb)
    xm0 = -L / 2 + 0.52 * L
    top = motor(asm, xm0, L / 2 - 0.03 * L, zc, Rm, hb)
    xp0, xp1 = -L / 2 + 0.06 * L, -L / 2 + 0.31 * L
    wp = min(0.7 * W, 2.0 * Rm)
    hp = 1.45 * Rm
    asm.add("paint-blue", cbox((xp0 + xp1) / 2, 0, zc - 0.6 * Rm, xp1 - xp0, wp, hp))
    asm.add("paint-blue", cbox(xp0 + 0.03 * L, 0, zc - 0.55 * Rm, 0.06 * L, wp * 1.06, hp * 0.9))
    for a in range(6):
        yy = (a % 3 - 1) * wp * 0.38
        zz = zc - 0.6 * Rm + (0.18 if a < 3 else 0.82) * hp
        asm.add("steel", cyl(0.025 * W, 0.03 * L, (xp0 - 0.008 * L, yy, zz), X))
    asm.add("paint-blue", cyl(0.5 * Rm, 0.1 * L, (xp1, 0, zc), X))
    asm.add("paint-yellow", tube(0.6 * Rm, 0.56 * Rm, xm0 - xp1 - 0.1 * L + 0.02 * L, (xp1 + 0.1 * L - 0.01 * L, 0, zc), X))
    asm.add("steel", cyl(0.1 * Rm, xm0 - xp1, (xp1, 0, zc), X))
    asm.add("paint-red", cyl(0.2 * Rm, 0.5 * Rm, (xp0 + 0.6 * (xp1 - xp0), 0, zc - 0.6 * Rm + hp)), cyl(0.3 * Rm, 0.15 * Rm, (xp0 + 0.6 * (xp1 - xp0), 0, zc - 0.6 * Rm + hp + 0.5 * Rm)))
    names = list(item["ports"]) if item.get("ports") else ["suction", "discharge", "signal"]
    ztop = zc - 0.6 * Rm + hp
    for n, fx in (("suction", 0.2), ("discharge", 0.85)):
        if n in names:
            nz = k.nozzle((xp0 + fx * (xp1 - xp0), 0, ztop), Z, nps, fs["neck"] + 50.0, 150, embed=50.0)
            asm.add("paint-blue", nz["neck"] - nz["bore"])
            asm.add("steel", nz["flange"])
            asm.port(n, nz["port"])
    if "signal" in names:
        asm.port("signal", p((xm0 + 0.5 * (L / 2 - 0.03 * L - xm0), 0, top), Z))
    bad = set(names) - {"suction", "discharge", "signal"}
    if bad:
        raise ValueError(f"pump.positive: no port {sorted(bad)}")
    return asm.build(item.get("tag") or "pump", L_mm=L, W_mm=W, H_mm=H)


@part("pump.metering")
def metering(item):
    L = float(size_of(item, "L_mm", 300))
    W = float(size_of(item, "W_mm", 200))
    H = float(size_of(item, "H_mm", 260))
    asm = Asm()
    hb = max(12.0, 0.05 * H)
    baseplate(asm, L, W, hb, holes=False)
    zc = hb + 0.42 * H
    rh = 0.17 * H
    xh = -L / 2 + 0.13 * L
    # head, diaphragm flange, gear case, motor, control box
    asm.add("stainless", cyl(rh, 0.1 * L, (xh, 0, zc), X), cyl(rh * 1.15, 0.045 * L, (xh + 0.1 * L, 0, zc), X))
    for a in range(6):
        ang = 2 * math.pi * a / 6
        asm.add("steel", cyl(0.012 * H, 0.05 * L, (xh + 0.015 * L, rh * 0.92 * math.cos(ang), zc + rh * 0.92 * math.sin(ang)), X))
    asm.add("paint-white", cbox(-L / 2 + 0.43 * L, 0, hb, 0.32 * L, 0.7 * W, zc - hb + 0.30 * H))
    asm.add("paint-blue", cyl(0.2 * H, 0.2 * L, (-L / 2 + 0.59 * L, 0, zc + 0.02 * H), X), cyl(0.17 * H, 0.12 * L, (L / 2 - 0.14 * L, 0, zc + 0.02 * H), X))
    asm.add("paint-blue", cyl(0.2 * H, 0.18 * L, (-L / 2 + 0.59 * L, 0, zc + 0.02 * H), X))
    asm.add("paint-teal", cyl(0.17 * H, 0.2 * L, (L / 2 - 0.34 * L, 0, zc + 0.02 * H), X), cyl(0.15 * H, 0.06 * L, (L / 2 - 0.12 * L, 0, zc + 0.02 * H), X))
    asm.add("paint-dark", bx(-L / 2 + 0.05 * L, L / 2 - 0.05 * L, -0.4 * W, 0.4 * W, hb, hb + 0.06 * H))
    zt = zc + 0.30 * H
    asm.add("paint-dark", cbox(-L / 2 + 0.43 * L, 0, zt, 0.2 * L, 0.5 * W, 0.12 * H), cyl(0.07 * H, 0.06 * H, (-L / 2 + 0.38 * L, 0, zt + 0.12 * H)))
    asm.add("glass", cbox(-L / 2 + 0.47 * L, 0, zt + 0.12 * H - 1.0, 0.1 * L, 0.3 * W, 2.0))
    names = list(item["ports"]) if item.get("ports") else ["suction", "discharge", "signal"]
    # discharge: valve cartridge standing on the head, 1/4 in tube stub up; suction: lower stub out of the head, -X
    if "discharge" in names:
        zb = zc + rh
        asm.add("steel", cyl(0.2 * rh, 0.33 * H, (xh + 0.04 * L, 0, zb - 6)), cyl(0.3 * rh, 0.04 * H, (xh + 0.04 * L, 0, zb + 0.1 * H)))
        asm.add("stainless", tube(7.0, 5.0, 24.0, (xh + 0.04 * L, 0, zb + 0.33 * H - 6), Z), cyl(11.0, 13.0, (xh + 0.04 * L, 0, zb + 0.33 * H - 18)))
        asm.port("discharge", p((xh + 0.04 * L, 0, zb + 0.33 * H + 18), Z, 12.7))
    if "suction" in names:
        zs = zc - 0.55 * rh
        asm.add("stainless", cyl(0.2 * rh, 0.12 * L, (xh - 0.06 * L, 0, zs), X))
        asm.add("steel", tube(7.0, 5.0, 28.0, (xh - 0.06 * L, 0, zs), (-1, 0, 0)), cyl(11.0, 12.0, (xh - 0.06 * L - 10, 0, zs), (-1, 0, 0)))
        asm.port("suction", p((xh - 0.06 * L - 28, 0, zs), (-1, 0, 0), 12.7))
    if "signal" in names:
        asm.port("signal", p((-L / 2 + 0.47 * L, 0, zt + 0.12 * H + 1.0), Z))
    bad = set(names) - {"suction", "discharge", "signal"}
    if bad:
        raise ValueError(f"pump.metering: no port {sorted(bad)}")
    return asm.build(item.get("tag") or "pump", L_mm=L, W_mm=W, H_mm=H)


# ---------------------------------------------------------------- compressors

@part("compressor.reciprocating")
def reciprocating(item):
    L = float(size_of(item, "L_mm", 1400))
    W = float(size_of(item, "W_mm", 800))
    H = float(size_of(item, "H_mm", 900))
    asm = Asm()
    hb = max(30.0, 0.06 * H)
    baseplate(asm, L, W, hb)
    zc = hb + 0.36 * H
    xc = -0.16 * L
    asm.add("paint-green", cbox(-0.06 * L, 0, hb, 0.52 * L, 0.42 * W, 0.454 * H))
    asm.add("paint-green", cbox(-0.06 * L, 0, hb + 0.02 * H + 0.434 * H, 0.46 * L, 0.38 * W, 0.04 * H))
    rc = 0.15 * H
    names = list(item["ports"]) if item.get("ports") else ["inlet", "outlet", "drive"]
    for sy in (-1, 1):
        y0 = sy * 0.21 * W
        asm.add("paint-green", cyl(rc, 0.2 * W, (xc, y0, zc), (0, sy, 0)))
        asm.add("paint-dark", cyl(0.6 * rc, 0.1 * W, (xc, y0 + sy * 0.2 * W, zc), (0, sy, 0)))
        asm.add("paint-green", cyl(rc * 1.12, 0.05 * W, (xc, y0 + sy * 0.3 * W, zc), (0, sy, 0)))
    base_nps = size_of(item, "nozzle_nps", 2 if L > 900 else 1)
    for n, dx in (("inlet", -0.1 * L), ("outlet", 0.1 * L)):
        if n in names:
            zb = zc + rc * 0.98
            ycen = 0.34 * W
            nps = k.line_nps(item, n) or base_nps
            fs = std.flange(nps, 150)
            nz = k.nozzle((xc + dx, ycen, zb), Z, nps, fs["neck"] + 120.0, 150, embed=60.0)
            asm.add("paint-green", cyl(rc * 0.55, zb - zc + 40, (xc + dx, ycen, zc)), nz["neck"] - nz["bore"])
            asm.add("steel", nz["flange"])
            asm.port(n, nz["port"])
    xf = 0.2 * L
    asm.add("paint-dark", cyl(0.3 * H, 0.05 * L, (xf, 0, zc), X), cyl(0.12 * H, 0.1 * L, (xf, 0, zc), X))
    xs = xf + 0.1 * L
    asm.add("steel", cyl(0.04 * H, 0.2 * L, (xs, 0, zc), X), cyl(0.1 * H, 0.04 * L, (xs + 0.06 * L, 0, zc), X))
    if "drive" in names:
        asm.port("drive", p((xs + 0.2 * L, 0, zc), X, 0.08 * H))
    bad = set(names) - {"inlet", "outlet", "drive"}
    if bad:
        raise ValueError(f"compressor.reciprocating: no port {sorted(bad)}")
    return asm.build(item.get("tag") or "compressor", L_mm=L, W_mm=W, H_mm=H)


@part("compressor.centrifugal")
def centrifugal_compressor(item):
    L = float(size_of(item, "L_mm", 1500))
    W = float(size_of(item, "W_mm", 700))
    H = float(size_of(item, "H_mm", 800))
    asm = Asm()
    hb = max(30.0, 0.06 * H)
    baseplate(asm, L, W, hb)
    rb = 0.26 * H
    zc = hb + 0.12 * H + rb
    x0, x1 = -0.38 * L, -0.02 * L
    barrel = lay_x(k.capsule(rb, x1 - x0 - 2 * 0.3 * rb, 0.3 * rb, 0.3 * rb, 0), zc).moved(k.Location((x0 + 0.3 * rb, 0, 0)))
    asm.add("paint-green", barrel)
    for sx in (x0 + 0.1 * (x1 - x0), x1 - 0.1 * (x1 - x0)):
        asm.add("paint-dark", bx(sx - 0.03 * L, sx + 0.03 * L, -0.8 * rb, 0.8 * rb, hb, zc - rb * 0.55))
    asm.add("paint-green", cbox(0.16 * L, 0, hb, 0.2 * L, 0.5 * W, 0.59 * H))
    asm.add("paint-green", cyl(0.6 * rb, x1 + 0.06 * L - x1, (x1 + 0.0, 0, zc), X))
    xe = 0.5 * L
    asm.add("steel", cyl(0.09 * rb, xe - x1, (x1, 0, zc), X))
    asm.add("paint-yellow", tube(0.2 * rb, 0.17 * rb, 0.1 * L, (0.26 * L, 0, zc), X))
    names = list(item["ports"]) if item.get("ports") else ["inlet", "outlet", "drive"]
    base_nps = size_of(item, "nozzle_nps", 3)
    for n, fx in (("inlet", 0.25), ("outlet", 0.72)):
        if n in names:
            xx = x0 + fx * (x1 - x0)
            nps = k.line_nps(item, n) or base_nps
            fs = std.flange(nps, 150)
            nz = k.nozzle((xx, 0, zc + rb), Z, nps, fs["neck"] + 110.0, 150, embed=60.0)
            asm.add("paint-green", nz["neck"] - nz["bore"])
            asm.add("steel", nz["flange"])
            asm.port(n, nz["port"])
    if "drive" in names:
        asm.port("drive", p((xe, 0, zc), X, 0.18 * rb))
    bad = set(names) - {"inlet", "outlet", "drive"}
    if bad:
        raise ValueError(f"compressor.centrifugal: no port {sorted(bad)}")
    return asm.build(item.get("tag") or "compressor", L_mm=L, W_mm=W, H_mm=H)


# ---------------------------------------------------------------- motor

@part("drive.motor")
def drive_motor(item):
    """Standalone motor: frame diameter 0.8 x the smaller of W and H, length L_mm, on a sole plate. Ports: `shaft` the
    shaft tip (-X), `left` the drive-end face, `right` the non-drive end cover, `bottom` the sole plate underside."""
    L = float(size_of(item, "L_mm", 600))
    W = float(size_of(item, "W_mm", 600))
    H = float(size_of(item, "H_mm", 1200))
    asm = Asm()
    Rm = 0.4 * min(W, H, 0.9 * L * 1.2)
    hb = max(20.0, 0.05 * Rm * 2)
    plate_w = 2.2 * Rm
    shaft_l = 0.18 * L
    ltot = L - shaft_l
    x0 = -L / 2 + shaft_l
    asm.add("paint-dark", bx(-L / 2 + shaft_l * 0.5, L / 2, -plate_w / 2, plate_w / 2, 0, hb))
    zc = hb + 0.08 * Rm + Rm
    top = motor(asm, x0, L / 2, zc, Rm, hb)
    asm.add("steel", cyl(0.11 * Rm, shaft_l + 0.02 * L, (-L / 2, 0, zc), X))
    asm.add("steel", cbox(-L / 2 + 0.06 * shaft_l, 0, zc + 0.09 * Rm, 0.2 * shaft_l, 0.06 * Rm, 0.05 * Rm))
    names = list(item["ports"]) if item.get("ports") else ["shaft", "left", "right", "bottom"]
    where = {"shaft": ((-L / 2, 0, zc), (-1, 0, 0)), "left": ((x0, 0.0, zc + 0.75 * Rm), (-1, 0, 0)), "right": ((L / 2, 0.0, zc + 0.75 * Rm), X),
             "bottom": ((L / 2 - 0.2 * ltot, 0, 0), (0, 0, -1))}
    for n in names:
        if n not in where:
            raise ValueError(f"drive.motor: no port {n!r}")
        at, d = where[n]
        asm.port(n, p(at, d, 0.22 * Rm if n == "shaft" else 0.0))
    return asm.build(item.get("tag") or "motor", L_mm=L, D_mm=2 * Rm)
