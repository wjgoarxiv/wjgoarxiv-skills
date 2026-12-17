// `listen <a> <b> [...up to 8] [--picture <film>] [--out <dir>]`: level-matched copies and a blind listening page.
import { spawnSync } from "node:child_process";
import { realpathSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { LISTEN, chooseTarget, gainsFor, measureLoudness } from "./loudness.mjs";
import { fillTemplate, loadTemplate } from "./page.mjs";
import { writeReport } from "./report.mjs";
import { EXIT, ExitError, createOutput, planOutput, requireTools, resolveInput } from "./session.mjs";

export const listenOptions = { picture: { type: "string" }, out: { type: "string" } };

export const MONO = Object.freeze({
  lowHz: 280, highHz: 6400, // the small-speaker band
  blockSec: 0.1,
  quietShare: 0.001, // blocks below 0.1 % of the loudest block's power are ignored
  floorDb: -60,
  rate: 48000,
});

/**
 * Worst 100 ms mono loss. `ref` is the matched audio (interleaved, `channels` of them), `small` its small-speaker mono
 * copy, both at `rate`. Per block: 10 log10(small power / mean channel power of ref); blocks whose reference power is
 * under 0.1 % of the loudest block's are ignored. Returns { db, at } for the most negative block (db floored at -60).
 */
export function monoLossDb(ref, small, rate, channels = 2) {
  const frames = Math.floor(ref.length / channels);
  const len = Math.round(rate * MONO.blockSec);
  const blocks = Math.min(Math.floor(frames / len), Math.floor(small.length / len));
  const pref = new Float64Array(blocks);
  const psmall = new Float64Array(blocks);
  for (let b = 0; b < blocks; b++) {
    let r = 0;
    for (let i = b * len * channels; i < (b + 1) * len * channels; i++) r += ref[i] * ref[i];
    let s = 0;
    for (let i = b * len; i < (b + 1) * len; i++) s += small[i] * small[i];
    pref[b] = r / (len * channels);
    psmall[b] = s / len;
  }
  const loudest = Math.max(0, ...pref);
  let worst = { db: 0, at: 0 };
  let seen = false;
  for (let b = 0; b < blocks; b++) {
    if (pref[b] <= 0 || pref[b] < MONO.quietShare * loudest) continue;
    const db = Math.max(MONO.floorDb, 10 * Math.log10(Math.max(psmall[b], 1e-12) / pref[b]));
    if (!seen || db < worst.db) { worst = { db, at: (b * len) / rate }; seen = true; }
  }
  return worst;
}

// mm:ss.cc (hundredths of a second): an audio time has no frames.
const clock = (t) => `${String(Math.floor(t / 60)).padStart(2, "0")}:${(t % 60).toFixed(2).padStart(5, "0")}`;

const usage = (message) => new ExitError(EXIT.USAGE, message);

function ffmpegOk(tools, args, what) {
  const r = spawnSync(tools.ffmpeg, ["-v", "error", "-nostdin", "-y", ...args], { encoding: "utf8" });
  if (r.status !== 0) throw new ExitError(EXIT.NO_INPUT, `ffmpeg could not write the ${what}: ${(r.stderr || "").trim().split("\n")[0]}`);
}

function rawFloats(tools, file, channels) {
  const r = spawnSync(tools.ffmpeg, ["-v", "error", "-nostdin", "-i", file, "-f", "f32le", "-ac", String(channels), "-ar", String(MONO.rate), "-"], { maxBuffer: 1 << 30 });
  if (r.status !== 0) throw new ExitError(EXIT.NO_INPUT, `ffmpeg could not read back ${file}`);
  const buf = r.stdout;
  return new Float32Array(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length - (buf.length % 4)));
}

