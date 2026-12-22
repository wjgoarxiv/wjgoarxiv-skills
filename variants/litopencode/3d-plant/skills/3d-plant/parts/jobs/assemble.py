"""Assembles a sized plant graph into one exact B-rep: `probe` builds every part once at the origin and reports boxes and
ports (layout and routing read that), `build` places the parts, builds the pipes, fittings and supports the router planned,
proves that no two unconnected parts touch and writes the STEP (AP242), assembly.json and a glTF.

Usage:
  assemble.py probe <sized.json> <parts.json> [--lab]
  assemble.py build <sized.json> <parts.json> <layout.json> <plan.json> <out-dir> [--lab]
Prints one JSON line; exit 0 ok, 5 when a check rejects the assembly (a clash), 3 on a job error.
"""
import json
import sys
from pathlib import Path

PARTS = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PARTS))

import common  # noqa: E402,F401
from route import items as itemlib  # noqa: E402

SIGNAL = ("signal-electric", "signal-mechanical")


def ends_used(g):
    """item id -> {schematic port: size of the line on it}, for the ports a piping line (not a signal) ends on, plus the two shaft ends of a motor coupled to a compressor."""
    used = {}
    machine = {e["id"] for e in g.get("equipment", []) if e["kind"].split(".")[0] in ("compressor", "drive")}
    for l in g["lines"]:
        shaft = l.get("kind") == "signal-mechanical" and all(e.get("ref") in machine for e in (l["from"], l["to"]))
        if (l.get("kind") or "").startswith("signal") and not shaft:
            continue
        for end in (l["from"], l["to"]):
            ref = end.get("ref") or ""
            if ref.startswith("tap:"):
                continue
            used.setdefault(ref, {})
            if end.get("port"):
                used[ref].setdefault(end["port"], l.get("size") or {})
    return used


def lab_tube_key(line):
    from lab.kit import TUBE
    s = line.get("size_in")
    if s is not None and float(s) in TUBE:
        return float(s)
    if s is not None:
        return min(TUBE, key=lambda k: abs(k - float(s)))
    od = (line.get("size") or {}).get("od_mm")
    return min(TUBE, key=lambda k: abs(TUBE[k][0] - od)) if od else 0.25


def probe(g, lab):
    itemlib.load_makers()
    used = ends_used(g)
    line_of_item = {}
    for l in g["lines"]:
        for i in l.get("items") or []:
            line_of_item[i] = l
    import standards as std
    flange_len = {str(cls): {str(n): max(std.flange(n, cls)["neck"], std.flange(n, cls)["rf"] + std.flange(n, cls)["tf"] + 8) for n in std.FLANGE[cls]}
                  for cls in (150, 300)}
    out = {"lab": lab, "equipment": {}, "inline": {}, "instruments": {}, "terminals": {}, "lines": {}, "errors": [], "flange_len": flange_len}
    if lab:
        for l in g["lines"]:
            if l.get("size") and not (l.get("kind") or "").startswith("signal"):
                out["lines"][l["id"]] = {"tube": lab_tube_key(l)}
    for group, inline in (("equipment", False), ("inline", True), ("instruments", False), ("terminals", False)):
        for it in g.get(group, []):
            kind = it["kind"]
            if group == "instruments" and kind != "instrument.discrete-field":
                continue
            if kind.startswith("logic."):
                continue
            tube_key = None
            if inline and lab and it["id"] in line_of_item:
                tube_key = out["lines"].get(line_of_item[it["id"]]["id"], {}).get("tube")
            if group == "terminals" and lab:
                continue
            try:
                built = itemlib.make(it, used.get(it["id"], ()), lab, tube_key)
                out[group][it["id"]] = itemlib.describe(built, it, inline)
            except Exception as e:  # noqa: BLE001 - one bad item must not hide the others
                out["errors"].append({"id": it["id"], "kind": kind, "why": f"{type(e).__name__}: {e}"})
    return out



# ------------------------------------------------------------------------------------------------ build

def place_part(shape, at, rot):
    from build123d import Location
    return shape.moved(Location(tuple(at), (0, 0, rot)))


