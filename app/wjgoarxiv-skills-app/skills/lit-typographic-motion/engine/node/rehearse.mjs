// Rehearse the copy on its planned clock, before anything is rendered. `treatment.json` says which beat
// shows which copy line (`beats[].lines`; with none given, line k sits in beat k), so every line gets a window
// on the film's clock: it is revealed in its beat and stays to the beat's end. A beat that shows several lines
// reveals them in turn over the share of the beat the timeline gives reveals (timeline.mjs, REVEAL_SHARE). Each
// window is set against the line's reading floor (`readingFloor`, unchanged); the merged seconds in which some
// line is readable and the gaps between them are reported. Nothing here renders or reads a frame.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { EXIT } from "../core/constants.mjs";
import { eojeol, readingFloor } from "../core/text.mjs";
import { BlockedError } from "./chrome.mjs";
import { MAX_GAP_SEC } from "./treatment.mjs";

export const REHEARSE = Object.freeze({ schema: "litclaude.motion-rehearsal/v1", revealShare: 0.6 });

const round4 = (n) => Math.round(n * 1e4) / 1e4;
const invalid = (message) => {
  throw new BlockedError(EXIT.BLOCKED_TREATMENT_INVALID, `REHEARSE: ${message}`);
};
const quote = (text) => `"${text.length > 48 ? `${text.slice(0, 47)}…` : text}"`;

