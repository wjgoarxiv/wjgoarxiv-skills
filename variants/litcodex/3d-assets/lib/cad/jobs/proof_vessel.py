"""Proof job for the CAD kernel: a vertical vessel with 2:1 ellipsoidal heads and one flanged nozzle, written as STEP
and STL, read back, and checked against closed-form volumes and bounding boxes.

Usage: python proof_vessel.py <out-dir>
Prints one JSON line with the checks; exit 0 when every check passes, 5 when one fails.
"""
import json
import math
import sys
from pathlib import Path

from build123d import Axis, BuildLine, Compound, Cylinder, EllipticalCenterArc, Line, Location, Plane, export_stl, import_step, make_face, revolve
from nanocct.BRepCheck import BRepCheck_Analyzer
from nanocct.IFSelect import IFSelect_RetDone
from nanocct.Interface import Interface_Static
from nanocct.STEPControl import STEPControl_AsIs, STEPControl_Controller, STEPControl_Writer

R, L, T = 500.0, 1500.0, 8.0  # outer radius, straight shell length, wall (mm)
H = R / 2  # 2:1 ellipsoidal head depth


def body(r, h, length):
    """Solid of a cylinder with two half-ellipsoid ends, axis Z, straight part from z=0 to z=length."""
    cyl = Cylinder(r, length, align=None)
    top = revolve(_quarter_ellipse(r, h), Axis.Z)
    bottom = top.mirror(Plane.XY)
    return cyl + top.moved(Location((0, 0, length))) + bottom


def _quarter_ellipse(a, b):
    """Quarter ellipse closed to the axis, drawn in XY (x radius, y height) and turned so y becomes Z; revolved about Z
    it is a half-ellipsoid. (A BuildLine on Plane.XZ keeps local coordinates, so the turn is explicit.)"""
    with BuildLine() as ln:
        EllipticalCenterArc((0, 0), a, b, 0, arc_size=90)
        Line((0, b), (0, 0))
        Line((0, 0), (a, 0))
    return make_face(ln.edges()).rotate(Axis.X, 90)


def write_step(shape, path, schema="AP242DIS"):
    STEPControl_Controller.Init_s()  # the STEP parameters exist only after this; before it every SetCVal is refused
    Interface_Static.SetCVal_s("write.step.schema", schema)
    Interface_Static.SetCVal_s("write.step.unit", "MM")
    w = STEPControl_Writer()
    w.Transfer(shape.wrapped, STEPControl_AsIs)
    ok = w.Write(str(path)) == IFSelect_RetDone
    return ok, Interface_Static.CVal_s("write.step.schema")


def main(out):
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    outer = body(R, H, L)
    inner = body(R - T, H - T, L)
    shell = outer - inner
    # Nozzle: 2" Sch 40 pipe (OD 60.3, wall 3.91) 200 mm long on the side, plus a class 150 flange disc (OD 152.4, tf 17.5).
    od, w, nl, fod, tf = 60.3, 3.91, 200.0, 152.4, 17.5
    pipe = Cylinder(od / 2, nl, align=None) - Cylinder(od / 2 - w, nl, align=None)
    flange = Cylinder(fod / 2, tf, align=None) - Cylinder(od / 2 - w, tf, align=None)
    nozzle = (pipe + flange.moved(Location((0, 0, nl - tf))))
    nozzle = nozzle.moved(Location((R - 20, 0, L / 2), (0, 90, 0)))

    shell_v = math.pi * (R**2 - (R - T) ** 2) * L + (4 / 3) * math.pi * (R**2 * H - (R - T) ** 2 * (H - T))
    noz_v = math.pi * ((od / 2) ** 2 - (od / 2 - w) ** 2) * (nl - tf) + math.pi * ((fod / 2) ** 2 - (od / 2 - w) ** 2) * tf

    if "--open" in sys.argv:
        # The planted fault: the vessel written as its faces with one missing, so it encloses no volume.
        shell = Compound(shell.faces()[1:])
    asm = Compound([shell, nozzle])
    step = out / "proof_vessel.step"
    ok, schema = write_step(asm, step)
    export_stl(asm, str(out / "proof_vessel.stl"))
    back = import_step(str(step))
    solids = back.solids()
    vols = sorted(s.volume for s in solids)
    want = sorted([shell_v, noz_v])
    valid = BRepCheck_Analyzer(back.wrapped).IsValid()
    bb = back.bounding_box()
    checks = {
        "step_written": ok,
        "schema": schema,
        "valid": bool(valid),
        "solids": len(solids),
        "volume_rel_err": [abs(a - b) / b for a, b in zip(vols, want)],
        "bbox_mm": [round(bb.min.Z, 3), round(bb.max.Z, 3), round(bb.max.X, 3)],
        "bbox_want_mm": [round(-H, 3), round(L + H, 3), round(R - 20 + nl, 3)],
    }
    passed = (ok and valid and len(solids) == 2 and all(e < 1e-3 for e in checks["volume_rel_err"])
              and all(abs(a - b) < 0.01 for a, b in zip(checks["bbox_mm"], checks["bbox_want_mm"])))
    checks["pass"] = passed
    print(json.dumps(checks))
    return 0 if passed else 5


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
