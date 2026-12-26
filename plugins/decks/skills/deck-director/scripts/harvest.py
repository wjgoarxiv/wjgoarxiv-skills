#!/usr/bin/env python3
"""Collect pictures for a deck from old PPTX files, papers (PDF), folders and single pictures.

usage: harvest.py <deck folder> <file or folder> ...

Every picture is kept in its original bytes under assets/harvest/ and gets a row in assets.json with
``rights: "unknown"``. The same picture found twice stays one row that lists every place. Figures a PDF
draws with lines are rendered at 4x. Contact sheets go to out/harvest-<n>.png, 24 pictures each.
Input files are untrusted: sizes and counts are limited, links are not followed, no macro or link is opened.
"""
from __future__ import annotations

import os as _os
import sys as _sys

_sys.dont_write_bytecode = True
_HERE = _os.path.dirname(_os.path.abspath(__file__))
_sys.path.insert(0, _os.path.join(_HERE, "..", "..", "..", "lib"))
from office_runtime_bootstrap import ensure_runtime  # noqa: E402

ensure_runtime(["pptx", "PIL", "pymupdf"])

import datetime
import hashlib
import io
import json
import re
import sys
import zipfile
from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw, ImageFont
from pptx import Presentation

PICTURES = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".tif", ".tiff", ".bmp"}
MAX_BYTES = 500 * 1024 * 1024
MAX_ENTRIES, MAX_RATIO, MAX_PAGES, MAX_FOLDER = 5000, 200, 1000, 2000
MIN_SIDE = 40  # px; smaller embedded pictures are bullets and rules
SCALE = 4
Image.MAX_IMAGE_PIXELS = 100_000_000  # Pillow refuses twice this
CAPTION = re.compile(r"^\s*(?:그림|도|figure|fig\.?)\s*(\d+(?:[-.]\d+)?)(?![\d가-힣])", re.I)
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
FONT = Path(_HERE) / "../../lit-pptx/fonts/pretendard/Pretendard-Regular.otf"


class HarvestError(Exception):
    pass


def one_line(text: str, limit: int = 300) -> str:
    return " ".join(text.split())[:limit]


def pixels(data: bytes, ext: str) -> list[int] | None:
    try:
        if ext == ".svg":
            with pymupdf.open(stream=data, filetype="svg") as doc:
                return [round(doc[0].rect.width), round(doc[0].rect.height)]
        with Image.open(io.BytesIO(data)) as im:
            return list(im.size)
    except Exception:  # a format nobody can read is still listed, without a size
        return None


# ── sources: each yields dicts with data, ext, page, and what is known about the picture ──
def from_pptx(path: Path):
    try:
        with zipfile.ZipFile(path) as z:
            infos = z.infolist()
    except zipfile.BadZipFile as error:
        raise HarvestError(f"{path.name} is not a PowerPoint file: {error}")
    if len(infos) > MAX_ENTRIES or sum(i.file_size for i in infos) > MAX_BYTES or any(i.file_size > MAX_RATIO * max(1, i.compress_size) for i in infos):
        raise HarvestError(f"{path.name} unpacks to far more than its size (zip bomb guard); refused")
    prs = Presentation(str(path))
    shared = [(0, s) for m in prs.slide_masters for s in (m, *m.slide_layouts)]
    for number, slide in [*enumerate(prs.slides, start=1), *shared]:
        texts = [s for s in slide.shapes if s.has_text_frame and s.text_frame.text.strip()] if number else []
        for blip in slide._element.iter(f"{A}blip"):
            rel = blip.get(f"{R}embed")
            if not rel or rel not in slide.part.rels or slide.part.rels[rel].is_external:
                continue
            part = slide.part.related_part(rel)
            holder = next((e for e in blip.iterancestors() if e.tag.endswith(("}pic", "}sp"))), None)
            props = next((e for e in holder.iter() if e.tag.endswith("}cNvPr")), None) if holder is not None else None
            crop = blip.getparent().find(f"{A}srcRect")
            shape = next((s for s in slide.shapes if props is not None and str(s.shape_id) == props.get("id")), None)
            near = ""
            if texts:
                def far(t):
                    if shape is None or None in (shape.top, t.top, shape.left, t.left):
                        return 0
                    return abs(t.top + t.height / 2 - shape.top - shape.height / 2) + abs(t.left + t.width / 2 - shape.left - shape.width / 2)
                near = one_line(min(texts, key=far).text_frame.text)
            ext = Path(str(part.partname)).suffix.lower()
            yield {
                # The name comes from the file, so an ending that is no picture never reaches the deck folder.
                "data": part.blob, "ext": ext if ext in PICTURES | {".emf", ".wmf"} else ".bin", "page": number,
                "name": (props.get("name") if props is not None else "") or "", "near": near,
                "note": "cropped in PowerPoint, taken whole" if crop is not None and any(int(v) for v in crop.attrib.values()) else "",
            }


