"""CAD deliverables from an assembly folder (scripts/export.mjs runs this).

  export_cad.py write  <assembly dir> <out dir> <name>
  export_cad.py verify <step file> <manifest.json>

write: reads assembly.step back and regroups it as a product tree named by tag and line number:

  <name>
    equipment   one product per equipment, instrument, terminal and end-mounted valve, named by its tag (TK-101, P-101A)
    lines       one product per piping line, named `<id> <line number>` (L4 1"-NAOCL-102-P1), holding its pipe pieces, fittings,
                supports and the inline valves and meters that stand on it, in flow order
    skid        the skid frame (or lab bench), plinths and walls

Every solid is a leaf product named `<owner>.<nn> <material>` and coloured by its material class through XCAF. Writes
<name>.step (AP242), stl/<tag or line id>.stl for every product of the groups, <name>.glb (one glTF, metres as glTF requires)
and manifest.json (every product with its solid count, box, volume and materials; the material colour table).

verify: re-imports the STEP and checks it against manifest.json: it parses, it is AP242, the root, the groups and every product
are named as written and in order, each product holds the solids and the box and volume written, every solid is a valid
B-rep, every colour is its material's, and every name is a PRODUCT in the file's text. Prints one JSON line with the printed
product tree; exit 0 ok, 5 a check rejected the file (or it cannot be read), 3 a job error.
"""
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))

import cadio  # noqa: E402

BOX_TOL = 0.05      # mm between the box written and the box read back
PLACE_TOL = 0.5     # mm between a part's box in the export and its box in assembly.json
VOLUME_REL = 1e-3   # relative volume difference allowed after the round trip
COLOUR_TOL = 0.02


def safe(name):
    return re.sub(r"[^A-Za-z0-9._-]+", "_", name).strip("_") or "part"


def norm(name):
    """build123d's reader turns '/' in a product name into '_' (the file keeps it); names are compared the way it reads them."""
    return name.replace("/", "_")


def rgb_of(solid):
    c = solid.color
    return [round(float(v), 3) for v in tuple(c)[:3]]


def number_of(piece_id):
    m = re.search(r"(\d+)$", piece_id)
    return int(m.group(1)) if m else 10 ** 9


