import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// The poster layouts of lit-pptx (poster-field, poster-image): they compile, the gate holds them to OF-121..OF-124
// instead of the content slide's fill rules, and ordinary slides keep every rule they had. The tests build real decks
// with the skill's own compiler and gate, so they need the office runtime (`node plugins/decks/lib/office-runtime.mjs
// ensure`); without it they skip with that line, and the suite never installs anything itself.
const root = new URL('..', import.meta.url).pathname;
const decks = join(root, 'plugins/decks');
const scripts = join(decks, 'skills/lit-pptx/scripts');
const runtime = join(decks, 'lib/office-runtime.mjs');
const status = JSON.parse(spawnSync(process.execPath, [runtime, 'status', '--json'], { encoding: 'utf8' }).stdout || '{}');
const skip = status.node?.ready && status.python?.ready ? false : `needs the office runtime: node ${runtime} ensure`;
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 300000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, ...opts });
const interpreter = () => run(process.execPath, [runtime, 'python']).stdout.trim();
const scratch = () => realpathSync(mkdtempSync(join(tmpdir(), 'lit-pptx-poster-')));

// A flat PNG, so the picture under a statement has a known colour and no dependency beyond zlib.
function png(file, [r, g, b], w = 480, h = 270) {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => [r, g, b]).flat())]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

function workdir() {
  const dir = scratch();
  mkdirSync(join(dir, 'assets'));
  png(join(dir, 'assets/dark.png'), [0x14, 0x20, 0x2e]);
  png(join(dir, 'assets/mid.png'), [0x76, 0x76, 0x76]);
  png(join(dir, 'assets/bright.png'), [0xf2, 0xee, 0xe2]);
  for (const name of ['example-a', 'example-c']) png(join(dir, `assets/${name}.png`), [0x14, 0x20, 0x2e]);
  return dir;
}

const SEP = '\n---\n\n---\n';
const deck = (tonality, slides) => `---\ntonality: ${tonality}\ntitle: Poster test\n---\n\n---\n${slides.join(SEP)}\n---\n`;
const COVER = 'layout: cover-typographic\n\n# Poster test';
const FIELD = (text = 'Quiet systems outlast loud ones', caption = 'A short caption line') => `layout: poster-field\n\n## ${text}\n${caption ? `\n${caption}\n` : ''}`;
const IMAGE = (image = 'dark', text = 'Dark water holds the light') => `layout: poster-image\n\n## ${text}\n\n![Photo credit](assets/${image}.png)\n`;
const PLAIN = (n) => `layout: text-column\n\n## 짧은 항목 ${n}\n\n- 한 줄만 있는 슬라이드\n`;

function compile(dir, name, source) {
  writeFileSync(join(dir, `${name}.md`), source);
  const r = run(process.execPath, [join(scripts, 'compile-deck.js'), join(dir, `${name}.md`), '--pptx', join(dir, `${name}.pptx`)], { cwd: dir });
  return { code: r.status, out: `${r.stdout}${r.stderr}`, pptx: join(dir, `${name}.pptx`) };
}
function gate(pptx) {
  const r = run('python3', [join(scripts, 'qa_deck.py'), pptx]);
  const report = JSON.parse(r.stdout);
  return { code: r.status, report, reasons: report.failure_reasons };
}
const posterFindings = (pptx) => JSON.parse(run('python3', [join(scripts, 'poster_checks.py'), pptx]).stdout);
const checks = (findings, high = true) => findings.filter((f) => !high || f.severity === 'HIGH').map((f) => f.check);

