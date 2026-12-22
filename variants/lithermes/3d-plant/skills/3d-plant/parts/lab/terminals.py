"""Where a lab line leaves the rig: a bulkhead plate on a post. A tube that runs off the bench to an off-page connection or a vent
ends in a through-plate bulkhead union bolted to an aluminium plate, the plate is welded to a square post, and the post stands on a
base plate on the floor (or on the benchtop when the line ends over the bench). A tube never stops in mid-air.

    shape, info = terminus("T2", 0.25, P, t, taken, bench)

`P` is where the planned tube ends, `t` the unit direction the tube travels at its last leg, `taken(box)` names what a box
touches in the model (or returns None), `bench` is (x0, y0, x1, y1, top_z) of the bench footprint or None. The shape stands in the
world frame (millimetres); `info` says where the post went. Axis-aligned runs only, which is all the lab router makes: a tube
that arrives from above (travelling down) has no plate to hang from and raises ValueError.
"""
from .kit import Asm, box, fitting_end

PLATE_W, PLATE_H, PLATE_T = 150.0, 110.0, 3.0  # mm, aluminium bulkhead plate
POST = 30.0  # square tube post, mm
FOOT = 140.0  # base plate, mm
FOOT_T = 6.0
MARGIN = 4.0  # mm kept clear of everything else in the model


def _grow(b, m):
    """`b` bigger by `m` on every side but the bottom (a foot stands on its support: contact there is the point)."""
    return [b[0] - m, b[1] - m, b[2], b[3] + m, b[4] + m, b[5] + m]


def _aabb(points):
    return [min(p[i] for p in points) for i in range(3)] + [max(p[i] for p in points) for i in range(3)]


def _on_bench(x, y, bench, pad=40.0):
    return bench is not None and bench[0] + pad <= x <= bench[2] - pad and bench[1] + pad <= y <= bench[3] - pad


def terminus(tag, tube_key, P, t, taken, bench=None):
    t = [float(c) for c in t]
    horizontal = abs(t[2]) < 0.5
    if not horizontal and t[2] < 0:
        raise ValueError(f"{tag}: the tube arrives from above; a bulkhead plate needs it to arrive level or from below")
    out = [-c for c in t]  # from the plate toward the tube
    nut_reach = fitting_end(tube_key, 12.0)[1]
    H = [P[i] + t[i] * nut_reach for i in range(3)]  # the plate's face the union is bolted to
    lat = [-t[1], t[0], 0.0]  # horizontal and across the tube (only for a level tube)
    cands, blockers = [], []
    if horizontal:
        for back in (0.0, 40.0, 90.0):
            for off in (0.0, 60.0, -60.0, 120.0, -120.0):
                C = [H[i] + t[i] * (PLATE_T + POST / 2 + back) + lat[i] * off for i in range(3)]
                plate = _aabb([[H[i] + lat[i] * s * PLATE_W / 2 + t[i] * k * PLATE_T + (z if i == 2 else 0.0) for i in range(3)]
                               for s in (-1, 1) for k in (0, 1) for z in (-PLATE_H / 2, PLATE_H / 2)])
                # a post that does not touch the plate carries it on an arm along the plate's top edge
                s, spans = (1 if off > 0 else -1), []
                if abs(off) > PLATE_W / 2 - POST / 2:
                    spans.append((PLATE_T, PLATE_T + POST, s * 40.0, off - s * POST / 2 if back == 0 else off + s * POST / 2))
                if back > 0:
                    spans.append((PLATE_T + (POST if spans else 0.0), PLATE_T + back, off - POST / 2, off + POST / 2))
                arms = [_aabb([[H[i] + t[i] * k + lat[i] * w + (z if i == 2 else 0.0) for i in range(3)] for k in (k0, k1) for w in (w0, w1) for z in (PLATE_H / 2 - POST, PLATE_H / 2)])
                        for k0, k1, w0, w1 in spans]
                cands.append((plate, arms, [C[0], C[1]], H[2] + PLATE_H / 2, f"behind the plate, {off:+.0f} mm across, {back:.0f} mm back"))
    else:
        for e in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            for gap in (0.0, 60.0):
                C = [H[0] + e[0] * (PLATE_W / 2 + POST / 2 + gap), H[1] + e[1] * (PLATE_W / 2 + POST / 2 + gap)]
                plate_pts = [[H[0] - PLATE_H / 2, H[1] - PLATE_H / 2, H[2]], [H[0] + PLATE_H / 2, H[1] + PLATE_H / 2, H[2] + PLATE_T], [C[0] - POST / 2, C[1] - POST / 2, H[2]], [C[0] + POST / 2, C[1] + POST / 2, H[2] + PLATE_T]]
                cands.append((_aabb(plate_pts), [], [C[0], C[1]], H[2], f"beside the plate, {e}, {gap:.0f} mm gap"))
    for plate, arms, xy, ztop, why in cands:
        on_bench = _on_bench(xy[0], xy[1], bench)
        zs = bench[4] if on_bench else 0.0
        if ztop - zs < 150.0:
            continue
        post = [xy[0] - POST / 2, xy[1] - POST / 2, zs + FOOT_T, xy[0] + POST / 2, xy[1] + POST / 2, ztop]
        foot = [xy[0] - FOOT / 2, xy[1] - FOOT / 2, zs, xy[0] + FOOT / 2, xy[1] + FOOT / 2, zs + FOOT_T]
        hit = next((h for h in (taken(_grow(b, MARGIN)) for b in (plate, post, foot, *arms)) if h), None)
        if hit:
            blockers.append(f"{why}: {hit}")
            continue
        a = Asm(tag)
        a.addall(fitting_end(tube_key, 12.0)[0], at=H, z=out)
        a.add("bulkhead-plate", "aluminium", box(plate[0], plate[3], plate[1], plate[4], plate[2], plate[5]))
        for b in arms:
            a.add("arm", "paint-grey", box(b[0], b[3], b[1], b[4], b[2], b[5]))
        a.add("post", "paint-grey", box(post[0], post[3], post[1], post[4], post[2], post[5]))
        a.add("base-plate", "paint-grey", box(foot[0], foot[3], foot[1], foot[4], foot[2], foot[5]))
        return a.part({}, tag=tag).shape, {"post_at": [round(xy[0], 1), round(xy[1], 1)], "stands_on": "bench" if on_bench else "floor", "why": why, "plate": [round(v, 1) for v in plate]}
    raise ValueError(f"{tag}: no clear place for a bulkhead plate and its post near ({P[0]:.0f}, {P[1]:.0f}, {P[2]:.0f}); in the way: " + "; ".join(blockers[:4]))
