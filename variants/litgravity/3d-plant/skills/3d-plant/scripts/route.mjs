#!/usr/bin/env node
// Routes every piping line of a sized plant graph, orthogonally, from port to port, and builds the exact assembly.
//
//   route.mjs sized.json [--layout layout.json] [--parts parts.json] [--assumptions assumptions.md] [--lab] --out <dir>
//   (the sizing ledger assumptions.md beside sized.json, or the one given, is copied into <dir>)
//
// What it does, in order: reads the layout (layout.mjs makes one when none is given), asks the part probe for ports and
// boxes, routes the lines (lib/router.mjs), writes <dir>/plan.json (every piece with its place) and runs the assemble job,
// which builds the solids, checks that no two parts that are not connected touch, and writes <dir>/assembly.step (STEP
// AP242), <dir>/assembly.json (every solid with its tag or line id, role and box), <dir>/assembly.glb and <dir>/clash.json.
//
// Rules the router applies (plausibility rules for pipework a fabricator would recognise; no hydraulic design is done):
//   - every segment runs along X, Y or Z; every turn is a B16.9 long-radius elbow of the line's size (a bend at 1.5 x the
//     tube's minimum radius for a tube line, never below the minimum);
//   - the items on a line stand on it in the drawing's order, each at its face-to-face, with mating flanges;
//   - a tap is a tee on its parent line, between the same two items the drawing puts it between; two lines that tap each other at
//     one point are joined end to end, with a reducer where their sizes differ;
//   - a pipe support stands under a horizontal pipe at least every B31.1 table span (1 m for tube);
//   - a valve handwheel stands 0.9 to 1.5 m above the floor: the run that carries the valve is raised or dropped to it,
//     and where a port height leaves no choice the valve is reported;
//   - a line never passes through a part; an impossible route stops the run (exit 5) naming the line and the part that blocks it.
// Exit codes: 0 ok, 2 usage, 3 job or probe error, 4 timeout, 5 a route is impossible or the clash check found a clash.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { runCad } from '../../../lib/cad/cad.mjs';
import { FITTING, TUBE, flange as flangeRow } from '../data/standards.mjs';
import { layoutPlant } from './layout.mjs';
import { HANDWHEEL_MM, endJoinsOf, index, isPiping, placePoint, rotDir, worldBox } from './lib/plan.mjs';
import { ASSEMBLE, probeParts } from './lib/probe.mjs';
import { benchLedger } from './size.mjs';
import { blockersOf, findRoute } from './lib/router.mjs';

export const PLAN_SCHEMA = '3dscenes.assembly-plan.v1';
const CLEAR = 25; // mm between a pipe's outside and the next thing
const MIN_SPOOL = 15; // mm of pipe the router keeps between two welded fittings
const EDGE = (spec) => (spec.form === 'tube' ? 25 : 80); // a support keeps this far from the end of its pipe piece
const TUBE_SPAN_MM = 1000;
const ZMAX = 3500;

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = (a) => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l].map((v) => (Math.abs(v) < 1e-9 ? 0 : v)); };
const axisOf = (u) => (Math.abs(u[0]) > 0.5 ? 0 : Math.abs(u[1]) > 0.5 ? 1 : 2);
const rnd = (v) => Math.round(v * 100) / 100;
const rp = (p) => p.map(rnd);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const same = (a, b, t = 0.5) => Math.abs(a[0] - b[0]) < t && Math.abs(a[1] - b[1]) < t && Math.abs(a[2] - b[2]) < t;

class RouteError extends Error {
  constructor(message, extra = {}) { super(message); this.code = 5; Object.assign(this, extra); }
}

const HIGH_MM = 6000; // above this a line keeps to a tower that can carry it
const BRACKET_MM = 1000; // the longest arm from a tower's shell to a pipe beside it

// ------------------------------------------------------------------------------------------------ the world

function makeWorld(g, parts, layout) {
  const idx = index(g);
  const placed = new Map(); // id -> { at, rot, group }
  for (const e of layout.equipment) placed.set(e.id, { at: e.at, rot: e.rotZ ?? 0, group: 'equipment' });
  const infoOf = (id) => parts.equipment[id] ?? parts.inline[id] ?? parts.instruments[id] ?? parts.terminals[id];
  const world = {
    g, idx, parts, layout, placed, infoOf, obstacles: [], pieces: [], lines: {}, mounted: [], skipped: [], findings: [], tees: new Map(), assumptions: [],
    lab: !!parts.lab, endJoins: endJoinsOf(g),
  };
  world.portOf = (id, name) => {
    const info = infoOf(id), pl = placed.get(id);
    if (!info || !pl) return null;
    const pn = info.portmap?.[name] ?? name;
    const p = info.ports[pn];
    if (!p) return null;
    return { p: placePoint(p.at, pl.at, pl.rot), d: rotDir(p.dir, pl.rot), od: p.od, flange: p.flange, name: pn, owner: id };
  };
  world.boxesOf = (id) => {
    const info = infoOf(id), pl = placed.get(id);
    // a hollow solid is stored as voxel boxes (so a skirt keeps its openings); only its outer box adds lattice lines
    return info.solids.flatMap((s) => (s.voxels ?? [s.box]).map((b, i) => ({ box: worldBox(b, pl.at, pl.rot), id: `${id}:${s.label}`, owner: id, ...(s.voxels ? { lat: i === 0 ? worldBox(s.box, pl.at, pl.rot) : null } : {}) })));
  };
  const addBoxes = (id) => world.obstacles.push(...world.boxesOf(id));
  world.addBoxes = addBoxes;
  for (const e of layout.equipment) addBoxes(e.id);
  // the tall vessels a line can climb and be clipped to: axis, outside radius, and the heights its shell and skirt run between
  world.towers = layout.equipment.filter((e) => /^vessel\.(column|vertical)$/u.test(e.kind) && parts.equipment[e.id].box[5] > HIGH_MM).map((e) => {
    const D = idx.all.get(e.id).size.D_mm;
    return { id: e.id, at: e.at, R: D / 2, z0: e.at[2] + 1500, z1: e.at[2] + parts.equipment[e.id].box[5] - D / 4 - 400 };
  });
  const eqTop = Math.max(0, ...world.obstacles.map((o) => o.box[5])); // pipes may run 1.2 m over the tallest equipment, and no higher
  for (const o of layout.obstacles ?? []) world.obstacles.push({ box: o.box, id: o.id, owner: o.id });
  for (const p of layout.plinths ?? []) world.obstacles.push({ box: p.box, id: p.id, owner: p.for }); // part of the piece it carries: a pipe may leave that piece beside it
  for (const c of layout.couplings ?? []) world.obstacles.push({ box: c.box, id: c.id, owner: c.id });
  if (layout.frame.kind === 'bench') {
    const f = layout.frame;
    world.obstacles.push({ box: [f.at[0] - f.length / 2, f.at[1] - f.depth / 2, 0, f.at[0] + f.length / 2, f.at[1] + f.depth / 2, f.height - (CLEAR - 1)], id: 'bench', owner: 'bench' }); // a tube may lie 1 mm above the bench top: the keep-out is the clearance, which the tabletop itself does not need
  }
  // the box the pipe centre line may use: the frame and the footprints, a little beyond
  const feet = [layout.frame.extents, ...layout.equipment.map((e) => e.footprint)];
  world.region = [Math.min(...feet.map((f) => f[0])), Math.min(...feet.map((f) => f[1])), 0, Math.max(...feet.map((f) => f[2])), Math.max(...feet.map((f) => f[3])), Math.max(ZMAX, eqTop + 1200)];
  return world;
}

// ------------------------------------------------------------------------------------------------ line sizes

