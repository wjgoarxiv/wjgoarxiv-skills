# matter-js recipe

Use when: things should fall, pile up or be pushed about, and the pile itself tells a count or a state.
Not when: positions must be exact or readable as data, or one element only needs to move. Use CSS for that.
Reduced motion: call `Engine.update` in a loop to settle, draw once, and never start the frame loop.
Without script: the list of growers and the count stay. The bay and button are hidden.
In an existing project: keep your own canvas and draw from `body.vertices`. The names also live in the HTML list.

Settings, from matter-js 0.20.0:
- `Engine.create({ enableSleeping: true })` lets a resting pile stop jittering.
- `Engine.update(engine, 1000 / 60)` advances one fixed step.
- `Bodies.rectangle(x, y, w, h, { angle, friction, restitution, chamfer })`; `x, y` is the centre.
- `isStatic: true` for floor and walls; make them thick so fast bodies do not pass through.
- `Mouse.create(element)` adds wheel and touch listeners that block scrolling. Remove them, as here.
- Body size and wall places are read once. Rebuild the world if the box is resized.
