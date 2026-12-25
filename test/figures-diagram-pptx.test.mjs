// lit-diagram-drawer: the curriculum layout, the centred arrow, deck colours and the PowerPoint file made of shapes.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { inflateRawSync } from 'node:zlib';

const skill = resolve('plugins/figures/skills/lit-diagram-drawer');
const { visualQuality } = await import(join(skill, 'scripts/visual-quality.mjs'));
const { applyTokens, readTokens } = await import(join(skill, 'scripts/apply-tokens.mjs'));
const { pptx, readDiagram, slide } = await import(join(skill, 'scripts/export-pptx.mjs'));
const work = mkdtempSync(join(tmpdir(), 'diagram-pptx-'));
after(() => rmSync(work, { recursive: true, force: true }));
const run = (script, ...args) => spawnSync(process.execPath, [join(skill, 'scripts', script), ...args], { encoding: 'utf8' });

const sample = join(skill, 'examples/09-curriculum-flow/after.html');
const course = readFileSync(sample, 'utf8');
const TOKENS = {
  color: { ground: '#ffffff', ink: '#1b2a2a', muted: '#55625f', line: '#cdd6d4', accent: '#0b7a75', accent2: '#c4572a' },
  font: { body: 'Noto Sans KR' },
};
const texts = (s) => [...s.matchAll(/<text\b[^>]*>([^<]+)<\/text>/gu)].map((m) => m[1]);
const count = (s, re) => [...s.matchAll(re)].length;

function part(buffer, name) {
  for (let at = 0; buffer.readUInt32LE(at) === 0x04034b50;) {
    const [size, label] = [buffer.readUInt32LE(at + 18), buffer.readUInt16LE(at + 26)];
    if (buffer.toString('utf8', at + 30, at + 30 + label) === name) return inflateRawSync(buffer.subarray(at + 30 + label, at + 30 + label + size)).toString('utf8');
    at += 30 + label + size;
  }
  return null;
}

test('a six-step course becomes 6 boxes, 5 connected arrows and all of its texts', () => {
  const out = join(work, 'course.pptx');
  const done = run('export-pptx.mjs', sample, '--out', out);
  assert.equal(done.status, 0, done.stderr);
  assert.match(done.stdout, /boxes=6 connected=5 lines=11 freeforms=0 texts=45 pictures=0/u);
  const xml = part(readFileSync(out), 'ppt/slides/slide1.xml');
  assert.deepEqual([...xml.matchAll(/<a:t>([^<]*)<\/a:t>/gu)].map((m) => m[1]).sort(), texts(course).sort());
  assert.equal(count(xml, /<p:grpSp>/gu), 6);
  assert.equal(count(xml, /<a:stCxn id="\d+" idx="3"\/><a:endCxn id="\d+" idx="1"\/>/gu), 5);
  assert.equal(count(xml, /<p:ph type="title"\/>/gu), 1);
  const ids = [...xml.matchAll(/<p:cNvPr id="(\d+)"/gu)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length, 'every shape has its own number');
  const checker = resolve('plugins/decks/lib/ooxml_integrity.py');
  const checked = spawnSync('python3', [checker, out], { encoding: 'utf8' });
  // Without python-pptx the checker cannot reopen the file; the rest of its checks still count.
  if (!/python-pptx/u.test(checked.stdout + checked.stderr)) assert.equal(checked.status, 0, checked.stdout + checked.stderr);
});

test('a centred arrow passes; off centre, touching or off the middle line it fails', () => {
  const codes = (s) => visualQuality(s, { enforceCanvas: true }).issues;
  assert.deepEqual(codes(course), []);
  const first = '<line x1="228" y1="400" x2="252" y2="400"';
  assert.ok(course.includes(first));
  const moved = (line) => codes(course.replace(first, line)).filter((c) => c.startsWith('GAP_ARROW')).map((c) => c.split(' ')[0]);
  assert.deepEqual(moved('<line x1="229" y1="400" x2="253" y2="400"'), []);
  assert.deepEqual(moved('<line x1="230" y1="400" x2="254" y2="400"'), ['GAP_ARROW_OFF_CENTRE']);
  assert.deepEqual(moved('<line x1="222" y1="400" x2="258" y2="400"'), ['GAP_ARROW_TOUCHES']);
  assert.deepEqual(moved('<line x1="228" y1="410" x2="252" y2="410"'), ['GAP_ARROW_OFF_AXIS']);
  assert.ok(codes(course.replaceAll(' data-gap-arrow="true"', '')).some((c) => c.startsWith('ARROWHEAD_TIP_MISSED_TARGET')), 'an ordinary arrow still has to reach its box');
});

