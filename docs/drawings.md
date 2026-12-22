<p align="right"><b>English</b> · <a href="drawings_ko-KR.md">한국어</a></p>

# Nine drawings and their 3D models

Each drawing below was made with `lit-schematic` (figures plugin). Beside it is the 3D model that `3d-plant` (`3dscenes` plugin) built from it. Click a picture to open the full file. Back to the [README](../README.md).

All values on the drawings (flows, pressures, set points, sizes) are invented examples. A model shows the layout and the parts; it is not a hydraulic, stress or code-compliance design. Apart from the hydrate view cell and the reactor feed train, the model pictures are early plain views, taken before some small later fixes to the models. The files for each example are in the [examples folder](../plugins/3dscenes/skills/3d-plant/examples/).

## Hydrate view cell

| P&ID | Isometric |
| --- | --- |
| [![P&ID with rendered equipment on the process lines: methane cylinder, two regulators, mass flow controller, syringe pump, view cell inside a clear water bath, chiller on two rubber hoses, gas chromatograph and data logger.](assets/examples/view-cell-1-drawing.webp)](assets/examples/view-cell-1-drawing.webp) | [![Isometric line drawing of the same rig with a tag on every item and a parts table.](assets/examples/view-cell-2-model.webp)](assets/examples/view-cell-2-model.webp) |

A lab rig on a bench. Methane from a cylinder and water from a syringe pump go to a high-pressure view cell, which stands in a clear water bath. A chiller cools the bath through a closed coil and two rubber hoses. A gas chromatograph takes a sample from the head of the cell, and a relief valve opens to a vent. The chiller and the chromatograph follow published outside dimensions (Jeio Tech HL-10 and Agilent 7890); the shapes are our own and carry no logos.

The 3D model was built from the lines and tags of this P&ID. The equipment pictures on the P&ID, the isometric and the render all come from that model, so a tag means the same item in all three. Below, the left part is the line drawing and the right part is the render, from the same camera:

[![One picture split in two: the left part is a line drawing of the cylinder and syringe pump, the right part is the render of the chromatograph, the view cell in its water bath and the chiller; pipes and edges run straight across the split.](assets/examples/view-cell-4-same-view.webp)](assets/examples/view-cell-4-same-view.webp)

Finished render:

[![Rendered view of the rig in a laboratory: a red cylinder, a bench with the syringe pump and chromatograph, the view cell in a clear water bath and the chiller joined to it by two black hoses.](assets/examples/view-cell-3-render.webp)](assets/examples/view-cell-3-render.webp)

In the STEP file the two hoses are rigid tubes; the sagging hoses exist only in the render.

Folder: [`hydrate-gc`](../plugins/3dscenes/skills/3d-plant/examples/hydrate-gc/). An earlier, simpler version with a jacketed cell and no bath or chromatograph is in [`hydrate-view-cell`](../plugins/3dscenes/skills/3d-plant/examples/hydrate-view-cell/). The pictures above come from a run made before the picture step went into the plugin, so small details differ from the P&ID in the folder.

## Reactor feed train

| Drawing | Render of the model |
| --- | --- |
| [![P&ID of a reactor feed train on A2 with rendered equipment on the lines: feed tank, centrifugal pump, shell-and-tube heater and stirred reactor, blue valves with red handwheels, two yellow control valves, instrument bubbles and a legend.](assets/examples/drawings/reactor-feed-train-drawing.webp)](assets/examples/drawings/reactor-feed-train-drawing.webp) | [![Rendered view of the same plant on a steel deck in a plant room: the feed tank on the left, the pump and the heater in the middle and the tall stirred reactor on the right.](assets/examples/drawings/reactor-feed-train-render.webp)](assets/examples/drawings/reactor-feed-train-render.webp) |

A feed tank, a centrifugal pump, a shell-and-tube heater and a stirred reactor, with a level loop, a temperature loop and a relief valve. `3d-plant` built the model from the lines and tags of this P&ID, rendered each part on its own, and `lit-schematic` put those pictures back on the lines. Bubbles, signals, tags and line numbers stay as on any P&ID.

