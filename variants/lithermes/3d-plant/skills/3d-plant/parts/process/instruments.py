"""Instruments and terminals. A field instrument is what its ISA tag letters say: PI a bourdon pressure gauge, TI a
dial thermometer in a thermowell, TT/TE a thermowell with a connection head, any other P/F/L/D/A tag a transmitter
on a process connection. A panel instrument (shared, computer, plc displays; main and aux locations) is a round
bezel instrument. Terminals are the line ends the drawing marks: vent stack, drain, sample point, off-page and
utility boundary spools.

Frame of a field instrument: origin at the process connection (its tip, facing -Z), Z up; ports `bottom` the
connection, `top` the head, `left` and `right` the case sides at the head's height. A differential-pressure transmitter
(tag letters PD...) also has `low`, a second process stub on its -X flank; the drawing's `top` port goes to it. A panel instrument is a bezel
facing -Y centred on z = r with its four ports on the rim.
"""
import math
import re

from build123d import Axis

import standards as std
from common import part
from . import _kit as k
from ._kit import X, Y, Z, Asm, bx, cbox, cone, cyl, lathe, p, sphere, tube


def letters(tag):
    m = re.match(r"([A-Z]+)", (tag or "").upper())
    return m.group(1) if m else ""


def process_connection(asm, r, h):
    """Hex union and threaded stem of a small instrument; its tip is at z = 0."""
    asm.add("stainless", cyl(r * 0.55, h, (0, 0, 0)))
    asm.add("steel", k.cyl(r * 0.85, h * 0.5, (0, 0, h * 0.4)))


def dial_case(asm, r, zc, depth, reading=-40.0):
    """A round case open to the front (-Y) with a white dial, eleven ticks and a needle turned `reading` degrees from upright. No pane: seen
    through one the dial renders dark."""
    y = -depth / 2
    asm.add("stainless", cyl(r, depth, (0, y, zc), Y) - cyl(r - 3, depth, (0, y - 1, zc), Y))
    asm.add("paint-white", cyl(r - 3, 3.0, (0, y + 3, zc), Y))

    def on_dial(shape, deg):
        return shape.rotate(Axis.Y, deg).moved(k.Location((0, y + 2.5, zc)))
    asm.add("paint-dark", *[on_dial(cbox(0, 0, 0.72 * r, 1.6, 1.0, 0.16 * r), -135 + 27 * i) for i in range(11)])
    asm.add("paint-dark", on_dial(cbox(0, 0, 0.18 * r, 3.0, 1.0, 0.7 * r), reading), cyl(5, 1.0, (0, y + 2, zc), Y))


def pressure_gauge(asm, d=100.0):
    r = d / 2
    process_connection(asm, 12.0, 40.0)
    asm.add("stainless", cyl(8.0, 22.0, (0, 0, 38)))
    zc = 60.0 + r
    dial_case(asm, r, zc, 40.0)
    asm.add("stainless", tube(r + 2, r - 2, 4, (0, -22, zc), Y))
    asm.port("top", p((0, 0, zc + r), Z))
    asm.port("bottom", p((0, 0, 0), (0, 0, -1)))
    asm.port("left", p((-r, 0, zc), (-1, 0, 0)))
    asm.port("right", p((r, 0, zc), X))


def transmitter_body(asm, r=34.0):
    asm.add("steel", cyl(14.0, 36.0, (0, 0, 0)), cyl(19.0, 14.0, (0, 0, 30)))
    asm.add("stainless", cyl(r * 0.62, 55.0, (0, 0, 44)))
    asm.add("paint-white", cyl(r, 74.0, (0, 0, 99)), cyl(r * 0.9, 16.0, (0, 0, 173)))
    asm.add("stainless", cyl(r * 0.85, 4.0, (0, 0, 189)))
    asm.add("brass", cyl(9.0, 28.0, (r, 0, 135), X))
    return 189 + 4


