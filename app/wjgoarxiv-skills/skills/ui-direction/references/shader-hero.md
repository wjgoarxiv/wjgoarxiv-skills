# Shader hero

A hero field drawn in WebGL2 behind the first viewport. `finish/hero.js` draws it, `finish/effects.css`
shows and hides the canvas, and `scripts/check-effects.mjs` checks the page against its world.

## When it is allowed

- The world's `mode` is `experience` and its `effects` list `shader`. Every other mode refuses it
  (`references/taste-floor.md`).
- The page has one hero canvas. A second one is reported.
- The field is the first viewport's subject or its light, and the page still works as a still. Take it
  away: if the page loses nothing, leave it out.
- A poster image exists for the same frame (below). A field with no poster has no fallback.

## Add it

1. Copy `finish/hero.js` and `finish/effects.css` beside the page. Link the stylesheet after
   `ui/components.css` and load the script with `defer`.
2. List the effect on the root: `<html data-fx="shader">`, with the world's other effects beside it.
3. Inside the positioned element that holds the poster, above the poster and below the type:

   ```html
   <section class="hero">
     <img class="hero-poster" src="hero-poster.webp" alt="">
     <canvas data-fx-hero="sweep" aria-hidden="true"></canvas>
     <h1>…</h1>
   </section>
   ```

The page needs `--c-canvas`, `--c-accent`, `--c-accent-2` and `--c-ink`; the locked tokens carry them.
Without `--c-accent` the script stops and the poster shows.

## Fields

`data-fx-hero` names the field. An empty value or an unknown name draws `sweep`.

| Name | Looks like | Moves at |
| --- | --- | --- |
| `sweep` | One wide band of accent light swinging across the canvas colour | One pass in about 12 s, back and forth |
| `ripple` | Thin bright lines where waves bend, like light under water | A line crosses a point about once every 3 s |
| `bands` | Soft stripes drifting and bending | One stripe per 20 s or so |

Each field is a function of the time `t` alone, with no random input, so one `t` gives one picture.
The accent never covers more than half of any pixel, which keeps ink readable over the field.

## Contract

- Nothing runs unless `<html data-fx>` lists `shader`.
- Colours come from the four custom properties above, read again when the theme or `data-*` attributes
  on the root change. `hero.js` holds no hue of its own.
- The canvas backing store is at most 2 device pixels per CSS pixel.
- The loop stops while the canvas is off-screen (IntersectionObserver) and while the tab is hidden, and
  resumes from the same `t`.
- Under `prefers-reduced-motion: reduce` it draws one frame (`t` = 4 s, or `data-fx-time`) and stops.
- On `webglcontextlost` it stops and the canvas fades out, so the poster shows; on
  `webglcontextrestored` it rebuilds and fades back in.
- Without WebGL2 the canvas stays at `opacity: 0` and the poster shows.
- No full-frame luminance change faster than 3 per second. The fields move at well under 1 per second.
- `data-fx-time="3"` on the canvas renders `t` = 3 s once. `window.fxHero.frame(3)` does the same on
  a running page and pauses the loop, for screenshots.

## The poster

The poster is a still of the same field at its best frame, in the same palette, shown at the size the
hero is shown at (`scripts/check-imagery.mjs <image> --shown <css px>` gives the pixel width). Make
it with the page itself: open the page with `fxHero.frame(3)` and screenshot the hero, or render the
field offline with the same palette. It is also what reduced-motion readers with WebGL switched
off, search previews and the first paint see, so it must stand alone as the hero.

## Verify

1. Capture the hero at `t` = 0, 1, 3 and 6 s. In headless Chrome, load the page, call
   `fxHero.frame(t)` and take the screenshot; add `--use-angle=metal --ignore-gpu-blocklist` on a Mac
   so WebGL2 is available, and `--virtual-time-budget=8000` so the 0.6 s fade-in has finished (a
   frame caught mid-fade is blended with the poster).
2. Look at the four frames. Each must show the field, not the canvas colour alone, and they must
   differ from one another. A frame equal to its neighbour means the clock is not reaching the shader.
3. Read the pixels: a canvas that draws nothing screenshots as one flat colour. Sample a few points
   across a frame and expect more than one value.
4. Measure the text on the worst frame, the one where the accent sits behind the type:

   ```bash
   node plugins/design/skills/design-critique/scripts/sample-contrast.mjs <frame.png> --box <x,y,w,h> --ink <#rrggbb> --floor 4.5
   ```

   The box is the text's rectangle in screenshot pixels. Run it on all four frames. A miss is fixed in
   the page (a scrim behind the type, the type moved off the bright part), not by dimming the field
   to nothing.
5. Check the page against its world:

   ```bash
   node "$UI_DIRECTION_ROOT/scripts/check-effects.mjs" <project>/.design/world.json <page.html> <page.css>
   ```

6. Emulate reduced motion and confirm one still frame and no loop; resize the window and confirm the
   canvas follows it; turn WebGL off and confirm the poster shows.
