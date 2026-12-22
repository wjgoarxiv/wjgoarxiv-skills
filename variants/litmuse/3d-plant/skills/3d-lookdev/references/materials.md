# Materials that do not look CG

`3d-build/scripts/material_audit.py` checks the hero objects; fix what it fails before any final render.

## Values

- **Roughness varies.** No real surface has one roughness value. Drive it with a texture, a noise mixed at low
  contrast, or a wear mask. A constant roughness on a hero fails the audit.
- **Metallic is 0 or 1.** Values between are only valid through a mask (paint chipped off metal). A flat 0.5 fails.
- **Albedo stays in range.** Base colours sit between about 0.02 (charcoal, black rubber) and 0.9 (fresh snow) in
  linear values. Pure black and pure white do not exist in nature and break the light balance.
- **Data maps are Non-Color.** Roughness, metallic, normal and height images read as sRGB are bent by a gamma curve.
- **Edges are bevelled.** See the bevel card in 3d-build.
- **Patterns follow the part.** Wood grain runs along a leg or a board, never around it; brushed metal follows the
  direction it was brushed. Map each part with its own coordinates turned to its long axis, and look at a close
  render of the thinnest part, where wrong grain shows as rings or zebra bands.

## Scanned first, procedural second

Wood, fabric, rugs, leather, stone, concrete, soil and plaster come from scanned texture sets (3d-assets, Poly Haven and
ambientCG, CC0), not from a noise ramp. A procedural grain is the first thing that gives a render away: stripes without knots,
growth rings or pores, with a uniform tint. Use procedural only for what has no scan (a paint, a coating), or as a blend that
breaks the repeat of a scan.

- **Wood.** `fetch.mjs search --source polyhaven --type texture --q "walnut veneer"`, look at the thumbnails, fetch
  Diffuse, Rough and nor_gl at 2k. Read the mean colour first: most veneers are pale tan, and under a bright key they go
  pink. For a dark furniture look pick a dark scan (`dark_wood`, `wood_table_001`) rather than darkening a pale one.
  `use_asset.py` with `"targets": [...]` and `"grain": "long"` runs the grain along each part's long side, one material per
  axis (a desk top along X, its legs along Z); `"scale_m"` is the real size of one repeat (0.8-1.5 m for veneer). Look at a
  close render of the thinnest part.
- **Fabric and rugs.** The weave and the pattern are one scan (`fabric_pattern_*`, `dirty_carpet`, ambientCG `Fabric*`,
  `Carpet*`). Put it on a thin box or plane at the rug's real size; set `scale_m` to one pattern repeat (a rug motif
  0.3-1 m, a woven weave 2-10 cm) and `"grain": "long"` so stripes run along the rug. Keep the rug's edge: a 5-10 mm
  thick box with a bevel, never a bare plane.
- **Stone, concrete, soil.** Same path, with `"relief"` from the height map when the camera is within a few metres
  (3d-assets, "Ground, walls and other big surfaces").

## Wear follows a cause

Add wear only where something caused it, and only at a size the camera resolves:

- Scratches and scuffs on edges and handles, where hands and objects touch.
- Fingerprints and smudges on glossy surfaces near where they are held, on roughness only (not colour).
- Dust on surfaces that face up and are not touched; less under overhangs.
- Water marks, rust and stains below where water runs or pools.

Wear smaller than a few pixels at the final size is noise: leave it out or move it to a roughness map.

## Glass, liquids and skin

- Glass: transmission 1, roughness near 0, IOR 1.45-1.52; thickness from real geometry (a glass has inner walls).
- Liquids in glass: the liquid volume slightly overlaps the inner glass wall, IOR 1.33 for water.
- Skin, wax, marble, leaves: subsurface weight with a radius in metres scaled to the object.

`3d-lookdev/scripts/budget.py` raises bounces for glass and volumes; without them they render black.

## Industrial and lab materials

