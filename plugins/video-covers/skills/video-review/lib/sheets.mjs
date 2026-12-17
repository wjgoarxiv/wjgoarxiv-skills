// `sheets <file> [--at <t>...] [--words <plan.json>] [--detail x,y] [--out <dir>]`: PNG sheets of exact frames.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { extract, loadTimeline, resolveAt } from "./frames.mjs";
import { probeStream } from "./probe.mjs";
import { timecode, writeReport } from "./report.mjs";
import { EXIT, ExitError, createOutput, planOutput, requireTools, resolveInput } from "./session.mjs";
import { blit, canvas, fitTile, tileSheet, writePng } from "./sheet.mjs";
import { parseWordsPlan, wordsFrames } from "./words.mjs";

export const SHEETS = Object.freeze({
  overview: 36, // frames, evenly spaced
  overviewCols: 6,
  stripEither: 7, // frames either side of an --at frame
  stripCols: 5,
  wordsPerLine: 5,
  wordsLinesPerSheet: 8,
  tileMax: [192, 108], // portrait films use [108, 192]
  crop: 128, // native pixels, centred on --detail x,y
  scanRows: 6, // each scanline row is repeated this many pixels high
  maxScanFrames: 2000, // a longer scanline is refused: name --at times to narrow it
});

export const sheetsOptions = {
  at: { type: "string", multiple: true },
  words: { type: "string" },
  detail: { type: "string" },
  out: { type: "string" },
};

/** `count` frame indices spread evenly over a film of `n` frames, first and last included. */
export function overviewFrames(n, count = SHEETS.overview) {
  const m = Math.min(count, n);
  return Array.from({ length: m }, (_, k) => (m === 1 ? 0 : Math.round((k * (n - 1)) / (m - 1))));
}

/** Seven frames either side of the centre (fewer at a film's edge), in order. */
export function stripFrames(centre, n, either = SHEETS.stripEither) {
  const out = [];
  for (let f = centre - either; f <= centre + either; f++) if (f >= 0 && f < n) out.push(f);
  return out;
}

const usage = (message) => new ExitError(EXIT.USAGE, message);

function parseDetail(text, stream) {
  const m = /^(\d+),(\d+)$/u.exec(text ?? "");
  if (!m) throw usage("--detail wants x,y in pixels, for example 100,50");
  const [x, y] = [Number(m[1]), Number(m[2])];
  if (x >= stream.width || y >= stream.height) throw new ExitError(EXIT.NO_INPUT, `--detail ${x},${y} is outside the ${stream.width}x${stream.height} picture`);
  return { x, y };
}

function readPlan(path) {
  let data;
  try {
    data = JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    if (err.code === "ENOENT") throw new ExitError(EXIT.NO_INPUT, `words plan not found: ${path}`);
    throw usage(`words plan is not JSON: ${path}`);
  }
  try {
    return parseWordsPlan(data);
  } catch (err) {
    throw usage(err.message);
  }
}

