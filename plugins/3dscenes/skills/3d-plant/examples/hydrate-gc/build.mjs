// P&ID of a gas hydrate bench: a view cell sunk in a water bath, a low-temperature chiller joined to the bath's coil by rubber hose,
// and a gas chromatograph on the cell's gas phase. A2 sheet; the equipment is shown as front projections of the 3D model
// (3d-plant's outlines.mjs writes them, lit-schematic's outlines.mjs draws them).
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as S from "../../../../../figures/skills/lit-schematic/scripts/lib/pid.mjs";
import { createSheet } from "../../../../../figures/skills/lit-schematic/scripts/lib/sheet.mjs";
const out = resolve(process.argv[2] ?? ".");
const sheet = createSheet({
  size: "A2", title: "Gas hydrate view cell with water bath and GC", subtitle: "Piping and instrumentation diagram, equipment in front view", number: "3DP-EX-008", rev: "A", date: "2026-12-23",
  project: "3d-plant example corpus", owner: "wjgoarxiv-skills", drawn: "LS",
  notes: [
    "Line numbers read size - fluid code - sequence - piping class. CH4 methane, DIW deionised water, GLY glycol-water, SMP gas sample.",
    "R-101 is a 316 stainless steel cell with two sapphire windows, rated 20 MPa, sunk in water bath WB-101; PSV-101 is set at 16 MPa.",
    "CH-101 cools WB-101 through a closed coil. Lines 107 and 108 are 1/2 in rubber hose.",
    "AT-101 takes gas from the head of R-101 through a block valve and a needle valve that lets the pressure down; its carrier gas, detector gas and vent are not shown.",
    "PK-101 logs PT-101, TT-101 and AT-101 and sets FCV-101 and CH-101.",
    "Equipment, valves and field instruments are front projections of the 3D model built from this drawing. Equipment is not to a common scale.",
  ],
});
// Box shapes and port places come from `outlines.mjs --sizes`, so a line drawn to a box edge meets its nozzle. The sample tube stands
// behind the PT-101 tube in front view; its port sits 1.4 mm aside so both lines can be seen.
const cyl = sheet.add(S.unit({ x: 48, y: 215, w: 37.2, h: 132.9, tag: "GC-101", name: "CH4 cylinder", ports: { outlet: ["right", 0.07] } }));
const syr = sheet.add(S.unit({ x: 118, y: 262, w: 100.2, h: 34.1, tag: "P-102", name: "Syringe pump", ports: { suction: ["bottom", 1], discharge: ["right", 0.46] } }));
const cell = sheet.add(S.unit({ x: 284, y: 255, w: 106.8, h: 96, tag: "R-101", name: "High-pressure view cell in WB-101",
  ports: { bottom: ["top", 0.209], "top-left": ["top", 0.383], top: ["top", 0.459], sample: ["top", 0.472], "top-right": ["top", 0.534], thermowell: ["top", 0.69], "coil-in": ["right", 0.078], "coil-out": ["right", 0.019] } }));
const gc = sheet.add(S.unit({ x: 420, y: 190, w: 98.1, h: 80.7, tag: "AT-101", name: "Gas chromatograph", ports: { sample: ["left", 0.144], signal: ["right", 0.596] } }));
const daq = sheet.add(S.unit({ x: 474, y: 110, w: 59.2, h: 24.5, tag: "PK-101", name: "Data acquisition", ports: { "pt-in": ["top", 0.3], "tt-in": ["left", 0.6], "mfc-out": ["top", 0.6], "at-in": ["bottom", 0.3], "ch-out": ["bottom", 0.7] } }));
const chiller = sheet.add(S.unit({ x: 462, y: 300, w: 61.4, h: 97.4, tag: "CH-101", name: "Low-temperature chiller", ports: { supply: ["left", 0.211], return: ["left", 0.338], setpoint: ["top", 0.559] } }));
sheet.equipmentInfo(cyl, ["40 L, 15 MPa, CS"]);
sheet.equipmentInfo(cell, ["0.4 L, SS316, sapphire windows", "20 MPa, -10 to 40 degC, bath 30 L"]);
sheet.equipmentInfo(syr, ["260 mL, SS316", "0.001-107 mL/min"]);
sheet.equipmentInfo(gc, ["Agilent 7890 type", "580 x 540 x 500 mm"]);
sheet.equipmentInfo(chiller, ["Jeio Tech HL-10 type, 8 L", "-20 to 40 degC, 405 x 550 x 675 mm"]);
sheet.equipmentInfo(daq, ["16 ch, 24 bit"]);

