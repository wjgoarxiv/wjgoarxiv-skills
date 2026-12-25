import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Browser, inParallel } from "./browser.mjs";
import { install } from "./check-page.mjs";
import { judge, judgeText } from "./check-rules.mjs";
import { readLedgers } from "./ledger.mjs";
import { contrastOver, filled, inkAtEdges, largestEmpty, readPng } from "./pixels.mjs";
import { pptxTexts } from "./pptx-text.mjs";
import { DeckError, build, fragments } from "./stage.mjs";

const PROFILES = fileURLToPath(new URL("../../profiles/", import.meta.url));
const json = (file) => JSON.parse(readFileSync(file, "utf8"));

/** default.json with the single values another profile changes. */
export function loadProfile(name = "default") {
  const base = json(path.join(PROFILES, "default.json"));
  if (name === "default") return base;
  const file = path.join(PROFILES, `${path.basename(name)}.json`);
  if (!existsSync(file)) throw new DeckError(`there is no profile ${name}`);
  for (const [key, value] of Object.entries(json(file).check ?? {})) base[key] = value && typeof value === "object" && !Array.isArray(value) ? { ...base[key], ...value } : value;
  return base;
}

/** The profile asked for, else the one brief.md names. A folder that names none is judged as an academic talk. */
export function profileOf(dir, name) {
  return name ?? (readLedgers(dir).brief.Profile?.trim() || "academic");
}

function context(dir, profile) {
  const words = { ...json(path.join(PROFILES, "maker-words.json")), private: [] };
  if (!dir) return { profile, words, terms: null, facts: null, secrets: [] };
  const L = readLedgers(dir);
  words.private = Array.isArray(L.private.words) ? L.private.words : [];
  const facts = existsSync(path.join(dir, "facts.json")) ? L.facts : null;
  const broken = L.problems.find((p) => /^(?:facts|private)\.json: (?!missing)/u.test(p));
  if (broken) throw new DeckError(broken);
  return { profile, words, terms: L.terms.map((t) => t.term), facts, secrets: Array.isArray(L.private.pictures) ? L.private.pictures : [] };
}

/** "3,5-7" as page numbers. */
export function pageList(text, count) {
  if (!text) return Array.from({ length: count }, (_, i) => i + 1);
  const out = new Set();
  for (const part of text.split(",")) {
    const m = part.trim().match(/^(\d+)(?:-(\d+))?$/u);
    const [from, to] = m ? [Number(m[1]), Number(m[2] ?? m[1])] : [0, 0];
    if (from < 1 || to > count || from > to) throw new DeckError(`no page ${part.trim()}; the deck has ${count}`);
    for (let n = from; n <= to; n++) out.add(n);
  }
  return [...out].sort((a, b) => a - b);
}

async function open(browser, url, still) {
  const page = await browser.page();
  await page.reducedMotion(still);
  await page.goto(url);
  await page.call(install);
  return page;
}

/** Turn to page n the way a viewer does and wait until it has come to rest. */
async function turn(page, n, ms) {
  const at = () => page.evaluate("deckCheck.at()");
  const address = () => page.evaluate(`location.hash = "#${n}"; new Promise((r) => setTimeout(r, 30))`);
  await address();
  // Some decks read the address only when they open: use the arrow keys for a neighbour, else open the page anew.
  const way = n - await at();
  if (Math.abs(way) === 1) await page.key(way > 0 ? "ArrowRight" : "ArrowLeft");
  if (await at() !== n) {
    await address();
    await page.goto();
    await page.call(install);
  }
  if (await at() !== n) throw new DeckError(`page ${n} did not open with #${n}`);
  await page.evaluate(`deckCheck.settle(${ms})`);
}

