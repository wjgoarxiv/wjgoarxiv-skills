// Example drawing for 3d-plant: P&ID of a two-stage CO2 compression train on a 594 x 340 mm sheet (A2 width).
// Suction knock-out drum, stage-1 compressor, intercooler, second knock-out drum, stage-2 compressor,
// aftercooler, with relief, check valves, a spillback loop and cooling-water temperature loops.
// node build.mjs [out-dir]  ->  pid-co2-compression.svg
// Pressures, flows and set points are invented for the example.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as S from "../../../../../figures/skills/lit-schematic/scripts/lib/pid.mjs";
import { createSheet } from "../../../../../figures/skills/lit-schematic/scripts/lib/sheet.mjs";

const out = resolve(process.argv[2] ?? ".");

const sheet = createSheet({
  size: [594, 340],
  title: "Two-stage CO2 compression",
  subtitle: "Piping and instrumentation diagram",
  number: "3DP-EX-005",
  rev: "A",
  date: "2026-12-21",
  project: "3d-plant example corpus",
  owner: "wjgoarxiv-skills",
  drawn: "LS",
  notes: [
    "Line numbers read size - fluid code - sequence - piping class. CO2 carbon dioxide, CD condensate, CWS/CWR cooling water, FL flare.",
    "CO2 enters at 1.2 barg and leaves at 40 barg: stage 1 to 7 barg, intercooled to 35 degC, stage 2 to 40 barg, aftercooled to 40 degC.",
    "PSV-101 protects the intercooler and V-102 (design 12 barg); PSV-102 protects the discharge (design 50 barg). Both go to the flare header.",
    "PIC-101 opens PV-101 to spill discharge gas back to V-101 when discharge pressure rises. TIC-101 and TIC-102 trim cooling water on the return.",
    "Check valves on both compressor discharges. Knock-out drum condensate is drained to the closed drain.",
  ],
});

// ---------------------------------------------------------------- equipment
const V1 = sheet.add(S.vessel({ x: 95, y: 180, w: 16, h: 56, demister: true, tag: "V-101", name: "Suction knock-out drum" }));
const K1 = sheet.add(S.compressor({ x: 150, y: 120, type: "reciprocating", tag: "K-101", name: "Stage 1 compressor" }));
const M1 = sheet.add(S.motor({ x: 150, y: 146, tag: "M-101" }));
const E1 = sheet.add(S.shellTube({ x: 215, y: 100, w: 30, h: 12, tag: "E-101", name: "Intercooler" }));
const V2 = sheet.add(S.vessel({ x: 285, y: 180, w: 24, h: 56, demister: true, tag: "V-102", name: "Interstage knock-out drum" }));
const K2 = sheet.add(S.compressor({ x: 345, y: 120, type: "reciprocating", tag: "K-102", name: "Stage 2 compressor" }));
const M2 = sheet.add(S.motor({ x: 345, y: 146, tag: "M-102" }));
const E2 = sheet.add(S.shellTube({ x: 410, y: 100, w: 30, h: 12, tag: "E-102", name: "Aftercooler" }));
sheet.equipmentInfo(V1, ["3.0 m3, CS", "10 barg, 60 degC"]);
sheet.equipmentInfo(K1, ["450 kW, 3000 Nm3/h", "1.2 to 7 barg"]);
sheet.equipmentInfo(E1, ["60 m2, CS shell, SS316 tubes", "1.1 MW"]);
sheet.equipmentInfo(V2, ["1.8 m3, CS", "12 barg, 60 degC"]);
sheet.equipmentInfo(K2, ["380 kW, 3000 Nm3/h", "7 to 40 barg"]);
sheet.equipmentInfo(E2, ["35 m2, CS shell, SS316 tubes", "0.6 MW"]);

// ---------------------------------------------------------------- CO2 trunk
const feedPort = V1.port("left", 0.2);
const feedIn = sheet.add(S.offPage({ x: 30, y: feedPort.y, text: "CO2 IN" }));
sheet.pipe({ from: feedIn.port("out"), to: feedPort, kind: "process-major", number: '4"-CO2-101-A1' });

