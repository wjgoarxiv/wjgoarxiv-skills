# atrament: smooth ink from the visitor's own hand

Use when: the visitor must write or draw: a signature, a sketch on a form, a note on a photo.
Not when: a typed name or a tick box is enough, or you need the strokes as vectors to edit later.

Settings that matter
- `new Atrament(canvas, { width, height, color })`. Width and height are canvas pixels: size by device pixel ratio.
- `weight` is the line width in screen pixels. `adaptiveStroke` (on by default) varies it with speed.
- `smoothing` is 0.85 by default; lower follows the hand more closely.
- `mode`: `MODE_DRAW`, `MODE_ERASE`, `MODE_DISABLED`. `MODE_FILL` needs a fill worker.
- Events `dirty` and `clean` tell you whether anything is on the pad. Use them to enable the send button.
- `draw(x, y, prevX, prevY)` draws from code and returns the smoothed point to pass back next.
- It keeps no strokes: read the image with `canvas.toDataURL()`, or set `recordStrokes`.
- Changing the canvas size wipes the ink and the settings. Size it once, or copy and restore on resize.

Reduced motion: nothing moves by itself, so no change is needed.
Without script: the box stays hidden and the text says how to sign at the desk.
Drawing is not possible by keyboard. Always offer another way to do the same thing.

In an existing project: create it in an effect on a canvas ref and call `destroy()` on unmount.
