// Shared by layout.mjs and route.mjs: the plant graph read as a layout problem, and the small geometry both need.
// Millimetres, Z up, flow along +X. A part frame is the maker's own (equipment origin on the floor at the vertical axis);
// a placement is a translation and a turn about Z in steps of 90 degrees.

export const CLEARANCE_MM = 1000; // maintenance clearance between equipment footprints on a skid
export const BENCH_CLEARANCE_MM = 150; // between pieces on a lab bench
export const SUCTION_HEAD_MM = 500; // a vessel outlet sits at least this far above its pump's suction (a plausibility rule, not NPSH)
export const CONDENSATE_FALL_MM = 500; // a condenser's outlet sits at least this far above the drum it drains into
export const TRESTLE_MM = 1000; // a piece lifted higher than this stands on steel, not on a concrete plinth
export const FRAME_MARGIN_MM = 400; // skid frame beyond the outermost footprint
export const HANDWHEEL_MM = [900, 1500]; // handwheel height above the floor

export const isSignal = (l) => (l.kind ?? '').startsWith('signal');
/** The shafts a drawing couples: a signal-mechanical line between a motor's `shaft` and a machine's `drive`, as [{ line, driver, machine }]. */
export function shaftsOf(g) {
  const kind = new Map((g.equipment ?? []).map((e) => [e.id, e.kind]));
  const out = [];
  for (const l of g.lines ?? []) {
    if (l.kind !== 'signal-mechanical') continue;
    for (const [d, m] of [[l.from, l.to], [l.to, l.from]]) {
      if (kind.get(d.ref)?.startsWith('drive.') && d.port === 'shaft' && kind.get(m.ref)?.startsWith('compressor.') && m.port === 'drive') out.push({ line: l.id, driver: d.ref, machine: m.ref });
    }
  }
  return out;
}

export const isPiping = (l) => !isSignal(l);

/** Lookup tables over a sized plant graph. */
export function index(g) {
  const all = new Map();
  for (const grp of ['equipment', 'inline', 'instruments', 'terminals']) for (const n of g[grp] ?? []) all.set(n.id, { ...n, group: grp });
  const lines = new Map((g.lines ?? []).map((l) => [l.id, l]));
  const lineOfItem = new Map();
  for (const l of g.lines ?? []) for (const i of l.items ?? []) lineOfItem.set(i, l);
  return { all, lines, lineOfItem };
}

/** The item an end of a line names, resolved through taps: the id, or null for a tap. */
export const endRef = (e) => (e.ref?.startsWith('tap:') ? null : e.ref);
export const tapParent = (e) => (e.ref?.startsWith('tap:') ? e.ref.slice(4) : null);

export const rotPoint = ([x, y, z], deg) => {
  const c = Math.round(Math.cos((deg * Math.PI) / 180)), s = Math.round(Math.sin((deg * Math.PI) / 180));
  return [c * x - s * y, s * x + c * y, z];
};
export const rotDir = rotPoint;

/** An axis-aligned box [x0,y0,z0,x1,y1,z1] turned about Z by deg and moved to `at`. */
export function worldBox(box, at = [0, 0, 0], deg = 0) {
  const xs = [], ys = [];
  for (const x of [box[0], box[3]]) for (const y of [box[1], box[4]]) { const p = rotPoint([x, y, 0], deg); xs.push(p[0]); ys.push(p[1]); }
  return [Math.min(...xs) + at[0], Math.min(...ys) + at[1], box[2] + at[2], Math.max(...xs) + at[0], Math.max(...ys) + at[1], box[5] + at[2]];
}

export const placePoint = (p, at, deg) => { const q = rotPoint(p, deg); return [q[0] + at[0], q[1] + at[1], q[2] + at[2]]; };

/** Union of the footprints (x0,y0,x1,y1) of boxes. */
export const footprintOf = (boxes) => [Math.min(...boxes.map((b) => b[0])), Math.min(...boxes.map((b) => b[1])), Math.max(...boxes.map((b) => b[3])), Math.max(...boxes.map((b) => b[4]))];

/** The piping line that leaves a pump's suction port, followed back through taps to the equipment it draws from. */
export function sourceOf(g, idx, id, ports = ['suction', 'inlet']) {
  const into = (g.lines ?? []).find((l) => isPiping(l) && ((l.to.ref === id && ports.includes(l.to.port)) || (l.from.ref === id && ports.includes(l.from.port))));
  if (!into) return null;
  const seen = new Set();
  let line = into;
  let end = line.to.ref === id ? line.from : line.to;
  for (;;) {
    if (seen.has(line.id)) return null;
    seen.add(line.id);
    const parent = tapParent(end);
    if (!parent) break;
    line = idx.lines.get(parent);
    if (!line) return null;
    end = line.from; // a tap hangs on a line that is itself followed upstream
  }
  const node = idx.all.get(end.ref);
  return node?.group === 'equipment' ? { id: end.ref, port: end.port, line: into.id } : null;
}

/** Two piping lines that tap each other at one point of the sheet are not a tee: they meet end to end (a feed that turns the corner into
 *  its header). line id -> { mate, first }; `first` is the line routed first, the one more taps hang on, and the other runs to its end. */
export function endJoinsOf(g) {
  const out = new Map();
  const taps = (id) => g.lines.filter((l) => isPiping(l) && [l.from, l.to].some((e) => tapParent(e) === id)).length;
  for (const a of g.lines.filter(isPiping)) {
    for (const b of g.lines.filter((l) => isPiping(l) && l.id !== a.id)) {
      if (out.has(a.id) || out.has(b.id)) continue;
      const ea = [a.from, a.to].find((e) => tapParent(e) === b.id), eb = [b.from, b.to].find((e) => tapParent(e) === a.id);
      if (!ea?.at || !eb?.at || Math.hypot(ea.at[0] - eb.at[0], ea.at[1] - eb.at[1]) > 1) continue;
      const aFirst = taps(a.id) >= taps(b.id);
      out.set(a.id, { mate: b.id, first: aFirst });
      out.set(b.id, { mate: a.id, first: !aFirst });
    }
  }
  return out;
}

