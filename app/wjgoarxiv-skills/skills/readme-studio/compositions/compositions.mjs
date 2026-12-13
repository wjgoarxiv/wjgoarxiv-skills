// compositions.mjs: README cover compositions that differ in structure, each a function of
// (title, line, world, mode). Every title is outlined path geometry; no text element, font reference or script.
import {
  H, M, NEUTRAL, W, checkText, drawLines, drawTitle, fitTitle, fontsFor, frame, hashSeed, n2, paletteOf, path, rng, scaleOf, setLine, textPath, titleGroup,
} from "./kit.mjs";

const rad = (deg) => (deg * Math.PI) / 180;
const polar = (cx, cy, r, deg) => [cx + r * Math.cos(rad(deg)), cy + r * Math.sin(rad(deg))];
const arc = (r, a0, a1) => {
  const [x0, y0] = polar(0, 0, r, a0);
  const [x1, y1] = polar(0, 0, r, a1);
  return `M${n2(x0)} ${n2(y0)}A${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} 1 ${n2(x1)} ${n2(y1)}`;
};
const rect = (x, y, w, h, attrs, rx = 0) => `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}"${rx ? ` rx="${rx}"` : ""} ${attrs}/>`;

function context(options) {
  const { title, line = "", kicker = "", world = NEUTRAL, mode } = options;
  checkText({ title, line, kicker });
  const s = scaleOf(world);
  const p = paletteOf(world, mode);
  const df = fontsFor(`${title}`, { weight: s.weight, width: 100 });
  const bf = fontsFor(line, { weight: 400, width: 100 });
  const lf = fontsFor(kicker + world.name, { weight: 700, width: 125 });
  const label = (text) => (s.upperMeta ? text.toUpperCase() : text);
  return { ...options, line, kicker, world, s, p, df, bf, lf, label, fonts: [...new Set([...df, ...bf, ...lf])] };
}

const labelPath = (c, text, x, y, size, anchor = "start") => textPath(c.label(text), c.lf, size, x, y, { tracking: 0.1, anchor });

// ---- poster: type over a full-bleed field -----------------------------------------------------------------

function poster(c) {
  const { p, s } = c;
  const bandTop = H - 170;
  const fit = fitTitle(c.title, c.df, s, { w: W - 2 * M, h: bandTop - 124 - 44 }, { maxLines: 3, maxSize: 440 });
  const top = bandTop - 44 - 0.2 * fit.size - fit.blockPx;
  const t = drawTitle(fit, c.df, M - Math.round(fit.size * 0.03), top);
  const lineFit = setLine(c.line, c.bf, { size: 46, minSize: 32, maxWidth: 1000 });
  const lineTop = bandTop + 12 + (170 - 12) / 2 - ((lineFit.lines.length - 1) * 1.3 * lineFit.size) / 2 + 0.35 * lineFit.size;
  const swatches = [p.accent, p["accent-2"], p.ink, p.canvas].map((fill, i) => rect(W - M - 212 + i * 56, bandTop + 12 + 79 - 22, 44, 44, `fill="${fill}" stroke="${p["line-strong"]}" stroke-width="${s.rule}"`, Math.min(s.radius, 10))).join("");
  const kicker = c.kicker ? path(labelPath(c, c.kicker, W - M, 104, 26, "end").d, `fill="${p["ink-2"]}"`) : "";
  const body = [
    rect(0, 0, W, H, `fill="${p.canvas}"`),
    rect(M, 56, 120, 14, `fill="${p.accent}"`),
    rect(M + 136, 62, W - 2 * M - 136, s.rule, `fill="${p["line-strong"]}"`),
    kicker,
    titleGroup(t.d, p.ink, [p.canvas]),
    rect(0, bandTop, W, H - bandTop, `fill="${p.sunken}"`),
    rect(0, bandTop, W, 12, `fill="${p.accent}"`),
    path(drawLines(lineFit.lines, c.bf, lineFit.size, M, lineTop), `fill="${p["ink-2"]}" data-role="line"`),
    swatches,
  ].join("\n");
  return { body, title: { fit, fill: p.ink, grounds: [p.canvas] }, line: lineFit };
}

