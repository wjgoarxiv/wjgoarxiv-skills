// The one HTTP client every 3d-assets source uses. It names the plugin in its User-Agent, calls only documented API
// paths (and the file hosts those APIs hand out), uses HTTPS, separates the wait for headers from the wait between
// body chunks, and waits out one 429 when the server says how long. It never fetches website pages.
import { readFileSync } from 'node:fs';

const PLUGIN = JSON.parse(readFileSync(new URL('../../../.claude-plugin/plugin.json', import.meta.url), 'utf8'));
export const USER_AGENT = `3dscenes/${PLUGIN.version} (+https://github.com/wjgoarxiv/wjgoarxiv-skills)`;

// Host -> paths that are API calls or API-issued file links. Anything else is refused.
export const ALLOWED = {
  'api.polyhaven.com': /^\/(assets|info|files|search|categories|types|author|taxonomy)\b/u,
  'dl.polyhaven.org': /^\/file\//u,
  'cdn.polyhaven.com': /^\/asset_img\/thumbs\//u,
  'ambientcg.com': /^\/(api\/v[23]\/|get$)/u,
  'api.si.edu': /^\/openaccess\/api\/v1\.0\//u,
  'api.sketchfab.com': /^\/v3\/(search|models)\b/u,
  'commons.wikimedia.org': /^\/w\/api\.php$/u,
  'upload.wikimedia.org': /^\/wikipedia\/commons\/thumb\//u,
  'thumb.wikimedia.org': /^\/wikipedia\/commons\/thumb\//u,
  'huggingface.co': /^\/(api\/datasets\/(allenai\/objaverse|nvidia\/simready-assets)\b|datasets\/(allenai\/objaverse|nvidia\/simready-assets)\/resolve\/)/u,
};
// File hosts whose links come only from an API response (signed or CDN links); any path, never searched directly.
export const FILE_HOSTS = [/^sketchfab-prod-media\.s3\.amazonaws\.com$/u, /\.backblazeb2\.com$/u, /^3d-api\.si\.edu$/u, /^ids\.si\.edu$/u];

const GENERIC_UA = /^(|curl|wget|python-requests|python-urllib|node|node-fetch|undici|axios|go-http-client|java|okhttp|mozilla)(\/|$)/iu;

/** Why a request may not go out, or null. */
export function refuseReason(url, { ua = USER_AGENT, fileLink = false } = {}) {
  if (!ua || GENERIC_UA.test(ua.trim()) || !/^[\w.-]+\/[\w.-]+/u.test(ua)) return `refused: User-Agent "${ua}" does not name this plugin`;
  let u;
  try { u = new URL(url); } catch { return `refused: ${url} is not a URL`; }
  if (u.protocol !== 'https:') return `refused: ${u.protocol} is not https`;
  const rule = ALLOWED[u.hostname];
  if (rule && rule.test(u.pathname)) return null;
  if (fileLink && FILE_HOSTS.some((re) => re.test(u.hostname))) return null;
  return `refused: ${u.hostname}${u.pathname} is not a documented API path`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * One request. Returns the fetch Response (body unread). Options: headers, fileLink (allow API-issued file hosts),
 * headersTimeout and idleTimeout in ms, fetchImpl (tests), log, maxWait (seconds a 429 may ask for, default 60).
 */
export async function request(url, o = {}) {
  const why = refuseReason(url, o);
  if (why) throw new Error(why);
  const f = o.fetchImpl ?? fetch;
  const headers = { 'User-Agent': o.ua ?? USER_AGENT, ...(o.headers ?? {}) };
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(new Error(`timeout: no response headers from ${new URL(url).hostname} in ${(o.headersTimeout ?? 15000) / 1000} s`)), o.headersTimeout ?? 15000);
    let res;
    try { res = await f(url, { headers, signal: ctl.signal, redirect: 'follow' }); } finally { clearTimeout(t); }
    if (res.status !== 429) return res;
    const wait = Number(res.headers.get('retry-after') ?? NaN);
    if (attempt || !Number.isFinite(wait) || wait > (o.maxWait ?? 60)) {
      throw new Error(`rate limited by ${new URL(url).hostname}: retry after ${Number.isFinite(wait) ? `${wait} s` : 'an unstated time'}`);
    }
    (o.log ?? console.log)(`client: 429 from ${new URL(url).hostname}, waiting ${wait} s once`);
    await sleep(wait * 1000);
  }
  throw new Error('unreachable');
}

/** Reads a response body to a Buffer, failing when no chunk arrives within idleTimeout ms. */
export async function readBody(res, { idleTimeout = 30000, onChunk } = {}) {
  const reader = res.body.getReader();
  const parts = [];
  for (;;) {
    let timer;
    const next = await Promise.race([reader.read(), new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`timeout: body stalled for ${idleTimeout / 1000} s`)), idleTimeout); })]);
    clearTimeout(timer);
    if (next.done) break;
    if (onChunk) onChunk(next.value); else parts.push(Buffer.from(next.value));
  }
  return onChunk ? null : Buffer.concat(parts);
}

export async function getJson(url, o = {}) {
  const res = await request(url, o);
  if (!res.ok && res.status !== 304) throw new Error(`${new URL(url).hostname} answered ${res.status}`);
  return res;
}
