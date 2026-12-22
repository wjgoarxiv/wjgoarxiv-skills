"""Proof that no two parts that are not connected touch: a bounding-box prefilter, then the OCCT boolean common volume of
the solids whose boxes overlap. Two parts that are connected by a port (a pipe and the flange or fitting it ends on, a
valve and the pipe on either side, a nozzle and the flange mated to it, a support and the pipe it carries) are skipped;
everything else must have a common volume of 0 (anything under VOLUME_TOL mm3 is rounding in the kernel)."""
VOLUME_TOL = 0.5
BOX_TOL = 0.01


def solid_boxes(shape):
    out = []
    for s in shape.solids():
        b = s.bounding_box()
        out.append((s, (b.min.X, b.min.Y, b.min.Z, b.max.X, b.max.Y, b.max.Z)))
    return out


def overlap(a, b, tol=BOX_TOL):
    return a[0] < b[3] - tol and a[3] > b[0] + tol and a[1] < b[4] - tol and a[4] > b[1] + tol and a[2] < b[5] - tol and a[5] > b[2] + tol


def check(parts, connected):
    """parts: [(id, shape)]; connected(a_id, b_id) -> bool. Returns (clashes, stats)."""
    boxes = {pid: solid_boxes(shape) for pid, shape in parts}
    whole = {}
    for pid, bs in boxes.items():
        whole[pid] = (min(b[1][0] for b in bs), min(b[1][1] for b in bs), min(b[1][2] for b in bs), max(b[1][3] for b in bs), max(b[1][4] for b in bs), max(b[1][5] for b in bs))
    ids = [pid for pid, _ in parts]
    clashes, pairs, booleans, failed = [], 0, 0, []
    for i in range(len(ids)):
        for j in range(i + 1, len(ids)):
            a, b = ids[i], ids[j]
            if not overlap(whole[a], whole[b]) or connected(a, b):
                continue
            pairs += 1
            vol, hit = 0.0, []
            for sa, ba in boxes[a]:
                for sb, bb in boxes[b]:
                    if not overlap(ba, bb):
                        continue
                    booleans += 1
                    try:
                        r = sa.intersect(sb)
                        v = 0.0 if r is None else sum(x.volume for x in r.solids()) if hasattr(r, "solids") else sum(x.volume for x in r)
                    except Exception as e:  # noqa: BLE001 - a boolean that fails is reported, not skipped
                        failed.append({"a": a, "b": b, "why": f"{type(e).__name__}: {e}"})
                        continue
                    if v > VOLUME_TOL:
                        vol += v
                        hit.append((sa.label, sb.label))
            if vol > VOLUME_TOL:
                clashes.append({"a": a, "b": b, "volume_mm3": round(vol, 2), "solids": [list(h) for h in hit[:4]]})
    return clashes, {"parts": len(ids), "box_overlaps": pairs, "booleans": booleans, "boolean_failures": failed}
