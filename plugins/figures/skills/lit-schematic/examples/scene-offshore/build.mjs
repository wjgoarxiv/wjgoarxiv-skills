// Scene starter: a fixed platform standing in the sea, with the well and its pipeline on the sea floor.
//
//   node build.mjs [out-dir] [--tokens deck-tokens.json]
//
// The sea is a clear block. Whatever stands in it is painted first, then the water, then what rises above it (WET, SEA, DRY):
// a part that crosses the surface is drawn as two pieces that meet there.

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

const W = 380;
const D = 240;
const LEVEL = 130; // of the sea above its floor
const DECK = 164;
const [CX, CY] = [170, 120];
const WET = 0;
const SEA = 3000;
const DRY = 6000;

const v = createIsoView({ azimuth: 52, elevation: 24, tokens });
v.halo({ plan: { x: 0, y: 0, w: W, d: D }, z: -52 });
v.box({ name: "rock", plan: { x: 0, y: 0, w: W, d: D }, z: -52, h: 32, tone: "concrete", layer: -1 });
const floor = v.box({ name: "sea floor", plan: { x: 0, y: 0, w: W, d: D }, z: -20, h: 20, tone: "warm", layer: -1, bias: 500 });
const sea = v.box({ name: "sea", plan: { x: 0, y: 0, w: W, d: D }, z: 0, h: LEVEL, tone: "liquid", opacity: 0.5, bias: SEA });

// Jacket: four legs leaning inward, with rings of bracing.
const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const spread = (h) => 62 - 26 * (h / DECK);
const legAt = ([x, y], h) => [CX + x * spread(h), CY + y * spread(h), h];
let jacket;
for (const c of corners) {
  jacket = v.pipe({ name: "jacket leg", points: [legAt(c, 0), legAt(c, LEVEL)], r: 5, tone: "steel", bias: WET });
  v.pipe({ name: "jacket leg", points: [legAt(c, LEVEL), legAt(c, DECK)], r: 5, tone: "steel", bias: DRY });
}
for (const h of [14, 66, 116]) corners.forEach((c, i) => v.pipe({ name: "jacket bracing", points: [legAt(c, h), legAt(corners[(i + 1) % 4], h)], r: 2.4, tone: "steel", bias: WET }));
for (const [low, high] of [[14, 66], [66, 116]]) corners.forEach((c, i) => v.pipe({ name: "jacket bracing", points: [legAt(c, low), legAt(corners[(i + 1) % 4], high)], r: 2, tone: "steel", bias: WET }));

// Well: riser from the tree on the sea floor up to the deck, and the pipeline to shore.
v.pipe({ name: "riser", points: [[CX, CY, 22], [CX, CY, LEVEL]], r: 4, tone: "accent", bias: WET });
v.pipe({ name: "riser", points: [[CX, CY, LEVEL], [CX, CY, DECK]], r: 4, tone: "accent", bias: DRY });
v.lathe({ name: "wellhead", origin: [CX, CY, 0], profile: [[0, 0], [0, 13], [8, 13], [8, 8], [22, 8], [22, 0]], tone: "cast", bias: WET });
v.pipe({ name: "export riser", points: [[CX + 48, CY + 52, LEVEL], [CX + 48, CY + 52, 6], [CX + 48, D - 20, 6], [W - 4, D - 20, 6]], r: 4, bend: 16, tone: "brass", bias: WET + 60 });
const pipeline = { at: [W - 70, D - 20, 9] };

// Topsides, from the deck up.
const deck = (name, x, y, w, d, z, h, tone, k) => v.box({ name, plan: { x: CX + x, y: CY + y, w, d }, z, h, tone, bias: DRY + k });
deck("cellar deck", -60, -56, 120, 112, DECK, 8, "steel", 400);
for (const c of corners) v.pipe({ name: "deck post", points: [[CX + c[0] * 48, CY + c[1] * 44, DECK + 8], [CX + c[0] * 48, CY + c[1] * 44, DECK + 30]], r: 3, tone: "steel", bias: DRY + 800 });
deck("process module", -30, -30, 66, 60, DECK + 8, 22, "stainless", 700);
const main = deck("main deck", -70, -62, 140, 124, DECK + 30, 8, "steel", 1200);
const quarters = deck("living quarters", 22, -54, 42, 60, DECK + 38, 40, "stainless", 1600);
v.lathe({ name: "helideck", origin: [CX + 43, CY - 24, DECK + 78], profile: [[0, 0], [0, 33], [5, 33], [5, 0]], tone: "frame", bias: DRY + 2000 });
const base = [[-24, -24], [24, -24], [24, 24], [-24, 24]].map(([x, y]) => [CX - 34 + x, CY + 6 + y]);
const crown = [CX - 34, CY + 6, DECK + 140];
for (const [x, y] of base) v.pipe({ name: "derrick", points: [[x, y, DECK + 38], [crown[0] + (x - crown[0]) * 0.2, crown[1] + (y - crown[1]) * 0.2, crown[2]]], r: 2.2, tone: "steel", bias: DRY + 1700 });
for (const f of [0.3, 0.6]) {
  const ring = base.map(([x, y]) => [crown[0] + (x - crown[0]) * (1 - 0.8 * f), crown[1] + (y - crown[1]) * (1 - 0.8 * f), DECK + 38 + 102 * f]);
  ring.forEach((p, i) => v.pipe({ name: "derrick bracing", points: [p, ring[(i + 1) % 4]], r: 1.4, tone: "steel", bias: DRY + 1700 }));
}
const derrick = v.box({ name: "crown block", plan: { x: crown[0] - 8, y: crown[1] - 8, w: 16, d: 16 }, z: crown[2], h: 9, tone: "cast", bias: DRY + 1800 });
v.pipe({ name: "flare boom", points: [[CX - 68, CY + 40, DECK + 36], [CX - 68, CY + 124, DECK + 84]], r: 2.6, tone: "steel", bias: DRY + 1900 });
v.sphere({ name: "flare tip", center: [CX - 68, CY + 126, DECK + 87], r: 5, tone: "accent", bias: DRY + 1950 });

v.callout({ part: derrick, text: "Derrick", side: "left" });
v.callout({ part: quarters, at: [CX + 64, CY - 30, DECK + 52], text: "Living quarters", side: "right" });
v.callout({ part: main, at: [CX + 70, CY + 30, DECK + 34], text: "Main deck", side: "right" });
v.callout({ part: sea, at: [W, D * 0.35, LEVEL * 0.72], text: "Sea, 130 m deep", side: "right" });
v.callout({ part: { name: "export riser" }, at: pipeline.at, text: "Pipeline to shore", side: "right" });
v.callout({ part: jacket, at: legAt(corners[3], 60), text: "Steel jacket", side: "left" });
v.callout({ part: floor, at: [30, D, -10], text: "Sea floor", side: "left" });

const height = 110;
const fig = createFigure({ width: TEACHING.width, height, mode: "teaching", tokens, title: "Fixed platform at sea", desc: "A steel platform on the sea floor with its well, decks, derrick, living quarters and the pipeline to shore." });
fig.panel(null, [0, 0, TEACHING.width, height]).iso(v);
mkdirSync(out, { recursive: true });
const file = join(out, "scene-offshore.svg");
writeFileSync(file, fig.render());
for (const warning of fig.warnings()) console.warn(`WARN ${warning}`);
console.log(file);
