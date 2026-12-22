"""Vessels: the high-pressure stainless view cell and the jacketed glass reactor with its overhead stirrer."""
import math

from build123d import Axis, Location, Plane

from common import part

from .kit import (Asm, barb, box, cut, cyl, fitting_end, fuse, hexprism, knob, lathe, one, opt, place, port, ring_positions,
                  socket_cap, stub, tube, tube_spec)


def _y(s):
    return (0, s, 0)


@part("lab.view-cell")
def view_cell(item=None):
    """High-pressure stainless view cell (about 0.4 L, 316): vertical body on a base plate, a bolted top cover, two opposed
    sapphire windows in bolted retainers on +-Y, a cooling jacket sleeve with two barbs, and compression ports.

    Ports: top (1/4 in, centre of the cover), top-left and top-right (1/4 in, -X and +X on the cover), bottom (1/4 in on the
    lower body, -X), thermowell (1/8 in on the flange, +X), jacket-in (barb, +X low), jacket-out (barb, -X high)."""
    item = item or {}
    a = Asm("lab.view-cell")
    Zw = 100.0  # window axis height
    R, Rb, Rv = 50.0, 26.0, 14.0
    a.add("base-plate", "stainless-brushed", cyl(60, 10))
    body = fuse([cyl(R, 180, at=(0, 0, 10)), cyl(65, 20, at=(0, 0, 170))] + [cyl(40, 34, at=(0, s * 30, Zw), z=_y(s)) for s in (-1, 1)])
    body = cut(body, cyl(Rb, 175, at=(0, 0, 15)), cyl(Rv, 140, at=(0, -70, Zw), z=(0, 1, 0)))
    for s in (-1, 1):
        body = cut(body, cyl(19, 12, at=(0, s * 52, Zw), z=_y(s)))
    a.add("body", "stainless-brushed", body)
    cover = cyl(65, 22, at=(0, 0, 190))
    a.add("top-cover", "stainless", cover)
    for k, (x, y) in enumerate(ring_positions(57, 8, 22.5)):
        a.add("cover-bolt", "stainless", place(hexprism(17, 8), (x, y, 212)))
    for s in (-1, 1):
        a.add("window", "sapphire", cyl(18.6, 12, at=(0, s * 52, Zw), z=_y(s)))
        ret = cut(cyl(40, 14, at=(0, s * 64, Zw), z=_y(s)), cyl(15, 14, at=(0, s * 64, Zw), z=_y(s)))
        a.add("window-retainer", "stainless", ret)
        for (bx, bz) in ring_positions(31, 6, 0):
            a.add("retainer-bolt", "stainless", place(socket_cap(6.0, 6.0, 5.0), (bx, s * 78, Zw + bz), (0, s, 0)))
    a.add("jacket-sleeve", "stainless", cut(tube(58, 50, 130, at=(0, 0, 36)), *[cyl(42, 80, at=(0, s * 10, Zw), z=_y(s)) for s in (-1, 1)]))
    ports = {}

    def fit(name, at, d, tube_key, body_fit=True):
        shapes, reach, od = fitting_end(tube_key, 12.0, body=body_fit)
        a.addall(shapes, at=at, z=d)
        tip = tuple(at[i] + d[i] * reach for i in range(3))
        ports[name] = port(tip, d, od)

    fit("top-left", (-30, 0, 212), (0, 0, 1), 0.25)
    fit("top-right", (30, 0, 212), (0, 0, 1), 0.25)
    fit("top", (0, 0, 212), (0, 0, 1), 0.25)
    fit("thermowell", (65, 0, 180), (1, 0, 0), 0.125)
    fit("bottom", (-50, 0, 22), (-1, 0, 0), 0.25)
    for name, at, d in (("jacket-in", (57, 0, 52), (1, 0, 0)), ("jacket-out", (-57, 0, 150), (-1, 0, 0))):
        a.add(name + "-barb", "brass", place(barb(5.5, 26.0), at, d))
        ports[name] = port(tuple(at[i] + d[i] * 26.0 for i in range(3)), d, 12.7)
    return a.part(ports, tag=item.get("tag"), notes="stainless view cell, opposed sapphire windows on +-Y")


