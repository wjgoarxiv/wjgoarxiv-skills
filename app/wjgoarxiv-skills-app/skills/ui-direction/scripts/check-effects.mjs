#!/usr/bin/env node
// check-effects.mjs: does a page use only the effects its world declared?
//
//   node check-effects.mjs <world.json> <page.html> [<page.css> ...]
//
// An effect is on only when the world lists it and the world's mode allows it. This reads the page
// for the finish layer's hooks and for hand-written blur, and reports each one the world did not ask for.
import { readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

// Which modes may declare each effect (references/taste-floor.md).
export const EFFECTS = {
  grain: ["persuade", "experience"],
  depth: ["persuade", "experience"],
  pointer: ["persuade", "experience"],
  glass: ["persuade", "experience"],
  scene: ["persuade", "experience"],
  shader: ["experience"],
};
const HOOKS = {
  grain: /\bfx-grain\b/u,
  depth: /\bfx-(far|near)\b|filter:\s*blur\(/u,
  pointer: /data-fx-pointer/u,
  glass: /\bfx-glass\b|backdrop-filter:\s*blur\(/u,
  scene: /animation-timeline:\s*(scroll|view)\(/u,
  shader: /getContext\(\s*["']webgl2?["']\s*\)|data-fx-hero/u,
};

export function declaredIssues(mode, effects) {
  const issues = [];
  for (const name of effects ?? []) {
    if (!EFFECTS[name]) issues.push(`effect "${name}" is not one of ${Object.keys(EFFECTS).join(", ")}`);
    else if (!EFFECTS[name].includes(mode)) issues.push(`effect "${name}" is not allowed on a ${mode ?? "mode-less"} page`);
  }
  return issues;
}

export function effectIssues(world, html, css = "") {
  const declared = world?.world?.effects ?? [];
  const issues = declaredIssues(world?.world?.mode, declared);
  const listed = (/<html[^>]*\bdata-fx="([^"]*)"/u.exec(html)?.[1] ?? "").split(/\s+/u).filter(Boolean);
  for (const name of listed) if (!declared.includes(name)) issues.push(`<html data-fx> lists "${name}", which the world does not declare`);
  const source = `${html}\n${css}`;
  for (const [name, hook] of Object.entries(HOOKS)) {
    if (hook.test(source) && !declared.includes(name)) issues.push(`the page uses ${name}, which the world does not declare`);
  }
  for (const name of declared) {
    if (EFFECTS[name] && !HOOKS[name].test(source)) issues.push(`the world declares ${name} and the page does not use it: build it or drop it from the seed`);
  }
  const pointers = html.match(/data-fx-pointer/gu)?.length ?? 0;
  if (pointers > 1) issues.push(`${pointers} pointer-lit elements; a page has one`);
  const heroes = html.match(/<canvas\b[^>]*\bdata-fx-hero\b/gu)?.length ?? 0;
  if (heroes > 1) issues.push(`${heroes} hero canvases; a page has one`);
  return issues;
}

function main(argv) {
  const [worldFile, htmlFile, ...cssFiles] = argv;
  if (!worldFile || !htmlFile) { console.error("usage: check-effects.mjs <world.json> <page.html> [<page.css> ...]"); return 2; }
  const issues = effectIssues(JSON.parse(readFileSync(worldFile, "utf8")), readFileSync(htmlFile, "utf8"), cssFiles.map((file) => readFileSync(file, "utf8")).join("\n"));
  for (const issue of issues) console.log(issue);
  if (!issues.length) console.log("effects match the world");
  return issues.length ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
