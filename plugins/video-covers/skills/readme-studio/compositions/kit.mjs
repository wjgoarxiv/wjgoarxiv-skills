// kit.mjs: palette, scale and outlined type shared by the cover compositions.
//
// A cover takes its colours and type scale from a "world": a litfamily.frontend-style/v1 JSON file built by the
// design plugin's ui-direction skill. Without one, a built-in neutral palette applies. Nothing here imports the
// design plugin; the file is read as plain JSON and checked for the colour roles the compositions use.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { layoutRun, openFont, placePath } from "./outline.mjs";

export const W = 1600;
export const H = 800;
export const M = 80;
export const STYLE_SCHEMA = "litfamily.frontend-style/v1";

const here = dirname(fileURLToPath(import.meta.url));
const MOTION_FONTS = join(here, "../../lit-typographic-motion/fonts");
const PRETENDARD = join(MOTION_FONTS, "../../lit-pptx/fonts/pretendard");

// ---- colour ---------------------------------------------------------------------------------------------

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (parts) => `#${parts.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a, b, t) => { const x = rgb(a); const y = rgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const luminance = (c) => { const [r, g, b] = rgb(c).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = luminance(a); const y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const HEX = /^#[0-9a-f]{6}$/u;
const ROLES = ["canvas", "surface", "sunken", "ink", "ink-2", "ink-3", "line", "line-strong", "accent", "accent-2", "on-accent", "accent-wash", "accent-2-wash"];

export const NEUTRAL = {
  schema_id: STYLE_SCHEMA,
  id: "neutral",
  name: "Neutral",
  color: {
    light: {
      canvas: "#f4f2ed", surface: "#fbfaf7", sunken: "#e9e6df", ink: "#14161a", "ink-2": "#454b55", "ink-3": "#565c67", line: "#d8d5cd", "line-strong": "#a6a299",
      accent: "#2754c5", "accent-2": "#b4531a", "on-accent": "#ffffff", "accent-wash": "#dfe3f1", "accent-2-wash": "#efe0d4",
    },
    dark: {
      canvas: "#0f1114", surface: "#16191e", sunken: "#0a0b0d", ink: "#ece9e2", "ink-2": "#b5b9c2", "ink-3": "#9a9ea8", line: "#242830", "line-strong": "#4a505b",
      accent: "#6f94ff", "accent-2": "#e8935a", "on-accent": "#0a0b0d", "accent-wash": "#1b2238", "accent-2-wash": "#2b1f17",
    },
  },
  type: { weights: { display: 700 }, tracking_em: { display: -0.03 }, leading: { display_latin: 1, display_korean: 1.16 } },
  radius_px: { md: 2 },
  shape: { border_px: { rule: 1 }, display_case: "none", meta_case: "uppercase" },
};

// Read a style file. A seed (paper/ink/accent keys) is refused: build it with the ui-direction `world.mjs build` first.
export function loadWorld(path) {
  if (!path) return NEUTRAL;
  const world = JSON.parse(readFileSync(path, "utf8"));
  if (world?.schema_id !== STYLE_SCHEMA) throw new Error(`WORLD_SCHEMA expected ${STYLE_SCHEMA}; a seed file needs world.mjs build first`);
  for (const mode of ["light", "dark"]) {
    const c = world.color?.[mode];
    const missing = ROLES.filter((role) => !HEX.test(c?.[role] ?? ""));
    if (missing.length) throw new Error(`WORLD_COLOR color.${mode} lacks ${missing.join(", ")}`);
  }
  return world;
}

export function paletteOf(world, mode) {
  if (mode !== "light" && mode !== "dark") throw new Error("mode must be light or dark");
  return { ...world.color[mode] };
}

// The scale a cover reads from a world, with the page-sized numbers brought to the 1600 x 800 cover.
export function scaleOf(world) {
  const weight = world.type?.weights?.display ?? 700;
  const tracking = Math.min(0.04, Math.max(-0.08, world.type?.tracking_em?.display ?? -0.03));
  const radius = Math.min(40, Math.max(0, (world.radius_px?.md ?? 2) * 2));
  return {
    weight, tracking, radius,
    leadingLatin: Math.min(1.2, Math.max(0.9, world.type?.leading?.display_latin ?? 1)),
    leadingKorean: Math.min(1.3, Math.max(1.05, world.type?.leading?.display_korean ?? 1.16)),
    rule: Math.max(1, (world.shape?.border_px?.rule ?? 1) * 2),
    upperTitle: world.shape?.display_case === "uppercase",
    upperMeta: (world.shape?.meta_case ?? "uppercase") === "uppercase",
  };
}

// ---- fonts ----------------------------------------------------------------------------------------------

const manifest = existsSync(join(MOTION_FONTS, "manifest.json")) ? JSON.parse(readFileSync(join(MOTION_FONTS, "manifest.json"), "utf8")).fonts : {};
const known = Object.fromEntries(Object.values(manifest).filter((f) => f.path && f.sha256).map((f) => [join(MOTION_FONTS, f.path), f.sha256]));
const opened = new Map();
function font(path) {
  if (!opened.has(path)) opened.set(path, openFont(path, { sha256: known[path] }));
  return opened.get(path);
}

const archivoWeight = (w) => (w >= 800 ? 900 : w >= 600 ? 700 : 400);

// Archivo (Latin) first; Pretendard is added only when the text holds a character Archivo lacks.
export function fontsFor(text, { weight = 700, width = 100 } = {}) {
  const primary = font(join(MOTION_FONTS, `archivo/Archivo-w${width}-${archivoWeight(weight)}.ttf`));
  const needs = [...text].some((ch) => primary.gidFor(ch.codePointAt(0)) === 0);
  return needs ? [primary, font(join(PRETENDARD, `Pretendard-${weight >= 600 ? "Bold" : "Regular"}.otf`))] : [primary];
}

// ---- type -----------------------------------------------------------------------------------------------

const hasHangul = (s) => /[ᄀ-ᇿ㄰-㆏가-힯]/u.test(s);

export function textPath(text, fonts, size, x, y, { tracking = 0, anchor = "start" } = {}) {
  const run = layoutRun(text, fonts, { tracking });
  const width = run.width * size;
  const ox = anchor === "end" ? x - width : anchor === "middle" ? x - width / 2 : x;
  return { d: placePath(run.d, size, ox, y), width, fonts: run.fonts };
}

function splits(words, n) {
  if (n === 1) return [[words.join(" ")]];
  const out = [];
  for (let i = 1; i <= words.length - (n - 1); i += 1) for (const rest of splits(words.slice(i), n - 1)) out.push([words.slice(0, i).join(" "), ...rest]);
  return out;
}

// Largest size at which the title fits `box`, trying one to `maxLines` lines. `prefer` below 1 favours fewer lines
// when they are within that share of the best size.
export function fitTitle(title, fonts, scale, box, { maxLines = 3, maxSize = 420, prefer = 1 } = {}) {
  const shown = scale.upperTitle ? title.toUpperCase() : title;
  const leading = hasHangul(title) ? scale.leadingKorean : scale.leadingLatin;
  const cap = fonts[0].capHeight;
  const width = (line) => layoutRun(line, fonts, { tracking: scale.tracking }).width;
  const forced = shown.split("\n").map((s) => s.trim()).filter(Boolean);
  const options = forced.length > 1 ? [forced] : Array.from({ length: Math.min(maxLines, shown.split(/\s+/u).length) }, (_, i) => splits(shown.split(/\s+/u).filter(Boolean), i + 1)).flat();
  const scored = options.map((lines) => {
    const widest = Math.max(...lines.map(width));
    const block = cap + (lines.length - 1) * leading + 0.2;
    return { lines, widest, size: Math.min(maxSize, box.w / widest, box.h / block), leading };
  });
  const best = scored.reduce((a, b) => (b.size > a.size ? b : a));
  const choice = scored.filter((s) => s.lines.length < best.lines.length && s.size >= best.size * prefer).sort((a, b) => a.lines.length - b.lines.length || b.size - a.size)[0] ?? best;
  const size = Math.floor(choice.size);
  return { ...choice, size, cap, capPx: cap * size, blockPx: (cap + (choice.lines.length - 1) * choice.leading) * size, tracking: scale.tracking };
}

// Draw fitted lines left-aligned at (x, top). Returns path data and the bottom of the last baseline.
export function drawTitle(fit, fonts, x, top) {
  let d = "";
  fit.lines.forEach((line, i) => {
    const y = top + fit.capPx + i * fit.leading * fit.size;
    d += textPath(line, fonts, fit.size, x, y, { tracking: fit.tracking }).d;
  });
  return { d, bottom: top + fit.blockPx };
}

// One or two lines of running text, shrunk from `size` toward `minSize` before it wraps.
export function setLine(text, fonts, { size = 40, minSize = 30, maxWidth, maxLines = 2 }) {
  const measure = (s, px) => layoutRun(s, fonts).width * px;
  for (let px = size; px >= minSize; px -= 2) if (measure(text, px) <= maxWidth) return { size: px, lines: [text] };
  const words = text.split(/\s+/u);
  for (let n = 2; n <= Math.max(2, maxLines); n += 1) {
    const best = splits(words, n).map((lines) => ({ lines, widest: Math.max(...lines.map((l) => measure(l, minSize))) })).sort((a, b) => a.widest - b.widest)[0];
    if (best && best.widest <= maxWidth) return { size: minSize, lines: best.lines };
  }
  return { size: minSize, lines: words.length > 1 ? splits(words, Math.min(3, words.length)).sort((a, b) => Math.max(...a.map((l) => measure(l, minSize))) - Math.max(...b.map((l) => measure(l, minSize))))[0] : words, overflow: true };
}

export function drawLines(lines, fonts, size, x, baseline, { leading = 1.3, anchor = "start" } = {}) {
  let d = "";
  lines.forEach((line, i) => { d += textPath(line, fonts, size, x, baseline + i * leading * size, { anchor }).d; });
  return d;
}

// ---- svg ------------------------------------------------------------------------------------------------

export const esc = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
export const n2 = (v) => Number(v.toFixed(2));

export function checkText({ title, line, kicker }) {
  for (const [name, value, max] of [["title", title, 160], ["line", line ?? "", 240], ["kicker", kicker ?? "", 80]]) {
    if (typeof value !== "string" || value.length > max || /[\x00-\x09\x0b-\x1f\x7f]/u.test(value)) throw new Error(`INVALID_TEXT_RUN ${name}`);
  }
  if (!title.trim()) throw new Error("INVALID_TEXT_RUN title is empty");
}

export function frame({ composition, mode, world, title, line, fonts, extra = "", body, still = false }) {
  const flat = title.replace(/\s+/gu, " ").trim();
  const meta = `Type is outlined path geometry. Fonts: ${fonts.map((f) => `${relative(join(here, "../.."), f.path)} sha256 ${f.sha256}`).join("; ")}. Generated by readme-studio compositions (${composition}).`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t d" data-composition="${composition}" data-mode="${mode}" data-world="${esc(world.id)}"${still ? ' data-still="true"' : ""}${extra}>
<title id="t">${esc(flat)}</title>
<desc id="d">${esc(line ?? "")}</desc>
<metadata>${esc(meta)}</metadata>
${body}
</svg>
`;
}

export const path = (d, attrs) => `<path d="${d}" ${attrs}/>`;
export const titleGroup = (d, fill, grounds) => `<g data-role="title" fill="${fill}" data-grounds="${grounds.join(" ")}">${path(d, "")}</g>`;

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const hashSeed = (s) => [...s].reduce((h, ch) => Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0, 2166136261);
