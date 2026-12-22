"""Lab furniture: bench with a steel frame and worktop, and a benchtop-height fume hood shell on a base cabinet."""
from common import part

from .kit import Asm, barb, box, cut, cyl, knob, opt, place, port, rbox, tube


@part("lab.bench")
def bench(item=None):
    """Lab bench 1800 x 750 x 900: laminate worktop on a box-steel frame with a lower shelf and levelling feet. Ports
    top-left, top-centre and top-right lie on the worktop (+Z) for placing equipment."""
    item = item or {}
    L = float(opt(item, "length", 1800.0))
    D = float(opt(item, "depth", 750.0))
    H = float(opt(item, "height", 900.0))
    if not (900 <= L <= 4000 and 500 <= D <= 1200 and 700 <= H <= 1000):
        raise ValueError(f"bench: {L} x {D} x {H} mm is outside 900-4000 x 500-1200 x 700-1000")
    t = 40.0
    a = Asm("lab.bench")
    a.add("worktop", "laminate", rbox(-L / 2, L / 2, -D / 2, D / 2, H - t, H, 6))
    a.add("front-edge", "aluminium", box(-L / 2 + 6, L / 2 - 6, -D / 2 - 1, -D / 2 + 1, H - t + 4, H - 4))
    a.add("back-lip", "laminate", box(-L / 2, L / 2, D / 2 - 18, D / 2, H, H + 60))
    lx, ly = L / 2 - 60, D / 2 - 60
    for sx in (-1, 1):
        for sy in (-1, 1):
            a.add("leg", "paint-grey", box(sx * lx - 25, sx * lx + 25, sy * ly - 25, sy * ly + 25, 30, H - t))
            a.add("levelling-foot", "rubber", cyl(30, 30, at=(sx * lx, sy * ly, 0)))
    # rails run from leg face to leg face; the shelf is notched round the legs
    for sy in (-1, 1):
        a.add("top-rail", "paint-grey", box(-lx + 25, lx - 25, sy * ly - 25, sy * ly + 25, H - t - 70, H - t))
        a.add("low-rail", "paint-grey", box(-lx + 25, lx - 25, sy * ly - 25, sy * ly + 25, 200, 250))
    for sx in (-1, 1):
        a.add("end-stretcher", "paint-grey", box(sx * lx - 25, sx * lx + 25, -ly + 25, ly - 25, H - t - 70, H - t))
        a.add("low-stretcher", "paint-grey", box(sx * lx - 25, sx * lx + 25, -ly + 25, ly - 25, 200, 250))
    shelf = box(-lx, lx, -ly, ly, 250, 272)
    for sx in (-1, 1):
        for sy in (-1, 1):
            shelf = cut(shelf, box(sx * lx - 25, sx * lx + 25, sy * ly - 25, sy * ly + 25, 249, 273))
    a.add("shelf", "laminate", shelf)
    ports = {n: port((x, 0, H), (0, 0, 1), 0) for n, x in (("top-left", -L / 4), ("top-centre", 0.0), ("top-right", L / 4))}
    return a.part(ports, tag=item.get("tag"), notes=f"lab bench {L:g} x {D:g} x {H:g} mm")


@part("lab.fume-hood")
def fume_hood(item=None):
    """Fume hood shell 1500 x 800 x 2350 on a base cabinet: hollow chamber open at the front, sliding glass sash raised to
    a 500 mm opening, airfoil sill, baffle, service taps and a 250 mm exhaust collar. Ports: work-surface (centre of the
    working floor, +Z) and exhaust (top of the collar, +Z). The collar is closed by a blast-gate plate."""
    item = item or {}
    W = float(opt(item, "width", 1500.0))
    if not 1000 <= W <= 2400:
        raise ValueError(f"fume-hood: width {W} mm is outside 1000-2400")
    hw, hd = W / 2, 400.0
    zs = 915.0
    a = Asm("lab.fume-hood")
    a.add("kick-plate", "paint-black", box(-hw + 20, hw - 20, -hd + 30, hd - 30, 0, 100))
    cab = rbox(-hw, hw, -hd, hd, 100, 890, 4)
    cab = cut(cab, box(-2, 2, -hd, -hd + 4, 120, 870))
    a.add("base-cabinet", "paint-white", cab)
    for x0 in (-hw + 10, 6.0):
        a.add("cabinet-door", "paint-white", box(x0, x0 + hw - 16, -hd - 18, -hd, 118, 872))
    for xh in (-40.0, 40.0):
        a.add("door-handle", "stainless", box(xh - 8, xh + 8, -hd - 40, -hd - 18, 540, 700))
    a.add("work-surface", "paint-black", box(-hw, hw, -hd, hd, 890, zs))
    shell = box(-hw, hw, -hd, hd, zs, 2200)
    shell = cut(shell, box(-hw + 60, hw - 60, -hd - 1, hd - 70, zs, 2120))
    a.add("hood-shell", "paint-white", shell)
    a.add("airfoil-sill", "aluminium", rbox(-hw + 60, hw - 60, -hd - 50, -hd + 30, zs, zs + 30, 12))
    # sash: glass raised to leave a 500 mm opening
    zg0, zg1 = zs + 500, 2110.0
    a.add("sash-glass", "glass", box(-hw + 66, hw - 66, -hd + 4, -hd + 10, zg0, zg1))
    a.add("sash-bottom-bar", "aluminium", box(-hw + 56, hw - 56, -hd - 14, -hd + 14, zg0 - 12, zg0 + 30))
    a.add("sash-top-bar", "aluminium", box(-hw + 56, hw - 56, -hd - 4, -hd + 14, zg1, zg1 + 20))
    for x0 in (-hw + 56, hw - 66):
        a.add("sash-side-bar", "aluminium", box(x0, x0 + 10, -hd - 4, -hd + 14, zg0 + 30, zg1))
    # baffle: three panels with two slots, 60 mm in front of the back wall
    yb = hd - 130
    for z0, z1 in ((zs + 60, zs + 400), (zs + 440, zs + 900), (zs + 940, 2060)):
        a.add("baffle", "paint-grey", box(-hw + 60, hw - 60, yb, yb + 8, z0, z1))
    a.add("light-shield", "paint-white", box(-hw + 200, hw - 200, -hd + 120, hd - 200, 2112, 2120))
    # service taps on the right inner wall
    for k, y in enumerate((-40.0, 120.0)):
        a.add("tap-barb", "brass", place(barb(6.0, 34.0, 2), (hw - 60, y, zs + 330), (-1, 0, 0)))
        a.add("tap-knob", "paint-red" if k == 0 else "paint-blue", place(knob(16, 14, flutes=0), (hw - 60, y, zs + 360), (-1, 0, 0)))
    a.add("switch-plate", "plastic-grey", box(hw - 58, hw - 8, -hd - 6, -hd + 2, 1500, 1580))
    # exhaust collar
    cy = 150.0
    a.add("exhaust-collar", "paint-grey", tube(125, 120, 150, at=(0, cy, 2200)))
    a.add("collar-flange", "paint-grey", tube(150, 125, 8, at=(0, cy, 2300)))
    a.add("blast-gate", "paint-grey", cyl(120, 3, at=(0, cy, 2346)))
    ports = {"work-surface": port((0, 0, zs), (0, 0, 1), 0), "exhaust": port((0, cy, 2349), (0, 0, 1), 250.0)}
    return a.part(ports, tag=item.get("tag"), notes=f"fume hood shell {W:g} wide, sash open 500 mm")