@part("lab.jacketed-glass-reactor")
def jacketed_glass_reactor(item=None):
    """Jacketed round-bottom glass reactor (about 1.3 L working volume): double-wall borosilicate vessel with a flange, a lid
    with one NS29 centre neck and three NS14 necks, an overhead stirrer with a pitched-blade impeller, and a support ring.

    Ports: jacket-in (hose barb, low +X), jacket-out (hose barb, high -X), inlet and vent (1/4 in), tc (1/8 in) on the lid."""
    item = item or {}
    a = Asm("lab.jacketed-glass-reactor")
    ring_top, Rj = 30.0, 62.0
    zc = ring_top + math.sqrt(Rj ** 2 - 40.5 ** 2) + 0.0
    Ri_o, Ri_i, Rj_i = 51.0, 48.0, 59.0
    glass = lathe([
        (0, zc - Rj), ("arc", (Rj * math.cos(math.radians(45)), zc - Rj * math.sin(math.radians(45))), (Rj, zc)),
        (Rj, zc + 100), (Ri_o, zc + 100), (Ri_o, zc + 120), (65, zc + 120), (65, zc + 132), (Ri_i, zc + 132), (Ri_i, zc),
        ("arc", (Ri_i * math.cos(math.radians(45)), zc - Ri_i * math.sin(math.radians(45))), (0, zc - Ri_i)),
        (0, zc - Ri_o),
        ("arc", (Ri_o * math.cos(math.radians(45)), zc - Ri_o * math.sin(math.radians(45))), (Ri_o, zc)),
        (Ri_o, zc + 95), (Rj_i, zc + 95), (Rj_i, zc),
        ("arc", (Rj_i * math.cos(math.radians(45)), zc - Rj_i * math.sin(math.radians(45))), (0, zc - Rj_i)),
    ])
    a.add("vessel", "glass", glass)
    a.add("support-ring", "aluminium", tube(56, 40.5, ring_top))
    ports = {}
    for name, (x, z, d) in (("jacket-in", (Rj - 1.5, zc + 12, (1, 0, 0))), ("jacket-out", (-(Rj - 1.5), zc + 85, (-1, 0, 0)))):
        a.add(name + "-barb", "glass", place(barb(6.0, 26.0), (x, 0, z), d))
        ports[name] = port((x + d[0] * 26.0, 0, z), d, 12.0)
    zl = zc + 132  # flange top
    lid = cyl(65, 14, at=(0, 0, zl))
    necks = [("centre", (0, 0), 19.0, 12.9, 38.0)] + [(n, (36 * math.cos(math.radians(ang)), 36 * math.sin(math.radians(ang))), 11.5, 7.6, 30.0)
                                                        for n, ang in (("inlet", 90), ("tc", 210), ("vent", 330))]
    lid = fuse([lid] + [cyl(ro, h + 14, at=(c[0], c[1], zl)) for _, c, ro, ri, h in necks])
    lid = cut(lid, *[cyl(ri, h + 14, at=(c[0], c[1], zl)) for _, c, ro, ri, h in necks])
    a.add("lid", "glass", lid)
    # flange clamp
    a.add("clamp-ring", "aluminium", tube(72, 65, 30, at=(0, 0, zl - 12)))
    a.add("clamp-lug", "aluminium", box(-9, 9, 68, 88, zl - 3, zl + 15))
    a.add("clamp-screw", "stainless", cyl(3.2, 26, at=(-14, 80, zl + 6), z=(1, 0, 0)))
    a.add("clamp-knob", "plastic-black", place(knob(9, 12, flutes=10), (-14, 80, zl + 6), (-1, 0, 0)))
    # adapters in the three side necks
    for name, c, ro, ri, h in necks[1:]:
        key = 0.125 if name == "tc" else 0.25
        t = tube_spec(key)
        top = zl + 14 + h
        a.add(f"{name}-plug", "ptfe", cyl(ri - 0.2, h + 14 + 6, at=(c[0], c[1], zl)))
        shapes, reach, od = fitting_end(key, 12.0)
        a.addall(shapes, at=(c[0], c[1], top + 6))
        ports[name] = port((c[0], c[1], top + 6 + reach), (0, 0, 1), od)
    # stirrer: bearing in the centre neck, shaft, motor, impeller
    zn = zl + 14 + 38
    a.add("stirrer-bearing", "ptfe", cut(cyl(12.7, 14 + 38 + 6, at=(0, 0, zl)), cyl(4.1, 60, at=(0, 0, zl))))
    a.add("bearing-housing", "stainless", cut(cyl(16, 30, at=(0, 0, zn + 6)), cyl(4.1, 40, at=(0, 0, zn))))
    zm = zn + 36
    a.add("chuck", "stainless", cyl(9, 18, at=(0, 0, zm)))
    a.add("motor", "paint-grey", cyl(36, 130, at=(0, 0, zm + 18)))
    a.add("motor-cap", "plastic-black", cyl(34, 14, at=(0, 0, zm + 148)))
    for k in range(10):
        a.add("motor-fin", "paint-black", cyl(37.2, 3.0, at=(0, 0, zm + 28 + k * 9)))
    a.add("speed-dial", "plastic-black", place(knob(14, 12, flutes=0), (0, 36, zm + 100), (0, 1, 0)))
    zs = zc - 30
    a.add("stirrer-shaft", "stainless", cyl(4.0, zm + 18 - zs, at=(0, 0, zs)))
    a.add("impeller-hub", "stainless", cyl(8, 12, at=(0, 0, zs + 2)))
    for k in range(4):
        ang = 90 * k
        blade = box(0, 22, -1.6, 1.6, -6, 6)
        blade = blade.moved(Location((0, 0, 0), (45, 0, 0)))
        a.add("impeller-blade", "stainless", place(blade, (0, 0, zs + 8), (0, 0, 1), x=(math.cos(math.radians(ang)), math.sin(math.radians(ang)), 0)))
    return a.part(ports, tag=item.get("tag"), notes="jacketed glass reactor with overhead stirrer; floor contact on the support ring")