def field_instrument(item):
    tag = item.get("tag") or ""
    lt = letters(tag)
    asm = Asm()
    if lt in ("PI", "PG"):
        pressure_gauge(asm)
        return asm.build(tag or "PI", gauge="bourdon")
    if lt in ("TI", "TG"):
        # dial thermometer: angled stem, 100 mm dial, thermowell below
        L = 160.0
        asm.add("stainless", cone(7.5, 11.0, L, (0, 0, 0), Z), cyl(19.0, 14.0, (0, 0, L - 2)), cyl(8.0, 30.0, (0, 0, L + 10)))
        zc = L + 40 + 50
        asm.add("stainless", cyl(6.0, 14.0, (0, 0, L + 30)))
        dial_case(asm, 50.0, zc, 38.0, reading=-20.0)
        asm.port("top", p((0, 0, zc + 50), Z))
        asm.port("bottom", p((0, 0, 0), (0, 0, -1)))
        asm.port("left", p((-50, 0, zc), (-1, 0, 0)))
        asm.port("right", p((50, 0, zc), X))
        return asm.build(tag or "TI")
    if lt in ("TT", "TE", "TIT"):
        L = 180.0
        asm.add("stainless", cone(7.5, 11.0, L - 20, (0, 0, 0), Z), cyl(19.0, 20.0, (0, 0, L - 22)))
        asm.add("stainless", cyl(14.0, 38.0, (0, 0, L - 4)))
        zh = L + 34
        asm.add("paint-white", cyl(44.0, 12.0, (0, 0, zh)) , cyl(40.0, 52.0, (0, 0, zh + 12)))
        asm.add("paint-white", cyl(40.0, 10.0, (0, 0, zh + 64)), cyl(30.0, 8.0, (0, 0, zh + 74)))
        asm.add("brass", cyl(9.0, 28.0, (40.0, 0, zh + 36), X))
        asm.port("top", p((0, 0, zh + 82), Z))
        asm.port("bottom", p((0, 0, 0), (0, 0, -1)))
        asm.port("left", p((-40, 0, zh + 36), (-1, 0, 0)))
        asm.port("right", p((68, 0, zh + 36), X))
        return asm.build(tag or "TT")
    top = transmitter_body(asm)
    if lt.startswith("PD"):
        # differential pressure: the high side is the connection below, the low side a second stub on the -X flank
        asm.add("stainless", cyl(8.0, 46.0, (-62, 0, 70), X))
        asm.port("low", p((-62, 0, 70), (-1, 0, 0)))
    asm.port("top", p((0, 0, top), Z))
    asm.port("bottom", p((0, 0, 0), (0, 0, -1)))
    asm.port("left", p((-34, 0, 135), (-1, 0, 0)))
    asm.port("right", p((34 + 28, 0, 135), X))
    return asm.build(tag or "XT")


def panel_instrument(item):
    """Flush-mounted bezel instrument (DCS faceplate, controller, indicator): 96 mm bezel, 130 mm body, facing -Y."""
    asm = Asm()
    r = 55.0
    zc = r
    asm.add("paint-dark", cyl(r, 14.0, (0, -14, zc), Y), cyl(r * 0.78, 130.0, (0, 0, zc), Y))
    asm.add("paint-white", cyl(r - 5, 2.0, (0, -14.5, zc), Y))
    asm.add("glass", cbox(0, -15.4, zc, 62.0, 2.0, 34.0))
    asm.add("steel", cbox(0, 0, 0, 20.0, 20.0, 4.0))
    asm.port("top", p((0, -7, zc + r), Z))
    asm.port("bottom", p((0, -7, zc - r), (0, 0, -1)))
    asm.port("left", p((-r, -7, zc), (-1, 0, 0)))
    asm.port("right", p((r, -7, zc), X))
    return asm.build(item.get("tag") or "panel")


@part("instrument.")
def instrument(item):
    kind = item["kind"]
    loc = kind.split("-", 1)[1] if "-" in kind else "field"
    if loc == "field" or kind.endswith("field"):
        return field_instrument(item)
    return panel_instrument(item)


# ---------------------------------------------------------------- terminals

def tube_stub(asm, od, wall, length, at, d):
    asm.add("stainless", tube(od / 2, od / 2 - wall, length, at, d))