// ---- object: a drawn instrument crossing the wordmark ----------------------------------------------------

const CX = 1130;
const CY = 400;

function objectBody(c) {
  const { p, s } = c;
  const fit = fitTitle(c.title, c.df, s, { w: W - 2 * M, h: 320 }, { maxLines: 2, maxSize: 240, prefer: 0.8 });
  const top = CY - fit.blockPx / 2;
  const t = drawTitle(fit, c.df, M - Math.round(fit.size * 0.03), top);
  const lineFit = setLine(c.line, c.bf, { size: 40, minSize: 30, maxWidth: 620 });
  const lineY = top + fit.blockPx + 0.2 * fit.size + 52;
  let ticks = "";
  for (let a = 0; a < 360; a += 6) {
    const long = a % 30 === 0;
    const [x0, y0] = polar(0, 0, 340, a);
    const [x1, y1] = polar(0, 0, long ? 372 : 354, a);
    ticks += `M${n2(x0)} ${n2(y0)}L${n2(x1)} ${n2(y1)}`;
  }
  const [nx, ny] = polar(0, 0, 340, -8);
  const [qx, qy] = polar(0, 0, 250, 142);
  const [sx, sy] = polar(0, 0, 170, 252);
  const kicker = c.kicker ? path(labelPath(c, c.kicker, M, 112, 26).d, `fill="${p["ink-2"]}"`) : "";
  const body = [
    rect(0, 0, W, H, `fill="${p.canvas}"`),
    `<circle cx="${CX}" cy="${CY}" r="250" fill="${p["accent-wash"]}"/>`,
    rect(M, CY - s.rule / 2, W - 2 * M, s.rule, `fill="${p.line}"`),
    rect(CX - s.rule / 2, 40, s.rule, H - 80, `fill="${p.line}"`),
    `<g transform="translate(${CX} ${CY})" fill="none">`,
    `<g class="turn-back">${path(ticks, `stroke="${p["ink-3"]}" stroke-width="${s.rule + 1}"`)}</g>`,
    `<g stroke-linecap="round">`,
    `<g class="turn">${path(arc(340, -78, -8), `stroke="${p.accent}" stroke-width="9"`)}<circle cx="${n2(nx)}" cy="${n2(ny)}" r="20" fill="${p.canvas}" stroke="${p.accent}" stroke-width="8"/></g>`,
    `<g class="turn-twice-back">${rect(qx - 14, qy - 14, 28, 28, `fill="${p.canvas}" stroke="${p["accent-2"]}" stroke-width="7"`, Math.min(s.radius, 8))}</g>`,
    `<g class="turn-twice">${path(arc(170, 214, 262), `stroke="${p["accent-2"]}" stroke-width="7"`)}<circle cx="${n2(sx)}" cy="${n2(sy)}" r="9" fill="${p["accent-2"]}"/></g>`,
    "</g>",
    "</g>",
    rect(M, 64, 120, 14, `fill="${p.accent}"`),
    kicker,
    titleGroup(t.d, p.ink, [p.canvas, p["accent-wash"]]),
    `<g transform="translate(${CX} ${CY})" fill="none" stroke="${p["line-strong"]}" stroke-width="${s.rule}"><circle r="340"/><circle r="250"/><circle r="170"/><circle r="90"/><circle r="300" stroke-dasharray="3 14" stroke-linecap="round"/></g>`,
    path(drawLines(lineFit.lines, c.bf, lineFit.size, M, lineY), `fill="${p["ink-2"]}" data-role="line"`),
    rect(M, H - 96, 620, s.rule, `fill="${p["line-strong"]}"`),
    rect(M, H - 108, s.rule + 1, 24, `fill="${p["line-strong"]}"`),
    rect(M + 620 - s.rule - 1, H - 108, s.rule + 1, 24, `fill="${p["line-strong"]}"`),
  ].join("\n");
  return { body, title: { fit, fill: p.ink, grounds: [p.canvas, p["accent-wash"]] }, line: lineFit };
}

const object = (c) => objectBody(c);