export async function sheets({ positionals, values }) {
  const file = resolveInput(positionals[0]);
  const dir = planOutput(file, values.out);
  const tools = requireTools();
  const stream = probeStream(tools, file);
  const tl = loadTimeline(tools, file, stream);
  const { times, fps, count } = tl;
  const at = (i) => timecode(times[i], fps);

  const atTexts = [...(values.at ?? []), ...positionals.slice(1)].flatMap((t) => t.split(",")).filter(Boolean);
  const centres = [...new Set(atTexts.map((t) => resolveAt(tl, t)))];
  const plan = values.words ? readPlan(values.words) : [];
  for (const [n, l] of plan.entries()) {
    if (l.from >= tl.duration) throw new ExitError(EXIT.NO_INPUT, `words plan line ${n + 1} starts at ${l.from} s, past the end of the ${tl.duration.toFixed(3)} s film`);
  }
  const detail = values.detail ? parseDetail(values.detail, stream) : null;

  // what to extract: one tile per frame any sheet shows, a crop per centre, a row per frame of the scanline
  const tile = fitTile(stream.width, stream.height, stream.width >= stream.height ? SHEETS.tileMax : [...SHEETS.tileMax].reverse());
  const overview = overviewFrames(count);
  const strips = centres.map((c) => ({ centre: c, frames: stripFrames(c, count) }));
  const words = plan.map((l) => ({ ...l, frames: wordsFrames(times, l.from, l.to) }));
  const scanFrames = detail ? (strips.length ? [...new Set(strips.flatMap((s) => s.frames))].sort((a, b) => a - b) : Array.from({ length: count }, (_, i) => i)) : [];
  if (scanFrames.length > SHEETS.maxScanFrames) throw usage(`--detail would stack ${scanFrames.length} frames into one scanline (limit ${SHEETS.maxScanFrames}); name --at times to narrow it`);
  const cropSize = { w: Math.min(SHEETS.crop, stream.width), h: Math.min(SHEETS.crop, stream.height) };
  const want = new Map();
  const add = (i, spec) => want.set(i, [...(want.get(i) ?? []), spec]);
  for (const i of new Set([...overview, ...strips.flatMap((s) => s.frames), ...words.flatMap((w) => w.frames)])) add(i, { id: `tile:${i}`, kind: "tile", ...tile });
  if (detail) {
    for (const c of centres) {
      const x = Math.max(0, Math.min(stream.width - cropSize.w, detail.x - (cropSize.w >> 1)));
      const y = Math.max(0, Math.min(stream.height - cropSize.h, detail.y - (cropSize.h >> 1)));
      add(c, { id: `crop:${c}`, kind: "crop", x, y, ...cropSize });
    }
    for (const i of scanFrames) add(i, { id: `row:${i}`, kind: "row", y: detail.y });
  }
  const got = await extract(tools, file, stream, want);

  const items = (frames, markFrame) => frames.map((f) => ({ data: got.get(`tile:${f}`), label: [String(f)], mark: f === markFrame }));
  const files = [];
  const entries = [];
  const put = (name, c, entry) => {
    files.push([name, c]);
    entries.push({ id: name.replace(/\.png$/u, ""), status: "INFO", ...entry });
  };
  const span = (frames) => `${at(frames[0])} to ${at(frames[frames.length - 1])}`;

  put("overview.png", tileSheet(items(overview), { cols: SHEETS.overviewCols, tile }),
    { detail: `overview.png: ${overview.length} evenly spaced frames, ${span(overview)}, left to right, top to bottom.`, frames: overview });
  for (const s of strips) {
    put(`strip-${s.centre}.png`, tileSheet(items(s.frames, s.centre), { cols: SHEETS.stripCols, tile }),
      { detail: `strip-${s.centre}.png: frames ${s.frames[0]}-${s.frames[s.frames.length - 1]} (${span(s.frames)}), centre frame ${s.centre} at ${at(s.centre)} outlined.`, frames: s.frames });
  }
  for (let n = 0; n * SHEETS.wordsLinesPerSheet < words.length; n++) {
    const lines = words.slice(n * SHEETS.wordsLinesPerSheet, (n + 1) * SHEETS.wordsLinesPerSheet);
    const frames = lines.flatMap((l) => l.frames);
    const rows = lines.map((l, k) => `row ${k + 1} "${l.line}" visible ${timecode(l.from, fps)} to ${timecode(l.to, fps)}`);
    put(`words-${n + 1}.png`, tileSheet(items(frames), { cols: SHEETS.wordsPerLine, tile }),
      { detail: `words-${n + 1}.png: ${lines.length} line(s), five frames each (just before, first, middle, last, just after): ${rows.join("; ")}.`, frames });
  }
  if (detail) {
    for (const c of centres) {
      const crop = canvas(cropSize.w, cropSize.h);
      blit(crop, got.get(`crop:${c}`), cropSize.w, cropSize.h, 0, 0);
      put(`crop-${c}.png`, crop, { detail: `crop-${c}.png: ${cropSize.w}x${cropSize.h} native pixels around ${detail.x},${detail.y} of frame ${c} (${at(c)}).`, frames: [c] });
    }
    const scan = canvas(stream.width, scanFrames.length * SHEETS.scanRows);
    scanFrames.forEach((f, k) => { for (let r = 0; r < SHEETS.scanRows; r++) blit(scan, got.get(`row:${f}`), stream.width, 1, 0, k * SHEETS.scanRows + r); });
    put(`scanline-${detail.y}.png`, scan, { detail: `scanline-${detail.y}.png: row y=${detail.y} of ${scanFrames.length} frames (${span(scanFrames)}), top to bottom, each ${SHEETS.scanRows} px high.`, frames: scanFrames });
  }

  createOutput(dir);
  for (const [name, c] of files) writePng(join(dir, name), c);
  const facts = `${stream.width}x${stream.height}, ${fps.toFixed(3)} fps, ${count} frames`;
  return { code: EXIT.DONE, dir, files: writeReport(dir, { command: "sheets", input: file, facts, entries }) };
}
