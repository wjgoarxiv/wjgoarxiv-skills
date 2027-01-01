#!/usr/bin/env node
// Maintains the design plugin's library catalogue (plugins/design/skills/frontend-ui-ux/data/web-libraries.json).
//   node scripts/web-libraries.mjs facts --page page.html --out facts.json     facts only: names, licences, npm versions and hashes
//   node scripts/web-libraries.mjs build --facts facts.json --judged a.json[,b.json] [--out file]   facts + hand-written fields
//   node scripts/web-libraries.mjs check [file] [--page page.html]             exit 1 and one line per fault; --page also compares
//                                                                              the words and the full list with the saved page
//   node scripts/web-libraries.mjs measure --facts facts.json [--only a,b]     for pages without a build step: which files of the
//                                                                              package to take, and their compressed size
//   node scripts/web-libraries.mjs refresh                                     newer npm versions, dates and hashes, written in place
//
// page.html is a saved copy of https://webdev.teknium.io/. It is never committed, and none of its wording may enter a record:
// `purpose`, `motion` and the notes are written by hand in our own words. Package files are never run here.
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openPackage, pickFiles } from '../plugins/design/skills/frontend-ui-ux/scripts/add-library.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const CATALOGUE = join(ROOT, 'plugins/design/skills/frontend-ui-ux/data/web-libraries.json');
export const SCHEMA = 'litfamily.web-libraries/v1';

