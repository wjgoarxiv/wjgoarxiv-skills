#!/usr/bin/env node
// Search and fetch assets from public APIs, looking before downloading. A fetch reads the asset's file list first and
// checks that the wanted resolution and format exist (a miss prints what does exist and downloads nothing), checks the
// licence against the brief's mode before any transfer, keeps to a size cap per role unless --allow-large, streams to a
// temporary file, verifies the published md5, sniffs the bytes, and only then moves the file into place, records it in
// the scene's assets.json and regenerates credits.md.
//
// Usage:
//   fetch.mjs search --source polyhaven|ambientcg|smithsonian --type hdri|texture|model --q "words" [--limit 8]
//   fetch.mjs search --source commons --type photo --q "moka pot" --thumbs work/photos   (real photos to look at, never to place)
//   fetch.mjs get --source polyhaven|ambientcg --type hdri|texture|model --id <id> --scene-dir work/ [--role background|mid|hero]
//             [--res 1k] [--format hdr] [--maps Diffuse,Rough,nor_gl] [--mode noncommercial|commercial] [--allow-large]
// Exit codes: 0 ok, 2 usage or refused (licence, bad id, size cap), 3 network or server error, 5 preflight miss, checksum or sniff failure.
import { createHash } from 'node:crypto';
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { readBody, request } from './client.mjs';
import { cachedJson, filesDir, searchCached } from './cache.mjs';
import { addAsset, allowed, toSpdx } from './licence.mjs';
import { writeCredits } from './credits.mjs';
import { checkSniff, MAPS } from './formats.mjs';
import { safeEntryPath } from '../../../lib/safe-extract.mjs';

export const ROLE_RES = { background: '1k', mid: '2k', hero: '4k' };
export const ROLE_CAP_MB = { background: 80, mid: 250, hero: 700 };
export const ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$/u;
const COMMONS = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&prop=imageinfo&iiprop=url%7Cmime%7Cextmetadata&iiextmetadatafilter=LicenseShortName%7CArtist&iiurlwidth=500';
const FREE = /^(cc0|cc by(-sa)? \d|public domain|pd\b)/iu;
const PH = 'https://api.polyhaven.com';
const ACG = 'https://ambientcg.com/api/v3/assets';
const PH_TYPES = { hdri: 'hdris', texture: 'textures', model: 'models' };
const ACG_TYPES = { hdri: 'hdri', texture: 'material', model: '3d-model' };

export class Refusal extends Error { constructor(msg, code) { super(msg); this.code = code; } }

