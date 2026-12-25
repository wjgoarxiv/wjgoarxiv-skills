#!/usr/bin/env node
// Build the Claude app uploads: one zip per family and one zip with every family (wjgoarxiv-skills-app-<version>.zip).
// Files come from `git ls-files`, so caches and other untracked files never ship. Each zip passes the upload gate
// first: the refusals the app has shown (a top-level bin/, < or > in a description) plus its name and length limits.
// Usage: node scripts/app-zips.mjs [--out <dir>]   (default dist/app)
//        node scripts/app-zips.mjs --tree [<dir>]  writes only the bundle as a plugin folder (default app/wjgoarxiv-skills-app,
//                                                  the folder the marketplace's wjgoarxiv-skills-app entry installs)
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUNDLE = 'wjgoarxiv-skills-code';
// The one path two families carry with different bytes; the decks copy names both lit-pptx and lit-docx.
const PICK = { 'lib/office-runtime.mjs': 'decks' };
// Skills the bundle leaves out: they need Blender, a headless browser or the agentvfx npm engine, which the app's chat
// sandbox lacks.
export const APP_LEAVES_OUT = ['video', 'lit-strobe-reel', 'agentvfx', 'video-review',
  '3d-director', '3d-build', '3d-lookdev', '3d-assets', '3d-web', '3d-review', '3d-plant', 'deck-director'];

const git = (args) => {
  const r = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout;
};
const manifest = (family) => JSON.parse(readFileSync(join(root, 'plugins', family, '.claude-plugin/plugin.json'), 'utf8'));
// Paths inside plugins/<family>, without its .claude-plugin/ folder.
export const familyFiles = (family) => git(['ls-files', '-z', `plugins/${family}`]).split('\0').filter(Boolean)
  .map((p) => p.slice(`plugins/${family}/`.length)).filter((p) => !p.startsWith('.claude-plugin/'));

// Every family the bundle plugin depends on, merged into one tree: { files: path -> family, conflicts: [...] }.
export function planBundle() {
  const families = manifest(BUNDLE).dependencies;
  const files = new Map();
  const conflicts = [];
  const blob = (family, p) => readFileSync(join(root, 'plugins', family, p));
  for (const family of families) {
    for (const p of familyFiles(family)) {
      if (p === 'README.md') continue; // each family describes itself; the bundle has its own README
      const had = files.get(p);
      if (had === undefined) { files.set(p, family); continue; }
      if (blob(had, p).equals(blob(family, p))) continue;
      if (PICK[p]) { files.set(p, PICK[p]); continue; }
      conflicts.push(`${p}: ${had} and ${family} differ`);
    }
  }
  return { families, files, conflicts };
}

const description = (md) => {
  const front = md.match(/^---\n([\s\S]*?)\n---/u);
  return front && { name: front[1].match(/^name:\s*"?([^"\n]*)/mu)?.[1].trim(), text: (front[1].match(/^description:\s*(.*)$/mu)?.[1] ?? '').replace(/^"|"$/gu, '') };
};

// The upload gate for one plugin tree: { path -> source file } plus its plugin.json.
export function gate(files, plugin) {
  const red = [];
  const checkName = (where, name) => {
    if (!/^[a-z0-9-]{1,64}$/u.test(name ?? '')) red.push(`${where}: name "${name}" is not a-z, 0-9 and -`);
    if (/anthropic|claude/u.test(name ?? '')) red.push(`${where}: name "${name}" uses a reserved word`);
  };
  const checkText = (where, text) => {
    if (/[<>]/u.test(text)) red.push(`${where}: < or > in the description`);
    if (text.length > 1024) red.push(`${where}: description is ${text.length} characters (1024 at most)`);
  };
  checkName('plugin.json', plugin.name);
  checkText('plugin.json', plugin.description ?? '');
  for (const [p, src] of files) {
    if (p.startsWith('bin/')) red.push(`${p}: the app refuses a top-level bin/ folder`);
    if (/^skills\/[^/]+\/SKILL\.md$/u.test(p)) {
      const d = description(readFileSync(src, 'utf8'));
      if (!d) { red.push(`${p}: no frontmatter`); continue; }
      checkName(p, d.name);
      checkText(p, d.text);
    }
  }
  return red;
}

