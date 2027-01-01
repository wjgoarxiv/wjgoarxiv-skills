<p align="right"><b>English</b> · <a href="reference_ko-KR.md">한국어</a></p>

# Reference

These are the maintainer inventories behind the [README](../README.md): where every file lives, what each family plugin
carries beyond its skills, and the rules a change follows. A first-time user does not need any of it.

## Repository layout

Every path below is relative to the repository root.

```text
README.md, README_ko-KR.md          the front page in English and Korean
docs/skills.md                      every family, its gates and the example requests (each docs page has a _ko-KR twin)
docs/install.md                     installing, updating and removing on every harness, the pick-one table
docs/drawings.md                    nine drawings beside their 3D models
docs/how-it-works.md                sources of the family plugins and the editions
docs/edited-files.md                every file edited after the move
docs/reference.md                   this page
docs/assets/                        the cover, diagrams, schematics, family slices and example pictures
scripts/figures/                    the scripts that draw the cover, the skill map and the slices
.claude-plugin/marketplace.json     one entry per family plugin
plugins/<family>/.claude-plugin/plugin.json
plugins/<family>/skills/<id>/       the skill folder, copied unchanged
plugins/<family>/lib/               the shared runtime files the skill reaches as ../../lib, copied unchanged
plugins/<family>/vendor/            (figures) the canonical source the adapter reaches as ../../vendor; its doctor sits in lib/
plugins/<family>/LICENSE            the licence the files came under
plugins/wjgoarxiv-skills-code/      no skills: its plugin.json lists every family under dependencies, so one install pulls them all
scripts/app-zips.mjs                writes the Claude app uploads to dist/app/ (one zip per family and wjgoarxiv-skills-app-<version>.zip with all of them), after the upload gate; --tree writes only the bundle as a plugin folder
app/wjgoarxiv-skills-app/           that bundle folder, built by --tree and never edited by hand; the marketplace entry wjgoarxiv-skills-app installs it in the Claude app
receipts/<family>.sha256            sha256, source path, destination path for every copied file (none for sheets)
variants/<product>/<id>/            another product's own edition of a moved skill, made to run on its own
variants/<product>/CHANGES.md       what changed in that edition after the unchanged copy, and why
receipts/variants-<product>.sha256  sha256, source path at that product's commit, destination path of the unchanged copy
receipts/variants-<product>-<id>.sha256  the same for an edition copied later from this repository's own plugin (lit-xlsx)
test/                               node --test checks for manifests, receipts and the pick-one table
```

## What each family carries

A LitClaude skill often reads files outside its own folder, so each family plugin carries those files too, unchanged and
at the same relative places. Folders listed here without a `SKILL.md` are support folders; none of them is a skill.

### `decks` and `documents`

`decks` carries 16 files of LitClaude's office runtime under `lib/`: the first-use installer (`office-runtime.mjs` and
its lockfiles), the Python bootstrap, the data, integrity, render and mark helpers, and the modules they import.
`documents` carries the same 16 files for lit-docx. LitClaude itself no longer ships the office runtime.
lit-pptx changes here from `decks` 0.2.0: `scripts/poster_checks.py` and `scripts/lib/poster-scrim.js` were written
here and have no receipt rows. `skills/deck-director/` was written here for Claude Code alone, so it has no receipt
rows and no folders under `variants/`, and the Claude app bundle leaves it out.

| Fact | Detail |
| --- | --- |
| Install place | The pinned runtime installs on first use into `${XDG_CACHE_HOME:-~/.cache}/litclaude/office-runtime` |
| Shared cache | The same cache older LitClaude releases used, so a machine with `decks`, `documents` and an older LitClaude installs it only once |
| The one difference | `office-runtime.mjs`: in `documents`, its status reads `ready` once the Python half that lit-docx uses is installed |

### `figures`

`figures` carries what its three skills reach outside their own folders:
- **`lib/`:** the mark helper and the modules it imports, plus `npm-invocation.mjs` for the diagram renderer.
- **`skills/lit-humanizer/`:** only `rules.json` and four scripts, which the diagram verifier and doctor run on visible
  text. There is no `SKILL.md`, so it is not a skill here; the full lit-humanizer stays in the LitFamily products.
