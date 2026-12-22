"""The part behind each plant item, and what layout and routing need to know about it (box, ports, handwheel).

`make(item, used, lab)` builds one sized plant item with the process makers, or with the lab makers when `lab` is on
and lab/kind_map.py has a part for the kind. `used` names the schematic ports a piping line really ends on, so a vessel
gets nozzles only where a line needs one. Returns a Built with the Part and the map from schematic port to part port.
"""
import importlib
from dataclasses import dataclass, field

import common
import standards as std

PRESSURE_CLASS_300 = 19.0  # barg, the same switch vessels.flange_class uses


def load_makers():
    for pkg in ("process", "lab"):
        importlib.import_module(pkg)


@dataclass
class Built:
    part: object
    maker: str  # the kind whose maker built it
    portmap: dict = field(default_factory=dict)  # schematic port -> part port
    note: str = ""


def hints(item):
    return {"name": item.get("name"), "tag": item.get("tag"), "text": item.get("text"), "info": item.get("info")}


def make(item, used=(), lab=False, tube_key=None):
    load_makers()
    kind = item["kind"]
    it = dict(item)
    it["size"] = dict(item.get("size") or {})
    if lab:
        from lab import kind_map
        lk = kind_map.lab_kind(kind, hints(item))
        if lk and lk in common.REGISTRY:
            if tube_key is not None:
                it["size"].setdefault("tube", tube_key)
            part = common.REGISTRY[lk](it)
            pm = {}
            for name in set(used) | set(item.get("ports") or ()):
                mapped = kind_map.port_name(lk, name)
                if mapped and mapped in part.ports:
                    pm[name] = mapped
                elif name in part.ports:
                    pm[name] = name
            return Built(part, lk, pm)
    maker = common.maker_for(kind)
    if maker is None:
        raise ValueError(f"{item.get('tag') or item.get('id')}: no part maker for {kind}")
    if used:
        it["ports"] = {n: used[n] if isinstance(used, dict) else {} for n in used}  # a nozzle may ask which line it serves
    else:
        it.pop("ports", None)
    part = maker(it)
    portmap = {n: n for n in part.ports}
    if "low" in part.ports:  # a differential-pressure transmitter: the drawing's head port is its second process connection
        portmap["top"] = "low"
    return Built(part, kind, portmap)


def flange_of_port(item, port, inline):
    """(nps, class) when the port ends in a B16.5 flange, else None. A nozzle is flanged when its pipe OD is a pipe-table size
    from 1/2 in up; an inline item when sizing gave it a flange."""
    if inline:
        fl = (item.get("size") or {}).get("flange")
        if not fl:
            return None
        nps = std.nps_of_flange_od(fl["od"], 150)
        return (nps, 150) if nps else None
    od = port.size_mm
    if od <= 0:
        return None
    nps = std.nps_of_od(od)
    if nps < 0.5 or abs(std.PIPE[nps][0] - od) > 0.15:
        return None
    cls = 300 if (item.get("size") or {}).get("design_pressure_barg", 0) > PRESSURE_CLASS_300 else 150
    return (nps, cls)


def leaves(shape):
    """The labelled solids of a part (Compound.solids() drops the labels, so walk the children)."""
    kids = getattr(shape, "children", None)
    if not kids:
        return [shape]
    out = []
    for c in kids:
        out += leaves(c) if getattr(c, "children", None) else [c]
    return out


SPARSE = 0.2  # a solid that fills less of its box than this is voxelised, so a hollow ring or skirt is not one big block
MIN_CELL_MM = 2.0  # finest voxel (a solid is voxelised when it fills under SPARSE of its box and is wider than 3 of these); a bigger solid gets bigger cells so that it stays near 400000 cells


