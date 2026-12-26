import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../plugins/decks/skills/deck-director/scripts/lib/browser.mjs';
import { make } from './fixtures/deck/make.mjs';

// The converter needs Chrome and the office runtime (`node plugins/decks/lib/office-runtime.mjs ensure`); without them it skips.
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const SCRIPTS = at('../plugins/decks/skills/deck-director/scripts');
const runtime = at('../plugins/decks/lib/office-runtime.mjs');
const run = (cmd, args, input) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 240000, input, maxBuffer: 2 ** 26, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const state = JSON.parse(run(process.execPath, [runtime, 'status', '--json']).stdout || '{}');
const skip = state.python?.ready && findChrome() ? false : `needs Chrome and the office runtime: node ${runtime} ensure`;
const python = skip ? '' : run(process.execPath, [runtime, 'python']).stdout.trim();
const py = (code, ...args) => {
  const r = run(python, ['-', ...args], code);
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};
const convert = (dir) => run(process.execPath, [join(SCRIPTS, 'deck.mjs'), 'convert', dir]);

const tmp = mkdtempSync(join(tmpdir(), 'deck-convert-'));
const dir = join(tmp, 'deck');
const file = join(dir, 'out/deck.pptx');
let clean;
before(() => {
  if (skip) return;
  make(dir);
  clean = convert(dir);
});
after(() => rmSync(tmp, { recursive: true, force: true }));

const READ = `
import hashlib, json, sys
from pptx import Presentation
prs = Presentation(sys.argv[1])
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
def flat(shapes):
  for x in shapes:
    yield from flat(x.shapes) if x.shape_type == 6 else [x]
print(json.dumps([{
  "title": s.shapes.title.text_frame.text if s.shapes.title is not None else None,
  "text": "".join(t.text or "" for t in s._element.iter(A + "t")),
  "notes": s.notes_slide.notes_text_frame.text if s.has_notes_slide else "",
  "shapes": [x.shape_type.__str__() for x in flat(s.shapes)],
  "pictures": [{"alt": x._element.nvPicPr.cNvPr.get("descr"), "sha": hashlib.sha256(x.image.blob).hexdigest()} for x in flat(s.shapes) if x.shape_type == 13],
  "gradients": len(list(s._element.iter(A + "gradFill"))), "shadows": len(list(s._element.iter(A + "outerShdw"))),
} for s in prs.slides]))`;

test('the 12-page deck keeps its titles, texts, pictures and notes', { skip }, () => {
  assert.equal(clean.status, 0, clean.stdout + clean.stderr);
  const slides = JSON.parse(py(READ, file));
  const story = readFileSync(join(dir, 'story.md'), 'utf8');
  assert.deepEqual(slides.map((s) => s.title), [...story.matchAll(/^Title: (.*)$/gmu)].map((m) => m[1]));
  const says = [...story.matchAll(/^Say: (.*)$/gmu)].map((m) => m[1]);
  slides.forEach((s, i) => assert.ok(s.notes.startsWith(says[i]), `notes of page ${i + 1}`));
  for (const s of slides) for (const p of s.pictures) assert.ok(p.alt, 'every picture has alt text');
  const map = py('import hashlib,sys;print(hashlib.sha256(open(sys.argv[1],"rb").read()).hexdigest())', join(dir, 'assets/leaf-map.png')).trim();
  assert.deepEqual([slides[0].pictures[0].sha, slides[11].pictures[0].sha], [map, map]);
  assert.match(slides[1].text.replace(/\s/gu, ''), /바닥넓이480m²인가상온실입니다/u);
});

/** Change parts of the finished file and check it again. */
const EDIT = `
import json, sys, zipfile
src, out, name, old, new = sys.argv[1:6]
with zipfile.ZipFile(src) as a, zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as b:
    for n in a.namelist():
        data = a.read(n)
        if n == name:
            assert old.encode() in data, old
            data = data.replace(old.encode(), new.encode(), 1)
        b.writestr(n, data)`;
const verify = (pptx, secrets) => {
  const args = [join(SCRIPTS, 'convert/verify.py'), join(dir, 'out/convert'), pptx];
  if (secrets) {
    writeFileSync(join(tmp, 'secrets.json'), JSON.stringify(secrets));
    args.push(join(tmp, 'secrets.json'));
  }
  return run(python, args);
};
const FAULTS = [
  ['a missing text', 'ppt/slides/slide2.xml', '출처', '', /text is missing/u],
  ['a doubled shape id', 'ppt/slides/slide2.xml', '<p:cNvPr id="3"', '<p:cNvPr id="2"', /shape id 2 is used 2 times/u],
  ['a font that is not embedded', 'ppt/slides/slide3.xml', 'typeface="Pretendard"', 'typeface="Other Sans"', /font Other Sans.* is not embedded/u],
  ['an author', 'docProps/core.xml', '<dc:creator></dc:creator>', '<dc:creator>Someone</dc:creator>', /names an author/u],
  ['a path of this computer', 'ppt/slides/slide2.xml', 'name="그림', 'name="/Users/someone/그림', /holds a path/u],
  ['a transition', 'ppt/slides/slide4.xml', '</p:clrMapOvr>', '</p:clrMapOvr><p:transition/>', /has a transition/u],
  ['a doubled animation step', 'ppt/slides/slide4.xml', '<p:cTn id="6"', '<p:cTn id="5"', /animation step 5 is used 2 times/u],
  ['a shape without an entrance', 'ppt/slides/slide4.xml', 'presetClass="entr"', 'presetClass="emph"', /has no entrance/u],
];
for (const [what, part, old, next, said] of FAULTS) {
  test(`the check refuses ${what}`, { skip }, () => {
    const bad = join(tmp, 'bad.pptx');
    const has = py('import sys,zipfile;print(zipfile.ZipFile(sys.argv[1]).read(sys.argv[2]).decode())', file, part);
    // An empty author is written either way by the XML library.
    py(EDIT, file, bad, part, has.includes(old) ? old : '<dc:creator/>', next);
    const r = verify(bad);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, said);
  });
}

