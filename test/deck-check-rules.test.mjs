// The parts of deck-check that need no browser: pixels, judgement and the text of a PPTX.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { crc32, deflateRawSync } from 'node:zlib';
import { checkText, loadProfile, pageList, profileOf } from '../plugins/decks/skills/deck-director/scripts/lib/check.mjs';
import { CODES, judge } from '../plugins/decks/skills/deck-director/scripts/lib/check-rules.mjs';
import { contrast, contrastOver, filled, inkAtEdges, largestEmpty, readPng } from '../plugins/decks/skills/deck-director/scripts/lib/pixels.mjs';
import { PLANTED, make, png } from './fixtures/deck/make.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'deck-rules-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
const profile = loadProfile();
const words = { words: ['3D 렌더', 'placeholder'], patterns: ['\\bTODO\\b'], private: ['비밀기관'], maybe: { words: ['승인'], patterns: [] } };

/** A sound content page; `change` edits it. */
const page = (change = () => {}, name = '01') => {
  const block = (text, role, top, size) => ({ where: `p[${role}]`, role, text, loose: text, svg: false, quiet: false, ok: {}, under: [], size, box: [800, top, 1100, top + size], runs: [{ text, size, bold: false, small: false, cut: 0, contrast: 12, rects: [[800, top, 1100, top + size]] }] });
  const p = {
    page: name, kind: 'content', nopic: '', roles: true, ok: {}, text: 'a', states: { again: 'a' }, alts: [], facts: [], labels: [], edges: [],
    pictures: [{ name: 'a.png', src: 'a.png', box: [56, 132, 752, 628], ok: {}, broken: false, visible: 1, scale: 0.5, pixels: [1400, 1000] }],
    blocks: [block('제목', 'title', 40, 38), block('본문 글', 'body', 200, 22), block('출처: 책', 'source', 640, 13)],
    cards: [{ where: 'card', card: true, ok: {}, pad: { left: 24, right: 24, top: 50, bottom: 54 }, hangul: 70, latin: 0, keys: 1, marked: 0.1 }],
    empty: { share: 0.05, box: [0, 0, 1, 1] },
  };
  change(p);
  return p;
};
const run = (change, more = {}) => judge([page(change)], { profile, words, facts: [], ...more });
const codes = (r) => r.findings.map((f) => `${f.level} ${f.code}`);

/** What an academic page has on top of a sound one: a lead line, three pictures and enough text. */
const study = (p) => {
  p.blocks[1].text = '가'.repeat(500);
  p.blocks.push({ ...p.blocks[0], where: 'p.lead[lead]', role: 'lead', text: '한 줄 요지', size: 20, box: [96, 115, 600, 143], runs: [] });
  p.pictures = [0, 1, 2].map((i) => ({ ...p.pictures[0], src: `${i}.png`, box: [56 + i * 240, 200, 280 + i * 240, 500] }));
};

test('the academic profile asks for a lead line and several pictures', () => {
  const academic = loadProfile('academic');
  const found = (change) => codes(run((p) => { study(p); change(p); }, { profile: academic }));
  assert.deepEqual(found(() => {}), []);
  assert.deepEqual(found((p) => { p.blocks.pop(); }), ['fail LEAD']);
  assert.deepEqual(found((p) => { p.blocks.at(-1).box[3] = 171; }), ['warn LEAD']);
  assert.deepEqual(found((p) => { p.pictures.length = 2; }), ['fail NOPIC']);
  assert.deepEqual(found((p) => { p.pictures.length = 1; }), ['fail NOPIC']);
  assert.deepEqual(found((p) => { p.blocks[1].where = 'h3[heading]'; p.blocks[1].text = '비가 올 때마다 총인이 줄었다'; p.blocks[0].text = '제목'; }).filter((c) => c.includes('TITLE')), ['warn TITLE']);
});

