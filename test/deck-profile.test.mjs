import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { png } from './fixtures/deck/make.mjs';
import { findChrome } from '../plugins/decks/skills/deck-director/scripts/lib/browser.mjs';
import { loadProfile, profileOf } from '../plugins/decks/skills/deck-director/scripts/lib/check.mjs';
import { PROFILES, lint } from '../plugins/decks/skills/deck-director/scripts/lib/ledger.mjs';
import { init } from '../plugins/decks/skills/deck-director/scripts/lib/stage.mjs';

// `profile: academic` in a lit-pptx deck: one title treatment throughout is accepted, while every
// other gate rule stays. Needs the office runtime, like the other tests that compile decks; without it they skip.
const root = new URL('..', import.meta.url).pathname;
const decks = join(root, 'plugins/decks');
const scripts = join(decks, 'skills/lit-pptx/scripts');
const director = join(decks, 'skills/deck-director');
const runtime = join(decks, 'lib/office-runtime.mjs');
const run = (cmd, args, opts = {}) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 300000, maxBuffer: 1 << 26, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' }, ...opts });
const status = JSON.parse(run(process.execPath, [runtime, 'status', '--json']).stdout || '{}');
const skip = status.node?.ready && status.python?.ready ? false : `needs the office runtime: node ${runtime} ensure`;
const scratch = () => realpathSync(mkdtempSync(join(tmpdir(), 'deck-profile-')));

const TOPICS = ['누수 현황', '탱크별 손실량', '밸브 사용 연수', '계측 지점 분포', '보수 대기 기간', '연도별 보수 비용', '점검 전후의 손실', '교체 우선순위', '필요 예산', '결과 요약'];
const page = (title, i) => `layout: figure-academic

## ${title}

![그림 ${i + 1}. 구간별 하루 손실, 출처: 시 상수도 자료 2025](assets/loss.png)

- 첫 구간에서 하루 ${120 + i}톤이 사라지며, 이 값은 여름에 더 커집니다
- 둘째 구간은 관이 짧아 손실이 작고, 해마다 거의 같은 값을 보입니다
- 셋째 구간은 새 관으로 바꾼 뒤에 손실이 절반으로 내려갔습니다`;
const source = (head, pages) => `---\ntonality: paper\n${head}title: 물 손실 보고\n---\n\n---\n${pages.join('\n---\n\n---\n')}\n---\n`;
const SAME = TOPICS.map(page);

function build(head, pages = SAME, dir = scratch()) {
  const file = join(dir, 'deck.md');
  mkdirSync(join(dir, 'assets'), { recursive: true });
  writeFileSync(join(dir, 'assets/loss.png'), png(1200, 900, () => [70, 110, 140]));
  writeFileSync(file, source(head, pages));
  const r = run(process.execPath, [join(scripts, 'compile-deck.js'), file, '--pptx', join(dir, 'deck.pptx')], { cwd: dir });
  return { code: r.status, out: `${r.stdout}${r.stderr}`, pptx: join(dir, 'deck.pptx') };
}
const gate = (pptx) => {
  const r = run('python3', [join(scripts, 'qa_deck.py'), pptx]);
  return { code: r.status, text: r.stdout, ...JSON.parse(r.stdout) };
};
const INSPECT = `
import json, sys
from pptx import Presentation
p = Presentation(sys.argv[1])
fills = sorted({c.get("val") for s in p.slides for c in s._element.iter("{http://schemas.openxmlformats.org/drawingml/2006/main}srgbClr")})
print(json.dumps({"titles": [x.name for s in p.slides for x in s.shapes if x.name.startswith("title@")], "subject": p.core_properties.subject, "colours": fills}))
`;
const inspect = (pptx) => JSON.parse(run(run(process.execPath, [runtime, 'python']).stdout.trim(), ['-c', INSPECT, pptx]).stdout);

test('ten same-frame pages fail without the profile and pass with it', { skip }, () => {
  const plain = build('');
  assert.equal(plain.code, 0, plain.out);
  const before = gate(plain.pptx);
  assert.notEqual(before.code, 0);
  assert.match(before.text, /OF-111/u);
  assert.doesNotMatch(inspect(plain.pptx).subject, /profile/u);

  const built = build('profile: academic\n');
  assert.equal(built.code, 0, built.out);
  const after = gate(built.pptx);
  assert.deepEqual(after.failure_reasons, []);
  assert.equal(after.code, 0);
  const { titles } = inspect(built.pptx);
  assert.equal(titles.length, 10);
  assert.equal(new Set(titles).size, 1);
});

test('a sentence as a title fails under the profile too', { skip }, () => {
  const built = build('profile: academic\n', [page('누수가 줄었습니다', 0), ...SAME.slice(1)]);
  assert.equal(built.code, 0, built.out);
  const r = gate(built.pptx);
  assert.notEqual(r.code, 0);
  assert.match(r.text, /OF-114/u);
});

