# Layout, routing and the round-trip gate

These are the rules the code applies today, with the constants it uses. They are plausibility rules for a layout a
fabricator would recognise. Flow, pressure drop, NPSH, stress and piping-code checks lie outside them, and the reply
says so.

    node P/skills/3d-plant/scripts/layout.mjs sized.json [--parts parts.json] [--lab] [--out layout.json]
    node P/skills/3d-plant/scripts/route.mjs  sized.json --out asm [--layout layout.json] [--parts parts.json] [--assumptions assumptions.md] [--lab]
    node P/skills/3d-plant/scripts/check-plant.mjs asm --against plant.json [--no-geometry] [--strict] [--json report.json]

`layout.mjs` asks the part probe (the CAD kernel) for each part's box and ports, then places the equipment and writes
`layout.json` (every piece with its position, rotation and the rule each placement came from). `route.mjs` runs the
same layout when it is given none, routes every line, and builds the assembly. Units are millimetres, X runs left
to right as the drawing's flow does, Y runs from the bottom of the drawing to its top, Z is up.

## Layout rules

| Rule | What it does | Constant |
| --- | --- | --- |
| R1 | Flow runs left to right in the order of the drawing's x positions. Pieces whose x ranges overlap (within 3 % of the sheet width) form one column. | |
| R2 | Inside a column, pieces stack by the drawing's y order, top of the drawing toward +Y; the largest one stands with its own axis on the flow line. A duty and standby pair of like pieces (areas within 1.3 times) is centred on the flow line, side by side. | |
| R3 | A pump or compressor stands beside the vessel that feeds its suction: its column moves to follow that vessel's. A small vessel tapped from that suction line (a calibration column, under 20 % of the footprint) joins the vessel's column. A reboiler, an exchanger fed from a tower's bottom that returns to that tower, stands in the column next to it. | |
| R4 | Clear space between footprints, widened between two columns when the lines that join them need a longer straight run for their valves and fittings. | 1000 mm on a skid, 150 mm on a lab bench |
| R5 | A vessel outlet stands at least this far above the suction of the pump it feeds; a vessel that is too low is lifted on a plinth in 50 mm steps. A rule of thumb for suction head, not an NPSH calculation. A plinth is one pier, or one pier under each foot when a pipe leaves a downward nozzle between separate feet. | 500 mm |
| R6 | A frame carries the set: a skid frame beyond the outermost footprint, or a lab bench. Off-page and utility terminals sit on the frame's end faces, sources on the left, sinks on the right, with room for a mating flange, a spool and two elbows, and for the line's valves and strainer when they stand between the end and a nozzle that faces it. | 400 mm margin; skid frame 150 mm high; bench 1800 x 750 x 900 mm minimum, at most 4000 x 1200 |
| R7 | A motor whose `shaft` the drawing joins to a compressor's `drive` (a `signal-mechanical` line) stands on the compressor's shaft line, the shaft tips joined by a disc coupling. The lower of the two is lifted on a plinth. The other rules place the pair as one piece. | 4 mm between the tips |
| R8 | A condenser, an exchanger fed from the top of a tower, stands with its outlet above the inlet of the drum it drains into. A piece lifted by more than 1 m stands on two tied steel trestles, not on a concrete plinth. | 500 mm fall |

On a lab bench, gas cylinders (`lab.gas-cylinder-2stage`), the chillers and the fume hood stand on the floor beside it;
a floor piece that would stand inside the bench footprint moves out to the nearer end, and floor pieces stand clear of
each other. Every other piece stands on
the bench top (`references/apparatus.md`).

Exchanger saddles, vessel skirts and legs are made tall enough that a downward nozzle leaves room for its flange, reducer
and elbow above the deck (`under` in `parts/process/_kit.py`).

The layout stops with exit 5 when a drawing item has no part in the library.

## Routing rules

The router searches orthogonal routes on a lattice of corner points (A*, corners cost a penalty, the search is capped
at 400,000 states with one bounded greedy retry). The gate checks each rule below again on the finished model.

- Every segment runs along X, Y or Z.
- Every turn is a B16.9 long-radius elbow of the line's size. A tube line bends at 1.5 times the tube's minimum radius,
  and a bend below the minimum is refused.
- Inline items stand on the line in the drawing's order, each at its face-to-face length, with mating flanges.
- A tap is a tee on its parent line, between the same two items the drawing puts it between.
- Two lines that tap each other at the same point of the sheet are joined end to end: the one more taps hang on is routed
  first and the other starts at its open end.
- A pipe support stands under a horizontal pipe at least every B31.1 table span (1 m for tube), kept 80 mm (25 mm on tube) from the end
  of a pipe piece. Where another part is in the way the post stands 200 to 360 mm beside the pipe and carries it on an arm. On a bench it stands
  behind the pipe when it can (up to 520 mm), so it hides no instrument, and it keeps 160 mm away from the end of a vent or off-page line. An upright
  pipe within reach of a tower is held by brackets on the tower's shell, at the same span.
