#!/usr/bin/env node
// world.mjs: turn a short world seed (paper, ink, two accents, fonts, scale) into a complete style
// file in the litfamily.frontend-style/v1 schema, which `design-lock.mjs init --from` locks.
//
//   node world.mjs build <seed.json> [--out <style.json>]   write the style (stdout without --out)
//   node world.mjs check <style.json>                       print the contrast table, exit 1 on a miss
//
// The seed carries the decisions a person makes; every other colour role is derived and then moved
// toward the ink until it clears its contrast floor, so a dark or saturated world stays readable.
import { readFileSync, writeFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { declaredIssues } from "./check-effects.mjs";

export const STYLE_SCHEMA = "litfamily.frontend-style/v1";
const HEX = /^#[0-9a-f]{6}$/u;
const STATUS = { positive: "#2f7a56", warning: "#96650a", negative: "#b3261e", info: "#2b6396" };
const RADII = {
  sharp: { xs: 0, sm: 0, md: 2, lg: 2, pill: 999 },
  soft: { xs: 2, sm: 4, md: 6, lg: 10, pill: 999 },
  round: { xs: 4, sm: 8, md: 12, lg: 20, pill: 999 },
};
const SHAPE = {
  border_px: { rule: 1, surface: 1, control: 1 }, surface_line: "line", control_edge: "control", elevation: "soft",
  offset_px: { surface: 0, control: 0 }, press: "scale", meta_font: "text", meta_case: "none", display_case: "none",
  canvas_pattern: "none", heading_font: "display", panel_head: "plain", section_marks: "none",
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (parts) => `#${parts.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
export const mix = (a, b, t) => { const x = rgb(a); const y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
export const luminance = (c) => { const [r, g, b] = rgb(c).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = luminance(a); const y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// Move `color` toward `toward`, 12% of the remaining distance at a time, until it clears `target`
// on every background. Forty steps reach `toward` itself to within rounding.
export function ensure(color, backgrounds, target, toward) {
  let out = color;
  for (let step = 0; step < 40 && Math.min(...backgrounds.map((bg) => contrast(out, bg))) < target; step += 1) out = mix(out, toward, 0.12);
  return out;
}

function theme(canvas, ink, accent, accent2) {
  const dark = luminance(canvas) < luminance(ink);
  const surface = dark ? mix(canvas, ink, 0.05) : mix(canvas, "#ffffff", 0.5);
  const sunken = dark ? mix(canvas, "#000000", 0.3) : mix(canvas, ink, 0.06);
  const grounds = [canvas, surface, sunken];
  const far = dark ? "#ffffff" : "#000000";
  const strongInk = ensure(ink, grounds, 7, far);
  const darkText = dark ? canvas : strongInk;
  const fill = (c) => {
    const base = ensure(c, [canvas], 3, far);
    const on = contrast("#ffffff", base) >= contrast(darkText, base) ? "#ffffff" : darkText;
    const solid = ensure(base, [on], 4.5, on === "#ffffff" ? "#000000" : "#ffffff");
    const wash = mix(canvas, solid, 0.14);
    return { solid, on, wash, ink: ensure(solid, [...grounds, wash], 4.5, strongInk), hover: mix(solid, far, 0.12) };
  };
  const a = fill(accent);
  const b = fill(accent2);
  const support = mix(canvas, b.solid, 0.3);
  const status = Object.fromEntries(Object.entries(STATUS).flatMap(([name, base]) => {
    const wash = mix(canvas, base, 0.16);
    return [[name, ensure(dark ? mix(base, "#ffffff", 0.45) : base, [...grounds, wash], 4.5, strongInk)], [`${name}-wash`, wash]];
  }));
  const lineStrong = mix(canvas, strongInk, 0.32);
  return {
    canvas, surface, sunken, ink: strongInk,
    "ink-2": ensure(mix(strongInk, canvas, 0.25), grounds, 4.5, strongInk),
    "ink-3": ensure(mix(strongInk, canvas, 0.38), grounds, 4.5, strongInk),
    line: mix(canvas, strongInk, 0.14), "line-strong": lineStrong,
    control: ensure(mix(canvas, strongInk, 0.52), grounds, 3, strongInk),
    accent: a.solid, "accent-hover": a.hover, "on-accent": a.on, "accent-wash": a.wash, "accent-ink": a.ink,
    "accent-2": b.solid, "accent-2-ink": b.ink, "accent-2-wash": b.wash, "on-accent-2": b.on,
    support, "support-ink": ensure(b.ink, [support], 4.5, strongInk), focus: strongInk,
    ...status,
    "chart-1": strongInk, "chart-2": a.solid, "chart-3": b.solid, "chart-4": lineStrong, "chart-5": status.info,
  };
}

const list = (value, name) => {
  if (!Array.isArray(value) || !value.length || value.some((item) => typeof item !== "string" || !item.trim())) throw new Error(`seed.${name} needs at least one line`);
  return value;
};
const colour = (value, name) => {
  if (!HEX.test(value ?? "")) throw new Error(`seed.${name} must be #rrggbb in lower case`);
  return value;
};

export function buildWorld(seed) {
  if (!/^[a-z][a-z0-9-]{1,31}$/u.test(seed?.id ?? "")) throw new Error("seed.id must be a short kebab-case name");
  const paper = colour(seed.paper, "paper");
  const ink = colour(seed.ink, "ink");
  const accent = colour(seed.accent, "accent");
  const accent2 = colour(seed.accent2, "accent2");
  if (contrast(paper, ink) < 7) throw new Error(`seed.paper and seed.ink need a contrast of 7 or more, not ${contrast(paper, ink).toFixed(2)}`);
  const night = seed.night ? colour(seed.night, "night") : (luminance(paper) > luminance(ink) ? mix(ink, "#000000", 0.35) : mix(ink, "#ffffff", 0.06));
  const nightInk = seed.night_ink ? colour(seed.night_ink, "night_ink") : (luminance(paper) > luminance(ink) ? mix(paper, "#ffffff", 0.1) : mix(paper, "#000000", 0.1));
  const displayMax = seed.display_max ?? 128;
  const momentMax = seed.moment_max ?? 220;
  if (!(displayMax >= 48 && momentMax > displayMax)) throw new Error("seed.display_max must be 48 or more and seed.moment_max above it");
  if (!RADII[seed.radius ?? "soft"]) throw new Error("seed.radius must be sharp, soft or round");
  const effectIssue = declaredIssues(seed.mode, seed.effects)[0];
  if (effectIssue) throw new Error(`seed.effects: ${effectIssue}`);
  const fonts = seed.fonts ?? {};
  const lightFirst = luminance(paper) > luminance(ink);
  return {
    schema_id: STYLE_SCHEMA,
    id: seed.id,
    name: seed.name ?? seed.id,
    summary: seed.summary ?? "",
    use_when: seed.use_when ?? [],
    avoid_when: seed.avoid_when ?? [],
    keywords: list(seed.keywords ?? [seed.id], "keywords"),
    signature: list(seed.signature, "signature"),
    forbid: list(seed.forbid, "forbid"),
    fonts: { text: fonts.text ?? "Pretendard", display: fonts.display ?? "Pretendard", mono: fonts.mono ?? "JetBrains Mono" },
    type: {
      scale_px: { xs: 12, sm: 13, md: 14, base: 16, lg: 18, xl: 20, "2xl": 24, "3xl": 30, "4xl": 38, "5xl": 48 },
      display_px: { min: seed.display_min ?? 44, max: displayMax },
      moment_px: { max: momentMax },
      weights: { text: 400, medium: 500, strong: 620, display: seed.display_weight ?? 780 },
      tracking_em: { display: seed.display_tracking ?? -0.04, label: 0 },
      leading: { body: 1.6, tight: 1.3, display_latin: seed.display_leading ?? 0.98, display_korean: seed.display_leading_korean ?? 1.16 },
    },
    space_px: [4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128],
    radius_px: RADII[seed.radius ?? "soft"],
    shadow: { raised: "none", overlay: `0 12px 32px -8px rgb(${rgb(ink).join(" ")} / 0.22), 0 2px 6px rgb(${rgb(ink).join(" ")} / 0.08)` },
    motion: { fast_ms: 120, ui_ms: 180, enter_ms: 420, exit_ms: 160, ease: "cubic-bezier(0.22, 0.8, 0.24, 1)" },
    shape: { ...SHAPE, ...(seed.shape ?? {}), border_px: { ...SHAPE.border_px, ...(seed.shape?.border_px ?? {}) }, offset_px: { ...SHAPE.offset_px, ...(seed.shape?.offset_px ?? {}) } },
    color: lightFirst || seed.night
      ? { light: theme(paper, ink, accent, accent2), dark: theme(night, nightInk, accent, accent2) }
      : { light: theme(paper, ink, accent, accent2), dark: theme(paper, ink, accent, accent2) },
    accent_art: seed.accent_art ?? "none",
    world: { mode: seed.mode ?? null, effects: seed.effects ?? [], imagery: seed.imagery ?? null, axes: seed.axes ?? null },
  };
}

// The text-on-ground pairs a page built from the kit can produce. Each must clear 4.5.
export function contrastTable(style) {
  const rows = [];
  for (const name of ["light", "dark"]) {
    const c = style.color[name];
    const grounds = ["canvas", "surface", "sunken"];
    for (const text of ["ink", "ink-2", "ink-3", "accent-ink", "accent-2-ink", "positive", "warning", "negative", "info"]) {
      for (const ground of grounds) rows.push({ theme: name, text, ground, ratio: contrast(c[text], c[ground]) });
    }
    rows.push({ theme: name, text: "on-accent", ground: "accent", ratio: contrast(c["on-accent"], c.accent) });
    rows.push({ theme: name, text: "on-accent-2", ground: "accent-2", ratio: contrast(c["on-accent-2"], c["accent-2"]) });
    rows.push({ theme: name, text: "accent-ink", ground: "accent-wash", ratio: contrast(c["accent-ink"], c["accent-wash"]) });
    rows.push({ theme: name, text: "accent-2-ink", ground: "accent-2-wash", ratio: contrast(c["accent-2-ink"], c["accent-2-wash"]) });
    rows.push({ theme: name, text: "support-ink", ground: "support", ratio: contrast(c["support-ink"], c.support) });
    for (const status of ["positive", "warning", "negative", "info"]) rows.push({ theme: name, text: status, ground: `${status}-wash`, ratio: contrast(c[status], c[`${status}-wash`]) });
  }
  return rows;
}

function main(argv) {
  const [command, file, ...rest] = argv;
  if (command === "build" && file) {
    const style = buildWorld(JSON.parse(readFileSync(file, "utf8")));
    const text = `${JSON.stringify(style, null, 2)}\n`;
    const out = rest[0] === "--out" ? rest[1] : null;
    if (out) writeFileSync(out, text); else process.stdout.write(text);
    return 0;
  }
  if (command === "check" && file) {
    const rows = contrastTable(JSON.parse(readFileSync(file, "utf8")));
    const misses = rows.filter((row) => row.ratio < 4.5);
    for (const row of misses) console.log(`${row.theme}  ${row.text} on ${row.ground}  ${row.ratio.toFixed(2)}`);
    console.log(`${rows.length - misses.length} of ${rows.length} text pairs clear 4.5`);
    return misses.length ? 1 : 0;
  }
  console.error("usage: world.mjs build <seed.json> [--out <style.json>] | check <style.json>");
  return 2;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
