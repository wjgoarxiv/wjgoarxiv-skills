#!/usr/bin/env python3
"""Write an editable PowerPoint file from out/convert/pages.json (made by extract.mjs).

usage: build.py <out/convert folder> <out.pptx>

Text stays text, shapes stay shapes and pictures go in as their original bytes. What PowerPoint cannot
draw comes from the 4x captures. Prints one JSON line; <out/convert folder>/log.json lists every text box.
"""
from __future__ import annotations

import os as _os
import sys as _sys

_sys.dont_write_bytecode = True
_HERE = _os.path.dirname(_os.path.abspath(__file__))
_sys.path[:0] = [_os.path.join(_HERE, *up) for up in (("..", "..", "..", "..", "lib"), ("..", "..", "..", "lit-pptx", "scripts"))]
from office_runtime_bootstrap import ensure_runtime  # noqa: E402

ensure_runtime(["pptx", "PIL"])

import contextlib
import datetime
import io
import itertools
import json
import math
import re
import shutil
import struct
import sys
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

import motion
from embed_fonts import embed
from lxml import etree
from PIL import Image, ImageChops, ImageCms, ImageMath
from pptx import Presentation
from pptx.util import Emu

Image.MAX_IMAGE_PIXELS = 100_000_000  # Pillow refuses twice this
NS = " ".join(f'xmlns:{k}="http://schemas.openxmlformats.org/{v}"' for k, v in {
    "a": "drawingml/2006/main", "p": "presentationml/2006/main", "r": "officeDocument/2006/relationships"}.items())
DECORATIVE = ('<a:extLst><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}"><adec:decorative '
              'xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst>')
FULL_DPI = ('<p:ext xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" uri="{D31A062A-798A-4329-ABDD-BBA856620510}">'
            '<p14:defaultImageDpi xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" val="32767"/></p:ext>')
WEIGHTS = {100: "Thin", 200: "ExtraLight", 300: "Light", 500: "Medium", 600: "SemiBold", 800: "ExtraBold", 900: "Black"}
BUNDLED = Path(_HERE, "../../../lit-pptx/fonts").resolve()
NO_LINE = "<a:ln><a:noFill/></a:ln>"
ENTER = 200  # ms, and the last entrance starts at 150 ms: a page is complete within 0.35 s
SHADOW = 1.6  # a CSS blur looks like a PowerPoint blur 1.6 times as wide


def emu(v: float) -> int:
    return round(v * 9525)


class Fonts:
    """The deck's own @font-face files: which one Chrome used for a weight, and what PowerPoint calls it."""

    def __init__(self, faces: list[dict]):
        self.faces: dict[str, dict[int, str]] = {}
        for f in faces:
            self.faces.setdefault(f["family"], {})[int(f["weight"])] = f["file"]
        self.used: dict[str, dict[str, str]] = {}
        self.ascents: dict[str, float] = {}

    def pick(self, family: str, weight: int) -> tuple[str, int, float]:
        """(name in PowerPoint, bold, ascent in em); a family without a file keeps its name, and verify.py refuses it."""
        have = self.faces.get(family)
        if not have:
            return family, int(weight >= 600), 0.95
        lighter, heavier = sorted((w for w in have if w < weight), reverse=True), sorted(w for w in have if w > weight)
        if weight in have:
            w = weight
        elif 400 <= weight <= 500:
            w = ([x for x in heavier if x <= 500] + lighter + heavier)[0]
        else:
            w = (lighter + heavier if weight < 400 else heavier + lighter)[0]
        name = family if w in (400, 700) else f"{family} {WEIGHTS.get(w, w)}"
        self.used.setdefault(name, {})["bold" if w == 700 else "regular"] = have[w]
        return name, int(w == 700), self.ascent(have[w])

    def ascent(self, file: str) -> float:
        if file not in self.ascents:
            data = Path(file).read_bytes()
            tables = {data[i:i + 4]: struct.unpack(">I", data[i + 8:i + 12])[0] for i in range(12, 12 + 16 * struct.unpack(">H", data[4:6])[0], 16)}
            em = struct.unpack(">H", data[tables[b"head"] + 18:tables[b"head"] + 20])[0]
            self.ascents[file] = struct.unpack(">h", data[tables[b"hhea"] + 4:tables[b"hhea"] + 6])[0] / em
        return self.ascents[file]


