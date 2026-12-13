// node motion.mjs <film.mp4> [--film <film folder>] [--out <folder>] [--hold 0.006] [--cut 0.1] [--jump 0.15] [--json]
// How a finished film moves, as numbers: cut times, the share of frames that hold, the rhythm of the cuts, a frame-difference
// plot, and (with --film) where the whole-frame luminance jumps fall against the film's own beat map. Any mp4 works, a strobe
// reel or a lit-typographic-motion film alike. It reads the film only: ffmpeg decodes it to 160x90 grey, everything else is here.
// diff[i] is the mean absolute grey change from frame i-1 to frame i, 0 to 1; luma[i] is the frame's mean grey, 0 to 1.
import { spawn, spawnSync } from "node:child_process"; import { mkdirSync, writeFileSync } from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
export const DEFAULTS = { hold: 0.006, cut: 0.1, jump: 0.15, tol: 2 };
const med = a => { if (!a.length) return 0; const s = [...a].sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const r3 = v => Math.round(v * 1e3) / 1e3, r4 = v => Math.round(v * 1e4) / 1e4;

/** share of the frames (the first has no predecessor and is left out) whose change from the one before is below thr */
export function holdRatio(diff, thr = DEFAULTS.hold) { const d = diff.slice(1); return d.length ? d.filter(v => v < thr).length / d.length : 0; }

/** the frames where a cut lands: diff at or above thr and the largest within a frame either side, so one cut counts once */
export function cutsOf(diff, thr = DEFAULTS.cut) {
  const c = []; for (let i = 1; i < diff.length; i++) if (diff[i] >= thr && diff[i] >= (diff[i - 1] ?? 0) && diff[i] > (diff[i + 1] ?? 0)) c.push(i); return c;
}

/** the gaps between neighbouring times, with their spread; cv is the spread over the mean, 0 for a metronome */
export function rhythm(times) {
  const g = times.slice(1).map((t, i) => t - times[i]); if (!g.length) return { count: times.length, intervals: [], min: 0, median: 0, mean: 0, max: 0, cv: 0 };
  const mean = g.reduce((a, b) => a + b, 0) / g.length, sd = Math.sqrt(g.reduce((a, b) => a + (b - mean) ** 2, 0) / g.length);
  return { count: times.length, intervals: g.map(r3), min: r3(Math.min(...g)), median: r3(med(g)), mean: r3(mean), max: r3(Math.max(...g)), cv: r3(mean ? sd / mean : 0) };
}

/** the shots between cuts: first frame, length in frames, hold share, mean and peak change inside the shot */
export function segments(diff, cuts, hold = DEFAULTS.hold) {
  const edge = [0, ...cuts, diff.length]; return edge.slice(0, -1).map((s, k) => {
    const e = edge[k + 1], d = diff.slice(s + 1 > e ? e : s + 1, e); // a cut's own jump belongs to the shot it ends, not the one it starts
    return { start: s, frames: e - s, hold: d.length ? r3(d.filter(v => v < hold).length / d.length) : 1, mean: r4(d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0), peak: r4(d.length ? Math.max(...d) : 0) };
  });
}

/** the frames where the whole picture's brightness steps by thr or more from the frame before */
export function lumaJumps(luma, thr = DEFAULTS.jump) { const j = []; for (let i = 1; i < luma.length; i++) if (Math.abs(luma[i] - luma[i - 1]) >= thr) j.push({ frame: i, delta: r3(luma[i] - luma[i - 1]) }); return j; }

/** which jumps sit on the planned beat grid (within tol frames of a beat start) and which do not; information, not a verdict */
export function causal(jumps, beatFrames, tol = DEFAULTS.tol) {
  const on = [], off = []; for (const j of jumps) (beatFrames.some(b => Math.abs(b - j.frame) <= tol) ? on : off).push(j);
  return { jumps: jumps.length, onBeat: on.length, offBeat: off.length, onBeatShare: jumps.length ? r3(on.length / jumps.length) : 1, off };
}

/** ffprobe and ffmpeg: size, rate and the two series. Frames are kept as the file stores them (no dropping or doubling) */
export async function measure(file, { w = 160, h = 90 } = {}) {
  const p = spawnSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,avg_frame_rate", "-of", "json", file], { encoding: "utf8" });
  if (p.status !== 0) throw new Error("ffprobe could not read " + file + ": " + p.stderr.trim());
  const s = JSON.parse(p.stdout).streams?.[0]; if (!s) throw new Error("no video stream in " + file);
  const [n, d] = s.avg_frame_rate.split("/").map(Number), fps = d ? n / d : n;
  const ff = spawn("ffmpeg", ["-v", "error", "-i", file, "-an", "-fps_mode", "passthrough", "-vf", `scale=${w}:${h}:flags=area,format=gray`, "-f", "rawvideo", "-"], { stdio: ["ignore", "pipe", "inherit"] });
  const N = w * h, diff = [], luma = []; let prev = null, buf = Buffer.alloc(0);
  const eat = f => { let sum = 0, ch = 0; for (let i = 0; i < N; i++) { sum += f[i]; if (prev) ch += Math.abs(f[i] - prev[i]); } luma.push(sum / N / 255); diff.push(prev ? ch / N / 255 : 0); prev = f; };
  for await (const c of ff.stdout) { buf = buf.length ? Buffer.concat([buf, c]) : c; let o = 0; for (; o + N <= buf.length; o += N) eat(Uint8Array.from(buf.subarray(o, o + N))); buf = buf.subarray(o); }
  await new Promise(r => ff.on("close", r)); if (!diff.length) throw new Error("ffmpeg decoded no frames from " + file);
  return { width: s.width, height: s.height, fps, frames: diff.length, seconds: diff.length / fps, diff, luma };
}

/** everything the report holds, from a measured film; map and bpm are the film's own when known */
export function analyse(m, { hold = DEFAULTS.hold, cut = DEFAULTS.cut, jump = DEFAULTS.jump, tol = DEFAULTS.tol, map, bpm } = {}) {
  const cuts = cutsOf(m.diff, cut), times = cuts.map(f => f / m.fps), rh = rhythm(times), seg = segments(m.diff, cuts, hold), beat = bpm ? 60 / bpm : 0;
  const blockAt = f => map ? map[Math.min(map.length - 1, Math.floor(f / m.fps / beat))]?.block : undefined;
  const out = {
    video: { width: m.width, height: m.height, fps: r3(m.fps), frames: m.frames, seconds: r3(m.seconds) },
    settings: { hold, cut, jump, tol },
    motion: { hold: r3(holdRatio(m.diff, hold)), still: r3(holdRatio(m.diff, hold / 10)), move: r3(1 - holdRatio(m.diff, hold)), meanDiff: r4(m.diff.slice(1).reduce((a, b) => a + b, 0) / Math.max(1, m.frames - 1)), peakDiff: r4(Math.max(...m.diff)) },
    cuts: { count: cuts.length, frames: cuts, times: times.map(r3), rhythm: rh, ...beat ? { intervalsInBeats: rh.intervals.map(v => r3(v / beat)), medianInBeats: r3(rh.median / beat) } : {} },
    shots: seg.map((s, i) => ({ n: i + 1, at: r3(s.start / m.fps), seconds: r3(s.frames / m.fps), hold: s.hold, mean: s.mean, peak: s.peak, ...map ? { block: blockAt(s.start) } : {} })),
  };
  const jumps = lumaJumps(m.luma, jump); out.luminance = { jumps: jumps.length, perSecond: r3(jumps.length / m.seconds), busiestSecond: busiest(jumps, m.fps) };
  if (map && bpm) {
    const per = Math.round(m.fps * beat), beats = map.map((_, i) => Math.round(i * m.fps * beat)), c = causal(jumps, beats, tol), byBlock = {};
    const lit = new Set(); for (const j of jumps) { const b = blockAt(j.frame); byBlock[b] = (byBlock[b] || 0) + 1; lit.add(Math.min(map.length - 1, Math.floor(j.frame / m.fps / beat))); }
    out.causalStrobe = { beatFrames: per, onBeat: c.onBeat, offBeat: c.offBeat, onBeatShare: c.onBeatShare, chanceShare: r3(Math.min(1, (2 * tol + 1) / per)), beatsWithJump: lit.size, beats: map.length, quietBlocks: [...new Set(map.map(q => q.block))].filter(b => !byBlock[b]), jumpsByBlock: byBlock, offBeatJumps: c.off.slice(0, 40).map(j => ({ t: r3(j.frame / m.fps), block: blockAt(j.frame), delta: j.delta })) };
  }
  return out;
}
const busiest = (jumps, fps) => { let b = 0; for (const j of jumps) b = Math.max(b, jumps.filter(k => k.frame >= j.frame && k.frame < j.frame + fps).length); return b; };

// ---- the plot: one PNG, drawn pixel by pixel and handed to ffmpeg to write. Top: change per frame (square-rooted so the
// quiet frames show beside the cuts), the hold line, red ticks at the cuts. Below: mean brightness, yellow ticks at its jumps.
const GLYPH = { 0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001", 5: "111100111001111", 6: "111100111101111", 7: "111001001001001", 8: "111101111101111", 9: "111101111001111", ".": "000000000000010", s: "011100010001110" };
export function plot(m, a, file, W = 1200) {
  const HT = 150, HL = 70, G = 16, Hh = HT + HL + 3 * G + 18, px = Buffer.alloc(W * Hh * 3, 14);
  const dot = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < Hh) px.set(c, (y * W + x) * 3); }, rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, c); };
  const text = (s, x, y, c) => { for (const ch of String(s)) { const g = GLYPH[ch]; if (g) for (let k = 0; k < 15; k++) if (g[k] === "1") rect(x + (k % 3) * 2, y + Math.floor(k / 3) * 2, 2, 2, c); x += 8; } };
  const n = m.frames, col = f => Math.min(W - 1, Math.floor(f * W / n)), yT = v => Math.round(HT - Math.min(1, Math.sqrt(v / 0.5)) * HT);
  const TOP = G, LOW = TOP + HT + G; // panels sit between label rows
  const bars = new Array(W).fill(0), lum = new Array(W).fill(null); for (let f = 0; f < n; f++) { const c = col(f); bars[c] = Math.max(bars[c], m.diff[f]); lum[c] = m.luma[f]; }
  const sec = Math.max(1, Math.ceil(m.seconds / 16)); for (let t = 0; t <= m.seconds; t += sec) { const x = col(t * m.fps); rect(x, TOP, 1, HT + G + HL, [34, 34, 38]); text(t, Math.min(x + 3, W - 24), 2, [150, 150, 158]); }
  for (const v of [0.01, 0.05, 0.2]) rect(0, TOP + yT(v), W, 1, [34, 34, 38]);
  for (let x = 0; x < W; x++) { const y = yT(bars[x]); rect(x, TOP + y, 1, HT - y, [70, 170, 200]); }
  for (const v of [0.05, 0.2]) { rect(0, TOP + yT(v) - 12, 26, 12, [14, 14, 14]); text(String(v).replace("0.", "."), 2, TOP + yT(v) - 11, [150, 150, 158]); }
  rect(0, TOP + yT(a.settings.hold), W, 1, [230, 160, 40]); rect(0, TOP + yT(a.settings.cut), W, 1, [200, 60, 60]);
  for (const f of a.cuts.frames) rect(col(f), TOP + HT - 6, 1, 6, [255, 70, 70]);
  let last = null; for (let x = 0; x < W; x++) if (lum[x] !== null) { const y = LOW + Math.round((1 - lum[x]) * (HL - 1)); if (last !== null) rect(x, Math.min(y, last), 1, Math.abs(y - last) + 1, [200, 200, 205]); else dot(x, y, [200, 200, 205]); last = y; }
  for (const j of lumaJumps(m.luma, a.settings.jump)) rect(col(j.frame), LOW + HL + 3, 1, 8, [250, 215, 60]);
  text(r3(m.seconds), W - 50, Hh - 12, [150, 150, 158]); text("s", W - 20, Hh - 12, [150, 150, 158]);
  const ff = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${Hh}`, "-i", "-", "-frames:v", "1", file], { input: px });
  if (ff.status !== 0) throw new Error("ffmpeg could not write the plot: " + String(ff.stderr)); return file;
}

export function report(a, name) {
  const v = a.video, mo = a.motion, c = a.cuts, L = [`${name}  ${v.width}x${v.height}  ${v.fps} fps  ${v.seconds} s  ${v.frames} frames`,
    `hold   ${(mo.hold * 100).toFixed(1)}% of frames change less than ${a.settings.hold} (${(mo.still * 100).toFixed(1)}% less than ${r4(a.settings.hold / 10)}); move ${(mo.move * 100).toFixed(1)}%; mean change ${mo.meanDiff}, peak ${mo.peakDiff}`,
    `cuts   ${c.count} at a change of ${a.settings.cut} or more${c.count ? `; first ${c.times[0]} s, last ${c.times.at(-1)} s` : ""}`];
  if (c.count > 1) L.push(`rhythm interval s: min ${c.rhythm.min}, median ${c.rhythm.median}, mean ${c.rhythm.mean}, max ${c.rhythm.max}; spread (cv) ${c.rhythm.cv}${c.medianInBeats ? `; median ${c.medianInBeats} beats` : ""}`);
  L.push(`flash  ${a.luminance.jumps} whole-frame brightness steps of ${a.settings.jump} or more (${a.luminance.perSecond} a second; ${a.luminance.busiestSecond} in the busiest second)`);
  if (a.causalStrobe) { const k = a.causalStrobe; L.push(`causal ${k.onBeat} of ${k.onBeat + k.offBeat} brightness steps sit within ${a.settings.tol} frames of a beat (${(k.onBeatShare * 100).toFixed(0)}%; steps at random times would give ${(k.chanceShare * 100).toFixed(0)}%); by block: ${Object.entries(k.jumpsByBlock).map(([b, n]) => b + " " + n).join(", ") || "none"}`); L.push(`       ${k.beatsWithJump} of ${k.beats} beats carry a step; blocks with none: ${k.quietBlocks.join(", ") || "none"}`); if (k.offBeatJumps.length) L.push(`       off the beat grid: ${k.offBeatJumps.slice(0, 12).map(j => `${j.t} s ${j.block}`).join("; ")}${k.offBeat > 12 ? "; ..." : ""}`); }
  const long = [...a.shots].sort((p, q) => q.seconds - p.seconds).slice(0, 12).sort((p, q) => p.n - q.n);
  L.push(`shots  ${a.shots.length} between cuts; the ${long.length} longest:`, "  at s    len s   hold   mean   peak" + (a.shots[0].block ? "   block" : ""));
  for (const s of long) L.push(`  ${String(s.at).padEnd(7)} ${String(s.seconds).padEnd(7)} ${(s.hold * 100).toFixed(0).padStart(3)}%   ${String(s.mean).padEnd(6)} ${String(s.peak).padEnd(6)}${s.block ? " " + s.block : ""}`);
  return L.join("\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i < 0 ? undefined : args[i + 1]; }, num = (k, d) => { const v = opt(k); if (v === undefined) return d; if (!(+v > 0)) { console.error(`${k} needs a number above 0`); process.exit(2); } return +v; };
  const file = args[0] && !args[0].startsWith("--") ? path.resolve(args[0]) : null; if (!file) { console.error("usage: node motion.mjs <film.mp4> [--film <film folder>] [--out <folder>] [--hold N] [--cut N] [--jump N] [--json]"); process.exit(2); }
  try {
    let map, bpm; if (opt("--film")) { const { loadFilm } = await import("./check.mjs"), f = await loadFilm(path.resolve(opt("--film"))); map = f.map; bpm = f.cfg.bpm; }
    const m = await measure(file), a = analyse(m, { hold: num("--hold", DEFAULTS.hold), cut: num("--cut", DEFAULTS.cut), jump: num("--jump", DEFAULTS.jump), map, bpm }), base = path.basename(file).replace(/\.mp4$/i, "");
    const dir = path.resolve(opt("--out") || path.dirname(file)); mkdirSync(dir, { recursive: true });
    writeFileSync(path.join(dir, base + "-motion.json"), JSON.stringify(a, null, 1)); plot(m, a, path.join(dir, base + "-motion.png"));
    console.log(args.includes("--json") ? JSON.stringify(a) : report(a, base) + `\nwrote ${path.join(dir, base + "-motion.png")} and ${base}-motion.json`);
  } catch (e) { console.error("Error: " + e.message); process.exit(1); }
}
