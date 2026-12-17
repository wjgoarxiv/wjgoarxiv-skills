// A words plan, and the five frames shown per line.
//
// Accepted: `[{ line, from, to }]` (seconds, the line visible from `from` up to `to`), or a rehearsal file: an array of
// objects, or an object holding one array (under `lines`, `rows`, `items`, `words`, `plan` or `rehearsal`, else its
// only array). Each item gives
//   its text: `line`, `text`, `copy`, `words` or `label` (a string, or an array of strings joined by a space);
//   its visible window as seconds: `from`/`to`, `start`/`end`, `in`/`out`, `appear`/`disappear`, `visibleFrom`/`visibleTo`,
//   `window`, `visible`, `span` or `range` (as `[from, to]` or `{ from, to }`), or `at` (or `from`/`start`) with
//   `duration` (or `dur`/`hold`).
export const TEXT_KEYS = ["line", "text", "copy", "words", "label"];
const FROM_KEYS = ["from", "start", "in", "appear", "visibleFrom", "at"];
const TO_KEYS = ["to", "end", "out", "disappear", "visibleTo", "until"];
const WINDOW_KEYS = ["window", "visible", "span", "range"];
const DURATION_KEYS = ["duration", "dur", "hold"];
const LIST_KEYS = ["lines", "rows", "items", "words", "plan", "rehearsal"];

const first = (item, keys, ok) => keys.map((k) => item[k]).find(ok);
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

function readItem(item, n) {
  const bad = (why) => new Error(`words plan line ${n}: ${why}`);
  if (!item || typeof item !== "object") throw bad("not an object");
  let line = first(item, TEXT_KEYS, (v) => typeof v === "string" || (Array.isArray(v) && v.every((s) => typeof s === "string")));
  if (Array.isArray(line)) line = line.join(" ");
  if (typeof line !== "string") throw bad(`no text (one of ${TEXT_KEYS.join(", ")})`);
  let from;
  let to;
  const win = first(item, WINDOW_KEYS, (v) => v && typeof v === "object");
  if (Array.isArray(win)) [from, to] = win;
  else if (win) ({ from, to } = win);
  else {
    from = first(item, FROM_KEYS, isNum);
    to = first(item, TO_KEYS, isNum);
    const dur = first(item, DURATION_KEYS, isNum);
    if (!isNum(to) && isNum(from) && isNum(dur)) to = from + dur;
  }
  if (!isNum(from) || !isNum(to)) throw bad("no visible window in seconds");
  if (!(from >= 0 && to > from)) throw bad(`window ${from} to ${to} must run forward from 0 or later`);
  return { line, from, to };
}

/** The plan as [{ line, from, to }]; throws an Error naming the first unreadable line. */
export function parseWordsPlan(data) {
  let list = data;
  if (!Array.isArray(list) && data && typeof data === "object") {
    const key = LIST_KEYS.find((k) => Array.isArray(data[k]));
    const arrays = Object.values(data).filter(Array.isArray);
    list = key ? data[key] : arrays.length === 1 ? arrays[0] : undefined;
  }
  if (!Array.isArray(list) || !list.length) throw new Error("a words plan is an array of lines, or an object holding one array of lines");
  return list.map((item, i) => readItem(item, i + 1));
}

/**
 * The five frames of a line shown from `from` up to `to`: just before, first, middle, last, just after. Indices are
 * clamped to the film, so a line at the very start or end repeats its edge frame.
 */
export function wordsFrames(times, from, to) {
  const eps = 1e-6;
  const n = times.length;
  const clamp = (i) => Math.max(0, Math.min(n - 1, i));
  let firstIdx = times.findIndex((t) => t >= from - eps);
  if (firstIdx < 0) firstIdx = n - 1;
  let lastIdx = firstIdx;
  while (lastIdx + 1 < n && times[lastIdx + 1] < to - eps) lastIdx += 1;
  return [clamp(firstIdx - 1), firstIdx, Math.round((firstIdx + lastIdx) / 2), lastIdx, clamp(lastIdx + 1)];
}
