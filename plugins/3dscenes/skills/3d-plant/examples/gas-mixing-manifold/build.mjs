// Example drawing for 3d-plant: P&ID of a three-gas mixing manifold on an A3 sheet.
// Three cylinders (CH4, CO2, N2) each go through a block valve, a regulator, a mass flow controller
// with its FIC loop and a check valve into one manifold, then a buffer vessel with PT and PSV, and
// out to a gas analyser.
// node build.mjs [out-dir]  ->  pid-gas-mixing-manifold.svg
// Flows, pressures and set points are invented for the example.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as S from "../../../../../figures/skills/lit-schematic/scripts/lib/pid.mjs";
import { createSheet } from "../../../../../figures/skills/lit-schematic/scripts/lib/sheet.mjs";

const out = resolve(process.argv[2] ?? ".");

const sheet = createSheet({
  size: "A3",
  title: "Three-gas mixing manifold",
  subtitle: "Piping and instrumentation diagram",
  number: "3DP-EX-008",
  rev: "A",
  date: "2026-12-21",
  project: "3d-plant example corpus",
  owner: "wjgoarxiv-skills",
  drawn: "LS",
  notes: [
    "Line numbers read size - fluid code - sequence - piping class. CH4 methane, CO2 carbon dioxide, N2 nitrogen, MX mixed gas.",
    "Each gas runs through a block valve, a regulator, a mass flow controller and a check valve into the common manifold.",
    "FIC-101 to FIC-103 set the flow of each gas on the DCS; the mixture composition follows from the three set points.",
    "V-101 smooths the mixture before the analyser. PT-101 alarms high on PIA-101; PSV-101 is set at 30 barg and vents to a safe area.",
    "Cylinders are 15 MPa carbon steel; tubing and the buffer vessel are 316 stainless steel.",
  ],
});

// ---------------------------------------------------------------- equipment
const cylinders = [
  { id: 101, gas: "CH4", x: 34, lane: 90 },
  { id: 102, gas: "CO2", x: 64, lane: 130 },
  { id: 103, gas: "N2", x: 94, lane: 170 },
].map((c) => ({ ...c, cyl: sheet.add(S.gasCylinder({ x: c.x, y: 222, w: 9, h: 34, tag: `GC-${c.id}`, name: `${c.gas} cylinder` })) }));
for (const c of cylinders) sheet.equipmentInfo(c.cyl, ["10 L, 15 MPa, CS"]);

const buffer = sheet.add(S.vessel({ x: 250, y: 185, w: 28, h: 56, tag: "V-101", name: "Buffer vessel" }));
sheet.equipmentInfo(buffer, ["2.0 L, SS316", "40 barg, 100 degC"]);
const analyser = sheet.add(S.unit({ x: 312, y: 232, w: 36, h: 22, caption: "ANALYSER", tag: "AN-101", name: "Gas analyser", ports: { in: ["left", 0.5] } }));
sheet.equipmentInfo(analyser, ["GC-TCD, 0.1 L/min"]);

// ---------------------------------------------------------------- manifold (created first so the lanes can tap it)
const manifold = sheet.pipe({ from: { x: 208, y: 90, dir: [0, 1] }, to: buffer.port("left", 0.5), kind: "process-minor", number: '3/8"-MX-104-S1' });
sheet.inline(manifold, S.valve, { type: "ball", at: [208, 160] });

// ---------------------------------------------------------------- gas lanes
const numbers = { 101: '1/4"-CH4-101-S1', 102: '1/4"-CO2-102-S1', 103: '1/4"-N2-103-S1' };
for (const c of cylinders) {
  const end = c.id === 101 ? { x: 208, y: 90 } : manifold.tap([208, c.lane]);
  const lane = sheet.pipe({ from: c.cyl.port("outlet"), to: end, via: [[c.x, c.lane]], kind: "process-minor", number: numbers[c.id] });
  sheet.inline(lane, S.valve, { type: "ball", at: [112, c.lane] });
  sheet.inline(lane, S.regulator, { at: [132, c.lane], tag: `PCV-${c.id}` });
  const mfc = sheet.inline(lane, S.mfc, { at: [168, c.lane], tag: `FCV-${c.id}` });
  sheet.inline(lane, S.valve, { type: "check", at: [190, c.lane] });
  const fic = sheet.add(S.instrument({ x: mfc.port("signal").x, y: c.lane - 24, tag: `FIC-${c.id}`, location: "dcs" }));
  sheet.signal({ from: fic.port("bottom"), to: mfc.port("signal") });
}

// ---------------------------------------------------------------- manifold instrument
const pi = sheet.add(S.instrument({ x: 224, y: 118, tag: "PI-101" }));
sheet.connect({ from: manifold.tap([208, 118]).flip(), to: pi.port("left") });

// ---------------------------------------------------------------- buffer vessel: PT, PSV, outlet
const topRight = buffer.port("top-right");
const psv = sheet.add(S.safetyValve({ x: topRight.x, y: topRight.y - 22, outlet: "right", tag: "PSV-101", setPressure: "SET 30 barg" }));
sheet.pipe({ from: topRight, to: psv.port("inlet"), kind: "process-minor", arrows: false });
const ventOff = sheet.add(S.offPage({ x: 305, y: psv.port("outlet").y, text: "TO VENT" }));
sheet.pipe({ from: psv.port("outlet"), to: ventOff.port("in"), kind: "process-minor", number: '1/4"-MX-106-S1' });

const ptNozzle = buffer.port("right", 0.2);
const pt = sheet.add(S.instrument({ x: ptNozzle.x + 22, y: ptNozzle.y, tag: "PT-101" }));
sheet.connect({ from: ptNozzle, to: pt.port("left") });
const pia = sheet.add(S.instrument({ x: ptNozzle.x + 56, y: ptNozzle.y, tag: "PIA-101", location: "dcs" }));
sheet.signal({ from: pt.port("right"), to: pia.port("left") });

const outlet = sheet.pipe({ from: buffer.port("bottom"), to: analyser.port("in"), kind: "process-minor", number: '1/4"-MX-105-S1' });
sheet.inline(outlet, S.valve, { type: "needle", at: [285, 232] });

mkdirSync(out, { recursive: true });
const file = join(out, "pid-gas-mixing-manifold.svg");
writeFileSync(file, sheet.render({ desc: "A3 P&ID of a three-gas mixing manifold: three cylinders with regulators, mass flow controllers on FIC loops and check valves into a common manifold, a buffer vessel with PT and PSV, and an outlet to a gas analyser." }));
for (const warning of sheet.warnings) console.warn(`WARN ${warning}`);
console.log(file);
