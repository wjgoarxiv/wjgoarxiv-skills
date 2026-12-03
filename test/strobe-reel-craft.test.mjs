// strobe-reel production craft: designed full-bleed frames, and the Blender shot helpers' defaults.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const cfgOf = (n) => JSON.parse(readFileSync(path.join(KIT, 'films', n, 'film.json'), 'utf8'));
const DESIGNED = ['grain', 'rule', 'plate'];

test('the designed frames keep the picture full-bleed, draw at most two texts and no meters', async () => {
  const { drawFrame, frameInset } = await import(path.join(KIT, 'engine/frame.mjs'));
  const { judge } = await import(path.join(KIT, 'engine/copy.mjs'));
  const c = cfgOf('lorem-ipsum');
  for (const labels of [undefined, ['North ridge', 'Low sun', 'Back row']]) {
    const ok = judge({ ...c, labels }, {});
    for (const kind of DESIGNED) for (const t of [0, 37, 911]) {
      const texts = [], rects = [];
      const g = { rect: (_x, _y, w, h) => rects.push([w, h]), ring: () => assert.fail(`${kind} draws a ring`), text: (s) => texts.push(s) };
      const hist = Array.from({ length: 24 }, (_, i) => (i * t % 7) / 40);
      drawFrame(g, { kind, ink: '#000000', paper: '#ffffff', accent: '#ff0000', margin: 64, words: c.words, labels, hist, t });
      assert.equal(frameInset(kind), null, `${kind} is full-bleed`);
      assert.ok(texts.length <= 2, `${kind} draws ${texts.length} texts`);
      for (const s of texts) assert.ok(ok(s), `${kind}: "${s}"`);
      const shapes = rects.filter(([w, h]) => !(w >= 1900 || h >= 1900 || (w <= 12 && h <= 12) || h <= 1 || w <= 1));
      assert.deepEqual(shapes, [], `${kind} draws only full-width bands, hairlines and one small mark`);
      const again = []; drawFrame({ rect: (...a) => again.push(a), ring: () => {}, text: (...a) => again.push(a) }, { kind, ink: '#000000', paper: '#ffffff', accent: '#ff0000', margin: 64, words: c.words, labels, hist: hist.map((v) => v * 3), t });
      assert.equal(again.length, rects.length + texts.length, `${kind} does not follow the sound`);
    }
  }
});

const py = (body) => {
  const r = spawnSync('python3', ['-I', '-c', `import json, math, sys\nsys.path.insert(0, ${JSON.stringify(path.join(KIT, 'engine'))})\nimport stage\n${body}`], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};

test('camera paths: a 50 mm default, lenses kept between 40 and 85, held ends, and an unhurried move', () => {
  const o = py(`
d = lambda a, b: math.dist(a, b)
out = {"default": stage.path("push", 0, 48, radius=6)[2], "wide": stage.path("orbit", 0, 48, radius=6, lens=22)[2], "long": stage.path("orbit", 0, 48, radius=6, lens=135)[2]}
for k in ["orbit", "push", "crane", "fly"]:
    keys = stage.path_keys(k, 48, radius=6, height=2, turn=2.0)
    locs = [p[1] for p in keys]
    out[k] = {"held_start": d(locs[0], locs[2]), "held_end": d(locs[-1], locs[-3]), "travel": sum(d(locs[i], locs[i+1]) for i in range(47)), "moves": d(locs[0], locs[-1])}
print(json.dumps(out))`);
  assert.equal(o.default, 50);
  assert.equal(o.wide, 40);
  assert.equal(o.long, 85);
  for (const k of ['orbit', 'push', 'crane', 'fly']) {
    assert.ok(o[k].moves > 0, `${k} still moves`);
    assert.ok(o[k].held_start < 1e-9 && o[k].held_end < 1e-9, `${k} holds its first and last frames`);
    assert.ok(o[k].travel <= 0.3 * 6 * 2 + 1e-6, `${k} travels ${o[k].travel.toFixed(2)} over two beats`);
  }
});

test('light rigs: five named rigs (sodium-practical lights nightglass plates), each with a key, a fill or bounce, and a rim, lit from where a source could be', () => {
  const o = py(`print(json.dumps({n: stage.rig_lights(n, (0, 0, 1), 4.0) for n in stage.RIGS}))`);
  assert.deepEqual(Object.keys(o).sort(), ['low-sun', 'neon-haze', 'night-practical', 'overcast', 'sodium-practical']);
  for (const [n, ls] of Object.entries(o)) {
    const roles = ls.map((l) => l.role);
    for (const r of ['key', 'fill', 'rim']) assert.ok(roles.includes(r), `${n} has a ${r}`);
    const key = ls.find((l) => l.role === 'key'), fill = ls.find((l) => l.role === 'fill');
    if (key.kind === 'area') assert.ok(key.power > fill.power, `${n}: the fill is under the key`);
    for (const l of ls) assert.equal(l.colour.length === 3 || typeof l.colour === 'string', true, `${n} ${l.role} colour`);
  }
  const hw = readFileSync(path.join(KIT, 'engine/hw.py'), 'utf8').split('# ---- shots')[0];
  for (const h of ['def lights(', 'def worn(']) assert.ok(hw.includes(h), h);
});

test('a film may name a designed frame', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'strobe-craft-'));
  try {
    for (const frame of DESIGNED) {
      const c = cfgOf('lorem-ipsum'); c.frame = frame; writeFileSync(path.join(dir, 'film.json'), JSON.stringify(c));
      const r = spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), dir, '--check'], { encoding: 'utf8' });
      assert.equal(r.status, 0, r.stderr);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('every look frames the film with grain, and a pack caption shows only when the film asks for it', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const kit = new URL('../plugins/video-covers/skills/lit-strobe-reel/', import.meta.url);
  for (const f of readdirSync(new URL('looks/', kit))) assert.equal(JSON.parse(readFileSync(new URL('looks/' + f, kit), 'utf8')).frame, 'grain', f);
  assert.match(readFileSync(new URL('packs/stage/scenes.js', kit), 'utf8'), /const stageCap=\(n,t\)=>\{if\(!CFG\.captions\)return;/);
  assert.match(readFileSync(new URL('engine/check.mjs', kit), 'utf8'), /"captions" must be true or false/);
});
