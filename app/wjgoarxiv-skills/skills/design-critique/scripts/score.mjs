#!/usr/bin/env node
// score.mjs: decide what a critique round means.
//
//   node score.mjs <round.json>
//
// A round is { round, verdict, notes: [{ id, evidence: { contract, runtime, correction }, text }],
// rejected: [..], pair: { order: ["a","b"], previous: "a"|"b", better: "a"|"b"|"same" } }.
// The critic compares the new render with the previous one without knowing which is which; the
// round is accepted only when it picked the new one. Round 1 has no pair and is never "accepted".
import { readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const VERDICTS = ["recapture", "rebuild", "fix", "ship"];
export const MAX_NOTES = 5;
export const MAX_ROUNDS = 2;
const EVIDENCE = ["contract", "runtime", "correction"];

export function roundIssues(round) {
  const issues = [];
  if (!Number.isInteger(round?.round) || round.round < 1) issues.push("round must be 1 or more");
  if (!VERDICTS.includes(round?.verdict)) issues.push(`verdict must be one of ${VERDICTS.join(", ")}`);
  const notes = Array.isArray(round?.notes) ? round.notes : null;
  if (!notes) issues.push("notes must be a list");
  else {
    if (notes.length > MAX_NOTES) issues.push(`at most ${MAX_NOTES} notes, not ${notes.length}`);
    notes.forEach((note, index) => {
      for (const key of EVIDENCE) if (typeof note?.evidence?.[key] !== "string" || !note.evidence[key].trim()) issues.push(`note ${index + 1} has no ${key} evidence`);
    });
    if (round.verdict === "ship" && notes.length) issues.push("a ship verdict carries no open notes");
    if (["fix", "rebuild"].includes(round.verdict) && !notes.length) issues.push(`a ${round.verdict} verdict needs at least one note`);
  }
  if (!Array.isArray(round?.rejected)) issues.push("rejected must list what was considered and dropped (it may be empty)");
  if (round?.round > 1) {
    const pair = round.pair;
    if (!pair || !["a", "b"].includes(pair.previous) || !["a", "b", "same"].includes(pair.better)) issues.push("round 2 and later need a blind pair: previous a|b and better a|b|same");
  }
  return issues;
}

// accepted: the blind comparison preferred the new render. stop: no further round may run.
export function decide(round) {
  const issues = roundIssues(round);
  if (issues.length) return { valid: false, issues, accepted: false, stop: false, next: "repair the round file" };
  const accepted = round.round > 1 && round.pair.better !== "same" && round.pair.better !== round.pair.previous;
  if (round.verdict === "recapture") return { valid: true, issues, accepted: false, stop: false, next: "capture again; this round does not count" };
  if (round.verdict === "ship") return { valid: true, issues, accepted: round.round === 1 ? false : accepted, stop: true, next: "subtraction pass, then hand to the person" };
  if (round.round > 1 && !accepted) return { valid: true, issues, accepted: false, stop: true, next: "keep the previous render; the change did not win the blind pair" };
  if (round.round >= MAX_ROUNDS) return { valid: true, issues, accepted, stop: true, next: "round limit reached; hand the open notes to the person" };
  return { valid: true, issues, accepted, stop: false, next: `answer each note, render again, run round ${round.round + 1}` };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) { console.error("usage: score.mjs <round.json>"); process.exitCode = 2; }
  else {
    const result = decide(JSON.parse(readFileSync(file, "utf8")));
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.valid ? 0 : 1;
  }
}
