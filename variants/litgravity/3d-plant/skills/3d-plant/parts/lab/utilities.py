"""Bench utilities: refrigerated circulator, heated circulating bath, two-stage gas cylinder, syringe pump."""
import math

from common import part

from .kit import (GAS_PAINT, Asm, barb, box, cut, cyl, dial_x, fitting_end, fuse, gauge, hexprism, knob, lathe, one, opt, place,
                  port, prism_x, rbox, tube)


def _castors(a, W, D, r=26.0, h=60.0):
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (W / 2 - 40), sy * (D / 2 - 40)
            a.add("castor-wheel", "rubber", place(cyl(r, 22), (x - 11, y, r), (1, 0, 0)))
            a.add("castor-fork", "stainless", box(x - 14, x + 14, y - 3, y + 3, r + 8, h))
            a.add("castor-plate", "stainless", box(x - 20, x + 20, y - 20, y + 20, h, h + 3))


@part("lab.chiller")
def chiller(item=None):
    """Refrigerated circulating chiller, 400 x 560 x 560 on castors: louvred cabinet, open 12 L bath with a water
    surface, a sloped control head, two pump barbs on -X (supply, return) and a serial connector on top (setpoint)."""
    item = item or {}
    W, D = 400.0, 560.0
    a = Asm("lab.chiller")
    _castors(a, W, D)
    cab = rbox(-W / 2, W / 2, -D / 2, D / 2, 63, 470, 10)
    cab = cut(cab, box(-170, 170, -D / 2, -D / 2 + 4, 100, 400))
    a.add("cabinet", "paint-white", cab)
    for k in range(13):
        a.add("louvre", "plastic-black", box(-166, 166, -D / 2 + 2, -D / 2 + 4, 108 + k * 22, 108 + k * 22 + 8))
    deck = rbox(-W / 2 + 6, W / 2 - 6, -150, D / 2 - 40, 470, 560, 6)
    a.add("bath", "stainless-brushed", cut(deck, rbox(-W / 2 + 12, W / 2 - 12, -144, D / 2 - 46, 478, 561, 4)))
    a.add("water", "water", box(-W / 2 + 12, W / 2 - 12, -144, D / 2 - 46, 478, 530))
    a.add("control-head", "paint-grey", prism_x([(-D / 2 + 2, 470), (-146, 470), (-146, 545), (-D / 2 + 2, 500)], -W / 2 + 14, W / 2 - 14))

    def on_slope(dy0, dy1, proud):
        """A plate let into the sloped face of the control head, `proud` mm above it, from dy0 to dy1 behind the front edge."""
        y0, y1 = -D / 2 + dy0, -D / 2 + dy1
        z0, z1 = (500 + (y + D / 2 - 2) * 45 / 132 for y in (y0, y1))
        return [(y0, z0 - 6), (y1, z1 - 6), (y1, z1 + proud), (y0, z0 + proud)]
    a.add("display", "display", prism_x(on_slope(52, 116, 1.5), -110, 20))
    for k in range(4):
        a.add("key", "plastic-grey", prism_x(on_slope(18, 38, 3), -108 + k * 32, -108 + k * 32 + 26))
    a.add("rotary-knob", "plastic-black", place(knob(18, 18, flutes=14), (110, -D / 2 + 70, 518)))
    ports = {}
    for name, y in (("supply", 100.0), ("return", 170.0)):
        a.add(name + "-barb", "brass", place(barb(7.0, 30.0, 3), (-W / 2 + 1, y, 380), (-1, 0, 0)))
        ports[name] = port((-W / 2 + 1 - 30.0, y, 380), (-1, 0, 0), 14.0)
    a.add("serial-connector", "plastic-black", cyl(9, 14, at=(130, D / 2 - 18, 470)))
    ports["setpoint"] = port((130, D / 2 - 18, 484), (0, 0, 1), 0)
    return a.part(ports, tag=item.get("tag"), notes="refrigerated circulator, front -Y")


