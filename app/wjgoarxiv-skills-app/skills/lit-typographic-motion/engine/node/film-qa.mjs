// Checks on the encoded film itself, the file a viewer gets, in one ffmpeg decode. The frame rules judge
// the frames before encoding and the sound audit the muxed samples; these read what the encoder and the mux
// produced: cuts the storyboard did not plan, a picture that stops moving, black runs, the true (inter-sample)
// peak, one moment far louder than the rest, and a DC offset or NaN samples. They report (PASS or WARN) and
// never fail the gate: a WARN is something to look at in the next look round. FILM-PACE names the slackest windows
// of the cut, FILM-STREAM reads the muxed film's stream facts back, SOUND-INTEGRATED its loudness and tail.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { decodeWav } from "./sound.mjs";

export const FILM_QA = Object.freeze({
  cutScore: 10,
  freezeSec: 3,
  freezeNoiseDb: -60,
  blackSec: 0.25,
  blackPixel: 0.1,
  truePeakDbtp: -1,
  shortTermOverLu: 8,
  dcOffset: 0.01,
  grainMinBitsPerPixel: 0.1, // film grain: video bits per pixel per frame under this, the encoder is smoothing it away
  grainMaxKbps: 40000, // film grain: video bitrate over this, the file is heavy (over 300 MB a minute) and a platform re-encode will smooth the grain
  grainMinCodeValues: 1, // film grain: its sd in 8-bit code values (about 44 x the grain amount) under this, rounding eats it
  // FILM-PACE: a 192 px proxy at 10 samples a second, each sample against the one lagSec earlier; a pixel changed when its
  // largest channel differs by more than pixelDelta code values. A run is slack while the whole-frame share stays under
  // wholePct and the centre half's (the middle half of each axis) under centrePct, for minRunSec, bridging bridgeSamples.
  pace: Object.freeze({ proxyWidth: 192, rate: 10, lagSec: 0.2, pixelDelta: 16, wholePct: 3.5, centrePct: 8.5, minRunSec: 0.9, bridgeSamples: 1, windowSec: 1.4, windows: 3, tailSec: 1.2 }),
  // FILM-STREAM: what the muxed film must hold (the frame count is exact, the rate within fpsTolerance).
  stream: Object.freeze({ sampleRate: 48000, channels: 2, frameSlack: 0, fpsTolerance: 0.01, startFrames: 0.5, lengthMinSec: 0.08 }),
  // SOUND-INTEGRATED: the score's master target, the last tailMs of the film, and the level that means no sound at all.
  loudness: Object.freeze({ targetLufs: -16, toleranceLu: 1.5, tailMs: 50, tailPeakDb: -40, missingLufs: -45 }),
  // SOUND-SYNC: each event's sound is taken from the events stem, preMs before to postMs after its planned time, and
  // searched for in the film's audio within radiusMs of that time by normalised cross-correlation (on audio averaged
  // down by `decimate`). A peak under minScore is weak; one within clearGap of the next peak (further than exclusionMs
  // away), or on the edge of the search, is ambiguous. A match more than a frame off warns.
  sync: Object.freeze({ preMs: 60, postMs: 200, radiusMs: 85, minScore: 0.3, clearGap: 0.05, exclusionMs: 1.5, decimate: 4 }),
});

const num = (re, text) => [...text.matchAll(re)].map((m) => Number(m[1]));
const secs = (list) => list.slice(0, 5).map((t) => `${t.toFixed(2)} s`).join(", ") + (list.length > 5 ? `, +${list.length - 5} more` : "");

