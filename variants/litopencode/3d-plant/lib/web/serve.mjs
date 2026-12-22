// A static server for one page folder, with the cached pinned packages under /vendor/. Pages import three through an
// import map pointing at /vendor/three/build/three.webgpu.js, so nothing is fetched from a CDN during a capture.
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { safeEntryPath } from '../safe-extract.mjs';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.hdr': 'application/octet-stream', '.exr': 'application/octet-stream', '.ktx2': 'image/ktx2', '.css': 'text/css' };

/** Starts the server on a free port; returns { url, close }. Paths that leave a root answer 404. */
export function serve(pageDir, { vendor, kit } = {}) {
  const roots = [['/vendor/', vendor], ['/kit/', kit], ['/', pageDir]];
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/favicon.ico') { res.writeHead(204); return res.end(); }
    for (const [prefix, dir] of roots) {
      if (!dir || !path.startsWith(prefix)) continue;
      const rel = path.slice(prefix.length) || 'index.html';
      const file = safeEntryPath(dir, rel);
      if (file && existsSync(file) && statSync(file).isFile()) {
        res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
        return res.end(readFileSync(file));
      }
    }
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${server.address().port}/`, close: () => new Promise((r) => server.close(r)) })));
}
