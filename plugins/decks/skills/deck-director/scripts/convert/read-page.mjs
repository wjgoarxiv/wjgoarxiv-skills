// Runs inside the page: what the finished slide shows, in painting order, as boxes, pictures, text
// fragments and "shots". A shot is a thing PowerPoint cannot draw; it is captured as a picture later.
export function readPage() {
  const W = 1280, H = 720, SIDES = ["Top", "Right", "Bottom", "Left"];
  const slide = document.querySelector(".slide.on");
  const all = [slide, ...slide.querySelectorAll("*")];
  const index = new Map(all.map((e, i) => [e, i]));
  const items = [], shots = [], strings = [];
  const css = (e, pseudo) => getComputedStyle(e, pseudo);
  const px = (v) => parseFloat(v) || 0;
  const shown = (c) => c.visibility !== "hidden" && c.display !== "none";
  /** The element and its ancestors up to the slide. */
  const chain = (e) => { const out = []; for (let x = e; x; x = x.parentElement) { out.push(x); if (x === slide) break; } return out; };
  const opacity = (e) => chain(e).reduce((o, x) => o * Number(css(x).opacity), 1);
  const split = (s) => {
    const out = [];
    let depth = 0, part = "";
    for (const c of s) {
      if (c === "(") depth++;
      if (c === ")") depth--;
      if (c === "," && !depth) { out.push(part.trim()); part = ""; } else part += c;
    }
    if (part.trim()) out.push(part.trim());
    return out;
  };
  const COLOUR = /(?:rgba?|color)\([^)]*\)/u;
  const colour = (s) => {
    const plain = s.match(/rgba?\(([^)]+)\)/u), wide = s.match(/color\(srgb ([^)]+)\)/u);
    const p = (plain ?? wide)?.[1].split(/[ ,/]+/u).filter(Boolean).map(Number);
    return p ? [...p.slice(0, 3).map((v) => (plain ? v : v * 255)), p[3] ?? 1] : null;
  };
  const visible = (c) => c && c[3] > 0;
  /** A linear gradient with percentages, or null when it needs a capture. */
  const gradient = (s) => {
    const parts = split(s.match(/^linear-gradient\((.*)\)$/su)?.[1] ?? "");
    if (!parts.length) return null;
    let angle = 180;
    const deg = parts[0].match(/^(-?[\d.]+)deg$/u);
    if (deg) { angle = Number(deg[1]); parts.shift(); } else if (parts[0].startsWith("to ")) {
      angle = { "to right": 90, "to left": 270, "to top": 0, "to bottom": 180 }[parts.shift()];
      if (angle === undefined) return null;
    }
    const stops = [];
    for (const p of parts) {
      const c = colour(p), at = [...p.replace(COLOUR, "").matchAll(/(-?[\d.]+)(%|\w+)/gu)];
      if (!c || at.some((m) => m[2] !== "%")) return null;
      if (at.length) for (const m of at) stops.push([Number(m[1]), c]); else stops.push([null, c]);
    }
    if (stops.length < 2) return null;
    stops[0][0] ??= 0;
    stops.at(-1)[0] ??= 100;
    for (let i = 1; i < stops.length; i++) {
      if (stops[i][0] !== null) continue;
      let j = i;
      while (stops[j][0] === null) j++;
      const from = stops[i - 1][0], step = (stops[j][0] - from) / (j - i + 1);
      for (let k = i; k < j; k++) stops[k][0] = from + step * (k - i + 1);
    }
    return { angle, stops };
  };
  /** Corner radii in the order top left, top right, bottom right, bottom left. */
  const radii = (c, r) => ["TopLeft", "TopRight", "BottomRight", "BottomLeft"].map((k) => {
    const v = c[`border${k}Radius`].split(" ")[0];
    return Math.min(v.endsWith("%") ? px(v) / 100 * Math.min(r.width, r.height) : px(v), r.width / 2, r.height / 2);
  });
  /** The rectangle left by every clipping ancestor, and the rounded ones among them. */
  const clipOf = (e) => {
    const out = { box: [0, 0, W, H], round: [] };
    if (e === slide) return out;
    for (const x of chain(e.parentElement)) {
      const c = css(x);
      if (!/hidden|clip|auto|scroll/u.test(c.overflowX + c.overflowY)) continue;
      const r = x.getBoundingClientRect(), [t, ri, b, l] = SIDES.map((k) => px(c[`border${k}Width`]));
      const q = [r.left + l, r.top + t, r.right - ri, r.bottom - b], rad = radii(c, r).map((v) => Math.max(0, v - Math.max(l, t)));
      if (Math.max(...rad) > 0) out.round.push({ rad, box: q });
      out.box = [Math.max(out.box[0], q[0]), Math.max(out.box[1], q[1]), Math.min(out.box[2], q[2]), Math.min(out.box[3], q[3])];
    }
    return out;
  };
  /** Corner radii a visible rectangle gets from its rounded ancestors; null when one cuts it elsewhere. */
  const cutBy = (round, v) => {
    const out = [0, 0, 0, 0];
    for (const g of round) for (let k = 0; k < 4; k++) {
      const x = k % 3 ? 2 : 0, y = k < 2 ? 1 : 3, r = g.rad[k];
      const dx = Math.abs(v[x] - g.box[x]), dy = Math.abs(v[y] - g.box[y]);
      if (dx < 0.7 && dy < 0.7) out[k] = Math.max(out[k], r);
      else if (dx < r && dy < r && Math.hypot(r - dx, r - dy) > r + 0.2) return null;
    }
    return out;
  };
  const turned = (e) => chain(e).some((x) => {
    if (x === slide) return false;
    const c = css(x), m = new DOMMatrix(c.transform === "none" ? "" : c.transform);
    return Math.abs(m.b) > 0.003 || Math.abs(m.c) > 0.003 || !m.is2D || (c.rotate !== "none" && !/^0(?:deg)?$/u.test(c.rotate));
  });
  const upright = (e) => css(e).writingMode === "horizontal-tb";
  const words = (e) => (e.innerText ?? e.textContent ?? "").replace(/\s+/gu, " ").trim();

  const shoot = (e, kind, [l, t, r, b], pad, more = {}) => {
    const x = Math.max(0, Math.floor(l - pad)), y = Math.max(0, Math.floor(t - pad));
    const at = [x, y, Math.min(W, Math.ceil(r + pad)) - x, Math.min(H, Math.ceil(b + pad)) - y];
    if (at[2] < 1 || at[3] < 1) return;
    const id = shots.push({ kind, at }) - 1;
    e.setAttribute(`data-shot-${id}`, "");
    items.push({ type: "shot", id, kind, el: index.get(e), alt: "", ...more });
  };
  const edges = (r) => [r.left, r.top, r.right, r.bottom];

  const box = (e, c) => {
    const bg = colour(c.backgroundColor) ?? [0, 0, 0, 0], layers = c.backgroundImage === "none" ? [] : split(c.backgroundImage);
    const shadows = c.boxShadow === "none" ? [] : split(c.boxShadow).map((s) => {
      const [x, y, blur, spread = 0] = s.replace(COLOUR, "").match(/-?[\d.]+px/gu).map(px);
      return { colour: colour(s), x, y, blur, spread, inset: /inset/u.test(s) };
    }).filter((s) => visible(s.colour));
    const width = SIDES.map((k) => (c[`border${k}Style`] === "none" ? 0 : px(c[`border${k}Width`]))), line = SIDES.map((k) => colour(c[`border${k}Color`])), style = SIDES.map((k) => c[`border${k}Style`]);
    const bordered = width.some((w, i) => w && visible(line[i]));
    if (!visible(bg) && !layers.length && !shadows.length && !bordered) return;
    const rects = (c.display === "inline" ? [...e.getClientRects()] : [e.getBoundingClientRect()]).filter((r) => r.width >= 0.3 && r.height >= 0.3);
    if (!rects.length) return;
    const fills = layers.map(gradient), o = opacity(e), clip = clipOf(e);
    const even = width.every((w) => w === width[0]) && line.every((x) => String(x) === String(line[0])) && style.every((s) => s === style[0]);
    const inner = shadows.filter((s) => s.inset), ring = inner.filter((s) => !s.x && !s.y && !s.blur && s.spread > 0), outer = shadows.filter((s) => !s.inset);
    const round = Math.max(...radii(c, rects[0])) > 0;
    const hard = turned(e) || c.clipPath !== "none" || (c.maskImage && c.maskImage !== "none") || c.filter !== "none" || layers.length > 1 || fills.some((g) => !g)
      || (layers.length && (c.backgroundSize !== "auto" || (visible(bg) && fills[0].stops.some((s) => s[1][3] < 1))))
      || inner.length > ring.length || ring.length > 1 || (bordered && (!even && round || style.some((s, i) => width[i] && !/solid|dashed/u.test(s))))
      || (bordered && (rects[0].width - width[1] - width[3] < 0.6 || rects[0].height - width[0] - width[2] < 0.6) && width.filter(Boolean).length > 1);
    if (hard) return shoot(e, "box", edges(e.getBoundingClientRect()), Math.min(60, Math.max(2, ...outer.map((s) => s.blur * 1.2 + s.spread + Math.max(Math.abs(s.x), Math.abs(s.y))))));
    for (const r of rects) {
      const v = [Math.max(r.left, clip.box[0]), Math.max(r.top, clip.box[1]), Math.min(r.right, clip.box[2]), Math.min(r.bottom, clip.box[3])];
      if (v[2] - v[0] < 0.3 || v[3] - v[1] < 0.3) continue;
      items.push({ type: "box", el: index.get(e), box: v, full: edges(r), rad: radii(c, r), cut: cutBy(clip.round, v) ?? [0, 0, 0, 0], bg, gradient: fills[0] ?? null, ring: ring[0] ?? null, outer, width, line, dashed: style.map((s) => s === "dashed"), even, opacity: o });
    }
  };

  const pseudo = (e, which) => {
    const c = css(e, which);
    if (!c.content || c.content === "none" || c.content === "normal" || !shown(c) || c.opacity === "0") return;
    const said = c.content.match(/^"(.*)"$/su)?.[1] ?? "";
    if (!said.trim() && !/^url/u.test(c.content) && !visible(colour(c.backgroundColor)) && c.backgroundImage === "none" && c.boxShadow === "none" && !SIDES.some((k) => c[`border${k}Style`] !== "none" && px(c[`border${k}Width`]))) return;
    shoot(e, which === "::before" ? "before" : "after", [0, 0, W, H], 0, { alt: said.trim() });
  };

  const ink = document.createElement("canvas").getContext("2d");
  const fontOf = (c) => `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
  const ascent = (c) => { ink.font = fontOf(c); return ink.measureText("가Hx").fontBoundingBoxAscent; };
  /** Width as PowerPoint sets it, without kerning, and the kerning of each pair that is wide enough to see. */
  const setting = (c, s, size) => {
    ink.font = fontOf(c);
    const wide = (t, k) => { ink.fontKerning = k; return ink.measureText(t).width; };
    const chars = [...s];
    const kern = size < 20 ? [] : chars.map((ch, i) => { const pair = ch + (chars[i + 1] ?? ""); const d = /^[!-~]{2}$/u.test(pair) ? wide(pair, "normal") - wide(pair, "none") : 0; return Math.abs(d) > 0.05 * size ? d : 0; });
    return { natural: wide(s, "none"), kern };
  };

  const text = (n) => {
    const p = n.parentElement, c = css(p), o = opacity(p);
    if (!n.data.trim() || !shown(c) || o < 0.02) return;
    const svg = p.closest("text"), clip = clipOf(p).box;
    let block = p, last = n;
    while (!svg && /^(?:inline|contents)$/u.test(css(block).display) && block !== slide) { last = block; block = block.parentElement; }
    // In a flex or grid box every child is its own line of text; elsewhere the block is one flow.
    const key = svg ? `s${index.get(svg)}` : /flex|grid/u.test(css(block).display) ? `f${index.get(block)}.${[...block.childNodes].indexOf(last)}` : `b${index.get(block)}`;
    const zoom = svg ? svg.getScreenCTM().d : 1, size = px(c.fontSize), range = document.createRange(), runs = [];
    let at = 0;
    for (const ch of n.data) {
      range.setStart(n, at);
      range.setEnd(n, at += ch.length);
      const space = /\s/u.test(ch), q = [...range.getClientRects()].filter((r) => r.width > 0 || !space).at(-1);
      if (!q) continue;
      const run = runs.at(-1);
      if (run && q.left >= run.x1 - 2.5 && Math.abs(q.top - run.top) < q.height * 0.4) { run.text += space ? " " : ch; run.x1 = q.right; } else runs.push({ text: space ? " " : ch, x0: q.left, x1: q.right, top: q.top, h: q.height });
    }
    const script = p.closest("sub, sup"), painted = colour(svg ? c.fill : c.webkitTextFillColor) ?? colour(c.color);
    const own = visible(painted) || c.backgroundClip !== "text" ? painted : gradient(c.backgroundImage)?.stops[0][1] ?? colour(c.color);
    for (const r of runs) {
      if (r.top + r.h < clip[1] + 2 || r.top > clip[3] - 2 || r.x1 < clip[0] + 1 || r.x0 > clip[2] - 1) continue;
      if (c.textTransform === "uppercase") r.text = r.text.toUpperCase();
      const { natural, kern } = setting(c, r.text, size);
      items.push({
        type: "text", key, el: index.get(p), title: Boolean(p.closest('[data-role="title"]')), ...r, base: r.top + ascent(c) * zoom, size: size * zoom, natural: natural * zoom, kern: kern.map((v) => v * zoom),
        weight: Number(c.fontWeight), italic: c.fontStyle === "italic", family: split(c.fontFamily)[0].replace(/["']/gu, ""), colour: own, opacity: o, underline: /underline/u.test(c.textDecorationLine),
        script: script ? { size: px(css(script.parentElement).fontSize) * zoom } : null, align: svg ? { middle: "center", end: "right" }[c.textAnchor] ?? "left" : c.textAlign,
      });
    }
  };

  const picture = (e, c) => {
    const r = e.getBoundingClientRect(), o = opacity(e), clip = clipOf(e), video = e.tagName === "VIDEO", src = e.currentSrc || e.src;
    if (r.width < 0.5 || r.height < 0.5) return;
    const effects = turned(e) || chain(e).some((x) => { const q = css(x); return x !== slide && (q.filter !== "none" || (q.maskImage && q.maskImage !== "none") || q.clipPath !== "none" || q.mixBlendMode !== "normal"); });
    const multiply = chain(e).some((x) => css(x).mixBlendMode === "multiply");
    const [nw, nh] = video ? [e.videoWidth, e.videoHeight] : [e.naturalWidth, e.naturalHeight], [t, ri, b, l] = SIDES.map((k) => px(c[`border${k}Width`]));
    const w = r.width - l - ri, h = r.height - t - b;
    const k = { cover: Math.max(w / nw, h / nh), contain: Math.min(w / nw, h / nh), "scale-down": Math.min(w / nw, h / nh, 1), none: 1 }[c.objectFit];
    const [iw, ih] = k ? [nw * k, nh * k] : [w, h];
    const place = c.objectPosition.split(" ").map((v, i) => (v.endsWith("%") ? [w - iw, h - ih][i] * px(v) / 100 : px(v)));
    const image = [r.left + l + place[0], r.top + t + place[1]];
    const v = [Math.max(image[0], r.left + l, clip.box[0]), Math.max(image[1], r.top + t, clip.box[1]), Math.min(image[0] + iw, r.right - ri, clip.box[2]), Math.min(image[1] + ih, r.bottom - b, clip.box[3])];
    if (v[2] - v[0] < 0.5 || v[3] - v[1] < 0.5) return;
    const cut = cutBy([...clip.round, { rad: radii(c, r), box: edges(r) }], v), alt = e.getAttribute("alt") ?? e.getAttribute("aria-label") ?? "";
    const crop = [(v[0] - image[0]) / iw, (v[1] - image[1]) / ih, (image[0] + iw - v[2]) / iw, (image[1] + ih - v[3]) / ih];
    if (video) {
      box(e, c);
      if (!e.poster) { shoot(e, "picture", v, 0); items.pop(); }
      items.push({ type: "film", el: index.get(e), src: e.currentSrc, poster: e.poster || null, shot: e.poster ? null : shots.length - 1, alt, box: v, crop, rad: cut ?? [0, 0, 0, 0], opacity: o, dur: Math.round(e.duration * 1000) });
      return;
    }
    if (!nw || effects || !cut || /\.svg(?:$|[?#])|^data:/iu.test(src) || px(c.paddingTop) || px(c.paddingLeft) || c.boxShadow !== "none" || c.backgroundImage !== "none" || (c.objectViewBox && c.objectViewBox !== "none")) {
      return shoot(e, "picture", edges(r), effects || c.boxShadow !== "none" ? 40 : 0, { alt, src, multiply });
    }
    box(e, c);
    items.push({ type: "picture", el: index.get(e), src, alt, box: v, crop, rad: cut, opacity: o });
  };

  const layer = (c) => { const z = c.zIndex === "auto" ? 0 : Number(c.zIndex); return z < 0 ? -1 : z > 0 ? 2 + z : c.position !== "static" || c.transform !== "none" || Number(c.opacity) < 1 ? 1 : 0; };
  const walk = (e) => {
    const c = css(e), tag = e.tagName.toLowerCase();
    if (c.display === "none" || tag === "script" || tag === "style") return;
    const seen = shown(c) && opacity(e) > 0.02;
    if (seen && e !== slide && (turned(e) || !upright(e)) && words(e) && !e.closest("svg")) {
      const r = [e, ...e.querySelectorAll("*")].map((x) => x.getBoundingClientRect()).filter((q) => q.width);
      return shoot(e, "whole", [Math.min(...r.map((q) => q.left)), Math.min(...r.map((q) => q.top)), Math.max(...r.map((q) => q.right)), Math.max(...r.map((q) => q.bottom))], 10, { alt: words(e) });
    }
    if (seen && tag === "svg") {
      box(e, c);
      const nodes = [...e.querySelectorAll("text")].filter((t) => { const m = t.getScreenCTM(); return Math.abs(m.b) < 0.01 && Math.abs(m.c) < 0.01; });
      for (const t of nodes) t.setAttribute("data-live-text", "");
      if (e.querySelector("*")) shoot(e, "svg", edges(e.getBoundingClientRect()), c.overflow === "visible" ? 20 : 0, { alt: e.getAttribute("aria-label") ?? e.querySelector("title")?.textContent ?? "", loose: [...e.querySelectorAll("text:not([data-live-text])")].map(words).join(" ") });
      for (const t of nodes) { const w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); while (w.nextNode()) text(w.currentNode); }
      return;
    }
    if (seen && (tag === "img" || tag === "video")) return picture(e, c);
    if (seen) box(e, c);
    if (seen && c.display === "list-item" && c.listStyleType !== "none") {
      const m = css(e, "::marker"), r = e.getBoundingClientRect(), number = `${[...e.parentElement.children].indexOf(e) + 1}.`;
      e.style.setProperty("--marker", m.color);
      shoot(e, "marker", [r.left - 60, r.top - 4, r.left + 30, r.top + Math.min(r.height, 60) + 4], 0, { disc: c.listStyleType === "disc", text: number, natural: setting(c, number, 0).natural, size: px(c.fontSize), weight: Number(m.fontWeight) || 400, family: split(c.fontFamily)[0].replace(/["']/gu, ""), colour: colour(m.color), opacity: opacity(e) });
    }
    const kids = [...e.childNodes].filter((n) => n.nodeType === 1 || n.nodeType === 3).map((n, i) => [n.nodeType === 3 ? 0 : layer(css(n)), i, () => (n.nodeType === 3 ? text(n) : walk(n))]);
    if (seen) for (const [which, i] of [["::before", -1], ["::after", Infinity]]) kids.push([layer(css(e, which)), i, () => pseudo(e, which)]);
    for (const [, , draw] of kids.sort((a, b) => a[0] - b[0] || a[1] - b[1])) draw();
  };

  // What a reader of the page sees as text, taken apart from the walk above so the result can be checked against it.
  const w = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const e = w.currentNode.parentElement, r = document.createRange();
    r.selectNodeContents(w.currentNode);
    if (w.currentNode.data.trim() && shown(css(e)) && opacity(e) > 0.02 && r.getBoundingClientRect().width > 0 && !e.closest("script, style, title, desc")) strings.push({ text: w.currentNode.data.trim(), picture: turned(e) || !upright(e) || Boolean(e.closest("svg")) && Math.abs(e.closest("text")?.getScreenCTM().b ?? 0) >= 0.01 });
  }
  walk(slide);
  // What enters together: a highlight, else the part marked data-in, else the outermost painted card, else the thing itself.
  const painted = new Set(items.filter((i) => i.type === "box" && (i.box[2] - i.box[0]) * (i.box[3] - i.box[1]) < W * H / 2).map((i) => i.el));
  for (const i of items) {
    const e = all[i.el], mark = e.closest("[data-at]"), own = mark ?? e.closest("[data-in]"), card = chain(e).findLast((x) => x !== slide && painted.has(index.get(x)));
    i.card = i.el === 0 && i.type !== "text" ? null : own ? index.get(own) : card ? index.get(card) : i.key ?? i.el;
    i.at = mark ? Math.round(Number(mark.dataset.at) * 1000) : null;
    i.step = own ? Number(own.dataset.step ?? 0) : null;
  }
  return { items, shots, strings };
}

/** With html[data-iso=<kind>] only the marked element is painted, on nothing. */
export const ISOLATE = `
html[data-iso], html[data-iso] body, html[data-iso] .slide { background: transparent !important; }
html[data-iso] *, html[data-iso] *::before, html[data-iso] *::after { visibility: hidden !important; }
html[data-iso=box] [data-only], html[data-iso=picture] [data-only], html[data-iso=svg] [data-only], html[data-iso=svg] [data-only] *,
html[data-iso=whole] [data-only], html[data-iso=whole] [data-only] *, html[data-iso=whole] [data-only]::before, html[data-iso=whole] [data-only]::after, html[data-iso=whole] [data-only] *::before, html[data-iso=whole] [data-only] *::after,
html[data-iso=marker] [data-only], html[data-iso=before] [data-only]::before, html[data-iso=after] [data-only]::after { visibility: visible !important; }
html[data-iso=svg] [data-only] [data-live-text], html[data-iso=svg] [data-only] [data-live-text] * { visibility: hidden !important; }
html[data-iso=box] [data-only], html[data-iso=marker] [data-only] { color: transparent !important; -webkit-text-fill-color: transparent !important; }
html[data-iso=marker] [data-only] { background: none !important; border-color: transparent !important; box-shadow: none !important; }
html[data-iso=marker] [data-only]::marker { color: var(--marker) !important; -webkit-text-fill-color: var(--marker) !important; }`;
