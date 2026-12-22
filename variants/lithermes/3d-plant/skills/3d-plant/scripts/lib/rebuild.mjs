// Reads a plant graph back out of an assembly (assembly.json from assemble.py) and checks the assembly against the drawing's
// graph: parts by tag, pipe runs by what their pieces are joined to, the inline items in the order a walk along each run meets
// them. It trusts the joins and the boxes, not the plan's own list of elements, so a plan that says one thing and a model that
// holds another is caught. Also the engineering checks that need only the assembly's numbers: maintenance clearance, valve
// operating height, pipe support spans.
//
// A finding is { level: 'fail' | 'warn' | 'note', rule, subject, text }. A fail stops the gate (exit 5). A warn is a problem
// the router itself reported in the assembly (a span it found no place to support, a handwheel its ports left no choice on):
// it is listed, not hidden, and does not stop the gate unless --strict. A note says what the model leaves out by design.
import { HANDWHEEL_MM, BENCH_CLEARANCE_MM, CLEARANCE_MM, isPiping, shaftsOf } from './plan.mjs';

const PIPE = new Set(['pipe', 'tube', 'elbow', 'tee', 'flange', 'reducer', 'support']);
const ENDS = new Set(['equipment', 'instrument', 'terminal']);
const MODEL_ONLY = new Set(['frame', 'plinth', 'coupling', 'wall']);
const REACH_MM = 3; // a line end must lie this close to the part the drawing joins it to
const TAP_MM = 100; // and this close to the parent line it taps: the branch port of a tee stands a fitting length off the run (more on a large line)

const f = (level, rule, subject, text) => ({ level, rule, subject, text });
const fail = (rule, subject, text) => f('fail', rule, subject, text);
const warn = (rule, subject, text) => f('warn', rule, subject, text);
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Is a graph node built into the assembly? (The assembler leaves out logic blocks and shared-display instruments.) */
export function isBuilt(node, group, lab) {
  if (node.kind.startsWith('logic.')) return false;
  if (group === 'instruments') return node.kind === 'instrument.discrete-field';
  if (group === 'terminals') return true; // a lab terminal is a bulkhead plate on a post
  return true;
}

function indexOf(a) {
  const parts = new Map(a.parts.map((p) => [p.id, p]));
  const pieces = new Map(a.pieces.map((p) => [p.id, p]));
  const adj = new Map();
  const link = (x, y) => { if (!adj.has(x)) adj.set(x, new Set()); adj.get(x).add(y); };
  for (const [k, v] of Object.entries(a.joins ?? {})) for (const o of v) { link(k, o); link(o, k); }
  return { parts, pieces, adj };
}

/** Distance from a point to an axis-aligned box [x0,y0,z0,x1,y1,z1]. */
function distToBox(p, b) {
  const d = [0, 1, 2].map((i) => Math.max(b[i] - p[i], 0, p[i] - b[i + 3]));
  return Math.hypot(...d);
}

/** Clear distance between two axis-aligned boxes. */
const distBoxes = (p, q) => Math.hypot(...[0, 1, 2].map((i) => Math.max(p[i] - q[i + 3], q[i] - p[i + 3], 0)));

function distToPolyline(p, pts) {
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2 || 1;
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / len2));
    best = Math.min(best, dist3(p, [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t]));
  }
  return best;
}

/** What one line of the assembly is made of and joined to, read from the joins only. */
export function runOf(ix, a, lid) {
  const S = a.pieces.filter((p) => p.line === lid && p.role !== 'support').map((p) => p.id);
  const cand = a.parts.filter((p) => p.role === 'inline' && p.line === lid).map((p) => p.id);
  const inSet = new Set([...S, ...cand]);
  const nb = (id, set) => [...(ix.adj.get(id) ?? [])].filter((o) => set.has(o));
  const inRun = new Set(cand.filter((id) => nb(id, inSet).length >= 2));
  const nodes = new Set([...S, ...inRun]);
  // connected components of the run
  const comp = new Map();
  let n = 0;
  for (const s of nodes) {
    if (comp.has(s)) continue;
    const q = [s];
    comp.set(s, n);
    while (q.length) for (const o of nb(q.pop(), nodes)) if (!comp.has(o)) { comp.set(o, n); q.push(o); }
    n++;
  }
  // what the run's nodes touch outside the run
  const touches = (id) => {
    const out = [];
    for (const o of ix.adj.get(id) ?? []) {
      if (nodes.has(o)) continue;
      const p = ix.parts.get(o);
      if (p) { if (ENDS.has(p.role) || (p.role === 'inline' && !inRun.has(o))) out.push(o); continue; }
      const pc = ix.pieces.get(o);
      // a tee of another line, or that line's own pipe: two runs joined end to end tap each other on the drawing
      if (pc && pc.line !== lid && (pc.role === 'tee' || ix.pieces.get(id)?.role !== 'tee')) out.push(`tap:${pc.line}`);
    }
    return out;
  };
  const ends = new Set();
  for (const id of nodes) for (const t of touches(id)) ends.add(t);
  return { pieces: S, inRun, nodes, comps: n, comp, nb: (id) => nb(id, nodes), touches, ends };
}

