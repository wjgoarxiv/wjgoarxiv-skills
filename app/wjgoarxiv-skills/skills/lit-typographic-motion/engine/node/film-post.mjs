// The stage-path post kit: halation, chromatic aberration and film grain on the finished master frame.
// The names, ranges and order are the type path's (POST_FIELDS, POST_ORDER: halation, then ca, then grain),
// and it runs once per frame on the RGBA that blendFrames returned, just before the encoder takes it.
// Grain drawn inside the page would be averaged over the 16 sub-frames of a blurred frame and lose three
// quarters of its amplitude; drawn here it keeps the amount the treatment asks for. Everything is integer
// hashing and float32 arithmetic on the frame's own index, so the same frame gives the same bytes in any
// process (the determinism replay opens a second browser; no clock, no Math.random).
import { POST_FIELDS } from "../core/constants.mjs";
import { TO_LINEAR } from "./blend.mjs";

export const FILM_POST_FIELDS = Object.freeze(["halation", "ca", "grain"]);
const HALO_COLOR = [1, 0.18, 0.04]; // the type path's haloColor
const HALO_THRESHOLD = 0.85; // POST_FIELDS.bloomThreshold's neutral value: halation grows from linear highlights above it

/** The kit a treatment asks for, or null when it asks for none (every field at its neutral value). */
export function postFor(treatment) {
  const p = treatment?.post;
  if (!p) return null;
  const kit = Object.fromEntries(FILM_POST_FIELDS.map((f) => [f, p[f] ?? POST_FIELDS[f].neutral]));
  return FILM_POST_FIELDS.some((f) => kit[f] > POST_FIELDS[f].neutral) ? kit : null;
}

/** The first problem with a `post` value, as { field, why }, or null. */
export function postProblem(post) {
  if (!post || typeof post !== "object" || Array.isArray(post)) return { field: "post", why: `must be an object { ${FILM_POST_FIELDS.join(", ")} }` };
  for (const [key, v] of Object.entries(post)) {
    const rule = POST_FIELDS[key];
    if (!FILM_POST_FIELDS.includes(key)) return { field: `post.${key}`, why: `is not a film post field (use ${FILM_POST_FIELDS.join(", ")})` };
    if (!(typeof v === "number" && Number.isFinite(v) && v >= rule.min && v <= rule.max)) {
      return { field: `post.${key}`, why: `must be a number ${rule.max === Infinity ? `from ${rule.min}` : `${rule.min}-${rule.max}`}${key === "ca" ? " (pixels of colour fringe at 1080p)" : ""}` };
    }
  }
  return null;
}

// ---- grain: the type path's hash and shape, seeded from the frame index ----

const uhash = (x) => {
  x ^= x >>> 16; x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15; x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return x >>> 0;
};
const unit = (h) => (h >>> 8) / 16777216;

/** Grain in code values (0-255 scale) for the pixel at (x, y) of frame `frame`: mean 0, shaped like the type path's. */
export function grainField(width, height, frame, out = new Float32Array(width * height)) {
  const hz = uhash((frame + 0x85ebca6b) >>> 0);
  const hz2 = uhash(((frame ^ 0x5bd1e995) + 0x85ebca6b) >>> 0);
  const half = new Float32Array(Math.ceil(width / 2));
  for (let y = 0; y < height; y++) {
    const row = uhash(y ^ hz);
    const row2 = uhash((y >> 1) ^ hz2);
    if ((y & 1) === 0) for (let c = 0; c < half.length; c++) half[c] = unit(uhash(c ^ row2)) - 0.5;
    for (let x = 0; x < width; x++) out[y * width + x] = (unit(uhash(x ^ row)) - 0.5) * 0.6 + half[x >> 1] * 0.4;
  }
  return out;
}

// ---- linear-light stages ----

const LUT = 4096;
const TO_SRGB255 = Float32Array.from({ length: LUT + 2 }, (_, i) => {
  const l = Math.min(1, i / LUT);
  return 255 * (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);
});
const srgb255 = (l) => {
  if (l <= 0) return 0;
  if (l >= 1) return 255;
  const f = l * LUT;
  const i = f | 0;
  return TO_SRGB255[i] + (TO_SRGB255[i + 1] - TO_SRGB255[i]) * (f - i);
};

