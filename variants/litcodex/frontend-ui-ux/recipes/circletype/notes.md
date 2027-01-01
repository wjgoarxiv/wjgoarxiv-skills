# circletype: real text bent round a circle

Use when: a round thing on the page carries lettering: a lid, a seal, a badge, a record label, a stamp.
Not when: there is no circle to follow, the line is long, or the text must wrap. Body text and buttons stay straight.

Settings that matter
- `radius(px)` sets the curve. Take it from the size of the circle it follows and set it again on resize.
- `dir(1)` arches over the top, `dir(-1)` hangs along the bottom and stays upright.
- One element is one line. It does not wrap, so keep it under half the circle or shorten it on a phone.
- It sizes the element's height to the arc, so place the element, not the letters.
- Start after `document.fonts.ready`; it measures every letter.
- `destroy()` puts the plain text back. `refresh()` measures again after a font change.
- `forceWidth` and `forceHeight` help when the box around it measures wrong.

Reduced motion: nothing moves, so no change is needed.
Without script: the lines stand straight inside the circle, in order. Keep them short enough for that.
Screen readers: it labels the element with the whole string and hides the single letters.

In an existing project: create it in an effect on a ref and call `destroy()` on cleanup. Never let the framework rewrite the split element.