/** The inline items in the order a walk along the run meets them, starting from the end that touches `startRef`. */
function walkOrder(run, startRef) {
  const deg = (id) => run.nb(id).length;
  const tips = [...run.nodes].filter((id) => deg(id) <= 1);
  if (!tips.length) return { order: [...run.inRun], path: false };
  const tip = tips.find((t) => run.touches(t).includes(startRef)) ?? tips[0];
  const order = [];
  const seen = new Set();
  let cur = tip;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    if (run.inRun.has(cur)) order.push(cur);
    cur = run.nb(cur).find((o) => !seen.has(o));
  }
  for (const id of run.inRun) if (!seen.has(id)) order.push(id); // not on the walk: kept so that it is still named
  return { order, path: seen.size === run.nodes.size };
}

const nameOf = (n) => n.tag ?? n.id;
const endName = (g, e) => (e.ref.startsWith('tap:') ? `a tee on ${e.ref.slice(4)}` : `${nameOf(g.byId.get(e.ref) ?? { id: e.ref })}${e.port ? `.${e.port}` : ''}`);

/** Diffs the assembly against the graph. Returns findings. */
export function diffGraph(a, graph) {
  const out = [];
  const g = { ...graph, byId: new Map() };
  const groups = { equipment: graph.equipment ?? [], inline: graph.inline ?? [], instruments: graph.instruments ?? [], terminals: graph.terminals ?? [] };
  for (const [grp, list] of Object.entries(groups)) for (const n of list) g.byId.set(n.id, { ...n, group: grp });
  const ix = indexOf(a);
  const lineOfItem = new Map();
  for (const l of graph.lines ?? []) for (const i of l.items ?? []) lineOfItem.set(i, l.id);

  // parts: every drawing item that is built is in the model, with its kind and its tag plate
  let notBuilt = 0;
  for (const [grp, list] of Object.entries(groups)) {
    for (const n of list) {
      if (!isBuilt(n, grp, a.lab)) { notBuilt++; continue; }
      const p = ix.parts.get(n.id);
      if (!p) { out.push(fail('missing-part', nameOf(n), `${nameOf(n)} (${n.kind})${lineOfItem.has(n.id) ? ` on line ${lineOfItem.get(n.id)}` : ''} is on the drawing but not in the model`)); continue; }
      if (p.kind !== n.kind) out.push(fail('part-kind', nameOf(n), `${nameOf(n)} is a ${p.kind} in the model and a ${n.kind} on the drawing`));
      if (p.tag !== nameOf(n)) out.push(fail('tag-plate', nameOf(n), `tag plate of ${n.id} reads "${p.tag}", the drawing says "${nameOf(n)}"`));
      const wrong = [...new Set(a.solids.filter((s) => s.id === n.id && s.owner !== nameOf(n)).map((s) => s.owner))];
      if (wrong.length && p.tag === nameOf(n)) out.push(fail('tag-plate', nameOf(n), `solids of ${n.id} are named ${wrong.map((w) => `"${w}"`).join(', ')}, the drawing says "${nameOf(n)}"`));
    }
  }
  if (notBuilt) out.push(f('note', 'not-modelled', 'parts', `${notBuilt} drawing item(s) carry no solid by design (logic blocks, shared-display instruments)`));
  for (const p of a.parts) if (!MODEL_ONLY.has(p.role) && !g.byId.has(p.id)) out.push(fail('extra-part', p.tag ?? p.id, `${p.tag ?? p.id} (${p.kind}) is in the model but not on the drawing`));

  // lines
  const skipped = new Map((a.skipped ?? []).map((s) => [s.line, s.reason]));
  let signals = 0;
  for (const l of graph.lines ?? []) {
    if (!isPiping(l)) { signals++; continue; }
    const subject = l.id;
    const ln = a.lines?.[l.id];
    const label = `line ${l.id}${l.number ? ` ${l.number}` : ''} (${endName(g, l.from)} to ${endName(g, l.to)})`;
    if (!ln) { out.push(fail('line-missing', subject, `${label} is on the drawing but not in the model${skipped.has(l.id) ? `: ${skipped.get(l.id)}` : ''}`)); continue; }
    if ((l.number ?? null) !== (ln.number ?? null)) out.push(fail('line-number', subject, `${label}: line number reads "${ln.number ?? ''}" in the model, the drawing says "${l.number ?? ''}"`));
    const run = runOf(ix, a, l.id);
    if (!run.nodes.size) { out.push(fail('line-missing', subject, `${label} has no pipe in the model`)); continue; }
    if (run.comps > 1) {
      const sizes = Array.from({ length: run.comps }, (_, c) => [...run.comp.values()].filter((v) => v === c).length);
      out.push(fail('line-split', subject, `${label}: the pipe is in ${run.comps} unjoined pieces (${sizes.join(' + ')} parts); ports are not connected along the run`));
    }
    // ends
    const want = [l.from.ref, l.to.ref];
    const builtEnd = (ref) => { const n = g.byId.get(ref); return !n || isBuilt(n, n.group, a.lab); }; 
    for (const ref of want.filter(builtEnd)) {
      if (!run.ends.has(ref)) out.push(fail('line-unconnected', subject, `${label}: not joined to ${ref.startsWith('tap:') ? `a tee on ${ref.slice(4)}` : nameOf(g.byId.get(ref) ?? { id: ref })} in the model${ref.startsWith('tap:') || ix.parts.has(ref) ? '' : ' (that part is not in the model)'}`));
    }
    for (const ref of run.ends) if (!want.includes(ref)) out.push(fail('line-extra-end', subject, `${label}: also joined to ${ref.startsWith('tap:') ? `a tee on ${ref.slice(4)}` : ref} in the model, which the drawing does not join it to`));
    // where the end points really are (a join is only the plan's word for it)
    const pts = ln.points ?? [];
    if (pts.length >= 2) {
      const ends = [pts[0], pts[pts.length - 1]];
      for (const ref of want) {
        if (ref.startsWith('tap:')) {
          const par = a.lines?.[ref.slice(4)];
          if (par && Math.min(...ends.map((p) => distToPolyline(p, par.points))) > Math.max(TAP_MM, (par.spec?.tee ?? 0) + REACH_MM)) out.push(fail('reach', subject, `${label}: no end of the pipe lies on ${ref.slice(4)}, which it taps`));
        } else {
          const p = ix.parts.get(ref);
          if (p && Math.min(...ends.map((q) => distToBox(q, p.box))) > REACH_MM) out.push(fail('reach', subject, `${label}: no end of the pipe reaches ${nameOf(g.byId.get(ref))} (nearest ${Math.round(Math.min(...ends.map((q) => distToBox(q, p.box))))} mm away)`));
        }
      }
    }
    // inline items: present on the run, then in the drawing's order
    const wantItems = (l.items ?? []).filter((id) => id !== l.from.ref && id !== l.to.ref);
    const walk = walkOrder(run, l.from.ref);
    const have = walk.order;
    for (const id of wantItems) if (ix.parts.has(id) && !run.inRun.has(id)) out.push(fail('item-off-run', subject, `${label}: ${nameOf(g.byId.get(id) ?? { id })} is in the model but not on the pipe of this line`));
    for (const id of have) if (!wantItems.includes(id)) out.push(fail('item-extra', subject, `${label}: ${id} stands on the pipe in the model but the drawing does not put it on this line`));
    const common = wantItems.filter((id) => have.includes(id));
    const seq = have.filter((id) => wantItems.includes(id));
    if (common.length && common.join('>') !== seq.join('>')) out.push(fail('item-order', subject, `${label}: inline order in the model is ${seq.map((id) => nameOf(g.byId.get(id) ?? { id })).join(' > ')}; the drawing has ${common.map((id) => nameOf(g.byId.get(id) ?? { id })).join(' > ')}`));
  }
  // shafts: a motor the drawing couples to a machine shares its shaft line and a coupling joins the two
  const shafts = shaftsOf(graph).filter((s) => ix.parts.has(s.driver) && ix.parts.has(s.machine));
  for (const s of shafts) {
    const joined = a.parts.some((p) => p.role === 'coupling' && [s.driver, s.machine].every((id) => ix.adj.get(p.id)?.has(id) && distBoxes(p.box, ix.parts.get(id).box) < 1));
    const [d, m] = [s.driver, s.machine].map((id) => nameOf(g.byId.get(id)));
    if (!joined) out.push(fail('shaft', s.line, `${d} is not coupled to ${m} in the model; the drawing joins their shafts (${s.line})`));
  }
  signals -= shafts.length;
  if (signals) out.push(f('note', 'not-modelled', 'signals', `${signals} signal line(s) carry no pipework and are not modelled`));
  return out;
}