- **`vendor/scientific-visualization/`:** the 16-file source `lit-scientific-visualization` reads before plotting, with
  its provenance and MIT licence.
- **`lib/litclaude-scientific-visualization-doctor.js` and `lib/bundled-skills-integrity.mjs`:** the read-only doctor.
  Its integrity check also covers `vendor/handoff/` (4 files, with provenance and licence), so that copy is here too,
  even though nothing else uses it.

lit-schematic looks for Pretendard first in `lit-diagram-drawer/assets/fonts/`, which `figures` carries. Its second
place, `lit-pptx/fonts/`, was not copied.

### `design`

`design` carries what frontend-ui-ux and visual-qa reach outside their own folders:
- **`lib/`:** `strict-json.mjs`, `rename-aliases.mjs` and `secret-shapes.mjs`, which the probe, the evidence checker and
  the review rules import.
- **`skills/browser-drive/scripts/capability-probe.mjs`:** the interface probe uses it to find and check the browser
  driver. There is no `SKILL.md` next to it; browser-drive itself stays in the LitFamily products.
- **`skills/lit-diagram-drawer/assets/fonts/` and `skills/lit-typographic-motion/fonts/jetbrains-mono/`:** the
  Pretendard and JetBrains Mono fonts with their OFL licences, which the design kit's `kit/fonts.json` copies by path and
  checks by sha256. These folders have no `SKILL.md` either.

Parts of `frontend-ui-ux` were written here and have no receipt rows:
- **`data/web-libraries.json`:** 425 web libraries with version, hash, size, licence terms and what each is for.
  `scripts/web-libraries.mjs` in this repository builds and checks it.
- **`scripts/find-library.mjs` and `scripts/add-library.mjs`:** the search, and the step that downloads a pinned package,
  checks its hash and copies the named files. It runs no package code.
- **`recipes/`:** 40 small pages, each with one library, and its notes. `node scripts/check-recipes.mjs` renders them all.
- **`scripts/interface-probe-baseline.mjs`:** what was there before an edit, and what went missing.

LitClaude keeps a copy of the interface probe scripts in its frontend-ui-ux stub, because its lit workflows check
web-interface edits with that probe.

Two skills in `design` were written here and have no receipt rows:
- **`skills/ui-direction/`:** `scripts/world.mjs` builds a style file in the `litfamily.frontend-style/v1` schema from
  a seed and `scripts/check-contract.mjs` checks a direction contract for completeness. `scripts/check-imagery.mjs`
  refuses an image smaller than twice the width it is shown at, and `finish/` holds the effects layer (grain, depth,
  glass, pointer light) that stays off until the world declares an effect; `scripts/check-effects.mjs` compares a page
  with that declaration. `finish/hero.js` is a WebGL2 hero with three fields, a poster fallback and one still frame
  under reduced motion; it runs only for an `experience` world that declares `shader`
  (`references/shader-hero.md`). It imports nothing from the moved skills; `test/design-direction.test.mjs` checks that `design-lock.mjs` accepts every world it builds.
- **`skills/design-critique/`:** `scripts/score.mjs` decides what a critique round means and
  `scripts/sample-contrast.mjs` measures text contrast on the pixels of a screenshot. A project keeps its
  contract, world and round files in its own `.design/` folder, never in the plugin.

### `video-covers`

`video-covers` carries what lit-typographic-motion and readme-studio reach outside their own folders:
- **`lib/`:** the mark helper (`mark.mjs`, `mark-logo.png`, `output_mark.py`) that draws the cover mark and the end card,
  plus `project-state-root.mjs` and the three `rules/` modules it imports, and `motion-render-gate.mjs`, the
  done-check gate LitClaude's Stop hook ran.
- **`hooks/`:** written for the plugin, so it has no receipt row: `hooks.json` and `motion-hook.mjs`, which run that
  gate on prompt, tool and stop events.
- **`skills/lit-pptx/fonts/pretendard/`:** Pretendard Regular and Bold with their OFL licence, which the film engine's
  `fonts/manifest.json` reads by path and checks by sha256. There is no `SKILL.md` there; lit-pptx itself lives in
  `decks`.

- **`skills/lit-strobe-reel/`:** written here for Claude Code alone, so it has no receipt rows and no folders under
  `variants/`. Its engine, five looks, eight packs and example settings files are inside the skill folder; the faces
  its looks name beyond the system ones are read from `skills/lit-typographic-motion/fonts/`.
