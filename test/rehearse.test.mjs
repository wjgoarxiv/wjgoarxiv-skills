import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const skill = join(root, 'plugins/video-covers/skills/lit-typographic-motion');
const { planRehearsal, rehearsalHtml, REHEARSE } = await import(join(skill, 'engine/node/rehearse.mjs'));
const { readingFloor } = await import(join(skill, 'engine/core/text.mjs'));
const { checkAnswers } = await import(join(skill, 'engine/node/look.mjs'));
const { main, USAGE } = await import(join(skill, 'scripts/motion.mjs'));

const LONG = 'Hold still while the lights come up slowly';
// 8 s film. Line 0 sits in the first beat (3 s), line 1 in the third (2 s, under its floor); the second and last beats show no copy.
const treatment = (over = {}) => ({
  request: 'SECRET-REQUEST-WORDS about a lamp',
  durationSec: 8,
  beats: [
    { t0: 0, t1: 3, lines: [0] },
    { t0: 3, t1: 4, lines: [] },
    { t0: 4, t1: 6, lines: [1] },
    { t0: 6, t1: 8, lines: [] },
  ],
  copy: { source: 'invented', lines: ['Ship it', LONG] },
  ...over,
});

async function withDir(t, fn) {
  const out = mkdtempSync(join(tmpdir(), 'rehearse-'));
  try {
    if (t) writeFileSync(join(out, 'treatment.json'), JSON.stringify(t));
    return await fn(out);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

async function run(args) {
  let stdout = '';
  let stderr = '';
  const code = await main(args, { env: process.env, stdout: { write: (s) => { stdout += s; } }, stderr: { write: (s) => { stderr += s; } } });
  return { code, stdout, stderr };
}

test('two lines, one under its reading floor: exactly one short, the merged readable seconds and one gap', () => {
  const plan = planRehearsal(treatment());
  assert.deepEqual(plan.lines.map((l) => l.short), [false, true]);
  assert.equal(plan.lines[0].floorSec, readingFloor('Ship it', 'line'));
  assert.equal(plan.lines[1].floorSec, readingFloor(LONG, 'line'));
  assert.equal(plan.lines[1].visibleSec, 2);
  assert.equal(plan.readableSec, 5);
  assert.deepEqual(plan.readable, [{ start: 0, end: 3 }, { start: 4, end: 6 }]);
  assert.deepEqual(plan.gaps, [{ start: 3, end: 4, sec: 1 }]);
  assert.ok(Math.abs(plan.lines[1].wordsPerSec - 8 / 2) < 1e-9);
});

test('a beat that shows several lines reveals them in turn, over the share of the beat the timeline gives reveals', () => {
  const plan = planRehearsal(treatment({ beats: [{ t0: 0, t1: 4, lines: [0, 1] }, { t0: 4, t1: 8, lines: [] }] }));
  assert.equal(plan.lines[0].start, 0);
  assert.ok(Math.abs(plan.lines[1].start - REHEARSE.revealShare * 4 / 2) < 1e-9);
  assert.equal(plan.lines[1].end, 4);
  assert.equal(plan.readableSec, 4);
  assert.deepEqual(plan.gaps, []);
});

test('with no beat naming its lines, line k sits in beat k', () => {
  const t = treatment({ beats: [{ t0: 0, t1: 4 }, { t0: 4, t1: 8 }] });
  const plan = planRehearsal(t);
  assert.deepEqual(plan.lines.map((l) => [l.start, l.end]), [[0, 4], [4, 8]]);
  assert.throws(() => planRehearsal({ ...t, copy: { ...t.copy, lines: ['a b', 'c d', 'e f'] } }), (e) => e.code === 16 && /copy\.lines\[2\]/u.test(e.message));
});

test('the rehearse command prints one REHEARSE line per copy line and writes rehearsal.json', () => withDir(treatment(), async (out) => {
  const r = await run(['rehearse', '--out', out]);
  assert.equal(r.code, 0, r.stderr);
  const rows = r.stdout.split('\n').filter((l) => /^REHEARSE line /u.test(l));
  assert.equal(rows.length, 2);
  assert.equal(rows.filter((l) => /\bshort\b/u.test(l)).length, 1);
  assert.match(rows[1], /Hold still/u);
  const doc = JSON.parse(readFileSync(join(out, 'rehearsal.json'), 'utf8'));
  assert.equal(doc.schema, 'litclaude.motion-rehearsal/v1');
  assert.equal(doc.readableSec, 5);
  assert.equal(doc.gaps.length, 1);
  assert.equal(existsSync(join(out, 'rehearsal.html')), false, 'no page without --html');
  assert.match(r.stdout, /readable 5\.00 s/u);
}));

test('a line outside its beat exits 16 and names the line', async () => {
  const cases = [
    ['a beat that starts after the film ends', treatment({ beats: [{ t0: 0, t1: 3, lines: [0] }, { t0: 9, t1: 11, lines: [1] }] }), /copy\.lines\[1\]/u],
    ['a line no beat shows', treatment({ beats: [{ t0: 0, t1: 4, lines: [0] }, { t0: 4, t1: 8, lines: [] }] }), /copy\.lines\[1\]/u],
    ['a beat naming a line that does not exist', treatment({ beats: [{ t0: 0, t1: 4, lines: [0, 5] }, { t0: 4, t1: 8, lines: [1] }] }), /beats\[0\]\.lines.*5/su],
    ['a beat that ends before it starts', treatment({ beats: [{ t0: 0, t1: 3, lines: [0] }, { t0: 6, t1: 5, lines: [1] }] }), /copy\.lines\[1\]/u],
  ];
  for (const [name, t, pattern] of cases) {
    await withDir(t, async (out) => {
      const r = await run(['rehearse', '--out', out]);
      assert.equal(r.code, 16, name);
      assert.match(r.stderr, pattern, name);
      assert.equal(existsSync(join(out, 'rehearsal.json')), false, `${name}: nothing written`);
    });
  }
  await withDir(null, async (out) => assert.equal((await run(['rehearse', '--out', out])).code, 16, 'no treatment.json'));
});

test('--html writes a page of words only: no request text, every < escaped, no network, play, pause and a seek bar', () => withDir(treatment({ copy: { source: 'user', lines: ['Ship <b>it</b> & "go"', '</script><img src=x onerror=alert(1)>'] } }), async (out) => {
  const r = await run(['rehearse', '--out', out, '--html']);
  assert.equal(r.code, 0, r.stderr);
  const html = readFileSync(join(out, 'rehearsal.html'), 'utf8');
  assert.ok(!html.includes('SECRET-REQUEST-WORDS'), 'the request is not on the page');
  assert.ok(!html.includes('<b>') && !html.includes('<img'), 'copy is escaped');
  assert.equal(html.match(/<\/script>/gu).length, 1, 'one closing script tag');
  assert.ok(!/https?:\/\//u.test(html) && !/<(?:link|img|iframe|script src)/u.test(html), 'nothing from the network');
  assert.match(html, /type="range"/u);
  assert.match(html, />Play</u);
  assert.match(html, />Pause</u);
  const embedded = html.match(/const PLAN = (.*?);\n/su)[1];
  assert.equal(JSON.parse(embedded).lines[0].text, 'Ship <b>it</b> & "go"', 'the words survive the escaping');
  assert.match(r.stdout, /rehearsal\.html/u);
}));

test('rehearsalHtml shows the words and nothing else from the plan', () => {
  const html = rehearsalHtml(planRehearsal(treatment()));
  assert.match(html, /Ship it/u);
  assert.ok(!html.includes('SECRET'));
});

test('the usage text lists rehearse', () => {
  assert.match(USAGE, /motion\.mjs rehearse --out <dir>/u);
});

// ---- look round 1 needs the rehearsal ----

const FILES = ['stills/sheet.png', 'stills/beat-01.png', 'stills/beat-02.png', 'stills/board.png'];
const answers = () => Array.from({ length: 10 }, (_, i) => {
  const q = i + 1;
  return {
    q,
    verdict: q === 7 ? 'none' : [4, 8, 9].includes(q) ? 'no' : 'yes',
    frame: q === 10 ? 'stills/beat-02.png' : 'stills/beat-01.png',
    observed: `Observation number ${q}: the hero lands on the left third under warm key light.`,
    ...(q === 1 ? { by: 'blind', sentence: 'A small creature tries to catch something and finally does.' } : {}),
  };
});

function withBoard(fn) {
  const out = mkdtempSync(join(tmpdir(), 'rehearse-look-'));
  try {
    mkdirSync(join(out, 'stills'));
    for (const f of FILES) writeFileSync(join(out, f), 'x');
    writeFileSync(join(out, 'treatment.json'), JSON.stringify({ register: 'rich', story: { beat: 1 } }));
    writeFileSync(join(out, 'rehearsal.json'), JSON.stringify({ schema: 'litclaude.motion-rehearsal/v1', lines: [] }));
    const stills = { index: { files: FILES.map((file) => ({ file })), round: 1 } };
    return fn((doc, round = 1) => checkAnswers(doc, { round, stills: { index: { ...stills.index, round } }, out }), out);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}
const round1 = (extra = {}) => ({ viewed: FILES, answers: answers(), weakestBeat: 1, change: 'Moved the hop onto the beat.', firstLook: { sentence: 'A lamp warms up in a dark room.', by: 'blind' }, ...extra });

test('look refuses round 1 without a rehearsal, with a missing one, and records it when present', () => withBoard((check, out) => {
  assert.throws(() => check(round1()), /LOOK_REFUSED: round 1 needs the rehearsal/u);
  assert.throws(() => check(round1({ rehearsal: 'nowhere/rehearsal.json' })), /rehearsal.*not a file/su);
  assert.throws(() => check(round1({ rehearsal: 7 })), /round 1 needs the rehearsal/u);
  const rec = check(round1({ rehearsal: 'rehearsal.json' }));
  assert.equal(rec.rehearsal, 'rehearsal.json');
  assert.equal(check(round1({ rehearsal: join(out, 'rehearsal.json') })).rehearsal, join(out, 'rehearsal.json'));
}));

test('look needs the rehearsal in round 1 only', () => withBoard((check) => {
  const { weakestBeat, change, ...later } = round1();
  assert.equal(check(later, 2).rehearsal, undefined);
}));
