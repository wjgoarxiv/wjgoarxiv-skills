// The user's remarks: notes.json in the deck folder, with the page before and after each repair in notes/.
// The page script writes them through notes-server.mjs; this file marks them, sweeps for twins and guards repairs.
import { existsSync, mkdirSync, readFileSync, rmSync, rmdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { Browser } from "./browser.mjs";
import { CODES } from "./check-rules.mjs";
import { check } from "./check.mjs";
import { DeckError, build, fragments, writeWhole } from "./stage.mjs";

export const STATES = ["open", "done", "ask", "hold"];
/** What remarks are about. `code` is the check that finds the same fault by itself. */
export const TYPES = {
  material: { label: "있는 자료나 그림을 안 씀" },
  words: { label: "안 통하는 말, 제작 메모" },
  crop: { label: "그림이 잘림", code: "CROP" },
  story: { label: "흐름, 범위, 빠진 내용" },
  layout: { label: "배치, 여백, 글자 크기" },
  emphasis: { label: "강조가 없거나 많음", code: "EMPH" },
  logo: { label: "로고와 마크" },
  dense: { label: "너무 자세함, 한눈에 안 들어옴" },
  source: { label: "출처 표기" },
  picture: { label: "그림의 질" },
  value: { label: "값이 다름" },
};

const ledger = (dir) => path.join(dir, "notes.json");
export const pictureOf = (dir, id, when) => path.join(dir, "notes", `${id}-${when}.png`);
const pageOf = (file) => file.replace(/\.html$/u, "");
export const pagesOf = (dir) => fragments(dir).map((f) => pageOf(f.file));

export function readNotes(dir) {
  if (!existsSync(ledger(dir))) return [];
  try {
    const rows = JSON.parse(readFileSync(ledger(dir), "utf8"));
    if (Array.isArray(rows)) return rows;
  } catch {
    // Said below, in the same words as a file of another shape.
  }
  throw new DeckError("notes.json is not a list of notes; nothing was changed");
}

/** Read, change and write under a lock: the user may save a note while a repair is being marked. */
export function updateNotes(dir, change) {
  const lock = path.join(dir, ".notes.lock");
  for (const until = Date.now() + 5000; ;) {
    try {
      mkdirSync(lock);
      break;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      if (Date.now() > until) throw new DeckError(`${lock} is held by another command; remove it when none is running`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
    }
  }
  try {
    writeWhole(ledger(dir), `${JSON.stringify(change(readNotes(dir)), null, 2)}\n`);
  } finally {
    rmdirSync(lock);
  }
}

export function dropPictures(dir, id, ...whens) {
  for (const when of whens) rmSync(pictureOf(dir, id, when), { force: true });
}

/** Open the built deck and hand the page to `work`. */
async function withDeck(dir, work) {
  const url = pathToFileURL(path.resolve(dir, "out/index.html")).href;
  const browser = await Browser.launch();
  try {
    const page = await browser.page();
    await page.reducedMotion(true);
    await page.goto(url);
    return await work(page);
  } finally {
    await browser.close();
  }
}

async function shoot(page, dir, note, when) {
  const n = pagesOf(dir).indexOf(note.page) + 1;
  if (!n) return false;
  await page.evaluate(`location.hash = "#${n}"; new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  mkdirSync(path.join(dir, "notes"), { recursive: true });
  writeWhole(pictureOf(dir, note.id, when), await page.screenshot());
  return true;
}

/** The page as it looks now, for a note that was just written. */
export const shootBefore = (dir, note) => withDeck(dir, (page) => shoot(page, dir, note, "before"));

/** Runs in the page: the part a note points at, found by its place or, when it moved, by what it holds. */
function locate(n, want) {
  const slide = document.querySelectorAll(".slide")[n];
  if (!slide) return null;
  const holds = (el) => (el.getAttribute("src") || el.textContent || el.getAttribute("alt") || "").replace(/\s+/g, " ").trim().slice(0, 300);
  const tag = (el) => el.localName.toLowerCase();
  const at = want.path === "" ? slide : slide.querySelector(want.path);
  const same = want.content ? [...slide.querySelectorAll("*")].find((el) => tag(el) === want.tag && holds(el) === want.content) : null;
  const placed = at && tag(at) === want.tag ? at : null;
  const found = placed && holds(placed) === want.content ? placed : same ?? placed;
  return found ? { content: holds(found), same: holds(found) === want.content } : null;
}

const find = (page, pages, name, want) => page.call(locate, pages.indexOf(name), want);

/** The rule a note is checked by: its own, else that of its type. "" means that no check sees it. */
const codeOf = (note) => note.code ?? TYPES[note.type]?.code ?? "";
const failing = (r, page, code) => r.findings.filter((f) => f.level === "fail" && f.code === code && f.page === page);

export async function mark(dir, id, { state = null, type = null, code = null, say = null }) {
  if (state && !STATES.includes(state)) throw new DeckError(`a state is one of ${STATES.join(", ")}`);
  if (type && !Object.hasOwn(TYPES, type)) throw new DeckError(`a type is one of ${Object.keys(TYPES).join(", ")}`);
  if (code && code !== "none" && !CODES.includes(code)) throw new DeckError(`there is no check ${code}; use one of ${CODES.join(", ")} or none`);
  const old = readNotes(dir).find((n) => n.id === id);
  if (!old) throw new DeckError(`there is no note ${id}`);
  const next = { ...old, ...(state && { state }), ...(type && { type }), ...(code && { code: code === "none" ? "" : code }), ...(say && { say }) };
  if (state === "ask" && !say) throw new DeckError("a note that asks needs its question: --say \"...\"");
  const lines = [];
  if (state === "done") {
    if (!next.type) throw new DeckError(`note ${id} needs a type before it is done: --type ${Object.keys(TYPES).join("|")}`);
    build(dir);
    const pages = pagesOf(dir);
    const n = pages.indexOf(next.page) + 1;
    const rule = codeOf(next);
    if (rule && n) {
      const left = failing(await check(dir, { pages: String(n) }), next.page, rule);
      if (left.length) throw new DeckError(`note ${id} still fails ${rule}: ${left[0].where}: ${left[0].note}`);
    }
    await withDeck(dir, async (page) => {
      next.after = n ? await find(page, pages, next.page, next) : null;
      delete next.after?.same;
      if (await shoot(page, dir, next, "after")) lines.push(`after: ${pictureOf(dir, id, "after")}`);
    });
    if (existsSync(pictureOf(dir, id, "before"))) lines.unshift(`before: ${pictureOf(dir, id, "before")}`);
    else lines.push("there is no picture of the page before the repair");
    if (!next.after) lines.push("the part is no longer on the page; --regress watches that it stays away");
  } else if (state) delete next.after;
  updateNotes(dir, (rows) => rows.map((row) => {
    if (row.id !== id) return row;
    if (row.note !== old.note) throw new DeckError(`note ${id} was rewritten in the meantime; read it again`);
    return next;
  }));
  return [`${id} ${next.page}: ${next.state}${next.type ? `, ${next.type}` : ""}`, ...lines].join("\n");
}

const line = (n) => `${n.id} ${n.page} ${n.state}${n.type ? ` ${n.type}` : ""}: ${n.note.replace(/\s+/gu, " ")}\n    at ${n.path || "the page"}, ${n.tag} "${n.selected || n.content}"${n.say ? `\n    said: ${n.say}` : ""}`;

/** What the user still waits for. */
export function openNotes(dir) {
  const rows = readNotes(dir);
  const left = rows.filter((n) => n.state === "open" || n.state === "ask");
  const held = rows.filter((n) => n.state === "hold");
  return { code: left.length ? 1 : 0, text: [...left, ...held].map(line).concat(`${left.length} open, ${held.length} on hold`).join("\n") };
}

/** For every type that came up twice: the other pages with the same fault, or the pages to read for it. */
export async function sweep(dir) {
  const rows = readNotes(dir);
  const pages = pagesOf(dir);
  const groups = Object.keys(TYPES).map((type) => ({ type, notes: rows.filter((n) => n.type === type) })).filter((g) => g.notes.length > 1);
  const bare = rows.filter((n) => !n.type).length;
  const out = bare ? [`${bare} notes have no type yet`] : [];
  if (!groups.length) return { code: 0, text: [...out, "no type has come up twice"].join("\n") };
  let result = null;
  let found = false;
  for (const { type, notes } of groups) {
    const noted = new Set(notes.map((n) => n.page));
    const codes = [...new Set(notes.map(codeOf))];
    for (const code of codes.filter(Boolean)) {
      result ??= await check(dir);
      const hits = [...result.findings, ...result.look.filter((f) => code === "CROP" && f.code === "BAKED")]
        .filter((f) => (f.code === code || f.code === "BAKED") && !noted.has(f.page));
      found ||= hits.some((f) => f.level === "fail");
      out.push(`${type} (${notes.length} notes), by ${code}: ${hits.length ? "" : "no other page"}`.trim(), ...hits.map((f) => `    ${f.page} ${f.code} ${f.where}: ${f.note}`));
    }
    if (codes.includes("")) out.push(`${type} (${notes.length} notes), no check sees it; read: ${pages.filter((p) => !noted.has(p)).join(", ")}`);
    if (notes.length > 2) out.push(`offer ${type} to the user as a rule for this deck and the next: ${notes.length} notes ask for it. Nothing was changed.`);
  }
  return { code: found ? 1 : 0, text: out.join("\n") };
}

/** Whether every repair still stands. */
export async function regress(dir) {
  const rows = readNotes(dir).filter((n) => n.state === "done");
  if (!rows.length) return { code: 0, text: "no note is done yet" };
  build(dir);
  const pages = pagesOf(dir);
  const ruled = rows.filter((n) => codeOf(n) && pages.includes(n.page));
  const result = ruled.length ? await check(dir, { pages: [...new Set(ruled.map((n) => pages.indexOf(n.page) + 1))].join(",") }) : null;
  const bad = [];
  await withDeck(dir, async (page) => {
    for (const n of rows) {
      const say = (text) => bad.push(`${n.id} ${n.page}: ${text}`);
      if (ruled.includes(n) && failing(result, n.page, codeOf(n)).length) say(`fails ${codeOf(n)} again`);
      const old = await find(page, pages, n.page, n);
      if (!n.after) {
        if (old?.same) say("the removed part is back");
      } else {
        const now = await find(page, pages, n.page, { ...n, content: n.after.content });
        if (!now) say("the part is gone");
        // When the repair was marked, the old text stood nowhere on the page.
        else if (n.after.content !== n.content && old?.same) say("reads as before the repair");
      }
    }
  });
  return { code: bad.length ? 1 : 0, text: [...bad, `${rows.length - new Set(bad.map((b) => b.split(" ")[0])).size} of ${rows.length} repairs stand`].join("\n") };
}