function specOf(w, l) {
  const s = l.size;
  if (w.lab) {
    const key = w.parts.lines?.[l.id]?.tube ?? 0.25;
    const t = TUBE[key];
    return { form: 'tube', od: t.od, wall: t.wall, e: Math.max(1.5 * t.minBend, 15), minBend: t.minBend, tee: 22, span: TUBE_SPAN_MM, key, material: 'SS316', r: t.od / 2 };
  }
  if (s.form === 'pipe') {
    let fl = null;
    try { fl = flangeRow(s.nps, 150); } catch { fl = null; }
    return { form: 'pipe', od: s.od_mm, wall: s.wall_mm, e: s.elbow90_mm, tee: s.tee_mm ?? Math.round(0.75 * s.elbow90_mm), span: (s.support_span_m ?? 2.1) * 1000,
      nps: s.nps, material: s.material, r: Math.max(s.od_mm / 2, fl ? fl.od / 2 : 0) };
  }
  return { form: 'tube', od: s.od_mm, wall: s.wall_mm, e: Math.max(1.5 * s.minBend_mm, 15), minBend: s.minBend_mm, tee: 22, span: TUBE_SPAN_MM, material: s.material, r: s.od_mm / 2 };
}

const pipeOd = (nps) => flangeRow(nps, 150) && null; // placeholder replaced below
void pipeOd;

/** Length of the connection at a port: the mating flange and the reducer to the line size, and the pieces it is made of. */
function adapterOf(w, port, spec) {
  const pieces = [];
  let use = 0;
  const flLen = (nps, cls) => w.parts.flange_len?.[String(cls)]?.[String(nps)] ?? 70;
  const reducerLen = (od1, od2) => (Math.max(od1, od2) <= 20 ? 30 : Math.round(50.8 + 0.6 * Math.abs(od1 - od2)));
  let od = port.od;
  if (port.flange) {
    const { nps, cls } = port.flange;
    const L = flLen(nps, cls);
    pieces.push({ type: 'flange', at: 0, len: L, nps, cls });
    use += L;
    od = pipeOdOf(nps);
  }
  if (od > 0 && Math.abs(od - spec.od) > 0.5) {
    const H = reducerLen(od, spec.od);
    pieces.push({ type: 'reducer', at: use, len: H, od0: od, od1: spec.od });
    use += H;
  }
  return { use, pieces, od };
}

const OD_BY_NPS = { 0.125: 10.3, 0.25: 13.7, 0.375: 17.1, 0.5: 21.3, 0.75: 26.7, 1: 33.4, 1.25: 42.2, 1.5: 48.3, 2: 60.3, 2.5: 73.0, 3: 88.9, 4: 114.3, 6: 168.3, 8: 219.1, 10: 273.1, 12: 323.9 };
const pipeOdOf = (nps) => OD_BY_NPS[nps] ?? nps * 25.4;
const wallOfOd = (od) => ({ 21.3: 2.77, 26.7: 2.87, 33.4: 3.38, 42.2: 3.56, 48.3: 3.68, 60.3: 3.91, 73: 5.16, 88.9: 5.49, 114.3: 6.02, 168.3: 7.11 })[od] ?? Math.max(1.2, od * 0.06);

// ------------------------------------------------------------------------------------------------ ordering

/** Which line mounts each instrument, relief valve or terminal: the line that ends on it and decides where it stands. */
function mountsOf(w) {
  const m = new Map();
  const cand = new Map();
  for (const l of w.g.lines) {
    if (!isPiping(l)) continue;
    for (const side of ['from', 'to']) {
      const ref = l[side].ref;
      const n = ref && !ref.startsWith('tap:') && w.idx.all.get(ref);
      if (!n || n.group === 'equipment') continue;
      if (n.group === 'inline' && !(l.items ?? []).includes(ref) && !(w.g.lines.some((x) => (x.items ?? []).includes(ref)))) continue;
      if (!cand.has(ref)) cand.set(ref, []);
      cand.get(ref).push({ line: l, side });
    }
  }
  for (const [ref, list] of cand) {
    const withTap = list.find(({ line, side }) => (side === 'from' ? line.to : line.from).ref?.startsWith('tap:'));
    m.set(ref, (withTap ?? list[0]).line.id);
  }
  return m;
}

function orderLines(w, mounts) {
  const lines = w.g.lines.filter(isPiping);
  const deps = (l) => {
    const out = new Set();
    const ej = w.endJoins.get(l.id);
    for (const e of [l.from, l.to]) {
      if (ej?.first && e.ref === `tap:${ej.mate}`) continue; // its mate runs to its end afterwards
      if (e.ref?.startsWith('tap:')) out.add(e.ref.slice(4));
      else if (e.ref && mounts.has(e.ref) && mounts.get(e.ref) !== l.id) out.add(mounts.get(e.ref));
    }
    return [...out];
  };
  const done = new Set(), out = [], busy = new Set();
  const visit = (l) => {
    if (done.has(l.id)) return;
    if (busy.has(l.id)) throw new RouteError(`line ${l.id}: its taps and mounted parts depend on each other in a cycle`, { line: l.id });
    busy.add(l.id);
    for (const d of deps(l)) { const dl = w.idx.lines.get(d); if (dl) visit(dl); }
    busy.delete(l.id);
    done.add(l.id);
    out.push(l);
  };
  // routes with both ends fixed come first: they set the main pipework the taps and mounted parts hang on
  for (const l of lines) visit(l);
  return out;
}

// ------------------------------------------------------------------------------------------------ chain of elements