// The animated cover is the object composition with a style block: whole turns per loop, linear, no opacity change.
const LOOP_SECONDS = 24;
const ANIMATION_CSS = `<style>
.turn{animation:turn ${LOOP_SECONDS}s linear infinite}
.turn-back{animation:turn-back ${LOOP_SECONDS}s linear infinite}
.turn-twice{animation:turn-twice ${LOOP_SECONDS}s linear infinite}
.turn-twice-back{animation:turn-twice-back ${LOOP_SECONDS}s linear infinite}
@keyframes turn{to{transform:rotate(360deg)}}
@keyframes turn-back{to{transform:rotate(-360deg)}}
@keyframes turn-twice{to{transform:rotate(720deg)}}
@keyframes turn-twice-back{to{transform:rotate(-720deg)}}
@media (prefers-reduced-motion:reduce){.turn,.turn-back,.turn-twice,.turn-twice-back{animation:none}}
</style>`;

function animated(c) {
  const made = objectBody(c);
  return { ...made, body: `${ANIMATION_CSS}\n${made.body}` };
}

// ---- spec: an index sheet ---------------------------------------------------------------------------------

function spec(c) {
  const { p, s } = c;
  const left = 80;
  const panelX = 940;
  const fit = fitTitle(c.title, c.df, s, { w: 820, h: 330 }, { maxLines: 3, maxSize: 200, prefer: 0.85 });
  const lineFit = setLine(c.line, c.bf, { size: 40, minSize: 30, maxWidth: 780, maxLines: 3 });
  const lineBase = 706 - (lineFit.lines.length - 1) * 1.3 * lineFit.size;
  const free = lineBase - lineFit.size - 36 - 24 - 140;
  const titleTop = 140 + Math.max(0, (free - fit.blockPx - 0.2 * fit.size) / 2);
  const t = drawTitle(fit, c.df, left - Math.round(fit.size * 0.03), titleTop);
  const rows = (c.facts ?? [["Canvas", p.canvas], ["Ink", p.ink], ["Accent", p.accent], ["Accent 2", p["accent-2"]], ["World", c.world.name]]).slice(0, 6);
  const rowH = 640 / rows.length;
  const vf = c.lf;
  let rowArt = "";
  rows.forEach(([name, value], i) => {
    const y = 120 + i * rowH;
    const mid = y + rowH / 2;
    const isColor = /^#[0-9a-f]{6}$/iu.test(value);
    const num = textPath(String(i + 1).padStart(2, "0"), vf, 26, panelX + 32, mid + 9, { tracking: 0.06 }).d;
    const lab = textPath(c.label(name), vf, 26, panelX + 120, mid + 9, { tracking: 0.1 }).d;
    rowArt += rect(panelX, y + rowH - s.rule, 620, s.rule, `fill="${p.line}"`);
    rowArt += path(num, `fill="${p["ink-2"]}"`) + path(lab, `fill="${p["ink-2"]}"`);
    if (isColor) {
      rowArt += rect(1310, mid - 24, 48, 48, `fill="${value}" stroke="${p["line-strong"]}" stroke-width="${s.rule}"`, Math.min(s.radius, 10));
      rowArt += path(textPath(value.toUpperCase(), vf, 26, 1372, mid + 9, { tracking: 0.04 }).d, `fill="${p.ink}"`);
    } else {
      const fitValue = setLine(value, fontsFor(value, { weight: 700, width: 100 }), { size: 32, minSize: 24, maxWidth: 230 });
      rowArt += path(drawLines(fitValue.lines, fontsFor(value, { weight: 700, width: 100 }), fitValue.size, 1310, mid + 0.35 * fitValue.size - ((fitValue.lines.length - 1) * 0.65 * fitValue.size), { leading: 1.3 }), `fill="${p.ink}"`);
    }
  });
  const titleBox = { x0: left - 24, x1: left + fit.widest * fit.size + 24, y0: titleTop - 24, y1: titleTop + fit.blockPx + 0.2 * fit.size + 24 };
  const lineBox = { x0: left - 24, x1: left + 800, y0: lineBase - lineFit.size - 70, y1: lineBase + 1.3 * lineFit.size * lineFit.lines.length };
  const inside = (b, x, y) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1;
  let dots = "";
  for (let x = left; x <= 900; x += 80) for (let y = 160; y <= 760; y += 80) if (!inside(titleBox, x, y) && !inside(lineBox, x, y)) dots += `<circle cx="${x}" cy="${y}" r="3"/>`;
  const head = (text, x, fill) => path(labelPath(c, text, x, 91, 26).d, `fill="${fill}"`);
  const world = c.kicker || c.world.name;
  const body = [
    rect(0, 0, W, H, `fill="${p.canvas}"`),
    `<clipPath id="sheet">${rect(40, 40, 1520, 720, "", s.radius)}</clipPath>`,
    `<g clip-path="url(#sheet)">`,
    rect(40, 40, 900, 80, `fill="${p.sunken}"`),
    rect(panelX, 40, 620, 720, `fill="${p.surface}"`),
    rect(panelX, 40, 620, 80, `fill="${p.accent}"`),
    rect(panelX, 40, s.rule, 720, `fill="${p["line-strong"]}"`),
    `<g fill="${p["line-strong"]}">${dots}</g>`,
    "</g>",
    head(world, left, p["ink-2"]),
    head("No", panelX + 32, p["on-accent"]),
    head("Item", panelX + 120, p["on-accent"]),
    head("Value", 1310, p["on-accent"]),
    rowArt,
    titleGroup(t.d, p.ink, [p.canvas]),
    rect(left, lineBase - lineFit.size - 36, 120, 8, `fill="${p.accent}"`),
    path(drawLines(lineFit.lines, c.bf, lineFit.size, left, lineBase), `fill="${p["ink-2"]}" data-role="line"`),
    rect(40, 40, 1520, 720, `fill="none" stroke="${p["line-strong"]}" stroke-width="${s.rule}"`, s.radius),
  ].join("\n");
  return { body, title: { fit, fill: p.ink, grounds: [p.canvas] }, line: lineFit };
}

