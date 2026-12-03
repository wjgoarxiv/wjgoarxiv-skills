// the user's reference frames beside the film's own: main colours and contrast, measured the same way for both
import { spawnSync } from "node:child_process";

/** px: RGB bytes. The five commonest colours (each channel cut to 16 steps) with their share, and the contrast as
 * the spread of brightness between the darkest and brightest 5% (0 flat, 1 black against white). */
export function measure(px) {
  const n = Math.floor(px.length / 3), bins = new Map(), lum = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2], k = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4);
    bins.set(k, (bins.get(k) || 0) + 1); lum[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  lum.sort();
  const hex = (k) => "#" + [k >> 8, (k >> 4) & 15, k & 15].map((v) => (v << 4).toString(16).padStart(2, "0")).join("");
  const palette = [...bins].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, c]) => ({ hex: hex(k), share: +(c / n).toFixed(2) }));
  return { palette, contrast: +(lum[Math.min(n - 1, Math.floor(n * 0.95))] - lum[Math.floor(n * 0.05)]).toFixed(2) };
}

/** RGB bytes of an image, scaled to 96 px wide (ffmpeg reads jpg, png and webp) */
export function pixels(file) {
  const r = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-vf", "scale=96:-2", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 1 << 24 });
  if (r.status !== 0) throw new Error(`cannot read ${file}: ${r.error?.message ?? String(r.stderr).trim()}`);
  return r.stdout;
}

/** two text lines, the references' and the film's */
export function compare(refFiles, filmFiles) {
  const line = (name, files) => { const m = measure(Buffer.concat(files.map(pixels))); return `${name}  contrast ${m.contrast.toFixed(2)}  ${m.palette.map((p) => `${p.hex} ${Math.round(p.share * 100)}%`).join("  ")}`; };
  return [line("refs", refFiles), line("film", filmFiles)].join("\n");
}
