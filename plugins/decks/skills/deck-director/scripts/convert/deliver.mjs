// One folder to hand over: the PowerPoint file, the PDF and the fonts, checked in the real PowerPoint.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readLedgers } from "../lib/ledger.mjs";
import { DeckError, pdf } from "../lib/stage.mjs";
import { convert } from "./convert.mjs";

const FOLDER = "전달", OLD = "이전판", MAIL = 25, OFFSET = 0.5;
const NOT_CHECKED = "not checked: opening without a repair message, text positions and fonts in PowerPoint";
const run = (cmd, script, args) => spawnSync(cmd, [fileURLToPath(new URL(script, import.meta.url)), ...args], { encoding: "utf8" });
const mb = (file) => statSync(file).size / 1e6;

/** Exit code and report. 0 delivered and checked, 1 PowerPoint found a problem, 2 delivered without that check. */
export async function deliver(dir, { exporter = "powerpoint.sh" } = {}) {
  const made = await convert(dir);
  if (!made.pass) throw new DeckError(`nothing was delivered:\n${made.report}`);
  const print = await pdf(dir);
  const to = path.join(dir, FOLDER), files = { "발표.pptx": made.file, "발표.pdf": print.file, 글꼴: path.join(dir, "out/글꼴") };
  // What is already there may hold somebody's edits: it moves aside and is never overwritten.
  const there = Object.keys(files).filter((name) => existsSync(path.join(to, name)));
  const lines = [];
  if (there.length) {
    const stamp = new Date().toISOString().slice(0, 19).replaceAll(":", "").replace("T", "-");
    let aside = path.join(to, OLD, stamp);
    for (let n = 2; existsSync(aside); n++) aside = path.join(to, OLD, `${stamp}-${n}`);
    mkdirSync(aside, { recursive: true });
    for (const name of there) renameSync(path.join(to, name), path.join(aside, name));
    lines.push(`moved the earlier files to ${aside}`);
  }
  mkdirSync(to, { recursive: true });
  for (const [name, from] of Object.entries(files)) cpSync(from, path.join(to, name), { recursive: true });
  const deck = path.join(to, "발표.pptx"), size = [deck, path.join(to, "발표.pdf")].map(mb), both = size[0] + size[1];
  lines.push(`delivered ${made.slides} slides: ${to}`, `size: 발표.pptx ${size[0].toFixed(1)} MB, 발표.pdf ${size[1].toFixed(1)} MB`,
    both <= MAIL ? `mail: both files fit one mail of ${MAIL} MB` : Math.max(...size) <= MAIL ? `mail: together more than ${MAIL} MB, so send two mails or a link` : `mail: a file is larger than ${MAIL} MB, so send a link`);
  for (const a of readLedgers(dir).assets) if (a.rights === "unknown" && a.pages?.length) lines.push(`rights unknown: ${a.file}`);
  for (const [page, texts] of Object.entries(made.text_as_picture)) for (const t of texts) lines.push(`text kept as a picture ${page}: ${t}`);

  const export_ = path.join(dir, "out/powerpoint.pdf");
  const shown = run("bash", exporter, ["export", deck, export_]);
  let code = 0;
  if (shown.status === 0) {
    const r = run("python3", "compare.py", [path.join(dir, "out/convert"), export_]);
    if (r.status) throw new DeckError(`the PowerPoint export could not be compared:\n${r.stderr.trim()}`);
    const { lines: n, median, worst, not_found } = JSON.parse(r.stdout);
    const lost = not_found.length > n; // most of the text is not where the page has it, so the offset of the rest says nothing
    code = Number(lost || median > OFFSET);
    lines.push(lost ? `PowerPoint: FAIL, ${not_found.length} of ${n + not_found.length} lines of text were not found where the page has them`
      : `PowerPoint: ${code ? "FAIL" : "opens without repair"}, ${n} lines of text, median offset ${median} px, largest ${worst[0]} px (${worst[1]})`, ...(lost ? [] : not_found).map((t) => `PowerPoint: look at this text: ${t}`));
  } else {
    code = shown.status === 1 ? 1 : 2;
    lines.push(`PowerPoint: ${(shown.stdout + shown.stderr).trim().split("\n").at(-1)}`);
    if (code === 2) lines.push(NOT_CHECKED);
  }
  lines.push("not checked: PowerPoint for Windows",
    "thin light lines between shapes in a PDF exported by PowerPoint are made by that export; the slides do not have them",
    "try on the computer of the talk: no repair message, Korean text in the same font as 발표.pdf (else install 글꼴/), one key press per page, films start by themselves");
  return { code, slides: made.slides, text: lines.join("\n") };
}
