#!/usr/bin/env node
// Places the equipment of a sized plant graph by rules and writes layout.json: where each piece stands, how it is turned,
// the skid frame (or lab bench) around the set and the rule each placement came from. The rules are plausibility rules
// for a layout a fabricator would recognise; they are not a hydraulic design and no pump or line is sized by them.
//
//   R1  flow runs left to right in the order the drawing's x positions give; pieces with overlapping x form one column.
//   R2  inside a column, pieces are stacked by the drawing's y order (drawing top toward +Y); a duty/standby pair of
//       like pieces is centred on the flow line, so the two stand side by side.
//   R3  a pump stands beside the vessel that feeds its suction: its column follows that vessel's column directly, and a
//       small vessel tapped from that suction line (a calibration column) joins the vessel's column.
//   R4  1 m maintenance clearance between footprints (150 mm on a lab bench), widened between two columns when the lines
//       that join them need a longer straight run than 1 m for their valves and fittings.
//   R5  a vessel outlet stands at least 0.5 m above the suction of the pump it feeds; a vessel that is too low is lifted on
//       a plinth, one pier per foot where a pipe leaves between the feet. (A plausibility rule for suction head, not an NPSH calculation.)
//   R6  a skid frame 400 mm beyond the outermost footprint carries the set (a lab rig stands on a bench, and floor-standing
//       pieces beside it); off-page and utility terminals sit on the frame's end faces, sources on the left, sinks on the right.
//   R7  a motor whose shaft the drawing joins to a compressor's drive stands on the compressor's shaft line, tip to tip across a
//       coupling; the lower of the two is lifted on a plinth, and the pair is placed as one piece by the rules above.
//
// Usage: layout.mjs sized.json [--parts parts.json] [--lab] [--out layout.json]
// Exit codes: 0 ok, 2 usage, 3 the part probe failed, 5 a piece has no part or does not fit a rule.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CLEARANCE_MM, BENCH_CLEARANCE_MM, CONDENSATE_FALL_MM, FRAME_MARGIN_MM, SUCTION_HEAD_MM, TRESTLE_MM, footprintOf, index, isPiping, shaftsOf, sourceOf, tapParent } from './lib/plan.mjs';
import { probeParts } from './lib/probe.mjs';

export const LAYOUT_SCHEMA = '3dscenes.layout.v1';
const FLOOR_STANDING = ['lab.gas-cylinder-2stage', 'lab.chiller', 'lab.chiller-lowtemp', 'lab.fume-hood'];
const TIE_MM = 100; // section of the beams between two trestles
const COUPLING_GAP_MM = 4; // between the two shaft tips a coupling joins
const BENCH_MM = { length: 1800, depth: 750, height: 900 };

const area = (f) => (f[2] - f[0]) * (f[3] - f[1]);
const sheetBox = (e) => e.box ?? [0, 0, 1, 1];
const cx = (e) => (sheetBox(e)[0] + sheetBox(e)[2]) / 2;
const cy = (e) => (sheetBox(e)[1] + sheetBox(e)[3]) / 2;

/** How long a straight run the items and fittings on a line need, with their mating flanges and two elbow takeoffs. */
function lineNeed(line, idx, parts) {
  const lab = parts.lab;
  let n = 2 * (line.size?.elbow90_mm ?? 60) + (lab ? 0 : 160);
  for (const id of line.items ?? []) {
    const it = idx.all.get(id);
    n += it?.size?.face_to_face_mm ?? 120;
    if (it?.size?.flange) n += 140;
  }
  n += 2 * 80 * (line.size?.tee_mm ? 1 : 0);
  return n;
}

const portOf = (info, name) => info.ports[info.portmap?.[name] ?? name];

/** The footprints of what a piece stands on, those that touch each other joined into one. */
function feetOf(info) {
  const out = [];
  for (const s of (info.solids ?? []).filter((q) => q.box[2] < 1)) {
    let f = [s.box[0], s.box[1], s.box[3], s.box[4]];
    for (let i; (i = out.findIndex((o) => f[0] <= o[2] && f[2] >= o[0] && f[1] <= o[3] && f[3] >= o[1])) >= 0;) {
      const [o] = out.splice(i, 1);
      f = [Math.min(f[0], o[0]), Math.min(f[1], o[1]), Math.max(f[2], o[2]), Math.max(f[3], o[3])];
    }
    out.push(f);
  }
  return out;
}

