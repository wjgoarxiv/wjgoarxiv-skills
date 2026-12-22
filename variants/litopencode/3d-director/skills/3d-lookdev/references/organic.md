# Organic scenes: plants, ground, nature

Nature reads as fake when it is too regular, too clean or too evenly lit.

- **Variation at three scales.** Big (a slope, a clearing), medium (clumps, a fallen branch), small (single stones,
  leaves). Scatter each scale separately with its own seed (3d-build `scatter` card), dense in some places and empty
  in others; never one uniform density over the whole ground.
- **Ground meets objects.** Grass and debris gather at the base of rocks and walls; dirt darkens where things touch the
  ground. Floating rocks and clean seams between a rock and the ground give the scene away.
- **Leaves let light through.** Leaf materials need some translucency (subsurface or translucent mix), and alpha-cut
  leaf cards raise transparent bounces (budget.py does this when it sees them).
- **Wind.** In a film, vegetation moves a little, never in sync: drive sway with noise offset per instance.
- **Light through foliage.** Dappled light comes from a sun of small angle through real geometry, not a texture on the
  ground. Atmosphere (a thin volume) makes sun shafts visible; keep its density low.
- **Colour.** Real greens vary in hue and value; dry tips, darker shaded undersides. Mix two or three greens by noise.

## Backdrop and distance

A ground that ends in a grey sky reads as a model on a table. Ground scenes need the world to continue:

- **Backdrop from an HDRI with the right horizon.** Pick the sky for what stands at the horizon, not for its blue: for a
  forest floor an HDRI with a tree line (Poly Haven `misty_pines`, `niederwihl_forest`), for a field one with hedges. Look at
  the thumbnails first (`fetch.mjs search --thumbs`). Fetch it at 4k when it is seen directly (about 600 px across a 35 mm
  frame at 4k, 300 at 2k). Lower the camera or tilt it level enough that the horizon sits a quarter to a third down from the
  top of the frame, so the backdrop is in the picture at all.
- **The ground reaches the horizon.** `scripts/atmosphere.py` with `far_ground` lays a flat plane under the near ground with
  the same material and larger tiles; the relief and the scattered props stay on the near patch, where the camera can
  tell. Without it the ground ends in a straight cut.
- **Haze gives depth.** `atmosphere.py` with `haze` adds a thin scattering layer over the ground (`visibility_m` 120 for a
  damp forest, 400 for clear air; 40 for mist). Far trunks and stones go pale and low in contrast with distance, which is
  what the eye reads as depth. Keep the layer a box, never a world-wide volume: that hides the sky and renders as noise.
  Check the draft: if the foreground is veiled too, raise the visibility.
- **Authored size first.** Library models come at real size. Read it with `3d-assets/scripts/native_size.mjs` and scale
  only to meet a reference; then run `3d-review/scripts/prop_scale.mjs`, which flags a stump at 4 m or a fern ten times its
  siblings.
