// design: a deck is judged in sections, and two pictures of a page can be held to a stated difference.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

const skills = new URL('../plugins/design/skills/', import.meta.url).pathname;
const { decide, decideDeck } = await import(join(skills, 'design-critique/scripts/score.mjs'));
const work = realpathSync(mkdtempSync(join(tmpdir(), 'design-deck-')));
after(() => rmSync(work, { recursive: true, force: true }));
const run = (script, ...args) => spawnSync(process.execPath, [join(skills, script), ...args], { encoding: 'utf8' });

const note = (page, id = page) => ({ id, page, text: 'The label is small.', evidence: { contract: `Message of page ${page}`, runtime: `page ${page}, left`, correction: 'Set it at 16 px.' } });
const section = (from, to, n) => ({ pages: [from, to], verdict: n ? 'fix' : 'ship', rejected: [], notes: Array.from({ length: n }, (_, i) => note(from + i)) });
const deck = (sections, over = {}) => ({ round: 1, pages: 18, sections, ...over });

test('five notes on each of two sections pass, six on one fail', () => {
  const good = join(work, 'good.json'); writeFileSync(good, JSON.stringify(deck([section(1, 9, 5), section(10, 18, 5)])));
  const bad = join(work, 'bad.json'); writeFileSync(bad, JSON.stringify(deck([section(1, 9, 6), section(10, 18, 0)])));
  const ok = run('design-critique/scripts/score.mjs', good);
  assert.equal(ok.status, 0, ok.stdout);
  assert.equal(JSON.parse(ok.stdout).stop, false);
  const no = run('design-critique/scripts/score.mjs', bad);
  assert.equal(no.status, 1);
  assert.deepEqual(JSON.parse(no.stdout).issues, ['section 1: at most 5 notes, not 6']);
});

test('sections have eight to ten pages, cover the deck once, and each note names its page', () => {
  const issues = (d) => decideDeck(d).issues.join('\n');
  assert.match(issues(deck([section(1, 11, 1), section(12, 18, 0)])), /at most 10 pages, not 11/u);
  assert.match(issues(deck([section(1, 5, 5), section(6, 9, 4), section(10, 14, 5), section(15, 18, 4)])), /4 sections for 18 pages/u);
  assert.match(issues(deck([section(1, 9, 1)])), /round 1 leaves out 9 pages/u);
  assert.match(issues(deck([section(1, 9, 1), section(9, 18, 1)])), /page 9 is in two sections/u);
  assert.match(issues(deck([{ ...section(1, 9, 1), notes: [note(12)] }, section(10, 18, 0)])), /note 1 names no page of the section/u);
  assert.equal(issues({ round: 1, pages: 5, sections: [section(1, 5, 2)] }), '');
});

test('round two holds the open section alone, needs its blind pair and then stops', () => {
  const again = (pair) => decideDeck(deck([{ ...section(1, 9, 1), pair }], { round: 2 }));
  assert.match(again(undefined).issues.join(), /blind pair/u);
  const won = again({ order: ['a', 'b'], previous: 'a', better: 'b' });
  assert.deepEqual([won.valid, won.stop, won.sections[0].accepted], [true, true, true]);
  assert.equal(decide({ round: 1, verdict: 'ship', notes: [], rejected: [] }).stop, true, 'a page round is as before');
});

function png(name, w, h, dark) {
  const rows = Buffer.concat(Array.from({ length: h }, (_, y) => Buffer.concat([Buffer.from([0]), ...Array.from({ length: w }, (_, x) => Buffer.from([...(y * w + x < dark ? [0, 0, 0] : [255, 255, 255]), 255]))])));
  const chunk = (type, data) => { const head = Buffer.alloc(4); head.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const sum = Buffer.alloc(4); sum.writeUInt32BE(crc32(body)); return Buffer.concat([head, body, sum]); };
  const size = Buffer.alloc(13); size.writeUInt32BE(w, 0); size.writeUInt32BE(h, 4); size.set([8, 6, 0, 0, 0], 8);
  const file = join(work, name);
  writeFileSync(file, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', size), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]));
  return file;
}

test('equal pictures exit 0; different ones exit 1 only with --max-diff', () => {
  const [a, b, c] = [png('a.png', 20, 10, 0), png('b.png', 20, 10, 20), png('c.png', 10, 10, 0)];
  const diff = (...args) => run('visual-qa/scripts/cli.mjs', 'image-diff', ...args);
  assert.equal(diff(a, a, '--max-diff', '0').status, 0);
  const plain = diff(a, b);
  assert.equal(plain.status, 0, plain.stderr);
  assert.equal('withinLimit' in JSON.parse(plain.stdout), false, 'the report without the option is as before');
  assert.equal(diff(a, b, '--max-diff', '0.05').status, 1, '10% of the pixels differ');
  assert.equal(diff(a, b, '--max-diff', '0.1').status, 0);
  assert.equal(diff(a, c, '--max-diff', '1').status, 1, 'another size is another picture');
  assert.equal(diff(a, b, '--max-diff').status, 2);
  assert.equal(diff(a, b, '--max-diff', '7').status, 2);
});
