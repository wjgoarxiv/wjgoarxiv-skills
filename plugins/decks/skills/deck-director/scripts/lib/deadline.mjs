// How much of the work fits before a deadline. Machine steps use the times this computer took on this
// deck (out/times.json); the time to write, review and get an answer is assumed, and the plan says so.
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { readLedgers } from "./ledger.mjs";
import { DeckError, fragments, writeWhole } from "./stage.mjs";

/** Minutes, assumed: a six-page trial from brief to PowerPoint with one round took under 40. An answer is a guess. */
const WORK = { story: 15, page: 3, round: 30, look: 10, answer: 180 };
/** Seconds for one page until this computer has been measured. */
const GUESS = { check: 1, pdf: 0.2, deliver: 5 };
const ROUNDS = 3;
const DAY = 480;

const timesFile = (dir) => path.join(dir, "out/times.json");
function readTimes(dir) {
  try {
    return JSON.parse(readFileSync(timesFile(dir), "utf8"));
  } catch {
    return {}; // no command has run here yet, or out/ was emptied
  }
}

/** Keep how long a command over the whole deck took. */
export function keepTime(dir, command, seconds, pages) {
  if (existsSync(path.join(dir, "out"))) writeWhole(timesFile(dir), `${JSON.stringify({ ...readTimes(dir), [command]: { seconds: Number(seconds.toFixed(1)), pages } }, null, 2)}\n`);
}

/** "40m", "2h", "3d", "14:30", "2027-03-02" (its start) or "2027-03-02 09:00" as a date. */
export function parseUntil(text, now = new Date()) {
  const span = text.match(/^(\d+(?:\.\d+)?)\s*([mhd])$/iu);
  const time = text.match(/^(\d{1,2}):(\d{2})$/u);
  const date = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?$/u);
  let until;
  if (span) until = new Date(now.getTime() + Number(span[1]) * { m: 60e3, h: 3600e3, d: 86400e3 }[span[2].toLowerCase()]);
  else if (time) {
    until = new Date(now);
    until.setHours(Number(time[1]), Number(time[2]), 0, 0);
    if (until <= now) until.setDate(until.getDate() + 1);
  } else if (date) until = new Date(Number(date[1]), Number(date[2]) - 1, Number(date[3]), Number(date[4] ?? 0), Number(date[5] ?? 0));
  else throw new DeckError(`--until takes 40m, 2h, 3d, 14:30, 2027-03-02 or "2027-03-02 09:00", not ${text}`);
  if (!(until > now)) throw new DeckError(`${text} has passed`);
  return until;
}

/** The plan for `left` minutes. `toMake` pages have no slide yet; `done` rounds have run. */
export function plan({ left, pages, toMake = pages, written = false, done = 0, times = {} }) {
  const cost = Object.fromEntries(Object.entries(GUESS).map(([k, each]) => [k, (times[k] ? (times[k].seconds / times[k].pages) * pages : each * pages) / 60]));
  const usable = left <= DAY ? left : Math.max(DAY, (left / 1440) * DAY);
  const reserve = Math.max(20, usable * 0.1);
  const delivery = cost.deliver + WORK.look;
  const story = written ? 0 : WORK.story;
  const first = story + toMake * WORK.page + cost.check + cost.pdf;
  const out = { usable, reserve, cost, first, samples: toMake ? 1 : 0, wait: false, rounds: 0, conversions: 1, remarks: false, fits: true, pagesThatFit: pages };
  let free = usable - reserve - first - delivery;
  if (free < 0) return { ...out, fits: false, pagesThatFit: Math.max(0, pages - Math.ceil(-free / WORK.page)) };
  const round = WORK.round + cost.check + cost.pdf;
  const more = [
    [round, () => { out.rounds++; }, done < ROUNDS],
    [WORK.answer, () => { out.samples = Math.min(3, toMake); out.wait = true; }, toMake > 1],
    [delivery, () => { out.conversions++; }, true],
    [round, () => { out.rounds++; }, done + 1 < ROUNDS],
    [WORK.answer, () => { out.remarks = true; }, true],
    [round, () => { out.rounds++; }, done + 2 < ROUNDS],
    [0, () => { out.samples = Math.min(4, toMake); }, toMake > 1],
    [delivery, () => { out.conversions++; }, true],
  ];
  // In this order, and nothing is skipped to squeeze in a smaller step behind it.
  for (const [minutes, take] of more.filter(([, , useful]) => useful)) {
    if (minutes > free) break;
    free -= minutes;
    take();
  }
  return out;
}

const two = (n) => String(n).padStart(2, "0");
const stamp = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
const long = (m) => (m < 90 ? `${Math.round(m)} min` : `${Number((m / 60).toFixed(1))} h`);

/** The lines `status --until` adds. */
export function deadline(dir, text, now = new Date()) {
  const until = parseUntil(text, now);
  const L = readLedgers(dir);
  const slides = fragments(dir).map((f) => f.file);
  const pages = L.pages.length || slides.length || Math.ceil(Number(L.brief.Minutes)) || 12;
  let done = 0;
  try {
    done = JSON.parse(readFileSync(path.join(dir, "rounds.json"), "utf8")).length || 0;
  } catch {
    // no round yet; a broken file is reported by `rounds`
  }
  const times = readTimes(dir);
  const left = (until - now) / 60e3;
  const p = plan({ left, pages, toMake: Math.max(0, pages - slides.length), written: L.pages.length > 0, done, times });
  const at = (minutes) => stamp(new Date(now.getTime() + minutes * (left / p.usable) * 60e3));
  const pdf = path.join(dir, "out/deck.pdf");
  const newest = Math.max(0, ...slides.map((f) => statSync(path.join(dir, "slides", f)).mtimeMs));
  const backup = !slides.length ? "none yet" : !existsSync(pdf) ? "missing; run deck.mjs pdf now" : statSync(pdf).mtimeMs < newest ? "older than the slides; run deck.mjs pdf now" : "current";
  const measured = Object.keys(GUESS).map((k) => `${k} ${Math.max(1, Math.round(p.cost[k] * 60))} s${times[k] ? "" : " (not measured here yet)"}`);
  return [
    `until: ${stamp(until)}, ${long(left)} left${p.usable < left ? `, ${long(p.usable)} of them counted as work` : ""}`,
    ...(p.fits ? [
      `finished version and its PDF by: ${at(p.first)}`,
      `sample pages: ${p.samples}${p.wait ? ", wait for the choice" : p.samples ? ", show it and go on without waiting" : ", the slides are there"}`,
      `review rounds: ${p.rounds}${done ? ` more, ${done} done` : ""}`,
      `the user's remarks: ${p.remarks ? "a turn of its own" : "take them as they come"}`,
      `conversion checks: ${p.conversions}`,
      `stop changing pages at: ${at(p.usable - p.reserve)}`,
    ] : [`too short for ${pages} pages: ${p.pagesThatFit} fit with one conversion check; ask the user what to leave out`]),
    "never left out: ledger and check with every code, CROP and FACT among them",
    `backup PDF: ${backup}`,
    `measured on this computer: ${measured.join(", ")}`,
    `assumed: ${WORK.page} min a page, ${WORK.round} min a round, ${WORK.answer / 60} h until the user answers`,
  ];
}
