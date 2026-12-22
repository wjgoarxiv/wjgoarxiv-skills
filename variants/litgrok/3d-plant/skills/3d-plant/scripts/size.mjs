#!/usr/bin/env node
// Gives every part of a plant graph real dimensions. Sizes come from the drawing (line numbers, equipment info such as
// "2.5 m3" or "0-40 L/h at 6 barg") and the standards tables; anything the drawing does not say is filled by a named
// rule and written to the assumptions ledger, so the engineer can see every guess.
//
// Usage: size.mjs plant.json [--out sized.json] [--assumptions assumptions.md]
// Exit codes: 0 ok, 2 a size outside the tables or an unreadable graph.
import { readFileSync, writeFileSync } from 'node:fs';
import { FITTING, TUBE, flange, nps, supportSpan, valveLength } from '../data/standards.mjs';
import { validate } from './lib/graph.mjs';
import { shaftsOf } from './lib/plan.mjs';

/** Default line material and schedule by fluid code when the piping class does not say. */
const FLUID_MATERIAL = {
  NAOCL: { material: 'PVC-U', schedule: 80, why: 'hypochlorite attacks carbon and stainless steel; PVC-U Schedule 80 is the usual choice' },
  HCL: { material: 'PVC-U', schedule: 80, why: 'hydrochloric acid service' },
  NAOH: { material: 'CS', schedule: 80, why: 'caustic service, carbon steel Schedule 80' },
  CW: { material: 'CS', schedule: 40, why: 'cooling water, carbon steel Schedule 40' },
  STM: { material: 'CS', schedule: 80, why: 'steam, carbon steel Schedule 80' },
  CO2: { material: 'SS316', schedule: '10S', why: 'carbon dioxide service, stainless 10S' },
  N2: { material: 'SS316', schedule: '10S', why: 'nitrogen, stainless 10S' },
};
const MATERIAL_WORDS = [['SS316', /\b(SS\s?316L?|316L?)\b/iu], ['SS304', /\b(SS\s?304L?|304L?)\b/iu], ['HDPE', /\bHDPE\b/iu], ['PVC-U', /\bPVC(-U)?\b/iu],
  ['PP', /\bPP\b/iu], ['CS', /\b(carbon steel|CS)\b/iu], ['glass', /\b(glass|borosilicate)\b/iu]];

const VALVE_TYPE = (kind) => {
  const t = kind.split('.')[1];
  if (['gate', 'ball', 'globe', 'check', 'butterfly'].includes(t)) return t;
  if (['needle', 'plug', 'diaphragm', 'threeway', 'angle'].includes(t)) return { needle: 'globe', plug: 'ball', diaphragm: 'globe', threeway: 'ball', angle: 'globe' }[t];
  if (['regulator', 'backpressure', 'safety'].includes(t)) return 'globe';
  return null;
};

/** Footprints (length, width, height in mm) by shaft power: the first row whose kW is not exceeded. Typical catalogue sizes. */
const FRAME = {
  centrifugal: [[4, 900, 400, 450], [15, 1250, 490, 560], [45, 1600, 660, 720], [Infinity, 2000, 800, 950]],
  pump: [[4, 700, 400, 500], [15, 1000, 500, 650], [Infinity, 1500, 700, 900]],
  compressor: [[75, 1400, 800, 900], [250, 2000, 1300, 1300], [Infinity, 2600, 1800, 1600]],
  motor: [[4, 400, 250, 300], [15, 620, 350, 420], [45, 850, 500, 560], [110, 1100, 650, 750], [250, 1350, 780, 900], [Infinity, 1750, 950, 1100]],
};
const frameFor = (type, kw) => { const [, L_mm, W_mm, H_mm] = FRAME[type].find((r) => kw <= r[0]); return { L_mm, W_mm, H_mm }; };

/** Common gas cylinders: water volume in litres, outside diameter, height to the neck. */
const CYLINDER = [[10, 140, 900], [20, 204, 850], [40, 229, 1180], [50, 229, 1480]];

/** A shell for a transfer area: 3/4 in tubes on a 1 in triangular pitch, one tube pass, the shortest standard tube that makes the shell
 *  at least six diameters long, and the next standard shell size up. Returns the tube count and length with the shell. */
