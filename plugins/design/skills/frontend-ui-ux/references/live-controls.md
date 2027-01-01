# Live controls on a page

Making a page usually takes rounds of "a bit warmer", "tighter", "slower". A panel of live sliders turns each round
into a few seconds of dragging and lets the person keep the look they like as a preset. So a page or dashboard from
this skill ships the panel by default in its work copy, unless the brief opts out or the deliverable is a static file.

## When the panel ships

- Ships in the work copy of an `improve`, an `overhaul` and a `new` page or screen: single-file HTML, dashboards, design-system demo pages, and
  work inside an app repository too. There the panel lives in the work copy only, and the freeze removes it before the change reaches
  the product's users.
- Does not ship on a `fix`: a named defect needs no sliders. The probe with `--scope fix` does not ask for one.
- Does not ship when the brief says so ("no controls", "컨트롤 빼줘"), or the deliverable is a static file (PNG, PDF, a
  captured film). In those cases record the opt-out: run the probe with `--no-live-controls` and say so in one line.
  A page may also carry `<meta name="live-controls" content="off">`, which the probe reads the same way.

## The module

`kit/live-controls.js` in this skill is the dependency-free panel (an ES module that also works as a classic script).
Copy it beside the page, next to `ui/ui.js`, and call it once:

```js
import { createControls } from './ui/live-controls.js';
createControls({
  title: 'Page',
  storageKey: 'landing-v1',
  groups: [{ name: 'Colour', params: [
    { key: 'accent', label: 'Accent', type: 'color', value: '#2f6f4f' },
  ] }],
  onChange(values, key) { /* write the value to its token */ },
});
```

It adds `<div id="live-controls" data-live-controls>`, sets `window.__liveControls`, and gives sliders (with unit and
value), selects, toggles and colour pickers; collapsible groups with a reset per control (double-click) and per group;
presets saved in `localStorage` under `storageKey` with JSON export and import; a before/after toggle (the `B` key and
a button); and `H` to hide. `?controls=0` starts it hidden. Its look is its own neutral tool styling: it does not use the
kit's `ui-*` classes or tokens, so it never reads as part of the page's house style.

## What counts as a major parameter on a page

The values a person would plausibly ask to change, as controls grouped by function:

| Group | Typical controls |
| --- | --- |
| Colour | accent, canvas, ink (colour pickers); a theme select (light, dark) |
| Type | type scale (a ratio slider), display size, body line-height, tracking |
| Layout | spacing density (a multiplier on the `--sp-*` steps), gutter, section padding, content width |
| Shape | corner radius, border weight, shadow strength |
| Motion | motion speed (a multiplier), a reduced-motion toggle, entrance distance |
| Data (dashboards and chart demos) | chart type, series count, smoothing, value ranges of the demo data, refresh rate |

Not every constant: pick the five to fifteen that carry the page's look. Each control writes to a token (a CSS custom
property such as `--c-accent` or `--radius-card`) or a `data-` attribute; its starting value is the locked token, read
with `getComputedStyle`, never a new literal. The source stays token-only, so the lock rules still pass, and the page
without the panel looks exactly as locked.

## Out of every capture

The probe opens the page with `?controls=0`, so the panel is in no screenshot and no measurement. Do the same for any
screenshot you take, and for every `visual-qa` capture: an overlay in the frame voids the evidence. If the page ignores
`?controls=0` the probe reports it (LC-001, panel visible). Hidden, the panel adds nothing to the layout.

## The probe check (LC-001)

In work mode (the default), and in every scope but `fix`, `scripts/interface-probe.mjs` fails a page without a live panel, a HIGH finding, exit 1:

- Source: the page (or a script it loads from beside it) calls `createControls(` or `LiveControls.createControls(`
  with at least one group. The module file itself does not count.
- Rendered, at 1440: `window.__liveControls.params >= 1`, with `presets` and `compare` true, and the panel not
  visible with `?controls=0`.
- Opt-out: `--no-live-controls` or the meta tag above; the manifest records `live_controls.status: "opt-out"`.
- Without a browser the source check alone runs and the rendered half is listed under Not verified.

## Markers: what a freeze can find

A page that ships the panel marks two things with comments, spelled exactly like this. Tunable defaults live in one
object literal (JSON, quoted keys) that the page applies at start through its own apply function, not through the panel:

```js
const TUNED = /* live-controls:values */ { "accent": "#2f6f4f", "radius": 8 } /* live-controls:values-end */;
apply(TUNED);
```

Everything only the panel uses (the import, the `createControls(` call, helpers nothing else calls) sits between
`/* live-controls:start */` and `/* live-controls:end */`, or in HTML outside a script between
`<!-- live-controls:start -->` and `<!-- live-controls:end -->`. The panel's `onChange` calls the same apply function,
so the page behaves the same with and without the panel.

## Tune, freeze, deliver

The panel is a production tool, not part of the result. Tune on the work copy; when the person settles on a look,
export the values (the panel's JSON export, a flat key to value object) and freeze:

```
node scripts/freeze-controls.mjs <work-dir> --values values.json --out <final-dir>
node scripts/freeze-controls.mjs check <final-dir>
```

In an app repository a copy of the whole project is the wrong result. Freeze only the files that carry the panel and compare against the same list:

```
node scripts/freeze-controls.mjs <repo> --values values.json --out <new folder> --only src/theme.js,src/App.jsx,src/live-controls.js
node scripts/freeze-controls.mjs check <repo> --only src/theme.js,src/App.jsx
```

It prints one "write back" line for each frozen file and one "delete" line for each panel file. Do exactly those, then run the project's build.
A line "still uses the panel" names a file you left out: add it to `--only` and freeze again before anything is deleted.

Freeze writes each value into the values marker, deletes every start to end block, leaves out `live-controls.js` and
`live-panel.js`, and writes a new folder (never in place; the folder must be new or empty). It refuses with exit 2 when
the values file has a key no values marker declares (the keys are named), when no values marker exists, when the
start and end markers do not pair, or when a file with markers is not saved as UTF-8. After writing it runs the final check. Frozen, the page behaves like the work copy
with the panel at those values; nothing else changes.

The final check exits 5 and prints one line per hit when any file in the folder still contains `createControls(`,
`mountPanel(`, `data-live-controls`, `live-controls.js`, `live-panel.js`, an import of either without its extension, or
a `live-controls:start` marker. Binary files are not read; a file it could not read fails the check by name. Deliver the final folder; the work copy stays with the maker.

## The final probe check (LC-002)

`scripts/interface-probe.mjs <final-dir> --final` is the deliverable gate. It skips LC-001 and instead fails (HIGH,
exit 1) a page with any trace of the panel: the same source patterns as the final check over the folder (or the page
and the scripts it loads, for a single file), and at 1440 a rendered `window.__liveControls` or a `[data-live-controls]`
element. The manifest records `mode: "final"`. Without a browser only the source half runs and the rendered half is
listed under Not verified. Run it without `--final` on the work copy; run it with `--final` on what is delivered.

## The reply

On a work copy, end with one short line naming the groups and parameters exposed, for example: "Live controls: Colour (accent, canvas),
Type (scale), Layout (density, gutter), Motion (speed). Press H to hide, B for before/after." The final folder has no
panel, so its reply names the frozen values instead.
