# agentvfx web bindings

Lets a page drive an effect from `agentvfx export-web` with the pointer, the scroll progress of a section, and the
section in view, so the effect can serve as a live background. `bindings.js` is one dependency-free ES module. Importing
it does nothing; a page opts in by calling `attach()`.

## Wire it

1. Export, then copy `bindings.js` next to `agentvfx.js` and `templates.js`:

       npx -y agentvfx@0.3.6 export-web lattice --out out/web
       cp <path to your wjgoarxiv-skills clone>/plugins/video-covers/skills/agentvfx/web-bindings/bindings.js out/web/

2. Mount the effect on a fixed canvas behind the content, then attach:

```html
<canvas id="bg" style="position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:0"></canvas>
<main id="story"><section>...</section><section>...</section></main>
<script type="module">
import { AgentVfx } from "./agentvfx.js";
import templates from "./templates.js";
import { attach, mix } from "./bindings.js";

const bg = document.getElementById("bg");
const fx = await AgentVfx.mount(bg, { templates, template: "lattice", preset: "cobalt-fine" });
attach(fx, {
  pointer: true,
  target: "#story",                    // scroll progress is measured on this element
  sections: "#story > section",        // which one is in view
  canvas: bg,                          // stop input work while the canvas is off-screen
  limits: templates.lattice.fx.INPUTS, // clamp to the template's own ranges
  map: ({ pointerX, scroll, sectionPos }) => ({
    dotLuma: mix(0.15, 0.4, pointerX),
    dotBase: mix(0.12, 0.22, scroll),
  }),
});
</script>
```

`map` returns template params, named as in the template's `fx.json` (`node -e "import('./templates.js').then(m=>console.log(m.default.lattice.fx.INPUTS))"`
lists them with ranges). The result goes to `fx.set()`. Bindings feed params only; there is no way to add a new uniform.

## Inputs

`map` receives one object, eased and refreshed once per animation frame:

| name | range | meaning |
| --- | --- | --- |
| `pointerX`, `pointerY` | 0..1 | pointer in the viewport, x left to right, y top to bottom (flip y with `1 - pointerY`). Back to 0.5 when the pointer leaves the page |
| `scroll` | 0..1 | progress through `target` (the whole page when `target` is omitted). Taller than the viewport: 0 when its top meets the viewport top, 1 when its bottom meets the viewport bottom. Shorter: 0 as it enters at the bottom, 1 as it leaves at the top |
| `section` | integer | index of the last `sections` element whose top edge is above the reading line (`line`, default 0.5 of the viewport height); 0 before the first |
| `sectionPos` | 0..n-1 | `section`, eased, so a section change blends instead of stepping |
| `sections` | integer | how many sections were found |

Options: `halfLife` (`{ pointer: 140, scroll: 200, section: 300 }`, ms for the gap to halve), `line`, `onSection(index)`
(call on change, for example to highlight a nav item), `motion: "always"` (ignore `prefers-reduced-motion`, as the runtime's
own option does). `attach` returns `{ values(), refresh(), destroy() }`. `mix(a, b, t)` and `clamp(v, lo, hi)` are exported.

## Behaviour

- Pointer, scroll and resize listeners are passive. Events only record a value; one `requestAnimationFrame` reads the layout,
  eases and calls `map`. When every value has settled no frame is scheduled.
- With `canvas`, input work pauses while the canvas is off-screen and resumes on return.
- With `prefers-reduced-motion: reduce` there are no listeners and the inputs stay at rest (pointer 0.5, 0.5; scroll 0;
  section 0). The runtime then keeps its single mount frame and does not redraw, so give `mount` the params you want at rest.
  If the setting changes while the page is open, the bindings follow it.
- A page that never calls `attach()`, or calls it with no `pointer`, `target` or `sections`, is untouched.

## Limits

- One live effect per page. Each mounted canvas owns a WebGL2 context, an animation loop and a flash guard; bind one.
- Text over the effect: check contrast on the worst frame the bindings can produce (the lightest and darkest `map` outputs
  at the extremes of the inputs), not the first frame. Setting copy on a solid panel is the safe way.
- Flash limits stay those of the effect. Bindings change nothing about them, and the runtime's live flash guard still
  watches every frame. It stops a lattice, and says so in the console, when a driven param makes the frame flash: in testing a continuous
  `pitch` sweep and a red-to-cyan `dotColor` blend both tripped it, while `dotBase`, `dotLuma` and `stagger` did not. Drive
  params that change coverage or brightness smoothly, keep ranges modest, and look at the effect while scrolling, not only at rest.
- Params the template reads from audio (`kickPush`, `tearShear`, `jitter` on the lattice) only act on audio events; driven
  from the pointer without a track they show nothing.

## Live control panel

`live-panel.js` (with `live-controls.js`, the shared panel it builds on) puts a control panel on a live effect: every input of
the template as a slider, select, toggle, colour picker or X / Y pair, grouped by function (Colour, Motion, Audio response,
Glitch / FX, Post, Layout), with the template's own presets, saved presets, JSON export and import, and a before/after switch
on `B`. Copy both files next to `agentvfx.js` and call it after `mount`:

```js
import { mountPanel } from "./live-panel.js";
mountPanel(fx, { templates, template: "lattice", preset: "cobalt-fine" });
```

`?controls=0` starts it hidden and `H` hides it. It changes params through `fx.set`, so the runtime's flash guard still
watches every frame. A param that `attach()` drives from the pointer or scroll is moved by both; keep one of them for that
param. `node check-panel.mjs <page.html | folder>` passes when the page calls `mountPanel(` and the two modules sit beside it.
Rendered clips and loops never show the panel.

### Tune, freeze, deliver

The panel is for tuning. The page you hand over does not carry it. Build the work page in this shape, so a program can take
the panel out:

```js
const TUNED = /* live-controls:values */ {} /* live-controls:values-end */;
const fx = await AgentVfx.mount(canvas, { templates, template: "lattice", preset: "cobalt-fine", params: TUNED });
/* live-controls:start */
import { mountPanel } from "./live-panel.js";
mountPanel(fx, { templates, template: "lattice", preset: "cobalt-fine", params: TUNED });
/* live-controls:end */
```

1. Tune with the panel, then press Export and save the JSON (`{ "values": { ... } }`, or the values object alone) as `values.json`.
2. Freeze into a new folder (the work folder is never edited):

       node freeze.mjs <work-dir> --values values.json --out <final-dir>

   Each panel value becomes the template param it sets and is written into `TUNED`; every `live-controls:start` to
   `live-controls:end` block goes (in HTML outside a script the markers are `<!-- live-controls:start -->` and
   `<!-- live-controls:end -->`); `live-panel.js` and `live-controls.js` are not copied. `--template` names the template when
   the page has no `mountPanel` call to read it from. Exit 2 for a key the template has no control for (named), a page with no
   `TUNED` marker, or a final folder that already holds files; exit 5 if a trace of the panel is left, and the folder is
   removed.
3. Check what you deliver: `node check-panel.mjs <final-dir> --final` (or `node freeze.mjs check <final-dir>`). It prints one
   line per trace (`createControls(`, `mountPanel(`, `data-live-controls`, `live-controls.js`, `live-panel.js`, a
   `live-controls:start` marker, `__liveControls`) and exits 5 when any file in the folder has one.

The frozen page behaves as the work copy does with the panel open at the chosen values.
