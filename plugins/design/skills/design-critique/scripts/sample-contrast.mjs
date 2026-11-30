#!/usr/bin/env node
// sample-contrast.mjs: measure text contrast on the pixels of a screenshot.
//
//   node sample-contrast.mjs <screenshot.png> --box <x,y,w,h> --ink <#rrggbb> [--floor 4.5]
//
// Text over a photograph or a render has no single background colour, so a token check says nothing
// about it. This reads the pixels inside the text's box, sets aside the ones that are the text
// itself, and reports the contrast of the ink against the ground at its worst tenth.
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import process from "node:process";
import { fileURLToPath } from "node:url";

// 8-bit RGB or RGBA, non-interlaced: what browser screenshots are.
export function decodePng(bytes) {
  const b = Buffer.from(bytes);
  if (b.length < 33 || b.readUInt32BE(0) !== 0x89504e47) throw new Error("not a PNG");
  const width = b.readUInt32BE(16);
  const height = b.readUInt32BE(20);
  const channels = { 2: 3, 6: 4 }[b[25]];
  if (b[24] !== 8 || !channels || b[28] !== 0) throw new Error("only 8-bit RGB or RGBA non-interlaced PNG is read");
  const parts = [];
  for (let at = 8; at + 8 <= b.length;) {
    const length = b.readUInt32BE(at);
    if (b.toString("latin1", at + 4, at + 8) === "IDAT") parts.push(b.subarray(at + 8, at + 8 + length));
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const data = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x += 1) {
      const value = raw[y * (stride + 1) + 1 + x];
      const left = x >= channels ? data[y * stride + x - channels] : 0;
      const up = y ? data[(y - 1) * stride + x] : 0;
      const corner = y && x >= channels ? data[(y - 1) * stride + x - channels] : 0;
      let predicted = 0;
      if (filter === 1) predicted = left;
      else if (filter === 2) predicted = up;
      else if (filter === 3) predicted = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const a = Math.abs(p - left); const c = Math.abs(p - up); const d = Math.abs(p - corner);
        predicted = a <= c && a <= d ? left : c <= d ? up : corner;
      }
      data[y * stride + x] = (value + predicted) & 255;
    }
  }
  return { width, height, channels, data };
}

const lin = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

// Contrast of `ink` against the ground inside `box`, at the worst tenth of the ground pixels.
// Pixels within 48 of the ink on every channel count as the text and are left out.
export function groundContrast(png, box, ink) {
  const rgb = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16));
  const inkL = luminance(rgb);
  const ratios = [];
  const x1 = Math.min(png.width, box.x + box.w);
  const y1 = Math.min(png.height, box.y + box.h);
  for (let y = Math.max(0, box.y); y < y1; y += 1) {
    for (let x = Math.max(0, box.x); x < x1; x += 1) {
      const at = (y * png.width + x) * png.channels;
      const pixel = [png.data[at], png.data[at + 1], png.data[at + 2]];
      if (pixel.every((v, i) => Math.abs(v - rgb[i]) < 48)) continue;
      ratios.push(ratio(inkL, luminance(pixel)));
    }
  }
  if (!ratios.length) throw new Error("the box holds no ground pixels");
  ratios.sort((a, b) => a - b);
  return { worst: ratios[Math.floor(ratios.length * 0.1)], median: ratios[ratios.length >> 1], pixels: ratios.length };
}

function main(argv) {
  const flag = (name) => { const i = argv.indexOf(name); return i > 0 ? argv[i + 1] : null; };
  const box = (flag("--box") ?? "").split(",").map(Number);
  const ink = flag("--ink") ?? "";
  if (!argv[0] || box.length !== 4 || box.some((n) => !Number.isFinite(n)) || !/^#[0-9a-f]{6}$/iu.test(ink)) {
    console.error("usage: sample-contrast.mjs <screenshot.png> --box <x,y,w,h> --ink <#rrggbb> [--floor 4.5]");
    return 2;
  }
  const floor = Number(flag("--floor") ?? 4.5);
  const result = groundContrast(decodePng(readFileSync(argv[0])), { x: box[0], y: box[1], w: box[2], h: box[3] }, ink);
  console.log(`worst tenth ${result.worst.toFixed(2)}, median ${result.median.toFixed(2)} over ${result.pixels} ground pixels (floor ${floor})`);
  return result.worst < floor ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