/** Parse the decode log into measurements (exported for tests). */
export function parseFilmLog(log, { durationSec }) {
  const cuts = num(/lavfi\.scd\.time: ([\d.]+)/gu, log);
  const starts = num(/freeze_start: ([\d.]+)/gu, log);
  const ends = num(/freeze_end: ([\d.]+)/gu, log);
  const freezes = starts.map((s, i) => ({ start: s, end: ends[i] ?? durationSec }));
  const blacks = [...log.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/gu)].map((m) => ({ start: Number(m[1]), end: Number(m[2]) }));
  const summary = log.slice(log.lastIndexOf("Summary:"));
  const integrated = num(/I:\s+(-?[\d.]+) LUFS/gu, summary)[0];
  const truePeak = num(/True peak:\s+Peak:\s+(-?[\d.inf]+) dBFS/gu, summary)[0];
  const shortTerm = [...log.matchAll(/t: ([\d.]+)\s+TARGET:.*?S:\s*(-?[\d.]+)/gu)].map((m) => ({ t: Number(m[1]), s: Number(m[2]) }));
  const dc = num(/DC offset: (-?[\d.e+-]+)/gu, log).at(-1);
  const nan = num(/Number of NaNs: ([\d.]+)/gu, log).at(-1);
  const stream = log.match(/Video: [^\n]*?, (yuv\S+?)[,(][^\n]*?, (\d+)x(\d+)[^\n]*?, (\d+) kb\/s/u);
  const video = stream ? { pixFmt: stream[1], width: Number(stream[2]), height: Number(stream[3]), kbps: Number(stream[4]) } : null;
  return { cuts, freezes, blacks, integrated, truePeak, shortTerm, dc, nan, video };
}

/**
 * The film post kit's grain against the encode: the master is 8-bit 4:2:0, so grain finer than about one code
 * value rounds away, and a video stream with too few bits per pixel is smoothed by the encoder (banding in the
 * gradients, a plastic look). The grain's sd in code values is about 44 x its amount in the mid tones. Grain is
 * also the costliest thing an encoder holds: past FILM_QA.grainMaxKbps the file is heavy.
 */
function grainRule(video, grain, fps) {
  const sd = grain * 44;
  if (!video) return { id: "FILM-GRAIN", status: "WARN", detail: "the encoded film's bitrate was not readable, so the grain's survival is unchecked" };
  const bpp = (video.kbps * 1000) / (video.width * video.height * fps);
  const thin = bpp < FILM_QA.grainMinBitsPerPixel;
  const fine = sd < FILM_QA.grainMinCodeValues;
  const facts = `grain ${grain} is about ${sd.toFixed(1)} code values; ${video.pixFmt}, ${(video.kbps / 1000).toFixed(1)} Mb/s is ${bpp.toFixed(3)} bits per pixel per frame`;
  const heavy = video.kbps > FILM_QA.grainMaxKbps;
  const status = thin || fine || heavy ? "WARN" : "PASS";
  const fix = thin ? "; the encoder is spending too few bits to hold grain (look for banding in the gradients)"
    : fine ? "; that is under one 8-bit code value, so the grain rounds away (raise it to 0.03 or more)"
      : heavy ? `; that is about ${Math.round((video.kbps * 60) / 8000)} MB a minute (a lower grain keeps the file small)` : "";
  return { id: "FILM-GRAIN", status, detail: `${facts}${fix}` };
}

const sampleTime = (t) => `${t.toFixed(2)} s`;

/**
 * Where the cut is slack. `samples` are { t, whole, centre }: the percentage of pixels that changed between the proxy
 * frame at t and the one FILM_QA.pace.lagSec earlier, over the whole frame and over the centre half. Returns the slack
 * runs (start = where the compared span begins), the quietest windows and the busiest one. Samples after
 * `tailStartSec` (the end card, or the last 1.2 s) are ignored.
 */
export function paceAnalysis(samples, { tailStartSec = Infinity } = {}) {
  const P = FILM_QA.pace;
  const body = samples.filter((s) => s.t <= tailStartSec + 1e-9);
  const quiet = body.map((s) => s.whole < P.wholePct && s.centre < P.centrePct);
  const bridged = quiet.map((q, i) => q || (P.bridgeSamples === 1 && i > 0 && i < quiet.length - 1 && quiet[i - 1] && quiet[i + 1]));
  const runs = [];
  for (let i = 0; i < bridged.length;) {
    if (!bridged[i]) { i += 1; continue; }
    let j = i;
    while (j + 1 < bridged.length && bridged[j + 1]) j += 1;
    const start = body[i].t - P.lagSec;
    const end = body[j].t;
    if (end - start >= P.minRunSec - 1e-9) runs.push({ start, end });
    i = j + 1;
  }
  const size = Math.round(P.windowSec * P.rate);
  const all = [];
  for (let i = 0; i + size <= body.length; i += 1) {
    const mean = body.slice(i, i + size).reduce((a, s) => a + s.whole, 0) / size;
    all.push({ start: body[i].t - P.lagSec, mean });
  }
  const quietest = [];
  for (const w of [...all].sort((a, b) => a.mean - b.mean || a.start - b.start)) {
    if (quietest.length < P.windows && quietest.every((q) => Math.abs(q.start - w.start) >= P.windowSec)) quietest.push(w);
  }
  const busiest = all.reduce((a, w) => (!a || w.mean > a.mean ? w : a), null);
  return { runs, quietest, busiest };
}

