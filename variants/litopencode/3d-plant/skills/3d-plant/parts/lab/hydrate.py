"""A hydrate bench at the makers' published sizes: a bench gas chromatograph (Agilent 7890 envelope, 580 x 540 x 500 mm), a
floor-standing low-temperature chiller (Jeio Tech HL-10 envelope, 405 x 550 x 675 mm) and a view cell sunk in a clear water bath
with a cooling coil. No maker's logo is modelled."""
import math

from common import part

from .fittings import bend_wire
from .kit import (Asm, barb, box, cut, cyl, fitting_end, fuse, hexprism, knob, place, port, rbox, ring_positions, socket_cap, stub, tube,
                  tube_spec, one)
from build123d import Face, Plane, Solid, Vector, Wire


def _bent(points, od, wall, radius):
    wire, t0, _ = bend_wire(points, radius)
    pl = Plane(origin=Vector(*points[0]), z_dir=t0)
    return one(Solid.sweep(Face(Wire.make_circle(od / 2, pl), [Wire.make_circle(od / 2 - wall, pl)]), wire))


def _y(s):
    return (0, s, 0)


@part("lab.view-cell-bath")
def view_cell_bath(item=None):
    """The stainless view cell standing on a perforated stool in a clear-walled water bath, 400 x 320 x 350, water 50 mm over its cover.
    Every tube leaves upward through the water. A closed stainless coil on the rear wall carries the chiller's coolant.

    Ports: top-left, top, top-right, bottom (1/4 in), sample and thermowell (1/8 in): all facing up at z = 400; coil-in and coil-out
    (hose barbs over the right-hand rim, +X)."""
    item = item or {}
    a = Asm("lab.view-cell-bath")
    W, D, H, t, zf = 400.0, 320.0, 350.0, 8.0, 18.0
    x0, x1, y0, y1 = -W / 2, W / 2, -D / 2, D / 2
    a.add("bath-base", "plastic-black", rbox(x0 - 6, x1 + 6, y0 - 6, y1 + 6, 6, zf, 8))
    for sx in (-1, 1):
        for sy in (-1, 1):
            a.add("foot", "rubber", cyl(14, 6, at=(sx * 170, sy * 130, 0)))
    a.add("bath-wall", "glass", cut(rbox(x0, x1, y0, y1, zf, H, 4), rbox(x0 + t, x1 - t, y0 + t, y1 - t, zf, H, 2)))
    a.add("bath-floor", "stainless-brushed", box(x0 + t, x1 - t, y0 + t, y1 - t, zf, zf + 2))
    a.add("bath-rim", "stainless", cut(rbox(x0 - 4, x1 + 4, y0 - 4, y1 + 4, H - 10, H + 4, 6), rbox(x0 + t, x1 - t, y0 + t, y1 - t, H - 10, H + 4, 2),
                                       rbox(x0, x1, y0, y1, H - 10, H, 4)))
    zc = 48.0  # the cell's own base in the bath
    a.add("stool-plate", "stainless", cut(cyl(74, 4, at=(0, 0, zc - 4)), *[cyl(6, 4, at=(x, y, zc - 4)) for x, y in ring_positions(66, 12)]))
    for x, y in ring_positions(66, 4, 45):
        a.add("stool-leg", "stainless", cyl(4, zc - 4 - (zf + 2), at=(x * 0.93, y * 0.93, zf + 2)))
    Zw, R, Rb, Rv = zc + 100.0, 50.0, 26.0, 14.0
    a.add("base-plate", "stainless-brushed", cyl(60, 10, at=(0, 0, zc)))
    body = fuse([cyl(R, 180, at=(0, 0, zc + 10)), cyl(65, 20, at=(0, 0, zc + 170))] + [cyl(40, 34, at=(0, s * 30, Zw), z=_y(s)) for s in (-1, 1)])
    body = cut(body, cyl(Rb, 175, at=(0, 0, zc + 15)), cyl(Rv, 140, at=(0, -70, Zw), z=(0, 1, 0)))
    for s in (-1, 1):
        body = cut(body, cyl(19, 12, at=(0, s * 52, Zw), z=_y(s)))
    a.add("body", "stainless-brushed", body)
    zt = zc + 212.0
    a.add("top-cover", "stainless", cyl(65, 22, at=(0, 0, zc + 190)))
    for x, y in ring_positions(57, 8, 22.5):
        a.add("cover-bolt", "stainless", place(hexprism(17, 8), (x, y, zt)))
    for s in (-1, 1):
        a.add("window", "sapphire", cyl(18.6, 12, at=(0, s * 52, Zw), z=_y(s)))
        a.add("window-retainer", "stainless", cut(cyl(40, 14, at=(0, s * 64, Zw), z=_y(s)), cyl(15, 14, at=(0, s * 64, Zw), z=_y(s))))
        for bx, bz in ring_positions(31, 6, 0):
            a.add("retainer-bolt", "stainless", place(socket_cap(6.0, 6.0, 5.0), (bx, s * 78, Zw + bz), (0, s, 0)))
    ports, up, ztop = {}, (0, 0, 1), 400.0

    def riser(name, at, d, key, path):
        """A fitting on the cell and a bent tube from it to the port above the bath."""
        s = tube_spec(key)
        shapes, _, _ = fitting_end(key, 2.0, body=0.25)
        a.addall(shapes, at=at, z=d)
        start = tuple(at[i] + d[i] * (s["nut"] + 1.0) for i in range(3))
        end = (path[-1] if path else at)[:2]
        pts = [start, *path, (*end, ztop - 10)]
        a.add(name + "-riser", "stainless", _bent(pts, s["od"], s["wall"], max(s["minBend"], 15.0)))
        a.add(name + "-end", "stainless", place(stub(s["od"], s["wall"], 10), (*end, ztop - 10)))
        ports[name] = port((*end, ztop), up, s["od"])
    riser("top-left", (-34, 0, zt), up, 0.25, [])
    riser("top", (0, 0, zt), up, 0.25, [])
    riser("top-right", (34, 0, zt), up, 0.25, [])
    riser("sample", (0, 42, zt), up, 0.125, [])
    riser("thermowell", (65, 0, zc + 180), (1, 0, 0), 0.125, [(104, 0, zc + 180), (104, -62, zc + 180)])
    riser("bottom", (-50, 0, zc + 24), (-1, 0, 0), 0.25, [(-112, 0, zc + 24)])
    # closed cooling coil: a serpentine along the rear wall, both ends over the right-hand rim
    od, yc, yr = 9.53, y1 - t - 16, 26.0
    zs = [70.0, 122.0, 174.0, 226.0]
    pts = [(150, yc, 372), (150, yc, zs[0])]
    for k, z in enumerate(zs):
        far = -165 if k % 2 == 0 else 118
        pts += [(far, yc, z)] + ([(far, yc, zs[k + 1])] if k + 1 < len(zs) else [])
    # last pass ends at x = 118: rise there
    coil = [(214, yc, 372)] + pts + [(118, yc, 396), (214, yc, 396)]
    a.add("cooling-coil", "stainless", _bent(coil, od, 0.89, 23.8))
    for name, z in (("coil-in", 372), ("coil-out", 396)):
        a.add(name + "-barb", "brass", place(barb(6.0, 30.0, 3), (213, yc, z), (1, 0, 0)))
        ports[name] = port((243, yc, z), (1, 0, 0), 12.7)
    # the water, wrapped tight round the cell (it reaches a hair into the metal, so no air film shows)
    zw = 300.0
    water = box(x0 + t + 0.05, x1 - t - 0.05, y0 + t + 0.05, y1 - t - 0.05, zf + 2.05, zw)
    water = cut(water, cyl(59.6, 10, at=(0, 0, zc)), cyl(49.6, 182, at=(0, 0, zc + 9)), cyl(64.6, 41.6, at=(0, 0, zc + 170.2)),
                *[cyl(39.6, 38, at=(0, s * 25.8, Zw), z=_y(s)) for s in (-1, 1)])
    a.add("water", "water-clear", water)
    return a.part(ports, tag=item.get("tag"), notes="stainless view cell in a clear water bath with a closed cooling coil; front -Y")


