Use when: one shape turns into another and seeing what moved helps, with different point counts.
Not when: the shapes match point for point (CSS can animate them), or the change needs no explaining.
Reduced motion: skip the interpolator and set the target path.
Without script: the table compares the three sails; the drawing and buttons stay hidden.
In an existing project: `flubber.interpolate(from, to, { maxSegmentLength })` returns a function of 0 to 1 that gives path data.

- flubber does no timing. Drive it with `requestAnimationFrame` and your own easing.
- `maxSegmentLength` defaults to 10; smaller is smoother and slower. At t = 1 you get the exact target string.
- Start from the path now on screen, so a second press mid-way does not jump.
- `separate`, `combine` and `interpolateAll` handle one shape to many.
