"""Builds every registered process part at a representative size and proves it: each solid is valid (BRepCheck), every
port lies on the part (within 0.5 mm of its surface, or on a planar end face whose bore is filled, i.e. the mating
face of a flange or tube end) with an outward unit direction that leaves the solid, and an inline item's a and b ports
are exactly its face-to-face apart along X. Writes one STEP (AP242) per part and one glTF of all parts in a grid.

Usage: python check_parts.py <out-dir> [--sized sized.json ...] [--no-gltf]
  --sized   also builds every equipment, inline, instrument and terminal item of a sized plant graph (size.mjs output)
            with its own port names and sizes, checks it and writes nothing for it.
Prints one JSON line {kinds, failures[], ...}; exit 0 when every check passes, 5 when one fails.
Makers register by folder import: `process` here, and `lab` when that folder exists.
"""
import importlib
import json
import math
import os
import sys
import time
from pathlib import Path

PARTS = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PARTS))

from build123d import Compound, Face, GeomType, Location, Vector, Vertex, export_gltf  # noqa: E402
from nanocct.BRepCheck import BRepCheck_Analyzer  # noqa: E402
from nanocct.IFSelect import IFSelect_RetDone  # noqa: E402
from nanocct.Interface import Interface_Static  # noqa: E402
from nanocct.STEPControl import STEPControl_AsIs, STEPControl_Controller, STEPControl_Writer  # noqa: E402

import common  # noqa: E402
import standards as std  # noqa: E402
from route import items as itemlib  # noqa: E402


def load_makers():
    loaded = []
    for pkg in ("process", "lab"):
        if (PARTS / pkg / "__init__.py").exists():
            importlib.import_module(pkg)
            loaded.append(pkg)
    return loaded


# ------------------------------------------------------------------ representative items

VALVE_BODY = {"needle": "globe", "plug": "ball", "diaphragm": "globe", "threeway": "ball", "angle": "globe",
              "regulator": "globe", "backpressure": "globe", "safety": "globe"}


def inline_item(kind, nps=2.0, tag=None, tube=False):
    """A sized inline item the way size.mjs gives it: class 150 flange and a face-to-face (B16.10 for valves, three pipe
    diameters but at least 120 mm otherwise); a tube-size item has no flange and 60 mm."""
    od = std.PIPE[nps][0]
    if tube:
        return {"kind": kind, "tag": tag, "size": {"face_to_face_mm": 60}}
    fl = std.FLANGE[150][nps]
    head, _, rest = kind.partition(".")
    typ = rest.split(".")[0]
    typ = VALVE_BODY.get(typ, typ)
    if head == "valve" and typ in std.VALVE_FTF:
        ftf = std.face_to_face(typ, nps)
    else:
        ftf = round(max(3 * od, 120))
    return {"kind": kind, "tag": tag, "size": {"flange": dict(fl), "face_to_face_mm": ftf}}


def eq(kind, tag, ports=None, **size):
    item = {"kind": kind, "tag": tag, "size": size}
    if ports:
        item["ports"] = {n: {} for n in ports}
    return item


VESSEL_PORTS = ["top", "bottom", "top-left", "top-right", "bottom-left", "bottom-right", "left@0.3", "right@0.7"]
UNIT_PORTS = {"supply": {"at": [36, 6], "dir": [1, 0]}, "return": {"at": [36, 16], "dir": [1, 0]}, "in": {"at": [0, 8], "dir": [-1, 0]},
              "tt-in": {"at": [10, 22], "dir": [0, 1]}, "setpoint": {"at": [18, 0], "dir": [0, -1]}}

