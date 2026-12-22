#!/usr/bin/env node
// Headless captures of a 3d-web page that can be trusted: a full Chromium, the real GPU string and backend in the log,
// a wait on the page's own ready signal (never a fixed sleep), console and network errors recorded with each shot, a
// colour snapshot that must show exactly one output conversion, and path-traced stills saved only once converged.
//
// Usage: capture.mjs --page <dir> --out shot.png [--query "model=a.glb&trace=256"] [--size 1280x720] [--timeout 60]
//                    [--trace-timeout 900] [--frames N --fps 24 --out-dir frames/] [--perf desktop|mobile] [--calib]
// Exit codes: 0 ok, 2 usage or no browser, 3 page error (console errors, missing hooks, page threw), 4 timeout,
//             5 checks rejected (output passes, unconverged trace, trace preflight, over budget).
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDeps, findChrome } from './deps.mjs';
import { serve } from './serve.mjs';
import { judge, loadBudgets, measure } from './perf.mjs';
import { readFrame } from '../checks/pixels.mjs';

/** Grey card display value band and white sphere clip limit for a calibration capture (AgX or Neutral, normal key). */
export const CALIB = { card: [0.3, 0.55], whiteMax: 0.98 };

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '../../skills/3d-web/assets/kit');
export const SOFTWARE = /SwiftShader|llvmpipe|softpipe|Microsoft Basic Render|software/iu;
export class CaptureError extends Error { constructor(msg, code) { super(msg); this.code = code; } }

/** Opens Chromium on the page and returns { browser, page, log, problems, close }. */
export async function openPage({ pageDir, query = '', size = [1280, 720], vendor, chrome, timeoutS = 60 }) {
  const req = createRequire(join(vendor, 'noop.js'));
  const { chromium } = req('playwright-core');
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] });
  const srv = await serve(pageDir, { vendor, kit: KIT });
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1 });
  const problems = { console: [], network: [], pageErrors: [] };
  page.on('console', (m) => { if (m.type() === 'error') problems.console.push(m.text()); });
  let threw;
  const thrown = new Promise((r) => { threw = r; });
  page.on('pageerror', (e) => { problems.pageErrors.push(e.message); threw(); });
  page.on('requestfailed', (r) => problems.network.push(`${r.url()} ${r.failure()?.errorText ?? ''}`));
  page.on('response', (r) => { if (r.status() >= 400) problems.network.push(`${r.url()} ${r.status()}`); });
  const close = async () => { await browser.close(); await srv.close(); };
  await page.goto(`${srv.url}index.html${query ? `?${query}` : ''}`);
  const gpu = await page.evaluate(async () => {
    const out = { webgpu: null, webgl: null };
    try { const a = await navigator.gpu?.requestAdapter(); if (a) out.webgpu = [a.info?.vendor, a.info?.architecture, a.info?.description].filter(Boolean).join(' '); } catch { /* none */ }
    try { const gl = document.createElement('canvas').getContext('webgl2'); const ext = gl?.getExtension('WEBGL_debug_renderer_info'); out.webgl = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER) ?? null; } catch { /* none */ }
    return out;
  });
  try {
    const ready = page.waitForFunction(() => window.__3d?.isReady === true, null, { timeout: timeoutS * 1000, polling: 100 });
    await Promise.race([ready, thrown.then(() => page.waitForTimeout(300)).then(() => { throw new Error('threw'); })]);
    ready.catch(() => {});
  } catch {
    const pre = problems.pageErrors.find((e) => /trace preflight refused/u.test(e));
    await close();
    if (pre) throw new CaptureError(`trace: ${pre}`, 5);
    if (problems.pageErrors.length) throw new CaptureError(`page: threw before ready: ${problems.pageErrors[0]}`, 3);
    throw new CaptureError(`capture: timeout, the page never signalled ready within ${timeoutS} s (window.__3d.markReady())`, 4);
  }
  return { browser, page, gpu, problems, close };
}

