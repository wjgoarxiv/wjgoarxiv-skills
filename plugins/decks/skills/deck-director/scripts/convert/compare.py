#!/usr/bin/env python3
"""Measure how far the text of an exported PDF stands from the page it was made from, in pixels of the 1280 stage.

usage: compare.py <out/convert folder> <export.pdf>

A PDF exported by PowerPoint shows the real result. One made by LibreOffice sets lines a little differently.
"""
from __future__ import annotations

import os as _os
import sys as _sys

_sys.dont_write_bytecode = True
_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", "..", "..", "..", "lib"))
from office_runtime_bootstrap import ensure_runtime  # noqa: E402

ensure_runtime(["pymupdf"])

import json
import statistics
import sys
from pathlib import Path

import pymupdf


def compare(work: Path, pdf: Path) -> dict:
    names = [p["name"] for p in json.loads((work / "pages.json").read_text(encoding="utf-8"))["pages"]]
    log = json.loads((work / "log.json").read_text(encoding="utf-8"))
    off, lost = [], []
    with pymupdf.open(pdf) as doc:
        if doc.page_count != len(names):
            sys.exit(f"{doc.page_count} PDF pages, the deck has {len(names)}")
        for name, page in zip(names, doc):
            k = 1280 / page.rect.width
            chars = [(c["origin"][0] * k, c["origin"][1] * k, c["c"]) for b in page.get_text("rawdict")["blocks"] for l in b.get("lines", []) for s in l["spans"] for c in s["chars"]]
            # A PDF can name a bracket as another character, so one that stands exactly there counts too.
            for t in (t for t in log if t["page"] == name):
                near = [(abs(y - t["base"]), abs(x - t["x"])) for x, y, c in chars if (c == t["text"].strip()[0] or max(abs(x - t["x"]), abs(y - t["base"])) < 1) and abs(x - t["x"]) < 9 and abs(y - t["base"]) < 14]
                off.append((*min(near, key=sum), name, t["text"][:30])) if near else lost.append(f"{name}: {t['text'][:30]}")
    worst = max(off, default=(0, 0, "", ""), key=lambda o: max(o[:2]))
    return {"lines": len(off), "median": round(statistics.median(max(o[:2]) for o in off), 2) if off else None, "worst": [round(max(worst[:2]), 2), *worst[2:]], "not_found": lost}


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    print(json.dumps(compare(Path(sys.argv[1]), Path(sys.argv[2])), ensure_ascii=False))