export function shellFor(area_m2) {
  const TUBE_OD = 19.05, PITCH = 25.4, LENGTHS = [2440, 3660, 4880, 6100], SHELLS = [219, 273, 324, 356, 406, 457, 508, 559, 610];
  let out;
  for (const len of LENGTHS) {
    const tubes = Math.ceil(area_m2 / (Math.PI * TUBE_OD * len * 1e-6));
    const id = PITCH * Math.sqrt((0.87 * tubes) / (0.785 * 0.93));
    const D = SHELLS.find((d) => d - 20 >= id) ?? Math.ceil((id + 20) / 50) * 50;
    out = { D_mm: D, L_mm: Math.round(len + 1.5 * D), tubes, tube_mm: len };
    if (len >= 6 * D) break;
  }
  return out;
}

/** Reads "2.5 m3", "1 L", "500 L", "0-40 L/h at 6 barg" and similar into numbers. */
export function readInfo(lines = []) {
  const text = lines.join('; ');
  const out = {};
  const vol = /(\d+(?:\.\d+)?)\s*(m3|m³|L|l)\b(?!\s*\/)/u.exec(text);
  if (vol) out.volume_m3 = Number(vol[1]) * (vol[2].toLowerCase() === 'l' ? 1e-3 : 1);
  const flow = /(?:(\d+(?:\.\d+)?)\s*-\s*)?(\d+(?:\.\d+)?)\s*(L\/h|m3\/h|m³\/h|L\/min)/u.exec(text);
  if (flow) out.flow_m3h = Number(flow[2]) * ({ 'L/h': 1e-3, 'm3/h': 1, 'm³/h': 1, 'L/min': 0.06 }[flow[3]]);
  const p = /(\d+(?:\.\d+)?)\s*(barg|MPa)\b/u.exec(text);
  if (p) out.pressure_barg = Number(p[1]) * (p[2] === 'MPa' ? 10 : 1);
  if (/atmospheric/iu.test(text)) out.pressure_barg = 0;
  const dn = /\bDN\s?(\d{2,5})\b(?:\s*[x×]\s*(\d+(?:\.\d+)?)\s*(mm|m)\b)?/u.exec(text);
  if (dn) { out.diameter_mm = Number(dn[1]); if (dn[2]) out.height_mm = Number(dn[2]) * (dn[3] === 'm' ? 1000 : 1); }
  const bore = /(\d+(?:\.\d+)?)\s*mm\s+ID\b/u.exec(text);
  if (bore) out.bore_mm = Number(bore[1]);
  const cartridge = /\d+\s*[x×]\s*(\d+(?:\.\d+)?)\s*in\s+cartridges?\b/u.exec(text);
  if (cartridge) out.cartridge_mm = Math.round(Number(cartridge[1]) * 25.4);
  const area = /(\d+(?:\.\d+)?)\s*(?:m2|m²)(?![\w/])/u.exec(text);
  if (area) out.area_m2 = Number(area[1]);
  const power = /(\d+(?:\.\d+)?)\s*(kW|MW)\b/u.exec(text);
  if (power) out.power_kw = Number(power[1]) * (power[2] === 'MW' ? 1000 : 1);
  const shell = /([^,;]*)\bshell\b/iu.exec(text)?.[1] ?? ''; // "CS shell, SS316 tubes" is a carbon steel exchanger
  for (const words of [shell, text]) for (const [m, re] of MATERIAL_WORDS) if (!out.material && re.test(words)) out.material = m;
  return out;
}

const round = (v) => Math.round(v);

