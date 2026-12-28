#!/usr/bin/env node
// NVIDIA SimReady models from the Hugging Face Hub (dataset nvidia/simready-assets): over 3,000 props at real size in
// OpenUSD, all CC-BY 4.0, no login. Every asset is one folder named by category and object (handTool_wrench_a01). The
// folder index is read once and kept for a week; an asset's file list gives sizes and SHA-256 before any download.
// Only what a render needs is fetched: USD files and textures, not the doubled source_assets/, MDL shaders or previews.
// Usage: simready.mjs search --q "fire extinguisher" [--limit 8] [--thumbs work/thumbs]
//        simready.mjs get --id <id> --scene-dir work/ [--role background|mid|hero] [--mode noncommercial|commercial] [--allow-large]
// Exit codes: 0 ok, 2 refused (bad id, size cap) or no match, 3 network, 5 not in the dataset, checksum or sniff failure.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cachedJson, filesDir } from './cache.mjs';
import { getJson } from './client.mjs';
import { writeCredits } from './credits.mjs';
import { download, ID, Refusal, ROLE_CAP_MB, saveThumbs } from './fetch.mjs';
import { addAsset, allowed } from './licence.mjs';
import { safeEntryPath } from '../../../lib/safe-extract.mjs';

const REPO = 'https://huggingface.co/datasets/nvidia/simready-assets';
const TREE = 'https://huggingface.co/api/datasets/nvidia/simready-assets/tree/main';
const LICENCE = 'CC-BY-4.0';
const WEEK = 7 * 86400e3;
const RENDER = /\.(usd|usda|usdc|png|jpe?g|exr|hdr|tga|tiff?)$/iu;
const mb = (bytes) => (bytes / 1048576).toFixed(1);
const urlOf = (path) => `${REPO}/resolve/main/${path.split('/').map(encodeURIComponent).join('/')}`;

/** Every asset id, from the paged folder listing, kept in the cache for a week. */
async function index(o = {}) {
  const file = join(filesDir('simready', 'index', o.root), 'ids.json');
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < WEEK) return JSON.parse(readFileSync(file, 'utf8'));
  const ids = [];
  for (let url = `${TREE}?limit=1000`; url;) {
    const res = await getJson(url, { headersTimeout: 60000, ...o }); // the first listing of the day is slow
    ids.push(...(await res.json()).filter((x) => x.type === 'directory' && ID.test(x.path)).map((x) => x.path));
    url = res.headers.get('link')?.match(/<([^>]+)>;\s*rel="next"/u)?.[1];
  }
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(ids));
  return ids;
}

/** What a render needs of one asset: { files: [{ rel, url, size, sha256 }], bytes, root, thumb }, or null. */
async function plan(id, o = {}) {
  const base = `${id}/simready_usd/`;
  const { data } = await cachedJson(`${TREE}/${id}?recursive=true&limit=1000`, { ...o, log: () => {} });
  const all = data.filter((x) => x.type === 'file' && x.path.startsWith(base)).map((x) => ({ ...x, rel: x.path.slice(base.length) }));
  const files = all.filter((x) => RENDER.test(x.rel) && !/(^|\/)(\.|source_assets\/)/u.test(x.rel))
    .map((x) => ({ rel: x.rel, url: urlOf(x.path), size: x.size, sha256: x.lfs?.oid ?? null }));
  const root = files.find((f) => /^[^/]+\.usd[ac]?$/u.test(f.rel))?.rel;
  if (!root) return null;
  const thumb = all.find((x) => x.rel === `.thumbs/256x256/${root}.png`);
  return { files, root, bytes: files.reduce((s, f) => s + f.size, 0), thumb: thumb && urlOf(thumb.path) };
}

/** Ids ranked by how many of the words they hold, a whole word of the name before a part of one. */
export async function search({ q, limit = 8, o = {} }) {
  const words = q.toLowerCase().split(/\W+/u).filter(Boolean);
  const hits = (await index(o)).map((id) => {
    const own = id.replace(/([a-z])([A-Z])/gu, '$1_$2').toLowerCase().split('_');
    return { id, score: words.reduce((s, w) => s + (own.includes(w) ? 3 : id.toLowerCase().includes(w) ? 2 : 0), 0) };
  }).filter((x) => x.score).sort((a, b) => b.score - a.score).slice(0, limit);
  return Promise.all(hits.map(async ({ id }) => {
    const p = await plan(id, o);
    return { id, bytes: p?.bytes ?? 0, thumb: p?.thumb };
  }));
}

