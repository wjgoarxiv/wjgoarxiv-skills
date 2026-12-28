---
name: 3d-assets
description: Finds and fetches 3D models, PBR textures and HDRIs from public APIs (Poly Haven, ambientCG, Smithsonian open access, CC0 kits, NVIDIA SimReady props, Objaverse on Hugging Face with a per-object licence filter, Sketchfab only with the user's own token), checks the format and resolution before downloading, verifies and caches the files, records each licence in assets.json, writes credits.md, and normalises the asset to real size on the floor of the scene. Use when someone asks for an HDRI, a texture, a 3D model or prop from an online library, or says 에셋 가져와, HDRI, 텍스처, 폴리헤이븐, Poly Haven, Hugging Face 3D 모델. Not for modelling new geometry (3d-build), lighting and rendering (3d-lookdev), textures made with an image model, converting or exporting the user's own files (3d-build), or Fab and Quixel, whose terms forbid automation.
user-invocable: true
argument-hint: <the model, texture or HDRI to find>
---

# 3d-assets

Brings ready-made models, textures and HDRIs into a scene from public libraries, with the licence attached. Every
request goes through one client that names this skill in its User-Agent and calls only documented APIs. Nothing is
downloaded before the file list says the wanted format and resolution exist, and nothing lands in a scene without an
`assets.json` row and a regenerated `credits.md`.

`P` below is the folder that holds this `SKILL.md`.

## In Grok Build

This is the Grok Build edition.
`grok plugin install "<path to your wjgoarxiv-skills clone>/variants/litgrok/3d-assets" --trust` installs this folder
alone through its one-skill manifest, `.grok-plugin/plugin.json`. It ships no hook or rule: its description is the
route, and `/3d-assets` calls it directly.

Everything it needs is in this folder, and no other skill has to be installed. When the text names one of the other 3D
skills (`3d-director`, `3d-build`, `3d-lookdev`, `3d-web`, `3d-review`), use that skill if it is installed; otherwise
read `P/skills/<its id>/GUIDE.md` and follow it, and its commands run from here too. `3d-plant` is not included: name
it to the user when a drawing has to become a plant model.

If you cannot look at images here, say so and follow `P/skills/3d-review/references/blind.md`: the numbers are still
checked, and what needs eyes is handed to the user as unverified.

## Pick the source

| Need | Source | Script |
| --- | --- | --- |
| HDRI sky, studio light or a backdrop with a horizon | Poly Haven (CC0) | `fetch.mjs --source polyhaven --type hdri` |
| PBR texture set | Poly Haven or ambientCG (both CC0) | `fetch.mjs --source polyhaven|ambientcg --type texture` |
| Realistic props and furniture | Poly Haven models (CC0) | `fetch.mjs --source polyhaven --type model` |
| Industrial, warehouse, workshop, vehicle, kitchen, food, office and medical props | NVIDIA SimReady (over 3,000 models, all CC-BY 4.0, real size, no login) | `simready.mjs` |
| A wide range of everyday objects | Objaverse on Hugging Face (mostly CC-BY, licence per object) | `objaverse.mjs` |
| A specific Sketchfab model | Sketchfab, only with the user's own `SKETCHFAB_TOKEN` | `sketchfab.mjs` |
| Photos of the real thing, to look at before modelling | Wikimedia Commons (CC0, CC BY, BY-SA, public domain) | `fetch.mjs search --source commons --type photo --q "..." --thumbs work/photos` |
| Museum objects | Smithsonian Open Access (CC0 rows only; search lists file links) | `fetch.mjs search --source smithsonian` |

Kits and stores whose terms forbid automated download (Fab, Quixel Megascans) are never scripted; if the user owns
assets there, they download them and point this skill at the files. `skills/3d-assets/references/sources.md` lists every host, its
licence and what is wired.

## NVIDIA SimReady: use it without hesitating

[nvidia/simready-assets](https://huggingface.co/datasets/nvidia/simready-assets) is open, free for commercial work and
modelled at real size with full PBR materials. When a scene needs a prop of a kind in the table, search it before you
model that prop or drop it from the scene. Do not ask the user for permission first; fetch it, and name NVIDIA in the
reply and in `credits.md` (written for you). That credit is the one thing the licence asks for.

```bash
node P/skills/3d-assets/scripts/simready.mjs search --q "fire extinguisher" --thumbs work/thumbs
node P/skills/3d-assets/scripts/simready.mjs get --id fireProtection_extinguisher_portable_b01 --scene-dir work --role mid
```

- Search matches the asset's name, so use the plain object word (`wrench`, `pallet`, `kettle`, `conveyor`). Letters at the
  end (`_a01`, `_b01`) are variants: look at the thumbnails, then take the lightest one that fits.
- Sizes run from 1 MB to over 500 MB. Each row prints its size, and the role caps apply; `--allow-large` is for a hero.
- The files are USD. `use_asset.py` with `"kind": "model"` imports them with their materials, as one named root. For
  three.js, import into Blender first and export a GLB with 3d-build.
- Physics data in the files is ignored. Nothing here simulates.

## The loop

1. **Licence mode.** Read `licence_mode` from `brief.json` (`noncommercial` by default; `commercial` refuses NC and
   unknown licences before download). ND assets may be placed but never modified.
2. **Search.** `node P/skills/3d-assets/scripts/fetch.mjs search --source polyhaven --type hdri --q "overcast field"`
   (ambientCG takes comma-joined words). Poly Haven rows carry their tags; add `--thumbs work/thumbs` to download each
   candidate's preview, put them on one sheet (`3d-lookdev/scripts/sheet.mjs`) and look before choosing. Pick what the
   words describe, not the first name that matches: a "forest floor" is leaf litter and twigs, not a grassy field.
3. **Get, by role.** `fetch.mjs get --source polyhaven --type hdri --id <id> --scene-dir work --role background`. The
   role sets the resolution (background 1k, mid 2k, hero 4k) and a size cap that only `--allow-large` passes. For
   textures pass only the maps the shader will use (`--maps Diffuse,Rough,nor_gl`). A miss prints `preflight:` with
   what exists and downloads nothing: pick from that list, never guess another resolution.
4. **Check what landed.** Each file prints `md5 ok` (or that the source publishes none) and a `sniff:` line; an HTML
   error page saved as a model is refused and deleted. Zips are listed and refused if any entry leaves the folder.
5. **Bring it in.** `node P/lib/scene-run.mjs run P/skills/3d-assets/scripts/use_asset.py --in scene_vN.blend --out scene_vN+1.blend --args '<json>'`
   lights the world with an HDRI (strength, rotation), imports a model (glTF, GLB or USD), or builds a material from texture maps (colour
   map as sRGB, every other map Non-Color, size in metres per tile).
6. **Real size.** Library models come at their authored size (`native_size.mjs` prints it); other sources come at any scale.
   Run 3d-build's `place.py` with the brief's size, support and position; its `placed:` line must pass. Then
   `node P/skills/3d-review/scripts/prop_scale.mjs --report scene_report.json` (when 3d-review is installed): a prop outside
   its real-world range, or one copy far off its siblings, is a fix before the render.
7. **Credits.** `node P/skills/3d-assets/scripts/licence.mjs lint work --placed <ids>` must pass before handover, and
   `credits.md` goes with the scene. Name every CC-BY author in the reply.

## Pick by what the shot needs

- **Metal products:** a softbox studio HDRI (`studio_small_08`, `studio_small_09`, `photo_studio_01`; search "studio softbox"),
  2k, for reflections only: 3d-lookdev `studio_env.py` brings it in for glossy rays.
- **Outdoor scenes:** an HDRI whose horizon is what stands there (a tree line for a forest, hedges for a field), at 4k when
  the camera sees it. Not a bare sky: it leaves the ground ending in a grey void (`3d-lookdev/references/organic.md`).
- **Wood, fabric, rugs, leather, stone:** a scanned texture set, never a noise ramp. Search with the material and the look
  ("walnut veneer", "fabric carpet rug"), look at the thumbnails, fetch Diffuse, Rough and nor_gl. Check the mean colour of the
  Diffuse map against the look wanted: most veneers are pale. Then `use_asset.py` with `"targets"` and `"grain": "long"` so the
  grain or stripes follow each part (`3d-lookdev/references/materials.md`, "Scanned first").
- **Library models:** they are authored at real size. `node P/skills/3d-assets/scripts/native_size.mjs <model.gltf>` prints it;
  scale to a reference only when the shot needs it, and run 3d-review's `prop_scale.mjs` after placing.

## Ground, walls and other big surfaces

A texture on a flat plane reads as a printed sticker however good the scan is: nothing on it casts a shadow, the
tile repeats, and the bare horizon gives the size away. A surface is finished when it is a shot, not a material. That
holds even when the request names only "one ground plane": the plane is what they asked to set up, the shot is how
they will judge it. Do steps 1-4, keep the scattered layers on their own collection so they can be switched off, and
say in the reply that you added them:

1. **Relief.** Fetch the height map with the colour maps and pass `"relief": {"map": <disp>, "height_m": 0.03-0.08}`
   and `"variation": 0.2` to `use_asset.py`. The surface becomes real geometry, and slow colour noise hides the repeat.
2. **Things on it, at three sizes.** Fetch library models for what lies on such ground (for a forest: a stump or log,
   `rock_moss_set_*`, `fern_02`, `moss_01`, twigs) and scatter each size with its own seed and density through
   3d-build's `scatter` card: a few large, some medium, many small, clumped rather than even
   (`3d-lookdev/references/organic.md`).
3. **Something upright for scale,** and a world that continues: a backdrop HDRI with a horizon, a flat far ground to meet
   it, and a thin haze layer (`3d-lookdev/scripts/atmosphere.py`, `3d-lookdev/references/organic.md`). A camera tilted down to hide
   the horizon is the fallback, not the answer.
4. **Check it.** `node P/lib/checks/tiling.mjs repeat <render.png>` must pass, and the render must show shadows cast
   inside the surface itself.

## Cache

Metadata is cached for the lifetime the server gives and revalidated with its ETag; files are cached once and copied
into the scene. `node P/skills/3d-assets/scripts/cache.mjs where|list|clean --max-mb 2048`. A repeat fetch prints
`cache: hit`.

## Rules that do not bend

- Never fetch website pages or scrape listings; only the API paths the client allows.
- Never write a token or API key to disk, logs or receipts. `SKETCHFAB_TOKEN` and `SI_API_KEY` stay in the
  environment; cached URLs are stored with keys blanked.
- Photos from Commons are for looking only: never a texture, a backdrop or part of the picture.
- Never ship downloaded assets inside this folder.
- Keep the style of fetched assets consistent with the scene: a cartoon prop beside a scanned one reads as a mistake.
  Say so when the only match clashes.

## Siblings

3d-director writes the brief (licence mode, sizes). 3d-build places and validates. 3d-lookdev lights and renders.
3d-review checks the result. Each is used only when installed.
