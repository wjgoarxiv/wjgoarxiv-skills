# type-in-scene: words as objects in a scene

Each line is DOM text standing between two drawn layers. A ridge in front hides the foot of the letters, and the light objects that paint the sky also set each word's lit edge and its shadow.

- Light: a lit edge 3 px toward the light, and a shadow that runs away from it, 24 px plus up to 90 px more the lower the light sits, times the light's strength. The low sun throws about 70 px to the right of "Almost gone."; the high moon about 26 px to the left of "Still here."
- Occlusion: the near ridge crest hides about 20 px of the letters' feet, and the words rise 170 px from behind it in 1.2 s (and sink back in the last 0.5 s of their shot). A cloud then crosses the upper edge of the second line.
- The copy stays real text in its zone, so the text checks still read it; the ridge and the cloud are drawn over it.

Use: put `treatment.json` in a run folder and `index.html` in its `stage/`, then render the board.
Change first: the two light objects `sun` and `moon` (position, colour, strength), then `SINK` and the ridge height.