/** Heights, spans and clearance, from the assembly's own numbers. */
export function engineeringChecks(a) {
  const out = [];
  // valve operating height
  for (const [lid, ln] of Object.entries(a.lines ?? {})) {
    for (const e of ln.elements ?? []) {
      if (e.kind !== 'item' || e.handwheel_mm == null) continue;
      if (e.handwheel_mm >= HANDWHEEL_MM[0] && e.handwheel_mm <= HANDWHEEL_MM[1]) continue;
      const declared = (ln.findings ?? []).some((x) => x.rule === 'handwheel' && x.item === e.id);
      const text = `line ${lid}: handwheel of ${e.id} is ${Math.round(e.handwheel_mm)} mm above the floor, outside ${HANDWHEEL_MM[0]} to ${HANDWHEEL_MM[1]} mm${declared ? ' (the router reported it: its ports leave no run at a handwheel height)' : ''}`;
      out.push(declared ? warn('handwheel', lid, text) : fail('handwheel', lid, text));
    }
    // pipe supports: the longest unsupported length of the line against the table span
    const total = ln.length_mm ?? ln.total_mm;
    if (total != null && ln.span_mm) {
      const marks = [0, ...(ln.supports ?? []).map((s) => s.s).sort((x, y) => x - y), total];
      let worst = 0, at = 0;
      for (let i = 0; i + 1 < marks.length; i++) if (marks[i + 1] - marks[i] > worst) { worst = marks[i + 1] - marks[i]; at = marks[i]; }
      if (worst > ln.span_mm + 1) {
        const declared = (ln.findings ?? []).some((x) => x.rule === 'span');
        const text = `line ${lid}: ${Math.round(worst)} mm of pipe from ${Math.round(at)} mm along the line has no support, the table span is ${Math.round(ln.span_mm)} mm${declared ? ' (the router reported it: no clear place for a support)' : ''}`;
        out.push(declared ? warn('span', lid, text) : fail('span', lid, text));
      }
    }
  }
  // maintenance clearance between equipment footprints
  const need = a.lab ? BENCH_CLEARANCE_MM : CLEARANCE_MM;
  const eq = a.parts.filter((p) => p.role === 'equipment');
  for (let i = 0; i < eq.length; i++) {
    for (let j = i + 1; j < eq.length; j++) {
      const [p, q] = [eq[i].box, eq[j].box];
      const dx = Math.max(p[0] - q[3], q[0] - p[3], 0), dy = Math.max(p[1] - q[4], q[1] - p[4], 0);
      const gap = Math.hypot(dx, dy);
      if ((a.joins?.[eq[i].id] ?? []).includes(eq[j].id) || (a.joins?.[eq[j].id] ?? []).includes(eq[i].id)) continue; // a motor on its machine's shaft
      if (gap < need - 1) out.push(fail('clearance', `${eq[i].tag ?? eq[i].id}`, `${eq[i].tag ?? eq[i].id} and ${eq[j].tag ?? eq[j].id} stand ${Math.round(gap)} mm apart, ${need} mm needed for maintenance`));
    }
  }
  return out;
}
