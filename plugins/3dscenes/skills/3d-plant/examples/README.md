# Worked examples

Ten drawings made with the figures plugin's `lit-schematic` skill, each with its `build.mjs` (the program that drew
it), the SVG and a PNG. Eight are P&IDs or PFDs and also carry the `plant.json` that `from-svg.mjs` reads from the SVG.
Every flow, pressure, set point and capacity on them was invented for the example; none is a real design.

| Folder | Drawing | Counts in `plant.json` (equipment, inline, instruments, terminals, lines) | What it exercises | How far it has been taken |
| --- | --- | --- | --- | --- |
| `dosing-skid` | P&ID of a sodium hypochlorite dosing skid, A3 | 4, 15, 5, 5, 18 | The reference run: tank, duty and standby metering pumps with check and isolation valves, a calibration column, a relief valve, PVC-U Schedule 80 lines, a level loop | Whole loop: graph, sizing, assembly, gate (planted faults caught), STEP export with re-import, renders (hero, operator, macro) |
| `filtration-skid` | P&ID of a duty and standby cartridge filtration skid, A3 | 3, 13, 4, 6, 16 | Two like filter housings side by side (layout R2), vents and drains, a differential-pressure transmitter across the pair | Graph, sizing, assembly, gate, STEP export |
| `co2-compression` | P&ID of a two-stage CO2 compression train, 594 x 340 mm | 8, 13, 10, 9, 33 | Compressors, knock-out drums, an inter-cooler and an after-cooler, a spillback loop, relief, cooling-water temperature loops, stainless gas lines | Whole loop: as the dosing skid; the interstage line rises about 5 m (valid, ugly) |
| `distillation-pfd` | PFD of a benzene-toluene column, 420 x 335 mm | 7, 3, 6, 10, 27 | A tray column with reboiler, condenser, reflux drum and two pumps, three control loops, stream terminals, a stream table; a PFD carries fewer inline items than a P&ID | Graph, sizing, assembly, gate, STEP export |
| `gas-mixing-manifold` | P&ID of a three-gas mixing manifold, A3 | 5, 15, 6, 1, 13 | Three cylinders, each through a block valve, regulator, mass flow controller and check valve into one manifold, a buffer vessel with PT and PSV, a gas analyser: a bench rig (`--lab`) | Graph, sizing, assembly on a bench, gate, STEP export (`--lab`); the buffer vessel is the process part |
| `hydrate-gc` | P&ID of a gas hydrate bench with real part shapes, A2 | 6, 15, 4, 3, 19 | The hydrate rig as a lab would build it: the view cell sunk in a water bath, a low-temperature chiller on two rubber hoses, a gas chromatograph on the gas phase, each part a front projection of the 3D model on its line | Whole loop on a bench (`--lab`), then part outlines back onto the P&ID |
| `reactor-feed-train` | P&ID of a reactor feed train with real part shapes, A2 | 4, 9, 6, 6, 18 | Feed tank, centrifugal pump, shell-and-tube heater and stirred reactor with a level loop, a temperature loop and a relief valve: the same outline loop at plant scale | Graph, sizing, assembly, gate, STEP export, then part outlines back onto the P&ID |
| `hydrate-view-cell` | P&ID of a gas hydrate high-pressure view cell rig, A3 | 5, 13, 4, 3, 17 | Lab apparatus: CH4 cylinder, two-stage regulator, MFC, syringe pump for water, a view cell in a chiller-fed jacket, PT and TT, PSV and vent, a DAQ taking the signals | Whole loop on a bench (`--lab`) |
| `adsorption-rig` | Two-panel journal figure of a breakthrough adsorption apparatus: flow schematic and an isometric cutaway of the packed column | none (not a P&ID) | The picture path: a drawing that `from-svg.mjs` refuses and that is read by eye and confirmed on an overlay (`references/drawing-to-graph.md`) | Read by eye, then assembly on a bench, gate, STEP export (`--lab`) |
| `heat-exchanger` | Isometric window cutaway of a shell-and-tube heat exchanger | none (not a P&ID) | The picture path for a single machine: one equipment item, no lines to route | Read by eye, then assembly, gate, STEP export |

All ten pass the round-trip gate with no finding; what is still warned about is listed in
`references/layout-and-routing.md`. The renders of the dosing skid, the CO2 train and the view cell also went through
look rounds with a user and were accepted.

## Running one

    node P/skills/3d-plant/scripts/from-svg.mjs P/skills/3d-plant/examples/dosing-skid/pid-dosing-skid.svg --out work/plant.json
    node P/skills/3d-plant/scripts/size.mjs work/plant.json --out work/sized.json --assumptions work/assumptions.md
    node P/skills/3d-plant/scripts/route.mjs work/sized.json --out work/asm
    node P/skills/3d-plant/scripts/check-plant.mjs work/asm --against work/plant.json

`hydrate-gc` and `reactor-feed-train` come in both styles: `pid-<name>.svg` is the sheet with symbols, which the loop reads, and
`pid-<name>-outlined.svg` (with the PNG) is the same sheet with the parts as front projections. To make the second from the first:

    node P/skills/3d-plant/scripts/outlines.mjs work/asm --plant work/plant.json --out work/outlines
    node <lit-schematic folder>/scripts/outlines.mjs pid-<name>.svg --parts work/outlines --out pid-<name>-outlined.svg

`P` is the plugin's folder. `route.mjs`, `check-plant.mjs` and the first `outlines.mjs` need the CAD kernel, fetched on first
use (see `SKILL.md`). Rebuild a
drawing with `node build.mjs <out dir>` in its folder (it imports the figures plugin's kit from the same repository).
