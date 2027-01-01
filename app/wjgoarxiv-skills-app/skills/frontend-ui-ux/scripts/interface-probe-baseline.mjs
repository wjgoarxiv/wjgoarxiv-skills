// Baseline for work on a page that already exists: what the probe found before the first edit never blocks the edit,
// what is new or changed does, and links, buttons, fields and text that went missing are named.
//
//   SCOPES                        fix | improve | overhaul | new
//   readInventory()               runs inside the page (self-contained): what the page offers a reader
//   loadBaseline(file)            an earlier findings.json, or an error that says why it cannot serve
//   applyBaseline(report, base)   marks old findings `known`, adds KEEP-001 and KEEP-002
//
// Old means: same rule, severity, viewport and measured value, on the same selector, or on one that differs only in
// :nth-of-type() (an element inserted above) or in class names (spacing changed on a utility-class page). A changed value
// counts as new: that element was touched. A missing or leftover panel (LC-) is never old: the scope decides about it.
import { readFileSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { realPlace } from "./interface-probe-live.mjs";

export const SCOPES = Object.freeze(["fix", "improve", "overhaul", "new"]);

export const KEEP_RULES = Object.freeze({
  "KEEP-001": { id: "KEEP-001", title: "A link, button or field is gone", severity: "HIGH", tier: "measured", fix: "Put the control back, or state in the reply that the user asked for its removal." },
  "KEEP-002": { id: "KEEP-002", title: "Text is gone", severity: "MEDIUM", tier: "measured", fix: "Put the text back, or name in the reply what was cut and why." },
});

const MAX_TEXT_ROWS = 12;

// Evaluated in the page (the probe stringifies it, so it must be self-contained).
export function readInventory() {
  const squash = (text) => (text ?? "").replace(/\s+/gu, " ").trim();
  const skipped = "script,style,template,noscript,[data-live-controls]";
  const nameOf = (el) => {
    const by = (el.getAttribute("aria-labelledby") ?? "").split(/\s+/u).filter(Boolean).map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
    const image = [...el.querySelectorAll("img[alt],svg title")].map((node) => node.getAttribute("alt") ?? node.textContent).join(" ");
    return squash(el.getAttribute("aria-label") || by || el.textContent || image || el.getAttribute("title") || el.getAttribute("value")).slice(0, 120);
  };
  const all = (selector) => [...document.querySelectorAll(selector)].filter((el) => !el.closest(skipped));
  const shown = (el) => !el.checkVisibility || el.checkVisibility({ checkVisibilityCSS: true });
  // A link to nowhere works like a button, so it is known by its name.
  const nowhere = 'a[href="#"],a[href^="javascript:"]';
  const links = all("a[href]").filter((el) => !el.matches(nowhere));
  const buttons = all(`button,[role=button],input[type=button],input[type=submit],${nowhere}`);
  const fields = all("input:not([type=hidden]):not([type=button]):not([type=submit]):not([type=reset]),select,textarea");
  const fieldOf = (el) => {
    const label = [...(el.labels ?? [])].map((node) => {
      const copy = node.cloneNode(true);
      for (const inner of copy.querySelectorAll("input,select,textarea")) inner.remove();
      return copy.textContent;
    }).join(" ");
    return { name: el.getAttribute("name") ?? "", id: el.id ?? "", label: squash(label || el.getAttribute("aria-label") || el.getAttribute("placeholder")).slice(0, 120) };
  };
  const offer = (which) => ({
    links: [...new Set(links.filter(which).map((el) => el.getAttribute("href")))],
    buttons: buttons.filter(which).map(nameOf),
    fields: fields.filter(which).map(fieldOf),
  });
  const offered = offer(shown);
  const hidden = offer((el) => !shown(el));
  hidden.links = hidden.links.filter((href) => !offered.links.includes(href));
  const texts = new Set();
  let pageText = "";
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || parent.closest(skipped) || !shown(parent)) continue;
    pageText += node.data;
    const text = squash(node.data);
    if (text.length >= 2 && texts.size < 2000) texts.add(text);
  }
  return {
    ...offered,
    linkNames: links.filter(shown).map(nameOf).filter(Boolean),
    hidden,
    texts: [...texts],
    pageText: pageText.replace(/\s+/gu, "").slice(0, 400_000),
  };
}

// Returns { baseline } or { error }. A run that rendered nothing cannot say what was there before.
export function loadBaseline(file, outDir = null) {
  const path = resolve(file);
  if (outDir && [realPlace(dirname(path)), dirname(realPlace(path))].includes(realPlace(outDir))) return { error: "--out is the baseline's own folder; use a new folder so the before pictures survive" };
  let report;
  try { report = JSON.parse(readFileSync(path, "utf8")); } catch (error) { return { error: `cannot read ${path}: ${error.message}` }; }
  if (!Array.isArray(report?.findings) || !Array.isArray(report?.manifest?.viewports_run)) return { error: `${path} is not a findings.json of this probe` };
  if (report.manifest.viewports_run.length === 0) return { error: `${path} rendered no viewport (${report.manifest.blocked_reason ?? "no reason given"})` };
  if (outDir && (report.manifest.screenshots ?? []).some((shot) => realPlace(shot.path).startsWith(realPlace(outDir) + sep))) return { error: "--out holds the baseline's pictures; use a new folder so the before pictures survive" };
  return { baseline: { path, ...report } };
}