const yg = 130, tl = cell.port("top-left"), tr = cell.port("top-right");
const co = cyl.port("outlet");
const gas = sheet.pipe({ from: co, to: tl, via: [[71, co.y], [71, yg], [tl.x, yg]], kind: "process-minor", number: '1/4"-CH4-101-HP1' });
sheet.inline(gas, S.valve, { type: "ball", at: [84, yg] });
sheet.inline(gas, S.regulator, { at: [107, yg], tag: "PCV-101" });
sheet.inline(gas, S.regulator, { at: [135, yg], tag: "PCV-102" });
const mfc = sheet.inline(gas, S.mfc, { at: [169, yg], tag: "FCV-101" });
sheet.inline(gas, S.valve, { type: "check", at: [202, yg] });
sheet.inline(gas, S.valve, { type: "needle", at: [223, yg] });
sheet.inline(gas, S.valve, { type: "ball", at: [245, yg] });
const pi1 = sheet.add(S.instrument({ x: 121, y: 84, tag: "PI-101" })); sheet.connect({ from: gas.tap([121, yg]).flip(), to: pi1.port("bottom") });
const pi2 = sheet.add(S.instrument({ x: 149, y: 84, tag: "PI-102" })); sheet.connect({ from: gas.tap([149, yg]).flip(), to: pi2.port("bottom") });
const bv = sheet.add(S.vent({ x: 187, y: 72 }));
const bleed = sheet.pipe({ from: gas.tap([187, yg]).flip(), to: bv.port("in"), kind: "process-minor", arrows: false, number: '1/4"-CH4-102-HP1' });
sheet.inline(bleed, S.valve, { type: "needle", at: [187, 112] });

const diw = sheet.add(S.offPage({ x: 34, y: 318, text: "DI WATER" }));
const s0 = syr.port("suction"), d0 = syr.port("discharge"), cb = cell.port("bottom");
const suction = sheet.pipe({ from: diw.port("out"), to: s0, via: [[s0.x, 318]], kind: "process-minor", number: '1/4"-DIW-103-HP1' });
sheet.inline(suction, S.valve, { type: "ball", at: [78, 318] });
const water = sheet.pipe({ from: d0, to: cb, via: [[176, d0.y], [176, 172], [cb.x, 172]], kind: "process-minor", number: '1/4"-DIW-104-HP1' });
sheet.inline(water, S.valve, { type: "check", at: [200, 172] });
sheet.inline(water, S.valve, { type: "ball", at: [230, 172] });

const yv = 104;
const ventOff = sheet.add(S.offPage({ x: 402, y: yv, text: "TO VENT" }));
const vent = sheet.pipe({ from: tr, to: ventOff.port("in"), via: [[tr.x, yv]], kind: "process-minor", number: '1/4"-CH4-105-HP1' });
sheet.inline(vent, S.valve, { type: "needle", at: [349, yv] });
const psv = sheet.add(S.safetyValve({ x: 314, y: 80, outlet: "right", tag: "PSV-101", setPressure: "SET 16 MPa" }));
sheet.pipe({ from: vent.tap([314, yv]).flip(), to: psv.port("inlet"), kind: "process-minor", arrows: false });
sheet.pipe({ from: psv.port("outlet"), to: vent.tap([380, yv]).flip(), via: [[380, 80]], kind: "process-minor", number: '1/4"-CH4-106-HP1' });

const pt = sheet.add(S.instrument({ x: cell.port("top").x, y: 146, tag: "PT-101" })); sheet.connect({ from: cell.port("top"), to: pt.port("bottom") });
const tw = cell.port("thermowell");
const tt = sheet.add(S.instrument({ x: tw.x, y: 146, tag: "TT-101" })); sheet.connect({ from: tw, to: tt.port("bottom") });
const sp = cell.port("sample"), gs = gc.port("sample");
const sample = sheet.pipe({ from: sp, to: gs, via: [[sp.x, 201], [314, 201], [314, 168], [363, 168], [363, gs.y]], kind: "process-minor", number: '1/8"-SMP-109-HP1' });
sheet.inline(sample, S.valve, { type: "ball", at: [328, 168] });
sheet.inline(sample, S.valve, { type: "needle", at: [348, 168] });
sheet.signal({ from: pt.port("top"), to: daq.port("pt-in") });
sheet.signal({ from: tt.port("right"), to: daq.port("tt-in") });
sheet.signal({ from: gc.port("signal"), to: daq.port("at-in") });
sheet.signal({ from: daq.port("mfc-out"), to: mfc.port("signal"), via: [[daq.port("mfc-out").x, 50], [mfc.port("signal").x, 50]] });
sheet.signal({ from: daq.port("ch-out"), to: chiller.port("setpoint") });
sheet.pipe({ from: chiller.port("supply"), to: cell.port("coil-in"), kind: "utility", hose: true, number: '1/2"-GLY-107-A1' });
sheet.pipe({ from: cell.port("coil-out"), to: chiller.port("return"), kind: "utility", hose: true, number: '1/2"-GLY-108-A1' });
mkdirSync(out, { recursive: true });
const file = join(out, "pid-hydrate-gc.svg");
writeFileSync(file, sheet.render({ desc: "A2 P&ID of a gas hydrate bench: CH4 cylinder, regulators and mass flow controller into a view cell sunk in a water bath, syringe pump for water, chiller with hoses to the bath coil, gas chromatograph on the gas phase, relief valve and vent, data acquisition." }));
for (const w of sheet.warnings) console.warn(`WARN ${w}`);
console.log(file);
