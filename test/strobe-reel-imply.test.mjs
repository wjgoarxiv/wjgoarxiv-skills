// strobe-reel films imply their subject: the request is kept, a motif is named, and no drawn text repeats the request.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const KIT = path.join(new URL('..', import.meta.url).pathname, 'plugins/video-covers/skills/lit-strobe-reel');
const cfgOf = (n) => JSON.parse(readFileSync(path.join(KIT, 'films', n, 'film.json'), 'utf8'));
const run = (dir) => spawnSync(process.execPath, [path.join(KIT, 'make.mjs'), dir, '--check'], { encoding: 'utf8' });
function withFilm(edit, fn) {
  const dir = mkdtempSync(path.join(tmpdir(), 'strobe-imply-'));
  try { const c = cfgOf('lorem-ipsum'); edit(c); writeFileSync(path.join(dir, 'film.json'), JSON.stringify(c)); return fn(run(dir)); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}
const refuses = (edit, re) => withFilm(edit, (r) => { assert.equal(r.status, 2, r.stdout + r.stderr); assert.match(r.stderr, re); });
const accepts = (edit) => withFilm(edit, (r) => { assert.equal(r.status, 0, r.stderr); });
const ARM = '로봇 팔이 해부도처럼 스캔되며 펼쳐지는 영상, 화면 가장자리엔 계기판.';

test('a film that keeps its request names a motif', () => {
  refuses((c) => { c.request = ARM; }, /"motif"/);
  refuses((c) => { c.request = ARM; c.motif = ''; }, /"motif"/);
  refuses((c) => { c.request = 3; c.motif = 'x'; }, /"request"/);
  accepts((c) => { c.request = ARM; c.motif = 'one wet glove drying under a lamp'; });
  accepts(() => {});
});

test('drawn text may not repeat a word of the request', () => {
  const base = (c) => { c.request = ARM; c.motif = 'a glove'; };
  refuses((c) => { base(c); c.labels = ['로봇 팔']; }, /repeats the request.*로봇/);
  refuses((c) => { base(c); c.lines = ['계기판이 켜진다']; }, /repeats the request.*계기판/);
  refuses((c) => { base(c); c.sub = ['스캔', '입숨', '돌로르']; }, /repeats the request.*스캔/);
  refuses((c) => { base(c); c.page = ['Sit amet.', '해부도 한 장', 'elit.']; }, /repeats the request.*해부도/);
  accepts((c) => { base(c); c.labels = ['새벽 세 시']; });
});

test('words the user quoted in the request stay usable', () => {
  accepts((c) => { c.request = '"Lorem Ipsum Dolor" 세 단어로 만든 릴, 로봇 팔 이야기'; c.motif = 'a glove'; c.labels = ['Lorem']; });
});

test('Korean particles and stock words do not decide a match', () => {
  accepts((c) => { c.request = '고양이가 기다리는 짧은 영상'; c.motif = 'a puddle'; c.labels = ['영상', '짧은 밤']; });
  refuses((c) => { c.request = '고양이가 기다리는 짧은 영상'; c.motif = 'a puddle'; c.labels = ['고양이']; }, /고양이/);
  accepts((c) => { c.request = 'AI로 만든 뮤직비디오'; c.motif = 'a puddle'; c.labels = ['Air']; });
});

test('the overhaul example films carry no countdown', () => {
  for (const n of ['tune-wait-open', 'patch-gate-loop', 'wake-cross-arrive', 'set-read-keep']) {
    const blocks = cfgOf(n).acts.flatMap((a) => a.blocks);
    assert.ok(!blocks.includes('count'), `${n} still uses count`);
    assert.ok(cfgOf(n).motif, `${n} names no motif`);
  }
});
