// Scene starter: a block cut out of layered ground, with a well drilled along its front face.
//
//   node build.mjs [out-dir] [--tokens deck-tokens.json]
//
// Here a stack of slabs is the real object: strata that touch over their whole face, named in LAYERS from the bottom up.
// Change the thicknesses, tones and names, then the well path. The well lies in the cut face, so nothing hides it.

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

const W = 420; // along the cut face
const D = 230; // into the ground block
const LAYERS = [
  { name: "basement rock", h: 34, tone: "concrete" },
  { name: "water-bearing sand", h: 44, tone: "liquid", label: "Water-bearing sand", grains: 90 },
  { name: "gas-bearing sand", h: 40, tone: "accent", label: "Gas-bearing sand", grains: 80 },
  { name: "cap rock", h: 46, tone: "cast", label: "Cap rock, tight shale" },
  { name: "overburden", h: 62, tone: "warm", label: "Overburden" },
  { name: "top soil", h: 10, tone: "frame" },
];

const v = createIsoView({ azimuth: 58, elevation: 24, tokens });
v.halo({ plan: { x: 0, y: 0, w: W, d: D }, z: 0 });

// Fixed sequence, so every build scatters the grains alike.
let seed = 7;
const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let z = 0;
LAYERS.forEach((layer, i) => {
  layer.z = z;
  layer.part = v.box({ name: layer.name, plan: { x: 0, y: 0, w: W, d: D }, z, h: layer.h, tone: layer.tone, layer: -1, bias: i * 1000 });
  if (layer.grains) {
    const points = Array.from({ length: layer.grains }, () => [6 + next() * (W - 12), D, layer.z + 4 + next() * (layer.h - 8)]);
    v.dots({ name: `${layer.name} grains`, points, r: 0.28, bias: 100 });
  }
  z += layer.h;
});
const top = z;
const gas = LAYERS[2];
const mid = gas.z + gas.h * 0.55;

// The well: casing through the overburden, a thinner liner turning along the gas-bearing sand.
const WX = 120;
v.pipe({ name: "liner", points: [[WX, D, top - 70], [WX, D, mid], [W - 50, D, mid]], r: 3.6, bend: 46, tone: "stainless", bias: 400 });
const casing = v.pipe({ name: "casing", points: [[WX, D, top], [WX, D, top - 84]], r: 6.4, tone: "stainless", bias: 500 });
const slots = Array.from({ length: 9 }, (_, i) => WX + 76 + i * 20);
for (const x of slots) v.pipe({ name: "perforation", points: [[x, D, mid - 10], [x, D, mid + 10]], r: 1.1, tone: "cast", bias: 390 });

// Surface: everything stands on the soil, the rig above the well.
const rig = { bias: 600 };
v.box({ name: "rig floor", plan: { x: WX - 34, y: D - 68, w: 68, d: 66 }, z: top, h: 14, tone: "steel", bias: 560 });
const foot = [[-26, -60], [26, -60], [26, -8], [-26, -8]];
const crown = [WX, D - 34, top + 134];
for (const [x, y] of foot) v.pipe({ name: "derrick", points: [[WX + x, D + y, top + 14], [crown[0] + x * 0.22, crown[1] + (y + 34) * 0.22, crown[2]]], r: 2, tone: "steel", ...rig });
for (const f of [0.25, 0.5, 0.74]) {
  const ring = foot.map(([x, y]) => { const s = 1 - 0.78 * f; return [WX + x * s, crown[1] + (y + 34) * s, top + 14 + 120 * f]; });
  ring.forEach((p, i) => v.pipe({ name: "derrick bracing", points: [p, ring[(i + 1) % 4]], r: 1.2, tone: "steel", ...rig }));
}
const block = v.box({ name: "crown block", plan: { x: WX - 9, y: D - 43, w: 18, d: 18 }, z: crown[2], h: 9, tone: "cast", bias: 640 });
v.box({ name: "control cabin", plan: { x: 196, y: D - 92, w: 58, d: 38 }, z: top, h: 28, tone: "stainless", bias: 560 });
for (const x of [298, 346]) v.lathe({ name: "mud tank", origin: [x, D - 70, top], profile: [[0, 0], [0, 19], [36, 19], [40, 0]], tone: "steel", bias: 560 });
v.pipe({ name: "mud line", points: [[WX + 34, D - 26, top + 6], [346, D - 26, top + 6], [346, D - 52, top + 6]], r: 2.6, tone: "cast", bias: 570 });

v.callout({ part: block, text: "Drilling rig", side: "left" });
v.callout({ part: casing, text: "Casing", side: "left" });
for (const layer of LAYERS) if (layer.label) v.callout({ part: layer.part, at: [W, D * 0.55, layer.z + layer.h / 2], text: layer.label, side: "right" });

const height = 100;
const fig = createFigure({ width: TEACHING.width, height, mode: "teaching", tokens, title: "Horizontal well in a gas-bearing sand", desc: "A block of layered ground cut open along a well that turns into the gas-bearing sand under the cap rock." });
fig.panel(null, [0, 0, TEACHING.width, height]).iso(v);
mkdirSync(out, { recursive: true });
const file = join(out, "scene-reservoir.svg");
writeFileSync(file, fig.render());
for (const warning of fig.warnings()) console.warn(`WARN ${warning}`);
console.log(file);
