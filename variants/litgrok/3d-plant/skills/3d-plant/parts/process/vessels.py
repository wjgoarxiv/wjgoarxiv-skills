"""Vessels: vertical drum on legs, column on a skirt, jacketed/stirred reactor, flat-bottom cone-roof tank, horizontal
drum on saddles, and the gas cylinder. Every vessel is a hollow shell with 2:1 ellipsoidal heads (outer depth D/4)
and flanged nozzles bored through the wall; ports follow lit-schematic's names.

Size keys read from the sized item: D_mm (outside diameter), H_mm (tangent-to-tangent length of a vertical vessel; a
horizontal drum is re-proportioned to its volume at L/D = 3 unless L_mm is given), wall_mm, material, design_pressure_barg
and, optionally, nozzle_nps, support ("legs" or "skirt"), agitator (bool), platform (bool).
The item's `ports` keys choose which nozzles are built (the plant graph's port names, or a default set); a port name
the kind does not know raises ValueError.

Part frame: origin on the floor at the vertical axis, X = sheet left/right, Y = depth, Z up. A vertical vessel's
`left@t`/`right@t` sit at (-/+R) on the straight shell, t from the top tangent (0) to the bottom tangent (1);
`top@t`/`bottom@t` on a vertical vessel sit across the head at x = (t - 0.5) D; on a horizontal drum they sit along the
straight shell from the left tangent (0) to the right (1).
"""
import math
import re

from build123d import Axis, Vector

from common import part
from . import _kit as k
from ._kit import X, Y, Z, Asm, bx, cbox, cone, cyl, lathe, nozzle, p, size_of, tube, union

PLASTIC = {"HDPE", "PVC-U", "PP", "glass"}


def shell_role(material):
    return {"CS": "paint-grey", "SS304": "stainless", "SS316": "stainless", "HDPE": "paint-white", "PVC-U": "plastic-grey",
            "PP": "plastic-grey", "glass": "glass"}.get(material, "paint-grey")


def flange_role(material):
    return "plastic-grey" if material in ("PVC-U", "PP") else "steel"


def flange_class(item):
    return 300 if (item.get("size") or {}).get("design_pressure_barg", 0) > 19 else 150


def split_port(name):
    m = re.fullmatch(r"([a-z-]+)(?:@([0-9.]+))?", name)
    if not m:
        raise ValueError(f"port name {name!r}")
    return m.group(1), (float(m.group(2)) if m.group(2) else None)


def wanted(item, default):
    ports = item.get("ports")
    names = list(ports) if ports else list(default)
    return names


def nozzle_set(item, D):
    nps = size_of(item, "nozzle_nps", k.default_nozzle_nps(D))
    cls = flange_class(item)
    from standards import flange
    f = flange(nps, cls)
    return f["nps"], cls, f["neck"] + 80.0


def nozzle_for(item, name, D):
    """(nps, class, length) of the nozzle at a port: the size of the line that ends there, no wider than half the shell; the size that
    suits the shell, at most 2 in, where an instrument tube ends."""
    nps, cls, _ = nozzle_set(item, D)
    line = k.line_nps(item, name)
    if (item.get("size") or {}).get("nozzle_nps"):
        pass
    elif line:
        nps = max((n for n in k.std.NPS_ORDER if n <= line and k.std.PIPE[n][0] <= 0.5 * D), default=nps)
    elif (item.get("ports") or {}).get(name):
        nps = min(nps, 2)
    f = k.std.flange(nps, cls)
    return f["nps"], cls, f["neck"] + 80.0


def floor_gap(item, D, least=330.0):
    """Height of the underside of the shell over the floor: every nozzle that points down, with the pipe that turns below it."""
    down = [n for n in item.get("ports") or {} if n.startswith("bottom") or n == "shell-out"]
    gaps = [L + k.under(item, nps, cls, least, n) for n in down for nps, cls, L in [nozzle_for(item, n, D)]]
    nps, cls, L = nozzle_set(item, D)
    return max(gaps) if gaps else L + k.under(item, nps, cls, least)


def make_nozzle(base, d, nps, cls, length, material):
    n = nozzle(base, d, nps, length, cls, embed=max(60.0, 1.3 * k.std.PIPE[nps][0]))
    return n


