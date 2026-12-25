import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// The lit-pptx defects that lost or bent content: pictures a layout left out, pictures drawn stretched, figure
// references the gate misread and speaker notes that vanished. The tests build real decks with the skill's compiler
// and gate, so they need the office runtime (`node plugins/decks/lib/office-runtime.mjs ensure`); without it they skip.
const root = new URL('..', import.meta.url).pathname;
const decks = join(root, 'plugins/decks');
const skill = join(decks, 'skills/lit-pptx');
const scripts = join(skill, 'scripts');
const runtime = join(decks, 'lib/office-runtime.mjs');
const status = JSON.parse(spawnSync(process.execPath, [runtime, 'status', '--json'], { encoding: 'utf8' }).stdout || '{}');
const skip = status.node?.ready && status.python?.ready ? false : `needs the office runtime: node ${runtime} ensure`;
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 300000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, ...opts });
const interpreter = () => run(process.execPath, [runtime, 'python']).stdout.trim();
const scratch = () => realpathSync(mkdtempSync(join(tmpdir(), 'lit-pptx-fixes-')));

function png(file, [r, g, b], w = 800, h = 600) {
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

const SEP = '\n---\n\n---\n';
const deck = (slides, head = 'tonality: atlas') => `---\n${head}\ntitle: Fix test\n---\n\n---\n${slides.join(SEP)}\n---\n`;
const COVER = 'layout: cover-typographic\n\n# Fix test';
const pictures = (n) => Array.from({ length: n }, (_, i) => `![Panel ${i + 1}](assets/p${i + 1}.png)`).join('\n');
const slide = (family, body) => `layout: ${family}\n\n## Pictures on one page\n\n${body}\n\nOne line about the pictures.\n`;

function workdir() {
  const dir = scratch();
  mkdirSync(join(dir, 'assets'));
  for (let i = 1; i <= 7; i++) png(join(dir, `assets/p${i}.png`), [30 * i, 80, 200 - 20 * i]);
  return dir;
}

function compile(dir, name, source) {
  writeFileSync(join(dir, `${name}.md`), source);
  const r = run(process.execPath, [join(scripts, 'compile-deck.js'), join(dir, `${name}.md`), '--pptx', join(dir, `${name}.pptx`)], { cwd: dir });
  return { code: r.status, out: `${r.stdout}${r.stderr}`, pptx: join(dir, `${name}.pptx`) };
}

const INSPECT = `
import json, sys
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
out = []
for s in Presentation(sys.argv[1]).slides:
    shapes = [[x.name, x.left, x.top, x.width, x.height, x.text_frame.text if x.has_text_frame else ""] for x in s.shapes]
    pics = [{"x": x.left, "y": x.top, "w": x.width, "h": x.height} for x in s.shapes if x.shape_type == MSO_SHAPE_TYPE.PICTURE]
    notes = s.notes_slide.notes_text_frame.text if s.has_notes_slide else ""
    out.append({"pictures": pics, "notes": notes, "shapes": shapes})
print(json.dumps(out))
`;
function inspect(pptx) {
  const r = run(interpreter(), ['-c', INSPECT, pptx], { maxBuffer: 1 << 26 });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}

for (const [count, perRow] of [[4, [2, 2]], [5, [3, 2]], [6, [3, 3]]]) {
  test(`photo-grid draws all ${count} pictures, ${perRow.join(' over ')}`, { skip }, () => {
    const built = compile(workdir(), 'grid', deck([COVER, slide('photo-grid', pictures(count))]));
    assert.equal(built.code, 0, built.out);
    const pics = inspect(built.pptx)[1].pictures;
    assert.equal(pics.length, count);
    const middle = (p) => p.y + p.h / 2;
    const half = (Math.min(...pics.map(middle)) + Math.max(...pics.map(middle))) / 2;
    assert.deepEqual([pics.filter((p) => middle(p) < half).length, pics.filter((p) => middle(p) > half).length], perRow);
    for (const p of pics) assert.ok(Math.abs(p.w / p.h / (4 / 3) - 1) < 0.01, `a picture is bent: ${p.w} x ${p.h}`);
  });
}

test('photo-grid with seven pictures stops and names the slide', { skip }, () => {
  const built = compile(workdir(), 'seven', deck([COVER, slide('photo-grid', pictures(7))]));
  assert.equal(built.code, 1, built.out);
  assert.match(built.out, /Slide 2\b.*split the slide/u);
});

test('a third picture in figure-pair stops and points to photo-grid', { skip }, () => {
  const built = compile(workdir(), 'pair', deck([COVER, slide('figure-pair', pictures(3))]));
  assert.equal(built.code, 1, built.out);
  assert.match(built.out, /Slide 2\b.*use photo-grid/u);
});

test('any other layout that would leave a picture out stops the compile', { skip }, () => {
  const built = compile(workdir(), 'poster', deck([COVER, `layout: poster-image\n\n## One statement\n\n${pictures(2)}\n`]));
  assert.equal(built.code, 1, built.out);
  assert.match(built.out, /Slide 2\b.*picture.*p2\.png/u);
});

async function picture(dir, ext) {
  const file = join(dir, `assets/wide.${ext}`);
  if (ext === 'svg') writeFileSync(file, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 400"><rect width="1600" height="400" fill="#1d4e89"/><circle cx="200" cy="200" r="180" fill="#f2b134"/><circle cx="1400" cy="200" r="180" fill="#d1495b"/></svg>');
  else if (ext === 'png') png(file, [29, 78, 137], 1600, 400);
  else {
    const sharp = createRequire(join(status.node.dir, 'node_modules/x.js'))('sharp');
    await sharp({ create: { width: 1600, height: 400, channels: 3, background: '#1d4e89' } }).toFormat(ext).toFile(file);
  }
  return `assets/wide.${ext}`;
}

for (const ext of ['png', 'jpeg', 'gif', 'webp', 'svg']) {
  test(`a 4:1 ${ext.toUpperCase()} picture is drawn at 4:1`, { skip }, async () => {
    const dir = workdir();
    const src = await picture(dir, ext);
    const built = compile(dir, ext, deck([COVER, slide('image-split', `![A wide picture](${src})`)]));
    assert.equal(built.code, 0, built.out);
    const [pic] = inspect(built.pptx)[1].pictures;
    assert.ok(Math.abs(pic.w / pic.h / 4 - 1) < 0.01, `${pic.w / pic.h}`);
    if (ext === 'webp') assert.doesNotMatch(readFileSync(built.pptx).toString('latin1'), /ppt\/media\/[^/]*\.webp/u, 'PowerPoint gets a PNG, not a WebP');
  });
}

test('a picture in an unreadable format stops the compile', { skip }, () => {
  const dir = workdir();
  writeFileSync(join(dir, 'assets/broken.png'), 'not a picture');
  const built = compile(dir, 'broken', deck([COVER, slide('image-split', '![Broken](assets/broken.png)')]));
  assert.equal(built.code, 1, built.out);
  assert.match(built.out, /broken\.png/u);
});

test('one figure-reference pattern serves the evidence rule and the caption rule', { skip }, () => {
  const code = `
import json, sys
sys.path.insert(0, sys.argv[1])
import qa_deck
print(json.dumps([[bool(rule.search(t)) for rule in (qa_deck._CAPTION_MARKER, qa_deck._EVIDENCE_MARKER)] for t in json.loads(sys.argv[2])]))
`;
  const yes = ['그림 3', '도 3', '도표 3', 'Figure 3', 'Fig. 3'];
  const no = ['온도 3도', '속도 30', '농도 5', '정도 2'];
  // Already inside the runtime: importing the gate must not start it again, which a -c script cannot survive.
  const r = run(interpreter(), ['-c', code, scripts, JSON.stringify([...yes, ...no])], { env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', LITCLAUDE_OFFICE_REEXEC: '1' } });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), [...yes.map(() => [true, true]), ...no.map(() => [false, false])]);
});

test('notes in a tonality deck become speaker notes, not text on the page', { skip }, () => {
  const built = compile(workdir(), 'notes', deck([
    `${COVER}\n\n::: notes\nOpen with the question.\n:::\n`,
    'layout: text-column\n\n## A page with notes\n\n- One point\n\n::: notes\n여기서 한 번 멈춘다.\nThen show the number.\n:::\n',
  ]));
  assert.equal(built.code, 0, built.out);
  const slides = inspect(built.pptx);
  assert.equal(slides[0].notes, 'Open with the question.');
  assert.match(slides[1].notes, /여기서 한 번 멈춘다\.\s+Then show the number\./u);
  assert.ok(!slides[1].shapes.some((s) => s[5].includes('멈춘다')));
});

// Before these fixes all 17 example decks passed the gate with the flat pictures made below (measured 2026-12-24).
test('the 17 example decks still compile and pass the gate', { skip, timeout: 1200000 }, () => {
  const dir = scratch();
  mkdirSync(join(dir, 'assets'));
  png(join(dir, 'assets/example-a.png'), [20, 32, 46], 1600, 900);
  png(join(dir, 'assets/example-b.png'), [118, 118, 118], 1200, 900);
  png(join(dir, 'assets/example-c.png'), [242, 238, 226], 900, 900);
  const examples = join(skill, 'references/examples');
  const names = readdirSync(examples).filter((n) => n.endsWith('.md')).sort();
  assert.equal(names.length, 17);
  for (const name of names) {
    const id = name.slice(0, -3);
    const built = compile(dir, id, readFileSync(join(examples, name), 'utf8'));
    assert.equal(built.code, 0, `${id}: ${built.out}`);
    const gate = run('python3', [join(scripts, 'qa_deck.py'), built.pptx], { maxBuffer: 1 << 26 });
    assert.deepEqual(JSON.parse(gate.stdout).failure_reasons, [], id);
  }
});