export async function get({ id, sceneDir, role = 'mid', mode = 'noncommercial', allowLarge = false, o = {}, log = console.log }) {
  if (!ID.test(id ?? '')) throw new Refusal(`refused: asset id ${JSON.stringify(id)} is not a plain id`, 2);
  if (!ROLE_CAP_MB[role]) throw new Refusal(`refused: role ${role} is not background, mid or hero`, 2);
  log(allowed(LICENCE, mode).line);
  if (!(await index(o)).includes(id)) throw new Refusal(`${id} is not in the dataset; run search first`, 5);
  const p = await plan(id, o);
  if (!p) throw new Refusal(`${id} has no USD file at the top of its folder`, 5);
  log(`preflight: ${p.files.length} files, ${mb(p.bytes)} MB for ${role} (cap ${ROLE_CAP_MB[role]} MB)`);
  if (p.bytes > ROLE_CAP_MB[role] * 1048576 && !allowLarge) throw new Refusal(`refused: ${mb(p.bytes)} MB is over the ${role} cap; pick a lighter variant from search, or pass --allow-large`, 2);
  const cacheDir = filesDir('simready', id, o.root);
  const rel = join('assets', 'simready', id);
  const one = async (f) => {
    if (!safeEntryPath(cacheDir, f.rel)) throw new Refusal(`refused: file path ${f.rel} leaves the asset folder`, 5);
    const cached = join(cacheDir, f.rel);
    const held = existsSync(cached) ? createHash('sha256').update(readFileSync(cached)).digest('hex') : null;
    const hit = held && statSync(cached).size === f.size && (!f.sha256 || held === f.sha256);
    const info = hit ? { sha256: held, bytes: f.size } : await download(f, cached, o).catch((e) => {
      if (e instanceof Refusal) throw e;
      log(`retry: ${f.rel} (${e.message})`); // the file host stalls now and then
      return download(f, cached, o);
    });
    const target = join(sceneDir, rel, f.rel);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(cached, target);
    return { path: join(rel, f.rel), sha256: info.sha256, bytes: info.bytes };
  };
  const recorded = [];
  for (let i = 0; i < p.files.length; i += 2) recorded.push(...await Promise.all(p.files.slice(i, i + 2).map(one))); // more at once starves a slow line
  addAsset(sceneDir, { source: 'simready', id, name: id, type: 'model', url: `${REPO}/tree/main/${id}`, author: 'NVIDIA', licence: LICENCE,
    retrieved: new Date().toISOString().slice(0, 10), files: recorded });
  writeCredits(sceneDir);
  const file = join(sceneDir, rel, p.root);
  log(`fetched: ${file} by NVIDIA (${LICENCE}) · sha256 checked · assets.json and credits.md updated`);
  return { code: 0, file };
}

async function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  try {
    if (argv[0] === 'search' && arg('--q')) {
      const rows = await search({ q: arg('--q'), limit: Number(arg('--limit') ?? 8) });
      for (const r of rows) console.log(`${r.id} · NVIDIA · ${LICENCE} · ${mb(r.bytes)} MB`);
      if (!rows.length) { console.log(`simready: no asset name holds "${arg('--q')}"; try the plain object word`); return 2; }
      if (arg('--thumbs')) await saveThumbs(rows, arg('--thumbs'));
      return 0;
    }
    if (argv[0] === 'get' && arg('--id') && arg('--scene-dir')) {
      return (await get({ id: arg('--id'), sceneDir: arg('--scene-dir'), role: arg('--role'), mode: arg('--mode'), allowLarge: argv.includes('--allow-large') })).code;
    }
  } catch (e) { console.log(e.message.startsWith('refused') ? e.message : `simready: ${e.message}${e.code ? '' : '; run the same command again, finished files are kept'}`); return e.code ?? 3; }
  console.error('usage: simready.mjs search --q words [--limit 8] [--thumbs dir] | get --id id --scene-dir dir [--role r] [--mode m] [--allow-large]');
  return 2;
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2)).then((c) => process.exit(c));
