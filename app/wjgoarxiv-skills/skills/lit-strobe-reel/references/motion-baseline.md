# Motion baseline

What `engine/motion.mjs` measures on films this skill and `lit-typographic-motion` have already made. Read a new film's
numbers against the row of its own kind. They describe how a film moves; they are not a pass mark.

Every row used the defaults: a frame counts as a hold when it changes by less than 0.006 (mean grey change, 0 to 1, on a
160x90 copy), a cut is a change of 0.1 or more, a brightness step is 0.15 or more. Frame rate is 60 in every film.

| Film kind | Film | Frame | Seconds | Hold % | Dead still % | Cuts | Cut gap, median s / spread | Brightness steps a second (most in one second) | Beats with a step |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Strobe reel, poster look, full strobe | hit-hold-cut | 1280x720 | 16.0 | 39 | 12 | 160 | 0.033 / 1.584 | 6.4 (18) | 31 of 40 |
| Strobe reel, poster look, full strobe | lorem-ipsum | 1280x720 | 16.0 | 40 | 10 | 157 | 0.042 / 1.605 | 6.5 (20) | 25 of 40 |
| Strobe reel, poster look, full strobe | kick-snare-hat | 1280x720 | 12.8 | 35 | 1 | 116 | 0.05 / 1.657 | 9.2 (30) | 24 of 32 |
| Strobe reel, poster look, full strobe | rec-play-erase | 1280x720 | 12.4 | 36 | 11 | 103 | 0.05 / 1.556 | 5.1 (16) | 21 of 31 |
| Strobe reel, hand-built brutalist cut | hit-hold-cut (v3) | 1280x720 | 16.0 | 39 | 12 | 168 | 0.033 / 1.625 | 6.4 (18) | - |
| Photoreal one-take, no cuts | two-glasses (take) | 1280x720 | 32.0 | 80 | 0 | 1 | - | 0.0 (0) | 0 of 80 |
| One-take cut as a reel | two-glasses (reel) | 1280x720 | 20.4 | 43 | 3 | 76 | 0.05 / 1.966 | 3.1 (20) | 17 of 51 |
| Scene that makes its own strobe | last-train | 1280x720 | 15.2 | 56 | 1 | 102 | 0.067 / 2.168 | 3.9 (14) | 22 of 38 |
| Scene that makes its own strobe | last-bulb | 1280x720 | 15.2 | 71 | 4 | 70 | 0.05 / 2.272 | 3.4 (14) | 20 of 38 |
| lit-typographic-motion film | motion-stone-no7 | 1920x1080 | 14.0 | 86 | 44 | 0 | - | 0.0 (0) | - |
| lit-typographic-motion film | motion-breathing-rings | 1920x1080 | 16.0 | 90 | 20 | 2 | 3 / 0 | 0.0 (0) | - |
| lit-typographic-motion film | motion-dolsum | 1920x1080 | 15.0 | 100 | 55 | 0 | - | 0.0 (0) | - |
| lit-typographic-motion film | motion-haenyeo-breath | 1920x1080 | 14.0 | 97 | 24 | 0 | - | 0.0 (0) | - |
| lit-typographic-motion film | tides-blur | 1080x1920 | 20.0 | 99 | 47 | 4 | 4.5 / 0.054 | 0.0 (0) | - |

Columns: **Hold** is the share of frames that change less than 0.006 from the frame before. **Dead still** is the share
that change less than a tenth of that (the picture is as good as frozen; grain keeps most strobe reels off it). **Cut
gap spread** is the standard deviation over the mean of the gaps between cuts: 0 is a metronome, above 1 is bursts and
long holds. **Beats with a step** counts the beats of the film's own map that hold at least one brightness step; it
needs `--film`, so it is empty for films without a map here.

## Reading them

- **Poster-look strobe reels** hold about 35 to 40 percent of their frames and cut a median 0.03 to 0.05 s apart, which is
  every second or third frame inside a strobe block. They step in brightness 5 to 9 times a second on average and up to
  30 times in their busiest second (a flip on every other frame). Most beats carry a step: 21 to 31 of 31 to 40.
- **A photoreal one-take** holds 80 percent, has no cut and no step. Cut as a reel, the same shot drops to 43 percent
  hold with 3 steps a second.
- **A scene that makes its own strobe** sits between: 56 to 71 percent hold, 3.4 to 3.9 steps a second, and its quiet
  blocks (`quiet`, `tail`, `clunk` in the train film; `quiet`, `out`, `door` in the bulb film) carry none.
- **Typographic motion films** hold 86 to 100 percent, are dead still for 20 to 55 percent of their frames, and have 0 to 4
  cuts and no brightness step. A 9:16 film measures like a 16:9 one.

## Limits of the measure

- Motion smaller than the frame's mean change disappears: a slow drift of one word on a still page reads as a hold. Dead
  still is the stricter column.
- A cut is a change in the whole picture. A dissolve or a slow push has none, and in a strobe reel every flip counts as a
  cut, so its cut count is a flash count too.
- Beats are 24 frames (0.4 s at 150 bpm). A strobe block flips between beats, so brightness steps land on the beat grid
  only a little more often than chance (31 to 41 percent against 21), in own-cause scenes as in poster reels. Read the
  per-block counts, not the on-beat share, to judge a cause.
- The craft round's evidence holds stills and no rendered film, so it has no row.
