import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const skills = join(new URL('..', import.meta.url).pathname, 'plugins/decks/skills');
const dir = join(skills, 'deck-director');
const read = (id) => readFileSync(join(skills, id, 'SKILL.md'), 'utf8');
const description = (md) => md.match(/^---\nname: [a-z-]+\ndescription: (.+)\n---\n/u)?.[1];

test('both deck skills have a description that loads and sends the other its requests', () => {
  for (const id of ['deck-director', 'lit-pptx']) {
    const text = description(read(id));
    assert.ok(text, `${id}: name and a one-line description`);
    assert.ok(text.length < 1024, `${id}: ${text.length} characters`);
    assert.doesNotMatch(text, /: | #|[<>]/u, id);
  }
  const own = description(read('deck-director'));
  assert.match(own, / Not for .*lit-pptx/u);
  assert.match(own, /[가-힣]{2}/u);
  assert.match(description(read('lit-pptx')), /deck-director when it is installed/u);
});

test('every file and command the front door names exists', () => {
  const md = read('deck-director');
  assert.ok(md.split('\n').length <= 200);
  for (const [, file] of md.matchAll(/`(references\/[^`\s]+)`/gu)) assert.ok(existsSync(join(dir, file)), file);
  const usage = readFileSync(join(dir, 'scripts/deck.mjs'), 'utf8');
  const commands = new Set([...md.matchAll(/deck\.mjs ([a-z]+)/gu)].map((m) => m[1]));
  for (const c of ['status', 'init', 'harvest', 'build', 'check', 'rounds', 'notes', 'pdf', 'deliver', 'presenter', 'snapshot']) assert.ok(commands.has(c), c);
  for (const c of commands) assert.match(usage, new RegExp(`^  ${c} `, 'mu'), c);
});

test('every step names the file it leaves and what lets it pass', () => {
  const rows = read('deck-director').split('\n').filter((l) => /^\| [1-8] /u.test(l)).map((l) => l.split('|').map((c) => c.trim()));
  assert.equal(rows.length, 8);
  for (const r of rows) assert.ok(r[3] && r[4], r[1]);
  assert.match(read('deck-director'), /ends in a PDF and an editable PowerPoint file/u);
});
