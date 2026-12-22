"""Retort stand and boss-head clamp. The clamp's `rod` port meets any `rod@f` port on the stand: same point, opposite
normals (the stand's faces out of the rod, the clamp's into its bore)."""
import math

from build123d import Face, Location, Solid, Vector, Wire

from common import part

from .kit import Asm, box, cut, cyl, fuse, hexprism, knob, one, opt, place, port, rbox, tube

ROD_R = 6.0
ARM_R = 5.0


@part("lab.stand")
def stand(item=None):
    """Retort stand: cast base plate 250 x 160 x 16 with a 12 mm stainless rod (default 750 mm tall). Ports rod@0.3 ...
    rod@0.9 sit on the rod facing +Y; rod-top on the rod's end face."""
    item = item or {}
    H = float(opt(item, "height", 750.0))
    if H < 300:
        raise ValueError("stand: rod height below 300 mm")
    rx = -85.0
    a = Asm("lab.stand")
    base = rbox(-125, 125, -80, 80, 0, 16, 12)
    base = one(base.fillet(3.0, base.edges().filter_by(lambda e: abs(e.center().Z - 16) < 1e-6)))
    a.add("base", "cast-iron", base)
    a.add("rod-boss", "cast-iron", cyl(14, 14, at=(rx, 0, 16)))
    a.add("rod", "stainless", cyl(ROD_R, H - 16, at=(rx, 0, 16)))
    ports = {"rod-top": port((rx, 0, H), (0, 0, 1), 12.0)}
    for f in (0.3, 0.5, 0.7, 0.9):
        ports[f"rod@{f}"] = port((rx, ROD_R, 16 + f * (H - 16)), (0, 1, 0), 12.0)
    return a.part(ports, tag=item.get("tag"), notes=f"retort stand, rod {H:g} mm")


@part("lab.clamp")
def clamp(item=None):
    """Boss head with a 10 mm arm and a lined C-clamp. `reach` is the distance from the rod axis to the jaw centre
    (default 130 mm) and `jaw` the held diameter (default 40 mm). Origin at the rod axis; rod bore along Z, arm along +X."""
    item = item or {}
    reach = float(opt(item, "reach", 130.0))
    jaw = float(opt(item, "jaw", 40.0))
    jr = jaw / 2
    if reach < jr + 40:
        raise ValueError(f"clamp: reach {reach} mm is too short for a {jaw} mm jaw")
    Yo = -12.0
    a = Asm("lab.clamp")
    head = rbox(-16, 16, -22, 14, -14, 14, 4)
    head = cut(head, cyl(ROD_R + 0.05, 40, at=(0, 0, -20)), cyl(ARM_R + 0.05, 60, at=(-30, Yo, 0), z=(1, 0, 0)))
    a.add("boss-head", "aluminium", head)
    xj = reach
    a.add("arm", "stainless", cyl(ARM_R, xj - (jr + 4) + 14, at=(-14, Yo, 0), z=(1, 0, 0)))
    # rod screw on -X, arm screw from above
    a.add("rod-screw", "stainless", cyl(3.0, 14, at=(-16, 0, 0), z=(-1, 0, 0)))
    a.add("rod-screw-knob", "plastic-black", place(knob(10, 10, flutes=10), (-30, 0, 0), (-1, 0, 0)))
    a.add("arm-screw", "stainless", cyl(3.0, 10, at=(0, Yo, 14)))
    a.add("arm-screw-knob", "plastic-black", place(knob(10, 10, flutes=10), (0, Yo, 24)))
    # C jaw about (xj, Yo), opening toward +X
    half = math.radians(36)
    R = jr + 6

    def wedge(h):
        pts = [Vector(0, 0, 0), Vector(2 * R * math.cos(half), 2 * R * math.sin(half), 0), Vector(2 * R * math.cos(half), -2 * R * math.sin(half), 0)]
        return Solid.extrude(Face(Wire.make_polygon(pts, close=True)), Vector(0, 0, h))

    ring = cut(tube(jr + 4, jr + 1.5, 28, at=(xj, Yo, -14)), wedge(28).moved(Location((xj, Yo, -14))))
    liner = cut(tube(jr + 1.5, jr, 28, at=(xj, Yo, -14)), wedge(28).moved(Location((xj, Yo, -14))))
    a.add("jaw", "stainless", ring)
    a.add("jaw-liner", "rubber", liner)
    ports = {"rod": port((0, ROD_R + 0.05, 0), (0, -1, 0), 12.0), "grip": port((xj - jr, Yo, 0), (1, 0, 0), jaw)}
    return a.part(ports, tag=item.get("tag"), notes=f"boss-head clamp, reach {reach:g} mm, jaw {jaw:g} mm")