function sheetGap(l, at) {
  const paths = l.path;
  if (!paths || !at) return { gap: 0, s: 0 };
  let best = { d: Infinity, gap: 0, s: 0 };
  paths.forEach((poly, gi) => {
    let acc = 0;
    for (let i = 0; i + 1 < poly.length; i++) {
      const a = poly[i], b = poly[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t = L ? Math.max(0, Math.min(1, ((at[0] - a[0]) * (b[0] - a[0]) + (at[1] - a[1]) * (b[1] - a[1])) / (L * L))) : 0;
      const d = Math.hypot(a[0] + t * (b[0] - a[0]) - at[0], a[1] + t * (b[1] - a[1]) - at[1]);
      if (d < best.d) best = { d, gap: gi, s: acc + t * L };
      acc += L;
    }
  });
  return best;
}

function chainOf(w, l, spec, endIds) {
  const out = [];
  const seq = [];
  (l.items ?? []).forEach((id, i) => seq.push({ kind: 'item', id, gap: i + 1, s: -1 }));
  // taps hang between the same two items the drawing puts them between: gap g lies after g items
  for (const c of w.g.lines) {
    for (const side of ['from', 'to']) {
      if (c[side].ref === `tap:${l.id}` && !w.skipIds?.has(c.id) && w.endJoins.get(l.id)?.mate !== c.id) { const sg = sheetGap(l, c[side].at); seq.push({ kind: 'tee', child: c.id, side, gap: sg.gap + 0.5, s: sg.s }); }
    }
  }
  seq.sort((a, b) => (a.kind === 'item' && b.kind === 'item' ? a.gap - b.gap : a.gap === b.gap ? a.s - b.s : a.gap - b.gap) || (a.kind === 'item' ? -1 : 1));
  const handRule = !w.lab;
  for (const it of seq) {
    if (it.kind === 'tee') {
      const c = spec.tee;
      const br = (w.g.lines.find((q) => q.id === it.child)?.size?.od_mm ?? 20) / 2;
      out.push({ kind: 'tee', child: it.child, side: it.side, len: 2 * c, c, br, gl: MIN_SPOOL, gr: MIN_SPOOL, half: c + 20, up: c + 20, down: c + 20, hand: null, conn: 0 });
      continue;
    }
    if (endIds.has(it.id)) continue;
    const info = w.parts.inline[it.id];
    if (!info) throw new RouteError(`line ${l.id}: item ${it.id} has no part`, { line: l.id });
    const a = info.ports.a ?? info.ports.inlet, b = info.ports.b ?? info.ports.outlet;
    const len = Math.abs(b.at[0] - a.at[0]);
    const flanged = !!(a.flange && b.flange);
    const nps = a.flange?.nps, cls = a.flange?.cls ?? 150;
    const Lw = flanged ? (w.parts.flange_len?.[String(cls)]?.[String(nps)] ?? 70) : 0;
    const bx = info.box;
    const kindType = it.id && w.idx.all.get(it.id).kind;
    // a lever reaches past the valve's end: on the last piece of a leg it must stop short of the pipe that turns up beyond the elbow
    const end = (over) => Math.max(Lw + (flanged ? 0 : 5), over + 10 - (spec.e - spec.od / 2));
    const hasHand = handRule && info.hand && /^valve\./u.test(kindType) && !/\.safety$/u.test(kindType);
    out.push({ kind: 'item', id: it.id, len, flanged, Lw, nps, cls, mid: (a.at[0] + b.at[0]) / 2, gl: end(a.at[0] - bx[0]), gr: end(bx[3] - b.at[0]),
      half: Math.max(Math.abs(bx[1]), Math.abs(bx[4])), up: bx[5], down: -bx[2], hand: hasHand ? info.hand.zc : null, conn: Lw });
  }
  for (let j = 0; j + 1 < out.length; j++) {
    const A = out[j], B = out[j + 1];
    A.gm = A.flanged && B.flanged ? 0 : A.conn + B.conn + (!A.flanged && !B.flanged ? MIN_SPOOL : 0);
    // two branches off one run stand apart by their pipe radii and a hand of clearance, so neither falls inside the other's keep-out
    if (A.kind === 'tee' && B.kind === 'tee') A.gm = Math.max(A.gm, A.br + B.br + 2 * 30 + 40 - A.c - B.c);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ one line

function endDescriptor(w, l, side, mounts, spec) {
  const e = l[side];
  const ej = w.endJoins.get(l.id);
  if (ej?.first && e.ref === `tap:${ej.mate}`) return { state: 'free', nopart: true, ref: null };
  if (e.ref.startsWith('tap:')) {
    const t = w.tees.get(l.id + ':' + side);
    if (!t) throw new RouteError(`line ${l.id}: its tap on ${e.ref.slice(4)} was not placed (that line is not routed)`, { line: l.id });
    return { state: 'fixed', p: t.end, d: t.branch, od: t.bod, flange: null, owner: t.parent, joinId: t.id, tee: true };
  }
  const info = w.infoOf(e.ref);
  const node = w.idx.all.get(e.ref);
  if (w.placed.has(e.ref)) {
    const port = w.portOf(e.ref, e.port);
    if (!port) throw new RouteError(`line ${l.id}: ${e.ref} has no port ${e.port} in its part`, { line: l.id });
    return { state: 'fixed', ...port, joinId: e.ref };
  }
  if (!info) {
    if (node?.group === 'terminals') return { state: 'free', nopart: true, ref: e.ref, node };
    throw new RouteError(`line ${l.id}: ${e.ref} (${node?.kind}) has no part`, { line: l.id });
  }
  if (mounts.get(e.ref) !== l.id) throw new RouteError(`line ${l.id}: ${e.ref} is placed by line ${mounts.get(e.ref)}, which is not routed first`, { line: l.id });
  const pn = info.portmap?.[e.port] ?? e.port;
  const p = info.ports[pn] ?? info.ports.bottom ?? info.ports.process ?? info.ports.tip;
  if (!p) throw new RouteError(`line ${l.id}: ${e.ref} has no port ${e.port}`, { line: l.id });
  return { state: 'free', ref: e.ref, node, info, port: p, portName: pn };
}

function branchFor(w, tee, run, targetPoint) {
  const up = [0, 0, 1];
  if (!targetPoint) return up;
  const v = sub(targetPoint, tee);
  const cands = [[0, 0, 1], [0, 0, -1]];
  for (const h of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]) if (Math.abs(dot(h, run)) < 0.5) cands.push(h);
  let best = up, bestS = -Infinity;
  for (const c of cands) {
    let s = dot(v, c);
    if (c[2] === -1) s -= 400;
    if (c[2] === 1) s += 150;
    if (s > bestS) { bestS = s; best = c; }
  }
  return best;
}

function freeGoal(w, l, spec, desc, rotCache) {
  const port = desc.port;
  const pd = port?.dir;
  const vertical = pd ? Math.abs(pd[2]) > 0.5 : false;
  const side = w.layout.terminals?.[desc.ref];
  let arrive;
  let fix, zmin = null;
  if (desc.nopart) {
    const sd = side?.side;
    if (sd === 'left' || sd === 'right') { arrive = [sd === 'left' ? -1 : 1, 0, 0]; fix = { x: side.x ?? (sd === 'left' ? w.region[0] : w.region[3]) }; } else arrive = [0, 0, 1];
    return { type: 'free', arrive, use: 0, minFinal: 60, fix, zmin };
  }
  if (vertical) arrive = [0, 0, -pd[2]];
  else {
    // horizontal port: the part is turned so the port faces back along the pipe; offpage spools lie along X
    const wanted = side?.side === 'left' ? [-1, 0, 0] : side?.side === 'right' ? [1, 0, 0] : null;
    arrive = wanted ?? [-pd[0], -pd[1], 0];
  }
  if (side?.x != null) fix = { x: side.x };
  if (port.dir[2] > 0.5) zmin = -desc.info.box[2] + 20; // a drain hangs below its flange: keep it off the floor
  const ad = adapterOf(w, { od: port.od, flange: port.flange }, spec);
  // a level end near the floor: the part's body and the flange on it stand above the deck
  if (!vertical && !w.lab) zmin = Math.max(port.at[2] - desc.info.box[2], port.flange ? flangeRow(port.flange.nps, port.flange.cls).od / 2 : 0) + 10;
  // the part that ends the line stands where the pipe ends, so its body must be clear of everything already placed
  let rot = 0;
  if (!vertical) for (const r of [0, 90, 180, 270]) if (dot(rotDir(pd, r), mul(arrive, -1)) > 0.99) rot = r;
  const boxes = desc.info.solids.map((sd) => sd.box);
  const poseAt = (q) => sub(add(q, mul(arrive, ad.use)), rotDir(port.at, rot));
  const bodyAt = (q) => {
    const at = poseAt(q);
    return boxes.map((b) => worldBox(b, at, rot));
  };
  // the part's other piped ports must keep room for their own first leg (the line leaves the port, its adapter and an elbow take-off)
  const others = [];
  for (const o of w.g.lines) {
    if (o.id === l.id || !isPiping(o)) continue;
    for (const side of ['from', 'to']) {
      if (o[side].ref !== desc.ref) continue;
      const pn = desc.info.portmap?.[o[side].port] ?? o[side].port;
      const p2 = desc.info.ports[pn];
      if (!p2 || pn === desc.portName || !(p2.od > 0)) continue;
      const sp = specOf(w, o);
      // a line that ends on a tee already standing on its run, branch up, comes down onto it: its last leg needs the adapter and an
      // elbow take-off, so the port it leaves must stand that high above the tee
      const far = side === 'from' ? 'to' : 'from';
      const tee = o[far].ref?.startsWith('tap:') ? w.tees.get(`${o.id}:${far}`) : null;
      // (a port far off to the side has room to climb and come back; one close by does not, as the line may not cross itself)
      const tu = tee ? adapterOf(w, { od: tee.bod, flange: null }, sp).use : 0;
      const needZ = tee && tee.branch[2] > 0.5 ? tee.end[2] + tu + sp.e + 5 : null;
      others.push({ port: p2, w: sp.r + CLEAR, len: adapterOf(w, { od: p2.od, flange: p2.flange }, sp).use + sp.e + 40, needZ, near: tee ? { end: tee.end, r: 2 * tu + 6 * sp.e } : null });
    }
  }
  const stubsAt = (q) => {
    const at = poseAt(q);
    return others.map((o) => {
      const a = placePoint(o.port.at, at, rot), d = rotDir(o.port.dir, rot);
      const b = add(a, mul(d, o.len));
      return [0, 1, 2].flatMap((k) => [Math.min(a[k], b[k]) - (Math.abs(d[k]) > 0.5 ? 0 : o.w)]).concat([0, 1, 2].map((k) => Math.max(a[k], b[k]) + (Math.abs(d[k]) > 0.5 ? 0 : o.w)));
    });
  };
  const avoid = w.avoid.filter((v) => v.ref === desc.ref);
  const okAt = (q) => {
    const at = poseAt(q);
    if (avoid.some((v) => dist(at, v.at) < v.r)) return false;
    return others.every((o) => {
      if (o.needZ == null) return true;
      const a = placePoint(o.port.at, at, rot);
      return a[2] >= o.needZ || Math.hypot(a[0] - o.near.end[0], a[1] - o.near.end[1]) > o.near.r;
    });
  };
  return { type: 'free', arrive, use: ad.use, minFinal: vertical ? 80 : 40, fix, zmin, adapter: ad, bodyAt, stubsAt: others.length ? stubsAt : null, okAt: avoid.length || others.some((o) => o.needZ != null) ? okAt : null };
}

function routeLine(w, l, mounts) {
  const spec = specOf(w, l);
  const fromD = endDescriptor(w, l, 'from', mounts, spec), toD = endDescriptor(w, l, 'to', mounts, spec);
  if (fromD.state === 'free' && toD.state === 'free') throw new RouteError(`line ${l.id}: both ends are free (${fromD.ref} and ${toD.ref}); nothing fixes where it runs`, { line: l.id });
  const reversed = fromD.state === 'free';
  const fixed = reversed ? toD : fromD, free = reversed ? fromD : toD;
  const endIds = new Set([l.from.ref, l.to.ref]);
  let chain = chainOf(w, l, spec, endIds);
  const flow = chain.map((c, i) => ({ ...c, i }));
  if (reversed) chain = chain.slice().reverse().map((c) => ({ ...c, gl: c.gr, gr: c.gl }));
  // gm between neighbours is symmetric
  for (let j = 0; j + 1 < chain.length; j++) chain[j].gm = reversed ? flow[chain.length - 2 - j].gm : flow[j].gm;

  const sAd = adapterOf(w, { od: fixed.od, flange: fixed.flange }, spec);
  let goal, goalP = null;
  if (free.state === 'free') goal = freeGoal(w, l, spec, free);
  else { const gAd = adapterOf(w, { od: free.od, flange: free.flange }, spec); goal = { type: 'port', p: free.p, d: free.d, use: gAd.use, owner: free.owner }; goalP = { desc: free, ad: gAd }; }
  if (reversed && free.state !== 'free') throw new RouteError(`line ${l.id}: internal: reversed with a fixed end`);
  const wClear = spec.r + CLEAR;
  const hand = w.lab ? null : HANDWHEEL_MM;
  const extraZ = new Set();
  for (const c of chain) if (c.hand != null && hand) { extraZ.add(hand[0] - c.hand + 60); extraZ.add((hand[0] + hand[1]) / 2 - c.hand); }
  const region = [...w.region];
  region[2] = Math.ceil((spec.od / 2 + CLEAR + 2) * 2) / 2; // the pipe's own body clears the floor; an item on a leg also needs its flanges above it (the router checks that)
  const job = {
    start: { p: fixed.p, d: fixed.d, use: sAd.use, owner: fixed.owner }, goal: { ...goal, owner: goal.owner }, e: spec.e, w: wClear, elems: chain,
    ...(w.towers.length ? { high: { z: HIGH_MM, near: w.towers.map((t) => [t.at[0] - t.R - BRACKET_MM, t.at[1] - t.R - BRACKET_MM, t.at[0] + t.R + BRACKET_MM, t.at[1] + t.R + BRACKET_MM]) } } : {}),
    obstacles: w.obstacles, ignore: new Set([`res:${l.id}`]), region, hand, pr: spec.od / 2 + 1, extra: { 2: [...extraZ].filter((z) => z > region[2]) },
  };
  if (job.goal.zmin != null) job.goal.zmin = Math.max(job.goal.zmin, region[2]);
  if (process.env.ROUTE_DEBUG) writeFileSync(join(process.env.ROUTE_DEBUG, `job-${l.id}.json`), JSON.stringify(job));
  const boxedIn = w.mayRetry && w.mounted.find((m) => m.id === l.from.ref || m.id === l.to.ref);
  if (boxedIn) job.totalBudget = 60000; // a new start is cheaper than an exhaustive search for a way round
  const r = findRoute(job);
  if (!r.ok) {
    // the part at its end was placed by another line, in a spot this line cannot reach: routePlant places it elsewhere and starts again
    if (boxedIn) throw new RouteError(`line ${l.id}: no route to ${boxedIn.id} where it stands`, { line: l.id, avoid: { ref: boxedIn.id, at: boxedIn.at } });
    const blockers = blockersOf(job);
    const why = blockers.length ? `blocked by ${blockers.join(', ')}` : `no room: ${r.reason}`;
    const a = `${l.from.ref}${l.from.port ? ':' + l.from.port : ''}`, b = `${l.to.ref}${l.to.port ? ':' + l.to.port : ''}`;
    throw new RouteError(`line ${l.id} (${a} to ${b}): no route; ${why}`, { line: l.id, blockers });
  }
  const done = finishLine(w, l, spec, { reversed, fixed, free, sAd, goal, goalP, chain, r, mounts });
  w.obstacles = w.obstacles.filter((o) => o.owner !== `res:${l.id}`); // the pipe itself is the obstacle now
  return done;
}

// ------------------------------------------------------------------------------------------------ pieces of a line

let seqNo = 0;
const pid = (line, kind) => `${line}.${kind}${seqNo++}`;

function finishLine(w, l, spec, ctx) {
  const { reversed, fixed, free, sAd, goal, goalP, r } = ctx;
  let pts = r.points.map(rp);
  let legs = r.legs.map((x) => ({ ...x }));
  let chain = ctx.chain;
  let startPort = fixed, endAd = goalP?.ad ?? goal.adapter, endPort = free;
  let startAd = sAd;
  const n = chain.length;
  let assign = legs.map((lg) => Array.from({ length: lg.m }, (_, i) => lg.k + i));
  if (reversed) {
    pts = pts.slice().reverse();
    assign = assign.slice().reverse().map((a) => a.map((j) => n - 1 - j).reverse());
    chain = chain.slice().reverse().map((c) => ({ ...c, gl: c.gr, gr: c.gl }));
    // recompute neighbour gaps in flow order
    for (let j = 0; j + 1 < chain.length; j++) chain[j].gm = ctx.chain[n - 2 - j].gm;
    [startAd, endAd] = [endAd, startAd];
    [startPort, endPort] = [endPort, startPort];
  }
  // a free end: the part's pose follows from where the route ended
  const endPoint = pts[pts.length - 1];
  const out = { id: l.id, spec, points: pts, pieces: [], seq: [], supports: [], elements: [], findings: [] };
  const seq = [];
  const push = (piece) => { piece.line = l.id; piece.joins = piece.joins ?? []; w.pieces.push(piece); seq.push(piece); return piece; };

  const nLegs = pts.length - 1;
  const dirs = [];
  for (let i = 0; i < nLegs; i++) dirs.push(unit(sub(pts[i + 1], pts[i])));

  // adapter at the start (fixed end when not reversed; for a reversed route the free end is the flow start)
  const startUse = startAd?.use ?? 0, endUse = endAd?.use ?? 0;
  const addAdapter = (ad, port, atPoint, outDir, atEnd) => {
    if (!ad) return;
    const pieces = ad.pieces.slice();
    if (atEnd) pieces.reverse();
    for (const p of pieces) {
      if (p.type === 'flange') {
        const off = atEnd ? 0 : 0;
        void off;
        push({ type: 'flange', id: pid(l.id, 'fl'), face: rp(atPoint), dir: rp(mul(outDir, -1)), nps: p.nps, cls: p.cls, wall: wallOfOd(pipeOdOf(p.nps)), od: pipeOdOf(p.nps) });
      } else if (p.type === 'reducer') {
        const a = add(atPoint, mul(outDir, p.at)), b = add(atPoint, mul(outDir, p.at + p.len));
        push({ type: 'reducer', id: pid(l.id, 'red'), p0: rp(a), p1: rp(b), od0: p.od0, od1: p.od1, wall0: wallOfOd(p.od0), wall1: spec.wall });
      }
    }
  };
  // The adapter pieces were listed outward from the port; at the flow end they must come out in flow order (reducer, then flange).
  const startJoin = startPort === fixed && !reversed ? fixed.joinId : null;
  void startJoin;
  const startOwner = reversed ? (free.state === 'free' ? free.ref : free.joinId) : fixed.joinId;
  const endOwner = reversed ? fixed.joinId : (free.state === 'free' ? free.ref : free.joinId);

  // start of the flow: adapter pieces from the port outward
  if (!reversed) addAdapter(startAd, startPort, pts[0], dirs[0], false);
  else if (free.state === 'free' && free.port?.flange) addAdapter(startAd, startPort, pts[0], dirs[0], false);
  else if (reversed) addAdapter(startAd, startPort, pts[0], dirs[0], false);

  const firstBefore = seq.length;
  void firstBefore;
  for (let i = 0; i < nLegs; i++) {
    const A = pts[i], B = pts[i + 1], u = dirs[i];
    const L = dist(A, B);
    const sA = i === 0 ? startUse : spec.e, sB = L - (i === nLegs - 1 ? endUse : spec.e);
    if (i > 0) push({ type: 'elbow', id: pid(l.id, 'el'), corner: rp(A), din: dirs[i - 1], dout: u, R: spec.e, od: spec.od, wall: spec.wall });
    const els = assign[i].map((j) => chain[j]);
    // positions
    const gmins = [els.length ? els[0].gl : 0];
    for (let q = 0; q + 1 < els.length; q++) gmins.push(els[q].gm);
    if (els.length) gmins.push(els[els.length - 1].gr);
    const lens = els.reduce((s, e) => s + e.len, 0);
    const room = sB - sA;
    let slack = room - lens - gmins.reduce((s, x) => s + x, 0);
    if (els.length && slack < -0.5) throw new RouteError(`line ${l.id}: internal: leg ${i + 1} is ${rnd(room)} mm long inside its fittings but its ${els.length} items need ${rnd(lens + gmins.reduce((s, x) => s + x, 0))} mm`, { line: l.id });
    const weights = gmins.map((g, q) => (els.length > 1 && q > 0 && q < els.length && els[q - 1].flanged && els[q].flanged ? 0 : 1));
    const W = weights.reduce((s, x) => s + x, 0) || 1;
    let cur = sA;
    const pipeBetween = (s0, s1, leftFl, rightFl) => {
      // a piece of pipe from s0 to s1 on this leg, with the mating flange of a flanged neighbour at either end already counted
      const a = s0 + (leftFl ? leftFl.Lw : 0), b = s1 - (rightFl ? rightFl.Lw : 0);
      if (leftFl) push({ type: 'flange', id: pid(l.id, 'fl'), face: rp(add(A, mul(u, s0))), dir: rp(mul(u, -1)), nps: leftFl.nps, cls: leftFl.cls, wall: spec.wall, od: spec.od });
      if (b - a > 0.5) push({ type: spec.form === 'tube' ? 'tube' : 'pipe', id: pid(l.id, 'pp'), p0: rp(add(A, mul(u, a))), p1: rp(add(A, mul(u, b))), od: spec.od, wall: spec.wall, material: spec.material });
      if (rightFl) push({ type: 'flange', id: pid(l.id, 'fl'), face: rp(add(A, mul(u, s1))), dir: rp(u), nps: rightFl.nps, cls: rightFl.cls, wall: spec.wall, od: spec.od });
    };
    for (let q = 0; q <= els.length; q++) {
      const gap = gmins[q] + (slack > 0 ? (slack * weights[q]) / W : 0);
      const left = q > 0 && els[q - 1].flanged ? els[q - 1] : null;
      const right = q < els.length && els[q].flanged ? els[q] : null;
      if (left && right && gap < 0.5) { cur += gap; } else { pipeBetween(cur, cur + gap, left, right); cur += gap; }
      if (q < els.length) {
        const e = els[q];
        const centre = add(A, mul(u, cur + e.len / 2));
        if (e.kind === 'item') {
          const rot = Math.round((Math.atan2(u[1], u[0]) * 180) / Math.PI / 90) * 90;
          const at = sub(centre, rotDir([e.mid, 0, 0], rot));
          const item = { type: 'item', id: e.id, role: 'inline', at: rp(at), rotZ: ((rot % 360) + 360) % 360, axis: u, centre: rp(centre) };
          w.pieces.push(item); item.line = l.id; item.joins = [];
          seq.push(item);
          w.placed.set(e.id, { at: item.at, rot: item.rotZ, group: 'inline' });
          out.elements.push({ kind: 'item', id: e.id, s: rnd(cur + e.len / 2), at: rp(centre), z: rnd(centre[2]), hand: e.hand, flange: e.flanged ? { u, half: e.len / 2 + e.Lw } : null });
          if (e.hand != null && w.region && !w.lab) {
            const hz = centre[2] + e.hand;
            if (hz < HANDWHEEL_MM[0] - 0.5 || hz > HANDWHEEL_MM[1] + 0.5) out.findings.push({ rule: 'handwheel', item: e.id, handwheel_mm: rnd(hz), why: 'the ports on this line leave no run at a handwheel height of 0.9 to 1.5 m' });
          }
          out.elements[out.elements.length - 1].handwheel_mm = e.hand != null ? rnd(centre[2] + e.hand) : null;
        } else {
          const branch = placeTee(w, l, spec, e, centre, u, seq);
          out.elements.push({ kind: 'tee', child: e.child, s: rnd(cur + e.len / 2), at: rp(centre), branch });
        }
        cur += e.len;
      }
    }
  }
  if (reversed) {
    // the end of the flow is the fixed port: its adapter comes out in flow order, flange last
    addAdapter(endAd, endPort, pts[pts.length - 1], mul(dirs[dirs.length - 1], -1), true);
  } else if (endAd) {
    addAdapter(endAd, endPort, pts[pts.length - 1], mul(dirs[dirs.length - 1], -1), true);
  }
  // join neighbours
  const flowSeq = seq;
  for (let i = 0; i + 1 < flowSeq.length; i++) { flowSeq[i].joins.push(flowSeq[i + 1].id ?? flowSeq[i + 1].tag); flowSeq[i + 1].joins.push(flowSeq[i].id); }
  if (flowSeq.length) { if (startOwner) flowSeq[0].joins.push(startOwner); if (endOwner) flowSeq[flowSeq.length - 1].joins.push(endOwner); }
  if (w.endJoins.get(l.id)?.first) openEnd(w, l, spec, flowSeq, endAndDir(pts, dirs, reversed), reversed);
  // the free end's part stands where the route ended
  if (free.state === 'free' && !free.nopart) poseMounted(w, l, free, endAndDir(pts, dirs, reversed), spec);
  out.reversed = reversed;
  out.length_mm = rnd(pts.slice(1).reduce((s, p, i) => s + dist(pts[i], p), 0));
  w.lines[l.id] = out;
  // obstacles: legs and items of this line
  addLineObstacles(w, l, spec, pts, out);
  out.seqIds = flowSeq.map((p) => p.id);
  return out;
}

function endAndDir(pts, dirs, reversed) {
  // where the free end of the line is (the last point of the search, which is the flow start when reversed) and the way the pipe arrives
  return reversed ? { p: pts[0], arrive: mul(dirs[0], -1) } : { p: pts[pts.length - 1], arrive: dirs[dirs.length - 1] };
}

function poseMounted(w, l, free, end, spec) {
  const info = free.info, port = free.port;
  let rot = 0;
  const want = mul(end.arrive, -1); // the port faces back along the pipe
  if (Math.abs(port.dir[2]) < 0.5) {
    for (const r of [0, 90, 180, 270]) if (dot(rotDir(port.dir, r), want) > 0.99) rot = r;
  }
  const off = rotDir(port.at, rot);
  const at = sub(end.p, off);
  w.placed.set(free.ref, { at: rp(at), rot, group: free.node.group });
  w.mounted.push({ id: free.ref, line: l.id, at: rp(at), rotZ: rot, group: free.node.group, kind: free.node.kind });
  w.addBoxes(free.ref);
}

/** Puts a tee on the run at `centre`, with its branch toward the child's other end; registers it for the child line. */
function placeTee(w, l, spec, e, centre, u, seq) {
  const child = w.idx.lines.get(e.child);
  const side = e.side;
  const other = side === 'from' ? child.to : child.from;
  let target = null;
  if (other.ref && !other.ref.startsWith('tap:') && w.placed.has(other.ref)) target = w.portOf(other.ref, other.port)?.p ?? null;
  else if (other.ref && !other.ref.startsWith('tap:') && w.parts.instruments?.[other.ref]) target = null;
  const b = branchFor(w, centre, u, target);
  const cspec = specOf(w, child);
  const bod = Math.min(cspec.od, spec.od);
  const tee = { type: 'tee', id: pid(l.id, 'tee'), at: rp(centre), run: u, branch: b, c: e.c, od: spec.od, wall: spec.wall, bod, bwall: cspec.od <= spec.od ? cspec.wall : spec.wall };
  tee.joins = [];
  w.pieces.push(tee); tee.line = l.id; seq.push(tee);
  w.tees.set(`${e.child}:${side}`, { id: tee.id, end: rp(add(centre, mul(b, e.c))), branch: b, parent: l.id, bod });
  reserveLeg(w, e.child, cspec, centre, b, e.c + cspec.e + 40);
  return b;
}

/** The open end of a line whose mate meets it end to end: the mate, routed later, starts there and runs on the same way. */
function openEnd(w, l, spec, seq, end, reversed) {
  const mate = w.idx.lines.get(w.endJoins.get(l.id).mate), mspec = specOf(w, mate);
  const side = mate.from.ref === `tap:${l.id}` ? 'from' : 'to';
  w.tees.set(`${mate.id}:${side}`, { id: seq[reversed ? 0 : seq.length - 1].id, end: rp(end.p), branch: end.arrive, parent: l.id, bod: spec.od });
  reserveLeg(w, mate.id, mspec, end.p, end.arrive, adapterOf(w, { od: spec.od, flange: null }, mspec).use + mspec.e + 40);
}

/** The child line is routed later: until then its first leg and elbow keep their room, so no line routed in between can cross the stub. */
function reserveLeg(w, child, cspec, centre, b, reach) {
  const rs = cspec.od / 2 + 2, tip = add(centre, mul(b, reach));
  w.obstacles.push({ box: [Math.min(centre[0], tip[0]) - (b[0] ? 0 : rs), Math.min(centre[1], tip[1]) - (b[1] ? 0 : rs), Math.min(centre[2], tip[2]) - (b[2] ? 0 : rs),
    Math.max(centre[0], tip[0]) + (b[0] ? 0 : rs), Math.max(centre[1], tip[1]) + (b[1] ? 0 : rs), Math.max(centre[2], tip[2]) + (b[2] ? 0 : rs)], id: `res:${child}`, owner: `res:${child}` });
}

function addLineObstacles(w, l, spec, pts, out) {
  // a leg is the pipe's own body; the larger flange stands only where an item has its mating flanges
  const r = spec.od / 2 + 1;
  // the parts this line ends on: a line leaving one of them starts beside this line's own pipe, so it is not kept out of it
  const joined = [l.from.ref, l.to.ref].filter((x) => x && !x.startsWith('tap:'));
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1];
    w.obstacles.push({ box: [Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.min(a[2], b[2]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, Math.max(a[2], b[2]) + r], id: `${l.id}:leg${i + 1}`, owner: l.id, joined });
  }
  for (const e of out.elements) {
    if (e.kind === 'item') {
      w.obstacles.push(...w.boxesOf(e.id).map((o) => ({ ...o, owner: l.id, joined })));
      if (e.flange) {
        const h = e.flange.u.map((c) => Math.abs(c) > 0.5 ? e.flange.half : spec.r);
        w.obstacles.push({ box: [e.at[0] - h[0], e.at[1] - h[1], e.at[2] - h[2], e.at[0] + h[0], e.at[1] + h[1], e.at[2] + h[2]], id: `${l.id}:fl-${e.id}`, owner: l.id, joined });
      }
    }
    else w.obstacles.push({ box: [e.at[0] - 45, e.at[1] - 45, e.at[2] - 45, e.at[0] + 45, e.at[1] + 45, e.at[2] + 45], id: `${l.id}:tee`, owner: l.id, joined });
  }
}

// ------------------------------------------------------------------------------------------------ supports

/** Pipe supports: a post from the frame to a saddle under the pipe, at most a B31.1 span apart along the pipe. Where something stands
 *  or runs under the pipe the post stands beside it and carries the saddle on an arm. A stretch with no place for either is reported,
 *  and the supports go on from the next clear place after it. */
function addSupports(w) {
  for (const l of w.g.lines.filter(isPiping)) {
    const ln = w.lines[l.id];
    if (!ln) continue;
    const spec = ln.spec, SUPPORT_EDGE = EDGE(spec);
    const pts = ln.points;
    const pieces = w.pieces.filter((p) => p.line === l.id && (p.type === 'pipe' || p.type === 'tube'));
    // arc position of a point along the polyline
    const cum = [0];
    for (let i = 0; i + 1 < pts.length; i++) cum.push(cum[i] + dist(pts[i], pts[i + 1]));
    const arc = (p) => {
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1];
        const t = dot(sub(p, a), sub(b, a)) / (dist(a, b) ** 2 || 1);
        if (t >= -1e-6 && t <= 1 + 1e-6 && dist(add(a, mul(sub(b, a), t)), p) < 1) return cum[i] + t * dist(a, b);
      }
      return null;
    };
    const total = cum[cum.length - 1];
    ln.supports = [];
    const upright = (p) => axisOf(unit(sub(p.p1, p.p0))) === 2;
    const carried = pieces.filter((p) => dist(p.p0, p.p1) > 2 * SUPPORT_EDGE && (!upright(p) || towerBeside(w, p.p0)));
    const holds = (at, u) => (axisOf(u) === 2 ? bracketAt(w, l.id, at, spec) : supportPost(w, l.id, at, u, spec));
    const cands = carried.map((p) => ({ p, s0: arc(p.p0), s1: arc(p.p1), u: unit(sub(p.p1, p.p0)) })).filter((c) => c.s0 != null && c.s1 != null);
    let last = 0;
    let guard = 0;
    while (total - last > spec.span && guard++ < 50) {
      let placed = null;
      for (let f = 0.95; f >= 0.25 && !placed; f -= 0.05) {
        const target = last + spec.span * f;
        for (const c of cands) {
          const lo = Math.max(c.s0, last + 1) + SUPPORT_EDGE, hi = c.s1 - SUPPORT_EDGE;
          if (hi < lo) continue;
          const s = Math.min(Math.max(target, lo), hi);
          if (s > last + spec.span + 0.5) continue;
          if (Math.abs(s - target) > spec.span * 0.3 && f < 0.95) continue;
          const at = add(c.p.p0, mul(c.u, s - c.s0));
          const post = holds(at, c.u);
          if (post) { placed = { c, s, at, post }; break; }
        }
      }
      if (!placed) {
        if (!ln.findings.some((x) => x.rule === 'span')) ln.findings.push({ rule: 'span', why: `no clear place for a support after ${rnd(last)} mm of ${l.id}` });
        for (const c of cands) {
          for (let s = Math.max(c.s0 + SUPPORT_EDGE, last + spec.span); s <= c.s1 - SUPPORT_EDGE && !placed; s += 50) {
            const at = add(c.p.p0, mul(c.u, s - c.s0)), post = holds(at, c.u);
            if (post) placed = { c, s, at, post };
          }
          if (placed) break;
        }
        if (!placed) break;
      }
      const id = pid(l.id, 'sup');
      if (placed.post.shell) {
        const { shell, tower, axis, R } = placed.post;
        w.pieces.push({ type: 'support', id, line: l.id, at: rp(placed.at), shell: rp(shell), towerAt: rp([...axis, 0]).slice(0, 2), towerR: R, zpipe: rnd(placed.at[2]), od: spec.od, axis: [0, 0, 1], s: rnd(placed.s), joins: [placed.c.p.id, tower] });
        ln.supports.push({ id, s: rnd(placed.s), at: rp(placed.at), tower });
        w.obstacles.push(...bracketBoxes(placed.at, shell).map((box) => ({ box, id, owner: l.id })));
        last = placed.s;
        continue;
      }
      const piece = { type: 'support', id, line: l.id, at: rp([placed.at[0], placed.at[1], 0]), post: rp(placed.post), ...(spec.form === 'tube' ? { light: true } : {}), zpipe: rnd(placed.at[2]), od: spec.od, axis: placed.c.u, s: rnd(placed.s), joins: [placed.c.p.id, 'frame'] };
      w.pieces.push(piece);
      ln.supports.push({ id, s: rnd(placed.s), at: rp(placed.at) });
      const [x, y] = placed.post, zt = placed.at[2] - spec.od / 2;
      w.obstacles.push({ box: [placed.at[0] - 90, placed.at[1] - 90, x === placed.at[0] && y === placed.at[1] ? placed.post[2] : zt - SADDLE_MM - ARM_MM, placed.at[0] + 90, placed.at[1] + 90, placed.at[2] + spec.od / 2], id, owner: l.id });
      if (x !== placed.at[0] || y !== placed.at[1]) w.obstacles.push(...armBoxes(placed.at, placed.post, zt).map((box) => ({ box, id, owner: l.id })));
      last = placed.s;
    }
    ln.span_mm = spec.span;
    ln.total_mm = rnd(total);
  }
}

