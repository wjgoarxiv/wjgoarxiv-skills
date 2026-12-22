# Sizing and standards

`size.mjs` gives every part of `plant.json` real dimensions. A value comes from the drawing, or from a table in
`data/standards.mjs`, or from a named rule; each value that is not on the drawing is written to `assumptions.md` with
the rule that produced it. The tables are published dimensions entered as plain facts. A size outside them is refused
with exit 2, never extrapolated.

    node P/skills/3d-plant/scripts/size.mjs plant.json --out sized.json --assumptions assumptions.md

## What the drawing can say

`readInfo` reads the equipment's `info` lines (the text beside the symbol in the drawing):

| Written as | Becomes |
| --- | --- |
| `2.5 m3`, `500 L`, `1 L` | volume |
| `0-40 L/h`, `12 m3/h`, `30 L/min` | flow (stored in m3/h) |
| `6 barg`, `15 MPa`, `atmospheric` | design pressure |
| `DN 1800 x 24 m`, `DN 600` | vessel diameter, and its tangent-to-tangent length |
| `26 mm ID` | bore |
| `120 m2` | exchanger area |
| `11 kW` | shaft power of a pump, compressor or motor |
| `7 x 40 in cartridges` | the least straight height of a filter housing |
| `SS316`, `316L`, `SS304`, `HDPE`, `PVC`, `PP`, `carbon steel`, `CS`, `borosilicate` | material; `CS shell, SS316 tubes` is a carbon steel exchanger |

A line number such as `1"-NAOCL-102-P1` is read as size in inches, fluid code, sequence and piping class.

## Rules, by what is being sized

| Part | Rule | Ledger row |
| --- | --- | --- |
| Equipment material | the drawing's word, else SS304 | "no material on the drawing" |
| Vessel with a diameter | the diameter as the outside of the shell; its length from the drawing, else from the volume, else from the proportions as drawn | diameter basis, height |
| Vessel with a volume alone | diameter from the volume at the height-to-diameter ratio of the symbol as drawn (clamped 0.5 to 10); a horizontal drum at a length of three diameters | height to diameter, length to diameter |
| Vessel with neither | 1000 mm diameter at the drawn proportions | diameter |
| Gas cylinder | the common cylinder nearest the volume: 10 L (140 x 900 mm), 20 L (204 x 850), 40 L (229 x 1180, also without a volume), 50 L (229 x 1480) | cylinder |
| Pump | below 0.5 m3/h a small metering class (300 x 200 x 260 mm), else a baseplate with motor by shaft power, the smallest (900 x 400 x 450 mm, or 700 x 400 x 500 when it is not centrifugal) without one | footprint |
| Compressor, motor | a skid or a motor frame by shaft power; a motor takes the power of the machine it drives | footprint |
| Shell-and-tube exchanger with an area | tubes of 19.05 mm on a 25.4 mm triangular pitch in one pass, the shortest of 2.44, 3.66, 4.88 and 6.1 m that makes the shell at least six diameters long, the next standard shell up, and 1.5 diameters of length for the heads. Geometry only: no heat balance | shell |
| Shell-and-tube exchanger without one | 12 in by 8 ft shell (324 mm x 2440 mm) | shell |
| Any other equipment kind | a 600 x 600 x 1200 mm package envelope | envelope |
| Process line | OD and wall from the NPS in its number; material and schedule from the fluid code (table below) | material and schedule |
| Line without a number, or an instrument connection | 3/8 in stainless tube | size |
| Valve or inline item on a pipe | face-to-face from B16.10 where the table has it, else 2.4 x OD + 60 mm (a valve body) or 3 x OD, at least 120 mm (other items) | length |
| Flanged ends | class 150 B16.5 flange | end connection |
| Inline item on a line below NPS 1/2 | threaded NPT ends, length 4 x OD, at least 50 mm (B16.5 starts at 1/2 in) | end connection |
| Inline item on a tube | 60 mm | length |

Material and schedule by fluid code when no piping class table is available:

| Fluid code | Material and schedule | Reason in the ledger |
| --- | --- | --- |
| NAOCL, HCL | PVC-U Schedule 80 | hypochlorite and hydrochloric acid attack steel |
| NAOH | carbon steel Schedule 80 | caustic service |
| CW | carbon steel Schedule 40 | cooling water |
| STM | carbon steel Schedule 80 | steam |
| CO2, N2 | stainless 316, 10S | gas service |
| anything else | carbon steel Schedule 40 | "no rule for fluid" |

A row never says the drawing lacks a value it gives. On a lab bench the ledger that travels with the assembly names the bench
parts and tubes that were built in place of the plant rules (`benchLedger` in `size.mjs`).

Nozzles take the size of the line that ends on them, no wider than half the shell; an instrument connection gets a nozzle of 2 in
at most. Pump nozzles are one or two sizes under their lines, joined by reducers, as is usual.

A plastic line also gets the steel support span with a ledger row that says plastic pipe needs the maker's shorter span.

## The tables

| Table | Standard | Range | Used for |
| --- | --- | --- | --- |
| Pipe OD and wall by schedule (10S, 40, 80) | ASME B36.10M and B36.19M; PVC-U to ASTM D1785 shares the OD and the Schedule 40 and 80 walls | NPS 1/8 to 12 | line pipe |
| Flanges, weld neck, raised face (1.6 mm) | ASME B16.5 class 150 | NPS 1/2 to 8 | inline items, nozzles |
| Flanges | ASME B16.5 class 300 | NPS 1/2, 3/4, 1, 1-1/2, 2, 3, 4, 6 | carried in the table; `size.mjs` assigns class 150 and says so |
| Valve face-to-face, class 150, flanged | ASME B16.10 | gate and ball NPS 1/2 to 6; globe and check 1/2 to 6; butterfly 2 to 8 | inline valves |
| Long-radius 90 degree elbow and straight tee, centre to end | ASME B16.9 | NPS 1/2 to 8 (not every size) | routing |
| Instrument tube OD, wall and minimum bend radius | typical hand-bender values | 1/8, 1/4, 3/8, 1/2 in | lab and instrument lines |
| Suggested support span, steel pipe, water service | ASME B31.1 Table 121.5, interpolated | NPS 1 to 12 | support spacing; 1 m for tube |

Valve types without their own table borrow one (needle, diaphragm, angle and the regulator family size as a globe
body; plug and three-way as a ball body) and the ledger says "sized as a ... valve body".

## What is refused

- A line size that is not a standard NPS in the pipe table (7 in, for instance): `size: NPS 7 is not a standard pipe size`.
- An inline item whose NPS has no class 150 flange in the table (above NPS 8): `no class 150 flange for NPS ...`.
- A graph that does not validate (duplicate tag, a line that names an unknown item).

Both refusals exit 2 and name the value. The fix is the drawing or the line number, not an entry in the table.

## What a reply says about sizes

Count the ledger rows and name the ones that decide the model: the vessel diameters, the line materials and the end
connections. State that none of them is a design: they are the typical or standard value for the stated rule, for an
engineer to confirm. The parts library reads the same numbers from `parts/standards.py`, a copy of these tables with
the hub and raised-face figures the Node table does not carry.
