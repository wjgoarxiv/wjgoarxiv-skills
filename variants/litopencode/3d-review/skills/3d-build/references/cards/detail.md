# card: detail

## What it does

Adds sculpt-like surface detail without brushes, which do not work headless: a voxel remesh gives even topology,
then a noise displacement pushes the surface in and out. Use it for stone, bark, cast metal, clay and worn surfaces.
The seed moves the noise, so the same seed gives the same surface.

## Parameters

| Parameter | Meaning |
| --- | --- |
| `obj` | The mesh object |
| `strength` | Displacement in metres at full noise; keep it under the feature size |
| `seed` | Integer; required |
| `feature_m` | Size of the bumps in metres (default: an eighth of the smallest side) |
| `voxel_m` | Remesh voxel size in metres (default: the smallest side / 120); smaller is finer and heavier |

## Facts to fill from the brief

- The material's real roughness scale: weathered stone has bumps of centimetres, cast iron of millimetres.
- How close the camera gets: detail finer than a few pixels at the final size will not read; use a normal or bump map
  for it instead.
- The object's size, to keep `voxel_m` from creating millions of faces (estimate faces as surface area divided by
  `voxel_m` squared).

## Worked call

A 40 cm boulder with bumps around 4 cm and 6 mm deep:

```python
import geo
geo.detail(bpy.data.objects["boulder"], strength=0.006, seed=3, feature_m=0.04, voxel_m=0.004)
ctx.check("detail", "pass", "card: detail · seed=3 · 6 mm over 4 cm features")
```