def stub(base, d, length=60.0, od=12.7):
    """Tube stub for vessels too small to carry flanges."""
    d = Vector(*d).normalized()
    p0 = Vector(*base)
    neck = cyl(od / 2, length + 30, p0 - d * 30, d)
    bore = cyl(od / 2 - 1.2, length + 31, p0 - d * 30, d)
    face = p0 + d * length
    return {"neck": neck, "bore": bore, "flange": None, "od": od, "port": p((face.X, face.Y, face.Z), (d.X, d.Y, d.Z), od)}


def apply_nozzles(asm, outer, inner, nozzles, shell_role_, flange_role_, extra_cut=()):
    """Fuses the nozzle necks into the outer body, hollows it and bores the nozzles."""
    body = union(outer, *[n["neck"] for n in nozzles.values()]) if nozzles else outer
    if inner is not None:
        body = body - inner
    for n in nozzles.values():
        body = body - n["bore"]
    for c in extra_cut:
        body = body - c
    asm.add(shell_role_, body)
    for name, n in nozzles.items():
        if n["flange"] is not None:
            asm.add(flange_role_, n["flange"])
        asm.port(name, n["port"])


# ---------------------------------------------------------------- vertical vessels, columns, reactors, tanks

def vertical(item, flavor):
    s = item.get("size") or {}
    D = float(size_of(item, "D_mm", 1000))
    H = float(size_of(item, "H_mm", 2 * D))
    R = D / 2
    material = s.get("material", "SS304")
    t = float(s.get("wall_mm") or max(3.0, min(30.0, 0.008 * D)))
    if flavor == "tank":
        t = max(t, 5.0)
    small = D < 260
    role = shell_role(material)
    frole = flange_role(material)
    asm = Asm()
    agit = bool(s.get("agitator", flavor in ("jacketed", "reactor") and D >= 400))  # no room for a drive on a smaller head
    default = {"tank": ["top", "bottom", "left@0.2", "right@0.8"], "jacketed": ["top", "bottom", "jacket-in", "jacket-out"]}.get(
        flavor, ["top", "bottom", "left@0.3", "right@0.7"])
    names = wanted(item, default)

    b = D / 4  # 2:1 ellipsoidal head, outer depth
    support = s.get("support") or ("skirt" if flavor == "column" else "legs")
    from_bottom = max(floor_gap(item, D), 350.0)
    nozzles = {}

    if flavor == "tank":
        # Flat bottom on a plinth ring, cone roof (1:6 slope), shell nozzles near the base, wall of the shell stepped by none.
        hb = floor_gap(item, D, 300.0)
        zt = hb + H
        roof_h = R / 6.0
        outer = lathe([(0, hb), (R, hb), (R, zt), (0, zt + roof_h)])
        inner = lathe([(0, hb + t), (R - t, hb + t), (R - t, zt - 0.0), (0, zt + roof_h - t * 1.2)])

        def roof_z(x):
            return zt + roof_h * (1 - abs(x) / R)
        z_shell = lambda tt: zt - tt * H  # noqa: E731
        top_base = lambda x, y=0.0: (x, y, roof_z(math.hypot(x, y)))  # noqa: E731
        bot_base = lambda x: (x, 0, hb)  # noqa: E731
        z_floor_top, z_floor_bot = zt + roof_h, hb
    else:
        hs = b + from_bottom
        z0 = hs  # bottom tangent line
        zt = z0 + H
        outer = k.capsule(R, H, b, b, z0)
        inner = k.capsule(R - t, H, b - t * 0.5, b - t * 0.5, z0)
        z_shell = lambda tt: zt - tt * H  # noqa: E731
        top_base = lambda x, y=0.0: (x, y, zt + k.head_z(R, b, math.hypot(x, y)))  # noqa: E731
        bot_base = lambda x: (x, 0, z0 - k.head_z(R, b, abs(x)))  # noqa: E731

    for name in names:
        base, tt = split_port(name)
        if name in ("top", "top-left", "top-right") or (base == "top" and tt is not None):
            x = {"top": 0.0, "top-left": -0.5 * R, "top-right": 0.5 * R}.get(name, (tt - 0.5) * D if tt is not None else 0)
            y = 0.0
            if name == "top" and agit:
                y = 0.55 * R
            if name != "top" and agit and abs(x) < 1:
                y = 0.55 * R
            at = top_base(x, y)
            d = Z
        elif name in ("bottom", "bottom-left", "bottom-right") or (base == "bottom" and tt is not None):
            x = {"bottom": 0.0, "bottom-left": -0.5 * R, "bottom-right": 0.5 * R}.get(name, (tt - 0.5) * D if tt is not None else 0)
            at = bot_base(x)
            d = (0, 0, -1)
        elif base in ("left", "right") and tt is not None:
            at = (-R if base == "left" else R, 0, z_shell(tt))
            d = (-1, 0, 0) if base == "left" else (1, 0, 0)
        elif name == "jacket-in" or name == "jacket-out":
            continue  # built with the jacket below
        else:
            raise ValueError(f"vessel: no port {name!r}")
        nozzles[name] = stub(at, d) if small else make_nozzle(at, d, *nozzle_for(item, name, D), material)

    # manway on the front of vessels that a person could enter
    extra_cut = []
    if D >= 800 and flavor != "tank":
        zm = z_shell(0.3)
        mw_ro, mw_len = 250.0, 260.0
        neck = cyl(mw_ro, mw_len + 60, (0, -R + 30, zm), (0, -1, 0))
        outer = outer.fuse(neck)
        extra_cut.append(cyl(mw_ro - 12, mw_len + 80, (0, -R + 80, zm), (0, -1, 0)))
        cover = cyl(mw_ro + 55, 38, (0, -R - mw_len + 30, zm), (0, -1, 0))
        asm.add(frole, cover)
        for a in range(12):
            ang = 2 * math.pi * a / 12
            asm.add("steel", cyl(9, 54, (math.cos(ang) * (mw_ro + 28), -R - mw_len + 12, zm + math.sin(ang) * (mw_ro + 28)), (0, -1, 0)))
    if flavor == "tank":
        zm = zt + roof_h * 0.45
        rm = max(100.0, min(300.0, 0.55 * R - 160.0, 0.45 * R - 50.0))  # clear of a nozzle at the centre and of the roof's edge
        neck = cyl(rm, 300, (0, 0.55 * R, zm - 80))
        outer = outer.fuse(neck)
        extra_cut.append(cyl(rm - 15, 460, (0, 0.55 * R, zm - 40)))
        asm.add(frole, cyl(rm + 50, 36, (0, 0.55 * R, zm + 220)))
        # wind girder ring below the roof edge
        asm.add(role, tube(R + 70, R - 1, 40, (0, 0, zt - 220)))

    apply_nozzles(asm, outer, inner, nozzles, role, frole, extra_cut)

    # --- supports
    if flavor == "tank":
        ring = tube(R, R - 8, hb, (0, 0, 0))
        openings = [bx(-R - 5, R + 5, -230, 230, 60, hb - 60).rotate(Axis.Z, a) for a in (0, 90)]
        ring = ring - openings[0] - openings[1]
        asm.add("paint-dark", ring, cyl(R + 20, 12, (0, 0, 0)) - cyl(R - 40, 14, (0, 0, -1)))
    elif support == "skirt":
        sk = hs
        ts = max(6.0, t * 1.2)
        skirt = tube(R, R - ts, sk, (0, 0, 0))
        opening = bx(-190, 190, -R - 20, -R + ts + 20, 40, 520)
        skirt = skirt - opening
        base_ring = cyl(R + 70, 24, (0, 0, 0)) - cyl(R - ts - 30, 26, (0, 0, -1))
        asm.add("paint-dark", skirt, base_ring)
        for a in range(8):  # anchor bolt chairs
            ang = 2 * math.pi * a / 8
            c = cyl(14, 70, (math.cos(ang) * (R + 40), math.sin(ang) * (R + 40), 24), Z)
            asm.add("steel", c)
    else:
        dl = max(21.3, min(168.3, 0.1 * D))
        # The bottom nozzle and the pipe that leaves it run between the legs (the legs stand on the diagonals, the pipe along X or Y):
        # keep 25 mm between a leg and a pipe of up to 1" (17 mm radius). A vessel too small for that stands on legs outside the shell,
        # each carried by an arm on the straight shell.
        rr = R - dl * 0.55
        rr_need = math.sqrt(2) * (25.0 + dl / 2 + 17.0)
        for name, n in nozzles.items():  # and clear of the flange on every nozzle under the vessel
            if n["flange"] is not None and n["port"].dir[2] < -0.5:
                x, reach = abs(n["port"].at[0]), n["flange"].bounding_box().size.X / 2 + dl / 2 + 10.0
                while math.hypot(rr_need / math.sqrt(2) - x, rr_need / math.sqrt(2)) < reach:
                    rr_need += 5.0
        outboard = rr < rr_need
        if outboard:
            rr = rr_need
        top = hs + 24.0 if outboard else hs  # the arms sit on the straight shell, above the head's tangent line
        for ang in (45, 135, 225, 315):
            ca, sa = math.cos(math.radians(ang)), math.sin(math.radians(ang))
            leg = tube(dl / 2, dl / 2 - 3.5, top - 1, (rr * ca, rr * sa, 12))
            plate = cyl(dl * 0.9, 12, (rr * ca, rr * sa, 0))
            cap = cyl(dl / 2, 10, (rr * ca, rr * sa, top - 11))
            asm.add("paint-dark", leg, plate, cap)
            if outboard:
                arm = bx(R - 2.0, rr, -dl * 0.3, dl * 0.3, hs, top).rotate(Axis.Z, ang)
                asm.add("paint-dark", arm)

    # --- jacket and agitator
    if flavor in ("jacketed", "reactor"):
        gap, tj = max(30.0, 0.04 * D), max(4.0, t * 0.7)
        j0, j1 = z0 + 0.05 * H, z0 + 0.85 * H
        Rj = R + gap + tj
        jb = cyl(Rj, j1 - j0, (0, 0, j0))
        jn = {}
        if "jacket-in" in names:
            jn["jacket-in"] = make_nozzle((Rj, 0, j0 + 0.12 * (j1 - j0)), (1, 0, 0), *nozzle_for(item, "jacket-in", D), material)
        if "jacket-out" in names:
            jn["jacket-out"] = make_nozzle((-Rj, 0, j1 - 0.12 * (j1 - j0)), (-1, 0, 0), *nozzle_for(item, "jacket-out", D), material)
        cavity = cyl(Rj - tj, (j1 - j0) - 2 * tj, (0, 0, j0 + tj)) - cyl(R - 0.5, (j1 - j0) + 2, (0, 0, j0 - 1))
        jbody = union(jb, *[n["neck"] for n in jn.values()]) - cyl(R - 0.5, (j1 - j0) + 2, (0, 0, j0 - 1)) if jn else jb - cyl(R - 0.5, (j1 - j0) + 2, (0, 0, j0 - 1))
        jbody = jbody - cavity
        for n in jn.values():
            jbody = jbody - n["bore"]
        asm.add(role, jbody)
        for name, n in jn.items():
            asm.add(frole, n["flange"])
            asm.port(name, n["port"])
    if agit:
        zc = zt + b  # head apex
        pr = min(max(110.0, 0.30 * R), 0.53 * R)  # the pad, 1.5 x as wide, stays on the head of a small vessel
        ped_h = 0.6 * R + 80
        # mounting pad whose underside follows the head down from its apex
        ro, ri = pr * 1.5, max(pr * 1.5 - 55, pr)
        asm.add("steel", lathe([(ri, zt + k.head_z(R, b, ri) - 4), (ro, zt + k.head_z(R, b, ro) - 4), (ro, zc + 36), (ri, zc + 36)]))
        asm.add("paint-dark", tube(pr, pr - 8, ped_h, (0, 0, zc + 36)),
                cyl(pr * 1.5, 30, (0, 0, zc + 36)) - cyl(pr, 32, (0, 0, zc + 35)))
        zg = zc + 36 + ped_h
        asm.add("paint-orange", cyl(pr * 1.15, pr * 1.2, (0, 0, zg)), cyl(pr * 0.9, pr * 0.5, (0, 0, zg + pr * 1.2)))
        zm_ = zg + pr * 1.7
        asm.add("paint-teal", cyl(pr * 0.75, pr * 2.2, (0, 0, zm_)), cyl(pr * 0.55, pr * 0.5, (0, 0, zm_ + pr * 2.2)),
                cbox(pr * 0.6, 0, zm_ + pr * 0.7, pr * 0.7, pr * 0.8, pr * 0.8))
        asm.add("steel", cyl(pr * 0.12, pr * 0.9, (0, 0, zm_ + pr * 2.7)))

    return asm.build(item.get("tag", flavor), flavor=flavor, D_mm=D, H_mm=H, wall_mm=t, material=material)


