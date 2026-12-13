# Film grammar

How the approved films of each kind move, as ranges. Every number comes from `references/motion-baseline.md`, measured
with `engine/motion.mjs` at its defaults (hold under 0.006 change, cut 0.1, brightness step 0.15, 60 fps, 1280x720). The
two derived columns, cuts a second and share of beats with a step, are those rows divided by the film's seconds and its
beat count. Measure a new film, set each number against the row of its kind, and read a miss as a question about the
film, not as a failure: the measure describes how a film moves and gates nothing.

| | Poster strobe reel | One-take cut as a reel | Scene with its own strobe |
| --- | --- | --- | --- |
| Films measured | 5: hit-hold-cut, lorem-ipsum, kick-snare-hat, rec-play-erase, hit-hold-cut v3 | 1: two-glasses (reel) | 2: last-train, last-bulb |
| Hold share | 35 to 40 % | 43 % | 56 to 71 % |
| Dead still share | 1 to 12 % | 3 % | 1 to 4 % |
| Cuts a second | 8.3 to 10.5 | 3.7 | 4.6 to 6.7 |
| Cut gap, median | 0.033 to 0.05 s (2 to 3 frames) | 0.05 s | 0.05 to 0.067 s (3 to 4 frames) |
| Cut gap, spread over the mean | 1.56 to 1.66 | 1.97 | 2.17 to 2.27 |
| Brightness steps a second | 5.1 to 9.2 | 3.1 | 3.4 to 3.9 |
| Most steps in one second | 16 to 30 | 20 | 14 |
| Beats with a step | 63 to 78 % (21 of 31 to 31 of 40) | 33 % (17 of 51) | 53 to 58 % (20 of 38, 22 of 38) |

The photoreal one-take the reel is cut from, `two-glasses` (take), holds 80 % of its frames, has one cut and no step: it
is the quiet end of the range.

## Poster strobe reel

The picture is type, marks and short object shots, and the flip itself is the rhythm. Inside a strobe block the frame
changes every second or third frame, which gives a median gap of 2 to 3 frames, 8 to 10 cuts a second over the whole
film, and a hold share of 35 to 40 %. Cuts come in bursts (spread above 1.5),
steps average 5 to 9 a second and peak at 16 to 30 in the busiest second, and two beats in three carry a step.

A film outside the range usually means one of these (these are readings of what a number says, not failures seen in the
approved set, which has none outside its range):

- **Hold well above 40 %, steps under 5 a second.** The strobe blocks are shorter than the held shots around them, so
  the film reads as a slideshow with an occasional flash. Lengthen the strobe blocks or shorten the holds.
- **Median gap above 0.067 s, or spread near 0.** The flips are slower than a strobe or even as a metronome, so it
  reads as a blink, not a burst. Cut in clumps with calm between them.
- **Hold under 35 % and dead still near 0 %.** Nothing is allowed to rest, so the hits stop standing out. Keep a few
  held shots.
- **Fewer than half the beats carrying a step.** Whole blocks sit still on a film whose look is the strobe. Check the
  block list for runs of beats that no strobe block covers.

## One-take cut as a reel

The shot is one photoreal take and the cuts rearrange it, so the picture stays calmer than a poster reel: hold 43 %,
3.7 cuts a second, 3.1 steps a second, one beat in three with a step, and the one-take's own light and grain in every
frame. Only one film of this kind has been measured, so its column is a value, not a range; read a new film against it
and against the two neighbouring columns.

- **Cuts a second near 8 or more, steps near 6 or more.** It has become a poster reel with a photograph behind the type;
  the take's light stops carrying the film. Thin the cut blocks.
- **Hold near 80 %, no steps.** It has not been cut: it is the one-take again.
- **Steps on every beat.** The strobe has no event to land on. Hits belong to story events (the ice settling, the
  light passing), with the steady beat only where the cut itself is the rhythm.

## Scene with its own strobe

The cause lives in the picture, so the film is quiet, storm, quiet: 56 to 71 % hold, 4.6 to 6.7 cuts a second, 3.4 to
3.9 steps a second and never more than 14 in one second, with the widest spread of the three kinds (2.17 to 2.27)
because the cuts crowd into the storm. Roughly every other beat (53 to 58 %) carries a step, and the quiet blocks carry
none (`quiet`, `tail`, `clunk` in the train film; `quiet`, `out`, `door` in the bulb film).

- **A step in a quiet block** (read `--film` and the per-block counts). The flash has no cause in the picture there.
- **Most beats lit, most steps on the beat grid.** A beat-driven strobe has replaced the schedule the story owns; see
  "A scene that makes its own strobe" in `SKILL.md`.
- **More than about 14 steps in one second.** The storm is running at poster-reel intensity, and the picture's own
  cause no longer explains it.
- **Spread near the poster's 1.6 or below.** The cuts are spread evenly instead of building to a peak and stopping.

## What is not measured

- **Scale change per cut.** Ink area and edge density either side of each cut mixed full-frame plates with flat type
  frames, so they followed the switch from one kind of picture to another and not a change of scale; the rows leave it out.
- **Typographic motion films** (`lit-typographic-motion`) hold 86 to 100 % and have 0 to 4 cuts. Their row is in
  `motion-baseline.md`, and none of the columns above apply to them.
- **Outside-the-range readings.** Each comes from what its number counts; no film that went wrong is on record to check
  it against.
