// strobe-reel looks and film-level settings: look, type, grid, bpm, strobe, post, labels, layout. No Blender, Chrome or ffmpeg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const cfgOf = (n) => JSON.parse(readFileSync(path.join(KIT, 'films', n, 'film.json'), 'utf8'));
const run = (dir) => spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), dir, '--check'], { encoding: 'utf8' });
function withFilm(edit, fn) {
  const dir = mkdtempSync(path.join(tmpdir(), 'strobe-look-'));
  try { const c = cfgOf('lorem-ipsum'); edit(c); writeFileSync(path.join(dir, 'film.json'), JSON.stringify(c)); return fn(run(dir), dir); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}
const refuses = (edit, re) => withFilm(edit, (r) => { assert.equal(r.status, 2, r.stdout + r.stderr); assert.match(r.stderr, re); });
const accepts = (edit) => withFilm(edit, (r) => { assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout); });
const LOOKS = readdirSync(path.join(KIT, 'looks')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();

test('the skill ships the five looks', () => {
  assert.deepEqual(LOOKS, ['acidscan', 'blueprint', 'dawn', 'nightglass', 'poster']);
});

test('wrong look settings are refused by name', () => {
  refuses((c) => { c.look = 'neon'; }, /look "neon"/);
  refuses((c) => { c.type = { display: 'comic-sans' }; }, /type\.display/);
  refuses((c) => { c.type = { mono: 'helvetica' }; }, /type\.mono/);
  refuses((c) => { c.bpm = 200; }, /"bpm"/);
  refuses((c) => { c.bpm = 59; }, /"bpm"/);
  refuses((c) => { c.strobe = 'some'; }, /"strobe"/);
  refuses((c) => { c.post = { glow: 1 }; }, /post\.glow/);
  refuses((c) => { c.post = { grain: -1 }; }, /post\.grain/);
  refuses((c) => { c.grid = { cols: 1 }; }, /grid\.cols/);
  refuses((c) => { c.labels = ['Seed 0511']; }, /production data is not copy/);
  refuses((c) => { c.layout = { wobble: 1 }; }, /layout\.wobble/);
  refuses((c) => { c.layout = { impact: -1 }; }, /layout\.impact/);
  refuses((c) => { c.frame = 'box'; }, /"frame"/);
});

test('an existing film reads as the poster look at 150 bpm and keeps its length', () => {
  const m = accepts(() => {});
  assert.equal(m.look, 'poster');
  assert.equal(m.bpm, 150);
  assert.equal(m.fps, 60);
  assert.equal(m.seconds, 16);
});

test('each look fills what the film leaves out, and the film wins over the look', () => {
  for (const look of LOOKS) {
    const L = JSON.parse(readFileSync(path.join(KIT, 'looks', look + '.json'), 'utf8'));
    const m = accepts((c) => { c.look = look; delete c.palette; });
    assert.equal(m.bpm, L.bpm, look);
    assert.equal(m.strobe, L.strobe, look);
    assert.deepEqual(m.palette, L.palette, look);
  }
  const m = accepts((c) => { c.look = 'dawn'; c.bpm = 110; c.strobe = 'bursts'; c.palette = { ...c.palette, signal: '#123456' }; });
  assert.equal(m.bpm, 110);
  assert.equal(m.fps, 44);
  assert.equal(m.strobe, 'bursts');
  assert.equal(m.palette.signal, '#123456');
  assert.equal(m.seconds, +(40 * 60 / 110).toFixed(1));
});

test('declared labels are copy the film may show', async () => {
  const { judge } = await import(path.join(KIT, 'engine/copy.mjs'));
  const c = cfgOf('lorem-ipsum');
  assert.equal(judge(c, {})('NORTH RIDGE'), false);
  assert.equal(judge({ ...c, labels: ['North ridge'] }, {})('NORTH RIDGE'), true);
});

test('post settings resolve look, then film, then block', async () => {
  const { resolvePost } = await import(path.join(KIT, 'engine/post.mjs'));
  const base = { grain: .06, dust: .6, hal: .5, vig: .3, ca: 1.2, tint: 0, scan: 0, inv: 0 };
  assert.deepEqual(resolvePost(base, {}, { grain: 0, hal: 1.2 }), { ...base, grain: 0, hal: 1.2 });
  const film = { grain: .12, tint: 1 };
  const up = resolvePost(base, film, { grain: .09 }), down = resolvePost(base, film, { grain: .03 }), zero = resolvePost(base, film, { grain: 0 });
  assert.ok(up.grain > .12 && down.grain < .12, 'a block raises or lowers the film grain');
  assert.ok(zero.grain > 0, 'a block cannot drop the film texture to zero');
  assert.equal(resolvePost(base, film, {}).grain, .12);
  assert.equal(resolvePost(base, film, { tint: 0 }).tint, 1, 'tint is the film\'s, not the block\'s');
  assert.equal(resolvePost(base, { grain: 0 }, { grain: .09 }).grain, 0, 'a film that says zero stays zero');
  assert.equal(resolvePost(base, film, { inv: 1 }).inv, 1);
});

test('each core block has three or more layouts, picked by seed and block alone', async () => {
  const { CORE, LAYOUTS, pickLayout } = await import(path.join(KIT, 'engine/blocks.mjs'));
  assert.ok(LAYOUTS.length >= 3);
  for (const b of Object.keys(CORE)) {
    const seen = new Set(Array.from({ length: 40 }, (_, s) => pickLayout(s, b)));
    for (const v of seen) assert.ok(Number.isInteger(v) && v >= 0 && v < LAYOUTS.length, `${b}: layout ${v}`);
    assert.ok(seen.size >= 3, `${b} gets ${seen.size} layouts over 40 seeds`);
    assert.equal(pickLayout(7, b), pickLayout(7, b));
  }
  const m = accepts(() => {}), moved = accepts((c) => { c.acts[0].blocks.reverse(); });
  const byBlock = (q) => Object.fromEntries(q.map.map((e) => [e.block, e.layout]));
  assert.deepEqual(byBlock(moved), byBlock(m), 'moving blocks does not change their picks');
  const forced = accepts((c) => { c.layout = { impact: 2 }; });
  assert.equal(forced.map.find((e) => e.block === 'impact').layout, 2);
  refuses((c) => { c.layout = { impact: LAYOUTS.length }; }, /layout\.impact/);
  const seeds = new Set([1, 2, 3, 4, 5].map((s) => JSON.stringify(byBlock(accepts((c) => { c.seed = s; })))));
  assert.ok(seeds.size > 1, 'the seed changes the layouts');
});

test('the frame draws on every frame with only film words or labels, and draws nothing when off', async () => {
  const { drawFrame, frameInset } = await import(path.join(KIT, 'engine/frame.mjs'));
  const { judge } = await import(path.join(KIT, 'engine/copy.mjs'));
  const rec = () => { const r = { n: 0, texts: [] }; r.g = { rect: () => r.n++, ring: () => r.n++, text: (s) => { r.n++; r.texts.push(s); } }; return r; };
  const c = cfgOf('lorem-ipsum');
  for (const [labels, kinds] of [[undefined, ['rack', 'corners', 'hud']], [['North ridge', 'Low sun'], ['rack', 'corners', 'hud']]]) {
    const ok = judge({ ...c, labels }, {});
    for (const kind of kinds) for (const t of [0, 37, 911]) {
      const r = rec();
      drawFrame(r.g, { kind, ink: '#000000', paper: '#ffffff', accent: '#ff0000', words: c.words, labels, hist: Array.from({ length: 24 }, (_, i) => (i * t % 7) / 40), t });
      assert.ok(r.n > 10, `${kind} draws at frame ${t}`);
      for (const s of r.texts) assert.ok(ok(s), `${kind}: "${s}"`);
      if (labels) assert.ok(r.texts.some((s) => /NORTH RIDGE/.test(s)), `${kind} shows the labels`);
    }
  }
  for (const kind of ['off', undefined]) { const r = rec(); drawFrame(r.g, { kind, words: c.words, hist: [], t: 0 }); assert.equal(r.n, 0); }
  assert.deepEqual(frameInset('rack').length, 4);
  assert.equal(frameInset('hud'), null);
});

test('the Blender stage helpers: camera paths move, every look has a world, hw.py offers the shot helpers', () => {
  const probe = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(KIT, 'engine'))})
