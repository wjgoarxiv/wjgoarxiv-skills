// Frames in and out through ffmpeg, so the checks never need Blender or an image library. Pixels come back as 8-bit
// RGB (display-referred, sRGB), optionally scaled down for speed; helpers give luma, linear light and statistics.
import { spawnSync } from 'node:child_process';

const run = (cmd, args, input) => {
  const r = spawnSync(cmd, args, { input, maxBuffer: 1 << 30 });
  if (r.error) throw new Error(`${cmd} is needed for the image checks: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${cmd} failed: ${r.stderr.toString().trim().split('\n').slice(-2).join(' ')}`);
  return r.stdout;
};

export function size(path) {
  const out = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path]).toString().trim();
  const [w, h] = out.split(',').map(Number);
  if (!(w > 0 && h > 0)) throw new Error(`cannot read the size of ${path}`);
  return { width: w, height: h };
}

/** { width, height, data: Uint8Array rgb, alpha: Uint8Array|null } scaled to at most maxW wide (0 keeps the size). */
export function readFrame(path, { maxW = 512, alpha = false } = {}) {
  const s = size(path);
  const scale = maxW && s.width > maxW ? maxW / s.width : 1;
  const width = Math.max(1, Math.round(s.width * scale));
  const height = Math.max(1, Math.round(s.height * scale));
  const fmt = alpha ? 'rgba' : 'rgb24';
  const raw = run('ffmpeg', ['-v', 'error', '-i', path, '-frames:v', '1', '-vf', `scale=${width}:${height}:flags=area`, '-f', 'rawvideo', '-pix_fmt', fmt, '-']);
  const n = width * height;
  if (!alpha) return { width, height, data: new Uint8Array(raw.buffer, raw.byteOffset, n * 3), alpha: null };
  const data = new Uint8Array(n * 3);
  const a = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    data[i * 3] = raw[i * 4]; data[i * 3 + 1] = raw[i * 4 + 1]; data[i * 3 + 2] = raw[i * 4 + 2]; a[i] = raw[i * 4 + 3];
  }
  return { width, height, data, alpha: a };
}

/** Writes an RGB (or RGBA when channels is 4) buffer as a PNG. */
export function writePng(path, width, height, data, channels = 3) {
  run('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', channels === 4 ? 'rgba' : 'rgb24', '-s', `${width}x${height}`, '-i', '-', path], Buffer.from(data));
}

export const toLinear = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };

/** Display-referred luma per pixel, 0..1 (Rec. 709 weights on the encoded values). */
export function luma(frame) {
  const n = frame.width * frame.height;
  const y = new Float32Array(n);
  for (let i = 0; i < n; i++) y[i] = (0.2126 * frame.data[i * 3] + 0.7152 * frame.data[i * 3 + 1] + 0.0722 * frame.data[i * 3 + 2]) / 255;
  return y;
}

export function percentiles(values, ps) {
  const s = Float32Array.from(values).sort();
  return Object.fromEntries(ps.map((p) => [`p${p}`, s.length ? s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] : 0]));
}

export const mean = (a) => { let s = 0; for (const v of a) s += v; return a.length ? s / a.length : 0; };
export const std = (a) => { const m = mean(a); let s = 0; for (const v of a) s += (v - m) ** 2; return a.length ? Math.sqrt(s / a.length) : 0; };

/** Luma values of one grid cell (gx, gy) of an n x n grid. */
export function cell(y, width, height, n, gx, gy) {
  const x0 = Math.floor((gx * width) / n); const x1 = Math.floor(((gx + 1) * width) / n);
  const y0 = Math.floor((gy * height) / n); const y1 = Math.floor(((gy + 1) * height) / n);
  const out = [];
  for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) out.push(y[j * width + i]);
  return out;
}

export const r3 = (n) => Math.round(n * 1000) / 1000;
