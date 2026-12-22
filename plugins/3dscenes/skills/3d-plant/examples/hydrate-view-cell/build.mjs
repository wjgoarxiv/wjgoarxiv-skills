// Example drawing for 3d-plant: P&ID of a gas hydrate high-pressure view cell on an A3 sheet.
// CH4 cylinder -> two-stage regulator -> MFC -> check and block valves -> cell; water from a syringe
// pump; the cell sits in a chiller-fed jacket; PT and TT on the cell; PSV and vent; DAQ takes the signals.
// node build.mjs [out-dir]  ->  pid-hydrate-view-cell.svg

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as S from "../../../../../figures/skills/lit-schematic/scripts/lib/pid.mjs";
import { createSheet } from "../../../../../figures/skills/lit-schematic/scripts/lib/sheet.mjs";

const out = resolve(process.argv[2] ?? ".");

const sheet = createSheet({
  size: "A3",
  title: "Gas hydrate high-pressure view cell",
  subtitle: "Piping and instrumentation diagram",
  number: "3DP-EX-004",
  rev: "A",
  date: "2026-12-21",
  project: "3d-plant example corpus",
  owner: "wjgoarxiv-skills",
  drawn: "LS",
  notes: [
    "Line numbers read size - fluid code - sequence - piping class. CH4 methane, DIW deionised water, GLY glycol-water.",
    "R-101 is a 316 stainless steel cell with two sapphire windows, rated 20 MPa; PSV-101 is set at 16 MPa and vents to a safe area.",
    "Cylinder pressure is 15 MPa; PCV-101 and PCV-102 let it down in two stages. FCV-101 is the mass flow controller.",
    "CH-101 holds the jacket temperature; DAQ PK-101 logs PT-101 and TT-101 and sets FCV-101 and CH-101.",
    "P-102 is a syringe pump with its own controller; the check valve keeps cell pressure out of the pump.",
  ],
});

// Equipment
const cyl = sheet.add(S.gasCylinder({ x: 42, y: 150, w: 9, h: 34, tag: "GC-101", name: "CH4 cylinder" }));
const cell = sheet.add(S.vessel({ x: 215, y: 152, w: 38, h: 58, jacket: true, liquid: 0.45, tag: "R-101", name: "High-pressure view cell" }));
const syr = sheet.add(S.pump({ x: 110, y: 195, type: "positive", tag: "P-102", name: "Syringe pump" }));
const chiller = sheet.add(S.unit({ x: 308, y: 215, w: 36, h: 22, caption: "CHILLER", glyph: "coil", tag: "CH-101", name: "Circulating chiller", ports: { supply: ["left", 0.3], return: ["left", 0.7], setpoint: ["top", 0.5] } }));
const daq = sheet.add(S.unit({ x: 308, y: 150, w: 36, h: 34, caption: "DAQ", tag: "PK-101", name: "Data acquisition", ports: { "pt-in": ["top", 0.25], "mfc-out": ["top", 0.75], "tt-in": ["left", 0.3], "ch-out": ["bottom", 0.5] } }));
sheet.equipmentInfo(cyl, ["40 L, 15 MPa, CS"]);
sheet.equipmentInfo(cell, ["0.3 L, SS316, sapphire windows", "20 MPa, -10 to 60 degC"]);
sheet.equipmentInfo(syr, ["260 mL, SS316", "0.001-107 mL/min"]);
sheet.equipmentInfo(chiller, ["1.5 kW, -20 to 80 degC", "12 L bath, SS304"]);
sheet.equipmentInfo(daq, ["16 ch, 24 bit"]);

// Gas train along y = 100: cylinder valve, two-stage regulator, MFC, check and block valves, cell top-left nozzle.
const gas = sheet.pipe({ from: cyl.port("outlet"), to: cell.port("top-left"), via: [[42, 100], [205.5, 100]], kind: "process-minor", number: '1/4"-CH4-101-HP1' });
sheet.inline(gas, S.valve, { type: "ball", at: [58, 100] });
sheet.inline(gas, S.regulator, { at: [76, 100], tag: "PCV-101" });
sheet.inline(gas, S.regulator, { at: [106, 100], tag: "PCV-102" });
const mfc = sheet.inline(gas, S.mfc, { at: [148, 100], tag: "FCV-101" });
sheet.inline(gas, S.valve, { type: "check", at: [170, 100] });
sheet.inline(gas, S.valve, { type: "needle", at: [182, 100] });
sheet.inline(gas, S.valve, { type: "ball", at: [194, 100] });