export async function capture(o) {
  const log = o.log ?? console.log;
  const vendor = o.vendor ?? ensureDeps({ log });
  const chrome = o.chrome ?? findChrome();
  if (!chrome) throw new CaptureError('capture: no Chrome or Chromium found; install one or set THREEDSCENES_CHROME', 2);
  const s = await openPage({ ...o, vendor, chrome });
  const { page, problems, close } = s;
  const result = { page: o.pageDir, query: o.query ?? '', gpu: s.gpu, problems };
  try {
    const st = await page.evaluate(() => window.__3d.state());
    result.state = st;
    const renderer = st.backend === 'webgpu' ? s.gpu.webgpu ?? s.gpu.webgl : s.gpu.webgl;
    result.software = SOFTWARE.test(`${s.gpu.webgpu} ${s.gpu.webgl}`);
    log(`gpu: ${renderer ?? 'unknown'} · backend ${st.backend}${result.software ? ' · software rasteriser, perf invalid' : ''}`);
    const c = st.colour;
    log(`tonemap: ${c.toneMapping} · exposure ${c.exposure} · output ${c.outputColorSpace} · output passes ${c.outputPasses}`);
    if (c.outputPasses !== 1) throw new CaptureError(`tonemap: refused, ${c.outputPasses} output conversions in the final image; keep exactly one`, 5);
    if (o.perf) {
      const stats = await measure(page);
      const verdict = judge(stats, loadBudgets()[o.perf], { software: result.software });
      result.perf = { profile: o.perf, stats, verdict };
      for (const l of verdict.lines) log(l);
      if (verdict.status === 'fail') throw new CaptureError(`perf: over the ${o.perf} budget`, 5);
    }
    const frames = o.frames ?? 1;
    result.shots = [];
    for (let i = 0; i < frames; i++) {
      if (o.frames) await page.evaluate((t) => window.__3d.seek(t), i / (o.fps ?? 24));
      if (st.trace) {
        try {
          await page.waitForFunction(() => window.__3d.state().trace?.complete === true, null, { timeout: (o.traceTimeoutS ?? 900) * 1000, polling: 250 });
        } catch {
          const t = await page.evaluate(() => window.__3d.state().trace);
          throw new CaptureError(`samples: refused, frame ${i} reached min ${t.min} avg ${t.avg.toFixed(1)} of ${t.target} before the timeout; not saved`, 5);
        }
        const t = await page.evaluate(() => window.__3d.state().trace);
        if (t.min < t.target) throw new CaptureError(`samples: refused, min ${t.min} of ${t.target}`, 5);
        log(`samples: min ${t.min} avg ${t.avg.toFixed(1)} of ${t.target}${o.frames ? ` · frame ${i}` : ''}`);
      }
      await page.evaluate(() => { window.__3d.hideDebug(); window.__3d.pause(true); });
      // The live control panel (kit/live-controls.js) never belongs in a deliverable: hide it and prove it is gone.
      const shown = await page.evaluate(() => {
        window.__liveControls?.hide?.();
        return [...document.querySelectorAll('[data-live-controls]')].filter((n) => n.getClientRects().length > 0).length;
      });
      if (shown) throw new CaptureError('controls: the live control panel is still visible; the shot would carry it', 5);
      const file = o.frames ? join(o.outDir, `frame_${String(i).padStart(4, '0')}.png`) : o.out;
      mkdirSync(dirname(file), { recursive: true });
      await page.locator('canvas').first().screenshot({ path: file });
      await page.evaluate(() => window.__3d.pause(false));
      result.shots.push(file);
    }
    if (/(^|&)calib=1/u.test(o.query ?? '')) {
      const pts = await page.evaluate(() => ({ card: window.__3d.project('grey_card'), ball: window.__3d.project('white_sphere') }));
      const f = readFrame(result.shots[0], { maxW: 0 });
      const inside = (p) => p && p.x >= 12 && p.y >= 0 && p.x < f.width - 12 && p.y < f.height;
      if (!inside(pts.card) || !inside(pts.ball)) throw new CaptureError('calib: the grey card or white sphere is outside the frame; move the rig into view', 5);
      const at = (p, dx = 0) => { const i = (Math.round(p.y) * f.width + Math.round(p.x + dx)) * 3; return (f.data[i] + f.data[i + 1] + f.data[i + 2]) / 765; };
      const card = at(pts.card);
      let white = 0;
      for (let dx = -12; dx <= 12; dx += 2) white = Math.max(white, at(pts.ball, dx));
      const ok = card >= CALIB.card[0] && card <= CALIB.card[1] && white <= CALIB.whiteMax;
      result.calib = { card, white, ok };
      log(`calib: ${ok ? 'pass' : 'fail'} grey card ${card.toFixed(3)} (band ${CALIB.card.join('-')}), white sphere peak ${white.toFixed(3)} (max ${CALIB.whiteMax}) · ${result.shots[0]}`);
      if (!ok) throw new CaptureError('calib: exposure is off; change renderer.toneMappingExposure or the environment intensity and capture again', 5);
    }
    const errs = [...problems.console, ...problems.pageErrors];
    log(`console: ${errs.length} errors${errs.length ? ` · ${errs[0].slice(0, 160)}` : ''} · network: ${problems.network.length} failures`);
    if (errs.length) throw new CaptureError('capture: refused, the page logged errors', 3);
    if (problems.network.length) throw new CaptureError(`capture: refused, failed requests: ${problems.network.slice(0, 2).join(', ')}`, 3);
    log(`capture: ${result.shots.length === 1 ? result.shots[0] : `${result.shots.length} frames in ${o.outDir}`}`);
    return result;
  } finally {
    const rec = o.frames ? join(o.outDir, 'capture.json') : `${o.out}.capture.json`;
    mkdirSync(dirname(rec), { recursive: true });
    writeFileSync(rec, `${JSON.stringify(result, null, 2)}\n`);
    await close();
  }
}

async function main(argv) {
  const arg = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
  if (!arg('--page') || !(arg('--out') || arg('--out-dir'))) {
    console.error('usage: capture.mjs --page dir --out shot.png [--query q] [--size WxH] [--timeout s] [--trace-timeout s] [--frames n --fps f --out-dir d] [--perf desktop|mobile]');
    return 2;
  }
  try {
    await capture({ pageDir: resolve(arg('--page')), out: arg('--out') && resolve(arg('--out')), outDir: arg('--out-dir') && resolve(arg('--out-dir')), query: arg('--query'),
      size: (arg('--size') ?? '1280x720').split('x').map(Number), timeoutS: Number(arg('--timeout') ?? 60), traceTimeoutS: Number(arg('--trace-timeout') ?? 900),
      frames: arg('--frames') ? Number(arg('--frames')) : undefined, fps: Number(arg('--fps') ?? 24), perf: arg('--perf') });
    return 0;
  } catch (e) {
    console.log(e.message);
    return e.code ?? 3;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2)).then((c) => process.exit(c));
