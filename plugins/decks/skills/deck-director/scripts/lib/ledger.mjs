// The ledgers are the only state of a deck: brief.md, story.md, facts.json, assets.json,
// deck-tokens.json and the local private.json. This file reads them; only init writes them.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sentenceTitle } from "./check-rules.mjs";
import { fragments } from "./stage.mjs";

const BRIEF = ["Audience", "Minutes", "Place", "Format", "Profile", "Deadline", "Forbidden"];
const FOLDER = fileURLToPath(new URL("../../profiles/", import.meta.url));
/** One file per kind of talk; maker-words.json is the word list. */
export const PROFILES = readdirSync(FOLDER).filter((f) => f.endsWith(".json") && f !== "maker-words.json").map((f) => f.slice(0, -5)).sort();
const readProfile = (name) => (PROFILES.includes(name) ? JSON.parse(readFileSync(path.join(FOLDER, `${name}.json`), "utf8")) : {});
const STORY = ["Kind", "Title", "Lead", "Message", "Say", "Bridge", "Question", "Minutes", "Figures", "Draw"];
const KINDS = ["cover", "content", "divider", "closing"];
const STATES = ["current", "planned", "withdrawn"];
const TOKENS = {
  stage: ["width", "height"],
  color: ["ground", "ink", "muted", "line", "accent", "accent2"],
  font: ["body", "mono"],
  size: ["title", "lead", "body", "label", "source"],
};

const empty = (profile) => ({
  "brief.md": `# Brief\n\n${BRIEF.map((k) => `- ${k}:${k === "Profile" ? ` ${profile}` : ""}`).join("\n")}\n\n## Requirements\n\nEvery sentence of the request, word for word. Slides: page names, or "omitted" with a reason.\n\n| Requirement | Slides | Reason |\n| --- | --- | --- |\n`,
  "story.md": "# Story\n\nOne block per page, headed with the page's file name without .html.\n\n## Terms\n\n| Term | Explanation | First page |\n| --- | --- | --- |\n",
  "facts.json": "[]\n",
  "assets.json": "[]\n",
  "deck-tokens.json": `${JSON.stringify({
    stage: { width: 1280, height: 720 },
    color: Object.fromEntries(TOKENS.color.map((k) => [k, ""])),
    font: { body: "Pretendard", mono: "JetBrains Mono" },
    size: readProfile(profile).size ?? { title: 38, lead: 20, body: 15, label: 13, source: 12 },
  }, null, 2)}\n`,
  "private.json": `${JSON.stringify({ words: [], pictures: [] }, null, 2)}\n`,
});

export function writeEmptyLedgers(dir, profile = "academic") {
  for (const [file, text] of Object.entries(empty(profile))) if (!existsSync(path.join(dir, file))) writeFileSync(path.join(dir, file), text);
}

