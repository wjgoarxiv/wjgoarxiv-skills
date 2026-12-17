// SPIKES: isolated change spikes, one-frame local flashes and runs of near-flat frames, from the grey proxy.
export const SPIKES = Object.freeze({
  minChange: 2.1, // a spike's change (mean absolute luma difference, 0-255) is above this ...
  ratio: 4.5, // ... and above this many times the median change of its neighbours
  neighbours: 3, // frames either side
  blockPx: 4, // a local flash covers at least this many proxy pixels square
  pixelDelta: 40, // a pixel "changes" by at least this much (code values) ...
  returnDelta: 20, // ... and is back within this of its earlier value one frame later
  flatRange: 9, // luma range (max - min) below this is a near-flat frame
  flatMinFrames: 3, // ... and a run is at least this many frames
  cap: 16,
});

const frameAt = (p, i) => p.data.subarray(i * p.width * p.height, (i + 1) * p.width * p.height);

/** Mean absolute luma difference from the previous frame, per frame (0 for the first). */
export function changesOf(proxy) {
  const n = proxy.width * proxy.height;
  const out = new Float64Array(proxy.count);
  for (let i = 1; i < proxy.count; i++) {
    const a = frameAt(proxy, i - 1);
    const b = frameAt(proxy, i);
    let sum = 0;
    for (let k = 0; k < n; k++) sum += Math.abs(b[k] - a[k]);
    out[i] = sum / n;
  }
  return out;
}

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Frames whose change stands out from the median of the three neighbours on each side. */
export function findSpikes(changes, spec = SPIKES) {
  const out = [];
  for (let i = 1; i < changes.length; i++) {
    if (changes[i] <= spec.minChange) continue;
    const around = [];
    for (let k = 1; k <= spec.neighbours; k++) {
      if (i - k >= 1) around.push(changes[i - k]);
      if (i + k < changes.length) around.push(changes[i + k]);
    }
    if (around.length && changes[i] > spec.ratio * median(around)) out.push(i);
  }
  return out;
}

// Does the mask hold a full b x b block anywhere? Summed-area table.
function hasBlock(mask, w, h, b) {
  const stride = w + 1;
  const sat = new Int32Array(stride * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += mask[y * w + x];
      sat[(y + 1) * stride + x + 1] = sat[y * stride + x + 1] + row;
    }
  }
  for (let y = 0; y + b <= h; y++) {
    for (let x = 0; x + b <= w; x++) {
      if (sat[(y + b) * stride + x + b] - sat[y * stride + x + b] - sat[(y + b) * stride + x] + sat[y * stride + x] === b * b) return true;
    }
  }
  return false;
}

/** Frames where a block changes in that frame and is back in the next: one-frame local flashes. */
export function findLocalFlashes(proxy, spec = SPIKES) {
  const { width: w, height: h } = proxy;
  const mask = new Uint8Array(w * h);
  const out = [];
  for (let i = 1; i + 1 < proxy.count; i++) {
    const before = frameAt(proxy, i - 1);
    const now = frameAt(proxy, i);
    const after = frameAt(proxy, i + 1);
    let any = 0;
    for (let k = 0; k < w * h; k++) {
      const on = Math.abs(now[k] - before[k]) >= spec.pixelDelta && Math.abs(after[k] - before[k]) < spec.returnDelta;
      mask[k] = on ? 1 : 0;
      any += mask[k];
    }
    if (any >= spec.blockPx * spec.blockPx && hasBlock(mask, w, h, spec.blockPx)) out.push(i);
  }
  return out;
}

/** Runs [from, to] of frames whose luma range is under the limit. */
export function findFlatRuns(proxy, spec = SPIKES) {
  const n = proxy.width * proxy.height;
  const runs = [];
  let from = -1;
  for (let i = 0; i <= proxy.count; i++) {
    let flat = false;
    if (i < proxy.count) {
      const f = frameAt(proxy, i);
      let lo = 255;
      let hi = 0;
      for (let k = 0; k < n; k++) {
        if (f[k] < lo) lo = f[k];
        if (f[k] > hi) hi = f[k];
      }
      flat = hi - lo < spec.flatRange;
    }
    if (flat && from < 0) from = i;
    if (!flat && from >= 0) {
      if (i - from >= spec.flatMinFrames) runs.push({ from, to: i - 1 });
      from = -1;
    }
  }
  return runs;
}

const listOf = (xs, cap, fmt) => xs.slice(0, cap).map(fmt).join(", ") + (xs.length > cap ? ", ..." : "");

/**
 * The SPIKES entry. `repeatRanges` are the frame ranges CADENCE found to be lower-rate material: their change
 * alternates by design, so their frames are not tested for spikes (CADENCE already reports them).
 */
export function spikesEntry({ proxy, changes, at, repeatRanges = [] }) {
  const flashes = findLocalFlashes(proxy);
  const spikes = findSpikes(changes).filter((i) => !repeatRanges.some(([from, to]) => i >= from && i <= to));
  const runs = findFlatRuns(proxy);
  const parts = [];
  if (flashes.length) parts.push(`${flashes.length} local flash${flashes.length > 1 ? "es" : ""} at ${listOf(flashes, SPIKES.cap, at)}`);
  if (spikes.length) parts.push(`${spikes.length} isolated change spike(s) at ${listOf(spikes, SPIKES.cap, at)}`);
  if (runs.length) parts.push(`${runs.length} run(s) of near-flat frames: ${listOf(runs, SPIKES.cap, (r) => `${at(r.from)} to ${at(r.to)}`)}`);
  if (!parts.length) return { id: "SPIKES", status: "PASS", detail: "no isolated change spikes, local flashes or near-flat runs." };
  const frames = [...new Set([...flashes, ...spikes, ...runs.map((r) => r.from)])].slice(0, SPIKES.cap);
  return { id: "SPIKES", status: "WARN", detail: `${parts.join(". ")}.`, frames };
}
