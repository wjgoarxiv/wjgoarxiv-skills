/** Runs inside the page: puts the measuring tools on window.deckCheck. It must not use anything outside itself. */
export function install() {
  const slide = () => document.querySelector(".slide.on");
  const tidy = (s) => s.replace(/\s+/gu, " ").trim();
  const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
  const box = (r) => [r.left, r.top, r.right, r.bottom];
  const meet = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
  const join = (a, b) => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : b);
  const area = (b) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);

  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  pen.canvas.width = pen.canvas.height = 1;
  const colours = new Map();
  /** Any CSS colour as [r, g, b, alpha 0 to 1]. */
  const rgba = (css) => {
    if (!colours.has(css)) {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = "#000";
      pen.fillStyle = css;
      pen.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
      colours.set(css, [r, g, b, a / 255]);
    }
    return colours.get(css);
  };

  const parents = function* (el) {
    const end = slide().parentElement;
    for (let e = el; e && e !== end; e = e.parentElement) yield e;
  };
  const opacity = (el) => [...parents(el)].reduce((o, e) => o * Number(getComputedStyle(e).opacity), 1);
  const shown = (el) => el.checkVisibility({ visibilityProperty: true }) && opacity(el) > 0.05;
  /** The part of the page the ancestors of an element leave visible. */
  const window_ = (el) => {
    let b = [-1e6, -1e6, 1e6, 1e6];
    for (const e of parents(el)) if (e !== el && /hidden|clip|auto|scroll/u.test(getComputedStyle(e).overflow)) b = meet(b, box(e.getBoundingClientRect()));
    return b;
  };
  /** data-ok="CODE: reason; CODE: reason" on the element or above it. */
  const accepted = (el) => {
    const out = {};
    for (const e of parents(el)) for (const part of (e.dataset?.ok ?? "").split(";")) {
      const m = part.match(/^\s*([A-Z]+):\s*(\S.*)$/u);
      if (m) out[m[1]] ??= m[2].trim();
    }
    return out;
  };
  const label = (el) => {
    const cls = typeof el.className === "string" && el.className.trim() ? `.${el.className.trim().split(/\s+/u)[0]}` : "";
    return `${el.tagName.toLowerCase()}${cls}${el.dataset?.role ? `[${el.dataset.role}]` : ""}`;
  };
  const holder = (node) => {
    let e = node.parentElement;
    if (e.closest("svg")) return e.closest("text") ?? e;
    while (e !== slide() && /^(?:inline|contents|ruby.*)$/u.test(getComputedStyle(e).display)) e = e.parentElement;
    return e;
  };

  function* textNodes() {
    const walk = document.createTreeWalker(slide(), NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      const e = n.parentElement;
      if (!n.data.trim() || /^(?:script|style|template|title|desc)$/iu.test(e.tagName) || !shown(e)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
      if (rects.length) yield { node: n, el: e, rects };
    }
  }

  /** Wait until the pictures are in and everything that ends has ended. */
  const settle = async (ms) => {
    const until = performance.now() + 6000;
    await Promise.race([wait(6000), Promise.all([document.fonts.ready, ...[...slide().querySelectorAll("img")].map((i) => i.decode().catch(() => {}))])]);
    await wait(ms);
    const running = () => document.getAnimations().some((a) => a.playState === "running" && a.effect?.getComputedTiming().endTime !== Infinity);
    // A counter driven by script is no animation the browser knows of: wait until the text has stood still too.
    let last = seen();
    let since = performance.now();
    while (performance.now() < until && (running() || performance.now() - since < 200)) {
      await wait(50);
      const now = seen();
      if (now !== last) [last, since] = [now, performance.now()];
    }
  };

  const seen = () => tidy([...textNodes()].map((t) => t.node.data).join(" "));
  const at = () => [...document.querySelectorAll(".slide")].indexOf(slide()) + 1;

  const hideText = (on) => {
    document.getElementById("deck-check-hide")?.remove();
    if (!on) return;
    const s = document.createElement("style");
    s.id = "deck-check-hide";
    s.textContent = ".slide *, .slide { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; text-decoration-color: transparent !important; transition: none !important; }";
    document.head.append(s);
  };

  const pictures = () => {
    const out = [];
    for (const el of slide().querySelectorAll("*")) {
      const tag = el.tagName.toLowerCase();
      if (el.parentElement.closest("svg")) continue;
      const c = getComputedStyle(el);
      const back = c.backgroundImage.match(/url\("([^"]+)"\)/u)?.[1];
      if (!["img", "video", "canvas", "svg"].includes(tag) && !back) continue;
      if (!shown(el)) continue;
      const src = tag === "img" ? el.currentSrc || el.src : tag === "video" ? el.currentSrc || el.poster : back ?? "";
      const name = src.startsWith("data:") || !src ? `(${tag})` : decodeURIComponent(src.split(/[?#]/u)[0].split("/").pop());
      const r = el.getBoundingClientRect();
      const b = box(r);
      const row = { name, src: src.slice(0, 400), tag, box: b, ok: accepted(el), broken: false, visible: 1, scale: null };
      out.push(row);
      if (tag === "img" && el.complete && !el.naturalWidth) {
        row.broken = true;
        continue;
      }
      if (area(b) < 1) {
        out.pop();
        continue;
      }
      const nw = tag === "img" ? el.naturalWidth : tag === "video" ? el.videoWidth : 0;
      const nh = tag === "img" ? el.naturalHeight : tag === "video" ? el.videoHeight : 0;
      if (nw && nh) {
        const w = r.width / nw;
        const h = r.height / nh;
        const k = { cover: Math.max(w, h), contain: Math.min(w, h), "scale-down": Math.min(1, w, h), none: 1 }[c.objectFit];
        if (c.objectFit === "cover" || c.objectFit === "none") row.visible = Math.min(1, w / k) * Math.min(1, h / k);
        if (!/\.svg$/iu.test(name) && !src.startsWith("data:image/svg")) row.scale = k ?? Math.max(w, h);
        row.pixels = [nw, nh];
      }
      row.visible *= area(meet(b, window_(el))) / area(b);
    }
    return out;
  };

  const measure = () => {
    const s = slide();
    const blocks = [];
    const index = new Map();
    for (const { node, el, rects } of textNodes()) {
      const h = holder(node);
      if (!index.has(h)) {
        index.set(h, blocks.length);
        blocks.push({ el: h, where: label(h), role: h.closest("[data-role]:not([data-role=card])")?.dataset.role ?? null, svg: Boolean(h.closest("svg")), quiet: Boolean(h.closest("[aria-hidden=true]")), ok: accepted(h), runs: [] });
      }
      const c = getComputedStyle(el);
      const svg = el.closest("svg");
      const size = parseFloat(c.fontSize) * (svg ? Math.abs(el.getScreenCTM?.()?.a ?? 1) : 1);
      const open = window_(el);
      let cut = 0;
      const visible = [];
      for (const r of rects) {
        // The inline box is taller than its letters: keep nine tenths of the font size around its middle.
        const mid = (r.top + r.bottom) / 2;
        const half = Math.min(r.height, size * 0.9) / 2;
        const b = [r.left, mid - half, r.right, mid + half];
        cut = Math.max(cut, open[0] - b[0], open[1] - b[1], b[2] - open[2], b[3] - open[3]);
        const v = meet(b, open);
        if (v[2] > v[0] && v[3] > v[1]) visible.push(v);
      }
      const colour = rgba(svg ? c.fill : c.webkitTextFillColor || c.color);
      blocks[index.get(h)].runs.push({
        text: node.data, size, bold: Number(c.fontWeight) >= 600, colour: [...colour.slice(0, 3), colour[3] * opacity(el)],
        small: Boolean(el.closest("sub, sup")), fact: Boolean(el.closest("[data-fact]")), cut, rects: visible,
      });
    }
    for (const b of blocks) {
      b.text = tidy(b.runs.map((r) => r.text).join(""));
      b.loose = tidy(b.runs.map((r) => (r.fact ? " ¦ " : r.text)).join(""));
      b.size = b.runs.reduce((a, r) => (r.text.trim().length > a.text.trim().length ? r : a)).size;
      b.box = b.runs.flatMap((r) => r.rects).reduce(join, null);
    }

    const pics = pictures();
    const boxed = [...s.querySelectorAll("*")].filter((el) => {
      if (el.closest("svg, img, video, canvas") || !shown(el)) return false;
      const c = getComputedStyle(el);
      if (c.display === "inline" || c.display === "contents") return false;
      // A rule above or below a text is no box: it takes a ground or a line on all four sides.
      const line = ["Top", "Right", "Bottom", "Left"].every((d) => parseFloat(c[`border${d}Width`]) > 0 && c[`border${d}Style`] !== "none" && rgba(c[`border${d}Color`])[3] > 0);
      return el.dataset.role === "card" || line || rgba(c.backgroundColor)[3] > 0 || c.backgroundImage !== "none";
    }).map((el) => ({ el, box: box(el.getBoundingClientRect()) })).filter((b) => area(b.box) > 1);
    const roles = Boolean(document.querySelector(".slide [data-role]"));
    const labels = [];
    const cards = [];
    for (const { el, box: b } of boxed) {
      const c = getComputedStyle(el);
      const inside = blocks.filter((t) => el.contains(t.el) && t.box);
      const inner = boxed.filter((o) => o.el !== el && el.contains(o.el));
      const own = pics.filter((p) => !p.broken && area(meet(p.box, b)) > 0.9 * area(p.box) && area(p.box) < 0.98 * area(b));
      if (!inside.length) continue;
      const w = b[2] - b[0];
      const h = b[3] - b[1];
      const lines = new Set(inside.flatMap((t) => t.runs.flatMap((r) => r.rects.map((q) => Math.round((q[1] + q[3]) / 2 / 6)))));
      const isCard = el.dataset.role === "card";
      const first = { where: `${label(el)} "${inside[0].text.slice(0, 24)}"`, box: b, ok: accepted(el) };
      if (!isCard && inside.length === 1 && !inner.length && lines.size === 1 && h <= 120) {
        // A picture beside the text, or a shape cut by clip-path, has another middle than its box.
        if (area(meet(inside[0].box, b)) > 0 && !own.length && c.clipPath === "none") labels.push({ ...first, text: inside[0].box, across: c.textAlign === "center" });
        continue;
      }
      const wide = isCard || (!s.querySelector("[data-role=card]") && w >= 160 && h >= 80 && w * h < 0.8 * 1280 * 720);
      if (!wide) continue;
      const written = [...inside.map((t) => t.box), ...inner.map((o) => o.box)].reduce(join, null);
      const parts = own.map((p) => p.box).reduce(join, written);
      const full = own.some((p) => p.box[1] - b[1] < 4 || b[3] - p.box[3] < 4);
      const words = inside.map((t) => t.text).join(" ");
      const marks = [...el.querySelectorAll("mark")].filter(shown);
      const count = (t) => t.replace(/\s/gu, "").length;
      cards.push({
        ...first, card: isCard,
        // Beside a picture or list marks the margin is not the text's own.
        pad: { ...(parts[0] < written[0] || (/^(?:ul|ol)$/iu.test(el.tagName) && c.listStyleType !== "none") ? {} : { left: parseFloat(c.paddingLeft) }), ...(parts[2] > written[2] ? {} : { right: parseFloat(c.paddingRight) }), ...(full ? {} : { top: parts[1] - b[1], bottom: b[3] - parts[3] }) },
        hangul: (words.match(/[가-힣]/gu) ?? []).length, latin: (words.match(/[A-Za-z][A-Za-z'’-]*/gu) ?? []).length,
        keys: marks.length, marked: marks.reduce((n, m) => n + count(m.textContent), 0) / Math.max(1, count(words)),
      });
    }

    return {
      kind: s.dataset.kind ?? [...s.classList].find((n) => /^(?:cover|toc|section|divider|closing)$/u.test(n)) ?? "content", nopic: s.dataset.nopic ?? "", roles, ok: accepted(s), text: seen(), pictures: pics, labels, cards,
      alts: [...s.querySelectorAll("[alt]")].map((e) => e.alt),
      facts: [...s.querySelectorAll("[data-fact]")].map((e) => ({ id: e.dataset.fact, text: tidy(e.textContent), ok: accepted(e) })),
      blocks: blocks.map(({ el, ...b }) => ({ ...b, under: blocks.flatMap((o, i) => (o.el !== el && o.el.contains(el) ? [i] : [])) })),
    };
  };
  window.deckCheck = { settle, seen, at, hideText, measure };
}