const pi1 = sheet.add(S.instrument({ x: 90, y: 82, tag: "PI-101" }));
sheet.connect({ from: gas.tap([90, 100]).flip(), to: pi1.port("bottom") });
const pi2 = sheet.add(S.instrument({ x: 122, y: 82, tag: "PI-102" }));
sheet.connect({ from: gas.tap([122, 100]).flip(), to: pi2.port("bottom") });
// Bleed on the gas train.
const bleedVent = sheet.add(S.vent({ x: 160, y: 62 }));
const bleed = sheet.pipe({ from: gas.tap([160, 100]).flip(), to: bleedVent.port("in"), kind: "process-minor", arrows: false, number: '1/4"-CH4-102-HP1' });
sheet.inline(bleed, S.valve, { type: "needle", at: [160, 91] });

// Water: syringe pump from the DI water supply, through check and block valves into the cell bottom.
const diw = sheet.add(S.offPage({ x: 30, y: 195, text: "DI WATER" }));
const suction = sheet.pipe({ from: diw.port("out"), to: syr.port("suction"), kind: "process-minor", number: '1/4"-DIW-103-HP1' });
sheet.inline(suction, S.valve, { type: "ball", at: [76, 195] });
const water = sheet.pipe({ from: syr.port("discharge"), to: cell.port("bottom"), via: [[215, 190]], kind: "process-minor", number: '1/4"-DIW-104-HP1' });
sheet.inline(water, S.valve, { type: "check", at: [140, 190] });
sheet.inline(water, S.valve, { type: "ball", at: [158, 190] });

// Relief and vent from the cell's top-right nozzle: PSV-101 tapped before the vent needle valve, both to a safe vent.
const ventOff = sheet.add(S.offPage({ x: 277, y: 92, text: "TO VENT" }));
const vent = sheet.pipe({ from: cell.port("top-right"), to: ventOff.port("in"), via: [[224.5, 92]], kind: "process-minor", number: '1/4"-CH4-105-HP1' });
sheet.inline(vent, S.valve, { type: "needle", at: [255, 92] });
const psv = sheet.add(S.safetyValve({ x: 238, y: 78, outlet: "right", tag: "PSV-101", setPressure: "SET 16 MPa" }));
sheet.pipe({ from: vent.tap([238, 92]).flip(), to: psv.port("inlet"), kind: "process-minor", arrows: false });
sheet.pipe({ from: psv.port("outlet"), to: vent.tap([268, 92]).flip(), via: [[268, 78]], kind: "process-minor", number: '1/2"-CH4-106-HP1' });

// Instruments on the cell: pressure above, temperature on the side; both signals go to the DAQ.
const pt = sheet.add(S.instrument({ x: 215, y: 106, tag: "PT-101" }));
sheet.connect({ from: cell.port("top"), to: pt.port("bottom") });
const ttNozzle = cell.port("right", 0.06);
const tt = sheet.add(S.instrument({ x: 256, y: ttNozzle.y, tag: "TT-101" }));
sheet.connect({ from: ttNozzle, to: tt.port("left") });
sheet.signal({ from: pt.port("top"), to: daq.port("pt-in"), via: [[215, 58], [299, 58]] });
sheet.signal({ from: tt.port("right"), to: daq.port("tt-in") });
sheet.signal({ from: daq.port("mfc-out"), to: mfc.port("signal"), via: [[317, 47], [mfc.port("signal").x, 47]] });

// Jacket: supply from the chiller up the right side, return around the left and under the cell.
sheet.pipe({ from: chiller.port("supply"), to: cell.port("jacket-in"), kind: "utility", number: '1/2"-GLY-107-A1' });
sheet.pipe({ from: cell.port("jacket-out"), to: chiller.port("return"), via: [[175, 144.7], [175, 232], [275, 232]], kind: "utility", number: '1/2"-GLY-108-A1' });
sheet.signal({ from: daq.port("ch-out"), to: chiller.port("setpoint") });

mkdirSync(out, { recursive: true });
const file = join(out, "pid-hydrate-view-cell.svg");
writeFileSync(file, sheet.render({ desc: "A3 P&ID of a gas hydrate view cell: CH4 cylinder, two-stage regulator, mass flow controller and valves into a jacketed sapphire-window cell, syringe pump for water, chiller jacket, PT and TT on the cell, PSV and vent, DAQ unit." }));
for (const warning of sheet.warnings) console.warn(`WARN ${warning}`);
console.log(file);