`scripts/industrial.py` is a Blender module of recipes for plant, skid and bench work. Every recipe is procedural (no image
file, so nothing is fetched or shipped and no tile repeats), rounds the edges with a Bevel node, drives roughness with a
texture and follows the part: pass `axis` (0, 1 or 2, the part's long local axis) and brushing, extrusion streaks, seams and
weld bands run along it. A job does `import industrial; mat = industrial.make("<recipe>", axis=2, ...)`; the launcher
puts the folder on `sys.path`. `scripts/material_swatches.py` renders every recipe on a pipe-sized cylinder under a studio
HDRI: run it after changing a recipe, and when a swatch reads as CG, fix it there before judging a plant.

| Recipe | What it is made of | Options |
| --- | --- | --- |
| `stainless-brushed` | satin machined stainless: fine grain along `axis`, roughness 0.26-0.36, the edge catching light | `weld`, `tone` |
| `stainless-pickled` | pickled and passivated pipe: matte frosted grey, roughness about 0.5, mottled | `weld` (heat tint at both ends) |
| `steel-painted` | paint over steel, chipped on edges (bevel mask), a few chips low down, dust on up-facing faces, grime in crevices | `color`, `wear` 0 to 1, `gloss` |
| `galvanised` | hot-dip zinc: spangle cells of slightly different reflectance, duller patches | |
| `aluminium-clad` | insulation cladding: embossed sheet, a lap along the top, ring seams every `ring_pitch` m with a row of pop rivets | `ring_pitch`, `rivets` |
| `hdpe` | natural rotomoulded polyethylene: waxy, slightly translucent, orange-peel skin, weathering streaks; the stored liquid shows as a soft darker, yellower zone below `level` | `level`, `color` |
| `pvc` | PVC-U grey (RAL 7011 type): satin, extrusion streaks along the run, a film of dust | `color` |
| `glass` | borosilicate: IOR 1.47, clear with a hair of roughness; with `level` the lower part is filled with liquid (volume absorption, a meniscus line); `thin=True` for a solid blank standing in for a hollow tube or window | `level`, `liquid`, `density`, `thin` |
| `ptfe` | dense white, waxy and slightly translucent, fine turning rings | |
| `rubber` | EPDM or braided hose: near black, satin, a diagonal braid under the cover, a moulded seam line | `braid` |
| `brass` | brushed brass | |
| `plate-steel` | stamped stainless name plate, fine grain along its length | |
| `engraving-black` | black enamel filling engraved letters, matte | |

Also in the module: `band_paint(color)` (a colour-code band), `floor_epoxy(...)` (sealed concrete or epoxy from scanned maps,
tiled by position, with spill patches), `wall_paint()`, `wall_scan(...)` (concrete or render from scanned maps by world
position, unbroken over a wall built from several pieces), `paint_plain(color)`, `grating(...)` (galvanised bar grating as real
geometry), and `pick(material, element, kind)`, which maps the manifest material word of a 3d-plant export to a recipe.

### Rules for plant surfaces

- **Weld heat tint.** Stainless pipe keeps a band of straw, gold, purple and blue where a weld heated it, widest next to the
  weld and fading out over a few centimetres; a pickled run has none. The band is a shader mask read from the object's
  custom property `weld_w` (its width as a fraction of the part's length), so one material serves every pipe length. Set
  it per object: `obj["weld_w"] = 0.014 / length_m`.
- **Edge wear is a mask, never a texture.** Paint wears at the convex edges and corners a hand or a trolley touches; the
  bevel mask gives the edge a width you can resolve at the macro distance. A wear amount of 0.5 for coloured equipment and
  0.9 for a skid frame is a working skid; 0 is a showroom.
- **Liquid levels** are seen through glass and through natural HDPE as a darker, yellower zone with a crisp line (glass) or a
  soft one (HDPE). Give the level as a fraction of the part's height as it stands
  in the scene; the recipe finds the way up itself, so a part turned on import or a tank on its side is still filled from below.
- **Metal reflects its surroundings.** (For product shots use `studio_env.py`, `references/light.md`.) A bright, clean metal part in a plain grey world reads as plastic. Light it with a
  softbox: broad rectangular highlights along the pipe, not a pin. Either use a studio HDRI for glossy rays only (a Light
  Path "Is Glossy Ray" mix on the world, which `3d-plant/render/plant_scene.py` does), or area lights of 1.5 m and more.
- **Colour code before clean.** Pipes carry a band by fluid (violet for acids, alkalis and oxidants, green for water, blue for
  air, grey for inert gas, yellow ochre for gas), a flow arrow and the line number, as real text geometry. Text that is
  baked into a texture reads wrong at the first close render: build it as a text object and extrude it a hair.
- **A floor is a surface in use.** Epoxy or sealed concrete with dark glossy spill patches, a bund kerb, a drain with
  galvanised grating and yellow safety lines reads as a plant room; a bare grey plane reads as a render.
