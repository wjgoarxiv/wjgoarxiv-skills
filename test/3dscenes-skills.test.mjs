import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const plugin = join(root, 'plugins/3dscenes');
export const SKILLS = ['3d-director', '3d-build', '3d-lookdev', '3d-assets', '3d-web', '3d-review', '3d-plant'];

const front = (md) => {
  const m = md.match(/^---\nname: ([^\n]+)\ndescription: ([^\n]+)\n---\n/u);
  return m && { name: m[1], description: m[2], body: md.slice(m[0].length) };
};

// Paths a skill names in backticks that point inside the plugin: references/, scripts/, assets/ or the shared lib/.
const named = (body) => [...body.matchAll(/`((?:references|scripts|assets)\/[^`\s*]+|lib\/[^`\s*]+)`/gu)].map((m) => m[1]);

export function checkSkill(dir, id) {
  const md = readFileSync(join(dir, 'SKILL.md'), 'utf8');
  const f = front(md);
  const red = [];
  if (!f) return [`${id}: frontmatter needs name then description on one line each`];
  if (f.name !== id) red.push(`${id}: name is ${f.name}`);
  if (f.description.length > 1024) red.push(`${id}: description is ${f.description.length} characters`);
  if (/[<>]/u.test(f.description)) red.push(`${id}: < or > in the description`);
  if (/: | #/u.test(f.description)) red.push(`${id}: ": " or " #" breaks an unquoted YAML description`);
  if (!/ Not for /u.test(f.description)) red.push(`${id}: description has no "Not for" line`);
  if (md.split('\n').length >= 500) red.push(`${id}: SKILL.md is 500 lines or more`);
  for (const p of named(f.body)) {
    const at = p.startsWith('lib/') ? join(dir, '../..', p) : join(dir, p);
    if (!existsSync(at)) red.push(`${id}: names ${p}, which does not exist`);
  }
  return red;
}

test('3dscenes ships its seven skills, each with a bounded description, a not-for line and real referenced files', () => {
  for (const id of SKILLS) assert.deepEqual(checkSkill(join(plugin, 'skills', id), id), [], id);
});

test('the skills check fails a description without its not-for line', () => {
  const dir = join(mkdtempSync(join(tmpdir(), '3dscenes-skill-')), 'skills', '3d-x');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'SKILL.md'), '---\nname: 3d-x\ndescription: Makes things in 3D.\n---\n\nSee `references/missing.md`.\n');
  const red = checkSkill(dir, '3d-x');
  assert.ok(red.some((r) => r.includes('Not for')), red.join('\n'));
  assert.ok(red.some((r) => r.includes('missing.md')), red.join('\n'));
});

test('the plugin carries its manifest, licence, README and attribution', () => {
  const manifest = JSON.parse(readFileSync(join(plugin, '.claude-plugin/plugin.json'), 'utf8'));
  assert.equal(manifest.name, '3dscenes');
  assert.equal(manifest.skills, './skills');
  for (const f of ['LICENSE', 'README.md', 'ATTRIBUTION.md']) assert.ok(existsSync(join(plugin, f)), f);
});

// ---- 3d-plant: the skill text, its references, the worked examples and the routes into it

const plant = join(plugin, 'skills/3d-plant');
const skillText = () => readFileSync(join(plant, 'SKILL.md'), 'utf8');
const refs = () => readdirSync(join(plant, 'references')).filter((f) => f.endsWith('.md')).sort();
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() && d.name !== '__pycache__' ? walk(join(dir, d.name)) : d.isFile() ? [join(dir, d.name)] : []));

test('3d-plant names its triggers and keeps to a short SKILL.md that links every reference', () => {
  const md = skillText();
  const f = front(md);
  for (const w of ['P&ID', 'PFD', 'STEP', 'CAD', '공정도']) assert.ok(f.description.includes(w), `description names ${w}`);
  assert.match(f.description, / Not for [^.]*lit-schematic/u, 'drawing a P&ID stays with lit-schematic');
  assert.match(f.description, / Not for [^.]*3d-build/u, 'free-form scenes stay with 3d-build');
  assert.ok(md.split('\n').length <= 250, `SKILL.md is ${md.split('\n').length} lines`);
  assert.deepEqual(refs(), ['apparatus.md', 'cad-delivery.md', 'drawing-to-graph.md', 'layout-and-routing.md', 'sizing-and-standards.md']);
  for (const r of refs()) assert.ok(f.body.includes(`references/${r}`), `SKILL.md links references/${r}`);
});