def colour(c: list[float], opacity: float = 1) -> str:
    alpha = max(0, min(1, c[3] * opacity))
    rgb = "".join(f"{max(0, min(255, round(v))):02X}" for v in c[:3])
    return f'<a:srgbClr val="{rgb}">' + (f'<a:alpha val="{round(alpha * 100000)}"/>' if alpha < 0.999 else "") + "</a:srgbClr>"


def solid(c: list[float] | None, opacity: float = 1) -> str:
    return f"<a:solidFill>{colour(c, opacity)}</a:solidFill>" if c and c[3] * opacity > 0.002 else "<a:noFill/>"


def gradient(g: dict, opacity: float = 1) -> str:
    stops = "".join(f'<a:gs pos="{round(max(0, min(100, at)) * 1000)}">{colour(c, opacity)}</a:gs>' for at, c in g["stops"])
    return f'<a:gradFill rotWithShape="1"><a:gsLst>{stops}</a:gsLst><a:lin ang="{round((g["angle"] - 90) % 360 * 60000)}" scaled="0"/></a:gradFill>'


def outline(width: float, c: list[float], opacity: float, dashed: bool) -> str:
    dash = '<a:prstDash val="dash"/>' if dashed else ""
    return f'<a:ln w="{emu(width)}" cap="flat">{solid(c, opacity)}{dash}</a:ln>'


def geometry(w: float, h: float, rad: list[float]) -> str:
    side = min(w, h)
    r = [max(0, min(v, side / 2)) for v in rad]
    if max(r) < 0.3:
        return '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>'
    if max(r) - min(r) < 0.6:
        if abs(w - h) < 0.6 and r[0] >= side / 2 - 0.3:
            return '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>'
        return f'<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val {round(r[0] / side * 100000)}"/></a:avLst></a:prstGeom>'
    x, y = emu(w), emu(h)
    a, b, c, d = map(emu, r)
    arc = lambda q, start: f'<a:arcTo wR="{q}" hR="{q}" stAng="{start}" swAng="5400000"/>' if q else ""  # noqa: E731
    line = lambda px, py: f'<a:lnTo><a:pt x="{px}" y="{py}"/></a:lnTo>'  # noqa: E731
    path = f'<a:moveTo><a:pt x="{a}" y="0"/></a:moveTo>{line(x - b, 0)}{arc(b, 16200000)}{line(x, y - c)}{arc(c, 0)}{line(d, y)}{arc(d, 5400000)}{line(0, a)}{arc(a, 10800000)}<a:close/>'
    return f'<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst><a:path w="{x}" h="{y}">{path}</a:path></a:pathLst></a:custGeom>'


def frame(x: float, y: float, w: float, h: float) -> str:
    return f'<a:xfrm><a:off x="{emu(x)}" y="{emu(y)}"/><a:ext cx="{max(1, emu(w))}" cy="{max(1, emu(h))}"/></a:xfrm>'


def png(im: Image.Image) -> bytes:
    out = io.BytesIO()
    im.save(out, "PNG")
    return out.getvalue()


def picture_bytes(blob: bytes) -> bytes:
    """The original bytes. Only a wide colour profile, CMYK or a format PowerPoint cannot open is rewritten, without loss."""
    im = Image.open(io.BytesIO(blob))
    icc = im.info.get("icc_profile")
    wide = icc and "srgb" not in ImageCms.getProfileDescription(ImageCms.ImageCmsProfile(io.BytesIO(icc))).lower()
    if not wide and im.mode != "CMYK" and im.format in ("PNG", "JPEG", "GIF", "BMP", "TIFF"):
        return blob
    if im.mode in ("P", "LA"):
        im = im.convert("RGBA")
    if wide and im.mode in ("RGB", "RGBA", "L", "CMYK"):
        # The alpha channel is carried over untouched; a profile holds colours only.
        alpha = im.getchannel("A") if im.mode == "RGBA" else None
        base = im.convert("RGB") if alpha else im
        im = ImageCms.profileToProfile(base, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile("sRGB"), outputMode="RGB")
        if alpha:
            im.putalpha(alpha)
    if im.mode == "CMYK":
        im = im.convert("RGB")
    im.info.pop("icc_profile", None)
    return png(im)