@part("terminal.vent")
def terminal_vent(item):
    """Vent stack: flanged at the foot (port `in` faces down), 1.2 m of pipe and a weather hood."""
    asm = Asm()
    nps = 2
    od, w = std.pipe(nps)
    f, y = k.flange_solid(nps, 150, w, (0, 0, 0), (0, 0, -1))
    asm.add("steel", f)
    asm.add("paint-grey", tube(od / 2, od / 2 - w, 1200.0, (0, 0, y - 1), Z))
    top = y - 1 + 1200.0
    asm.add("paint-grey", cone(od * 0.95, 4.0, 70.0, (0, 0, top + 50.0)))
    for a in range(3):
        ang = 2 * math.pi * a / 3
        asm.add("paint-grey", cyl(3.0, 55.0, ((od / 2 - 3) * math.cos(ang), (od / 2 - 3) * math.sin(ang), top - 5.0)))
    asm.port("in", p((0, 0, 0), (0, 0, -1), od))
    return asm.build(item.get("tag") or "vent")


@part("terminal.drain")
def terminal_drain(item):
    """Drain: flanged at the top (port `in` faces up) with a tube down to an open funnel."""
    asm = Asm()
    nps = 1
    od, w = std.pipe(nps)
    f, y = k.flange_solid(nps, 150, w, (0, 0, 0), Z)
    asm.add("steel", f)
    asm.add("paint-grey", tube(od / 2, od / 2 - w, 420.0, (0, 0, -y - 420 + 1), Z))
    z0 = -y - 420 - 90.0
    asm.add("paint-grey", lathe([(od / 2, z0), (od * 1.3, z0 + 90.0), (od * 1.3 - 3, z0 + 90.0), (od / 2 - w, z0 + 3)]))
    for a in (90, 210, 330):  # straps that hang the funnel from the tube, leaving the air gap open
        asm.add("paint-grey", bx(od / 2 - 1, od * 1.3 - 1, -4, 4, z0 + 82, z0 + 100).rotate(k.Axis.Z, a))
    asm.port("in", p((0, 0, 0), Z, od))
    return asm.build(item.get("tag") or "drain")


@part("terminal.sample")
def terminal_sample(item):
    """Sample point: a 1/2 in tube stub with a needle valve and a quick-connect on a bracket (port `in` faces -X)."""
    asm = Asm()
    od, w = 12.7, 1.24
    asm.add("stainless", tube(od / 2, od / 2 - w, 160.0, (0, 0, 0), X))
    asm.add("brass", cyl(od * 0.78, 13.0, (1, 0, 0), X) - cyl(od / 2 - w, 16.0, (-1, 0, 0), X))
    asm.add("brass", k.cbox(80.0, 0, -14.0, 40.0, 28.0, 28.0), cyl(5.0, 30.0, (80.0, 0, 14.0)))
    asm.add("paint-red", cyl(16.0, 12.0, (80.0, 0, 44.0)))
    asm.add("steel", cyl(14.0, 28.0, (160.0, 0, 0), X))
    asm.port("in", p((0, 0, 0), (-1, 0, 0), od))
    return asm.build(item.get("tag") or "sample")


def boundary_spool(item, label):
    asm = Asm()
    nps = 2
    od, w = std.pipe(nps)
    half = 150.0
    for sg in (-1, 1):
        f, y = k.flange_solid(nps, 150, w, (sg * half, 0, 0), (sg, 0, 0))
        asm.add("steel", f)
    y = std.flange(nps)["neck"]
    asm.add("paint-grey", tube(od / 2, od / 2 - w, 2 * (half - y) + 2, (-(half - y) - 1, 0, 0), X))
    asm.add("paint-yellow", bx(-35, 35, -2, 2, od / 2 + 4, od / 2 + 70), *[bx(x - 3, x + 3, -2, 2, od / 2 - 1, od / 2 + 5) for x in (-24, 24)])
    asm.port("in", p((-half, 0, 0), (-1, 0, 0), od))
    asm.port("out", p((half, 0, 0), X, od))
    return asm.build(item.get("tag") or label)


part("terminal.offpage")(lambda item: boundary_spool(item, "offpage"))
part("terminal.utility")(lambda item: boundary_spool(item, "utility"))