test('3d-plant: every command in the text points at a real file and every flag it mentions exists in the code', () => {
  const texts = [join(plant, 'SKILL.md'), ...refs().map((r) => join(plant, 'references', r)), join(plant, 'examples/README.md')];
  const code = [...walk(join(plant, 'scripts')), ...walk(join(plant, 'render')), ...walk(join(plugin, 'lib')), ...walk(join(plugin, 'skills/3d-web/scripts'))]
    .filter((p) => /\.(mjs|py)$/u.test(p) && statSync(p).size < 2e6).map((p) => readFileSync(p, 'utf8')).join('\n');
  const outside = new Set(['--python']); // a flag of uv, named in the install lines
  for (const file of texts) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!text.includes('/Users/'), `${file}: a machine-specific path`);
    for (const m of text.matchAll(/\bP\/(skills\/[^\s`'")]+)/gu)) assert.ok(existsSync(join(plugin, m[1])), `${file} names P/${m[1]}, which does not exist`);
    for (const m of text.matchAll(/(?<![\w-])(--[a-z][a-z0-9-]*)/gu)) {
      const name = m[1].slice(2);
      const read = outside.has(m[1]) || code.includes(`'${m[1]}'`) || code.includes(`"${m[1]}"`) || new RegExp(`\\bopts\\.${name.replace(/-([a-z])/gu, (_, c) => c.toUpperCase())}\\b`, 'u').test(code); // render.mjs reads any flag as opts.<name>
      assert.ok(read, `${file} mentions ${m[1]}, which no script reads`);
    }
  }
});

test('3d-plant examples README lists all eight worked drawings with their files', () => {
  const dir = join(plant, 'examples');
  const folders = readdirSync(dir).filter((n) => statSync(join(dir, n)).isDirectory()).sort();
  assert.equal(folders.length, 8);
  const md = readFileSync(join(dir, 'README.md'), 'utf8');
  for (const n of folders) {
    assert.ok(md.includes(`\`${n}\``), `examples/README.md lists ${n}`);
    const files = readdirSync(join(dir, n));
    assert.ok(files.includes('build.mjs') && files.some((x) => x.endsWith('.svg')) && files.some((x) => x.endsWith('.png')), `${n} has build.mjs, an SVG and a PNG`);
  }
});

test('3d-director routes drawings, P&IDs, apparatus and STEP requests to 3d-plant, and 3d-build points exact plant solids at the kernel', () => {
  const dir = readFileSync(join(plugin, 'skills/3d-director/SKILL.md'), 'utf8');
  const d = front(dir);
  assert.ok(d.description.includes('3d-plant'), 'the director description names 3d-plant');
  for (const w of ['P&ID', 'STEP', '공정도']) assert.ok(d.description.includes(w), `the director description names ${w}`);
  assert.ok(d.body.includes('`3dscenes:3d-plant`'), 'the route table loads 3dscenes:3d-plant');
  assert.match(d.body, /Drawing a flat diagram, P&ID[^\n]*figures/u, 'drawing a P&ID still belongs to figures');
  assert.match(d.description, / Not for [^.]*drawing the flat diagram, P&ID/u);
  const build = front(readFileSync(join(plugin, 'skills/3d-build/SKILL.md'), 'utf8'));
  assert.ok(build.body.includes('3d-plant') && build.body.includes('`lib/cad/cad.mjs`'), '3d-build points exact plant solids at 3d-plant and the kernel');
  assert.ok(existsSync(join(plugin, 'lib/cad/cad.mjs')));
});

test('the plugin manifest and the marketplace entry say seven skills and name 3d-plant', () => {
  const manifest = JSON.parse(readFileSync(join(plugin, '.claude-plugin/plugin.json'), 'utf8'));
  const entry = JSON.parse(readFileSync(join(root, '.claude-plugin/marketplace.json'), 'utf8')).plugins.find((p) => p.name === '3dscenes');
  for (const [where, text] of [['plugin.json', manifest.description], ['marketplace.json', entry.description]]) {
    for (const id of SKILLS) assert.ok(text.includes(id), `${where} names ${id}`);
  }
});
