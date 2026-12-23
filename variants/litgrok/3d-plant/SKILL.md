---
name: 3d-plant
description: Turns an engineering drawing into an exact 3D plant model and CAD files. Reads a P&ID, PFD or lab apparatus drawing (a lit-schematic SVG, or a PNG, PDF, scan or photo of a sketch that the user confirms on an overlay first), sizes every part from piping standards and lists each assumption, builds exact solids, lays out and pipes them by plausibility rules, then proves with a round-trip gate that every line, valve, tag and connection on the drawing is in the model. Delivers STEP AP242 with a product tree named by tag, STL, glTF, an engineer's README and photoreal renders. Use when someone asks to turn a P&ID, PFD, process drawing, apparatus figure or lab rig into 3D, wants a STEP or CAD model of a skid, plant or rig that opens in NX, Creo, SolidWorks or FreeCAD, or says 공정도를 3D로, P&ID를 3D CAD로, STEP으로, 스키드 모델, 장치 3D 모델. Not for drawing the P&ID or figure itself (lit-schematic), free-form scenes, products or interiors (3d-build), or any flow, stress or code-compliance calculation.
user-invocable: true
argument-hint: <the drawing file>
---

# 3d-plant

A drawing says what is in a plant and how it is joined. This skill builds that plant as exact solids, proves the model
says what the drawing says, and writes files an engineer can open in a CAD program. It owns only the part from drawing
to CAD: the pictures, the web viewer and the critique go to 3d-lookdev, 3d-web and 3d-review.

`P` below is the folder that holds this `SKILL.md`. Every command is a plain `node` call. A step is done
when its output says so; a model is delivered only after `check-plant` passes and the STEP has been read back.

## In Grok Build

This is the Grok Build edition.
`grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/3d-plant" --trust` installs this folder
alone through its one-skill manifest, `.grok-plugin/plugin.json`. It ships no hook or rule: its description is the
route, and `/3d-plant` calls it directly.

Everything it needs is in this folder, and no other skill has to be installed. When the text names one of the other 3D
skills (`3d-director`, `3d-build`, `3d-lookdev`, `3d-assets`, `3d-web`, `3d-review`), use that skill if it is
installed; otherwise read `P/skills/<its id>/GUIDE.md` and follow it, and its commands run from here too.

If you cannot look at images here, say so and follow `P/skills/3d-review/references/blind.md`: the numbers are still
checked, and what needs eyes is handed to the user as unverified.

## First run: the CAD kernel

