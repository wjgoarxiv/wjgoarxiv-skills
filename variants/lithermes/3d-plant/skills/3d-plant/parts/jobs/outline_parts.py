"""The parts of a built plant as flat line drawings for the P&ID they came from (scripts/outlines.mjs runs this).

  outline_parts.py <assembly dir> <plant.json> <out dir> [--top TAG,TAG] [--only TAG,TAG]

Every piece of equipment, inline item and instrument is seen square on in its own frame, as it stands before the layout turns
it: from the front (x to the right, z up) or, for the tags after --top, from above (x to the right, y up). Hidden lines are
removed on the exact shape, so what is written is the part's true orthographic projection. A clear wall (glass, sapphire, clear
water) hides nothing: it is drawn as its own outline over what stands behind it.

Writes outlines.json, schema lit.part-outlines.v1: per part `view`, `mm` [w, h], `silhouette` (closed rings), `outer` and
`inner` (polylines: the edges on the silhouette and the ones inside it), all in real mm from the top left with y down; `ports`
{name: [x, y]} and, for inline items and instruments, `axis` (the point on the line) as fractions of `mm`; `role` and `kind`.
A part whose hidden lines cannot be worked out in a minute is written as its silhouette alone and named under `plain`.
Prints one JSON line. Exit codes: 0 ok, 2 an unknown tag, 3 a job error, 5 a part has no outline at all.
"""
import json
import math
import multiprocessing
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import cadio  # noqa: E402

SCHEMA = "lit.part-outlines.v1"
CLEAR = {"glass", "sapphire", "water-clear"}
ROLES = ("equipment", "inline", "instrument")
GRID = 1400          # cells along the longer side of the silhouette's grid
AT_ONCE = 4          # parts projected at the same time
PART_SECONDS = 60    # a part that takes longer gets its silhouette only


def port_points(assembly, graph):
    """{part id: {port name: point}}: the end of each line that ends on a port of that part, the end nearer to the part's box."""
    boxes = {p["id"]: p["box"] for p in assembly["parts"]}
    out = {}

    def gap(point, box):
        return sum(max(box[i] - point[i], 0, point[i] - box[i + 3]) ** 2 for i in range(3))
    for g in graph.get("lines", []):
        run = assembly["lines"].get(g["id"])
        if not run or len(run["points"]) < 2:
            continue
        for end in ("from", "to"):
            ref, name = (g.get(end) or {}).get("ref"), (g.get(end) or {}).get("port")
            if ref in boxes and name:
                out.setdefault(ref, {})[name] = min((run["points"][0], run["points"][-1]), key=lambda q: gap(q, boxes[ref]))
    return out


def simplify(points, tol):
    """Douglas-Peucker: the fewest of these points that stay within `tol` of all of them."""
    keep, stack = {0, len(points) - 1}, [(0, len(points) - 1)]
    while stack:
        i, j = stack.pop()
        (ax, ay), (bx, by) = points[i], points[j]
        length = math.hypot(bx - ax, by - ay)
        far, at = tol, None
        for k in range(i + 1, j):
            px, py = points[k]
            d = abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / length if length > 1e-9 else math.hypot(px - ax, py - ay)
            if d > far:
                far, at = d, k
        if at is not None:
            keep.add(at)
            stack += [(i, at), (at, j)]
    return [points[k] for k in sorted(keep)]


def fill(triangles, cell, shape):
    """The grid cells whose centre lies in one of the projected triangles, plus the cells of their corners."""
    import numpy as np
    on = np.zeros(shape, bool)
    for tri in triangles:
        t = [(x / cell, y / cell) for x, y in tri]
        x0, x1 = max(0, int(min(p[0] for p in t))), min(shape[1] - 1, int(max(p[0] for p in t)))
        y0, y1 = max(0, int(min(p[1] for p in t))), min(shape[0] - 1, int(max(p[1] for p in t)))
        for x, y in t:
            on[min(shape[0] - 1, max(0, int(y))), min(shape[1] - 1, max(0, int(x)))] = True
        area = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])
        if abs(area) < 1e-9:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        inside = np.ones(gx.shape, bool)
        for a, b in ((0, 1), (1, 2), (2, 0)):
            side = (t[b][0] - t[a][0]) * (gy - t[a][1]) - (t[b][1] - t[a][1]) * (gx - t[a][0])
            inside &= side * (1 if area > 0 else -1) >= -1e-9
        on[y0:y1 + 1, x0:x1 + 1] |= inside
    return on