const towerBeside = (w, p) => w.towers.find((t) => { const d = Math.hypot(p[0] - t.at[0], p[1] - t.at[1]) - t.R; return d > 60 && d <= BRACKET_MM * Math.SQRT2; });

/** The arm of a bracket from the shell to the pipe at `at`, as boxes no longer than 100 mm. */
function bracketBoxes(at, shell) {
  const v = sub(at, shell), n = Math.max(1, Math.ceil(Math.hypot(v[0], v[1]) / 100));
  return Array.from({ length: n + 1 }, (_, i) => add(shell, mul(v, i / n))).map((q) => [q[0] - 40, q[1] - 40, q[2] - 50, q[0] + 40, q[1] + 40, q[2] + 50]);
}

/** A bracket on the tower beside an upright pipe at `at`: where its arm leaves the shell, or null when there is no tower or no clear way. */
function bracketAt(w, lineId, at, spec) {
  const t = towerBeside(w, at);
  if (!t || at[2] < t.z0 || at[2] > t.z1) return null;
  const v = [t.at[0] - at[0], t.at[1] - at[1]], d = Math.hypot(...v);
  const others = w.obstacles.filter(({ box: b, owner, id }) => owner !== lineId && b[2] < at[2] + 60 && b[5] > at[2] - 60 && (owner !== t.id || !/:(paint|stainless)/u.test(id)));
  for (const turn of [0, 15, -15, 30, -30, 45, -45]) { // straight at the axis, or past a pipe that stands in between
    const c = Math.cos((turn * Math.PI) / 180), s = Math.sin((turn * Math.PI) / 180), u = [(v[0] * c - v[1] * s) / d, (v[0] * s + v[1] * c) / d];
    const along = v[0] * u[0] + v[1] * u[1], off2 = d * d - along * along;
    if (off2 > (0.8 * t.R) ** 2) continue; // too flat on the shell
    const reach = along - Math.sqrt(t.R ** 2 - off2);
    if (reach > BRACKET_MM * Math.SQRT2) continue;
    const shell = [at[0] + u[0] * reach, at[1] + u[1] * reach, at[2]];
    const boxes = bracketBoxes(at, shell).filter((b) => Math.hypot((b[0] + b[3]) / 2 - at[0], (b[1] + b[4]) / 2 - at[1]) > spec.od / 2);
    if (!others.some(({ box: b }) => boxes.some((a) => [0, 1, 2].every((k) => a[k] < b[k + 3] + 5 && a[k + 3] > b[k] - 5)))) return { shell, tower: t.id, axis: [t.at[0], t.at[1]], R: t.R };
  }
  return null;
}

