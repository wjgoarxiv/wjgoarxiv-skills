// Loudness: ffmpeg's ebur128 summary (integrated loudness and true peak), the common target and the gains.
import { spawnSync } from "node:child_process";

export const LISTEN = Object.freeze({
  target: -18, // LUFS, unless an input would peak above the ceiling
  ceiling: -1.05, // dBTP: -1 with 0.05 dB kept for sample rounding when the copy is written
  lengthTolerance: 0.1, // s: inputs may differ in length by no more than this
  maxInputs: 8,
});

const num = (text) => (/^-?inf$/iu.test(text) ? -Infinity : Number(text));

/** { lufs, peak } from the end-of-run summary of `ebur128=peak=true`, or null when there is none. */
export function parseEbur128(text) {
  const at = text.lastIndexOf("Summary:");
  if (at < 0) return null;
  const tail = text.slice(at);
  const i = /Integrated loudness:\s*\n\s*I:\s+(-?(?:\d+\.?\d*|inf))\s+LUFS/iu.exec(tail);
  const p = /True peak:\s*\n\s*Peak:\s+(-?(?:\d+\.?\d*|inf))\s+dBFS/iu.exec(tail);
  return i && p ? { lufs: num(i[1]), peak: num(p[1]) } : null;
}

/** Measure an input's first audio stream; null when it has no audio. */
export function measureLoudness(tools, file) {
  const r = spawnSync(tools.ffmpeg, ["-hide_banner", "-nostats", "-nostdin", "-i", file, "-map", "0:a:0", "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1 << 26 });
  return parseEbur128(r.stderr ?? "");
}

/** One target for every input: `target` LUFS, or lower so that none peaks above `ceiling` after its gain. */
export function chooseTarget(measures, { target = LISTEN.target, ceiling = -1 } = {}) {
  return Math.min(target, ...measures.map((m) => ceiling - m.peak + m.lufs));
}

/** The gain in dB that brings each input to `target`. */
export function gainsFor(measures, target) {
  return measures.map((m) => target - m.lufs);
}