// ---- procedural: a generated contour field, labelled as generated ---------------------------------------

function contourPaths(p, seed) {
  const r = rng(seed);
  const waves = Array.from({ length: 5 }, (_, i) => {
    const k = 0.0035 + r() * 0.0065;
    const a = r() * Math.PI * 2;
    return { kx: k * Math.cos(a), ky: k * Math.sin(a), ph: r() * Math.PI * 2, amp: 1 / (1 + i * 0.7) };
  });
  const bump = { x: W * (0.45 + r() * 0.5), y: H * (0.2 + r() * 0.6), s: 220 + r() * 160 };
  const f = (x, y) => waves.reduce((sum, w) => sum + w.amp * Math.sin(w.kx * x + w.ky * y + w.ph), 0) + 1.6 * Math.exp(-(((x - bump.x) ** 2 + (y - bump.y) ** 2) / (2 * bump.s ** 2)));
  const cell = 20;
  const nx = W / cell;
  const ny = H / cell;
  const grid = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => f(i * cell, j * cell)));
  const flat = grid.flat();
  const lo = Math.min(...flat);
  const hi = Math.max(...flat);
  const levels = 16;
  const out = [];
  for (let k = 1; k < levels; k += 1) {
    const L = lo + ((hi - lo) * k) / levels;
    let d = "";
    for (let j = 0; j < ny; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        const v = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
        const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
        const cross = [];
        for (let e = 0; e < 4; e += 1) {
          const a = v[e];
          const b = v[(e + 1) % 4];
          if ((a < L) !== (b < L)) {
            const t = (L - a) / (b - a);
            const [x0, y0] = corners[e];
            const [x1, y1] = corners[(e + 1) % 4];
            cross.push({ e, x: (x0 + (x1 - x0) * t) * cell, y: (y0 + (y1 - y0) * t) * cell });
          }
        }
        const seg = (a, b) => { d += `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`; };
        if (cross.length === 2) seg(cross[0], cross[1]);
        else if (cross.length === 4) {
          const centre = (v[0] + v[1] + v[2] + v[3]) / 4 >= L;
          if (centre) { seg(cross[0], cross[3]); seg(cross[1], cross[2]); } else { seg(cross[0], cross[1]); seg(cross[2], cross[3]); }
        }
      }
    }
    const accent = k % 5 === 0;
    const second = k === 7;
    out.push(path(d, `fill="none" stroke="${accent ? p.accent : second ? p["accent-2"] : p["line-strong"]}" stroke-width="${accent || second ? 3.4 : 1.6}" stroke-linecap="round"`));
  }
  return out.join("\n");
}