export function layoutPlant(g, parts, opts = {}) {
  const lab = !!(parts.lab ?? opts.lab);
  const idx = index(g);
  const clear = lab ? BENCH_CLEARANCE_MM : CLEARANCE_MM;
  const rules = new Map(); // id -> [rule strings]
  const note = (id, text) => { if (!rules.has(id)) rules.set(id, []); rules.get(id).push(text); };
  const all = g.equipment ?? [];
  for (const e of all) if (!parts.equipment[e.id]) throw Object.assign(new Error(`${e.tag ?? e.id} (${e.kind}) has no part`), { code: 5 });
  const own = (e) => { const b = parts.equipment[e.id].box; return [b[0], b[1], b[3], b[4]]; };

  // R7: motors on their machine's shaft line. `eq` holds what the other rules place; a coupled motor follows its machine
  const shafts = [];
  for (const s of shaftsOf(g)) {
    const m = parts.equipment[s.machine].ports.drive, d = parts.equipment[s.driver].ports.shaft;
    if (!m || !d || m.dir.some((v, i) => Math.abs(v + d.dir[i]) > 1e-6) || Math.abs(m.dir[2]) > 1e-6 || shafts.some((q) => q.driver === s.driver || q.machine === s.machine)) continue;
    shafts.push({ ...s, m, d, off: m.at.map((v, i) => v + m.dir[i] * COUPLING_GAP_MM - d.at[i]) }); // the motor's origin in the machine's frame
  }
  const follows = new Map(shafts.map((s) => [s.driver, s]));
  const eq = all.filter((e) => !follows.has(e.id));
  const foot = (e) => {
    const f = own(e), s = shafts.find((q) => q.machine === e.id);
    if (!s) return f;
    const b = parts.equipment[s.driver].box;
    return [Math.min(f[0], b[0] + s.off[0]), Math.min(f[1], b[1] + s.off[1]), Math.max(f[2], b[3] + s.off[0]), Math.max(f[3], b[4] + s.off[1])];
  };

  // R1: columns by drawing x
  const sw = g.sheet?.w ?? 420;
  const order = [...eq].sort((a, b) => cx(a) - cx(b));
  let cols = [];
  for (const e of order) {
    const last = cols[cols.length - 1];
    const b = sheetBox(e);
    if (last && b[0] <= last.x1 + 0.03 * sw) { last.items.push(e); last.x1 = Math.max(last.x1, b[2]); } else cols.push({ items: [e], x1: b[2] });
  }
  cols = cols.map((c) => c.items);

  // R3: pumps (and compressors) follow the vessel that feeds them; a small tapped vessel joins that vessel's column
  const isMover = (e) => /^(pump|compressor)\./u.test(e.kind);
  const colOf = (id) => cols.findIndex((c) => c.some((e) => e.id === id));
  for (const e of eq.filter(isMover)) {
    const src = sourceOf(g, idx, e.id);
    if (!src || src.id === e.id) continue;
    const from = colOf(e.id), to = colOf(src.id);
    if (from < 0 || to < 0 || from === to) continue;
    const moving = cols[from];
    if (moving.some((m) => !isMover(m))) continue;
    cols.splice(from, 1);
    const at = colOf(src.id);
    cols.splice(at + 1, 0, moving);
    for (const m of moving) note(m.id, `R3 beside ${src.id}, whose outlet feeds its suction: its column follows ${src.id}'s`);
  }
  for (const v of eq.filter((e) => e.kind.startsWith('vessel.'))) {
    for (const l of g.lines.filter((x) => isPiping(x) && (x.from.ref === v.id || x.to.ref === v.id))) {
      const other = l.from.ref === v.id ? l.to : l.from;
      const parent = tapParent(other);
      const pl = parent && idx.lines.get(parent);
      if (!pl) continue;
      const pump = [pl.to, pl.from].find((p) => p.ref && idx.all.get(p.ref)?.group === 'equipment' && isMover(idx.all.get(p.ref)));
      const src = pump && sourceOf(g, idx, pump.ref);
      if (!src || src.id === v.id) continue;
      const sv = eq.find((e) => e.id === src.id);
      if (area(foot(v)) > 0.2 * area(foot(sv))) continue;
      const from = colOf(v.id), to = colOf(sv.id);
      if (from === to || from < 0 || to < 0) continue;
      cols[from] = cols[from].filter((e) => e.id !== v.id);
      cols[to].push(v);
      cols = cols.filter((c) => c.length);
      note(v.id, `R3 small vessel tapped from the suction line of ${pump.ref}: stands beside ${sv.id}`);
    }
  }

  // R3: a reboiler, fed from a tower's bottom and returning to it, stands in the column next to that tower
  for (const e of eq.filter((x) => x.kind.startsWith('exchanger.'))) {
    const tower = g.lines.filter((l) => isPiping(l) && l.from.ref === e.id).map((l) => idx.all.get(l.to.ref)).find((v) => v?.kind === 'vessel.column');
    const feed = tower && sourceOf(g, idx, e.id, ['tube-in', 'cold-in', 'in']);
    if (!feed) continue;
    const root = isMover(idx.all.get(feed.id)) ? sourceOf(g, idx, feed.id) : feed;
    const from = colOf(e.id), to = colOf(tower.id) + 1;
    if (root?.id !== tower.id || from === to || to >= cols.length) continue;
    cols[from] = cols[from].filter((x) => x.id !== e.id);
    cols[to].push(e);
    cols = cols.filter((c) => c.length);
    note(e.id, `R3 reboiler of ${tower.id}: stands in the column next to it`);
  }

  // R2: stack each column by drawing y; anchor on the largest piece unless the pieces are alike
  const place = new Map();
  const colExtents = [];
  for (const col of cols) {
    const st = [...col].sort((a, b) => cy(a) - cy(b)); // drawing top first
    const areas = st.map((e) => area(foot(e)));
    const alike = Math.max(...areas) <= 1.3 * Math.min(...areas);
    // y of each footprint, top piece at +Y; stack with the clearance between footprints
    let y = 0;
    const ys = [];
    for (let i = 0; i < st.length; i++) {
      const f = foot(st[i]);
      const h = f[3] - f[1];
      if (i === 0) { ys.push({ e: st[i], y0: 0, y1: -h }); y = -h; } else { ys.push({ e: st[i], y0: y - clear, y1: y - clear - h }); y = y - clear - h; }
    }
    // a piece that sets its column's line stands with its own axis on it, not the middle of its footprint: a manway to one side moves no nozzle
    const mid = alike && (lab || st.length > 1) ? (ys[0].y0 + ys[ys.length - 1].y1) / 2 : (() => { const a = ys[areas.indexOf(Math.max(...areas))], f = foot(a.e); return (a.y0 + a.y1) / 2 - (lab ? 0 : (f[1] + f[3]) / 2); })();
    for (const s of ys) {
      const f = foot(s.e);
      const centreY = (s.y0 + s.y1) / 2 - mid;
      place.set(s.e.id, { y: centreY - (f[1] + f[3]) / 2, ybox: [centreY - (f[3] - f[1]) / 2, centreY + (f[3] - f[1]) / 2] });
      if (st.length > 1) note(s.e.id, alike ? 'R2 side by side with its like, centred on the flow line' : 'R2 stacked by the drawing\'s y order beside its column mate');
    }
    colExtents.push({ w: Math.max(...st.map((e) => foot(e)[2] - foot(e)[0])), items: st });
  }

  // R4: columns left to right with the clearance, widened for the lines that join neighbours
  const gaps = [];
  for (let i = 0; i + 1 < cols.length; i++) {
    const a = new Set(cols[i].map((e) => e.id)), b = new Set(cols[i + 1].map((e) => e.id));
    let need = 0;
    for (const l of g.lines) {
      if (!isPiping(l)) continue;
      const ends = [l.from.ref, l.to.ref].filter(Boolean);
      const parents = [l.from, l.to].map(tapParent).filter(Boolean).map((p) => idx.lines.get(p)).filter(Boolean).flatMap((p) => [p.from.ref, p.to.ref]);
      const touches = (s) => ends.some((r) => s.has(r)) || parents.some((r) => s.has(r));
      if (touches(a) && touches(b)) need = Math.max(need, lineNeed(l, idx, parts));
    }
    gaps.push(Math.max(clear, need));
    if (need > clear) for (const e of cols[i + 1]) note(e.id, `R4 gap to the previous column widened to ${Math.round(need)} mm for the straight run its lines need`);
  }
  let x = 0;
  const colX = [];
  for (let i = 0; i < cols.length; i++) {
    colX.push(x + colExtents[i].w / 2);
    x += colExtents[i].w + (gaps[i] ?? 0);
  }
  const equipment = {};
  for (let i = 0; i < cols.length; i++) {
    for (const e of cols[i]) {
      const f = foot(e), p = place.get(e.id);
      const at = [colX[i] - (f[0] + f[2]) / 2, p.y, 0];
      equipment[e.id] = { id: e.id, tag: e.tag ?? e.id, kind: e.kind, at, rotZ: 0, lift: 0, column: i + 1, rules: ['R1 flow left to right: column ' + (i + 1) + ' of ' + cols.length + ' by the drawing\'s x order'] };
      if (cols[i].length > 1) equipment[e.id].rules.push(`R4 ${clear} mm clearance to its column mate`);
      else equipment[e.id].rules.push(`R4 ${clear} mm clearance to the neighbouring columns`);
    }
  }

  // R7: the machine is lifted when its shaft is the lower one
  for (const s of shafts) if (s.off[2] < 0) { const e = equipment[s.machine]; e.lift = -s.off[2]; e.at[2] += e.lift; e.rules.push(`R7 lifted ${Math.round(e.lift)} mm on a plinth to the shaft height of ${s.driver}`); }

  // R5: suction head
  const plinths = [];
  for (const e of eq.filter(isMover)) {
    const src = sourceOf(g, idx, e.id);
    if (!src || !equipment[src.id]) continue;
    const pump = parts.equipment[e.id], vessel = parts.equipment[src.id];
    const sp = pump.ports[pump.portmap?.suction ?? 'suction'] ?? Object.values(pump.ports)[0];
    const vp = vessel.ports[vessel.portmap?.[src.port] ?? src.port];
    if (!sp || !vp) continue;
    const head = (vp.at[2] + equipment[src.id].at[2]) - (sp.at[2] + equipment[e.id].at[2]);
    if (head < SUCTION_HEAD_MM) {
      const lift = Math.ceil((SUCTION_HEAD_MM - head) / 50) * 50;
      equipment[src.id].lift = Math.max(equipment[src.id].lift, lift);
      equipment[src.id].at[2] += lift;
      equipment[src.id].rules.push(`R5 lifted ${lift} mm on a plinth so its outlet stands ${SUCTION_HEAD_MM} mm above the suction of ${e.id}`);
    } else equipment[src.id].rules.push(`R5 outlet ${Math.round(head)} mm above the suction of ${e.id} (at least ${SUCTION_HEAD_MM} mm)`);
  }
  // R8: a condenser stands above the drum its condensate runs into
  if (!lab) for (const e of eq.filter((x) => x.kind.startsWith('exchanger.'))) {
    if (!g.lines.some((l) => isPiping(l) && l.to.ref === e.id && idx.all.get(l.from.ref)?.kind === 'vessel.column' && l.from.port?.startsWith('top'))) continue;
    const out = g.lines.find((l) => isPiping(l) && l.from.ref === e.id && idx.all.get(l.to.ref)?.kind.startsWith('vessel.'));
    const op = out && portOf(parts.equipment[e.id], out.from.port), vp = out && portOf(parts.equipment[out.to.ref], out.to.port);
    if (!op || !vp) continue;
    const fall = op.at[2] + equipment[e.id].at[2] - vp.at[2] - equipment[out.to.ref].at[2];
    const lift = Math.max(0, Math.ceil((CONDENSATE_FALL_MM - fall) / 50) * 50);
    equipment[e.id].lift += lift;
    equipment[e.id].at[2] += lift;
    equipment[e.id].rules.push(`R8 its outlet stands ${Math.round(fall + lift)} mm above the inlet of ${out.to.ref}, so the condensate runs down${lift ? ` (lifted ${lift} mm)` : ''}`);
  }
  for (const s of shafts) {
    const m = equipment[s.machine], e = all.find((q) => q.id === s.driver);
    const at = s.off.map((v, i) => v + m.at[i]);
    equipment[e.id] = { id: e.id, tag: e.tag ?? e.id, kind: e.kind, at, rotZ: 0, lift: Math.max(0, at[2]), column: m.column, rules: [`R7 on the shaft line of ${m.tag}, tip to tip across a coupling (${s.line})${at[2] > 0.5 ? `, on a plinth ${Math.round(at[2])} mm high` : ''}`] };
  }
  for (const e of all) {
    const h = equipment[e.id].lift, a = equipment[e.id].at;
    if (h <= 0.5) continue;
    // one slab under the piece; a pier under each foot where a pipe leaves a nozzle between them
    const piped = g.lines.some((l) => isPiping(l) && l.size?.form === 'pipe' && [l.from, l.to].some((q) => q.ref === e.id && portOf(parts.equipment[e.id], q.port)?.dir[2] < -0.5));
    const steel = h > TRESTLE_MM;
    const feet = feetOf(parts.equipment[e.id]);
    const under = (piped || steel) && feet.length ? feet : [feet.length ? footprintOf(feet.map((f) => [f[0], f[1], 0, f[2], f[3], 0])) : own(e)]; // what stands on the floor: a shaft may reach past it
    under.forEach((f, i) => plinths.push({ id: `plinth-${e.id}${i ? `-${i + 1}` : ''}`, for: e.id, height: h, ...(steel ? { style: 'trestle' } : {}), box: [a[0] + f[0], a[1] + f[1], 0, a[0] + f[2], a[1] + f[3], h] }));
    if (steel && under.length === 2 && under[0][2] !== under[1][2]) {
      // the two trestles tied along both sides, at the top and half way up, clear of a pipe that drops between them
      const [p, q] = [...under].sort((s, t) => s[0] - t[0]), [y0, y1] = [Math.max(p[1], q[1]), Math.min(p[3], q[3])];
      for (const [i, y] of [y0, y1 - TIE_MM].entries()) for (const [j, z] of [h - TIE_MM, h / 2].entries()) {
        plinths.push({ id: `tie-${e.id}-${2 * i + j + 1}`, for: e.id, height: h, style: 'tie', box: [a[0] + p[2], a[1] + y, z, a[0] + q[0], a[1] + y + TIE_MM, z + TIE_MM] });
      }
    }
  }

  // R6: frame or bench
  const boxes = eq.map((e) => { const f = foot(e), a = equipment[e.id].at; return [a[0] + f[0], a[1] + f[1], a[0] + f[2], a[1] + f[3]]; });
  const fp = footprintOf(boxes.map((b) => [b[0], b[1], 0, b[2], b[3], 0]));
  let frame;
  let benchItems = [];
  if (lab) {
    const floor = eq.filter((e) => FLOOR_STANDING.includes(parts.equipment[e.id].maker));
    benchItems = eq.filter((e) => !floor.includes(e));
    const bb = benchItems.map((e) => { const f = foot(e), a = equipment[e.id].at; return [a[0] + f[0], a[1] + f[1], 0, a[0] + f[2], a[1] + f[3], 0]; });
    const bf = bb.length ? footprintOf(bb) : fp;
    const length = Math.min(4000, Math.max(BENCH_MM.length, Math.ceil((bf[2] - bf[0] + 200) / 100) * 100));
    const depth = Math.min(1200, Math.max(BENCH_MM.depth, Math.ceil((bf[3] - bf[1] + 200) / 50) * 50));
    frame = { kind: 'bench', length, depth, height: BENCH_MM.height, at: [(bf[0] + bf[2]) / 2, (bf[1] + bf[3]) / 2, 0], extents: [bf[0] - 100, bf[1] - 100, bf[2] + 100, bf[3] + 100], top_z: BENCH_MM.height,
      rule: 'R6 a lab bench carries the benchtop pieces; gas cylinders and the chiller stand on the floor beside it' };
    for (const e of benchItems) { equipment[e.id].at[2] += BENCH_MM.height + equipment[e.id].lift; equipment[e.id].rules.push('R6 stands on the bench top'); }
    // a floor-standing piece never stands inside the bench or another floor piece: one whose footprint reaches either (with the clearance)
    // moves out past it toward its own end; the pieces nearest the bench are placed first
    const mid = frame.at[0];
    const standing = [[mid - length / 2, frame.at[1] - depth / 2, mid + length / 2, frame.at[1] + depth / 2]];
    const boxAt = (e) => { const f = foot(e), a = equipment[e.id].at; return [a[0] + f[0], a[1] + f[1], a[0] + f[2], a[1] + f[3]]; };
    const centre = (e) => { const b = boxAt(e); return (b[0] + b[2]) / 2; };
    const c = clear - 0.01; // standing exactly at the clearance is clear
    const hits = (b) => standing.filter((o) => b[2] > o[0] - c && b[0] < o[2] + c && b[3] > o[1] - c && b[1] < o[3] + c);
    for (const e of [...floor].sort((a, b) => Math.abs(centre(a) - mid) - Math.abs(centre(b) - mid) || a.id.localeCompare(b.id))) {
      const right = centre(e) >= mid;
      let near = hits(boxAt(e));
      if (near.length) equipment[e.id].rules.push(`R6 moved ${right ? 'right' : 'left'} to stand ${clear} mm clear of the bench and of the pieces beside it`);
      for (; near.length; near = hits(boxAt(e))) {
        const b = boxAt(e);
        equipment[e.id].at[0] += right ? Math.max(...near.map((o) => o[2])) + clear - b[0] : Math.min(...near.map((o) => o[0])) - clear - b[2];
      }
      standing.push(boxAt(e));
      equipment[e.id].rules.push('R6 stands on the floor beside the bench');
    }
  } else {
    const m = FRAME_MARGIN_MM;
    // a terminal on an end face needs room for its mating flange, its spool and the two elbows of the line that reaches it
    let ml = m, mr = m;
    for (const t of g.terminals ?? []) {
      if (!/^terminal\.(offpage|utility)$/u.test(t.kind)) continue;
      const l = g.lines.find((q) => isPiping(q) && (q.from.ref === t.id || q.to.ref === t.id));
      if (!l) continue;
      const src = l.from.ref === t.id, far = src ? l.to : l.from;
      const port = parts.equipment[far.ref] && portOf(parts.equipment[far.ref], far.port);
      // a nozzle that faces the end: the line's valves and strainer stand on the straight run between the two
      const items = port && port.dir[0] * (src ? -1 : 1) > 0.5 ? (l.items ?? []).map((id) => idx.all.get(id)?.size).reduce((s, q) => s + (q?.face_to_face_mm ?? 120) + (q?.flange ? 140 : 0), 0) : 0;
      const req = items + Math.round(4 * (l.size?.elbow90_mm ?? (l.size?.minBend_mm ? 1.5 * l.size.minBend_mm : 60)) + 240); // two elbow takeoffs each way, a flange and a spool
      if (l.from.ref === t.id) ml = Math.max(ml, req); else mr = Math.max(mr, req);
    }
    frame = { kind: 'skid', extents: [fp[0] - ml, fp[1] - m, fp[2] + mr, fp[3] + m], height: 150, top_z: 0,
      rule: `R6 skid frame ${m} mm beyond the outermost footprint, ${Math.max(ml, mr)} mm at an end that carries a terminal` };
  }
  // recentre on the frame centre
  const ex = frame.extents;
  const cxm = (ex[0] + ex[2]) / 2, cym = (ex[1] + ex[3]) / 2;
  const sh = (a) => [a[0] - cxm, a[1] - cym, a[2]];
  for (const e of Object.values(equipment)) e.at = sh(e.at);
  for (const p of plinths) p.box = [p.box[0] - cxm, p.box[1] - cym, p.box[2], p.box[3] - cxm, p.box[4] - cym, p.box[5]];
  frame.extents = [ex[0] - cxm, ex[1] - cym, ex[2] - cxm, ex[3] - cym];
  if (frame.at) frame.at = sh(frame.at);
  for (const e of all) {
    const f = own(e), a = equipment[e.id].at;
    equipment[e.id].footprint = [a[0] + f[0], a[1] + f[1], a[0] + f[2], a[1] + f[3]];
    for (const r of rules.get(e.id) ?? []) equipment[e.id].rules.push(r);
  }

  const couplings = shafts.map((s) => {
    const at = s.m.at.map((v, i) => v + equipment[s.machine].at[i]), r = 1.35 * Math.max(s.m.od, s.d.od);
    const ends = [-45, 45 + COUPLING_GAP_MM].map((t) => at.map((v, i) => v + s.m.dir[i] * t));
    return { id: `coupling-${s.driver}`, driver: s.driver, machine: s.machine, line: s.line, at, dir: s.m.dir, gap: COUPLING_GAP_MM, od0: s.m.od, od1: s.d.od,
      box: [...[0, 1, 2].map((i) => Math.min(ends[0][i], ends[1][i]) - (Math.abs(s.m.dir[i]) > 0.5 ? 0 : r)), ...[0, 1, 2].map((i) => Math.max(ends[0][i], ends[1][i]) + (Math.abs(s.m.dir[i]) > 0.5 ? 0 : r))] };
  });

  // terminals: sources on the left end face, sinks on the right
  const terminals = {};
  for (const t of g.terminals ?? []) {
    const ls = g.lines.filter((l) => isPiping(l) && (l.from.ref === t.id || l.to.ref === t.id));
    if (!ls.length) continue;
    const l = ls[0];
    const asSource = l.from.ref === t.id;
    if (/^terminal\.(offpage|utility)$/u.test(t.kind)) {
      terminals[t.id] = { side: asSource ? 'left' : 'right', x: asSource ? frame.extents[0] : frame.extents[2], rule: `R6 ${asSource ? 'source' : 'sink'} terminal on the frame's ${asSource ? 'left' : 'right'} end face` };
    } else terminals[t.id] = { side: 'free', rule: `a ${t.kind.split('.')[1]} sits where its line ends` };
  }

  return {
    schema: LAYOUT_SCHEMA, units: 'mm', mode: lab ? 'bench' : 'skid', origin: 'frame centre, floor level (z = 0 is the top of the frame, or the floor beside a bench)',
    clearance_mm: clear, suction_head_mm: SUCTION_HEAD_MM, equipment: Object.values(equipment), frame, plinths, couplings, terminals, obstacles: [],
    note: 'Plausibility rules for a layout a fabricator would recognise; not a hydraulic design.',
  };
}

export async function main(argv) {
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const file = argv.find((a, i) => !a.startsWith('--') && !['--parts', '--out'].includes(argv[i - 1]));
  if (!file) { console.error('usage: layout.mjs sized.json [--parts parts.json] [--lab] [--out layout.json]'); return 2; }
  const lab = argv.includes('--lab');
  const g = JSON.parse(readFileSync(file, 'utf8'));
  let parts;
  try {
    const partsPath = arg('--parts') ?? join(dirname(arg('--out') ?? file), 'parts.json');
    parts = arg('--parts') ? JSON.parse(readFileSync(partsPath, 'utf8')) : await probeParts(file, partsPath, { lab });
    const lay = layoutPlant(g, parts, { lab });
    const text = JSON.stringify(lay, null, 1);
    if (arg('--out')) writeFileSync(arg('--out'), text); else console.log(text);
    console.error(`layout: ${lay.equipment.length} pieces in ${lay.mode} ${lay.frame.extents.map(Math.round).join(' ')}`);
    return 0;
  } catch (e) {
    console.log(`layout: ${e.message}`);
    return e.code === 5 ? 5 : e.code === 2 ? 2 : 3;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(await main(process.argv.slice(2)));