// Edits one slide of a compiled deck the way a hand edit would, with the runtime's python-pptx.
function edit(pptx, out, slide, mode) {
  const code = `
import sys
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Pt
src, dst, index, mode = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
prs = Presentation(src)
slide = prs.slides[index]
shapes = list(slide.shapes)
text = [s for s in shapes if s.has_text_frame and s.text_frame.text.strip() and not s.name.startswith('lit-notice')]
def paint(rgb):
    for s in text:
        for p in s.text_frame.paragraphs:
            for r in p.runs:
                r.font.color.rgb = RGBColor.from_string(rgb)
if mode == 'second-statement':
    box = slide.shapes.add_textbox(Pt(60), Pt(60), Pt(600), Pt(80))
    box.text_frame.text = 'A second idea at poster size'
    for r in box.text_frame.paragraphs[0].runs:
        r.font.size = Pt(48)
elif mode == 'low-contrast-field':
    field = [s for s in shapes if s.name.startswith('family@')][0]
    paint(str(field.fill.fore_color.rgb))
elif mode == 'white-text':
    paint('FFFFFF')
elif mode == 'edge':
    [s for s in text if s.name == 'title@poster'][0].left = 0
prs.save(dst)
`;
  const file = join(pptx, '..', `edit-${mode}.py`);
  writeFileSync(file, code);
  const r = run(interpreter(), [file, pptx, out, String(slide), mode]);
  assert.equal(r.status, 0, r.stderr);
  return out;
}

test('a deck with both poster layouts compiles and the gate passes it', { skip }, () => {
  const dir = workdir();
  const example = readFileSync(join(decks, 'skills/lit-pptx/references/examples/01-pitch-signal-ko.md'), 'utf8').split(SEP);
  const field = 'layout: poster-field\n\n## 세탁은 주말의 반나절을 가져간다\n\n주 4.2시간, 맞벌이 가구 기준 (예시)';
  const image = 'layout: poster-image\n\n## 저녁에 맡기면 다음 날 저녁에 돌아온다\n\n![저녁 수거 장면 | 출처: 예시 이미지](assets/dark.png)';
  const source = [...example.slice(0, 3), field, ...example.slice(3, 7), image, ...example.slice(7)].join(SEP);
  const built = compile(dir, 'deck', source);
  assert.equal(built.code, 0, built.out);
  assert.match(built.out, /poster: slide 8 light text over the picture, scrim none/u, 'a dark picture gets no scrim');
  const result = gate(built.pptx);
  assert.equal(result.code, 0, result.reasons.join('\n'));
  assert.deepEqual(posterFindings(built.pptx).posters, [3, 8]);
});

test('over a picture the scrim is only as strong as contrast needs, and the choice follows the picture', { skip }, () => {
  const dir = workdir();
  const log = (image) => compile(dir, image, deck('night', [COVER, IMAGE(image), PLAIN(1), PLAIN(2), PLAIN(3)]));
  const mid = log('mid');
  assert.equal(mid.code, 0, mid.out);
  const scrim = /poster: slide 2 (?:light|dark) text over the picture, scrim (\d+) %/u.exec(mid.out);
  assert.ok(scrim && Number(scrim[1]) > 0, `a mid-tone picture needs a scrim: ${mid.out}`);
  assert.deepEqual(checks(posterFindings(mid.pptx).findings, false), [], 'the measured contrast holds and the scrim is not stronger than needed');
  assert.match(log('bright').out, /poster: slide 2 dark text over the picture/u, 'a bright picture takes dark text');
  assert.match(log('dark').out, /scrim none/u);
});

test('an ordinary sparse slide still fails as before; the same line as a poster slide passes', { skip }, () => {
  const dir = workdir();
  const sparse = compile(dir, 'sparse', deck('ledger', [COVER, PLAIN(1)]));
  assert.equal(sparse.code, 0, sparse.out);
  const failed = gate(sparse.pptx);
  assert.equal(failed.code, 1);
  assert.match(failed.reasons.join('\n'), /sparse_slide/u);
  assert.match(failed.reasons.join('\n'), /OF-112/u);
  assert.match(failed.reasons.join('\n'), /OF-109/u);
  const poster = compile(dir, 'poster', deck('ledger', [COVER, FIELD('한 줄만 있는 슬라이드', '')]));
  assert.equal(poster.code, 0, poster.out);
  const passed = gate(poster.pptx);
  assert.equal(passed.code, 0, passed.reasons.join('\n'));
});