/** FILM-PACE from decoded samples (exported for tests). WARN when a slack run of FILM_QA.pace.minRunSec or more exists. */
export function paceRules(samples, opts = {}) {
  const P = FILM_QA.pace;
  if (!samples) return { id: "FILM-PACE", status: "WARN", detail: "the encoded film could not be decoded for its pace check" };
  const { runs, quietest, busiest } = paceAnalysis(samples, opts);
  if (!busiest) return { id: "FILM-PACE", status: "PASS", detail: `the cut is under ${P.windowSec} s of readable body, too short to rank windows` };
  const rank = `quietest ${P.windowSec} s windows from ${quietest.map((w) => `${sampleTime(w.start)} (${w.mean.toFixed(1)} % changed)`).join(", ")}; busiest from ${sampleTime(busiest.start)} (${busiest.mean.toFixed(1)} %)`;
  if (!runs.length) return { id: "FILM-PACE", status: "PASS", detail: `no slack run of ${P.minRunSec} s or more; ${rank}` };
  const first = runs.slice(0, 5).map((r) => `${sampleTime(r.start)} (${(r.end - r.start).toFixed(1)} s)`).join(", ") + (runs.length > 5 ? `, +${runs.length - 5} more` : "");
  return { id: "FILM-PACE", status: "WARN", detail: `${runs.length} slack run(s) of ${P.minRunSec} s or more from ${first}, where almost nothing changes (under ${P.wholePct} % of the frame, ${P.centrePct} % of its centre); give them a job or tighten the cut; ${rank}` };
}

/** Decode the film to the pace proxy and return its samples, or null when the decode fails. The proxy is rgb24, 192 px wide. */
export function decodePaceSamples({ ffmpeg, film }) {
  const P = FILM_QA.pace;
  const info = spawnSync(ffmpeg, ["-hide_banner", "-i", film], { encoding: "utf8" });
  const dims = (info.stderr ?? "").match(/Video: [^\n]*?, (\d{2,5})x(\d{2,5})/u);
  if (!ffmpeg || !dims) return null;
  const w = P.proxyWidth;
  const h = Math.max(4, Math.round((w * Number(dims[2])) / Number(dims[1])));
  const r = spawnSync(ffmpeg, ["-v", "error", "-i", film, "-an", "-vf", `fps=${P.rate},scale=${w}:${h}:flags=area`, "-pix_fmt", "rgb24", "-f", "rawvideo", "-"], { maxBuffer: 1024 * 1024 * 1024 });
  if (r.status !== 0 || !r.stdout?.length) return null;
  const buf = r.stdout;
  const size = w * h * 3;
  const frames = Math.floor(buf.length / size);
  const lag = Math.round(P.lagSec * P.rate);
  const x0 = Math.floor(w / 4), x1 = Math.floor((3 * w) / 4), y0 = Math.floor(h / 4), y1 = Math.floor((3 * h) / 4);
  const samples = [];
  for (let f = lag; f < frames; f += 1) {
    const a = f * size, b = (f - lag) * size;
    let whole = 0, centre = 0, centreTotal = 0;
    for (let y = 0; y < h; y += 1) {
      const inY = y >= y0 && y < y1;
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 3;
        const channelGap = (k) => Math.abs(buf[a + i + k] - buf[b + i + k]);
        const moved = Math.max(channelGap(0), channelGap(1), channelGap(2)) > P.pixelDelta;
        if (moved) whole += 1;
        if (inY && x >= x0 && x < x1) { centreTotal += 1; if (moved) centre += 1; }
      }
    }
    samples.push({ t: f / P.rate, whole: (100 * whole) / (w * h), centre: (100 * centre) / centreTotal });
  }
  return samples;
}