const filled = (v) => (typeof v === "number" ? Number.isFinite(v) : typeof v === "string" && v.trim() !== "");
const list = (v) => String(v ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const minutes = (v) => (/^\d+(?:\.\d+)?$/u.test(String(v ?? "").trim()) ? Number(v) : NaN);

/** Rows of the first table in a piece of Markdown, without the head. */
const table = (text) => text.split("\n").filter((l) => l.startsWith("|")).slice(2)
  .map((l) => l.trim().replace(/^\||\|$/gu, "").split(/(?<!\\)\|/u).map((c) => c.trim().replaceAll("\\|", "|")));

/** "Key: text" fields; the text runs on until the next key. */
function fields(text, keys) {
  const out = {};
  let key = null;
  for (const line of text.split("\n")) {
    const m = line.match(/^(?:-\s+)?(\w+):\s*(.*)$/u);
    if (m && keys.includes(m[1])) {
      key = m[1];
      out[key] = m[2];
    } else if (key && line.trim() && !/^[#|]/u.test(line)) out[key] += ` ${line.trim()}`;
    else if (/^[#|]/u.test(line)) key = null;
  }
  return out;
}

/** Read every ledger. `problems` holds files that are missing or cannot be read. */
export function readLedgers(dir) {
  const problems = [];
  const text = (file) => {
    if (existsSync(path.join(dir, file))) return readFileSync(path.join(dir, file), "utf8");
    problems.push(`${file}: missing`);
    return "";
  };
  const json = (file, fallback) => {
    const raw = text(file);
    if (!raw) return fallback;
    try {
      const value = JSON.parse(raw);
      if (value && typeof value === "object" && Array.isArray(value) === Array.isArray(fallback)) return value;
      problems.push(`${file}: must hold ${Array.isArray(fallback) ? "a list" : "an object"}`);
    } catch (error) {
      problems.push(`${file}: ${error.message}`);
    }
    return fallback;
  };
  const brief = text("brief.md");
  const story = text("story.md").replaceAll("\r\n", "\n");
  const blocks = story.split(/^## /mu).slice(1).map((b) => ({ name: b.split("\n", 1)[0].trim(), body: b.slice(b.indexOf("\n") + 1) }));
  return {
    problems,
    brief: { ...fields(brief.replaceAll("\r\n", "\n"), BRIEF), requirements: table(brief).map(([requirement, slides, reason]) => ({ requirement, slides, reason })) },
    pages: blocks.filter((b) => b.name !== "Terms").map((b) => ({ page: b.name, ...fields(b.body, STORY) })),
    terms: table(blocks.find((b) => b.name === "Terms")?.body ?? "").map(([term, explanation, page]) => ({ term, explanation, page })),
    facts: json("facts.json", []),
    assets: json("assets.json", []),
    tokens: json("deck-tokens.json", {}),
    private: existsSync(path.join(dir, "private.json")) ? json("private.json", {}) : {},
  };
}

const plain = (html) => html.replace(/<[^>]*>/gu, "").replaceAll("&nbsp;", " ").replace(/\s+/gu, " ").trim();

/** Who made a picture: a skill, the user, harvest, or by hand with the reason. */
const MADE = /^(?:harvest|user|[\w-]+:[\w-]+|hand: \S.*)$/u;
const maker = (a) => a?.made || (a?.sha256 ? "harvest" : "");
/** Shapes a slide may draw in its own SVG: an arrow or a frame over a picture, not a picture of its own. */
const INLINE = 15;

/** Sides drawn around each plot of a matplotlib SVG, 0 to 4. Axes switched off have no field and are left out. */
export function plotSides(svg) {
  if (!/matplotlib/iu.test(svg.slice(0, 2000))) return [];
  return svg.split(/<g id="axes_\d+">/u).slice(1).flatMap((axes) => {
    const paths = [...axes.matchAll(/<g id="patch_\d+">\s*<path d="([^"]*)"([^>]*)/gu)].map((m) => ({ at: [...m[1].matchAll(/-?\d+(?:\.\d+)?/gu)].map((n) => Number(n[0])), look: m[2] }));
    const field = paths[0]?.at;
    if (!field || field.length < 8) return [];
    const [x, y] = [0, 1].map((k) => field.filter((_, i) => i % 2 === k)).map((v) => [Math.min(...v), Math.max(...v)]);
    const near = (a, b) => Math.abs(a - b) < 0.5;
    const sides = new Set();
    for (const { at, look } of paths.slice(1)) {
      if (at.length !== 4 || /stroke:\s*none/u.test(look)) continue;
      const [x1, y1, x2, y2] = at;
      if (near(x1, x2) && near(Math.abs(y1 - y2), y[1] - y[0])) for (const v of x) if (near(x1, v)) sides.add(`x${v}`);
      if (near(y1, y2) && near(Math.abs(x1 - x2), x[1] - x[0])) for (const v of y) if (near(y1, v)) sides.add(`y${v}`);
    }
    return [sides.size];
  });
}

/** What the slides show: the marked facts and the pictures of each page. */
function readSlides(dir) {
  if (!existsSync(path.join(dir, "slides"))) return [];
  return fragments(dir).map(({ file, html }) => ({
    page: file.replace(/\.html$/u, ""),
    kind: html.match(/<section\b[^>]*\bdata-kind\s*=\s*["']([^"']+)/iu)?.[1] ?? "content",
    table: /<table\b/iu.test(html),
    scene: /<\w+\b[^>]*\bdata-scene\b/iu.test(html),
    decision: /<\w+\b[^>]*\bdata-decision\b/iu.test(html),
    facts: [...html.matchAll(/<(\w+)\b[^>]*\bdata-fact\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/\1>/giu)].map((m) => ({ id: m[2], text: plain(m[3]) })),
    shapes: Math.max(0, ...[...html.matchAll(/<svg\b[\s\S]*?<\/svg>/giu)].map((m) => (m[0].match(/<(?:path|rect|circle|ellipse|line|poly\w+|use)\b/giu) ?? []).length)),
    pictures: [...new Set([...html.matchAll(/(?:src|href|poster)\s*=\s*["']\.\.\/assets\/([^"'#?]+)/giu)].map((m) => decodeURIComponent(m[1])))],
  }));
}

/** Every problem of the ledgers, one line each. Empty when they are sound. */
export function lint(dir) {
  const L = readLedgers(dir);
  const out = L.problems;
  const slides = readSlides(dir);
  const pages = L.pages.map((p) => p.page);
  const known = (where, names) => {
    for (const n of names) if (!pages.includes(n)) out.push(`${where}: page ${n} is not in story.md`);
  };

  for (const k of BRIEF) if (!filled(L.brief[k])) out.push(`brief.md: ${k} is empty${k === "Forbidden" ? ' (write "none" when nothing is)' : ""}`);
  if (filled(L.brief.Profile) && !PROFILES.includes(L.brief.Profile.trim())) out.push(`brief.md: Profile must be one of ${PROFILES.join(", ")}`);
  const budget = minutes(L.brief.Minutes);
  if (filled(L.brief.Minutes) && !(budget > 0)) out.push("brief.md: Minutes must be a number");
  if (!L.brief.requirements.length) out.push("brief.md: the requirement table is empty");
  for (const { requirement, slides: where, reason } of L.brief.requirements) {
    const at = `brief.md: requirement "${(requirement ?? "").slice(0, 40)}"`;
    if (!filled(requirement)) out.push("brief.md: a requirement row has no sentence");
    else if (!filled(where)) out.push(`${at} has no page`);
    else if (where.trim() === "omitted") {
      if (!filled(reason)) out.push(`${at} is omitted without a reason`);
    } else if (pages.length) known(at, list(where)); // the brief comes first; the story names the pages later
  }

  if (!pages.length) out.push("story.md: no page yet");
  for (const p of new Set(pages.filter((n, i) => pages.indexOf(n) !== i))) out.push(`story.md: page ${p} is written twice`);
  const profile = readProfile(L.brief.Profile?.trim());
  const least = profile.check?.nopic?.pictures ?? 0;
  let spoken = 0;
  L.pages.forEach((p, i) => {
    const at = `story.md: ${p.page}`;
    const kind = p.Kind || "content";
    const slide = slides.find((s) => s.page === p.page);
    if (!KINDS.includes(kind)) out.push(`${at}: Kind must be ${KINDS.join(", ")}`);
    else if (slide && slide.kind !== kind) out.push(`${at}: Kind is ${kind}, the slide says ${slide.kind}`);
    for (const k of ["Title", "Message", "Say"]) if (!filled(p[k])) out.push(`${at}: ${k} is empty`);
    if (sentenceTitle(p.Title ?? "")) out.push(`${at}: Title "${p.Title}" is a sentence; name the topic and put the result into Lead`);
    if (!filled(p.Bridge) && i < L.pages.length - 1) out.push(`${at}: no Bridge to the next page`);
    if (Number.isNaN(minutes(p.Minutes))) out.push(`${at}: Minutes must be a number`);
    else spoken += minutes(p.Minutes);
    if (kind === "content") {
      if (!filled(p.Question)) out.push(`${at}: Question is empty`);
      if (!filled(p.Figures) || /^none:?\s*$/iu.test(p.Figures.trim())) out.push(`${at}: no picture under Figures and no reason ("none: why")`);
      else if (least && !/^none\b/iu.test(p.Figures.trim())) {
        const planned = new Set([...list(p.Figures), ...[...(p.Draw ?? "").matchAll(/([\w.-]+)\s*=/gu)].map((m) => m[1])]);
        if (planned.size < least) out.push(`${at}: ${planned.size} planned under Figures and Draw; a page has at least ${least === 3 ? "three" : least} pictures, a study four or more`);
      }
      if (profile.check?.lead && !filled(p.Lead)) out.push(`${at}: Lead is empty`);
    }
    if (filled(p.Figures) && !/^none\b/iu.test(p.Figures.trim())) {
      for (const f of list(p.Figures)) if (!L.assets.some((a) => a.file === f)) out.push(`${at}: figure ${f} has no row in assets.json`);
    }
    if (slides.length && !slide) out.push(`${at}: slides/${p.page}.html does not exist`);
  });
  if (budget > 0 && spoken > budget + 1e-9) out.push(`story.md: ${Number(spoken.toFixed(2))} minutes planned, the talk has ${budget}`);
  for (const { term, explanation, page } of L.terms) {
    if (!filled(explanation)) out.push(`story.md: term "${term}" has no explanation`);
    if (!filled(page)) out.push(`story.md: term "${term}" has no first page`);
    else known(`story.md: term "${term}"`, [page]);
  }

  const doubled = (file, key, rows) => {
    const seen = rows.map((r) => r?.[key]).filter(filled);
    for (const v of new Set(seen.filter((x, i) => seen.indexOf(x) !== i))) out.push(`${file}: ${key} ${v} appears twice`);
  };
  doubled("facts.json", "id", L.facts);
  L.facts.forEach((f, i) => {
    const at = `facts.json: ${f?.id || `row ${i + 1}`}`;
    for (const k of ["id", "value", "source", "quote", "read"]) if (!filled(f?.[k])) out.push(`${at}: ${k} is empty`);
    if (typeof f?.unit !== "string") out.push(`${at}: unit is missing (use "" for a bare number)`);
    if (!STATES.includes(f?.state)) out.push(`${at}: state must be ${STATES.join(", ")}`);
    if (!Array.isArray(f?.pages)) return void out.push(`${at}: pages must be a list`);
    if (f.state === "withdrawn" && f.pages.length) out.push(`${at}: withdrawn, but still on ${f.pages.join(", ")}`);
    known(at, f.pages);
    for (const s of slides) if (f.pages.includes(s.page) && !s.facts.some((x) => x.id === f.id)) out.push(`${at}: listed on ${s.page}, where no element carries data-fact="${f.id}"`);
  });

  doubled("assets.json", "file", L.assets);
  L.assets.forEach((a, i) => {
    const at = `assets.json: ${a?.file || a?.id || `row ${i + 1}`}`;
    // A harvested candidate may wait with open fields; a picture on a page may not.
    const used = a?.pages?.length || slides.some((s) => s.pictures.includes(a?.file));
    for (const k of used ? ["file", "source", "rights", "caption"] : ["file"]) if (!filled(a?.[k])) out.push(`${at}: ${k} is empty`);
    if (used && !MADE.test(maker(a))) out.push(`${at}: made must be harvest, user, the skill that drew it (figures:lit-schematic) or "hand: why no skill"`);
    if (used && a.rights === "unknown") out.push(`${at}: used with rights unknown`);
    if (filled(a?.file) && !existsSync(path.join(dir, "assets", a.file))) out.push(`${at}: the file is not in assets/`);
    if (used && !(Array.isArray(a?.pixels) && a.pixels.length === 2 && a.pixels.every((n) => n > 0))) out.push(`${at}: pixels must be [width, height]`);
    if (!Array.isArray(a?.pages)) out.push(`${at}: pages must be a list`);
    else known(at, a.pages);
  });

  // A missing skill explains any number of hand drawings; a lacking symbol or colour does not.
  const drawn = L.assets.filter((a) => slides.some((s) => s.pictures.includes(a?.file)) && !["harvest", "user"].includes(maker(a)));
  const byHand = drawn.filter((a) => /^hand: (?!.*not installed)/iu.test(maker(a)));
  if (byHand.length > Math.max(1, drawn.length / 4)) out.push(`assets.json: ${byHand.length} of ${drawn.length} drawings made by hand (${byHand.map((a) => a.file).join(", ")}); load the skill and let it draw them, also where its kit lacks a part`);

  // A plot the skill drew stands in a closed frame; a paper's own plot stays as it was printed.
  for (const a of drawn) {
    const file = path.join(dir, "assets", a.file ?? "");
    if (!/\.svg$/iu.test(a.file ?? "") || !existsSync(file) || filled(a.frame)) continue;
    const open = plotSides(readFileSync(file, "utf8")).filter((n) => n < 4);
    if (open.length) out.push(`assets.json: ${a.file} has a plot with ${Math.min(...open)} of 4 sides; draw all four spines, or give the reason as "frame"`);
  }

  const content = slides.filter((s) => s.kind === "content");
  if (profile.order === "scene before table") {
    const first = content.findIndex((s) => s.table);
    if (first >= 0 && !content.slice(0, first + 1).some((s) => s.scene)) out.push(`slides/${content[first].page}.html: a table before any scene; show the thing being done first and mark that picture with data-scene`);
  }
  if (profile.order === "decision first" && content.length && !content[0].decision) out.push(`slides/${content[0].page}.html: the first content page asks for no decision; put it there and mark it with data-decision`);

  for (const s of slides) {
    if (!pages.includes(s.page)) out.push(`slides/${s.page}.html: no block in story.md`);
    for (const { id, text } of s.facts) {
      const f = L.facts.find((x) => x?.id === id);
      const want = f && `${f.value} ${f.unit ?? ""}`.trim();
      if (!f) out.push(`slides/${s.page}.html: fact ${id} is not in facts.json`);
      else {
        if (f.state === "withdrawn") out.push(`slides/${s.page}.html: shows the withdrawn fact ${id}`);
        else if (Array.isArray(f.pages) && !f.pages.includes(s.page)) out.push(`slides/${s.page}.html: fact ${id} does not list this page`);
        if (text.replace(/\s/gu, "") !== want.replace(/\s/gu, "")) out.push(`slides/${s.page}.html: shows "${text}" for ${id}, facts.json says "${want}"`);
      }
    }
    if (s.shapes > INLINE) out.push(`slides/${s.page}.html: a drawing of ${s.shapes} shapes stands in the slide; have a skill draw it, keep it in assets/ and give it a row`);
    for (const f of s.pictures) if (!L.assets.some((a) => a?.file === f)) out.push(`slides/${s.page}.html: picture ${f} has no row in assets.json`);
  }

  for (const [group, keys] of Object.entries(TOKENS)) {
    for (const k of keys) {
      const v = L.tokens[group]?.[k];
      const right = group === "color" ? /^#[0-9a-f]{6}$/iu.test(v) : group === "font" ? filled(v) : typeof v === "number" && v > 0;
      if (!right) out.push(`deck-tokens.json: ${group}.${k} must be ${{ color: "a colour like #1d2433", font: "a font name" }[group] ?? "a number above 0"}`);
    }
  }
  for (const k of ["words", "pictures"]) if (L.private[k] !== undefined && !Array.isArray(L.private[k])) out.push(`private.json: ${k} must be a list`);
  return out;
}

/** Where the pictures on the pages come from, as one line. */
export function makers(dir) {
  const shown = new Set(readSlides(dir).flatMap((s) => s.pictures));
  const count = new Map();
  for (const a of readLedgers(dir).assets) if (shown.has(a?.file)) {
    const who = maker(a).replace(/^hand:.*/u, "hand");
    count.set(who, (count.get(who) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1]).map(([who, n]) => `${n} ${who}`).join(", ") || "none";
}

/** The stage reached and the next step, from the files alone. */
export function status(dir) {
  const problems = lint(dir);
  const of = (...files) => problems.filter((p) => files.some((f) => p.startsWith(f)));
  const slides = readSlides(dir);
  const out = path.join(dir, "out/index.html");
  const newest = Math.max(0, ...slides.map((s) => statSync(path.join(dir, "slides", `${s.page}.html`)).mtimeMs));
  const steps = [
    ["brief", of("brief.md"), "fill brief.md"],
    ["story", of("story.md"), "write story.md, one block per page"],
    ["ledgers", of("facts.json", "assets.json", "deck-tokens.json", "private.json"), "complete the JSON ledgers"],
    ["slides", slides.length ? of("slides/") : ["slides/: no slide yet"], "write the slides"],
    ["build", existsSync(out) && statSync(out).mtimeMs >= newest ? [] : ["out/index.html: older than the slides or missing"], "run deck.mjs build"],
  ];
  const open = steps.findIndex(([, p]) => p.length);
  return {
    reached: open < 0 ? "build" : steps[open - 1]?.[0] ?? "nothing",
    open: steps.flatMap(([, p]) => p),
    next: open < 0 ? "look at every page" : steps[open][2],
  };
}
