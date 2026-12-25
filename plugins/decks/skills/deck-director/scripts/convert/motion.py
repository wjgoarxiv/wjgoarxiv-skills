"""PowerPoint motion for a converted slide: entrances that start by themselves, and a film with highlights.

animate(slide, entrances, film)
  entrances  [{"id", "kind": "fade" | "rise", "delay", "dur"}, ...]   milliseconds after the slide opens
  film       {"id", "dur", "marks": {at: [id, ...]}}                  the shapes that come up at `at` ms of the film

The entrances and the film stand in the main sequence, so one key press leaves the slide. The marks hang
on bookmarks of the film, outside the main sequence: a mark still to come never holds the slide back.
"""
from __future__ import annotations

import itertools

from lxml import etree

A = "http://schemas.openxmlformats.org/drawingml/2006/main"
P = "http://schemas.openxmlformats.org/presentationml/2006/main"
P14 = "http://schemas.microsoft.com/office/powerpoint/2010/main"
MC = "http://schemas.openxmlformats.org/markup-compatibility/2006"
NS = {"a": A, "p": P, "p14": P14}
RISE = 8 / 720  # of the slide height, as in deck.css
MARK = 250


def target(shape: int) -> str:
    return f'<p:tgtEl><p:spTgt spid="{shape}"/></p:tgtEl>'


def entrance(ids, e: dict, group: int | None, node: str = "withEffect") -> str:
    rise, dur, on = e["kind"] == "rise", int(e["dur"]), target(e["id"])
    build = "" if group is None else f' grpId="{group}"'
    out = (f'<p:par><p:cTn id="{next(ids)}" presetID="{42 if rise else 10}" presetClass="entr" presetSubtype="0" fill="hold"{build} nodeType="{node}">'
           f'<p:stCondLst><p:cond delay="{int(e["delay"])}"/></p:stCondLst><p:childTnLst>'
           f'<p:set><p:cBhvr><p:cTn id="{next(ids)}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>{on}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>'
           f'<p:animEffect transition="in" filter="fade"><p:cBhvr><p:cTn id="{next(ids)}" dur="{dur}"/>{on}</p:cBhvr></p:animEffect>')
    if rise:
        out += (f'<p:anim calcmode="lin" valueType="num"><p:cBhvr additive="base"><p:cTn id="{next(ids)}" dur="{dur}" decel="100000" fill="hold"/>{on}<p:attrNameLst><p:attrName>ppt_y</p:attrName></p:attrNameLst></p:cBhvr>'
                f'<p:tavLst><p:tav tm="0"><p:val><p:strVal val="#ppt_y+{RISE:.5f}"/></p:val></p:tav><p:tav tm="100000"><p:val><p:strVal val="#ppt_y"/></p:val></p:tav></p:tavLst></p:anim>')
    return out + "</p:childTnLst></p:cTn></p:par>"


def on_mark(film: int, name: str) -> str:
    return f'<p:cond evt="onMediaBookmark" delay="0"><p:tgtEl><p14:bmkTgt spid="{film}" bmkName="{name}"/></p:tgtEl></p:cond>'


def highlight(ids, film: int, name: str, marks: list[tuple[int, int | None]]) -> str:
    cond = on_mark(film, name)
    shown = "".join(entrance(ids, {"id": i, "kind": "fade", "delay": 0, "dur": MARK}, group, "withEffect" if k else "clickEffect") for k, (i, group) in enumerate(marks))
    return (f'<p:seq concurrent="1" nextAc="seek"><p:cTn id="{next(ids)}" restart="whenNotActive" fill="hold" evtFilter="cancelBubble" nodeType="interactiveSeq"><p:stCondLst>{cond}</p:stCondLst>'
            f'<p:endSync evt="end" delay="0"><p:rtn val="all"/></p:endSync><p:childTnLst><p:par><p:cTn id="{next(ids)}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
            f'<p:par><p:cTn id="{next(ids)}" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>{shown}'
            f'</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn><p:nextCondLst>{cond}</p:nextCondLst></p:seq>')


def paints(shape) -> bool:
    """PowerPoint wants to know whether a shape has more than text to show."""
    text = any((t.text or "").strip() for t in shape.iterfind("p:txBody//a:t", NS))
    return not text or any(shape.find(f"p:spPr/{pre}a:{fill}", NS) is not None for pre in ("", "a:ln/") for fill in ("solidFill", "gradFill"))


def animate(slide, entrances: list[dict], film: dict | None = None) -> None:
    sld = slide._element
    for old in sld.findall(f"{{{P}}}timing"):
        sld.remove(old)
    if not entrances and not film:
        return
    shapes = {int(e.find("*/p:cNvPr", NS).get("id")): e for e in sld.cSld.spTree if e.find("*/p:cNvPr", NS) is not None}
    ids, builds, main, after = itertools.count(5), "", "", ""

    def group(shape: int) -> int | None:
        nonlocal builds
        if shapes[shape].tag != f"{{{P}}}sp":
            return None  # only a plain shape has an entry in the build list
        ground = ' animBg="1"' if paints(shapes[shape]) else ""
        builds += f'<p:bldP spid="{shape}" grpId="0"{ground}/>'
        return 0

    for e in sorted(entrances, key=lambda e: e["delay"]):
        main += entrance(ids, e, group(e["id"]))
    if film:
        main += (f'<p:par><p:cTn id="{next(ids)}" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="withEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
                 f'<p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="{next(ids)}" dur="{int(film["dur"])}" fill="hold"/>{target(film["id"])}</p:cBhvr></p:cmd></p:childTnLst></p:cTn></p:par>')
        media = shapes[film["id"]].find(f".//{{{P14}}}media")
        marks = etree.SubElement(media, f"{{{P14}}}bmkLst") if film["marks"] else None
        for k, (at, marked) in enumerate(sorted(film["marks"].items()), 1):
            etree.SubElement(marks, f"{{{P14}}}bmk", name=f"강조 {k}", time=str(int(at)))
            after += highlight(ids, film["id"], f"강조 {k}", [(i, group(i)) for i in marked])
        # fill="hold" keeps the last picture of the film
        after += f'<p:video><p:cMediaNode vol="80000"><p:cTn id="{next(ids)}" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn>{target(film["id"])}</p:cMediaNode></p:video>'
    timing = etree.fromstring(
        f'<p:timing xmlns:p="{P}" xmlns:a="{A}" xmlns:p14="{P14}"><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
        '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst><p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>'
        # onBegin starts the sequence without a key press
        '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst><p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst>'
        f'<p:childTnLst>{main}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
        f'<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>{after}</p:childTnLst></p:cTn></p:par></p:tnLst>{f"<p:bldLst>{builds}</p:bldLst>" if builds else ""}</p:timing>',
        sld.getroottree().parser)
    if film and film["marks"]:  # the bookmark target belongs to PowerPoint 2010 and later
        wrap = etree.fromstring(f'<mc:AlternateContent xmlns:mc="{MC}"><mc:Choice xmlns:p14="{P14}" Requires="p14"/><mc:Fallback/></mc:AlternateContent>')
        wrap[0].append(timing)
        timing = wrap
    ext = sld.find(f"{{{P}}}extLst")
    if ext is not None:
        ext.addprevious(timing)
    else:
        sld.append(timing)
