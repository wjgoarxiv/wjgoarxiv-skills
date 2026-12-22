"""Checks the lab parts library: builds every `lab.` kind, and for each one that the shape is valid (BRepCheck, whole and
per solid), that every port lies on a face (< 0.5 mm) with a unit direction that points out of the material, and that
the STEP written for it reads back valid with the same volume. Also checks the tube-run bend radius refusal for every tube
size, and the kind map. Writes one STEP per part, one glTF grid (parts scaled to fit a cell, so a 12 mm fitting and a 2.35 m
hood can share a contact sheet) and its manifest.

Usage: python check_lab.py <out-dir> [--only lab.a,lab.b] [--no-grid]
Prints one JSON line {kinds, failures, ...}; exit 0 when every check passes, 5 when one fails.
"""
import json
import math
import sys
import time
from pathlib import Path

PARTS = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(PARTS), str(PARTS / "jobs")]

from build123d import Compound, Location, Matrix, Vector, export_gltf, export_step, import_step  # noqa: E402
from nanocct.BRepCheck import BRepCheck_Analyzer  # noqa: E402

import lab  # noqa: E402,F401  (registers every lab maker)
from common import REGISTRY  # noqa: E402
from lab import kind_map  # noqa: E402
from lab.kit import MATERIALS, TUBE  # noqa: E402

PORT_TOL = 0.5  # mm, a port point may sit this far from a face
CELL = 700.0  # mm, the grid cell a part is scaled to fit
GAP = 900.0


def valid(shape):
    return bool(BRepCheck_Analyzer(shape.wrapped).IsValid())


def port_checks(part):
    out = []
    solids = part.shape.solids()
    faces = [f for f in part.shape.faces()]
    for name, p in part.ports.items():
        pt = Vector(*p.at)
        d = min(f.distance_to(pt) for f in faces)
        n = math.sqrt(sum(c * c for c in p.dir))
        probe = Vector(*(p.at[i] + p.dir[i] * 0.2 for i in range(3)))
        inside = any(s.is_inside(probe) for s in solids)
        problems = []
        if d > PORT_TOL:
            problems.append(f"{d:.2f} mm from a face")
        if abs(n - 1) > 1e-6:
            problems.append("direction is not a unit vector")
        if inside:
            problems.append("direction points into the material")
        out.append((name, d, problems))
    return out


def check_kind(kind, out):
    fails, info = [], {}
    t0 = time.time()
    try:
        part = REGISTRY[kind]({})
    except Exception as e:  # noqa: BLE001 - a maker that raises is a failure of that kind, not of the run
        return None, [f"{kind}: maker raised {type(e).__name__}: {e}"], {}
    shape = part.shape
    if not valid(shape):
        fails.append(f"{kind}: BRepCheck says the shape is invalid")
    bad = [c.label for c in shape.children if not valid(c)] if hasattr(shape, "children") else []
    if bad:
        fails.append(f"{kind}: invalid solids {bad[:4]}")
    if shape.volume <= 0 or not shape.solids():
        fails.append(f"{kind}: no volume")
    bb = shape.bounding_box()
    size = [round(bb.size.X, 1), round(bb.size.Y, 1), round(bb.size.Z, 1)]
    if not part.ports:
        fails.append(f"{kind}: no ports")
    worst = 0.0
    for name, d, problems in port_checks(part):
        worst = max(worst, d)
        for pr in problems:
            fails.append(f"{kind}: port {name}: {pr}")
    unknown = sorted({m for m in part.meta.get("materials", {}).values() if m not in MATERIALS})
    if unknown:
        fails.append(f"{kind}: unknown material keys {unknown}")
    step = out / f"{kind}.step"
    try:
        export_step(shape, step)
        back = import_step(str(step))
        if not valid(back) or abs(back.volume - shape.volume) > 1e-4 * shape.volume:
            fails.append(f"{kind}: STEP does not read back with the same volume")
    except Exception as e:  # noqa: BLE001
        fails.append(f"{kind}: STEP failed: {type(e).__name__}: {e}")
    info = {"bbox_mm": size, "solids": len(shape.solids()), "ports": len(part.ports), "port_worst_mm": round(worst, 4),
            "volume_mm3": round(shape.volume, 1), "seconds": round(time.time() - t0, 2)}
    return part, fails, info


