# pixel-handoff: a cut that runs through blocks

A day picture and a night picture, two canvases redrawn from `t`, trade places through `blockCut`: the day coarsens into blocks whose side doubles (1, 2, 4, 8, 16, 32 px), swaps once to the night picture at the peak, and the night sharpens back down to the pixel.

- One value: `p = at(t, 3.4, 1.2, ease.inOutSine)` drives it, so the same frame always gives the same blocks (`stage-lint` prints this under `handoff`). `blockCut` is exactly the day at p = 0 and exactly the night at p = 1; a captured frame outside 3.4 to 4.6 s is just a picture.
- Blocks: the grid starts at the top left and never moves, and only neighbouring sizes of the same picture ever mix, so no frame holds a day block beside a night one.
- Ground: both pictures end in the same paper strip, so the copy never changes background under the cut.

Use: put `treatment.json` in a run folder and `index.html` in its `stage/`, then render the board (`references/stage.md`, Commands). The kit's other hand-offs are `seamSplit` (two halves part) and `orderReveal` (arrival by a luminance map or distance to a box).
Change first: `cell` (the coarsest block, a power of two), then `peak` (where the swap happens) and the window in `at(t, 3.4, 1.2, ...)`.
