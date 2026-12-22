import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { IDS, PRODUCTS, drift } from '../scripts/3dscenes-editions.mjs';

const root = new URL('..', import.meta.url).pathname;
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(join(dir, d.name)) : [join(dir, d.name)]));
const read = (f) => readFileSync(f, 'utf8');
const each = (fn) => { for (const p of PRODUCTS) for (const id of IDS) fn(join(root, 'variants', p, id), p, id); };

test('the 3dscenes editions match the plugin (rebuild with node scripts/3dscenes-editions.mjs)', () => {
  assert.deepEqual(drift(), []);
});

test('every import and every file a 3dscenes edition names is inside its folder', () => {
  const lost = [];
  each((dir, p, id) => {
    for (const f of walk(dir)) {
      if (/\.m?js$/u.test(f)) {
        for (const m of read(f).matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|new URL\(\s*)(['"])(\.{1,2}\/[^'"]*)\1/gu)) {
          const to = resolve(dirname(f), m[2]);
          if (!to.startsWith(dir) || !existsSync(to)) lost.push(`${p}/${id} ${f.slice(dir.length)}: ${m[2]}`);
        }
      }
      if (!f.endsWith('.md') || f.endsWith('ATTRIBUTION.md')) continue;
      for (const m of read(f).matchAll(/(?<![\w./-])(?:P\/)?((?:skills|lib)\/[\w./-]*[\w])/gu)) {
        const plant = m[1].startsWith('skills/3d-plant') && id !== '3d-plant';
        if (!plant && !existsSync(join(dir, m[1]))) lost.push(`${p}/${id} ${f.slice(dir.length)}: ${m[1]}`);
      }
    }
  });
  assert.deepEqual([...new Set(lost)], []);
});

test('a 3dscenes edition has one SKILL.md, a short enough description and no Claude Code wording', () => {
  each((dir, p, id) => {
    const files = walk(dir);
    assert.deepEqual(files.filter((f) => f.endsWith('SKILL.md')), [join(dir, 'SKILL.md')], `${p}/${id}`);
    const description = read(join(dir, 'SKILL.md')).match(/^description: (.*)$/mu)[1].replace(/^"|"$/gu, '');
    assert.ok(description.length <= 1024, `${p}/${id}: ${description.length} characters`);
    if (p === 'litmuse') assert.ok(Buffer.byteLength(description) <= 110, `${p}/${id}: ${Buffer.byteLength(description)} bytes`);
    for (const f of files.filter((x) => x.endsWith('.md') && !x.endsWith('ATTRIBUTION.md'))) {
      assert.doesNotMatch(read(f), /3dscenes:3d|(?<!\.grok-)\bplugins?\b(?! install|\.json)|Claude|Skill tool|video-covers/u, `${p}/${id} ${f.slice(dir.length)}`);
    }
  });
});

test('an edition copied alone checks a brief, reads a drawing, sizes it and names itself to the asset APIs', () => {
  const work = realpathSync(mkdtempSync(join(tmpdir(), '3dscenes-alone-')));
  try {
    const copy = join(work, '3d-plant');
    cpSync(join(root, 'variants/lithermes/3d-plant'), copy, { recursive: true });
    const run = (script, ...args) => spawnSync(process.execPath, [join(copy, script), ...args], { cwd: work, encoding: 'utf8' });
    const graph = run('skills/3d-plant/scripts/from-svg.mjs', join(copy, 'skills/3d-plant/examples/dosing-skid/pid-dosing-skid.svg'), '--out', join(work, 'plant.json'));
    assert.equal(graph.status, 0, graph.stderr);
    const sized = run('skills/3d-plant/scripts/size.mjs', join(work, 'plant.json'), '--out', join(work, 'sized.json'), '--assumptions', join(work, 'a.md'));
    assert.equal(sized.status, 0, sized.stderr);
    assert.deepEqual(JSON.parse(read(join(work, 'plant.json'))), JSON.parse(read(join(copy, 'skills/3d-plant/examples/dosing-skid/plant.json'))));
    assert.equal(run('skills/3d-director/scripts/brief.mjs', 'check', join(work, 'none.json')).status !== 0, true);
    const ua = spawnSync(process.execPath, ['--input-type=module', '-e', `import { USER_AGENT } from ${JSON.stringify(join(copy, 'skills/3d-assets/scripts/client.mjs'))}; process.stdout.write(USER_AGENT)`], { encoding: 'utf8' });
    assert.match(ua.stdout, /^3dscenes\/\d+\.\d+\.\d+ \(\+https:/u, ua.stderr);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
});
