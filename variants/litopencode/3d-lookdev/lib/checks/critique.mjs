#!/usr/bin/env node
// A written critique gates the final. critique_vN.md holds a table with seven fixed rows, each `pass`, `fix` or `n/a`
// (n/a only for Motion on a still) with one line of evidence; a row with no evidence counts as fix. A final may only be
// delivered from a scene version whose critique is all pass.
// Usage: critique.mjs check critique_v2.md
//        critique.mjs deliver --receipt receipt.json --critique critique_v2.md
// Exit 5 when the critique has an open row or does not belong to the delivered scene version.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

export const ROWS = ['Shape and proportion', 'Completeness against the brief', 'Materials', 'Light and mood',
  'Composition and camera', 'Motion', 'Technical warnings'];

/** { version, scene, rows: [{ row, verdict, evidence }], open: [row names] } from a critique file's text. */
export function parseCritique(md, file = 'critique.md') {
  const version = Number(basename(file).match(/^critique_v(\d+)\.md$/u)?.[1] ?? NaN);
  const scene = md.match(/^Scene:\s*(\S+)/mu)?.[1] ?? null;
  const cells = md.split('\n').filter((l) => l.startsWith('|')).map((l) => l.slice(1, -1).split('|').map((c) => c.trim()));
  const found = new Map(cells.filter((c) => ROWS.includes(c[0])).map((c) => [c[0], { verdict: (c[1] ?? '').toLowerCase(), evidence: c[2] ?? '' }]));
  const rows = ROWS.map((row) => {
    const f = found.get(row);
    if (!f) return { row, verdict: 'fix', evidence: '', why: 'row missing' };
    if (!['pass', 'fix', 'n/a'].includes(f.verdict)) return { row, ...f, verdict: 'fix', why: `verdict ${f.verdict || 'blank'}` };
    if (f.verdict !== 'fix' && !f.evidence) return { row, ...f, verdict: 'fix', why: 'no evidence' };
    if (f.verdict === 'n/a' && row !== 'Motion') return { row, ...f, verdict: 'fix', why: 'only Motion may be n/a' };
    return { row, ...f };
  });
  return { version, scene, rows, open: rows.filter((r) => r.verdict === 'fix').map((r) => r.row) };
}

export const versionOf = (p) => Number(String(p ?? '').match(/_v(\d+)\.blend$/u)?.[1] ?? NaN);

/** Problems with delivering the render a receipt describes under a critique; empty means it may ship. */
export function deliverProblems(receipt, critique) {
  const red = critique.open.map((r) => `${r} is open`);
  const sceneVersion = receipt.scene?.version ?? versionOf(receipt.scene?.path);
  if (!Number.isFinite(critique.version)) red.push('critique file is not named critique_vN.md');
  else if (critique.version !== sceneVersion) red.push(`critique is v${critique.version} but the render comes from v${sceneVersion}`);
  if (critique.scene && receipt.scene?.path && basename(critique.scene) !== basename(receipt.scene.path)) {
    red.push(`critique names ${critique.scene} but the render comes from ${basename(receipt.scene.path)}`);
  }
  return red;
}

function main(argv) {
  const [cmd] = argv;
  const arg = (k) => argv[argv.indexOf(k) + 1];
  const load = (p) => parseCritique(readFileSync(p, 'utf8'), p);
  if (cmd === 'check' && argv[1]) {
    const c = load(argv[1]);
    for (const r of c.rows) console.log(`${r.row}: ${r.verdict}${r.why ? ` (${r.why})` : ''}`);
    console.log(c.open.length ? `${basename(argv[1])}: ${c.open.length} open` : `${basename(argv[1])}: all pass`);
    process.exit(c.open.length ? 5 : 0);
  }
  if (cmd === 'deliver' && argv.includes('--receipt') && argv.includes('--critique')) {
    const red = deliverProblems(JSON.parse(readFileSync(arg('--receipt'), 'utf8')), load(arg('--critique')));
    if (red.length) {
      for (const r of red) console.error(`deliver: refused, ${r}`);
      process.exit(5);
    }
    console.log(`deliver: ok, bound to ${basename(arg('--critique'))}`);
    process.exit(0);
  }
  console.error('usage: critique.mjs check critique_vN.md | deliver --receipt receipt.json --critique critique_vN.md');
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
