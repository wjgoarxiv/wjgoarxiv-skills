import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Browser, findChrome } from '../plugins/decks/skills/deck-director/scripts/lib/browser.mjs';
import { make } from './fixtures/deck/make.mjs';

// Entrances, a film and its highlights. Needs Chrome, the office runtime and ffmpeg (for the test film); without them it skips.
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const runtime = at('../plugins/decks/lib/office-runtime.mjs');
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 240000, maxBuffer: 2 ** 26, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const state = JSON.parse(run(process.execPath, [runtime, 'status', '--json']).stdout || '{}');
const skip = state.python?.ready && findChrome() && !run('ffmpeg', ['-version']).error ? false : 'needs Chrome, ffmpeg and the office runtime';
const python = skip ? '' : run(process.execPath, [runtime, 'python']).stdout.trim();
const convert = (dir) => run(process.execPath, [at('../plugins/decks/skills/deck-director/scripts/deck.mjs'), 'convert', dir]);

const tmp = mkdtempSync(join(tmpdir(), 'deck-motion-'));
const dir = join(tmp, 'deck');
const page = (late, extra = '') => `<section class="slide" data-kind="content" data-nopic="film"><h2 data-role="title" data-in>물 순환 녹화</h2>
<video src="../assets/loop.mp4" poster="../assets/leaf-map.png" alt="물 순환 녹화 영상" muted style="position:absolute;left:60px;top:130px;width:800px;height:450px"></video>${extra}
<p style="position:absolute;left:900px;top:150px">첫 단계</p><p style="position:absolute;left:900px;top:250px">둘째 단계</p>
<div data-at="0.8" style="position:absolute;left:890px;top:140px;width:200px;height:50px;border:3px solid #c33"></div>
<div data-at="${late}" style="position:absolute;left:890px;top:240px;width:200px;height:50px;border:3px solid #c33"></div></section>`;
const film = (late, extra) => writeFileSync(join(dir, 'slides/03-loss.html'), page(late, extra));
let slides;
let clean;
before(() => {
  if (skip) return;
  make(dir);
  run('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x180:rate=10:duration=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', join(dir, 'assets/loop.mp4')]);
  film(1.6);
  clean = convert(dir);
  writeFileSync(join(tmp, 'read.py'), `
import json, sys
from collections import Counter
from pptx import Presentation
P, A = "{http://schemas.openxmlformats.org/presentationml/2006/main}", "{http://schemas.openxmlformats.org/drawingml/2006/main}"
P14 = "{http://schemas.microsoft.com/office/powerpoint/2010/main}"
out = []
for s in Presentation(sys.argv[1]).slides:
    x = s._element
    main = next((c for c in x.iter(P + "cTn") if c.get("nodeType") == "mainSeq"), None)
    enter = [c for c in x.iter(P + "cTn") if c.get("presetClass") == "entr"]
    ends = [int(c.find(f"{P}stCondLst/{P}cond").get("delay")) + max(int(d.get("dur")) for d in c.iter(P + "cTn") if d is not c) for c in main.iter(P + "cTn") if c.get("presetClass") == "entr"]
    out.append({"shapes": [q.shape_id for q in s.shapes], "groups": sum(q.shape_type == 6 for q in s.shapes),
      "entered": sorted(int(next(c.iter(P + "spTgt")).get("spid")) for c in enter), "last": max(ends), "plays": len(list(x.iter(P + "cmd"))),
      "ids": max(Counter(c.get("id") for c in x.iter(P + "cTn")).values()), "transitions": len(list(x.iter(P + "transition"))),
      "marks": [b.get("time") for b in x.iter(P14 + "bmk")], "outside": sum(c.get("nodeType") == "interactiveSeq" for c in x.iter(P + "cTn")), "names": [q.name.split()[0] for q in s.shapes],
      "poster": [q._element.nvPicPr.cNvPr.get("descr") for q in s.shapes if q.name.startswith("영상")]})
print(json.dumps(out))`);
  const r = run(python, [join(tmp, 'read.py'), join(dir, 'out/deck.pptx')]);
  assert.equal(r.status, 0, clean.stdout + clean.stderr + r.stderr);
  slides = JSON.parse(r.stdout);
});
after(() => rmSync(tmp, { recursive: true, force: true }));

test('every shape but the background enters exactly once, within 0.4 s, without a transition', { skip }, () => {
  assert.equal(clean.status, 0, clean.stdout + clean.stderr);
  slides.forEach((s, i) => {
    const entered = new Set(s.entered);
    assert.equal(entered.size, s.entered.length, `page ${i + 1}: a shape enters twice`);
    assert.deepEqual(s.shapes.filter((id) => !entered.has(id)), [], `page ${i + 1}`); // the backgrounds of this deck are slide backgrounds, not shapes
    assert.ok(s.last <= 400, `page ${i + 1}: ${s.last} ms`);
    assert.deepEqual([s.ids, s.transitions], [1, 0]);
  });
  assert.ok(slides[1].groups >= 2, 'a card moves as one group');
});

test('a film starts by itself once and its highlights stand outside the main sequence', { skip }, () => {
  const s = slides[2];
  assert.deepEqual([s.plays, s.marks, s.outside], [1, ['800', '1600'], 2]);
  assert.deepEqual(s.poster, ['물 순환 녹화 영상']);
  assert.equal(slides.filter((q) => q.plays).length, 1);
});

test('the page shows a highlight in step with the film and keeps it at the end', { skip }, async () => {
  const browser = await Browser.launch();
  try {
    const p = await browser.page(1280, 720);
    await p.goto(`${pathToFileURL(join(dir, 'out/index.html')).href}#3`);
    const later = () => p.evaluate(`[...document.querySelectorAll("[data-at]")].map((e) => e.classList.contains("later"))`);
    const seek = (t) => p.evaluate(`new Promise((done) => { const v = document.querySelector("video"); v.pause(); v.currentTime = ${t}; v.addEventListener("timeupdate", () => setTimeout(() => done(true), 50), { once: true }); })`);
    await seek(0.2);
    assert.deepEqual(await later(), [true, true]);
    await seek(1.1);
    assert.deepEqual(await later(), [false, true]);
    await seek(2.9);
    assert.deepEqual(await later(), [false, false]);
    await p.reducedMotion(true);
    await p.goto();
    assert.deepEqual(await later(), [false, false]);
  } finally {
    await browser.close();
  }
});

test('a highlight after the end, a second film and a film PowerPoint cannot play are refused', { skip }, () => {
  film(9);
  assert.match(convert(dir).stderr, /data-at time lies outside the film/u);
  film(1, '<video src="../assets/loop.mp4" alt="둘째" style="position:absolute;left:900px;top:400px;width:200px"></video>');
  assert.match(convert(dir).stderr, /one film/u);
  writeFileSync(join(dir, 'assets/loop.webm'), readFileSync(join(dir, 'assets/loop.mp4')));
  writeFileSync(join(dir, 'slides/03-loss.html'), page(1).replace('loop.mp4', 'loop.webm'));
  assert.match(convert(dir).stderr, /needs an \.mp4 file/u);
});