def write_step_ap242(shape, path):
    """STEP AP242 with the product tree (labels) and colours: build123d's exporter, with the schema set before the transfer."""
    from build123d import Unit
    from build123d.exporters3d import _create_xde
    from nanocct.IFSelect import IFSelect_ReturnStatus
    from nanocct.Interface import Interface_Static
    from nanocct.STEPCAFControl import STEPCAFControl_Controller, STEPCAFControl_Writer
    from nanocct.STEPControl import STEPControl_Controller, STEPControl_StepModelType
    from nanocct.XSControl import XSControl_WorkSession
    doc = _create_xde(shape, Unit.MM, auto_naming=True)
    writer = STEPCAFControl_Writer(XSControl_WorkSession(), False)
    writer.SetColorMode(True)
    writer.SetNameMode(True)
    STEPCAFControl_Controller.Init_s()
    STEPControl_Controller.Init_s()
    Interface_Static.SetCVal_s("write.step.schema", "AP242DIS")
    Interface_Static.SetCVal_s("write.step.unit", "MM")
    writer.Transfer(doc, STEPControl_StepModelType.STEPControl_AsIs)
    ok = writer.Write(str(path)) == IFSelect_ReturnStatus.IFSelect_RetDone
    return ok, Interface_Static.CVal_s("write.step.schema")


def bbox_of(shape):
    b = shape.bounding_box()
    return [round(v, 2) for v in (b.min.X, b.min.Y, b.min.Z, b.max.X, b.max.Y, b.max.Z)]


PIPE_TYPES = ("pipe", "tube", "elbow", "tee", "flange", "reducer", "support")


def build_piece(pc, line_material):
    from route import shapes as sh
    t = pc["type"]
    role = sh.role_of(pc.get("material") or line_material)
    if t in ("pipe", "tube"):
        return sh.piece(pc["id"], [(role, sh.pipe_run(pc["p0"], pc["p1"], pc["od"], pc["wall"]))])
    if t == "elbow":
        return sh.piece(pc["id"], [(role, sh.elbow(pc["corner"], pc["din"], pc["dout"], pc["R"], pc["od"], pc["wall"]))])
    if t == "tee":
        return sh.piece(pc["id"], [(role, sh.tee(pc["at"], pc["run"], pc["branch"], pc["c"], pc["od"], pc["wall"], pc["bod"], pc["bwall"]))])
    if t == "flange":
        return sh.piece(pc["id"], [("steel", sh.mating_flange(pc["face"], pc["dir"], pc["nps"], pc["cls"], pc["wall"]))])
    if t == "reducer":
        return sh.piece(pc["id"], [(role, sh.reducer(pc["p0"], pc["p1"], pc["od0"], pc["od1"], pc["wall0"], pc["wall1"]))])
    if t == "support" and pc.get("shell"):
        return sh.piece(pc["id"], sh.bracket(pc["at"], pc["shell"], pc["od"], pc["towerAt"], pc["towerR"]))
    if t == "support":
        return sh.piece(pc["id"], sh.support((pc["at"][0], pc["at"][1]), pc["zpipe"], pc["od"], pc["axis"], pc.get("post"), pc.get("light", False)))
    raise ValueError(f"unknown piece type {t}")


def build_lab_terminals(g, plan, lines, by_id, leaves, add, joins, fr):
    """A bulkhead plate on a post for every lab terminal a tube ends on (lab/terminals.py), so that no tube stops in mid-air.
    Returns { terminal id: where it stands }."""
    from lab import terminals as term
    bench = None
    if fr["kind"] != "skid":
        bx, by = fr["at"][0], fr["at"][1]  # the bench's own footprint (`extents` is the area the plan keeps clear)
        bench = (bx - fr["length"] / 2, by - fr["depth"] / 2, bx + fr["length"] / 2, by + fr["depth"] / 2, fr["top_z"])
    solids = []  # (owner id, box) of everything already built

    def index(pid, shape):
        for s in itemlib.leaves(shape):
            solids.append((pid, bbox_of(s)))

    for pid, shape in leaves:
        index(pid, shape)
    ids = {t["id"] for t in g.get("terminals", [])}
    out = {}
    for l in g["lines"]:
        if (l.get("kind") or "").startswith("signal") or l["id"] not in lines:
            continue
        pts = lines[l["id"]].get("points") or []
        for side, i, j in (("from", 0, 1), ("to", -1, -2)):
            ref = l[side].get("ref")
            if ref not in ids or len(pts) < 2:
                continue
            node = by_id[ref]
            P = pts[i]
            d = [P[k] - pts[j][k] for k in range(3)]
            n = sum(c * c for c in d) ** 0.5
            t = [c / n for c in d]  # the way the tube travels at its last leg, toward the terminal
            end_piece = next((pc["id"] for pc in plan["pieces"] if pc.get("line") == l["id"] and pc["type"] in ("pipe", "tube")
                              and min(sum((pc[e][k] - P[k]) ** 2 for k in range(3)) for e in ("p0", "p1")) < 4.0), None)
            top = bench[4] if bench else None

            def taken(b):
                for pid, sb in solids:
                    if pid == end_piece:
                        continue
                    if pid == "frame" and top is not None and sb[5] <= top + 0.5 and b[2] >= top - 1.0:
                        continue  # the benchtop and what lies under it: a post stands on it
                    if all(b[a] < sb[a + 3] and sb[a] < b[a + 3] for a in range(3)):
                        return pid
                return None

            shape, info = term.terminus(node.get("tag") or ref, lab_tube_key(l), P, t, taken, bench)
            tag = node.get("tag") or ref
            shape.label = tag
            add(ref, shape, tag=tag, role="terminal", kind=node["kind"], maker="lab.bulkhead-plate", line=l["id"])
            index(ref, shape)
            joins[ref] = {end_piece} if end_piece else set()
            if info["stands_on"] == "bench":
                joins[ref].add("frame")
            out[ref] = info
    return out