Folder: [`reactor-feed-train`](../plugins/3dscenes/skills/3d-plant/examples/reactor-feed-train/)

## Two-stage CO2 compression

| Drawing | Model |
| --- | --- |
| [![P&ID of a two-stage CO2 compression train, 594 by 340 mm: two knock-out drums, two compressors with motors, an inter-cooler, an after-cooler, a spillback loop and cooling-water lines.](assets/examples/drawings/co2-compression-drawing.webp)](assets/examples/drawings/co2-compression-drawing.webp) | [![3D model of the CO2 train: a long steel frame carrying two upright drums, two compressors and the cooler pipework.](assets/examples/drawings/co2-compression-model.webp)](assets/examples/drawings/co2-compression-model.webp) |

Two stages of compression with a knock-out drum before each, an inter-cooler and an after-cooler, a spillback loop, a relief valve and temperature loops on the cooling water. It has 8 equipment items and 33 lines. It is the large example: the interstage line rises about 5 m, which is valid but ugly.

Folder: [`co2-compression`](../plugins/3dscenes/skills/3d-plant/examples/co2-compression/)

Finished render:

[![Rendered view of the finished CO2 train in a plant room: the long skid with two upright drums, the compressors with pipework running along the wall behind.](assets/examples/co2-skid.webp)](assets/examples/co2-skid.webp)

## Sodium hypochlorite dosing skid

| Drawing | Model |
| --- | --- |
| [![P&ID of a sodium hypochlorite dosing skid on A3: a storage tank, a calibration column, duty and standby metering pumps with check and isolation valves, a relief valve and a level loop.](assets/examples/drawings/dosing-skid-drawing.webp)](assets/examples/drawings/dosing-skid-drawing.webp) | [![3D model of the dosing skid: a large white tank on a dark steel frame with two vent pipes, and valve groups and two pumps on the right.](assets/examples/drawings/dosing-skid-model.webp)](assets/examples/drawings/dosing-skid-model.webp) |

A tank, duty and standby metering pumps with check and isolation valves, a calibration column, a relief valve and a level loop, in PVC-U Schedule 80 pipe. This is the reference run: it has been taken through every step, including a check that caught faults planted on purpose.

Folder: [`dosing-skid`](../plugins/3dscenes/skills/3d-plant/examples/dosing-skid/)

Finished render:

[![Rendered view of the finished dosing skid in a plant room: the white tank on a steel deck, with the pump and valve groups on its right.](assets/examples/drawings/dosing-skid-render.webp)](assets/examples/drawings/dosing-skid-render.webp)

## Benzene-toluene distillation

| Drawing | Model |
| --- | --- |
| [![Process flow diagram of a benzene-toluene distillation column on 420 by 335 mm, with a reboiler, a condenser, a reflux drum, two pumps, three control loops and a stream table.](assets/examples/drawings/distillation-pfd-drawing.webp)](assets/examples/drawings/distillation-pfd-drawing.webp) | [![3D model of the distillation unit: a tall column with a ladder on a steel deck, with heat exchangers, a horizontal drum and two pumps beside its foot.](assets/examples/drawings/distillation-pfd-model.webp)](assets/examples/drawings/distillation-pfd-model.webp) |

A process flow diagram: a tray column with a reboiler, a condenser, a reflux drum and two pumps, three control loops, stream terminals and a stream table. A PFD carries fewer inline items than a P&ID (3 here, 15 on the dosing skid), so there is less detail to build from. The model picture cuts off the top of the column's vent lines.

Folder: [`distillation-pfd`](../plugins/3dscenes/skills/3d-plant/examples/distillation-pfd/)

## Three-gas mixing manifold

| Drawing | Model |
| --- | --- |
| [![P&ID of a three-gas mixing manifold: three cylinders, each through a block valve, regulator, mass flow controller and check valve into one manifold, then a buffer vessel and a gas analyser.](assets/examples/drawings/gas-mixing-manifold-drawing.webp)](assets/examples/drawings/gas-mixing-manifold-drawing.webp) | [![3D model of the manifold: a red, a grey and a black gas cylinder, each with a tall pipe run over the top, standing beside a bench with a gas analyser.](assets/examples/drawings/gas-mixing-manifold-model.webp)](assets/examples/drawings/gas-mixing-manifold-model.webp) |