test('the academic profile fails an airy page', () => {
  const academic = loadProfile('academic');
  const long = study;
  assert.deepEqual(codes(run(long, { profile: academic })), []);
  assert.deepEqual(codes(run((p) => { long(p); p.filled = 0.5; }, { profile: academic })), ['fail THIN']);
  for (const [filled, limit] of [[0.69, '70 %'], [0.72, '74 %']]) assert.match(run((p) => { long(p); p.filled = filled; }, { profile: academic }).findings[0].note, new RegExp(`at least ${limit}$`, 'u'));
  assert.deepEqual(codes(run((p) => { study(p); p.blocks[1].text = '가'.repeat(400); }, { profile: academic })), ['warn THIN']);
  assert.deepEqual(codes(run((p) => { study(p); p.blocks[1].text = '짧은 글'; }, { profile: academic })), ['fail THIN']);
});

test('the brief names the profile, and a brief that names none is judged as academic', () => {
  const dir = join(tmp, 'profile');
  make(dir);
  assert.equal(profileOf(dir), 'default');
  assert.equal(profileOf(dir, 'academic'), 'academic');
  const brief = join(dir, 'brief.md');
  writeFileSync(brief, readFileSync(brief, 'utf8').replace('- Profile: default\n', ''));
  assert.equal(profileOf(dir), 'academic');
});

test('a title names its topic; a sentence belongs in the body', () => {
  const title = (text, kind = 'content') => codes(run((p) => { p.kind = kind; p.blocks[0].text = text; if (kind !== 'content') p.pictures = []; }));
  for (const t of ['800 °C에서 구울 때 인을 가장 많이 붙잡는다', '강우 8회에서 총인을 평균 83 % 줄였지만, 빠른 물에는 약하다', '물 사용량이 줄었습니다', '제거율 90 % 유지됨', 'Loss fell by half', 'The filter is reusable.']) assert.deepEqual(title(t), ['fail TITLE'], t);
  for (const t of ['소성 온도별 최대 흡착량', '수행 연구 II: sH 하이드레이트 CH₄-CO₂ 치환 메커니즘 분석', '정말 비료가 되는가?', '북극 바다', '토의에 포함', '감사합니다', 'Phosphorus uptake by firing temperature', 'Contents']) assert.deepEqual(title(t), [], t);
  assert.deepEqual(title('타일은 비료가 된다', 'cover'), ['fail TITLE']);
});

test('one airy page may have a reason, a whole deck may not', () => {
  const deck = (excused) => judge(Array.from({ length: 8 }, (_, i) => page((p) => { p.filled = i < excused ? 0.5 : 0.8; p.ok = i < excused ? { THIN: 'white plots' } : {}; }, String(i))), { profile, words, facts: [] });
  assert.deepEqual(codes(deck(2)), []);
  assert.equal(deck(2).accepted.length, 2);
  assert.deepEqual(codes(deck(3)), ['fail THIN', 'fail THIN', 'fail THIN']);
  assert.equal(deck(3).accepted.length, 0);
});

test('filled counts the cells that hold something', () => {
  const img = readPng(png(1280, 720, (x, y) => (x < 640 && (x >> 2) % 2 ? [0, 0, 0] : [255, 255, 255])));
  const share = filled(img, { body: [56, 168, 1224, 672], cell: 24, range: 7 });
  assert.ok(Math.abs(share - 0.5) < 0.03, String(share));
});

test('a sound page has no finding', () => assert.deepEqual(run().findings, []));