@part("lab.circulating-bath")
def circulating_bath(item=None):
    """Heated circulating bath: 450 x 300 x 200 stainless tank of water with an immersion circulator on the rear wall. Hose
    barbs supply and return on the circulator head (+X); a serial connector on top (setpoint)."""
    item = item or {}
    a = Asm("lab.circulating-bath")
    tank = rbox(-225, 225, -150, 150, 20, 220, 10)
    a.add("tank", "stainless-brushed", cut(tank, rbox(-221, 221, -146, 146, 25, 221, 8)))
    for sx in (-1, 1):
        for sy in (-1, 1):
            a.add("foot", "rubber", cyl(14, 20, at=(sx * 190, sy * 110, 0)))
    a.add("water", "water", box(-219, 219, -144, 144, 26, 190))
    a.add("rim-flange", "stainless", cut(rbox(-228, 228, -153, 153, 214, 221, 10), rbox(-223, 223, -148, 148, 213, 222, 8)))
    cx, cy = -130.0, 100.0
    a.add("circulator-column", "stainless", cut(cyl(36, 140, at=(cx, cy, 60)), cyl(30, 30, at=(cx, cy, 60))))
    a.add("circulator-grille", "stainless", cyl(33, 4, at=(cx, cy, 52)))
    a.add("circulator-clamp", "aluminium", box(cx - 45, cx + 45, 144, 164, 190, 226))
    head = rbox(cx - 62, cx + 62, cy - 48, cy + 48, 200, 275, 8)
    a.add("circulator-head", "paint-white", head)
    a.add("display", "display", box(cx - 44, cx + 44, cy - 49, cy - 48, 235, 262))
    a.add("rotary-knob", "plastic-black", place(knob(14, 12, flutes=12), (cx, cy - 48, 218), (0, -1, 0)))
    ports = {}
    for name, y in (("supply", cy - 24), ("return", cy + 24)):
        a.add(name + "-barb", "brass", place(barb(6.5, 28.0, 3), (cx + 61, y, 240), (1, 0, 0)))
        ports[name] = port((cx + 61 + 28.0, y, 240), (1, 0, 0), 13.0)
    a.add("serial-connector", "plastic-black", cyl(8, 12, at=(cx - 30, cy + 20, 275)))
    ports["setpoint"] = port((cx - 30, cy + 20, 287), (0, 0, 1), 0)
    return a.part(ports, tag=item.get("tag"), notes="circulating bath with an immersion circulator")


@part("lab.gas-cylinder-2stage")
def gas_cylinder(item=None):
    """Gas cylinder (size 1A, 9 in OD and 51 in to the valve cap, unless D_mm and H_mm, the height to the neck, say otherwise) with a CGA valve and a two-stage regulator: high- and
    low-pressure dial gauges facing -Y, adjusting knob on top, 1/4 in outlet on +X. Paint follows the `gas` code."""
    item = item or {}
    gas = str(opt(item, "gas", (item.get("name") or "CH4").split()[0])).upper()
    paint = GAS_PAINT.get(gas, "paint-grey")
    R, H = float(opt(item, "D_mm", 228.6)) / 2, float(opt(item, "H_mm", 1180.0))
    f, s = R / 114.3, H - 17  # the shoulder keeps the 1A cylinder's shape
    a = Asm("lab.gas-cylinder-2stage")
    shell = lathe([
        (0, 38), ("arc", (70 * f, 29), (R, 62)), (R, s - 163 * f),
        ("arc", (97 * f, s - 73 * f), (32, s)), (31, s + 7), (31, H), (0, H),
    ])
    a.add("cylinder", paint, shell)
    a.add("foot-ring", "paint-black", tube(103 * f, 92 * f, 42))
    a.add("collar", "stainless", cyl(40, 12, at=(0, 0, H - 14)))
    zo = H + 25.0
    a.add("valve-body", "brass", fuse([cyl(27, 52, at=(0, 0, H - 2)), cyl(15, 54, at=(0, 0, zo), z=(1, 0, 0))]))
    a.add("burst-cap", "brass", hexprism(24, 20, at=(-26, 0, zo), z=(-1, 0, 0)))
    a.add("valve-stem", "brass", cyl(9, 30, at=(0, 0, H + 48)))
    a.add("handwheel-hub", "plastic-black", cyl(14, 20, at=(0, 0, H + 68)))
    a.add("handwheel-rim", "plastic-black", tube(46, 38, 12, at=(0, 0, H + 72)))
    for k in range(4):
        ang = math.radians(45 + 90 * k)
        a.add("handwheel-spoke", "plastic-black", place(box(0, 40, -4, 4, 0, 8), (0, 0, H + 73), (0, 0, 1), x=(math.cos(ang), math.sin(ang), 0)))
    a.add("valve-nut", "brass", hexprism(14, 8, at=(0, 0, H + 88)))
    # regulator on the CGA outlet
    a.add("cga-nut", "brass", hexprism(32, 22, at=(52, 0, zo), z=(1, 0, 0)))
    a.add("first-stage", "brass", cyl(28, 66, at=(74, 0, zo), z=(1, 0, 0)))
    a.add("second-stage", "brass", cyl(38, 90, at=(140, 0, zo), z=(1, 0, 0)))
    a.add("bonnet", "brass", cyl(34, 56, at=(185, 0, zo)))
    a.add("bonnet-cap", "stainless", cyl(35, 6, at=(185, 0, zo + 56)))
    a.add("adjusting-knob", "plastic-black", place(knob(26, 30, flutes=16), (185, 0, zo + 62)))
    front = (0, -1, 0)
    a.addall(gauge(d=63.5, depth=24, stem_r=5, stem_len=12), at=(105, -27.5, zo), z=front, x=dial_x(front, (0, 0, 1)))
    a.addall(gauge(d=50, depth=22, stem_r=4.5, stem_len=10), at=(225, -37.5, zo), z=front, x=dial_x(front, (0, 0, 1)))
    shapes, reach, od = fitting_end(0.25, 14.0, body=True)
    a.addall(shapes, at=(230, 0, zo), z=(1, 0, 0))
    ports = {"outlet": port((230 + reach, 0, zo), (1, 0, 0), od)}
    return a.part(ports, tag=item.get("tag"), notes=f"{2 * R:.0f} mm cylinder, {gas} paint, two-stage regulator")


