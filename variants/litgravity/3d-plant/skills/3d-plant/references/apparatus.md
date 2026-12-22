# Lab apparatus

A bench-top rig (a view cell with a chiller and a gas feed, an adsorption column, a gas mixing manifold) is built from
the lab parts library in `parts/lab/` instead of the process library, on a bench instead of a skid frame. Pass `--lab`
to `layout.mjs` and `route.mjs`; `size.mjs`, `check-plant.mjs` and `export.mjs` need no flag (the assembly records that
it is a lab rig).

    node P/skills/3d-plant/scripts/size.mjs plant.json --out sized.json --assumptions assumptions.md
    node P/skills/3d-plant/scripts/route.mjs sized.json --lab --out asm

What changes in lab mode:

- Lines are tube (3/8 in default, 1/8 to 1/2 in in the table), bent at 1.5 times the tube's minimum radius and refused
  below it (`lab.tube-run`).
- Pieces stand 150 mm apart on a bench (1800 x 750 x 900 mm at least, up to 4000 x 1200); gas cylinders, the chiller and
  the fume hood stand on the floor beside it (`references/layout-and-routing.md`).
- There is no handwheel height rule.
- Lines that carry no process fluid (a chiller's hose pair) route between hose barbs. A line the drawing marks as a hose
  is rendered as a sagging rubber hose with clamps; in the STEP it stays a rigid tube, and the reply says so.

## Kinds the library carries

| Lab kind | What it is |
| --- | --- |
| `lab.view-cell` | high-pressure stainless view cell (about 0.4 L, 316): base plate, bolted top cover, two opposed sapphire windows in bolted retainers, jacket sleeve with two barbs; ports top, top-left, top-right, bottom, thermowell, jacket-in, jacket-out |
| `lab.view-cell-bath` | the view cell sunk in a clear, open water bath with a closed cooling coil on two hose barbs |
| `lab.jacketed-glass-reactor` | jacketed round-bottom borosilicate reactor (about 1.3 L) with lid necks and an overhead stirrer; ports jacket-in, jacket-out, inlet, vent, tc |
| `lab.syringe-pump` | high-pressure syringe pump (260 mL class), suction and discharge on the barrel end cap |
| `lab.gas-cylinder-2stage` | cylinder (10, 20, 40 or 50 L, by the volume on the drawing; 40 L is size 1A) with CGA valve and two-stage regulator; paint follows the gas code (CH4 and H2 red, N2 black, CO2 grey, He brown, Ar and O2 green) |
| `lab.regulator` | single-stage regulator, 1/4 in, with a dial gauge |
| `lab.mfc` | thermal mass flow controller, 1/4 in compression ends, signal port on the connector |
| `lab.needle-valve`, `lab.ball-valve-mini`, `lab.check-valve`, `lab.relief-valve` | the lab-size valves |
| `lab.compression-fitting`, `lab.tube-run` | two-ferrule union or tee; a bent tube along a path |
| `lab.pressure-transducer`, `lab.thermocouple` | stainless transducer with a 1/4 in NPT stub; type K sheathed thermocouple |
| `lab.daq`, `lab.analyser` | benchtop data acquisition unit and gas analyser |
| `lab.chiller`, `lab.circulating-bath` | refrigerated chiller (12 L bath) and heated circulating bath |
| `lab.chiller-lowtemp` | floor-standing low-temperature circulating chiller on castors, 405 x 550 x 675 mm |
| `lab.gc-7890` | bench gas chromatograph with oven door, inlets and keypad, outside size of an Agilent 7890; no logo |
| `lab.pressure-gauge` | dial pressure gauge on a stem |
| `lab.bench`, `lab.fume-hood`, `lab.stand`, `lab.clamp` | furniture: bench, fume hood shell, retort stand, boss head with clamp |

## From a drawing's kinds to lab kinds

`parts/lab/kind_map.py` maps each lit-schematic kind to a lab kind, using the equipment's own words (`name`, `tag`,
`info`) where the kind alone does not decide:

| Drawing kind | Lab kind |
| --- | --- |
| `gas.cylinder` | `lab.gas-cylinder-2stage` |
| `pump.positive`, `pump.metering` | `lab.syringe-pump` |
| `flow.mfc` | `lab.mfc` |
| `valve.ball`, `valve.plug` | `lab.ball-valve-mini` |
| `valve.needle`, `valve.globe`, `valve.globe.diaphragm` | `lab.needle-valve` |
| `valve.check` | `lab.check-valve` |
| `valve.safety` | `lab.relief-valve` |
| `valve.regulator`, `valve.backpressure` | `lab.regulator` |
| `vessel.jacketed` | `lab.view-cell`; `lab.jacketed-glass-reactor` when the words say reactor, glass or borosilicate |
| `vessel.column` | `lab.stand` |
| `package.unit` | by words: view cell to `lab.view-cell-bath`; syringe to `lab.syringe-pump`; cylinder to `lab.gas-cylinder-2stage`; chromatograph to `lab.gc-7890`; low-temperature to `lab.chiller-lowtemp`; chill or refrigerat to `lab.chiller`; bath, thermostat or circulat to `lab.circulating-bath`; analyser, spectrometer, GC or MS to `lab.analyser`; DAQ, logger to `lab.daq`; else `lab.daq` |
| `instrument.discrete-field` | by tag letters: PT, PIT to `lab.pressure-transducer`; PI to `lab.pressure-gauge`; TT, TI, TE, TIT to `lab.thermocouple` |

Schematic ports map to lab ports per kind (a view cell's `right@...` port to its thermowell, `left@...` to its bottom
port, `jacket-in` to `jacket-in`, and so on); the table is `PORT_MAP` in the same file.

## What has no lab part

`kind_map.py` keeps this list so the gap is visible: DCS or panel bubbles (no hardware) and `line.filter` (no inline filter in the lab set). A buffer vessel
(`vessel.vertical`) has no lab part either and is built with the process part, on legs, at its size. An off-page, vent, drain or utility terminal has no lab part of its own: the assembler ends the tube on a bulkhead plate
on a post (`lab/terminals.py`), so no tube stops in mid-air. A drawing item with no part stops the layout with exit 5 naming the tag. Say so
and offer to add the part; never substitute a different one silently.

## Simplified in the lab parts

The gas cylinder is a solid body, bolts are modelled as heads only, and the view cell's jacket is a sleeve. They are
exact solids, but the lab parts are shapes of the right size and type, not a manufacturer's model.

## Examples

`examples/hydrate-gc` is the fullest one: the cell stands in a water bath, a low-temperature chiller cools the bath through
two hoses and a gas chromatograph samples the gas phase. `examples/hydrate-view-cell` (a view cell with chiller jacket, MFC gas feed, syringe pump and DAQ) assembles on a bench
and passes the gate, and so do `examples/gas-mixing-manifold` and `examples/adsorption-rig` (`examples/README.md`).
