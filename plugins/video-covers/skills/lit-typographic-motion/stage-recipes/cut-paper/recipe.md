# cut-paper: flat shapes, overlap, and a dissolve that adds to one

Five ridges of coloured paper, each with a hard offset shadow, drift at five speeds. A sun sets behind the far ridge and a moon rises from it; a cloud passes in front of each. The two skies cross-dissolve.

- Dissolve: the day sky is `1 - p` and the night sky is `p`, with `p` eased once (inOutSine, 2.4 s from 3.4 s). The pair adds to 1.00 at every frame (`stage-lint` prints this). Both skies carry `mix-blend-mode: plus-lighter`, so that sum is the picture's real mix; without it two half-opaque skies let the ground show through.
- Overlap: ridge drift is 7, 14, 26, 42 and 68 px/s from back to front (9.7x), and each shadow sits 10 px above its ridge, so every overlap shows which layer is in front.
- Occlusion by order: orb, then cloud, then ridges. The sun sinks behind the far ridge; the cloud crosses the sun and stays behind the ridges.

Use: put `treatment.json` in a run folder and `index.html` in its `stage/`, then render the board.
Change first: the ridge colours in `RIDGES` and the night `shade`, then the dissolve window (`at(t, 3.4, 2.4, ...)`).
