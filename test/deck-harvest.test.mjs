import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { make } from './fixtures/deck/make.mjs';

const at = (p) => fileURLToPath(new URL(p, import.meta.url));
const CLI = at('../plugins/decks/skills/deck-director/scripts/deck.mjs');
const runtime = at('../plugins/decks/lib/office-runtime.mjs');
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 120000, env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
const state = JSON.parse(run(process.execPath, [runtime, 'status', '--json']).stdout || '{}');
const skip = state.python?.ready ? false : `needs the office runtime: node ${runtime} ensure`;

const tmp = mkdtempSync(join(tmpdir(), 'deck-harvest-'));
const files = join(tmp, 'files');
after(() => rmSync(tmp, { recursive: true, force: true }));
before(() => {
  if (skip) return;
  const r = run(run(process.execPath, [runtime, 'python']).stdout.trim(), [at('./fixtures/deck/harvest_files.py'), files]);
  assert.equal(r.status, 0, r.stderr);
});
let n = 0;
function harvest(...names) {
  const dir = join(tmp, `deck${n++}`);
  make(dir);
  writeFileSync(join(dir, 'assets.json'), '[]');
  const go = () => run(process.execPath, [CLI, 'harvest', dir, ...names.map((f) => join(files, f))]);
  const r = go();
  return { dir, go, code: r.status, err: r.stderr, rows: JSON.parse(readFileSync(join(dir, 'assets.json'), 'utf8')) };
}

test('a PPTX with five pictures gives four, the cropped one whole and the double one once', { skip }, () => {
  const { dir, code, err, rows } = harvest('old-talk.pptx');
  assert.equal(code, 0, err);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map((r) => r.places.length), [2, 1, 1, 1]);
  const cropped = rows.filter((r) => r.note.includes('cropped'));
  assert.deepEqual(cropped.map((r) => [r.pixels, r.near]), [[[400, 300], 'Filter bench']]);
  for (const r of rows) {
    assert.equal(r.rights, 'unknown');
    assert.ok(existsSync(join(dir, 'assets', r.file)));
  }
  assert.ok(existsSync(join(dir, 'out/harvest-1.png')));
});

test('a part that is not named as a picture gets a harmless ending, and no row holds a path of this computer', { skip }, () => {
  const { dir, code, err, rows } = harvest('odd-name.pptx', 'photos');
  assert.equal(code, 0, err);
  const files_ = readdirSync(join(dir, 'assets/harvest'));
  assert.ok(files_.some((f) => f.endsWith('.bin')), files_.join());
  assert.ok(!files_.some((f) => f.endsWith('.html')));
  assert.ok(!JSON.stringify(rows).includes(tmp), 'a full path');
  assert.ok(rows.some((r) => r.places.includes('photos/sub/b.png')), JSON.stringify(rows.map((r) => r.places)));
});

test('a PDF gives two pictures and two drawn figures, whole and with the right captions', { skip }, () => {
  const { rows } = harvest('paper.pdf');
  const by = Object.fromEntries(rows.map((r) => [r.figure, r]));
  assert.deepEqual(Object.keys(by), ['1', '2', '3', '4']);
  assert.match(by[1].caption, /bench before/u);
  assert.match(by[2].caption, /^Fig\. 2\. Pressure drop/u);
  assert.match(by[3].caption, /storage tank/u);
  assert.match(by[4].caption, /rotor/u);
  // Where harvest_files.py drew them: the chart with its month labels, and the rotor.
  for (const [figure, [x0, y0, x1, y1]] of [[2, [110, 370, 290, 512]], [4, [120, 340, 240, 460]]]) {
    const [a, b, c, d] = by[figure].region;
    const seen = Math.max(0, Math.min(c, x1) - Math.max(a, x0)) * Math.max(0, Math.min(d, y1) - Math.max(b, y0));
    assert.ok(seen >= 0.98 * (x1 - x0) * (y1 - y0), `figure ${figure} is cut: ${by[figure].region}`);
    assert.ok((c - a) * (d - b) < 1.35 * (x1 - x0) * (y1 - y0), `figure ${figure} takes in too much: ${by[figure].region}`);
  }
});

test('a folder is read without following links', { skip }, () => {
  const { dir, rows } = harvest('photos');
  assert.deepEqual(rows.map((r) => r.name).sort(), ['a.png', 'b.png']);
  assert.equal(readdirSync(join(dir, 'assets/harvest')).length, 2);
});

test('a zip bomb and an unknown format are refused and leave the ledger alone', { skip }, () => {
  for (const [file, why] of [['bomb.pptx', /zip bomb/u], ['photos/notes.txt', /only PPTX, PDF/u]]) {
    const r = harvest(file);
    assert.equal(r.code, 1);
    assert.match(r.err, why);
    assert.deepEqual(r.rows, []);
  }
});

test('a second run adds nothing and keeps what was edited by hand', { skip }, () => {
  const { dir, go, rows } = harvest('photos');
  rows[0].rights = 'own photo';
  writeFileSync(join(dir, 'assets.json'), JSON.stringify(rows));
  assert.equal(go().status, 0);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'assets.json'), 'utf8')), rows);
});
