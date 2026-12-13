"use strict";

/**
 * poster-scrim.js — how strong a scrim a poster-image slide needs.
 *
 * The picture is read at a quarter of the canvas, cropped to the page the way the slide draws it. The
 * pixels under the statement and its caption (each frame padded by PAD points) are blended with the
 * scrim colour at an alpha; the scrim is as light as lets at least SHARE of those pixels reach 4.5:1
 * against the text. Light text on a dark scrim and dark text on a light scrim are both tried; light text
 * keeps the picture's own mood and wins unless dark text needs a scrim at least PREFER lighter. poster_checks.py reads the finished slide
 * the same way, with a floor of 95 % of the pixels, so the compile aims at 98 %.
 */

const { runtimeRequire } = require("./runtime-require");

const SCALE = 4;
const PAD = 8;
const SHARE = 0.98;
const FLOOR = 4.5;
const MAX_ALPHA = 0.9;
const PREFER = 0.15;

const rgb = (hex) => [0, 2, 4].map((i) => parseInt(String(hex).replace("#", "").slice(i, i + 2), 16));

function luminance([r, g, b]) {
  const c = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}

const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/**
 * `image`: file path; `canvas`: { W, H } in points; `regions`: frames in points; `light` and `dark`: the pack's
 * two text-and-scrim colours as #RRGGBB. Returns { text: "light" | "dark", alpha } with alpha 0 when the picture
 * already gives the contrast, or null when no scrim up to 0.9 does.
 */
async function measureScrim({ image, canvas, regions, light, dark }) {
  const sharp = runtimeRequire("sharp");
  const w = Math.round(canvas.W / SCALE);
  const h = Math.round(canvas.H / SCALE);
  const { data, info } = await sharp(image).resize(w, h, { fit: "cover", position: "centre" }).removeAlpha().toColourspace("srgb")
    .raw().toBuffer({ resolveWithObject: true });
  const px = [];
  for (const r of regions) {
    const x0 = Math.max(0, Math.floor((r.x - PAD) / SCALE));
    const x1 = Math.min(info.width, Math.ceil((r.x + r.w + PAD) / SCALE));
    const y0 = Math.max(0, Math.floor((r.y - PAD) / SCALE));
    const y1 = Math.min(info.height, Math.ceil((r.y + r.h + PAD) / SCALE));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * info.width + x) * info.channels;
      px.push([data[i], data[i + 1], data[i + 2]]);
    }
  }
  if (!px.length) return { text: "light", alpha: 0 };
  const need = (textHex, scrimHex) => {
    const text = luminance(rgb(textHex));
    const scrim = rgb(scrimHex);
    for (let a = 0; a <= MAX_ALPHA + 1e-9; a += 0.01) {
      let ok = 0;
      for (const p of px) {
        const blended = [0, 1, 2].map((k) => (1 - a) * p[k] + a * scrim[k]);
        if (ratio(text, luminance(blended)) >= FLOOR) ok++;
      }
      if (ok / px.length >= SHARE) return Math.round(a * 100) / 100;
    }
    return null;
  };
  const lightText = { text: "light", alpha: need(light, dark) };
  const darkText = { text: "dark", alpha: need(dark, light) };
  if (lightText.alpha == null) return darkText.alpha == null ? null : darkText;
  return darkText.alpha != null && darkText.alpha + PREFER <= lightText.alpha ? darkText : lightText;
}

module.exports = { measureScrim, luminance, rgb };