@part("vessel.vertical")
def vessel_vertical(item):
    return vertical(item, "vertical")


@part("vessel.column")
def vessel_column(item):
    return vertical(item, "column")


@part("vessel.jacketed")
def vessel_jacketed(item):
    return vertical(item, "jacketed")


@part("vessel.reactor")
def vessel_reactor(item):
    return vertical(item, "reactor")


@part("vessel.tank")
def vessel_tank(item):
    return vertical(item, "tank")


# ---------------------------------------------------------------- horizontal drum

@part("vessel.horizontal")
def vessel_horizontal(item):
    s = item.get("size") or {}
    if s.get("L_mm") and s.get("D_mm"):
        D, Ls = float(s["D_mm"]), float(s["L_mm"])
    else:
        d0, h0 = float(size_of(item, "D_mm", 1000)), float(size_of(item, "H_mm", 3000))
        vol = math.pi / 4 * d0 * d0 * h0
        D = (4 * vol / (math.pi * 3)) ** (1 / 3)
        Ls = 3 * D
    D = round(D)
    Ls = round(Ls)
    R = D / 2
    material = s.get("material", "SS304")
    t = float(s.get("wall_mm") or max(3.0, min(30.0, 0.008 * D)))
    role, frole = shell_role(material), flange_role(material)
    b = D / 4
    hs = floor_gap(item, D)
    zc = hs + R
    names = wanted(item, ["left", "right", "top@0.5", "bottom@0.5"])
    asm = Asm()
    # axis along X: build vertical capsule then lay it down
    outer = k.capsule(R, Ls, b, b, 0).rotate(Axis.Y, 90).moved(k.Location((-Ls / 2, 0, 0)))
    inner = k.capsule(R - t, Ls, b - t * 0.5, b - t * 0.5, 0).rotate(Axis.Y, 90).moved(k.Location((-Ls / 2, 0, 0)))
    # capsule rotated about Y by 90: its +Z becomes +X, so the straight part now spans x in [0, Ls] shifted to -Ls/2
    outer = outer.moved(k.Location((0, 0, zc)))
    inner = inner.moved(k.Location((0, 0, zc)))
    nozzles = {}
    for name in names:
        base, tt = split_port(name)
        if name == "left":
            at, d = (-Ls / 2 - b, 0, zc), (-1, 0, 0)
        elif name == "right":
            at, d = (Ls / 2 + b, 0, zc), (1, 0, 0)
        elif base in ("top", "bottom"):
            xx = -Ls / 2 + (0.5 if tt is None else tt) * Ls
            at = (xx, 0, zc + (R if base == "top" else -R))
            d = Z if base == "top" else (0, 0, -1)
        else:
            raise ValueError(f"vessel.horizontal: no port {name!r}")
        nozzles[name] = stub(at, d) if D < 260 else make_nozzle(at, d, *nozzle_for(item, name, D), material)
    apply_nozzles(asm, outer, inner, nozzles, role, frole)
    # saddles
    sw = max(120.0, 0.07 * D)
    for sx in (-Ls / 2 + 0.2 * Ls, Ls / 2 - 0.2 * Ls):
        sad = bx(sx - sw / 2, sx + sw / 2, -0.866 * R, 0.866 * R, 0, zc - 0.5 * R)
        sad = sad - cyl(R + 0.0, sw + 2, (sx - sw / 2 - 1, 0, zc), X)
        pad = bx(sx - sw / 2 - 40, sx + sw / 2 + 40, -0.866 * R - 40, 0.866 * R + 40, 0, 16)
        asm.add("paint-dark", sad, pad)
        for y in (-0.62 * R, 0, 0.62 * R):
            asm.add("paint-dark", bx(sx - 6, sx + 6, y - 5, y + 5, 16, zc - R * 0.8))
    return asm.build(item.get("tag", "drum"), flavor="horizontal", D_mm=D, L_mm=Ls, wall_mm=t, material=material)