def check_tube_refusal():
    fails, refused = [], {}
    maker = REGISTRY["lab.tube-run"]
    for key, (od, wall, bend) in TUBE.items():
        try:
            maker({"tube": key, "radius": bend - 0.1})
            fails.append(f"tube-run: {key} in tube accepted a bend radius below {bend} mm")
        except ValueError as e:
            msg = str(e)
            refused[str(key)] = msg
            if f"{bend}" not in msg or "minimum bend radius" not in msg:
                fails.append(f"tube-run: the refusal for {key} in does not name the minimum {bend} mm: {msg}")
        try:
            part = maker({"tube": key, "radius": bend})
            if not valid(part.shape):
                fails.append(f"tube-run: {key} in tube at the minimum radius is invalid")
        except Exception as e:  # noqa: BLE001
            fails.append(f"tube-run: {key} in tube at exactly the minimum radius {bend} mm raised {e}")
    return fails, refused


def check_terminals():
    """Every place a bulkhead post may stand, forced one after another by blocking the ones before it, gives one connected stand."""
    from check_parts import flush_solids, loose_solids
    from lab.terminals import terminus
    fails = []
    for t in ((1, 0, 0), (0, -1, 0), (0, 0, 1)):
        for n in range(15 if t[2] == 0 else 8):
            left = [n]

            def taken(box):
                if box[2] == 0 and left[0] > 0:  # the foot is asked for last but one: block this place there
                    left[0] -= 1
                    return "test"
                return None
            shape, info = terminus("T", 0.25, (0, 0, 1000), t, taken)
            solids = [s for s in shape.solids()]
            for what, found in (("loose", loose_solids(solids)), ("flush", flush_solids(solids))):
                if found:
                    fails.append(f"terminal {t}, {info['why']}: {what} {[f[1] for f in found]}")
    return fails


def check_kind_map():
    fails = []
    for kind, lab_kind in kind_map.KIND_MAP.items():
        if lab_kind is not None and lab_kind not in REGISTRY:
            fails.append(f"kind_map: {kind} maps to {lab_kind}, which is not registered")
    for lab_kind, table in kind_map.PORT_MAP.items():
        if lab_kind not in REGISTRY:
            fails.append(f"kind_map: PORT_MAP names {lab_kind}, which is not registered")
            continue
        ports = REGISTRY[lab_kind]({}).ports
        for sch, mine in table.items():
            if mine not in ports:
                fails.append(f"kind_map: {lab_kind} has no port {mine} (mapped from {sch})")
    return fails


def check_example_kinds():
    """Every kind drawn in the lab example plants maps to a registered lab kind or is listed as unmapped on purpose."""
    fails, mapped, unmapped = [], {}, {}
    for example in ("hydrate-view-cell", "gas-mixing-manifold"):
        plant = json.loads((PARTS.parent / "examples" / example / "plant.json").read_text())
        for group in ("equipment", "inline", "instruments", "terminals"):
            for e in plant.get(group, []):
                lab_kind = kind_map.lab_kind(e["kind"], {"name": e.get("name"), "tag": e.get("tag"), "text": e.get("text"), "info": e.get("info")})
                if lab_kind is not None:
                    mapped[e["kind"]] = lab_kind
                    if lab_kind not in REGISTRY:
                        fails.append(f"{example}: {e['id']} ({e['kind']}) maps to unregistered {lab_kind}")
                elif e["kind"] not in kind_map.UNMAPPED:
                    fails.append(f"{example}: {e['id']} ({e['kind']}) has no lab kind and is not listed in UNMAPPED")
                else:
                    unmapped[e["kind"]] = kind_map.UNMAPPED[e["kind"]]
        for line in plant.get("lines", []):
            if line["kind"] not in kind_map.UNMAPPED:
                fails.append(f"{example}: line kind {line['kind']} is not in UNMAPPED")
    return fails, mapped, unmapped


