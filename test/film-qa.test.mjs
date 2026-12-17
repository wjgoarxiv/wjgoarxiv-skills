import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const { FILM_QA, filmQa, filmQaRules, parseFilmLog, paceRules, parseStreamProbe, decodePaceSamples } = await import(join(root, 'plugins/video-covers/skills/lit-typographic-motion/engine/node/film-qa.mjs'));
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const byId = (rules) => Object.fromEntries(rules.map((r) => [r.id, r]));

test('the rules only ever PASS or WARN, and a missing decode is one WARN', () => {
  const quiet = filmQaRules(parseFilmLog('', { durationSec: 5 }), { fps: 30, hasAudio: true });
  assert.ok(quiet.every((r) => ['PASS', 'WARN'].includes(r.status)));
  const broken = filmQa({ ffmpeg: 'ffmpeg', film: '/nonexistent/film.mp4', fps: 30, durationSec: 5, hasAudio: false });
  assert.deepEqual(broken.map((r) => [r.id, r.status]), [['FILM-QA', 'WARN']]);
});

test('a cut on a beat boundary passes; a cut elsewhere, and cuts inside the end card, are told apart', () => {
  const m = { cuts: [2.0, 3.4, 6.1], freezes: [], blacks: [] };
  const r = byId(filmQaRules(m, { fps: 30, boundaries: [2.0], cardStartSec: 6, hasAudio: false }));
  assert.equal(r['FILM-CUTS'].status, 'WARN');
  assert.match(r['FILM-CUTS'].detail, /1 hard cut\(s\) where no beat starts: 3\.40 s/u);
});

test('a long still run warns only before the end card', () => {
  const rules = (freezes) => byId(filmQaRules({ cuts: [], freezes, blacks: [] }, { fps: 30, cardStartSec: 10, hasAudio: false }))['FILM-FREEZE'].status;
  assert.equal(rules([{ start: 2, end: 6 }]), 'WARN');
  assert.equal(rules([{ start: 9, end: 14 }]), 'PASS');
  assert.equal(rules([{ start: 2, end: 4 }]), 'PASS');
});

test('a loud spike, a high true peak and a DC offset warn', () => {
  const m = { cuts: [], freezes: [], blacks: [], integrated: -16, truePeak: -0.4, dc: 0.03, nan: 0,
    shortTerm: [{ t: 1, s: -2 }, { t: 4, s: -15 }, { t: 6, s: -6 }] };
  const r = byId(filmQaRules(m, { fps: 30, hasAudio: true }));
  assert.equal(r['SOUND-TRUEPEAK'].status, 'WARN');
  assert.equal(r['SOUND-SHORTTERM'].status, 'WARN');
  assert.match(r['SOUND-SHORTTERM'].detail, /-6\.0 LUFS at 6\.0 s, 10\.0 LU over/u);
  assert.equal(r['SOUND-DC'].status, 'WARN');
});

test('one decode of a real encoded film finds its stray cut, its black run and its still run', { skip: !hasFfmpeg && 'ffmpeg not on PATH' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'film-qa-'));
  try {
    const film = join(dir, 'film.mp4');
    // 0-2 s moving pattern, 2-2.5 s black, 2.5-6.5 s one still colour, 6.5-8 s moving pattern again; a tone under it.
    const graph = '[0:v][1:v][2:v][3:v]concat=n=4:v=1:a=0,format=yuv420p[v]';
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y',
      '-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=2', '-f', 'lavfi', '-i', 'color=c=black:s=320x180:r=30:d=0.5',
      '-f', 'lavfi', '-i', 'color=c=orange:s=320x180:r=30:d=4', '-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=1.5',
      '-f', 'lavfi', '-i', 'sine=f=440:d=8:sample_rate=48000',
      '-filter_complex', graph, '-map', '[v]', '-map', '4:a', '-c:v', 'libx264', '-c:a', 'aac', '-shortest', film]);
    assert.equal(r.status, 0, r.stderr?.toString());
    const rules = byId(filmQa({ ffmpeg: 'ffmpeg', film, fps: 30, durationSec: 8, boundaries: [2.5], hasAudio: true }));
    assert.equal(rules['FILM-BLACK'].status, 'WARN');
    assert.match(rules['FILM-BLACK'].detail, /at 2\.0\d s/u);
    assert.equal(rules['FILM-FREEZE'].status, 'WARN');
    assert.equal(rules['FILM-CUTS'].status, 'WARN', rules['FILM-CUTS'].detail);
    assert.equal(rules['SOUND-DC'].status, 'PASS');
    assert.equal(rules['SOUND-TRUEPEAK'].status, 'PASS', rules['SOUND-TRUEPEAK'].detail);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---- FILM-PACE: the slack windows of the cut (a pure rule over decoded samples) ----

// One sample per 0.1 s, each compared with the one 0.2 s earlier: { t, whole, centre } as percentages of pixels changed.
const series = (seconds, at) => Array.from({ length: Math.round(seconds * 10) - 1 }, (_, i) => {
  const t = Math.round(i + 2) / 10;
  return { t, ...at(t) };
});
const busy = { whole: 30, centre: 40 };
const still = { whole: 0.1, centre: 0.2 };

