// A small RGB canvas for contact sheets: tiles, outlines and stamped digits, written as PNG. No fonts, no images.
import { writeFileSync } from "node:fs";
import { encodePng } from "./png.mjs";

export const OUTLINE = Object.freeze([255, 64, 0]);
const BACKDROP = [16, 16, 16];

// 3 x 5 digits and the few marks a frame number and a timecode need ("f" for frame).
const GLYPHS = Object.freeze({
  0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001",
  5: "111100111001111", 6: "111100111101111", 7: "111001001001001", 8: "111101111101111", 9: "111101111001111",
  ":": "000010000010000", ".": "000000000000010", "-": "000000111000000", f: "011100110100100",
});

export function canvas(width, height, fill = BACKDROP) {
  const data = Buffer.alloc(width * height * 3);
  for (let i = 0; i < data.length; i += 3) { data[i] = fill[0]; data[i + 1] = fill[1]; data[i + 2] = fill[2]; }
  return { width, height, data };
}

export function rect(c, x, y, w, h, color) {
  const top = Math.max(0, y), bottom = Math.min(c.height, y + h), left = Math.max(0, x), right = Math.min(c.width, x + w);
  for (let row = top; row < bottom; row++) {
    for (let col = left; col < right; col++) {
      const o = (row * c.width + col) * 3;
      c.data[o] = color[0]; c.data[o + 1] = color[1]; c.data[o + 2] = color[2];
    }
  }
}

export function outline(c, x, y, w, h, t = 2, color = OUTLINE) {
  rect(c, x, y, w, t, color); rect(c, x, y + h - t, w, t, color);
  rect(c, x, y, t, h, color); rect(c, x + w - t, y, t, h, color);
}

/** Copy an RGB tile (`w` x `h`) onto the canvas at x, y. */
export function blit(c, data, w, h, x, y) {
  for (let yy = 0; yy < h && y + yy < c.height; yy++) {
    const len = Math.min(w, c.width - x) * 3;
    if (len > 0) data.copy(c.data, ((y + yy) * c.width + x) * 3, yy * w * 3, yy * w * 3 + len);
  }
}

/** Digits on a dark box, top-left at x, y. */
export function drawText(c, x, y, text, scale = 2) {
  const w = text.length * 4 * scale + scale;
  rect(c, x, y, w, 5 * scale + 2 * scale, [0, 0, 0]);
  [...text].forEach((ch, k) => {
    const g = GLYPHS[ch];
    if (!g) return;
    for (let i = 0; i < 15; i++) if (g[i] === "1") rect(c, x + scale + k * 4 * scale + (i % 3) * scale, y + scale + Math.floor(i / 3) * scale, scale, scale, [255, 255, 255]);
  });
}

/** The size a frame of w x h takes as a tile inside max: scaled down, never up. */
export function fitTile(w, h, [maxW, maxH]) {
  const scale = Math.min(1, maxW / w, maxH / h);
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** Area-average an RGB frame down to tw x th. */
export function resizeBox(src, sw, sh, tw, th) {
  if (sw === tw && sh === th) return Buffer.from(src);
  const sum = new Float64Array(tw * th * 3);
  const count = new Uint32Array(tw * th);
  const tx = Uint16Array.from({ length: sw }, (_, x) => Math.min(tw - 1, Math.floor((x * tw) / sw)));
  for (let y = 0; y < sh; y++) {
    const row = Math.min(th - 1, Math.floor((y * th) / sh)) * tw;
    for (let x = 0; x < sw; x++) {
      const t = row + tx[x];
      const o = (y * sw + x) * 3;
      sum[t * 3] += src[o]; sum[t * 3 + 1] += src[o + 1]; sum[t * 3 + 2] += src[o + 2];
      count[t] += 1;
    }
  }
  const out = Buffer.alloc(tw * th * 3);
  for (let t = 0; t < tw * th; t++) for (let k = 0; k < 3; k++) out[t * 3 + k] = Math.round(sum[t * 3 + k] / (count[t] || 1));
  return out;
}

/**
 * Tiles of one size in rows of `cols`, no gaps. Each item: { data, label?: string[], mark?: boolean }; `label`
 * lines are stamped top-left, `mark` outlines the tile.
 */
export function tileSheet(items, { cols, tile, scale = 2 }) {
  const rows = Math.ceil(items.length / cols);
  const c = canvas(cols * tile.w, rows * tile.h);
  items.forEach((item, k) => {
    const x = (k % cols) * tile.w;
    const y = Math.floor(k / cols) * tile.h;
    blit(c, item.data, tile.w, tile.h, x, y);
    (item.label ?? []).forEach((line, n) => drawText(c, x + 2, y + 2 + n * (7 * scale + 1), line, scale));
    if (item.mark) outline(c, x, y, tile.w, tile.h);
  });
  return c;
}

export function writePng(file, c) {
  writeFileSync(file, encodePng(c.data, c.width, c.height, 3));
}
