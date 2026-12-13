# Cover compositions from a world file

`compose-cover.mjs` writes README covers as SVG, one light and one dark file per composition, from a title, one line and an optional world file. Every file is 1600 x 800, has outlined type, carries no script, no font reference and no external link, and takes each colour from the world.

```bash
node "$README_STUDIO_SKILL_ROOT/compositions/compose-cover.mjs" \
  --composition all --title "Tidepool Almanac" --line "Local-first tide tables and a small CLI." \
  --world "$README_STUDIO_PROJECT_ROOT/design/style.json" \
  --out-dir "$README_STUDIO_PROJECT_ROOT/assets" --name cover
```

Files are named `<name>-<composition>-<mode>.svg`. The script never overwrites: use a fresh `--name` or directory for each round. Add `--kicker "label"` for a small label, `--seed N` to fix the procedural field, and `\n` in `--title` to choose the line breaks.

## The world

`--world` takes a built `litfamily.frontend-style/v1` file, the output of the design plugin's `ui-direction` skill (`world.mjs build <seed> --out <style.json>`). A seed file is refused with a pointer to that command. Without `--world` a built-in neutral palette applies.

The cover reads these parts of the world:

| Part | Use |
| --- | --- |
| `color.light`, `color.dark` | every fill and stroke: canvas, surface, sunken, ink, ink-2, line, line-strong, accent, accent-2, on-accent, accent-wash |
| `type.weights.display` | title weight: 800 and up is Archivo 900, 600 and up is 700, below that 400 |
| `type.tracking_em.display`, `type.leading.*` | title tracking and line spacing |
| `radius_px.md`, `shape.border_px.rule` | corner radius and hairline weight, doubled for the 1600 px cover |
| `shape.display_case`, `shape.meta_case` | uppercase title or labels when the world asks for it |
| `name` | the label and the World row of the spec sheet |

A world with one palette (the seed `signal` is one) gives identical light and dark files. Give the seed a `night` colour when the two files should differ.

## The compositions

| Name | Structure |
| --- | --- |
| `poster` | Type over a full-bleed field. The title fills the width on up to three lines, never below a fifth of the cover height unless the title is long enough that three lines cannot reach it (`titleBelowFifth` in the printed result says so). A sunken band at the foot carries the line and four palette swatches. |
| `object` | A drawn instrument (rings, tick scale, crosshair, two markers) behind and across a one-line wordmark. Hairline rings cross the letters; filled shapes stay behind them so the title keeps its contrast. |
| `spec` | A framed index sheet. The title sits left on a dot grid; the right panel lists the palette as numbered rows with swatches. Pass `facts` to `renderCover` to replace the rows. |
| `procedural` | A generated contour field behind a plate that holds the title. See below. |
| `animated` | The `object` composition with a style block. See below. |

The scripts are plain ES modules, so `renderCover({ composition, title, line, kicker, world, mode, seed, facts })` returns `{ svg, meta }` for use in other tools; `meta.titleGrounds` lists every colour the title sits on.

## Type

Titles and lines are path geometry cut from fonts the video-covers plugin already ships, with their licence files beside them: Archivo (`lit-typographic-motion/fonts/archivo`) for Latin text and Pretendard (`lit-pptx/fonts/pretendard`) for Hangul, added only when a character needs it. The outliner is `outline.mjs`; it reads TrueType and CFF files without a dependency, checks each default font against the hash in `lit-typographic-motion/fonts/manifest.json`, refuses a character no font has (`FONT_GLYPH_MISSING`) and does not apply GPOS kerning. Each SVG names the font files and hashes in its `<metadata>`. The wording stays in `<title>` and `<desc>`, so the Markdown wording and the image agree.

Other fonts go through `templates/typography/` of this skill as before; these compositions use the bundled ones.

## Procedural background

The `procedural` cover is a lane of its own: a contour field computed from a seed (`data-procedural="true"`, `data-seed`), not an image from a generator and not a supplied picture. It says so in three places: a label on the cover ("Procedural background / seed N"), the `<desc>`, and the root attributes. Record it in `cover-source.json` as `"origin": "procedural"` with the seed, never as generated or supplied imagery. The generated-image branch of the skill (step 3) is unchanged and still applies to raster backgrounds.

## Animated cover

`animated` is one SVG that carries its own motion. Four groups turn about the centre of the instrument, each by whole turns in 24 seconds at constant speed (at most 30 degrees a second), so the last frame is the first frame and no element changes opacity, colour or size: nothing flashes. A `@media (prefers-reduced-motion: reduce)` rule stops every animation, and the stopped frame is the `object` cover pixel for pixel, so that file is the reduced-motion still.

Size against the GIF path of this skill: a 38 KB SVG (14 KB gzipped) against a GIF budget of 2.5 MiB, about 1.5 percent. The loop is vector-sharp at any width, has no frame rate and uses no render stage. Limits: it moves a drawn instrument, not a photographic background; browsers differ in whether an SVG shown through `<img>` follows the viewer's reduced-motion setting (checked in Chrome; where it does not, the slow turning continues); registries that strip SVG need the still.

Use it in a README the way the skill places other covers, still first:

```html
<picture>
  <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="assets/cover-object-dark.svg" />
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/cover-object-light.svg" />
  <source media="(prefers-color-scheme: dark)" srcset="assets/cover-animated-dark.svg" />
  <img src="assets/cover-animated-light.svg" alt="Tidepool Almanac" width="100%" />
</picture>
```