async function look(still, moving, n, count, profile) {
  await turn(still, n, profile.settleMs);
  const m = await still.evaluate("deckCheck.measure()");
  const picture = readPng(await still.screenshot());
  await still.evaluate("deckCheck.hideText(true)");
  const ground = readPng(await still.screenshot());
  await still.evaluate("deckCheck.hideText(false)");
  for (const b of m.blocks) for (const r of b.runs) r.contrast = r.colour[3] > 0 ? contrastOver(ground, r.rects, r.colour) : null;
  m.empty = largestEmpty(picture, profile.empty);
  m.filled = filled(picture, { ...profile.empty, cell: profile.thin.cell });
  m.edges = m.pictures.filter((q) => !q.broken && q.visible >= profile.crop.visible && (q.box[2] - q.box[0]) * (q.box[3] - q.box[1]) < 0.9 * 1280 * 720 && q.box[2] - q.box[0] >= profile.nopic.icon)
    .map((q) => ({ name: q.name, sides: inkAtEdges(picture, q.box) })).filter((e) => e.sides.length);
  m.states = {};
  await turn(moving, n, profile.settleMs);
  m.states["the end of the motion"] = await moving.evaluate("deckCheck.seen()");
  if (count > 1) {
    await turn(moving, n === 1 ? 2 : n - 1, 0);
    await turn(moving, n, profile.settleMs);
    m.states["the second visit"] = await moving.evaluate("deckCheck.seen()");
  }
  return m;
}

/** Check a deck folder, or any built HTML deck that shows page n at #n as .slide.on. */
export async function check(target, { pages = null, profile: name } = {}) {
  const single = /\.html?$/iu.test(target);
  const used = single ? name ?? "default" : profileOf(target, name);
  const profile = loadProfile(used);
  if (single && !existsSync(target)) throw new DeckError(`${target} does not exist`);
  const file = single ? target : build(target).file;
  const names = single ? null : fragments(target).map((f) => f.file.replace(/\.html$/u, ""));
  const ctx = context(single ? null : target, profile);
  const browser = await Browser.launch();
  try {
    const url = pathToFileURL(path.resolve(file)).href;
    const first = await open(browser, url, true);
    const count = await first.evaluate(`document.querySelectorAll(".slide").length`);
    if (!count) throw new DeckError(`${file} has no .slide`);
    const wanted = pageList(pages, count);
    const width = Math.min(4, wanted.length);
    const pairs = await Promise.all(Array.from({ length: width }, async (_, i) => [i ? await open(browser, url, true) : first, await open(browser, url, false)]));
    const measured = await inParallel(wanted, width, async (n) => {
      const pair = pairs.pop();
      try {
        return { page: names?.[n - 1] ?? String(n), ...await look(...pair, n, count, profile) };
      } finally {
        pairs.push(pair);
      }
    });
    const result = judge(measured, ctx);
    if (ctx.secrets.length) for (const p of measured) for (const q of p.pictures) {
      const at = path.join(target, "assets", q.name);
      if (existsSync(at) && ctx.secrets.includes(createHash("sha256").update(readFileSync(at)).digest("hex"))) result.findings.push({ page: p.page, code: "WORD", level: "fail", where: "picture", note: "a private picture" });
    }
    return { pages: wanted.length, profile: used, ...result };
  } finally {
    await browser.close();
  }
}

/** WORD and FACT over a PPTX, with the ledgers of the deck folder. */
export function checkText(dir, file, { profile } = {}) {
  const slides = pptxTexts(file);
  const used = profileOf(dir, profile);
  return { pages: slides.length, profile: used, ...judgeText(slides, context(dir, loadProfile(used))) };
}

export function report({ pages, profile, findings, accepted, look: eyes, skipped }) {
  const fails = findings.filter((f) => f.level === "fail").length;
  return [
    ...findings.map((f) => `${f.level === "fail" ? "FAIL" : "warn"} ${f.page} ${f.code} ${f.where}: ${f.note}`),
    ...accepted.map((f) => `accepted ${f.page} ${f.code} ${f.where}: ${f.reason}`),
    ...eyes.map((f) => `look ${f.page} ${f.code} ${f.where}: ${f.note}`),
    ...skipped.map((s) => `not run ${s.codes.join(", ")}: ${s.reason}`),
    `check: ${fails ? "fail" : "pass"}, ${pages} pages, profile ${profile}, ${fails} failures, ${findings.length - fails} warnings, ${accepted.length} accepted`,
  ].join("\n");
}