/** Sizes one plant graph. Returns { sized, assumptions } or throws a RangeError for an out-of-table size. */
export function sizePlant(graph) {
  const g = structuredClone(graph);
  const assumptions = [];
  const assume = (ref, what, value, rule) => assumptions.push({ ref, what, value, rule });

  const drives = new Map(shaftsOf(g).map((s) => [s.driver, g.equipment.find((e) => e.id === s.machine)]));
  for (const e of g.equipment) {
    const info = readInfo(e.info);
    const [x0, y0, x1, y1] = e.box ?? [0, 0, 1, 1];
    const aspect = Math.max(0.2, (y1 - y0) / Math.max(0.1, x1 - x0));
    const head = e.kind.split('.')[0];
    const s = { basis: [] };
    if (info.material) s.material = info.material;
    else { s.material = 'SS304'; assume(e.tag, 'material', 'SS304', 'no material on the drawing; stainless 304 as a neutral default'); }
    if (info.pressure_barg !== undefined) s.design_pressure_barg = info.pressure_barg;
    if (info.volume_m3) s.volume_m3 = info.volume_m3;
    if (head === 'gas') {
      const L = (info.volume_m3 ?? 0.04) * 1000;
      const [litres, D, H] = CYLINDER.reduce((p, c) => (Math.abs(c[0] - L) < Math.abs(p[0] - L) ? c : p));
      Object.assign(s, { D_mm: D, H_mm: H });
      assume(e.tag, 'cylinder', `${D} x ${H} mm`, `${info.volume_m3 ? `${L} L on the drawing` : 'no volume on the drawing'}; the common ${litres} L cylinder`);
    } else if (head === 'vessel') {
      const r = Math.min(10, Math.max(0.5, aspect));
      const lying = e.kind === 'vessel.horizontal';
      const long = lying ? 'L_mm' : 'H_mm';
      if (info.bore_mm) {
        const wall = Math.max(2, 0.01 * info.bore_mm);
        Object.assign(s, { id_mm: info.bore_mm, D_mm: round(info.bore_mm + 2 * wall) });
        s.basis.push(`bore ${info.bore_mm} mm from the drawing`);
        assume(e.tag, 'wall', `${wall} mm`, 'no wall on the drawing; 1 % of the bore, at least 2 mm');
      } else if (info.diameter_mm) {
        s.D_mm = info.diameter_mm;
        s.basis.push(`DN ${info.diameter_mm} from the drawing`);
        assume(e.tag, 'diameter basis', `${s.D_mm} mm outside`, 'the drawing gives a nominal diameter; taken as the outside of the shell');
      }
      if (info.cartridge_mm && !lying) {
        info.height_mm = info.cartridge_mm + 100;
        if (info.volume_m3) s.D_mm = round(Math.sqrt((4 * info.volume_m3) / (Math.PI * (info.height_mm / 1000))) * 1000);
        assume(e.tag, 'straight height', `${info.height_mm} mm`, `the ${info.cartridge_mm} mm cartridges on the drawing and 100 mm for their seats; the diameter follows from the volume`);
      }
      if (info.height_mm) {
        s[long] = info.height_mm;
        s.basis.push(info.cartridge_mm ? 'cartridge length from the drawing' : `length ${info.height_mm / 1000} m from the drawing`);
      } else if (info.volume_m3 && s.D_mm) {
        s[long] = round((4 * info.volume_m3 * 1e9) / (Math.PI * s.D_mm ** 2));
        s.basis.push(`volume ${info.volume_m3} m3 from the drawing`);
      } else if (info.volume_m3) {
        // H/D from the symbol's own proportions on the sheet (the drafter drew it tall or squat), clamped to 0.5-10; a drum lies at 3
        const q = lying ? 3 : r;
        const D = Math.cbrt((4 * info.volume_m3) / (Math.PI * q));
        s.D_mm = round(D * 1000); s[long] = round(D * q * 1000);
        s.basis.push(`volume ${info.volume_m3} m3 from the drawing`);
        if (lying) assume(e.tag, 'length to diameter', 3, 'usual proportion of a horizontal drum');
        else assume(e.tag, 'height to diameter', Number(r.toFixed(2)), 'ratio of the symbol as drawn');
      } else {
        const known = !!s.D_mm;
        s.D_mm ??= 1000; s[long] = round(s.D_mm * (lying ? 3 : r));
        if (known) assume(e.tag, lying ? 'length' : 'height', `${s[long]} mm`, `no ${lying ? 'length' : 'height'} on the drawing; ${lying ? 'three diameters' : 'the proportions as drawn'}`);
        else assume(e.tag, 'diameter', '1000 mm', `no size on the drawing; 1 m with ${lying ? 'a length of three diameters' : 'the drawn proportions'}`);
      }
    } else if (head === 'pump' || head === 'compressor') {
      const t = e.kind.split('.')[1];
      const small = head === 'pump' && (info.flow_m3h ?? 1) < 0.5;
      const type = head === 'compressor' ? 'compressor' : t === 'centrifugal' ? t : 'pump';
      Object.assign(s, small ? { L_mm: 300, W_mm: 200, H_mm: 260 } : frameFor(type, info.power_kw ?? 0));
      if (info.flow_m3h !== undefined) s.flow_m3h = info.flow_m3h;
      const what = head === 'compressor' ? `${t} compressor on its skid` : `${t} pump on its baseplate with motor`;
      assume(e.tag, 'footprint', `${s.L_mm} x ${s.W_mm} x ${s.H_mm} mm`, small ? 'small metering pump class (below 0.5 m3/h)' : info.power_kw ? `typical ${what} for the ${info.power_kw} kW on the drawing` : `typical small ${what}; no power on the drawing`);
    } else if (head === 'drive') {
      const own = info.power_kw, kw = own ?? readInfo(drives.get(e.id)?.info).power_kw;
      Object.assign(s, frameFor('motor', kw ?? 45));
      assume(e.tag, 'footprint', `${s.L_mm} x ${s.W_mm} x ${s.H_mm} mm`, kw ? `typical motor for ${kw} kW, ${own ? 'on the drawing' : `the power of ${drives.get(e.id).tag} it drives`}` : 'no power on the drawing; a 45 kW motor frame');
    } else if (head === 'exchanger' && ['plate', 'aircooler'].includes(e.kind.split('.')[1])) {
      Object.assign(s, e.kind.endsWith('plate') ? { L_mm: 600, W_mm: 300, H_mm: 900 } : { L_mm: 3000, W_mm: 1600, H_mm: 1500 });
      assume(e.tag, 'envelope', `${s.L_mm} x ${s.W_mm} x ${s.H_mm} mm`, `${info.area_m2 ? `${info.area_m2} m2 on the drawing, but no sizing rule for this type` : 'no area on the drawing'}; a common small unit`);
    } else if (head === 'exchanger') {
      if (info.area_m2) {
        const x = shellFor(info.area_m2);
        Object.assign(s, { D_mm: x.D_mm, L_mm: x.L_mm });
        s.basis.push(`area ${info.area_m2} m2 from the drawing`);
        assume(e.tag, 'shell', `${x.D_mm} x ${x.L_mm} mm`, `${info.area_m2} m2 on the drawing as ${x.tubes} tubes of 19.05 mm x ${x.tube_mm / 1000} m on a 25.4 mm triangular pitch, one pass; heads add 1.5 shell diameters`);
      } else {
        Object.assign(s, { D_mm: 324, L_mm: 2440 });
        assume(e.tag, 'shell', '12" x 8 ft', 'no area on the drawing; a common TEMA shell');
      }
    } else {
      Object.assign(s, { L_mm: 600, W_mm: 600, H_mm: 1200 });
      assume(e.tag, 'envelope', '600 x 600 x 1200 mm', `no rule for ${e.kind}; a package envelope`);
    }
    e.size = s;
  }

  const sizeOfLine = new Map();
  for (const l of g.lines) {
    if (l.kind?.startsWith('signal')) continue;
    const s = {};
    if (l.kind === 'connection' || l.size_in === undefined) {
      const t = TUBE[0.375];
      Object.assign(s, { form: 'tube', od_mm: t.od, wall_mm: t.wall, minBend_mm: t.minBend, material: 'SS316' });
      assume(l.id, 'size', '3/8" SS316 tube', l.kind === 'connection' ? 'instrument connection without a size' : 'process line without a line number');
    } else {
      const p = nps(l.size_in);
      const fm = FLUID_MATERIAL[l.fluid] ?? { material: 'CS', schedule: 40, why: `no rule for fluid ${l.fluid}; carbon steel Schedule 40` };
      Object.assign(s, { form: 'pipe', nps: l.size_in, od_mm: p.od, schedule: fm.schedule, wall_mm: p.wall[fm.schedule], material: fm.material,
        elbow90_mm: FITTING[l.size_in]?.elbow90 ?? round(1.5 * l.size_in * 25.4), tee_mm: FITTING[l.size_in]?.tee, support_span_m: Number(supportSpan(l.size_in).toFixed(1)) });
      assume(l.id, 'material and schedule', `${fm.material} Sch ${fm.schedule}`, `piping class ${l.class ?? '?'} not in a class table: ${fm.why}`);
      if (fm.material !== 'CS' && fm.material !== 'SS316' && fm.material !== 'SS304') assume(l.id, 'support span', `${s.support_span_m} m`, 'steel water-service span; plastic pipe needs the maker\'s shorter span');
    }
    l.size = s;
    sizeOfLine.set(l.id, s);
  }

  for (const i of g.inline) {
    const line = g.lines.find((l) => l.items.includes(i.id));
    const ls = line && sizeOfLine.get(line.id);
    const s = {};
    if (ls?.form === 'pipe') {
      const type = VALVE_TYPE(i.kind);
      // B16.5 starts at NPS 1/2; smaller bores are threaded (NPT) in practice.
      const threaded = ls.nps < 0.5;
      if (!threaded) s.flange = flange(ls.nps, 150);
      else { s.ends = 'threaded'; s.face_to_face_mm = round(Math.max(4 * ls.od_mm, 50)); assume(i.tag ?? i.id, 'end connection', 'threaded NPT', `NPS ${ls.nps} is below the smallest B16.5 flange`); i.size = s; continue; }
      if (type) {
        try { s.face_to_face_mm = valveLength(type, ls.nps); }
        catch { s.face_to_face_mm = round(2.4 * ls.od_mm + 60); assume(i.id, 'length', `${s.face_to_face_mm} mm`, `no B16.10 length for ${type} at NPS ${ls.nps}`); }
        if (type !== i.kind.split('.')[1]) assume(i.tag ?? i.id, 'length', `${s.face_to_face_mm} mm`, `${i.kind} sized as a ${type} valve body`);
      } else {
        s.face_to_face_mm = round(Math.max(3 * ls.od_mm, 120));
        assume(i.tag ?? i.id, 'length', `${s.face_to_face_mm} mm`, `${i.kind}: no standard length; three pipe diameters, at least 120 mm`);
      }
      assume(i.tag ?? i.id, 'end connection', 'flanged class 150', 'no rating on the drawing');
    } else if (ls) {
      s.face_to_face_mm = 60;
      assume(i.tag ?? i.id, 'length', '60 mm', 'tube-size inline item');
    }
    i.size = s;
  }
  return { sized: g, assumptions };
}