@part("lab.syringe-pump")
def syringe_pump(item=None):
    """High-pressure syringe pump (260 mL class): 400 x 300 x 250 chassis with a front keypad and display, a stainless
    barrel on +X with suction and discharge ports on its end cap, and a serial connector at the rear."""
    item = item or {}
    a = Asm("lab.syringe-pump")
    a.add("chassis", "paint-white", rbox(-350, 50, -150, 150, 8, 250, 8))
    for sx in (-1, 1):
        for sy in (-1, 1):
            a.add("foot", "rubber", cyl(12, 8, at=(-150 + sx * 170, sy * 120, 0)))
    fy = -150
    a.add("front-panel", "paint-grey", box(-340, -60, fy - 3, fy, 20, 240))
    a.add("display", "display", box(-310, -150, fy - 3.6, fy - 3, 150, 215))
    for r in range(3):
        for c in range(5):
            a.add("key", "plastic-grey", box(-300 + c * 34, -300 + c * 34 + 26, fy - 5, fy - 3, 60 + r * 28, 60 + r * 28 + 20))
    a.add("run-key", "paint-green", box(-120, -90, fy - 5, fy - 3, 90, 112))
    a.add("stop-key", "paint-red", box(-120, -90, fy - 5, fy - 3, 55, 77))
    zb = 135.0
    a.add("barrel-flange", "stainless", cyl(52, 20, at=(50, 0, zb), z=(1, 0, 0)))
    a.add("barrel", "stainless-brushed", cyl(38, 260, at=(70, 0, zb), z=(1, 0, 0)))
    a.add("end-cap", "stainless", cyl(50, 30, at=(330, 0, zb), z=(1, 0, 0)))
    ports = {}
    for name, y in (("suction", -22.0), ("discharge", 22.0)):
        shapes, reach, od = fitting_end(0.25, 14.0, body=True)
        a.addall(shapes, at=(360, y, zb), z=(1, 0, 0))
        ports[name] = port((360 + reach, y, zb), (1, 0, 0), od)
    a.add("serial-connector", "stainless", box(-262, -224, 150, 162, 80, 92))
    ports["signal"] = port((-243, 162, 86), (0, 1, 0), 0)
    return a.part(ports, tag=item.get("tag"), notes="syringe pump, front -Y, barrel and ports +X")
