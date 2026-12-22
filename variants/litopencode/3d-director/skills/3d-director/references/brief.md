# The scene brief (`brief.json`)

Every 3D job starts from a brief the checks can read. Write it before any geometry, light or page exists, and keep it
beside the scene as `brief.json`. A number in the brief is a promise the review will measure; a number the user never
gave is marked as yours.

## Fields

| Field | Meaning |
| --- | --- |
| `schema` | `3dscenes.brief.v1` |
| `goal` | One sentence in the user's words: what the picture or page is for |
| `output` | `{ "kind": "still" \| "clip" \| "web", "width": 1920, "height": 1080, "seconds": 10, "fps": 24 }` |
| `engine` | `blender`, `three` or `solid` (the external solid modeller, then Blender or three.js for the look) |
| `licence_mode` | `noncommercial` (default) or `commercial`; 3d-assets filters downloads by it |
| `shot` | `{ "type": "product" \| "interior" \| "portrait" \| "street" \| "landscape" \| "macro", "key": "high" \| "normal" \| "low", "miniature": false }` |
| `objects` | The things that matter, each `{ "id", "role": "hero" \| "support" \| "prop", "size_m": { "x", "y", "z", "max" }, "tol", "must_see", "match", "seen", "invented" }` |
| `relations` | Typed statements over object ids, checked by numbers (see `relations.md`) |
| `contacts` | Pairs with an expected contact class: `{ "a", "b", "expect": "touching" \| "apart" \| "intersecting" \| "containing" }` |
| `parts` | For big scenes, the order of building: for example `["room shell", "large furniture", "props"]` |
| `tolerances` | Overrides for `lib/checks/tolerances.json`, only when the user asked for a looser or tighter fit |
| `assumed` | The fields you filled because the request was silent, so the reply can say so |

## Sizes

- Give every hero object a size in metres on at least one axis (`x` width, `y` depth, `z` height, or `max` for the
  largest side). Use real-world sizes: a tumbler is about 0.2 m tall, a desk 0.75 m, a door 2.0 m.
- When the user gives a reference picture without a known dimension, you know proportions only. Set
  `"needs_scale": true` on that object instead of inventing millimetres; the scale check then reports it as degraded.
- `tol` is relative (0.1 is 10 %). Leave it out unless the user cares about a tighter fit.
- `match` lists scene object names when they differ from the id. By default an id matches objects named `id`,
  `id.001` and so on.

## Look at the real thing

Before modelling a hero that exists in the world (a coffee pot, a pen, a radio, a chair type), look at 3-6 photos of it:

    node P/skills/3d-assets/scripts/fetch.mjs search --source commons --type photo --q "moka pot" --thumbs work/photos

Open the photos. Write into the hero's `seen` at least three details that a person who owns one would miss: how parts
join (the hinge bracket that carries the handle), where a shape changes (round collar between two eight-sided bodies),
what the edge or lip does, what is engraved. "Black handle" is the request, not a detail. Correct proportions from the
photos too. The photos are for looking only: never place one in the scene or ship it, and leave brand names out.

- The final picture must show every `seen` detail sharp and lit. Crop each one from the final at full size before
  handing over; a detail lost in blur, black or glare is a fix (focus, f-stop, light), not a style choice.
- A hero that comes from a library as a scanned model needs no photo search: list what its preview shows.
- A thing that does not exist gets `"invented": true` instead.
- When the search is down, use any other freely licensed photos; when there are none, write the details you know and put
  "details from memory" into `assumed`.

## Example

```json
{
  "schema": "3dscenes.brief.v1",
  "goal": "A steel tumbler on a walnut desk, shot like a catalogue product photo",
  "output": { "kind": "still", "width": 2048, "height": 2048 },
  "engine": "blender",
  "licence_mode": "noncommercial",
  "shot": { "type": "product", "key": "normal" },
  "objects": [
    { "id": "tumbler", "role": "hero", "size_m": { "z": 0.2, "x": 0.085 }, "must_see": true,
      "seen": ["rolled steel rim, brighter than the wall", "lid gasket line", "wall tapers in the lower third"] },
    { "id": "desk", "role": "support", "size_m": { "z": 0.75 } }
  ],
  "relations": [{ "rel": "on", "ids": ["tumbler", "desk"] }],
  "contacts": [{ "a": "tumbler", "b": "desk", "expect": "touching" }],
  "assumed": ["desk height", "square format"]
}
```

## What reads it

- `3d-director/scripts/brief.mjs` fails a real hero of a Blender still or clip with fewer than three `seen` details.
- `lib/checks/scale.mjs` compares `size_m` with measured bounds.
- `lib/checks/layout.mjs` scores `relations`; `lib/checks/contact.mjs` classifies `contacts`.
- `lib/checks/dof.mjs` takes the hero's size to warn about a miniature look; `shot.miniature: true` allows it.
- `lib/checks/blind.mjs` turns every number here into one check line on hosts that cannot show images.