def grid(parts, out):
    cols = 6
    nodes, manifest = [], []
    for i, (kind, part) in enumerate(sorted(parts.items())):
        bb = part.shape.bounding_box()
        f = min(CELL / max(bb.size.X, bb.size.Y, bb.size.Z), 40.0)
        cx, cy = (i % cols) * (CELL + GAP), -(i // cols) * (CELL + GAP)
        dx, dy, dz = cx - f * (bb.min.X + bb.max.X) / 2, cy - f * (bb.min.Y + bb.max.Y) / 2, -f * bb.min.Z
        kids = []
        for c in part.shape.children:
            # transform_shape scales the located geometry as a whole; Shape.scale leaves a child's Location unscaled
            s = c.transform_shape(Matrix([[f, 0, 0, 0], [0, f, 0, 0], [0, 0, f, 0], [0, 0, 0, 1]])).moved(Location((dx, dy, dz)))
            s.label, s.color = c.label, c.color
            kids.append(s)
        comp = Compound(children=kids, label=kind)
        nodes.append(comp)
        manifest.append({"kind": kind, "scale": round(f, 4), "centre_mm": [cx, cy], "top_mm": round(f * bb.size.Z, 1),
                         "parts": part.meta.get("materials", {})})
    root = Compound(children=nodes, label="lab-grid")
    export_gltf(root, out / "lab-grid.glb", binary=True, linear_deflection=0.25, angular_deflection=0.12)
    (out / "lab-grid.manifest.json").write_text(json.dumps({"cell_mm": CELL, "gap_mm": GAP, "cols": cols, "items": manifest,
                                                            "materials": {k: {"rgba": v[0], "metallic": v[1], "roughness": v[2], "transmission": v[3]} for k, v in MATERIALS.items()}}, indent=1))


def main(argv):
    if not argv or argv[0].startswith("--"):
        print(json.dumps({"kinds": [], "failures": ["usage: check_lab.py <out-dir> [--only a,b] [--no-grid]"]}))
        return 2
    out = Path(argv[0])
    out.mkdir(parents=True, exist_ok=True)
    if "--plant-fault" in argv:
        # A planted fault for the test: a "part" that is a bare face, enclosing no volume, and a port far off its surface.
        from build123d import Box
        from common import Part, Port
        REGISTRY["lab.fault"] = lambda item=None: Part(Compound(Box(10, 10, 10).faces()[1:]), {"x": Port((50, 0, 0), (1, 0, 0))})
    only = argv[argv.index("--only") + 1].split(",") if "--only" in argv else None
    kinds = sorted(k for k in REGISTRY if k.startswith("lab.") and (only is None or k in only))
    failures, built, details = [], {}, {}
    for kind in kinds:
        part, fails, info = check_kind(kind, out)
        failures += fails
        details[kind] = info
        if part is not None:
            built[kind] = part
    refusal_fails, refused = check_tube_refusal()
    failures += refusal_fails
    failures += check_terminals()
    failures += check_kind_map()
    example_fails, mapped, unmapped = check_example_kinds()
    failures += example_fails
    if "--no-grid" not in argv and built and not failures:
        grid(built, out)
    result = {"kinds": kinds, "failures": failures, "details": details, "tube_refusals": refused,
              "tube_table": {str(k): {"od": v[0], "wall": v[1], "minBend": v[2]} for k, v in TUBE.items()},
              "example_kinds_mapped": mapped, "example_kinds_unmapped": unmapped, "grid": str(out / "lab-grid.glb") if (out / "lab-grid.glb").exists() else None}
    print(json.dumps(result))
    return 5 if failures else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