- **`skills/agentvfx/`:** copied unchanged from agentvfx-plugin commit `9377e19`, with receipt rows, its Apache-2.0
  `LICENSE` and its `NOTICE`. Claude Code only. The engine is not bundled: the skill runs the `agentvfx` npm package.
  `web-bindings/` beside them was written here and has no receipt rows: it feeds an exported effect the pointer
  position, a section's scroll progress and the section in view.
- **`skills/readme-studio/compositions/`:** written here, no receipt rows. Five cover compositions (poster, object,
  spec, procedural, animated) that read their palette from a world file and outline their type from the bundled
  Archivo and Pretendard files.
- **`skills/video/`:** written here for Claude Code alone, so it has no receipt rows and no folders under `variants/`.
  One `SKILL.md` that sends a video request to one of the skills beside it.
- **`skills/video-review/`:** written here for Claude Code alone, so it has no receipt rows and no folders under
  `variants/`; the app bundle leaves it out. `scripts/review.mjs` runs `check`, `sheets`, `listen`, `pair` and `study`
  on a video that already exists and writes a new review folder; it never changes the input. Its `lib/` holds its own
  copies of the film engine's PNG writer and flash detector, so it loads alone. `NOTICE` credits the methods it
  re-expresses. `skills/lit-typographic-motion/NOTICE-methods` does the same for the film checks added after the move.