def build(g, parts, layout, plan, out_dir, lab):
    import time
    from build123d import Compound, export_gltf
    from process import _kit as k
    from route import clash as clashlib
    from route import shapes as sh
    t0 = time.time()
    itemlib.load_makers()
    out_dir.mkdir(parents=True, exist_ok=True)
    used = ends_used(g)
    by_id = {it["id"]: it for grp in ("equipment", "inline", "instruments", "terminals") for it in g.get(grp, [])}
    line_by_id = {l["id"]: l for l in g["lines"]}
    line_of_item = {i: l for l in g["lines"] for i in (l.get("items") or [])}
    lines = plan["lines"]

    leaves, records, joins = [], {}, {}

    def add(pid, shape, **rec):
        leaves.append((pid, shape))
        records[pid] = {"id": pid, **rec}

    fr = plan["frame"]
    if fr["kind"] == "skid":
        x0, y0, x1, y1 = fr["extents"]
        beams, deck = sh.skid_frame(x0, y0, x1, y1, fr.get("height", 150.0))
        add("frame", sh.piece("skid-frame", [("paint-dark", beams), ("steel", deck)]), role="frame", kind="skid-frame")
    else:
        bench = common.REGISTRY["lab.bench"]({"id": "bench", "kind": "lab.bench", "tag": "BENCH", "size": {"length": fr["length"], "depth": fr["depth"], "height": fr["height"]}})
        bench_shape = place_part(bench.shape, (fr["at"][0], fr["at"][1], 0), 0)
        bench_shape.label = "skid-frame"  # the name part_label() and the STEP readers expect for the frame
        add("frame", bench_shape, role="frame", kind="lab.bench")
    for pl in plan.get("plinths", []):
        b = pl["box"]
        pid = pl["id"]
        shapes = {"trestle": sh.trestle, "tie": sh.tie}.get(pl.get("style"), lambda q: [("concrete", k.bx(q[0], q[3], q[1], q[4], q[2], q[5]))])(b)
        add(pid, sh.piece(pid, shapes), role="plinth", kind=pl.get("style") or "plinth", **{"for": pl["for"]})
        joins[pid] = {pl["for"], "frame", *(q["id"] for q in plan["plinths"] if q["for"] == pl["for"])} - {pid}
    for c in plan.get("couplings", []):
        add(c["id"], sh.piece(c["id"], sh.coupling(c["at"], c["dir"], c["gap"], c["od0"], c["od1"])), role="coupling", kind="coupling")
        joins[c["id"]] = {c["machine"], c["driver"]}
        joins.setdefault(c["machine"], set()).add(c["driver"])
    for wl in plan.get("obstacles", []):
        b = wl["box"]
        add(wl["id"], sh.piece(wl["id"], [("concrete", k.bx(b[0], b[3], b[1], b[4], b[2], b[5]))]), role="wall", kind="obstacle")

    for pt in plan["parts"]:
        it = by_id[pt["id"]]
        tube_key = lab_tube_key(line_of_item[pt["id"]]) if lab and pt["id"] in line_of_item and pt["role"] == "inline" else None
        built = itemlib.make(it, used.get(pt["id"], ()), lab, tube_key)
        shape = place_part(built.part.shape, pt["at"], pt["rotZ"])
        shape.label = pt.get("tag") or pt["id"]
        add(pt["id"], shape, tag=pt.get("tag"), role=pt["role"], kind=pt["kind"], maker=built.maker, line=pt.get("line"))
        joins.setdefault(pt["id"], set()).update(pt.get("joins") or [])
        if pt["role"] == "equipment":
            joins[pt["id"]].add("frame")

    line_shapes = {}
    for pc in plan["pieces"]:
        mat = (lines.get(pc.get("line")) or {}).get("spec", {}).get("material")
        shape = build_piece(pc, mat)
        add(pc["id"], shape, line=pc.get("line"), role=pc["type"], kind=pc["type"])
        joins.setdefault(pc["id"], set()).update(pc.get("joins") or [])
        line_shapes.setdefault(pc.get("line"), []).append(shape)

    terminals = {}
    if lab:
        terminals = build_lab_terminals(g, plan, lines, by_id, leaves, add, joins, fr)

    def connected(a, b):
        return b in joins.get(a, ()) or a in joins.get(b, ())

    clashes, stats = clashlib.check(leaves, connected)

    by_leaf = dict(leaves)
    kids = [by_leaf["frame"]] + [by_leaf[r] for r, v in records.items() if v["role"] in ("plinth", "coupling", "wall")]
    kids += [by_leaf[p["id"]] for p in plan["parts"]] + [by_leaf[t] for t in terminals]
    for lid, shapes in line_shapes.items():
        num = (lines.get(lid) or {}).get("number")
        kids.append(Compound(children=shapes, label=f"{lid} {num}" if num else lid))
    asm = Compound(children=kids, label="plant")
    step_path = out_dir / "assembly.step"
    ok, schema = write_step_ap242(asm, step_path)
    gltf_path = out_dir / "assembly.glb"
    export_gltf(asm, str(gltf_path), binary=True, linear_deflection=0.4, angular_deflection=0.2)

    solids = []
    for pid, shape in leaves:
        rec = records[pid]
        owner = rec.get("tag") or rec.get("line") or pid
        for s in itemlib.leaves(shape):
            solids.append({"owner": owner, "id": pid, "part": rec["role"], "role": s.label, "box": bbox_of(s), "volume_mm3": round(s.volume, 1)})
    doc = {
        "schema": "3dscenes.assembly.v1", "units": "mm", "lab": lab, "step": step_path.name, "step_schema": schema, "gltf": gltf_path.name,
        "parts": [dict(v, box=bbox_of(by_leaf[pid])) for pid, v in records.items() if v["role"] not in PIPE_TYPES],
        "pieces": [dict(v, box=bbox_of(by_leaf[pid])) for pid, v in records.items() if v["role"] in PIPE_TYPES],
        "lines": lines, "skipped": plan.get("skipped", []), "frame": plan["frame"], "solids": solids,
        "clash": {"clashes": clashes, **stats, "tolerance_mm3": clashlib.VOLUME_TOL}, "joins": {a: sorted(v) for a, v in joins.items()},
    }
    (out_dir / "assembly.json").write_text(json.dumps(doc))
    (out_dir / "clash.json").write_text(json.dumps(doc["clash"], indent=1))
    result = {"step": str(step_path), "step_ok": ok, "step_schema": schema, "gltf": str(gltf_path), "solids": len(solids), "parts": len(plan["parts"]),
              "pieces": len(plan["pieces"]), "clashes": clashes, "clash_stats": stats, "seconds": round(time.time() - t0, 1)}
    print(json.dumps(result))
    return 5 if (clashes or stats["boolean_failures"]) else 0


def main(argv):
    if len(argv) < 3:
        print(json.dumps({"error": __doc__}))
        return 2
    cmd, lab = argv[0], "--lab" in argv
    g = json.loads(Path(argv[1]).read_text())
    if cmd == "probe":
        res = probe(g, lab)
        Path(argv[2]).write_text(json.dumps(res))
        print(json.dumps({"probed": {k: len(res[k]) for k in ("equipment", "inline", "instruments", "terminals")}, "errors": res["errors"]}))
        return 0
    if cmd == "build":
        layout = json.loads(Path(argv[3]).read_text())
        plan = json.loads(Path(argv[4]).read_text())
        parts = json.loads(Path(argv[2]).read_text())
        return build(g, parts, layout, plan, Path(argv[5]), lab)
    print(json.dumps({"error": f"unknown command {cmd}"}))
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
