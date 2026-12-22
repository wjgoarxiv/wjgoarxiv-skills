// Dimensions from published piping standards, as plain facts (millimetres). Every part and route reads its sizes
// from here, so a model is only as invented as the assumptions ledger says. Sizes not in a table are refused.
//
// Pipe OD and wall: ASME B36.10M (carbon steel) and B36.19M (stainless, 10S). PVC-U to ASTM D1785 shares the steel
// OD and the Schedule 40/80 walls.
// Flanges: ASME B16.5 weld-neck, raised face; tf is the flange thickness without the 1.6 mm raised face.
// Valves: ASME B16.10 face-to-face, class 150, flanged ends. Fittings: ASME B16.9 long-radius elbows and tees.
// Tube: fractional OD instrument tube with a typical wall and the minimum bend radius of a hand bender.
// Support spans: ASME B31.1 Table 121.5 suggested spans for steel pipe in water service.

const IN = 25.4;
const r1 = (v) => Math.round(v * 10) / 10;

/** NPS (inches) → OD and walls by schedule. */
export const PIPE = {
  0.125: { od: 10.3, wall: { '10S': 1.24, 40: 1.73, 80: 2.41 } },
  0.25: { od: 13.7, wall: { '10S': 1.65, 40: 2.24, 80: 3.02 } },
  0.375: { od: 17.1, wall: { '10S': 1.65, 40: 2.31, 80: 3.2 } },
  0.5: { od: 21.3, wall: { '10S': 2.11, 40: 2.77, 80: 3.73 } },
  0.75: { od: 26.7, wall: { '10S': 2.11, 40: 2.87, 80: 3.91 } },
  1: { od: 33.4, wall: { '10S': 2.77, 40: 3.38, 80: 4.55 } },
  1.25: { od: 42.2, wall: { '10S': 2.77, 40: 3.56, 80: 4.85 } },
  1.5: { od: 48.3, wall: { '10S': 2.77, 40: 3.68, 80: 5.08 } },
  2: { od: 60.3, wall: { '10S': 2.77, 40: 3.91, 80: 5.54 } },
  2.5: { od: 73.0, wall: { '10S': 3.05, 40: 5.16, 80: 7.01 } },
  3: { od: 88.9, wall: { '10S': 3.05, 40: 5.49, 80: 7.62 } },
  4: { od: 114.3, wall: { '10S': 3.05, 40: 6.02, 80: 8.56 } },
  6: { od: 168.3, wall: { '10S': 3.4, 40: 7.11, 80: 10.97 } },
  8: { od: 219.1, wall: { '10S': 3.76, 40: 8.18, 80: 12.7 } },
  10: { od: 273.1, wall: { '10S': 4.19, 40: 9.27, 80: 15.09 } },
  12: { od: 323.9, wall: { '10S': 4.57, 40: 10.31, 80: 17.48 } },
};

// Inches in the standard, converted once: [OD, tf, bolt circle, bolt count, bolt size in].
const F150 = { 0.5: [3.5, 0.38, 2.38, 4, 0.5], 0.75: [3.88, 0.44, 2.75, 4, 0.5], 1: [4.25, 0.5, 3.12, 4, 0.5], 1.25: [4.62, 0.56, 3.5, 4, 0.5],
  1.5: [5.0, 0.62, 3.88, 4, 0.5], 2: [6.0, 0.69, 4.75, 4, 0.625], 2.5: [7.0, 0.82, 5.5, 4, 0.625], 3: [7.5, 0.88, 6.0, 4, 0.625],
  4: [9.0, 0.88, 7.5, 8, 0.625], 6: [11.0, 0.94, 9.5, 8, 0.75], 8: [13.5, 1.06, 11.75, 8, 0.75] };
const F300 = { 0.5: [3.75, 0.5, 2.62, 4, 0.5], 0.75: [4.62, 0.56, 3.25, 4, 0.625], 1: [4.88, 0.62, 3.5, 4, 0.625], 1.5: [6.12, 0.69, 4.5, 4, 0.75],
  2: [6.5, 0.75, 5.0, 8, 0.625], 3: [8.25, 0.94, 6.62, 8, 0.75], 4: [10.0, 1.06, 7.88, 8, 0.75], 6: [12.5, 1.19, 10.62, 12, 0.75] };
