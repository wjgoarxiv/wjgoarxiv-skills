"""Shared contract for 3d-plant parts (exact B-rep, build123d on OCCT, millimetres).

A part is a function registered with @part("<lit-schematic kind>") that takes the sized item from sized.json
(kind, tag, size, ...) and returns Part(shape, ports). Ports carry the lit-schematic port names (suction, discharge,
a, b, top, right@0.9, ...), a point on the part's surface and the outward direction, in the part's own frame:
origin at the part's base centre (floor contact for equipment, the pipe axis midpoint for inline items), Z up,
flow along +X for inline items. Layout and routing place parts only through these ports.

Run a part job with the kernel's Python (lib/cad/cad.mjs runCad); jobs add this folder to sys.path themselves,
because the runner starts Python isolated (-I).
"""
from dataclasses import dataclass, field

from build123d import Cylinder, Location, Vector

REGISTRY = {}


@dataclass
class Port:
    at: tuple  # (x, y, z) mm on the part surface
    dir: tuple  # unit outward direction
    size_mm: float = 0.0  # OD of what connects here (pipe, tube or nozzle)


@dataclass
class Part:
    shape: object  # build123d Solid or Compound
    ports: dict = field(default_factory=dict)  # name -> Port
    meta: dict = field(default_factory=dict)  # material, tag, notes for export and lookdev


def part(*kinds):
    """Registers a maker for one or more lit-schematic kinds (exact match, or a prefix ending in '.')."""
    def wrap(fn):
        for k in kinds:
            REGISTRY[k] = fn
        return fn
    return wrap


def maker_for(kind):
    if kind in REGISTRY:
        return REGISTRY[kind]
    head = kind
    while "." in head:
        head = head.rsplit(".", 1)[0]
        if head + "." in REGISTRY:
            return REGISTRY[head + "."]
    return None


def along(axis_dir, length, radius):
    """A cylinder of `radius` from the origin along a unit axis (x, y or z), `length` long."""
    c = Cylinder(radius, length, align=None)
    d = Vector(*axis_dir)
    if abs(d.Z - 1) < 1e-9:
        return c
    if abs(d.Z + 1) < 1e-9:
        return c.moved(Location((0, 0, 0), (180, 0, 0)))
    if abs(d.X - 1) < 1e-9:
        return c.moved(Location((0, 0, 0), (0, 90, 0)))
    if abs(d.X + 1) < 1e-9:
        return c.moved(Location((0, 0, 0), (0, -90, 0)))
    if abs(d.Y - 1) < 1e-9:
        return c.moved(Location((0, 0, 0), (-90, 0, 0)))
    if abs(d.Y + 1) < 1e-9:
        return c.moved(Location((0, 0, 0), (90, 0, 0)))
    raise ValueError(f"along: axis {axis_dir} is not a principal axis")


def pipe_stub(od, wall, length, axis_dir=(1, 0, 0)):
    """A hollow pipe stub from the origin along a principal axis."""
    return along(axis_dir, length, od / 2) - along(axis_dir, length, od / 2 - wall)


def flange_disc(fl, bore, axis_dir=(1, 0, 0)):
    """Weld-neck flange reduced to its disc: B16.5 OD and thickness (fl from sized.json 'flange'), bored, with bolt
    holes on the bolt circle. The raised face is included in the thickness."""
    t = fl["tf"] + fl.get("rf", 0)
    disc = Cylinder(fl["od"] / 2, t, align=None) - Cylinder(bore / 2, t, align=None)
    import math
    for k in range(fl["bolts"]):
        a = 2 * math.pi * (k + 0.5) / fl["bolts"]
        disc -= Cylinder(fl["bolt"] / 2 + 1.6, t, align=None).moved(Location((fl["bc"] / 2 * math.cos(a), fl["bc"] / 2 * math.sin(a), 0)))
    d = Vector(*axis_dir)
    if abs(d.Z - 1) < 1e-9:
        return disc
    rot = {(1, 0, 0): (0, 90, 0), (-1, 0, 0): (0, -90, 0), (0, 1, 0): (-90, 0, 0), (0, -1, 0): (90, 0, 0), (0, 0, -1): (180, 0, 0)}
    return disc.moved(Location((0, 0, 0), rot[tuple(int(round(v)) for v in axis_dir)]))
