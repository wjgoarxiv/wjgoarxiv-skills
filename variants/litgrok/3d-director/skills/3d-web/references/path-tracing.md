# Browser path tracing

For photoreal web stills and short clips the kit drives the WebGPU path tracer (three-gpu-pathtracer, see
`three-drift.md`). It needs WebGPU; the capture log's `backend` must say `webgpu`.

## The rules the kit enforces

- **Preflight first.** `kit/preflight.js` accepts `MeshStandardMaterial` and `MeshPhysicalMaterial` (and their node
  versions) and directional, point, spot and rect-area lights. Any other material, points, lines or sprites refuse the
  trace before it starts (`trace preflight refused: ...`). Ambient and hemisphere lights only warn: they add nothing
  to a path trace, so light with the environment instead.
- **Set the scene once.** `startTrace()` calls `setScene` once. After changing geometry, materials, lights or the
  environment, call the matching `tracer.update*()` (`updateMaterials`, `updateLights`, `updateEnvironment`,
  `updateCamera`); each restarts accumulation.
- **Converged or nothing.** A still is saved only when every pixel has reached the target samples (the tracer's
  `complete` event). `capture.mjs` waits for that and logs `samples: min 256 avg 256 of 256`; a capture that times out
  first is refused, never saved half-converged.
- **Clips.** One converged image per frame: the page's `seek(t)` moves the scene to time `t`, updates the tracer and
  restarts accumulation; the harness calls it with `t = i / fps` and waits for convergence each time.

## Choosing samples

| Use | Samples | Note |
| --- | --- | --- |
| Look check | 32-64 | Noise is fine; judge light and composition. |
| Delivery still | 256-1024 | Glass, caustics and small light sources need the top of the range. |
| Clip frame | 128-256 | Same seed per frame (`stableNoise`) keeps the grain from crawling. |

Fireflies: lower `clampIndirect` (default 10) before raising samples, and blur the environment slightly
(`BlurredEnvMapGenerator`) when a small bright HDR detail causes them.
