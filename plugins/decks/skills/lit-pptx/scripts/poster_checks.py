#!/usr/bin/env python3
"""poster_checks.py — the checks for poster slides (layouts poster-field and poster-image), for the lit-pptx QA gate.

A poster slide is one statement at poster scale on a colour field or over a full-bleed picture. It is
a class of its own: the fill, empty-band and title-label rules of ordinary slides do not apply to it
(deck_craft.py and craft_extras.py skip it by its `family@poster-*` stamp), and these checks apply
instead. They are also what stops the class from being used to skip the gate.

  OF-121  exactly one focal text block: one text frame at 36 pt or more (`title@poster`) whose height is
          15-40 % of the slide height (the engine aims for 20-35 %), at most two small frames (18 pt or
          less, 140 characters in all), and nothing else on the page but its field or its one full-bleed picture
  OF-122  text contrast of at least 4.5:1 against the field, or, over a picture, at least 95 % of the
          pixels under each text frame (padded 8 pt) at 4.5:1 after the scrim; a scrim more than 0.10
          stronger than that needs is an advisory
  OF-123  every text frame inside a safe margin of 5 % of the slide width on all four sides
  OF-124  at most 2 poster slides in a row and at most one slide in four of the deck (never fewer than one)

A HIGH finding fails the gate; a MEDIUM one is advisory. Findings share the shape of craft_extras.py.

Usage:
    python3 poster_checks.py deck.pptx          # JSON report; exit 0 always
"""

from __future__ import annotations

import os as _os
import sys as _sys

_sys.dont_write_bytecode = True  # the installed skill directory stays read-only
_sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", "..", "..", "lib"))
from office_runtime_bootstrap import ensure_runtime  # noqa: E402

ensure_runtime(["pptx", "PIL"])

import io  # noqa: E402
import json  # noqa: E402
from pathlib import Path  # noqa: E402

from PIL import Image  # noqa: E402
from pptx import Presentation  # noqa: E402
from pptx.enum.shapes import MSO_SHAPE_TYPE  # noqa: E402

LIMITS = {
    "focal_pt": 36.0, "small_pt": 18.0, "small_frames": 2, "small_chars": 140,
    "share_low": 0.15, "share_high": 0.40,
    "contrast": 4.5, "pixel_share": 0.95, "scrim_share": 0.98, "pad_pt": 8.0, "scale_pt": 4.0, "scrim_slack": 0.10,
    "margin": 0.05, "margin_tol_pt": 1.0,
    "max_run": 2, "max_share": 0.25,
    "full_bleed": 0.92,
}
PREFIX = "poster-"


def _finding(check, severity, slide, shape, detail, hint):
    return {"check": check, "severity": severity, "tier": "measured", "slide": slide, "shape": shape, "detail": detail, "hint": hint}


def _box(shape):
    try:
        return (shape.left / 12700.0, shape.top / 12700.0, shape.width / 12700.0, shape.height / 12700.0)
    except (TypeError, ValueError):
        return None


def _text(shape):
    if getattr(shape, "has_text_frame", False) and shape.has_text_frame:
        return shape.text_frame.text.strip()
    return ""


def _runs(shape):
    for paragraph in shape.text_frame.paragraphs:
        for run in paragraph.runs:
            if run.text.strip():
                yield run


def _sizes(shape):
    return [run.font.size.pt for run in _runs(shape) if run.font.size is not None]


def _rgb(run):
    try:
        value = str(run.font.color.rgb)
    except (AttributeError, TypeError):
        return None
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4)) if len(value) == 6 else None


