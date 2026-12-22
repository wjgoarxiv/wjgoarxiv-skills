#!/usr/bin/env node
// Objaverse models through the Hugging Face Hub (dataset allenai/objaverse), with a licence check on every object.
// Search goes by LVIS category (lvis-annotations.json.gz, 0.9 MB); each object's licence, name and author come from
// its metadata shard (about 3.6 MB per 5,000 objects, fetched once and cached); the path index
// (object-paths.json.gz, about 20 MB) is fetched once and cached. Objects are Sketchfab uploads under their own
// licences, mostly CC-BY: the licence mode is checked before a model is downloaded, and credits.md names each author.
// Usage: objaverse.mjs search --q chair [--limit 6] [--mode noncommercial|commercial]
//        objaverse.mjs get --uid <uid> --scene-dir work/ [--mode noncommercial|commercial]
// Exit codes: 0 ok, 2 refused (licence, bad uid) or no match, 3 network, 5 sniff failure.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { filesDir } from './cache.mjs';
import { download } from './fetch.mjs';
import { addAsset, allowed, toSpdx } from './licence.mjs';
import { writeCredits } from './credits.mjs';

const HUB = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main';
const UID = /^[0-9a-f]{32}$/u;

async function indexFile(rel, o = {}) {
  const dest = join(filesDir('objaverse', 'index', o.root), rel);
  if (!existsSync(dest) || statSync(dest).size === 0) {
    (o.log ?? console.log)(`objaverse: fetching ${rel} once into the cache`);
    await download({ rel: rel.split('/').pop(), url: `${HUB}/${rel}`, md5: null }, dest, o);
  }
  return JSON.parse(gunzipSync(readFileSync(dest)).toString('utf8'));
}

/** { uid, name, author, licence, url, path } for one object. */
export async function describe(uid, o = {}) {
  const paths = await indexFile('object-paths.json.gz', o);
  const path = paths[uid];
  if (!path) return null;
  const shard = path.split('/')[1];
  const meta = (await indexFile(`metadata/${shard}.json.gz`, o))[uid] ?? {};
  return { uid, name: meta.name ?? uid, author: meta.user?.username ?? '', licence: toSpdx(meta.license), url: meta.viewerUrl ?? `https://sketchfab.com/3d-models/${uid}`, path };
}

export async function search({ q, limit = 6, mode = 'noncommercial', o = {} }) {
  const lvis = await indexFile('lvis-annotations.json.gz', o);
  const words = q.toLowerCase().split(/\W+/u).filter(Boolean);
  const cats = Object.keys(lvis).filter((c) => words.every((w) => c.toLowerCase().includes(w)));
  const out = [];
  for (const c of cats) {
    for (const uid of lvis[c]) {
      if (out.length >= limit) break;
      const d = await describe(uid, o);
      if (d && allowed(d.licence, mode).ok) out.push({ ...d, category: c });
    }
  }
  return { cats, rows: out };
}

export async function get({ uid, sceneDir, mode = 'noncommercial', o = {}, log = console.log }) {
  if (!UID.test(uid ?? '')) { log(`refused: ${JSON.stringify(uid)} is not an Objaverse uid`); return { code: 2 }; }
  const d = await describe(uid, { ...o, log });
  if (!d) { log(`objaverse: ${uid} is not in the index`); return { code: 2 }; }
  const lic = allowed(d.licence, mode);
  log(lic.line);
  if (!lic.ok) return { code: 2 };
  const cached = join(filesDir('objaverse', uid, o.root), `${uid}.glb`);
  if (existsSync(cached)) log(`cache: hit ${uid}.glb`);
  else {
    const info = await download({ rel: `${uid}.glb`, url: `${HUB}/${d.path}`, md5: null }, cached, o);
    log(`${info.sniff} · ${(info.bytes / 1048576).toFixed(2)} MB`);
  }
  const dir = join(sceneDir, 'assets', 'objaverse', uid);
  mkdirSync(dir, { recursive: true });
  copyFileSync(cached, join(dir, `${uid}.glb`));
  const body = readFileSync(cached);
  addAsset(sceneDir, { source: 'objaverse (Sketchfab upload)', id: uid, name: d.name, type: 'model', url: d.url, author: d.author, licence: d.licence,
    retrieved: new Date().toISOString().slice(0, 10), noModify: lic.noModify ?? false,
    files: [{ path: join('assets', 'objaverse', uid, `${uid}.glb`), sha256: createHash('sha256').update(body).digest('hex'), bytes: body.length }] });
  writeCredits(sceneDir);
  log(`fetched: objaverse/${uid} "${d.name}" by ${d.author || 'unknown'} (${d.licence}) · assets.json and credits.md updated`);
  return { code: 0, file: join(dir, `${uid}.glb`) };
}

async function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  try {
    if (argv[0] === 'search' && arg('--q')) {
      const { cats, rows } = await search({ q: arg('--q'), limit: Number(arg('--limit') ?? 6), mode: arg('--mode') });
      if (!cats.length) { console.log(`objaverse: no LVIS category matches "${arg('--q')}"`); return 2; }
      for (const r of rows) console.log(`${r.uid} · ${r.name} · ${r.author} · ${r.licence} · ${r.category} · ${r.url}`);
      return 0;
    }
    if (argv[0] === 'get' && arg('--uid') && arg('--scene-dir')) return (await get({ uid: arg('--uid'), sceneDir: arg('--scene-dir'), mode: arg('--mode') })).code;
  } catch (e) { console.log(`objaverse: ${e.message}`); return e.code ?? 3; }
  console.error('usage: objaverse.mjs search --q words [--limit 6] [--mode m] | get --uid uid --scene-dir dir [--mode m]');
  return 2;
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2)).then((c) => process.exit(c));
