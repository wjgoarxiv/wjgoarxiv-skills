// Orthogonal pipe routing on an escape lattice: an A* over corner points, where each move is one straight leg along a
// principal axis. Legs end on lattice coordinates (ports, obstacle faces, a regular grid) or at a length that gives a run
// room for the valves and tees that must sit on it, so a line with a long run of fittings finds a straight leg to hold
// them. Corners cost a penalty; a leg that holds a handwheel valve must run at a height that puts the handwheel in range.
//
// findRoute(job) -> { ok, points, legs[{ k, m }], cost } | { ok: false, reason, blockers[] }
//   job.start  { p, d, use, owner }          where the line leaves a part: point, outward unit axis, length its fittings take
//   job.goal   { type: 'port', p, d, use, owner } the line ends at a port (it arrives travelling -d), or
//              { type: 'free', arrive, use, minFinal, fix: { x|y|z: value }, zmin, zmax } it ends anywhere that satisfies these
//   job.e      elbow centre-to-end (turn takeoff); job.w pipe half width plus clearance
//   job.elems  [{ len, gl, gr, hand: zc|null, half, up, down }] in flow order; gl/gr are the least spacing to what sits at
//              its left/right (mating flanges), gm[j] between element j and j+1
//   job.obstacles [{ box, id, owner }] raw boxes, inflated here by w
//   job.region [x0,y0,z0,x1,y1,z1] bounds of the pipe centre line
//   job.high   { z, near: [[x0,y0,x1,y1]] } above z only the pipe inside those areas (beside a tower that can carry it) costs its length
//              alone; elsewhere up there it costs HIGH_COST times that more, so a line crosses the plant low and climbs at the tower
//   job.hand   [lo, hi] handwheel height range or null; job.grid lattice spacing
const AXES = 3;
const NEAR = 700; // mm: within this of its own end a line may pass the part it leaves or reaches closely
const EPS = 1e-6;
const HEAVY_STATES = 1500000; // about 0.4 GB of search state: the one greedy retry a line gets
const HIGH_COST = 4;
const dirIndex = (d) => (d[0] ? (d[0] > 0 ? 0 : 1) : d[1] ? (d[1] > 0 ? 2 : 3) : d[2] > 0 ? 4 : 5);
const dirVec = (i) => { const v = [0, 0, 0]; v[i >> 1] = i & 1 ? -1 : 1; return v; };

class Heap {
  constructor() { this.a = []; }
  push(n) { const a = this.a; a.push(n); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (a[p].f <= a[i].f) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() {
    const a = this.a; const top = a[0]; const last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l].f < a[m].f) m = l; if (r < a.length && a[r].f < a[m].f) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top;
  }
  get size() { return this.a.length; }
}

const near = (a, b, t = 0.6) => Math.abs(a - b) <= t;
const contains = (box, p, t) => p[0] >= box[0] - t && p[0] <= box[3] + t && p[1] >= box[1] - t && p[1] <= box[4] + t && p[2] >= box[2] - t && p[2] <= box[5] + t;