@part("lab.chiller-lowtemp")
def chiller_lowtemp(item=None):
    """Recirculating low-temperature chiller on castors, 405 x 550 x 675 (710 over the filling cap): white head with a pressure gauge, a
    fluorescent display and a dial, teal frame round a louvred door, sight glass, drain valve. Ports supply and return: 3/4 in barbs at the
    rear, on the bath side (-X); setpoint: a serial connector at the rear."""
    item = item or {}
    W, D, H = 405.0, 550.0, 675.0
    a = Asm("lab.chiller-lowtemp")
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 - 45), sy * (D / 2 - 50)
            a.add("castor-wheel", "rubber", place(cyl(25, 22), (x - 11, y, 25), (1, 0, 0)))
            a.add("castor-fork", "stainless", box(x - 15, x + 15, y - 4, y + 4, 28, 62))
            a.add("castor-plate", "stainless", box(x - 24, x + 24, y - 24, y + 24, 62, 66))
    f = -D / 2
    a.add("cabinet", "paint-white", rbox(-W / 2, W / 2, f + 22, D / 2, 66, H, 5))
    a.add("front-frame", "paint-teal", rbox(-W / 2, W / 2, f, f + 22, 66, 505, 5))
    a.add("front-head", "paint-white", rbox(-W / 2, W / 2, f - 6, f + 22, 505, H, 8))
    door = rbox(-W / 2 + 62, W / 2 - 14, f - 8, f, 88, 488, 1.5)
    slots = [box(-W / 2 + 84, W / 2 - 36, f - 8, f - 1.5, 112 + k * 40, 112 + k * 40 + 17) for k in range(9)]
    a.add("louvre-door", "paint-white", cut(door, *slots))
    for k in range(9):
        z = 112 + k * 40
        a.add("louvre-shadow", "plastic-black", box(-W / 2 + 84, W / 2 - 36, f - 1.4, f - 0.4, z, z + 17))
        blade = place(box(-(W - 120) / 2, (W - 120) / 2, -0.8, 0.8, 0, 19), (24, f - 4.0, z + 1.5), (0, -0.42, 0.907), x=(1, 0, 0))
        a.add("louvre-blade", "paint-white", blade)
    for sx in (-W / 2 + 70, W / 2 - 22):
        for z in (96, 480):
            a.add("door-screw", "stainless", cyl(3.5, 2, at=(sx, f - 8, z), z=(0, -1, 0)))
    # sight glass on the teal strip
    a.add("sight-glass-frame", "plastic-black", box(-W / 2 + 26, -W / 2 + 40, f - 2, f, 200, 380))
    a.add("sight-glass", "water", box(-W / 2 + 30, -W / 2 + 36, f - 3, f - 2, 206, 330))
    # head: gauge, display, dial, switch
    zg, xg = 600.0, -W / 2 + 52
    a.add("gauge-ring", "stainless", tube(27, 23.5, 9, at=(xg, f - 6, zg), z=(0, -1, 0)))
    a.add("gauge-dial", "dial", cyl(23.5, 5, at=(xg, f - 6, zg), z=(0, -1, 0)))
    a.add("gauge-needle", "paint-red", box(xg - 0.8, xg + 0.8, f - 11.8, f - 11, zg - 4, zg + 17))
    for k in range(9):
        ang = math.radians(-135 + 270 * k / 8)
        a.add("gauge-tick", "plastic-black", place(box(-0.6, 0.6, -0.3, 0.3, 16, 21), (xg, f - 11.2, zg), (math.sin(ang), 0, math.cos(ang)), x=(math.cos(ang), 0, -math.sin(ang))))
    a.add("panel-bezel", "paint-teal", rbox(-62, W / 2 - 24, f - 9, f - 6, 562, 640, 1.2))
    a.add("display", "display", box(-54, 118, f - 10, f - 9, 570, 632))
    a.add("dial-knob", "plastic-black", place(knob(20, 14, flutes=18), (149, f - 9, 601), (0, -1, 0)))
    a.add("power-switch", "plastic-black", box(138, 162, f - 9, f - 6, 522, 546))
    a.add("power-lamp", "paint-green", box(142, 158, f - 11, f - 9, 526, 542))
    a.add("filling-cap", "plastic-black", fuse([cyl(60, 14, at=(-40, 60, H)), cyl(52, 35, at=(-40, 60, H))]))
    for sx in (-1, 1):  # vent louvres on both sides
        for c in range(2):
            for k in range(14):
                x = sx * W / 2
                a.add("side-vent", "plastic-black", box(min(x, x + sx * 0.4), max(x, x + sx * 0.4), 20 + c * 100, 100 + c * 100, 150 + k * 20, 157 + k * 20))
    ports = {}
    for name, z in (("supply", 560.0), ("return", 470.0)):
        a.add(name + "-boss", "brass", hexprism(30, 10, at=(-W / 2 + 1, 200, z), z=(-1, 0, 0)))
        a.add(name + "-barb", "brass", place(barb(6.5, 34.0, 3), (-W / 2 - 8.5, 200, z), (-1, 0, 0)))
        ports[name] = port((-W / 2 - 42.5, 200, z), (-1, 0, 0), 12.7)
    a.add("serial-connector", "plastic-black", cyl(9, 14, at=(130, D / 2 - 30, H)))
    ports["setpoint"] = port((130, D / 2 - 30, H + 14), (0, 0, 1), 0)
    return a.part(ports, tag=item.get("tag"), notes="low-temperature recirculating chiller, front -Y, 405 x 550 x 675 mm")


