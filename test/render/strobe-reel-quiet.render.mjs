// strobe-reel quiet films rendered for real: soften() on the page and a film's own track. Needs Chrome and ffmpeg,
// so it sits outside npm test:
//   node --test test/render/strobe-reel-quiet.render.mjs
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
const { filmSamples } = await import(path.join(KIT, 'engine/audio.mjs'));
const T = { timeout: 600000, skip };
const root = mkdtempSync(path.join(tmpdir(), 'quiet-render-'));
process.on('exit', () => rmSync(root, { recursive: true, force: true }));

const ACTS = [{ label: 'Ink', blocks: ['impact', 'crop', 'rest'] }];
// a film with its own copy of the keys pack; extra is page code appended to the pack's scenes
function film(name, extra = '', cfg = {}) {
  const d = path.join(root, name), pk = path.join(d, 'pack'), src = path.join(KIT, 'packs/keys');
  mkdirSync(pk, { recursive: true });
  for (const f of ['cues.mjs', 'data.mjs', 'shots.py']) writeFileSync(path.join(pk, f), readFileSync(path.join(src, f)));
  writeFileSync(path.join(pk, 'scenes.js'), readFileSync(path.join(src, 'scenes.js'), 'utf8') + '\n' + extra + '\n');
  writeFileSync(path.join(d, 'film.json'), JSON.stringify({ seed: 41, words: ['Ink', 'Bend', 'Rest'], sub: ['묻히고', '굽히고', '쉰다'], strobe: 'off', acts: ACTS, ...cfg }));
  return d;
}
function stills(dir, fs) {
  const r = spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), dir, '--stills', fs.join(',')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  return fs.map((_, i) => readFileSync(path.join(dir, 'out/stills', String(i).padStart(3, '0') + '.jpg')));
}
const rgb = (jpg, w = 160, h = 90) => spawnSync('ffmpeg', ['-loglevel', 'error', '-i', 'pipe:0', '-vf', `scale=${w}:${h}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], { input: jpg, maxBuffer: 1 << 26 }).stdout;
const mad = (a, b) => { const p = rgb(a), q = rgb(b); let s = 0; for (let i = 0; i < p.length; i++) s += Math.abs(p[i] - q[i]); return s / p.length / 255; };
const wrap = (body) => `{const f=SCENE.crop;SCENE.crop=(o,b,p,t)=>{f(o,b,p,t);${body}}}`;

test('soften: the plate changes, the same every time, and the scene\'s alpha and blend do not leak in', T, async () => {
  const plain = film('plain'), soft = film('soft', wrap('soften(o,{focus:.3,blur:10,glow:.4})'));
  const leaky = film('leaky', wrap("x.globalAlpha=.2;x.globalCompositeOperation='lighter';soften(o,{focus:.3,blur:10,glow:.4});x.globalAlpha=1;x.globalCompositeOperation='source-over'"));
  const { map } = await loadFilm(plain), f = map.find((m) => m.block === 'crop' && m.at === 0).beat * 24 + 14;
  const [a] = stills(plain, [f]), [s, s2] = [...stills(soft, [f]), ...stills(soft, [f])], [l] = stills(leaky, [f]);
  assert.ok(mad(a, s) > 0.01, 'soften changes the frame');
  assert.ok(s.equals(s2), 'the same frame renders the same twice');
  assert.ok(mad(s, l) < 0.004, `soften ignores the alpha and blend the scene left set (${mad(s, l).toFixed(4)})`);
});

test('track: the film\'s sound and levels come from its own record', T, async () => {
  const dir = film('track', '', { track: 'song.wav' }), n = filmSamples(await loadFilm(path.join(root, 'plain')));
  // silent for the first half, a loud stereo tone after
  const b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(48000, 24); b.writeUInt32LE(192000, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
  for (let i = n >> 1; i < n; i++) { const v = Math.round(12000 * Math.sin(2 * Math.PI * 220 * i / 48000)); b.writeInt16LE(v, 44 + i * 4); b.writeInt16LE(v, 46 + i * 4); }
  writeFileSync(path.join(dir, 'song.wav'), b);
  stills(dir, [10]);
  const w = readFileSync(path.join(dir, 'out/audio.wav')), lv = JSON.parse(readFileSync(path.join(dir, 'out/levels.json'), 'utf8')).level;
  assert.equal(w.readUInt16LE(22), 2, 'audio.wav keeps both channels');
  assert.equal(w.readUInt32LE(40), n * 4, 'audio.wav runs the film\'s length');
  assert.equal(lv[5], 0, 'the silent half reads silent');
  assert.ok(lv[Math.floor(lv.length * 0.75)] > 0.1, 'the loud half reads loud');
});
