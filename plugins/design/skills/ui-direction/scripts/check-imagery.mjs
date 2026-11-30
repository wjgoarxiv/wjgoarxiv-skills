#!/usr/bin/env node
// check-imagery.mjs: is an image large enough for the width the page shows it at?
//
//   node check-imagery.mjs <image> --shown <css px> [--matte <image>]
//
// A full-bleed image stretched past its own pixels reads soft beside sharp type, so the source must
// carry twice the widest CSS width it is shown at. A matte (the cut-out that puts part of the image
// back in front of the type) must have the same pixel size as the image it cuts.
import { readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const DENSITY = 2;

// Pixel size of a PNG, JPEG or WebP file, read from its header.
export function imageSize(bytes) {
  const b = Buffer.from(bytes);
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.length > 30 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    const kind = b.toString("latin1", 12, 16);
    if (kind === "VP8X") return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
    if (kind === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (kind === "VP8L") { const v = b.readUInt32LE(21); return { width: (v & 0x3fff) + 1, height: ((v >> 14) & 0x3fff) + 1 }; }
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let at = 2;
    while (at + 9 < b.length && b[at] === 0xff) {
      const marker = b[at + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5) };
      at += 2 + b.readUInt16BE(at + 2);
    }
  }
  throw new Error("not a PNG, JPEG or WebP image");
}

export function imageryIssues(size, shown, matte = null) {
  const issues = [];
  const need = Math.ceil(shown * DENSITY);
  if (size.width < need) issues.push(`image is ${size.width} px wide; shown at ${shown} px it needs ${need} px or more`);
  if (matte && (matte.width !== size.width || matte.height !== size.height)) issues.push(`matte is ${matte.width}x${matte.height}; it must match the image at ${size.width}x${size.height}`);
  return issues;
}

function main(argv) {
  const file = argv[0];
  const flag = (name) => { const i = argv.indexOf(name); return i > 0 ? argv[i + 1] : null; };
  const shown = Number(flag("--shown"));
  if (!file || !(shown > 0)) { console.error("usage: check-imagery.mjs <image> --shown <css px> [--matte <image>]"); return 2; }
  const size = imageSize(readFileSync(file));
  const matteFile = flag("--matte");
  const issues = imageryIssues(size, shown, matteFile ? imageSize(readFileSync(matteFile)) : null);
  for (const issue of issues) console.log(issue);
  if (!issues.length) console.log(`${size.width}x${size.height} covers ${shown} px at ${DENSITY}x`);
  return issues.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
