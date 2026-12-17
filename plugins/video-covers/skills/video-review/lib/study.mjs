// `study <file> [--every 2] [--span a,b] [--out <dir>]`: a reference film read at its own cadence.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { decodeProxy } from "./decode.mjs";
import { FIRST_LOOK, firstLookFrames, firstLookWindow } from "./first-look.mjs";
import { extract, frameAtTime, loadTimeline } from "./frames.mjs";
import { probeStream } from "./probe.mjs";
import { timecode, writeReport } from "./report.mjs";
import { EXIT, ExitError, createOutput, planOutput, requireTools, resolveInput } from "./session.mjs";
import { fitTile, tileSheet, writePng } from "./sheet.mjs";
import { changesOf } from "./spikes.mjs";

export const STUDY = Object.freeze({
  perSheet: 20, // tiles in a study sheet
  cols: 5,
  tileMax: [192, 108], // portrait films use [108, 192]
  maxTiles: 720,
  // a skipped frame is listed when its change in and its change out both exceed max(minChange, ratio x its
  // neighbours' change + offset)
  minChange: 4,
  ratio: 1.3,
  offset: 0.5,
  cap: 24, // listed skipped frames
});

export const studyOptions = {
  every: { type: "string" },
  span: { type: "string" },
  out: { type: "string" },
};

/** The frames of [from, to) seconds: { first, last, count }. */
export function spanFrames(times, from, to) {
  const eps = 1e-6;
  let first = times.findIndex((t) => t >= from - eps);
  if (first < 0) first = times.length;
  let last = first - 1;
  while (last + 1 < times.length && times[last + 1] < to - eps) last += 1;
  return { first, last, count: last - first + 1 };
}

/**
 * Skipped frames (in first..last, not in `sampled`) whose change in and change out both stand out from the changes
 * just before and just after them: a change that appears and vanishes between two samples.
 * `changes[i]` is the change from frame i-1 to i.
 */
export function skippedSpikes(changes, sampled, first, last, spec = STUDY) {
  const out = [];
  for (let i = Math.max(1, first); i <= last && i + 1 < changes.length; i++) {
    if (sampled.has(i)) continue;
    const near = [i - 1 >= 1 ? changes[i - 1] : null, i + 2 < changes.length ? changes[i + 2] : null].filter((v) => v !== null);
    const nb = near.length ? near.reduce((a, b) => a + b, 0) / near.length : 0;
    const bound = Math.max(spec.minChange, spec.ratio * nb + spec.offset);
    if (changes[i] > bound && changes[i + 1] > bound) out.push({ frame: i, in: changes[i], out: changes[i + 1] });
  }
  return out;
}

const usage = (message) => new ExitError(EXIT.USAGE, message);

