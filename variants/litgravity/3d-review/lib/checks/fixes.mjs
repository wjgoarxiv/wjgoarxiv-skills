#!/usr/bin/env node
// A fix ledger that must close. fixes.json lists the critique's fix items by id, each `open`, `partial` or `applied`,
// with an optional written `waiver`. The done gate fails while any item is open or partial without a waiver, and when
// the before and after renders named in the ledger are byte-identical (nothing was actually changed).
// Usage: fixes.mjs gate fixes.json   (exit 5 when the ledger is not closed)
// Ledger: { "before": "v1.png", "after": "v2.png", "items": [{ "id": "F1", "row": "Materials", "text": "...",
//           "status": "open", "waiver": "" }] }   (before and after are relative to the ledger's folder)
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

/** Reasons the ledger is not closed; `hash` maps a render path to its sha256 (files by default). */
export function gateProblems(ledger, hash = (p) => (existsSync(p) ? sha(p) : null)) {
  const red = [];
  for (const it of ledger.items ?? []) {
    if (!['open', 'partial', 'applied'].includes(it.status)) red.push(`${it.id}: status ${it.status} is not open, partial or applied`);
    else if (it.status !== 'applied' && !(it.waiver ?? '').trim()) red.push(`${it.id}: ${it.status} with no waiver`);
  }
  if ((ledger.items ?? []).some((it) => it.status !== 'open') && ledger.before && ledger.after) {
    const [b, a] = [hash(ledger.before), hash(ledger.after)];
    if (!b || !a) red.push('before or after render is missing');
    else if (b === a) red.push('before and after renders are identical');
  }
  return red;
}

function main(argv) {
  if (argv[0] !== 'gate' || !argv[1]) {
    console.error('usage: fixes.mjs gate fixes.json');
    process.exit(2);
  }
  const ledger = JSON.parse(readFileSync(argv[1], 'utf8'));
  const base = dirname(resolve(argv[1]));
  const red = gateProblems(ledger, (p) => { const f = resolve(base, p); return existsSync(f) ? sha(f) : null; });
  const open = (ledger.items ?? []).filter((it) => it.status !== 'applied' && !(it.waiver ?? '').trim()).length;
  for (const r of red) console.error(`fixes.json: ${r}`);
  console.log(`fixes.json: ${open} open of ${(ledger.items ?? []).length}`);
  process.exit(red.length ? 5 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
