---
name: 3d-build
description: Models and edits geometry headless in Blender - a single object or prop modelled at real size, procedural geometry nodes, sculpt-like detail through modifiers, layout and placement, edits to a .blend the user already has (as versioned copies, never in place), repair of flipped normals, wrong scale, unapplied modifiers and floating or sunken objects, glTF export checked by importing it back, and exact solid parts (gears, brackets, enclosures) through a solid modeller. Use when someone asks for a model without a picture, or to add, move, arrange, clean up, fix or export objects in a .blend, or says 모델링, 블렌더 파일 수정, 배치해줘, glb로 내보내기. Not for a new scene or product that must end as a rendered picture (start with 3d-director), camera, light, materials or renders of a scene that exists (3d-lookdev), a report without fixes (3d-review), ready-made assets (3d-assets), three.js pages (3d-web), models from a P&ID or drawing (3d-plant), or flat diagrams (lit-schematic).
user-invocable: true
argument-hint: <what to model, or a .blend file>
---

# 3d-build

Every change to a scene goes through one launcher, runs headless, and leaves a new versioned file plus a receipt. The
user's own file is never written. A step is done when its numbers say so: the geometry check passes and the measured
sizes match the brief, not when the script ran without an error.

`P` below is the folder that holds this `SKILL.md`. Every command is a plain `node` call.

## In Grok Build

This is the Grok Build edition.
`grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/3d-build" --trust` installs this folder
alone through its one-skill manifest, `.grok-plugin/plugin.json`. It ships no hook or rule: its description is the
route, and `/3d-build` calls it directly.

Everything it needs is in this folder, and no other skill has to be installed. When the text names one of the other 3D
skills (`3d-director`, `3d-lookdev`, `3d-assets`, `3d-web`, `3d-review`), use that skill if it is installed; otherwise
read `P/skills/<its id>/GUIDE.md` and follow it, and its commands run from here too. `3d-plant` is not included: name
it to the user when a drawing has to become a plant model.

If you cannot look at images here, say so and follow `P/skills/3d-review/references/blind.md`: the numbers are still
checked, and what needs eyes is handed to the user as unverified.

## The loop

1. **Brief.** Work from `brief.json` (written by 3d-director when installed; its fields are in
   `skills/3d-director/references/brief.md`). When there is no brief and the user wants a picture of something that does not
   exist yet, load 3d-director first: it writes the brief and brings in 3d-lookdev for the render. For a model alone or an
   edit, stay here and write a short brief first, with a size in metres for each hero
   object and the relations between objects.
2. **Inspect before the first edit.**
   `node P/lib/scene-run.mjs run P/skills/3d-build/scripts/inspect_scene.py --in scene.blend --out work/`
   prints `wrote: work/runs/<run>/scene_report.json`; pass that path wherever a check below says `--report`. The
   report holds units, camera, render size and every object with world bounds, materials and triangle count. Read it
   and `work/probe.json` (Blender version, engine ids, GPU) before writing code. For a new scene use `--in none`.
3. **Edit by chained copies.** Write a job script (`work/jobs/step2.py`) and run
   `node P/lib/scene-run.mjs run work/jobs/step2.py --in work/scene_v1.blend --out work/scene_v2.blend`.
   The launcher refuses `--out` equal to `--in` and never overwrites a file. Fix a failed step by patching the same
   job script and re-running from the last good version, so the scene stays one thing with a history.
4. **Validate after each geometry step.**
   `node P/lib/scene-run.mjs run P/skills/3d-build/scripts/validate.py --in work/scene_v2.blend --out work/ --args '{"watertight":["tumbler"],"previous":"<last validate.json>","changed":["tumbler"]}'`
   Errors (flipped normals, missing images, holes in a declared solid, a cut that changed nothing) must be fixed
   before going on; warnings go into the reply.
5. **Measure against the brief.** Inspect the new version, then run
   `node P/lib/checks/scale.mjs --brief brief.json --report scene_report.json`,
   `node P/lib/checks/layout.mjs ...` and `node P/lib/checks/contact.mjs ...` with the same two files. Props the brief
   never sized (library stumps, rocks, ferns, mugs) are checked against real-world ranges by 3d-review's
   `P/skills/3d-review/scripts/prop_scale.mjs --report scene_report.json`; a `props: fail` line names the object and the scale that would fix it.
6. **Hand over.** The final `.blend` version, the receipts and the check lines go to 3d-lookdev (when installed) for
   camera, light and render, or out as an export (below).

## Writing job scripts

A job is plain Python run inside Blender. It gets a `ctx` object: `ctx.args`, `ctx.run_dir`, `ctx.seed`, `ctx.probe`,
`ctx.check(name, status, evidence)` and `ctx.output(path, kind)`. An exception becomes one `@@3dscenes` line with the
file and line, and the launcher exits 3.

- Use the data and modifier APIs. Viewport operators (`bpy.ops.view3d.*`, sculpt and paint modes) do not run headless.
  `lib/lint-bpy.mjs` warns about them and refuses scripts that start processes or reach the network.
