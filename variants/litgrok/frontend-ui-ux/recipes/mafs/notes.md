# mafs: a figure the reader can move

Use when: one relation is the point of the page (an angle, a slope, a trade between two numbers) and moving it teaches more than reading it.
Not when: the figure never changes (draw an SVG), or it shows measured data (that is a chart).

Settings that matter
- `constrain` in `useMovablePoint` holds the point on its path and rounds it. Without it the reader can leave the useful range.
- `viewBox` is the part of the plane to show; `height` is in pixels and the width follows the parent.
- `pan={false}` for one figure in a text page, or a swipe on a phone moves the figure and not the page.
- Import `mafs/core.css`, then set `--mafs-bg`, `--mafs-fg` and `--mafs-line-color`: its own colours are white on black.
- The movable point has no name of its own. Give it a role, a label and its value, as `Handle` does, and a focus ring that shows.
- Say the result in words under the figure. The drawing alone tells a screen reader nothing.

Reduced motion: nothing moves until the reader moves it, and a set value is there at once.
Without script: the figure is empty, so the text beside it must hold the rule.
Keyboard: the point takes focus and the arrow keys; also offer a button for the one value that matters.

In an existing project: `npm i mafs@0.21.0`. Look at the install output for a peer warning on a new React version, and test one drag.
