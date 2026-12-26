# The PowerPoint file

`deck.mjs convert <deck>` writes `out/deck.pptx` and checks it. `deck.mjs deliver <deck>` does that, prints the
PDF, puts `발표.pptx`, `발표.pdf` and `글꼴/` into `전달/`, and opens the file in PowerPoint for Mac when it is there.
Files that already stand in `전달/` move to `전달/이전판/`, because somebody may have edited them.

## What stays editable

| On the page | In PowerPoint |
| --- | --- |
| text, also inside an SVG | text at the same place; the title is a real title; lists keep their marks |
| boxes, borders, one linear gradient, soft shadow | shapes, one group per card |
| PNG and JPEG pictures | the original file, cropped, with its alt text |
| SVG drawings, CSS patterns, masks, filters | a picture at four times the size |
| turned or vertical text | a picture; `convert` lists each one |
| `Say` and `Bridge` in `story.md` | speaker notes |
| `data-in`, `data-step`, films, `data-at` | entrances within 0.35 s, a film that starts by itself, highlights that follow the film |

The HTML stays the source. After the user has edited the PowerPoint file, ask before you convert again, and
carry their edits into the HTML first.

## What the check refuses

Missing text, a title that is not a title, a picture without alt text, notes that differ from `story.md`, a
font that is not in the file, a transition, a shape without an entrance, a film that does not start, a doubled id, an author name, a path
of this computer, and every word or picture listed in `private.json`.

## Fonts

PowerPoint for Mac draws with the fonts inside the file, also on a computer without them. This was tried with
a font under a name that no computer has. `글꼴/` holds the same files for a PowerPoint that ignores them.
Windows was not checked: `deliver` prints that, and you say so when you hand the file over.

## In PowerPoint

- One key press leaves every page, also while a film plays.
- `deliver` ends with 2 when PowerPoint is missing or busy. The files are there; tell the user what was not checked.
- PowerPoint for Mac can draw thin light lines between shapes in its own PDF export. The slides do not have them,
  so hand over the PDF that `deliver` made.