export function findRoute(job) {
  // The lattice starts as a box round the line's own span and widens when that finds nothing, so a line stays local when it can.
  // It starts with ports and obstacle faces alone; a regular grid joins only when that finds nothing. A handwheel range is kept
  // as a rule first (on a lattice thinned to the heights that matter) and only then given up, the caller reporting the valves.
  const pads = job.latticePad ? [job.latticePad] : job.goal.p ? [1500, 3000, 6000] : [450, 900, 1800, 3600, 7000]; // a small window first: a crowded bench spends the whole state budget on a wide one
  const grids = job.grid != null ? [job.grid] : [0, 250];
  const handled = job.hand && job.elems.some((x) => x.hand != null);
  let last = { ok: false, reason: 'no route', blockers: [] };
  let heavy = false;
  // a window can hold a route that is a long way round while a wider one holds a short one: a route well over the least length the line
  // could have is kept, and the wider windows are asked too
  const least = (job.goal.p ? [0, 1, 2].map((a) => Math.abs(job.start.p[a] - job.goal.p[a])) : Object.entries(job.goal.fix ?? {}).map(([k, v]) => Math.abs(job.start.p['xyz'.indexOf(k)] - v))).reduce((s, v) => s + v, 0);
  const slack = 1000 + job.elems.reduce((s, x) => s + x.len + x.gl + x.gr, 0);
  const lengthOf = (r) => r.legs.reduce((s, l) => s + l.len, 0);
  let best = null;
  const keep = (r) => { if (!best || r.cost < best.cost) best = r; return job.quick || lengthOf(best) <= 1.25 * least + slack; };
  let spent = 0; // expansions over every attempt: a line that cannot be routed fails in seconds, not minutes
  for (const hard of handled ? [true, false] : [false]) {
    for (const grid of hard ? [0] : grids) {
      for (const pad of pads) {
        if (spent > (best ? 60000 : job.totalBudget ?? 240000)) return best ?? last;
        last = search({ ...job, latticePad: pad, grid, hardHand: hard, handPenalty: 0, maxExpand: hard ? job.maxExpandHard ?? 40000 : job.maxExpand });
        spent += last.expanded ?? 0;
        if (last.ok) { if (keep(last)) return best; continue; }
        if (best) continue;
        // a long line across a plant fills the state budget before the search gets across: once, trade the shortest route for a greedier
        // search with a larger (still bounded) budget; the answer is deterministic like every other
        if (!hard && !heavy && last.reason === 'search budget exhausted' && !job.maxStates && !job.quick) {
          heavy = true;
          last = search({ ...job, latticePad: pad, grid, hardHand: false, handPenalty: 0, maxExpand: job.maxExpand, heuristicWeight: 2, maxStates: HEAVY_STATES });
          spent += last.expanded ?? 0;
          if (last.ok) return last;
        }
        if (job.hardOnly) return last;
        if (last.reason !== 'no route' && last.reason !== 'search budget exhausted') return last;
      }
    }
    if (best) return best; // a route with the handwheels in range is not given up for a shorter one without
  }
  return last;
}

