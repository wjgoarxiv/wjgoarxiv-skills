#!/usr/bin/env node
// Sketchfab, only with the user's own API token in SKETCHFAB_TOKEN. Without it this path is off and says so. The token
// is sent in one header and never written to disk, logs or receipts. Search reads the public search API (downloadable
// models only); a download records the model's licence, author and link, and the licence mode is checked first.
// Usage: sketchfab.mjs search --q "words" [--license cc0|by|by-sa|by-nc] [--limit 8]
//        sketchfab.mjs get --uid <uid> --scene-dir work/ [--mode noncommercial|commercial]
// Exit codes: 0 ok, 2 off (no token) or refused by licence, 3 network, 5 sniff failure.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cachedJson } from './cache.mjs';
import { readBody, request } from './client.mjs';
import { checkSniff } from './formats.mjs';
import { addAsset, allowed, toSpdx } from './licence.mjs';
import { writeCredits } from './credits.mjs';
import { createHash } from 'node:crypto';

const API = 'https://api.sketchfab.com/v3';
export const OFF = 'sketchfab: off (set SKETCHFAB_TOKEN to your own Sketchfab API token to use it; it is never stored)';
const UID = /^[0-9a-f]{32}$/u;

export async function sfSearch({ q, license, limit = 8, o = {} }) {
  const url = `${API}/search?type=models&downloadable=true&q=${encodeURIComponent(q)}&count=${limit}${license ? `&license=${license}` : ''}`;
  const { data } = await cachedJson(url, o);
  return (data.results ?? []).map((m) => ({ uid: m.uid, name: m.name, author: m.user?.username, licence: toSpdx(m.license?.label), url: m.viewerUrl }));
}

export async function sfGet({ uid, sceneDir, mode = 'noncommercial', env = process.env, o = {}, log = console.log }) {
  const token = env.SKETCHFAB_TOKEN;
  if (!token) { log(OFF); return { code: 2 }; }
  if (!UID.test(uid ?? '')) { log(`refused: ${JSON.stringify(uid)} is not a Sketchfab model uid`); return { code: 2 }; }
  const { data: m } = await cachedJson(`${API}/models/${uid}`, o);
  const spdx = toSpdx(m.license?.label);
  const lic = allowed(spdx, mode);
  log(lic.line);
  if (!lic.ok) return { code: 2 };
  const res = await request(`${API}/models/${uid}/download`, { ...o, headers: { Authorization: `Token ${token}` } });
  if (!res.ok) { log(`sketchfab: download link refused (${res.status}); check the token and that the model is downloadable`); return { code: 3 }; }
  const links = JSON.parse((await readBody(res)).toString('utf8'));
  const pick = links.glb ? ['glb', links.glb] : links.gltf ? ['zip', links.gltf] : null;
  if (!pick) { log(`preflight: no glb or gltf for ${uid}; offered ${Object.keys(links).join(', ')}`); return { code: 5 }; }
  const [ext, link] = pick;
  log(`preflight: ${ext} ${(link.size / 1048576).toFixed(1)} MB`);
  const body = await readBody(await request(link.url, { ...o, fileLink: true }));
  const s = checkSniff(`${uid}.${ext}`, body);
  log(s.line);
  if (!s.ok) return { code: 5 };
  const dir = join(sceneDir, 'assets', 'sketchfab', uid);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${uid}.${ext}`), body);
  addAsset(sceneDir, { source: 'sketchfab', id: uid, name: m.name, type: 'model', url: m.viewerUrl, author: m.user?.username ?? '',
    licence: spdx, retrieved: new Date().toISOString().slice(0, 10), noModify: lic.noModify ?? false,
    files: [{ path: join('assets', 'sketchfab', uid, `${uid}.${ext}`), sha256: createHash('sha256').update(body).digest('hex'), bytes: body.length }] });
  writeCredits(sceneDir);
  log(`fetched: sketchfab/${uid} "${m.name}" by ${m.user?.username} (${spdx}) · assets.json and credits.md updated`);
  return { code: 0 };
}

async function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  try {
    if (argv[0] === 'search' && arg('--q')) {
      for (const r of await sfSearch({ q: arg('--q'), license: arg('--license'), limit: Number(arg('--limit') ?? 8) })) {
        console.log(`${r.uid} · ${r.name} · ${r.author} · ${r.licence ?? 'licence unknown'} · ${r.url}`);
      }
      return 0;
    }
    if (argv[0] === 'get' && arg('--uid') && arg('--scene-dir')) return (await sfGet({ uid: arg('--uid'), sceneDir: arg('--scene-dir'), mode: arg('--mode') })).code;
  } catch (e) { console.log(`sketchfab: ${e.message}`); return 3; }
  console.error('usage: sketchfab.mjs search --q words [--license cc0] | get --uid uid --scene-dir dir [--mode m]');
  return 2;
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2)).then((c) => process.exit(c));
