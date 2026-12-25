# PowerPoint and Word delivery

Design on the final page ratio, keep live labels, and reserve room for the document's own title and surrounding text.

## Canvas and safe margins

| Destination | Canvas ratio | Diagram inset |
|---|---:|---:|
| PowerPoint widescreen | 16:9, 1280 × 720 | 5% on each edge |
| PowerPoint standard | 4:3, 960 × 720 | 5% on each edge |
| Word inline | 16:10, 960 × 600 | 40px |
| Word landscape/wide | 16:9, 1200 × 675 | 4% on each edge |

Keep titles and key labels inside the inset. Do not place essential text flush to the crop edge. For dense content, create a second detail diagram rather than reducing type.

## Light and dark use

- Light is the default for Word, print, and shared slide decks.
- Dark is appropriate only when the whole presentation uses a dark canvas. Keep a dark slide background behind the diagram so a light rectangle does not appear as a pasted panel.
- Full-editorial is useful when the figure needs its own title and key. Do not repeat a caption already provided by Word or PowerPoint.
- Check the actual projection or page size. Laptop preview is not a substitute for the final slide scale.

## PNG

Use 3× PNG for raster delivery. For a 1280 × 720 source canvas, that produces a 3840 × 2160 image. Use 1× or 2× only when file size or destination constraints require it. Verify the background and transparent edges before placing the image.

## Office-safe SVG

Use SVG when users need crisp vector scaling. The Office-safe mode applies the conservative SVG rules in references/export.md and embeds the bundled font when possible. It strips unsupported filters, external references, CSS variables in presentation attributes, and remote resources. Keep colors as explicit hex values and opacity attributes.

No script opens the SVG in Office. Place it in the document, open the document in PowerPoint or Word and look at the page. If the font or the SVG does not show there, say so and supply the 3× PNG.

## Editable PowerPoint shapes

When the user wants to change the diagram in PowerPoint, write it as shapes:

```bash
node "$SKILL_ROOT/scripts/export-pptx.mjs" diagram.html --out diagram.pptx
```

The result is one slide with the size of the drawing. Copy it into a deck, or select all and copy the shapes.

- Boxes, circles, lines, arrows and text become shapes with the same position, colour and size. A box and the text inside it are one group.
- An arrow with `data-from` and `data-to` that is straight or has one or two square bends stays connected: move a box and it follows. A centred arrow (`data-gap-arrow`) keeps its place until a box moves; then PowerPoint draws it from edge to edge.
- `UNCONNECTED` in the output names an arrow that became a freeform (a curve, three bends or more).
- `PICTURE` names what has no shape here: gradients, patterns, clips, rotated text, arcs. Each stays at its place as a transparent PNG, which needs the renderer that `doctor.mjs` checks. Tell the user which parts cannot be edited.
- Colours, strokes and sizes must be attributes in the SVG; a style sheet inside the SVG is refused.
- The font is named and not embedded. A computer without Pretendard shows another font: say so, or let the deck skill embed it.
- Weights below 600 become regular and the others bold.

Open the file in PowerPoint and compare it with the drawing before handing it over.

## Deck colours: `--tokens`

`deck-tokens.json` holds the look of the slides the diagram will stand on:

```json
{
  "stage": { "width": 1280, "height": 720 },
  "color": { "ground": "#ffffff", "ink": "#1b2a2a", "muted": "#55625f", "line": "#cdd6d4", "accent": "#0b7a75", "accent2": "#c4572a" },
  "font": { "body": "Pretendard", "mono": "JetBrains Mono" },
  "size": { "title": 38, "lead": 20, "body": 15, "label": 13, "source": 12 }
}
```

`color` (six colours, written `#rrggbb`) and `font.body` are used; the rest is for the slides. `node "$SKILL_ROOT/scripts/apply-tokens.mjs" diagram.html --tokens deck-tokens.json --out deck-diagram.html` writes a recoloured copy, and `export-pptx.mjs --tokens deck-tokens.json` does the same on the way to PowerPoint.

- Greys go to the nearest of `ground`, `line`, `muted` and `ink`. The hue of the marked step, else the first hue drawn, becomes `accent`, a second hue `accent2`; a pale fill stays a pale fill of its accent.
- A drawing with three hues or more is refused, because the deck has two. Give the extra zones a grey fill and a name.
- Run `verify-diagram.mjs` on the recoloured copy: the contrast may have changed.

## Word figures

- Keep a short figure title and description in nearby document text.
- Use a caption field outside the image when the document needs numbering or cross-references.
- Provide alt text matching the SVG title and description.
- Check the image at 100% and page width. Confirm the caption, labels, and margins survive a PDF export when PDF is part of delivery.

## Placement note

SVG and PNG exports contain the diagram itself. They do not include editor controls or a decorative web-page header. Place the result as a picture (or as shapes, see above) and keep the source HTML or SVG beside the document for later edits.