/** Search one source; [{ id, name, author, licence }]. */
export async function search({ source, type, q, limit = 8, o = {} }) {
  if (source === 'polyhaven') {
    let data;
    try { ({ data } = await cachedJson(`${PH}/assets?type=${PH_TYPES[type]}`, o)); } catch (e) {
      return searchCached(q, o.root).slice(0, limit).map((h) => ({ id: h.id, name: h.id, author: '', licence: 'CC0-1.0', note: `offline: ${e.message}` }));
    }
    const words = q.toLowerCase().split(/\W+/u).filter(Boolean);
    return Object.entries(data)
      .map(([id, a]) => ({ id, a, score: words.filter((w) => `${id} ${a.name} ${(a.tags ?? []).join(' ')} ${(a.categories ?? []).join(' ')}`.toLowerCase().includes(w)).length }))
      .filter((x) => x.score).sort((x, y) => y.score - x.score || (y.a.download_count ?? 0) - (x.a.download_count ?? 0)).slice(0, limit)
      .map(({ id, a }) => ({ id, name: a.name, author: Object.keys(a.authors ?? {}).join(', '), licence: 'CC0-1.0',
        tags: [...(a.categories ?? []), ...(a.tags ?? [])].slice(0, 8), thumb: a.thumbnail_url?.replace(/format=\w+/u, 'format=png') }));
  }
  if (source === 'ambientcg') {
    const { data } = await cachedJson(`${ACG}?q=${encodeURIComponent(q.trim().split(/[\s,]+/u).join(','))}&type=${ACG_TYPES[type]}&limit=${limit}&include=downloads`, o);
    return (data.assets ?? []).map((a) => ({ id: a.id, name: a.id, author: 'ambientCG', licence: 'CC0-1.0' }));
  }
  if (source === 'smithsonian') {
    const key = process.env.SI_API_KEY || 'DEMO_KEY';
    const { data } = await cachedJson(`https://api.si.edu/openaccess/api/v1.0/search?q=${encodeURIComponent(q)}&rows=${limit * 3}&api_key=${key}`, o);
    return (data.response?.rows ?? [])
      .filter((r) => r.content?.descriptiveNonRepeating?.metadata_usage?.access === 'CC0')
      .map((r) => ({ id: r.id, name: r.title, author: 'Smithsonian Institution', licence: 'CC0-1.0',
        files: JSON.stringify(r.content.descriptiveNonRepeating.online_media ?? {}).match(/https:[^"]+\.(glb|gltf|obj|zip)/giu) ?? [] }))
      .slice(0, limit);
  }
  if (source === 'commons') {
    const url = `${COMMONS}&gsrlimit=${limit * 3}&gsrsearch=${encodeURIComponent(q)}`;
    const ask = (left) => cachedJson(url, o).catch(async (e) => { // Commons search is often busy for a few seconds
      if (!left || !/ is busy /u.test(e.message)) throw e;
      await new Promise((r) => setTimeout(r, o.retryMs ?? 6000));
      return ask(left - 1);
    });
    const { data } = await ask(3);
    return Object.values(data.query?.pages ?? {}).sort((x, y) => x.index - y.index)
      .map((p) => ({ name: p.title.replace(/^File:/u, ''), info: p.imageinfo?.[0] ?? {} }))
      .map(({ name, info }) => ({ id: name.replace(/\.\w+$/u, '').replace(/[^A-Za-z0-9_.-]+/gu, '_').slice(0, 60) || 'photo', name, mime: info.mime, thumb: info.thumburl,
        author: (info.extmetadata?.Artist?.value ?? '').replace(/<[^>]*>/gu, '').trim(), licence: info.extmetadata?.LicenseShortName?.value ?? '' }))
      .filter((r) => /^image\/(jpeg|png)$/u.test(r.mime ?? '') && r.thumb && FREE.test(r.licence))
      .slice(0, limit).map(({ mime, ...r }, i) => ({ ...r, id: `${i + 1}_${r.id}` }));
  }
  throw new Refusal(`unknown source ${source} (polyhaven, ambientcg, smithsonian, commons; sketchfab has its own script)`, 2);
}

/** The download plan without transferring anything: { files: [{ rel, url, size, md5 }], have } or a Refusal. */
export async function preflight({ source, type, id, res, format, maps, o = {} }) {
  if (source === 'polyhaven') {
    const { data } = await cachedJson(`${PH}/files/${id}`, o);
    if (type === 'hdri') {
      const r = data.hdri?.[res];
      const f = r?.[format];
      if (!f) return { have: Object.entries(data.hdri ?? {}).map(([k, v]) => `${k}/${Object.keys(v).join('|')}`) };
      return { files: [{ rel: `${id}_${res}.${format}`, ...f }] };
    }
    if (type === 'texture') {
      const want = maps ?? ['Diffuse', 'Rough', 'nor_gl'];
      const missing = want.filter((m) => !data[m]?.[res]?.[format]);
      if (missing.length) {
        return { have: Object.keys(data).filter((k) => MAPS.polyhaven[k]).map((k) => `${k}: ${Object.keys(data[k]).join(', ')} (${Object.keys(Object.values(data[k])[0] ?? {}).join('|')})`), missing };
      }
      return { files: want.map((m) => ({ rel: `${id}_${m}_${res}.${format}`, ...data[m][res][format] })) };
    }
    const f = data[format]?.[res]?.[format];
    if (!f) return { have: ['gltf', 'blend', 'fbx', 'usd'].filter((k) => data[k]).map((k) => `${k}: ${Object.keys(data[k]).join(', ')}`) };
    const files = [{ rel: `${id}_${res}.${format}`, url: f.url, size: f.size, md5: f.md5 }];
    for (const [rel, inc] of Object.entries(f.include ?? {})) files.push({ rel, ...inc });
    return { files };
  }
  if (source === 'ambientcg') {
    const { data } = await cachedJson(`${ACG}?id=${id}&include=downloads`, o);
    const a = (data.assets ?? []).find((x) => x.id === id);
    if (!a) return { have: [] };
    const attr = `${res.toUpperCase()}-${(format ?? (type === 'hdri' ? 'HDR' : 'JPG')).toUpperCase()}`;
    const d = (a.downloads ?? []).find((x) => x.attributes === attr);
    if (!d) return { have: (a.downloads ?? []).map((x) => x.attributes) };
    return { files: [{ rel: `${id}_${attr}.${d.extension}`, url: d.url, size: d.size, md5: null, zip: d.extension === 'zip' }] };
  }
  throw new Refusal(`get supports polyhaven and ambientcg; use the Smithsonian file links from search, or sketchfab.mjs`, 2);
}

/** Streams one file to `dest` through a .part file; verifies the published md5 or sha256 and sniffs. Returns { sha256, bytes, md5ok }. */
export async function download(file, dest, o = {}) {
  const part = `${dest}.part`;
  mkdirSync(dirname(dest), { recursive: true });
  const md5 = createHash('md5'); const sha = createHash('sha256');
  let bytes = 0; let head = Buffer.alloc(0);
  const out = createWriteStream(part);
  try {
    const res = await request(file.url, { ...o, fileLink: true, headersTimeout: o.headersTimeout ?? 20000 });
    if (!res.ok) throw new Refusal(`${new URL(file.url).hostname} answered ${res.status} for ${file.rel}`, 3);
    await readBody(res, { idleTimeout: o.idleTimeout ?? 30000, onChunk: (c) => {
      const b = Buffer.from(c);
      md5.update(b); sha.update(b); bytes += b.length;
      if (head.length < 512) head = Buffer.concat([head, b]).subarray(0, 512);
      out.write(b);
    } });
    await new Promise((r, j) => out.end((e) => (e ? j(e) : r())));
    const digest = md5.digest('hex');
    if (file.md5 && digest !== file.md5) throw new Refusal(`md5 mismatch for ${file.rel}: got ${digest}, published ${file.md5}; deleted`, 5);
    const sha256 = sha.digest('hex');
    if (file.sha256 && sha256 !== file.sha256) throw new Refusal(`sha256 mismatch for ${file.rel}: got ${sha256}, published ${file.sha256}; deleted`, 5);
    const s = checkSniff(file.rel, head);
    if (!s.ok) throw new Refusal(`${s.line}; deleted`, 5);
    renameSync(part, dest);
    return { sha256, bytes, md5ok: Boolean(file.md5), sniff: s.line };
  } catch (e) {
    out.destroy();
    rmSync(part, { force: true });
    throw e;
  }
}

/** Lists a zip with unzip, refuses unsafe entries, then extracts. Returns the extracted relative paths. */
export function extractZip(zip, dir) {
  const list = spawnSync('unzip', ['-Z1', zip], { encoding: 'utf8' });
  if (list.status !== 0) throw new Refusal(`cannot list ${zip}: ${list.stderr.trim()}`, 5);
  const entries = list.stdout.split('\n').filter(Boolean);
  const bad = entries.filter((e) => !safeEntryPath(dir, e));
  if (bad.length) throw new Refusal(`zip refused: unsafe entries ${bad.slice(0, 3).join(', ')}`, 5);
  const x = spawnSync('unzip', ['-o', '-q', zip, '-d', dir], { encoding: 'utf8' });
  if (x.status !== 0) throw new Refusal(`unzip failed: ${x.stderr.trim()}`, 5);
  return entries.filter((e) => !e.endsWith('/'));
}

export async function get(a, log = console.log) {
  const { source, type, id, sceneDir } = a;
  if (!ID.test(id ?? '') || id.includes('..')) throw new Refusal(`refused: asset id ${JSON.stringify(id)} is not a plain id`, 2);
  const role = a.role ?? 'mid';
  const res = a.res ?? ROLE_RES[role];
  const format = a.format ?? (source === 'polyhaven' ? (type === 'hdri' ? 'hdr' : type === 'model' ? 'gltf' : 'jpg') : null);
  const spdx = toSpdx('CC0');
  const lic = allowed(spdx, a.mode ?? 'noncommercial');
  log(lic.line);
  if (!lic.ok) throw new Refusal(lic.line, 2);
  const plan = await preflight({ source, type, id, res, format, maps: a.maps, o: a.o });
  if (!plan.files) {
    log(`preflight: ${id} has no ${res}${format ? `/${format}` : ''}${plan.missing ? ` for ${plan.missing.join(', ')}` : ''}; available: ${plan.have.join('; ') || 'nothing'}`);
    log('preflight: nothing downloaded');
    return { code: 5 };
  }
  const total = plan.files.reduce((s, f) => s + (f.size ?? 0), 0);
  const cap = ROLE_CAP_MB[role] * 1048576;
  log(`preflight: ${plan.files.length} files, ${(total / 1048576).toFixed(1)} MB for ${role} at ${res} (cap ${ROLE_CAP_MB[role]} MB)`);
  if (total > cap && !a.allowLarge) throw new Refusal(`refused: ${(total / 1048576).toFixed(0)} MB is over the ${role} cap; pass --allow-large or pick a smaller resolution`, 2);
  const cacheDir = filesDir(source, id, a.o?.root);
  const outDir = join(sceneDir, 'assets', source, id);
  const recorded = [];
  for (const f of plan.files) {
    if (!safeEntryPath(cacheDir, f.rel)) throw new Refusal(`refused: file path ${f.rel} leaves the asset folder`, 5);
    const cached = join(cacheDir, f.rel);
    let info;
    if (existsSync(cached) && (!f.size || statSync(cached).size === f.size)
      && (!f.md5 || createHash('md5').update(readFileSync(cached)).digest('hex') === f.md5)) {
      info = { sha256: createHash('sha256').update(readFileSync(cached)).digest('hex'), bytes: statSync(cached).size };
      log(`cache: hit ${f.rel}`);
    } else {
      info = await download(f, cached, a.o);
      log(`${info.md5ok ? 'md5 ok' : 'md5: not published by this source'} · ${info.sniff} · ${(info.bytes / 1048576).toFixed(2)} MB`);
    }
    const target = join(outDir, f.rel);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(cached, target);
    if (f.zip) {
      for (const e of extractZip(target, outDir)) recorded.push({ path: join('assets', source, id, e), from: f.rel });
      rmSync(target);
    } else recorded.push({ path: join('assets', source, id, f.rel), sha256: info.sha256, bytes: info.bytes });
  }
  const url = source === 'polyhaven' ? `https://polyhaven.com/a/${id}` : `https://ambientcg.com/view?id=${id}`;
  let author = source === 'ambientcg' ? 'ambientCG' : '';
  if (source === 'polyhaven') {
    try { author = Object.keys((await cachedJson(`${PH}/info/${id}`, { ...a.o, log: () => {} })).data.authors ?? {}).join(', '); } catch { /* author stays blank */ }
  }
  addAsset(sceneDir, { source, id, name: id, type, url, author, licence: spdx, retrieved: new Date().toISOString().slice(0, 10), resolution: res, files: recorded });
  writeCredits(sceneDir);
  log(`fetched: ${source}/${id} ${res} -> ${outDir} · assets.json and credits.md updated`);
  return { code: 0, dir: outDir, files: recorded };
}

/** Look before choosing: saves the source's own preview of each candidate, to put on one sheet (3d-lookdev sheet.mjs). */
export async function saveThumbs(rows, dir, { log = console.log, ...o } = {}) {
  mkdirSync(dir, { recursive: true });
  for (const r of rows.filter((x) => x.thumb)) {
    if (!ID.test(r.id)) { log(`refused: thumb id ${JSON.stringify(r.id)} is not a plain id`); continue; }
    const res = await request(r.thumb, o);
    if (!res.ok) { log(`thumb: ${r.id} answered ${res.status}`); continue; }
    const file = join(dir, `${r.id}.png`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    log(`thumb: ${file}`);
  }
}

async function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  try {
    if (argv[0] === 'search' && arg('--source') && arg('--type') && arg('--q')) {
      const rows = await search({ source: arg('--source'), type: arg('--type'), q: arg('--q'), limit: Number(arg('--limit') ?? 8) });
      for (const r of rows) console.log(`${r.id} · ${r.name} · ${r.author || 'author unknown'} · ${r.licence}${r.tags?.length ? ` · ${r.tags.join(', ')}` : ''}${r.files?.length ? ` · files ${r.files.join(' ')}` : ''}${r.note ? ` · ${r.note}` : ''}`);
      if (!rows.length) console.log('search: no results');
      if (arg('--thumbs')) await saveThumbs(rows, arg('--thumbs'));
      return 0;
    }
    if (argv[0] === 'get' && arg('--source') && arg('--type') && arg('--id') && arg('--scene-dir')) {
      const r = await get({ source: arg('--source'), type: arg('--type'), id: arg('--id'), sceneDir: arg('--scene-dir'), role: arg('--role'),
        res: arg('--res'), format: arg('--format'), maps: arg('--maps')?.split(','), mode: arg('--mode'), allowLarge: argv.includes('--allow-large') });
      return r.code;
    }
  } catch (e) {
    console.log(e.message.startsWith('refused') || e.message.startsWith('licence') ? e.message : `fetch: ${e.message}`);
    return e.code ?? 3;
  }
  console.error('usage: fetch.mjs search --source s --type t --q words | get --source s --type t --id id --scene-dir dir [--role r] [--res 1k] [--format f] [--maps a,b] [--mode m] [--allow-large]');
  return 2;
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2)).then((c) => process.exit(c));
