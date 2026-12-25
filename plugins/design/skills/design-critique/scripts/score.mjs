#!/usr/bin/env node
// score.mjs: decide what a critique round means.
//
//   node score.mjs <round.json>
//
// A round is { round, verdict, notes: [{ id, evidence: { contract, runtime, correction }, text }],
// rejected: [..], pair: { order: ["a","b"], previous: "a"|"b", better: "a"|"b"|"same" } }.
// The critic compares the new render with the previous one without knowing which is which; the
// round is accepted only when it picked the new one. Round 1 has no pair and is never "accepted".
//
// A deck is judged in sections of eight to ten pages: { round, pages: 18, sections: [{ pages: [1, 9], verdict,
// notes, rejected, pair }, ...] }. The five notes and the two rounds count for each section, and each note names
// its page. Round 1 covers every page; a later round holds only the sections that are still open.
import { readFileSync } from "node:fs";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const VERDICTS = ["recapture", "rebuild", "fix", "ship"];
export const MAX_NOTES = 5;
export const MAX_ROUNDS = 2;
export const SECTION_PAGES = [8, 10];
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

export function deckIssues(deck) {
  const issues = [];
  const [least, most] = SECTION_PAGES;
  if (!Number.isInteger(deck?.pages) || deck.pages < 1) return ["a deck round needs pages, the number of pages in the deck"];
  if (!deck.sections.length) return ["a deck round needs at least one section"];
  const seen = new Set();
  deck.sections.forEach((section, index) => {
    const [from, to] = Array.isArray(section?.pages) ? section.pages : [];
    const name = `section ${index + 1}`;
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to > deck.pages) { issues.push(`${name}: pages must be [first, last] inside the deck`); return; }
    if (to - from + 1 > most) issues.push(`${name}: at most ${most} pages, not ${to - from + 1}`);
    for (let page = from; page <= to; page += 1) { if (seen.has(page)) issues.push(`${name}: page ${page} is in two sections`); seen.add(page); }
    (Array.isArray(section.notes) ? section.notes : []).forEach((note, k) => {
      if (!Number.isInteger(note?.page) || note.page < from || note.page > to) issues.push(`${name}: note ${k + 1} names no page of the section`);
    });
  });
  // Small sections would raise the number of notes, which is what the limit is for.
  if (deck.sections.length > Math.ceil(deck.pages / least)) issues.push(`${deck.sections.length} sections for ${deck.pages} pages: a section has ${least} to ${most} pages`);
  if (deck.round === 1 && seen.size < deck.pages) issues.push(`round 1 leaves out ${deck.pages - seen.size} pages`);
  return issues;
}

export function decideDeck(deck) {
  const issues = deckIssues(deck);
  const sections = deck.sections.map((section) => ({ pages: section?.pages, ...decide({ ...section, round: deck.round }) }));
  sections.forEach((s, index) => issues.push(...s.issues.map((issue) => `section ${index + 1}: ${issue}`)));
  const valid = !issues.length;
  return { valid, issues, sections, stop: valid && sections.every((s) => s.stop), next: valid ? sections.map((s) => `pages ${s.pages.join("-")}: ${s.next}`).join("; ") : "repair the round file" };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) { console.error("usage: score.mjs <round.json>"); process.exitCode = 2; }
  else {
    const round = JSON.parse(readFileSync(file, "utf8"));
    const result = Array.isArray(round?.sections) ? decideDeck(round) : decide(round);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.valid ? 0 : 1;
  }
}
