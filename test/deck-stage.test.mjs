import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Browser, findChrome } from '../plugins/decks/skills/deck-director/scripts/lib/browser.mjs';
import { make } from './fixtures/deck/make.mjs';

const CLI = fileURLToPath(new URL('../plugins/decks/skills/deck-director/scripts/deck.mjs', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'deck-stage-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
const run = (args, env = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
const noChrome = findChrome() ? false : 'Chrome is not installed';

const hand = (dir) => {
  const h = createHash('sha256');
  for (const d of ['slides', 'css', 'assets']) for (const f of readdirSync(join(dir, d)).sort()) h.update(`${d}/${f}`).update(readFileSync(join(dir, d, f)));
  return h.digest('hex');
};
const deck = (name) => {
  const dir = join(tmp, name);
  assert.equal(make(dir), 12);
  return dir;
};

test('init makes the folder once and refuses to touch a deck that exists', () => {
  const dir = join(tmp, 'fresh');
  assert.equal(run(['init', dir]).status, 0);
  for (const d of ['slides', 'css', 'assets', '.gitignore']) assert.ok(existsSync(join(dir, d)), d);
  assert.match(readFileSync(join(dir, 'css/base.css'), 'utf8'), /\.lead/u);
  assert.match(readFileSync(join(dir, '.gitignore'), 'utf8'), /^private\.json$/mu);
  writeFileSync(join(dir, 'slides/01-a.html'), 'mine');
  assert.equal(run(['init', dir]).status, 1);
  assert.equal(readFileSync(join(dir, 'slides/01-a.html'), 'utf8'), 'mine');
});

test('init keeps the ignore list and the base style of a folder that is already in use', () => {
  const dir = join(tmp, 'used');
  mkdirSync(join(dir, 'css'), { recursive: true });
  writeFileSync(join(dir, '.gitignore'), 'drafts/\nout/');
  writeFileSync(join(dir, 'css/base.css'), 'mine');
  const r = run(['init', dir]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(dir, '.gitignore'), 'utf8'), 'drafts/\nout/\nprivate.json\n.history/\n');
  assert.equal(readFileSync(join(dir, 'css/base.css'), 'utf8'), 'mine');
  assert.ok(existsSync(join(dir, 'story.md')));
});

test('twelve fragments give twelve slides in file order', () => {
  const dir = deck('order');
  const r = run(['build', dir]);
  assert.equal(r.status, 0, r.stderr);
  const html = readFileSync(join(dir, 'out/index.html'), 'utf8');
  assert.deepEqual([...html.matchAll(/<!-- (\S+\.html) -->/gu)].map((m) => m[1]), readdirSync(join(dir, 'slides')).sort());
  assert.equal(html.match(/<section\b/gu).length, 12);
});

test('two lanes build at once and hold only their own pages', async () => {
  const dir = join(tmp, 'lanes');
  assert.equal(run(['init', dir]).status, 0);
  for (const [f, lane] of [['01-a', 'a'], ['02-b', 'b'], ['03-a', 'a']]) writeFileSync(join(dir, `slides/${f}.html`), `<section class="slide" data-lane="${lane}"><p>${f}</p></section>`);
  for (const lane of ['a', 'b']) writeFileSync(join(dir, `css/${lane}.css`), `p { color: red; }`);
  const { spawn } = await import('node:child_process');
  const codes = await Promise.all(['a', 'b'].map((lane) => new Promise((done) => spawn(process.execPath, [CLI, 'build', dir, '--lane', lane]).on('close', done))));
  assert.deepEqual(codes, [0, 0]);
  const [a, b] = ['a', 'b'].map((l) => readFileSync(join(dir, `out/preview-${l}.html`), 'utf8'));
  assert.ok(a.includes('01-a') && a.includes('03-a') && !a.includes('02-b') && a.includes('css/a.css') && !a.includes('css/b.css'));
  assert.ok(b.includes('02-b') && !b.includes('01-a') && b.includes('css/b.css') && !b.includes('css/a.css'));
  assert.ok(!existsSync(join(dir, 'out/index.html')));
  assert.equal(run(['build', dir, '--lane', 'none']).status, 1);
});

test('a fragment with two sections, no slide class or stray markup is refused by name', () => {
  for (const [name, html] of [
    ['two', '<section class="slide">a</section><section class="slide">b</section>'],
    ['plain', '<section>a</section>'],
    ['stray', '<section class="slide">a</section><p>b</p>'],
  ]) {
    const dir = join(tmp, `bad-${name}`);
    mkdirSync(join(dir, 'slides'), { recursive: true });
    writeFileSync(join(dir, 'slides/01-x.html'), html);
    const r = run(['build', dir]);
    assert.equal(r.status, 1, name);
    assert.match(r.stderr, /slides\/01-x\.html/u);
    assert.ok(!existsSync(join(dir, 'out/index.html')));
  }
});

test('snapshot copies the hand-made files and never replaces an older copy', () => {
  const dir = deck('snap');
  writeFileSync(join(dir, 'story.md'), 'one');
  assert.equal(run(['snapshot', dir]).status, 0);
  writeFileSync(join(dir, 'story.md'), 'two');
  assert.equal(run(['snapshot', dir]).status, 0);
  assert.equal(readFileSync(join(dir, '.history/1/story.md'), 'utf8'), 'one');
  assert.equal(readFileSync(join(dir, '.history/2/story.md'), 'utf8'), 'two');
  assert.equal(readdirSync(join(dir, '.history/1/slides')).length, 12);
});

test('without Chrome pdf exits 2 with one line', () => {
  const r = run(['pdf', deck('nochrome')], { CHROME_PATH: '/nonexistent' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^BLOCKED: .+\n$/u);
});

test('an unknown command exits 2', () => assert.equal(run(['bake', tmp]).status, 2));

test('the PDF has twelve pages and no command changes a hand-made file', { skip: noChrome }, () => {
  const dir = deck('pdf');
  const before = hand(dir);
  for (const c of ['build', 'pdf', 'snapshot']) {
    const r = run([c, dir]);
    assert.equal(r.status, 0, r.stderr);
  }
  const text = readFileSync(join(dir, 'out/deck.pdf')).toString('latin1');
  assert.equal((text.match(/\/Type\s*\/Page\b(?!s)/gu) ?? []).length, 12);
  assert.match(text, /\/MediaBox\s*\[0 0 960(?:\.\d+)? 540(?:\.\d+)?\]/u);
  assert.equal(hand(dir), before);
});

test('keys and #n land on the right page, which fills the stage in Pretendard', { skip: noChrome }, async () => {
  const dir = deck('paging');
  assert.equal(run(['build', dir]).status, 0);
  const url = pathToFileURL(join(dir, 'out/index.html')).href;
  const browser = await Browser.launch();
  try {
    const page = await browser.page();
    const at = () => page.evaluate('[...document.querySelectorAll(".slide")].findIndex((s) => s.classList.contains("on")) + 1');
    await page.goto(`${url}#5`);
    assert.equal(await at(), 5);
    for (const [key, n] of [['ArrowRight', 6], ['ArrowLeft', 5], ['End', 12], ['ArrowRight', 12], ['Home', 1], ['PageDown', 2]]) {
      await page.key(key);
      assert.equal(await at(), n, key);
    }
    const seen = await page.evaluate(`(() => { const r = document.querySelector(".slide.on").getBoundingClientRect(), d = document.documentElement;
      return { box: [r.x, r.y, r.width, r.height], scroll: [d.scrollWidth, d.scrollHeight], fonts: [...document.fonts].map((f) => f.status), broken: [...document.images].filter((i) => !i.naturalWidth).length }; })()`);
    assert.deepEqual(seen, { box: [0, 0, 1280, 720], scroll: [1280, 720], fonts: ['loaded', 'loaded'], broken: 0 });
  } finally {
    await browser.close();
  }
});

test('counting numbers end on the written text, also when the page is left half way', { skip: noChrome }, async () => {
  const dir = deck('count');
  assert.equal(run(['build', dir]).status, 0);
  const browser = await Browser.launch();
  try {
    const page = await browser.page();
    await page.goto(`${pathToFileURL(join(dir, 'out/index.html')).href}#3`);
    const read = '[...document.querySelectorAll("[data-count]")].map((e) => e.textContent)';
    await page.key('ArrowRight');
    assert.deepEqual(await page.evaluate(read), ['9.6 m³', '6.0 m³']);
    await page.key('ArrowLeft');
    assert.deepEqual(await page.evaluate(`new Promise((r) => setTimeout(() => r(${read}), 450))`), ['9.6 m³', '6.0 m³']);
  } finally {
    await browser.close();
  }
});

test('an option in place of the deck folder prints the usage and makes nothing', () => {
  const r = spawnSync(process.execPath, [CLI, 'init', '--help'], { encoding: 'utf8', cwd: tmp });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /^usage:/u);
  assert.equal(existsSync(join(tmp, '--help')), false);
});