test('FILM-PACE: a 2 s still stretch warns and names where it starts', () => {
  const samples = series(8, (t) => (t >= 3 && t <= 5 ? still : busy));
  const r = paceRules(samples, { tailStartSec: 6.8 });
  assert.equal(r.id, 'FILM-PACE');
  assert.equal(r.status, 'WARN');
  assert.match(r.detail, new RegExp(`${FILM_QA.pace.minRunSec} s or more from 2\\.80 s`, 'u'));
});

test('FILM-PACE: a picture that changes everywhere passes and still names its quietest windows', () => {
  const r = paceRules(series(8, () => busy), { tailStartSec: 6.8 });
  assert.equal(r.status, 'PASS');
  assert.match(r.detail, /quietest 1\.4 s windows/u);
  assert.match(r.detail, /busiest/u);
});

test('FILM-PACE: a still stretch inside the end card or the last 1.2 s is ignored', () => {
  const samples = series(8, (t) => (t >= 6 ? still : busy));
  assert.equal(paceRules(samples, { tailStartSec: 6 }).status, 'PASS');
  assert.equal(paceRules(samples, { tailStartSec: 8 }).status, 'WARN');
});

test('FILM-PACE: one busy sample is bridged, a still under the minimum run is not a run, and the centre counts too', () => {
  const bridged = series(8, (t) => (t === 4 ? busy : t >= 3 && t <= 5 ? still : busy));
  assert.equal(paceRules(bridged, { tailStartSec: 7 }).status, 'WARN');
  const short = series(8, (t) => (t >= 3 && t <= 3.5 ? still : busy));
  assert.equal(paceRules(short, { tailStartSec: 7 }).status, 'PASS');
  const centreMoves = series(8, (t) => (t >= 3 && t <= 5 ? { whole: 0.1, centre: 20 } : busy));
  assert.equal(paceRules(centreMoves, { tailStartSec: 7 }).status, 'PASS');
});

test('FILM-PACE: a film too short to read passes, and the new constants are frozen', () => {
  assert.equal(paceRules([], { tailStartSec: 1 }).status, 'PASS');
  assert.ok(Object.isFrozen(FILM_QA.pace) && Object.isFrozen(FILM_QA.stream) && Object.isFrozen(FILM_QA.loudness));
});

