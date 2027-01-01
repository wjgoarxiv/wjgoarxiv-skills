# scratchcard-js recipe

Use when: a small reveal is the point, such as a wrapped book, a prize or a quiz answer.
Not when: the hidden text is needed to act, or must stay secret. It is in the page source and read aloud by screen readers.
Reduced motion: nothing moves unless the person scratches. The button lifts the cover at once.
Without script: no cover is made, so the title simply shows.
In an existing project: put the content in the box as HTML and let the library lay a canvas over it. Style that canvas yourself.

Settings, from scratchcard-js 1.5.5:
- `new ScratchCard(element, options)`, then `init()`, which returns a promise. Also `clear()` and `getPercent()`.
- `scratchType`: `SCRATCH_TYPE.LINE`, `CIRCLE`, `SPRAY` or `BRUSH`.
- `imageForwardSrc` is the cover. A data URL works.
- `htmlBackground: ' '` stops it looking for a default background image.
- `percentToFinish` default 50; `callback` runs once past it, checked when the pointer lifts. The default calls `alert`.
- The canvas size is fixed at creation and the pointer maths assume one canvas pixel per CSS pixel.
- Scratching is pointer only, so keep the button.
