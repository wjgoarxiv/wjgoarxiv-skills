#!/usr/bin/env node
// The asset cache: API metadata kept for the lifetime the server gives (Cache-Control max-age) and revalidated with
// its ETag, and downloaded files kept under one size cap. When a search endpoint is down, cached metadata can still be
// ranked by keyword. Location: $THREEDSCENES_CACHE, else ${XDG_CACHE_HOME:-~/.cache}/3dscenes.
// Usage: cache.mjs where | cache.mjs clean [--max-mb 2048] | cache.mjs list
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { readBody, request } from './client.mjs';

export const cacheRoot = (env = process.env) => env.THREEDSCENES_CACHE ?? join(env.XDG_CACHE_HOME || join(homedir(), '.cache'), '3dscenes');
const metaPath = (url, root) => join(root, 'meta', `${createHash('sha256').update(url).digest('hex').slice(0, 32)}.json`);
/** The URL with key and token parameters blanked, for anything written to disk or printed. */
export const redact = (url) => url.replace(/([?&](?:api_key|key|token|access_token)=)[^&]*/giu, '$1REDACTED');
const maxAge = (cc) => Number(String(cc ?? '').match(/max-age=(\d+)/u)?.[1] ?? 3600);

/** JSON from an API URL through the cache: { data, from: 'hit' | 'revalidated' | 'fetched' | 'stale' }. */
export async function cachedJson(url, o = {}) {
  const root = o.root ?? cacheRoot();
  const p = metaPath(redact(url), root);
  const log = o.log ?? console.log;
  const now = o.now ?? Date.now();
  const old = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
  if (old && now < old.expires) { log(`cache: hit ${new URL(url).pathname}`); return { data: old.data, from: 'hit' }; }
  let res;
  try {
    res = await request(url, { ...o, headers: old?.etag ? { 'If-None-Match': old.etag } : {} });
  } catch (e) {
    if (old) { log(`cache: stale ${new URL(url).pathname} (${e.message})`); return { data: old.data, from: 'stale' }; }
    throw e;
  }
  const expires = now + maxAge(res.headers.get('cache-control')) * 1000;
  if (res.status === 304 && old) {
    writeFileSync(p, JSON.stringify({ ...old, expires }));
    log(`cache: revalidated ${new URL(url).pathname}`);
    return { data: old.data, from: 'revalidated' };
  }
  if (!res.ok) {
    if (old) { log(`cache: stale ${new URL(url).pathname} (${res.status})`); return { data: old.data, from: 'stale' }; }
    throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  }
  const data = JSON.parse((await readBody(res)).toString('utf8'));
  if (data?.error?.code) throw new Error(`${new URL(url).hostname} is busy or refused the search (${data.error.code})`); // an error sent as 200 is never cached
  mkdirSync(join(root, 'meta'), { recursive: true });
  writeFileSync(p, JSON.stringify({ url: redact(url), etag: res.headers.get('etag'), expires, saved: now, data }));
  return { data, from: 'fetched' };
}

/** Keyword ranking over every cached metadata entry, for when a search endpoint is down. */
export function searchCached(query, root = cacheRoot()) {
  const dir = join(root, 'meta');
  if (!existsSync(dir)) return [];
  const words = query.toLowerCase().split(/\W+/u).filter(Boolean);
  const hits = [];
  for (const f of readdirSync(dir)) {
    const { data, url } = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    const items = Array.isArray(data?.assets) ? data.assets.map((a) => [a.id, a]) : data && typeof data === 'object' && !Array.isArray(data) ? Object.entries(data) : [];
    for (const [id, a] of items) {
      const text = `${id} ${a?.name ?? ''} ${(a?.tags ?? []).join(' ')} ${(a?.categories ?? []).join(' ')}`.toLowerCase();
      const score = words.filter((w) => text.includes(w)).length;
      if (score) hits.push({ id, score, from: url });
    }
  }
  return hits.sort((a, b) => b.score - a.score);
}

export const filesDir = (source, id, root = cacheRoot()) => join(root, 'files', source, id);

function walk(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

/** Deletes the oldest cached files until the files folder is under maxBytes. */
export function clean(maxBytes, root = cacheRoot()) {
  const files = walk(join(root, 'files')).map((f) => ({ f, ...statSync(f) })).sort((a, b) => a.mtimeMs - b.mtimeMs);
  let total = files.reduce((s, x) => s + x.size, 0);
  const removed = [];
  for (const x of files) {
    if (total <= maxBytes) break;
    rmSync(x.f);
    total -= x.size;
    removed.push(x.f);
  }
  return { removed, total };
}

function main(argv) {
  const root = cacheRoot();
  if (argv[0] === 'where') { console.log(root); return; }
  if (argv[0] === 'list') { for (const f of walk(join(root, 'files'))) console.log(f.slice(root.length + 1)); return; }
  if (argv[0] === 'clean') {
    const mb = Number(argv[argv.indexOf('--max-mb') + 1]) || 2048;
    const r = clean(mb * 1024 * 1024, root);
    console.log(`cache: removed ${r.removed.length} files, ${(r.total / 1048576).toFixed(1)} MB left (cap ${mb} MB)`);
    return;
  }
  console.error('usage: cache.mjs where | list | clean [--max-mb 2048]');
  process.exit(2);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