test('a poster slide with a second text block fails, at compile and at the gate', { skip }, () => {
  const dir = workdir();
  const two = compile(dir, 'two', deck('night', [COVER, `${FIELD()}\nA second caption line\n`]));
  assert.equal(two.code, 1);
  assert.match(two.out, /one statement and at most one caption line/u);
  const base = compile(dir, 'base', deck('night', [COVER, FIELD(), PLAIN(1), PLAIN(2), PLAIN(3), PLAIN(4), PLAIN(5), PLAIN(6)]));
  assert.equal(base.code, 0, base.out);
  assert.deepEqual(checks(posterFindings(base.pptx).findings), []);
  const edited = edit(base.pptx, join(dir, 'second.pptx'), 1, 'second-statement');
  assert.ok(checks(posterFindings(edited).findings).includes('OF-121'));
  const result = gate(edited);
  assert.equal(result.code, 1);
  assert.match(result.reasons.join('\n'), /OF-121/u);
});

test('poster text that loses contrast or leaves the safe margin fails its own checks', { skip }, () => {
  const dir = workdir();
  const field = compile(dir, 'field', deck('night', [COVER, FIELD(), PLAIN(1), PLAIN(2), PLAIN(3), PLAIN(4), PLAIN(5), PLAIN(6)]));
  assert.equal(field.code, 0, field.out);
  assert.deepEqual(checks(posterFindings(field.pptx).findings), []);
  assert.ok(checks(posterFindings(edit(field.pptx, join(dir, 'flat.pptx'), 1, 'low-contrast-field')).findings).includes('OF-122'), 'text in the field colour');
  assert.ok(checks(posterFindings(edit(field.pptx, join(dir, 'edge.pptx'), 1, 'edge')).findings).includes('OF-123'), 'a statement at the page edge');
  const picture = compile(dir, 'picture', deck('night', [COVER, IMAGE('bright'), PLAIN(1), PLAIN(2), PLAIN(3), PLAIN(4), PLAIN(5), PLAIN(6)]));
  assert.equal(picture.code, 0, picture.out);
  assert.deepEqual(checks(posterFindings(picture.pptx).findings), []);
  const white = edit(picture.pptx, join(dir, 'white.pptx'), 1, 'white-text');
  const found = posterFindings(white).findings.find((f) => f.check === 'OF-122');
  assert.ok(found, 'white text over a bright picture');
  assert.match(found.detail, /pixels under the text/u);
  const result = gate(white);
  assert.equal(result.code, 1);
  assert.match(result.reasons.join('\n'), /OF-122/u);
});

test('poster slides are capped: two in a row at most, and one slide in four of the deck', { skip }, () => {
  const dir = workdir();
  const row = compile(dir, 'row', deck('night', [COVER, FIELD(), IMAGE(), FIELD('A third statement'), PLAIN(1), PLAIN(2), PLAIN(3), PLAIN(4), PLAIN(5), PLAIN(6), PLAIN(7), PLAIN(8)]));
  assert.equal(row.code, 0, row.out);
  const inRow = posterFindings(row.pptx).findings.filter((f) => f.check === 'OF-124');
  assert.equal(inRow.length, 1, JSON.stringify(inRow));
  assert.match(inRow[0].detail, /3 poster slides in a row/u);
  assert.match(gate(row.pptx).reasons.join('\n'), /OF-124/u);

  const share = compile(dir, 'share', deck('night', [COVER, FIELD(), PLAIN(1), FIELD('Another statement')]));
  assert.equal(share.code, 0, share.out);
  const over = posterFindings(share.pptx).findings.filter((f) => f.check === 'OF-124');
  assert.match(over.map((f) => f.detail).join(), /2 poster slides in a deck of 4 \(at most 1/u);

  const within = compile(dir, 'within', deck('night', [COVER, FIELD(), IMAGE(), PLAIN(1), PLAIN(2), PLAIN(3), PLAIN(4), PLAIN(5)]));
  assert.equal(within.code, 0, within.out);
  assert.deepEqual(checks(posterFindings(within.pptx).findings), [], 'two of eight is inside the cap');
});

test('a statement too long for poster scale, or a poster-image without a picture, stops the compile', { skip }, () => {
  const dir = workdir();
  const long = compile(dir, 'long', deck('night', [COVER, FIELD(`${'A statement that keeps going and going and going '.repeat(4)}`, '')]));
  assert.equal(long.code, 1);
  assert.match(long.out, /cannot be set at poster scale/u);
  const bare = compile(dir, 'bare', deck('night', [COVER, 'layout: poster-image\n\n## A statement without a picture\n']));
  assert.equal(bare.code, 1);
  assert.match(bare.out, /poster-image needs one image/u);
});
