// deck-check in a real Chrome: the clean deck passes, every planted defect is found, and nothing else is.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../plugins/decks/skills/deck-director/scripts/lib/browser.mjs';
import { PLANTED, make } from './fixtures/deck/make.mjs';

const CLI = fileURLToPath(new URL('../plugins/decks/skills/deck-director/scripts/deck.mjs', import.meta.url));
const skip = findChrome() ? false : 'needs Chrome';
const tmp = mkdtempSync(join(tmpdir(), 'deck-check-'));
after(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }));

const run = (args, env = {}) => new Promise((resolve) => {
  const child = spawn(process.execPath, [CLI, ...args], { env: { ...process.env, ...env } });
  let out = '';
  let err = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { err += d; });
  child.on('close', (code) => resolve({ code, out, err }));
});
const deck = (name, plant) => {
  const dir = join(tmp, name);
  make(dir, plant);
  return dir;
};
const checked = async (dir, ...args) => {
  const r = await run(['check', dir, ...args, '--json']);
  assert.ok(r.out, r.err);
  return { ...JSON.parse(r.out), code: r.code };
};
const failures = (r) => r.findings.filter((f) => f.level === 'fail');
const lines = (list) => list.map((f) => `${f.page} ${f.code} ${f.where}: ${f.note}`).join('\n');

test('the clean deck passes within a minute', { skip }, async () => {
  const t0 = Date.now();
  const r = await checked(deck('clean'));
  assert.equal(lines(failures(r)), '');
  assert.equal(r.code, 0);
  assert.equal(r.pages, 12);
  assert.ok(Date.now() - t0 < 60000);
  assert.deepEqual(r.look, []);
});

test('the four page layouts pass the academic check as they are printed', { skip }, async () => {
  const text = readFileSync(new URL('../plugins/decks/skills/deck-director/references/page-layouts.md', import.meta.url), 'utf8');
  const [head, ...bodies] = [...text.matchAll(/```html\n([\s\S]*?)```/gu)].map((m) => m[1]);
  assert.equal(bodies.length, 4);
  const dir = join(tmp, 'layouts');
  assert.equal((await run(['init', dir])).code, 0);
  bodies.forEach((body, i) => writeFileSync(join(dir, `slides/0${i + 1}-layout.html`), `<section class="slide" data-kind="content">\n${head}${body}</section>\n`));
  for (const [i, f] of [...'abcdefgh'].entries()) writeFileSync(join(dir, `assets/${f}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280" width="400" height="280">${Array.from({ length: 117 }, (_, k) => `<rect x="${12 + (k % 13) * 29}" y="${12 + Math.floor(k / 13) * 29}" width="24" height="24" fill="hsl(${170 + i * 8} 40% ${35 + ((k * 7) % 40)}%)"/>`).join('')}</svg>`);
  writeFileSync(join(dir, 'facts.json'), JSON.stringify([{ id: 'best', value: 800, unit: '°C', pages: [], source: 's', quote: 'q', read: '2026-12-25', state: 'current' }]));
  const r = await checked(dir);
  assert.equal(r.profile, 'academic');
  assert.equal(lines(failures(r)), '');
});

test('a drawing that reaches the edge of its file is listed to look at and does not fail', { skip }, async () => {
  const dir = deck('baked');
  const file = join(dir, 'assets/filter.svg');
  writeFileSync(file, readFileSync(file, 'utf8').replace('</svg>', '<rect x="560" y="260" width="80" height="60" fill="#12343b"/></svg>'));
  const r = await checked(dir, '5');
  assert.deepEqual(r.look.map((l) => [l.page, l.code, l.where]), [['05-filter', 'BAKED', 'filter.svg']]);
  assert.equal(r.code, 0);
});

for (const code of PLANTED) {
  test(`a planted ${code} is found, and nothing else`, { skip }, async () => {
    const r = await checked(deck(code, code));
    assert.deepEqual([...new Set(failures(r).map((f) => f.code))], [code], lines(failures(r)));
    assert.equal(r.code, 1);
  });
}

test('all defects at once are all found', { skip }, async () => {
  const r = await checked(deck('all', 'all'));
  assert.deepEqual([...new Set(failures(r).map((f) => f.code))].sort(), [...PLANTED].sort(), lines(failures(r)));
  assert.equal(r.code, 1);
});

test('an exception with a reason is printed and does not fail; pages can be chosen', { skip }, async () => {
  const dir = deck('accepted', 'CROP');
  const file = join(dir, 'slides/02-house.html');
  writeFileSync(file, readFileSync(file, 'utf8').replace('<section', '<section data-ok="CROP: a detail on purpose"'));
  const r = await run(['check', dir, '2-3']);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^accepted 02-house CROP house\.svg: a detail on purpose$/mu);
  assert.match(r.out, /^check: pass, 2 pages, profile default/mu);
});

test('a built deck that reads its address only when it opens, and counts slowly, is checked too', { skip }, async () => {
  const dir = deck('once', 'CROP');
  assert.equal((await run(['build', dir])).code, 0);
  const file = join(dir, 'out/deck.js');
  const js = readFileSync(file, 'utf8');
  const old = js.replace('addEventListener("hashchange", fromHash);', '').replace('(performance.now() - t0) / 300', '(performance.now() - t0) / 1200');
  assert.notEqual(old, js);
  writeFileSync(file, old);
  const r = await checked(join(dir, 'out/index.html'));
  assert.equal(r.pages, 12);
  assert.deepEqual(failures(r).map((f) => [f.page, f.code]), [['2', 'CROP']], lines(failures(r)));
});

test('no Chrome and an unreadable deck exit 2', async () => {
  const none = await run(['check', deck('blocked')], { CHROME_PATH: join(tmp, 'none') });
  assert.equal(none.code, 2);
  assert.match(none.err, /^BLOCKED: Chrome was not found/u);
  assert.equal((await run(['check', join(tmp, 'nowhere')])).code, 2);
});
