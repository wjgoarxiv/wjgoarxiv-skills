// Example drawing for 3d-plant: PFD of a benzene-toluene distillation column on a 420 x 335 mm sheet.
// Feed preheater, tray column, overhead condenser, reflux drum, reflux pump, reboiler and bottoms pump,
// with the three loops that define the process (column temperature, drum level, column pressure) and a stream table.
// node build.mjs [out-dir]  ->  pfd-distillation.svg
// Flows, temperatures and pressures are invented for the example.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as S from "../../../../../figures/skills/lit-schematic/scripts/lib/pid.mjs";
import { createSheet } from "../../../../../figures/skills/lit-schematic/scripts/lib/sheet.mjs";

const out = resolve(process.argv[2] ?? ".");

const sheet = createSheet({
  mode: "pfd",
  size: [420, 335],
  title: "Benzene-toluene distillation",
  subtitle: "Process flow diagram",
  number: "3DP-EX-006",
  rev: "A",
  date: "2026-12-21",
  project: "3d-plant example corpus",
  owner: "wjgoarxiv-skills",
  drawn: "LS",
  notes: [
    "Line numbers read size - fluid code - sequence - piping class. HC hydrocarbon, CWS/CWR cooling water, MPS/MPC medium-pressure steam and condensate, LPS/LPC low-pressure steam and condensate.",
    "Stream conditions and flows are illustrative; they are not the result of a simulation.",
    "TIC-101 holds the column temperature by trimming reboiler steam; LIC-101 holds the drum level with the distillate valve; PIC-101 holds column pressure by venting the drum.",
    "Column C-101 has 30 sieve trays in SS316; tubes of the exchangers are SS316, shells carbon steel.",
  ],
});

// ---------------------------------------------------------------- equipment
const col = sheet.add(S.column({ x: 140, y: 144, w: 18, h: 100, trays: 10, tag: "C-101", name: "Distillation column" }));
const e1 = sheet.add(S.exchanger({ x: 84, y: 144, tag: "E-101", name: "Feed preheater" }));
const e2 = sheet.add(S.exchanger({ x: 186, y: 82, tag: "E-102", name: "Overhead condenser" }));
const d1 = sheet.add(S.drum({ x: 244, y: 82, w: 36, h: 20, tag: "D-101", name: "Reflux drum" }));
const p1 = sheet.add(S.pump({ x: 252, y: 135, tag: "P-101A", name: "Reflux pump" }));
const e3 = sheet.add(S.exchanger({ x: 235, y: 214, tag: "E-103", name: "Reboiler" }));
const p2 = sheet.add(S.pump({ x: 185, y: 219, tag: "P-102A", name: "Bottoms pump" }));
sheet.equipmentInfo(e1, ["35 m2, CS shell, SS316 tubes", "0.8 MW"]);
sheet.equipmentInfo(col, ["DN 1800 x 24 m, 30 trays", "SS316, 2.0 barg"]);
sheet.equipmentInfo(e2, ["120 m2, CS shell, SS316 tubes", "4.2 MW"]);
sheet.equipmentInfo(d1, ["8 m3, CS", "2.0 barg, 90 degC"]);
sheet.equipmentInfo(p1, ["30 m3/h, 4 barg", "11 kW, CS"]);
sheet.equipmentInfo(e3, ["95 m2, CS shell, SS316 tubes", "4.5 MW"]);
sheet.equipmentInfo(p2, ["20 m3/h, 6 barg", "11 kW, SS316"]);

// ---------------------------------------------------------------- feed and overhead
const feedIn = sheet.add(S.offPage({ x: 26, y: 144, text: "FEED" }));
const s1 = sheet.pipe({ from: feedIn.port("out"), to: e1.port("tube-in"), kind: "process-major", number: '3"-HC-101-A1' });
const s2 = sheet.pipe({ from: e1.port("tube-out"), to: col.port("left", 0.5), kind: "process-major", number: '3"-HC-102-A1' });
const s3 = sheet.pipe({ from: col.port("top"), to: e2.port("tube-in"), kind: "process-major", number: '6"-HC-103-B1' });
const s4 = sheet.pipe({ from: e2.port("tube-out"), to: d1.port("left"), kind: "process-major", number: '4"-HC-104-A1' });

const lpIn = sheet.add(S.utility({ x: 36, y: 114, text: "LP STEAM" }));
sheet.pipe({ from: lpIn.port("out"), to: e1.port("shell-in"), kind: "utility", number: '2"-LPS-203-A1' });
const lpOut = sheet.add(S.utility({ x: 106, y: 166, text: "LP COND" }));
sheet.pipe({ from: e1.port("shell-out"), to: lpOut.port("in"), kind: "utility", number: '1"-LPC-204-A1' });
const cwIn = sheet.add(S.utility({ x: 214, y: 50, text: "CW IN", pointing: "left" }));
sheet.pipe({ from: cwIn.port("out"), to: e2.port("shell-in"), kind: "utility", number: '6"-CWS-205-A1' });
const cwOut = sheet.add(S.utility({ x: 164, y: 100, text: "CW OUT", pointing: "left" }));
sheet.pipe({ from: e2.port("shell-out"), to: cwOut.port("in"), kind: "utility", number: '6"-CWR-206-A1' });

