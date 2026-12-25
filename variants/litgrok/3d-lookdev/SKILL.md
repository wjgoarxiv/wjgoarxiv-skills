---
name: 3d-lookdev
description: Makes a 3D scene that already exists look photographed and renders it - camera and lens by shot type, focus and depth of field checked against subject size, lights with real size and colour temperature, exposure judged by numbers, materials without flat values, ray budgets by material class, a fixed post chain (bloom, vignette, soften, grain last), a draft-to-final render ladder with a time estimate, camera moves checked over every frame, and stills or clips encoded and verified. Use when there is a .blend or a built scene and someone asks to render it, light it, choose a lens or f-stop, fix a material that looks wrong, or add depth of field, grain, an orbit, a dolly or another camera move, or says 실사 렌더, 조명, 심도, 포커스, 그레인, 렌더해줘. Not for a picture of something not built yet (3d-director), building geometry (3d-build), fetching assets (3d-assets), three.js pages (3d-web), or films and reels cut from many shots (lit-typographic-motion).
user-invocable: true
argument-hint: <the .blend and the look you want>
---

# 3d-lookdev

Turns a built scene into a picture that reads as photographed, then renders it and proves the render. Every decision a
photographer would make (lens, focus, light, exposure, grain) is set on purpose, measured after the render, and
written into the receipt. A render is done when its checks pass and the user has seen it.

`P` below is the folder that holds this `SKILL.md`. Blender jobs go through
`node P/lib/scene-run.mjs run <job> --in <scene_vN.blend> --out <file or folder>`. Each file a job makes lands in its own
run folder, and its path is printed on a `wrote:` line; use that path below. Node checks are plain `node` calls.

## In Grok Build

This is the Grok Build edition.
`grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/3d-lookdev" --trust` installs this folder
alone through its one-skill manifest, `.grok-plugin/plugin.json`. It ships no hook or rule: its description is the
route, and `/3d-lookdev` calls it directly.

Everything it needs is in this folder, and no other skill has to be installed. When the text names one of the other 3D
skills (`3d-director`, `3d-build`, `3d-assets`, `3d-web`, `3d-review`), use that skill if it is installed; otherwise
read `P/skills/<its id>/GUIDE.md` and follow it, and its commands run from here too. `3d-plant` is not included: name
it to the user when a drawing has to become a plant model.

If you cannot look at images here, say so and follow `P/skills/3d-review/references/blind.md`: the numbers are still
checked, and what needs eyes is handed to the user as unverified.

## The loop

1. **Read the brief and the scene.** With no scene yet, load 3d-director (when installed) instead of building one here. `brief.json` gives the shot type, key (high, normal, low), output size and the
   must-see objects. Run 3d-build's `inspect_scene.py` for `scene_report.json` (camera, lights, world).
2. **Camera.** Set lens, focus object and f-stop for the shot type (`skills/3d-lookdev/references/camera.md`), then
   `node P/lib/checks/camera.mjs --brief brief.json --report scene_report.json` and
   `node P/lib/checks/dof.mjs --brief brief.json --report scene_report.json`.
3. **Light.** Environment first, then one light at a time (`skills/3d-lookdev/references/light.md`). Check with
   `node P/lib/checks/lights.mjs --report scene_report.json --brief brief.json`. Polished metal in the frame (a
   tumbler, a kettle, pipework) needs something to reflect: fetch a softbox studio HDRI with 3d-assets and run
   `skills/3d-lookdev/scripts/studio_env.py` (`skills/3d-lookdev/references/light.md`). A scene that shows the ground and the distance gets a backdrop and
   `skills/3d-lookdev/scripts/atmosphere.py` (`skills/3d-lookdev/references/organic.md`).
4. **Materials.** Run 3d-build's `material_audit.py --args '{"heroes":[...]}'` and fix what fails
   (`skills/3d-lookdev/references/materials.md`). Wood, fabric, rugs, leather and stone come from scanned textures (3d-assets), not from
   procedural noise. Nature scenes: `skills/3d-lookdev/references/organic.md`.
