# webgl-fluid recipe

Use when: one framed area should behave like ink or smoke and react to the pointer.
Not when: text would sit on the canvas, the page must be quiet, or the device budget is tight. It draws every frame and has no stop method.
Reduced motion: do not call it. Keep a still drawing; the button adds one drop at once.
Without script: the drawn tray and all the text stay. The button is hidden.
In an existing project: give it its own box with a fixed height, and call it once. It adds listeners to `window` that are never removed.

Settings and limits, from webgl-fluid 0.4.0:
- Call `WebGLFluid(canvas, options)`. It returns nothing.
- `TRIGGER` `'hover'` or `'click'`; `IMMEDIATE` starts with `SPLAT_COUNT` splats; `AUTO` repeats them every `INTERVAL` ms.
- `SPLAT_COLOR` is `{r, g, b}` in 0..1; `COLORFUL: false` keeps it. `TRANSPARENT: true` lets the box show through.
- `DENSITY_DISSIPATION` fades ink, `VELOCITY_DISSIPATION` calms it, `CURL` adds swirl.
- Space on the window adds splats and KeyP pauses, wherever focus is. Check this against the page's own keys.
- Touch on the canvas calls `preventDefault`, so keep it shorter than the screen.