const SADDLE_MM = 8, ARM_MM = 60; // the saddle under a pipe, and the arm that carries it when the post stands to one side

/** The boxes of a post at `post` and of its arm to the pipe at `at`, whose underside is `zt`. */
function armBoxes(at, post, zt) {
  const top = zt - SADDLE_MM;
  return [
    [post[0] - 80, post[1] - 80, post[2], post[0] + 80, post[1] + 80, post[2] + 12],
    [post[0] - 25, post[1] - 25, post[2] + 12, post[0] + 25, post[1] + 25, top],
    [Math.min(at[0], post[0]) - 25, Math.min(at[1], post[1]) - 25, top - ARM_MM, Math.max(at[0], post[0]) + 25, Math.max(at[1], post[1]) + 25, top],
  ];
}

/** Where the post of a support at `at` stands: under the pipe, or else beside it with an arm; null when neither is clear. */
function supportPost(w, lineId, at, u, spec) {
  const base = benchUnder(w, at);
  if (supportFree(w, lineId, at, spec, base)) return [at[0], at[1], base];
  const zt = at[2] - spec.od / 2;
  const f = w.layout.frame.extents, onDeck = w.layout.frame.kind === 'skid'; // beside a bench the post stands on the floor of the room
  // the plate of a vent or an off-page line, and its own post, need the space round the line's end
  const terms = new Set(Object.keys(w.layout.terminals ?? {}));
  const ends = Object.entries(w.lines).flatMap(([id, ln]) => { const l = w.idx.lines.get(id); return [terms.has(l.from.ref) && ln.points[0], terms.has(l.to.ref) && ln.points.at(-1)].filter(Boolean); });
  const sides = [200, -200, 280, -280, 360, -360];
  // on a bench a post stands behind the pipe when it can: in front it would hide the instruments and block their doors
  const back = Math.sign(u[0]) || 1;
  const reach = f.kind === 'bench' && Math.abs(u[0]) > 0.5 ? [200, 280, 360, 440, 520].map((o) => o * back).concat(sides) : sides;
  for (const o of reach) {
    const post = [at[0] - u[1] * o, at[1] + u[0] * o, 0];
    post[2] = benchUnder(w, post);
    if (zt - post[2] < (spec.form === 'tube' ? 100 : 200)) continue;
    if (onDeck && (post[0] < f[0] + 80 || post[0] > f[2] - 80 || post[1] < f[1] + 80 || post[1] > f[3] - 80)) continue;
    const clear = armBoxes(at, post, zt).every((a) => !w.obstacles.some(({ box: b }) => [0, 1].every((k) => a[k] < b[k + 3] + 10 && a[k + 3] > b[k] - 10) && a[2] < b[5] && a[5] > b[2]));
    if (clear && !ends.some((p) => Math.hypot(p[0] - post[0], p[1] - post[1]) < 160)) return post;
  }
  return null;
}

