// strobe-reel nightglass under sodium-vapour practicals: the "sodium" candidate won its blind test (6 of 6) and
// became nightglass. No Blender, Chrome or ffmpeg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const py = (code) => {
  const r = spawnSync('python3', ['-I', '-c', `import json, sys\nsys.path.insert(0, ${JSON.stringify(path.join(KIT, 'engine'))})\nimport stage\n${code}`], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr); return JSON.parse(r.stdout);
};

test('sodium is no longer a look of its own', () => {
  assert.ok(!existsSync(path.join(KIT, 'looks/sodium.json')));
  const dir = mkdtempSync(path.join(tmpdir(), 'strobe-sodium-'));
  try {
    const c = JSON.parse(readFileSync(path.join(KIT, 'films/tune-wait-open/film.json'), 'utf8')); c.look = 'sodium';
    writeFileSync(path.join(dir, 'film.json'), JSON.stringify(c));
    const r = spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), dir, '--check'], { encoding: 'utf8' });
    assert.equal(r.status, 2, r.stdout);
    assert.match(r.stderr, /no look "sodium"/);
    assert.match(r.stderr, /nightglass/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('nightglass takes the sodium palette: blue-black ink, pale cold green, one amber light', () => {
  const l = JSON.parse(readFileSync(path.join(KIT, 'looks/nightglass.json'), 'utf8'));
  assert.equal(l.palette.ink, '#05070a');
  assert.equal(l.palette.paper, '#cfe3d8');
  assert.equal(l.palette.accent, '#ffb057');
  assert.doesNotMatch(l.about, /trial/i);
});

test('nightglass plates swap the rig, wear surfaces more and grade softer; other looks are untouched', () => {
  const o = py(`print(json.dumps({l: stage.plate_look(l) for l in ["nightglass", "poster", "dawn", None]}))`);
  for (const l of ['poster', 'dawn', 'null']) assert.deepEqual(o[l], { rig: {}, wear: 1.0, view: 'AgX - High Contrast' }, l);
  assert.equal(o.nightglass.rig['night-practical'], 'sodium-practical');
  assert.ok(o.nightglass.wear > 1);
  assert.notEqual(o.nightglass.view, 'AgX - High Contrast');
  const rigs = py(`print(json.dumps(list(stage.RIGS)))`);
  for (const to of Object.values(o.nightglass.rig)) assert.ok(rigs.includes(to), to);
  const w = py(`print(json.dumps(stage.world("nightglass")))`);
  assert.equal(w.haze, 0.018);
  assert.equal(w.haze_colour, 'flood');
});

test('hw.py reads the plate look in lights, worn and the render grade', () => {
  const hw = readFileSync(path.join(KIT, 'engine/hw.py'), 'utf8');
  assert.match(hw, /PL = plate_look\(CFG\.get\("look"\)\)/);
  assert.match(hw, /PL\["rig"\]\.get\(name, name\)/);
  assert.match(hw, /amount \*= PL\["wear"\]/);
  assert.match(hw, /view_settings\.look = PL\["view"\]/);
});
