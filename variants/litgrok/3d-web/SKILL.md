---
name: 3d-web
description: Builds three.js scenes for the web - interactive 3D pages, product viewers, React Three Fiber scenes, browser path-traced photoreal stills and clips captured only when converged, environment lighting and one owner for colour and tone, glTF delivery with validation and compression, a hand-off from Blender to the web, and headless captures that record the real GPU and measured frame times against a budget. Use when someone asks for a three.js or WebGL/WebGPU scene, an interactive 3D page, a 3D product viewer, a web path tracer, or says 쓰리js, 웹 3D, 인터랙티브 3D. Not for offline photoreal renders (3d-lookdev), web pages without a 3D scene (frontend-ui-ux), shader-only music visualizers (lit-typographic-motion), or modelling in Blender (3d-build).
user-invocable: true
argument-hint: <the 3D page or viewer to build>
---

# 3d-web

Builds three.js scenes and proves them in a real browser. Every page made here exposes a small hook object and a
ready signal, so captures wait for the page itself, record the GPU that drew them, refuse a double colour conversion,
and save a path-traced still only once it has converged.

`P` below is the folder that holds this `SKILL.md`. The pinned three.js set installs on first use into
the cache (`lib/web/deps.mjs`, versions and reasons in `skills/3d-web/references/three-drift.md`); captures drive the user's own
Chrome or Chromium (set `THREEDSCENES_CHROME` to choose one).

## In Grok Build

This is the Grok Build edition.
`grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/3d-web" --trust` installs this folder
alone through its one-skill manifest, `.grok-plugin/plugin.json`. It ships no hook or rule: its description is the
route, and `/3d-web` calls it directly.

Everything it needs is in this folder, and no other skill has to be installed. When the text names one of the other 3D
skills (`3d-director`, `3d-build`, `3d-lookdev`, `3d-assets`, `3d-review`), use that skill if it is installed;
otherwise read `P/skills/<its id>/GUIDE.md` and follow it, and its commands run from here too. `3d-plant` is not
included: name it to the user when a drawing has to become a plant model.

If you cannot look at images here, say so and follow `P/skills/3d-review/references/blind.md`: the numbers are still
checked, and what needs eyes is handed to the user as unverified.

## Start from the kit

Copy `P/skills/3d-web/assets/kit/page.html` to the site folder as `index.html` and put
the GLB and HDR beside it. Without an HDR the page lights the model as a studio (a soft room, one shadowed key and a
shadow-only floor, all on the live panel); `view=fit` frames the whole model instead of the camera saved in the file. The starter page
loads `?model=`, `?env=`, `?exposure=` and `?trace=<samples>` from its query, uses the file's camera when the GLB has
one, and wires the kit:

- `kit/hooks.js` `installHooks({ renderer, scene, camera, render, pipeline, composer, trace, seek })`, then
  `markReady()` once the first real frame is drawn. Every page this skill writes keeps this contract, including React
  Three Fiber pages (call it from an effect with the R3F `gl`, `scene` and `camera`).
- `kit/env.js` `useEnvironment`, `addSun`, `calibrationRig` (`skills/3d-web/references/environment.md`).
- `kit/trace.js` `startTrace` with `kit/preflight.js` (`skills/3d-web/references/path-tracing.md`).
- `kit/live-controls.js` `createControls`, the live panel (next section). It is dependency-free and knows nothing
  about three.js.

For a bespoke page keep the import map from the starter page so captures serve three from `/vendor/` and the kit from
`/kit/` with no CDN.

## Live controls while tuning, never in the delivered page

A page built here ships with a control panel, without being asked, so that "a bit brighter, a bit wider" becomes a
drag instead of a rebuild. Leave it out only when the user says so ("no controls", "컨트롤 빼줘") or the deliverable is
a still or clip only (a PNG or MP4 with no page).

- **What to expose.** The starter page already has Light (exposure in EV, tone curve, environment intensity and
  rotation when an HDR is loaded), Camera (field of view, orbit, dolly) and Trace (samples, only when tracing). Add
  whatever else the user would plausibly ask to change as one more entry in the page's `groups`: lights and colours,
  material roughness or tint, motion speed, scene scale. Skip internal constants.
- **How to declare.** Each tunable has a key in the page's `TUNED` object (between the `live-controls:values`
  markers; `null` means "as the page opens") and one branch in the page's `apply(values, key)`, which the page runs at
  start and the panel calls on every change. The panel itself is
  `createControls({ title, storageKey, groups, onChange: apply })`. A param is `{ key, label, min, max, step, value, unit }`,
  or `type: 'select'` with `options`, `type: 'toggle'`, `type: 'color'`.
  When the page path-traces, call `trace.restart()` after a change that alters the
  image (a camera, light or environment change; the starter page shows each case). Use a `storageKey` unique to the
  piece. Everything only the panel needs (its import, `groups`, the `createControls` call) sits between
  `/* live-controls:start */` and `/* live-controls:end */` (`<!-- ... -->` in HTML), so it can be cut out. A React
  Three Fiber page does the same from an effect and applies the values to its refs.
