"""Measurement and control hardware: mass flow controller, pressure transducer, thermocouple, DAQ and gas analyser."""
import math

from common import part

from .kit import (Asm, box, cbox, cut, cyl, dial_x, fuse, gauge, hexprism, inline_ends, lathe, one, opt, place, port, rbox, stub,
                  tube_spec, unit)


@part("lab.mfc")
def mfc(item=None):
    """Thermal mass flow controller, 1/4 in compression ends: stainless flow body, flange plate, electronics housing with a
    display, and an M12 connector on top carrying the 'signal' port."""
    item = item or {}
    a = Asm("lab.mfc")
    a.add("flow-body", "stainless-brushed", rbox(-45, 45, -15, 15, -15, 15, 2.0))
    ports = inline_ends(a, 45, opt(item, "tube", 0.25))
    a.add("flange-plate", "stainless", rbox(-42, 42, -17.5, 17.5, 15, 19, 1.5))
    a.add("housing", "paint-grey", rbox(-42, 42, -16, 16, 19, 78, 5.0))
    a.add("end-cap", "plastic-black", rbox(-42.4, -34, -16.4, 16.4, 21, 76, 3.0))
    a.add("display", "display", box(-24, 22, 16, 16.5, 46, 66))
    a.add("label", "paint-white", box(-24, 22, 16, 16.4, 24, 40))
    a.add("connector-collar", "stainless", cyl(8.0, 6, at=(14, 0, 78)))
    a.add("connector", "plastic-black", cyl(6.0, 14, at=(14, 0, 84)))
    ports["signal"] = port((14, 0, 98), (0, 0, 1), 0)
    return a.part(ports, tag=item.get("tag"), notes="mass flow controller, flow +X, connector on top")


def _thread(r_root, r_crest, length, pitch):
    pts = [(0, 0), (r_root, 0)]
    z = 0.0
    while z + pitch <= length:
        pts += [(r_crest, z + pitch * 0.25), (r_crest, z + pitch * 0.5), (r_root, z + pitch * 0.75)]
        z += pitch
    pts += [(r_root, length), (0, length)]
    return lathe(pts)


@part("lab.pressure-transducer")
def pressure_transducer(item=None):
    """Stainless pressure transducer: 1/4 in NPT male stub, hex, housing and an M12 plug. Origin at the thread tip;
    'process' points down, 'signal' up."""
    item = item or {}
    a = Asm("lab.pressure-transducer")
    a.add("thread", "stainless", _thread(6.2, 6.85, 12.0, 1.41))
    a.add("hex", "stainless", hexprism(22, 14, at=(0, 0, 12)))
    a.add("neck", "stainless-brushed", cyl(11.5, 6, at=(0, 0, 26)))
    a.add("housing", "stainless-brushed", cyl(12.5, 48, at=(0, 0, 32)))
    a.add("housing-band", "stainless", cyl(13.0, 3, at=(0, 0, 72)))
    a.add("plug-collar", "plastic-black", cyl(10.0, 8, at=(0, 0, 80)))
    a.add("plug", "plastic-black", cyl(7.5, 14, at=(0, 0, 88)))
    a.add("plug-ring", "stainless", cyl(8.4, 5, at=(0, 0, 84)))
    ports = {"process": port((0, 0, 0), (0, 0, -1), 13.7), "signal": port((0, 0, 102), (0, 0, 1), 0)}
    return a.part(ports, tag=item.get("tag"), notes="pressure transducer, 1/4 in NPT male, M12 plug; origin at the thread tip")


@part("lab.pressure-gauge")
def pressure_gauge(item=None):
    """Dial pressure gauge, 63 mm, bottom entry: 1/4 in NPT male stub, hex and a dial that faces the front (-Y). Origin at the thread
    tip; 'process' points down. A local indicator: it carries no signal."""
    item = item or {}
    a = Asm("lab.pressure-gauge")
    a.add("thread", "brass", _thread(6.2, 6.85, 12.0, 1.41))
    a.add("hex", "brass", hexprism(17, 12, at=(0, 0, 12)))
    a.add("stem", "brass", cyl(5.0, 16, at=(0, 0, 24)))
    a.addall([g for g in gauge(d=63, depth=26, stem_r=3.0, stem_len=0.5) if g[0] not in ("gauge-stem", "gauge-socket")],
             at=(0, 13, 24 + 12 + 31.5), z=(0, -1, 0), x=dial_x((0, -1, 0), (0, 0, 1)))
    ports = {"process": port((0, 0, 0), (0, 0, -1), 13.7), "signal": port((0, 0, 99), (0, 0, 1), 0)}
    return a.part(ports, tag=item.get("tag"), notes="dial pressure gauge, 63 mm, 1/4 in NPT male, bottom entry")