EQUIPMENT = [
    ("vertical vessels", [
        eq("vessel.vertical", "V-101", VESSEL_PORTS, D_mm=1000, H_mm=2000, material="CS", wall_mm=8),
        eq("vessel.column", "C-101", VESSEL_PORTS, D_mm=1000, H_mm=5000, material="SS316"),
        eq("vessel.jacketed", "R-101", ["top", "bottom", "top-left", "top-right", "jacket-in", "jacket-out"], D_mm=800, H_mm=1200, material="SS316"),
        eq("vessel.reactor", "R-102", ["top", "bottom", "jacket-in", "jacket-out"], D_mm=900, H_mm=1400, material="CS"),
        eq("vessel.tank", "TK-101", ["top", "top-left", "top-right", "bottom", "bottom@0.3", "right@0.1", "left@0.8"], D_mm=1600, H_mm=1800, material="HDPE"),
        eq("vessel.horizontal", "D-101", ["left", "right", "top@0.5", "bottom@0.15"], D_mm=2500, H_mm=1600, material="CS"),
        eq("gas.cylinder", "GC-101", ["outlet"], D_mm=230, H_mm=1500, material="CS"),
    ]),
    ("heat transfer", [
        eq("exchanger.shelltube", "E-101", ["tube-in", "tube-out", "shell-in", "shell-out"], D_mm=324, L_mm=2440),
        eq("exchanger.general", "E-102", ["tube-in", "tube-out", "shell-in", "shell-out"], D_mm=324, L_mm=2440),
        eq("exchanger.floating", "E-103", ["tube-in", "tube-out", "shell-in", "shell-out"], D_mm=500, L_mm=3000),
        eq("exchanger.utube", "E-104", ["tube-in", "tube-out", "shell-in", "shell-out"], D_mm=400, L_mm=2800),
        eq("exchanger.plate", "E-105", ["hot-in", "hot-out", "cold-in", "cold-out"], L_mm=600, W_mm=300, H_mm=900),
        eq("exchanger.aircooler", "E-106", ["in", "out"], L_mm=3000, W_mm=1600, H_mm=1500),
    ]),
    ("rotating", [
        eq("pump.centrifugal", "P-101", ["suction", "discharge", "signal"], L_mm=900, W_mm=400, H_mm=450),
        eq("pump.positive", "P-102", ["suction", "discharge", "signal"], L_mm=700, W_mm=400, H_mm=500),
        eq("pump.metering", "P-103", ["suction", "discharge", "signal"], L_mm=300, W_mm=200, H_mm=260),
        eq("compressor.reciprocating", "K-101", ["inlet", "outlet", "drive"], L_mm=1400, W_mm=800, H_mm=900),
        eq("compressor.centrifugal", "K-102", ["inlet", "outlet", "drive"], L_mm=1500, W_mm=700, H_mm=800),
        eq("drive.motor", "M-101", ["shaft", "left", "right", "bottom"], L_mm=600, W_mm=600, H_mm=1200),
    ]),
    ("package units", [
        {"kind": "package.unit", "tag": "CH-101", "size": {"L_mm": 900, "W_mm": 700, "H_mm": 1100}, "box": [0, 0, 36, 22], "ports": UNIT_PORTS},
    ]),
]

VALVE_TYPES = ["gate", "globe", "ball", "butterfly", "check", "needle", "plug", "diaphragm", "threeway", "angle"]
ACTUATORS = ["hand", "diaphragm", "piston", "motor", "solenoid"]
SHOWN_ACTUATED = ["gate", "globe", "ball", "butterfly"]


def inline_groups():
    valves = [inline_item(f"valve.{t}", tag=f"V-{t}") for t in VALVE_TYPES]
    act = [inline_item(f"valve.{t}.{a}", tag=f"{t}.{a}") for t in SHOWN_ACTUATED for a in ACTUATORS if a != "hand"]
    other = [inline_item(k, tag=k) for k in ["valve.regulator", "valve.backpressure", "valve.safety", "relief.rupture", "line.filter", "line.reducer",
                                              "line.reducer-eccentric", "line.flange", "line.sightglass", "line.blind", "line.blind-open"]]
    flow = [inline_item(f"flow.{t}", tag=f"flow.{t}") for t in ["orifice", "venturi", "magnetic", "coriolis", "vortex", "turbine", "ultrasonic", "thermal", "rotameter", "mfc"]]
    return [("valves", valves), ("actuated valves", act), ("line items", other), ("flow", flow)]


INSTRUMENTS = [(f"instrument.{k}", tag) for k, tag in [("discrete-field", "PT-101"), ("discrete-field", "TT-101"), ("discrete-field", "PI-101"),
                                                       ("discrete-field", "LT-101"), ("discrete-field", "FT-101"), ("shared-main", "PIC-101"),
                                                       ("discrete-aux", "TIC-102"), ("plc-main", "PLC-101")]]
TERMINALS = ["terminal.vent", "terminal.drain", "terminal.sample", "terminal.offpage", "terminal.utility"]

