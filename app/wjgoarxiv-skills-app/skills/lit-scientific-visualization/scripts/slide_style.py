"""Plots for slides, on top of the frozen source: one figure at its real size on the slide, in the colours of the deck.

    import slide_style as s
    tokens = s.slide(600, 420, tokens="deck-tokens.json")   # pixels of a 1280 x 720 slide; tokens are optional
    fig, ax = plt.subplots()
    ...
    s.redrawn(fig, "Kim 2021", "Table 2", "table-2.csv")    # only for numbers taken from a published table
    s.save(fig, "plot.svg", "plot.png")                     # refuses small text, open frames and cut labels
"""

import json
import re
import sys
import warnings
from pathlib import Path

sys.path[:0] = [str(Path(__file__).resolve().parents[3] / "vendor/scientific-visualization" / d) for d in ("scripts", "assets")]

import matplotlib as mpl
from matplotlib import font_manager
from matplotlib.text import Annotation, Text
from style_presets import rcparams

MIN_PT = 16
PX_PER_INCH = 96  # a 1280 px slide is 13.333 in wide, so a point here is a point in PowerPoint
KEYS = ("ground", "ink", "muted", "line", "accent", "accent2")
DEFAULT = {"ground": "#ffffff", "ink": "#1a1a1a", "muted": "#595959", "line": "#c8c8c8", "accent": "#0072b2", "accent2": "#d55e00"}
KOREAN = ("Pretendard", "Noto Sans KR", "Noto Sans CJK KR", "Apple SD Gothic Neo", "Malgun Gothic", "NanumGothic")


def read_tokens(path):
    """Read deck-tokens.json and check what is used: the six colours and font.body."""
    tokens = json.loads(Path(path).read_text(encoding="utf-8"))
    colour = tokens.get("color") or {}
    bad = [f"color.{k}" for k in KEYS if not re.fullmatch(r"#[0-9a-fA-F]{6}", str(colour.get(k, "")))]
    if bad:
        raise ValueError(f"{path}: {', '.join(bad)} must be a colour like #1d2433")
    if not (tokens.get("font") or {}).get("body"):
        raise ValueError(f"{path}: font.body is empty")
    return tokens


def slide(width_px, height_px, tokens=None, font_files=()):
    """Set the style and the size of the next figures. Returns the tokens in use, so a script can name colours by role."""
    if tokens is None:
        tokens = {"color": DEFAULT, "font": {"body": KOREAN[0]}}
    elif not isinstance(tokens, dict):
        tokens = read_tokens(tokens)
    c = tokens["color"]
    for file in font_files:
        font_manager.fontManager.addfont(str(file))
    installed = {f.name for f in font_manager.fontManager.ttflist}
    wanted = tokens["font"]["body"]
    family = next((name for name in (wanted, *KOREAN) if name in installed), "DejaVu Sans")
    if family != wanted:
        print(f"FONT {wanted} is not installed: using {family}. Pass its .otf or .ttf file in font_files.", file=sys.stderr)

    rcparams()
    mpl.rcParams.update({
        "figure.figsize": (width_px / PX_PER_INCH, height_px / PX_PER_INCH),
        "figure.constrained_layout.use": True,
        "figure.facecolor": "none", "axes.facecolor": "none", "savefig.facecolor": "none", "savefig.transparent": True,
        "savefig.bbox": "standard",  # a tight box would change the size, and with it every point size on the slide
        "savefig.dpi": 300,
        "font.family": [family, "DejaVu Sans"], "axes.unicode_minus": False,
        "mathtext.fontset": "custom", "mathtext.rm": family, "mathtext.it": family, "mathtext.bf": family, "mathtext.default": "regular",
        **{k: MIN_PT for k in ("font.size", "axes.labelsize", "axes.titlesize", "xtick.labelsize", "ytick.labelsize", "legend.fontsize", "legend.title_fontsize")},
        **{k: c["ink"] for k in ("text.color", "axes.edgecolor", "axes.labelcolor", "xtick.color", "ytick.color")},
        "axes.linewidth": 1.2, "lines.linewidth": 2.6, "lines.markersize": 8,
        **{f"axes.spines.{side}": True for side in ("left", "bottom", "top", "right")},
        "xtick.top": True, "xtick.bottom": True, "ytick.left": True, "ytick.right": True,
        "xtick.direction": "in", "ytick.direction": "in", "xtick.major.width": 1.2, "ytick.major.width": 1.2,
        "axes.grid": True, "axes.grid.which": "major", "axes.axisbelow": True,
        "grid.color": c["line"], "grid.linewidth": 0.8, "grid.alpha": 0.6,
        "legend.edgecolor": c["ink"], "legend.facecolor": c["ground"], "legend.fancybox": False,
        # The dash and the marker change with the colour, so a series is known without its colour.
        "axes.prop_cycle": mpl.cycler(color=[c["accent"], c["accent2"], c["muted"], c["ink"]], linestyle=["-", "--", "-.", ":"], marker=["o", "s", "^", "D"]),
    })
    return tokens


