#!/usr/bin/env node
// compose-cover.mjs: write README cover SVGs, light and dark, from a title, one line and an optional world file.
//
//   node compose-cover.mjs --composition poster|object|spec|procedural|animated|all --title "Title" --line "One line"
//        --out-dir <existing directory> [--world <style.json>] [--kicker "Label"] [--seed 7] [--name cover]
//
// Files are named <name>-<composition>-<mode>.svg and are never overwritten: pick a fresh --name or directory.
import { lstatSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { COMPOSITIONS, renderCover } from "./compositions.mjs";
import { loadWorld } from "./kit.mjs";

const FLAGS = new Set(["--composition", "--title", "--line", "--kicker", "--world", "--seed", "--out-dir", "--name"]);

function parse(argv) {
  const out = new Map();
  for (let i = 0; i < argv.length; i += 2) {
    if (!FLAGS.has(argv[i]) || argv[i + 1] === undefined) throw new Error(`USAGE unknown or incomplete ${argv[i]}`);
    out.set(argv[i], argv[i + 1]);
  }
  return out;
}

try {
  const args = parse(process.argv.slice(2));
  for (const flag of ["--composition", "--title", "--out-dir"]) if (!args.get(flag)) throw new Error(`USAGE ${flag} is required`);
  const dir = args.get("--out-dir");
  if (!lstatSync(dir).isDirectory()) throw new Error("--out-dir must be an existing directory");
  const choice = args.get("--composition");
  const names = choice === "all" ? Object.keys(COMPOSITIONS) : [choice];
  const world = loadWorld(args.get("--world"));
  const seed = args.has("--seed") ? Number(args.get("--seed")) : undefined;
  if (seed !== undefined && !Number.isInteger(seed)) throw new Error("--seed must be an integer");
  const base = args.get("--name") ?? "cover";
  if (!/^[A-Za-z0-9._-]{1,64}$/u.test(base)) throw new Error("--name may hold letters, digits, dot, dash and underscore");
  for (const composition of names) {
    for (const mode of ["light", "dark"]) {
      const { svg, meta } = renderCover({ composition, mode, world, seed, title: args.get("--title").replaceAll("\\n", "\n"), line: args.get("--line") ?? "", kicker: args.get("--kicker") ?? "" });
      const file = join(dir, `${base}-${composition}-${mode}.svg`);
      writeFileSync(file, svg, { flag: "wx" });
      console.log(JSON.stringify({ file, ...meta }));
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
