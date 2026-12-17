import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const read = (p) => readFileSync(join(root, p));
const json = (p) => JSON.parse(read(p).toString('utf8'));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));

const CLONE = '<path to your wjgoarxiv-skills clone>';
const HARNESSES = ['Claude Code', 'Codex CLI', 'OpenCode', 'Grok Build', 'Muse Code', 'Antigravity CLI', 'Hermes Agent'];
const VARIANT_PRODUCTS = ['litcodex', 'litopencode', 'litgrok', 'litgravity', 'litmuse', 'lithermes'];

// Every skill the marketplace ships, as [family, id]. A skills/ folder without SKILL.md is a support folder.
const market = json('.claude-plugin/marketplace.json');
// Skills written here for Claude Code alone: no editions under variants/, so no row in the pick-one table.
const CLAUDE_CODE_ONLY = ['lit-strobe-reel', 'agentvfx', 'video', 'video-review', 'ui-direction', 'design-critique'];
const moved = market.plugins.filter((p) => p.name !== 'wjgoarxiv-skills-code' && p.name !== 'wjgoarxiv-skills-app').flatMap((p) => {
  const dir = p.source.replace(/^\.\//, '');
  return readdirSync(join(root, dir, 'skills'))
    .filter((id) => existsSync(join(root, dir, 'skills', id, 'SKILL.md')) && !CLAUDE_CODE_ONLY.includes(id))
    .map((id) => [p.name, id]);
});

// The install lines each product's same-name stub gives, word for word, with {id} and {family} for the skill. Claude
// Code installs the family plugin; every other harness installs that product's own edition from variants/<product>/<id>.
const lines = json('test/stub-install-lines.json');
const fill = (list, id, family) => list.map((l) => l.split('{id}').join(id).split('{family}').join(family));
const READMES = ['README.md', 'README_ko-KR.md'];
const COPYING = { 'Codex CLI': 'litcodex', OpenCode: 'litopencode', 'Antigravity CLI': 'litgravity', 'Hermes Agent': 'lithermes' };

const table = (readme) => {
  const start = readme.search(/^## (Pick one skill for one harness|하네스별로 스킬 하나 설치하기)$/mu);
  assert.ok(start >= 0, 'README has the pick-one install table section');
  const all = readme.slice(start).split('\n');
  const first = all.findIndex((l) => l.startsWith('|'));
  assert.ok(first > 0, 'the section holds a table');
  const rows = [];
  for (const l of all.slice(first)) {
    if (!l.startsWith('|')) break;
    rows.push(l.slice(1, -1).split('|').map((c) => c.trim().replace(/`/gu, '')));
  }
  return { header: rows[0], body: rows.slice(2) };
};

test('the pick-one table has one row per marketplace skill, with its family plugin and edition folder', () => {
  for (const f of READMES) {
    const { header, body } = table(read(f).toString('utf8'));
    assert.equal(header.length, 4, `${f} header`);
    assert.deepEqual(body.map((r) => `${r[1]}:${r[0]}`).sort(), moved.map((r) => r.join(':')).sort(), f);
    for (const [id, family, plugin, folder] of body) {
      assert.equal(plugin, `${family}@wjgoarxiv-skills`, `${f} ${id}`);
      assert.equal(folder, `variants/<product>/${id}/`, `${f} ${id}`);
      for (const product of VARIANT_PRODUCTS) assert.ok(existsSync(join(root, 'variants', product, id, 'SKILL.md')), `${product}/${id}`);
    }
  }
});

test('a Claude-Code-only skill ships in a plugin, is named in both READMEs and has no pick-one row', () => {
  for (const id of CLAUDE_CODE_ONLY) {
    assert.ok(market.plugins.some((p) => existsSync(join(root, p.source, 'skills', id, 'SKILL.md'))), id);
    for (const f of READMES) {
      const md = read(f).toString('utf8');
      assert.ok(!table(md).body.some((r) => r[0] === id), `${f} pick-one`);
      assert.ok(md.includes(`\`${id}\``), `${f} names ${id}`);
    }
    for (const product of VARIANT_PRODUCTS) assert.ok(!existsSync(join(root, 'variants', product, id)), `${product}/${id}`);
  }
});

test('the per-harness notes carry every stub line block, word for word, for lit-pptx', () => {
  assert.deepEqual(Object.keys(lines).filter((k) => !k.startsWith('_')), HARNESSES);
  for (const f of READMES) {
    const md = read(f).toString('utf8');
    for (const h of HARNESSES) {
      for (const [step, list] of Object.entries(lines[h])) {
        // A block may go on after the stub's lines (the Claude Code block also installs the other families).
        const block = '```bash\n' + fill(list, 'lit-pptx', 'decks').join('\n') + '\n';
        // A single command may also stand inline in the prose.
        const inline = list.length === 1 && md.includes('`' + fill(list, 'lit-pptx', 'decks')[0] + '`');
        assert.ok(md.includes(block) || inline, `${f}: ${h} ${step}`);
      }
    }
  }
});

// A product user reads the product's own command first; the hand lines follow, folded, for use without the product.
test('each harness with a product command shows it before its folded hand lines', () => {
  for (const f of READMES) {
    const md = read(f).toString('utf8');
    for (const h of HARNESSES.filter((x) => lines[x].cli)) {
      const start = md.indexOf(`\n### ${h}\n`);
      assert.ok(start >= 0, `${f}: ${h} section`);
      const body = start + h.length + 6;
      const end = md.slice(body).search(/^##{1,2} /mu);
      const section = md.slice(start, end < 0 ? undefined : body + end);
      const at = section.indexOf('```bash\n' + fill(lines[h].cli, 'lit-pptx', 'decks').join('\n') + '\n```');
      assert.ok(at >= 0, `${f}: ${h} has its product command block`);
      const details = section.indexOf('<details>');
      assert.ok(details < 0 || at < details, `${f}: ${h} product command comes before the first <details>`);
      const hand = section.indexOf('```bash\n' + fill(lines[h].install, 'lit-pptx', 'decks').join('\n') + '\n');
      assert.ok(hand > at && section.lastIndexOf('<details>', hand) > at, `${f}: ${h} hand lines sit in a <details> after it`);
    }
  }
});

test('every folder the lines name exists here for every moved skill', () => {
  for (const [family, id] of moved) {
    for (const h of HARNESSES) {
      for (const line of fill(Object.values(lines[h]).flat(), id, family)) {
        for (const m of line.matchAll(/<path to your wjgoarxiv-skills clone>\/([^"\s]+)/gu)) {
          assert.ok(statSync(join(root, m[1])).isDirectory(), `${id} × ${h}: ${m[1]} exists`);
        }
      }
    }
  }
});

test('copying harnesses look first, move an old copy aside outside the skills folder, copy, then write a receipt', () => {
  for (const [h, product] of Object.entries(COPYING)) {
    const all = Object.values(lines[h]).flat().join('\n');
    assert.match(all, /extension-backups\//u, `${h} backup folder`);
    assert.doesNotMatch(all, /extension-backups[^\s"]*\/skills|skills\/[^\s"]*extension-backups/u, `${h} backup sits outside skills/`);
    assert.match(all, new RegExp(`"variant":"${product}"`, 'u'), `${h} receipt names its edition`);
    assert.match(all, /\.litfamily-extension\.json/u, `${h} receipt file`);
    const first = lines[h].install[0];
    assert.doesNotMatch(first, /\b(mv|cp|printf)\b/u, `${h}: the first line only reads`);
  }
});

test('no install line on this page or in a CHANGES.md deletes a folder or copies into an existing one', () => {
  const docs = [...READMES, ...VARIANT_PRODUCTS.map((p) => `variants/${p}/CHANGES.md`)];
  for (const f of docs) {
    const code = [...read(f).toString('utf8').matchAll(/```(?:bash|sh)\n([\s\S]*?)```/gu)].map((m) => m[1]).join('\n');
    assert.doesNotMatch(code, /(^|[;&|]\s*)rm -r/mu, `${f}: no rm -r`);
    assert.doesNotMatch(code, /cp -R "[^"]+" [^\s;&]*skills\/"?(\s|$)/mu, `${f}: no cp -R into a skills folder that may hold the id`);
  }
});

// A receipt describes the unchanged copy, as it was committed together with the receipt. Later commits adapt the
// edition to run on its own and record each change in variants/<product>/CHANGES.md.
const git = (args, input) => execFileSync('git', ['-C', root, ...args], { input, maxBuffer: 1 << 30 });
const blobs = (rev, paths) => {
  const out = git(['cat-file', '--batch'], paths.map((p) => `${rev}:${p}\n`).join(''));
  const got = new Map();
  let at = 0;
  for (const p of paths) {
    const nl = out.indexOf(10, at);
    const head = out.subarray(at, nl).toString('utf8').split(' ');
    if (head[1] !== 'blob') { got.set(p, null); at = nl + 1; continue; }
    const size = Number(head[2]);
    got.set(p, out.subarray(nl + 1, nl + 1 + size));
    at = nl + 1 + size + 1;
  }
  return got;
};

test('every variant is a moved skill id, and its receipt matches the unchanged copy committed with it', () => {
  const ids = new Set(moved.map(([, id]) => id));
  for (const product of VARIANT_PRODUCTS) {
    const dir = `variants/${product}`;
    assert.ok(existsSync(join(root, dir)), `${dir} exists`);
    for (const id of readdirSync(join(root, dir))) {
      if (!statSync(join(root, dir, id)).isDirectory()) continue;
      assert.ok(ids.has(id), `${dir}/${id} is a moved skill`);
      const md = read(`${dir}/${id}/SKILL.md`).toString('utf8');
      assert.match(md, new RegExp(`^---\\nname: "?${id}"?\\n`), `${dir}/${id} frontmatter names it`);
    }
    // The first receipt covers the editions a product shipped. An edition that landed later from a skill written here
    // has its own receipt, receipts/variants-<product>-<id>.sha256, checked at the commit that last touched it.
    const receipts = readdirSync(join(root, 'receipts'))
      .filter((f) => f === `variants-${product}.sha256` || (f.startsWith(`variants-${product}-`) && f.endsWith('.sha256')))
      .map((f) => `receipts/${f}`);
    assert.ok(receipts.includes(`receipts/variants-${product}.sha256`), `${product} has its first receipt`);
    const rows = [];
    for (const receipt of receipts) {
      const rev = git(['log', '--format=%H', '-1', '--', receipt]).toString('utf8').trim();
      assert.match(rev, /^[0-9a-f]{40}$/u, `${receipt} is committed`);
      const own = read(receipt).toString('utf8').trim().split('\n').map((l) => l.split('  '));
      const copy = blobs(rev, own.map(([, , dest]) => dest));
      const first = receipt === `receipts/variants-${product}.sha256`;
      // A later receipt's source is this repository's own plugin, so the copy must equal that file at the same commit.
      const local = first ? [] : own;
      const original = blobs(rev, local.map(([, source]) => source));
      for (const [sha, source, dest] of own) {
        assert.ok(source && dest, `${receipt} row has three fields`);
        assert.ok(copy.get(dest), `${dest} is in ${rev.slice(0, 7)}`);
        assert.equal(createHash('sha256').update(copy.get(dest)).digest('hex'), sha, dest);
      }
      for (const [sha, source] of local) {
        assert.ok(original.get(source), `${source} is in ${rev.slice(0, 7)}`);
        assert.equal(createHash('sha256').update(original.get(source)).digest('hex'), sha, `${source} equals its copy`);
      }
      const receiptIds = new Set(own.map(([, , dest]) => dest.split('/')[2]));
      const owned = new Set(own.map(([, , dest]) => dest));
      const scope = first ? [dir] : [...receiptIds].map((id) => `${dir}/${id}`);
      const files = git(['ls-tree', '-r', '--name-only', rev, '--', ...scope]).toString('utf8').trim().split('\n');
      assert.deepEqual(files.filter((f) => !owned.has(f)), [], `${receipt}: files without a receipt at ${rev.slice(0, 7)}`);
      rows.push(...own);
    }
    const covered = new Set(rows.map(([, , dest]) => dest));
    for (const id of readdirSync(join(root, dir)).filter((d) => statSync(join(root, dir, d)).isDirectory())) {
      assert.ok(rows.some(([, , dest]) => dest.startsWith(`${dir}/${id}/`)), `${dir}/${id} is named in a receipt`);
    }
    const now = walk(join(root, dir)).map((f) => relative(root, f));
    const same = now.length === covered.size && now.every((f) => covered.has(f) && createHash('sha256').update(read(f)).digest('hex') === rows.find((r) => r[2] === f)[0]);
    if (!same) assert.ok(existsSync(join(root, dir, 'CHANGES.md')), `${dir} differs from its receipt, so CHANGES.md says why`);
  }
});

// Grok Build copies the whole repository, .git included, for a `<source>#<subfolder>` install, and only the folder
// for a folder path, so no install line or prose here may give the `#` form.
test('no install line names a #subfolder of the repository', () => {
  const docs = ['README.md', ...walk(join(root, 'variants')).map((f) => relative(root, f)).filter((f) => /\.(md|json|ya?ml)$/u.test(f) && !f.includes('_canonical-corpus'))];
  const hits = docs.filter((f) => /wjgoarxiv-skills clone>#|wjgoarxiv-skills#/u.test(read(f).toString('utf8')));
  assert.deepEqual(hits, []);
});

test('the OpenCode column names a variant folder for every moved skill', () => {
  for (const [, id] of moved) assert.ok(existsSync(join(root, 'variants/litopencode', id, 'SKILL.md')), id);
});
