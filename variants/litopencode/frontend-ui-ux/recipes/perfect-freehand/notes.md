# perfect-freehand recipe

Use when: people draw, sign or mark up with a pointer and the line should look like ink.
Not when: you need saved signatures with legal weight, or only a static hand-drawn line. It gives an outline, not a pad or storage.
Reduced motion: drawing follows the hand. The example stroke appears whole at once.
Without script: the slip, the signature line and the text stay. The field and buttons are hidden.
In an existing project: `import { getStroke } from 'perfect-freehand'`. The one-file page here uses the CommonJS build, so set `window.exports = {}` before it.

Settings, from perfect-freehand 1.2.3:
- `getStroke(points, options)`: points are `[x, y, pressure]`; returns outline points to fill.
- `size` width, `thinning` how much pressure changes width, `smoothing` softens edges, `streamline` steadies the path.
- `simulatePressure` (default true) derives width from speed; turn it off for a real pen.
- `last: true` when the stroke is finished, so the end is drawn in full.
- The typed field is the keyboard way to sign. Keep it.
- `touch-action: none` on the box stops the page scrolling while someone draws.
