// The speaker's pack: one A4 page per slide with what to say and the likely question. Everything comes
// from story.md and facts.json, so there is nothing to edit in the pack itself.
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Browser } from "./browser.mjs";
import { readLedgers } from "./ledger.mjs";
import { DeckError, HEIGHT, WIDTH, build, escape, fragments, writeWhole } from "./stage.mjs";

const WORDS = {
  ko: { say: "할 말", bridge: "다음 쪽으로", question: "예상 질문", facts: "근거", noSay: "할 말이 아직 없습니다", noAnswer: "답이 아직 없습니다", talk: "발표 시간", spare: "남는 시간" },
  en: { say: "Say", bridge: "To the next page", question: "Likely question", facts: "Facts", noSay: "nothing to say is written yet", noAnswer: "no answer is written yet", talk: "Talk", spare: "Spare" },
};
const has = (v) => typeof v === "string" && v.trim() !== "";

/** 1.5 minutes as 1:30. */
export const clock = (minutes) => {
  const s = Math.round(minutes * 60);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Whether a text says this value: "38.6" in "38.6밀리그램", but not "8" in "800" or "38.6". */
const says = (text, value) => {
  const v = String(value ?? "").trim();
  return v !== "" && new RegExp(`(?<![\\d.,])${v.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&")}(?!\\d|[.,]\\d)`, "u").test(text);
};

/** The rows of the pack, with the running time, and what is missing. */
export function pack(ledgers) {
  const problems = [];
  let at = 0;
  const pages = ledgers.pages.map((p) => {
    const minutes = /^\d+(?:\.\d+)?$/u.test(p.Minutes?.trim() ?? "") ? Number(p.Minutes) : 0;
    if (!has(p.Say)) problems.push(`${p.page}: Say is empty`);
    if (!minutes) problems.push(`${p.page}: Minutes is empty or no number`);
    const from = at;
    at += minutes;
    const [, question, answer] = (p.Question ?? "").trim().match(/^(.*?[?？])\s*(.*)$/su) ?? [null, (p.Question ?? "").trim(), ""];
    if (question && !answer) problems.push(`${p.page}: the Question has no answer`);
    return {
      page: p.page, title: p.Title ?? "", say: p.Say?.trim() ?? "", bridge: p.Bridge?.trim() ?? "", minutes, from, to: at, question, answer,
      facts: ledgers.facts.filter((f) => f?.state !== "withdrawn" && f?.pages?.includes(p.page) && says(answer, f.value)).map((f) => ({ shown: `${f.value} ${f.unit ?? ""}`.trim(), source: f.source ?? "" })),
    };
  });
  const talk = Number(ledgers.brief.Minutes) || null;
  if (talk && at > talk + 1e-9) problems.push(`the pages take ${clock(at)}, the talk has ${clock(talk)}`);
  return { pages, minutes: at, talk, problems };
}

function html({ pages, minutes, talk }, pictures) {
  const w = WORDS[/[가-힣]/u.test(pages.map((p) => p.say + p.title).join("")) ? "ko" : "en"];
  return `<!doctype html>
<html lang="${w === WORDS.ko ? "ko" : "en"}">
<head>
<meta charset="utf-8">
<title>${escape(w.say)}</title>
<style>
@font-face { font-family: Pretendard; font-weight: 400; src: url("../fonts/Pretendard-Regular.otf"); }
@font-face { font-family: Pretendard; font-weight: 700; src: url("../fonts/Pretendard-Bold.otf"); }
body { margin: 0; font: 11pt/1.6 Pretendard, sans-serif; color: #1d2433; word-break: keep-all; overflow-wrap: anywhere; }
.sheet { break-after: page; }
.sheet:last-child { break-after: auto; }
header { display: flex; gap: 8mm; align-items: baseline; justify-content: space-between; margin-bottom: 3mm; }
.slide { display: block; width: 180mm; height: 101.25mm; box-sizing: border-box; border: .5pt solid #b8c0c8; }
h1 { margin: 0; font-size: 15pt; line-height: 1.35; }
h2 { margin: 5mm 0 1mm; font-size: 10pt; line-height: 1.4; color: #51606b; }
h3 { margin: 0; font-size: 12pt; line-height: 1.5; }
p { margin: 0; }
.time { flex: none; font-size: 15pt; font-weight: 700; line-height: 1.35; }
.time span, .small { font-size: 10pt; font-weight: 400; color: #51606b; }
.say { font-size: 13pt; line-height: 1.65; }
.asked { break-inside: avoid; margin-top: 5mm; padding-top: 4mm; border-top: .5pt solid #b8c0c8; }
.asked h2 { margin-top: 0; }
.missing { color: #b3261e; font-weight: 700; }
</style>
</head>
<body>
${pages.map((p, i) => `<section class="sheet">
<header><h1>${i + 1}. ${escape(p.title)}</h1><p class="time">${clock(p.minutes)} <span>${clock(p.from)} – ${clock(p.to)}</span></p></header>
${pictures.has(p.page) ? `<img class="slide" src="${encodeURIComponent(p.page)}.png" alt="">` : ""}
<h2>${w.say}</h2>
<p class="say${p.say ? "" : " missing"}">${escape(p.say || w.noSay)}</p>
${p.bridge ? `<h2>${w.bridge}</h2>\n<p class="say">${escape(p.bridge)}</p>` : ""}
${p.question ? `<div class="asked"><h2>${w.question}</h2>
<h3>${escape(p.question)}</h3>
<p${p.answer ? "" : ' class="missing"'}>${escape(p.answer || w.noAnswer)}</p>
${p.facts.length ? `<p class="small">${w.facts}: ${p.facts.map((f) => `${escape(f.shown)} (${escape(f.source)})`).join("; ")}</p>` : ""}</div>` : ""}
${i === pages.length - 1 && talk ? `<p class="small" style="margin-top: 5mm">${w.talk} ${clock(talk)}, ${w.spare} ${clock(Math.max(0, talk - minutes))}</p>` : ""}
</section>`).join("\n")}
</body>
</html>
`;
}

/** Write out/presenter/index.html and out/presenter.pdf. The pack is made even when something is missing; it is named. */
export async function presenter(dir) {
  const ledgers = readLedgers(dir);
  const made = pack(ledgers);
  if (!made.pages.length) throw new DeckError("story.md has no page yet");
  const slides = fragments(dir).map((f) => f.file.replace(/\.html$/u, ""));
  const to = path.join(dir, "out/presenter");
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  const browser = await Browser.launch();
  try {
    if (slides.length) {
      const deck = pathToFileURL(build(dir).file).href;
      const page = await browser.page(WIDTH, HEIGHT, 2);
      await page.reducedMotion(true);
      await page.goto(deck);
      for (const [i, name] of slides.entries()) {
        await page.evaluate(`location.hash = "#${i + 1}"; new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))`);
        writeFileSync(path.join(to, `${name}.png`), await page.screenshot());
      }
    }
    const file = path.join(to, "index.html");
    writeWhole(file, html(made, new Set(slides)));
    const print = await browser.page(794, 1123);
    await print.goto(pathToFileURL(file).href);
    const out = path.join(dir, "out/presenter.pdf");
    writeWhole(out, await print.pdf(794, 1123, 15 / 25.4));
    return { file: out, ...made, noSlide: made.pages.map((p) => p.page).filter((p) => !existsSync(path.join(to, `${p}.png`))) };
  } finally {
    await browser.close();
  }
}
