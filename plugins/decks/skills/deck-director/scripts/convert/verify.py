#!/usr/bin/env python3
"""Check a converted PowerPoint file against the page it was made from.

usage: verify.py <out/convert folder> <file.pptx> [private.json]

Exit 0 when every check passes, 1 otherwise. Prints one line per problem; private words are never printed.
"""
from __future__ import annotations

import os as _os
import sys as _sys

_sys.dont_write_bytecode = True
_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", "..", "..", "..", "lib"))
from office_runtime_bootstrap import ensure_runtime  # noqa: E402

ensure_runtime(["pptx"])

import hashlib
import json
import re
import sys
import zipfile
from collections import Counter
from pathlib import Path

from lxml import etree
from ooxml_integrity import check_package
from pptx import Presentation

A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
P = "{http://schemas.openxmlformats.org/presentationml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
LOCAL_PATH = re.compile(r"/(?:Users|home)/\w|[A-Za-z]:\\Users\\|file:/", re.I)


def squeeze(text: str) -> str:
    return re.sub(r"\s+", "", text)


def check_slide(page: dict, slide, embedded: set) -> list[str]:
    out, xml = [], slide._element
    have = squeeze("".join(t.text or "" for t in xml.iter(f"{A}t")))
    named = list(xml.iter(f"{P}cNvPr"))
    alt = squeeze(" ".join(e.get("descr") or "" for e in named))
    for s in page["strings"]:
        key = squeeze(s["text"])
        if key not in have and key.upper() not in have and not (s["picture"] and key in alt):
            out.append(f"text is missing: {s['text'][:60]!r}")
    out += [f"shape id {i} is used {n} times" for i, n in Counter(e.get("id") for e in named).items() if n > 1]
    if next(xml.iter(f"{P}transition"), None) is not None:
        out.append("the slide has a transition")
    if any(i["type"] == "text" and i["title"] for i in page["items"]) and slide.shapes.title is None:
        out.append("the title is not a title placeholder")
    steps = Counter(e.get("id") for e in xml.iter(f"{P}cTn"))
    out += [f"animation step {i} is used {n} times" for i, n in steps.items() if n > 1]
    ids = {e.get("id") for e in named}
    out += [f"an animation points at shape {e.get('spid')}, which is not there" for e in xml.iter(f"{P}spTgt") if e.get("spid") not in ids]
    enters = {t.get("spid") for c in xml.iter(f"{P}cTn") if c.get("presetClass") == "entr" for t in c.iter(f"{P}spTgt")}
    top = [e.find(f"*/{P}cNvPr") for e in xml.cSld.spTree if e.tag != f"{P}nvGrpSpPr" and e.find(f"*/{P}cNvPr") is not None]
    out += [f"shape {e.get('id')} ({e.get('name')}) has no entrance" for e in top if e.get("id") not in enters and not (e.get("name") or "").startswith("배경 ")]
    if any(i["type"] == "film" for i in page["items"]) and len(list(xml.iter(f"{P}cmd"))) != 1:
        out.append("the film does not start by itself")
    for pic in xml.iter(f"{P}pic"):
        about = pic.find(f"{P}nvPicPr/{P}cNvPr")
        if not (about.get("descr") or "").strip() and "decorative" not in etree.tostring(about).decode():
            out.append(f"picture {about.get('id')} has no alt text; write alt on the img or a caption in assets.json")
    used = {(f.get("typeface"), r.get("b") == "1") for r in xml.iter(f"{A}rPr") for f in r if f.tag in (f"{A}latin", f"{A}ea", f"{A}cs")}
    out += [f"font {name}{' bold' if bold else ''} is not embedded; give the deck an @font-face with its file" for name, bold in sorted(used - embedded)]
    if page["notes"] and not (slide.has_notes_slide and squeeze(page["notes"]) == squeeze(slide.notes_slide.notes_text_frame.text)):
        out.append("the speaker notes differ from story.md")
    return out


def check_private(archive: zipfile.ZipFile, words: list[str], pictures: list[str]) -> list[str]:
    out, words = [], [w.casefold() for w in words if w.strip()]
    for name in archive.namelist():
        blob = archive.read(name)
        if name.startswith("ppt/media/") and hashlib.sha256(blob).hexdigest() in pictures:
            out.append(f"{name} is a private picture")
        if not name.endswith((".xml", ".rels")):
            continue
        root = etree.fromstring(blob)
        # Runs are joined, because one word can be split over several of them.
        text = "\n".join(["".join(p.itertext()) for p in root.iter(f"{A}p")] + [v for e in root.iter() if isinstance(e.tag, str) for v in (e.text or "", *e.attrib.values())])
        if any(w in text.casefold() for w in words):
            out.append(f"{name} holds a private word")
        if LOCAL_PATH.search(text):
            out.append(f"{name} holds a path of this computer")
    return out


def verify(work: Path, file: Path, private: Path | None) -> list[str]:
    report = check_package(file)
    if not report["pass"]:
        return report["problems"]
    deck, prs = json.loads((work / "pages.json").read_text(encoding="utf-8")), Presentation(file)
    out = [] if len(prs.slides) == len(deck["pages"]) else [f"{len(prs.slides)} slides, the deck has {len(deck['pages'])}"]
    entries = [(f.find(f"{P}font").get("typeface"), slot.tag.removeprefix(P)) for f in prs.part._element.iter(f"{P}embeddedFont") for slot in f if slot.get(f"{R}id")]
    embedded = {(name, slot == "bold") for name, slot in entries}
    if len(entries) != len(embedded):
        out.append("a font is embedded twice")
    for page, slide in zip(deck["pages"], prs.slides):
        out += [f"{page['name']}: {p}" for p in check_slide(page, slide, embedded)]
    used = {f.get("typeface") for s in prs.slides for f in s._element.iter(f"{A}latin")}
    out += [f"font {name} is embedded and never used" for name in sorted({n for n, _ in embedded} - used)]
    if prs.core_properties.author or prs.core_properties.last_modified_by:
        out.append("the file names an author")
    hidden = json.loads(private.read_text(encoding="utf-8")) if private and private.exists() else {}
    with zipfile.ZipFile(file) as archive:
        out += check_private(archive, hidden.get("words", []), hidden.get("pictures", []))
    return out


if __name__ == "__main__":
    if len(sys.argv) not in (3, 4):
        sys.exit(__doc__)
    problems = verify(Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3]) if len(sys.argv) == 4 else None)
    print("\n".join([f"FAIL {p}" for p in problems] + [f"verify: {'fail' if problems else 'pass'}, {len(problems)} problems"]))
    sys.exit(bool(problems))