def rings(on, cell):
    """The closed borders of the filled cells, in mm."""
    import numpy as np
    pad = np.pad(on, 1)
    step = {}
    for (dy, dx), (a, b) in {(-1, 0): ((0, 0), (0, 1)), (0, 1): ((0, 1), (1, 1)), (1, 0): ((1, 1), (1, 0)), (0, -1): ((1, 0), (0, 0))}.items():
        ys, xs = np.nonzero(pad & ~np.roll(pad, (-dy, -dx), (0, 1)))
        for y, x in zip(ys.tolist(), xs.tolist()):
            step.setdefault((y + a[0], x + a[1]), []).append((y + b[0], x + b[1]))
    out = []
    while step:
        start = at = next(iter(step))
        ring = [start]
        while True:
            nexts = step[at]
            to = nexts.pop()
            if not nexts:
                del step[at]
            at = to
            if at == start:
                break
            ring.append(at)
        if len(ring) > 12:
            pts = [((x - 1) * cell, (y - 1) * cell) for y, x in ring]
            half = len(pts) // 2
            out.append(simplify(pts[:half + 1], cell) + simplify(pts[half:] + pts[:1], cell)[1:-1])
    return out


def project(shape, here, view, plain):
    """One part's outline and the function that places a point on it. `here` is the part's place in plan.json; `plain` leaves the
    hidden-line run out."""
    import numpy as np
    from build123d import Compound, GeomType
    from scipy.ndimage import distance_transform_edt
    solids = cadio.world_solids(shape)
    clear = [s for s in solids if (s.label or "").split("#")[-1] in CLEAR]
    solid = [s for s in solids if (s.label or "").split("#")[-1] not in CLEAR]
    box = Compound(children=solids).bounding_box()
    c, size = box.center(), box.diagonal
    t = math.radians(here.get("rotZ") or 0)
    cos, sin = math.cos(t), math.sin(t)

    def flat(q):
        across = q[0] * cos + q[1] * sin
        return (across, -q[0] * sin + q[1] * cos) if view == "top" else (across, q[2])
    eye, up = ((c.X, c.Y, c.Z + 1e5), (-sin, cos, 0)) if view == "top" else ((c.X + sin * 1e5, c.Y - cos * 1e5, c.Z), (0, 0, 1))

    triangles = []
    for s in solids:
        points, faces = s.tessellate(size / 1500, 0.2)
        points = [flat((q.X, q.Y, q.Z)) for q in points]
        triangles += [[points[i] for i in f] for f in faces]
    xs, ys = [p[0] for f in triangles for p in f], [p[1] for f in triangles for p in f]
    x0, y1, w, h = min(xs), max(ys), max(xs) - min(xs), max(ys) - min(ys)

    def down(q):
        return (q[0] - x0, y1 - q[1])
    cell = max(w, h) / GRID
    on = fill([[down(p) for p in f] for f in triangles], cell, (math.ceil(h / cell) + 1, math.ceil(w / cell) + 1))
    border = rings(on, cell)
    near = distance_transform_edt(np.pad(on, 1))   # cells to the nearest empty one

    def on_border(a, b):
        x, y = (a[0] + b[0]) / 2 / cell, (a[1] + b[1]) / 2 / cell
        return near[min(near.shape[0] - 1, max(0, int(y) + 1)), min(near.shape[1] - 1, max(0, int(x) + 1))] <= 2.5

    outer, inner = [r + r[:1] for r in border] if plain else [], []
    mid = flat((c.X, c.Y, c.Z))
    for look in [] if plain else ([Compound(children=solid)] if solid else []) + clear:
        for e in look.drawing_view(eye, up, look_at=c)[0]:
            n = max(2 if e.geom_type == GeomType.LINE else 25, min(4000, math.ceil(e.length / (3 * cell)) + 1))
            pts = [down((q.X + mid[0], q.Y + mid[1])) for q in e.positions([i / (n - 1) for i in range(n)])]
            run, kind = [pts[0]], on_border(pts[0], pts[1])
            for a, b in zip(pts, pts[1:]):
                if on_border(a, b) != kind:
                    (outer if kind else inner).append(run)
                    run, kind = [a], not kind
                run.append(b)
            (outer if kind else inner).append(run)

    def tidy(lines):
        return [[[round(x, 2), round(y, 2)] for x, y in simplify(p, size / 4000)] for p in lines]

    def at(q):
        x, y = down(flat(q))
        return [round(x / w, 4), round(y / h, 4)]
    return {"mm": [round(w, 2), round(h, 2)], "silhouette": tidy(border), "outer": tidy(outer), "inner": tidy(inner)}, at


