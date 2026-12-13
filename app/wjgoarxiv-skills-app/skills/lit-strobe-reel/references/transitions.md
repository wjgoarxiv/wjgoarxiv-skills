# Transitions

A reel cuts on the beat. A transition (`cuts` in film.json) replaces one of those cuts with a move between two blocks:
the block before is held on its last frame and the new block plays from its first frame while the two are mixed, on the
GPU, before the lens. Use few. A film where every block eases in has no beat left to cut on, and the round-2 blind test
lost twice on this: the same effect in every film, and transitions that made the viewer dizzy.

## Three rules

1. Hard cuts stay the default. A transition marks a change the film wants felt: an act boundary, the turn into the
   ending, the first sight of the subject.
2. At most one transition every two beats, and one kind per act boundary. Two moves in a row read as a slideshow.
3. Vary the kind across a film and across films. Pick it from what the two blocks share (a shape, a light, a letter),
   not from a favourite.

## The six kinds

| Kind | What it does | Suits | Not for | Length that reads |
| --- | --- | --- | --- | --- |
| `push` | Both frames slide together, left or right (from the seed), easing in and out | Panels, pages, anything laid on a grid; a calm change of subject | A block that already moves sideways | 0.5 to 1 beat |
| `whip` | A push on a steep curve, blurred along its direction while it is fast | Energy at an act boundary, a jump in place or time | Quiet films (`dawn`, `blueprint`); twice in a film | 0.25 to 0.5 beat |
| `wipe` | The new block spreads from the bright parts of the old one, swept from one side, with a thin accent edge | Two blocks with a bright shape in the same place; type over a flat field | A dark frame with nothing bright to grow from | 0.5 to 1 beat |
| `zoom` | The camera flies through the widest letter of the first word, which opens onto the new block | The turn into the subject or the ending; a film whose first word matters | Over-use: once a film | 1 to 2 beats |
| `leak` | A warm light leak sweeps across while the two blocks cross-fade under it; the leak is capped so the frame never flashes | `dawn` and `nightglass`, photographed scenes, a soft change of mood | `poster` films at full strobe, where it reads as a fault | 1 to 2 beats |
| `luma` | The new block appears brightest parts first, like a print developing | Two blocks of similar layout; into `flow`; into a photographed shot | Two flat frames of one brightness, where it reads as a plain fade | 0.5 to 1 beat |

## Flow

`flow` (2 beats) is a field of light streams: curl noise traced into long strokes, in the look's ink, phosphor and accent.
It moves on its first beat and slows to a held frame over its second, so a hard cut or a `luma` out of it lands on
stillness. It suits a breath between acts or the space before the ending. Its colours come from the palette, so it
changes with the look; it draws no text.

## Checking a film

`engine/motion.mjs <film.mp4> --json` counts whole-frame brightness steps. A transition must add no flashing of its own:
inside a transition's frames, steps come only from the incoming block's own beat (a count's ticks, a slash).