The parts of the moved lit-typographic-motion text that describe LitClaude-only pieces are listed in the README under
[Running the film skill outside LitClaude](skills.md#video-covers).

### `sheets`

`sheets` was written here, not moved, so it has no `receipts/sheets.sha256`. Its six harness editions,
`variants/<product>/lit-xlsx/`, were copied from this plugin with `lib/` moved inside the skill folder, and each has
its own receipt, `receipts/variants-<product>-lit-xlsx.sha256`. Everything the plugin needs sits inside it:
- **`lib/sheets-runtime.mjs`, `lib/sheets-runtime-lock/requirements.lock` and `lib/sheets_bootstrap.py`:** its own
  first-use installer for openpyxl, XlsxWriter, defusedxml, lxml and Pillow. The cache is
  `${XDG_CACHE_HOME:-~/.cache}/litfamily/sheets-runtime` (or `$LIT_XLSX_RUNTIME`), keyed by the lock, the platform and
  the Python minor version. It never shares a venv with the `decks`/`documents` office runtime, so a change to one lock
  does not rebuild the other.
- **`skills/lit-xlsx/scripts/`:** the build kit, the one template generator, and the recalc, audit and render scripts.
  Recalc and render start LibreOffice with `-env:UserInstallation` pointing at a new folder under the temp directory and
  delete it afterwards; the person's own LibreOffice profile is never opened.
- **`skills/lit-xlsx/NOTICE`:** credits the Apache-2.0 skills whose techniques lit-xlsx rewrote in its own words.

`test/sheets.test.mjs` checks the listings, builds every template, recalculates a workbook with a planted `#REF!`,
renders one PNG per visible sheet and compares the shared LibreOffice profile before and after. The Python tests skip
when the runtime, LibreOffice or Poppler is missing; `node plugins/sheets/lib/sheets-runtime.mjs ensure` installs the
runtime.

### `3dscenes`

`3dscenes` was written here, not moved, so it has no `receipts/3dscenes.sha256`. It holds seven skills (`3d-director`,
`3d-build`, `3d-lookdev`, `3d-assets`, `3d-web`, `3d-review`, `3d-plant`) on one shared runtime:
- **`lib/scene-run.mjs` and `lib/boot.py`:** the one launcher for Blender jobs. It finds Blender
  (`THREEDSCENES_BLENDER`, the macOS application path, then `PATH`), runs the job headless in a fresh run folder with a
  timeout, and exits 0 (ok), 2 (Blender missing or bad usage), 3 (job error), 4 (timeout) or 5 (checks rejected).
- **`lib/receipt.mjs`:** `receipt.json` (schema `3dscenes.receipt.v1`) keeps the run, each check, the reference match
  and the user's approval apart, and `manifest.json` hashes every file handed from one engine to another.
- **`lib/checks/`:** frame, exposure, tiling, layer, depth-of-field, scale, layout, contact, camera, light, critique
  and fix-ledger checks in Node. They read frames through ffmpeg and scenes as JSON reports, so they run without
  Blender.
- **`lib/web/`:** the headless-browser capture and performance harness for three.js pages.
- **`lib/cad/cad.mjs`:** the exact-geometry kernel for `3d-plant`: `ensureCad()` fetches Python 3.12 and build123d
  (pinned, on OpenCascade) with `uv` into `${XDG_CACHE_HOME:-~/.cache}/3dscenes/cad` under a lock and a staged rename,
  and `runCad()` runs a Python job with it under the same exit codes. Nothing of the kernel is in the repository.
- **`skills/3d-plant/`:** `scripts/` read a drawing into `plant.json` (`from-svg.mjs` for a lit-schematic SVG,
  `overlay.mjs` to confirm a picture read by eye), size it from standards (`size.mjs`, `data/standards.mjs`), lay out and
  route it (`layout.mjs`, `route.mjs`), diff the model against the drawing (`check-plant.mjs`), write the deliverables
  (`export.mjs`: STEP AP242, STL, glTF, an engineer's README), render them (`render.mjs`) and project the parts as line
  outlines for the P&ID (`outlines.mjs`). `parts/` holds the exact process and lab parts, `examples/` ten worked drawings.
  No native `.prt` is written.
- **`ATTRIBUTION.md`:** credits the permissively licensed projects whose methods the plugin re-expressed.

Caches live in `${XDG_CACHE_HOME:-~/.cache}/3dscenes/`. The `test/3dscenes-*.test.mjs` files check the listings and
every script; tests that need Blender, a GPU, a browser or the CAD kernel skip with a printed reason when it is missing
(`THREEDSCENES_REAL=1` installs the kernel for them). The app bundle leaves the seven skills out.

## Rules for this repository

These rules keep every copy provable against its source, and keep users on the newest copy.

- **Byte-for-byte skills.** A moved skill is copied byte for byte. Its receipt must match, and `npm test` checks that.
  The one exception is a line that runs a product command the product later removed; it is listed under
  [Edited after the move](edited-files.md#edited-after-the-move) and its receipt row carries `edited-from:<sha256>`.
- **Byte-for-byte editions first.** A harness edition under `variants/` first goes in byte for byte from the product
  commit that last shipped it, with a receipt row per file, committed together with its receipt. Changes that make it
  run on its own come in later, separate commits and are listed in that product's `CHANGES.md`.
- **Stub lines move together.** When a product stub's install lines change, the pick-one table and the per-harness
  notes change in the same commit, and so does `test/stub-install-lines.json`, which `npm test` checks them against.
- **Every content change bumps the version.** Every content change to a family plugin bumps `version` in its
  `plugins/<family>/.claude-plugin/plugin.json`. `claude plugin update` installs a new copy only when that version
  changes, so an unbumped change never reaches anyone who already has the plugin. If the family's marketplace entry ever
  carries a `version`, it changes with it.
- **One release per family move.** A family moves in one release of its product, together with the product's stub.
- **No product needed.** Each family plugin works without any LitFamily product installed.

## Check

`npm test` guards what these pages promise, so run it with the plugin validators after any change.

<details>
<summary>What <code>npm test</code> checks, and the validator lines</summary>

| `npm test` checks | Against |
| --- | --- |
| One pick-one row for every skill a family plugin ships | The marketplace |
| The per-harness lines, word for word | `test/stub-install-lines.json`, the lines each stub gives |
| Every folder those lines name, for every skill | This repository |
| Every receipt, including `edited-from:` rows | The copied bytes |
| lit-xlsx templates, recalculation of a planted `#REF!`, one PNG per sheet, the throwaway LibreOffice profile | The sheets plugin (skipped without its runtime, LibreOffice or Poppler) |

Run from the repository root:

```bash
npm test
claude plugin validate .
claude plugin validate plugins/decks
claude plugin validate plugins/documents
claude plugin validate plugins/figures
claude plugin validate plugins/design
claude plugin validate plugins/video-covers
claude plugin validate plugins/sheets
claude plugin validate plugins/3dscenes
claude plugin validate plugins/wjgoarxiv-skills-code
```

</details>