/** The height a post at `at` stands on: the bench top where the bench is under all of its foot, else the floor. */
function benchUnder(w, at) {
  const f = w.layout.frame;
  return f.kind === 'bench' && Math.abs(at[0] - f.at[0]) < f.length / 2 - 60 && Math.abs(at[1] - f.at[1]) < f.depth / 2 - 60 ? f.height : 0;
}

function supportFree(w, lineId, at, spec, base = 0) {
  const h = spec.form === 'tube' ? 55 : 95;
  const box = [at[0] - h, at[1] - h, base, at[0] + h, at[1] + h, at[2] - spec.od / 2 + 1];
  for (const o of w.obstacles) {
    const b = o.box;
    if (o.owner === lineId && b[5] > box[5] - 5) continue; // the pipe it carries and its neighbours on that run; a leg of the same line lower down is in the way
    if (box[0] < b[3] + 10 && box[3] > b[0] - 10 && box[1] < b[4] + 10 && box[4] > b[1] - 10 && box[2] < b[5] && box[5] > b[2]) return false;
  }
  return at[2] - spec.od / 2 > base + 30;
}

// ------------------------------------------------------------------------------------------------ plan

/** Keeps the place of an instrument that hangs straight on an equipment nozzle: until its own line is routed, no other pipe may run
 *  through the space its connection and its body take in front of the nozzle. */