def redrawn(fig, source, table, data):
    """Name the paper and the table under a plot drawn from published numbers. `data` is the file with those numbers."""
    if not Path(data).is_file():
        raise FileNotFoundError(f"{data}: keep the numbers of {table} in a file beside the plot")
    if not str(source).strip() or not re.search(r"\d", str(table)):
        raise ValueError("a redrawn plot needs its source and the number of its table")
    note = fig.supxlabel(f"출처: {source}, {table}, 다시 그림", x=0.01, ha="left", fontsize=MIN_PT, color=mpl.rcParams["text.color"])
    note.set_gid("source")
    return note


def check(fig):
    """What a reader at the back of the room would miss. An empty list is a pass."""
    issues = []
    with warnings.catch_warnings(record=True) as caught:
        warnings.simplefilter("always")
        fig.canvas.draw()
    issues += sorted({f"GLYPH {w.message}" for w in caught if "missing from" in str(w.message)})
    render = fig.canvas.get_renderer()
    ticks = {}
    for ax in fig.axes:
        for name, axis in (("x", ax.xaxis), ("y", ax.yaxis)):
            low, high = sorted(axis.get_view_interval())
            drawn = [t for t in axis.get_major_ticks() if low - 1e-9 <= t.get_loc() <= high + 1e-9]
            shown = [t.label1 for t in drawn if t.label1.get_visible() and t.label1.get_text()]
            boxes = [t.get_window_extent(render) for t in shown]
            ticks.update({id(t): t in shown for t in (lab for tick in axis.get_major_ticks() for lab in (tick.label1, tick.label2))})
            if ax.axison and any(a.overlaps(b) for a, b in zip(boxes, boxes[1:])):
                issues.append(f"TICK_LABELS_OVERLAP on the {name} axis: use fewer ticks")
            if ax.axison and ax.name == "rectilinear" and not ax.get_label() == "<colorbar>" and drawn:
                if not all(t.tick1line.get_visible() and t.tick2line.get_visible() for t in drawn):
                    issues.append(f"TICKS_ON_ONE_SIDE on the {name} axis")
        if ax.axison and ax.name == "rectilinear" and not all(s.get_visible() for s in ax.spines.values()):
            issues.append("OPEN_FRAME: a plot keeps its four spines")
    page = fig.bbox
    for t in fig.findobj(Text):
        if not t.get_visible() or not t.get_text().strip() or ticks.get(id(t)) is False:
            continue
        if t.axes is not None and not t.axes.axison and any(t in axis.get_ticklabels() + [axis.label] for axis in (t.axes.xaxis, t.axes.yaxis)):
            continue
        name = t.get_text().replace("\n", " ")[:30]
        if t.get_fontsize() < MIN_PT:
            issues.append(f"SMALL_TEXT {t.get_fontsize():g} pt: {name}")
        box = Text.get_window_extent(t, render) if isinstance(t, Annotation) else t.get_window_extent(render)
        if box.x0 < page.x0 - 1 or box.y0 < page.y0 - 1 or box.x1 > page.x1 + 1 or box.y1 > page.y1 + 1:
            issues.append(f"CUT_TEXT: {name}")
    return issues


def save(fig, *paths):
    """Check, then write every path (.svg, .png or .pdf) at the size on the slide."""
    issues = check(fig)
    if issues:
        raise ValueError("SLIDE_PLOT_FAIL\n- " + "\n- ".join(issues))
    for path in paths:
        fig.savefig(path)
        print(f"PLOT {path}")
