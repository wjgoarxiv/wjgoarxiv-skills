// Reads every finished slide in Chrome and writes out/convert/: page.json, the captures at 4x and a picture of each page.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { Browser, inParallel } from "../lib/browser.mjs";
import { readLedgers } from "../lib/ledger.mjs";
import { DeckError, HEIGHT, WIDTH, build, fragments } from "../lib/stage.mjs";
import { ISOLATE, readPage } from "./read-page.mjs";

const SCALE = 4;

/** Every @font-face of the deck with its file. */
function faces(dir) {
  const sheets = [path.join(dir, "out/deck.css"), ...readdirSync(path.join(dir, "css")).filter((f) => f.endsWith(".css")).map((f) => path.join(dir, "css", f))];
  return sheets.flatMap((sheet) => [...readFileSync(sheet, "utf8").matchAll(/@font-face\s*\{([^}]*)\}/gu)].map(([, body]) => {
    const get = (k) => body.match(new RegExp(`${k}\\s*:\\s*([^;]+)`, "u"))?.[1].trim() ?? "";
    const url = get("src").match(/url\(\s*["']?([^"')]+)/u)?.[1];
    return { family: get("font-family").replace(/["']/gu, ""), weight: { normal: 400, bold: 700, "": 400 }[get("font-weight")] ?? Number(get("font-weight")), file: url ? path.resolve(path.dirname(sheet), decodeURIComponent(url)) : "" };
  })).filter((f) => f.file && existsSync(f.file) && f.weight);
}

async function one(browser, url, n, folder) {
  const page = await browser.page(WIDTH, HEIGHT, SCALE);
  await page.reducedMotion(true);
  await page.goto(`${url}#${n}`);
  mkdirSync(folder, { recursive: true });
  // Every film stands at its first picture.
  await page.call(() => Promise.all([...document.querySelectorAll(".slide.on video")].map((v) => new Promise((done) => {
    const stop = () => { v.pause(); v.currentTime = 0; v.addEventListener("seeked", done, { once: true }); };
    v.addEventListener("error", done);
    setTimeout(done, 10000);
    if (v.readyState >= 2) stop(); else v.addEventListener("loadeddata", stop, { once: true });
  }))).then(() => true));
  writeFileSync(path.join(folder, "page.png"), await page.screenshot());
  await page.call((css) => { document.head.appendChild(document.createElement("style")).textContent = css; }, ISOLATE);
  const seen = await page.call(readPage);
  await page.send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const [id, { kind, at: [x, y, width, height] }] of seen.shots.entries()) {
    await page.call((i, k) => {
      document.querySelector("[data-only]")?.removeAttribute("data-only");
      document.querySelector(`[data-shot-${i}]`).setAttribute("data-only", "");
      document.documentElement.dataset.iso = k;
    }, id, kind);
    writeFileSync(path.join(folder, `${id}.png`), await page.screenshot({ x, y, width, height }));
  }
  await page.close();
  return seen;
}

const local = (src) => (src?.startsWith("file:") ? fileURLToPath(src.split(/[?#]/u)[0]) : "");

/** What PowerPoint needs to play a film by itself, or a plain message. */
function film(page, i) {
  const say = (text) => { throw new DeckError(`film ${path.basename(local(i.src)) || i.src}: ${text}`); };
  i.file = local(i.src);
  if (!/\.(?:mp4|m4v|mov)$/iu.test(i.file) || !existsSync(i.file)) say("PowerPoint needs an .mp4 file in assets/");
  if (!i.dur) say("Chrome cannot read it");
  if (page.items.filter((q) => q.type === "film").length > 1) say("a slide can play one film by itself; put the other on its own slide");
  if (page.items.some((q) => q.at !== null && !(q.at >= 0 && q.at < i.dur))) say("a data-at time lies outside the film, so that highlight would never come up");
  if (i.poster) i.poster = local(i.poster);
}

export async function extract(dir) {
  const { file, slides } = build(dir);
  const L = readLedgers(dir);
  if (L.problems.length) throw new DeckError(L.problems.join("\n"));
  const work = path.join(dir, "out/convert");
  rmSync(work, { recursive: true, force: true });
  const names = fragments(dir).map((f) => f.file.replace(/\.html$/u, ""));
  const browser = await Browser.launch();
  try {
    const url = pathToFileURL(path.resolve(file)).href;
    const seen = await inParallel(names, 4, (name, i) => one(browser, url, i + 1, path.join(work, name)));
    const assets = path.resolve(dir, "assets");
    const caption = (src) => {
      const at = src?.startsWith("file:") ? path.relative(assets, fileURLToPath(src.split(/[?#]/u)[0])) : null;
      const row = L.assets.find((a) => a.file === at);
      return row?.caption || row?.name || "";
    };
    for (const p of seen) for (const i of p.items) {
      if (!i.src) continue;
      i.alt ||= caption(i.src);
      if (i.type === "film") film(p, i);
      if (i.type === "picture" && !(i.file = local(i.src))) throw new DeckError(`${names[seen.indexOf(p)]}: picture ${i.src.slice(0, 80)} must be a file in assets/`);
    }
    const story = (name) => L.pages.find((p) => p.page === name) ?? {};
    const out = {
      stage: [WIDTH, HEIGHT], scale: SCALE, title: story(names[0]).Title ?? "", fonts: faces(dir),
      pages: names.map((name, i) => ({ name, ...seen[i], notes: ["Say", "Bridge"].map((k) => story(name)[k]).filter(Boolean).join("\n\n") })),
    };
    writeFileSync(path.join(work, "pages.json"), JSON.stringify(out));
    return { work, slides };
  } finally {
    await browser.close();
  }
}