function procedural(c) {
  const { p, s } = c;
  const seed = c.seed ?? hashSeed(c.title) % 10000;
  const fit = fitTitle(c.title, c.df, s, { w: 980, h: 300 }, { maxLines: 3, maxSize: 190, prefer: 0.85 });
  const lineFit = setLine(c.line, c.bf, { size: 38, minSize: 30, maxWidth: 980 });
  const pad = 48;
  const lineBlock = c.line ? 34 + lineFit.size + (lineFit.lines.length - 1) * 1.3 * lineFit.size : 0;
  const innerW = Math.max(fit.widest * fit.size, ...(c.line ? lineFit.lines.map((l) => textPath(l, c.bf, lineFit.size, 0, 0).width) : [0]));
  const plateW = innerW + 2 * pad + Math.round(fit.size * 0.03);
  const plateH = fit.blockPx + 0.2 * fit.size + lineBlock + 2 * pad - 0.1 * fit.size;
  const px = M;
  const py = Math.round((H - plateH) / 2) - 10;
  const t = drawTitle(fit, c.df, px + pad, py + pad);
  const lineBase = py + pad + fit.blockPx + 0.2 * fit.size + 34 + lineFit.size * 0.7;
  const tag = c.label(`Procedural background / seed ${seed}`);
  const tagPath = textPath(tag, c.lf, 24, 0, 0, { tracking: 0.1 });
  const chipW = tagPath.width + 40;
  const chip = rect(W - M - chipW, H - M - 24, chipW, 56, `fill="${p.sunken}" stroke="${p["line-strong"]}" stroke-width="${s.rule}"`, Math.min(s.radius, 10));
  const tagArt = path(textPath(tag, c.lf, 24, W - M - chipW + 20, H - M + 12, { tracking: 0.1 }).d, `fill="${p["ink-2"]}" data-role="procedural-label"`);
  const body = [
    rect(0, 0, W, H, `fill="${p.canvas}"`),
    `<g data-role="procedural-field" data-seed="${seed}">`,
    contourPaths(p, seed),
    "</g>",
    rect(px + 16, py + 16, plateW, plateH, `fill="${p.accent}"`, s.radius),
    rect(px, py, plateW, plateH, `fill="${p.canvas}" stroke="${p.ink}" stroke-width="${s.rule + 1}"`, s.radius),
    titleGroup(t.d, p.ink, [p.canvas]),
    c.line ? path(drawLines(lineFit.lines, c.bf, lineFit.size, px + pad, lineBase), `fill="${p["ink-2"]}" data-role="line"`) : "",
    chip,
    tagArt,
  ].join("\n");
  return { body, title: { fit, fill: p.ink, grounds: [p.canvas] }, line: lineFit, extra: ` data-procedural="true" data-seed="${seed}"`, desc: `${c.line} Procedural background: generated contour field, seed ${seed}.`.trim() };
}

export const COMPOSITIONS = { poster, object, spec, procedural, animated };

// Returns { svg, meta }. `facts` ([[label, value], ...]) fills the spec sheet's index; `seed` fixes the procedural field.
export function renderCover(options) {
  const make = COMPOSITIONS[options.composition];
  if (!make) throw new Error(`UNKNOWN_COMPOSITION ${options.composition}; use ${Object.keys(COMPOSITIONS).join(", ")}`);
  const c = context(options);
  const made = make(c);
  const svg = frame({ composition: options.composition, mode: c.mode, world: c.world, title: c.title, line: made.desc ?? c.line, fonts: c.fonts, extra: made.extra ?? "", body: made.body });
  const fit = made.title.fit;
  return { svg, meta: { composition: options.composition, mode: c.mode, world: c.world.id, titleSize: fit.size, titleLines: fit.lines, titleFill: made.title.fill, titleGrounds: made.title.grounds, lineOverflow: Boolean(made.line.overflow), titleBelowFifth: options.composition === "poster" && fit.size < H / 5, bytes: Buffer.byteLength(svg) } };
}