const suct = sheet.pipe({ from: V1.port("top"), to: K1.port("inlet"), kind: "process-major", number: '4"-CO2-102-A1' });
sheet.inline(suct, S.valve, { type: "ball", at: [95, 136] });
const dis1 = sheet.pipe({ from: K1.port("outlet"), to: E1.port("tube-in"), kind: "process-major", number: '3"-CO2-103-B1' });
sheet.inline(dis1, S.valve, { type: "check", at: [172, 120] });
const v2Port = V2.port("left", 0.2);
const inter = sheet.pipe({ from: E1.port("tube-out"), to: v2Port, via: [[228, 80], [250, 80], [250, v2Port.y]], kind: "process-major", number: '3"-CO2-104-B1' });
const suct2 = sheet.pipe({ from: V2.port("top"), to: K2.port("inlet"), kind: "process-major", number: '3"-CO2-105-B1' });
sheet.inline(suct2, S.valve, { type: "ball", at: [285, 136] });
const dis2 = sheet.pipe({ from: K2.port("outlet"), to: E2.port("tube-in"), kind: "process-major", number: '2"-CO2-106-C1' });
sheet.inline(dis2, S.valve, { type: "check", at: [368, 120] });
const prodOut = sheet.add(S.offPage({ x: 470, y: 80, text: "TO DRYER" }));
const prod = sheet.pipe({ from: E2.port("tube-out"), to: prodOut.port("in"), via: [[423, 80]], kind: "process-major", number: '2"-CO2-107-C1' });

// Knock-out drum condensate to the closed drain.
for (const [vessel, x, seq] of [[V1, 95, 109], [V2, 285, 110]]) {
  const d = sheet.add(S.drain({ x, y: 246, text: "CD" }));
  const l = sheet.pipe({ from: vessel.port("bottom"), to: d.port("in"), kind: "process-minor", arrows: false, number: `1"-CD-${seq}-A1` });
  sheet.inline(l, S.valve, { type: "globe", at: [x, 216] });
}

// ---------------------------------------------------------------- relief to the flare header
const flare = sheet.add(S.offPage({ x: 480, y: 52, text: "TO FLARE" }));
const psv1 = sheet.add(S.safetyValve({ x: 291, y: 100, outlet: "right", tag: "PSV-101", setPressure: "SET 12 barg" }));
sheet.pipe({ from: V2.port("top-right"), to: psv1.port("inlet"), kind: "process-minor", arrows: false });
const flareHeader = sheet.pipe({ from: psv1.port("outlet"), to: flare.port("in"), via: [[305, 100], [305, 52]], kind: "process-minor", number: '3"-FL-111-A1' });
const psv2 = sheet.add(S.safetyValve({ x: 435, y: 66, outlet: "right", tag: "PSV-102", setPressure: "SET 50 barg" }));
sheet.pipe({ from: prod.tap([435, 80]).flip(), to: psv2.port("inlet"), kind: "process-minor", arrows: false });
sheet.pipe({ from: psv2.port("outlet"), to: flareHeader.tap([466, 52]), via: [[466, 66]], kind: "process-minor", number: '3"-FL-112-A1' });

// ---------------------------------------------------------------- cooling water
function coolingWater(ex, tagTV, seq, size) {
  const inX = ex.port("shell-in").x;
  const outX = ex.port("shell-out").x;
  const cws = sheet.add(S.utility({ x: inX - 44, y: 64, text: "CWS" }));
  const supply = sheet.pipe({ from: cws.port("out"), to: ex.port("shell-in"), kind: "utility", number: `${size}"-CWS-${seq}-A1` });
  sheet.inline(supply, S.valve, { type: "ball", at: [inX, 79] });
  const cwr = sheet.add(S.utility({ x: outX - 6, y: 165, text: "CWR", pointing: "left" }));
  const ret = sheet.pipe({ from: ex.port("shell-out"), to: cwr.port("in"), kind: "utility", number: `${size}"-CWR-${seq + 1}-A1` });
  return sheet.inline(ret, S.valve, { type: "globe", actuator: "diaphragm", fail: "FO", at: [outX, 130], tag: tagTV });
}
const tv1 = coolingWater(E1, "TV-101", 201, 3);
const tv2 = coolingWater(E2, "TV-102", 203, 2);

