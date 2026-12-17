// `pair <a> <b> --at <ta> <tb> [--before 0.45] [--after 0.75] [--out <dir>]`: two clips on one clock.
import { writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { decodeFrames } from "./decode.mjs";
import { frameAtTime, loadTimeline } from "./frames.mjs";
import { fillTemplate, loadTemplate } from "./page.mjs";
import { probeStream } from "./probe.mjs";
import { timecode, writeReport } from "./report.mjs";
import { EXIT, ExitError, createOutput, planOutput, requireTools, resolveInput } from "./session.mjs";
import { blit, canvas, drawText, fitTile, outline, resizeBox, writePng } from "./sheet.mjs";

export const PAIR = Object.freeze({
  before: 0.45,
  after: 0.75,
  maxWindow: 6, // seconds
  maxSteps: 720,
  mergeSec: 1e-4, // packet times closer than this are one step
  threshold: 22, // a pixel changed: any channel moved by at least this many code values
  tilePx: 6, // the change grid
  workMax: [640, 360], // the picture is analysed no larger than this (portrait: transposed)
  cellMax: [192, 108], // a step's tile in the sheets
  perSheet: 8,
});

export const pairOptions = {
  at: { type: "string" },
  before: { type: "string" },
  after: { type: "string" },
  out: { type: "string" },
};

const usage = (message) => new ExitError(EXIT.USAGE, message);

/** Packet times of both clips, aligned so ta in A and tb in B are time zero, inside [-before, after]: ascending, merged. */
export function unionSteps(timesA, ta, timesB, tb, before, after) {
  const eps = 1e-6;
  const inside = (t) => t >= -before - eps && t <= after + eps;
  const all = [...timesA.map((t) => t - ta), ...timesB.map((t) => t - tb)].filter(inside).sort((x, y) => x - y);
  return all.filter((t, i) => i === 0 || t - all[i - 1] > PAIR.mergeSec).map((t) => (Math.abs(t) < 1e-9 ? 0 : t));
}

export function checkStepCount(steps) {
  if (steps.length > PAIR.maxSteps) throw usage(`the window holds ${steps.length} steps; the limit is ${PAIR.maxSteps}. Narrow --before and --after.`);
}

/**
 * Change between two RGB frames of w x h: the share of pixels where any channel moved by `threshold` or more, and the
 * 6 px tiles (a tile counts when it holds at least one such pixel). `mask` packs one bit per tile, row by row, low bit first.
 */
export function changeMask(a, b, w, h, { tile = PAIR.tilePx, threshold = PAIR.threshold } = {}) {
  const tw = Math.ceil(w / tile);
  const th = Math.ceil(h / tile);
  const mask = Buffer.alloc(Math.ceil((tw * th) / 8));
  let changed = 0;
  let changedTiles = 0;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const o = (py * w + px) * 3;
      if (Math.abs(a[o] - b[o]) >= threshold || Math.abs(a[o + 1] - b[o + 1]) >= threshold || Math.abs(a[o + 2] - b[o + 2]) >= threshold) {
        changed += 1;
        const t = Math.floor(py / tile) * tw + Math.floor(px / tile);
        if (!(mask[t >> 3] & (1 << (t & 7)))) { mask[t >> 3] |= 1 << (t & 7); changedTiles += 1; }
      }
    }
  }
  return { share: changed / (w * h), changedTiles, tiles: tw * th, tw, th, mask };
}

const frameAt = (times, t) => frameAtTime(times, t + PAIR.mergeSec / 2);

/**
 * One streamed decode of a clip at working size. For each distinct frame in `frames` (ascending): its change against
 * the previous distinct frame of the list (the first against the frame before it), its mask and its sheet tile.
 */
