// The first-look frame selection (the opening-only contact sheet): 16 frames, one from the middle of each equal slot
// across the first 6 s, or across the first third of a film shorter than 18 s. Pure. The film skill picks the same slots; its frame can differ by one, since it rounds where this takes the frame shown.
export const FIRST_LOOK = Object.freeze({ slots: 16, maxWindowSec: 6, cols: 4, tileMax: [240, 135] });

/** The window the slots divide, in seconds: the first 6 s, or the first third of a shorter film. */
export function firstLookWindow(duration) {
  return Math.min(FIRST_LOOK.maxWindowSec, duration / 3);
}

/**
 * The 16 mid-slot samples as [{ slot, time, frame }]. A frame is the last one shown at or before the slot's middle:
 * from `times` (each frame's presentation time) when given, else from `fps`. `count` is the frame count.
 */
export function firstLookFrames({ duration, fps, count, times }) {
  const window = firstLookWindow(duration);
  const slot = window / FIRST_LOOK.slots;
  return Array.from({ length: FIRST_LOOK.slots }, (_, k) => {
    const time = (k + 0.5) * slot;
    let frame;
    if (times) {
      let lo = 0;
      let hi = times.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (times[mid] <= time + 1e-6) lo = mid; else hi = mid - 1;
      }
      frame = lo;
    } else frame = Math.floor(time * fps + 1e-6);
    return { slot: k, time, frame: Math.max(0, Math.min(count - 1, frame)) };
  });
}