for (const [name, change, wanted] of [
  ['a picture just under the limit', (p) => { p.pictures[0].visible = 0.98; }, ['fail CROP']],
  ['a small icon that loses a third of a pixel', (p) => { p.pictures.push({ ...p.pictures[0], src: 'i.svg', box: [0, 0, 13, 13], visible: 0.975 }); }, []],
  ['a picture cut on the cover', (p) => { p.kind = 'cover'; p.pictures[0].visible = 0.7; }, ['warn CROP']],
  ['a picture sharp at 1280 but not at 1920', (p) => { p.pictures[0].scale = 0.9; }, ['warn LOW']],
  ['an empty tenth', (p) => { p.empty.share = 0.1; }, ['warn EMPTY']],
  ['a page that is airy all over', (p) => { p.filled = 0.5; }, ['warn THIN']],
  ['a well filled page', (p) => { p.filled = 0.75; }, []],
  ['a page of icons', (p) => { p.pictures[0].box = [0, 0, 90, 90]; }, ['fail NOPIC']],
  ['four middling pictures', (p) => { p.pictures = [0, 1, 2, 3].map((i) => ({ ...p.pictures[0], src: `${i}.png`, box: [i * 200, 200, i * 200 + 160, 300] })); }, []],
  ['a row of eight small icons', (p) => { p.pictures = Array.from({ length: 8 }, (_, i) => ({ ...p.pictures[0], src: `${i}.png`, box: [i * 90, 200, i * 90 + 70, 270] })); }, ['fail NOPIC']],
  ['a cover without a picture', (p) => { p.kind = 'cover'; p.pictures = []; p.empty.share = 0.9; }, []],
  ['large text of contrast 3.2', (p) => { p.blocks[0].runs[0].contrast = 3.2; }, []],
  ['body text of contrast 3.2', (p) => { p.blocks[1].runs[0].contrast = 3.2; }, ['fail CONTRAST']],
  ['two key phrases', (p) => { p.cards[0].keys = 2; }, ['fail EMPH']],
  ['a card half marked', (p) => { p.cards[0].marked = 0.5; }, ['warn EMPH']],
  ['source text as large as the body', (p) => { p.blocks[2].size = 22; }, ['fail RANK']],
  ['a word with TODO inside', (p) => { p.blocks[1].text = 'MASTODON TODOS'; }, []],
  ['an abbreviation nobody explained', (p) => { p.blocks[1].text = '이것은 XRD 결과'; }, ['fail WORD']],
  ['a word a talk may well be about', (p) => { p.blocks[1].text = '사람이 승인한 값'; }, ['warn WORD']],
  ['formulas, file names and P&ID', (p) => { p.blocks[1].text = 'LCO₂와 CH₄, SKILLS.md, P&ID'; }, []],
  ['a card with room below its text', (p) => { p.cards[0].pad = { left: 24, right: 24, top: 20, bottom: 60 }; }, ['warn PAD']],
  ['a card with room above its text', (p) => { p.cards[0].pad = { left: 24, right: 24, top: 60, bottom: 20 }; }, ['fail PAD']],
  ['a card with one narrow side', (p) => { p.cards[0].pad.left = 6; }, ['fail PAD']],
  ['an abbreviation with its meaning', (p) => { p.blocks[1].text = 'X선 회절(XRD) 결과와 XRD 그림'; }, []],
  ['a number with a unit', (p) => { p.blocks[1].loose = '모두 72 % 줄었다'; }, ['fail FACT']],
  ['a year and a small count', (p) => { p.blocks[1].loose = '2026년에 3 단계'; }, []],
  ['a bare large number', (p) => { p.blocks[1].loose = '시료 1,240 개'; }, ['warn FACT']],
  ['other text on the second visit', (p) => { p.states.again = 'b'; }, ['fail STATE']],
]) test(`${name}: ${wanted.join(', ') || 'nothing'}`, () => assert.deepEqual(codes(run(change)), wanted));

test('without a ledger an unexplained abbreviation is a warning', () => {
  assert.deepEqual(codes(run((p) => { p.blocks[1].text = '이것은 XRD 결과'; }, { terms: null })), ['warn WORD']);
});

test('one role in two sizes is reported on the page that differs', () => {
  const r = judge(['1', '2', '3'].map((n) => page((p) => { if (n === '2') p.blocks[0].size = 30; }, n)), { profile, words });
  assert.deepEqual(r.findings.map((f) => [f.page, f.code]), [['2', 'RANK']]);
  assert.deepEqual(r.skipped.map((s) => s.codes), [['FACT']]);
});

test('an exception is accepted for its own code only', () => {
  const r = run((p) => { Object.assign(p.pictures[0], { visible: 0.5, scale: 3, ok: { CROP: 'a round portrait' } }); });
  assert.deepEqual(codes(r), ['fail LOW']);
  assert.deepEqual(r.accepted.map((a) => [a.code, a.reason]), [['CROP', 'a round portrait']]);
});

test('a private word is counted and never repeated', () => {
  const r = run((p) => { p.blocks[1].text = '비밀기관 자료'; });
  assert.deepEqual(codes(r), ['fail WORD']);
  assert.doesNotMatch(JSON.stringify(r), /비밀기관/u);
});

