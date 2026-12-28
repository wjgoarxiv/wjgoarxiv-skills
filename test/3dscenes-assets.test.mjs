import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { refuseReason, request, USER_AGENT } from '../plugins/3dscenes/skills/3d-assets/scripts/client.mjs';
import { cachedJson, clean, redact } from '../plugins/3dscenes/skills/3d-assets/scripts/cache.mjs';
import { allowed, lintAssets, toSpdx } from '../plugins/3dscenes/skills/3d-assets/scripts/licence.mjs';
import { checkSniff, mapOf, lod0 } from '../plugins/3dscenes/skills/3d-assets/scripts/formats.mjs';
import { extractZip, get, saveThumbs, search } from '../plugins/3dscenes/skills/3d-assets/scripts/fetch.mjs';
import { OFF, sfGet } from '../plugins/3dscenes/skills/3d-assets/scripts/sketchfab.mjs';

const root = new URL('..', import.meta.url).pathname;
const tmp = () => mkdtempSync(join(tmpdir(), '3dscenes-assets-'));
const md5 = (b) => createHash('md5').update(b).digest('hex');

// A recorded Poly Haven: file lists from the real API's shape, bodies made up.
const HDR = Buffer.concat([Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 2 +X 2\n'), Buffer.alloc(64, 7)]);
function fakeHaven({ hdrBody = HDR, publishedMd5 = md5(HDR) } = {}) {
  const calls = [];
  const files = { hdri: { '1k': { hdr: { url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/sky_1k.hdr', size: hdrBody.length, md5: publishedMd5 } },
    '4k': { hdr: { url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/4k/sky_4k.hdr', size: 9e6, md5: 'x' } } } };
  const fetchImpl = async (url, init) => {
    calls.push({ url, ua: init.headers['User-Agent'] });
    const u = new URL(url);
    const json = (d) => new Response(JSON.stringify(d), { status: 200, headers: { 'cache-control': 'max-age=600', etag: 'W/"1"' } });
    if (u.pathname === '/files/sky') return json(files);
    if (u.pathname === '/info/sky') return json({ name: 'Sky', authors: { 'Jane Doe': 'All' } });
    if (u.pathname === '/assets') return json({ sky: { name: 'Sky', tags: ['clear'], categories: ['skies'], authors: { 'Jane Doe': 'All' } } });
    if (u.hostname === 'dl.polyhaven.org') return new Response(hdrBody, { status: 200 });
    return new Response('not found', { status: 404 });
  };
  return { calls, fetchImpl };
}

test('client: a generic or empty User-Agent and a non-API path are refused; requests carry the plugin agent', async () => {
  assert.match(USER_AGENT, /^3dscenes\/\d+\.\d+\.\d+ \(\+https:\/\/github\.com\/wjgoarxiv\/wjgoarxiv-skills\)$/u);
  assert.match(refuseReason('https://api.polyhaven.com/assets', { ua: 'python-requests/2.31' }), /does not name this plugin/u);
  assert.match(refuseReason('https://api.polyhaven.com/assets', { ua: '' }), /does not name this plugin/u);
  assert.match(refuseReason('https://polyhaven.com/a/sky'), /not a documented API path/u);
  assert.match(refuseReason('https://ambientcg.com/view?id=Wood099'), /not a documented API path/u);
  assert.match(refuseReason('http://api.polyhaven.com/assets'), /not https/u);
  assert.equal(refuseReason('https://api.polyhaven.com/files/sky'), null);
  assert.match(refuseReason('https://sketchfab-prod-media.s3.amazonaws.com/x.glb'), /not a documented API path/u, 'file hosts only through an API-issued link');
  assert.equal(refuseReason('https://sketchfab-prod-media.s3.amazonaws.com/x.glb', { fileLink: true }), null);
  assert.equal(refuseReason('https://cdn.polyhaven.com/asset_img/thumbs/forest_leaves_02.png?width=256&format=png'), null, 'search thumbnails');
  assert.match(refuseReason('https://cdn.polyhaven.com/asset_img/renders/forest_leaves_02/clay.png'), /not a documented API path/u);
  const { calls, fetchImpl } = fakeHaven();
  await request('https://api.polyhaven.com/assets?type=hdris', { fetchImpl });
  assert.ok(calls.every((c) => c.ua.startsWith('3dscenes/')));
  await assert.rejects(request('https://polyhaven.com/hdris', { fetchImpl }), /not a documented API path/u);
});

test('cache: a second call inside the lifetime makes no request; keys never reach the disk; clean keeps under the cap', async () => {
  const cacheDir = tmp();
  const { calls, fetchImpl } = fakeHaven();
  const o = { fetchImpl, root: cacheDir, log: () => {} };
  assert.equal((await cachedJson('https://api.polyhaven.com/files/sky', o)).from, 'fetched');
  const lines = [];
  assert.equal((await cachedJson('https://api.polyhaven.com/files/sky', { ...o, log: (l) => lines.push(l) })).from, 'hit');
  assert.equal(calls.length, 1);
  assert.match(lines[0], /^cache: hit /u);
  assert.equal((await cachedJson('https://api.polyhaven.com/files/sky', { ...o, now: Date.now() + 601000 })).from, 'fetched', 'expired after max-age');
  assert.equal(redact('https://api.si.edu/openaccess/api/v1.0/search?q=x&api_key=SECRET123'), 'https://api.si.edu/openaccess/api/v1.0/search?q=x&api_key=REDACTED');
  mkdirSync(join(cacheDir, 'files', 'polyhaven', 'a'), { recursive: true });
  for (let i = 0; i < 4; i++) writeFileSync(join(cacheDir, 'files', 'polyhaven', 'a', `f${i}`), Buffer.alloc(1000));
  const r = clean(2500, cacheDir);
  assert.equal(r.removed.length, 2);
  assert.ok(r.total <= 2500);
});

test('licence: NC is refused in commercial mode and allowed in noncommercial; unknown is refused in commercial; lint finds a missing row', () => {
  assert.equal(toSpdx('CC0 Public Domain'), 'CC0-1.0');
  assert.equal(toSpdx('CC Attribution-NonCommercial'), 'CC-BY-NC-4.0');
  assert.equal(toSpdx('CC Attribution-NoDerivs'), 'CC-BY-ND-4.0');
  assert.equal(allowed('CC-BY-NC-4.0', 'commercial').ok, false);
  assert.equal(allowed('CC-BY-NC-4.0', 'noncommercial').ok, true);
  assert.equal(allowed('CC-BY-ND-4.0').noModify, true);
  assert.equal(allowed(null, 'commercial').ok, false);
  assert.equal(allowed(null, 'noncommercial').warn, true);
  const d = tmp();
  writeFileSync(join(d, 'assets.json'), JSON.stringify([{ source: 'x', id: 'a', name: 'a', licence: '' }]));
  assert.deepEqual(lintAssets(d, ['a', 'b']), ['x/a has no licence', 'b is placed but has no assets.json row']);
});

test('formats: an HTML page named .glb is refused; map names and LOD0 are exact', () => {
  assert.equal(checkSniff('chair.glb', Buffer.from('<!DOCTYPE html><html><body>Error 503</body></html>')).ok, false);
  assert.match(checkSniff('chair.glb', Buffer.from('<!DOCTYPE html>')).line, /^sniff: refused chair\.glb holds html/u);
  assert.equal(checkSniff('chair.glb', Buffer.from('glTF\x02\x00\x00\x00')).ok, true);
  assert.equal(checkSniff('sky.hdr', HDR).ok, true);
  assert.equal(mapOf('polyhaven', 'rock_wall_08_nor_gl_1k.jpg'), 'nor_gl');
  assert.equal(mapOf('polyhaven', 'rock_wall_08_Rough_1k.jpg'), 'Rough');
  assert.equal(mapOf('ambientcg', 'Wood099_1K-JPG_NormalGL.jpg'), 'NormalGL');
  assert.deepEqual(lod0(['tree_LOD0.glb', 'tree_LOD1.glb', 'tree_LOD2.glb']), ['tree_LOD0.glb']);
});

test('fetch: an unavailable resolution lists what exists and downloads nothing', async () => {
  const d = tmp(); const cacheDir = tmp();
  const { calls, fetchImpl } = fakeHaven();
  const lines = [];
  const r = await get({ source: 'polyhaven', type: 'hdri', id: 'sky', sceneDir: d, res: '2k', o: { fetchImpl, root: cacheDir, log: () => {} } }, (l) => lines.push(l));
  assert.equal(r.code, 5);
  assert.ok(lines.some((l) => /^preflight: sky has no 2k\/hdr; available: 1k\/hdr; 4k\/hdr/u.test(l)), lines.join('\n'));
  assert.ok(!calls.some((c) => c.url.includes('dl.polyhaven.org')));
  assert.ok(!existsSync(join(d, 'assets')));
});

test('fetch: a corrupted payload fails its md5 and leaves nothing behind; a good one lands with assets.json and credits.md', async () => {
  const d = tmp(); const cacheDir = tmp();
  const bad = fakeHaven({ hdrBody: Buffer.concat([HDR.subarray(0, 40), Buffer.from('tampered')]), publishedMd5: md5(HDR) });
  const badCache = tmp();
  await assert.rejects(get({ source: 'polyhaven', type: 'hdri', id: 'sky', sceneDir: d, role: 'background', o: { fetchImpl: bad.fetchImpl, root: badCache, log: () => {} } }, () => {}), /md5 mismatch/u);
  const left = readdirSync(join(badCache, 'files', 'polyhaven', 'sky'));
  assert.deepEqual(left, [], 'no .part or file left');
  const good = fakeHaven();
  const lines = [];
  const r = await get({ source: 'polyhaven', type: 'hdri', id: 'sky', sceneDir: d, role: 'background', o: { fetchImpl: good.fetchImpl, root: cacheDir, log: () => {} } }, (l) => lines.push(l));
  assert.equal(r.code, 0, lines.join('\n'));
  assert.ok(lines.some((l) => l.startsWith('md5 ok · sniff: sky_1k.hdr is hdr')), JSON.stringify(lines));
  const rows = JSON.parse(readFileSync(join(d, 'assets.json'), 'utf8'));
  assert.equal(rows[0].licence, 'CC0-1.0');
  assert.equal(rows[0].author, 'Jane Doe');
  assert.match(readFileSync(join(d, 'credits.md'), 'utf8'), /- sky by Jane Doe, polyhaven \(https:\/\/polyhaven\.com\/a\/sky\), CC0-1\.0/u);
  const again = [];
  await get({ source: 'polyhaven', type: 'hdri', id: 'sky', sceneDir: d, role: 'background', o: { fetchImpl: good.fetchImpl, root: cacheDir, log: () => {} } }, (l) => again.push(l));
  assert.ok(again.includes('cache: hit sky_1k.hdr'), again.join('\n'));
  await assert.rejects(get({ source: 'polyhaven', type: 'hdri', id: '../../etc', sceneDir: d, o: { fetchImpl: good.fetchImpl, root: cacheDir } }, () => {}), /not a plain id/u);
});

test('extract: a zip with a climbing entry is refused before anything is written', () => {
  const d = tmp();
  const src = join(d, 'src'); mkdirSync(src, { recursive: true });
  writeFileSync(join(d, 'evil.txt'), 'x');
  spawnSync('zip', ['-q', join(d, 'evil.zip'), '../evil.txt'], { cwd: src });
  assert.equal(spawnSync('unzip', ['-Z1', join(d, 'evil.zip')], { encoding: 'utf8' }).stdout.trim(), '../evil.txt', 'fixture holds a climbing entry');
  const out = join(d, 'out'); mkdirSync(out);
  assert.throws(() => extractZip(join(d, 'evil.zip'), out), /unsafe entries/u);
  assert.deepEqual(readdirSync(out), []);
});

test('sketchfab: off without a token, and no token-shaped value in any tracked plugin file', async () => {
  const lines = [];
  const r = await sfGet({ uid: 'a'.repeat(32), sceneDir: tmp(), env: {}, log: (l) => lines.push(l) });
  assert.equal(r.code, 2);
  assert.equal(lines[0], OFF);
  assert.match(OFF, /^sketchfab: off/u);
  const files = spawnSync('git', ['ls-files', '--others', '--cached', '--exclude-standard', 'plugins/3dscenes'], { cwd: root, encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
  const leaks = files.filter((f) => /\.(mjs|js|py|md|json)$/u.test(f))
    .filter((f) => /(token|api_key|apikey|secret)["'\s]*[:=]\s*["'][A-Za-z0-9]{20,}["']/iu.test(readFileSync(join(root, f), 'utf8')));
  assert.deepEqual(leaks, []);
});

test('objaverse: an NC object is refused in commercial mode before download; a CC-BY one lands with its author credited', async () => {
  const { gzipSync } = await import('node:zlib');
  const { get: objGet } = await import('../plugins/3dscenes/skills/3d-assets/scripts/objaverse.mjs');
  const nc = 'a'.repeat(32); const by = 'b'.repeat(32);
  const body = {
    'object-paths.json.gz': gzipSync(JSON.stringify({ [nc]: `glbs/000-001/${nc}.glb`, [by]: `glbs/000-001/${by}.glb` })),
    'metadata/000-001.json.gz': gzipSync(JSON.stringify({ [nc]: { name: 'NC lamp', license: 'by-nc', user: { username: 'ann' } },
      [by]: { name: 'BY chair', license: 'by', user: { username: 'bob' }, viewerUrl: `https://sketchfab.com/3d-models/${by}` } })),
  };
  const fetched = [];
  const fetchImpl = async (url) => {
    const rel = url.split('/resolve/main/')[1];
    fetched.push(rel);
    if (body[rel]) return new Response(body[rel], { status: 200 });
    if (rel?.endsWith('.glb')) return new Response(Buffer.from('glTF\x02\x00\x00\x00rest'), { status: 200 });
    return new Response('no', { status: 404 });
  };
  const o = { fetchImpl, root: tmp(), log: () => {} };
  const d = tmp(); const lines = [];
  assert.equal((await objGet({ uid: nc, sceneDir: d, mode: 'commercial', o, log: (l) => lines.push(l) })).code, 2);
  assert.match(lines.join('\n'), /licence: refused CC-BY-NC-4\.0 is noncommercial only/u);
  assert.ok(!fetched.some((f) => f.endsWith('.glb')), 'no model downloaded');
  assert.equal((await objGet({ uid: by, sceneDir: d, mode: 'commercial', o, log: () => {} })).code, 0);
  assert.match(readFileSync(join(d, 'credits.md'), 'utf8'), /## Attribution required\n\n- BY chair by bob/u);
});

test('commons: photo search returns freely licensed photos only, by API path, and says when the search is busy', async () => {
  assert.equal(refuseReason('https://commons.wikimedia.org/w/api.php?action=query'), null);
  assert.equal(refuseReason('https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Pot.jpg/500px-Pot.jpg'), null);
  assert.equal(refuseReason('https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Pot.jpg/500px-Pot.jpg'), null);
  assert.match(refuseReason('https://commons.wikimedia.org/wiki/File:Pot.jpg'), /not a documented API path/u);
  assert.match(refuseReason('https://upload.wikimedia.org/wikipedia/en/thumb/a/ab/Logo.png/500px-Logo.png'), /not a documented API path/u, 'fair-use files of one wiki stay out');
  const page = (index, title, licence, mime = 'image/jpeg') => ({ index, title, imageinfo: [{ mime, thumburl: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${index}.jpg/500px-${index}.jpg`,
    extmetadata: { LicenseShortName: { value: licence }, Artist: { value: '<a href="//x">Jane Doe</a>' } } }] });
  const urls = [];
  const answer = (body) => ({ root: tmp(), log: () => {}, retryMs: 0, fetchImpl: async (u) => { urls.push(u); return new Response(JSON.stringify(body), { status: 200 }); } });
  const rows = await search({ source: 'commons', type: 'photo', q: 'moka pot', limit: 3, o: answer({ query: { pages: {
    7: page(2, 'File:Pot B.jpg', 'CC BY 2.0'), 3: page(1, 'File:Pot A.jpg', 'CC BY-SA 4.0'), 4: page(3, 'File:Pot C.jpg', 'Copyrighted free use, attribution'), 5: page(4, 'File:Plan.svg', 'CC0', 'image/svg+xml'), 6: page(5, 'File:Pot D.jpg', 'Public domain') } } }) });
  assert.deepEqual(rows.map((r) => [r.name, r.author, r.licence]), [['Pot A.jpg', 'Jane Doe', 'CC BY-SA 4.0'], ['Pot B.jpg', 'Jane Doe', 'CC BY 2.0'], ['Pot D.jpg', 'Jane Doe', 'Public domain']]);
  assert.ok(rows.every((r) => r.thumb && /^[A-Za-z0-9_.-]+$/u.test(r.id)), 'an id that is safe as a file name');
  assert.ok(urls[0].includes('moka%20pot'));
  urls.length = 0;
  await assert.rejects(search({ source: 'commons', type: 'photo', q: 'x', o: answer({ error: { code: 'cirrussearch-too-busy-error' } }) }), /commons\.wikimedia\.org is busy/u);
  assert.equal(urls.length, 4, 'three retries, and a busy answer is never cached');
});

test('thumbs: a preview is saved under its id, and an id that would leave the folder is refused', async () => {
  const dir = join(tmp(), 'a', 'thumbs');
  const lines = [];
  const thumb = 'https://cdn.polyhaven.com/asset_img/thumbs/x.png';
  await saveThumbs([{ id: '../../evil', thumb }, { id: 'oak_01', thumb }, { id: 'no_preview' }], dir, { log: (l) => lines.push(l), fetchImpl: async () => new Response('png') });
  assert.deepEqual(readdirSync(dir), ['oak_01.png']);
  assert.equal(existsSync(join(dir, '..', '..', 'evil.png')), false);
  assert.match(lines[0], /^refused: thumb id/);
});

test('simready: search ranks whole words first and shows the size; get takes the render files only, checks sha256 and credits NVIDIA', async () => {
  const sr = await import('../plugins/3dscenes/skills/3d-assets/scripts/simready.mjs');
  assert.match(refuseReason('https://huggingface.co/datasets/nvidia/other/resolve/main/x.usd'), /not a documented API path/u);
  const id = 'kitchenware_pan_a01'; const dir = `${id}/simready_usd`;
  const usd = Buffer.from('#usda 1.0\n'); const crate = Buffer.from('PXR-USDC\0\0'); const png = Buffer.from('\x89PNG\r\n', 'latin1');
  const sha = (b) => createHash('sha256').update(b).digest('hex');
  const body = { [`sm_${id}_01.usd`]: crate, 'payloads/base.usda': usd, 'Textures/pan_alb.png': png };
  const file = (path, b, oid) => ({ type: 'file', path, size: b.length, ...(oid ? { lfs: { oid } } : {}) });
  let badSha = false;
  const tree = () => [...Object.entries(body).map(([rel, b]) => file(`${dir}/${rel}`, b, badSha && rel.endsWith('.png') ? 'f'.repeat(64) : sha(b))),
    file(`${dir}/source_assets/pan_alb.png`, png), file(`${dir}/materials/OmniPBR.mdl`, png), file(`${dir}/.thumbs/256x256/sm_${id}_01.usd.png`, png), file(`${id}/.metadata/LICENSE.txt`, usd)];
  const got = [];
  const fetchImpl = async (url) => {
    const u = new URL(url); got.push(u.pathname);
    if (u.pathname.endsWith('/tree/main')) {
      const page2 = u.searchParams.get('cursor');
      return new Response(JSON.stringify((page2 ? ['modular_panel_a01', '.cache'] : ['food_produce_apple_a01', id]).map((path) => ({ type: 'directory', path }))),
        { status: 200, headers: page2 ? {} : { link: '<https://huggingface.co/api/datasets/nvidia/simready-assets/tree/main?limit=1000&cursor=abc>; rel="next"' } });
    }
    if (u.pathname.includes('/tree/main/')) return new Response(JSON.stringify(tree()), { status: 200 });
    const rel = u.pathname.split(`${dir}/`)[1];
    return body[rel] ? new Response(body[rel], { status: 200 }) : new Response('no', { status: 404 });
  };
  const o = { fetchImpl, root: tmp(), log: () => {} };
  const rows = await sr.search({ q: 'pan', o });
  assert.deepEqual(rows.map((r) => r.id), [id, 'modular_panel_a01'], 'both pages read, the whole word before the part of a word');
  assert.equal(rows[0].bytes, usd.length + crate.length + png.length);
  assert.match(rows[0].thumb, /\.thumbs\/256x256\/sm_kitchenware_pan_a01_01\.usd\.png$/u);
  const d = tmp();
  const r = await sr.get({ id, sceneDir: d, mode: 'commercial', o, log: () => {} });
  assert.equal(r.code, 0);
  assert.equal(r.file, join(d, 'assets', 'simready', id, `sm_${id}_01.usd`));
  assert.ok(existsSync(join(d, 'assets', 'simready', id, 'Textures', 'pan_alb.png')), 'textures keep their place beside the USD files');
  assert.ok(!got.some((p) => /source_assets|\.mdl|LICENSE/u.test(p)), 'the doubled source files are never fetched');
  assert.match(readFileSync(join(d, 'credits.md'), 'utf8'), /## Attribution required\n\n- kitchenware_pan_a01 by NVIDIA/u);
  badSha = true;
  await assert.rejects(sr.get({ id, sceneDir: tmp(), o: { ...o, root: tmp() }, log: () => {} }), /sha256 mismatch for Textures\/pan_alb\.png/u);
  await assert.rejects(sr.get({ id: '../x', sceneDir: d, o, log: () => {} }), /not a plain id/u);
});