test('pages of different layouts keep one title treatment too', { skip }, () => {
  const table = 'layout: table-insight\n\n## 구간별 손실\n\n| 구간 | 손실 |\n|---|---|\n| 가 | 12 |\n| 나 | 8 |\n| 다 | 5 |\n\n- 첫 구간이 가장 큽니다';
  const steps = 'layout: process\n\n## 점검 순서\n\n1. 압력을 잽니다\n2. 밤 유량을 봅니다\n3. 새는 곳을 찾습니다';
  const built = build('profile: academic\n', [...SAME.slice(0, 4), table, steps, ...SAME.slice(4, 8)]);
  assert.equal(built.code, 0, built.out);
  assert.equal(new Set(inspect(built.pptx).titles).size, 1);
});

test('overflow, contrast and a missing source still fail under the profile', { skip }, () => {
  const good = build('profile: academic\n');
  const python = run(process.execPath, [runtime, 'python']).stdout.trim();
  const break_ = (code) => {
    const out = good.pptx.replace('deck.pptx', `${Math.random().toString(36).slice(2)}.pptx`);
    const r = run(python, ['-c', `
import sys
from pptx import Presentation
from pptx.util import Pt, Emu
from pptx.dml.color import RGBColor
p = Presentation(sys.argv[1])
s = p.slides[2]
body = max((x for x in s.shapes if x.has_text_frame and not x.name.startswith("title@")), key=lambda x: len(x.text_frame.text))
${code}
p.save(sys.argv[2])
`, good.pptx, out]);
    assert.equal(r.status, 0, r.stderr);
    return gate(out);
  };
  const reasons = {
    overflow: break_('body.text_frame.paragraphs[0].runs[0].text = "길게 넘치는 문장입니다 " * 120'),
    contrast: break_('for q in body.text_frame.paragraphs:\n    for r in q.runs: r.font.color.rgb = RGBColor(0xF4, 0xF4, 0xF4)'),
    source: gate(build('profile: academic\n', SAME.map((p) => p.replace(', 출처: 시 상수도 자료 2025', ''))).pptx),
  };
  const wanted = { overflow: /overflow/iu, contrast: /contrast/iu, source: /source|evidence/iu };
  for (const [name, r] of Object.entries(reasons)) assert.ok(r.failure_reasons.some((x) => wanted[name].test(x)), `${name}: ${r.failure_reasons}`);
});

test('deck-tokens.json gives the colours; a weak or broken one stops the compile', { skip }, () => {
  const color = { ground: '#FFFFFF', ink: '#14202E', muted: '#51606F', line: '#CBD3DB', accent: '#0F6E64', accent2: '#8A4B12' };
  const attempt = (c) => {
    const dir = scratch();
    writeFileSync(join(dir, 'deck-tokens.json'), JSON.stringify({ color: c }));
    return build('profile: academic\ntokens: deck-tokens.json\n', SAME, dir);
  };
  const built = attempt(color);
  assert.equal(built.code, 0, built.out);
  assert.ok(inspect(built.pptx).colours.includes('14202E'));
  assert.deepEqual(gate(built.pptx).failure_reasons, []);
  const weak = attempt({ ...color, ink: '#C8C8C8' });
  assert.notEqual(weak.code, 0);
  assert.match(weak.out, /ink on ground/u);
  const empty = attempt({ ...color, accent: '' });
  assert.notEqual(empty.code, 0);
  assert.match(empty.out, /color\.accent/u);
});

test('an unknown profile stops the compile and names the known one', { skip }, () => {
  const r = build('profile: academy\n');
  assert.notEqual(r.code, 0);
  assert.match(r.out, /Unknown profile "academy".*academic/u);
});

test('the profile text covers every default, and its file only changes known thresholds', () => {
  const profile = JSON.parse(readFileSync(join(director, 'profiles/academic.json'), 'utf8'));
  const base = JSON.parse(readFileSync(join(director, 'profiles/default.json'), 'utf8'));
  for (const key of Object.keys(profile.check)) assert.ok(key in base, key);
  assert.ok(profile.size.body > profile.size.source);
  const text = readFileSync(join(director, 'references/profile-academic.md'), 'utf8');
  for (const head of ['Pictures', 'Empty space', 'Order of size', 'Emphasis', 'Sources', 'Logos', 'Words', 'Colour and line', 'Scope', 'Teaching scenes', 'Motion', 'Files']) assert.match(text, new RegExp(`^\\| ${head} \\|`, 'mu'), head);
});

const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const started = (profile) => {
  const dir = join(scratch(), 'talk');
  const r = run(process.execPath, [join(director, 'scripts/deck.mjs'), 'init', dir, ...(profile ? ['--profile', profile] : [])]);
  assert.equal(r.status, 0, r.stderr);
  return dir;
};