def _lum(rgb):
    def chan(c):
        s = c / 255.0
        return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4
    r, g, b = (chan(x) for x in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def _ratio(a, b):
    hi, lo = max(a, b), min(a, b)
    return (hi + 0.05) / (lo + 0.05)


def _fill(shape):
    """A shape's solid fill as (rgb, opacity), or None."""
    try:
        rgb = str(shape.fill.fore_color.rgb)
    except (AttributeError, TypeError, ValueError):
        return None
    if len(rgb) != 6:
        return None
    alpha = shape._element.xpath("./p:spPr/a:solidFill/a:srgbClr/a:alpha/@val")
    return tuple(int(rgb[i:i + 2], 16) for i in (0, 2, 4)), (int(alpha[0]) / 100000.0 if alpha else 1.0)


def poster_slides(prs):
    """(number, slide, family) for every slide the engine stamped as a poster layout."""
    out = []
    for number, slide in enumerate(prs.slides, start=1):
        family = next((s.name.split("@", 1)[1] for s in slide.shapes if s.name.startswith("family@")), "")
        if family.startswith(PREFIX):
            out.append((number, slide, family))
    return out


def is_poster(slide):
    return any(s.name.startswith("family@" + PREFIX) for s in slide.shapes)


def _picture_pixels(picture, regions):
    """RGB pixels under each region (points, slide coordinates) of a picture as drawn, cropped to its frame."""
    left, top, width, height = _box(picture)
    img = Image.open(io.BytesIO(picture.image.blob)).convert("RGB")
    w, h = img.size
    img = img.crop((round(picture.crop_left * w), round(picture.crop_top * h), round(w - picture.crop_right * w), round(h - picture.crop_bottom * h)))
    k = LIMITS["scale_pt"]
    img = img.resize((max(1, round(width / k)), max(1, round(height / k))), Image.BOX)
    px = img.load()
    out = []
    for x, y, rw, rh in regions:
        pad = LIMITS["pad_pt"]
        x0, x1 = max(0, int((x - pad - left) / k)), min(img.width, int((x + rw + pad - left) / k) + 1)
        y0, y1 = max(0, int((y - pad - top) / k)), min(img.height, int((y + rh + pad - top) / k) + 1)
        out.append([px[i, j] for j in range(y0, y1) for i in range(x0, x1)])
    return out


def _share(pixels, text_lum, scrim, alpha):
    ok = 0
    for p in pixels:
        blended = tuple((1 - alpha) * p[i] + alpha * scrim[i] for i in range(3)) if scrim else p
        if _ratio(text_lum, _lum(blended)) >= LIMITS["contrast"]:
            ok += 1
    return ok / len(pixels) if pixels else 1.0


def _scrim_alpha_needed(pixels, text_lum, scrim):
    """The lowest scrim alpha at which the compile's own target (98 % of the pixels) holds."""
    a = 0.0
    while a <= 0.9 + 1e-9:
        if _share(pixels, text_lum, scrim, a) >= LIMITS["scrim_share"]:
            return round(a, 2)
        a += 0.01
    return None


def check_slide(number, slide, family, W, H):
    found = []
    page = W * H
    shapes = [s for s in slide.shapes if not s.name.startswith("lit-notice") and _box(s) and _box(s)[2] + _box(s)[3] > 0]
    texts = [s for s in shapes if _text(s)]
    focal = [s for s in texts if max(_sizes(s) or [0.0]) >= LIMITS["focal_pt"]]
    small = [s for s in texts if s not in focal]

    # OF-121 one focal block, nothing else
    if len(focal) != 1:
        found.append(_finding("OF-121", "HIGH", number, None, f"{len(focal)} text blocks at {LIMITS['focal_pt']:.0f} pt or more; a poster slide has exactly one",
                              "Keep one statement at poster scale; move the second idea to its own slide."))
    else:
        h = _box(focal[0])[3]
        share = h / H
        if not LIMITS["share_low"] <= share <= LIMITS["share_high"]:
            found.append(_finding("OF-121", "HIGH", number, focal[0].name,
                                  f"the statement's block takes {share:.0%} of the slide height (allowed {LIMITS['share_low']:.0%}-{LIMITS['share_high']:.0%})",
                                  "Shorten the sentence, or set it as an ordinary slide when it is too long for poster scale."))
    big = [s for s in small if max(_sizes(s) or [0.0]) > LIMITS["small_pt"]]
    chars = sum(len(_text(s)) for s in small)
    if big or len(small) > LIMITS["small_frames"] or chars > LIMITS["small_chars"]:
        found.append(_finding("OF-121", "HIGH", number, (big or small)[0].name,
                              f"{len(small)} small text frame(s), {chars} characters, largest {max([max(_sizes(s) or [0]) for s in small] or [0]):.0f} pt "
                              f"(at most {LIMITS['small_frames']} frames, {LIMITS['small_chars']} characters, {LIMITS['small_pt']:.0f} pt)",
                              "A poster slide carries one short caption or credit line under the statement; the rest belongs on another slide."))
    pictures = [s for s in shapes if s.shape_type == MSO_SHAPE_TYPE.PICTURE]
    extras = [s for s in shapes if s not in texts and s not in pictures and (_box(s)[2] * _box(s)[3]) < LIMITS["full_bleed"] * page]
    tables = [s for s in shapes if getattr(s, "has_table", False) or getattr(s, "has_chart", False)]
    bleed_pictures = [s for s in pictures if _box(s)[2] * _box(s)[3] >= LIMITS["full_bleed"] * page]
    if tables or extras or len(pictures) != len(bleed_pictures) or len(pictures) > 1 or (family == "poster-field" and pictures) or (family == "poster-image" and len(bleed_pictures) != 1):
        found.append(_finding("OF-121", "HIGH", number, (tables or extras or pictures or [None])[0].name if (tables or extras or pictures) else None,
                              "the page holds more than the statement, a caption line and its one field or full-bleed picture",
                              "Take the table, chart, cards or second picture off the slide; they belong on a content slide."))

    # OF-123 safe margins
    m = LIMITS["margin"] * W
    tol = LIMITS["margin_tol_pt"]
    for s in texts:
        x, y, w, h = _box(s)
        if x < m - tol or y < m - tol or x + w > W - m + tol or y + h > H - m + tol:
            found.append(_finding("OF-123", "HIGH", number, s.name,
                                  f"text frame at x {x:.0f}-{x + w:.0f}, y {y:.0f}-{y + h:.0f} leaves the {m:.0f} pt safe margin",
                                  "Keep poster text inside the safe margin on all four sides; shorten the statement rather than let it reach the edge."))

    # OF-122 contrast
    field = None
    scrim = None
    picture = bleed_pictures[0] if len(bleed_pictures) == 1 else None
    order = list(slide.shapes)
    for s in shapes:
        f = _fill(s) if s.shape_type == MSO_SHAPE_TYPE.AUTO_SHAPE and s not in texts else None
        if f and _box(s)[2] * _box(s)[3] >= LIMITS["full_bleed"] * page:
            if picture is not None and order.index(s) > order.index(picture):
                scrim = f
            elif picture is None:
                field = f[0]
    if picture is None:
        ground = field or (255, 255, 255)
        for s in texts:
            for run in _runs(s):
                rgb = _rgb(run)
                if rgb is None:
                    continue
                ratio = _ratio(_lum(rgb), _lum(ground))
                if ratio < LIMITS["contrast"]:
                    found.append(_finding("OF-122", "HIGH", number, s.name, f"text contrast {ratio:.2f}:1 on the field (needs {LIMITS['contrast']}:1)",
                                          "Use the pack's on-field colour on its field, or a field the text colour reads on."))
                    break
    else:
        try:
            regions = [(_box(s)) for s in texts]
            pixels = _picture_pixels(picture, regions)
        except Exception as error:  # an unreadable picture cannot be measured, so it cannot pass
            found.append(_finding("OF-122", "HIGH", number, picture.name, f"the picture under the text could not be read: {error}", "Use a PNG or JPEG the deck can open."))
            return found
        rgb_scrim, alpha = (scrim[0], scrim[1]) if scrim else (None, 0.0)
        failed = False
        needed = 0.0
        for s, px in zip(texts, pixels):
            runs = [r for r in _runs(s) if _rgb(r) is not None]
            if not runs or not px:
                continue
            tl = _lum(_rgb(runs[0]))
            share = _share(px, tl, rgb_scrim, alpha)
            if share < LIMITS["pixel_share"]:
                failed = True
                found.append(_finding("OF-122", "HIGH", number, s.name,
                                      f"only {share:.0%} of the picture's pixels under the text reach {LIMITS['contrast']}:1 (needs {LIMITS['pixel_share']:.0%})",
                                      "Strengthen the scrim, move the statement over a calmer part of the picture, or choose another picture."))
            elif rgb_scrim is not None and alpha > 0:
                needed = max(needed, _scrim_alpha_needed(px, tl, rgb_scrim) or 0.0)
        if rgb_scrim is not None and alpha > 0 and not failed and alpha - needed > LIMITS["scrim_slack"]:
            found.append(_finding("OF-122", "MEDIUM", number, "scrim@poster", f"scrim at {alpha:.0%} where {needed:.0%} gives the contrast",
                                  "A scrim should be only as strong as contrast needs; lower it so the picture keeps its light."))
    return found


def check_caps(posters, total):
    """OF-124 over the whole deck."""
    found = []
    numbers = [n for n, _, _ in posters]
    if not numbers:
        return found
    run = best = 1
    for a, b in zip(numbers, numbers[1:]):
        run = run + 1 if b == a + 1 else 1
        best = max(best, run)
    if best > LIMITS["max_run"]:
        found.append(_finding("OF-124", "HIGH", None, None, f"{best} poster slides in a row (at most {LIMITS['max_run']})",
                              "Put an ordinary slide between poster slides; a poster slide is a pause, not the deck."))
    allowed = max(1, int(LIMITS["max_share"] * total))
    if len(numbers) > allowed:
        found.append(_finding("OF-124", "HIGH", None, None, f"{len(numbers)} poster slides in a deck of {total} (at most {allowed}: one slide in four, never fewer than one)",
                              "Keep poster slides for the few moments that earn them; turn the rest into ordinary slides with their evidence."))
    return found


def analyse(path: Path) -> dict:
    prs = Presentation(str(path))
    W, H = prs.slide_width / 12700.0, prs.slide_height / 12700.0
    posters = poster_slides(prs)
    findings = []
    for number, slide, family in posters:
        findings += check_slide(number, slide, family, W, H)
    findings += check_caps(posters, len(prs.slides))
    return {"file": str(path), "pass": not any(f["severity"] == "HIGH" for f in findings), "posters": [n for n, _, _ in posters], "findings": findings}


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    print(json.dumps(analyse(Path(argv[0])), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(_sys.argv[1:]))
