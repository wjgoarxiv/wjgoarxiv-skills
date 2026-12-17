// CADENCE: packet-time regularity, and lower-rate material carried at a higher rate.
export const CADENCE = Object.freeze({
  stepTolerance: 0.15, // a presentation-time step may stray this far from one frame period (in frames)
  same: 0.065, // proxy change (mean absolute luma difference, 0-255) below this: the frame repeats
  fresh: 0.55, // above this: the frame is new
  minWindow: 12, // a repeat pattern has to hold for at least this many frame steps
  // [new frames, frames] of the repeat patterns looked for
  patterns: Object.freeze([[1, 2], [1, 3], [1, 4], [1, 5], [2, 5], [5, 6], [5, 12]]),
  cap: 16,
});

/** One period of "n new frames in p", spread as evenly as possible: 1 is a new frame, 0 a repeat. */
export function patternBits(n, p) {
  return Array.from({ length: p }, (_, k) => Math.floor(((k + 1) * n) / p) - Math.floor((k * n) / p));
}

/** Every distinct start phase of a period. */
export function rotations(bits) {
  const seen = new Map();
  for (let r = 0; r < bits.length; r++) {
    const rot = bits.map((_, k) => bits[(k + r) % bits.length]);
    seen.set(rot.join(""), rot);
  }
  return [...seen.values()];
}

/** The repeat patterns, each with its window length (whole periods, at least `minWindow` steps) and phases. */
export function buildPatterns(spec = CADENCE) {
  return spec.patterns.map(([n, p]) => ({
    name: `${n} new in ${p}`,
    n,
    p,
    window: Math.ceil(spec.minWindow / p) * p,
    phases: rotations(patternBits(n, p)),
  }));
}

/** Per frame: "same", "new" or null (unclear; also the first frame, which has no step). `changes[0]` is unused. */
export function classifySteps(changes, spec = CADENCE) {
  return Array.from(changes, (c, i) => (i === 0 ? null : c < spec.same ? "same" : c > spec.fresh ? "new" : null));
}

/** Frame ranges [from, to] where every step of a window follows one repeat pattern, merged, with the pattern names. */
export function matchRepeats(classes, spec = CADENCE) {
  const hits = [];
  for (const pat of buildPatterns(spec)) {
    for (let s = 1; s + pat.window <= classes.length; s++) {
      const ok = pat.phases.some((bits) => {
        for (let k = 0; k < pat.window; k++) {
          const c = classes[s + k];
          if (c === null || (c === "new") !== (bits[k % pat.p] === 1)) return false;
        }
        return true;
      });
      if (ok) hits.push({ from: s - 1, to: s + pat.window - 1, name: pat.name });
    }
  }
  hits.sort((a, b) => a.from - b.from || a.to - b.to);
  const ranges = [];
  for (const h of hits) {
    const last = ranges[ranges.length - 1];
    if (last && h.from <= last.to + 1) {
      last.to = Math.max(last.to, h.to);
      last.patterns.add(h.name);
    } else ranges.push({ from: h.from, to: h.to, patterns: new Set([h.name]) });
  }
  return ranges;
}

/** Indices of packets whose step from the previous one strays from one frame period by more than the tolerance. */
export function irregularSteps(times, fps, spec = CADENCE) {
  const period = 1 / fps;
  const out = [];
  for (let i = 1; i < times.length; i++) {
    if (Math.abs((times[i] - times[i - 1]) / period - 1) > spec.stepTolerance) out.push(i);
  }
  return out;
}

/** The CADENCE entry. `changes` is the proxy change per frame; `at(i)` gives a frame's timecode. */
export function cadenceEntry({ times, fps, changes, at }) {
  const parts = [];
  const irregular = fps > 0 ? irregularSteps(times, fps) : [];
  if (irregular.length) {
    const list = irregular.slice(0, CADENCE.cap).map((i) => `${at(i)} (${(((times[i] - times[i - 1]) * fps)).toFixed(2)} frames)`);
    parts.push(`${irregular.length} presentation-time step(s) off one frame period by more than ${CADENCE.stepTolerance} frame: ${list.join(", ")}${irregular.length > CADENCE.cap ? ", ..." : ""}`);
  }
  const ranges = matchRepeats(classifySteps(changes));
  if (ranges.length) {
    const list = ranges.slice(0, CADENCE.cap).map((r) => `frames ${r.from}-${r.to} (${at(r.from)} to ${at(r.to)}, ${[...r.patterns].join(" / ")})`);
    parts.push(`lower-rate material at a higher rate: ${list.join("; ")}${ranges.length > CADENCE.cap ? "; ..." : ""}`);
  }
  if (!parts.length) return { id: "CADENCE", status: "PASS", detail: `${times.length} frames, steps even at one frame period, no repeat pattern found.` };
  const entry = { id: "CADENCE", status: "WARN", detail: parts.join(". ") + "." };
  if (ranges.length) entry.frames = ranges.slice(0, CADENCE.cap).map((r) => [r.from, r.to]);
  // every range, not only the listed ones, so `check` can keep all of them out of the spike search
  Object.defineProperty(entry, "allRanges", { value: ranges.map((r) => [r.from, r.to]), enumerable: false });
  return entry;
}