test('the curriculum layout needs one marked step, named in words, and every arrow', () => {
  const type = (s) => { const f = join(work, 'c.html'); writeFileSync(f, s); return run('verify-type.mjs', '--type=process', f); };
  assert.equal(type(course).status, 0);
  assert.match(type(course.replace(' data-focal="true"', '')).stderr, /CURRICULUM_FOCAL_COUNT 0/u);
  assert.match(type(course.replace(/ data-focal-label="[^"]*"/u, '')).stderr, /CURRICULUM_FOCAL_UNNAMED/u);
  assert.match(type(course.replace(/<line [^>]*data-from[^>]*\/>/u, '')).stderr, /CURRICULUM_ARROW_MISSING/u);
});

test('deck colours: only token colours and their washes remain, and three hues are refused', () => {
  const s = applyTokens(course, TOKENS);
  const wash = '#ddecec';
  const svg = s.match(/<svg[\s\S]*<\/svg>/u)[0];
  const used = new Set(svg.match(/#[0-9a-f]{6}\b/giu));
  for (const c of used) assert.ok([...Object.values(TOKENS.color), wash].includes(c), c);
  assert.ok(used.has(TOKENS.color.accent) && !used.has(TOKENS.color.accent2));
  assert.deepEqual(texts(s), texts(course));
  assert.deepEqual(visualQuality(s, { enforceCanvas: true }).issues, []);
  const many = course.replace('stroke="#ccd2ce"', 'stroke="#4a5ba8"').replace('fill="#ffffff"', 'fill="#2e7d7a"');
  assert.throws(() => applyTokens(many, TOKENS), /TOKENS_TOO_FEW_ACCENTS/u);
  const file = join(work, 'bad.json');
  writeFileSync(file, JSON.stringify({ ...TOKENS, color: { ...TOKENS.color, ink: 'black' } }));
  assert.throws(() => readTokens(file), /color\.ink/u);
  const xml = part(pptx(readDiagram(s), { title: 'T', tokens: TOKENS }).buffer, 'ppt/slides/slide1.xml');
  assert.deepEqual([...new Set([...xml.matchAll(/typeface="([^"]*)"/gu)].map((m) => m[1]))], ['Noto Sans KR']);
});

const drawing = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400"><title>T</title><defs><marker id="m" markerWidth="10" markerHeight="10" refX="0" refY="5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L10 5 L0 10 z"/></marker></defs><rect width="600" height="400" fill="#ffffff"/><rect x="0" y="0" width="100" height="60" fill="#eeeeee" data-node-id="A"/><rect x="300" y="200" width="100" height="60" fill="#eeeeee" data-node-id="B"/>${body}</svg>`;

test('bends become connectors that start and end where the drawing does', () => {
  const xml = (d) => slide(readDiagram(drawing(`<path d="${d}" fill="none" stroke="#000000" stroke-width="2" marker-end="url(#m)" data-from="A" data-to="B"/>`))).xml.match(/<p:cxnSp>.*?<\/p:cxnSp>/u)[0];
  const px = (v) => v * 9525;
  // 50,60 down to 230, right to the box: the tip lies 10 past the end of the path
  const down = xml('M50 60 V230 H290');
  assert.match(down, /rot="5400000" flipV="1"/u);
  assert.match(down, /prst="bentConnector2"/u);
  assert.match(down, /idx="2"\/><a:endCxn id="\d+" idx="1"/u);
  assert.match(down, new RegExp(`<a:off x="${px(90)}" y="${px(20)}"/><a:ext cx="${px(170)}" cy="${px(250)}"/>`, 'u'));
  const across = xml('M100 30 H150 V230 H290');
  assert.match(across, /prst="bentConnector3"><a:avLst><a:gd name="adj1" fmla="val 25000"/u);
  assert.match(across, new RegExp(`<a:off x="${px(100)}" y="${px(30)}"/><a:ext cx="${px(200)}" cy="${px(200)}"/>`, 'u'));
});

test('what has no shape is named, a message between lifelines is not tied to a box, and unsafe input is refused', () => {
  const odd = readDiagram(drawing('<rect x="450" y="50" width="50" height="50" fill="url(#g)"/><text x="10" y="300" transform="rotate(-90 10 300)">up</text><path d="M100 30 C200 30 200 230 290 230" fill="none" stroke="#000000" marker-end="url(#m)" data-from="A" data-to="B"/><line x1="50" y1="150" x2="340" y2="150" stroke="#000000" data-from="A" data-to="B"/>'));
  const made = slide(odd);
  assert.deepEqual(made.notes.map((n) => n.split(' ')[0]), ['PICTURE', 'PICTURE', 'UNCONNECTED']);
  assert.deepEqual([made.counts.pictures, made.counts.freeforms, made.counts.connected], [2, 1, 0]);
  assert.doesNotMatch(made.xml, /stCxn/u);
  assert.throws(() => readDiagram(drawing('<image href="https://example.com/a.png" width="9" height="9"/>')), /OFFICE_UNSAFE/u);
  assert.throws(() => readDiagram(drawing('<style>rect{fill:red}</style>')), /STYLE_SHEET_IN_SVG/u);
  assert.match(slide(readDiagram(drawing('<text x="9" y="99">a &lt; b &amp; c</text>'))).xml, /<a:t>a &lt; b &amp; c<\/a:t>/u);
});

test('every bundled example and template still passes', () => {
  const all = run('verify-all.mjs');
  assert.equal(all.status, 0, all.stdout.slice(-600));
  assert.equal(JSON.parse(all.stdout).afterExamples, 9);
  assert.equal(run('verify-brief.mjs').status, 0);
});
