// Worked example: isometric window cutaway of a shell-and-tube heat exchanger (static figure).
// The geometry lives in scene.mjs.
//
//   node build.mjs [out-dir]           -> iso-heat-exchanger.svg

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { scene } from "./scene.mjs";

const args = process.argv.slice(2);
const out = resolve(args.find((a) => !a.startsWith("--")) ?? ".");
mkdirSync(out, { recursive: true });

const still = scene();
const file = join(out, "iso-heat-exchanger.svg");
writeFileSync(file, still.svg);
for (const warning of still.warnings) console.warn(`WARN ${warning}`);
console.log(file);
