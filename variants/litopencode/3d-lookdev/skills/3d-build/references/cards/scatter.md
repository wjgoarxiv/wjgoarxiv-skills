# card: scatter

## What it does

Covers a surface with instances of one object (pebbles on a path, grass on a lawn, screws on a tray) through a
geometry-nodes modifier. Instances stay instances, so a million blades cost little until they are realised. It
estimates the count first and refuses when the estimate is over `max_count`.

## Parameters

| Parameter | Meaning |
| --- | --- |
| `target` | The object whose faces receive points (its evaluated surface, in world space) |
| `instance` | The object copied onto each point; hide it from render yourself |
| `density` | Points per square metre of target surface |
| `seed` | Integer; required. The same seed and density give the same points |
| `scale` | `(min, max)` uniform scale range per instance |
| `max_count` | Refusal threshold for the estimate (default 200 000) |
| `align` | Rotate instances to the face normal (default true) |

## Facts to fill from the brief

- The real size of one instance in metres, so `density` gives believable spacing: spacing is about
  `1 / sqrt(density)` metres.
- How much of the surface should be covered, and whether it reads as sparse or packed.
- Whether a close camera sees individual pieces (then keep scale variation and avoid visible repeats).
- When the brief is silent, choose values and add them to `brief.json` `assumed`.

## Worked call

Pebbles about 3 cm across on a 2 m² path, packed but not overlapping (spacing about 4 cm, so 600 per m²):

```python
import geo
mod, estimate = geo.scatter(bpy.data.objects["path"], bpy.data.objects["pebble"], density=600, seed=7, scale=(0.7, 1.3))
ctx.check("scatter", "pass", f"card: scatter · seed=7 · about {estimate} pebbles")
```
