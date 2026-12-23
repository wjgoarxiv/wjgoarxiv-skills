// P&ID of a reactor feed train on an A2 sheet: feed tank, centrifugal pump, shell-and-tube heater, stirred reactor. The equipment,
// valves and field instruments are shown as front projections of the 3D model built from this drawing (3d-plant's outlines.mjs writes
// them, lit-schematic's outlines.mjs draws them); the box shapes and port places come from `outlines.mjs --sizes`. Sizes, flows, duty, design and set pressures are placeholders pending process data.
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as S from "../../../../../figures/skills/lit-schematic/scripts/lib/pid.mjs";
import { createSheet } from "../../../../../figures/skills/lit-schematic/scripts/lib/sheet.mjs";
const out = resolve(process.argv[2] ?? ".");
const sheet = createSheet({
  size: "A2", title: "Reactor feed train: tank, pump, heater and reactor", subtitle: "Piping and instrumentation diagram, equipment in front view", number: "PID-100-001", rev: "A", date: "2026-12-23",
  project: "3d-plant example corpus", owner: "wjgoarxiv-skills", drawn: "LS",
  notes: [
    "Line numbers read size - fluid code - sequence - piping class. FEED process feed, PRD reactor product, HW hot water supply, HWR hot water return, VG vent gas.",
    "LV-101 and TV-201 fail closed (FC): LV-101 keeps the contents in R-101, TV-201 stops the heating.",
    "Level loop 101: LT-101, LIC-101, LV-101; LAH-101 alarms on high level so the operator can stop P-101. Temperature loop 201: TT-201, TIC-201, TV-201.",
    "PSV-101 has no block valves and discharges to the vent header. Relief cases and sizing are to be confirmed.",
    "Equipment sizes, duty, set pressure and line sizes are placeholders pending process data.",
    "Equipment, valves and field instruments are front projections of the 3D model built from this drawing. Equipment is not to a common scale.",
  ],
});
const tank = sheet.add(S.unit({ kind: "vessel.tank", x: 88, y: 200, w: 71.2, h: 99.9, tag: "TK-101", name: "Feed tank", ports: { "top-left": ["top", 0.256], top: ["top", 0.483], "right@0.9": ["right", 0.789], "bottom-left": ["bottom", 0.25] } }));
const pump = sheet.add(S.unit({ kind: "pump.centrifugal", x: 226, y: 262, w: 61, h: 30.3, tag: "P-101", name: "Feed pump", ports: { suction: ["left", 0.567], discharge: ["top", 0.182] } }));
const heater = sheet.add(S.unit({ kind: "exchanger.shelltube", x: 316, y: 196, w: 103.2, h: 35.6, tag: "E-101", name: "Feed heater", ports: { "tube-in": ["left", 0.325], "tube-out": ["right", 0.325], "shell-in": ["top", 0.673], "shell-out": ["bottom", 0.327] } }));
const reactor = sheet.add(S.unit({ kind: "vessel.reactor", x: 436, y: 206, w: 47.5, h: 142, tag: "R-101", name: "Reactor", ports: { "left@0.3": ["left", 0.535], "right@0.4": ["right", 0.579], "top-right": ["top", 0.712], bottom: ["bottom", 0.5] } }));
sheet.equipmentInfo(tank, ["10 m3, atmospheric", "DN 2200 x 2600 mm"]);
sheet.equipmentInfo(pump, ["12 m3/h at 4.0 barg", "Centrifugal"]);
sheet.equipmentInfo(heater, ["250 kW, tube side process", "Shell side: hot water"]);
sheet.equipmentInfo(reactor, ["5 m3, 6 barg / 120 C", "DN 1600 x 2500 mm, stirred"]);

// Main feed line.
const s0 = tank.port("right@0.9"), sp = pump.port("suction"), d0 = pump.port("discharge"), hi = heater.port("tube-in"), ho = heater.port("tube-out"), rf = reactor.port("left@0.3");
const suction = sheet.pipe({ from: s0, to: sp, via: [[188, s0.y], [188, sp.y]], kind: "process-major", number: '3"-FEED-101-A1' });
sheet.inline(suction, S.valve, { type: "gate", at: [144, s0.y] });
sheet.inline(suction, S.filter, { at: [168, s0.y] });
const discharge = sheet.pipe({ from: d0, to: hi, via: [[d0.x, 224], [257, 224], [257, hi.y]], kind: "process-major", number: '2"-FEED-102-A1' });
sheet.inline(discharge, S.valve, { type: "check", at: [220, 224] });
sheet.inline(discharge, S.valve, { type: "gate", at: [236, 224] });
const toReactor = sheet.pipe({ from: ho, to: rf, via: [[375, ho.y], [375, 158], [399, 158], [399, rf.y]], kind: "process-major", number: '2"-FEED-103-A1' });