import stage
out = {}
for k in ["orbit", "push", "crane", "fly"]:
    keys = stage.path_keys(k, 12, radius=6, height=2)
    out[k] = [len(keys), keys[0][1], keys[-1][1]]
out["worlds"] = {l: stage.world(l) for l in ["poster", "dawn", "nightglass", "blueprint", "acidscan"]}
try:
    stage.path("spin", 0, 12); out["bad"] = False
except ValueError:
    out["bad"] = True
print(json.dumps(out))`;
  const r = spawnSync('python3', ['-I', '-c', probe], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const o = JSON.parse(r.stdout);
  for (const k of ['orbit', 'push', 'crane', 'fly']) { assert.equal(o[k][0], 12); assert.notDeepEqual(o[k][1], o[k][2], `${k} moves`); }
  for (const l of LOOKS) assert.ok(o.worlds[l].strength >= 0 && 'haze' in o.worlds[l], l);
  assert.ok(o.bad, 'an unknown path is refused');
  const hw = readFileSync(path.join(KIT, 'engine/hw.py'), 'utf8').split('# ---- shots')[0];
  for (const h of ['def camera(', 'def haze(', 'def wire(', 'def points(', 'def sky(']) assert.ok(hw.includes(h), h);
});

test('the sound follows the tempo', async () => {
  const { loadFilm } = await import(path.join(KIT, 'engine/check.mjs'));
  const { soundtrack, SR } = await import(path.join(KIT, 'engine/audio.mjs'));
  const dir = mkdtempSync(path.join(tmpdir(), 'strobe-look-'));
  try {
    const c = cfgOf('lorem-ipsum'); c.acts = [{ label: 'One', blocks: ['impact', 'rest'] }]; c.bpm = 100;
    writeFileSync(path.join(dir, 'film.json'), JSON.stringify(c));
    const s = soundtrack(await loadFilm(dir));
    assert.equal(s.length, Math.round(SR * 2 * 60 / 100));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