Layout, routing, the gate and the export run on an exact-geometry kernel (build123d on OpenCascade, in its own
Python 3.12). The repository does not carry it: the first of those commands fetches it into `~/.cache/3dscenes/cad`
(`THREEDSCENES_CACHE` or `XDG_CACHE_HOME` move it) with `uv`, under a lock, and later runs reuse it. Tell the user
before starting that this needs `uv` and a network connection once. If the command exits 2 with "uv is needed" or
"install failed", ask the user to install `uv` (https://docs.astral.sh/uv/) and rerun. If the environment forbids the
install, give the user the same two lines to run themselves:

    uv venv --python 3.12 ~/.cache/3dscenes/cad/venv
    VIRTUAL_ENV=~/.cache/3dscenes/cad/venv uv pip install build123d==0.15.0

`lib/cad/cad.mjs` accepts a hand-made environment at that pin. Reading a drawing, sizing and the overlay run without
the kernel. Renders need Blender 5.1 or later (`THREEDSCENES_BLENDER` points at another copy). Say which of these is missing instead of skipping a step.

## The loop

Work in one folder (`work/`) and keep every file: `plant.json`, `sized.json`, `assumptions.md`, `asm/`, `deliver/`.

1. **Read the drawing into `plant.json`.**
   - A lit-schematic SVG: `node P/skills/3d-plant/scripts/from-svg.mjs drawing.svg --out work/plant.json`. It reads only
     the data the drawing carries. Exit 2 names each line end it could not match to a port; fix those in the drawing,
     not in the JSON.
   - Anything else (PNG, JPEG, PDF page, scan, photo of a sketch): read it yourself by the procedure in
     `skills/3d-plant/references/drawing-to-graph.md` and write `plant.json` by hand, marking each doubtful item `confidence: 0.5`.
   - Drawings of another kind (an isometric cutaway of one exchanger, a journal figure with a cutaway panel) go the
     picture way too.
2. **Confirm, for pictures.** `node P/skills/3d-plant/scripts/overlay.mjs work/plant.json drawing.png --out work/overlay.svg`
   draws what you read over the picture, doubtful items dashed red. Show it and wait for the user to confirm or
   correct it before anything is built; a host without image viewing gets the list of line ends as text. For an SVG
   drawing, state the counts you read (equipment, inline items, lines, instruments) in one line instead.
3. **Size.** `node P/skills/3d-plant/scripts/size.mjs work/plant.json --out work/sized.json --assumptions work/assumptions.md`
   fills every dimension the drawing leaves open from the standards tables, and writes each guess with its rule to
   `assumptions.md`. Exit 2 means a size outside the tables (NPS 7, say) or an invalid graph: ask the user which size
   they meant. Every number in the ledger comes from a rule. See `skills/3d-plant/references/sizing-and-standards.md`.
4. **Parts, layout and routing.** `node P/skills/3d-plant/scripts/route.mjs work/sized.json --out work/asm` places the
   equipment, routes every line port to port and builds the exact assembly in one go. Add `--lab` for a bench rig
   (hydrate cell, adsorption rig, gas manifold: `skills/3d-plant/references/apparatus.md`). Run `layout.mjs work/sized.json --out layout.json`
   first only to look at where things stand. It writes `asm/assembly.step`, `assembly.json`, `assembly.glb`,
   `clash.json`, `plan.json` and a copy of the ledger. Exit 5 names the line and the part that blocks it, or the two
   solids that clash; report it and keep the rules as they are. Rules and findings: `skills/3d-plant/references/layout-and-routing.md`.
5. **Gate.** `node P/skills/3d-plant/scripts/check-plant.mjs work/asm --against work/plant.json` rebuilds the graph from
   the model and diffs it with the drawing, then checks clashes, clearance, handwheel height, support spans, line
   numbers and tag plates. One `FAIL <rule> <text>` line per finding, exit 5 when there is one. A `warn` is a span or
   handwheel problem the router itself recorded: list each in the reply (`--strict` makes them fail). Fix the cause
   upstream (the drawing, the graph, the sizes) and rerun from step 3 or 4; the assembly is only ever rebuilt.
6. **Export.** `node P/skills/3d-plant/scripts/export.mjs work/asm --out work/deliver --name <plant>` writes
   `<plant>.step` (AP242, product tree by tag and line number, colours by material), `stl/`, `<plant>.glb`,
   `manifest.json`, `assumptions.md` and the engineer's `README.md`, then reads the STEP back and checks names, order,
   counts, boxes, volumes and colours. Exit 5 means the re-import disagreed and nothing is delivered. A native
   `.prt`, `.sldprt` or Parasolid file cannot be written (closed formats): say so and deliver the STEP. Details:
   `skills/3d-plant/references/cad-delivery.md`.
7. **Look.** `node P/skills/3d-plant/scripts/render.mjs work/deliver --out work/renders --assembly work/asm --gate`
   renders hero, operator-eye and valve-macro stills with industrial materials, tag plates and line stencils taken from
   the graph (`--shots hero,operator,macro`, `--tier draft|final`, `--dry-run` builds the scene and renders nothing).
   It needs Blender and fetches HDRIs, a floor and a wall scan through 3d-assets (`--no-fetch` uses the cache only). The
   room (walls, windows, doors, signs, cupboards, storage boxes; an open yard when the plant is over 8 m tall) and what a view cell holds (water, crystals, bubbles, a
   lamp behind it) are dressing: `plant_report.json` lists them under `dressing`, they are not in the STEP, and the reply
   says so. Show the stills to the user.
8. **Part outlines for the P&ID.** `node P/skills/3d-plant/scripts/outlines.mjs work/asm --plant work/plant.json --out
   work/outlines` projects every vessel, machine, valve and field instrument square on, hidden lines removed, into
   `outlines.json`: the front view (x, z), or the top view (x, y) for the tags after `--top`. `lit-schematic` draws them on the
   lines of the drawing in place of the symbols, in black line work. It needs the kernel, not Blender. Do this when the
   drawing itself is a deliverable and the user wants real shapes on it; when they asked for ISA symbols, leave the sheet as
   it is. Name every part the output lists under `plain`: it is drawn as its silhouette only.

## Hand-offs

| The user wants | Go to |
| --- | --- |
| A different camera, a clip, a camera move, a final at higher quality | `3d-lookdev`, with the scene saved by `render.mjs ... --dry-run --scene work/plant_v1.blend`, then its `move.py`: an orbit for a skid, a push onto one named solid (a view cell's `window#sapphire`) for a rig; its industrial materials are in `skills/3d-lookdev/references/materials.md` |
| A clickable web viewer of the plant | `3d-web` with `deliver/<plant>.glb` (validate it first with `P/skills/3d-web/scripts/gltf.mjs validate`) |
| A check of the renders or the scene | `3d-review` (frame gate, exposure, critique) |
| The drawing changed or redrawn | the `lit-schematic` skill, when installed, then start again at step 1 |
| A part that is on no drawing (a bracket, a housing) | `3d-build` |

## Exit codes

| Code | Meaning in this skill |
| --- | --- |
| 0 | Done and checked |
| 2 | Usage, unreadable or invalid input, a size outside the tables, a line end that matches no port, or the kernel missing |
| 3 | A job (kernel or Blender) failed; the last stderr lines are printed |
| 4 | A job timed out |
| 5 | A check rejected the result: impossible route, clash, a `FAIL` finding, a failed re-import, a render gate |

## What this skill must not claim

- A hydraulic design. Nothing here sizes a pump, a line for flow or pressure drop, a relief valve or an NPSH.
  Equipment dimensions come from the drawing's own words and typical sizes; each one is in the ledger.
- Stress, vibration or code-compliance analysis. Layout and routing rules are plausibility rules for a layout a
  fabricator would recognise (`skills/3d-plant/references/layout-and-routing.md`); the engineer's README says so, and so does your reply.
- An engineering sign-off. An engineer confirms the ledger and the layout.
- A native NX, Creo or SolidWorks file. OpenCascade is the only program that has re-read the STEP here; it was never
  opened in those programs, and the reply says that when it hands the STEP over.
- Real values on the worked examples: flows, pressures, set points and capacities were invented for the examples.
- More than topology from the gate: it proves what is joined to what, in which order, with which tag. It cannot show
  that the plant is right.

## Reporting

Lead with the verdict: gate passed, or the findings that stopped it. Then the files delivered, the number of
assumptions with the three that matter most (a size, a material, a rating), every `warn`, what the model leaves out
(signal lines and shared-display instruments carry no solid), and what was left unrun (renders, the CAD programs).
Describe a render only after looking at it.

## Worked examples

`skills/3d-plant/examples/README.md` lists ten drawings made with lit-schematic and what each exercises; eight are P&IDs or PFDs with a
`plant.json`, two are pictures only.

## Siblings

3d-director routes drawing and CAD requests here. 3d-build takes anything that is on no drawing. 3d-lookdev, 3d-web
and 3d-review take the model after the export. Each is used only when installed.
