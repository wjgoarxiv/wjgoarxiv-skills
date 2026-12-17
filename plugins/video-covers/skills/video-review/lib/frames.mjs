// Frame times and exact-frame extraction shared by `sheets` and `study`.
import { decodeFrames } from "./decode.mjs";
import { probePackets } from "./probe.mjs";
import { EXIT, ExitError } from "./session.mjs";
import { resizeBox } from "./sheet.mjs";

/** The presentation time of every frame, the frame rate, and the film's length (last frame plus one period). */
export function loadTimeline(tools, file, stream) {
  const times = probePackets(tools, file);
  const fps = stream.fps || 30;
  if (!times.length) throw new ExitError(EXIT.NO_INPUT, "the file has no video frames");
  return { times, fps, count: times.length, duration: times[times.length - 1] + 1 / fps };
}

/** The frame shown at time t: the last one whose time is at or before it. */
export function frameAtTime(times, t) {
  let lo = 0;
  let hi = times.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (times[mid] <= t + 1e-6) lo = mid; else hi = mid - 1;
  }
  return lo;
}

/** A requested time or frame ("1.5", "f45") as a frame index; exit 22 when it is not inside the film. */
export function resolveAt(timeline, text) {
  const frame = /^f(\d+)$/u.exec(text);
  if (frame) {
    if (Number(frame[1]) >= timeline.count) throw new ExitError(EXIT.NO_INPUT, `frame ${frame[1]} is past the end: the film has ${timeline.count} frames (0-${timeline.count - 1})`);
    return Number(frame[1]);
  }
  const t = Number(text);
  if (!Number.isFinite(t) || t < 0) throw new ExitError(EXIT.USAGE, `not a time in seconds: ${text}`);
  if (t >= timeline.duration - 1e-6) throw new ExitError(EXIT.NO_INPUT, `${text} s is past the end: the film runs ${timeline.duration.toFixed(3)} s`);
  return frameAtTime(timeline.times, t);
}

/**
 * One native-size decode that keeps only what was asked for. `want` maps a frame index to specs:
 *   { id, kind: "tile", w, h }        the frame area-averaged to w x h
 *   { id, kind: "crop", x, y, w, h }  native pixels
 *   { id, kind: "row", y }            native row y
 * Returns Map id -> RGB Buffer. Decoding stops after the last wanted frame; a frame the decoder never reaches is exit 22.
 */
export async function extract(tools, file, stream, want) {
  const { width, height } = stream;
  const last = Math.max(...want.keys());
  const out = new Map();
  let i = 0;
  let seen = 0;
  for await (const frame of decodeFrames(tools, file, { width, height, pixFmt: "rgb24" })) {
    seen = i + 1;
    for (const s of want.get(i) ?? []) {
      if (s.kind === "tile") out.set(s.id, resizeBox(frame, width, height, s.w, s.h));
      else if (s.kind === "row") out.set(s.id, Buffer.from(frame.subarray(s.y * width * 3, (s.y + 1) * width * 3)));
      else {
        const crop = Buffer.alloc(s.w * s.h * 3);
        for (let r = 0; r < s.h; r++) frame.copy(crop, r * s.w * 3, ((s.y + r) * width + s.x) * 3, ((s.y + r) * width + s.x + s.w) * 3);
        out.set(s.id, crop);
      }
    }
    if (i >= last) break;
    i += 1;
  }
  const missing = [...want.keys()].filter((k) => k >= seen);
  if (missing.length) throw new ExitError(EXIT.NO_INPUT, `the decoder stopped after ${seen} frames; frame ${missing[0]} could not be read`);
  return out;
}