function reserveInstruments(w, l) {
  for (const [a, b] of [[l.from, l.to], [l.to, l.from]]) {
    const info = w.parts.instruments?.[b.ref];
    const port = info && w.placed.has(a.ref) ? w.portOf(a.ref, a.port) : null;
    const q = info && (info.ports[info.portmap?.[b.port] ?? b.port] ?? info.ports.bottom);
    if (!port || !q || Math.abs(port.d[2]) > 0.5 || Math.abs(q.dir[2]) > 0.5) continue;
    const spec = specOf(w, l), ib = info.box;
    const reach = adapterOf(w, { od: port.od, flange: port.flange }, spec).use + adapterOf(w, { od: q.od, flange: q.flange }, spec).use + 80 + Math.max(ib[3] - ib[0], ib[4] - ib[1]);
    const side = Math.max(ib[3] - ib[0], ib[4] - ib[1]) / 2 + CLEAR, end = add(port.p, mul(port.d, reach));
    const lo = [0, 1].map((k) => Math.min(port.p[k], end[k]) - (Math.abs(port.d[k]) > 0.5 ? 0 : side)), hi = [0, 1].map((k) => Math.max(port.p[k], end[k]) + (Math.abs(port.d[k]) > 0.5 ? 0 : side));
    w.obstacles.push({ box: [...lo, port.p[2] + ib[2] - q.at[2] - CLEAR, ...hi, port.p[2] + ib[5] - q.at[2] + CLEAR], id: `res:${l.id}`, owner: `res:${l.id}` });
  }
}

