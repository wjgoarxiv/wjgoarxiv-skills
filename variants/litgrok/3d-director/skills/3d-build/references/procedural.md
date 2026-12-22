# Procedural and modifier modelling, headless

## Build from data, not from clicks

- Geometry nodes: describe the tree as data and build it with `geo.build_node_group`. Set a node's mode or data type
  first, then look up its sockets by name on the live node; names and counts change with the mode.
- Expose what may change later (counts, sizes, seeds) as group inputs, and change them with `geo.set_input`.
- Sculpt-like detail comes from modifiers: a voxel remesh for even topology, then displacement, multires or a bevel.
  Brush strokes need a window and do not run in a background job.

## Prove the tree is live

A tree that ignores its inputs looks finished in one render. After building, measure (instance count, vertex count,
bounds), change one input to a second value, measure again, and put both numbers in the check evidence. If nothing
moved, a link is missing.

## Count before you build

Estimate first: points = surface area x density; faces after a remesh = surface area / voxel size squared. A scatter of
two million instances is fine while they stay instances; realising them is not. `geo.scatter` refuses estimates over its
`max_count`. Realise instances only when a later step needs real geometry (a boolean, an export that cannot carry
instances).

## Seeds

Every random input takes a seed you chose, and the seed goes in the evidence (`seed=7`). The same seed and inputs give
the same counts, which is how a later step proves it changed only what it meant to.

## When a step does nothing

Booleans fail quietly: a cutter that misses, or one with flipped normals, leaves the target as it was. Run validate.py
with `previous` and `changed` after every boolean, remesh or decimate; it fails the step when the volume and the
topology did not move.