// Section title on the page -> our own short family name.
const FAMILIES = {
  'Typography & text': 'typography', 'Opinionated component kits': 'component-kits', 'Tactile & odd widgets': 'tactile',
  'Motion, physics & interaction': 'motion', 'Music, synths & notation': 'music', 'Retro OS & themed CSS': 'retro-css',
  'Text-mode & braille graphics': 'text-graphics', 'Shaders, WebGL & 3D': 'shaders', 'Generative art & plotters': 'generative',
  'Scroll, pages & transitions': 'scroll', 'Materials, 3D & splats': 'materials', 'Visual effects & generative art': 'effects',
  'CSS-only & stylesheets': 'css-only', 'Games, consoles & emulators': 'games', 'Audio-visual & feedback': 'audio-visual',
  'Data, maps & graphs as art': 'data-art', 'Physics & simulation': 'physics', 'React component registries': 'react-registries',
  'React Bits, in depth': 'react-bits', 'Creative coding & sound': 'creative-coding', 'Dither, pixel & ASCII': 'dither',
  'Paper Shaders, in depth': 'paper-shaders', 'Hand-drawn & sketchy': 'hand-drawn',
};
export const STACKS = ['vanilla', 'css', 'web-components', 'react', 'vue', 'svelte'];
// The signature moment kinds of house-styles.md section 6, then plain tasks.
export const USES = [
  'hero-composition', 'type-set-piece', 'data-moment', 'diagram', 'motion-detail', 'interactive-object', 'chart', 'empty-state', 'header-detail',
  'text-effect', 'typography', 'handwriting', 'number', 'icon', 'background', 'image-effect', 'gallery', 'carousel', 'comparison', 'scroll',
  'page-transition', 'layout-animation', 'animation', 'drag', 'cursor', 'loader', 'confetti', 'toast', 'drawer', 'command-menu', 'tooltip',
  'form-control', 'component-kit', 'theme', 'sketchy', 'pixel', 'ascii', 'terminal', 'pattern', 'color', 'map', 'graph', 'gauge', 'code',
  'editor', 'page-layout', 'print', 'export-image', '3d', 'physics', 'generative', 'sound', 'music', 'video', 'game', 'emulator',
];
const TIERS = ['recipe', 'listed', 'search-only'];
const FREE = new Set(['MIT', 'Apache-2.0', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Zlib', '0BSD', 'Unlicense', 'CC0-1.0']);
const KNOWN = /^(?:MIT|Apache-2\.0|ISC|BSD-[23]-Clause|Zlib|0BSD|Unlicense|CC0-1\.0|MPL-2\.0|LGPL-[23]\.[01]|GPL-[23]\.0|AGPL-3\.0|CC-BY(?:-SA|-NC)*-4\.0|GSAP Standard|Aceternity License|OFL-1\.1|PolyForm Shield)/u;

// Licence text from the page and, when there is a package, from npm -> { kind: free | conditions | unclear, note? }
export function termsOf(licence, npmLicence = null) {
  const text = String(licence ?? '').trim();
  if (!text) return { kind: 'unclear', note: 'no readable licence' };
  const bare = text.replace(/\s*\((?:declared in [^)]*)\)$/u, '');
  const free = bare.split(/\s+OR\s+/u).every((part) => FREE.has(part));
  const npm = npmLicence && String(npmLicence).replace(/[()]/gu, '').replace('Zero-Clause BSD', '0BSD').trim();
  if (npm && free && !npm.split(/\s+OR\s+/u).some((part) => FREE.has(part))) return { kind: 'unclear', note: `the project says ${bare}, its npm entry says ${npm}` };
  if (free) return { kind: 'free' };
  const inner = /\((.+)\)$/u.exec(text)?.[1];
  const note = /Commons Clause/u.test(text) ? 'use it in your site; do not sell or republish the components themselves'
    : /^MPL|^LGPL/u.test(text) ? `${bare.split(' ')[0]}: changes to the library's own files must stay open`
      : /^CC-BY/u.test(text) ? 'name the author where you use it'
        : /GSAP/u.test(text) ? 'free to use in sites; not in a tool that competes with Webflow'
          : inner ?? `read its licence first: ${text}`;
  return { kind: 'conditions', note };
}

const clean = (markup) => markup.replace(/<[^>]+>/gu, '').replace(/&amp;/gu, '&').replace(/&lt;/gu, '<').replace(/&gt;/gu, '>').replace(/&quot;/gu, '"').replace(/&#(?:39|x27);/gu, "'").replace(/\s+/gu, ' ').trim();

export function parsePage(source) {
  const cards = [];
  let family = null;
  for (const match of source.matchAll(/<h2[^>]*>(.*?)<\/h2>|<article class="card[^"]*" id="([^"]+)" data-fw="([^"]*)" data-tags="([^"]*)"(.*?)<\/article>/gsu)) {
    if (match[1] !== undefined) { family = FAMILIES[clean(match[1]).replace(/^[^\p{L}]+/u, '')] ?? null; continue; }
    const body = match[5];
    const pick = (pattern) => clean(pattern.exec(body)?.[1] ?? '');
    cards.push({
      id: match[2], family, stack: match[3], tags: match[4].split(' ').filter(Boolean),
      name: pick(/<h3>(.*?)<span class="dt"/su), install: pick(/class="install"><code>(.*?)<\/code>/su),
      licence: clean(body.slice(body.lastIndexOf('</pre>') + 6)).replace(/^.*↗\s*/u, '').split(' · ')[0].trim(),
      links: [...new Set([...body.matchAll(/href="(https?:\/\/[^"]+)"/gu)].map((link) => link[1]))],
    });
  }
  return cards;
}

// Package names that say little on their own.
const ID = { 'three.js AsciiEffect': 'three-asciieffect', 'mo.js': 'mojs', 'Kinesis 2': 'kinesis', 'Shan Shui (shan-shui-inf)': 'shan-shui', 'Lottie + lottie-interactivity': 'lottie-interactivity', 'Material Line Icons (line-md)': 'line-md', '<qr-code> (bitjson)': 'qr-code', 'Shader Lab (basement.studio)': 'shader-lab', 'Matrix digital rain (Rezmason)': 'matrix-rain', 'GSAP SplitText': 'gsap-splittext' };
const slug = (text) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/gu, '-').replace(/^-|-$/gu, '');
// One entry per library name: its demos merged, a stable id from the npm name.
export function groupCards(cards) {
  const byName = new Map();
  for (const card of cards) byName.set(card.name, [...(byName.get(card.name) ?? []), card]);
  const taken = new Set();
  return [...byName].map(([name, demos]) => {
    const links = [...new Set(demos.flatMap((demo) => demo.links))];
    const packages = links.map((link) => /^https:\/\/www\.npmjs\.com\/package\/(.+?)\/?$/u.exec(link)?.[1]).filter(Boolean);
    const stacks = new Set(demos.map((demo) => demo.stack));
    const own = packages[0] && !packages[0].startsWith('@') ? slug(packages[0]) : null;
    const plain = slug(name.replace(/\.js$/iu, ''));
    const id = [ID[name], own, plain, `${plain}-2`].find((candidate) => candidate && !taken.has(candidate));
    taken.add(id);
    return {
      id, name, families: [...new Set(demos.map((demo) => demo.family))], stack: STACKS.find((stack) => stacks.has(stack)) ?? demos[0].stack,
      also_react: stacks.size > 1 && stacks.has('react'), demos: demos.length, tags: [...new Set(demos.flatMap((demo) => demo.tags))],
      install: demos[0].install, licence: demos[0].licence, package: packages[0] ?? null,
      source: links.find((link) => /^https:\/\/(?:github|gitlab|codeberg)\./u.test(link)) ?? links.find((link) => link.startsWith('https://') && !link.includes('npmjs.com')) ?? links[0],
      links,
    };
  });
}

const fetchOk = async (url) => {
  const get = () => fetch(url, { headers: { 'User-Agent': 'catalogue-check' }, signal: AbortSignal.timeout(25_000) });
  const response = await get().catch(get);
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response;
};

// The npm side: pinned version, date, hash, licence and the one file the package offers to a browser.
export async function npmFacts(name) {
  const doc = await (await fetchOk(`https://registry.npmjs.org/${name.replace('/', '%2f')}`)).json();
  const version = doc['dist-tags'].latest;
  const release = doc.versions[version];
  const licence = release.license ?? doc.license ?? null;
  return {
    name, version, released: (doc.time?.[version] ?? '').slice(0, 10), integrity: release.dist?.integrity ?? null, shasum: release.dist?.shasum ?? null,
    licence: typeof licence === 'object' ? licence?.type ?? null : licence, deprecated: Boolean(release.deprecated),
    install_scripts: ['preinstall', 'install', 'postinstall'].some((key) => release.scripts?.[key]), peers: Object.keys(release.peerDependencies ?? {}),
  };
}

// Why a newer version is only reported and not taken over, or null. A person reads every licence that is missing or not the recorded one.
export function pinReason(record, now) {
  if (record.tier === 'recipe' || record.npm.files) return 'the pinned one was tested';
  if (!now.licence) return 'the new one names no licence';
  return now.licence === record.licence ? null : `its licence is ${now.licence}, the record says ${record.licence || 'none'}`;
}

// What a browser would load: the package's own script and style, the script's compressed size, and whether it imports others.
// A hint for the person writing the record; the published size comes from the files a record names.
async function browserFiles(npm) {
  const { entrypoints } = await (await fetchOk(`https://data.jsdelivr.com/v1/packages/npm/${npm.name}@${npm.version}/entrypoints`)).json();
  const [js, css] = [entrypoints.js?.file, entrypoints.css?.file];
  if (!js) return { js: null, css: css ?? null };
  const body = Buffer.from(await (await fetchOk(`https://cdn.jsdelivr.net/npm/${npm.name}@${npm.version}${js}`)).arrayBuffer());
  return { js, css: css ?? null, kb: Math.round(gzipSync(body).length / 102.4) / 10, imports: /(?:^|[;\n}])\s*(?:import|export)\s*[\w{*"'][^;]*from\s*["']|require\(["'][^./]/u.test(body.toString('latin1')) };
}

async function inParallel(items, width, work) {
  const queue = items.entries();
  await Promise.all(Array.from({ length: width }, async () => { for (const [, item] of queue) await work(item); }));
}

export async function collectFacts(page) {
  const groups = groupCards(parsePage(page));
  await inParallel(groups.filter((group) => group.package), 8, async (group) => {
    try { group.npm = await npmFacts(group.package); } catch (error) { group.npm_error = error.message; return; }
    try { group.browser = await browserFiles(group.npm); } catch (error) { group.browser = { error: error.message.slice(0, 80) }; }
  });
  return groups;
}

// An import of another package, which a plain page cannot resolve, and the signs of a module script.
const OTHER_PACKAGE = /(?:^|[;\n}])\s*(?:(?:import|export)\s*[\w{*$][^;"']*?from\s*|import\s*)["'](?!\.{1,2}\/)[^"']+["']/u;
const MODULE = /(?:^|[;\n}])\s*(?:export\s*(?:\{|\*|default|const|class|function)|import\s*[\w{*"'])|\bimport\.meta\b/u;
// CommonJS only: nothing a browser could load.
const nodeOnly = (code) => /\brequire\(\s*["']/u.test(code) || (/(?:^|\n)(?:module\.exports|exports\.\w+)\s*=|(?:^|\n|;)Object\.defineProperty\(exports\b/u.test(code) && !/typeof\s+(?:exports|module|define)/u.test(code));

// Opened alone in a real browser and failed: they need another library, a worklet, a JSON or WebAssembly file, or ship a broken bundle.
const NOT_ALONE = new Set(['cli-spinners', 'gl-transitions', 'glicol', 'motion-canvas', 'nexusui', 'number-flow', 'os-gui', 'p5-grain', 'pixi-filters', 'spessasynth-lib', 'svgbob-wasm', 'torph', 'wired-elements']);
const LOCAL_IMPORT = /\b(?:from|import)\s*["'](\.{1,2}\/[^"']+)["']/gu;

// Which files a plain page can take, out of the real package. Returns { files, kb, module? } or null.
export function browserPick(files, { js = null, css = null, stack }) {
  const real = (name) => {
    const path = name?.replace(/^\//u, '');
    return [path, path?.replace(/\.min(\.\w+)$/u, '$1')].find((candidate) => candidate && files.has(candidate)) ?? null;
  };
  const script = stack === 'css' ? null : real(js);
  const style = real(css);
  if (!script && (stack !== 'css' || !style)) return null;
  const code = script ? files.get(script).toString('utf8') : '';
  const names = [script, style].filter(Boolean);
  const picked = pickFiles(files, names);
  for (const [name, body] of picked) if (/\.m?js$/u.test(name) && (OTHER_PACKAGE.test(body.toString('utf8')) || nodeOnly(body.toString('utf8')))) return null;
  // A browser needs the full file name, and only loads scripts this way.
  for (const [name, body] of picked) if (/\.m?js$/u.test(name)) for (const [, address] of body.toString('utf8').matchAll(LOCAL_IMPORT)) if (!/\.m?js$/u.test(address)) return null;
  if (picked.size > 40) return null;
  const bytes = [...picked.values()].reduce((total, body) => total + gzipSync(body).length, 0);
  return { files: names, kb: Math.round(bytes / 102.4) / 10, ...(MODULE.test(code) ? { module: true } : {}) };
}

// Facts + hand-written fields -> one catalogue record.
export function toRecord(facts, judged, checked) {
  const licence = judged.licence ?? facts.licence;
  return {
    id: facts.id, name: facts.name, families: facts.families, stack: facts.stack, ...(facts.also_react ? { also_react: true } : {}),
    purpose: judged.purpose, use_for: judged.use_for, single_file: judged.single_file, motion: judged.motion, tier: judged.tier,
    licence, terms: judged.terms ?? termsOf(licence, judged.licence ? null : facts.npm?.licence), install: facts.install, source: facts.source,
    ...(facts.npm ? { npm: { name: facts.npm.name, version: facts.npm.version, released: facts.npm.released, integrity: facts.npm.integrity,
      ...(facts.npm.install_scripts ? { install_scripts: true } : {}), ...(facts.npm.deprecated ? { deprecated: true } : {}), ...(judged.files ? { files: judged.files } : {}), ...(judged.module ? { module: true } : {}) } } : {}),
    checked,
  };
}

const words = (text) => String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const RUN = 12;
// The first run of twelve words that a text shares with the page, or null.
export function sharedRun(text, page) {
  const have = words(text);
  const all = typeof page === 'string' ? ` ${words(page).join(' ')} ` : page;
  for (let at = 0; at + RUN <= have.length; at += 1) {
    const run = have.slice(at, at + RUN).join(' ');
    if (all.includes(` ${run} `)) return run;
  }
  return null;
}

// One line per fault, each starting with the record's id.
export function checkRecords(records, { page = null, expected = null } = {}) {
  const faults = [];
  const seen = new Set();
  const pageWords = page === null ? null : ` ${words(clean(page)).join(' ')} `;
  for (const record of records) {
    const fault = (text) => faults.push(`${record.id}: ${text}`);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(record.id ?? '')) fault('id must be lower-case words joined by hyphens');
    if (seen.has(record.id)) fault('listed twice');
    seen.add(record.id);
    if (!record.name) fault('name is missing');
    if (!record.families?.length || record.families.some((family) => !Object.values(FAMILIES).includes(family))) fault(`families ${JSON.stringify(record.families)}`);
    if (!STACKS.includes(record.stack)) fault(`stack "${record.stack}" is not one of ${STACKS.join(', ')}`);
    if (!record.purpose || record.purpose.length > 160 || record.purpose.length < 20) fault(`purpose needs 20 to 160 characters, has ${record.purpose?.length ?? 0}`);
    const odd = (record.use_for ?? []).filter((use) => !USES.includes(use));
    if (!record.use_for?.length || record.use_for.length > 5 || odd.length) fault(`use_for needs 1 to 5 tags of the fixed list${odd.length ? `; unknown: ${odd.join(', ')}` : ''}`);
    if (!['yes', 'no', 'unknown'].includes(record.single_file)) fault('single_file must be yes, no or unknown');
    if (!record.motion || record.motion.length > 140) fault('motion needs one short line on reduced motion, or "none"');
    if (!TIERS.includes(record.tier)) fault(`tier "${record.tier}" is not one of ${TIERS.join(', ')}`);
    const known = KNOWN.test(record.licence ?? '');
    if (record.licence && !known) fault(`licence "${record.licence}" is not a licence this catalogue knows`);
    const rule = termsOf(record.licence);
    if (!['free', 'conditions', 'unclear'].includes(record.terms?.kind) || (record.terms.kind === 'free' && rule.kind !== 'free')) fault(`terms "${record.terms?.kind}" does not fit licence "${record.licence}"`);
    else if (record.terms.kind !== 'free' && !record.terms.note) fault('terms need a note that says which condition');
    if (!/^https:\/\//u.test(record.source ?? '')) fault('source must be an https address');
    if (!/^\d{4}-\d{2}-\d{2}$/u.test(record.checked ?? '')) fault('checked must be a date');
    if (record.npm) {
      if (!/^\d+\.\d+\.\d+[\w.+-]*$/u.test(record.npm.version ?? '')) fault(`npm version "${record.npm.version}" is not pinned`);
      if (!/^sha512-[A-Za-z0-9+/]{86}==$/u.test(record.npm.integrity ?? '')) fault('npm integrity must be a sha512 value');
    }
    if (record.npm?.files && (!record.npm.files.length || !(record.npm.kb > 0) || record.npm.files.some((name) => name.startsWith('/') || name.split('/').includes('..')))) fault('npm files need paths inside the package and a measured size');
    if (record.single_file === 'yes' && record.npm && !record.npm.files) fault('single_file is yes but no file is named');
    if (pageWords) for (const field of ['purpose', 'motion']) {
      const run = sharedRun(record[field], pageWords);
      if (run) fault(`${field} repeats the page: "${run}"`);
    }
  }
  if (expected) for (const id of expected) if (!seen.has(id)) faults.push(`${id}: missing from the catalogue`);
  return faults;
}

export const writeCatalogue = (file, records) => {
  const head = { schema: SCHEMA, source: 'https://webdev.teknium.io/ (the list); facts from npm and each project; wording is our own', count: records.length };
  const lines = [...records].sort((a, b) => (a.id < b.id ? -1 : 1)).map((record) => `  ${JSON.stringify(record)}`);
  writeFileSync(file, `${JSON.stringify(head).slice(0, -1)},"libraries":[\n${lines.join(',\n')}\n]}\n`);
};

async function main(argv) {
  const [command, ...rest] = argv;
  const option = (name) => { const at = rest.indexOf(name); return at === -1 ? null : rest[at + 1]; };
  const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
  const today = new Date().toISOString().slice(0, 10);
  if (command === 'facts') {
    const facts = await collectFacts(readFileSync(option('--page'), 'utf8'));
    writeFileSync(option('--out'), `${JSON.stringify(facts, null, 1)}\n`);
    console.log(`${facts.length} libraries, ${facts.filter((item) => item.npm).length} with npm facts, ${facts.filter((item) => item.npm_error).length} npm errors`);
    return 0;
  }
  if (command === 'build') {
    const facts = new Map(json(option('--facts')).map((item) => [item.id, item]));
    const out = option('--out') ?? CATALOGUE;
    const records = new Map(existsSync(out) ? json(out).libraries.map((record) => [record.id, record]) : []);
    for (const judged of option('--judged').split(',').flatMap(json)) {
      if (!facts.has(judged.id)) throw new Error(`${judged.id}: no facts for this id`);
      records.set(judged.id, toRecord(facts.get(judged.id), judged, today));
    }
    writeCatalogue(out, [...records.values()]);
    console.log(`${records.size} records in ${out}`);
    return 0;
  }
  if (command === 'check') {
    const file = rest[0] && !rest[0].startsWith('--') ? rest[0] : CATALOGUE;
    const page = option('--page') ? readFileSync(option('--page'), 'utf8') : null;
    const records = json(file).libraries;
    const faults = checkRecords(records, { page, expected: page && groupCards(parsePage(page)).map((group) => group.id) });
    for (const fault of faults) console.log(fault);
    console.log(faults.length ? `FAIL: ${faults.length} fault(s) in ${records.length} records` : `OK: ${records.length} records`);
    return faults.length ? 1 : 0;
  }
  if (command === 'measure') {
    const facts = new Map(json(option('--facts')).map((item) => [item.id, item]));
    const records = json(CATALOGUE).libraries;
    const only = option('--only')?.split(',');
    for (const record of records.filter((item) => NOT_ALONE.has(item.id))) {
      for (const field of ['files', 'kb', 'module']) delete record.npm[field];
      record.single_file = 'no';
    }
    for (const record of records) if (only?.includes(record.id) && record.npm) delete record.npm.kb;
    const open = records.filter((record) => record.npm && !record.npm.kb && !NOT_ALONE.has(record.id) && !['react', 'vue', 'svelte'].includes(record.stack) && (!only || only.includes(record.id)));
    await inParallel(open, 8, async (record) => {
      try {
        const files = await openPackage(record.npm);
        const wanted = record.npm.files;
        const pick = wanted ? { files: wanted, kb: Math.round([...pickFiles(files, wanted).values()].reduce((total, body) => total + gzipSync(body).length, 0) / 102.4) / 10 }
          : browserPick(files, { ...facts.get(record.id).browser, stack: record.stack });
        if (pick) Object.assign(record.npm, pick);
      } catch (error) { console.log(`${record.id}: ${error.message}`); }
      // The package decides, not the guess: a file that stands alone is a yes, none is never a yes.
      if (record.npm.files && record.single_file === 'unknown') record.single_file = 'yes';
      if (!record.npm.files && record.single_file === 'yes') record.single_file = 'unknown';
    });
    // A folder under recipes/ is what makes an entry a recipe.
    for (const record of records) {
      if (existsSync(join(ROOT, 'plugins/design/skills/frontend-ui-ux/recipes', record.id))) record.tier = 'recipe';
      else if (record.tier === 'recipe') record.tier = 'listed';
    }
    writeCatalogue(CATALOGUE, records);
    console.log(`${records.filter((record) => record.npm?.files).length} of ${records.length} records name their files`);
    return 0;
  }
  if (command === 'refresh') {
    const records = json(CATALOGUE).libraries;
    await inParallel(records.filter((record) => record.npm), 8, async (record) => {
      const now = await npmFacts(record.npm.name);
      if (now.version === record.npm.version) { record.checked = today; return; }
      const reason = pinReason(record, now);
      if (reason) { console.log(`${record.id}: left at ${record.npm.version}, ${now.version} is out: ${reason}`); return; }
      Object.assign(record.npm, { version: now.version, released: now.released, integrity: now.integrity });
      record.checked = today;
    });
    writeCatalogue(CATALOGUE, records);
    console.log(`${records.length} records`);
    return 0;
  }
  console.log('usage: web-libraries.mjs facts|build|measure|check|refresh (see the header)');
  return 2;
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) process.exitCode = await main(process.argv.slice(2));