def _grow(seed: pymupdf.Rect, parts: list[pymupdf.Rect], gap: float, limit: pymupdf.Rect) -> pymupdf.Rect:
    """The seed and everything within `gap` of it, step by step, staying inside `limit`."""
    area = pymupdf.Rect(seed)
    grew = True
    while grew:
        grew = False
        for r in parts:
            if r not in area and limit.contains(r) and (area + (-gap, -gap, gap, gap)).intersects(r):
                area |= r
                grew = True
    return area


def from_pdf(path: Path):
    with pymupdf.open(path) as doc:
        if doc.needs_pass:
            raise HarvestError(f"{path.name} is locked with a password")
        if len(doc) > MAX_PAGES:
            raise HarvestError(f"{path.name} has more than {MAX_PAGES} pages")
        for page in doc:
            blocks = [(pymupdf.Rect(b[:4]), b[4]) for b in page.get_text("blocks") if b[6] == 0 and b[4].strip()]
            captions = [(r, t, m[1]) for r, t in blocks if (m := CAPTION.match(t))]
            rasters = [(pymupdf.Rect(i["bbox"]) & page.rect, i["xref"]) for i in page.get_image_info(xrefs=True) if min(i["width"], i["height"]) >= MIN_SIDE]
            # A coloured page ground would join every figure into one the size of the page.
            shapes = [d for d in page.get_drawings() if d["rect"].get_area() < 0.9 * page.rect.get_area()]
            # A thin rectangle has no area for PyMuPDF, so lines are given half a point each way.
            drawn = [r + (-0.5, -0.5, 0.5, 0.5) for r in page.cluster_drawings(drawings=shapes)]
            parts = [r for r, _ in rasters] + drawn
            known: dict[int, tuple[str, str]] = {}
            for box, text, number in captions:
                def gap(r):
                    if min(r.x1, box.x1) <= max(r.x0, box.x0):
                        return None
                    above, below = box.y0 - r.y1, r.y0 - box.y1
                    # A figure normally stands above its caption; one below must be clearly closer.
                    return above if -2 <= above <= 60 else below + 30 if -2 <= below <= 30 else None
                seeds = [(g, r) for r in parts if min(r.width, r.height) > 12 and (g := gap(r)) is not None]
                if not seeds:
                    continue
                seed = min(seeds, key=lambda s: s[0])[1]
                others = [b for b, *_ in captions if b != box]
                above = seed.y1 <= box.y0 + 2
                top = max([b.y1 for b in others if b.y1 <= seed.y0 + 2 and min(b.x1, seed.x1) > max(b.x0, seed.x0)], default=page.rect.y0) if above else box.y1 - 2
                limit = pymupdf.Rect(page.rect.x0, top - 1, page.rect.x1, box.y0 + 2 if above else page.rect.y1)
                area = _grow(seed, parts, 14, limit)
                labels = [r for r, t in blocks if r != box and len(t.split()) <= 8 and not CAPTION.match(t) and limit.contains(r)]
                area = _grow(area, labels, 6, limit)
                caption = one_line(text)
                inside = [i for i, (r, _) in enumerate(rasters) if (r & area).get_area() > 0.9 * r.get_area()]
                for i in inside:
                    known[i] = (number, caption)
                if any(r.intersects(area) and not any(r in rasters[i][0] + (-2, -2, 2, 2) for i in inside) for r in drawn):
                    clip = (area + (-3, -3, 3, 3)) & page.rect
                    pix = page.get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE), clip=clip, alpha=False)
                    yield {"data": pix.tobytes("png"), "ext": ".png", "page": page.number + 1, "figure": number, "caption": caption,
                           "note": f"drawn in the PDF, rendered at {SCALE}x", "region": [round(v, 1) for v in clip]}
            for i, (rect, xref) in enumerate(rasters):
                number, caption = known.get(i, ("", ""))
                row = {"page": page.number + 1, "figure": number, "caption": caption, "region": [round(v, 1) for v in rect]}
                image = doc.extract_image(xref) if xref else None
                if image:
                    yield {**row, "data": image["image"], "ext": f".{image['ext']}".replace(".jpeg", ".jpg"), "note": "has a separate mask, transparency not kept" if image.get("smask") else ""}
                elif not rect.is_empty:
                    pix = page.get_pixmap(matrix=pymupdf.Matrix(SCALE, SCALE), clip=rect, alpha=False)
                    yield {**row, "data": pix.tobytes("png"), "ext": ".png", "note": f"inline picture, rendered at {SCALE}x"}