function durationOf(tools, file) {
  const r = spawnSync(tools.ffprobe, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
  const d = Number(r.stdout.trim());
  if (r.status !== 0 || !Number.isFinite(d)) throw new ExitError(EXIT.NO_INPUT, `ffprobe could not read the length of ${file}`);
  return d;
}

const urlPath = (from, to) => relative(from, to).split(sep).map(encodeURIComponent).join("/");

export async function listen({ positionals, values }) {
  if (positionals.length < 2) throw usage("listen wants at least two inputs: listen <a> <b> [...up to 8]");
  if (positionals.length > LISTEN.maxInputs) throw usage(`listen takes up to ${LISTEN.maxInputs} inputs, got ${positionals.length}`);
  const files = positionals.map(resolveInput);
  const picture = values.picture ? resolveInput(values.picture) : null;
  const dir = planOutput(files[0], values.out);
  if (!values.out) {
    for (const f of files) if (realpathSync(dirname(dir)) === realpathSync(dirname(f))) throw usage("the working directory is an input's folder; pass --out <dir>");
  }
  const tools = requireTools();

  const lengths = files.map((f) => durationOf(tools, f));
  if (Math.max(...lengths) - Math.min(...lengths) > LISTEN.lengthTolerance) {
    throw new ExitError(EXIT.NO_INPUT, `the inputs are of different length (${files.map((f, i) => `${basename(f)} ${lengths[i].toFixed(2)} s`).join(", ")}); a level-matched switch needs equal lengths`);
  }
  const measures = files.map((f) => {
    const m = measureLoudness(tools, f);
    if (!m || !Number.isFinite(m.lufs) || !Number.isFinite(m.peak)) throw new ExitError(EXIT.NO_INPUT, `${basename(f)} has no audio, or it is silent, so it cannot be level matched`);
    return m;
  });
  const target = chooseTarget(measures, { ceiling: LISTEN.ceiling });
  const gains = gainsFor(measures, target);

  createOutput(dir);
  try {
    const small = `aformat=channel_layouts=stereo,pan=mono|c0=0.5*c0+0.5*c1,highpass=f=${MONO.lowHz},lowpass=f=${MONO.highHz}`;
    const inputs = files.map((f, k) => {
      const gain = `volume=${gains[k].toFixed(4)}dB`;
      const matched = `matched-${k + 1}.wav`;
      const mono = `small-${k + 1}.wav`;
      ffmpegOk(tools, ["-i", f, "-map", "0:a:0", "-vn", "-af", gain, "-c:a", "pcm_s16le", join(dir, matched)], "level-matched copy");
      ffmpegOk(tools, ["-i", f, "-map", "0:a:0", "-vn", "-af", `${gain},${small}`, "-c:a", "pcm_s16le", join(dir, mono)], "small-speaker copy");
      const loss = monoLossDb(rawFloats(tools, join(dir, matched), 2), rawFloats(tools, join(dir, mono), 1), MONO.rate, 2);
      return {
        n: k + 1, name: basename(f), matched, small: mono,
        lufs: measures[k].lufs, peak: measures[k].peak, gainDb: gains[k], matchedPeak: measures[k].peak + gains[k],
        monoLossDb: loss.db, monoLossAt: loss.at,
      };
    });
    const data = { target, duration: lengths[0], picture: picture ? urlPath(dir, picture) : null, floorDb: MONO.floorDb, band: [MONO.lowHz, MONO.highHz], inputs };
    writeFileSync(join(dir, "listen.html"), fillTemplate(loadTemplate("listen.html"), data));

    const entries = [{ id: "target", status: "INFO", detail: `common target ${target.toFixed(1)} LUFS${target < LISTEN.target ? ` (lower than ${LISTEN.target}: an input would peak above -1 dBTP)` : ""}; copies are 16-bit WAV, gains are plain volume changes.` }];
    for (const i of inputs) {
      entries.push({ id: `input-${i.n}`, status: "INFO", detail: `${i.name}: ${i.lufs.toFixed(1)} LUFS, true peak ${i.peak.toFixed(1)} dBTP; gain ${i.gainDb >= 0 ? "+" : ""}${i.gainDb.toFixed(1)} dB gives ${target.toFixed(1)} LUFS, peak ${i.matchedPeak.toFixed(1)} dBTP; worst 100 ms mono loss ${(Math.abs(i.monoLossDb) < 0.05 ? 0 : i.monoLossDb).toFixed(1)} dB at ${clock(i.monoLossAt)}.` });
    }
    entries.push({ id: "listen.html", status: "INFO", detail: `listen.html: switch among ${inputs.length} inputs at the same time${picture ? " over the picture" : ""}, loop a window, names hidden until Reveal. Open it from this folder.` });
    return { code: EXIT.DONE, dir, files: writeReport(dir, { command: "listen", input: files.join(", "), facts: `${inputs.length} inputs, ${lengths[0].toFixed(2)} s`, entries }) };
  } catch (err) {
    rmSync(dir, { recursive: true, force: true }); // the folder was created by this run
    throw err;
  }
}
