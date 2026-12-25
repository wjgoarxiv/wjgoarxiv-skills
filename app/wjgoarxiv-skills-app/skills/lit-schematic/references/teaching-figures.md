# Teaching figures and scenes

A small isometric drawing for a slide or a lecture page: one apparatus or one place, few parts, labels the back row can read. It is the one exception to the 40-part floor of `isometric-craft.md`; everything else there still holds.

## When

- The figure stands on a slide, beside text, and is read in seconds: `teaching`.
- It goes in a paper, a report or a manual, or shows how a machine is built: the ordinary isometric figure, 40 parts or more.

Never call a figure `teaching` to get a thin drawing through QA. A figure that must name a dozen things is two figures.

## Rules

- **8 to 25 named parts.** QA counts names (`PARTS.TEACHING`). Pieces of one thing share a name: four jacket legs are one `jacket leg`.
- **Size.** 160 mm wide (`TEACHING.width`), so that it fills about half of a 1280 px slide at 3.78 px per mm. Labels are 10.5 pt (14 px there) and QA fails below 9 pt. If the figure is placed smaller than half the slide, draw it narrower; do not shrink it.
- **Up to 7 callouts**, each a noun with a number where the number matters ("Sand, 84 mm").
- **Real equipment, real proportions.** A platform has legs, bracing and decks; a rig has a floor and a mast. Invented numbers stay off the drawing.
- **One accent** on the part the page is about.

## Starters

`node "$SKILL_ROOT"/scripts/scaffold.mjs teaching|reservoir|offshore <dir>` copies one of them:

| Kind | Shows | Change first |
| --- | --- | --- |
| `teaching` | A sand filter on a bench: column with a window, bottle, hoses, flask | The parts list |
| `reservoir` | A block of layered ground with a rig and a horizontal well in the cut face | `LAYERS`: thickness, tone and name from the bottom up |
| `offshore` | A platform standing in a clear sea, with wellhead and pipeline | Water depth `LEVEL`, deck height `DECK`, the topsides |

In these two scenes stacked slabs are allowed, because strata and a sea are slabs. Each one touches the next over its whole face and has a name; a slab that stands for a machine or a step is still banned.

A body that narrows inward (a flask, a bottle) is two lathes, body and neck: each part is painted over its own convex outline, and a single one leaves white beside the neck. A clear block such as the sea is `box({ …, opacity: 0.5 })`; paint what stands in it first by giving the block a larger `bias`.

## Deck colours: `--tokens`

`node build.mjs <out> --tokens deck-tokens.json` draws in the colours and the font of the slides. The file:

```json
{
  "stage": { "width": 1280, "height": 720 },
  "color": { "ground": "#ffffff", "ink": "#1b2a2a", "muted": "#55625f", "line": "#cdd6d4", "accent": "#0b7a75", "accent2": "#c4572a" },
  "font": { "body": "Pretendard", "mono": "JetBrains Mono" },
  "size": { "title": 38, "lead": 20, "body": 15, "label": 13, "source": 12 }
}
```

Only `color` (six colours, written `#rrggbb`) and `font.body` are used; the rest is for the slides. Every colour in the drawing is a token colour or a step from one toward `ink` (shade) or `ground` (light).

- Metal is `muted`, pale parts are `line`, dark parts are `ink`.
- The bluer of `accent` and `accent2` is water and glass, and the other is the `accent` tone. With two warm accents water is warm: name it in a callout.
- Six colours are fewer than the material palette, so neighbouring parts can come out alike. Look, and give one of them another tone.

In your own `build.mjs`: `const tokens = readTokens(file)` from `scripts/lib/tokens.mjs`, then pass `tokens` to both `createIsoView` and `createFigure`. Flow panels and stream keys keep their own colours and refuse tokens.

## No page behind it: `--transparent`

`node "$SKILL_ROOT"/scripts/render.mjs drawing.svg --transparent --svg clear.svg --png clear.png --dpi 300` leaves the page rectangle out. Use it when the slide's ground is not white. Look at the result on the real slide colour: labels and leaders are dark, so on a dark slide pass tokens whose `ink` is light.

## Check

QA, then place the PNG on the slide at its real size and look from two metres away: every label readable, the main part found first, nothing white left around curved parts.