# robustness cases: built and checked, never put in the grid or written
def extra_cases():
    cases = []
    for nps in (0.5, 1.0, 4.0):
        for k in ["valve.gate", "valve.globe", "valve.ball", "valve.check", "valve.needle", "valve.diaphragm.piston", "valve.threeway", "valve.angle",
                  "valve.regulator", "valve.safety", "relief.rupture", "flow.orifice", "flow.coriolis", "flow.rotameter", "line.filter", "line.reducer",
                  "line.reducer-eccentric", "line.flange", "line.sightglass", "line.blind"]:
            cases.append((f"{k}@nps{nps}", inline_item(k, nps)))
    for k in ["valve.gate", "valve.globe", "valve.ball", "valve.needle", "valve.check", "valve.diaphragm", "valve.threeway", "valve.angle", "valve.butterfly",
              "valve.regulator", "valve.safety", "flow.mfc", "flow.rotameter", "flow.coriolis", "line.filter", "relief.rupture", "line.sightglass"]:
        cases.append((f"{k}@tube", inline_item(k, tube=True)))
    for t in ("gate", "globe", "ball", "butterfly", "check", "needle", "plug", "diaphragm", "threeway", "angle"):
        for a in (["hand"] if t == "check" else ACTUATORS):
            cases.append((f"valve.{t}.{a}", inline_item(f"valve.{t}.{a}")))
    cases.append(("vessel.vertical@tiny", eq("vessel.vertical", "V-9", ["top", "bottom", "left@0.5"], D_mm=100, H_mm=260, material="SS316")))
    cases.append(("vessel.vertical@default", {"kind": "vessel.vertical", "tag": "V-8"}))
    cases.append(("vessel.tank@default", {"kind": "vessel.tank", "tag": "TK-8"}))
    cases.append(("vessel.horizontal@default", {"kind": "vessel.horizontal", "tag": "D-8"}))
    cases.append(("pump.metering@small", eq("pump.metering", "P-9", ["suction", "discharge"], L_mm=300, W_mm=200, H_mm=260)))
    cases.append(("vessel.vertical@class300", eq("vessel.vertical", "V-7", VESSEL_PORTS, D_mm=1200, H_mm=2400, material="CS", design_pressure_barg=40)))
    return cases


# ------------------------------------------------------------------ checks

def valid(shape):
    return bool(BRepCheck_Analyzer(shape.wrapped).IsValid())


def on_capped_face(shape, at, d):
    """True when `at` lies in the plane of a planar face of the shape whose outward normal is `d` and inside that face's
    outer wire (so the bore of a flange or tube end counts as part of the mating face)."""
    v = Vector(*at)
    dv = Vector(*d)
    for f in shape.faces():
        if f.geom_type.name != "PLANE":
            continue
        n = f.normal_at()
        if n.dot(dv) < 0.999:
            continue
        if abs((v - f.center()).dot(n)) > 0.05:
            continue
        try:
            if Face(f.outer_wire()).distance_to(Vertex(*at)) < 0.01:
                return True
        except Exception:
            continue
    return False


def check_port(shape, solids, name, port, kind):
    out = []
    d = Vector(*port.dir)
    if abs(d.length - 1) > 1e-6:
        out.append(f"port {name}: direction is not a unit vector {tuple(port.dir)}")
        return out
    dist = shape.distance_to(Vertex(*port.at))
    if dist >= 0.5 and not on_capped_face(shape, port.at, port.dir):
        out.append(f"port {name}: {dist:.2f} mm from the surface and on no end face")
    probe = Vector(*port.at) + d * 1.0
    if any(s.is_inside(probe) for s in solids):
        out.append(f"port {name}: direction {tuple(round(v, 3) for v in port.dir)} points into the part")
    return out


LOOSE_MM = 0.5  # solids further apart than this do not touch


def loose_solids(solids):
    """Groups of solids that touch nothing else in the part, as [([labels], gap in mm to the nearest other solid)]. A part is one
    thing: an actuator that stands clear of its valve is a modelling fault even though every solid is valid."""
    boxes = [s.bounding_box() for s in solids]

    def near(i, j):
        a, b = boxes[i], boxes[j]
        return all(getattr(a.min, c) <= getattr(b.max, c) + LOOSE_MM and getattr(b.min, c) <= getattr(a.max, c) + LOOSE_MM for c in "XYZ")

    group = list(range(len(solids)))

    def root(i):
        while group[i] != i:
            i = group[i]
        return i

    for i in range(len(solids)):
        for j in range(i):
            if root(i) != root(j) and near(i, j) and solids[i].distance_to(solids[j]) <= LOOSE_MM:
                group[root(i)] = root(j)
    members = {}
    for i in range(len(solids)):
        members.setdefault(root(i), []).append(i)
    main = max(members.values(), key=lambda m: sum(solids[i].volume for i in m))
    return [([solids[i].label for i in m], min(solids[i].distance_to(solids[j]) for i in m for j in range(len(solids)) if j not in m), m)
            for m in members.values() if m is not main]


