# Pictures and how full a page is

Written after a first draft that passed every check and still disappointed its reader: half of each page was bare, the
plots of the papers were pasted as they came, and simple shapes had been drawn by hand while three drawing skills stood by.

## The picture plan

Do this when the story stands and before any slide. Pick the layout of each page first (`page-layouts.md`): it says how many
pictures the page holds. Three pictures are the least, a study page shows 4 to 12, and each picture has its own box and
caption. They say different things: what happens and how it was measured, the whole and its detail, the thing and its
numbers. Look for them in this order: the old talk, the papers, a drawing by a skill, a screen or a map, an official mark. Icons come
last and do not count. Write existing ones under `Figures` and new ones under `Draw`, with the skill that makes them:

```
Figures: p2-fig3.png
Draw: garden-cutaway.svg = figures:lit-schematic, isometric cutaway of the rain garden with the tile layer opened
```

| The page needs | Skill |
| --- | --- |
| Equipment, an apparatus, a layered section, a site, how a part works inside | `figures:lit-schematic` |
| A process, a cycle, a mechanism as an idea, a comparison, a schedule | `figures:lit-diagram-drawer` |
| Numbers: a plot, a small multiple, a plot redrawn at slide size | `figures:lit-scientific-visualization` |
| The thing itself, a place or a scene nobody photographed | `3dscenes:3d-director` |

Load the skill with the Skill tool and follow it; reading about it is not enough. Several subagents may draw at once, one
skill and one picture each. Give every one of them:

- the message of the page and the one thing the viewer must see
- the size of the box in px, and the colours and font of `deck-tokens.json`
- text at 14 px or more at the size it is shown, in the language of the talk
- the facts it may use, with their ids; it may invent none
- the choices the skill would ask for (canvas slide, light, dense), so that it does not stop to ask
- no title, title block or credit line inside the picture: the slide has them

Then open the picture at the size of its box. Send it back when a label is small, a shape is a plain box where a real
form was wanted, or it looks less careful than the paper's own figures.

In `assets.json` the field `made` says who made it: `harvest`, `user`, the skill (`figures:lit-schematic`), or
`hand: why no skill`. `ledger` asks for it, refuses a drawing of more than 15 shapes written straight into a slide, and
prints the count. Hand work is for an arrow, a frame or a band laid over a picture.
A kit without a plant, a shell or a soil is no reason to leave the skill: it draws the missing part itself, in its own
style and under its own checks. `ledger` fails when more than a quarter of the drawings are by hand, unless the reason
says that the skill is not installed.

## A paper's own plot

A paper prints its plot for a column read at the desk: thin lines, small labels, a white field. On a slide that field is
the largest empty thing on the page. So a plot that shares its page with at most one other is redrawn with `figures:lit-scientific-visualization`
at the size of its box, and the redrawing adds what the speaker would point at: values at the points, a labelled band
for the range that matters, the threshold, the difference between two series, an inset for a crowded corner.

Every plot has all four spines (a closed frame), ticks inward and the same fonts and colours. `ledger` counts the sides of the
plots the skill drew; a plot that must stay open says why in `frame` in `assets.json`.

A paper's flow chart of plain boxes is not taken over: let the drawing skill show the real thing at each step, the heap, the
furnace, the garden.

A board of many figures keeps the papers' own plots, small and whole: the audience sees the work itself. Only the redrawn
ones have to look alike.

The numbers must be written down before the plot is drawn. In this order:

1. a table, the text, or the user's data
2. a vector plot, which harvest keeps as SVG or the PDF holds: its points, bars and error bars are coordinates. Take two
   axis ticks as the scale, compute the values, and lay the new plot over the old one to see that they coincide
3. a plot that exists only as pixels: no values can be taken. Show the original larger and set notes beside it

Keep the computed values in a CSV in `assets/`. Keep every series, unit, error bar and any broken or cut axis. The source
line says "redrawn from", with the figure number. Leave a plot as it is when its look fits and its field is full.
Photographs, micrographs and maps are never redrawn.

## How full

A talk for people of the field carries its evidence on the page. In a finished talk that its owner had accepted, 74 to 88 %
of the body held something on every page, with 4 to 12 pictures and some 500 to 700 letters on a usual one, most of them at
13 to 16 px. The disappointing draft held about 50 % and 150 letters.

A usual content page has, from large to small:

1. the main figure or the board of figures, as large as the labels need
2. cards with a clear edge that hold the text; no loose text on the bare page
3. how it was obtained: sample, condition, count, what the error bars mean
4. two to four key values with their unit and what they compare with
5. a closing band that says what follows from it

Take all of it from the papers and the facts list. Repeating the title, a larger number or a tinted empty box fills
nothing. When the material is truly thin, join two pages instead of stretching them.

`check` reports THIN under `Profile: academic`: under 70 % of the body in use or under 300 letters
outside the pictures; the accepted talk never fell below either. It counts area, not worth: look at the page. "The plot has a white field" is no reason to accept it; every plot page of the accepted talk passed.
When more than a quarter of the pages ask for an exception, none is given.

Common gaps and what belongs there: the bare corners of an isometric drawing take a detail or a labelled section; the room
under a short card takes the condition, the count and the meaning of the error bars; beside two plots stand a photograph of
the sample or the setup. A second picture that shows the same thing as the first, such as a cutaway beside the paper's
section of the same layers, is not evidence: enlarge the better one and use the room for another.

One new drawing carries one page. It may return once, small, as a reminder; on a third page it is wallpaper.
