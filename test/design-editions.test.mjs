// The six frontend-ui-ux editions under variants/: shared files in step with the plugin, the library catalogue, and the
// comparison with a baseline. The rendered runs need a browser and are done by hand (variants/<product>/CHANGES.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EDITIONS, drift } from '../scripts/design-editions.mjs';

const root = new URL('..', import.meta.url).pathname;
const PRODUCTS = Object.keys(EDITIONS);
const home = (product) => join(root, 'variants', product, 'frontend-ui-ux');
const scratch = () => mkdtempSync(join(tmpdir(), 'design-editions-'));
const finding = (extra = {}) => ({ rule: 'CF-201', severity: 'HIGH', tier: 'measured', viewport: '1440', selector: 'p.dim', value: '1.6:1', threshold: '4.5:1', ...extra });

test('the editions carry the plugin\'s shared files (rebuild with node scripts/design-editions.mjs)', () => {
  assert.deepEqual(drift(), []);
});

test('every edition finds a tested library, and refuses one it does not know', () => {
  for (const product of PRODUCTS) {
    const run = (...args) => spawnSync(process.execPath, args, { encoding: 'utf8', cwd: scratch() });
    const found = run(join(home(product), 'scripts/find-library.mjs'), '폭죽');
    assert.equal(found.status, 0, product);
    assert.match(found.stdout, /canvas-confetti/u, product);
    assert.equal(run(join(home(product), 'scripts/add-library.mjs'), 'add', 'no-such-library', '--dir', '.').status, 2, product);
  }
});

const PROBE = {
  litcodex: (out, baseline) => ['scripts/probe.mjs', '--page', 'page.html', '--evidence-root', out, '--baseline', baseline],
  litopencode: (out, baseline) => ['scripts/probe.mjs', '--path', 'page.html', '--out', out, '--baseline', baseline],
  lithermes: (out, baseline) => ['scripts/probe.mjs', '--url', 'http://127.0.0.1:9/', '--out', out, '--baseline', baseline],
};
const interfaceProbe = (out, baseline) => ['scripts/interface-probe.mjs', 'page.html', '--out', out, '--baseline', baseline];

test('a baseline that cannot serve is refused before anything runs', { skip: process.platform === 'win32' }, () => {
  for (const product of PRODUCTS) {
    const dir = scratch();
    writeFileSync(join(dir, 'page.html'), '<!doctype html><title>x</title><p>x</p>');
    writeFileSync(join(dir, 'empty.json'), '{"manifest":{"viewports_run":[]},"findings":[]}');
    const [script, ...args] = (PROBE[product] ?? interfaceProbe)('after', 'empty.json');
    // The Codex edition looks for a browser first and says so when there is none.
    const run = spawnSync(process.execPath, [join(home(product), script), ...args], { encoding: 'utf8', cwd: dir });
    assert.equal(run.status, 2, product);
    assert.match(run.stdout, product === 'litcodex' ? /BLOCKED: (?:baseline unusable|browser)/u : /BLOCKED: baseline unusable/u, product);
    assert.ok(!existsSync(join(dir, 'after')), `${product} wrote nothing`);
  }
});

test('known findings do not block, and a worse value is new even when the value is an object', async () => {
  for (const product of PRODUCTS) {
    const { applyBaseline } = await import(join(home(product), 'scripts/interface-probe-baseline.mjs'));
    const report = (value) => ({ manifest: { viewports_run: ['1440'], not_verified: [] }, findings: [finding({ value })], inventory: null });
    const before = { path: 'x', ...report({ width: 30, height: 30 }) };
    assert.equal(applyBaseline(report({ width: 30, height: 30 }), before).findings[0].known, true, product);
    assert.equal(applyBaseline(report({ width: 12, height: 12 }), before).findings[0].known, undefined, product);
  }
});

test('the probes that can be imported count only new HIGH findings', async () => {
  for (const product of ['litgrok', 'litmuse', 'litgravity']) {
    const { decideExit, renderTable } = await import(join(home(product), 'scripts/interface-probe.mjs'));
    const all = ['320', '390', '768', '1440', '390-dark', '390-reduced-motion', '1440-zoom200'];
    const { MATRIX } = await import(join(home(product), 'scripts/interface-probe-rules.mjs'));
    assert.equal(MATRIX.length, all.length);
    const viewportsRun = MATRIX.map(({ id }) => id);
    assert.equal(decideExit({ findings: [finding({ known: true })], viewportsRun }).exitCode, 0, product);
    assert.equal(decideExit({ findings: [finding()], viewportsRun }).exitCode, 1, product);
    const table = renderTable({ findings: [finding({ known: true }), finding({ rule: 'KEEP-001', selector: 'button "Save"' })], manifest: { url: 'x', not_verified: [], viewports_run: viewportsRun, screenshots: [{ viewport: '1440', path: 'new.png' }], baseline: { screenshots: [{ viewport: '1440', path: 'old.png' }] } } });
    assert.match(table, /KEEP-001[^\n]*Put the control back/u, product);
    assert.match(table, /Already there before this edit[\s\S]*CF-201/u, product);
    assert.match(table, /before old\.png, after new\.png/u, product);
  }
  const { formatProbeConsole, matrixExitCode } = await import(join(home('litcodex'), 'scripts/probe.mjs'));
  assert.equal(matrixExitCode([finding({ known: true })], ['1440'], [{ id: '1440' }]), 0);
  assert.equal(matrixExitCode([finding()], ['1440'], [{ id: '1440' }]), 1);
  const shown = JSON.parse(formatProbeConsole({ manifest: { exit_code: 1, screenshots: [] }, findings: Array.from({ length: 50 }, () => finding()), inventory: { pageText: 'x' } }).stdout);
  assert.equal(shown.findings.length + shown.findings_left_out, 50);
  assert.equal(shown.inventory, undefined);
});

test('a long answer is read out of the page in parts and comes back whole', async () => {
  const { readLong } = await import(join(home('litcodex'), 'scripts/baseline-report.mjs'));
  const text = `${'가나다 "x" \\ '.repeat(6000)}\u{1f600}\ud800`;
  globalThis.window = {};
  try {
    let longest = 0;
    // Parses JSON by itself, as the callers do.
    const ask = (script) => {
      const value = (0, eval)(script);
      longest = Math.max(longest, value.length);
      try { return JSON.parse(value); } catch { return value; }
    };
    assert.equal(await readLong(ask, `JSON.stringify(${JSON.stringify(text)})`), text);
    assert.deepEqual(await readLong(ask, 'JSON.stringify({ a: [1, null] })'), { a: [1, null] });
    assert.ok(longest <= 16_001);
  } finally { delete globalThis.window; }
});

test('each SKILL.md names the scopes and points to the shared reference, and every script the reference names exists', () => {
  for (const product of PRODUCTS) {
    const skill = readFileSync(join(home(product), 'SKILL.md'), 'utf8');
    for (const word of ['`fix`', '`improve`', '`overhaul`', '`new`', 'references/scopes-and-libraries.md', '--baseline', 'find-library.mjs']) assert.ok(skill.includes(word), `${product}: ${word}`);
    const reference = readFileSync(join(home(product), 'references/scopes-and-libraries.md'), 'utf8');
    assert.doesNotMatch(reference, /\{\{/u, product);
    for (const [, name] of reference.matchAll(/scripts\/([\w-]+\.mjs)/gu)) assert.ok(existsSync(join(home(product), 'scripts', name)), `${product}: ${name}`);
    assert.doesNotMatch(reference, /live panel|--scope|AskUserQuestion|claude/iu, product);
  }
});