def from_folder(folder: Path):
    count = 0
    for base, dirs, names in _os.walk(folder, followlinks=False):
        dirs[:] = sorted(d for d in dirs if not d.startswith(".") and not (Path(base) / d).is_symlink())
        for name in sorted(names):
            file = Path(base) / name
            if file.suffix.lower() not in PICTURES or file.is_symlink() or file.stat().st_size > MAX_BYTES:
                continue
            count += 1
            if count > MAX_FOLDER:
                print(f"harvest: {folder.name} holds more than {MAX_FOLDER} pictures; the rest was left out", file=sys.stderr)
                return
            yield {"data": file.read_bytes(), "ext": file.suffix.lower(), "page": 0, "name": file.name, "path": file}


def pictures_of(path: Path):
    if path.is_dir():
        return from_folder(path)
    if not path.is_file():
        raise HarvestError(f"not found: {path}")
    if path.stat().st_size > MAX_BYTES:
        raise HarvestError(f"{path.name} is larger than {MAX_BYTES // 2**20} MB")
    ext = path.suffix.lower()
    if ext in PICTURES:
        return iter([{"data": path.read_bytes(), "ext": ext, "page": 0, "name": path.name}])
    if ext == ".pptx":
        return from_pptx(path)
    if ext == ".pdf":
        return from_pdf(path)
    raise HarvestError(f"{path.name}: only PPTX, PDF, pictures and folders can be harvested")


# ── the ledger and the contact sheet ──
def slug(text: str) -> str:
    return re.sub(r"[^\w-]+", "-", text).strip("-")[:40] or "picture"


def collect(deck: Path, sources: list[Path]) -> list[dict]:
    ledger = deck / "assets.json"
    rows = json.loads(ledger.read_text(encoding="utf-8")) if ledger.exists() else []
    by_hash = {r["sha256"]: r for r in rows if r.get("sha256")}
    folder = deck / "assets" / "harvest"
    found: list[dict] = []
    today = datetime.date.today().isoformat()
    for source in sources:
        for pic in pictures_of(source):
            digest = hashlib.sha256(pic["data"]).hexdigest()
            origin = pic.get("path", source)
            page = pic["page"]
            shown = Path(source.name, Path(origin).relative_to(source))  # no path of this computer in a shared ledger
            place = f"{shown} p. {page}" if page else str(shown)
            row = by_hash.get(digest)
            if row is None:
                stem = slug(Path(origin).stem)
                at = f"-p{page:02d}" if page else ""
                file = f"harvest/{stem}{at}-{digest[:8]}{pic['ext']}"
                folder.mkdir(parents=True, exist_ok=True)
                (deck / "assets" / file).write_bytes(pic["data"])
                row = {
                    "source": Path(origin).name, "id": digest[:12], "name": pic.get("name", ""), "url": "", "author": "", "licence": "",
                    "retrieved": today, "file": file, "figure": pic.get("figure", ""), "pixels": pixels(pic["data"], pic["ext"]),
                    "rights": "unknown", "pages": [], "caption": pic.get("caption", ""), "near": pic.get("near", ""),
                    "note": pic.get("note", ""), "sha256": digest, "places": [],
                }
                if "region" in pic:
                    row["region"] = pic["region"]
                rows.append(row)
                by_hash[digest] = row
            elif pic.get("note") and not row.get("note"):
                row["note"] = pic["note"]
            if place not in row.setdefault("places", []):
                row["places"].append(place)
            if row not in found:
                found.append(row)
    tmp = ledger.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(ledger)
    return found