async function analyzeClip(tools, file, stream, frames, work, tile) {
  const wanted = [...new Set(frames)].sort((x, y) => x - y);
  const need = new Set(wanted);
  if (wanted[0] > 0) need.add(wanted[0] - 1);
  const last = wanted[wanted.length - 1];
  const results = new Map();
  let prev = null;
  let i = 0;
  let seen = 0;
  for await (const frame of decodeFrames(tools, file, { width: work.w, height: work.h, pixFmt: "rgb24" })) {
    seen = i + 1;
    if (need.has(i)) {
      const cur = Buffer.from(frame);
      if (!(wanted[0] > 0 && i === wanted[0] - 1)) {
        const m = prev ? changeMask(prev, cur, work.w, work.h)
          : { share: 0, changedTiles: 0, tiles: Math.ceil(work.w / PAIR.tilePx) * Math.ceil(work.h / PAIR.tilePx), tw: Math.ceil(work.w / PAIR.tilePx), th: Math.ceil(work.h / PAIR.tilePx), mask: Buffer.alloc(0) };
        results.set(i, { ...m, tileData: resizeBox(cur, work.w, work.h, tile.w, tile.h) });
      }
      prev = cur;
    }
    if (i >= last) break;
    i += 1;
  }
  if (seen <= last) throw new ExitError(EXIT.NO_INPUT, `${basename(file)}: the decoder stopped after ${seen} frames; frame ${last} could not be read`);
  return results;
}

function parseTimes(values, positionals) {
  let texts = [];
  if (values.at !== undefined) texts = values.at.includes(",") ? values.at.split(",") : [values.at, ...positionals.slice(2)];
  if (texts.length !== 2) throw usage("pair wants --at <ta> <tb>: the time in A and the time in B that become time zero");
  const t = texts.map(Number);
  if (!t.every((v) => Number.isFinite(v) && v >= 0)) throw usage(`--at wants two times in seconds, got ${texts.join(" ")}`);
  return t;
}

function parseSeconds(text, fallback, flag) {
  if (text === undefined) return fallback;
  const v = Number(text);
  if (!Number.isFinite(v) || v < 0) throw usage(`${flag} wants seconds, 0 or more`);
  return v;
}

