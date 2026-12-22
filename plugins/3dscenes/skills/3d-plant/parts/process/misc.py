"""Gas cylinder with valve, and the package unit box.

gas.cylinder: size D_mm and H_mm (overall height with the valve); a seamless cylinder on a foot ring with a domed
shoulder, a brass valve with a hand wheel and a pigtail whose end is the `outlet` port (facing up). The shoulder colour
follows the gas named in the item (CH4, CO2, N2, ...).
package.unit: a boxed skid (chiller, circulator, analyser, DAQ cabinet) of L_mm x W_mm x H_mm on feet. Its ports come
from the item's `ports` as the drawing has them (sheet position and direction against the item's `box`): a left or
right side port is a stub on that face at the matching height, a top or bottom port a stub on that face at the matching
position; without them the unit has `in` and `out`.
"""
import re

from common import part
from . import _kit as k
from ._kit import X, Y, Z, Asm, bx, cbox, cone, cyl, p, size_of, tube

SHOULDER = {"CH4": "paint-red", "CO2": "plastic-grey", "N2": "paint-dark", "H2": "paint-red", "O2": "paint-white", "AR": "paint-green"}


@part("gas.cylinder")
def gas_cylinder(item):
    D = float(size_of(item, "D_mm", 230))
    H = float(size_of(item, "H_mm", 1500))
    R = D / 2
    asm = Asm()
    name = " ".join([str(item.get("name") or ""), str(item.get("tag") or ""), *[str(i) for i in item.get("info") or []]]).upper()
    gas = next((g for g in SHOULDER if re.search(rf"\b{g}\b", name)), None)
    foot = max(10.0, 0.05 * R)
    vh = 0.55 * D  # valve block above the shoulder
    dome = 0.42 * R
    z0 = foot
    straight = max(0.2 * D, H - foot - dome - vh - 0.14 * D)
    asm.add(SHOULDER.get(gas, "paint-green"), k.capsule(R, straight, dome, 0, z0))
    asm.add("paint-dark", k.tube(R * 0.82, R * 0.7, foot + 2, (0, 0, 0), Z))
    zs = z0 + straight + dome
    neck = 0.17 * D
    asm.add("steel", cyl(neck, 0.06 * D, (0, 0, zs - 0.03 * D)))
    zv = zs + 0.03 * D
    asm.add("brass", cyl(0.14 * D, 0.28 * D, (0, 0, zv)), cyl(0.09 * D, 0.1 * D, (0, 0, zv + 0.28 * D)))
    asm.add("brass", cyl(0.07 * D, 0.2 * D, (0, 0, zv + 0.12 * D), X))
    asm.add("paint-red", k.handwheel(0.26 * D, zv + 0.44 * D, 3))
    asm.add("steel", cyl(0.025 * D, 0.2 * D, (0, 0, zv + 0.28 * D)))
    # pigtail: out of the valve side, then up; its end is the outlet
    rt = max(3.0, 0.03 * D)
    xo = 0.34 * D
    asm.add("stainless", cyl(rt, xo - 0.1 * D, (0.1 * D, 0, zv + 0.12 * D), X), cyl(rt, 0.3 * D, (xo, 0, zv + 0.12 * D - rt * 0.0)))
    asm.add("brass", cyl(rt * 1.9, 0.07 * D, (xo, 0, zv + 0.12 * D + 0.3 * D - 0.0)))
    asm.port("outlet", p((xo, 0, zv + 0.12 * D + 0.37 * D), Z, 2 * rt))
    return asm.build(item.get("tag") or "cylinder", D_mm=D, H_mm=H, gas=gas)


# ---------------------------------------------------------------- package unit

def side_of(port, box):
    (px, py), (dx, dy) = port["at"], port["dir"]
    x0, y0, x1, y1 = box
    if abs(dx) >= abs(dy):
        side = "right" if dx > 0 else "left"
        t = (py - y0) / max(1e-9, y1 - y0)
    else:
        side = "bottom" if dy > 0 else "top"
        t = (px - x0) / max(1e-9, x1 - x0)
    return side, min(1.0, max(0.0, t))


@part("package.unit")
def package_unit(item):
    L = float(size_of(item, "L_mm", 600))
    W = float(size_of(item, "W_mm", 600))
    H = float(size_of(item, "H_mm", 1200))
    asm = Asm()
    foot = 90.0
    asm.add("paint-dark", *[cbox(sx * (L / 2 - 50), sy * (W / 2 - 50), 0, 90.0, 90.0, foot) for sx in (-1, 1) for sy in (-1, 1)],
            bx(-L / 2, L / 2, -W / 2, W / 2, foot - 20, foot))
    body = bx(-L / 2, L / 2, -W / 2, W / 2, foot, foot + H)
    asm.add("paint-white", body)
    # louvres on the +Y side, display and door seam on the front
    for i in range(8):
        asm.add("paint-dark", bx(-L / 2 + 0.15 * L, -L / 2 + 0.55 * L, W / 2, W / 2 + 4, foot + 0.1 * H + i * 0.035 * H, foot + 0.1 * H + i * 0.035 * H + 0.015 * H))
    asm.add("paint-dark", bx(-0.35 * L, 0.35 * L, -W / 2 - 4, -W / 2, foot + 0.62 * H, foot + 0.86 * H))
    asm.add("glass", bx(-0.28 * L, 0.28 * L, -W / 2 - 6, -W / 2 - 4, foot + 0.66 * H, foot + 0.82 * H))
    asm.add("paint-dark", bx(-L / 2 + 8, L / 2 - 8, -W / 2 - 3, -W / 2, foot + 0.02 * H, foot + 0.025 * H), bx(-0.6, 0.6, -W / 2 - 3, -W / 2, foot, foot + 0.55 * H))
    ports = item.get("ports")
    box = item.get("box")
    names = list(ports) if ports else ["in", "out"]
    nl, od, wall = 38.0, 21.3, 2.77
    for n in names:
        info = ports.get(n) if ports else None
        if info and info.get("at") and box:
            side, t = side_of(info, box)
        else:
            side, t = ("left", 0.3) if n == "in" else ("right", 0.3)
        zz = foot + H * (1 - t) if side in ("left", "right") else None
        xx = -L / 2 + t * L if side in ("top", "bottom") else None
        if zz is not None:
            zz = min(foot + H - 40.0, max(foot + 40.0, zz))
        if side == "left":
            at, d = (-L / 2, 0, zz), (-1, 0, 0)
        elif side == "right":
            at, d = (L / 2, 0, zz), (1, 0, 0)
        elif side == "top":
            xx = min(L / 2 - 40.0, max(-L / 2 + 40.0, xx))
            at, d = (xx, 0, foot + H), Z
        else:
            xx = min(L / 2 - 40.0, max(-L / 2 + 40.0, xx))
            at, d = (xx, 0, foot - 20), (0, 0, -1)
        v = k.Vector(*d)
        base = k.Vector(*at)
        asm.add("stainless", k.tube(od / 2, od / 2 - wall, nl + 4, base - v * 4, d))
        asm.add("brass", k.tube(od * 0.82, od / 2 - 0.5 * wall, 14.0, base + v * (nl - 15.0), d))
        face = base + v * nl
        asm.port(n, p((face.X, face.Y, face.Z), d, od))
    return asm.build(item.get("tag") or "unit", L_mm=L, W_mm=W, H_mm=H)
