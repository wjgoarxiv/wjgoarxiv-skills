Use when: areas in a map or chart must differ by more than colour.
Not when: there are more than about four classes, or the shapes are too small to show a repeat.
Reduced motion: nothing to do, patterns are still.
Without script: the list names each zone and its rule; the plan and swatches stay hidden.
In an existing project: with D3 call `svg.call(t)`; without it, give `t(...)` an object with `append` and `attr` as here.

- Builders: `textures.lines()`, `.circles()`, `.paths()`. Apply once per SVG, then fill with `t.url()`.
- `size()` sets the repeat; `orientation('vertical', 'horizontal')` gives a grid; `complement()` offsets a second row of dots.
- One pattern id works for every SVG on the same page, so the key uses the same fill.