@part("lab.gc-7890")
def gc_7890(item=None):
    """Bench gas chromatograph at the 7890 envelope, 580 x 540 x 500: valve-side panel, oven door (behind it an oven of 280 x 310 x 160)
    with its latch, detector cover, inlet deck, and the control column with display and keypad. Ports sample (1/8 in, on the
    left side, +Z of the valve box) and signal (rear)."""
    item = item or {}
    a = Asm("lab.gc-7890")
    f, b = -270.0, 270.0
    for sx in (-1, 1):
        for sy in (-1, 1):
            a.add("foot", "rubber", cyl(16, 10, at=(sx * 250, sy * 230, 0)))
    a.add("base", "paint-ivory", rbox(-290, 138, f + 4, b, 10, 44, 4))
    a.add("carcass", "paint-ivory", rbox(-288, 138, f + 26, b, 44, 424, 3))
    a.add("valve-panel", "paint-ivory", rbox(-290, -146, f + 4, f + 25, 47, 422, 3))
    a.add("oven-door", "paint-ivory", rbox(-143, 136, f, f + 25, 47, 422, 4))
    a.add("door-gap", "plastic-black", box(-146, -143, f + 20, f + 26, 47, 422))
    a.add("oven-latch", "plastic-black", fuse([cyl(20, 5, at=(92, f + 3, 43), z=(0, -1, 0))]))
    a.add("base-switch", "plastic-grey", box(-216, -196, f + 1.5, f + 4, 22, 32))
    a.add("deck", "plastic-black", rbox(-288, 136, f + 14, 150, 424, 432, 3))
    a.add("detector-cover", "paint-ivory", one(rbox(-128, 134, f + 8, 150, 432, 494, 5)))
    a.add("cover-finger-notch", "plastic-grey", cyl(17, 1.0, at=(88, f + 8, 440), z=(0, -1, 0)))
    a.add("rear-cover", "paint-ivory", rbox(-290, 136, 152, b, 424, 480, 5))
    for y, zc in ((-150.0, 455.0), (-40.0, 463.0)):  # two inlets on the deck, their carrier tubes one above the other
        a.add("inlet-weldment", "stainless", hexprism(30, 14, at=(-215, y, 432)))
        a.add("inlet-turret", "stainless-brushed", cyl(12, 26, at=(-215, y, 446)))
        a.add("septum-nut", "stainless", place(knob(10, 12, flutes=16), (-215, y, 472)))
        a.add("carrier-tube", "stainless", _bent([(-203, y, zc), (-168, y, zc), (-168, 156, zc)], 3.18, 0.71, 12.0))
    # control column, a shadow gap away from the oven side
    a.add("column-gap", "plastic-black", box(138, 140, f + 30, b - 6, 48, 420))
    a.add("control-column", "paint-ivory", rbox(140, 290, f + 10, b, 10, 500, 6))
    a.add("control-fascia", "paint-ivory", rbox(142, 288, f - 6, f + 10, 26, 497, 6))
    g = f - 6
    a.add("display", "display", box(144, 286, g - 1.2, g, 374, 436))
    a.add("status-panel", "plastic-grey", box(152, 278, g - 0.6, g, 296, 362))
    for r in range(3):
        for c in range(2):
            a.add("status-lamp", "plastic-yellow" if (r, c) == (2, 0) else ("paint-green" if (r, c) == (0, 0) else "dial"),
                  box(222 + c * 28, 230 + c * 28, g - 1.2, g - 0.6, 344 - r * 18, 348 - r * 18))
    a.add("temperature-trace", "plastic-black", _trace(158, 212, 306, 350, g))
    for c in range(3):
        a.add("key-start", "dial", box(156 + c * 42, 156 + c * 42 + 34, g - 2.6, g, 276, 286))
    for r in range(3):
        for c in range(6):
            a.add("key-dark", "plastic-black", box(154 + c * 21, 154 + c * 21 + 17, g - 2.6, g, 254 - r * 15, 264 - r * 15))
    for r in range(6):
        for c in range(5):
            dark = c == 0
            a.add("key-dark" if dark else "key", "plastic-grey" if dark else "dial", box(156 + c * 25, 156 + c * 25 + 19, g - 2.6, g, 194 - r * 18, 206 - r * 18))
    for r in range(2):
        for c in range(6):
            a.add("key-low", "plastic-grey", box(154 + c * 21, 154 + c * 21 + 17, g - 2.6, g, 72 - r * 16, 83 - r * 16))
    for r in range(3):  # slots on the right-hand side
        for k in range(22):
            y = -190 + k * 18
            a.add("side-slot", "plastic-black", box(290, 290.4, y, y + 7, 90 + r * 115, 180 + r * 115))
    # valve box on the left, where the sample tube enters
    a.add("valve-box", "paint-ivory", rbox(-318, -288, 20, 170, 250, 400, 4))
    s = tube_spec(0.125)
    shapes, reach, od = fitting_end(0.125, 14.0, body=True)
    a.addall(shapes, at=(-303, 70, 400 + s["body"]), z=(0, 0, 1))
    ports = {"sample": port((-303, 70, 400 + s["body"] + reach), (0, 0, 1), od)}
    a.add("signal-connector", "stainless", cyl(6, 14, at=(210, b, 120), z=(0, 1, 0)))
    ports["signal"] = port((210, b + 14, 120), (0, 1, 0), 0)
    return a.part(ports, tag=item.get("tag"), notes="bench gas chromatograph at the 7890 envelope, front -Y")


def _trace(x0, x1, z0, z1, g):
    """The oven-programme line printed on the status panel."""
    pts = [(x0, z0), (x0 + 14, z0), (x0 + 34, z1), (x1, z1)]
    segs = []
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        L = math.hypot(bx - ax, bz - az)
        d = ((bx - ax) / L, 0, (bz - az) / L)
        segs.append(place(box(-0.7, 0.7, 0, 0.6, -0.7, L + 0.7), (ax, g - 1.2, az), d, x=(d[2], 0, -d[0])))
    return fuse(segs)
