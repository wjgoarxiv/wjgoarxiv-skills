// design:frontend-ui-ux library catalogue: the records, the search, the add and inline steps, the recipes.
// No network and no child process: the registry is a fake and every script runs in this process.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { staticFaults } from '../scripts/check-recipes.mjs';
import { USES, browserPick, checkRecords, groupCards, parsePage, pinReason, sharedRun, termsOf } from '../scripts/web-libraries.mjs';
import { main as addMain } from '../plugins/design/skills/frontend-ui-ux/scripts/add-library.mjs';
import { WORDS, findLibraries, loadCatalogue, main as findMain } from '../plugins/design/skills/frontend-ui-ux/scripts/find-library.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const SKILL = path.join(ROOT, 'plugins/design/skills/frontend-ui-ux');
const catalogue = JSON.parse(readFileSync(path.join(SKILL, 'data/web-libraries.json'), 'utf8'));
const byId = new Map(catalogue.libraries.map((record) => [record.id, record]));

// ---- the records -------------------------------------------------------------------------------------
test('every record passes the catalogue check', () => {
  assert.equal(catalogue.schema, 'litfamily.web-libraries/v1');
  assert.deepEqual(checkRecords(catalogue.libraries), []);
  assert.ok(new Set(catalogue.libraries.flatMap((record) => record.families)).size >= 10);
});

test('the check names the record and the fault', () => {
  const good = catalogue.libraries.find((record) => record.npm);
  const faults = (over) => checkRecords([{ ...good, ...over }]).join('\n');
  assert.equal(faults({}), '');
  assert.match(faults({ purpose: 'x'.repeat(161) }), new RegExp(`^${good.id}: purpose`, 'u'));
  assert.match(faults({ use_for: ['sparkles'] }), /use_for.*sparkles/u);
  assert.match(faults({ use_for: [] }), /use_for/u);
  assert.match(faults({ stack: 'angular' }), /stack/u);
  assert.match(faults({ tier: 'best' }), /tier/u);
  assert.match(faults({ single_file: true }), /single_file/u);
  assert.match(faults({ licence: 'Friendly-1.0' }), /licence "Friendly-1\.0"/u);
  assert.match(faults({ licence: 'MIT + Commons Clause', terms: { kind: 'free' } }), /terms/u);
  assert.match(faults({ licence: 'MPL-2.0', terms: { kind: 'conditions' } }), /terms.*note/u);
  assert.match(faults({ source: 'http://example.com' }), /source/u);
  assert.match(faults({ npm: { ...good.npm, version: '^1.0.0' } }), /version/u);
  assert.match(faults({ npm: { ...good.npm, integrity: 'sha1-abc' } }), /integrity/u);
  assert.match(checkRecords([good, good]).join('\n'), /twice/u);
});

