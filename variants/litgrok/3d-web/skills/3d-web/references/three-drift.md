# Pins and drift

`lib/web/deps.mjs` installs one pinned set into the cache on first use. Checked against the npm registry on 2026-12-21.

| Package | Pin | Why this version |
| --- | --- | --- |
| three | 0.187.0 (r187) | three-gpu-pathtracer 0.0.31 needs three 0.187 or later. r188 was published the day this plugin was built, so r187 is the newest release with seven weeks in use. |
| three-gpu-pathtracer | 0.0.31 | The release with the WebGPU tracer used by `kit/trace.js` (`three-gpu-pathtracer/webgpu`). |
| three-mesh-bvh | 0.10.1 | The path tracer's peer dependency. |
| playwright-core | 1.66.1 | Drives the user's installed Chrome or Chromium; downloads no browser. |
| @gltf-transform/cli | 4.5.1 | `gltf.mjs optimise`. |
| gltf-validator | 2.0.0-dev.3.10 | The Khronos validator, for `gltf.mjs validate`. |

What to recheck when moving a pin:

- **Renderer import.** Pages import `three` as `build/three.webgpu.js` (WebGPURenderer, node materials and TSL). A page
  written for `WebGLRenderer` and `EffectComposer` still works through `three/addons/`, but count its `OutputPass`
  instances for the colour snapshot.
- **Post chain.** `RenderPipeline` (older name `PostProcessing`, still exported) converts colour at the end unless
  `outputColorTransform` is false. A `renderOutput()` node in the chain is a second conversion. `kit/hooks.js` counts both.
- **Timing.** Before r188 the tracer's `frameTime` and adaptive frame budget need a renderer created with
  `trackTimestamp: true`; from r188 on they do not.
- **Soft shadows.** r188 removed `PCFSoftShadowMap`; `PCFShadowMap` is the replacement. The kit's studio falls back
  to it on its own.
- **HDR loader.** `HDRLoader` is the current name; `RGBELoader` remains as an alias.
- **R3F.** @react-three/fiber 9 and drei 10 need React 19. Pin them in the user's project, not in this cache.

After moving a pin, run `node --test test/3dscenes-web.test.mjs test/3dscenes-goldens.test.mjs`. A golden that changes
with the pin needs a new baseline and a reason (see `test/fixtures/3dscenes/goldens/README.md`).
