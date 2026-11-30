#!/usr/bin/env node
// check-contract.mjs: is a direction contract complete enough to build from?
//
//   node check-contract.mjs <direction.md> [<other-candidate.md> ...]
//
// It checks that the contract is filled in, never that it is good: the critic and the person judge
// that. With several files it also checks that the candidates differ, so three near-copies of one
// idea cannot pass as a choice.
import { readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const MODES = ["persuade", "operate", "read", "experience"];
export const BLOCKS = ["THESIS", "OWN-WORLD", "STORY", "FIRST VIEWPORT", "FORM", "FINISH"];
export const FIELDS = ["mode", "rut", "subject", "imagery", "colour", "light", "display_vh", "style", "interaction"];
// Read-once pages in the reference set held display type at a fifth to a third of the viewport
// height; a page that persuades or is an experience declares at least this much.
export const DISPLAY_VH_FLOOR = 18;
const AXES = ["style", "colour", "imagery"];

export function parseContract(text) {
  const fields = {};
  const blocks = {};
  let block = null;
  for (const line of String(text).split(/\r?\n/u)) {
    const heading = /^##\s+(.+?)\s*$/u.exec(line);
    if (heading) { block = heading[1].toUpperCase(); blocks[block] = ""; continue; }
    const field = block ? null : /^([a-z_]+):\s*(.*)$/u.exec(line);
    if (field) fields[field[1]] = field[2].trim();
    else if (block) blocks[block] += `${line}\n`;
  }
  for (const key of Object.keys(blocks)) blocks[key] = blocks[key].trim();
  return { fields, blocks };
}

const words = (text) => text.split(/\s+/u).filter(Boolean).length;

export function contractIssues(text) {
  const { fields, blocks } = parseContract(text);
  const issues = [];
  for (const key of FIELDS) if (!fields[key]) issues.push(`${key}: is empty`);
  if (fields.mode && !MODES.includes(fields.mode.toLowerCase())) issues.push(`mode: must be one of ${MODES.join(", ")}`);
  for (const name of BLOCKS) {
    if (!(name in blocks)) issues.push(`## ${name} is missing`);
    else if (words(blocks[name]) < 8) issues.push(`## ${name} needs a full sentence`);
  }
  const vh = Number(fields.display_vh);
  const mode = (fields.mode ?? "").toLowerCase();
  if (["persuade", "experience"].includes(mode) && words(blocks["IMAGE PLAN"] ?? "") < 8) issues.push("## IMAGE PLAN is missing: say what each section shows, or why it is type only");
  if (fields.display_vh && !Number.isFinite(vh)) issues.push("display_vh: must be a number (percent of viewport height)");
  else if (["persuade", "experience"].includes(mode) && vh < DISPLAY_VH_FLOOR) issues.push(`display_vh: a ${mode} page declares ${DISPLAY_VH_FLOOR} or more, not ${vh}`);
  if (fields.imagery && /^(none|n\/a|-)$/iu.test(fields.imagery) && ["persuade", "experience"].includes(mode)) issues.push(`imagery: a ${mode} page names its image source (photograph, render, drawn illustration, or composition-as-image)`);
  return issues;
}

// Candidates must differ on at least two of style, colour and imagery.
export function tooSimilar(texts) {
  const parsed = texts.map((text) => parseContract(text).fields);
  const pairs = [];
  for (let i = 0; i < parsed.length; i += 1) {
    for (let j = i + 1; j < parsed.length; j += 1) {
      const differing = AXES.filter((axis) => (parsed[i][axis] ?? "").toLowerCase() !== (parsed[j][axis] ?? "").toLowerCase());
      if (differing.length < 2) pairs.push([i, j]);
    }
  }
  return pairs;
}

function main(files) {
  if (!files.length) { console.error("usage: check-contract.mjs <direction.md> [<other-candidate.md> ...]"); return 2; }
  const texts = files.map((file) => readFileSync(file, "utf8"));
  let failed = false;
  texts.forEach((text, index) => {
    const issues = contractIssues(text);
    if (issues.length) failed = true;
    console.log(`${files[index]}: ${issues.length ? "incomplete" : "complete"}`);
    for (const issue of issues) console.log(`  ${issue}`);
  });
  for (const [i, j] of tooSimilar(texts)) { failed = true; console.log(`${files[i]} and ${files[j]} differ on fewer than two of ${AXES.join(", ")}`); }
  return failed ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