// ---------------------------------------------------------------- spillback from the discharge to V-101
const spillPort = V1.port("left", 0.65);
const spill = sheet.pipe({ from: prod.tap([458, 80]), to: spillPort, via: [[458, 272], [60, 272], [60, spillPort.y]], kind: "process-minor", number: '2"-CO2-108-C1' });
const pv = sheet.inline(spill, S.valve, { type: "globe", actuator: "diaphragm", fail: "FO", at: [458, 215], tag: "PV-101" });

// ---------------------------------------------------------------- instruments
// Temperature loops: TT on the cooler outlet, TIC in the DCS, trimming the cooling-water return valve.
const tt1 = sheet.add(S.instrument({ x: 238, y: 118, tag: "TT-101" }));
sheet.connect({ from: inter.tap([250, 118]), to: tt1.port("right") });
const tic1 = sheet.add(S.instrument({ x: 238, y: 142, tag: "TIC-101", location: "dcs" }));
sheet.signal({ from: tt1.port("bottom"), to: tic1.port("top") });
sheet.signal({ from: tic1.port("left"), to: tv1.port("actuator"), via: [[224, 142], [224, 130]] });

const tt2 = sheet.add(S.instrument({ x: 445, y: 102, tag: "TT-102" }));
sheet.connect({ from: prod.tap([445, 80]), to: tt2.port("top") });
const tic2 = sheet.add(S.instrument({ x: 445, y: 128, tag: "TIC-102", location: "dcs" }));
sheet.signal({ from: tt2.port("bottom"), to: tic2.port("top") });
sheet.signal({ from: tic2.port("left"), to: tv2.port("actuator"), via: [[422, 128]] });

// Pressure loop: discharge pressure opens the spillback valve.
const pt = sheet.add(S.instrument({ x: 476, y: 150, tag: "PT-101" }));
sheet.connect({ from: spill.tap([458, 150]).flip(), to: pt.port("left") });
const pic = sheet.add(S.instrument({ x: 476, y: 182, tag: "PIC-101", location: "dcs" }));
sheet.signal({ from: pt.port("bottom"), to: pic.port("top") });
sheet.signal({ from: pic.port("left"), to: pv.port("actuator"), via: [[470, 182], [470, 215]] });

// Drum levels: transmitter on the shell, alarm and indication in the DCS.
for (const [vessel, x, tag] of [[V1, 125, "101"], [V2, 318, "102"]]) {
  const nozzle = vessel.port("right", 0.7);
  const lt = sheet.add(S.instrument({ x, y: nozzle.y, tag: `LT-${tag}` }));
  sheet.connect({ from: nozzle, to: lt.port("left") });
  const lia = sheet.add(S.instrument({ x, y: nozzle.y + 26, tag: `LIA-${tag}`, location: "dcs" }));
  sheet.signal({ from: lt.port("bottom"), to: lia.port("top") });
}

// Motors drive the compressors.
sheet.signal({ from: M1.port("shaft"), to: K1.port("drive"), type: "mechanical" });
sheet.signal({ from: M2.port("shaft"), to: K2.port("drive"), type: "mechanical" });

mkdirSync(out, { recursive: true });
const file = join(out, "pid-co2-compression.svg");
writeFileSync(file, sheet.render({ desc: "A2 P&ID of a two-stage CO2 compression train: suction knock-out drum, stage-1 compressor, intercooler, interstage knock-out drum, stage-2 compressor and aftercooler, with relief valves to flare, check valves, spillback pressure control and cooling-water temperature control." }));
for (const warning of sheet.warnings) console.warn(`WARN ${warning}`);
console.log(file);
