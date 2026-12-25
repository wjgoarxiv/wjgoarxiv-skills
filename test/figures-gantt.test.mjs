// lit-diagram-drawer: verify-type.mjs --type=gantt reads task dates and checks them against the drawn bars.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const drawer = fileURLToPath(new URL('../plugins/figures/skills/lit-diagram-drawer/', import.meta.url));
const example = (variant) => join(drawer, `assets/examples/type-gantt-${variant}.html`);
const full = readFileSync(example('full'), 'utf8');

function verify(file) {
  const run = spawnSync(process.execPath, [join(drawer, 'scripts/verify-type.mjs'), '--type=gantt', file], { encoding: 'utf8' });
  const codes = [...run.stderr.matchAll(/^- (\S+)/gm)].map((m) => m[1]);
  return { status: run.status, codes, output: run.stdout + run.stderr };
}

function verifySource(source) {
  const dir = mkdtempSync(join(tmpdir(), 'gantt-'));
  try {
    const file = join(dir, 'gantt.html');
    writeFileSync(file, source);
    return verify(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Rewrite attributes of one bar. null removes an attribute.
function bar(source, task, changes) {
  const pattern = new RegExp(`<rect\\b[^>]*data-task="${task}"[^>]*>`);
  assert.match(source, pattern, `no bar ${task}`);
  return source.replace(pattern, (tag) => {
    for (const [name, value] of Object.entries(changes)) {
      tag = tag.replace(new RegExp(`\\s${name}="[^"]*"`), '');
      if (value !== null) tag = tag.replace('<rect', `<rect ${name}="${value}"`);
    }
    return tag;
  });
}
const attribute = (source, task, name) =>
  source.match(new RegExp(`<rect\\b[^>]*data-task="${task}"[^>]*>`))[0].match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

function failsWith(source, code) {
  assert.notEqual(source, full, 'the defect was not planted');
  const result = verifySource(source);
  assert.equal(result.status, 1, result.output);
  assert.deepEqual(result.codes, [code], result.output);
}

for (const variant of ['light', 'dark', 'full']) {
  test(`the ${variant} example passes`, () => {
    const result = verify(example(variant));
    assert.equal(result.status, 0, result.output);
  });
}

test('the examples show all three states, one open bar and a milestone', () => {
  for (const variant of ['light', 'dark', 'full']) {
    const source = readFileSync(example(variant), 'utf8');
    for (const state of ['confirmed', 'expected', 'undecided']) assert.match(source, new RegExp(`data-state="${state}"`), variant);
    assert.equal((source.match(/<rect\b[^>]*data-task=[^>]*>/g) || []).filter((tag) => !tag.includes('data-end=')).length, 1, variant);
    assert.match(source, /data-milestone=/, variant);
  }
});

test('a drawing with no bars fails', () => {
  failsWith(full.replace(/<rect\b[^>]*data-task=[^>]*>/g, ''), 'GANTT_TASK_COUNT');
});

test('thirteen tasks fail', () => {
  const tag = full.match(/<rect\b[^>]*data-task="t1"[^>]*>/)[0];
  const extra = Array.from({ length: 7 }, (_, i) => tag.replace('data-task="t1"', `data-task="x${i}"`)).join('');
  failsWith(full.replace(tag, tag + extra), 'GANTT_TASK_COUNT');
});

test('an end before its start fails', () => {
  const start = attribute(full, 't1', 'data-start');
  const end = attribute(full, 't1', 'data-end');
  failsWith(bar(full, 't1', { 'data-start': end, 'data-end': start }), 'GANTT_END_BEFORE_START');
});

test('a bar 10 px off its dates fails', () => {
  failsWith(bar(full, 't1', { x: Number(attribute(full, 't1', 'x')) + 10 }), 'GANTT_BAR_MISPLACED');
});

test('a bar 10 px too wide fails', () => {
  failsWith(bar(full, 't2', { width: Number(attribute(full, 't2', 'width')) + 10 }), 'GANTT_BAR_MISPLACED');
});

test('two focal bars fail', () => {
  failsWith(bar(full, 't1', { 'data-focal': 'true' }), 'GANTT_FOCAL_COUNT');
});

test('a missing legend entry fails', () => {
  failsWith(full.replace(/<text\b[^>]*data-legend="expected"[^>]*>[^<]*<\/text>/, ''), 'GANTT_LEGEND_MISSING');
});

test('an impossible calendar date fails', () => {
  failsWith(bar(full, 't1', { 'data-start': '2027-02-30' }), 'GANTT_DATE_INVALID');
});

test('a confirmed bar without an end date fails', () => {
  failsWith(bar(full, 't1', { 'data-end': null }), 'GANTT_DATE_INVALID');
});

test('a task outside the range fails', () => {
  failsWith(bar(full, 't1', { 'data-start': '2026-12-28' }), 'GANTT_OUT_OF_RANGE');
});

test('a milestone drawn as a zero-width bar fails', () => {
  failsWith(bar(full, 't1', { 'data-end': attribute(full, 't1', 'data-start'), width: 0 }), 'GANTT_ZERO_WIDTH_BAR');
});

test('an unknown state fails', () => {
  failsWith(bar(full, 't1', { 'data-state': 'done' }), 'GANTT_STATE_INVALID');
});

test('an open undecided bar must be dashed', () => {
  failsWith(bar(full, 't6', { 'stroke-dasharray': null }), 'GANTT_OPEN_BAR_UNMARKED');
});

test('an open undecided bar must be labelled 미정', () => {
  failsWith(full.replace(/<text\b[^>]*data-for="t6"[^>]*>[^<]*<\/text>/, ''), 'GANTT_OPEN_BAR_UNMARKED');
});

test('a drawing without its date range fails', () => {
  failsWith(full.replace(/\sdata-range-end="[^"]*"/, ''), 'GANTT_RANGE_INVALID');
});

test('a drawing without a marked time axis fails', () => {
  failsWith(full.replace(' data-time-axis="true"', ''), 'GANTT_AXIS_MISSING');
});