Three cylinders, each through a block valve, a regulator, a mass flow controller and a check valve, join one manifold that feeds a buffer vessel (with a pressure transmitter and a relief valve) and a gas analyser. It is a lab rig, so the cylinders stand on the floor beside a bench.

Folder: [`gas-mixing-manifold`](../plugins/3dscenes/skills/3d-plant/examples/gas-mixing-manifold/)

## Cartridge filtration skid

| Drawing | Model |
| --- | --- |
| [![P&ID of a duty and standby cartridge filtration skid on A3: a feed pump, two filter housings side by side with vents and drains, and a differential-pressure transmitter across the pair.](assets/examples/drawings/filtration-skid-drawing.webp)](assets/examples/drawings/filtration-skid-drawing.webp) | [![3D model of the filtration skid: a feed pump and two upright filter housings on a dark steel frame, joined by large pipes with blue valves.](assets/examples/drawings/filtration-skid-model.webp)](assets/examples/drawings/filtration-skid-model.webp) |

A feed pump and two like filter housings, one duty and one standby, with vents, drains and a differential-pressure transmitter across the pair. Two identical housings side by side test the layout.

Folder: [`filtration-skid`](../plugins/3dscenes/skills/3d-plant/examples/filtration-skid/)

## Breakthrough adsorption rig

| Drawing | Model |
| --- | --- |
| [![Two-panel journal figure: a flow schematic of two gas cylinders, two mass flow controllers, an oven with the column, a valve, a pressure transmitter and a mass spectrometer, and an isometric cutaway of the packed column with its labelled parts.](assets/examples/drawings/adsorption-rig-drawing.webp)](assets/examples/drawings/adsorption-rig-drawing.webp) | [![3D model of the adsorption rig: a brown and a grey gas cylinder standing beside a bench with an instrument box on it, and pipes running from the cylinders to it.](assets/examples/drawings/adsorption-rig-model.webp)](assets/examples/drawings/adsorption-rig-model.webp) |

A journal figure with two panels: a flow schematic and an isometric cutaway of the packed column. It is not a P&ID, so the tool that reads P&IDs from SVG refuses it. The picture was read by eye and checked on an overlay.

Folder: [`adsorption-rig`](../plugins/3dscenes/skills/3d-plant/examples/adsorption-rig/)

## Shell-and-tube heat exchanger

| Drawing | Model |
| --- | --- |
| [![Isometric window cutaway of a shell-and-tube heat exchanger with labels for the tube-side and shell-side inlets and outlets, the shell, the tube bundle, the channel flange, the baffle and the saddle support.](assets/examples/drawings/heat-exchanger-drawing.webp)](assets/examples/drawings/heat-exchanger-drawing.webp) | [![3D model of the heat exchanger: a long horizontal shell with flanged ends on two saddle supports, on a dark steel frame.](assets/examples/drawings/heat-exchanger-model.webp)](assets/examples/drawings/heat-exchanger-model.webp) |

One machine, drawn as an isometric cutaway with labels. Like the adsorption rig, it is a picture read by eye, not a P&ID. It has one equipment item and no lines to route, so it tests the picture path on its own.

Folder: [`heat-exchanger`](../plugins/3dscenes/skills/3d-plant/examples/heat-exchanger/)

## Make one yourself

Ask `lit-schematic` for a P&ID, then ask `3d-plant` to build it. For example:

> Draw a P&ID of a small water transfer skid on A3: a day tank, one centrifugal pump with an isolation valve on each side and a check valve on the discharge, a flow transmitter, and a level transmitter on the tank. Number the equipment and the lines.

Then:

> Build this P&ID as a 3D model. Put it on a steel frame, give me an isometric view and tell me which sizes you assumed.

`3d-plant` keeps a list of the sizes it assumed and checks that every line, valve and tag on the drawing is in the model.
