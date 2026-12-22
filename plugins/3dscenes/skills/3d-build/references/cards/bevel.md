# card: bevel

## What it does

Rounds hard edges so they catch a highlight, the way every real manufactured edge does. A perfectly sharp edge is one
of the strongest tells of a CG render. The width defaults to 1 % of the object's smallest side, limited to edges
sharper than `angle_deg`.

## Parameters

| Parameter | Meaning |
| --- | --- |
| `obj` | The mesh object |
| `width` | Bevel width in metres; leave out for 1 % of the smallest side |
| `segments` | Rounding steps (3 for a soft edge, 1 for a chamfer) |
| `angle_deg` | Only edges sharper than this are bevelled (default 30) |

## Facts to fill from the brief

- The material and how it was made: machined metal has small, crisp radii (0.2 to 1 mm); moulded plastic softer
  ones (1 to 3 mm); furniture and wood 1 to 5 mm.
- The camera distance: a radius smaller than about one pixel at the final size is invisible and only costs geometry.
- Whether the brief asks for a chamfer (one segment) rather than a round.

## Worked call

A 20 cm tall steel tumbler body seen at product distance, rim radius about 0.6 mm:

```python
import geo
geo.bevel(bpy.data.objects["tumbler"], width=0.0006, segments=3)
ctx.check("bevel", "pass", "card: bevel · 0.6 mm, 3 segments")
```