export async function pair({ positionals, values }) {
  if (positionals.length < 2) throw usage("pair wants two files: pair <a> <b> --at <ta> <tb>");
  const [ta, tb] = parseTimes(values, positionals);
  const before = parseSeconds(values.before, PAIR.before, "--before");
  const after = parseSeconds(values.after, PAIR.after, "--after");
  if (before + after > PAIR.maxWindow) throw usage(`the window is ${(before + after).toFixed(2)} s; the limit is ${PAIR.maxWindow} s`);
  const fileA = resolveInput(positionals[0]);
  const fileB = resolveInput(positionals[1]);
  const dir = planOutput([fileA, fileB], values.out);
  const tools = requireTools();
  const clips = [fileA, fileB].map((file) => {
    const stream = probeStream(tools, file);
    return { file, stream, tl: loadTimeline(tools, file, stream) };
  });
  const [A, B] = clips;
  for (const [c, t, name] of [[A, ta, "A"], [B, tb, "B"]]) {
    if (t >= c.tl.duration) throw new ExitError(EXIT.NO_INPUT, `--at ${t} is past the end of clip ${name} (${c.tl.duration.toFixed(3)} s)`);
  }
  const steps = unionSteps(A.tl.times, ta, B.tl.times, tb, before, after);
  if (!steps.length) throw new ExitError(EXIT.NO_INPUT, "no frame of either clip falls inside the window");
  checkStepCount(steps);

  const at = [ta, tb];
  const shown = clips.map((c, k) => steps.map((t) => frameAt(c.tl.times, at[k] + t)));
  const work = clips.map((c) => {
    const [w, h] = c.stream.width >= c.stream.height ? PAIR.workMax : [PAIR.workMax[1], PAIR.workMax[0]];
    const f = fitTile(c.stream.width, c.stream.height, [w, h]);
    return f;
  });
  const tiles = clips.map((c) => fitTile(c.stream.width, c.stream.height, c.stream.width >= c.stream.height ? PAIR.cellMax : [PAIR.cellMax[1], PAIR.cellMax[0]]));
  const cell = { w: Math.max(tiles[0].w, tiles[1].w), h: Math.max(tiles[0].h, tiles[1].h) };
  const analysis = [];
  for (let k = 0; k < 2; k++) analysis.push(await analyzeClip(tools, clips[k].file, clips[k].stream, shown[k], work[k], tiles[k]));

  const rec = steps.map((t, i) => {
    const side = (k) => {
      const f = shown[k][i];
      const hold = i > 0 && f === shown[k][i - 1];
      const r = analysis[k].get(f);
      return {
        frame: f, time: clips[k].tl.times[f], hold,
        share: hold ? 0 : r.share, changedTiles: hold ? 0 : r.changedTiles, tiles: r.tiles,
        _mask: hold || !r.changedTiles ? "" : r.mask.toString("base64"),
      };
    };
    return { i, t, sheet: Math.floor(i / PAIR.perSheet) + 1, col: i % PAIR.perSheet, a: side(0), b: side(1) };
  });

  // paired sheets: A in the top row, B below, a held frame outlined
  const sheets = [];
  for (let n = 0; n * PAIR.perSheet < rec.length; n++) {
    const part = rec.slice(n * PAIR.perSheet, (n + 1) * PAIR.perSheet);
    const c = canvas(PAIR.perSheet * cell.w, 2 * cell.h);
    part.forEach((s, col) => {
      [s.a, s.b].forEach((side, k) => {
        const ox = col * cell.w + ((cell.w - tiles[k].w) >> 1);
        const oy = k * cell.h + ((cell.h - tiles[k].h) >> 1);
        blit(c, analysis[k].get(side.frame).tileData, tiles[k].w, tiles[k].h, ox, oy);
        drawText(c, ox + 2, oy + 2, String(side.frame));
        if (side.hold) outline(c, ox, oy, tiles[k].w, tiles[k].h);
      });
    });
    sheets.push([`pair-${n + 1}.png`, c]);
  }

  const names = clips.map((c) => basename(c.file));
  const strip = (side) => { const { _mask, ...rest } = side; return rest; };
  const geometry = clips.map((c, k) => ({
    name: names[k], at: at[k], tw: Math.ceil(work[k].w / PAIR.tilePx), th: Math.ceil(work[k].h / PAIR.tilePx),
    tile: { w: tiles[k].w, h: tiles[k].h, ox: (cell.w - tiles[k].w) >> 1, oy: (cell.h - tiles[k].h) >> 1 },
  }));
  const sheetInfo = { cellW: cell.w, cellH: cell.h, perSheet: PAIR.perSheet, files: sheets.map(([name]) => name) };
  const holds = (k) => rec.filter((s) => s[k].hold).length;
  const json = {
    a: names[0], b: names[1], at, before, after, sheet: sheetInfo,
    method: { threshold: PAIR.threshold, tilePx: PAIR.tilePx, analysisMax: PAIR.workMax, note: "share is the fraction of pixels where any channel moved by the threshold or more since the frame the clip showed at the previous step (0 on a hold; the first step compares with the frame before it); tiles counts the 6 px tiles holding such a pixel" },
    steps: rec.map((s) => ({ i: s.i, t: s.t, sheet: s.sheet, col: s.col, a: strip(s.a), b: strip(s.b) })),
  };
  const pageData = { clips: geometry, sheet: sheetInfo, threshold: PAIR.threshold, steps: rec.map((s) => ({ t: s.t, sheet: s.sheet, col: s.col, a: { ...strip(s.a), mask: s.a._mask }, b: { ...strip(s.b), mask: s.b._mask } })) };

  createOutput(dir);
  for (const [name, c] of sheets) writePng(join(dir, name), c);
  writeFileSync(join(dir, "pair.json"), `${JSON.stringify(json, null, 2)}\n`);
  writeFileSync(join(dir, "pair.html"), fillTemplate(loadTemplate("pair.html"), pageData));

  const fpsOf = clips.map((c) => c.tl.fps);
  const tcAt = (t) => (t < 0 ? "-" : "+") + timecode(Math.abs(t), Math.max(...fpsOf));
  const entries = [
    { id: "pair", status: "INFO", detail: `${rec.length} steps from the union of both clips' packet times, ${tcAt(rec[0].t)} to ${tcAt(rec[rec.length - 1].t)} around time zero (A ${ta} s, B ${tb} s); ${sheets.length} paired sheet(s), A on top, a held frame outlined. pair.html graphs change inside and outside a box dragged over a frame.` },
    ...["a", "b"].map((k, n) => ({
      id: `pair-${k}`, status: "INFO",
      detail: `${names[n]} (${fpsOf[n].toFixed(3)} fps): shows ${new Set(shown[n]).size} distinct frames over ${rec.length} steps, holds on ${holds(k)}.`,
      frames: [...new Set(shown[n])],
    })),
  ];
  return { code: EXIT.DONE, dir, files: writeReport(dir, { command: "pair", input: `${fileA}, ${fileB}`, facts: `window -${before} s to +${after} s, ${rec.length} steps`, entries }) };
}
