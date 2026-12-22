#!/usr/bin/env node
// Turn a rendered frame sequence into a video, only when the sequence is whole. Every frame from start to end must
// exist, none may be black or flat, and none may stand out from the frames beside it (a flicker); after encoding, ffprobe must report the expected frame count, size and length.
// Usage: encode.mjs --frames frames/frame_%04d.png --start 1 --end 120 --fps 24 --out film.mp4 [--crf 16]
// Exit codes: 0 ok, 2 usage, 3 ffmpeg failed, 5 a frame is missing, black, flat or flickers, or the video does not match.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { CODES, gate } from '../../../lib/checks/frame.mjs';
import { readFrame } from '../../../lib/checks/pixels.mjs';

const frameName = (pattern, n) => pattern.replace(/%0?(\d*)d/u, (_m, w) => String(n).padStart(Number(w || 1), '0'));

const FLICKER = { times: 4, least: 1.5 }; // a frame this many times further from its neighbours' mean than the frames around it are, and at least this many levels of 255

/**
 * Frames that differ from the mean of the frame before and after far more than the frames around them do, in brightness as a whole
 * (a flash, a lost light: a fast move does not hide it) or pixel by pixel (a jump, a missing object).
 */
export function flickers(frames) {
  const mean = frames.map((f) => f.reduce((s, v) => s + v, 0) / f.length);
  const between = (get) => frames.map((_f, i) => (i && i < frames.length - 1 ? get(i) : null));
  const measures = [
    between((i) => Math.abs(mean[i] - (mean[i - 1] + mean[i + 1]) / 2)),
    between((i) => {
      const [a, f, b] = [frames[i - 1], frames[i], frames[i + 1]];
      let s = 0;
      for (let k = 0; k < f.length; k++) s += Math.abs(f[k] - (a[k] + b[k]) / 2);
      return s / f.length;
    }),
  ];
  const hits = new Set();
  for (const off of measures) {
    off.forEach((v, i) => {
      if (v === null || v < FLICKER.least) return;
      const near = off.slice(Math.max(0, i - 6), i + 7).filter((x) => x !== null).sort((p, q) => p - q);
      // the frames beside a bad one are off by half as much: name only the peak
      if (v >= (off[i - 1] ?? 0) && v >= (off[i + 1] ?? 0) && v > FLICKER.times * near[Math.floor(near.length / 2)]) hits.add(i);
    });
  }
  return [...hits].sort((p, q) => p - q);
}

/** Missing and bad frames of a sequence. */
export function auditSequence(pattern, start, end) {
  const missing = []; const bad = []; const small = [];
  for (let n = start; n <= end; n++) {
    const f = frameName(pattern, n);
    if (!existsSync(f)) { missing.push(n); continue; }
    const frame = readFrame(f, { maxW: 96 });
    const black = gate(frame).find((g) => g.code === 'black');
    if (black) bad.push(`${n} black`);
    small.push(frame.data);
  }
  if (!missing.length) for (const i of flickers(small)) if (!bad.includes(`${start + i} black`)) bad.push(`${start + i} flicker`);
  return { missing, bad };
}

export function encode({ frames, start, end, fps = 24, out, crf = 16 }) {
  const lines = [];
  const { missing, bad } = auditSequence(frames, start, end);
  if (missing.length) lines.push(`encode: fail missing frames ${missing.slice(0, 12).join(', ')}${missing.length > 12 ? ` and ${missing.length - 12} more` : ''}`);
  if (bad.length) lines.push(`encode: fail bad frames ${bad.slice(0, 12).join(', ')}`);
  if (lines.length) return { code: CODES.black, lines };
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(fps), '-start_number', String(start), '-i', frames,
    '-frames:v', String(end - start + 1), '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', String(crf), '-movflags', '+faststart', out], { encoding: 'utf8' });
  if (r.status !== 0) return { code: 3, lines: [`encode: fail ffmpeg: ${r.stderr.trim().split('\n').at(-1)}`] };
  const p = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries',
    'stream=nb_read_frames,width,height,r_frame_rate', '-of', 'json', out], { encoding: 'utf8' });
  const s = JSON.parse(p.stdout).streams?.[0] ?? {};
  const first = readFrame(frameName(frames, start), { maxW: 100000 });
  const want = end - start + 1;
  const [num, den] = String(s.r_frame_rate).split('/').map(Number);
  const problems = [];
  if (Number(s.nb_read_frames) !== want) problems.push(`${s.nb_read_frames} frames, expected ${want}`);
  if (s.width !== first.width - (first.width % 2) || s.height !== first.height - (first.height % 2)) problems.push(`size ${s.width}x${s.height}, frames are ${first.width}x${first.height}`);
  if (Math.abs(num / den - fps) > 0.01) problems.push(`rate ${s.r_frame_rate}, expected ${fps}`);
  if (problems.length) return { code: 5, lines: [`encode: fail ${problems.join('; ')}`] };
  return { code: 0, lines: [`encode: pass ${want} frames ${s.width}x${s.height} at ${fps} fps = ${(want / fps).toFixed(2)} s -> ${out}`] };
}

function main(argv) {
  const arg = (k) => argv[argv.indexOf(k) + 1];
  if (!['--frames', '--start', '--end', '--out'].every((k) => argv.includes(k))) {
    console.error('usage: encode.mjs --frames frames/frame_%04d.png --start 1 --end 120 --fps 24 --out film.mp4 [--crf 16]');
    process.exit(2);
  }
  const r = encode({ frames: arg('--frames'), start: Number(arg('--start')), end: Number(arg('--end')),
    fps: Number(arg('--fps') ?? 24) || 24, out: arg('--out'), crf: Number(arg('--crf') ?? 16) || 16 });
  for (const l of r.lines) console.log(l);
  process.exit(r.code);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
