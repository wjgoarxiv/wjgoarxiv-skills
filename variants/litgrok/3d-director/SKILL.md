---
name: 3d-director
description: The front door for 3D work in 3dscenes, and the first skill for any new 3D picture or scene. Use it first whenever someone wants something shown in 3D that does not exist yet - a photoreal render, product shot, interior, wallpaper or ad image made from scratch, an isometric or low-poly scene turned photoreal - because such a job needs a brief, a model and a lit render, and this skill writes the brief with real sizes, picks the engine (Blender, three.js or an exact solid modeller) and loads the working skills in order. Also when the engine is open, or someone says 3D 렌더, 3D 씬 만들어줘, 제품 렌더, 실사 렌더, 블렌더로 만들어줘, 공정도를 3D로, STEP으로. Not for one clear step - a model without a picture or an edit to an existing file (3d-build), light or a render of a scene that exists (3d-lookdev), a check (3d-review), a P&ID to STEP (3d-plant) - nor films (lit-typographic-motion), drawing the flat diagram, P&ID or schematic itself (lit-schematic), or web pages without 3D (frontend-ui-ux).
user-invocable: true
argument-hint: <what to show in 3D>
---

# 3d-director

`P` below is the folder that holds this `SKILL.md`.

This skill makes nothing itself. It writes the scene brief, picks one working skill, says which in one line, and loads
it, handing over the request and the brief. The chosen skill runs its own steps and checks.

## In Grok Build

This is the Grok Build edition.
`grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/3d-director" --trust` installs this
folder alone through its one-skill manifest, `.grok-plugin/plugin.json`. It ships no hook or rule: its description is
the route, and `/3d-director` calls it directly.

Everything it needs is in this folder, and no other skill has to be installed. When the text names one of the other 3D
skills (`3d-build`, `3d-lookdev`, `3d-assets`, `3d-web`, `3d-review`), use that skill if it is installed; otherwise
read `P/skills/<its id>/GUIDE.md` and follow it, and its commands run from here too. `3d-plant` is not included: name
it to the user when a drawing has to become a plant model.

If you cannot look at images here, say so and follow `P/skills/3d-review/references/blind.md`: the numbers are still
checked, and what needs eyes is handed to the user as unverified.

## 1. Pick the engine

Take the first row that fits.

| The request needs | Engine | Why |
| --- | --- | --- |
| A drawing (P&ID, PFD, apparatus figure, lab rig) to build as a plant model, or a STEP or CAD file for NX, Creo, SolidWorks or FreeCAD | `plant` (3d-plant, on the build123d kernel in `lib/cad`), then Blender for the look | The drawing already holds tags, lines and connections; solids are exact and the model is checked against it |
| Exact mechanical parts: holes, fillets, fits, dimensions to the millimetre | `solid` (the external solid modeller, when installed), then Blender or three.js for the look | Booleans and fillets on real solids, not on meshes |
| A photoreal still or a rendered clip: product shot, interior, a photoreal version of an isometric or low-poly scene | `blender` (Cycles) | Offline path tracing, real camera and light, compositing |
| Something to open in a browser: an interactive viewer, a 3D section of a web page, a configurator | `three` | Runs on the reader's GPU; captures and budgets prove it |
| A photoreal still that must also live on the web | `blender` for the still, then the 3d-web hand-off | One source scene, the same cameras on both sides |

When the solid modeller is not installed (`P/skills/3d-build/scripts/solid.mjs` says so), model the part in Blender and say
that dimensions are mesh-accurate, not CAD-accurate.

## 2. Write the brief

Write `brief.json` beside the work before any geometry, light or page exists (`skills/3d-director/references/brief.md`): the goal in the
user's words, the output, the engine, `licence_mode` (`noncommercial` unless the user says the result is commercial),
the shot type, every hero object with a real size in metres or `needs_scale` and the details you saw on photos of the
real thing (`seen`), and for scenes with more than one
object the relations between them (`skills/3d-director/references/relations.md`). Put every value the user did not give into `assumed`,
so the reply can say what you chose. Then check it:

    node P/skills/3d-director/scripts/brief.mjs check work/brief.json

`brief: pass` is required before routing; a `brief: fail` line names what to add. For a Blender still or clip, look at
photos of each real hero first (`skills/3d-director/references/brief.md`, "Look at the real thing"): a hero modelled from memory comes out
as the simplified idea of the thing. The `final:` lines it prints are what the finished picture must show.

## 3. Route

Say the route in one line, starting with the arrow, then load the skill:

    → 3d-build: model the tumbler and desk at real size from brief.json (Blender)

| Next step | Load |
| --- | --- |
| Model, sculpt, lay out or edit a scene; export or hand off a GLB | `3d-build` |
| A P&ID, PFD, apparatus drawing, scan or sketch to make 3D, or a STEP or CAD model of a skid, plant or rig (no `brief.json` needed: its `plant.json` is the brief) | `3d-plant` |
| Library models, textures or HDRIs are needed first | `3d-assets` |
| Camera, light, materials, post, final still or clip | `3d-lookdev` |
| A three.js page, viewer, browser path-traced still | `3d-web` |
| Check a scene or render that exists; changes nothing | `3d-review` |

Visible props come from the libraries first (3d-assets), and are modelled only when nothing fits, with the parts in
3d-build's props card. Put that in the brief's notes so the working skill follows it. A room of
real-size primitives passes every numeric check and still reads as a placeholder.

A whole job usually runs build → (assets) → lookdev → review for Blender, or build or assets → web → review for the
web. Route to the first step; each skill names the next one when it finishes.

These belong elsewhere; say so in one line and load nothing here:

| The request asks for | Where it goes |
| --- | --- |
| A film, reel, visualizer, music video or README cover, even with 3D in it | `lit-typographic-motion`, when installed |
| Drawing a flat diagram, P&ID, process flow or isometric cutaway schematic of equipment (making an existing drawing 3D goes to `3d-plant`) | `lit-schematic` or `lit-diagram-drawer`, when installed |
| A web page or UI with no 3D scene in it | `frontend-ui-ux`, when installed |
| An image generated from a text prompt | No skill here; say so |

## 4. Report

The reply starts with the route line, then names what the brief assumed. Each working skill reports its own checks.
