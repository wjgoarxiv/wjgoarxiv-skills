// The colours and the font of a slide deck, read from its deck-tokens.json, for isometric figures that stand on those slides.
// Every colour drawn is a token colour or a step from one toward the deck's ink or its ground, which is how a face is shaded.

import { readFileSync } from "node:fs";
import { FONT_KOREAN } from "./theme.mjs";

const COLORS = ["ground", "ink", "muted", "line", "accent", "accent2"];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => `#${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;

// Which token stands for a tone. Of the two accents the bluer one is water, so that water is never orange; the other marks
// the part the text is about.
const TONE = {
  accent: "warmer", liquid: "cooler", glass: "cooler",
  mid: "muted", steel: "muted", frame: "muted", copper: "muted", brass: "muted", cool: "muted",
  concrete: "pale", hi: "line", lo: "line", stainless: "line", insulation: "line", cavity: "line", section: "line", warm: "line",
  cast: "ink", rubber: "ink",
};

/** Read and check a deck-tokens.json. Only `color` and `font.body` are used. */
export function readTokens(file) {
  const tokens = JSON.parse(readFileSync(file, "utf8"));
  const bad = COLORS.filter((k) => !/^#[0-9a-f]{6}$/iu.test(tokens.color?.[k] ?? ""));
  if (bad.length) throw new Error(`${file}: color.${bad.join(", color.")} must be a colour like #1d2433`);
  if (!tokens.font?.body) throw new Error(`${file}: font.body is empty`);
  return tokens;
}

/** Ramps from the face turned away from the light to the lit one, in the shape iso.mjs uses. */
export function tokenRamps({ color }) {
  const blue = (hex) => rgb(hex)[2] - rgb(hex)[0];
  const [cooler, warmer] = blue(color.accent) >= blue(color.accent2) ? [color.accent, color.accent2] : [color.accent2, color.accent];
  const all = { ...color, cooler, warmer };
  return Object.fromEntries(Object.entries(TONE).map(([tone, key]) => {
    if (key === "pale") return [tone, [0.3, 0.4, 0.5, 0.6, 0.7].map((t) => mix(color.muted, color.ground, t))];
    const c = all[key];
    return [tone, [mix(c, color.ink, 0.3), mix(c, color.ink, 0.12), c, mix(c, color.ground, 0.28), mix(c, color.ground, 0.52)]];
  }));
}

/** Outlines, leaders, cut faces and the ground, over the default values given. */
export const tokenInk = ({ color }, base) => ({ ...base, paper: color.ground, hi: color.ink, mid: color.muted, section: color.line, accent: color.accent, halo: color.muted });

export const tokenFont = ({ font }) => `${/[\s,]/u.test(font.body) && !font.body.includes(",") ? `'${font.body}'` : font.body}, ${FONT_KOREAN}`;
