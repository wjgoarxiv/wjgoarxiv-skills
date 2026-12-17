# line-write: a drawn line that writes on

Seven house outlines, thirty windows and a sun are SVG paths drawn with `drawPath`. Every stroke has its own start and its own speed, so the drawing reads as written by a hand and not as one reveal.

- Stagger: the house starts run from 0 to 1.43 s in steps of 0.11 to 0.39 s, the largest 3.5x the smallest (an inOutSine spread with a hand-set jitter; `stage-lint` prints this line).
- Speed: each house takes 0.94 to 1.64 s, 0.55 s plus 0.0026 s per px of height, so tall houses write slowest.
- Windows: 30 of them arrive over 1.6 s on one eased curve, each shifted by a seeded jitter of up to 0.12 s.

Use: put `treatment.json` in a run folder and `index.html` in its `stage/`, then render the board (`references/stage.md`, Commands).
Change first: the `STARTS` array (the rhythm), then the 0.0026 speed per px.