function search(job) {
  const { start, goal, e, w, elems, obstacles, region } = job;
  const n = elems.length;
  const turnPenalty = job.turnPenalty ?? 300;
  const ignore = job.ignore ?? new Set();
  const maxExpand = job.maxExpand ?? 50000;
  const hand = job.hand ?? null;
  const handBad = job.handPenalty ?? 0;
  const obs = obstacles.filter((o) => !ignore.has(o.id) && !ignore.has(o.owner));
  const startOwned = obs.filter((o) => start.owner && o.owner === start.owner);
  const goalOwned = obs.filter((o) => goal.owner && o.owner === goal.owner);

  // capacity of a leg for elements k..k+m-1
  const need = (k, m) => {
    if (m <= 0) return 0;
    let s = elems[k].gl + elems[k + m - 1].gr;
    for (let j = k; j < k + m; j++) s += elems[j].len;
    for (let j = k; j < k + m - 1; j++) s += elems[j].gm;
    return s;
  };
  const handOk = (j, z) => !hand || elems[j].hand == null || (z + elems[j].hand >= hand[0] && z + elems[j].hand <= hand[1]);
  const handBadCount = (k, m, z) => {
    if (!hand) return 0;
    let c = 0;
    for (let j = k; j < k + m; j++) if (elems[j].hand != null && (z + elems[j].hand < hand[0] || z + elems[j].hand > hand[1])) c++;
    return c;
  };

  // lattice coordinates per axis; obstacle faces far from the line's own span (the box round start and goal) add none
  const pad = job.latticePad ?? 1500;
  const win = [0, 1, 2].map((a) => (goal.p ? [Math.min(start.p[a], goal.p[a]) - pad, Math.max(start.p[a], goal.p[a]) + pad] : [start.p[a] - pad, start.p[a] + pad]));
  const inWin = (b) => [0, 1, 2].every((a) => b[a + 3] >= win[a][0] && b[a] <= win[a][1]);
  const coords = [new Set(), new Set(), new Set()];
  const addC = (a, v) => { if (v >= region[a] - EPS && v <= region[a + 3] + EPS) coords[a].add(Math.min(Math.max(Math.round(v * 2) / 2, region[a]), region[a + 3])); };
  // the solids of one part (a valve's body, nuts, stem and handle) add the faces of their union alone: a bench full of
  // small solids would otherwise fill the lattice with lines no pipe can use between them
  const merged = new Map();
  const latBoxes = [];
  for (const o of obs) {
    const lb = o.lat === undefined ? o.box : o.lat;
    if (!lb) continue;
    if (o.lat !== undefined || !o.id.includes(':') || /:(leg\d+|tee|fl-.*)$/u.test(o.id)) { latBoxes.push(lb); continue; }
    const k = `${o.owner}|${o.id.slice(0, o.id.indexOf(':'))}`;
    const m = merged.get(k);
    if (!m) merged.set(k, [...lb]); else for (let q = 0; q < 3; q++) { m[q] = Math.min(m[q], lb[q]); m[q + 3] = Math.max(m[q + 3], lb[q + 3]); }
  }
  latBoxes.push(...merged.values());
  const sd = dirVec(dirIndex(start.d));
  for (let a = 0; a < AXES; a++) {
    addC(a, start.p[a]); if (goal.p) addC(a, goal.p[a]);
    addC(a, region[a]);
    if (a !== 2 || region[5] <= win[2][1]) addC(a, region[a + 3]); // the ceiling is no height to run at while a nearer one may do
    if (job.grid) for (let v = region[a]; v <= region[a + 3] + EPS; v += job.grid) if (v >= win[a][0] && v <= win[a][1]) addC(a, v);
    for (const lb of latBoxes) if (inWin(lb) && !(job.hardHand && (a === 2 || lb[5] < hand[0] - 300 || lb[2] > hand[1] + 300))) { addC(a, lb[a] - w); addC(a, lb[a + 3] + w); }
    for (const v of job.extra?.[a] ?? []) addC(a, v);
  }
  const sa = dirIndex(start.d) >> 1;
  for (let m = 0; m <= n; m++) addC(sa, start.p[sa] + sd[sa] * (start.use + e + need(0, m)));
  if (goal.type === 'port') { const gd = goal.d, ga = gd[0] ? 0 : gd[1] ? 1 : 2; for (let m = 0; m <= n; m++) addC(ga, goal.p[ga] + gd[ga] * (goal.use + e + need(n - m, m))); }
  if (goal.fix) for (const [k, v] of Object.entries(goal.fix)) addC('xyz'.indexOf(k), v);
  const lat = coords.map((s) => [...s].sort((a, b) => a - b));

  // distance along the leg from p until the swept leg meets an obstacle (inflated by w, plus `extra` for fittings on it)
  const N = obs.length;
  const pr = job.pr ?? 0;
  const OB = new Float64Array(N * 6);
  obs.forEach((o, i) => { for (let q = 0; q < 6; q++) OB[i * 6 + q] = o.box[q]; });
  const ownS = obs.map((o) => !!(start.owner && (o.owner === start.owner || o.joined?.includes(start.owner))));
  const ownG = obs.map((o) => !!(goal.owner && (o.owner === goal.owner || o.joined?.includes(goal.owner))));
  const inS = obs.map((o, i) => ownS[i] && contains(o.box, start.p, 5));
  const inG = obs.map((o, i) => ownG[i] && goal.p && contains(o.box, goal.p, 5));
  // the obstacles a leg along axis a through (pb, pc) can meet at all: the same few hundred lattice lines are asked for again and again
  const widest = Math.max(w, pr, ...elems.flatMap((x) => [x.half ?? 0, x.up ?? 0, x.down ?? 0])) + 1;
  const lineObs = [new Map(), new Map(), new Map()];
  const alongside = (a, b, c, pb, pc) => {
    const k = `${pb},${pc}`;
    let list = lineObs[a].get(k);
    if (!list) {
      list = [];
      for (let i = 0, o = 0; i < N; i++, o += 6) if (pb > OB[o + b] - widest && pb < OB[o + b + 3] + widest && pc > OB[o + c] - widest && pc < OB[o + c + 3] + widest) list.push(i);
      lineObs[a].set(k, list);
    }
    return list;
  };
  function reach(p, di, lw, up, down, first, final, ex = null) {
    const a = di >> 1, sign = di & 1 ? -1 : 1;
    const b = (a + 1) % 3, c = (a + 2) % 3;
    if (p[b] < region[b] - EPS || p[b] > region[b + 3] + EPS || p[c] < region[c] - EPS || p[c] > region[c + 3] + EPS) return -1;
    let best = sign > 0 ? region[a + 3] - p[a] : p[a] - region[a];
    const lo = [lw, lw, lw], hi = [lw, lw, lw];
    lo[2] = up; hi[2] = down; // lo widens an obstacle below its low face, which is what a body reaching up needs, and hi above its top
    const pa = p[a], pb = p[b], pc = p[c];
    const nearS = first || Math.hypot(p[0] - start.p[0], p[1] - start.p[1], p[2] - start.p[2]) < NEAR;
    const nearG = goal.p ? Math.hypot(p[0] - goal.p[0], p[1] - goal.p[1], p[2] - goal.p[2]) < NEAR : false;
    for (const i of alongside(a, b, c, pb, pc)) {
      const o = i * 6;
      let l0 = lo[b], h0 = hi[b], l1 = lo[c], h1 = hi[c], l2 = lo[a], h2 = hi[a];
      if ((ownS[i] && nearS) || (ownG[i] && (nearG || final))) {
        // the part a line leaves or reaches (and the line already on it) may be passed closely: a vessel's legs are no keep-out for its own pipe
        if ((first && inS[i]) || (final && inG[i])) continue;
        // the fittings on the leg keep their full width (a valve narrower than the clearance still has its body), a bare pipe its own
        const g = (v, e) => (e != null ? Math.max(pr, e) : v > w + EPS ? v : pr);
        const eLo = ex ? [ex.lw, ex.lw, ex.up] : [], eHi = ex ? [ex.lw, ex.lw, ex.dn] : [];
        l0 = g(lo[b], eLo[b]); h0 = g(hi[b], eHi[b]); l1 = g(lo[c], eLo[c]); h1 = g(hi[c], eHi[c]); l2 = h2 = 0;
      }
      if (!(pb > OB[o + b] - l0 + EPS && pb < OB[o + b + 3] + h0 - EPS && pc > OB[o + c] - l1 + EPS && pc < OB[o + c + 3] + h1 - EPS)) continue;
      const lo_ = OB[o + a] - l2, hi_ = OB[o + a + 3] + h2;
      // a face of the part the line leaves that lies within 5 mm of the port plane is behind the start, not in the way (a dome's rim)
      const tol = first && ownS[i] ? 5 : EPS;
      if (sign > 0) { if (hi_ <= pa + tol) continue; const d = lo_ - pa; if (d < best) best = d; } else { if (lo_ >= pa - tol) continue; const d = pa - hi_; if (d < best) best = d; }
      if (best < 0) return -1;
    }
    return best;
  }

  const key = (p, ax, k) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)},${Math.round(p[2] * 2)},${ax},${k}`;
  // with the handwheel range kept as a rule, the next valve that has one fixes a height band the pipe must climb to
  const handLow = (p, k) => {
    if (!job.hardHand || !hand) return 0;
    for (let j = k; j < n; j++) if (elems[j].hand != null) { const lo = hand[0] - elems[j].hand, hi = hand[1] - elems[j].hand; return p[2] < lo ? lo - p[2] : p[2] > hi ? p[2] - hi : 0; }
    return 0;
  };
  const manh = (p, ax = -1, k = 0) => {
    const hz = handLow(p, k);
    return hz + manh0(p, ax);
  };
  const manh0 = (p, ax = -1) => {
    if (goal.p) {
      const dx = [Math.abs(p[0] - goal.p[0]), Math.abs(p[1] - goal.p[1]), Math.abs(p[2] - goal.p[2])];
      const diff = dx.filter((v) => v > 0.6).length;
      return dx[0] + dx[1] + dx[2] + turnPenalty * Math.max(0, diff - 1);
    }
    let h = 0;
    for (const [kx, v] of Object.entries(goal.fix ?? {})) h += Math.abs(p['xyz'.indexOf(kx)] - v);
    // the last leg runs along the arrival axis; a line that is not on that axis yet still has to turn onto it
    if (ax >= 0 && ax !== arriveAxis && arriveAxis === 2 && (goal.zmin != null || goal.zmax != null)) h += turnPenalty;
    // arriving downward needs the pipe to start its last leg high enough that the end clears zmin, and upward the mirror
    if (goal.arrive[2] < 0 && goal.zmin != null) h += Math.max(0, goal.zmin + goal.use + (goal.minFinal ?? 0) - p[2]);
    if (goal.arrive[2] > 0 && goal.zmax != null) h += Math.max(0, p[2] + goal.use + (goal.minFinal ?? 0) - goal.zmax);
    return h;
  };
  const arriveAxis = goal.type === 'free' ? (goal.arrive[0] ? 0 : goal.arrive[1] ? 1 : 2) : -2;
  /** Extra cost of the part of the leg p-q that hangs high with nothing beside it to carry it. */
  const hang = (p, q) => {
    if (!job.high || Math.max(p[2], q[2]) <= job.high.z) return 0;
    const lo = [0, 1, 2].map((i) => Math.min(p[i], q[i])), hi = [0, 1, 2].map((i) => Math.max(p[i], q[i]));
    if (hi[2] > lo[2] + EPS) return job.high.near.some((b) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3]) ? 0 : HIGH_COST * (hi[2] - Math.max(lo[2], job.high.z));
    const a = hi[0] > lo[0] ? 0 : 1, c = 1 - a;
    const beside = Math.max(0, ...job.high.near.filter((b) => p[c] >= b[c] && p[c] <= b[c + 2]).map((b) => Math.min(hi[a], b[a + 2]) - Math.max(lo[a], b[a])));
    return HIGH_COST * (hi[a] - lo[a] - beside);
  };
  const selfGap = 2 * pr + 6; // two legs of one line keep a pipe diameter and a little between them
  const hw = job.heuristicWeight ?? 1;
  const open = new Heap();
  const best = new Map();
  const s0 = { p: start.p, ax: -1, k: 0, g: 0, f: hw * manh(start.p), parent: null, leg: null, first: true };
  open.push(s0);
  best.set(key(s0.p, -1, 0), 0);
  let expanded = 0, pushed = 0;
  const maxStates = job.maxStates ?? 400000; // the open list and visited map are bounded too: a search that cannot finish stops, it does not swell
  const gd = goal.type === 'port' ? goal.d : null;
  const arrive = goal.type === 'free' ? goal.arrive : gd ? gd.map((v) => -v) : null;
  const arriveIdx = arrive ? dirIndex(arrive) : -1;

  while (open.size) {
    const s = open.pop();
    if (s.done) return rebuild(s);
    if (best.get(key(s.p, s.ax, s.k)) < s.g - EPS) continue;
    if (++expanded > maxExpand) return { ok: false, reason: 'search budget exhausted', blockers: [], expanded };
    // the legs this path already made, but the one that ends here: a pipe never crosses or touches itself
    const mine = [];
    for (let t = s.parent; t && t.parent; t = t.parent) mine.push([t.parent.p, t.p]);
    const hits = (q) => {
      for (const [a, b] of mine) {
        let inside = true;
        for (let i = 0; i < 3 && inside; i++) {
          if (Math.max(Math.min(a[i], b[i]), Math.min(s.p[i], q[i])) - Math.min(Math.max(a[i], b[i]), Math.max(s.p[i], q[i])) >= selfGap) inside = false;
        }
        if (inside) return true;
      }
      return false;
    };
    const dirs = s.first ? [dirIndex(start.d)] : [0, 1, 2, 3, 4, 5].filter((d) => d >> 1 !== s.ax);
    const startUse = s.first ? start.use : e;
    for (const di of dirs) {
      const a = di >> 1, sign = di & 1 ? -1 : 1;
      const rBase = reach(s.p, di, w, w, w, s.first, false);
      if (rBase < startUse + EPS && !(s.first && rBase >= 0)) { if (rBase < 0) continue; }
      const rwCache = new Map();
      const cand = new Map(); // length -> m options
      const toEdge = sign > 0 ? region[a + 3] - s.p[a] : s.p[a] - region[a]; // rounding a length must not carry its end over the edge of the region
      const addL = (l) => { const r = Math.round(l * 2) / 2; if (l > EPS) cand.set(l <= toEdge + EPS ? Math.min(r, toEdge) : r, true); };
      for (const v of lat[a]) { const l = sign * (v - s.p[a]); if (l >= startUse + e - EPS) addL(l); }
      if (a !== 2) for (let m = 1; m <= n - s.k; m++) addL(startUse + e + need(s.k, m));
      // final candidates
      const finals = [];
      if (goal.type === 'port' && di === arriveIdx) {
        const ok = [0, 1, 2].every((ax) => ax === a || near(s.p[ax], goal.p[ax]));
        const l = sign * (goal.p[a] - s.p[a]);
        if (ok && l > startUse + goal.use - EPS) finals.push(l);
      } else if (goal.type === 'free' && di === arriveIdx) {
        const minL = startUse + goal.use + need(s.k, n - s.k) + (goal.minFinal ?? 0);
        addL(minL);
        for (const l of cand.keys()) {
          const q = [...s.p]; q[a] += sign * l;
          if (l >= minL - EPS && freeOk(q, goal)) finals.push(l);
        }
      }
      const mx = Math.max(rBase, 0);
      for (const l of finals) {
        const horiz = a !== 2;
        const m = n - s.k;
        const lw = Math.max(w, ...elems.slice(s.k).map((x) => x.half ?? 0)), up = Math.max(w, ...elems.slice(s.k).map((x) => x.up ?? 0)), dn = Math.max(w, ...elems.slice(s.k).map((x) => x.down ?? 0));
        if (m > 0 && !horiz) continue;
        if (m > 0 && s.p[2] - Math.max(0, ...elems.slice(s.k).map((x) => x.down ?? 0)) < 1) continue; // an item's flanges must stand above the floor
        if (l - startUse - goal.use < need(s.k, m) - EPS) continue;
        if (job.hardHand && handBadCount(s.k, m, s.p[2]) > 0) continue;
        const exF = m ? { lw: Math.max(0, ...elems.slice(s.k).map((x) => x.half ?? 0)), up: Math.max(0, ...elems.slice(s.k).map((x) => x.up ?? 0)), dn: Math.max(0, ...elems.slice(s.k).map((x) => x.down ?? 0)) } : null;
        const rf = reach(s.p, di, m ? lw : w, m ? up : w, m ? dn : w, s.first, true, exF);
        if (rf < l - EPS) continue;
        const q = [...s.p]; q[a] += sign * l;
        if (hits(q)) continue;
        const pen = m ? handBadCount(s.k, m, s.p[2]) * handBad : 0;
        const g = s.g + l + pen + hang(s.p, q);
        const st = { p: q, ax: a, k: n, g, f: g, parent: s, leg: { l, m, k: s.k, di }, done: true };
        open.push(st);
      }
      for (const l of cand.keys()) {
        if (l > mx + EPS) continue;
        const q = [...s.p]; q[a] += sign * l;
        if (hits(q)) continue;
        // elements: as many as fit; the leg must also clear their bodies
        let m = 0;
        const usable = l - startUse - e;
        if (a !== 2) while (s.k + m < n && need(s.k, m + 1) <= usable + EPS && (!job.hardHand || handOk(s.k + m, s.p[2]))) m++;
        let pen = 0;
        if (m > 0) {
          const grp = elems.slice(s.k, s.k + m);
          const lw = Math.max(w, ...grp.map((x) => x.half ?? 0)), up = Math.max(w, ...grp.map((x) => x.up ?? 0)), dn = Math.max(w, ...grp.map((x) => x.down ?? 0));
          const exG = { lw: Math.max(0, ...grp.map((x) => x.half ?? 0)), up: Math.max(0, ...grp.map((x) => x.up ?? 0)), dn: Math.max(0, ...grp.map((x) => x.down ?? 0)) };
          if (s.p[2] - exG.dn < 1) m = 0;
          else if (lw > w || up > w || dn > w || s.first || Math.hypot(s.p[0] - start.p[0], s.p[1] - start.p[1], s.p[2] - start.p[2]) < NEAR + l) {
            // near the part the line leaves its fittings are checked at their true size, whatever the clearance
            const ck = m;
            if (!rwCache.has(ck)) rwCache.set(ck, reach(s.p, di, lw, up, dn, s.first, false, exG));
            if (rwCache.get(ck) < l - EPS) m = 0;
          }
          if (m > 0) pen = handBadCount(s.k, m, s.p[2]) * handBad;
        }
        const k2 = s.k + m;
        const g = s.g + l + turnPenalty + pen + hang(s.p, q);
        const kk = key(q, a, k2);
        if ((best.get(kk) ?? Infinity) <= g + EPS) continue;
        best.set(kk, g);
        if (++pushed > maxStates) return { ok: false, reason: 'search budget exhausted', blockers: [], expanded };
        open.push({ p: q, ax: a, k: k2, g, f: g + hw * manh(q, a, k2), parent: s, leg: { l, m, k: s.k, di } });
      }
    }
  }
  return { ok: false, reason: 'no route', blockers: [], expanded };

  function freeOk(q, gl) {
    if (gl.fix) for (const [kx, v] of Object.entries(gl.fix)) if (!near(q['xyz'.indexOf(kx)], v)) return false;
    if (gl.zmin != null && q[2] < gl.zmin - EPS) return false;
    if (gl.zmax != null && q[2] > gl.zmax + EPS) return false;
    if (gl.okAt && !gl.okAt(q)) return false;
    if (gl.stubsAt) {
      for (const b of gl.stubsAt(q)) {
        for (let i = 0; i < N; i++) {
          const o = i * 6;
          if (b[0] < OB[o + 3] && b[3] > OB[o] && b[1] < OB[o + 4] && b[4] > OB[o + 1] && b[2] < OB[o + 5] && b[5] > OB[o + 2]) return false;
        }
      }
    }
    if (gl.bodyAt) {
      const bs = gl.bodyAt(q);
      const U = [Math.min(...bs.map((b) => b[0])) - 10, Math.min(...bs.map((b) => b[1])) - 10, Math.min(...bs.map((b) => b[2])) - 10, Math.max(...bs.map((b) => b[3])) + 10, Math.max(...bs.map((b) => b[4])) + 10, Math.max(...bs.map((b) => b[5])) + 10];
      for (let i = 0; i < N; i++) {
        const o = i * 6;
        if (!(U[0] < OB[o + 3] && U[3] > OB[o] && U[1] < OB[o + 4] && U[4] > OB[o + 1] && U[2] < OB[o + 5] && U[5] > OB[o + 2])) continue;
        for (const b of bs) if (b[0] < OB[o + 3] + 10 && b[3] > OB[o] - 10 && b[1] < OB[o + 4] + 10 && b[4] > OB[o + 1] - 10 && b[2] < OB[o + 5] + 10 && b[5] > OB[o + 2] - 10) return false;
      }
    }
    return true;
  }
  function rebuild(s) {
    const pts = [], legs = [];
    for (let t = s; t; t = t.parent) { pts.push(t.p); if (t.leg) legs.push(t.leg); }
    pts.reverse(); legs.reverse();
    return { ok: true, points: pts, legs: legs.map((l) => ({ k: l.k, m: l.m, len: l.l, dir: dirVec(l.di) })), cost: s.g, expanded };
  }
}

/** Which obstacles stop a route: the owners whose removal lets the search succeed. */
export function blockersOf(job) {
  // only owners standing in the window the line's search used can be what stops it
  const pad = job.goal.p ? 3000 : 3600;
  const win = [0, 1, 2].map((a) => (job.goal.p ? [Math.min(job.start.p[a], job.goal.p[a]) - pad, Math.max(job.start.p[a], job.goal.p[a]) + pad] : [job.start.p[a] - pad, job.start.p[a] + pad]));
  const inWin = (b) => [0, 1, 2].every((a) => b[a + 3] >= win[a][0] && b[a] <= win[a][1]);
  const owners = [...new Set(job.obstacles.filter((o) => inWin(o.box)).map((o) => o.owner ?? o.id))].filter((o) => !job.ignore?.has(o));
  const found = [];
  for (const own of owners) {
    const r = findRoute({ ...job, ignore: new Set([...(job.ignore ?? []), own]), maxExpand: 6000, hand: null, latticePad: job.latticePad ?? (job.goal.p ? 3000 : 3600), grid: 0, quick: true });
    if (r.ok) found.push(own);
  }
  return found;
}