test('init starts each kind of talk with its own profile, sizes and look', () => {
  assert.deepEqual(PROFILES, ['academic', 'briefing', 'default', 'lecture']);
  const size = {};
  for (const [asked, name, look] of [[null, 'academic', false], ['academic', 'academic', false], ['default', 'default', false], ['lecture', 'lecture', true], ['briefing', 'briefing', true]]) {
    const dir = started(asked);
    assert.equal(profileOf(dir), name);
    assert.equal(existsSync(join(dir, 'css/profile.css')), look, name);
    size[name] = json(join(dir, 'deck-tokens.json')).size;
  }
  assert.deepEqual(size.academic, { title: 38, lead: 20, body: 15, label: 13, source: 12 });
  assert.ok(size.lecture.body > size.briefing.body && size.briefing.body > size.academic.body);
  assert.throws(() => init(join(scratch(), 'x'), { profile: 'loose' }), /no profile loose; there are academic, briefing, default, lecture/u);
});

test('lecture and briefing change only what differs, and academic stays as it was', () => {
  const base = loadProfile();
  for (const name of ['lecture', 'briefing']) {
    const { check } = json(join(director, `profiles/${name}.json`));
    assert.deepEqual(Object.keys(check).sort(), ['lead', 'nopic', 'small', 'thin']);
    const got = loadProfile(name);
    for (const key of Object.keys(base)) if (!(key in check)) assert.deepEqual(got[key], base[key], key);
    assert.equal(got.small.px, base.small.px);
    assert.ok(got.thin.fail < loadProfile('academic').thin.fail);
  }
  const { size, check } = json(join(director, 'profiles/academic.json'));
  assert.deepEqual(size, { title: 38, lead: 20, body: 15, label: 13, source: 12 });
  assert.deepEqual(check, { thin: { fail: 0.7, warn: 0.74, letters: 450, fewLetters: 300 }, nopic: { pictures: 3 }, lead: true });
});

test('a lecture shows a scene before its first table, a briefing asks for the decision first', () => {
  const order = (profile, ...bodies) => {
    const dir = started(profile);
    bodies.forEach((body, i) => writeFileSync(join(dir, `slides/0${i + 1}-page.html`), `<section class="slide" data-kind="content">${body}</section>`));
    return lint(dir).filter((l) => /scene|decision/u.test(l));
  };
  const table = '<table><tr><td>1</td></tr></table>';
  const scene = '<figure data-scene></figure>';
  const ask = '<div data-decision></div>';
  assert.match(order('lecture', '<p></p>', table, scene).join(), /^slides\/02-page\.html: a table before any scene/u);
  assert.deepEqual(order('lecture', scene, table), []);
  assert.deepEqual(order('lecture', '<p></p>'), []);
  assert.match(order('briefing', table, ask).join(), /^slides\/01-page\.html: the first content page asks for no decision/u);
  assert.deepEqual(order('briefing', ask, table), []);
  for (const other of [null, 'academic', 'default']) assert.deepEqual(order(other, table), []);
});

test('the page printed for each new profile passes its own check; small body text fails', { skip: findChrome() ? false : 'needs Chrome' }, () => {
  const blocks = (file) => [...readFileSync(join(director, 'references', file), 'utf8').matchAll(/```html\n([\s\S]*?)```/gu)].map((m) => m[1]);
  const [head] = blocks('page-layouts.md');
  for (const [name, least] of [['lecture', 20], ['briefing', 18]]) {
    const dir = started(name);
    const [body] = blocks(`profile-${name}.md`);
    writeFileSync(join(dir, 'slides/01-page.html'), `<section class="slide" data-kind="content">\n${head}${body}</section>\n`);
    for (const [i, f] of [...'abcd'].entries()) writeFileSync(join(dir, `assets/${f}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">${Array.from({ length: 108 }, (_, k) => `<rect x="${26 + (k % 12) * 29}" y="${20 + Math.floor(k / 12) * 29}" width="24" height="24" fill="hsl(${150 + i * 20} 40% ${35 + ((k * 7) % 40)}%)"/>`).join('')}</svg>`);
    writeFileSync(join(dir, 'facts.json'), JSON.stringify([{ id: 'best', value: 800, unit: '°C', pages: [], source: 's', quote: 'q', read: '2026-12-25', state: 'current' }]));
    const check = () => JSON.parse(run(process.execPath, [join(director, 'scripts/deck.mjs'), 'check', dir, '--json']).stdout);
    const good = check();
    assert.equal(good.profile, name);
    assert.deepEqual(good.findings.filter((f) => f.level === 'fail'), []);
    writeFileSync(join(dir, 'css/zz.css'), `.slide p[data-role="body"] { font-size: ${least - 1}px; }`);
    assert.ok(check().findings.some((f) => f.code === 'SMALL' && f.level === 'fail' && f.note.endsWith(`at least ${least}`)), name);
  }
});