def lift_white(im: Image.Image) -> Image.Image:
    """A picture blended with `multiply` keeps its look when its white becomes transparent."""
    r, g, b, a = im.split()
    ink = ImageChops.invert(ImageChops.darker(ImageChops.darker(r, g), b)).point(lambda v: 0 if v < 5 else v)
    pure = [ImageMath.lambda_eval(lambda e: e["convert"]((e["v"] - (255 - e["k"])) * 255 / e["max"](e["k"], 1), "L"), v=v, k=ink) for v in (r, g, b)]
    return Image.merge("RGBA", [*pure, ImageChops.multiply(ink, a)])


class Slide:
    def __init__(self, prs, page: dict, folder: Path, scale: int, fonts: Fonts):
        self.slide = prs.slides.add_slide(next(x for x in prs.slide_layouts if x.name == "Title Only"))
        for shape in list(self.slide.placeholders):
            shape._element.getparent().remove(shape._element)
        self.page, self.folder, self.scale, self.fonts = page, folder / page["name"], scale, fonts
        self.id, self.titled, self.log, self.kept = 1, False, [], []
        self.now, self.parts, self.film = {}, [], None

    def next_id(self) -> int:
        self.id += 1
        return self.id

    def add(self, xml: str) -> None:
        self.parts.append((self.now, etree.fromstring(xml)))

    def shape(self, x, y, w, h, rad, fill, line=NO_LINE, effect="", name="도형"):
        i = self.next_id()
        self.add(f'<p:sp {NS}><p:nvSpPr><p:cNvPr id="{i}" name="{name} {i}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>{frame(x, y, w, h)}{geometry(w, h, rad)}{fill}{line}{effect}</p:spPr></p:sp>')

    def picture(self, blob, x, y, w, h, crop=(0, 0, 0, 0), rad=(0, 0, 0, 0), alt="", opacity=1, decorative=False):
        _, rel = self.slide.part.get_or_add_image_part(io.BytesIO(blob))
        i, c = self.next_id(), [round(v * 100000) if v > 0.0005 else 0 for v in crop]
        look = f'<a:alphaModFix amt="{round(opacity * 100000)}"/>' if opacity < 0.995 else ""
        cut = '<a:srcRect l="{}" t="{}" r="{}" b="{}"/>'.format(*c) if any(c) else ""
        self.add(f'<p:pic {NS}><p:nvPicPr><p:cNvPr id="{i}" name="그림 {i}" descr={quoteattr(alt)}>{DECORATIVE if decorative else ""}</p:cNvPr><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>'
                 f'<p:blipFill><a:blip r:embed="{rel}">{look}</a:blip>{cut}<a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>{frame(x, y, w, h)}{geometry(w, h, rad)}</p:spPr></p:pic>')

    def ground(self, fill: str) -> None:
        self.slide._element.cSld.insert(0, etree.fromstring(f"<p:bg {NS}><p:bgPr>{fill}<a:effectLst/></p:bgPr></p:bg>"))

    def box(self, i: dict) -> None:
        (x, y, r, b), o, width, line = i["box"], i["opacity"], i["width"], i["line"]
        w, h = r - x, b - y
        if i["el"] == 0 and (i["gradient"] or i["bg"][3] > 0.99):
            return self.ground(gradient(i["gradient"]) if i["gradient"] else solid(i["bg"]))
        whole = all(abs(p - q) < 0.6 for p, q in zip(i["box"], i["full"]))
        # A corner keeps its own radius only where the box is not cut there by an ancestor.
        touches = [all(abs(i["box"][k] - i["full"][k]) < 0.6 for k in side) for side in ((0, 1), (2, 1), (2, 3), (0, 3))]
        rad = [max(own if t else 0, cut) for own, t, cut in zip(i["rad"], touches, i["cut"])]
        painted = bool(i["gradient"]) or i["bg"][3] > 0
        fill, effect = gradient(i["gradient"], o) if i["gradient"] else solid(i["bg"], o), ""
        for s in i["outer"]:
            if not (s["x"] or s["y"] or s["blur"]) and s["spread"] > 0:
                n = s["spread"]
                self.shape(x - n, y - n, w + 2 * n, h + 2 * n, [v + n if v else 0 for v in rad], solid(s["colour"], o))
        soft = [s for s in i["outer"] if s["x"] or s["y"] or s["blur"]]
        if soft and (i["gradient"] or i["bg"][3] * o > 0.5):
            s = max(soft, key=lambda q: q["colour"][3] * (q["blur"] + abs(q["y"]) + 1))
            sx, sy = (w + 2 * s["spread"]) / w, (h + 2 * s["spread"]) / h
            if min(sx, sy) > 0:
                turn = round(math.degrees(math.atan2(s["y"], s["x"])) % 360 * 60000)
                effect = f'<a:effectLst><a:outerShdw blurRad="{emu(s["blur"] * SHADOW)}" dist="{emu(math.hypot(s["x"], s["y"]))}" dir="{turn}" sx="{round(sx * 100000)}" sy="{round(sy * 100000)}" algn="ctr" rotWithShape="0">{colour(s["colour"], o)}</a:outerShdw></a:effectLst>'
        framed = i["even"] and width[0] > 0 and line[0] and line[0][3] > 0
        edge = (width[0], line[0]) if framed else (i["ring"]["spread"], i["ring"]["colour"]) if i["ring"] else None
        if edge and whole:
            t = edge[0] / 2
            return self.shape(x + t, y + t, w - 2 * t, h - 2 * t, [max(0, v - t) for v in rad], fill, outline(*edge, o, framed and i["dashed"][0]), effect)
        if painted:
            self.shape(x, y, w, h, rad, fill, effect=effect)
        for k, (bx, by, bw, bh) in enumerate(((x, y, w, width[0]), (r - width[1], y, width[1], h), (x, b - width[2], w, width[2]), (x, y, width[3], h))):
            if not (width[k] > 0 and line[k] and line[k][3] * o > 0.002):
                continue
            if i["dashed"][k]:
                mid = (bx, by + bh / 2, bw, 0) if k % 2 == 0 else (bx + bw / 2, by, 0, bh)
                self.shape(*mid, [0] * 4, "<a:noFill/>", outline(width[k], line[k], o, True), name="선")
            else:
                self.shape(bx, by, bw, bh, [0] * 4, solid(line[k], o), name="선")

    def shot(self, i: dict) -> None:
        im = Image.open(self.folder / f'{i["id"]}.png').convert("RGBA")
        if i.get("multiply"):
            im = lift_white(im)
        ink = im.getchannel("A").point(lambda v: 255 if v > 1 else 0).getbbox()
        if not ink:
            return
        (left, top, _, _), s = self.page["shots"][i["id"]]["at"], self.scale
        if i["kind"] != "marker":  # one pixel of air, so that no viewer shaves the outermost ink
            ink = (max(0, ink[0] - s), max(0, ink[1] - s), min(im.width, ink[2] + s), min(im.height, ink[3] + s))
        x, y, w, h = left + ink[0] / s, top + ink[1] / s, (ink[2] - ink[0]) / s, (ink[3] - ink[1]) / s
        if i["kind"] == "marker" and i["disc"]:
            return self.shape(x, y, w, w, [w / 2] * 4, solid(i["colour"], i["opacity"]), name="글머리표")
        if i["kind"] == "marker":
            end = x + w + 0.04 * i["size"]
            return self.text([{**i, "x0": end - i["natural"], "x1": end, "base": y + h, "top": y, "h": h, "kern": [], "italic": False, "underline": False, "script": None, "align": "left", "title": False}])
        said = i.get("loose") or (i["alt"] if i["kind"] in ("whole", "before", "after") else "")
        if said:
            self.kept.append(said)
        self.picture(png(im.crop(ink)), x, y, w, h, alt=i["alt"], decorative=not i["alt"] and i["kind"] in ("box", "before", "after"))

    def text(self, runs: list[dict]) -> None:
        lines: list[list[dict]] = []
        for r in runs:
            p = lines[-1][-1] if lines else None
            if p and -3 <= r["x0"] - p["x1"] < 1.6 * r["size"] and min(p["top"] + p["h"], r["top"] + r["h"]) - max(p["top"], r["top"]) >= 0.3 * min(p["h"], r["h"]):
                lines[-1].append(r)
            else:
                lines.append([r])
        align = {"center": "ctr", "-webkit-center": "ctr", "right": "r", "end": "r"}.get(runs[0]["align"], "l")
        blocks: list[dict] = []
        for l in lines:
            while l and not l[-1]["text"].strip():
                l.pop()
            while l and not l[0]["text"].strip():
                l.pop(0)
            if not l:
                continue
            main = [r for r in l if not r["script"]] or l
            big = max(main, key=lambda r: r["size"])
            line = {"runs": l, "base": big["base"], "size": big["size"], "x0": l[0]["x0"], "x1": l[-1]["x1"],
                    "ascent": max(self.fonts.pick(r["family"], r["weight"])[2] * r["size"] for r in main)}
            at = {"l": line["x0"], "r": line["x1"], "ctr": (line["x0"] + line["x1"]) / 2}[align]
            b = blocks[-1] if blocks else None
            if b and abs(b["at"] - at) < 1.6:
                step = line["base"] - b["lines"][-1]["base"]
                if step > 0.6 * line["size"] and (b["step"] is None or abs(b["step"] - step) < 1.1) and abs(line["size"] - b["lines"][-1]["size"]) < 0.1 * line["size"]:
                    b["step"] = b["step"] or step
                    b["lines"].append(line)
                    continue
            blocks.append({"at": at, "lines": [line], "step": None})
        for b in blocks:
            self.block(b["lines"], align)

    def runs(self, line: dict) -> str:
        out = ""
        for k, r in enumerate(line["runs"]):
            name, bold, _ = self.fonts.pick(r["family"], r["weight"])
            after = line["runs"][k + 1]["x0"] - r["x1"] if k + 1 < len(line["runs"]) else 0
            size, part, shift = r["size"], 1, ""
            if r["script"]:
                # PowerPoint sets raised and lowered text at two thirds of the size it is given.
                size, part = r["script"]["size"], 2 / 3 * r["script"]["size"] / r["size"]
                shift = f' baseline="{round((line["base"] - r["base"]) / size * 100000)}"'
            kern = r["kern"] or [0] * len(r["text"])
            loose = (r["x1"] - r["x0"] - r["natural"] * part - sum(kern)) / len(r["text"])
            space = [loose + v for v in kern]
            if abs(after) > 0.4:
                space[-1] += after
            under = ' u="sng"' if r["underline"] else ""
            for v, group in itertools.groupby(zip(r["text"], space), key=lambda q: round(q[1] * 75)):
                out += (f'<a:r><a:rPr lang="ko-KR" altLang="en-US" sz="{max(100, round(size * 75))}" b="{bold}" i="{int(r["italic"])}"{under} spc="{v}"{shift} dirty="0">{solid(r["colour"], r["opacity"])}'
                        f'<a:latin typeface={quoteattr(name)}/><a:ea typeface={quoteattr(name)}/><a:cs typeface={quoteattr(name)}/></a:rPr><a:t>{escape("".join(c for c, _ in group))}</a:t></a:r>')
        return out

    def block(self, lines: list[dict], align: str) -> None:
        first, x0, x1 = lines[0], min(l["x0"] for l in lines), max(l["x1"] for l in lines)
        points = [round((l["base"] - first["base"]) * 0.75) for l in lines]
        steps = [q - p for p, q in zip(points, points[1:])]
        if steps:
            # With exact spacing PowerPoint puts the baseline at 0.762 of the line, measured on its own PDF export.
            pitch = [steps[0], *steps]
            top, height = first["base"] - 0.762 * pitch[0] / 0.75 - 0.004 * first["size"], sum(pitch) / 0.75
            spacing = [f'<a:spcPts val="{p * 100}"/>' for p in pitch]
        else:
            top, height, spacing = first["base"] - first["ascent"], first["size"] * 1.2, ['<a:spcPct val="100000"/>']
        pad = 2
        i, title = self.next_id(), first["runs"][0]["title"] and not self.titled
        self.titled = self.titled or title
        none = '<a:spcPts val="0"/>'
        paragraphs = "".join(f'<a:p><a:pPr marL="0" indent="0" algn="{align}"><a:lnSpc>{s}</a:lnSpc><a:spcBef>{none}</a:spcBef><a:spcAft>{none}</a:spcAft><a:buNone/></a:pPr>{self.runs(l)}</a:p>' for l, s in zip(lines, spacing))
        name, kind, place = ("제목", "", '<p:ph type="title"/>') if title else ("글", ' txBox="1"', "")
        self.add(f'<p:sp {NS}><p:nvSpPr><p:cNvPr id="{i}" name="{name} {i}"/><p:cNvSpPr{kind}/><p:nvPr>{place}</p:nvPr></p:nvSpPr><p:spPr>{frame(x0 - {"l": 0, "r": 2 * pad, "ctr": pad}[align], top, x1 - x0 + 2 * pad, height)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>'
                 f'<p:txBody><a:bodyPr vert="horz" wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" rtlCol="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/>{paragraphs}</p:txBody></p:sp>')
        self.log += [{"page": self.page["name"], "text": "".join(r["text"] for r in l["runs"]), "x": l["x0"], "base": l["base"]} for l in lines]

    def movie(self, i: dict) -> None:
        x, y, r, b = i["box"]
        poster = Path(i["poster"]).read_bytes() if i["poster"] else (self.folder / f'{i["shot"]}.png').read_bytes()
        shape = self.slide.shapes.add_movie(i["file"], *(Emu(emu(v)) for v in (x, y, r - x, b - y)), poster_frame_image=io.BytesIO(picture_bytes(poster)), mime_type="video/mp4")
        e, n = shape._element, self.next_id()
        about = e.nvPicPr.cNvPr
        about.set("id", str(n))
        about.set("name", f"영상 {n}")
        about.set("descr", i["alt"])
        if any(v > 0.0005 for v in i["crop"]):
            shape.crop_left, shape.crop_top, shape.crop_right, shape.crop_bottom = i["crop"]
        shape_of = e.spPr.find(f"{{{motion.A}}}prstGeom")
        e.spPr.replace(shape_of, etree.fromstring(geometry(r - x, b - y, i["rad"]).replace("Geom", f"Geom {NS}", 1)))
        e.getparent().remove(e)
        self.parts.append(({**i, "card": None}, e))
        self.film = {"id": n, "dur": i["dur"], "marks": {}}

    def place(self) -> None:
        """Put the shapes on the slide: neighbours of one card as a group, each with its entrance."""
        off = lambda e: next(e.iter(f"{{{motion.A}}}off"))  # noqa: E731
        whole: dict = {}
        for i, e in self.parts:
            o = off(e)
            q = [int(o.get("x")), int(o.get("y")), int(o.get("x")) + int(o.getnext().get("cx")), int(o.getnext().get("cy")) + int(o.get("y"))]
            c = whole.setdefault(i["card"], q)
            whole[i["card"]] = [min(c[0], q[0]), min(c[1], q[1]), max(c[2], q[2]), max(c[3], q[3])]
            e.set("box", json.dumps(q))
        entrances = []
        # PowerPoint cannot group a title or a film that plays by itself, so those stand alone.
        alone = lambda p: next(p[1].iter(f"{{{motion.P}}}ph", f"{{{motion.P}}}video", f"{{{motion.A}}}videoFile"), None) is not None  # noqa: E731
        for (card, _), run in itertools.groupby(self.parts, key=lambda p: (p[0]["card"], id(p[1]) if alone(p) else 0)):
            run = list(run)
            i, es = run[0][0], [e for _, e in run]
            boxes = [json.loads(e.attrib.pop("box")) for e in es]
            if len(es) == 1 or card is None:
                self.slide.shapes._spTree.extend(es)
                ids = [int(e.find(f"*/{{{motion.P}}}cNvPr").get("id")) for e in es]
            else:
                x, y, r, b = (f(q[k] for q in boxes) for k, f in enumerate((min, min, max, max)))
                n, at, size = self.next_id(), f'x="{x}" y="{y}"/>', f'cx="{r - x}" cy="{b - y}"/>'
                group = etree.fromstring(f'<p:grpSp {NS}><p:nvGrpSpPr><p:cNvPr id="{n}" name="묶음 {n}"/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off {at}<a:ext {size}<a:chOff {at}<a:chExt {size}</a:xfrm></p:grpSpPr></p:grpSp>')
                group.extend(es)
                self.slide.shapes._spTree.append(group)
                ids = [n]
            if card is None and i.get("type") != "film":
                for e in es:  # the background is there from the start; verify.py knows it by this name
                    about = e.find(f"*/{{{motion.P}}}cNvPr")
                    about.set("name", f"배경 {about.get('id')}")
                continue
            if self.film and i.get("at") is not None:
                self.film["marks"].setdefault(i["at"], []).extend(ids)
                continue
            x, y, r, b = whole[card]
            across, down = max(0, min(1, x / emu(1280))), max(0, min(1, y / emu(720)))
            delay = 50 * min(3, i["step"]) if i.get("step") is not None else round(150 * (0.65 * down + 0.35 * across))
            kind = "fade" if (r - x) * (b - y) > 0.35 * emu(1280) * emu(720) else "rise"
            entrances += [{"id": n, "kind": kind, "delay": delay, "dur": ENTER} for n in ids]
        motion.animate(self.slide, entrances, self.film)

    def draw(self) -> None:
        items = self.page["items"]
        last = {i["key"]: k for k, i in enumerate(items) if i["type"] == "text"}
        for k, i in enumerate(items):
            self.now = i
            if i["type"] == "film":
                self.movie(i)
            elif i["type"] == "box":
                self.box(i)
            elif i["type"] == "shot":
                self.shot(i)
            elif i["type"] == "picture":
                x, y, r, b = i["box"]
                self.picture(picture_bytes(Path(i["file"]).read_bytes()), x, y, r - x, b - y, i["crop"], i["rad"], i["alt"], i["opacity"])
            elif last[i["key"]] == k:
                self.text([q for q in items if q["type"] == "text" and q["key"] == i["key"]])
        self.place()
        if self.page["notes"]:
            self.slide.notes_slide.notes_text_frame.text = self.page["notes"]