/** Add the warm halo: highlights above the threshold, blurred wide, tinted, added in linear light. */
function addHalation(lin, width, height, amount) {
  const [R, G, B] = lin;
  const cell = Math.max(2, Math.round(Math.min(width, height) / 135));
  const cw = Math.ceil(width / cell);
  const ch = Math.ceil(height / cell);
  let grid = new Float32Array(cw * ch);
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / cell) * cw;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const l = Math.min(32, Math.max(R[i], G[i], B[i]));
      if (l > HALO_THRESHOLD) grid[row + Math.floor(x / cell)] += (0.2126 * R[i] + 0.7152 * G[i] + 0.0722 * B[i]) * ((l - HALO_THRESHOLD) / l);
    }
  }
  for (let i = 0; i < grid.length; i++) grid[i] /= cell * cell;
  // Two box passes of 5 taps each way make a soft triangle about four cells wide.
  const blur = (src, along) => {
    const dst = new Float32Array(src.length);
    const n = along === "x" ? cw : ch;
    const lines = along === "x" ? ch : cw;
    for (let l = 0; l < lines; l++) {
      for (let k = 0; k < n; k++) {
        let s = 0;
        for (let d = -2; d <= 2; d++) {
          const j = Math.min(n - 1, Math.max(0, k + d));
          s += along === "x" ? src[l * cw + j] : src[j * cw + l];
        }
        dst[along === "x" ? l * cw + k : k * cw + l] = s / 5;
      }
    }
    return dst;
  };
  for (let pass = 0; pass < 2; pass++) grid = blur(blur(grid, "x"), "y");
  for (let y = 0; y < height; y++) {
    const gy = Math.min(ch - 1, Math.max(0, (y + 0.5) / cell - 0.5));
    const y0 = Math.floor(gy);
    const y1 = Math.min(ch - 1, y0 + 1);
    const fy = gy - y0;
    for (let x = 0; x < width; x++) {
      const gx = Math.min(cw - 1, Math.max(0, (x + 0.5) / cell - 0.5));
      const x0 = Math.floor(gx);
      const x1 = Math.min(cw - 1, x0 + 1);
      const fx = gx - x0;
      const h = (grid[y0 * cw + x0] * (1 - fx) + grid[y0 * cw + x1] * fx) * (1 - fy) + (grid[y1 * cw + x0] * (1 - fx) + grid[y1 * cw + x1] * fx) * fy;
      const i = y * width + x;
      R[i] += HALO_COLOR[0] * h * amount;
      G[i] += HALO_COLOR[1] * h * amount;
      B[i] += HALO_COLOR[2] * h * amount;
    }
  }
}

/** Radial colour fringe: red sampled outward, blue inward, by the type path's law (cubic in the radius, `ca` px at 1080p). */
function fringe(lin, width, height, ca) {
  const [R, , B] = lin;
  const m = Math.min(width, height) / 1080; // pixels per reference pixel at 1080p
  const outR = new Float32Array(R.length);
  const outB = new Float32Array(B.length);
  const sample = (P, fx, fy) => {
    const x = Math.min(width - 1, Math.max(0, fx - 0.5));
    const y = Math.min(height - 1, Math.max(0, fy - 0.5));
    const x0 = x | 0;
    const y0 = y | 0;
    const x1 = Math.min(width - 1, x0 + 1);
    const y1 = Math.min(height - 1, y0 + 1);
    const tx = x - x0;
    const ty = y - y0;
    return (P[y0 * width + x0] * (1 - tx) + P[y0 * width + x1] * tx) * (1 - ty) + (P[y1 * width + x0] * (1 - tx) + P[y1 * width + x1] * tx) * ty;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - width / 2;
      const dy = y + 0.5 - height / 2;
      const g = ((dx * dx + dy * dy) / (m * m * 1080 * 1080)) * ((ca * 4) / 1920);
      const sx = dx * g;
      const sy = dy * g;
      const i = y * width + x;
      outR[i] = sample(R, x + 0.5 + sx, y + 0.5 + sy);
      outB[i] = sample(B, x + 0.5 - sx, y + 0.5 - sy);
    }
  }
  lin[0] = outR;
  lin[2] = outB;
}

/**
 * Run the kit on one master frame: halation, then ca, then grain (POST_ORDER). `rgba` is the blended frame
 * (not modified); returns a new opaque RGBA buffer. `frame` is the frame's index on the film's own clock.
 */
export function applyPost(rgba, width, height, frame, post) {
  const n = width * height;
  const s = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]; // sRGB code values, 0-255
  if (post.halation > 0 || post.ca > 0) {
    const lin = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) lin[c][i] = TO_LINEAR[rgba[i * 4 + c]];
    if (post.halation > 0) addHalation(lin, width, height, post.halation);
    if (post.ca > 0) fringe(lin, width, height, post.ca);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) s[c][i] = srgb255(lin[c][i]);
  } else {
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) s[c][i] = rgba[i * 4 + c];
  }
  const out = Buffer.alloc(n * 4);
  const noise = post.grain > 0 ? grainField(width, height, frame) : null;
  for (let i = 0; i < n; i++) {
    let r = s[0][i];
    let g = s[1][i];
    let b = s[2][i];
    if (noise) {
      // The type path adds grain in display units, strongest in the mid tones: amplitude 0.55 + 1.2 * l * (1 - l).
      const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const d = noise[i] * post.grain * (0.55 + 1.2 * l * (1 - l)) * 255;
      r += d; g += d; b += d;
    }
    out[i * 4] = Math.min(255, Math.max(0, Math.round(r)));
    out[i * 4 + 1] = Math.min(255, Math.max(0, Math.round(g)));
    out[i * 4 + 2] = Math.min(255, Math.max(0, Math.round(b)));
    out[i * 4 + 3] = 255;
  }
  return out;
}
