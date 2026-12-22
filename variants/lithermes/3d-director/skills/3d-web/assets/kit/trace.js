// Browser path tracing for photoreal web stills and clips, on three-gpu-pathtracer's WebGPU tracer. preflight() refuses
// a scene the tracer cannot render faithfully before any work starts; startTrace() resolves only when every pixel has
// reached the target sample count, which is what the capture harness waits for.
import { WebGPUPathTracer } from 'three-gpu-pathtracer/webgpu';
import { preflight } from './preflight.js';

export { preflight };

/** Starts tracing; returns { tracer, state(), pause(on), setSamples(n), restart(), done: Promise } where done resolves at `samples`. */
export async function startTrace({ renderer, scene, camera, samples: initial = 256, bounces = 8, clampIndirect = 10, filterGlossy = 1 }) {
  let samples = initial;
  const pf = preflight(scene);
  if (!pf.ok) throw new Error(`trace preflight refused: ${pf.problems.join('; ')}`);
  const tracer = new WebGPUPathTracer(renderer);
  Object.assign(tracer, { maxSamples: samples, maxBounces: bounces, clampIndirect, filterGlossyFactor: filterGlossy, dynamicLowRes: false, renderDelay: 0, fadeDuration: 0, minSamples: 1 });
  let complete = false;
  let lastSamples = { min: 0, avg: 0 };
  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  tracer.addEventListener('progress', (e) => { if (e.samples) lastSamples = e.samples; });
  tracer.addEventListener('complete', async () => { lastSamples = await tracer.getSampleCountsAsync(); complete = true; resolveDone(lastSamples); });
  await tracer.setScene(scene, camera);
  return {
    tracer,
    done,
    warnings: pf.warnings,
    render: () => tracer.renderSample(),
    pause: (on) => { tracer.pause = on; },
    setSamples: (n) => { samples = n; tracer.maxSamples = n; },
    restart: () => { complete = false; tracer.reset(); return new Promise((r) => { resolveDone = r; }); },
    state: () => ({ target: samples, min: lastSamples.min ?? 0, avg: lastSamples.avg ?? 0, complete, compiling: tracer.compiling }),
  };
}