def write(src, out, name):
    from build123d import Compound, export_gltf, export_stl, import_step
    src, out = Path(src), Path(out)
    a = cadio.read_assembly(src)
    root0 = import_step(str(src / a.get("step", "assembly.step")))
    parts, lines, unknown = cadio.locate(a, root0)
    problems = [f"the STEP has a product {u!r} that assembly.json does not list" for u in unknown]
    problems += [f"part {i} is in assembly.json but not in the STEP" for i in sorted({p["id"] for p in a["parts"]} - set(parts))]
    problems += [f"line {i} is in assembly.json but not in the STEP" for i in sorted(set(a["lines"]) - set(lines))]
    if problems:
        print(json.dumps({"error": "assembly.json and assembly.step disagree", "problems": problems}))
        return 5
    out.mkdir(parents=True, exist_ok=True)
    (out / "stl").mkdir(exist_ok=True)

    part_of = {p["id"]: p for p in a["parts"]}
    item_line = {e["id"]: lid for lid, ln in a["lines"].items() for e in ln.get("elements", []) if e.get("kind") == "item"}
    adj = {}
    for k, v in a.get("joins", {}).items():
        for o in v:
            adj.setdefault(k, set()).add(o)
            adj.setdefault(o, set()).add(k)
    materials, invalid_source, misplaced = {}, [], []

    def leaves(shape, base):
        """Renames every solid `<base>.<nn> <material>`; returns (solids, roles)."""
        solids, roles = [], []
        for i, s in enumerate(cadio.world_solids(shape), 1):
            role = s.label or "solid"
            rgb = rgb_of(s)
            m = materials.setdefault(role, {"rgb": rgb, "solids": 0, "volume_mm3": 0.0})
            m["solids"] += 1
            m["volume_mm3"] += s.volume
            s.label = f"{base}.{i:02d} {role}"
            if not s.is_valid:
                invalid_source.append(s.label)
            solids.append(s)
            roles.append(role)
        return solids, roles

    def node(name_, group, ident, kind, shape, roles, **extra):
        return {"name": name_, "group": group, "id": ident, "kind": kind, "leaves": len(shape.solids()), "box": cadio.bbox_of(shape),
                "volume_mm3": round(sum(s.volume for s in shape.solids()), 2), "roles": sorted(set(roles)), **extra}

    nodes, groups = [], {"equipment": [], "lines": [], "skid": []}
    stl_jobs = []

    def part_product(pid, group):
        """A part as a product named by its tag; group None when it is a member of a line rather than a top-level product."""
        p = part_of[pid]
        label = cadio.part_label(p)
        solids, roles = leaves(parts[pid], label)
        comp = Compound(children=solids, label=label)
        d = max(abs(x - y) for x, y in zip(cadio.bbox_of(comp), p["box"]))
        if d > PLACE_TOL:
            misplaced.append(f"{label}: stands {d:.1f} mm from its place in assembly.json")
        if group:
            nodes.append(node(label, group, pid, p["kind"], comp, roles, role=p["role"]))
        return comp, label

    for p in a["parts"]:
        pid = p["id"]
        if pid in item_line:
            continue
        group = "skid" if p["role"] in ("frame", "plinth", "wall") else "equipment"
        comp, label = part_product(pid, group)
        groups[group].append(comp)
        stl_jobs.append((comp, label))

    for lid, ln in a["lines"].items():
        members = []  # (order key, kind, product)
        shapes = {c.label: c for c in lines[lid].children}
        for pc in a["pieces"]:
            if pc["line"] != lid:
                continue
            solids, _ = leaves(shapes[pc["id"]], pc["id"])
            members.append((number_of(pc["id"]), 0, Compound(children=solids, label=f"{pc['id']} {pc['role']}")))
        for iid, owner in item_line.items():
            if owner != lid:
                continue
            comp, _ = part_product(iid, None)
            near = [number_of(o) for o in adj.get(iid, ()) if o.startswith(lid + ".")]
            members.append(((min(near) + 0.5) if near else 10 ** 9, 1, comp))
        members.sort(key=lambda m: (m[0], m[1]))
        line_name = cadio.line_label(lid, ln)
        comp = Compound(children=[m[2] for m in members], label=line_name)
        roles = [s.label.split(" ")[-1] for s in cadio.iter_solids(comp)]
        nodes.append(node(line_name, "lines", lid, "line", comp, roles, number=ln.get("number"), children=[m[2].label for m in members]))
        groups["lines"].append(comp)
        stl_jobs.append((comp, lid))

    if misplaced:
        print(json.dumps({"error": "a part is not where assembly.json puts it", "problems": misplaced}))
        return 5
    ordered = [Compound(children=groups[g], label=g) for g in ("equipment", "lines", "skid") if groups[g]]
    asm = Compound(children=ordered, label=name)
    step = out / f"{name}.step"
    ok, schema = cadio.write_step_ap242(asm, step)
    if not ok:
        print(json.dumps({"error": "the STEP writer reported a failure"}))
        return 3
    used, stl = set(), {}
    for comp, base in stl_jobs:
        fn = safe(base)
        while fn in used:
            fn += "_"
        used.add(fn)
        export_stl(comp, str(out / "stl" / f"{fn}.stl"), tolerance=0.05, angular_tolerance=0.2)
        stl[base] = f"stl/{fn}.stl"
    glb = out / f"{name}.glb"
    export_gltf(asm, str(glb), binary=True, linear_deflection=0.4, angular_deflection=0.2)
    for m in materials.values():
        m["volume_mm3"] = round(m["volume_mm3"], 1)
    manifest = {
        "schema": "3dscenes.export.v1", "units": "mm", "name": name, "step": step.name, "step_schema": schema, "glb": glb.name,
        "groups": {g: [c.label for c in groups[g]] for g in groups if groups[g]}, "nodes": nodes, "materials": materials,
        "leaf_total": len(asm.solids()), "invalid_source": invalid_source, "stl": stl, "lab": a.get("lab", False), "frame": a.get("frame"),
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1))
    print(json.dumps({"step": str(step), "step_schema": schema, "glb": str(glb), "stl": len(stl), "products": len(nodes), "leaves": manifest["leaf_total"],
                      "groups": {g: len(v) for g, v in manifest["groups"].items()}, "invalid_source": invalid_source}))
    return 0


def tree_lines(root, manifest):
    by_name = {norm(n["name"]): n for n in manifest["nodes"]}
    out = [f"{root.label}  (AP242, mm)"]
    for g in root.children:
        out.append(f"  {g.label}  ({len(g.children)} products)")
        for ch in g.children:
            n = by_name.get(ch.label)
            shown = n["name"] if n else ch.label  # the name as written to the file (the reader shows '/' as '_')
            if g.label == "lines":
                out.append(f"    {shown}  ({len(ch.children)} members, {len(ch.solids())} solids)")
            else:
                out.append(f"    {shown}  {n['kind'] if n else '?'}  ({len(ch.solids())} solids)")
    return out