function writeZip(out, name, files, plugin) {
  const tree = join(out, '.tree', name);
  writeTree(tree, files, plugin);
  const zip = join(out, `${name}-${plugin.version}.zip`);
  rmSync(zip, { force: true });
  const r = spawnSync('zip', ['-r', '-X', '-q', zip, '.'], { cwd: tree, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`zip ${name}: ${r.stderr || r.error}`);
  rmSync(tree, { recursive: true, force: true });
  return zip;
}

// The bundle's version: all's major.minor, then the families' versions added up (major*10000 + minor*100 + patch each).
// Every family change bumps that family's version, so the bundle's rises with it and needs no hand bump.
export const bundleVersion = () => {
  const n = manifest(BUNDLE).dependencies.reduce((sum, f) => {
    const [a, b, c] = manifest(f).version.split('.').map(Number);
    return sum + a * 10000 + b * 100 + c;
  }, 0);
  return `${manifest(BUNDLE).version.split('.').slice(0, 2).join('.')}.${n}`;
};
export const BUNDLE_DIR = 'app/wjgoarxiv-skills-app';
// Files only the bundle carries: the README Anthropic's directory shows as the listing, and its icon once one exists.
const BUNDLE_EXTRAS = 'scripts/app-bundle';
const REPO = 'https://github.com/wjgoarxiv/wjgoarxiv-skills';
// Every host the bundle's scripts reach on their own; the README's "Data and network" section names each one.
const BUNDLE_HOSTS = ['registry.npmjs.org', 'pypi.org', 'files.pythonhosted.org', 'cdn.jsdelivr.net', 'raw.githubusercontent.com',
  'www.apache.org', 'huggingface.co', 'api.github.com'];

// The bundle plugin: { path -> source file } and its plugin.json.
export function bundlePlugin() {
  const { families, files } = planBundle();
  const all = manifest(BUNDLE);
  const licenses = [...new Set(families.flatMap((f) => manifest(f).license.split(' AND ')))];
  // A family whose every skill is left out sends nothing, its shared lib included.
  const sends = new Set([...files].filter(([p]) => /^skills\/[^/]+\/SKILL\.md$/u.test(p) && !APP_LEAVES_OUT.includes(p.split('/')[1])).map(([, f]) => f));
  const kept = [...files].filter(([p, f]) => sends.has(f) && !APP_LEAVES_OUT.some((id) => p.startsWith(`skills/${id}/`)));
  const tree = new Map(kept.map(([p, f]) => [p, join(root, 'plugins', f, p)]));
  const extras = git(['ls-files', '-z', BUNDLE_EXTRAS]).split('\0').filter(Boolean);
  for (const p of extras) tree.set(p.slice(BUNDLE_EXTRAS.length + 1), join(root, p));
  const icon = tree.has('icon.png') ? { icon: './icon.png' } : {};
  return [tree,
    { name: 'wjgoarxiv-skills-app', displayName: 'wjgoarxiv-skills', description: 'The wjgoarxiv-skills families that run in the Claude app, in one plugin: decks, documents, figures, design, video-covers and sheets.', version: bundleVersion(), author: all.author, license: licenses.join(' AND '), keywords: all.keywords,
      homepage: REPO, repository: REPO, ...icon, documentationUrl: `${REPO}#claude-app`, supportUrl: `${REPO}/issues`,
      privacyPolicyUrl: `${REPO}/blob/main/${BUNDLE_DIR}/README.md#data-and-network`, network: { hosts: BUNDLE_HOSTS }, skills: './skills' }];
}

function writeTree(tree, files, plugin) {
  rmSync(tree, { recursive: true, force: true });
  for (const [p, src] of files) {
    mkdirSync(dirname(join(tree, p)), { recursive: true });
    copyFileSync(src, join(tree, p));
  }
  mkdirSync(join(tree, '.claude-plugin'), { recursive: true });
  writeFileSync(join(tree, '.claude-plugin/plugin.json'), `${JSON.stringify(plugin, null, 2)}\n`);
}

function main() {
  const at = process.argv.indexOf('--out');
  const out = resolve(at === -1 ? join(root, 'dist/app') : process.argv[at + 1]);
  mkdirSync(out, { recursive: true });
  const { families, conflicts } = planBundle();
  const red = conflicts.map((c) => `bundle: ${c}`);
  const jobs = families.map((family) => [family, new Map(familyFiles(family).map((p) => [p, join(root, 'plugins', family, p)])), manifest(family)]);
  jobs.push(['wjgoarxiv-skills-app', ...bundlePlugin()]);
  for (const [name, tree, plugin] of jobs) red.push(...gate(tree, plugin).map((r) => `${name}: ${r}`));
  if (red.length) {
    console.error(`GATE RED\n${red.join('\n')}`);
    process.exit(1);
  }
  const treeAt = process.argv.indexOf('--tree');
  if (treeAt !== -1) {
    const [, files, plugin] = jobs.at(-1);
    const dir = resolve(root, process.argv[treeAt + 1] ?? BUNDLE_DIR);
    writeTree(dir, files, plugin);
    console.log(`${dir} (${plugin.name} ${plugin.version})`);
    // A new file is left out until git knows it, and the copy would then miss what its neighbours import.
    const left = git(['ls-files', '-z', '--others', '--exclude-standard', 'plugins']).split('\0').filter(Boolean);
    if (left.length) console.error(`LEFT OUT, not in git yet: ${left.join(', ')}\nRun git add on them, then this command again, before you commit.`);
    return;
  }
  for (const [name, tree, plugin] of jobs) console.log(writeZip(out, name, tree, plugin));
  rmSync(join(out, '.tree'), { recursive: true, force: true });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
