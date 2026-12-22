# CAD delivery

    node P/skills/3d-plant/scripts/export.mjs asm --out deliver --name plant [--assumptions assumptions.md]
    node P/skills/3d-plant/scripts/export.mjs --verify deliver/plant.step deliver/manifest.json

`asm` is the folder `route.mjs` wrote. The assumptions ledger is taken from `--assumptions`, else from `asm/assumptions.md`
when `route.mjs` copied one there. Exit 0 ok, 2 usage or an assembly folder without `assembly.json` and
`assembly.step`, 3 job error, 4 timeout, 5 a check rejected the export: nothing is then reported as delivered and no
README is written.

## What is written

| File | What |
| --- | --- |
| `<name>.step` | STEP AP242 (the kernel writes the schema as AP242DIS), units mm, one assembly with a product tree, solids coloured by material (XCAF colours) |
| `stl/*.stl` | one STL per equipment tag, one per line, one for the skid frame; millimetres, geometry only |
| `<name>.glb` | one glTF 2.0 binary with the same names, for rendering and the web viewer; glTF units are metres, and a `/` in a name becomes `_` |
| `manifest.json` | every product: solid count, bounding box, volume, materials; the colour table |
| `assumptions.md` | the sizing ledger |
| `README.md` | the engineer's hand-over: files, units, axes and origin, product tree, equipment and line tables, colours, how to open it, what is assumed, what is not provided, the checks run |

## Product tree and names

    plant
      equipment   one product per tag: TK-101, P-101A, PSV-101, LT-101, terminals T1 ...
      lines       one product per line: `L4 1"-NAOCL-102-P1`, members in flow order
      skid        skid-frame (or the bench on a lab rig)

A solid is a leaf named `<owner>.<nn> <material>`, for example `L8.tee98.01 plastic-grey`. The tag is what an engineer
searches for, so equipment, instruments, terminals and valves carry the drawing's tag, and a pipe run carries its line
id and line number (the id alone when the drawing gives no number).

## Colours

Each solid's colour comes from its material class, which is also the last word of its name. The manifest and the
README carry the table (RGB 0 to 1, solid count, volume). Classes in use include `stainless`, `paint-grey` (carbon
steel), `plastic-grey` (PVC-U and PP), `paint-white` (HDPE), `brass`, `aluminium`, `glass`, `sapphire`, `ptfe`, `rubber`
and the cylinder paints. A pipe's class follows its material: CS paint-grey, SS304 and SS316 stainless.

## The re-import check

After writing, `export.mjs` reads the STEP back with OpenCascade and compares it with what was written:

- every product named in the file's text and present in the read-back tree, in the written order, with no extra one;
- solid counts, bounding boxes (0.05 mm) and volumes (0.1 %) per product;
- colours;
- validity of each solid as a B-rep (a solid that reads back invalid is a warning with its name);
- the glTF through 3d-web's validator, with every product name present among its nodes.

A corrupted write is caught: with one product renamed in the file, the check printed FAIL lines for the renamed and
the missing product and for the solid count, and exited 5. `--verify` runs the same read-back on an existing STEP and
its manifest.

## Opening it

The README the export writes says the same, and also says it has not been tested: only OpenCascade has read the file.

- NX: File > Import > STEP, units millimetres, keep the assembly structure so each tag stays a component.
- Creo: File > Open, file type STEP, or Import into an assembly, keeping the structure.
- SolidWorks: File > Open, type STEP AP203/214/242, and import as an assembly rather than one merged body.
- FreeCAD: File > Open the STEP; names arrive as labels and colours as shape colours.

Menu names differ by version. No native `.prt`, `.sldprt` or Parasolid file is written, because those are closed
formats with no open writer; the engineer opens the STEP and saves it natively in their own system.

## Untested and open

State these when they bear on the request.

- The STEP has not been opened in NX, Creo or SolidWorks, and not in FreeCAD here. AP242 support differs by version;
  AP242 is the only schema this skill writes (the export job checks for it). A program that rejects it needs a
  report of its name and version, and an AP214 writer would be new work.
- Every part's world box in the STEP, the STL files and the glb is checked against `assembly.json` (0.5 mm); a part that
  moved exits 5 with its name.
- Only the dosing skid has been through the export end to end. The other examples assemble and check (see
  `examples/README.md`) but their exports have not been compared.
- Mass, centre of gravity, weld and material specifications are absent from the files; materials are colour classes
  only.
- Platforms, ladders, decks and cable trays are not modelled.
