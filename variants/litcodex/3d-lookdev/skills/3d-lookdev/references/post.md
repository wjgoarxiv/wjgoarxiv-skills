# The post chain

One order, for every engine, kept in `lib/post-caps.json`:

1. **Denoise** with albedo and normal guides (Blender, set by budget.py and post.py).
2. **Ambient occlusion** on indirect light, for real-time web renders only (3d-web); path tracing already has it.
3. **Atmosphere**: haze or fog as a volume in the scene, rather than a 2D gradient.
4. **Bloom** above a threshold set from the brightest surface that is itself unlit, so only real lights glow
   (compositor Glare node).
5. **Exposure** in stops.
6. **Tone map**: one view transform (see exposure.md).
7. **Grade**: temperature, saturation, contrast; small moves.
8. **Lens traits**: vignette, faint chromatic aberration, a light soften. Each is capped so it reads as a lens.
9. **Grain**, last, so nothing smears it. Its size follows the implied camera: a smaller sensor or a larger output
   gives coarser grain; animated grain for video.

Steps 1, 4, 5 and 6 run in Blender (`scripts/post.py`, before the render). Steps 7-9 run on the rendered image with
ffmpeg (`scripts/post.mjs apply`), which records the order it applied in `<out>.post.json`.

## Caps

`post.mjs check config.json` refuses any value outside its cap: chromatic aberration over 1.5 px, vignette over 0.35,
bloom strength over 0.6, soften over 0.8 px, grain over 10, exposure beyond ±3 stops, saturation outside 0.75-1.25.
An image that needs more than a cap allows needs a fix in the light or the material.

The last change is judged like any other. Do not lift midtones or add a curve by hand after the checks: it thins the
shadows and turns a sunlit room hazy. A picture that is too dark gets more light or exposure and a new render; then
put old and new side by side and keep the one with solid darks and clean whites.

## Pictures on a clear ground

`post.mjs apply --alpha` keeps the transparency of a picture that `render.py` made with `"transparent": true`. Colour is
softened together with its alpha, so no dark rim appears, and grain falls on the object only. Vignette and chromatic
aberration belong to a whole frame and are skipped. It writes PNG only; without `--alpha` the ground turns black.

## Diffs

Every pass takes `"off": true`. To show what a pass does, render once, then apply the config twice, with and without
that pass, and put both on one sheet with `scripts/sheet.mjs`.