@part("lab.thermocouple")
def thermocouple(item=None):
    """Type-K sheathed thermocouple with a sliding 1/8 in compression fitting and a miniature plug. Origin at the sheath
    tip: 'tip' points down, 'signal' up. `length` is the sheath length in mm (default 150)."""
    item = item or {}
    L = float(opt(item, "length", 150.0))
    if L < 60:
        raise ValueError("thermocouple: sheath length below 60 mm leaves no room for the fitting")
    a = Asm("lab.thermocouple")
    a.add("sheath", "stainless", cyl(1.59, L + 8))
    a.add("fitting-body", "stainless", hexprism(9.5, 9, at=(0, 0, L - 30)))
    a.add("fitting-nut", "stainless", hexprism(9.5, 9, at=(0, 0, L - 21)))
    a.add("transition", "stainless", cyl(5.2, 10, at=(0, 0, L)))
    a.add("plug", "plastic-yellow", box(-9.5, 9.5, -4.2, 4.2, L + 10, L + 30))
    for s in (-1, 1):
        a.add("blade", "stainless", box(s * 4.2 - 2.9, s * 4.2 + 2.9, -0.8, 0.8, L + 30, L + 38))
    ports = {"tip": port((0, 0, 0), (0, 0, -1), 3.18), "signal": port((0, 0, L + 30), (0, 0, 1), 0)}
    return a.part(ports, tag=item.get("tag"), notes=f"type K thermocouple, sheath {L:g} mm, origin at the tip")


def _bnc(a, label, x, z, y_face):
    a.add(label, "stainless", cyl(5.4, 13, at=(x, y_face, z), z=(0, 1, 0)))
    a.add(label + "-pin", "brass", cyl(1.4, 15, at=(x, y_face, z), z=(0, 1, 0)))
    a.add(label + "-bayonet", "stainless", cyl(6.4, 2.0, at=(x, y_face + 5, z), z=(0, 1, 0)))


def _bench_box(a, W, D, H, panel_h):
    """Benchtop instrument shell: front is -Y. Returns the rear face y."""
    a.add("case", "paint-grey", rbox(-W / 2, W / 2, -D / 2, D / 2, 8, H, 3.0))
    for sx in (-1, 1):
        for sy in (-1, 1):
            a.add("foot", "rubber", cyl(9, 8, at=(sx * (W / 2 - 25), sy * (D / 2 - 25), 0)))
    a.add("front-panel", "paint-white", box(-W / 2 + 4, W / 2 - 4, -D / 2 - 3, -D / 2, 10, H - 3))
    for k in range(6):
        a.add("vent", "plastic-black", box(-W / 2 + 40 + k * 8, -W / 2 + 44 + k * 8, 30 - D / 2 + 100, D / 2 - 40, H, H + 0.4))


@part("lab.daq")
def daq(item=None):
    """Benchtop data-acquisition unit, 255 x 350 x 105: front display and keypad, rear BNC connectors. Ports pt-in, tt-in,
    mfc-out and ch-out are the four BNC faces on the rear (+Y)."""
    item = item or {}
    W, D, H = 255.0, 350.0, 105.0
    a = Asm("lab.daq")
    _bench_box(a, W, D, H, 60)
    fy = -D / 2 - 3
    a.add("display", "display", box(-108, -10, fy - 0.6, fy, 52, 92))
    a.add("display-bezel", "plastic-black", box(-112, -6, fy - 0.3, fy, 48, 96))
    for r in range(3):
        for c in range(4):
            a.add("key", "plastic-grey", box(14 + c * 24, 14 + c * 24 + 18, fy - 2.0, fy, 24 + r * 22, 24 + r * 22 + 15))
    a.add("power", "stainless", cyl(7, 2.5, at=(100, fy, 90), z=(0, -1, 0)))
    a.add("usb-slot", "plastic-black", box(86, 110, fy - 0.4, fy, 28, 33))
    y = D / 2
    ports = {}
    for name, x in (("pt-in", -95.0), ("tt-in", -55.0), ("mfc-out", -15.0), ("ch-out", 25.0)):
        _bnc(a, f"bnc-{name}", x, 80, y)
        ports[name] = port((x, y + 15, 80), (0, 1, 0), 0)
    a.add("iec-inlet", "plastic-black", box(80, 112, y, y + 12, 38, 62))
    a.add("rear-fan", "plastic-black", cyl(28, 1.2, at=(-60, y, 40), z=(0, 1, 0)))
    return a.part(ports, tag=item.get("tag"), notes="benchtop DAQ, front -Y, BNC faces on +Y")


@part("lab.analyser")
def analyser(item=None):
    """Benchtop gas analyser, 300 x 420 x 190: front display and a sample inlet and vent on the rear (1/4 in stubs)."""
    item = item or {}
    W, D, H = 300.0, 420.0, 190.0
    a = Asm("lab.analyser")
    _bench_box(a, W, D, H, 100)
    fy = -D / 2 - 3
    a.add("display", "display", box(-110, 40, fy - 0.6, fy, 90, 160))
    a.add("display-bezel", "plastic-black", box(-116, 46, fy - 0.3, fy, 84, 166))
    for c in range(3):
        a.add("key", "plastic-grey", box(70 + c * 28, 70 + c * 28 + 22, fy - 2.0, fy, 120, 140))
    a.add("power", "stainless", cyl(7, 2.5, at=(120, fy, 40), z=(0, -1, 0)))
    y, t = D / 2, tube_spec(0.25)
    ports = {}
    for name, x in (("in", -60.0), ("vent", 0.0)):
        a.add(f"nut-{name}", "stainless", place(hexprism(t["af"], t["nut"]), (x, y, 120), (0, 1, 0)))
        a.add(f"tube-{name}", "stainless", place(stub(t["od"], t["wall"], t["nut"] + 14), (x, y, 120), (0, 1, 0)))
        ports[name] = port((x, y + t["nut"] + 14, 120), (0, 1, 0), t["od"])
    a.add("iec-inlet", "plastic-black", box(100, 132, y, y + 12, 60, 84))
    return a.part(ports, tag=item.get("tag"), notes="benchtop analyser, front -Y; sample inlet and vent on +Y")
