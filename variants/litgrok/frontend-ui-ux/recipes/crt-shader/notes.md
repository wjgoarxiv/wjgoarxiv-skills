# crt-shader recipe

Use when: a pixel picture or game screen should look as it would on a tube, as the subject of the section.
Not when: the canvas holds text people need to read closely, or as a filter over an ordinary page. It blurs and darkens.
Reduced motion: each call renders one still frame. Do not call it in a frame loop.
Without script: the canvas and button stay hidden; the scores are a plain list.
In an existing project: `import { createRuntime, prepareInput } from 'crt-shader'`. Call `runtime.dispose()` when the view goes away.

Settings, from crt-shader 1.1.0:
- `runtime.render({ source, output, width, height, preset, settings })` returns a promise.
- `preset` is `'reference'` (default), `'soft'`, `'clean'` or `'photoSoft'`.
- `settings` overrides numbers such as `spread`, `beam`, `bloom`, `mask`, `exposure`.
- `prepareInput(canvas)` keeps native pixels. Keep the source small; each pixel becomes a tube dot.
- The output is opaque on black and needs WebGL 2. The output canvas takes a 2D context.
- Give the canvas a label and repeat its words in the page.
