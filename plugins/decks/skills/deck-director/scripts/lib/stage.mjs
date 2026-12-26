// The work folder and the build. Nothing here writes into slides/, css/ or a ledger once it exists,
// so a hand edit is never overwritten.
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Browser } from "./browser.mjs";
import { PROFILES, writeEmptyLedgers } from "./ledger.mjs";

const SKILL = fileURLToPath(new URL("../../", import.meta.url));
const FONTS = path.join(SKILL, "../lit-pptx/fonts/pretendard");
export const WIDTH = 1280;
export const HEIGHT = 720;
export class DeckError extends Error {}

/** Write through a neighbour file, so a reader never sees half a page. */
export function writeWhole(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, file);
}

export function init(dir, { profile = "academic" } = {}) {
  if (!PROFILES.includes(profile)) throw new DeckError(`there is no profile ${profile}; there are ${PROFILES.join(", ")}`);
  if (existsSync(path.join(dir, "slides"))) throw new DeckError(`${dir} already holds a deck; nothing was changed`);
  for (const d of ["slides", "css", "assets"]) mkdirSync(path.join(dir, d), { recursive: true });
  const ignore = path.join(dir, ".gitignore"), had = existsSync(ignore) ? readFileSync(ignore, "utf8") : "";
  const missing = ["private.json", "out/", ".history/"].filter((line) => !had.split(/\r?\n/u).includes(line));
  if (missing.length) writeFileSync(ignore, `${had}${had && !had.endsWith("\n") ? "\n" : ""}${missing.join("\n")}\n`);
  const own = (from, name) => { if (!existsSync(path.join(dir, "css", name))) copyFileSync(from, path.join(dir, "css", name)); };
  own(path.join(SKILL, "assets/stage/academic.css"), "base.css");
  const look = path.join(SKILL, "assets/stage", `${profile}.css`);
  if (profile !== "academic" && existsSync(look)) own(look, "profile.css");
  writeEmptyLedgers(dir, profile);
}

/** The fragments in file order, each checked to hold exactly one slide. */
export function fragments(dir) {
  const folder = path.join(dir, "slides");
  if (!existsSync(folder)) throw new DeckError(`${dir} has no slides/ folder; run init first`);
  return readdirSync(folder).filter((f) => f.endsWith(".html")).sort().map((file) => {
    const html = readFileSync(path.join(folder, file), "utf8").trim();
    const opens = html.match(/<section\b[^>]*>/giu) ?? [];
    const isSlide = /\bclass\s*=\s*["'][^"']*\bslide\b/iu.test(opens[0] ?? "");
    if (opens.length !== 1 || !isSlide || !/^(?:<!--[\s\S]*?-->\s*)*<section\b[\s\S]*<\/section>$/iu.test(html)) {
      throw new DeckError(`slides/${file} must hold exactly one <section class="slide"> and nothing outside it`);
    }
    return { file, html, lane: opens[0].match(/\bdata-lane\s*=\s*["']([^"']+)/iu)?.[1] ?? null };
  });
}

export const escape = (s) => s.replace(/[&<>"]/gu, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** The colours of deck-tokens.json as CSS variables, so slides and drawings share one palette. */
function palette(dir) {
  const file = path.join(dir, "deck-tokens.json");
  let color = {};
  try {
    color = JSON.parse(readFileSync(file, "utf8")).color ?? {};
  } catch {
    // Missing or broken tokens are reported by `ledger`; the page still builds with the default colours.
  }
  return Object.entries(color).filter(([k, v]) => /^\w+$/u.test(k) && /^#[0-9a-f]{6}$/iu.test(v)).map(([k, v]) => `--${k}: ${v};`).join(" ");
}

/** Join the fragments into out/index.html, or one lane into out/preview-<lane>.html. */
export function build(dir, { lane = null, title = path.basename(path.resolve(dir)) } = {}) {
  if (lane !== null && !/^[\w-]+$/u.test(lane)) throw new DeckError("a lane name holds letters, digits, - and _ only");
  const all = fragments(dir);
  const slides = lane ? all.filter((s) => s.lane === lane) : all;
  if (!slides.length) throw new DeckError(lane ? `no slide carries data-lane="${lane}"` : "slides/ is empty");
  const out = path.join(dir, "out");
  mkdirSync(path.join(out, "fonts"), { recursive: true });
  for (const f of ["deck.css", "deck.js"]) copyFileSync(path.join(SKILL, "assets/stage", f), path.join(out, f));
  for (const f of ["Pretendard-Regular.otf", "Pretendard-Bold.otf"]) copyFileSync(path.join(FONTS, f), path.join(out, "fonts", f));
  const cssDir = path.join(dir, "css");
  const sheets = existsSync(cssDir) ? readdirSync(cssDir).filter((f) => f.endsWith(".css") && (!lane || [`${lane}.css`, "base.css", "profile.css"].includes(f))).sort() : [];
  const file = path.join(out, lane ? `preview-${lane}.html` : "index.html");
  writeWhole(file, `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=${WIDTH}">
<title>${escape(title)}</title>
<link rel="stylesheet" href="deck.css">
<style>:root { ${palette(dir)} }</style>
${sheets.map((f) => `<link rel="stylesheet" href="../css/${encodeURIComponent(f)}">`).join("\n")}
</head>
<body>
<main class="deck">
${slides.map((s) => `<!-- ${s.file} -->\n${s.html}`).join("\n")}
</main>
<script src="deck.js"></script>
</body>
</html>
`);
  return { file, slides: slides.length };
}

/** Copy the hand-made files to .history/<n>/. */
export function snapshot(dir) {
  fragments(dir);
  const root = path.join(dir, ".history");
  mkdirSync(root, { recursive: true });
  const n = Math.max(0, ...readdirSync(root).map(Number).filter(Number.isInteger)) + 1;
  const to = path.join(root, String(n));
  mkdirSync(to);
  for (const name of readdirSync(dir)) {
    if (["slides", "css"].includes(name) || /\.(?:md|json)$/u.test(name)) cpSync(path.join(dir, name), path.join(to, name), { recursive: true });
  }
  return to;
}

/** One PDF page per slide, in the finished state. */
export async function pdf(dir) {
  const { file, slides } = build(dir);
  const browser = await Browser.launch();
  try {
    const page = await browser.page();
    await page.reducedMotion(true);
    await page.goto(pathToFileURL(file).href);
    const to = path.join(dir, "out", "deck.pdf");
    writeWhole(to, await page.pdf(WIDTH, HEIGHT));
    return { file: to, slides };
  } finally {
    await browser.close();
  }
}
