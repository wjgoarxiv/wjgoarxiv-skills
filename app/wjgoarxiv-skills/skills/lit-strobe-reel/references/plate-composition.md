# Plate composition

What separates a Blender plate that reads as a photograph from one that reads as an object on a slab, found by looking at
nineteen rendered plates of seven packs: keys (`key`, `dial`, `blade`), transit (`flap`, `gate`, `doors`), pads (`pad`,
`cone`, `cymbal`), stones (`stone`, `board`, `bowl`), tape (`deck`, `reel`, `needle`), glasses (`day`) and train
(`plat`), plus `hall` from the own-pack bulb film. Plates are named `pack/shot` and the frame of the shot (`pads/pad`
frame 00). Positions were read off a 10 % grid laid over each plate; the near-black and rim figures come from
`engine/plate-check.mjs`. The cure for a slab is composition, and none of these rules asks for more render quality.

## What a slab looks like

`pads/pad` frame 00 is the nearest to one in this set. The whole panel sits inside the frame (box 16 to 66 % across,
10 to 96 % down, 50 x 86 %) with free margin on all four sides (4 to 34 %), nothing crosses an edge, 87 % of the frame's rim is one flat
dark tone, and only two planes exist, panel and dark ground. Its top and bottom edges measure 44 % and 49 % of the frame
wide, so almost no perspective shows and the panel keeps its drawn rectangle. It looks like a diagram of a panel placed on
a dark field.

## Rules

1. **Let the frame cut things.** Plates that read as photographs have two or more frame edges crossing the subject or
   its neighbours. `keys/key` frame 12: neighbouring keycaps are cut by all four edges, and the lit cap is 43 x 56 %.
   `stones/board` frame 12: stones are cut by the left, right and bottom edges. `pads/cymbal` frame 12: the cymbal is
   cut left, right and bottom and its stand leaves through the top. `transit/gate` frame 06: the gate is cut left and
   bottom and a second post is cut right and top (14 % of the width at the right).
2. **Size does not decide it; what surrounds the subject does.** `pads/pad` fills 50 x 86 % and reads as a slab.
   `glasses/day` frame 160 fills 17 x 43 % (the right glass, 55 to 72 % across, 30 to 73 % down) and reads as a
   photograph, because a cut glass stands at the left edge and a window glows behind it.
3. **Place the ground's far edge on purpose.** Where a table or floor edge shows, the photographs put it high or at eye
   level: `stones/board` frame 12 at 14 % from the top, `pads/cymbal` frame 12 at 26 to 33 %, `glasses/day` frame 160 at
   about 60 % and frame 480 at about 55 %, `transit/doors` frame 00 with its platform strip at 87 %. The tunnel plate
   `train/plat` frame 00 puts its vanishing point at about 48 % and `hall` frame 00 at about 53 %. No plate here has a bare
   table edge through the middle at 40 to 50 %. Tabletop macros with no edge at all (`keys/key`, `tape/needle`) pass
   because the surface runs out through every side.
4. **Put something in front of or beside the subject.** `stones/bowl` frame 12 centres the bowl (27 to 73 % across) and
   still reads as a photograph: a lid is cut by the left edge and a board by the right edge, and two stones are cut at
   the bottom. A centred subject needs those neighbours; alone it is the slab.
5. **Three planes, each at its own focus.** `glasses/day` frame 160: a left glass cut by the edge (near, soft), the right
   glass (sharp), a window band over the top 35 % (far, soft). `train/plat` frame 00: tiles across the bottom quarter, the
   bench, the tunnel mouth. `hall` frame 00: a door frame at 28 to 34 % across, the corridor walls, the far door at about
   45 to 57 %. `keys/dial` and `pads/pad` have two planes and everything sharp.
6. **Light from a place you can point to, with part of the frame black.** Share of the frame darker than 15 % grey: the
   photographs run 17 to 84 % (`keys/key` 29, `keys/blade` 21, `transit/doors` 31, `pads/cymbal` 17, `stones/bowl` 39,
   `tape/reel` 22, `glasses/day` 46 at frame 160 and 37 at 480, `hall` 39, `train/plat` 84). The evenly bright plates run
   2 to 10 % (`keys/dial` 2, `stones/stone` 4, `tape/deck` 9, `transit/gate` 10) and read like a preview. The source shows
   as a pool or a fall-off: `keys/blade` has a blue spot top left and a white raking streak at the right, with 21 % of the
   frame black; `glasses/day` frame 160 has a sun streak and a sun pool on the table (left third 0.52 grey, right third
   0.16); `hall` has the bulb at 51 % across and 12 % down (top third 0.49, bottom third 0.11). Darkness alone does not
   rescue a slab: `pads/pad` is 77 % near black.
7. **Camera height follows the subject.** A place is shot at eye level (`train/plat`, `hall`, `transit/doors`,
   `glasses/day`); a thing is shot from a high oblique with perspective (`keys/key`, `stones/board`, `tape/reel`,
   `keys/blade`). Focus falls off visibly in the photographs: the top row of keys in `keys/key`, the far stones in
   `stones/board`, the left glass in `glasses/day` frame 480. The lens itself cannot be read off a plate, so the 40 to 85 mm
   and `fstop` 1.8 to 2.8 of "Shot craft" in `SKILL.md` stand.

## Checklist before rendering a shot

Run it on the hero still (`--stills`, then `plate-check.mjs` on a plate from `out/plates/`).

1. **Crossings.** Name two things the frame cuts: the subject, a neighbour, a post, a lid, a table edge.
2. **Far edge.** Say where the ground's far edge falls and why: high (under about 35 %) for a tabletop, at the eye line for
   a room, or out of frame.
3. **Planes.** Name something near and soft, the subject, and something far and soft.
4. **Light.** Name the one source and where its pool lands. Part of the plate goes near black: the photographs here start
   at 17 % and an evenly bright plate sits under 10 %. `plate-check.mjs` prints it as "near black".
5. **Company.** If the subject sits alone inside a plain rim, add a neighbour or move the camera until an edge cuts it.
   `plate-check.mjs` prints the rim's flatness and which edges the subject touches.
6. **Height and lens.** Eye level for a place, a high oblique for a thing; a 40 to 85 mm lens with the nearest and the
   farthest plane not both sharp.

## The check

```
node "$SKILL_ROOT/engine/plate-check.mjs" <plate.jpg|png> [more plates] [--json]
```

It prints, for each plate, how much of the frame the subject fills and its box, which edges it touches, how far its centre
sits from the middle, how flat the rim is and how much of the frame is near black. The engine writes no mask for a shot,
so the subject is whatever differs from the rim's median grey: the numbers mean an object only where the rim is plain
ground (rim 50 % flat or more), and on a plate that runs edge to edge the box is the picture itself. It names a plate
"centred object on flat ground" when the rim is 90 % one tone, the subject touches no edge, its centre is within 15 % of
the middle and it fills 4 to 60 %. Of the nineteen plates above none is named so (`pads/pad` sits 22 % left of the
middle), so the thresholds are tested on synthetic plates in `test/strobe-reel-plates.test.mjs`, not on a real slab. It
reports and gates nothing.