const looseSelector = (selector) => String(selector ?? "").replace(/:nth-of-type\(\d+\)/gu, "").replace(/:\d+$/u, "");
const bareSelector = (selector) => looseSelector(selector).replace(/\.(?:\\.|[^\s.:#>[\\])+/gu, "");
const keyOf = (finding, selector) => [finding.rule, finding.severity, finding.viewport, finding.value, selector].join("\u0001");

// One old finding excuses one finding of today. Returns the set of today's findings that were there before.
export function matchKnown(today, before) {
  const known = new Set();
  let left = [...before];
  for (const simplify of [(selector) => selector, looseSelector, bareSelector]) {
    const form = (finding) => keyOf(finding, simplify(finding.selector));
    const pool = new Map();
    for (const finding of left) pool.set(form(finding), [...(pool.get(form(finding)) ?? []), finding]);
    const used = new Set();
    for (const finding of today) {
      if (known.has(finding) || finding.rule.startsWith("LC-")) continue;
      const match = pool.get(form(finding))?.shift();
      if (match) { known.add(finding); used.add(match); }
    }
    left = left.filter((finding) => !used.has(finding));
  }
  return known;
}

const keep = (rule, selector, value, threshold) => ({ rule, severity: KEEP_RULES[rule].severity, tier: KEEP_RULES[rule].tier, viewport: "1440", selector, value, threshold });
const same = (a, b) => {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()];
  return x === y || (Math.min(x.length, y.length) >= 3 && (x.includes(y) || y.includes(x)));
};

// How to recognise a control again, strictest first. Something without a name can only be counted, so anything left over will do.
const CONTROLS = {
  links: { tests: [(a, b) => a === b], called: (href) => `a[href="${href}"]`, kind: "link" },
  buttons: { tests: [(a, b) => a === b, same, (a) => !a], called: (name) => `button "${name || "unnamed"}"`, kind: "button" },
  fields: {
    tests: [
      (a, b) => a.name === b.name && a.id === b.id && a.label === b.label,
      (a, b) => a.name && a.name === b.name, (a, b) => a.id && a.id === b.id, (a, b) => a.label && b.label && same(a.label, b.label),
      (a) => !a.name && !a.id && !a.label,
    ],
    called: (field) => `field "${field.label || field.name || field.id || "unnamed"}"`, kind: "field",
  },
};

// Each item of before takes one item of now, the longest name first; returns what found no partner on either side.
const lengthOf = (item) => (item.label ?? item).length;
function pair(before, now, tests) {
  const free = [...now];
  let left = [...before].sort((a, b) => lengthOf(b) - lengthOf(a));
  for (const test of tests) {
    left = left.filter((item) => {
      const at = free.findIndex((other) => test(item, other));
      if (at !== -1) free.splice(at, 1);
      return at === -1;
    });
  }
  return { left, free };
}

// Typesetting the quote marks loses nothing, so both sides are compared with straight ones.
const straight = (value) => {
  if (typeof value === "string") return value.replace(/[\u2018\u2019]/gu, "'").replace(/[\u201c\u201d]/gu, '"');
  if (Array.isArray(value)) return value.map(straight);
  return value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, item]) => [key, straight(item)])) : value;
};

export function lostContent(was, is) {
  const [before, now] = [straight(was), straight(is)];
  const findings = [];
  // A dead link or a button that became a real link of the same name is a repair.
  const newLinks = pair(before.linkNames ?? [], now.linkNames ?? [], [(a, b) => a === b]).free;
  for (const [name, { tests, called, kind }] of Object.entries(CONTROLS)) {
    const shown = pair(before[name], now[name], tests);
    if (name === "buttons") shown.left = pair(shown.left, newLinks, [(a, b) => a === b]).left;
    const moved = pair(shown.left, now.hidden?.[name] ?? [], tests);
    // What was hidden before (a closed menu or dialog) may be hidden or shown now.
    const closed = pair(before.hidden?.[name] ?? [], [...moved.free, ...shown.free], tests);
    for (const item of [...moved.left, ...closed.left]) findings.push(keep("KEEP-001", called(item), `${kind} was there before the edit`, "still on the page"));
    const lost = [...moved.left];
    for (const item of shown.left) if (lost.includes(item)) lost.splice(lost.indexOf(item), 1); else findings.push(keep("KEEP-001", called(item), `${kind} was shown before the edit and is hidden now`, "still shown"));
  }
  const page = now.pageText.toLowerCase();
  const gone = before.texts.filter((text) => !page.includes(text.replace(/\s+/gu, "").toLowerCase()));
  for (const text of gone.slice(0, MAX_TEXT_ROWS)) findings.push(keep("KEEP-002", `"${text.slice(0, 80)}"`, "text was there before the edit", "still on the page"));
  if (gone.length > MAX_TEXT_ROWS) findings.push(keep("KEEP-002", "page text", `${gone.length - MAX_TEXT_ROWS} more piece(s) of text gone`, "still on the page"));
  return findings;
}

// Changes the report in place: old findings get `known: true`, lost content is added, the manifest says what was compared.
export function applyBaseline(report, baseline) {
  const known = matchKnown(report.findings, baseline.findings);
  for (const finding of report.findings) if (known.has(finding)) finding.known = true;
  const missing = report.manifest.viewports_run.filter((id) => !baseline.manifest.viewports_run.includes(id));
  if (missing.length) report.manifest.not_verified.push({ rule: "BASELINE", reason: `the baseline has no ${missing.join(", ")} row, so findings there count as new` });
  if (baseline.inventory && report.inventory) report.findings.push(...lostContent(baseline.inventory, report.inventory));
  else report.manifest.not_verified.push({ rule: "KEEP-001", reason: "no 1440 inventory on both sides; lost links, buttons, fields and text not checked" });
  report.manifest.baseline = {
    path: baseline.path,
    known: known.size,
    fresh: report.findings.length - known.size,
    screenshots: (baseline.manifest.screenshots ?? []).map(({ viewport, path }) => ({ viewport, path })),
  };
  return report;
}