test('terms: plain permissive licences are free, the others carry a condition, none at all is unclear', () => {
  for (const licence of ['MIT', 'Apache-2.0', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Zlib', '0BSD', 'Unlicense', 'CC0-1.0', 'MIT OR Apache-2.0']) assert.equal(termsOf(licence).kind, 'free', licence);
  for (const licence of ['MIT + Commons Clause', 'MPL-2.0', 'LGPL-2.1', 'CC-BY-4.0 (A. Author)', "GSAP Standard 'no charge' License", 'MIT (fonts OFL)', 'Aceternity License (free components; no redistribution as a library)']) {
    assert.equal(termsOf(licence).kind, 'conditions', licence);
    assert.ok(termsOf(licence).note, licence);
  }
  assert.equal(termsOf('').kind, 'unclear');
  assert.equal(termsOf('MIT', 'GPL-3.0').kind, 'unclear', 'two sources that disagree');
  assert.equal(termsOf('MIT (declared in README)').kind, 'free');
});

test('a run of twelve words from the source page is found, eleven is not', () => {
  const page = 'One two three four five six seven eight nine ten eleven twelve thirteen.';
  assert.match(sharedRun('Say one two three, four five six seven eight nine ten eleven twelve!', page), /^one two three/u);
  assert.equal(sharedRun('one two three four five six seven eight nine ten eleven', page), null);
});

test('the page parser groups several demos of one library into one record', () => {
  const card = (id, fw, name, install) => `<article class="card x" id="${id}" data-fw="${fw}" data-tags="svg text"><h3>${name} <span class="dt">A demo</span></h3><p class="tagline">Words of the site</p><div class="install"><code>${install}</code></div><pre>x</pre><div><a href="https://a.example/">site ↗</a><a href="https://www.npmjs.com/package/${install.split(' ').pop()}">npm ↗</a>MIT · v1.0.0</div></article>`;
  const cards = parsePage(`<h2><span>¶</span>Typography &amp; text</h2>${card('one', 'vanilla', 'Thing.js', 'npm i @acme/thing')}${card('two', 'react', 'Thing.js', 'npm i @acme/thing')}<h2>⚙Tactile &amp; odd widgets</h2>${card('three', 'css', 'Other', 'npm i @acme/react')}`);
  assert.equal(cards.length, 3);
  const groups = groupCards(cards);
  assert.deepEqual(groups.map((group) => [group.id, group.name, group.package, group.stack, group.demos, group.families]), [
    ['thing', 'Thing.js', '@acme/thing', 'vanilla', 2, ['typography']],
    ['other', 'Other', '@acme/react', 'css', 1, ['tactile']],
  ]);
  assert.equal(groups[0].licence, 'MIT');
});

test('a file that only Node can load is never picked for a page', () => {
  const pick = (code) => browserPick(new Map([['a.js', Buffer.from(code)]]), { js: 'a.js', stack: 'vanilla' });
  assert.equal(pick("'use strict';\n\nObject.defineProperty(exports, '__esModule', { value: true });\nwindow.x = 1;\nexports.default = 1;"), null);
  assert.equal(pick('const a = require("b");'), null);
  assert.equal(pick('import a from "b"; export default a;'), null);
  assert.deepEqual(pick('!function(t,e){"object"==typeof exports?module.exports=e():t.A=e()}(this,()=>1);').files, ['a.js']);
  assert.equal(pick('export default 7;').module, true);
});

// ---- the search --------------------------------------------------------------------------------------
const find = (text, options = {}) => findLibraries(loadCatalogue(), { text, ...options }).map((row) => row.record);
const QUERIES = [
  ['rolling number counter', 'number-flow'], ['숫자가 올라가는 효과', 'number-flow'],
  ['before and after photo comparison', 'img-comparison-slider'], ['전후 비교 슬라이더', 'img-comparison-slider'],
  ['smooth scrolling for a long page', 'lenis'], ['스크롤을 부드럽게', 'lenis'],
  ['light globe with markers', 'cobe'], ['지구본에 도시 표시', 'cobe'], ['글자에 형광펜 밑줄', 'rough-notation'],
  ['confetti when the order is paid', 'canvas-confetti'], ['결제하면 축하 폭죽', 'canvas-confetti'],
  ['hand-drawn underline on a word', 'rough-notation'], ['손그림 느낌의 다이어그램', 'roughjs'],
  ['toast notification', 'sonner', 'react'], ['알림 토스트', 'sonner', 'react'],
  ['bottom sheet drawer', 'vaul', 'react'], ['바텀시트', 'vaul', 'react'],
  ['show an audio waveform', 'wavesurfer-js'], ['책장 넘기는 소책자', 'page-flip'],
  ['windows 98 retro theme', '98-css'], ['네트워크 관계망 노드', 'sigma'],
];

test('the search speaks the catalogue tags', () => {
  assert.deepEqual(Object.keys(WORDS).sort(), [...USES].sort());
});

test('plain requests in English and Korean each find the expected library among at most five', () => {
  for (const [text, expected, stack] of QUERIES) {
    const ids = find(text, { stack }).map((record) => record.id);
    assert.ok(ids.length <= 5, text);
    assert.ok(ids.includes(expected), `${text}: ${ids.join(', ') || 'nothing'}`);
  }
});

test('a page without a framework never gets a framework entry, and quiet entries wait to be asked for', () => {
  for (const tag of USES) {
    for (const record of find('', { tags: [tag] })) {
      assert.ok(!['react', 'vue', 'svelte'].includes(record.stack), `${tag}: ${record.id}`);
      if (!['game', 'emulator', 'music'].includes(tag)) assert.notEqual(record.tier, 'search-only', `${tag}: ${record.id}`);
      assert.notEqual(record.terms.kind, 'unclear', `${tag}: ${record.id}`);
    }
  }
  assert.ok(find('phaser').some((record) => record.id === 'phaser'));
  assert.ok(find('a small arcade game').some((record) => record.use_for.includes('game')));
  assert.ok(find('', { tags: ['toast'], stack: 'react' }).some((record) => record.id === 'sonner'));
  assert.ok(find('', { tags: ['background'], singleFile: true }).every((record) => record.single_file === 'yes'));
});

test('the printed answer is short, and nonsense gives the kit instead of a library', () => {
  const run = (...args) => { const lines = []; const code = findMain(args, (line) => lines.push(...line.split('\n'))); return { code, lines }; };
  for (const [text, , stack] of QUERIES) assert.ok(run(text, ...(stack ? ['--stack', stack] : [])).lines.length <= 30, text);
  const none = run('zxqv blorf');
  assert.equal(none.code, 0);
  assert.match(none.lines.join('\n'), /Nothing in the catalogue fits.*kit/u);
  assert.match(run('show', 'lenis').lines.join('\n'), /pinned \d+\.\d+\.\d+/u);
  assert.throws(() => run('--for', 'sparkles'), /the tags are/u);
  assert.throws(() => run('--stack', 'angular', 'x'), /--stack/u);
});

// ---- add and inline ----------------------------------------------------------------------------------
// One ustar entry; type '2' is a link.
function tarEntry(name, body, type = '0') {
  const data = Buffer.from(body);
  const head = Buffer.alloc(512);
  head.write(name, 0, 100);
  head.write('0000644\0', 100);
  head.write(data.length.toString(8).padStart(11, '0') + ' ', 124);
  head.write('        ', 148);
  head.write(type, 156);
  head.write('ustar\0' + '00', 257);
  const sum = head.reduce((total, byte) => total + byte, 0);
  head.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
  return Buffer.concat([head, data, Buffer.alloc((512 - (data.length % 512)) % 512)]);
}
const pack = (...entries) => gzipSync(Buffer.concat([...entries, Buffer.alloc(1024)]));
const sha512 = (body) => `sha512-${createHash('sha512').update(body).digest('base64')}`;
const GOOD = pack(
  tarEntry('package/package.json', '{}'), tarEntry('package/LICENSE', 'MIT License -- Copyright A. Author'),
  tarEntry('package/dist/thing.js', 'window.thing = "</script>";'), tarEntry('package/dist/thing.css', '.t{background:url("./dot.svg")}'), tarEntry('package/dist/dot.svg', '<svg/>'),
);
const entry = (tgz = GOOD, over = {}) => ({ id: 'thing', name: 'Thing', licence: 'MIT', terms: { kind: 'free' }, stack: 'vanilla', source: 'https://a.example/thing', single_file: 'yes', npm: { name: '@acme/thing', version: '1.2.3', integrity: sha512(tgz), files: ['dist/thing.js', 'dist/thing.css'] }, ...over });
async function add(record, { tgz = GOOD, dir = mkdtempSync(path.join(tmpdir(), 'add-')), fetcher = async (url) => { asked.push(url); return tgz; } } = {}) {
  const asked = [];
  const lines = [];
  const code = await addMain(['add', record.id, '--dir', dir], { write: (line) => lines.push(line), records: [record], fetcher: async (url) => { asked.push(url); return fetcher === null ? tgz : fetcher(url); } }).catch((error) => { lines.push(String(error)); return 99; });
  return { code, dir, asked, text: lines.join('\n') };
}
const filesIn = (dir) => readdirSync(dir, { recursive: true }).map(String).filter((name) => statSync(path.join(dir, name)).isFile()).sort();

test('add takes the named files, what their styles point to and the licence, from the pinned package', async () => {
  const done = await add(entry(), { fetcher: null });
  assert.equal(done.code, 0, done.text);
  assert.deepEqual(done.asked, ['https://registry.npmjs.org/@acme/thing/-/thing-1.2.3.tgz']);
  assert.deepEqual(filesIn(done.dir), ['LICENSE', 'dist/dot.svg', 'dist/thing.css', 'dist/thing.js', 'library.json'].map((name) => path.join('vendor/thing', name)).sort());
});

test('add writes nothing when the hash, a path or the target is wrong, or there is no network', async () => {
  const refused = async (record, options) => { const done = await add(record, options); assert.equal(done.code, 2, done.text); return done; };
  const wrong = await refused(entry(GOOD, { npm: { ...entry().npm, integrity: sha512('other') } }), { fetcher: null });
  assert.match(wrong.text, /hash/u);
  assert.deepEqual(filesIn(wrong.dir), []);
  const evil = pack(tarEntry('package/../../evil', 'x'), tarEntry('package/dist/thing.js', 'x'), tarEntry('package/dist/thing.css', 'x'));
  assert.deepEqual(filesIn((await refused(entry(evil), { tgz: evil, fetcher: null })).dir), []);
  const link = pack(tarEntry('package/dist/thing.js', '', '2'), tarEntry('package/dist/thing.css', 'x'));
  assert.match((await refused(entry(link), { tgz: link, fetcher: null })).text, /dist\/thing\.js/u);
  const offline = await refused(entry(), { fetcher: async () => { throw new Error('no network'); } });
  assert.match(offline.text, /no network/u);
  const dir = mkdtempSync(path.join(tmpdir(), 'add-'));
  mkdirSync(path.join(dir, 'vendor/thing'), { recursive: true });
  writeFileSync(path.join(dir, 'vendor/thing/mine.js'), 'mine');
  await refused(entry(), { dir, fetcher: null });
  assert.deepEqual(filesIn(dir), [path.join('vendor/thing', 'mine.js')]);
  await refused(entry(GOOD, { npm: { ...entry().npm, files: ['../out.js'] } }), { fetcher: null });
});

test('add fetches nothing for an app with a package manager, an entry outside npm or one with unclear terms', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'add-'));
  writeFileSync(path.join(dir, 'package.json'), '{}');
  writeFileSync(path.join(dir, 'pnpm-lock.yaml'), '');
  const app = await add(entry(), { dir });
  assert.equal(app.code, 0);
  assert.match(app.text, /pnpm add --ignore-scripts --save-exact @acme\/thing@1\.2\.3/u);
  const outside = await add({ ...entry(), npm: undefined });
  assert.equal(outside.code, 2);
  assert.match(outside.text, /https:\/\/a\.example\/thing/u);
  const unclear = await add(entry(GOOD, { terms: { kind: 'unclear', note: 'no readable licence' } }));
  assert.equal(unclear.code, 2);
  for (const run of [app, outside, unclear]) { assert.deepEqual(run.asked, []); assert.equal(existsSync(path.join(run.dir, 'vendor')), false); }
  const conditions = await add(entry(GOOD, { licence: 'MPL-2.0', terms: { kind: 'conditions', note: 'changes stay open' } }), { fetcher: null });
  assert.match(conditions.text.split('\n')[0], /MPL-2\.0: changes stay open/u);
});

