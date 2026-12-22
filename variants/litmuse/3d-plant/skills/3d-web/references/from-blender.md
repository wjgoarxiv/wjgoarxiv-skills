# From Blender to the web

What travels in a glTF: meshes, transforms, UVs, Principled BSDF base colour, metallic, roughness, normal maps,
emission, alpha, transmission and cameras. What does not: Cycles lights and world, procedural node effects (noise,
color ramps, map ranges), box projection and object or generated coordinates, modifiers that are not applied,
simulations and particles. Those are rebuilt on the web side or baked into image textures first.

## The hand-off job

`3d-build/scripts/to_web.py` writes one GLB laid out by section, and a `<name>.handoff.json` beside it:

    node P/lib/scene-run.mjs run P/skills/3d-build/scripts/to_web.py --in scene_v8.blend --out work/web \
      --args '{"file": "/abs/work/web/scene.glb",
               "sections": [{"name": "desk_set", "objects": ["desk", "*leg*", "tumbler"], "max_tris": 20000},
                            {"name": "armchair", "objects": ["Object_*"], "max_tris": 6000}],
               "exclude": ["floor", "wall*"], "min_size_m": 0.005}'

It cuts losses cheapest first: excluded objects stay out, downward faces resting on an object's lowest point are cut
(nobody sees them), parts smaller than `min_size_m` are dropped, and only then is a section decimated to its budget.
Decimation never goes below half a section's triangles and fails when a part's bounds move by more than 2 %: a
shredded chair is worse than a heavy one, so raise the budget or simplify that model by hand. Each section becomes one
named node. The check line names every section's triangles before and after.

## Bake what does not travel

Procedural colour (noise, ramps, box projection, object coordinates) does not survive glTF; exported as it is, a
walnut leg arrives white. The hand-off bakes it by default: each flagged material's colour is baked in Cycles into an
image on the object's UVs (a smart projection when it has none), and the object gets a plain material that uses it,
roughness and metallic kept as values (`baked colour of N object materials`). With `"bake": false` it only reports
`bake needed: ...`. When roughness or the normal also carry detail that matters, bake them the same way by hand. Look
at the GLB before the page: a part that arrives white or black did not bake.

## Prove it

1. `node P/skills/3d-web/scripts/gltf.mjs sections work/web/scene.glb work/web/scene.handoff.json`: every
   section is a node in the file and holds its objects (`handoff: pass`). A missing section fails.
2. `gltf.mjs validate` and `gltf.mjs optimise` (geometry compression last).
3. Render the Blender still and capture the web page from the same camera (the starter page uses the file's camera)
   under plain light, and put them side by side as `handoff.png` with `3d-lookdev/scripts/sheet.mjs`. Differences
   should be the ones the hand-off line named, and no others.