- **For the user.** Groups fold, double-click resets a control, each group has a reset, presets save to the browser
  and export or import as JSON, and the Before / after button (key `B`) swaps to the opening values and back.
  `?controls=0` starts the panel hidden and `H` shows or hides it.
- **Captures hide it.** `capture.mjs` hides the panel before every screenshot and refuses the shot (exit 5) if it is
  still on screen, so stills, frames and goldens never carry it. The colour, perf and trace checks are unchanged.
  `window.__liveControls` reports `{ groups, params, presets, compare, hidden }`; a page without it, or with no
  params, has not met this default.
- **Tune, freeze, deliver.** The panel is a production tool and never ships. Tune the work copy with the panel, then
  export the values from the panel (Export gives `{ values }`) into `values.json` and run
  `node P/skills/3d-web/scripts/freeze.mjs site --values values.json --out final`. It writes a new folder where the
  values are plain constants in `TUNED`, every start..end block is gone and `live-controls.js` and `live-panel.js` are
  left out; an unknown key in the file stops it (exit 2). Capture `final` with the same query as the work copy
  with `?controls=0` and the pictures must match. Deliver `final`, never the work copy.
- **Final check.** `freeze.mjs check final` must print `pass` (exit 5 lists every `createControls(`, `mountPanel(`,
  `data-live-controls`, `live-controls.js`, `live-panel.js` or start marker still in the folder). A deliverable that
  fails it is not done. Skip the freeze only when nothing but PNG or MP4 is delivered.
- **The final folder runs anywhere.** Freeze also copies the kit modules the page imports and the pinned three.js
  files it reaches into `kit/` and `vendor/` (add `--with-trace` for a page that path-traces), and the kit page uses
  relative paths, so the folder opens on any static server (`python3 -m http.server`), not only under the capture
  harness. The page orbits with the mouse (OrbitControls) and follows window resizes; the panel's Orbit and Dolly
  set only the opening view.

## The loop

1. **Assets in.** A Blender scene goes through `3d-build/scripts/to_web.py` (`skills/3d-web/references/from-blender.md`); library
   assets come from 3d-assets. Then `node P/skills/3d-web/scripts/gltf.mjs optimise in.glb out.glb` (inspect,
   optimise, validate, geometry compression last) and `gltf.mjs loaders out.glb index.html`: every extension the file
   requires needs its loader set on the page's GLTFLoader, and a decoder URL must serve code, not an HTML page.
2. **Colour.** One tone-mapping curve chosen on purpose and one output conversion (`skills/3d-web/references/colour.md`).
3. **Calibrate.** `node P/lib/web/capture.mjs --page site --out calib.png --query "model=out.glb&env=sky.hdr&calib=1"`
   must print `calib: pass`. Adjust exposure, not materials, until it does.
4. **Capture.** `capture.mjs --page site --out shot.png --query "..." --size 1600x1000`. Read the lines: `gpu:` names
   the GPU and backend, `tonemap:` must show `output passes 1`, `console: 0 errors`. Exit codes: 2 no browser, 3 page
   errors, 4 the page never signalled ready, 5 a check refused the shot.
5. **Photoreal still or clip.** Add `trace=<samples>` to the query; the capture waits for `samples: min N ... of N`.
   For a clip pass `--frames <n> --fps <f> --out-dir frames/` (the page provides `seek`), then encode with
   `3d-lookdev/scripts/encode.mjs`.
6. **Interactive pages.** `capture.mjs ... --perf desktop|mobile` measures draw calls, triangles, geometries, textures
   and p50/p95 frame time after a warm-up against `skills/3d-web/assets/budgets.json`. Over budget fails. On a software rasteriser
   the numbers are marked invalid: report that, never the numbers.
7. **Freeze.** For a page deliverable, freeze and check it as above, then capture the final folder once more.
8. **Review.** Look at the capture yourself, and hand the stills to 3d-review when it is installed. For a hand-off,
   put the Blender still beside the web capture as `handoff.png`.

## Report

Say which GPU and backend the capture ran on, the tone curve, the sample count for traced shots, the perf table for
interactive pages, and every difference from the Blender original with its reason (from the hand-off line). Say that the delivered folder passed `freeze.mjs check`. Finish with one short line
naming the control groups and parameters the page exposes, for example "Controls: Light (exposure, tone curve, env
intensity, env rotation), Camera (fov, orbit, dolly), Trace (samples)".

## Siblings

3d-build exports and hands off, 3d-assets fetches HDRIs and models, 3d-lookdev renders the offline reference and
encodes clips, 3d-review judges the result. Each is used only when installed.