5. **Post config.** Write `post.json` (`skills/3d-lookdev/references/post.md`), run `node P/skills/3d-lookdev/scripts/post.mjs check post.json`,
   then `post.py --args '{"config": <post.json>}'` into a new scene version.
6. **Draft.** `render.py --tier draft --args '{"still":"draft.png"}'` renders at half size with draft samples and the
   ray budget for the scene's materials (`budget.py`: glass, volumes and alpha cards get more bounces). Then
   `node P/lib/checks/frame.mjs draft.png`, `node P/lib/checks/exposure.mjs draft.png --key <key>` and
   `node P/lib/checks/fireflies.mjs draft.png`. Show the draft to the user before the final.
7. **Moves.** `move.py --args '{"move":"push","target":["<object>"]}'` or `'{"move":"orbit"}'` keys a planned move into a
   new scene version (`skills/3d-lookdev/references/camera.md`, "Moves"); key any other move yourself. For every move, `path_check.py --args '{"brief":"brief.json"}'` samples the evaluated camera
   across the whole range and fails cut, clipped or lost must-see objects and a camera inside a mesh; loops add
   `"loop": true`, walks `"near": [0.6, 0.25]` (something right in front of the lens). Tile its `path_frames/` with `skills/3d-lookdev/scripts/sheet.mjs --dir` and show the sheet.
8. **Final.** For a still, `render.py --tier final --args '{"still":"final.png"}'`. For a sequence, first
   `--args '{"sequence":"frames","estimate_only":true}'`: it prints `estimate: <s>/frame x <n> frames`. Tell the user
   the estimate and go on when it fits; the full run resumes from the frames already on disk.
   **Several objects in one style** (props for slides, a set of icons, parts of one machine): build them all at the same
   place and render them in one run, `--args '{"objects":["Cup","Bowl"],"hide":["Floor"],"transparent":true}'`. Each gets
   its own PNG under the same camera, light, seed and exposure, on a clear ground. An object of another size gets its own
   camera only when the set need not show the sizes. With `"estimate_only":true` the time counts the objects too.
9. **Post and encode.** `post.mjs apply --in final.png --out final_post.png --config post.json` (grain last; add `--alpha` for a picture
   on a clear ground, or its transparency is lost), and for a
   film `skills/3d-lookdev/scripts/encode.mjs --frames frames/frame_%04d.png --start 1 --end N --fps 24 --out film.mp4`, which refuses a
   sequence with a missing, black or flickering frame and confirms the video with ffprobe.
10. **Hand over** the image or film, the receipt lines and the contact sheet. 3d-review (when installed) judges it
    against the brief without changing the scene.

One GPU render runs at a time: `render.py` waits on a lock, so two renders never fight over the card.

## Taste goals

For a request like "warmer", "more like dusk" or "moodier", do not guess once. Write up to four variant jobs, each
declaring the state it may change (`"params": ["objects/Key/data", "world/strength"]`), and run
`node P/skills/3d-lookdev/scripts/variants.mjs --scene scene_vN.blend --variants variants.json --round 1 --out work/variants-r1`.
All variants render with the same camera, seed, size and exposure onto `variants.png`; a variant that changes anything
outside its params is refused. Show the sheet, take the user's pick (or none), and stop after three rounds.

## What the checks print

Each check prints lines starting with its name (`camera:`, `lights:`, `materials:`, `budget:`, `estimate:`, `objects:`, `render:`,
`move:`, `path:`, `post:`, `encode:`, `variants:`, `exposure:`, `fireflies:`, `frame:`, `studio_env:`, `atmosphere:`). Quote the failing lines in the reply
with what you changed. A check that could not run is reported as not run, never as passed.

## Siblings

3d-build makes and edits the geometry. 3d-assets brings HDRIs, textures and models. 3d-review judges a finished
version against the brief. 3d-web renders the same scene in a browser. Each is used only when installed.
