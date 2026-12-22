#!/usr/bin/env node
// receipt.json (schema 3dscenes.receipt.v1) keeps four things apart: `run` (did the process finish), `checks` (each
// pass, fail or degraded, with evidence), `match` (a reference match, when one exists) and `approval` (set only by the
// user). The verdict is the worst check; a run that did not finish is a fail, and a run with no checks is degraded.
// Every output records the scene revision it came from, so a still made before the scene changed shows as stale.
// manifest.json hashes every file one engine hands another, and a consumer refuses a file that changed.
// Usage: receipt.mjs check <receipt.json> [--require-pass]       prints the verdict and the degraded checks
//        receipt.mjs stale <scene root>                          lists outputs older than the newest scene version
//        receipt.mjs manifest add <manifest.json> <file> --kind mesh|plate|texture [--producer <name>]
//        receipt.mjs manifest verify <manifest.json> <file> --kind mesh|plate|texture
// Exit codes: 0 ok, 2 bad usage, 5 rejected (verdict not pass under --require-pass, stale output, manifest mismatch).
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

export const SCHEMA = '3dscenes.receipt.v1';
const RANK = { pass: 0, degraded: 1, fail: 2 };
const KINDS = ['mesh', 'plate', 'texture'];

export const sha256 = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
export const versionOf = (p) => { const m = String(p ?? '').match(/_v(\d+)\.blend$/u); return m ? Number(m[1]) : null; };

/** The worst status among the checks; a run that did not finish fails, no checks at all is degraded. */
export function verdictOf(receipt) {
  if (receipt.run?.status !== 'ok') return 'fail';
  const checks = receipt.checks ?? [];
  if (!checks.length) return 'degraded';
  return checks.reduce((w, c) => (RANK[c.status] > RANK[w] ? c.status : w), 'pass');
}

/** Problems with a receipt's shape; empty means it is valid. */
export function validateReceipt(r) {
  const red = [];
  if (r.schema !== SCHEMA) red.push(`schema is ${r.schema}, expected ${SCHEMA}`);
  if (!r.run || !['ok', 'error', 'timeout', 'refused', 'missing'].includes(r.run.status)) red.push('run.status missing or unknown');
  if (!Array.isArray(r.checks)) red.push('checks is not a list');
  for (const c of r.checks ?? []) {
    if (!c.name) red.push('a check has no name');
    if (!(c.status in RANK)) red.push(`check ${c.name}: status ${c.status}`);
    if (c.status !== 'pass' && !c.evidence) red.push(`check ${c.name}: ${c.status} with no evidence`);
  }
  if (!Array.isArray(r.outputs)) red.push('outputs is not a list');
  if ('approval' in r && r.approval !== null && typeof r.approval !== 'object') red.push('approval is set by the user only, as an object');
  if (r.verdict !== verdictOf(r)) red.push(`verdict ${r.verdict} is not the worst check (${verdictOf(r)})`);
  return red;
}

/** Fills the verdict, validates and writes; throws on an invalid receipt. */
export function writeReceipt(path, r) {
  const receipt = { schema: SCHEMA, match: null, approval: null, ...r };
  receipt.verdict = verdictOf(receipt);
  const red = validateReceipt(receipt);
  if (red.length) throw new Error(`receipt invalid: ${red.join('; ')}`);
  writeFileSync(path, `${JSON.stringify(receipt, null, 2)}\n`);
  return receipt;
}

/** Every receipt under <root>/runs/. */
export function receiptsUnder(root) {
  const runs = join(root, 'runs');
  if (!existsSync(runs)) return [];
  return readdirSync(runs).map((d) => join(runs, d, 'receipt.json')).filter(existsSync)
    .map((p) => ({ path: p, receipt: JSON.parse(readFileSync(p, 'utf8')) }));
}

/** Outputs made from an older scene version than the newest one any receipt under the root knows. */
export function staleOutputs(root) {
  const all = receiptsUnder(root);
  const versions = all.flatMap(({ receipt }) => [receipt.scene?.version, receipt.input?.version]).filter(Number.isFinite);
  if (!versions.length) return [];
  const current = Math.max(...versions);
  return all.flatMap(({ receipt }) => (receipt.outputs ?? [])
    .filter((o) => o.kind !== 'scene' && Number.isFinite(o.revision) && o.revision < current)
    .map((o) => ({ path: o.path, revision: o.revision, current })));
}

export function manifestAdd(manifestPath, file, kind, producer = 'unknown') {
  if (!KINDS.includes(kind)) throw new Error(`kind must be ${KINDS.join(', ')}`);
  const m = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { files: [] };
  const rel = relative(dirname(resolve(manifestPath)), resolve(file));
  m.files = m.files.filter((f) => f.path !== rel);
  m.files.push({ path: rel, sha256: sha256(file), kind, size: statSync(file).size, producer });
  writeFileSync(manifestPath, `${JSON.stringify(m, null, 2)}\n`);
  return m;
}

/** Null when the file matches its manifest row, otherwise the reason to refuse it. */
export function manifestProblem(manifestPath, file, kind) {
  if (!existsSync(manifestPath)) return 'no manifest.json';
  const m = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const rel = relative(dirname(resolve(manifestPath)), resolve(file));
  const row = m.files.find((f) => f.path === rel);
  if (!row) return `${rel} is not in the manifest`;
  if (row.kind !== kind) return `${rel} is a ${row.kind}, not a ${kind}`;
  if (!existsSync(file) || sha256(file) !== row.sha256) return `${rel} changed since hand-off (hash differs)`;
  return null;
}

function main(argv) {
  const [cmd, a, b, c] = argv;
  const opt = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  if (cmd === 'check' && a) {
    const r = JSON.parse(readFileSync(a, 'utf8'));
    const red = validateReceipt(r);
    for (const x of red) console.error(`receipt: ${x}`);
    const degraded = (r.checks ?? []).filter((k) => k.status === 'degraded').map((k) => k.name);
    console.log(`"verdict": "${r.verdict}"${degraded.length ? ` (degraded: ${degraded.join(', ')})` : ''}`);
    process.exit(red.length ? 2 : argv.includes('--require-pass') && r.verdict !== 'pass' ? 5 : 0);
  }
  if (cmd === 'stale' && a) {
    const stale = staleOutputs(a);
    for (const s of stale) console.log(`stale: ${s.path} (from v${s.revision}, scene is v${s.current})`);
    if (!stale.length) console.log('stale: none');
    process.exit(stale.length ? 5 : 0);
  }
  if (cmd === 'manifest' && a === 'add' && b && c) {
    manifestAdd(b, c, opt('--kind'), opt('--producer'));
    console.log(`manifest.json: added ${basename(c)}`);
    process.exit(0);
  }
  if (cmd === 'manifest' && a === 'verify' && b && c) {
    const p = manifestProblem(b, c, opt('--kind'));
    console.log(p ? `manifest.json: refused ${p}` : `manifest.json: ok ${basename(c)}`);
    process.exit(p ? 5 : 0);
  }
  console.error('usage: receipt.mjs check <receipt> [--require-pass] | stale <root> | manifest add|verify <manifest> <file> --kind <k>');
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