test('FILM-PACE: a 3 s testsrc2 clip decodes to the expected sample count', { skip: !hasFfmpeg && 'ffmpeg not on PATH' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'film-pace-'));
  try {
    const film = join(dir, 'clip.mp4');
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=3', '-pix_fmt', 'yuv420p', '-c:v', 'libx264', film]);
    assert.equal(r.status, 0, r.stderr?.toString());
    const samples = decodePaceSamples({ ffmpeg: 'ffmpeg', film });
    // 3 s at 10 a second is 30 proxy frames; the first two have nothing 0.2 s earlier.
    assert.equal(samples.length, 28);
    assert.ok(samples.every((s) => s.whole >= 0 && s.whole <= 100 && s.centre >= 0 && s.centre <= 100));
    assert.equal(decodePaceSamples({ ffmpeg: 'ffmpeg', film: join(dir, 'missing.mp4') }), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---- FILM-STREAM and SOUND-INTEGRATED: facts of the delivered film ----

const cleanStream = { frames: 150, fps: 30, video: { start: 0, duration: 5 }, audio: { sampleRate: 48000, channels: 2, start: 0, duration: 5.01 } };
const streamOf = (stream) => byId(filmQaRules({ cuts: [], freezes: [], blacks: [], shortTerm: [], stream }, { fps: 30, durationSec: 5, hasAudio: true }))['FILM-STREAM'];

test('FILM-STREAM: clean stream facts pass', () => {
  const r = streamOf(cleanStream);
  assert.equal(r.status, 'PASS', r.detail);
  assert.match(r.detail, /150 frames/u);
});

test('FILM-STREAM: an off frame count, a late audio start, a short audio, a wrong rate and a mono track each warn with the number', () => {
  assert.match(streamOf({ ...cleanStream, frames: 147 }).detail, /147 frames, expected 150/u);
  const late = streamOf({ ...cleanStream, audio: { ...cleanStream.audio, start: 0.1 } });
  assert.equal(late.status, 'WARN');
  assert.match(late.detail, /audio starts 100 ms late/u);
  const short = streamOf({ ...cleanStream, audio: { ...cleanStream.audio, duration: 4.8 } });
  assert.match(short.detail, /audio runs 4\.800 s against 5\.000 s of picture/u);
  assert.match(streamOf({ ...cleanStream, fps: 29.97 }).detail, /average frame rate 29\.970 fps, expected 30/u);
  assert.match(streamOf({ ...cleanStream, audio: { ...cleanStream.audio, sampleRate: 44100, channels: 1 } }).detail, /44100 Hz.*1 channel/su);
  assert.equal(streamOf({ ...cleanStream, audio: null }).status, 'WARN');
  assert.equal(streamOf(null).status, 'WARN');
});

test('FILM-STREAM: a half-frame audio offset is allowed, and a silent film is not asked for audio', () => {
  assert.equal(streamOf({ ...cleanStream, audio: { ...cleanStream.audio, start: 0.015 } }).status, 'PASS');
  const silent = byId(filmQaRules({ cuts: [], freezes: [], blacks: [], shortTerm: [], stream: { ...cleanStream, audio: null } }, { fps: 30, durationSec: 5, hasAudio: false }));
  assert.equal(silent['FILM-STREAM'].status, 'PASS');
  assert.equal(silent['SOUND-INTEGRATED'], undefined);
});

test('SOUND-INTEGRATED: a -24 LUFS mix, a tail at -20 dBFS and a missing sound each warn with the number', () => {
  const rules = (m, o = {}) => byId(filmQaRules({ cuts: [], freezes: [], blacks: [], shortTerm: [], ...m }, { fps: 30, durationSec: 5, hasAudio: true, ...o }))['SOUND-INTEGRATED'];
  const ok = rules({ integrated: -16.4, tailPeakDb: -60 });
  assert.equal(ok.status, 'PASS', ok.detail);
  const quiet = rules({ integrated: -24, tailPeakDb: -60 });
  assert.equal(quiet.status, 'WARN');
  assert.match(quiet.detail, /-24\.0 LUFS.*-16 LUFS/u);
  const tail = rules({ integrated: -16, tailPeakDb: -20 });
  assert.equal(tail.status, 'WARN');
  assert.match(tail.detail, /-20\.0 dBFS/u);
  const missing = rules({ integrated: -70, tailPeakDb: -Infinity });
  assert.equal(missing.status, 'WARN');
  assert.match(missing.detail, /sound missing/u);
  assert.equal(rules({ integrated: -9, tailPeakDb: -60 }, { soundMode: 'supplied' }).status, 'PASS');
  assert.equal(rules({ integrated: -16, tailPeakDb: -Infinity }).status, 'PASS');
});

test('parseStreamProbe reads ffprobe json into stream facts', () => {
  const json = { streams: [
    { codec_type: 'video', nb_read_packets: '120', avg_frame_rate: '30/1', start_time: '0.000000', duration: '4.000000' },
    { codec_type: 'audio', sample_rate: '48000', channels: 2, start_time: '0.100000', duration: '4.010000' }] };
  assert.deepEqual(parseStreamProbe(json), { frames: 120, fps: 30, video: { start: 0, duration: 4 }, audio: { sampleRate: 48000, channels: 2, start: 0.1, duration: 4.01 } });
  assert.equal(parseStreamProbe({ streams: [] }), null);
  assert.equal(parseStreamProbe({ streams: [json.streams[0]] }).audio, null);
});

// ---- the three new rules on real encoded films ----

const makeFilm = (dir, name, { offset = 0 } = {}) => {
  const film = join(dir, name);
  // 1 s moving pattern, a 2 s still colour, 1 s moving pattern, and a quiet tone under it (optionally started late).
  const graph = '[0:v][1:v][2:v]concat=n=3:v=1:a=0,format=yuv420p[v];[3:a]aformat=channel_layouts=stereo,volume=0.2[a]';
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y',
    '-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=1', '-f', 'lavfi', '-i', 'color=c=teal:s=320x180:r=30:d=2',
    '-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=30:d=1', '-itsoffset', String(offset), '-f', 'lavfi', '-i', 'sine=f=440:d=4:sample_rate=48000',
    '-filter_complex', graph, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-c:a', 'aac', '-t', '4', film]);
  assert.equal(r.status, 0, r.stderr?.toString());
  return film;
};

test('one decode of a real film with a 2 s still in the middle names the slack window; its stream facts pass', { skip: !hasFfmpeg && 'ffmpeg not on PATH' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'film-pace-'));
  try {
    const film = makeFilm(dir, 'film.mp4');
    const rules = byId(filmQa({ ffmpeg: 'ffmpeg', film, fps: 30, durationSec: 4, hasAudio: true }));
    assert.equal(rules['FILM-PACE'].status, 'WARN', rules['FILM-PACE'].detail);
    assert.match(rules['FILM-PACE'].detail, /from 1\.[0-2]\d? s/u);
    assert.equal(rules['FILM-STREAM'].status, 'PASS', rules['FILM-STREAM'].detail);
    assert.match(rules['SOUND-INTEGRATED'].detail, /LUFS/u);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('audio that starts 0.1 s late in the mux warns FILM-STREAM', { skip: !hasFfmpeg && 'ffmpeg not on PATH' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'film-late-'));
  try {
    const film = makeFilm(dir, 'late.mp4', { offset: 0.1 });
    const rules = byId(filmQa({ ffmpeg: 'ffmpeg', film, fps: 30, durationSec: 4, hasAudio: true }));
    assert.equal(rules['FILM-STREAM'].status, 'WARN', rules['FILM-STREAM'].detail);
    assert.match(rules['FILM-STREAM'].detail, /audio starts/u);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