// Tank connections.
const fill = sheet.add(S.offPage({ x: 44, y: 84, text: "FEED SUPPLY" }));
const tl = tank.port("top-left"), tt0 = tank.port("top");
const fillLine = sheet.pipe({ from: fill.port("out"), to: tl, via: [[tl.x, 84]], kind: "process-minor", number: '2"-FEED-100-A1' });
sheet.inline(fillLine, S.valve, { type: "gate", at: [tl.x, 100] });
const vent = sheet.add(S.vent({ x: tt0.x, y: 128 }));
sheet.pipe({ from: tt0, to: vent.port("in"), kind: "process-minor", arrows: false });

// Reactor outlet with the level valve, and its bypass.
const down = sheet.add(S.offPage({ x: 366, y: 316, text: "TO DOWNSTREAM", pointing: "left" }));
const rb = reactor.port("bottom");
const outlet = sheet.pipe({ from: rb, to: down.port("in"), via: [[rb.x, 316]], kind: "process-minor", number: '2"-PRD-104-A1' });
const lv = sheet.inline(outlet, S.valve, { type: "globe", actuator: "diaphragm", fail: "FC", at: [410, 316], tag: "LV-101" });

// Relief.
const tr = reactor.port("top-right");
const psv = sheet.add(S.safetyValve({ x: tr.x, y: 118, outlet: "right", tag: "PSV-101", setPressure: "SET 6 barg" }));
sheet.pipe({ from: tr, to: psv.port("inlet"), kind: "process-minor", arrows: false });
const vh = sheet.add(S.offPage({ x: 474, y: 118, text: "TO VENT HEADER" }));
sheet.pipe({ from: psv.port("outlet"), to: vh.port("in"), kind: "process-minor", number: '2"-VG-105-A1', arrows: false });

// Hot water.
const hwIn = sheet.add(S.offPage({ x: 232, y: 100, text: "HW SUPPLY" }));
const si = heater.port("shell-in"), so = heater.port("shell-out");
const hw = sheet.pipe({ from: hwIn.port("out"), to: si, via: [[si.x, 100]], kind: "utility", number: '2"-HW-201-B1' });
sheet.inline(hw, S.valve, { type: "gate", at: [272, 100] });
const tv = sheet.inline(hw, S.valve, { type: "globe", actuator: "diaphragm", fail: "FC", at: [306, 100], tag: "TV-201" });
const hwOut = sheet.add(S.offPage({ x: 340, y: 268, text: "HW RETURN" }));
const hwr = sheet.pipe({ from: so, to: hwOut.port("in"), via: [[so.x, 268]], kind: "utility", number: '2"-HWR-202-B1' });

// Instruments: pump discharge pressure, level loop 101 and temperature loop 201.
const pi = sheet.add(S.instrument({ x: 249, y: 184, tag: "PI-101" }));
sheet.connect({ from: discharge.tap([249, 224]).flip(), to: pi.port("bottom") });
const ln = reactor.port("right@0.4");
const lt = sheet.add(S.instrument({ x: 500, y: ln.y, tag: "LT-101" }));
sheet.connect({ from: ln, to: lt.port("left") });
const lah = sheet.add(S.instrument({ x: 500, y: ln.y - 28, tag: "LAH-101", fn: "shared", location: "main" }));
sheet.signal({ from: lt.port("top"), to: lah.port("bottom") });
const lic = sheet.add(S.instrument({ x: 500, y: ln.y + 34, tag: "LIC-101", fn: "shared", location: "main" }));
sheet.signal({ from: lt.port("bottom"), to: lic.port("top") });
sheet.signal({ from: lic.port("bottom"), to: lv.port("actuator"), via: [[500, 284], [410, 284]] });
const tt = sheet.add(S.instrument({ x: 387, y: 118, tag: "TT-201" }));
sheet.connect({ from: toReactor.tap([387, 158]).flip(), to: tt.port("bottom") });
const tic = sheet.add(S.instrument({ x: 387, y: 84, tag: "TIC-201", fn: "shared", location: "main" }));
sheet.signal({ from: tt.port("top"), to: tic.port("bottom") });
sheet.signal({ from: tic.port("left"), to: tv.port("actuator") });
mkdirSync(out, { recursive: true });
const file = join(out, "pid-reactor-feed-train.svg");
writeFileSync(file, sheet.render({ desc: "A2 P&ID of a reactor feed train: feed tank TK-101, centrifugal pump P-101, shell-and-tube heater E-101 and stirred reactor R-101, with level loop LT-101, LIC-101, LV-101 and temperature loop TT-201, TIC-201, TV-201, a relief valve to the vent header, a legend, notes and a title block." }));
for (const w of sheet.warnings) console.warn(`WARN ${w}`);
console.log(file);
