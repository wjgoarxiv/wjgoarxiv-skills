# vivus: an SVG drawing that draws itself

Use when: the order of lines teaches something: how water or power flows, a route, steps in assembly.
Not when: the picture is decoration, or it is made of filled shapes or text. Only strokes are drawn.

Settings that matter
- `new Vivus(idOrElement, options)` takes an `svg` or a `g`. Give each part that draws alone its own group.
- Every shape needs `fill="none"` and a stroke. Circles, lines and rects are turned into paths.
- `type`: `oneByOne` follows file order; `delayed` (default), `sync` and `scenario` overlap.
- `duration` counts frames, not milliseconds: 120 is about two seconds at 60 frames a second.
- `start`: `manual`, `autostart`, or `inViewport` (the default).
- `play()`, `stop()`, `reset()`, `finish()` and `setFrameProgress(0 to 1)`.
- Put labels in HTML beside the drawing, so they can be read and do not depend on timing.

Reduced motion: call `finish()` so the whole drawing is there at once.
Without script: the SVG shows complete, both parts. The button stays hidden.

In an existing project: create it after the SVG is in the page, and call `stop()` on unmount or `destroy()` to remove the dashes.
