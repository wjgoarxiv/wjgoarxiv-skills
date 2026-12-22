"""The geometry half of the round-trip gate (scripts/check-plant.mjs): reads assembly.step back, compares what is in it with
assembly.json, and runs the clash proof again on the solids of the STEP, so a stale or edited clash.json cannot pass for it.

Usage: check_plant.py <assembly dir>
Prints one JSON line: the STEP's top-level names with solid counts and boxes, labels that match no part or line, parts and
lines of assembly.json the STEP lacks, and the clashes (OCCT common volume between solids of parts that are not joined).
Exit 0 whenever the job ran; the gate decides what is a finding. 3 on a job error.
"""
import json
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))

import cadio  # noqa: E402


def main(argv):
    if len(argv) != 1:
        print(json.dumps({"error": __doc__}))
        return 2
    from build123d import import_step
    from route import clash as clashlib
    t0 = time.time()
    folder = Path(argv[0])
    a = cadio.read_assembly(folder)
    root = import_step(str(folder / a.get("step", "assembly.step")))
    parts, lines, unknown = cadio.locate(a, root)
    want_parts = {p["id"] for p in a["parts"]}
    top = {}
    for ident, shape in list(parts.items()) + list(lines.items()):
        top[ident] = {"label": shape.label, "solids": len(shape.solids()), "box": cadio.bbox_of(shape)}
    joins = {k: set(v) for k, v in a.get("joins", {}).items()}

    def connected(x, y):
        return y in joins.get(x, ()) or x in joins.get(y, ())

    invalid = [{"part": ident, "solid": s.label} for ident, shape in list(parts.items()) + list(lines.items()) for s in cadio.iter_solids(shape) if not s.is_valid]
    clashes, stats = clashlib.check(cadio.leaves_for_clash(a, parts, lines), connected)
    print(json.dumps({
        "top": top, "unknown": unknown, "solids": len(root.solids()),
        "missing_parts": sorted(want_parts - set(parts)), "missing_lines": sorted(set(a["lines"]) - set(lines)),
        "invalid": invalid, "clashes": clashes, "clash_stats": stats, "seconds": round(time.time() - t0, 1),
    }))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