export async function study({ positionals, values }) {
  const file = resolveInput(positionals[0]);
  const dir = planOutput(file, values.out);
  const every = values.every === undefined ? 2 : Number(values.every);
  if (!Number.isInteger(every) || every < 1) throw usage("--every wants a whole number of frames, 1 or more");
  let spanText = null;
  if (values.span !== undefined) {
    spanText = /^(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)$/u.exec(values.span);
    if (!spanText || Number(spanText[1]) >= Number(spanText[2])) throw usage("--span wants a,b in seconds with a before b, for example 2,8");
  }
  const tools = requireTools();
  const stream = probeStream(tools, file);
  const tl = loadTimeline(tools, file, stream);
  const { times, fps, count } = tl;
  const at = (i) => timecode(times[i], fps);

  const from = spanText ? Number(spanText[1]) : 0;
  const to = spanText ? Math.min(Number(spanText[2]), tl.duration) : tl.duration;
  if (from >= tl.duration - 1e-6) throw new ExitError(EXIT.NO_INPUT, `--span starts at ${from} s, past the end of the ${tl.duration.toFixed(3)} s film`);
  const span = spanFrames(times, from, to);
  const sampled = Array.from({ length: Math.ceil(span.count / every) }, (_, k) => span.first + k * every);
  if (sampled.length > STUDY.maxTiles) throw usage(`${sampled.length} tiles is too many (limit ${STUDY.maxTiles}); raise --every or narrow --span`);

  // pass 1: the grey proxy, for the skipped-frame check
  const proxy = await decodeProxy(tools, file, stream);
  const changes = changesOf(proxy);
  const checks = skippedSpikes(changes, new Set(sampled), span.first, span.last).slice(0, STUDY.cap);

  // pass 2: every tile, the checks' neighbours and the first-look slots
  const tile = fitTile(stream.width, stream.height, stream.width >= stream.height ? STUDY.tileMax : [...STUDY.tileMax].reverse());
  const lookTile = fitTile(stream.width, stream.height, stream.width >= stream.height ? FIRST_LOOK.tileMax : [...FIRST_LOOK.tileMax].reverse());
  const look = firstLookFrames({ duration: tl.duration, fps, count, times });
  const want = new Map();
  const add = (i, spec) => want.set(i, [...(want.get(i) ?? []), spec]);
  for (const f of new Set([...sampled, ...checks.flatMap((c) => [c.frame - 1, c.frame, c.frame + 1])])) add(f, { id: `tile:${f}`, kind: "tile", ...tile });
  for (const l of look) add(l.frame, { id: `look:${l.frame}`, kind: "tile", ...lookTile });
  const got = await extract(tools, file, stream, want);

  const stamped = (f, mark) => ({ data: got.get(`tile:${f}`), label: [String(f), at(f)], mark });
  const files = [];
  const entries = [];
  const sheets = [];
  for (let n = 0; n * STUDY.perSheet < sampled.length; n++) {
    const frames = sampled.slice(n * STUDY.perSheet, (n + 1) * STUDY.perSheet);
    const name = `study-${n + 1}.png`;
    files.push([name, tileSheet(frames.map((f) => stamped(f)), { cols: STUDY.cols, tile })]);
    sheets.push({ file: name, frames });
    entries.push({ id: `study-${n + 1}`, status: "INFO", detail: `${name}: frames ${frames[0]}-${frames[frames.length - 1]} (${at(frames[0])} to ${at(frames[frames.length - 1])}) sampled every ${every} frame${every === 1 ? "" : "s"}, ${frames.length} tiles stamped with frame number and time.`, frames });
  }
  if (checks.length) {
    const items = checks.flatMap((c) => [stamped(c.frame - 1), stamped(c.frame, true), stamped(c.frame + 1)]);
    files.push(["study-checks.png", tileSheet(items, { cols: 3, tile })]);
    entries.push({ id: "study-checks", status: "WARN", detail: `${checks.length} skipped frame(s) appear and vanish between samples: ${checks.map((c) => `${at(c.frame)} (frame ${c.frame}, change in ${c.in.toFixed(1)}, out ${c.out.toFixed(1)})`).join(", ")}. study-checks.png shows each with its neighbours, the skipped frame outlined.`, frames: checks.map((c) => c.frame) });
  } else {
    entries.push({ id: "study-checks", status: "PASS", detail: every === 1 ? "every frame was sampled, so none was skipped." : "no skipped frame appears and vanishes between samples." });
  }
  files.push(["first-look.png", tileSheet(look.map((l) => ({ data: got.get(`look:${l.frame}`) })), { cols: FIRST_LOOK.cols, tile: lookTile })]);
  entries.push({ id: "first-look", status: "INFO", detail: `first-look.png: ${look.length} mid-slot frames over the first ${firstLookWindow(tl.duration).toFixed(2)} s, 4x4, no labels.`, frames: look.map((l) => l.frame) });

  const json = {
    input: file, fps, frames: count, every,
    span: { from, to, first: span.first, last: span.last, frames: span.count },
    sheets,
    tiles: sampled.map((f, k) => ({ frame: f, time: times[f], timecode: at(f), sheet: Math.floor(k / STUDY.perSheet) + 1 })),
    checks: checks.map((c) => ({ frame: c.frame, time: times[c.frame], timecode: at(c.frame), in: c.in, out: c.out })),
    firstLook: { window: firstLookWindow(tl.duration), frames: look.map((l) => l.frame), times: look.map((l) => l.time) },
  };

  createOutput(dir);
  for (const [name, c] of files) writePng(join(dir, name), c);
  writeFileSync(join(dir, "study.json"), `${JSON.stringify(json, null, 2)}\n`);
  const facts = `${stream.width}x${stream.height}, ${fps.toFixed(3)} fps, ${count} frames, every ${every}, ${sampled.length} tiles`;
  return { code: EXIT.DONE, dir, files: writeReport(dir, { command: "study", input: file, facts, entries }) };
}
