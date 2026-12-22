"""Shared by the check and export jobs: read an assembly folder back from its STEP (the product tree with names and colours),
find each part and each line in it, and write a STEP (AP242) with the tree and colours. Not a job itself.

An assembly folder holds assembly.json (what assemble.py wrote: parts, pieces, lines, joins, solids) and assembly.step.
The STEP's top level is one compound per part (named by tag, or by id when the item has none), one per piping line (named
`<id> <line number>`) and the skid frame (`skid-frame`); a line's compound holds one compound per piece (`L4.fl37`).
"""
import json
from pathlib import Path

PIPE_TYPES = ("pipe", "tube", "elbow", "tee", "flange", "reducer", "support")


def read_assembly(folder):
    return json.loads((Path(folder) / "assembly.json").read_text())


def bbox_of(shape):
    b = shape.bounding_box()
    return [round(v, 2) for v in (b.min.X, b.min.Y, b.min.Z, b.max.X, b.max.Y, b.max.Z)]


def iter_solids(shape):
    """The solids of an imported tree as the tree holds them, with their labels and colours (`shape.solids()` returns fresh
    objects that have neither)."""
    kids = list(shape.children)
    if not kids:
        return [shape] if type(shape).__name__ == "Solid" else []
    return [s for k in kids for s in iter_solids(k)]


def world_solids(shape):
    """The labelled solids of an imported tree, each carrying the whole chain of locations above it, so it stands where the
    tree puts it once it is taken out of the tree. The STEP reader keeps a part's placement on the part's compound and leaves
    its solids in the part's own frame; a solid regrouped without it would sit at the origin. Needs the tree intact (call it
    before the solids are put into a new compound)."""
    return [s.located(s.global_location) for s in iter_solids(shape)]


def part_label(p):
    """The name assemble.py gives a part in the STEP."""
    return "skid-frame" if p["id"] == "frame" else (p.get("tag") or p["id"])


def line_label(lid, ln):
    return f"{lid} {ln['number']}" if ln.get("number") else lid


def locate(a, root):
    """Sorts the top-level children of an imported assembly into parts and lines.
    Returns (parts, lines, unknown): parts id -> shape, lines id -> shape, unknown -> [label] that match neither."""
    by_label = {part_label(p): p["id"] for p in a["parts"]}
    by_id = {p["id"] for p in a["parts"]}
    line_ids = sorted(a["lines"], key=len, reverse=True)
    parts, lines, unknown = {}, {}, []
    for ch in root.children:
        lab = ch.label
        lid = next((l for l in line_ids if lab == l or lab.startswith(l + " ")), None)
        if lab in by_label:
            parts[by_label[lab]] = ch
        elif lab in by_id:
            parts[lab] = ch
        elif lid:
            lines[lid] = ch
        else:
            unknown.append(lab)
    return parts, lines, unknown


def leaves_for_clash(a, parts, lines):
    """[(id, shape)] the way assemble.py checked clashes: every part, every piece of every line, the frame."""
    out = list(parts.items())
    for lid, comp in lines.items():
        out += [(c.label, c) for c in comp.children]
    return out


def write_step_ap242(shape, path):
    """STEP AP242 with the product tree (labels) and colours: build123d's exporter, with the schema set before the transfer."""
    from build123d import Unit
    from build123d.exporters3d import _create_xde
    from nanocct.IFSelect import IFSelect_ReturnStatus
    from nanocct.ShapeFix import ShapeFix_ShapeTolerance
    from nanocct.Interface import Interface_Static
    from nanocct.STEPCAFControl import STEPCAFControl_Controller, STEPCAFControl_Writer
    from nanocct.STEPControl import STEPControl_Controller, STEPControl_StepModelType
    from nanocct.XSControl import XSControl_WorkSession
    # Solids read from assembly.step and written again (the export does that) come back invalid or with a wrong volume at the
    # tolerance the reader gave them; one micron on every sub-shape lets the second write-read cycle repeat the first exactly.
    ShapeFix_ShapeTolerance().LimitTolerance(shape.wrapped, 1e-3)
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
