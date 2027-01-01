Use when: a row of same-width items should drag with a soft catch-up, and you may want speed or position for your own effect.
Not when: you need ready-made dots, arrows, focus handling or mixed widths with no extra work; use a fuller carousel.
Reduced motion: `lerpFactor: 0.001` and `snapStrength: 1`, so the row lands on the tile at once. No drift.
Without script: the row scrolls sideways natively and the buttons stay hidden.
In an existing project: pass the element whose children are the slides, call `update()` every frame, and call `destroy()` on unmount.
Put gaps inside a slide (padding), since widths are measured from the slides. Positions are in slide units. Give your own previous and next buttons and hide slides that are out of view.
