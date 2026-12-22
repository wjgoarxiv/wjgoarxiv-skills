// The web side's pinned dependencies, installed on first use into the user's cache (never into this repository), and
// the browser that captures run in. Pins and the reason for each live in skills/3d-web/references/three-drift.md.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

export const PINS = {
  three: '0.187.0',
  'three-gpu-pathtracer': '0.0.31',
  'three-mesh-bvh': '0.10.1',
  'playwright-core': '1.66.1',
  '@gltf-transform/cli': '4.5.1',
  'gltf-validator': '2.0.0-dev.3.10',
};

export const webRoot = (env = process.env) => join(env.THREEDSCENES_CACHE ?? join(env.XDG_CACHE_HOME || join(homedir(), '.cache'), '3dscenes'), 'web');

/** The node_modules folder holding the pinned set. Installs into a fresh folder under a lock and swaps it in only when
 * npm succeeded, so two first runs at once (or an interrupted one) never leave a half-installed cache behind. */
export function ensureDeps({ env = process.env, log = console.log } = {}) {
  const root = webRoot(env);
  const marker = join(root, 'node_modules', '.3dscenes-pins.json');
  const want = JSON.stringify(PINS);
  const ready = () => existsSync(marker) && readFileSync(marker, 'utf8') === want;
  if (ready()) return join(root, 'node_modules');
  mkdirSync(root, { recursive: true });
  const lock = join(root, '.install-lock');
  const until = Date.now() + 10 * 60 * 1000;
  for (;;) {
    try { mkdirSync(lock); break; } catch {
      if (ready()) return join(root, 'node_modules');
      try { if (Date.now() - statSync(lock).mtimeMs > 10 * 60 * 1000) { rmSync(lock, { recursive: true, force: true }); continue; } } catch { continue; }
      if (Date.now() > until) throw Object.assign(new Error(`deps: another install holds ${lock}`), { code: 2 });
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
    }
  }
  try {
    if (ready()) return join(root, 'node_modules');
    const stage = join(root, `stage-${process.pid}`);
    rmSync(stage, { recursive: true, force: true });
    mkdirSync(stage, { recursive: true });
    writeFileSync(join(stage, 'package.json'), '{"name":"3dscenes-web-cache","private":true}\n');
    log(`deps: installing ${Object.entries(PINS).map(([n, v]) => `${n}@${v}`).join(' ')} into ${root}`);
    const r = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', '--prefix', stage, ...Object.entries(PINS).map(([n, v]) => `${n}@${v}`)], { encoding: 'utf8' });
    if (r.status !== 0) {
      rmSync(stage, { recursive: true, force: true });
      throw Object.assign(new Error(`deps: npm install failed: ${(r.stderr || '').trim().split('\n').slice(-3).join(' ')}`), { code: 2 });
    }
    writeFileSync(join(stage, 'node_modules', '.3dscenes-pins.json'), want);
    rmSync(join(root, 'node_modules'), { recursive: true, force: true });
    renameSync(join(stage, 'node_modules'), join(root, 'node_modules'));
    rmSync(stage, { recursive: true, force: true });
    return join(root, 'node_modules');
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
}

const CHROMES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];

/** A full Chromium-family browser: THREEDSCENES_CHROME, an installed Chrome or Chromium, or null. */
export function findChrome(env = process.env) {
  if (env.THREEDSCENES_CHROME) return existsSync(env.THREEDSCENES_CHROME) ? env.THREEDSCENES_CHROME : null;
  return CHROMES.find((p) => existsSync(p)) ?? null;
}
