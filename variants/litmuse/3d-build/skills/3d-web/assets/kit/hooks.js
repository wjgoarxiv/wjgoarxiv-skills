// The contract between a 3d-web page and the capture harness (lib/web/capture.mjs). A page calls installHooks once,
// after its renderer and scene exist, and calls markReady() when the first real frame is on screen. The harness waits for
// that, reads state(), and never sleeps a fixed time.
const TONE = { 0: 'None', 1: 'Linear', 2: 'Reinhard', 3: 'Cineon', 4: 'ACESFilmic', 5: 'Custom', 6: 'AgX', 7: 'Neutral' };

/** Output colour conversions in the final image: the renderer's own, OutputPass instances, renderOutput() nodes. */
export function countOutputPasses({ pipeline = null, composer = null } = {}) {
  if (composer) return composer.passes.filter((p) => p.enabled !== false && (p.isOutputPass || p.constructor?.name === 'OutputPass')).length;
  if (!pipeline) return 1;
  let n = pipeline.outputColorTransform === false ? 0 : 1;
  const seen = new Set();
  const walk = (node, depth) => {
    if (!node || typeof node !== 'object' || seen.has(node) || depth > 64) return;
    seen.add(node);
    if (node.isRenderOutputNode) n += 1;
    const kids = typeof node.getChildren === 'function' ? node.getChildren() : [];
    for (const k of kids) walk(k, depth + 1);
  };
  walk(pipeline.outputNode, 0);
  return n;
}

/**
 * renderer, scene, camera: the page's objects. render(): draws one frame. pipeline or composer: post chain, if any.
 * trace: the object returned by kit/trace.js, if the page path-traces. seek(t): moves a clip to time t seconds.
 */
export function installHooks({ renderer, scene, camera, render, pipeline = null, composer = null, trace = null, seek = null, seed = 1 }) {
  let resolveReady;
  let paused = false;
  const ready = new Promise((r) => { resolveReady = r; });
  const debug = [];
  const hooks = {
    version: 1,
    seed,
    ready,
    backend: renderer.backend?.isWebGPUBackend ? 'webgpu' : renderer.backend ? 'webgl2-fallback' : 'webgl2',
    debug,
    state() {
      const info = renderer.info ?? {};
      const r = info.render ?? {};
      return {
        backend: hooks.backend,
        colour: {
          toneMapping: TONE[renderer.toneMapping] ?? String(renderer.toneMapping),
          exposure: renderer.toneMappingExposure,
          outputColorSpace: renderer.outputColorSpace,
          outputPasses: countOutputPasses({ pipeline, composer }),
        },
        info: { calls: r.drawCalls ?? r.calls ?? 0, triangles: r.triangles ?? 0, geometries: info.memory?.geometries ?? 0, textures: info.memory?.textures ?? 0 },
        trace: trace ? trace.state() : null,
        paused,
      };
    },
    pause(on = true) { paused = on; if (trace) trace.pause(on); },
    hideDebug() { for (const o of debug) o.visible = false; },
    /** Screen position in CSS pixels of a named object's centre, for calibration reads. */
    project(name) {
      const o = scene.getObjectByName(name);
      if (!o) return null;
      const v = o.getWorldPosition(o.position.clone()).project(camera);
      const c = renderer.domElement.getBoundingClientRect();
      return { x: (v.x + 1) / 2 * c.width, y: (1 - v.y) / 2 * c.height };
    },
    async frame() { render(); await new Promise((r) => requestAnimationFrame(r)); },
    async seek(t) { if (!seek) throw new Error('this page has no seek()'); await seek(t); },
    isReady: false,
  };
  hooks.markReady = () => { hooks.isReady = true; resolveReady(true); window.dispatchEvent(new Event('3dscenes:ready')); };
  window.__3d = hooks;
  return hooks;
}
