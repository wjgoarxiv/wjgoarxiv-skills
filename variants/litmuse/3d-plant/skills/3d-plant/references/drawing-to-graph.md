# From a drawing to plant.json

Everything 3d-plant builds comes from one file, `plant.json`. There are two ways to get it.

## A drawing made with lit-schematic (SVG)

Run `node P/skills/3d-plant/scripts/from-svg.mjs drawing.svg --out plant.json`. The kit writes the
equipment, tags, ports, line numbers and connections into the SVG as data, so nothing is guessed:
the script matches every line end to a port by its position on the sheet and lists the inline items
in flow order. Exit 2 lists each line end it could not resolve. Fix those in the drawing, not in the
JSON, so the drawing and the model stay one source.

## A drawing that is only a picture (PNG, JPEG, PDF page, scan, photo of a sketch)

Read it yourself and write `plant.json` by hand, in the same shape:

1. **Sheet.** Set `sheet` to the picture size in pixels (`{ "x": 0, "y": 0, "w": 3508, "h": 2480 }`).
   Every coordinate after this is in pixels.
2. **Equipment first.** One entry per tagged item: `id` = `tag`, `kind` from the lit-schematic kind
   list (`vessel.vertical`, `pump.centrifugal`, `exchanger.shelltube` …), `box` around the symbol,
   `name` and `info` from the equipment list or the text beside it (capacity, material, pressure:
   the sizing step reads these). Give each port you can see a name and a point.
3. **Lines.** One per drawn line between two items: `number` exactly as written (`2"-CW-201-A1`),
   `from` and `to` as `{ "ref": "<id>", "port": "<name>" }` or `{ "ref": "tap:<line id>" }` for a
   branch, `items` the inline valves and instruments in flow order, `path` the line's corner points.
4. **Inline items, instruments, terminals.** As for equipment; untagged valves get ids `I1`, `I2`.
   Three cases that are easy to get wrong (measured on the worked examples, where they caused almost
   every missed connection):
   - **Instrument taps are process connections.** The thin line from a pipe or vessel to a pressure,
     temperature or level instrument (PI, PT, TT, LT …) is `"kind": "connection"`: it is real tubing
     and gets built. Only the dashed or marked lines between instruments, controllers and actuators
     are `signal-*`.
   - **A relief valve sits between two lines.** The line from the protected equipment (or a tap on its
     line) ends at the PSV's `inlet`; a second line leaves its `outlet` to the vent, flare, drain or
     back to a vessel. Do not put the PSV inline on one line.
   - **Shafts belong to the machine.** A motor or turbine coupled to a pump or compressor is drawn
     touching it or with a short shaft line. For a motor on a compressor, write that link as a
     `"kind": "signal-mechanical"` line from the motor's `shaft` to the compressor's `drive`, so that the
     two are built on one shaft line; for any other machine leave it out of `lines`.
   - **Terminals by what flows, not only by shape.** Feeds and products leaving the plot are
     `terminal.offpage`; steam, condensate, cooling water and other utility supplies and returns are
     `terminal.utility`. When the shape and the meaning disagree, follow the label and mark it
     uncertain.
5. **Confidence.** Anything you are not sure of (a smudged tag, a line that crosses others, a symbol
   you can only guess) gets `"confidence": 0.5`. Never fill a gap silently.

Then show the confirmation sheet and wait:

```bash
node P/skills/3d-plant/scripts/overlay.mjs plant.json drawing.png --out overlay.svg
```

It draws what you read over the picture, with uncertain items dashed red and a list of every line
end. Send the user the rendered sheet and ask them to confirm or correct it. Build nothing until they
do. A host that cannot show images gets the list of line ends as text instead.

## How well pictures are read

`scripts/lib/compare.mjs` scores a picture-read graph against a true one: recall and precision of
tags, of process connections (end to end, port names ignored) and of the inline sequence on each
numbered line, with the missing and extra items named. The worked examples carry both their SVG and
their PNG, so the reading can be measured on them.

Next: `sizing-and-standards.md` (every dimension the drawing leaves open), then `layout-and-routing.md`.
