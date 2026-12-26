import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { lint, makers, plotSides, status } from '../plugins/decks/skills/deck-director/scripts/lib/ledger.mjs';
import { build, init } from '../plugins/decks/skills/deck-director/scripts/lib/stage.mjs';
import { make } from './fixtures/deck/make.mjs';

const tmp = mkdtempSync(join(tmpdir(), 'deck-ledger-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
let n = 0;
const deck = () => {
  const dir = join(tmp, String(n++));
  make(dir);
  return dir;
};
const edit = (dir, file, change) => {
  const before = readFileSync(join(dir, file), 'utf8');
  const next = file.endsWith('.json') ? JSON.stringify(change(JSON.parse(before))) : change(before);
  assert.notEqual(next, before, 'the defect was not planted');
  writeFileSync(join(dir, file), next);
};
const row = (id, change) => (rows) => rows.map((r) => (r.id === id ? { ...r, ...change } : r));

test('the ledgers of the clean deck pass', () => assert.deepEqual(lint(deck()), []));

for (const [name, file, change, wanted] of [
  ['a requirement with no page', 'brief.md', (s) => s.replace('| 03-loss | |', '| | |'), [/^brief\.md: requirement "물이 어디서.* has no page$/u]],
  ['an omitted requirement with no reason', 'brief.md', (s) => s.replace('지어낸 온실이라 비용 자료가 없음', ''), [/omitted without a reason/u]],
  ['a content page with neither picture nor reason', 'story.md', (s) => s.replace('Figures: tank.svg', 'Figures:'), [/^story\.md: 04-tank: no picture under Figures/u]],
  ['a brief with no profile', 'brief.md', (s) => s.replace('- Profile: default\n', ''), [/^brief\.md: Profile is empty$/u]],
  ['a profile nobody knows', 'brief.md', (s) => s.replace('Profile: default', 'Profile: loose'), [/^brief\.md: Profile must be one of academic, briefing, default, lecture$/u]],
  ['drawings made by hand while a skill was there', 'assets.json', (rows) => rows.map((r) => ({ ...r, made: 'hand: the kit has no plants' })), [/^assets\.json: 11 of 11 drawings made by hand/u]],
  ['a page with no Bridge', 'story.md', (s) => s.replace(/Bridge: 버려지는 물부터.*\n/u, ''), [/^story\.md: 03-loss: no Bridge/u]],
  ['more minutes than the talk has', 'brief.md', (s) => s.replace('Minutes: 12', 'Minutes: 10'), [/^story\.md: 11 minutes planned, the talk has 10$/u]],
  ['a fact with no source', 'facts.json', row('tank', { source: '' }), [/^facts\.json: tank: source is empty$/u]],
  ['a withdrawn fact on a page', 'facts.json', row('tank', { state: 'withdrawn' }), [/^facts\.json: tank: withdrawn, but still on 04-tank$/u, /^slides\/04-tank\.html: shows the withdrawn fact tank$/u]],
  ['a slide number that differs from the ledger', 'facts.json', row('tank', { value: '15' }), [/^slides\/04-tank\.html: shows "12 m³" for tank, facts\.json says "15 m³"$/u]],
  ['a picture with no rights', 'assets.json', row('uv', { rights: '' }), [/^assets\.json: uv\.svg: rights is empty$/u]],
  ['a term with no explanation', 'story.md', (s) => s.replace('뿌리를 지나 흘러나온 물 | 03', ' | 03'), [/^story\.md: term "배액" has no explanation$/u]],
  ['a colour that is no colour', 'deck-tokens.json', (t) => ({ ...t, color: { ...t.color, ink: 'dark' } }), [/^deck-tokens\.json: color\.ink/u]],
]) {
  test(`${name} fails with its own line`, () => {
    const dir = deck();
    edit(dir, file, change);
    const found = lint(dir);
    assert.equal(found.length, wanted.length, found.join('\n'));
    wanted.forEach((re, i) => assert.match(found[i], re));
  });
}

test('a picture and a page that no ledger knows are named', () => {
  const dir = deck();
  writeFileSync(join(dir, 'slides/13-extra.html'), '<section class="slide"><img src="../assets/new.png"></section>');
  assert.deepEqual(lint(dir), ['slides/13-extra.html: no block in story.md', 'slides/13-extra.html: picture new.png has no row in assets.json']);
});

test('a harvested candidate may wait with open fields until a page uses it', () => {
  const dir = deck();
  const candidate = { id: 'new', file: 'uv.svg.png', source: 'old.pptx', rights: 'unknown', caption: '', pixels: null, pages: [] };
  writeFileSync(join(dir, 'assets/uv.svg.png'), 'x');
  edit(dir, 'assets.json', (rows) => [...rows, candidate]);
  assert.deepEqual(lint(dir), []);
  edit(dir, 'assets.json', row('new', { pages: ['06-uv'], caption: 'c', pixels: [1, 1], sha256: 'x' }));
  assert.deepEqual(lint(dir), ['assets.json: uv.svg.png: used with rights unknown']);
});

test('a used picture says who made it, and a drawing does not stand in the slide', () => {
  const dir = deck();
  assert.equal(makers(dir), '11 hand');
  edit(dir, 'assets.json', row('uv', { made: 'by me' }));
  assert.match(lint(dir).join('\n'), /^assets\.json: uv\.svg: made must be [^\n]*$/u);
  edit(dir, 'assets.json', row('uv', { made: 'figures:lit-schematic' }));
  assert.deepEqual(lint(dir), []);
  assert.equal(makers(dir), '10 hand, 1 figures:lit-schematic');
  edit(dir, 'slides/06-uv.html', (s) => s.replace('</section>', `<svg>${'<rect/>'.repeat(16)}</svg></section>`));
  assert.match(lint(dir).join('\n'), /^slides\/06-uv\.html: a drawing of 16 shapes stands in the slide[^\n]*$/u);
});

test('an academic story plans titles, leads and two pictures before any slide', () => {
  const dir = deck();
  const edit = (file, a, b) => { const f = join(dir, file); const s = readFileSync(f, 'utf8'); assert.ok(s.includes(a), a); writeFileSync(f, s.replace(a, b)); };
  edit('story.md', 'Title: 작은 온실의 물 사용량', 'Title: 작은 온실도 물을 많이 쓴다');
  assert.deepEqual(lint(dir).filter((l) => /Title|Lead|planned under/u.test(l)).length, 1);
  edit('brief.md', '- Profile: default', '- Profile: academic');
  const of = () => lint(dir).filter((l) => l.startsWith('story.md: 03-loss'));
  assert.deepEqual(of().map((l) => l.split(': ')[2].split(/ is|;/u)[0]), ['1 planned under Figures and Draw', 'Lead']);
  edit('story.md', 'Figures: loss.svg', 'Lead: 준 물의 셋 중 하나가 배액으로 유출\nFigures: loss.svg\nDraw: pipe.svg = figures:lit-schematic, the drain pipe; plot.svg = figures:lit-scientific-visualization, loss by hour');
  assert.deepEqual(of(), []);
});

test('a drawn plot stands in a frame of four sides, a paper plot stays as it was', () => {
  const side = (d) => `<g id="patch_3">\n<path d="${d}" style="fill: none; stroke: #000000; stroke-width: 1"/>\n</g>`;
  const plot = (...sides) => `<?xml version="1.0"?><svg><dc:title>Matplotlib v3</dc:title><g id="axes_1"><g id="patch_2"><path d="M 10 90 L 110 90 L 110 10 L 10 10 L 10 90 z" style="fill: none"/></g>${sides.map(side).join('')}</g></svg>`;
  const [left, bottom, right, top] = ['M 10 90 L 10 10', 'M 10 90 L 110 90', 'M 110 90 L 110 10', 'M 10 10 L 110 10'];
  assert.deepEqual(plotSides(plot(left, bottom)), [2]);
  assert.deepEqual(plotSides(plot(left, bottom, right, top)), [4]);
  assert.deepEqual(plotSides('<svg><path d="M 0 0 L 1 1"/></svg>'), []);
  const made = (more) => {
    const dir = deck();
    writeFileSync(join(dir, 'assets/loss.svg'), plot(left, bottom));
    const rows = JSON.parse(readFileSync(join(dir, 'assets.json'), 'utf8'));
    Object.assign(rows.find((a) => a.file === 'loss.svg'), more);
    writeFileSync(join(dir, 'assets.json'), JSON.stringify(rows));
    return lint(dir).filter((l) => l.includes('of 4 sides')).length;
  };
  assert.equal(made({ made: 'figures:lit-scientific-visualization' }), 1);
  assert.equal(made({ made: 'harvest' }), 0);
  assert.equal(made({ made: 'figures:lit-scientific-visualization', frame: 'a number line' }), 0);
});

test('broken JSON is a line, not a crash', () => {
  const dir = deck();
  writeFileSync(join(dir, 'assets.json'), '[');
  assert.match(lint(dir)[0], /^assets\.json: /u);
});

test('a fresh folder names every empty field and keeps a ledger that is there', () => {
  const dir = join(tmp, 'fresh');
  mkdirSync(dir);
  writeFileSync(join(dir, 'facts.json'), '[ ]');
  init(dir);
  assert.equal(readFileSync(join(dir, 'facts.json'), 'utf8'), '[ ]');
  const found = lint(dir).join('\n');
  for (const k of ['Audience', 'Minutes', 'Place', 'Format', 'Deadline', 'Forbidden', 'requirement table', 'no page yet', 'color.ink']) assert.ok(found.includes(k), k);
  assert.equal(status(dir).reached, 'nothing');
  assert.equal(status(dir).next, 'fill brief.md');
  const full = deck();
  writeFileSync(join(dir, 'brief.md'), readFileSync(join(full, 'brief.md'), 'utf8'));
  assert.deepEqual([status(dir).reached, status(dir).next], ['brief', 'write story.md, one block per page'], 'the brief can be finished before the story');
});

test('status follows the files: slides, then build, then stale again', () => {
  const dir = deck();
  assert.deepEqual([status(dir).reached, status(dir).next], ['slides', 'run deck.mjs build']);
  build(dir);
  assert.deepEqual(status(dir), { reached: 'build', open: [], next: 'look at every page' });
  edit(dir, 'story.md', (s) => s.replace(/Bridge: 버려지는 물부터.*\n/u, ''));
  assert.equal(status(dir).reached, 'brief');
});