const fraction = (text) => {
  const [n, d] = String(text ?? "").split("/").map(Number);
  return Number.isFinite(n) && Number.isFinite(d) && d !== 0 ? n / d : Number.isFinite(n) ? n : NaN;
};
const secOf = (v) => (v === undefined || v === null || v === "N/A" || !Number.isFinite(Number(v)) ? null : Number(v));

/** Turn ffprobe's json (`-show_entries stream=...`) into stream facts, or null when it holds no video stream (exported for tests). */
export function parseStreamProbe(json) {
  const streams = json?.streams ?? [];
  const firstOf = (type) => streams.find((st) => st.codec_type === type);
  const v = firstOf("video");
  if (!v) return null;
  const a = firstOf("audio");
  return {
    frames: Number(v.nb_read_packets),
    fps: fraction(v.avg_frame_rate),
    video: { start: secOf(v.start_time), duration: secOf(v.duration) },
    audio: a ? { sampleRate: Number(a.sample_rate), channels: Number(a.channels), start: secOf(a.start_time), duration: secOf(a.duration) } : null,
  };
}

/** Read the muxed film back with ffprobe; null when it cannot be read. */
export function probeStreamFacts({ ffprobe, film }) {
  if (!ffprobe) return null;
  const r = spawnSync(ffprobe, ["-v", "error", "-count_packets", "-show_entries", "stream=codec_type,nb_read_packets,avg_frame_rate,start_time,duration,sample_rate,channels", "-of", "json", film], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  if (r.status !== 0) return null;
  try { return parseStreamProbe(JSON.parse(r.stdout)); } catch { return null; }
}

/** The peak, in dBFS, of the last FILM_QA.loudness.tailMs of the film's audio (-Infinity for digital silence); null when unreadable. */
export function probeTailPeak({ ffmpeg, film, endSec }) {
  const L = FILM_QA.loudness;
  const from = Math.max(0, endSec - L.tailMs / 1000);
  const r = spawnSync(ffmpeg, ["-hide_banner", "-nostats", "-i", film, "-vn", "-af", `atrim=start=${from.toFixed(4)},astats=measure_overall=Peak_level:measure_perchannel=none`, "-f", "null", "-"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const m = ffmpeg && r.status === 0 ? [...r.stderr.matchAll(/Peak level dB: (-?[\d.]+|-?inf)/gu)].at(-1) : null;
  return m ? (/inf/u.test(m[1]) ? -Infinity : Number(m[1])) : null;
}

/** FILM-STREAM from the facts probeStreamFacts reads (exported through filmQaRules). */
function streamRule(f, { fps, durationSec, hasAudio }) {
  const S = FILM_QA.stream;
  if (!f) return { id: "FILM-STREAM", status: "WARN", detail: "the muxed film's streams could not be read back with ffprobe" };
  const bad = [];
  const expected = Math.round(durationSec * fps);
  if (!Number.isFinite(f.frames) || Math.abs(f.frames - expected) > S.frameSlack) bad.push(`${Number.isFinite(f.frames) ? f.frames : "an unknown number of"} frames, expected ${expected}`);
  if (!Number.isFinite(f.fps) || Math.abs(f.fps - fps) > S.fpsTolerance) bad.push(`average frame rate ${Number.isFinite(f.fps) ? f.fps.toFixed(3) : "unknown"} fps, expected ${fps}`);
  let offsetMs = null, lenMs = null;
  if (hasAudio) {
    const a = f.audio;
    if (!a) bad.push("no audio stream in the muxed film");
    else {
      if (a.sampleRate !== S.sampleRate) bad.push(`audio at ${a.sampleRate} Hz, expected ${S.sampleRate} Hz`);
      if (a.channels !== S.channels) bad.push(`audio has ${a.channels} channel(s), expected ${S.channels}`);
      if (a.start !== null && f.video.start !== null) {
        const off = a.start - f.video.start;
        offsetMs = Math.round(off * 1000);
        if (Math.abs(off) > (S.startFrames / fps) + 1e-9) bad.push(`audio starts ${Math.abs(offsetMs)} ms ${off > 0 ? "late" : "early"} against the picture (limit half a frame, ${(500 / fps).toFixed(1)} ms)`);
      }
      if (a.duration !== null && f.video.duration !== null) {
        const diff = a.duration - f.video.duration;
        lenMs = Math.round(diff * 1000);
        if (Math.abs(diff) > Math.max(S.lengthMinSec, 1 / fps) + 1e-9) bad.push(`audio runs ${a.duration.toFixed(3)} s against ${f.video.duration.toFixed(3)} s of picture (limit ${(Math.max(S.lengthMinSec, 1 / fps) * 1000).toFixed(0)} ms)`);
      }
    }
  }
  if (bad.length) return { id: "FILM-STREAM", status: "WARN", detail: bad.join("; ") };
  const audio = hasAudio ? `, ${S.sampleRate / 1000} kHz ${S.channels} channels, audio start offset ${offsetMs ?? "not read"} ms, length difference ${lenMs ?? "not read"} ms` : ", no sound planned";
  return { id: "FILM-STREAM", status: "PASS", detail: `${f.frames} frames at ${f.fps.toFixed(3)} fps${audio}` };
}

/** SOUND-INTEGRATED: the mix against the score's master target, the unfinished tail, and a film with no sound in it. */
function loudnessRule(m, soundMode) {
  const L = FILM_QA.loudness;
  const bad = [];
  const lufs = m.integrated;
  if (Number.isFinite(lufs) && lufs < L.missingLufs) bad.push(`sound missing: integrated loudness ${lufs.toFixed(1)} LUFS is under ${L.missingLufs} LUFS`);
  else if (Number.isFinite(lufs) && soundMode !== "supplied" && soundMode !== "authored" && Math.abs(lufs - L.targetLufs) > L.toleranceLu) bad.push(`integrated loudness ${lufs.toFixed(1)} LUFS is ${Math.abs(lufs - L.targetLufs).toFixed(1)} LU ${lufs > L.targetLufs ? "over" : "under"} the score's ${L.targetLufs} LUFS master (limit ±${L.toleranceLu} LU)`);
  const tail = m.tailPeakDb;
  if (Number.isFinite(tail) && tail > L.tailPeakDb) bad.push(`the last ${L.tailMs} ms peaks at ${tail.toFixed(1)} dBFS (limit ${L.tailPeakDb} dBFS), an unfinished tail`);
  if (bad.length) return { id: "SOUND-INTEGRATED", status: "WARN", detail: bad.join("; ") };
  const tailText = tail === undefined || tail === null ? "tail not measured" : `last ${L.tailMs} ms peak ${Number.isFinite(tail) ? `${tail.toFixed(1)} dBFS` : "silent"}`;
  return { id: "SOUND-INTEGRATED", status: "PASS", detail: `${Number.isFinite(lufs) ? `integrated ${lufs.toFixed(1)} LUFS (master ${L.targetLufs} ±${L.toleranceLu})` : "integrated loudness not measured"}; ${tailText} (limit ${L.tailPeakDb} dBFS)` };
}

/**
 * Find `reference` in `programme` by normalised cross-correlation. `programme` is the reference's span plus `radius`
 * samples either side, so a lag of 0 is on time and a positive lag is late. Returns { lag, offsetMs, score, next, label }:
 * `match` (score at least FILM_QA.sync.minScore and clear of the next peak), `weak`, or `ambiguous` (the peak sits on
 * the search edge, or a second peak is within FILM_QA.sync.clearGap of it).
 */
export function syncScore(reference, programme, radius, { sampleRate = 48000 } = {}) {
  const Y = FILM_QA.sync;
  const n = reference.length;
  const lags = 2 * radius + 1;
  let er = 0;
  for (let k = 0; k < n; k += 1) er += reference[k] * reference[k];
  const prefix = new Float64Array(programme.length + 1);
  for (let i = 0; i < programme.length; i += 1) prefix[i + 1] = prefix[i] + programme[i] * programme[i];
  const cc = new Float64Array(lags);
  for (let j = 0; j < lags; j += 1) {
    let dot = 0;
    for (let k = 0; k < n; k += 1) dot += reference[k] * (programme[j + k] ?? 0);
    const ep = prefix[Math.min(j + n, programme.length)] - prefix[Math.min(j, programme.length)];
    cc[j] = er > 0 && ep > 0 ? dot / Math.sqrt(er * ep) : 0;
  }
  let best = 0;
  for (let j = 1; j < lags; j += 1) if (cc[j] > cc[best]) best = j;
  const away = Math.max(1, Math.round((Y.exclusionMs * sampleRate) / 1000));
  let next = 0;
  for (let j = 1; j < lags - 1; j += 1) if (Math.abs(j - best) > away && cc[j] > cc[j - 1] && cc[j] >= cc[j + 1] && cc[j] > next) next = cc[j];
  const score = cc[best];
  const edge = best === 0 || best === lags - 1;
  const label = score < Y.minScore ? "weak" : edge || score - next < Y.clearGap ? "ambiguous" : "match";
  const lag = best - radius;
  return { lag, offsetMs: (lag * 1000) / sampleRate, score, next, label };
}

const averageDown = (x, by) => {
  const out = new Float32Array(Math.floor(x.length / by));
  for (let i = 0; i < out.length; i += 1) {
    let sum = 0;
    for (let k = 0; k < by; k += 1) sum += x[i * by + k];
    out[i] = sum / by;
  }
  return out;
};

/** The film's audio as mono float samples at `sampleRate`, or null when it cannot be decoded. */
function decodeFilmAudio({ ffmpeg, film, sampleRate }) {
  const r = spawnSync(ffmpeg, ["-v", "error", "-i", film, "-vn", "-ac", "1", "-ar", String(sampleRate), "-f", "f32le", "-"], { maxBuffer: 1024 * 1024 * 1024 });
  if (!ffmpeg || r.status !== 0 || r.stdout.length < 4) return null;
  const b = r.stdout;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length - (b.length % 4)));
}

/**
 * Measure each `event` cue of `sound-cues.json` against the film's audio: the event's sound comes from the events stem.
 * Returns [{ index, t, sound, offsetMs, score, label }] (index is the cue's place in the file), [] when the file has no
 * event cue, and null when the stem, the cue file or the film's audio cannot be read.
 */
export function measureSync({ ffmpeg, film, cuesFile, eventsStem }) {
  const Y = FILM_QA.sync;
  let cues;
  let stem;
  try {
    cues = JSON.parse(readFileSync(cuesFile, "utf8")).cues ?? [];
    const wav = decodeWav(readFileSync(eventsStem));
    stem = { sampleRate: wav.sampleRate, mono: Float32Array.from(wav.channels[0], (v, i) => (wav.channels.length > 1 ? 0.5 * (v + wav.channels[1][i]) : v)) };
  } catch {
    return null;
  }
  const events = cues.map((c, index) => ({ c, index })).filter(({ c }) => c?.kind === "event" && Number.isFinite(c.t));
  if (!events.length) return [];
  const audio = decodeFilmAudio({ ffmpeg, film, sampleRate: stem.sampleRate });
  if (!audio) return null;
  const rate = stem.sampleRate / Y.decimate;
  const ref = averageDown(stem.mono, Y.decimate);
  const prog = averageDown(audio, Y.decimate);
  const at = (ms) => Math.round((ms * rate) / 1000);
  const radius = at(Y.radiusMs);
  const len = at(Y.preMs + Y.postMs);
  const slice = (x, from, n) => Float32Array.from({ length: n }, (_, i) => x[from + i] ?? 0);
  return events.map(({ c, index }) => {
    const start = Math.round(c.t * rate) - at(Y.preMs);
    const r = syncScore(slice(ref, start, len), slice(prog, start - radius, len + 2 * radius), radius, { sampleRate: rate });
    return { index, t: c.t, sound: c.sound, offsetMs: Math.round(r.offsetMs * 100) / 100, score: Math.round(r.score * 1000) / 1000, label: r.label };
  });
}

/** Record each measurement on its cue: `delta` is the measured landing in seconds (positive is late) for a matched cue, `sync` the detail for all. */
function recordSync(cuesFile, results) {
  try {
    const doc = JSON.parse(readFileSync(cuesFile, "utf8"));
    for (const r of results) {
      const cue = doc.cues?.[r.index];
      if (!cue) continue;
      if (r.label === "match") cue.delta = Math.round(r.offsetMs * 10) / 10000; // a weak or ambiguous cue keeps its planned delta
      cue.sync = { offsetMs: r.offsetMs, score: r.score, label: r.label };
    }
    writeFileSync(cuesFile, `${JSON.stringify(doc, null, 2)}\n`);
  } catch { /* the rule still reports; the file keeps its planned deltas */ }
}

/** SOUND-SYNC: WARN when a match is more than a frame off, or any event cue is weak or ambiguous. */
function syncRule(results, fps) {
  if (!results) return { id: "SOUND-SYNC", status: "WARN", detail: "the events stem, the cue file or the film's audio could not be read, so where the event sounds land is unchecked" };
  const frameMs = 1000 / fps;
  const signed = (x) => `${x >= 0 ? "+" : ""}${Math.round(x)} ms`;
  const off = results.filter((r) => r.label === "match" && Math.abs(r.offsetMs) > frameMs);
  const unsure = results.filter((r) => r.label !== "match");
  const line = (r) => `${r.sound ?? "event"} at ${r.t.toFixed(2)} s ${r.label === "match" ? signed(r.offsetMs) : `${r.label} (best ${signed(r.offsetMs)}, score ${r.score.toFixed(2)})`}`;
  const shown = (list) => list.slice(0, 5).map(line).join("; ") + (list.length > 5 ? `; +${list.length - 5} more` : "");
  if (!off.length && !unsure.length) return { id: "SOUND-SYNC", status: "PASS", detail: `${results.length} event sound(s) land within a frame (${frameMs.toFixed(0)} ms) of their planned time: ${shown(results)}` };
  const parts = [];
  if (off.length) parts.push(`${off.length} event sound(s) land more than a frame (${frameMs.toFixed(0)} ms) from their cue: ${shown(off)}`);
  if (unsure.length) parts.push(`${unsure.length} could not be placed: ${shown(unsure)}`);
  return { id: "SOUND-SYNC", status: "WARN", detail: `${parts.join("; ")}; sound-cues.json holds the measured delta per cue` };
}

/** Turn measurements into gate rules. `boundaries` are the planned cut times (beat starts, end card start). */
export function filmQaRules(m, { fps, boundaries = [], cardStartSec = null, hasAudio, grain = 0, durationSec, soundMode }) {
  const rules = [];
  const near = (t) => boundaries.some((b) => Math.abs(b - t) <= 2 / fps + 0.05);
  const unplanned = m.cuts.filter((t) => !near(t) && !(cardStartSec !== null && t >= cardStartSec - 0.05));
  rules.push({ id: "FILM-CUTS", status: unplanned.length ? "WARN" : "PASS", detail: unplanned.length ? `${unplanned.length} hard cut(s) where no beat starts: ${secs(unplanned)}; look at those frames for a pop or a glitch` : `${m.cuts.length} hard cut(s), each on a beat boundary` });
  const body = cardStartSec ?? Infinity;
  const frozen = m.freezes.filter((f) => f.start < body - 0.05 && Math.min(f.end, body) - f.start >= FILM_QA.freezeSec);
  rules.push({ id: "FILM-FREEZE", status: frozen.length ? "WARN" : "PASS", detail: frozen.length ? `the picture stops for ${FILM_QA.freezeSec} s or more at ${secs(frozen.map((f) => f.start))} (before the end card); a held shot should still move` : `no still run of ${FILM_QA.freezeSec} s or more before the end card` });
  rules.push({ id: "FILM-BLACK", status: m.blacks.length ? "WARN" : "PASS", detail: m.blacks.length ? `black run(s) of ${FILM_QA.blackSec} s or more in the encoded film at ${secs(m.blacks.map((b) => b.start))}` : "no black run in the encoded film" });
  if (grain > 0) rules.push(grainRule(m.video, grain, fps));
  // The three newer rules run when their facts were read (null is a failed read, a WARN; absent is not asked for).
  if (m.paceSamples !== undefined) rules.push(paceRules(m.paceSamples, { tailStartSec: cardStartSec ?? (Number.isFinite(durationSec) ? durationSec - FILM_QA.pace.tailSec : Infinity) }));
  if (m.stream !== undefined) rules.push(streamRule(m.stream, { fps, durationSec, hasAudio }));
  if (!hasAudio) return rules;
  const tp = m.truePeak;
  rules.push({ id: "SOUND-TRUEPEAK", status: Number.isFinite(tp) && tp > FILM_QA.truePeakDbtp ? "WARN" : "PASS", detail: Number.isFinite(tp) ? `true peak ${tp.toFixed(1)} dBTP (limit ${FILM_QA.truePeakDbtp} dBTP; a sample peak under it can still clip after decoding)` : "true peak not measured" });
  const body3 = m.shortTerm.filter((x) => x.t >= 3 && Number.isFinite(x.s));
  const loudest = body3.reduce((a, b) => (b.s > (a?.s ?? -Infinity) ? b : a), null);
  const over = loudest && Number.isFinite(m.integrated) ? loudest.s - m.integrated : null;
  rules.push({ id: "SOUND-SHORTTERM", status: over !== null && over > FILM_QA.shortTermOverLu ? "WARN" : "PASS", detail: over === null ? "short-term loudness not measured" : `loudest 3 s window ${loudest.s.toFixed(1)} LUFS at ${loudest.t.toFixed(1)} s, ${over.toFixed(1)} LU over the film's ${m.integrated.toFixed(1)} LUFS (limit +${FILM_QA.shortTermOverLu} LU)` });
  const dcBad = Number.isFinite(m.dc) && Math.abs(m.dc) > FILM_QA.dcOffset;
  const nanBad = Number.isFinite(m.nan) && m.nan > 0;
  rules.push({ id: "SOUND-DC", status: dcBad || nanBad ? "WARN" : "PASS", detail: `DC offset ${Number.isFinite(m.dc) ? m.dc.toFixed(4) : "not measured"} (limit ±${FILM_QA.dcOffset}), NaN samples ${Number.isFinite(m.nan) ? m.nan : "not measured"}` });
  if (m.tailPeakDb !== undefined || Number.isFinite(m.integrated)) rules.push(loudnessRule(m, soundMode));
  if (m.sync !== undefined) rules.push(syncRule(m.sync, fps));
  return rules;
}

/** The ffprobe that sits beside an ffmpeg path, when the caller did not pass one. */
const siblingProbe = (ffmpeg) => (/ffmpeg(\.exe)?$/u.test(String(ffmpeg)) ? String(ffmpeg).replace(/ffmpeg(\.exe)?$/u, "ffprobe$1") : "ffprobe");

/** Decode the encoded film once and return its rules. A decode that fails is one WARN, never a FAIL. */
export function filmQa({ ffmpeg, ffprobe = siblingProbe(ffmpeg), film, fps, durationSec, boundaries = [], cardStartSec = null, hasAudio, grain = 0, soundMode, cuesFile = null, eventsStem = null }) {
  ffprobe ||= siblingProbe(ffmpeg); // a caller may pass null when no ffprobe was found
  const v = `[0:v]scdet=threshold=${FILM_QA.cutScore},freezedetect=n=${FILM_QA.freezeNoiseDb}dB:d=${Math.min(FILM_QA.freezeSec, 1)},blackdetect=d=${FILM_QA.blackSec}:pix_th=${FILM_QA.blackPixel}[v]`;
  const a = "[0:a:0]ebur128=peak=true:framelog=info,astats=measure_overall=DC_offset+Number_of_NaNs:measure_perchannel=none[a]";
  const args = ["-hide_banner", "-nostats", "-i", film, "-filter_complex", hasAudio ? `${v};${a}` : v, "-map", "[v]", ...(hasAudio ? ["-map", "[a]"] : []), "-f", "null", "-"];
  const r = spawnSync(ffmpeg, args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  if (!ffmpeg || r.status !== 0) return [{ id: "FILM-QA", status: "WARN", detail: `the encoded film could not be decoded for its checks (${r.error?.message ?? `ffmpeg exit ${r.status}`})` }];
  const m = parseFilmLog(r.stderr, { durationSec });
  m.paceSamples = decodePaceSamples({ ffmpeg, film });
  m.stream = probeStreamFacts({ ffprobe, film });
  if (hasAudio) m.tailPeakDb = probeTailPeak({ ffmpeg, film, endSec: m.stream?.audio?.duration ?? durationSec }) ?? undefined;
  // SOUND-SYNC only for a score: its events stem is on disk. Each cue's measured delta is written back to `cuesFile`.
  if (hasAudio && (soundMode === undefined || soundMode === "score") && cuesFile && eventsStem && existsSync(eventsStem)) {
    const sync = measureSync({ ffmpeg, film, cuesFile, eventsStem });
    if (sync === null || sync.length) m.sync = sync;
    if (sync?.length) recordSync(cuesFile, sync);
  }
  return filmQaRules(m, { fps, boundaries, cardStartSec, hasAudio, grain, durationSec, soundMode });
}