def one(part, shape, here, view, ports, plain, file):
    """Runs in its own process: writes the finished entry to `file`."""
    entry, at = project(shape, here, view, plain)
    entry |= {"view": view, "ports": {n: at(p) for n, p in ports.items()}, "role": part["role"], "kind": part["kind"]}
    if part["role"] != "equipment":
        entry["axis"] = at(here["at"])
    file.write_text(json.dumps(entry))


def main(argv):
    from build123d import import_step

    def opt(k):
        return set(argv[argv.index(k) + 1].split(",")) if k in argv else set()
    src, plant, out = Path(argv[0]), Path(argv[1]), Path(argv[2])
    top, only = opt("--top"), opt("--only")
    a = cadio.read_assembly(src)
    graph = json.loads(plant.read_text())
    place = {p["id"]: p for p in json.loads((src / "plan.json").read_text())["parts"]}
    wanted = [p for p in a["parts"] if p["role"] in ROLES]
    unknown = sorted((top | only) - {p["id"] for p in wanted})
    if unknown:
        print(json.dumps({"error": f"no equipment, inline item or instrument named {', '.join(unknown)}"}))
        return 2
    shapes, _, _ = cadio.locate(a, import_step(str(src / a.get("step", "assembly.step"))))
    ports = port_points(a, graph)
    wanted = [p for p in wanted if not only or p["id"] in only]
    ctx = multiprocessing.get_context("fork")   # every part's process shares the shapes read above
    done, plain, missing, queue, running, started = {}, [], [], list(wanted), {}, 0
    with tempfile.TemporaryDirectory() as tmp:
        while queue or running:
            while queue and len(running) < AT_ONCE:
                p = queue.pop(0)
                pid, file = p["id"], Path(tmp) / f"{started}.json"
                started += 1
                job = ctx.Process(target=one, args=(p, shapes[pid], place.get(pid, {"at": [0, 0, 0]}), "top" if pid in top else "front", ports.get(pid, {}), pid in plain, file))
                job.start()
                running[pid] = (p, job, file, time.time())
            for pid, (p, job, file, since) in list(running.items()):
                if job.is_alive() and time.time() - since < PART_SECONDS:
                    continue
                if job.is_alive():
                    job.kill()
                job.join()
                if job.exitcode == 0:
                    done[pid] = json.loads(file.read_text())
                elif pid in plain:
                    missing.append(pid)
                else:
                    plain.append(pid)
                    queue.append(p)
                del running[pid]
            time.sleep(0.05)
    out.mkdir(parents=True, exist_ok=True)
    parts = {p["id"]: done[p["id"]] for p in wanted if p["id"] in done}
    (out / "outlines.json").write_text(json.dumps({"schema": SCHEMA, "parts": parts}, separators=(",", ":")))
    print(json.dumps({"parts": len(parts), "top": sorted(top), "plain": sorted(set(plain) - set(missing)), "missing": sorted(missing)}))
    return 5 if missing else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
