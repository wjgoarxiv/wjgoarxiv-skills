// Worked example: a teaching figure for a slide. One small apparatus, few parts, large labels.
//
//   node build.mjs [out-dir] [--tokens deck-tokens.json]
//
// Parts list (written before any geometry): bench; stand base, rod, two clamps; glass column with a window; gravel, sand
// and water inside; inlet hose, inlet funnel, outlet hose, outlet valve, flask with filtered water.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { createFigure } from "../../scripts/lib/figure.mjs";
import { createIsoView } from "../../scripts/lib/iso.mjs";
import { TEACHING } from "../../scripts/lib/theme.mjs";
import { readTokens } from "../../scripts/lib/tokens.mjs";

const args = process.argv.slice(2);
const at = args.indexOf("--tokens");
const tokens = at < 0 ? null : readTokens(resolve(args.splice(at, 2)[1] ?? ""));
const out = resolve(args[0] ?? ".");

const v = createIsoView({ azimuth: 40, elevation: 22, tokens });
const cylinder = (name, [x, y], z0, z1, r, tone, more = {}) =>
  v.lathe({ name, origin: [x, y, 0], profile: [[z0, 0], [z0, r], [z1, r], [z1, 0]], tone, ...more });

v.halo({ plan: { x: -70, y: -60, w: 260, d: 130, r: 6 }, z: -8 });
v.box({ name: "bench", plan: { x: -70, y: -60, w: 260, d: 130, r: 6 }, z: -8, h: 8, tone: "lo", layer: -1 });

const C = [0, 0];
v.box({ name: "stand base", plan: { x: -58, y: 8, w: 62, d: 52, r: 4 }, z: 0, h: 6, tone: "cast", bias: -40 });
cylinder("stand rod", [-36, 38], 6, 262, 3, "stainless", { bias: -40 });
for (const z of [78, 214]) v.pipe({ name: "clamp", points: [[-36, 38, z], [0, 0, z]], r: 3, tone: "cast", bias: -30 });

const column = v.lathe({
  name: "glass column", origin: [...C, 0], tone: "glass", wall: 2,
  profile: [[50, 0], [50, 22], [240, 22], [240, 0]], cut: { from: 58, to: 232, span: 130 },
});
const gravel = cylinder("gravel", C, 52, 84, 19.5, "concrete", { into: column });
const sand = cylinder("sand", C, 84, 168, 19.5, "warm", { into: column });
const water = cylinder("water", C, 168, 214, 19.5, "liquid", { into: column });
cylinder("lid", C, 240, 247, 25, "cast");
cylinder("bottom cap", C, 43, 50, 25, "cast");

const inlet = v.pipe({ name: "inlet hose", points: [[0, 0, 247], [0, 0, 276], [70, 0, 276], [70, 0, 258]], r: 3.4, tone: "rubber" });
// A body that narrows inward is two bodies: each lathe is painted over its own convex outline.
v.lathe({ name: "feed bottle", origin: [70, 0, 0], tone: "liquid", profile: [[196, 0], [196, 19], [240, 19], [252, 7], [252, 0]] });
cylinder("bottle neck", [70, 0], 252, 262, 7, "liquid");
v.box({ name: "bottle shelf", plan: { x: 44, y: -26, w: 52, d: 52, r: 3 }, z: 189, h: 7, tone: "frame", bias: -20 });
cylinder("shelf post", [70, 0], 0, 189, 4, "stainless", { bias: -20 });

v.pipe({ name: "outlet hose", points: [[0, 0, 43], [0, 0, 22], [118, 0, 22], [118, 0, 84], [140, 0, 84], [140, 0, 62]], r: 3.4, tone: "rubber" });
const valve = v.sphere({ name: "outlet valve", center: [34, 0, 22], r: 8, tone: "brass", bias: 20 });
const flask = v.lathe({ name: "flask", origin: [140, 0, 0], tone: "liquid", profile: [[0, 0], [0, 27], [6, 27], [38, 9], [38, 0]] });
cylinder("flask neck", [140, 0], 38, 58, 9, "liquid");

v.callout({ part: inlet, at: inlet.anchor(0.5), text: "Raw water in", side: "right" });
v.callout({ part: water, text: "Standing water", side: "left" });
v.callout({ part: sand, text: "Sand, 84 mm", side: "left" });
v.callout({ part: gravel, text: "Gravel, 32 mm", side: "left" });
v.callout({ part: valve, text: "Flow valve", side: "left" });
v.callout({ part: flask, at: flask.anchor(0.4), text: "Filtered water", side: "right" });

const height = 100;
const fig = createFigure({ width: TEACHING.width, height, mode: "teaching", tokens, title: "Sand filter on the bench", desc: "Water runs from a bottle through sand and gravel in a glass column into a flask." });
fig.panel(null, [0, 0, TEACHING.width, height]).iso(v);
mkdirSync(out, { recursive: true });
const file = join(out, "teaching-sand-filter.svg");
writeFileSync(file, fig.render());
for (const warning of fig.warnings()) console.warn(`WARN ${warning}`);
console.log(file);
