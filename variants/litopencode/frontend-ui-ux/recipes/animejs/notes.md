Use when: several things must move in order, or a line must draw itself, and CSS would need hand-counted delays.
Not when: one hover or fade is all you need; use a CSS transition. It is about 45 KB compressed.
Reduced motion: skip the timeline and set the end values with `utils.set`.
Without script: the whole route and every stop are drawn; the button stays hidden.
In an existing project: the UMD file sets `anime`; `createTimeline().add(target, params, position)`, `stagger(ms)`, `svg.createDrawable(path)` with `draw: 'from to'` from 0 to 1.
Cancel a running timeline before you start it again. In React, undo animations on unmount (`createScope` and `revert`).
