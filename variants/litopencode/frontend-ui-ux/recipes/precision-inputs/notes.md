# precision-inputs: a knob over a real range input

Use when: one value is tuned by feel and looked at while it changes, such as sound, light or heat on a control screen.
Not when: the exact number is known before (use a number field), or a form asks many values (use plain sliders).

Settings that matter
- `new KnobInput(element, { min, max, step, initial })`, then `setupVisuals(draw, svg)`. `draw` runs after every change; the look is yours.
- `dragResistance` 60 to 150: how far the hand moves for the whole range. Lower is faster.
- It listens for `change` only. Add your own `input` listener, or the arrow keys move the value and not the picture.
- `focusActiveClass` puts your focus ring on the box. The real input is invisible, so without it nobody sees the focus.
- The wheel over the knob changes the value and stops the page from scrolling. Keep knobs out of long scrolling pages.

Reduced motion: nothing moves by itself.
Without script: show the current value as text and keep the knob hidden.
Screen readers: it stays a range input. Name it with `aria-label` and give the unit with `aria-valuetext`.

In an existing project: the package is finished (2021) and has no dependencies. Draw the knob in the project's own colours; the two ready
skins in the package copy an audio program.
