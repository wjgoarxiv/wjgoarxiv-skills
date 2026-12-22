# Matching a reference

## Classify the reference first

| Kind | Tells | Match |
| --- | --- | --- |
| Photo | Lens traits, real noise, imperfect light | Light, colour and camera can match closely |
| Retouched photo | Clean gradients, no dust, perfect edges | Match the intent; exact values are out of reach |
| CG render | Perfect geometry, uniform materials | Easy to match; ask whether the user wants it more real than the reference |
| Staged or composite | Light that disagrees between parts | Pick one part to match and say so |

## Order

Camera first (lens, height, angle: match the perspective lines), then silhouette and layout, then materials and light,
then post. Matching detail before the camera wastes every later pass.

## Numbers, not impressions

Pick 3-6 patches in matching places on both images, flat areas away from edges, text and highlights, one of them
neutral (a grey wall, a white card). Then:

```text
node P/skills/3d-review/scripts/patches.mjs --ref ref.jpg --render final.png --patches patches.json --anchor wall --sheet patches.png
```

It samples in linear light, scales the render so the anchor patch matches, and prints `patches:` lines with each
patch's ratio per channel. A ratio of 1.0 matches; 1.2 on red only means the render runs warm there. Correct in the
place the gap belongs (light colour, material albedo, grade), then compare again. At most three compare passes, each
ending in a short ranked gap list; after three, report the remaining gaps rather than chasing them.

## Size

Take size from one known dimension in the reference (a door is about 2.0 m, a standard mug 9.5 cm tall) and check it
against a second. When nothing in the reference has a known size, keep proportions only and mark the brief object
`needs_scale`.