// ---------------------------------------------------------------- reflux drum, reflux and distillate
const drumOut = d1.port("bottom", 0.15);
sheet.pipe({ from: drumOut, to: p1.port("suction"), kind: "process-major", number: '4"-HC-107-A1' });
const distOut = sheet.add(S.offPage({ x: 310, y: 130, text: "DISTILLATE" }));
const dist = sheet.pipe({ from: p1.port("discharge"), to: distOut.port("in"), kind: "process-major", number: '3"-HC-106-A1' });
const lv = sheet.inline(dist, S.valve, { type: "globe", actuator: "diaphragm", fail: "FC", at: [299, 130], tag: "LV-101" });
const s5 = sheet.pipe({ from: dist.tap([272, 130]).flip(), to: col.port("right", 0.12), via: [[272, col.port("right", 0.12).y]], kind: "process-major", number: '3"-HC-105-A1' });
const ventOut = sheet.add(S.offPage({ x: 298, y: 60, text: "TO FLARE" }));
const vent = sheet.pipe({ from: d1.port("top", 0.5), to: ventOut.port("in"), via: [[244, 60]], kind: "process-minor", number: '2"-HC-111-A1' });
const pv = sheet.inline(vent, S.valve, { type: "globe", actuator: "diaphragm", fail: "FO", at: [262, 60], tag: "PV-101" });

// ---------------------------------------------------------------- bottoms and reboiler
const s7 = sheet.pipe({ from: col.port("bottom"), to: p2.port("suction"), kind: "process-major", number: '4"-HC-112-A1' });
const s8 = sheet.pipe({ from: p2.port("discharge"), to: e3.port("tube-in"), kind: "process-major", number: '3"-HC-108-A1' });
const bottomsOut = sheet.add(S.offPage({ x: 172, y: 236, text: "BOTTOMS", pointing: "left" }));
const bot = sheet.pipe({ from: s8.tap([212, 214]), to: bottomsOut.port("in"), via: [[212, 236]], kind: "process-major", number: '2"-HC-109-A1' });
const rbRet = sheet.pipe({ from: e3.port("tube-out"), to: col.port("right", 0.88), via: [[258, 214], [258, col.port("right", 0.88).y]], kind: "process-major", number: '6"-HC-110-B1' });
const mpIn = sheet.add(S.utility({ x: 164, y: 194, text: "MP STEAM" }));
const steam = sheet.pipe({ from: mpIn.port("out"), to: e3.port("shell-in"), kind: "utility", number: '3"-MPS-201-A1' });
const tv = sheet.inline(steam, S.valve, { type: "globe", actuator: "diaphragm", fail: "FO", at: [198, 194], tag: "TV-101" });
const mpOut = sheet.add(S.utility({ x: 265, y: 232, text: "MP COND" }));
sheet.pipe({ from: e3.port("shell-out"), to: mpOut.port("in"), kind: "utility", number: '2"-MPC-202-A1' });

// ---------------------------------------------------------------- control loops
const tt = sheet.add(S.instrument({ x: 170, y: 144, tag: "TT-101" }));
sheet.connect({ from: col.port("right", 0.5), to: tt.port("left") });
const tic = sheet.add(S.instrument({ x: 170, y: 162, tag: "TIC-101", location: "dcs" }));
sheet.signal({ from: tt.port("bottom"), to: tic.port("top") });
sheet.signal({ from: tic.port("right"), to: tv.port("actuator"), via: [[198, 162]] });

const lt = sheet.add(S.instrument({ x: 286, y: 82, tag: "LT-101" }));
sheet.connect({ from: d1.port("right"), to: lt.port("left") });
const lic = sheet.add(S.instrument({ x: 286, y: 98, tag: "LIC-101", location: "dcs" }));
sheet.signal({ from: lt.port("bottom"), to: lic.port("top") });
sheet.signal({ from: lic.port("bottom"), to: lv.port("actuator") });

const pt = sheet.add(S.instrument({ x: 160, y: 68, tag: "PT-101" }));
sheet.connect({ from: s3.tap([160, 82]).flip(), to: pt.port("bottom") });
const pic = sheet.add(S.instrument({ x: 160, y: 48, tag: "PIC-101", location: "dcs" }));
sheet.signal({ from: pt.port("top"), to: pic.port("bottom") });
sheet.signal({ from: pic.port("right"), to: pv.port("actuator"), via: [[262, 48]] });

// ---------------------------------------------------------------- stream numbers and table
sheet.streamNumber(s1, 1, { at: 0.9 });
sheet.streamNumber(s2, 2, { at: 0.9 });
sheet.streamNumber(s3, 3, { at: 0.9 });
sheet.streamNumber(s4, 4, { at: 0.9 });
sheet.streamNumber(s5, 5, { at: 0.5 });
sheet.streamNumber(dist, 6, { at: 0.1 });
sheet.streamNumber(bot, 7, { at: 0.6 });
sheet.streamNumber(rbRet, 8, { at: 0.5 });

sheet.streamTable({
  box: [28, 250, 330],
  streams: [1, 2, 3, 4, 5, 6, 7, 8],
  rows: [
    { label: "Phase", values: ["liquid", "liquid", "vapour", "liquid", "liquid", "liquid", "liquid", "vapour"] },
    { label: "Temperature (degC)", values: [25, 92, 84, 82, 82, 82, 111, 111] },
    { label: "Pressure (barg)", values: [3.0, 2.6, 1.2, 1.1, 1.1, 1.1, 1.6, 1.6] },
    { label: "Mass flow (t/h)", values: [20.0, 20.0, 31.0, 31.0, 20.8, 10.2, 9.8, 14.5] },
    { label: "Benzene (mol %)", values: [50, 50, 99.5, 99.5, 99.5, 99.5, 2.0, 5.0] },
  ],
});

mkdirSync(out, { recursive: true });
const file = join(out, "pfd-distillation.svg");
writeFileSync(file, sheet.render({ desc: "PFD of a benzene-toluene distillation column: feed preheater, tray column, overhead condenser, reflux drum, reflux pump, reboiler and bottoms pump, with control loops, stream numbers and a stream table." }));
for (const warning of sheet.warnings) console.warn(`WARN ${warning}`);
console.log(file);