test('inline makes one file: code escaped, licence kept, library marked, modules mapped, no outside script', async () => {
  const { dir } = await add(entry(), { fetcher: null });
  const html = (body) => { const file = path.join(mkdtempSync(path.join(dir, 'p-')), '..', `page-${Math.random().toString(36).slice(2)}.html`); writeFileSync(file, body); return path.normalize(file); };
  const run = async (page, out = `${page}.out.html`) => { const lines = []; return { code: await addMain(['inline', page, '--out', out], { write: (line) => lines.push(line) }), out, text: lines.join('\n') }; };
  const page = html('<!doctype html><html><head><link rel="stylesheet" href="vendor/thing/dist/thing.css"><script defer src="./vendor/thing/dist/thing.js"></script></head><body><p>hi</p></body></html>');
  const done = await run(page);
  assert.equal(done.code, 0, done.text);
  const text = readFileSync(done.out, 'utf8');
  assert.match(text, /data-library="thing@1\.2\.3"/u);
  assert.match(text, /A\. Author/u);
  assert.ok(text.includes('window.thing = "<\\/script>"'));
  assert.ok(text.indexOf('window.thing') > text.indexOf('<p>hi</p>'), 'a deferred script still runs after the content');
  assert.match(text, /url\("data:image\/svg\+xml;base64,/u);
  assert.doesNotMatch(text, /(?:src|href)="\.?\/?vendor/u);
  assert.equal((await run(page, done.out)).code, 2, 'an existing file is kept');
  writeFileSync(path.join(dir, 'vendor/thing/dist/thing.js'), 'export default 7;');
  const mapped = await run(html('<html><head></head><body><script type="module">import thing from "./vendor/thing/dist/thing.js"; document.title = thing;</script></body></html>'));
  const module = readFileSync(mapped.out, 'utf8');
  assert.match(module, /<script type="importmap"[^>]*data-library="thing@1\.2\.3"[^>]*>\{"imports":\{"thing\/dist\/thing\.js":"data:text\/javascript;base64,/u);
  assert.match(module, /import thing from "thing\/dist\/thing\.js"/u);
  writeFileSync(path.join(dir, 'vendor/thing/dist/thing.js'), 'import { a } from "./part.js";export default a;');
  writeFileSync(path.join(dir, 'vendor/thing/dist/part.js'), 'export const a = 7;');
  const split = await run(html('<html><body><script type="module">import thing from "./vendor/thing/dist/thing.js"; thing;</script></body></html>'));
  const { imports } = JSON.parse(/importmap"[^>]*>(.*?)<\/script>/u.exec(readFileSync(split.out, 'utf8'))[1]);
  assert.deepEqual(Object.keys(imports).sort(), ['thing/dist/part.js', 'thing/dist/thing.js']);
  assert.match(Buffer.from(imports['thing/dist/thing.js'].split(',')[1], 'base64').toString(), /from "thing\/dist\/part\.js"/u);
  const remote = await run(html('<html><body><script src="https://cdn.example/x.js"></script></body></html>'));
  assert.equal(remote.code, 2);
  assert.equal(existsSync(remote.out), false);
});

// A page folder with these files; returns what inline did with page.html.
async function inlined(files, { libraries = [], outsideFiles = {} } = {}) {
  const top = mkdtempSync(path.join(tmpdir(), 'inline-'));
  const dir = path.join(top, 'site');
  const put = (base, set) => { for (const [name, body] of Object.entries(set)) { mkdirSync(path.dirname(path.join(base, name)), { recursive: true }); writeFileSync(path.join(base, name), body); } };
  put(dir, files);
  put(top, outsideFiles);
  for (const id of libraries) put(dir, { [`vendor/${id}/library.json`]: JSON.stringify({ id, version: '1.0.0', licence: 'MIT', source: 'https://a.example', files: [] }) });
  const lines = [];
  const out = path.join(top, 'out.html');
  const code = await addMain(['inline', path.join(dir, 'page.html'), '--out', out], { write: (line) => lines.push(line) });
  return { code, text: lines.join('\n'), html: existsSync(out) ? readFileSync(out, 'utf8') : null };
}

test('inline never takes a file from outside the page folder', async () => {
  const page = '<link rel="stylesheet" href="a.css">';
  for (const address of ['../secret.txt', '../site/../secret.txt']) {
    const done = await inlined({ 'page.html': page, 'a.css': `a{background:url(${address})}` }, { outsideFiles: { 'secret.txt': 'private' } });
    assert.equal(done.code, 2, address);
    assert.match(done.text, /outside/u);
    assert.equal(done.html, null);
  }
});

test('add does not follow a vendor folder that is a link', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'add-'));
  const elsewhere = mkdtempSync(path.join(tmpdir(), 'elsewhere-'));
  symlinkSync(elsewhere, path.join(dir, 'vendor'));
  const done = await add(entry(), { dir, fetcher: null });
  assert.equal(done.code, 2, done.text);
  assert.deepEqual(readdirSync(elsewhere), []);
});

test('inline refuses a page that still needs the network', async () => {
  const pages = {
    'a style block with an import': '<style>@import "https://fonts.example/a.css";</style>',
    'a style block with a remote image': '<style>a{background:url(https://img.example/a.png)}</style>',
    'an import map': '<script type="importmap">{"imports":{"three":"https://cdn.example/three.js"}}</script>',
    'a preloaded font': '<link rel="preload" as="font" href="https://fonts.example/a.woff2">',
    'a remote image': '<img alt="" src="https://img.example/a.png">',
    'a remote picture in a style attribute': '<p style="background:url(&quot;https://img.example/a.png&quot;)">x</p>',
    'an image inside a drawing': '<svg><image href="https://img.example/a.png"></image></svg>',
    'an object': '<object data="https://img.example/a.pdf"></object>',
    'an image button': '<input type="image" alt="go" src="https://img.example/a.png">',
    'an image set without spaces': '<img alt="" src="data:," srcset="a.png 1x,https://img.example/a.png 2x">',
    'a remote image for wide screens': '<img alt="" src="data:," srcset="data:, 1x, https://img.example/a.png 2x">',
    'a style file with an import': ['<link rel="stylesheet" href="a.css">', { 'a.css': '@import url(https://fonts.example/a.css);' }],
    'a module with a remote import': ['<script type="module" src="a.js"></script>', { 'a.js': 'import "https://cdn.example/x.js";' }],
  };
  for (const [name, value] of Object.entries(pages)) {
    const [body, files] = Array.isArray(value) ? value : [value, {}];
    const done = await inlined({ 'page.html': `<html><body>${body}</body></html>`, ...files });
    assert.equal(done.code, 2, name);
    assert.match(done.text, /network: \S+example/u, name);
    assert.equal(done.html, null, name);
  }
});

test('inline refuses what one file cannot resolve, and names it', async () => {
  const bare = await inlined({ 'page.html': '<script type="module">import { a } from "three"; a();</script>' });
  assert.equal(bare.code, 2);
  assert.match(bare.text, /"three"/u);
  const inside = await inlined({ 'page.html': '<script type="module">import a from "./vendor/thing/a.js"; a();</script>', 'vendor/thing/a.js': 'import b from "./gone.js"; export default b;' }, { libraries: ['thing'] });
  assert.equal(inside.code, 2);
  assert.match(inside.text, /gone\.js/u);
  const sheet = await inlined({ 'page.html': '<link rel="stylesheet" href="a.css">', 'a.css': '@import "b.css";', 'b.css': '' });
  assert.equal(sheet.code, 2);
  assert.match(sheet.text, /b\.css/u);
});

test('inline takes the files of a style block, and leaves text that only looks like an address alone', async () => {
  const done = await inlined({
    'page.html': '<style>@namespace svg url(http://www.w3.org/2000/svg); /* url(https://old.example/a.png) url(../../gone.png) */ a{background:url("dot.svg")}</style><a href="https://a.example">out</a><script>const t = \'<img src="https://img.example/a.png">\';</script><script type="module">/* import x from "three" */ document.title = "x";</script>',
    'dot.svg': '<svg/>',
  });
  assert.equal(done.code, 0, done.text);
  assert.match(done.html, /a\{background:url\("data:image\/svg\+xml;base64,/u);
});

test('inline does not refuse a page that is fine', async () => {
  const done = await inlined({
    'page.html': '<style>a{background:url(/img/dot.svg)}</style><script type="module">/* import x from "./old.js" */\nlet a = 1; // import x from "three"\nif (!globalThis.document) await import("fs");\na;</script>',
    'img/dot.svg': '<svg/>',
  });
  assert.equal(done.code, 0, done.text);
  assert.match(done.html, /image\/svg\+xml;base64/u);
  assert.match(done.text, /by name.*fs/u);
});

test('inline reads a library the way the browser does: no imports out of comments, no names out of strings', async () => {
  const done = await inlined({
    'page.html': '<style>a{background:url(%23dots)}</style><script type="module">import a from "./vendor/thing/a.js"; a;</script>',
    'vendor/thing/a.js': '/** @import { B } from "./b.js" */\nexport default { "@import": { syntax: "@import":{syntax:"x"} } };'.replace('"@import":{syntax:"x"}', '\'@import "<name>"\''),
    'vendor/thing/b.js': 'import "./gone.js";',
  }, { libraries: ['thing'] });
  assert.equal(done.code, 0, done.text);
  assert.doesNotMatch(done.html, /thing\/b\.js/u);
  assert.doesNotMatch(done.text, /not found/u);
});

test('inline puts late scripts last when the page leaves out its closing body tag', async () => {
  const done = await inlined({ 'page.html': '<p>start</p><script>const t = "</body>";</script><script defer src="late.js"></script><p>end</p>', 'late.js': 'window.late = 1;' });
  assert.equal(done.code, 0, done.text);
  assert.ok(done.html.indexOf('window.late') > done.html.indexOf('<p>end</p>'));
});

test('inline keeps every licence file whole', async () => {
  const long = `Apache License ${'word '.repeat(2000)}the last line`;
  const done = await inlined({ 'page.html': '<script src="vendor/thing/a.js"></script>', 'vendor/thing/a.js': '1', 'vendor/thing/LICENSE-MIT': long, 'vendor/thing/NOTICE': 'Copyright B. Author' }, { libraries: ['thing'] });
  assert.equal(done.code, 0, done.text);
  assert.match(done.html, /the last line/u);
  assert.match(done.html, /Copyright B\. Author/u);
});

test('inline puts late scripts before the real end of the body, and the import map outside comments', async () => {
  const done = await inlined({
    'page.html': '<html><head><!-- a <script> goes here --><script defer src="late.js"></script></head><body><script>const t = "</body>";</script><p>end</p><script type="module">import a from "./vendor/thing/a.js"; a;</script></body></html>',
    'late.js': 'window.late = 1;', 'vendor/thing/a.js': 'export default 1;',
  }, { libraries: ['thing'] });
  assert.equal(done.code, 0, done.text);
  assert.ok(done.html.indexOf('window.late') > done.html.indexOf('<p>end</p>'));
  assert.ok(done.html.indexOf('type="importmap"') > done.html.indexOf('goes here -->'));
});

test('a newer version is not pinned when its licence is missing or different', () => {
  const record = { ...entry(), tier: 'listed', npm: { name: 'a', version: '1.0.0' } };
  assert.equal(pinReason(record, { version: '1.1.0', licence: 'MIT' }), null);
  assert.match(pinReason(record, { version: '1.1.0', licence: null }), /licence/u);
  assert.match(pinReason(record, { version: '1.1.0', licence: 'BUSL-1.1' }), /BUSL-1\.1/u);
  assert.match(pinReason({ ...record, licence: 'MPL-2.0', terms: { kind: 'conditions' } }, { version: '1.1.0', licence: 'GPL-3.0' }), /GPL-3\.0/u);
  assert.match(pinReason({ ...record, tier: 'recipe' }, { version: '1.1.0', licence: 'MIT' }), /tested/u);
});

// ---- the recipes (the browser half is scripts/check-recipes.mjs) --------------------------------------
const RECIPES = path.join(SKILL, 'recipes');
test('every recipe passes the check that needs no browser, and its folder is what marks the entry', () => {
  const folders = readdirSync(RECIPES);
  assert.deepEqual(folders.flatMap((id) => staticFaults(path.join(RECIPES, id), byId.get(id))), []);
  assert.deepEqual(loadCatalogue().filter((record) => record.tier === 'recipe').map((record) => record.id).sort(), [...folders].sort());
});

test('the search names the file a recipe really has', () => {
  for (const id of ['lenis', 'vaul']) {
    let text = '';
    findMain(['show', id], (line) => { text += line; });
    const named = text.match(/recipe: (\S+)/u)?.[1];
    assert.ok(named && existsSync(path.join(SKILL, named)), `${id}: ${named}`);
  }
});

test('the recipe check names what is wrong', () => {
  const plant = (change) => {
    const dir = path.join(mkdtempSync(path.join(tmpdir(), 'recipe-')), 'lenis');
    mkdirSync(dir);
    for (const name of ['recipe.html', 'notes.md']) writeFileSync(path.join(dir, name), change(name, readFileSync(path.join(RECIPES, 'lenis', name), 'utf8')));
    return staticFaults(dir, byId.get('lenis')).join('\n');
  };
  const html = (from, to) => plant((name, text) => (name === 'recipe.html' ? text.replace(from, to) : text));
  const notes = (change) => plant((name, text) => (name === 'notes.md' ? change(text) : text));
  assert.equal(notes((text) => text), '');
  assert.match(html('vendor/lenis/dist/lenis.min.js', 'https://cdn.example/lenis.js'), /loads something from the network/u);
  assert.match(html('vendor/lenis/dist/lenis.min.js', 'vendor/lenis/dist/other.js'), /does not name/u);
  assert.match(html('var(--c-accent)', '#ff0066'), /own colours/u);
  assert.match(html('var(--c-accent)', 'var(--sp-3)'), /does not have: --sp-3/u);
  assert.match(html('ui/tokens.css', 'mine.css'), /does not use ui\/tokens\.css/u);
  assert.match(notes((text) => text.replace('Reduced motion:', 'Motion:')), /lacks "Reduced motion:"/u);
  assert.match(notes((text) => text + 'x\n'.repeat(20)), /longer than 25 lines/u);
});