/** Lay every copy line on the film's clock. Throws a BlockedError (exit 16) naming the line that cannot be placed. */
export function planRehearsal(t) {
  if (!t || typeof t !== "object") invalid("treatment.json must be a JSON object");
  const lines = t.copy?.lines;
  if (!Array.isArray(lines) || !lines.length || lines.some((l) => typeof l !== "string")) invalid("copy.lines must list the copy lines as text");
  if (!(Number.isFinite(t.durationSec) && t.durationSec > 0)) invalid("durationSec must be the film's length in seconds");
  if (!Array.isArray(t.beats) || !t.beats.length) invalid("beats must list the shots");
  t.beats.forEach((b, i) => {
    if (!(Number.isFinite(b?.t0) && Number.isFinite(b?.t1))) invalid(`beats[${i}] needs numeric t0 and t1`);
    if ("lines" in b && (!Array.isArray(b.lines) || b.lines.some((k) => !Number.isInteger(k) || k < 0 || k >= lines.length))) invalid(`beats[${i}].lines names a copy line that does not exist (the lines are 0-${lines.length - 1}): ${JSON.stringify(b.lines)}`);
  });
  const explicit = t.beats.some((b) => Array.isArray(b.lines));
  const spans = lines.map(() => []);
  t.beats.forEach((b, i) => {
    const shown = explicit ? (Array.isArray(b.lines) ? b.lines : []) : [i].filter((k) => k < lines.length);
    const step = (REHEARSE.revealShare * (b.t1 - b.t0)) / (shown.length || 1);
    shown.forEach((k, j) => spans[k].push({ beat: i, start: b.t0 + j * step, end: b.t1 }));
  });
  const rows = lines.map((text, index) => {
    const where = `copy.lines[${index}] ${quote(text)}`;
    if (!spans[index].length) invalid(`${where} has no beat: ${explicit ? "no beat lists it in lines" : `there is no beat ${index} for it (name the beats' lines)`}`);
    for (const s of spans[index]) {
      const b = t.beats[s.beat];
      if (!(b.t1 > b.t0) || b.t0 < -1e-6 || b.t0 >= t.durationSec - 1e-6 || b.t1 > t.durationSec + MAX_GAP_SEC + 1e-9) {
        invalid(`${where} sits in beats[${s.beat}] (${b.t0} to ${b.t1} s), outside the film's 0 to ${t.durationSec} s`);
      }
    }
    const visibleSec = Math.max(...spans[index].map((s) => s.end - s.start));
    const floorSec = readingFloor(text, "line");
    const words = eojeol(text).length;
    return {
      index, text, beats: spans[index].map((s) => s.beat),
      start: round4(spans[index][0].start), end: round4(spans[index].at(-1).end),
      spans: spans[index].map((s) => ({ beat: s.beat, start: round4(s.start), end: round4(s.end) })),
      visibleSec: round4(visibleSec), floorSec, short: visibleSec + 1e-9 < floorSec, words, wordsPerSec: round4(words / visibleSec),
    };
  });
  const sorted = rows.flatMap((r) => r.spans).sort((a, b) => a.start - b.start);
  const readable = [];
  for (const s of sorted) {
    const last = readable.at(-1);
    if (last && s.start <= last.end + 1e-9) last.end = Math.max(last.end, s.end);
    else readable.push({ start: s.start, end: s.end });
  }
  const gaps = readable.slice(1).map((r, i) => ({ start: readable[i].end, end: r.start, sec: round4(r.start - readable[i].end) }));
  return {
    schema: REHEARSE.schema, durationSec: t.durationSec, lines: rows,
    readable: readable.map((r) => ({ start: round4(r.start), end: round4(r.end) })), readableSec: round4(readable.reduce((a, r) => a + (r.end - r.start), 0)), gaps,
  };
}

/** One page of the words alone, one line at a time at its planned times: play, pause and a seek bar, no picture. */
export function rehearsalHtml(plan) {
  const data = JSON.stringify({ durationSec: plan.durationSec, lines: plan.lines.map(({ text, spans }) => ({ text, spans })) }).replace(/</gu, "\\u003c").replace(/\u2028/gu, "\\u2028").replace(/\u2029/gu, "\\u2029");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Rehearsal</title>
<style>
body { margin: 0; background: #111; color: #f4f1ea; font: 16px/1.4 system-ui, sans-serif; display: grid; grid-template-rows: 1fr auto; min-height: 100vh; }
#words { display: grid; place-content: center; gap: 0.6em; padding: 2em; text-align: center; font-size: clamp(28px, 6vw, 72px); }
#bar { display: flex; gap: 1em; align-items: center; padding: 1em 2em; background: #1b1b1b; }
#seek { flex: 1; }
</style></head><body>
<div id="words" aria-live="polite"></div>
<div id="bar"><button id="play">Play</button><button id="pause">Pause</button><input id="seek" type="range" min="0" max="1000" value="0"><span id="clock">0.00 s</span></div>
<script>
const PLAN = ${data};
const words = document.getElementById("words"), seek = document.getElementById("seek"), clock = document.getElementById("clock");
let t = 0, playing = false, last = 0, shown = "";
function draw() {
  const now = PLAN.lines.filter((l) => l.spans.some((s) => t >= s.start && t < s.end));
  const key = now.map((l) => l.text).join("\\n");
  if (key !== shown) { shown = key; words.replaceChildren(...now.map((l) => { const d = document.createElement("div"); d.textContent = l.text; return d; })); }
  seek.value = String(Math.round((t / PLAN.durationSec) * 1000));
  clock.textContent = t.toFixed(2) + " s";
}
function tick(ms) {
  if (!playing) return;
  t = Math.min(PLAN.durationSec, t + (ms - last) / 1000); last = ms;
  if (t >= PLAN.durationSec) playing = false;
  draw();
  if (playing) requestAnimationFrame(tick);
}
document.getElementById("play").onclick = () => { if (t >= PLAN.durationSec) t = 0; if (!playing) { playing = true; last = performance.now(); requestAnimationFrame(tick); } };
document.getElementById("pause").onclick = () => { playing = false; };
seek.oninput = () => { t = (Number(seek.value) / 1000) * PLAN.durationSec; draw(); };
draw();
</script>
</body></html>
`;
}

const secs = (n) => `${n.toFixed(2)} s`;

/** `rehearse --out <dir> [--html]`: read <dir>/treatment.json, write rehearsal.json (and rehearsal.html), one REHEARSE line per copy line. */
export function rehearseCommand({ out, html = false }) {
  const file = path.join(out, "treatment.json");
  if (!existsSync(file)) invalid(`no treatment.json in ${out}; write the treatment first`);
  let treatment;
  try {
    treatment = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    invalid(`treatment.json is not valid JSON: ${error.message}`);
  }
  const plan = planRehearsal(treatment);
  writeFileSync(path.join(out, "rehearsal.json"), `${JSON.stringify(plan, null, 2)}\n`);
  if (html) writeFileSync(path.join(out, "rehearsal.html"), rehearsalHtml(plan));
  const rows = plan.lines.map((l) => `REHEARSE line ${l.index} ${quote(l.text)}: visible ${secs(l.start)}-${secs(l.end)} (${secs(l.visibleSec)}), reading floor ${secs(l.floorSec)}${l.short ? ", short" : ""}, ${l.wordsPerSec.toFixed(1)} words/s`);
  const gaps = plan.gaps.length ? `; gaps ${plan.gaps.map((g) => `${secs(g.start)}-${secs(g.end)}`).join(", ")}` : "; no gaps";
  const shorts = plan.lines.filter((l) => l.short).length;
  rows.push(`REHEARSE readable ${secs(plan.readableSec)} of ${secs(plan.durationSec)}${gaps}; ${shorts} short line(s); written to ${path.join(out, "rehearsal.json")}${html ? ` and ${path.join(out, "rehearsal.html")}` : ""}`);
  return { code: EXIT.OK, message: rows.join("\n"), plan };
}
