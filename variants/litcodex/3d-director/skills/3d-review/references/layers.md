# Finding the layer that owns a gap

When a render looks off and the cause is unclear, capture the same framing six ways and see where the problem first
appears. Fix it in that layer; a fix in a later layer only hides it.

| Capture | How | Owns |
| --- | --- | --- |
| Albedo only | Cycles Diffuse Color pass, or every material's base colour into an emission shader | Texture colour, repeats, seams |
| Clay, key light only | One grey material override, all lights but the key hidden | Shape, bevels, contact shadows |
| Clay, key and sky | Same, with the world on | Ambient balance, bounce |
| Before grade | Final materials and light, post chain off (`"off": true` on grade and later passes) | Material response, exposure |
| Without post | Bloom and lens passes off | What post adds |
| Final | Everything on | The delivered look |

Render each as a separate job into its own run folder (never save the override into the scene), then:

```text
node P/lib/checks/layers.mjs albedo.png clay_key.png clay_sky.png pregrade.png nopost.png final.png --sheet layers.png
```

It prints luma percentiles, local contrast on an 8x8 grid, the clipped fraction and a halo profile across strong
edges for each capture, and lays them side by side. Lifted blacks show as a raised 1st percentile; a halo that
appears only in the final points at soften or bloom; flat local contrast in the clay pass points at missing bevels or
shadow detail.

## Z-fighting

Two surfaces in the same place flicker as the camera moves. Render the same frame twice with the camera nudged by a
millimetre and compare (`frame.mjs --pair a.png b.png`): z-fighting shows as noisy speckle differences confined to one
surface, not a smooth shift.
