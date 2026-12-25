// The notes tool: the local server, the ledger behind it, and the page script in a real Chrome.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Browser, findChrome } from '../plugins/decks/skills/deck-director/scripts/lib/browser.mjs';
import { TYPES, readNotes } from '../plugins/decks/skills/deck-director/scripts/lib/notes.mjs';
import { serve } from '../plugins/decks/skills/deck-director/scripts/lib/notes-server.mjs';
import { build } from '../plugins/decks/skills/deck-director/scripts/lib/stage.mjs';
import { make } from './fixtures/deck/make.mjs';

const CLI = fileURLToPath(new URL('../plugins/decks/skills/deck-director/scripts/deck.mjs', import.meta.url));
const skip = findChrome() ? false : 'needs Chrome';
const tmp = mkdtempSync(join(tmpdir(), 'deck-notes-'));
after(() => rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }));

const run = (...args) => new Promise((resolve) => {
  const child = spawn(process.execPath, [CLI, ...args]);
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  child.on('close', (code) => resolve({ code, out }));
});
const deck = (name, plant) => {
  const dir = join(tmp, name);
  make(dir, plant);
  return dir;
};
const note = (id, page, more = {}) => ({ id, page, path: ':scope > figure:nth-of-type(1) > img:nth-of-type(1)', tag: 'img', content: '../assets/house.svg', selected: '', note: 'mend this', type: '', ...more });
/** fetch cannot set Host, so this one goes through node:http. */
const call = (s, { path = '/notes', method = 'GET', body, headers = {} } = {}) => new Promise((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port: s.port, path, method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...headers } }, (res) => {
    let text = '';
    res.on('data', (d) => { text += d; });
    res.on('end', () => resolve({ status: res.statusCode, text, headers: res.headers }));
  });
  req.on('error', reject);
  req.end(typeof body === 'object' ? JSON.stringify(body) : body);
});
const post = (s, body, headers) => call(s, { method: 'POST', body, headers });
const mustEdit = (file, from, to) => {
  const old = readFileSync(file, 'utf8');
  const next = old.replace(from, to);
  assert.notEqual(next, old);
  writeFileSync(file, next);
};
const until = async (f, what) => {
  for (let i = 0; i < 100; i++) {
    if (await f()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.fail(what);
};

test('the server saves, edits and deletes a note and refuses everything foreign', async () => {
  const dir = deck('server');
  build(dir);
  writeFileSync(join(tmp, 'secret.txt'), 'secret');
  symlinkSync(join(tmp, 'secret.txt'), join(dir, 'assets/link.txt'));
  const s = await serve(dir, { pictures: false });
  try {
    assert.equal(s.server.address().address, '127.0.0.1');
    assert.notEqual(s.port, 8733);
    assert.equal((await post(s, { save: note('aaaa', '02-house') })).status, 200);
    assert.equal((await post(s, { save: note('aaaa', '02-house', { note: 'changed' }) })).status, 200);
    assert.deepEqual(readNotes(dir).map((n) => [n.id, n.note, n.state]), [['aaaa', 'changed', 'open']]);
    assert.equal(JSON.parse((await call(s)).text).length, 1);

    const own = `http://127.0.0.1:${s.port}`;
    assert.equal((await post(s, { save: note('bbbb', '02-house') }, { origin: own })).status, 200);
    for (const [what, status, options] of [
      ['foreign host', 403, { headers: { host: 'evil.test' } }],
      ['foreign host, right port', 403, { headers: { host: `evil.test:${s.port}` } }],
      ['foreign origin', 403, { headers: { origin: 'http://evil.test' } }],
      ['another local port', 403, { headers: { origin: 'http://127.0.0.1:1' } }],
      ['foreign origin writes', 403, { method: 'POST', body: { del: 'aaaa' }, headers: { origin: 'null' } }],
      ['wrong type', 415, { method: 'POST', body: '{}', headers: { 'content-type': 'text/plain' } }],
      ['too large', 413, { method: 'POST', body: { save: note('cccc', '02-house', { note: 'x'.repeat(200000) }) } }],
      ['broken JSON', 400, { method: 'POST', body: '{bad' }],
      ['null', 400, { method: 'POST', body: 'null' }],
      ['an id that is a path', 400, { method: 'POST', body: { save: note('../../x', '02-house') } }],
      ['a page that is a path', 400, { method: 'POST', body: { save: note('cccc', '../02-house') } }],
      ['an unknown type', 400, { method: 'POST', body: { save: note('cccc', '02-house', { type: 'taste' }) } }],
      ['a note without text', 400, { method: 'POST', body: { save: note('cccc', '02-house', { note: ' ' }) } }],
      ['done from the page', 400, { method: 'POST', body: { state: { id: 'aaaa', state: 'done' } } }],
      ['another method', 405, { method: 'PUT' }],
      ['outside the deck', 404, { path: '/assets/..%2f..%2fsecret.txt' }],
      ['a link that leaves the deck', 404, { path: '/assets/link.txt' }],
      ['a ledger', 404, { path: '/private.json' }],
      ['a ledger through a served folder', 404, { path: '/out/..%2fprivate.json' }],
      ['a bad escape', 400, { path: '/%' }],
    ]) assert.equal((await call(s, options)).status, status, what);
    assert.equal(readNotes(dir).length, 2);

    assert.equal((await call(s, { path: '/assets/house.svg' })).status, 200);
    assert.equal((await call(s, { path: '/' })).headers.location, '/out/index.html?feedback');
    assert.match((await call(s, { path: '/out/index.html?feedback' })).text, /<script src="\/notes\.js"/u);
    assert.doesNotMatch((await call(s, { path: '/out/index.html' })).text, /notes\.js/u);
    assert.doesNotMatch(readFileSync(join(dir, 'out/index.html'), 'utf8'), /notes\.js/u);

    assert.equal((await post(s, { state: { id: 'aaaa', state: 'hold' } })).status, 200);
    assert.equal(readNotes(dir)[0].state, 'hold');
    assert.equal((await post(s, { del: 'aaaa' })).status, 200);
    assert.deepEqual(readNotes(dir).map((n) => n.id), ['bbbb']);
  } finally {
    await s.close();
  }
});

test('writers in two processes lose no note', async () => {
  const dir = deck('race');
  const s = await serve(dir, { pictures: false });
  try {
    await post(s, { save: note('mark', '02-house') });
    const marks = Array.from({ length: 4 }, () => run('notes', dir, '--mark', 'mark', '--state', 'ask', '--say', 'which one?'));
    for (let i = 0; i < 40; i++) assert.equal((await post(s, { save: note(`n${100 + i}`, '03-loss') })).status, 200);
    for (const m of await Promise.all(marks)) assert.equal(m.code, 0, m.out);
    assert.equal(readNotes(dir).length, 41);
    assert.equal(readNotes(dir).find((n) => n.id === 'mark').state, 'ask');
  } finally {
    await s.close();
  }
});

test('wrong use is refused by name, and a broken ledger is left alone', async () => {
  assert.equal(Object.keys(TYPES).length, 11);
  const dir = deck('wrong');
  writeFileSync(join(dir, 'notes.json'), JSON.stringify([{ ...note('aaaa', '02-house'), state: 'open' }]));
  for (const [args, words] of [
    [['--mark', 'zzzz', '--state', 'hold'], /no note zzzz/u],
    [['--mark', 'aaaa', '--state', 'fixed'], /open, done, ask, hold/u],
    [['--mark', 'aaaa', '--type', 'taste'], /material/u],
    [['--mark', 'aaaa', '--code', 'NICE'], /NICE/u],
    [['--mark', 'aaaa', '--state', 'done'], /needs a type/u],
    [['--mark', 'aaaa', '--state', 'ask'], /--say/u],
  ]) {
    const r = await run('notes', dir, ...args);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, words);
  }
  writeFileSync(join(dir, 'notes.json'), '{broken');
  assert.equal((await run('notes', dir, '--open')).code, 1);
  assert.equal(readFileSync(join(dir, 'notes.json'), 'utf8'), '{broken');
});

test('--open counts what is open or asked, and ends at zero', async () => {
  const dir = deck('open');
  assert.equal((await run('notes', dir, '--open')).code, 0);
  const rows = ['open', 'ask', 'hold', 'done'].map((state, i) => ({ ...note(`id0${i}`, '02-house'), state }));
  writeFileSync(join(dir, 'notes.json'), JSON.stringify(rows));
  const r = await run('notes', dir, '--open');
  assert.equal(r.code, 1);
  assert.match(r.out, /^2 open, 1 on hold$/mu);
  assert.match(r.out, /id00 02-house/u);
  assert.doesNotMatch(r.out, /id03/u);
  writeFileSync(join(dir, 'notes.json'), JSON.stringify(rows.slice(2)));
  assert.equal((await run('notes', dir, '--open')).code, 0);
});

test('a note goes from saved to done with two pictures; the twin page is swept; a relapse is caught', { skip }, async () => {
  const dir = deck('life', 'CROP');
  const twin = join(dir, 'slides/05-filter.html');
  const cut = (img) => `<div style="width:696px;height:496px;overflow:hidden">${img.replace('<img', '<img style="width:900px;height:641px;max-width:none"')}</div>`;
  mustEdit(twin, /<img[^>]*>/u, cut);
  build(dir);
  const file = join(dir, 'slides/02-house.html');
  const broken = readFileSync(file, 'utf8');
  const picture = (id, when) => join(dir, 'notes', `${id}-${when}.png`);
  const s = await serve(dir);
  try {
    const path = ':scope > figure:nth-of-type(1) > div:nth-of-type(1) > img:nth-of-type(1)';
    await post(s, { save: note('crop1', '02-house', { type: 'crop', path }) });
    await until(() => existsSync(picture('crop1', 'before')), 'the picture before');
    assert.equal((await call(s, { path: '/notes/crop1-before.png' })).headers['content-type'], 'image/png');
  } finally {
    await s.close();
  }

  const early = await run('notes', dir, '--mark', 'crop1', '--state', 'done');
  assert.equal(early.code, 1, early.out);
  assert.match(early.out, /still fails CROP/u);
  assert.equal(readNotes(dir)[0].state, 'open');

  assert.match((await run('notes', dir, '--sweep')).out, /no type has come up twice/u);
  writeFileSync(join(dir, 'notes.json'), JSON.stringify([...readNotes(dir), { ...note('crop2', '02-house', { type: 'crop' }), state: 'open' }]));
  const sweep = await run('notes', dir, '--sweep');
  assert.equal(sweep.code, 1, sweep.out);
  assert.match(sweep.out, /05-filter CROP/u);
  assert.doesNotMatch(sweep.out, /02-house CROP/u);
  writeFileSync(join(dir, 'notes.json'), JSON.stringify(readNotes(dir).filter((n) => n.id !== 'crop2')));

  mustEdit(file, /<div style="width:696px[^>]*>(<img)[^>]*?( src=[^>]*>)<\/div>/u, '$1$2');
  const done = await run('notes', dir, '--mark', 'crop1', '--state', 'done');
  assert.equal(done.code, 0, done.out);
  const [a, b] = ['before', 'after'].map((w) => readFileSync(picture('crop1', w)));
  assert.equal(a.subarray(1, 4).toString(), 'PNG');
  assert.ok(!a.equals(b), 'the two pictures differ');
  assert.equal((await run('notes', dir, '--open')).code, 0);
  const good = await run('notes', dir, '--regress');
  assert.equal(good.code, 0, good.out);

  writeFileSync(file, broken);
  const back = await run('notes', dir, '--regress');
  assert.equal(back.code, 1);
  assert.match(back.out, /crop1 02-house: fails CROP again/u);
  assert.equal(readNotes(dir)[0].state, 'done', 'regress reports and changes nothing');
});

test('a changed text that comes back, a lost element and a removed one that returns are caught', { skip }, async () => {
  const dir = deck('text');
  const file = join(dir, 'slides/03-loss.html');
  const before = readFileSync(file, 'utf8');
  const card = ':scope > div:nth-of-type(1) > article:nth-of-type(1) > h3:nth-of-type(1)';
  const row = (id, more) => ({ ...note(id, '03-loss', { type: 'words', ...more }), state: 'open' });
  writeFileSync(join(dir, 'notes.json'), JSON.stringify([
    row('head', { path: card, tag: 'h3', content: '하루 사용량' }),
    row('tag1', { path: ':scope > figure:nth-of-type(1) > span:nth-of-type(1)', tag: 'span', content: '가상 온실', type: 'logo' }),
  ]));
  mustEdit(file, '>하루 사용량<', '>하루에 쓰는 물<');
  mustEdit(file, /<span class="tag"[^>]*>가상 온실<\/span>/u, '');
  for (const id of ['head', 'tag1']) assert.equal((await run('notes', dir, '--mark', id, '--state', 'done')).code, 0);
  const fixed = readFileSync(file, 'utf8');
  assert.equal((await run('notes', dir, '--regress')).code, 0);

  writeFileSync(file, before);
  const back = await run('notes', dir, '--regress');
  assert.equal(back.code, 1);
  assert.match(back.out, /head 03-loss: reads as before the repair/u);
  assert.match(back.out, /tag1 03-loss: the removed part is back/u);

  writeFileSync(file, fixed.replace(/<h3[^>]*>하루에 쓰는 물<\/h3>/u, ''));
  assert.match((await run('notes', dir, '--regress')).out, /head 03-loss: the part is gone/u);
});

test('a type without a code gives the pages to read, and three notes are offered as a rule', { skip }, async () => {
  const dir = deck('reader');
  writeFileSync(join(dir, 'notes.json'), JSON.stringify(['02-house', '03-loss', '04-tank'].map((p, i) => ({ ...note(`den${i}`, p, { type: 'dense' }), state: 'open' }))));
  const r = await run('notes', dir, '--sweep');
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /^dense .*read: 01-cover, 05-filter,/mu);
  assert.match(r.out, /^offer dense /mu);
});

test('in the browser a note lands on its element, survives a reload and a stopped server', { skip }, async () => {
  const dir = deck('page');
  build(dir);
  let s = await serve(dir, { pictures: false });
  const browser = await Browser.launch();
  try {
    const page = await browser.page();
    const press = async (x, y) => {
      for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };
    const root = 'document.getElementById("deck-notes").shadowRoot';
    const middle = (expression) => page.evaluate(`(() => { const r = (${expression}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    const hash = () => page.evaluate('location.hash');
    const pins = () => page.evaluate(`[...${root}.querySelectorAll(".pin")].filter((p) => !p.hidden).length`);
    const write = async (selector, text) => {
      await press(...await middle(`document.querySelector(".slide.on ${selector}")`));
      await page.send('Input.insertText', { text });
      await page.key('ArrowRight');
    };
    await page.goto(`http://127.0.0.1:${s.port}/out/index.html#2`);
    assert.equal(await page.evaluate('!document.getElementById("deck-notes")'), true);
    await page.goto(`http://127.0.0.1:${s.port}/out/index.html?feedback#2`);
    await write('figure img', '그림을 <b>크게</b>');
    assert.equal(await hash(), '#2', 'typing keeps the page');
    await press(...await middle(`${root}.getElementById("save")`));
    await until(() => readNotes(dir).length === 1, 'saved to the file');
    const [n] = readNotes(dir);
    assert.deepEqual([n.page, n.tag, n.content, n.note], ['02-house', 'img', '../assets/house.svg', '그림을 <b>크게</b>']);
    assert.equal(await page.evaluate(`document.querySelectorAll(".slide")[1].querySelector(${JSON.stringify(n.path)}) === document.querySelector(".slide.on figure img")`), true);
    await page.goto();
    await until(async () => await pins() === 1, 'the pin is back after a reload');

    const { port } = s;
    await s.close();
    await page.key('ArrowRight');
    assert.equal(await hash(), '#3', 'the arrow keys still turn pages');
    await write('h2', '서버가 꺼진 동안');
    await press(...await middle(`${root}.getElementById("save")`));
    assert.equal(readNotes(dir).length, 1);
    s = await serve(dir, { pictures: false });
    assert.equal(s.port, port, 'the same deck gets the same port');
    await page.goto();
    await until(() => readNotes(dir).length === 2, 'the waiting note was sent');
  } finally {
    await browser.close();
    await s.close();
  }
});