def main(work: Path, out: Path) -> None:
    deck = json.loads((work / "pages.json").read_text(encoding="utf-8"))
    prs, fonts = Presentation(), Fonts(deck["fonts"])
    width, height = (Emu(emu(v)) for v in deck["stage"])
    # The empty file of python-pptx is 4:3; its layouts are stretched so that a slide the user adds fits the stage.
    for sheet in (prs.slide_master, *prs.slide_layouts):
        for off in sheet._element.iter("{http://schemas.openxmlformats.org/drawingml/2006/main}xfrm"):
            for node, keys in ((off[0], "xy"), (off[1], ("cx", "cy"))):
                for key, now, then in zip(keys, (width, height), (prs.slide_width, prs.slide_height)):
                    node.set(key, str(round(int(node.get(key)) * now / then)))
    prs.slide_width, prs.slide_height = width, height
    log, kept = [], {}
    for page in deck["pages"]:
        s = Slide(prs, page, work, deck["scale"], fonts)
        s.draw()
        log += s.log
        if s.kept:
            kept[page["name"]] = s.kept
    about = prs.core_properties
    about.title, about.author, about.last_modified_by, about.comments, about.keywords = deck["title"], "", "", "", ""
    about.created = about.modified = datetime.datetime.now(datetime.timezone.utc).replace(tzinfo=None)
    for part in prs.part.package.iter_parts():
        if str(part.partname) == "/ppt/presProps.xml":  # PowerPoint keeps every picture's pixels when it saves
            xml = part.blob.decode("utf-8")
            if "defaultImageDpi" in xml:
                xml = re.sub(r'(defaultImageDpi\b[^>]*\bval=)"\d+"', r'\1"32767"', xml)
            elif "<p:extLst>" in xml:
                xml = xml.replace("<p:extLst>", f"<p:extLst>{FULL_DPI}", 1)
            else:
                xml = xml.replace("</p:presentationPr>", f"<p:extLst>{FULL_DPI}</p:extLst></p:presentationPr>")
            part._blob = xml.encode("utf-8")
    prs.save(out)
    with contextlib.redirect_stdout(sys.stderr):
        embed(str(out), files=fonts.used)
    # The same files for installing by hand, where a PowerPoint ignores embedded fonts.
    folder = out.parent / "글꼴"
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir()
    for file in {Path(f) for slots in fonts.used.values() for f in slots.values()}:
        shutil.copy(file, folder)
        for bundled in BUNDLED.glob(f"*/{file.name}"):
            shutil.copy(bundled.with_name("OFL.txt"), folder / f"OFL-{bundled.parent.name}.txt")
    (work / "log.json").write_text(json.dumps(log, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({"slides": len(deck["pages"]), "fonts": sorted(fonts.used), "text_as_picture": kept}, ensure_ascii=False))


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(Path(sys.argv[1]), Path(sys.argv[2]))