test('a page without roles says which codes did not run', () => {
  const r = run((p) => { p.roles = false; });
  assert.deepEqual(r.skipped, [{ codes: ['RANK', 'EMPH', 'TITLE', 'LEAD'], reason: 'no element carries data-role' }]);
});

test('pixels: PNG, empty rectangle, contrast and ink at the edge', () => {
  const noise = (x, y) => [(x * 37 + y * 91) % 256, (x * 7) % 256, (y * 13) % 256];
  const hole = (x, y) => (x >= 200 && x < 600 && y >= 200 && y < 440 ? [255, 255, 255] : noise(x, y));
  const img = readPng(png(1280, 720, hole));
  assert.deepEqual([...img.data.subarray((300 * 1280 + 100) * 3, (300 * 1280 + 100) * 3 + 3)], noise(100, 300));
  const { share, box } = largestEmpty(img, profile.empty);
  assert.deepEqual(box, [200, 200, 600, 440]);
  assert.ok(Math.abs(share - (400 * 240) / (1168 * 504)) < 1e-9);
  assert.equal(contrast([0, 0, 0], [255, 255, 255]), 21);
  assert.ok(Math.abs(contrastOver(img, [[210, 210, 590, 430]], [118, 118, 118, 1]) - 4.54) < 0.01);
  const drawn = readPng(png(200, 100, (x, y) => (y > 50 && x > 150 ? [0, 0, 0] : [255, 255, 255])));
  assert.deepEqual(inkAtEdges(drawn, [0, 0, 200, 100]), ['right', 'bottom']);
});

test('page lists', () => {
  assert.deepEqual(pageList('3,5-7,6', 9), [3, 5, 6, 7]);
  assert.throws(() => pageList('8-12', 9), /the deck has 9/u);
});

/** A PPTX with the given slide texts; the second file plays first. */
function pptx(file, slides) {
  const order = slides.map((_, i) => slides.length - i);
  const files = {
    'ppt/presentation.xml': `<p:presentation><p:sldIdLst>${order.map((n) => `<p:sldId id="${255 + n}" r:id="rId${n}"/>`).join('')}</p:sldIdLst></p:presentation>`,
    'ppt/_rels/presentation.xml.rels': `<Relationships>${order.map((n) => `<Relationship Id="rId${n}" Target="slides/slide${n}.xml"/>`).join('')}</Relationships>`,
    ...Object.fromEntries(slides.map((text, i) => [`ppt/slides/slide${order[i]}.xml`, `<p:sld><a:p><a:pPr/>${text.split('|').map((t) => `<a:r><a:t>${t}</a:t></a:r>`).join('')}</a:p></p:sld>`])),
  };
  const bodies = [];
  const heads = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text);
    const data = deflateRawSync(raw);
    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0);
    head.writeUInt16LE(8, 10);
    head.writeUInt32LE(crc32(raw), 16);
    head.writeUInt32LE(data.length, 20);
    head.writeUInt32LE(raw.length, 24);
    head.writeUInt16LE(name.length, 28);
    head.writeUInt32LE(at, 42);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(name.length, 26);
    bodies.push(local, Buffer.from(name), data);
    heads.push(head, Buffer.from(name));
    at += 30 + name.length + data.length;
  }
  const list = Buffer.concat(heads);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(at, 16);
  writeFileSync(file, Buffer.concat([...bodies, list, end]));
}

test('a PPTX is read in playing order, for WORD and FACT', () => {
  const dir = join(tmp, 'deck');
  make(dir);
  const file = join(tmp, 'a.pptx');
  pptx(file, ['저장조는 1|2 m³입니다', '넓이는 99 m²', 'TODO &amp; 끝']);
  const r = checkText(dir, file);
  assert.deepEqual(r.findings.map((f) => [f.page, f.code, f.note]), [['2', 'FACT', '99 m² is not tied to facts.json'], ['3', 'WORD', '"TODO" is about making the deck']]);
  writeFileSync(file, 'no zip');
  assert.throws(() => checkText(dir, file), /not a PowerPoint file/u);
});

test('the generator can plant every code', () => {
  // THIN fails only under the academic profile; its two tests above need no browser.
  assert.deepEqual([...PLANTED, 'THIN', 'LEAD'].sort(), [...CODES].sort());
  assert.equal(make(join(tmp, 'all'), 'all'), 12);
});