- Blender's API moved between versions. Before using a name you are unsure of, read `skills/3d-build/references/api-drift.md`; when a
  job fails on a name, look it up there and in `probe.json` before changing anything else.
- Model in metres at real size, with scale applied (`geo.apply_modifiers`, or place.py, bakes it).
- Every random input takes an explicit seed, and the seed goes into the check evidence (`seed=7`).

## Detailed modelling

`skills/3d-build/scripts/geo.py` holds the generators. Each has a card in `skills/3d-build/references/cards/` that says what each parameter means and
which facts from the brief set it. Read the card, fill the facts (say which ones you invented), then call it.

| Generator | For | Card |
| --- | --- | --- |
| `geo.build_node_group(name, spec)` | Any geometry-nodes tree from a declarative spec | `skills/3d-build/references/cards/build_node_group.md` |
| `geo.scatter(target, instance, density, seed)` | Pebbles, grass, screws, crowds of small things | `skills/3d-build/references/cards/scatter.md` |
| `geo.bevel(obj, width)` | Edges that catch light like manufactured ones | `skills/3d-build/references/cards/bevel.md` |
| `geo.detail(obj, strength, seed)` | Stone, bark, cast and worn surfaces without brushes | `skills/3d-build/references/cards/detail.md` |

`skills/3d-build/references/procedural.md` covers the rest: how to prove a tree is live, estimating counts first, keeping instances
until they must be real.

## Placing things at real size

After an import or a generated mesh lands, run `skills/3d-build/scripts/place.py` with the brief's size and support:
`--args '{"items":[{"name":"chair","size_m":{"z":0.9},"support":"floor","at":[1.2,0.4],"facing_deg":90}]}'`.
It scales the object to the brief, puts its lowest point on its support, moves the origin to bottom-centre, and prints
one `placed:` line with the gap and any objects it now intersects. Keep the style of neighbours consistent: a low-poly
prop next to a scanned one reads as a mistake. Library models are authored at real size: read it with 3d-assets
`native_size.mjs` and keep it unless a reference says otherwise; shrinking a 1.4 m stump to 0.4 m to fit a guess makes every
neighbour wrong.

## Objects people read as symmetric

Chairs, stools, tables, lamps and bottles are judged by their symmetry first. Build them from one part and its
rotated or mirrored copies (never by hand-placing each leg), and show them along a symmetry axis: a three-legged
stool from straight in front of one leg or exactly between two, a four-legged table square-on or at 45 degrees. An
off-axis three-quarter view makes an exact object look lopsided. Add a top view to the check renders, where uneven
spacing shows at once. Directional patterns follow each part's long axis: wood grain runs along a leg, never around
it, so map each part with its own coordinates turned to that axis.

## Props that read as real

A prop made of a few primitives (a box book, a cone lamp shade, a cylinder mug) reads as a placeholder next to a
scanned chair. Search the libraries first (3d-assets: NVIDIA SimReady holds tools, crates,
appliances, food and vehicle parts; Poly Haven and Objaverse hold books, lamps, mugs, plants).
Model a prop only when no library model fits, and then with the parts that make it real: `skills/3d-build/references/cards/props.md`
lists them for common props. `material_audit.py` flags hero objects with sharp edges and no bevel; fix every such
warning on a visible prop before the render.

## Exact solid parts

Brackets, housings, threads and other parts whose dimensions must be exact are better built by a solid modeller than
by mesh booleans. When Sculta is installed (`THREEDSCENES_SOLID` or `sculta` on `PATH`), write its program and run
`node P/skills/3d-build/scripts/solid.mjs --program part.sculta --out part.glb --parts body,lid`. It runs in strict
mode with a timeout and fails on approximate booleans or missing named parts; then import the GLB for the look. Without
it, say so in one line and model in Blender. Details: `skills/3d-build/references/solid-modeller.md`.

Plant equipment, piping and rigs that come from a drawing (a P&ID, PFD or apparatus figure), and anything that must open
in a CAD program as a STEP file, go to 3d-plant. It owns the exact-solid kernel for that work (build123d on
OpenCascade, fetched on first use by `lib/cad/cad.mjs`) and checks the model against the drawing; do not rebuild such a
plant here from meshes. A part that is on no drawing stays with Sculta or Blender as above.

## Exports

`node P/skills/3d-build/scripts/export.mjs --in work/scene_v3.blend --file out/chair.glb --objects chair` exports with
metres and +Y up set explicitly, then imports the file into an empty scene in a second run and compares extents,
triangle counts, materials and UVs. A 100x size difference means a unit mistake. Report the importer it names.

## Edits to a scene the user has open

This skill works on saved files. If the user is editing the scene live and has unsaved changes, ask them to save
first; changes inside a running Blender session need a live bridge this skill does not ship.

## Siblings

3d-director writes the brief and picks this skill. 3d-assets fetches models and textures and uses place.py. 3d-lookdev
takes the finished version for camera, light and render. 3d-review checks a version without changing it. 3d-web takes
the exported GLB to the web; for a whole scene use `skills/3d-build/scripts/to_web.py`, which lays the GLB out by section and
flags what must be baked (the 3d-web skill walks through the hand-off). Each is used only when installed.