- Above 6 m a pipe costs five times its length unless a tower stands within 1 m of it, so a line to a high nozzle crosses the
  plant low and climbs beside the tower.
- A valve handwheel stands 0.9 to 1.5 m above the floor: the run that carries the valve is raised or dropped to it.
  Lab rigs have no handwheel rule.
- A pipe keeps 25 mm clear of the next part. Pipe centre lines stay below 3.5 m, or higher where a part's own ports are.
- A search looks near the two ends first. When what it finds there is much longer than the distance to cover, wider areas
  are searched too and the better route is kept.
- When a part that another line mounted (an instrument, a gauge) boxes a line in, the routing starts again with that part
  150, then 300, then 600 mm further off.
- When another line took the room in front of a nozzle, the routing starts again with that nozzle's room kept free until its
  own line is routed.
- When no route exists, the run stops with exit 5 naming the line and the part that blocks it.
- After the build, every pair of parts that is not joined is tested for overlap with an OpenCascade boolean (bounding
  boxes first); any common volume is a clash and exits 5.

A span or handwheel problem the router could not solve (a port height that leaves no choice, no clear place for a
support) is recorded in `assembly.json` as a finding on that line and listed by the gate as a `warn`. It stops the
gate only with `--strict`.

## The gate

`check-plant.mjs` rebuilds the graph from the assembly (parts by tag, pipe runs by what their pieces are joined to,
inline items in the order a walk along each run meets them) and diffs it with `plant.json`. It trusts the joins and the
boxes; the plan's own list of elements is not consulted. Output is one line per finding: `FAIL <rule> <text>`,
`warn <rule> <text>`, `note <rule> <text>`, then a verdict line. Exit 0 pass, 5 for any FAIL (or any warn with
`--strict`), 2 usage, 3 the geometry job failed. `--no-geometry` skips the STEP read-back and the clash recompute.

| Rule | It fires when | What it means for the reply |
| --- | --- | --- |
| `missing-part` | a drawing item that is built is absent from the model | a symbol was dropped; name it |
| `extra-part` | the model holds a part the drawing lacks | a stray part from the builder |
| `part-kind` | the part's kind differs from the drawing's | wrong symbol mapped |
| `tag-plate` | a plate reads another tag than the drawing | tag text wrong |
| `line-missing` | a drawing line has no pipe | line left out; the reason is printed when known |
| `line-number` | the line number in the model differs | numbering lost |
| `line-split` | one line's pipe is in unjoined pieces | ports unconnected along the run |
| `line-unconnected` | the pipe is unjoined to an end the drawing names | a connection is missing |
| `line-extra-end` | the pipe is joined to something the drawing does not join it to | a wrong connection |
| `reach` | no end of the pipe lies on its port, or on the line it taps | the geometry misses its target |
| `item-off-run` | an inline item is in the model but off this line's pipe | misplaced valve |
| `item-extra` | an item stands on the pipe that the drawing puts elsewhere | misplaced valve |
| `item-order` | inline order differs from the drawing | swapped valves |
| `clash` | two parts that are unjoined overlap (OCCT common volume, recorded and recomputed from the STEP) | name both parts |
| `clearance` | two equipment footprints stand closer than 1 m (150 mm on a bench) | maintenance clearance |
| `shaft` | the drawing joins a motor to a machine and no coupling joins them in the model | the drive is missing |
| `handwheel` | a handwheel sits outside 0.9 to 1.5 m | warn when the router recorded it |
| `span` | an unsupported length exceeds the table span | warn when the router recorded it |
| `step-name`, `step-solids`, `step-box` | the STEP differs from `assembly.json` in names, solid count or boxes (0.5 mm) | the file would mislead the engineer |
| `step-invalid` | a solid reads back from the STEP as an invalid B-rep | warn, with the part named |

The gate prints notes without failing: signal lines (electric and mechanical), shared-display instruments and logic
blocks carry no solid by design.

## Findings seen on the worked examples

Read these before promising a clean result.

- All eight worked examples pass the gate with no finding, and every solid in their STEP files reads back valid.
- Five of them carry `span` warnings, one to six each: runs the router found no clear place to support, most of them a
  little over the table span. The longest is a compressor line, 5.0 m against 3.7 m. Read them out in the reply;
  an engineer adds a support or a hanger there.
- The column's overhead and reflux lines run down the tower on brackets and cross the plant low.
- On the bench, gas cylinders have no strap or rack, and valves and flow controllers hang on their tube between stands.
- The skid frame is a flat frame with a 6 mm deck plate on top (checker plate in the render), so every foot stands on it; platforms and ladders are left out.
- Small vessels stand on outrigger legs and tall ones on a skirt or legs; a plain tank stays plain.

Planted faults and what catches them: a removed valve (`missing-part` and `line-split`), swapped inline order
(`item-order`), an unconnected line (`line-unconnected`), a clash (`clash`), a wrong tag plate (`tag-plate`).