export function assumptionsMarkdown(sized, assumptions) {
  const rows = assumptions.map((a) => `| ${a.ref} | ${a.what} | ${a.value} | ${a.rule} |`);
  return [`# Assumptions for ${sized.source?.title ?? 'this plant'}`, '',
    'Every value below was not on the drawing, or was worked out from it by the rule given. Change the drawing or the sized file and rebuild to replace one.', '',
    '| Item | What | Value | Rule |', '| --- | --- | --- | --- |', ...rows, ''].join('\n');
}

/** The ledger of a plant built on a bench (`parts` from the probe): the lab library builds its pieces at their own size and the lines
 *  as tube, so the plant rules for those are replaced by what was built. */
export function benchLedger(text, g, parts) {
  const rows = new Map(); // item as the ledger names it -> [the rules that did not apply, the row that did]
  const mm = (b) => [b[3] - b[0], b[4] - b[1], b[5] - b[2]].map(Math.round).join(' x ');
  const sized = ['footprint', 'envelope', 'height to diameter', 'diameter', 'wall', 'straight height', 'length', 'end connection'];
  for (const [group, key] of [['equipment', 'equipment'], ['inline', 'inline']]) for (const i of g[group] ?? []) {
    const p = parts[key]?.[i.id];
    if (p?.maker?.startsWith('lab.') && p.maker !== 'lab.gas-cylinder-2stage') rows.set(i.tag ?? i.id, [sized, `size | ${mm(p.box)} mm | the bench part ${p.maker} at its own size${group === 'inline' ? ', with tube fittings' : ''}`]);
  }
  for (const l of g.lines ?? []) {
    const t = TUBE[parts.lines?.[l.id]?.tube];
    if (t && l.size?.form === 'pipe') rows.set(l.id, [['material and schedule', 'support span'], `size and material | SS316 tube, ${t.od} x ${t.wall} mm | a bench line of this size is stainless tube with compression fittings`]);
  }
  const written = new Set();
  return text.split('\n').flatMap((line) => {
    const [, item, what] = /^\| ([^|]+?) \| ([^|]+?) \|/u.exec(line) ?? [];
    const r = rows.get(item);
    if (!r || !r[0].includes(what)) return [line];
    if (written.has(item)) return [];
    written.add(item);
    return [`| ${item} | ${r[1]} |`];
  }).join('\n');
}

export function main(argv) {
  const file = argv.find((a, i) => !a.startsWith('--') && !['--out', '--assumptions'].includes(argv[i - 1]));
  if (!file) { console.error('usage: size.mjs plant.json [--out sized.json] [--assumptions assumptions.md]'); return 2; }
  let graph;
  try { graph = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { console.log(`size: ${file} is not readable JSON (${e.message})`); return 2; }
  const bad = validate(graph);
  if (bad.length) { bad.forEach((b) => console.log(`size: ${b}`)); return 2; }
  let r;
  try { r = sizePlant(graph); } catch (e) { if (e instanceof RangeError) { console.log(`size: ${e.message}`); return 2; } throw e; }
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const text = JSON.stringify(r.sized, null, 1);
  if (arg('--out')) writeFileSync(arg('--out'), text); else console.log(text);
  if (arg('--assumptions')) writeFileSync(arg('--assumptions'), assumptionsMarkdown(r.sized, r.assumptions));
  console.error(`size: ${r.sized.equipment.length} equipment, ${r.sized.lines.filter((l) => l.size).length} lines and ${r.sized.inline.length} inline items sized; ${r.assumptions.length} assumptions`);
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)));
