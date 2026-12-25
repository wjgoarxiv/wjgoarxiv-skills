import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { BUNDLE_DIR, bundlePlugin, familyFiles, gate, planBundle } from '../scripts/app-zips.mjs';

const root = new URL('..', import.meta.url).pathname;
const manifest = (f) => JSON.parse(readFileSync(join(root, 'plugins', f, '.claude-plugin/plugin.json'), 'utf8'));
const tree = (family) => new Map(familyFiles(family).map((p) => [p, join(root, 'plugins', family, p)]));

test('the app bundle merges every family with no conflicting file and keeps every skill', () => {
  const { families, files, conflicts } = planBundle();
  assert.deepEqual(conflicts, []);
  for (const family of families) {
    // A family README describes that family alone; the bundle ships its own README.
    for (const p of familyFiles(family)) if (p !== 'README.md') assert.ok(files.has(p), `${family}/${p} is in the bundle`);
  }
  const skills = [...files.keys()].filter((p) => /^skills\/[^/]+\/SKILL\.md$/u.test(p));
  const each = families.flatMap((f) => familyFiles(f).filter((p) => /^skills\/[^/]+\/SKILL\.md$/u.test(p)));
  assert.equal(skills.length, new Set(each).size);
  assert.equal(skills.length, each.length, 'no skill id is shipped by two families');
});

test('every family and the bundle pass the app upload gate', () => {
  for (const family of manifest('wjgoarxiv-skills-code').dependencies) assert.deepEqual(gate(tree(family), manifest(family)), [], family);
  const { files } = planBundle();
  const merged = new Map([...files].map(([p, f]) => [p, join(root, 'plugins', f, p)]));
  assert.deepEqual(gate(merged, { name: 'wjgoarxiv-skills-app', description: manifest('wjgoarxiv-skills-code').description }), []);
});

test('the gate refuses what the app refused: a top-level bin/ and < or > in a description', () => {
  const files = new Map([['bin/tool.js', join(root, 'scripts/app-zips.mjs')]]);
  assert.match(gate(files, { name: 'x', description: 'ok' }).join('\n'), /bin\//u);
  assert.match(gate(new Map(), { name: 'x', description: 'a <tag> here' }).join('\n'), /< or >/u);
  assert.match(gate(new Map(), { name: 'x', description: 'y'.repeat(1025) }).join('\n'), /1024/u);
  assert.match(gate(new Map(), { name: 'claude-x', description: 'ok' }).join('\n'), /reserved/u);
});

// The marketplace's wjgoarxiv-skills entry installs this folder in the Claude app, which ignores dependencies. It is
// rebuilt with `node scripts/app-zips.mjs --tree`; this fails until it is.
test('app/wjgoarxiv-skills-app is the current bundle: same files, same bytes, same plugin.json', () => {
  const market = JSON.parse(readFileSync(join(root, '.claude-plugin/marketplace.json'), 'utf8'));
  assert.ok(market.plugins.some((p) => p.name === 'wjgoarxiv-skills-app' && p.source === `./${BUNDLE_DIR}`));
  const dir = join(root, BUNDLE_DIR);
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  const [files, plugin] = bundlePlugin();
  const have = walk(dir).map((f) => f.slice(dir.length + 1)).filter((p) => p !== '.claude-plugin/plugin.json').sort();
  assert.deepEqual(have, [...files.keys()].sort(), 'run node scripts/app-zips.mjs --tree');
  for (const [p, src] of files) {
    assert.ok(readFileSync(join(dir, p)).equals(readFileSync(src)), `${p} differs: run node scripts/app-zips.mjs --tree`);
    assert.equal(statSync(join(dir, p)).mode & 0o111, statSync(src).mode & 0o111, `${p} executable bit`);
  }
  assert.deepEqual(JSON.parse(readFileSync(join(dir, '.claude-plugin/plugin.json'), 'utf8')), plugin);
});

// video, lit-strobe-reel and agentvfx need Blender or the agentvfx npm engine and deck-director a headless browser,
// which the app's chat sandbox lacks.
test('the app bundle leaves out the skills the app sandbox cannot run, and keeps every other skill', () => {
  const [files] = bundlePlugin();
  const ids = new Set([...files.keys()].filter((p) => /^skills\/[^/]+\/SKILL\.md$/u.test(p)).map((p) => p.split('/')[1]));
  for (const id of ['video', 'lit-strobe-reel', 'agentvfx', 'video-review', '3d-director', '3d-build', '3d-lookdev', '3d-assets', '3d-web', '3d-review', '3d-plant', 'deck-director']) {
    assert.ok(![...files.keys()].some((p) => p.startsWith(`skills/${id}/`)), `${id} is not in the app bundle`);
  }
  for (const id of ['ui-direction', 'design-critique', 'lit-typographic-motion', 'readme-studio']) assert.ok(ids.has(id), `${id} stays`);
  const from3d = [...files.values()].filter((src) => src.includes('/plugins/3dscenes/'));
  assert.deepEqual(from3d, [], 'a family with no skill in the bundle leaves its shared files out too');
});