/** Keeps the room in front of the nozzles of a line that found none left: its flange, its first elbow and, when it ends on a valve
 *  that hangs on it (a relief valve on a vessel), that valve. Other lines go round it until this line is routed. */
function reserveNozzle(w, l) {
  const spec = specOf(w, l);
  for (const [a, b] of [[l.from, l.to], [l.to, l.from]]) {
    if (!w.placed.has(a.ref)) continue;
    const port = w.portOf(a.ref, a.port), end = w.idx.all.get(b.ref);
    const reach = adapterOf(w, { od: port.od, flange: port.flange }, spec).use + spec.e + (end?.group === 'inline' ? (end.size?.face_to_face_mm ?? 120) + 200 : spec.r);
    const tip = add(port.p, mul(port.d, reach)), s = [0, 1, 2].map((k) => (Math.abs(port.d[k]) > 0.5 ? 0 : Math.max(spec.r, port.flange ? flangeRow(port.flange.nps, port.flange.cls).od / 2 : 0) + CLEAR));
    w.obstacles.push({ box: [...port.p.map((v, k) => Math.min(v, tip[k]) - s[k]), ...port.p.map((v, k) => Math.max(v, tip[k]) + s[k])], id: `res:${l.id}`, owner: `res:${l.id}` });
  }
}

const RETRY_MM = [150, 300, 600]; // how far a part that boxed a line in moves on the first, second and third new start

export function routePlant(g, parts, layout) {
  const avoid = [], keep = new Set(); // lines whose nozzles keep their room from the start
  for (;;) {
    const r = RETRY_MM[avoid.length];
    try { return routeAll(g, parts, layout, avoid, r !== undefined, keep); } catch (e) {
      if (e.avoid && r !== undefined) avoid.push({ ...e.avoid, r });
      else if (e.blockers?.length && !keep.has(e.line)) keep.add(e.line);
      else throw e;
    }
  }
}

function routeAll(g, parts, layout, avoid, mayRetry, keep) {
  seqNo = 0; // piece ids count from 0 in every run, so a second run of the same drawing gives the same ids
  const w = Object.assign(makeWorld(g, parts, layout), { avoid, mayRetry });
  const mounts = mountsOf(w);
  // signal lines carry no pipework; a second line on a one-port instrument cannot be drawn on it
  const lines = orderLines(w, mounts);
  for (const l of g.lines.filter((x) => !isPiping(x))) w.skipped.push({ line: l.id, reason: 'signal line: no pipework to model' });
  // decided before any line is routed, so the run a skipped tap hangs on gets no tee for it
  const used = new Map();
  const skip = new Set();
  for (const l of lines) {
    const inst = [l.from.ref, l.to.ref].find((r) => r && w.parts.instruments?.[r]);
    if (inst) {
      const room = w.parts.instruments[inst]?.ports?.low ? 2 : 1; // a differential-pressure transmitter has two process connections
      const taken = used.get(inst) ?? [];
      if (taken.length >= room) { w.skipped.push({ line: l.id, reason: `${inst} has ${room === 1 ? 'one process connection' : `${room} process connections`} and ${taken.join(' and ')} already use${taken.length > 1 ? '' : 's'} it` }); skip.add(l.id); continue; }
      used.set(inst, [...taken, l.id]);
    }
  }
  w.skipIds = skip;
  for (const l of lines) if (!skip.has(l.id)) reserveInstruments(w, l);
  for (const l of lines) if (keep.has(l.id) && !skip.has(l.id)) reserveNozzle(w, l);
  for (const l of lines) if (!skip.has(l.id)) routeLine(w, l, mounts);
  addSupports(w);
  return w;
}

export function planOf(w) {
  const { g, parts, layout } = w;
  const lab = w.lab;
  const partsOut = [];
  for (const e of layout.equipment) partsOut.push({ id: e.id, tag: e.tag, kind: e.kind, role: 'equipment', at: e.at, rotZ: e.rotZ });
  for (const m of w.mounted) partsOut.push({ id: m.id, tag: w.idx.all.get(m.id).tag ?? m.id, kind: m.kind, role: m.group === 'terminals' ? 'terminal' : m.group === 'instruments' ? 'instrument' : 'inline', at: m.at, rotZ: m.rotZ, line: m.line, joins: m.joins ?? [] });
  for (const p of w.pieces.filter((x) => x.type === 'item')) partsOut.push({ id: p.id, tag: w.idx.all.get(p.id).tag ?? p.id, kind: w.idx.all.get(p.id).kind, role: 'inline', at: p.at, rotZ: p.rotZ, line: p.line, joins: p.joins ?? [] });
  return {
    schema: PLAN_SCHEMA, units: 'mm', lab, frame: layout.frame, plinths: layout.plinths ?? [], couplings: layout.couplings ?? [], obstacles: layout.obstacles ?? [],
    parts: partsOut, pieces: w.pieces.filter((p) => p.type !== 'item'),
    lines: Object.fromEntries(Object.entries(w.lines).map(([id, ln]) => [id, { id, number: w.idx.lines.get(id).number ?? null, spec: ln.spec, points: ln.points, length_mm: ln.length_mm, span_mm: ln.span_mm, supports: ln.supports, elements: ln.elements, findings: ln.findings, reversed: ln.reversed }])),
    skipped: w.skipped, note: 'Pipework laid out by plausibility rules; this is not a hydraulic design.',
  };
}

export async function main(argv) {
  const arg = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const file = argv.find((a, i) => !a.startsWith('--') && !['--layout', '--parts', '--out', '--assumptions'].includes(argv[i - 1]));
  const outDir = arg('--out');
  if (!file || !outDir) { console.error('usage: route.mjs sized.json --out <dir> [--layout layout.json] [--parts parts.json] [--assumptions assumptions.md] [--lab]'); return 2; }
  mkdirSync(outDir, { recursive: true });
  const lab = argv.includes('--lab');
  const g = JSON.parse(readFileSync(file, 'utf8'));
  try {
    const partsPath = arg('--parts') ?? join(outDir, 'parts.json');
    const parts = arg('--parts') ? JSON.parse(readFileSync(partsPath, 'utf8')) : await probeParts(file, partsPath, { lab });
    const layout = arg('--layout') ? JSON.parse(readFileSync(arg('--layout'), 'utf8')) : layoutPlant(g, parts, { lab });
    writeFileSync(join(outDir, 'layout.json'), JSON.stringify(layout, null, 1));
    // the sizing ledger travels with the assembly, so export.mjs finds it without being told
    const ledger = arg('--assumptions') ?? join(dirname(file), 'assumptions.md');
    if (existsSync(ledger)) { const text = readFileSync(ledger, 'utf8'); writeFileSync(join(outDir, 'assumptions.md'), lab ? benchLedger(text, g, parts) : text); }
    const w = routePlant(g, parts, layout);
    const plan = planOf(w);
    writeFileSync(join(outDir, 'plan.json'), JSON.stringify(plan));
    const r = await runCad(ASSEMBLE, ['build', file, partsPath, join(outDir, 'layout.json'), join(outDir, 'plan.json'), outDir, ...(lab ? ['--lab'] : [])], { timeoutS: 1200 });
    if (r.result) console.log(JSON.stringify(r.result));
    if (r.code !== 0) { console.error(r.stderr.slice(-1200)); return r.code; }
    return 0;
  } catch (e) {
    console.log(`route: ${e.message}`);
    return e.code ?? 3;
  }
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(await main(process.argv.slice(2)));
