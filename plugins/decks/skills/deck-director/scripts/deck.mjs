#!/usr/bin/env node
// One command for a deck folder. Exit 0 done, 1 the deck needs work, 2 blocked or wrong use.
import { convert } from "./convert/convert.mjs";
import { deliver } from "./convert/deliver.mjs";
import { BlockedError } from "./lib/browser.mjs";
import { check, checkText, report } from "./lib/check.mjs";
import { deadline, keepTime } from "./lib/deadline.mjs";
import { harvest } from "./lib/harvest.mjs";
import { lint, makers, status } from "./lib/ledger.mjs";
import { mark, openNotes, regress, sweep } from "./lib/notes.mjs";
import { serve } from "./lib/notes-server.mjs";
import { clock, presenter } from "./lib/presenter.mjs";
import { rounds } from "./lib/rounds.mjs";
import { DeckError, build, init, pdf, snapshot } from "./lib/stage.mjs";

const USAGE = `usage: node deck.mjs <command> <deck folder> [options]
  init [--profile NAME]  make the work folder and its empty ledgers; academic, lecture, briefing or default
  harvest FILE ...     collect pictures from PPTX, PDF, folders and pictures
  ledger               check brief, story, facts, pictures and tokens
  status               the stage reached, what is open and the next step
        [--until TIME]  what fits before 2h, 3d, 14:30 or "2027-03-02 09:00"
  build [--lane NAME]  join slides/ into out/index.html, or one lane into a preview
  check [PAGES]        measure every page, or pages such as 3,5-7; also takes a built .html file
        [--json] [--profile NAME] [--text FILE.pptx]
  rounds               count the review rounds; exit 0 when the review may stop
  notes                open the deck in a browser for the user to write notes on; runs until it is stopped
        --open         what is still open; exit 1 until nothing is
        --mark ID [--state open|done|ask|hold] [--type TYPE] [--code CODE|none] [--say TEXT]
        --sweep        pages with the same fault as a type of note that came up twice
        --regress      whether every repair still stands
  pdf                  print out/deck.pdf, one page per slide
  convert              make out/deck.pptx, editable, and check it against the pages
  deliver              put the PowerPoint file, the PDF and the fonts into 전달/ and try them in PowerPoint
  presenter            print out/presenter.pdf: each slide with what to say, the clock and the likely question
  snapshot             copy slides, css and ledgers to .history/`;

const [command, dir, ...rest] = process.argv.slice(2);
const option = (name) => {
  const i = rest.indexOf(`--${name}`);
  if (i < 0) return null;
  if (!rest[i + 1]) throw new DeckError(`--${name} needs a value`);
  return rest[i + 1];
};

/** Run a step over the whole deck and keep how long it took here. */
const timed = async (name, work, pagesOf) => {
  const from = performance.now();
  const r = await work();
  keepTime(dir, name, (performance.now() - from) / 1000, pagesOf(r));
  return r;
};

const COMMANDS = {
  init: () => {
    const profile = option("profile") ?? "academic";
    init(dir, { profile });
    return `made ${dir}, profile ${profile}`;
  },
  harvest: () => {
    process.exitCode = harvest(dir, rest);
  },
  ledger: () => {
    const problems = lint(dir);
    if (problems.length) process.exitCode = 1;
    return problems.length ? problems.map((p) => `ledger: fail ${p}`).join("\n") : `pictures: ${makers(dir)}\nledger: pass`;
  },
  status: () => {
    const until = option("until");
    const s = status(dir);
    return [`reached: ${s.reached}`, ...s.open.map((p) => `open: ${p}`), `next: ${s.next}`, ...(until ? deadline(dir, until) : [])].join("\n");
  },
  build: () => {
    const r = build(dir, { lane: option("lane") });
    return `${r.slides} slides: ${r.file}`;
  },
  check: async () => {
    const text = option("text");
    const profile = option("profile") ?? undefined;
    const values = [text, profile];
    const pages = rest.find((a) => !a.startsWith("--") && !values.includes(a)) ?? null;
    let r;
    try {
      const measure = () => check(dir, { pages, profile });
      r = text ? checkText(dir, text, { profile }) : pages || /\.html?$/iu.test(dir) ? await measure() : await timed("check", measure, (x) => x.pages);
    } catch (error) {
      // A deck that cannot be read was not checked, which is not the same as a deck with failures.
      throw error instanceof DeckError ? new BlockedError(error.message) : error;
    }
    if (r.findings.some((f) => f.level === "fail")) process.exitCode = 1;
    return rest.includes("--json") ? JSON.stringify(r, null, 2) : report(r);
  },
  rounds: () => {
    const r = rounds(dir);
    process.exitCode = r.code;
    return r.text;
  },
  notes: async () => {
    const id = option("mark");
    if (id) return mark(dir, id, { state: option("state"), type: option("type"), code: option("code"), say: option("say") });
    const report = { "--open": openNotes, "--sweep": sweep, "--regress": regress }[rest[0]];
    if (rest.length && !report) throw new DeckError(`notes does not know ${rest[0]}`);
    if (report) {
      const r = await report(dir);
      process.exitCode = r.code;
      return r.text;
    }
    build(dir);
    const { url } = await serve(dir);
    for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => process.exit(0));
    return `notes: ${url}`;
  },
  pdf: async () => {
    const r = await timed("pdf", () => pdf(dir), (x) => x.slides);
    return `${r.slides} pages: ${r.file}`;
  },
  convert: async () => {
    const r = await convert(dir);
    if (!r.pass) process.exitCode = 1;
    const kept = Object.entries(r.text_as_picture).flatMap(([page, texts]) => texts.map((t) => `text kept as a picture ${page}: ${t}`));
    return [...kept, r.report, `${r.slides} slides: ${r.file}`].join("\n");
  },
  deliver: async () => {
    const r = await timed("deliver", () => deliver(dir), (x) => x.slides);
    process.exitCode = r.code;
    return r.text;
  },
  presenter: async () => {
    const r = await presenter(dir);
    if (r.problems.length) process.exitCode = 1;
    return [...r.problems.map((p) => `presenter: fail ${p}`), ...r.noSlide.map((p) => `no slide yet: ${p}`),
      `${r.pages.length} pages, ${clock(r.minutes)}${r.talk ? ` of ${clock(r.talk)}` : ""}: ${r.file}`].join("\n");
  },
  snapshot: () => `saved ${snapshot(dir)}`,
};

if (!Object.hasOwn(COMMANDS, command ?? "") || !dir || dir.startsWith("-")) {
  console.error(USAGE);
  process.exitCode = 2;
} else {
  try {
    const said = await COMMANDS[command]();
    if (said) console.log(said);
  } catch (error) {
    if (!(error instanceof BlockedError || error instanceof DeckError)) throw error;
    console.error(error instanceof BlockedError ? `BLOCKED: ${error.message}` : error.message);
    process.exitCode = error instanceof BlockedError ? 2 : 1;
  }
}