const toMm = (t) => Object.fromEntries(Object.entries(t).map(([k, [od, tf, bc, n, b]]) => [k, { od: r1(od * IN), tf: r1(tf * IN), rf: 1.6, bc: r1(bc * IN), bolts: n, bolt: r1(b * IN) }]));
export const FLANGE = { 150: toMm(F150), 300: toMm(F300) };

/** B16.10 class 150 face-to-face (mm) by valve type and NPS. */
export const VALVE_FTF = {
  gate: { 0.5: 108, 0.75: 117, 1: 127, 1.5: 165, 2: 178, 3: 203, 4: 229, 6: 267 },
  ball: { 0.5: 108, 0.75: 117, 1: 127, 1.5: 165, 2: 178, 3: 203, 4: 229, 6: 267 }, // short pattern
  globe: { 0.5: 108, 0.75: 117, 1: 127, 1.5: 165, 2: 203, 3: 241, 4: 292, 6: 406 },
  check: { 0.5: 108, 0.75: 117, 1: 127, 1.5: 165, 2: 203, 3: 241, 4: 292, 6: 356 },
  butterfly: { 2: 43, 3: 46, 4: 52, 6: 56, 8: 60 },
};

/** B16.9 long-radius 90° elbow centre-to-end (1.5 × NPS from 3/4") and straight tee centre-to-end, mm. */
export const FITTING = {
  0.5: { elbow90: 38.1, tee: 25.4 }, 0.75: { elbow90: 28.6, tee: 28.6 }, 1: { elbow90: 38.1, tee: 38.1 },
  1.5: { elbow90: 57.2, tee: 57.2 }, 2: { elbow90: 76.2, tee: 63.5 }, 3: { elbow90: 114.3, tee: 85.7 },
  4: { elbow90: 152.4, tee: 104.8 }, 6: { elbow90: 228.6, tee: 142.9 }, 8: { elbow90: 304.8, tee: 177.8 },
};

/** Instrument tube: OD, typical wall and the smallest bend a hand bender makes (mm). */
export const TUBE = {
  0.125: { od: 3.18, wall: 0.71, minBend: 9.5 },
  0.25: { od: 6.35, wall: 0.89, minBend: 14.3 },
  0.375: { od: 9.53, wall: 0.89, minBend: 23.8 },
  0.5: { od: 12.7, wall: 1.24, minBend: 38.1 },
};

/** Suggested support span for steel pipe in water service (m), B31.1 Table 121.5; interpolated between rows. */
export const SPAN_STEEL = { 1: 2.1, 2: 3.0, 3: 3.7, 4: 4.3, 6: 5.2, 8: 5.8, 12: 7.0 };

export const nps = (size) => {
  const k = String(Number(size));
  if (!(k in PIPE)) throw new RangeError(`NPS ${size} is not a standard pipe size (${Object.keys(PIPE).join(', ')})`);
  return PIPE[k];
};
export const flange = (size, cls = 150) => {
  const t = FLANGE[cls]?.[String(Number(size))];
  if (!t) throw new RangeError(`no class ${cls} flange for NPS ${size} in the table`);
  return t;
};
export const valveLength = (type, size) => {
  const t = VALVE_FTF[type]?.[String(Number(size))];
  if (!t) throw new RangeError(`no B16.10 face-to-face for a ${type} valve of NPS ${size}`);
  return t;
};
export function supportSpan(size) {
  const ks = Object.keys(SPAN_STEEL).map(Number).sort((a, b) => a - b);
  if (size <= ks[0]) return SPAN_STEEL[ks[0]];
  for (let i = 1; i < ks.length; i++) if (size <= ks[i]) return SPAN_STEEL[ks[i - 1]] + (SPAN_STEEL[ks[i]] - SPAN_STEEL[ks[i - 1]]) * (size - ks[i - 1]) / (ks[i] - ks[i - 1]);
  return SPAN_STEEL[ks[ks.length - 1]];
}