def voxel_boxes(solid, cell=None):
    """Boxes that cover `solid` the way a pipe meets it: its surface rasterised into cells, the cells the outside cannot reach
    (the inside of a closed shell) filled, and the rest merged into boxes. A hollow ring with openings keeps its openings."""
    import numpy as np
    bb = solid.bounding_box()
    if cell is None:
        cell = max(MIN_CELL_MM, (bb.size.X * bb.size.Y * bb.size.Z / 400000.0) ** (1.0 / 3.0))
    lo = np.array([bb.min.X, bb.min.Y, bb.min.Z]) - cell
    size = np.array([bb.size.X, bb.size.Y, bb.size.Z]) + 2 * cell
    dims = np.ceil(size / cell).astype(int) + 1
    if int(dims.prod()) > 900000:
        return None
    verts, tris = solid.tessellate(cell / 4.0, 0.4)
    V = np.array([[v.X, v.Y, v.Z] for v in verts])
    occ = np.zeros(tuple(dims), dtype=bool)
    for a, b, c in tris:
        A, B, C = V[a], V[b], V[c]
        n = max(1, int(np.ceil(max(np.linalg.norm(B - A), np.linalg.norm(C - B), np.linalg.norm(A - C)) / (cell * 0.4))))
        i, j = np.meshgrid(np.arange(n + 1), np.arange(n + 1), indexing="ij")
        m = (i + j) <= n
        u, v = i[m] / n, j[m] / n
        P = A[None, :] + u[:, None] * (B - A)[None, :] + v[:, None] * (C - A)[None, :]
        idx = np.floor((P - lo) / cell).astype(int)
        idx = np.clip(idx, 0, dims - 1)
        occ[idx[:, 0], idx[:, 1], idx[:, 2]] = True
    ext = np.zeros_like(occ)
    ext[0, :, :] = ext[-1, :, :] = True
    ext[:, 0, :] = ext[:, -1, :] = True
    ext[:, :, 0] = ext[:, :, -1] = True
    ext &= ~occ
    for _ in range(int(dims.max()) * 2):
        grow = ext.copy()
        grow[1:, :, :] |= ext[:-1, :, :]
        grow[:-1, :, :] |= ext[1:, :, :]
        grow[:, 1:, :] |= ext[:, :-1, :]
        grow[:, :-1, :] |= ext[:, 1:, :]
        grow[:, :, 1:] |= ext[:, :, :-1]
        grow[:, :, :-1] |= ext[:, :, 1:]
        grow &= ~occ
        if (grow == ext).all():
            break
        ext = grow
    solid_cells = ~ext
    # merge: runs along x, rows along y, slabs along z
    boxes = []
    runs_by_z = {}
    for iz in range(dims[2]):
        rows = {}
        for iy in range(dims[1]):
            col = solid_cells[:, iy, iz]
            if not col.any():
                continue
            d = np.diff(np.concatenate(([0], col.astype(int), [0])))
            starts, ends = np.where(d == 1)[0], np.where(d == -1)[0]
            for s0, e0 in zip(starts, ends):
                rows.setdefault((int(s0), int(e0)), []).append(iy)
        rects = []
        for (s0, e0), ys in rows.items():
            ys.sort()
            k0 = ys[0]
            for q in range(1, len(ys) + 1):
                if q == len(ys) or ys[q] != ys[q - 1] + 1:
                    rects.append((s0, e0, k0, ys[q - 1] + 1))
                    if q < len(ys):
                        k0 = ys[q]
        runs_by_z[iz] = rects
    open_boxes = {}
    for iz in range(dims[2] + 1):
        cur = set(runs_by_z.get(iz, []))
        for r in list(open_boxes):
            if r not in cur:
                z0 = open_boxes.pop(r)
                boxes.append((r, z0, iz))
        for r in cur:
            open_boxes.setdefault(r, iz)
    out = []
    for (s0, e0, y0, y1), z0, z1 in boxes:
        out.append([float(lo[0] + s0 * cell), float(lo[1] + y0 * cell), float(lo[2] + z0 * cell), float(lo[0] + e0 * cell), float(lo[1] + y1 * cell), float(lo[2] + z1 * cell)])
    return out


def describe(built, item, inline=False):
    """Everything layout and routing read from a part: whole and per-solid boxes, ports, flange and handwheel facts."""
    shape = built.part.shape
    bb = shape.bounding_box()
    boxes = []
    for s in leaves(shape):
        b = s.bounding_box()
        rec = {"label": s.label, "box": [b.min.X, b.min.Y, b.min.Z, b.max.X, b.max.Y, b.max.Z]}
        bv = b.size.X * b.size.Y * b.size.Z
        thin, mid, wide = sorted((b.size.X, b.size.Y, b.size.Z))
        flange = wide < 350 and mid > 0.95 * wide and thin < 0.75 * wide  # a flange or a small ring: nothing runs through it but its own pipe
        if s.volume < SPARSE * bv and thin > 3 * MIN_CELL_MM and not flange:
            vb = voxel_boxes(s)
            if vb:
                rec["voxels"] = vb
        boxes.append(rec)
    ports = {}
    for name, p in built.part.ports.items():
        fl = flange_of_port(item, p, inline)
        ports[name] = {"at": list(p.at), "dir": list(p.dir), "od": p.size_mm, "flange": ({"nps": fl[0], "cls": fl[1]} if fl else None)}
    red = [b["box"] for b in boxes if b["label"] == "paint-red"]
    hand = None
    if red and not built.maker.startswith("lab."):
        z0, z1 = min(b[2] for b in red), max(b[5] for b in red)
        hand = {"zc": (z0 + z1) / 2, "ztop": z1, "zbot": z0}
    return {"maker": built.maker, "box": [bb.min.X, bb.min.Y, bb.min.Z, bb.max.X, bb.max.Y, bb.max.Z], "solids": boxes, "ports": ports,
            "portmap": built.portmap, "hand": hand}