def thumbnail(file: Path, box: tuple[int, int]) -> Image.Image | None:
    try:
        if file.suffix == ".svg":
            with pymupdf.open(file) as doc:
                zoom = min(box[0] / doc[0].rect.width, box[1] / doc[0].rect.height)
                return Image.open(io.BytesIO(doc[0].get_pixmap(matrix=pymupdf.Matrix(zoom, zoom)).tobytes("png"))).convert("RGB")
        with Image.open(file) as im:
            im.thumbnail(box)
            rgba = im.convert("RGBA")
            flat = Image.new("RGB", rgba.size, "white")
            flat.paste(rgba, mask=rgba.getchannel("A"))
            return flat
    except Exception:
        return None


def sheets(deck: Path, rows: list[dict]) -> list[Path]:
    out = deck / "out"
    out.mkdir(exist_ok=True)
    for old in out.glob("harvest-*.png"):
        old.unlink()
    font, small = ImageFont.truetype(str(FONT), 22), ImageFont.truetype(str(FONT), 15)
    made = []
    for start in range(0, len(rows), 24):
        part = rows[start:start + 24]
        lines = -(-len(part) // 6)
        sheet = Image.new("RGB", (6 * 300, lines * 290), "#e9ecef")
        draw = ImageDraw.Draw(sheet)
        for i, row in enumerate(part):
            x, y = i % 6 * 300, i // 6 * 290
            draw.rectangle((x + 6, y + 6, x + 293, y + 283), fill="white")
            thumb = thumbnail(deck / "assets" / row["file"], (272, 196))
            if thumb:
                sheet.paste(thumb, (x + 150 - thumb.width // 2, y + 112 - thumb.height // 2))
            else:
                draw.text((x + 20, y + 100), "no preview", font=small, fill="#a33")
            size = "x".join(map(str, row["pixels"])) if row.get("pixels") else "?"
            figure = f"  Fig. {row['figure']}" if row.get("figure") else ""
            draw.text((x + 14, y + 214), f"{start + i + 1}{figure}", font=font, fill="#111")
            draw.text((x + 14, y + 240), size, font=small, fill="#444")
            label = Path(row["file"]).name
            while draw.textlength(label, font=small) > 268:
                label = label[:-2]
            draw.text((x + 14, y + 260), label, font=small, fill="#444")
        file = out / f"harvest-{start // 24 + 1}.png"
        sheet.save(file)
        made.append(file)
    return made


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print("usage: harvest.py <deck folder> <file or folder> ...", file=sys.stderr)
        return 2
    deck = Path(argv[0])
    if not (deck / "slides").is_dir():
        print(f"{deck} is not a deck folder; run init first", file=sys.stderr)
        return 1
    try:
        rows = collect(deck, [Path(a) for a in argv[1:]])
    except HarvestError as error:
        print(f"harvest: {error}", file=sys.stderr)
        return 1
    for i, row in enumerate(rows, start=1):
        figure = f"Fig. {row['figure']}  " if row.get("figure") else ""
        about = row.get("caption") or row.get("near") or row.get("name") or ""
        print(f"{i}. {row['file']}  {figure}{about[:80]}")
    made = sheets(deck, rows)
    where = ", ".join(str(m) for m in made) or "nothing"
    print(f"harvest: {len(rows)} pictures; look at {where}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
