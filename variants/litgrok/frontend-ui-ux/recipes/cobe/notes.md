# cobe: a dotted globe with markers

Use when: the product really spans places (ports, offices, servers, shipments) and two to ten of them deserve a mark.
Not when: the globe is only decoration, the places are in one country (draw a flat map), or readers must compare values (use a chart).

Settings that matter
- Colours are numbers from 0 to 1. Read them from the page's tokens, as the recipe does, and dark mode follows.
- `shading: 0` gives flat colours that suit the kit; 1 gives a lit ball with a glow.
- `mapSamples` 12000 to 16000. More costs time on a phone and shows little.
- `phi` turns it, `theta` tilts it. Choose the start so the first marker faces the reader.
- Keep one turn slower than 30 seconds and stop it when the canvas is off screen.

Reduced motion: never change `phi`; the first frame stays.
Without script: the list of places beside it says the same thing. Always keep that list.
Needs WebGL. Where it is missing the canvas stays empty, so give it no frame or caption that depends on it.

In an existing project: create it in an effect, call `globe.destroy()` on unmount, and size the canvas from its parent.
