// The review rounds: what a round must hold, and when to stop.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { LENSES, decide, sections } from '../plugins/decks/skills/deck-director/scripts/lib/rounds.mjs';
import { make } from './fixtures/deck/make.mjs';

const CLI = fileURLToPath(new URL('../plugins/decks/skills/deck-director/scripts/deck.mjs', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'deck-rounds-'));
after(() => rmSync(tmp, { recursive: true, force: true }));

const PAGES = ['01-a', '02-b'];
const finding = (id, more = {}) => ({ id, pages: ['01-a'], lens: 'facts', claim: 'the value is wrong', evidence: 'page says 12, facts.json says 10', verdict: 'accepted', checked: 'opened facts.json', caused_by: '', ...more });
/** Round 1 with one accepted finding, then a round where `caused` of `accepted` findings come from it. */
const two = (caused, accepted) => [
  { round: 1, lenses: LENSES.filter((l) => l !== 'changed'), findings: [finding('a1')] },
  { round: 2, lenses: LENSES, findings: Array.from({ length: accepted }, (_, i) => finding(`b${i}`, { caused_by: i < caused ? 'a1' : '' })) },
];

test('six lenses; round one goes on, a round without an accepted finding ends the review', () => {
  assert.equal(LENSES.length, 6);
  assert.deepEqual(decide([], PAGES), { issues: [], stop: false, next: 1, share: 0, why: 'no round has run' });
  assert.equal(decide(two(0, 1).slice(0, 1), PAGES).stop, false);
  assert.equal(decide(two(0, 0), PAGES).stop, true);
});

test('49 % caused by earlier repairs goes on, 50 % stops', () => {
  const below = decide(two(49, 100), PAGES);
  assert.deepEqual([below.issues, below.stop, below.next, below.share], [[], false, 3, 0.49]);
  const at = decide(two(50, 100), PAGES);
  assert.deepEqual([at.issues, at.stop, at.share], [[], true, 0.5]);
  assert.match(at.why, /earlier repair/u);
});

test('refuted findings and questions to the owner do not count in the share', () => {
  const rounds = two(1, 1);
  rounds[1].findings.push(finding('c1'), finding('c2'), finding('c3', { verdict: 'refuted' }), finding('c4', { verdict: 'owner' }));
  assert.equal(decide(rounds, PAGES).share, 1 / 3);
});

test('round three is the last and round four is refused', () => {
  const three = [...two(0, 2), { round: 3, lenses: LENSES, findings: [finding('d1')] }];
  assert.deepEqual([decide(three, PAGES).issues, decide(three, PAGES).stop], [[], true]);
  const four = [...three, { round: 4, lenses: LENSES, findings: [] }];
  assert.match(decide(four, PAGES).issues.join('\n'), /round 4: three rounds are the limit/u);
});

test('a finding without evidence, a check or a verdict, and a round without a lens are named', () => {
  for (const [change, words] of [
    [(r) => { r[1].findings[0].evidence = ' '; }, /b0: no evidence/u],
    [(r) => { r[1].findings[0].checked = ''; }, /b0: .*checked/u],
    [(r) => { delete r[1].findings[0].verdict; }, /b0: verdict/u],
    [(r) => { r[1].findings[0].pages = ['09-x']; }, /b0: .*09-x/u],
    [(r) => { r[1].findings[0].lens = 'taste'; }, /b0: lens/u],
    [(r) => { r[1].findings[0].caused_by = 'b1'; }, /b0: caused_by/u],
    [(r) => { r[1].findings[1].id = 'a1'; }, /a1: .*twice/u],
    [(r) => { r[1].lenses = LENSES.filter((l) => l !== 'ten-seconds'); }, /round 2: .*ten-seconds/u],
    [(r) => { r[1].lenses = LENSES.filter((l) => l !== 'changed'); }, /round 2: .*changed/u],
    [(r) => { r[1].round = 3; }, /round 2/u],
    [(r) => { r[1] = null; }, /round 2/u],
  ]) {
    const rounds = two(0, 2);
    change(rounds);
    const d = decide(rounds, PAGES);
    assert.match(d.issues.join('\n'), words);
    assert.equal(d.stop, false);
  }
});

test('sections hold ten pages at most and as even as they can be', () => {
  const sizes = (n) => sections(Array.from({ length: n }, (_, i) => i)).map((s) => s.length);
  assert.deepEqual([sizes(7), sizes(10), sizes(18), sizes(38)], [[7], [10], [9, 9], [10, 10, 9, 9]]);
});

test('the command exits 1 until the review may stop, and lists the questions', () => {
  const dir = join(tmp, 'deck');
  make(dir);
  const run = () => spawnSync(process.execPath, [CLI, 'rounds', dir], { encoding: 'utf8' });
  const first = run();
  assert.equal(first.status, 1);
  assert.match(first.stdout, /readers: 01-cover to 06-uv; 07-mix to 12-closing/u);
  const rounds = two(1, 1);
  for (const f of rounds.flatMap((r) => r.findings)) f.pages = ['04-tank'];
  rounds[1].findings.push(finding('q1', { pages: ['04-tank'], verdict: 'owner', claim: 'is the tank built already?' }));
  writeFileSync(join(dir, 'rounds.json'), JSON.stringify(rounds));
  const last = run();
  assert.equal(last.status, 0, last.stdout + last.stderr);
  assert.match(last.stdout, /^round 2: 2 findings, 1 accepted, 0 refuted, 1 for the owner, 1 caused by an earlier repair \(100 %\)$/mu);
  assert.match(last.stdout, /^ask the owner: q1 04-tank: is the tank built already\?$/mu);
  assert.match(last.stdout, /^stop: /mu);
  writeFileSync(join(dir, 'rounds.json'), '{');
  assert.equal(run().status, 1);
});
