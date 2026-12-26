import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { deliver } from '../plugins/decks/skills/deck-director/scripts/convert/deliver.mjs';
import { findChrome } from '../plugins/decks/skills/deck-director/scripts/lib/browser.mjs';
import { make } from './fixtures/deck/make.mjs';

// The hand-over folder. A stand-in takes the place of PowerPoint, so no window opens during the tests.
const runtime = fileURLToPath(new URL('../plugins/decks/lib/office-runtime.mjs', import.meta.url));
const state = JSON.parse(spawnSync(process.execPath, [runtime, 'status', '--json'], { encoding: 'utf8' }).stdout || '{}');
const skip = state.python?.ready && findChrome() ? false : 'needs Chrome and the office runtime';
const tmp = mkdtempSync(join(tmpdir(), 'deck-deliver-'));
after(() => rmSync(tmp, { recursive: true, force: true }));
const exporter = (name, body) => {
  writeFileSync(join(tmp, name), body);
  return { exporter: join(tmp, name) };
};

test('deliver puts one set of files down, moves an edited one aside and says what was not checked', { skip }, async () => {
  const dir = join(tmp, 'deck');
  make(dir);
  const absent = exporter('absent.sh', 'echo "BLOCKED: PowerPoint for Mac was not found" >&2; exit 2');
  const first = await deliver(dir, absent);
  assert.equal(first.code, 2);
  assert.match(first.text, /BLOCKED: PowerPoint for Mac was not found\nnot checked: /u);
  assert.match(first.text, /both files fit one mail/u);
  assert.match(first.text, /not checked: PowerPoint for Windows/u);
  assert.deepEqual(readdirSync(join(dir, '전달')).map((f) => f.normalize('NFC')).sort(), ['글꼴', '발표.pdf', '발표.pptx']);

  appendFileSync(join(dir, '전달/발표.pptx'), 'an edit by hand');
  const refuses = exporter('refuses.sh', 'echo "FAIL PowerPoint could not open the file without repairing it"; exit 1');
  const second = await deliver(dir, refuses);
  assert.equal(second.code, 1);
  assert.match(second.text, /could not open the file without repairing/u);
  const [stamp] = readdirSync(join(dir, '전달/이전판'));
  assert.ok(readFileSync(join(dir, '전달/이전판', stamp, '발표.pptx')).toString('latin1').endsWith('an edit by hand'));

  // The deck's own PDF stands in for a good export: the text is where the page has it.
  const good = exporter('good.sh', `cp "${join(dir, 'out/deck.pdf')}" "$3"`);
  const third = await deliver(dir, good);
  assert.equal(third.code, 0, third.text);
  assert.match(third.text, /opens without repair, 102 lines/u);
  assert.equal(readdirSync(join(dir, '전달/이전판')).length, 2);
  assert.match(third.text, /not checked: PowerPoint for Windows/u);

  // An export with the right pages and no text must not count as checked.
  const python = spawnSync(process.execPath, [runtime, 'python'], { encoding: 'utf8' }).stdout.trim();
  const blank = exporter('blank.sh', `"${python}" -c 'import pymupdf,sys
d=pymupdf.open()
for _ in range(12): d.new_page(width=960,height=540)
d.save(sys.argv[1])' "$3"`);
  const fourth = await deliver(dir, blank);
  assert.equal(fourth.code, 1, fourth.text);
  assert.match(fourth.text, /PowerPoint: FAIL, 102 of 102 lines of text were not found/u);
});