@part("lab.packed-column")
def packed_column(item=None):
    """Packed-bed adsorption column: a borosilicate tube (26 mm ID, 30 mm OD, 340 mm long by default) between two stainless
    end caps on a round foot, with a glass-wool plug and an adsorbent bed inside, and a 1/4 in tube fitting on the top cap
    (axial) and on the bottom cap (radial, +X). Size keys: length_mm (tube), id_mm (bore).

    Ports: top (1/4 in, axial), bottom (1/4 in, +X side of the foot cap)."""
    item = item or {}
    L = float(opt(item, "length_mm", 340.0))
    ri = float(opt(item, "id_mm", 26.0)) / 2
    ro = ri + 2.0
    if L < 150 or ri < 5:
        raise ValueError("packed column: tube shorter than 150 mm or bore under 10 mm")
    a = Asm("lab.packed-column")
    foot, cap = 10.0, 30.0
    z0, z1 = foot + cap, foot + cap + L
    a.add("foot", "stainless", cyl(ro + 22, foot))
    a.add("bottom-cap", "stainless", cyl(ro + 4, cap, at=(0, 0, foot)))
    a.add("tube", "glass", tube(ro, ri, L, at=(0, 0, z0)))
    a.add("top-cap", "stainless", cyl(ro + 4, cap, at=(0, 0, z1)))
    a.add("glass-wool", "paint-white", cyl(ri - 0.2, 0.12 * L, at=(0, 0, z0 + 0.04 * L)))
    a.add("adsorbent-bed", "peek", cyl(ri - 0.2, 0.55 * L, at=(0, 0, z0 + 0.16 * L)))
    shapes, reach, od = fitting_end(0.25, 12.0, body=False)
    a.addall(shapes, at=(0, 0, z1 + cap), z=(0, 0, 1))
    zs = foot + cap / 2
    xs = ro + 2.5  # the nut seats into the cap's curved side
    a.addall(shapes, at=(xs, 0, zs), z=(1, 0, 0))
    return a.part({"top": port((0, 0, z1 + cap + reach), (0, 0, 1), od), "bottom": port((xs + reach, 0, zs), (1, 0, 0), od)},
                  tag=item.get("tag"), notes="packed-bed column on a foot; floor contact on the foot")
