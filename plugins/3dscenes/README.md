# 3dscenes: engine-agnostic 3D

A family of [wjgoarxiv-skills](https://github.com/wjgoarxiv/wjgoarxiv-skills). Builds, looks after and renders 3D
scenes: photoreal Blender stills and clips, three.js pages and browser path-traced renders, procedural and solid
modelling, and licensed assets from public libraries. Nothing is called done until numeric checks and a written
critique pass, and every run leaves a `receipt.json` that says what ran, what was checked and what was skipped.

| Skill | Makes |
| --- | --- |
| `3d-director` | A scene brief with real sizes and relations, and the pick of engine and skill |
| `3d-build` | Modelled, arranged or edited scenes, as versioned `.blend` copies and checked glTF exports |
| `3d-lookdev` | Camera, light, materials, post and final stills or clips |
| `3d-assets` | Models, textures and HDRIs from public APIs, with `assets.json` and `credits.md` |
| `3d-web` | three.js scenes, interactive pages and converged browser path-traced captures |
| `3d-review` | Frame gates, numeric audits, a critique file and a fix ledger; changes nothing |
| `3d-plant` | An exact plant model from a P&ID, PFD or apparatus drawing: STEP AP242 named by tag, STL, glTF, renders, a round-trip check against the drawing, and part outlines that put real shapes on the P&ID |

## Install

In Claude Code:

```text
claude plugin marketplace add wjgoarxiv/wjgoarxiv-skills
claude plugin install 3dscenes@wjgoarxiv-skills
```

The Claude app bundle leaves these skills out: they need Blender or a headless browser, which the app's chat sandbox
lacks. Editions for Codex, OpenCode, Grok, Hermes, Antigravity and Muse are described in the repository README.

## What it needs

- **Blender 5.1 or later** for modelling and photoreal renders. The launcher looks at `THREEDSCENES_BLENDER`, then the
  usual macOS application path, then `blender` on `PATH`. Without Blender the Blender steps exit with code 2 and say so.
- **Node 20 or later** and **ffmpeg** for the checks, which read frames through ffmpeg and never need Blender.
- **Chrome or Chromium** for 3d-web captures (set `THREEDSCENES_CHROME` to pick one). The pinned three.js set and
  the capture driver install on first use into the cache, never into this repository.
- **uv and a network connection, once**, for `3d-plant`: its CAD kernel (build123d on OpenCascade, in its own Python 3.12)
  installs on first use into `${XDG_CACHE_HOME:-~/.cache}/3dscenes/cad`. Nothing of it ships in this repository.
- **Sculta** (optional) for exact solid parts. You install it yourself; the plugin never bundles it.

## Data and network

Only 3d-assets reaches the network, and only documented APIs, with a User-Agent naming this plugin: api.polyhaven.com
and dl.polyhaven.org, ambientcg.com (API and its download links), huggingface.co (the allenai/objaverse and
nvidia/simready-assets datasets), api.sketchfab.com (downloads only with your own `SKETCHFAB_TOKEN`), api.si.edu (search, with your `SI_API_KEY` or
the public demo key) and Wikimedia Commons (freely licensed photos of real things, to look at only).
`skills/3d-assets/references/sources.md` lists every path. Caches live in
`${XDG_CACHE_HOME:-~/.cache}/3dscenes/` (`cache.mjs clean` keeps them under a size cap). Tokens and keys are read from
your environment and never written to disk. Fetched assets keep their own licences, recorded in each scene's
`assets.json` and `credits.md`; the default licence mode is `noncommercial`.

## Source and support

Source and documentation: https://github.com/wjgoarxiv/wjgoarxiv-skills. Report a problem at
https://github.com/wjgoarxiv/wjgoarxiv-skills/issues.

Licence: MIT; see `LICENSE`. `ATTRIBUTION.md` credits the projects whose methods informed this plugin.
