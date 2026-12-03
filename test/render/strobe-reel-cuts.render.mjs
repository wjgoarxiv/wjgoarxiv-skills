// strobe-reel transitions and the flow block, rendered for real. Needs Chrome, ffmpeg and a GPU, so it sits outside npm test:
//   node --test test/render/strobe-reel-cuts.render.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const KIT = path.join(new URL('../..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const skip = !existsSync(CHROME) || spawnSync('which', ['ffmpeg']).status !== 0 ? 'needs Chrome and ffmpeg' : false;
const { loadFilm } = await import(path.join(KIT, 'engine/check.mjs'));
const T = { timeout: 600000, skip };
const root = mkdtempSync(path.join(tmpdir(), 'cuts-render-'));
process.on('exit', () => rmSync(root, { recursive: true, force: true }));

const words = { words: ['Ink', 'Bend', 'Rest'], sub: ['묻히고', '굽히고', '쉰다'] };
const ACTS = [{ label: 'Ink', blocks: ['impact', 'crop', 'panels', 'crt', 'score', 'count'] }, { label: 'Bend', blocks: ['scan', 'modules', 'rest', 'slash', 'pieces', 'lock'] }];
const CUTS = { crop: { kind: 'push' }, panels: { kind: 'whip' }, crt: { kind: 'wipe' }, count: { kind: 'zoom', beats: 0.75 }, modules: { kind: 'leak', beats: 1 }, slash: { kind: 'luma' } };
function film(name, cfg) { const d = path.join(root, name); mkdirSync(d, { recursive: true }); writeFileSync(path.join(d, 'film.json'), JSON.stringify({ seed: 41, ...words, strobe: 'off', ...cfg })); return d; }
// the stills of frames fs, as jpeg bytes, in order
function stills(dir, fs) {
  const r = spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), dir, '--stills', fs.join(',')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return fs.map((_, i) => readFileSync(path.join(dir, 'out/stills', String(i).padStart(3, '0') + '.jpg')));
}
const rgb = (jpg, w = 160, h = 90) => spawnSync('ffmpeg', ['-loglevel', 'error', '-i', 'pipe:0', '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { input: jpg, maxBuffer: 1 << 26 }).stdout;
const mad = (a, b) => { const p = rgb(a), q = rgb(b); let s = 0; for (let i = 0; i < p.length; i++) s += Math.abs(p[i] - q[i]); return s / p.length / 255; };

test('transitions: each of the six kinds is a frame of its own, the same every time', T, async () => {
  const dir = film('cuts', { acts: ACTS, cuts: CUTS }), { map } = await loadFilm(dir), frames = [];
  for (const [b, c] of Object.entries(CUTS)) { const s = map.find((m) => m.block === b && m.at === 0).beat * 24, n = Math.round((c.beats ?? 0.5) * 24); const end = s + map.filter((m) => m.block === b).length * 24; assert.ok(n + 4 < end - s, `${b}: the block outlasts its cut`); frames.push([c.kind, s - 1, s + Math.floor(n / 2), s + n + 4]); }
  const fs = frames.flat().filter((v) => typeof v === 'number'), a = stills(dir, fs), again = stills(dir, fs), at = (f) => a[fs.indexOf(f)];
  for (const [kind, out, mid, settled] of frames) {
    assert.ok(mad(at(mid), at(out)) > 0.02, `${kind}: the middle of the cut is not the last frame before it`);
    assert.ok(mad(at(mid), at(settled)) > 0.02, `${kind}: the middle of the cut is not the settled frame after it`);
  }
  fs.forEach((f, i) => assert.ok(a[i].equals(again[i]), `frame ${f} renders the same twice`));
});
test('unchanged: frames outside a cut render as they would without any cuts', T, async () => {
  const plain = film('plain', { acts: ACTS }), cut = film('cut', { acts: ACTS, cuts: CUTS }), { map } = await loadFilm(plain);
  const fs = [10, ...Object.keys(CUTS).map((b) => map.find((m) => m.block === b && m.at === 0).beat * 24 - 1), map.length * 24 - 5];
  const a = stills(plain, fs), b = stills(cut, fs);
  // the lock block already wobbles by a level or three in a few pixels between two runs of the same film, so pixels are compared, not bytes
  fs.forEach((f, i) => { if (a[i].equals(b[i])) return; const p = rgb(a[i], 1280, 720), q = rgb(b[i], 1280, 720); let n = 0, m = 0; for (let k = 0; k < p.length; k++) { const d = Math.abs(p[k] - q[k]); if (d) { n++; m = Math.max(m, d); } } assert.ok(m <= 3 && n < p.length / 1000, `frame ${f}: ${n} values differ, by up to ${m}`); });
});
test('flow: the field moves, repeats exactly, and keeps to the look\'s colours', T, async () => {
  for (const look of ['poster', 'nightglass', 'dawn', 'blueprint', 'acidscan']) {
    const dir = film('flow-' + look, { look, acts: [{ label: 'Ink', blocks: ['impact', 'flow', 'rest'] }] }), [one, six, again] = [...stills(dir, [30, 36]), ...stills(dir, [30])];
    assert.ok(mad(one, six) > 0.02, `${look}: the field moves over six frames`);
    assert.ok(one.equals(again), `${look}: the same frame renders the same twice`);
    const { cfg } = await loadFilm(dir), P = Object.values(cfg.palette).map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))), segs = [];
    for (const a of P) { segs.push([a, [0, 0, 0]]); for (const b of P) segs.push([a, b]); }
    const near = (c) => segs.some(([a, b]) => { const d = b.map((v, i) => v - a[i]), L = d.reduce((s, v) => s + v * v, 0) || 1, t = Math.max(0, Math.min(1, d.reduce((s, v, i) => s + v * (c[i] - a[i]), 0) / L)); return a.every((v, i) => Math.abs(v + t * d[i] - c[i]) <= 40); });
    const px = rgb(one, 64, 36); let off = 0; for (let i = 0; i < px.length; i += 3) if (!near([px[i], px[i + 1], px[i + 2]])) off++;
    assert.ok(off / (px.length / 3) < 0.05, `${look}: ${off} of ${px.length / 3} pixels are far from the palette`);
  }
});