FLUSH_MM2 = 75.0  # a smaller patch of shared surface does not show


def flush_solids(solids):
    """Pairs of solids that fill the same space right up to one shared, visible surface, as [(label, label, mm2)]. A renderer cannot
    tell which of the two is in front there, so the patch comes out black or in the wrong material; in CAD the two interfere."""
    def box(s):
        b = s.bounding_box()
        return (b.min.X, b.min.Y, b.min.Z, b.max.X, b.max.Y, b.max.Z)

    def meet(a, b, tol=0.01):
        return all(a[i] < b[i + 3] + tol and a[i + 3] > b[i] - tol for i in range(3))

    def surfaces(s):
        planes, cyls = [], []
        for f in s.faces():
            if f.geom_type == GeomType.PLANE:
                n = f.normal_at()
                planes.append((n, n.dot(f.center()), f, box(f)))
            elif f.geom_type == GeomType.CYLINDER:
                ax, at = f.axis_of_rotation, f.position_at(0.5, 0.5)
                q = at - ax.position
                cyls.append((ax, f.radius, f.normal_at(at).dot(q - ax.direction * q.dot(ax.direction)) > 0, f, box(f)))
        return planes, cyls

    boxes = [box(s) for s in solids]
    surf = [None] * len(solids)

    def seen(face, sign, i, j, other=None):
        """Share of the face, sampled on a 7 x 7 grid, that no third solid covers."""
        n = clear = 0
        for a in range(49):
            pt = face.position_at((a % 7 + 0.5) / 7, (a // 7 + 0.5) / 7)
            if not face.is_inside(pt, 1e-3) or (other is not None and other.distance_to(pt) > 0.05):
                continue
            n += 1
            out = pt + face.normal_at(pt) * (sign * 0.3)
            xyz = (out.X, out.Y, out.Z)
            clear += not any(m not in (i, j) and all(boxes[m][c] <= xyz[c] <= boxes[m][c + 3] for c in range(3)) and solids[m].is_inside(out, 1e-4) for m in range(len(solids)))
        return clear / n if n else 0.0

    found = []
    for i in range(len(solids)):
        for j in range(i + 1, len(solids)):
            if not meet(boxes[i], boxes[j]):
                continue
            for q in (i, j):
                surf[q] = surf[q] or surfaces(solids[q])
            most = 0.0
            for n, d, f, bf in surf[i][0]:
                for m, e, g, bg in surf[j][0]:
                    if abs(d - e) < 0.02 and n.dot(m) > 0.99999 and meet(bf, bg):
                        for r in f.intersect(g) or []:
                            if (getattr(r, "area", 0) or 0) > FLUSH_MM2:
                                most = max(most, r.area * seen(r, 1 if r.normal_at().dot(n) > 0 else -1, i, j))
            for ax, r0, out0, f, bf in surf[i][1]:
                for bx_, r1, out1, g, bg in surf[j][1]:
                    if out0 != out1 or abs(r0 - r1) > 0.02 or abs(ax.direction.dot(bx_.direction)) < 0.99999 or not meet(bf, bg):
                        continue
                    v = bx_.position - ax.position
                    if (v - ax.direction * v.dot(ax.direction)).length > 0.02:
                        continue
                    a, b = ([(ed.position_at(0) - ax.position).dot(ax.direction) for ed in h.edges()] for h in (f, g))
                    length = min(max(a), max(b)) - max(min(a), min(b))
                    if length > 0.5:
                        small, big = (f, g) if f.area < g.area else (g, f)
                        most = max(most, length * r0 * seen(small, 1, i, j, big))
            if most > FLUSH_MM2:
                found.append((solids[i].label, solids[j].label, most))
    return found


def check_item(kind, item, part, is_inline):
    fails = []
    shape = part.shape
    solids = shape.solids()
    if not solids:
        return ["no solids"]
    if not valid(shape):
        fails.append("BRepCheck: the shape is not valid")
    for i, s in enumerate(solids):
        if not valid(s):
            fails.append(f"BRepCheck: solid {i} ({s.label}) is not valid")
        if s.volume <= 0:
            fails.append(f"solid {i} ({s.label}) has volume {s.volume:.1f}")
    for labels, gap, _ in loose_solids(itemlib.leaves(shape)):
        fails.append(f"loose: {len(labels)} solid(s) ({', '.join(sorted(set(labels)))}) stand {gap:.1f} mm clear of the rest of the part")
    for one, two, area in flush_solids(itemlib.leaves(shape)):
        fails.append(f"flush: {one} and {two} overlap up to one shared visible surface of {area:.0f} mm2")
    if not part.ports:
        fails.append("no ports")
    for name, port in part.ports.items():
        fails += check_port(shape, solids, name, port, kind)
    want = set((item.get("ports") or {}).keys())
    if want and not want <= set(part.ports):
        fails.append(f"ports not built: {sorted(want - set(part.ports))}")
    if kind == "vessel.vertical" and "bottom" in part.ports:
        # the bottom nozzle's pipe runs along X or Y between the legs: a leg keeps 25 mm from a pipe of up to 1" (17 mm radius)
        bp = part.ports["bottom"].at
        for s in solids:
            bb = s.bounding_box()
            if s.label == "paint-dark" and bb.min.Z < 15 and bb.max.Z > 100:
                dx = min(abs(bb.min.X - bp[0]), abs(bb.max.X - bp[0])) if not bb.min.X <= bp[0] <= bb.max.X else 0.0
                dy = min(abs(bb.min.Y - bp[1]), abs(bb.max.Y - bp[1])) if not bb.min.Y <= bp[1] <= bb.max.Y else 0.0
                if min(dx, dy) < 17 + 25 - 1e-6:
                    fails.append(f"a leg stands {min(dx, dy) - 17:.1f} mm from the bottom nozzle's pipe (25 mm needed)")
    if is_inline and "a" in part.ports and "b" in part.ports:
        ftf = item["size"]["face_to_face_mm"]
        a, b = part.ports["a"].at, part.ports["b"].at
        if abs((b[0] - a[0]) - ftf) > 1e-6:
            fails.append(f"a and b are {b[0] - a[0]:.4f} apart along X, face-to-face is {ftf}")
        ecc = "eccentric" in kind
        if not ecc and (abs(a[1] - b[1]) > 1e-6 or abs(a[2] - b[2]) > 1e-6 or abs(a[1]) > 1e-6 or abs(a[2]) > 1e-6):
            fails.append(f"a {a} and b {b} are not on the pipe axis")
        if part.ports["a"].dir != (-1.0, 0.0, 0.0) or part.ports["b"].dir != (1.0, 0.0, 0.0):
            fails.append("a must face -X and b +X")
    return fails


def build(kind, item, label, is_inline):
    t0 = time.time()
    maker = common.maker_for(kind)
    if maker is None:
        return None, [f"no maker for {kind}"], 0.0
    try:
        part = maker(item)
    except Exception as e:  # noqa: BLE001
        import traceback
        return None, [f"maker raised {type(e).__name__}: {e} ({traceback.extract_tb(e.__traceback__)[-1].name}:{traceback.extract_tb(e.__traceback__)[-1].lineno})"], time.time() - t0
    return part, check_item(kind, item, part, is_inline), time.time() - t0


# ------------------------------------------------------------------ output

def write_step(shape, path):
    STEPControl_Controller.Init_s()
    Interface_Static.SetCVal_s("write.step.schema", "AP242DIS")
    Interface_Static.SetCVal_s("write.step.unit", "MM")
    w = STEPControl_Writer()
    sys.stdout.flush()
    saved, null = os.dup(1), os.open(os.devnull, os.O_WRONLY)
    os.dup2(null, 1)  # the STEP writer prints its transfer statistics from C++
    try:
        w.Transfer(shape.wrapped, STEPControl_AsIs)
        return w.Write(str(path)) == IFSelect_RetDone
    finally:
        os.dup2(saved, 1)
        os.close(saved)
        os.close(null)


def footprint(shape):
    bb = shape.bounding_box()
    return bb


def shelf_layout(cells, max_w, gap):
    """cells: [(label, bbox)] -> {label: (dx, dy)} that puts each part's bbox centre on its shelf slot and its lowest
    point on z = 0, in rows no wider than max_w. Returns also the row extents."""
    pos, x, y, row_h = {}, 0.0, 0.0, 0.0
    extent_x = 0.0
    for label, bb in cells:
        w, d = bb.size.X, bb.size.Y
        if x > 0 and x + w > max_w:
            x, y, row_h = 0.0, y - (row_h + gap), 0.0
        cx = x + w / 2
        pos[label] = (cx - (bb.min.X + bb.max.X) / 2, y - d / 2 - (bb.min.Y + bb.max.Y) / 2 + 0.0, -bb.min.Z)
        x += w + gap
        row_h = max(row_h, d)
        extent_x = max(extent_x, x - gap)
    return pos, extent_x, y - row_h


def main(argv):
    out = Path(argv[0])
    out.mkdir(parents=True, exist_ok=True)
    sized = []
    if "--sized" in argv:
        i = argv.index("--sized") + 1
        while i < len(argv) and not argv[i].startswith("--"):
            sized.append(argv[i])
            i += 1
    loaded = load_makers()
    failures, built = [], []
    seconds, covered = {}, set()

    def run(kind, item, label, group=None, is_inline=False):
        part, fails, secs = build(kind, item, label, is_inline)
        seconds[label] = round(secs, 3)
        if part is not None:
            covered.add(kind)
        for f in fails:
            failures.append({"kind": kind, "case": label, "why": f})
        if part is not None and group is not None:
            built.append((group, kind, label, part, is_inline))
        return part

    for group, items in EQUIPMENT:
        for it in items:
            run(it["kind"], it, it["kind"], group)
    for group, items in inline_groups():
        for it in items:
            run(it["kind"], it, it["kind"], group, True)
    for kind, tag in INSTRUMENTS:
        run(kind, {"kind": kind, "tag": tag}, f"{kind}:{tag}", "instruments")
    for kind in TERMINALS:
        run(kind, {"kind": kind, "tag": None, "size": {}}, kind, "terminals")
    for label, it in extra_cases():
        run(it["kind"], it, label, None, it["kind"].split(".")[0] in ("valve", "line", "flow", "relief"))
    # any registered kind the catalogue does not know (for example a lab maker) gets a default item
    for kind in sorted(common.REGISTRY):
        if not kind.endswith(".") and kind not in covered:
            run(kind, {"kind": kind, "tag": kind, "size": {}}, f"{kind}@default", "other")
    for path in sized:
        g = json.loads(Path(path).read_text())
        stem = Path(path).stem
        for sect in ("equipment", "inline", "instruments", "terminals"):
            for it in g.get(sect, []):
                kind = it["kind"]
                if kind.split(".")[0] in ("logic",):
                    continue
                run(kind, it, f"{stem}:{it.get('tag') or it['id']} {kind}", None, sect == "inline")

    # --- one STEP each, one glTF of the grid
    steps = {}
    step_failed = []
    for group, kind, label, part, inl in built:
        f = out / f"{label.replace(':', '_').replace(' ', '_')}.step"
        if write_step(part.shape, f):
            steps[label] = f.name
        else:
            step_failed.append(label)
            failures.append({"kind": kind, "case": label, "why": "STEP write failed"})
    layout = {"groups": []}
    gltf_name = None
    if "--no-gltf" not in argv:
        placed, y0 = [], 0.0
        for gname in dict.fromkeys(b[0] for b in built):
            members = [b for b in built if b[0] == gname]
            small = gname in ("valves", "actuated valves", "line items", "flow", "instruments", "terminals")
            cells = [(b[2], b[3].shape.bounding_box()) for b in members]
            pos, wx, ymin = shelf_layout(cells, 5200.0 if small else 26000.0, 160.0 if small else 1500.0)
            gl = {"name": gname, "items": [], "bounds": [0, y0 + ymin, wx, y0]}
            for b in members:
                dx, dy, dz = pos[b[2]]
                moved = Compound(children=[c.moved(Location((dx, dy + y0, dz))) for c in b[3].shape.children], label=b[2])
                placed.append(moved)
                bb = moved.bounding_box()
                gl["items"].append({"label": b[2], "kind": b[1], "min": [bb.min.X, bb.min.Y, bb.min.Z], "max": [bb.max.X, bb.max.Y, bb.max.Z]})
            layout["groups"].append(gl)
            y0 += ymin - 1200.0
        gltf_name = "parts.glb"
        export_gltf(Compound(children=placed, label="parts"), str(out / gltf_name), binary=True, linear_deflection=0.25, angular_deflection=0.15)
        (out / "layout.json").write_text(json.dumps(layout, indent=1))

    kinds = sorted(covered)
    report = {"kinds": kinds, "cases": len(seconds), "makers": loaded, "failures": failures, "steps": len(steps), "gltf": gltf_name,
              "slowest": sorted(seconds.items(), key=lambda kv: -kv[1])[:3]}
    print(json.dumps(report))
    return 5 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
