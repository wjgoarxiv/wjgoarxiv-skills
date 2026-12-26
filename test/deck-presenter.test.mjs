import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { deadline, keepTime, parseUntil, plan } from '../plugins/decks/skills/deck-director/scripts/lib/deadline.mjs';
import { readLedgers } from '../plugins/decks/skills/deck-director/scripts/lib/ledger.mjs';
import { clock, pack } from '../plugins/decks/skills/deck-director/scripts/lib/presenter.mjs';
import { build } from '../plugins/decks/skills/deck-director/scripts/lib/stage.mjs';
import { make } from './fixtures/deck/make.mjs';

const cli = new URL('../plugins/decks/skills/deck-director/scripts/deck.mjs', import.meta.url).pathname;
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 120000 });
const tmp = mkdtempSync(join(tmpdir(), 'deck-presenter-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
let n = 0;
const deck = (change) => {
  const dir = join(tmp, String(n++));
  make(dir);
  if (change) {
    const before = readFileSync(join(dir, 'story.md'), 'utf8');
    assert.notEqual(change(before), before, 'nothing was changed');
    writeFileSync(join(dir, 'story.md'), change(before));
  }
  return dir;
};

test('the running times add up to the talk length', () => {
  // The made-up talk has 12 minutes and plans 11: one more on the last page fills it.
  const r = pack(readLedgers(deck((s) => s.replace(/Minutes: 0\.5(?=\nFigures: leaf-map\.png\n\n## Terms)/u, 'Minutes: 1.5'))));
  assert.deepEqual(r.problems, []);
  assert.equal(r.pages.length, 12);
  assert.equal(r.pages[0].from, 0);
  r.pages.forEach((p, i) => i && assert.equal(p.from, r.pages[i - 1].to));
  assert.equal(r.pages.at(-1).to, r.talk);
  assert.equal(clock(r.talk), '12:00');
  assert.equal(clock(1.5), '1:30');
});

test('a talk that runs over, and a question without an answer, are named', () => {
  const r = pack(readLedgers(deck((s) => s.replace('Minutes: 1\n', 'Minutes: 3\n').replace('통이 넘치면요? 하루치보다 크게 잡아 여유가 있습니다.', '통이 넘치면요?'))));
  assert.deepEqual(r.problems, ['04-tank: the Question has no answer', 'the pages take 13:00, the talk has 12:00']);
});

test('a question carries its answer and the facts the answer names, without withdrawn ones', () => {
  const L = readLedgers(deck((s) => s.replace('넘치면요? 하루치보다', '넘치면요? 12세제곱미터로')));
  const tank = () => pack(L).pages.find((p) => p.page === '04-tank');
  assert.equal(tank().question, '통이 넘치면요?');
  assert.equal(tank().answer, '12세제곱미터로 크게 잡아 여유가 있습니다.');
  assert.deepEqual(tank().facts, [{ shown: '12 m³', source: 'test/fixtures/deck/make.mjs' }]);
  const fact = L.facts.find((f) => f.id === 'tank');
  for (const other of ['2', '1', '120']) assert.deepEqual((fact.value = other, tank().facts), [], other);
  fact.value = '12';
  fact.state = 'withdrawn';
  assert.deepEqual(tank().facts, []);
});

test('the pack is printed with a page without Say named, and text from the story stays text', () => {
  const dir = deck((s) => s.replace(/(## 05-filter[\s\S]*?)Say: .*/u, '$1Say:').replace('Bridge: 먼저 어떤', 'Bridge: <script>먼저</script> 어떤'));
  const r = run('presenter', dir);
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /^presenter: fail 05-filter: Say is empty$/mu);
  assert.equal(r.stdout.match(/presenter: fail/gu).length, 1);
  const html = readFileSync(join(dir, 'out/presenter/index.html'), 'utf8');
  assert.equal(html.match(/<section class="sheet">/gu).length, 12);
  assert.match(html, /할 말이 아직 없습니다/u);
  assert.doesNotMatch(html, /<script/u);
  const print = readFileSync(join(dir, 'out/presenter.pdf'));
  assert.equal(print.subarray(0, 5).toString(), '%PDF-');
  assert.match(print.toString('latin1'), /MediaBox \[0 0 59\d(?:\.\d+)? 84\d/u);
});

test('three deadlines give three plans', () => {
  const [short, day, days] = [2, 24, 72].map((h) => plan({ left: h * 60, pages: 12 }));
  const size = (p) => [p.samples, p.rounds, p.conversions];
  assert.deepEqual(size(short), [1, 1, 1]);
  assert.deepEqual(size(day), [3, 2, 2]);
  assert.deepEqual(size(days), [4, 3, 3]);
  assert.deepEqual([short.wait, day.wait, days.wait], [false, true, true]);
  for (const p of [short, day, days]) assert.ok(p.fits && p.first < p.usable - p.reserve);
});

test('every plan keeps CROP and FACT, also one that is too short', () => {
  const dir = deck();
  for (const until of ['30m', '2h', '1d', '3d']) {
    const lines = deadline(dir, until).join('\n');
    assert.match(lines, /^never left out: ledger and check with every code, CROP and FACT among them$/mu, until);
  }
  const p = plan({ left: 60, pages: 12 });
  assert.equal(p.fits, false);
  assert.ok(p.pagesThatFit > 0 && p.pagesThatFit < 12);
  assert.ok(plan({ left: 60, pages: p.pagesThatFit }).fits);
});

test('a slow computer gets a smaller plan, from its own times', () => {
  const dir = deck();
  build(dir);
  assert.match(deadline(dir, '2h').join('\n'), /check 12 s \(not measured here yet\)/u);
  keepTime(dir, 'check', 1200, 12);
  assert.match(deadline(dir, '2h').join('\n'), /check 1200 s,/u);
  assert.ok(plan({ left: 120, pages: 12, times: { deliver: { seconds: 1800, pages: 12 } } }).rounds < plan({ left: 120, pages: 12 }).rounds);
});

test('the backup PDF is named when it is missing or older than a slide', () => {
  const dir = deck();
  build(dir);
  const line = () => deadline(dir, '2h').find((l) => l.startsWith('backup PDF'));
  assert.match(line(), /missing/u);
  writeFileSync(join(dir, 'out/deck.pdf'), '');
  assert.match(line(), /current/u);
  const later = statSync(join(dir, 'out/deck.pdf')).mtimeMs / 1000 + 60;
  utimesSync(join(dir, 'slides/03-loss.html'), later, later);
  assert.match(line(), /older than the slides/u);
});

test('a time is read as written, and one that has passed is refused', () => {
  const now = new Date(2027, 2, 1, 15, 0);
  assert.equal(+parseUntil('40m', now), +new Date(2027, 2, 1, 15, 40));
  assert.equal(+parseUntil('3d', now), +new Date(2027, 2, 4, 15, 0));
  assert.equal(+parseUntil('16:30', now), +new Date(2027, 2, 1, 16, 30));
  assert.equal(+parseUntil('14:30', now), +new Date(2027, 2, 2, 14, 30));
  assert.equal(+parseUntil('2027-03-02 09:00', now), +new Date(2027, 2, 2, 9, 0));
  assert.throws(() => parseUntil('2027-02-01', now), /has passed/u);
  assert.throws(() => parseUntil('soon', now), /--until takes/u);
});

test('status takes the deadline, and a check of the whole deck leaves its time', () => {
  const dir = deck();
  assert.equal(run('check', dir, '1').status, 0);
  assert.ok(!existsSync(join(dir, 'out/times.json')), 'one page says nothing about the deck');
  assert.equal(run('pdf', dir).status, 0);
  const r = run('status', dir, '--until', '3d');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^review rounds: 3$/mu);
  assert.match(r.stdout, /pdf \d+ s, /u);
  assert.doesNotMatch(run('status', dir).stdout, /until|review rounds/u);
  assert.equal(run('status', dir, '--until', 'soon').status, 1);
});