def verify(step, manifest_path):
    import time
    t0 = time.time()
    step = Path(step)
    manifest = json.loads(Path(manifest_path).read_text())
    problems, warnings = [], []

    def bad(msg):
        problems.append(msg)

    try:
        text = step.read_text(errors="replace")
    except OSError as e:
        print(json.dumps({"ok": False, "problems": [f"the STEP cannot be read: {e}"], "tree": []}))
        return 5
    if not text.lstrip().startswith("ISO-10303-21;") or "END-ISO-10303-21;" not in text:
        bad("the file is not a complete STEP exchange file (header or END-ISO-10303-21 missing)")
    if "AP242" not in text[:3000].upper():
        bad("FILE_SCHEMA is not AP242")
    names_in_file = set(re.findall(r"= PRODUCT\('((?:[^']|'')*)'", text))
    expected = {manifest["name"], *manifest["groups"], *(n["name"] for n in manifest["nodes"])}
    expected |= {c for n in manifest["nodes"] for c in n.get("children", [])}
    for n in sorted(expected - names_in_file):
        bad(f"product {n!r} is not named in the STEP text")
    bare = re.sub(r"'(?:[^']|'')*'", "", text)
    lost = set(re.findall(r"#(\d+)", bare)) - set(re.findall(r"^#(\d+)\s*=", bare, re.M))
    if lost:  # the kernel can crash on such a file, so it is not asked to read it
        bad(f"the file is incomplete: {len(lost)} entities are referred to but not in it (first #{min(lost, key=int)})")
        print(json.dumps({"ok": False, "problems": problems, "tree": [], "names_in_file": len(names_in_file)}))
        return 5
    try:
        from build123d import import_step
        root = import_step(str(step))
    except Exception as e:  # noqa: BLE001 - any failure to read is the finding
        bad(f"the STEP cannot be re-imported: {type(e).__name__}: {str(e)[:200]}")
        print(json.dumps({"ok": False, "problems": problems, "tree": [], "names_in_file": len(names_in_file)}))
        return 5
    if norm(root.label) != norm(manifest["name"]):
        bad(f"the root product is named {root.label!r}, expected {manifest['name']!r}")
    want_groups = list(manifest["groups"])
    got_groups = [g.label for g in root.children]
    if got_groups != want_groups:
        bad(f"groups read back are {got_groups}, expected {want_groups}")
    by_name = {norm(n["name"]): n for n in manifest["nodes"]}
    seen, valid_solids, leaf_total = set(), 0, 0
    for g in root.children:
        want = [norm(x) for x in manifest["groups"].get(g.label, [])]
        got = [c.label for c in g.children]
        if got != want:
            for x in [w for w in want if w not in got]:
                bad(f"{g.label}: product {x!r} is missing")
            for x in [w for w in got if w not in want]:
                bad(f"{g.label}: unexpected product {x!r}")
            if sorted(got) == sorted(want):
                bad(f"{g.label}: products are not in the written order")
        for ch in g.children:
            n = by_name.get(ch.label)
            if n is None:
                continue
            seen.add(ch.label)
            sol = ch.solids()
            leaf_total += len(sol)
            if len(sol) != n["leaves"]:
                bad(f"{ch.label}: {len(sol)} solids, {n['leaves']} written")
            box = cadio.bbox_of(ch)
            d = max(abs(x - y) for x, y in zip(box, n["box"]))
            if d > BOX_TOL:
                bad(f"{ch.label}: box differs from the written one by {d:.2f} mm")
            vol = sum(s.volume for s in sol)
            if abs(vol - n["volume_mm3"]) > max(1.0, VOLUME_REL * n["volume_mm3"]):
                bad(f"{ch.label}: volume {vol:.1f} mm3, {n['volume_mm3']:.1f} written")
            if n["group"] == "lines":
                kids = [c.label for c in ch.children]
                if kids != [norm(c) for c in n["children"]]:
                    bad(f"{ch.label}: its members read back as {len(kids)} products that differ from the {len(n['children'])} written")
            for s in cadio.iter_solids(ch):
                if not s.is_valid:
                    if s.label in manifest.get("invalid_source", []):
                        warnings.append(f"{ch.label}: solid {s.label!r} is not a valid B-rep; it was already invalid when read from assembly.step")
                    else:
                        bad(f"{ch.label}: solid {s.label!r} is not a valid B-rep (valid before the STEP was written)")
                else:
                    valid_solids += 1
                role = s.label.split(" ")[-1]
                want_rgb = manifest["materials"].get(role, {}).get("rgb")
                if want_rgb is None or s.color is None:
                    bad(f"{ch.label}: solid {s.label!r} has no colour for material {role!r}")
                elif max(abs(x - y) for x, y in zip(rgb_of(s), want_rgb)) > COLOUR_TOL:
                    bad(f"{ch.label}: solid {s.label!r} is coloured {rgb_of(s)}, material {role!r} is {want_rgb}")
    for m in sorted(set(by_name) - seen):
        bad(f"product {m!r} written but not read back")
    if leaf_total != manifest["leaf_total"]:
        bad(f"{leaf_total} solids read back, {manifest['leaf_total']} written")
    counts = {"products": len(seen), "leaves": leaf_total, "valid_solids": valid_solids, "invalid_solids": leaf_total - valid_solids, "names_in_file": len(names_in_file)}
    print(json.dumps({"ok": not problems, "problems": problems, "warnings": warnings, "tree": tree_lines(root, manifest), "counts": counts, "seconds": round(time.time() - t0, 1)}))
    return 0 if not problems else 5


def main(argv):
    if len(argv) >= 4 and argv[0] == "write":
        return write(argv[1], argv[2], argv[3])
    if len(argv) == 3 and argv[0] == "verify":
        return verify(argv[1], argv[2])
    print(json.dumps({"error": __doc__}))
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
