// Example drawing for 3d-plant: P&ID of a duty/standby cartridge filtration skid on an A3 sheet.
// Feed pump with relief, two cartridge filter housings with isolation valves, vents and drains,
// differential-pressure transmitter across the pair.
// node build.mjs [out-dir]  ->  pid-filtration-skid.svg
// Flows, pressures and set points are invented for the example.

import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import * as S from "../../../../../figures/skills/lit-schematic/scripts/lib/pid.mjs";
import { createSheet } from "../../../../../figures/skills/lit-schematic/scripts/lib/sheet.mjs";

const out = resolve(process.argv[2] ?? ".");

const sheet = createSheet({
  size: "A3",
  title: "Cartridge filtration skid",
  subtitle: "Piping and instrumentation diagram",
  number: "3DP-EX-007",
  rev: "A",
  date: "2026-12-21",
  project: "3d-plant example corpus",
  owner: "wjgoarxiv-skills",
  drawn: "LS",
  notes: [
    "Line numbers read size - fluid code - sequence - piping class. PW process water.",
    "F-101A and F-101B are duty and standby: one housing is in service, the other is isolated for a cartridge change.",
    "PDT-101 reads the pressure drop across the housing in service; PDIA-101 alarms at 1.5 bar, when the cartridges are due.",
    "PSV-101 relieves pump discharge back to the suction line. Each housing has a vent at the top and a drain at the bottom.",
    "Housings are 316 stainless steel, rated 10 barg; piping is 316L.",
  ],
});

// ---------------------------------------------------------------- equipment
const pump = sheet.add(S.pump({ x: 110, y: 110, tag: "P-101", name: "Feed pump" }));
const fa = sheet.add(S.vessel({ x: 200, y: 180, w: 20, h: 38, tag: "F-101A", name: "Cartridge filter, duty" }));
const fb = sheet.add(S.vessel({ x: 250, y: 180, w: 20, h: 38, tag: "F-101B", name: "Cartridge filter, standby" }));
sheet.equipmentInfo(pump, ["30 m3/h at 4 barg", "11 kW, SS316"]);
sheet.equipmentInfo(fa, ["100 L, SS316", "10 barg, 7 x 40 in cartridges"]);
sheet.equipmentInfo(fb, ["100 L, SS316", "10 barg, 7 x 40 in cartridges"]);

// ---------------------------------------------------------------- suction and discharge
const feed = sheet.add(S.offPage({ x: 28, y: 110, text: "FEED" }));
const suction = sheet.pipe({ from: feed.port("out"), to: pump.port("suction"), kind: "process-major", number: '3"-PW-101-S1' });
sheet.inline(suction, S.valve, { type: "ball", at: [52, 110] });
sheet.inline(suction, S.filter, { at: [64, 110] });

const header = sheet.pipe({ from: pump.port("discharge"), to: fb.port("top-left"), via: [[245, 105]], kind: "process-major", number: '3"-PW-102-S1' });
sheet.inline(header, S.valve, { type: "check", at: [134, 105] });
sheet.inline(header, S.valve, { type: "ball", at: [146, 105] });
const branchA = sheet.pipe({ from: header.tap([195, 105]), to: fa.port("top-left"), kind: "process-major", number: '3"-PW-103-S1' });
sheet.inline(branchA, S.valve, { type: "ball", at: [195, 125] });
sheet.inline(header, S.valve, { type: "ball", at: [245, 125] });

// Relief back to the suction.
const psv = sheet.add(S.safetyValve({ x: 160, y: 86, outlet: "left", tag: "PSV-101", setPressure: "SET 8 barg" }));
sheet.pipe({ from: header.tap([160, 105]).flip(), to: psv.port("inlet"), kind: "process-minor", arrows: false });
sheet.pipe({ from: psv.port("outlet"), to: suction.tap([90, 110]).flip(), via: [[90, 86]], kind: "process-minor", number: '1"-PW-104-S1' });

// ---------------------------------------------------------------- outlet header
const filtrate = sheet.add(S.offPage({ x: 300, y: 242, text: "FILTRATE" }));
const outlet = sheet.pipe({ from: fa.port("bottom-right"), to: filtrate.port("in"), via: [[205, 242]], kind: "process-major", number: '3"-PW-105-S1' });
sheet.inline(outlet, S.valve, { type: "ball", at: [205, 208] });
const outletB = sheet.pipe({ from: fb.port("bottom-right"), to: outlet.tap([255, 242]).flip(), kind: "process-major", number: '3"-PW-106-S1' });
sheet.inline(outletB, S.valve, { type: "ball", at: [255, 208] });

// ---------------------------------------------------------------- vents and drains
for (const [f, x, seqV, seqD] of [[fa, 200, 107, 108], [fb, 250, 109, 110]]) {
  const v = sheet.add(S.vent({ x: x + 5, y: 118 }));
  const vl = sheet.pipe({ from: f.port("top-right"), to: v.port("in"), kind: "process-minor", arrows: false, number: `1/2"-PW-${seqV}-S1` });
  sheet.inline(vl, S.valve, { type: "ball", at: [x + 5, 124] });
  const d = sheet.add(S.drain({ x: x - 5, y: 232 }));
  const dl = sheet.pipe({ from: f.port("bottom-left"), to: d.port("in"), kind: "process-minor", arrows: false, number: `1/2"-PW-${seqD}-S1` });
  sheet.inline(dl, S.valve, { type: "ball", at: [x - 5, 225.5] });
}

// ---------------------------------------------------------------- instruments
const pi1 = sheet.add(S.instrument({ x: 123, y: 125, tag: "PI-101" }));
sheet.connect({ from: header.tap([123, 105]), to: pi1.port("top") });
const pdt = sheet.add(S.instrument({ x: 225, y: 170, tag: "PDT-101" }));
sheet.connect({ from: header.tap([225, 105]), to: pdt.port("top") });
sheet.connect({ from: outlet.tap([225, 242]).flip(), to: pdt.port("bottom") });
const pdia = sheet.add(S.instrument({ x: 292, y: 152, tag: "PDIA-101", location: "dcs" }));
sheet.signal({ from: pdt.port("right"), to: pdia.port("left"), via: [[236, 170], [236, 152]] });
const pi2 = sheet.add(S.instrument({ x: 278, y: 222, tag: "PI-102" }));
sheet.connect({ from: outlet.tap([278, 242]).flip(), to: pi2.port("bottom") });

mkdirSync(out, { recursive: true });
const file = join(out, "pid-filtration-skid.svg");
writeFileSync(file, sheet.render({ desc: "A3 P&ID of a duty and standby cartridge filtration skid: feed pump with relief, two filter housings with isolation valves, vents and drains, and a differential-pressure transmitter." }));
for (const warning of sheet.warnings) console.warn(`WARN ${warning}`);
console.log(file);
