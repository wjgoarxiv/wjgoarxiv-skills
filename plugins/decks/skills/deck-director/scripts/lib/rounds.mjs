// rounds.json: what each review round found, what stood up to a second look, and whether another round pays.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { DeckError, fragments } from "./stage.mjs";

/** What every round looks for. `changed` reads the places the round before it mended, so round one has none. */
export const LENSES = ["facts", "contradictions", "ten-seconds", "spoken", "figures", "changed"];
const VERDICTS = ["accepted", "refuted", "owner"];
const LAST = 3;
const SHARE = 0.5;

const said = (v) => typeof v === "string" && v.trim() !== "";
const accepted = (round) => round.findings.filter((f) => f.verdict === "accepted");

function issuesOf(rounds, pages) {
  const issues = [];
  const ids = new Set();
  const mended = new Set();
  rounds.forEach((r, i) => {
    const n = i + 1;
    if (n > LAST) issues.push(`round ${n}: three rounds are the limit`);
    if (r?.round !== n || !Array.isArray(r.findings) || !Array.isArray(r.lenses)) {
      issues.push(`round ${n}: needs round: ${n}, lenses and findings`);
      return;
    }
    const missing = LENSES.filter((l) => !r.lenses.includes(l) && !(n === 1 && l === "changed"));
    if (missing.length) issues.push(`round ${n}: did not look for ${missing.join(", ")}`);
    r.findings.forEach((f, k) => {
      const say = (text) => issues.push(`round ${n}, ${said(f?.id) ? f.id : `finding ${k + 1}`}: ${text}`);
      if (!said(f?.id)) say("no id");
      else if (ids.has(f.id)) say("the id is used twice");
      ids.add(f?.id);
      if (!LENSES.includes(f?.lens)) say(`lens is one of ${LENSES.join(", ")}`);
      if (!said(f?.claim)) say("no claim");
      if (!said(f?.evidence)) say("no evidence: the words or the place that show it");
      if (!VERDICTS.includes(f?.verdict)) say(`verdict is one of ${VERDICTS.join(", ")}`);
      else if (f.verdict !== "owner" && !said(f.checked)) say("checked must say what the refuter opened and saw");
      const strange = Array.isArray(f?.pages) && f.pages.length ? f.pages.filter((p) => !pages.includes(p)) : ["(none)"];
      if (strange.length) say(`there is no page ${strange.join(", ")}`);
      if (f?.caused_by && !mended.has(f.caused_by)) say("caused_by names no accepted finding of an earlier round");
    });
    for (const f of accepted({ findings: r.findings.filter(Boolean) })) mended.add(f.id);
  });
  return issues;
}

/** Whether to stop, and which round would be next. */
export function decide(rounds, pages) {
  const issues = issuesOf(rounds, pages);
  const next = rounds.length + 1;
  if (issues.length || !rounds.length) return { issues, stop: false, next, share: 0, why: issues.length ? "rounds.json is not complete" : "no round has run" };
  const good = accepted(rounds.at(-1));
  const share = good.length ? good.filter((f) => f.caused_by).length / good.length : 0;
  const why = !good.length ? "the last round found nothing that stood up"
    : share >= SHARE ? "half or more of what was found came from an earlier repair"
      : rounds.length >= LAST ? "three rounds are the limit" : null;
  return { issues, stop: Boolean(why), next, share, why: why ?? `mend what was accepted, then run round ${next}` };
}

/** Pages in groups of ten at most, as even as they can be: one reader each. */
export function sections(pages) {
  const count = Math.ceil(pages.length / 10);
  let from = 0;
  return Array.from({ length: count }, (_, i) => pages.slice(from, from += Math.ceil((pages.length - from) / (count - i))));
}

export function rounds(dir) {
  const pages = fragments(dir).map((f) => f.file.replace(/\.html$/u, ""));
  const file = path.join(dir, "rounds.json");
  let rows = [];
  if (existsSync(file)) {
    try {
      rows = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      rows = null;
    }
    if (!Array.isArray(rows)) throw new DeckError("rounds.json is not a list of rounds");
  }
  const d = decide(rows, pages);
  const out = d.issues.map((i) => `fail ${i}`);
  if (!d.issues.length) {
    for (const r of rows) {
      const count = (v) => r.findings.filter((f) => f.verdict === v).length;
      const caused = accepted(r).filter((f) => f.caused_by).length;
      out.push(`round ${r.round}: ${r.findings.length} findings, ${count("accepted")} accepted, ${count("refuted")} refuted, ${count("owner")} for the owner, ${caused} caused by an earlier repair (${Math.round((100 * caused) / Math.max(1, count("accepted")))} %)`);
    }
    for (const f of rows.flatMap((r) => r.findings)) if (f.verdict === "owner") out.push(`ask the owner: ${f.id} ${f.pages.join(", ")}: ${f.claim}`);
    if (!d.stop) out.push(`readers: ${sections(pages).map((s) => `${s[0]} to ${s.at(-1)}`).join("; ")}`);
  }
  out.push(`${d.stop ? "stop" : "go on"}: ${d.why}`);
  if (d.stop && accepted(rows.at(-1)).length) out.push("mend what the last round accepted, and look at those pages once more");
  return { code: d.stop ? 0 : 1, text: out.join("\n") };
}