test('the check refuses a private word, also in the notes, and a private picture', { skip }, () => {
  const inText = verify(file, { words: ['저장조'], pictures: [] });
  assert.match(inText.stdout, /slide4\.xml holds a private word/u);
  assert.doesNotMatch(inText.stdout, /저장조/u);
  assert.match(verify(file, { words: ['따라가 봅니다'], pictures: [] }).stdout, /notesSlide\d+\.xml holds a private word/u);
  const sha = JSON.parse(py(READ, file))[0].pictures[0].sha;
  assert.match(verify(file, { words: [], pictures: [sha] }).stdout, /is a private picture/u);
});

test('a picture from the web is refused with a plain message', { skip }, () => {
  const web = join(tmp, 'web');
  make(web);
  const server = createServer((_, res) => res.setHeader('content-type', 'image/png').end(readFileSync(join(web, 'assets/leaf-map.png'))));
  return new Promise((done) => server.listen(0, '127.0.0.1', done)).then(() => {
    const src = `http://127.0.0.1:${server.address().port}/a.png`;
    writeFileSync(join(web, 'slides/03-loss.html'), `<section class="slide"><h2 data-role="title">웹 그림</h2><img src="${src}" alt="잎" style="position:absolute;left:60px;top:130px;width:400px"></section>`);
    return new Promise((done) => execFile(process.execPath, [join(SCRIPTS, 'deck.mjs'), 'convert', web], (error, out, err) => done([error?.code, err])));
  }).then(([code, err]) => {
    assert.equal(code, 1);
    assert.match(err, /03-loss: picture .* must be a file in assets\//u);
    assert.doesNotMatch(err, /TypeError/u);
  }).finally(() => server.close());
});

test('effects, turned text, lists and a deck font are carried over or named', { skip }, () => {
  const hard = join(tmp, 'hard');
  make(hard);
  cpSync(at('../plugins/decks/skills/lit-pptx/fonts/jetbrains-mono/JetBrainsMono-Regular.ttf'), join(hard, 'assets/mono.ttf'));
  writeFileSync(join(hard, 'css/hard.css'), '@font-face { font-family: "JetBrains Mono"; font-weight: 400; src: url("../assets/mono.ttf"); }');
  writeFileSync(join(hard, 'slides/02-house.html'), `<section class="slide" data-kind="content"><h2 data-role="title">효과 시험</h2>
<div style="position:absolute;left:60px;top:150px;width:300px;height:120px;border-radius:12px;background:linear-gradient(90deg,#123 0%,#8cf 100%);box-shadow:0 6px 18px rgba(0,0,0,.3)"></div>
<div style="position:absolute;left:60px;top:320px;width:300px;height:80px;background:repeating-linear-gradient(45deg,#cfe3df 0 6px,#8fb0ae 6px 12px)"></div>
<p style="position:absolute;left:500px;top:300px;rotate:-20deg">기울인 글</p>
<ul style="position:absolute;left:700px;top:150px;font-size:22px"><li>첫째 항목</li><li>H<sub>2</sub>O 항목</li></ul>
<code style="position:absolute;left:700px;top:320px;font:400 20px 'JetBrains Mono'">flow = 12</code>
<svg style="position:absolute;left:700px;top:420px" width="200" height="100" aria-label="원 하나"><circle cx="40" cy="50" r="30" fill="#c33"/><text x="90" y="56" font-size="20">원</text></svg>
</section>`);
  const r = convert(hard);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /text kept as a picture .*기울인 글/u);
  const s = JSON.parse(py(READ, join(hard, 'out/deck.pptx')))[1];
  assert.ok(s.gradients >= 1 && s.shadows >= 1);
  assert.match(s.text.replace(/\s/gu, ''), /첫째항목/u);
  assert.match(s.text.replace(/\s/gu, ''), /H2O항목/u);
  assert.match(s.text, /flow = 12/u);
  assert.match(s.text, /원/u);
  assert.deepEqual(s.pictures.map((p) => p.alt).filter(Boolean).sort(), ['기울인 글', '원 하나']);
});
