---
name: 3d-review
description: Checks a 3D scene or render without changing it - a frame gate (black frames, bands, low contrast, framing), numeric audits of size, layout relations, contact, exposure, camera, lights and materials, a written critique with evidence in every row, a fix ledger that must close before a final, reference matching by measured patches, attributing a look problem to its layer, and a blind mode for hosts that cannot show images. Use when someone asks to review, check, critique or QA a 3D render or .blend scene, compare a render with a reference photo, or says 렌더 검수, 3D 리뷰, 레퍼런스랑 비교. Not for making or editing anything (3d-build, 3d-lookdev, 3d-web), checking a web page's layout (frontend-ui-ux), or reviewing a video file (lit-typographic-motion).
user-invocable: true
argument-hint: <the render or .blend to check>
---

# 3d-review

Reads and measures a 3D scene or render; never edits it. Review jobs run without `--out scene_vN.blend`, so the
launcher saves nothing. The result is a critique file and a fix list that 3d-build and 3d-lookdev work through, and a
final may only ship from a version whose critique is all pass.

`P` below is the folder that holds this `SKILL.md`.

## In Grok Build

This is the Grok Build edition.
`grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/3d-review" --trust` installs this folder
alone through its one-skill manifest, `.grok-plugin/plugin.json`. It ships no hook or rule: its description is the
route, and `/3d-review` calls it directly.

Everything it needs is in this folder, and no other skill has to be installed. When the text names one of the other 3D
skills (`3d-director`, `3d-build`, `3d-lookdev`, `3d-assets`, `3d-web`), use that skill if it is installed; otherwise
read `P/skills/<its id>/GUIDE.md` and follow it, and its commands run from here too. `3d-plant` is not included: name
it to the user when a drawing has to become a plant model.

If you cannot look at images here, say so and follow `P/skills/3d-review/references/blind.md`: the numbers are still
checked, and what needs eyes is handed to the user as unverified.

## Gate order

Run the steps in this order and stop at the first one that fails; a later step on a broken frame wastes time.

1. **Frame gate.** `node P/lib/checks/frame.mjs <frame.png>` on every delivered frame: black (camera inside
   something), flat, a band far off the rest. For an interactive page add `--pair` on two captures taken apart in time:
   a page that does not change is not running. A written report may name only frames in the capture manifest
   (`frame.mjs --lint report.md --manifest manifest.json`).
2. **Numeric audits.** From `scene_report.json` (3d-build `inspect_scene.py`) and `brief.json`: `scale.mjs`,
   `skills/3d-review/scripts/prop_scale.mjs` (props the brief never sized, against `skills/3d-review/references/prop-sizes.json`),
   `layout.mjs`, `contact.mjs`, `camera.mjs`, `dof.mjs`, `lights.mjs`; `material_audit.py` for heroes;
   `path_check.py` for moves; `exposure.mjs` and `fireflies.mjs` on renders. Keep every printed line: they are the
   critique's evidence.
3. **Views and sheets.** `node P/lib/scene-run.mjs run P/skills/3d-review/scripts/views.py --in scene_vN.blend --out work/review`
   renders the shot camera plus front, three-quarter, side and top views framed on the scene's bounds, at draft
   quality. Then `node P/skills/3d-review/scripts/review_sheet.mjs --out work/review/review.png <views/*.png>` writes
   the sheet full size, mirrored and small.
4. **Critique.** Write `critique_vN.md` for the scene version (`skills/3d-review/references/rubric.md`): seven rows, `pass` or `fix`,
   one line of evidence each, plus the usual misses. Judge from the sheets, the brief and the check lines only; with
   subagents, hand exactly those to a fresh helper. `node P/lib/checks/critique.mjs check critique_vN.md`.
5. **Fix ledger.** Each `fix` row becomes an item in `fixes.json` (`F1`, `F2`, ...) with the row it came from. After
   a revision, render the same view again and mark each item `applied`, `partial` or `open` from the before and after
   images; loop on what is still open. `node P/lib/checks/fixes.mjs gate fixes.json` fails while an item is open or
   partial without a written waiver, and when the before and after renders are identical.
6. **Deliver.** `node P/lib/checks/critique.mjs deliver --receipt <final render receipt.json> --critique critique_vN.md`
   refuses a final whose scene version has an open row or a different critique. Name the critique file in the reply.

## Modes

- **Blind** (the host cannot show images): numbers only, rows that need eyes marked `unverified: blind`.
  `skills/3d-review/references/blind.md`.
- **Reference** (match a photo or render): classify the reference, match the camera first, then compare measured
  patches with `skills/3d-review/scripts/patches.mjs`; three passes at most. `skills/3d-review/references/reference.md`.
- **Layers** (a look problem with an unclear cause): capture albedo, clay, pre-grade, no-post and final, measure with
  `lib/checks/layers.mjs`, fix the problem in the first layer where it appears. `skills/3d-review/references/layers.md`.

## Reporting

Lead with the verdict (ships or does not), then the open fix items with their evidence, then what was checked. A check
that could not run is named as not run. Never describe a render you did not look at.

## Siblings

3d-build and 3d-lookdev make the fixes; 3d-web owns browser captures; 3d-director routes the work. Each is used only
when installed.
