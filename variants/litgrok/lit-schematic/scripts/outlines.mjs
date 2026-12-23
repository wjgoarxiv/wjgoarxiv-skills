#!/usr/bin/env node
// Draws the real shape of each part on a finished P&ID in place of its symbol: flat projections in black line work.
//
//   node outlines.mjs drawing.svg --parts <dir> --out outlined.svg [--scale 0.2]
//   node outlines.mjs drawing.svg --parts <dir> --sizes      the box and port places each equipment outline wants
//
// <dir> holds outlines.json (schema lit.part-outlines.v1), which 3d-plant writes from its CAD model (its scripts/outlines.mjs).
// Each part gives mm [w, h] (its size in the real world), silhouette (closed rings), outer and inner (polylines: the edges on the
// silhouette and the ones inside it), all in real mm from the top left with y down, role (equipment, inline, instrument), kind (the
// symbol's data-sym), ports {name: [x, y]} as fractions of mm and, for a valve or instrument, `axis`, its point on the line.
//
// A tagged symbol takes the outline filed under its tag. An untagged one takes the next untagged outline of its kind, in order.
// Lines, tags, numbers, signals and every data-* attribute stay, so qa.mjs and any reader of the drawing see the same P&ID.
// A symbol with no outline stays a symbol and is named in the output. Exit: 0 done, 1 something has no clear place, 2 usage.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { boxesOverlap, contains, dist, grow, insideLength, segmentsOf, simplify } from "./lib/geom.mjs";
import { collect, parseTransform, pathPolylines } from "./lib/qa-core.mjs";
import { attrs, n, pathOf, textBox } from "./lib/svg.mjs";

export const SCHEMA = "lit.part-outlines.v1";
const INK = "#000000";
const PAPER = "#ffffff";
const EDGE = 0.35;         // sheet mm: the line round a part
const DETAIL = 0.18;       // and the lines inside it
const SHORTEST = 0.4;      // an inner line shorter than this on the sheet is a speck
const APART = 0.3;         // and one that runs this close to another only thickens it
const VALVE_LENGTH = 20;   // sheet mm the usual valve is long
const VALVE_HEIGHT = 24;   // and at most this tall
const SMALLEST = 13;       // a small part (a gauge, a relief valve) is shown at least this long or tall
const HOSE = { width: 1.8 + EDGE, bend: 7 };   // two lines 1.8 mm apart
const SHAPES = new Set(["path", "line", "polyline", "polygon", "circle", "rect", "ellipse"]);
const PAIRS = [["a", "b"], ["inlet", "outlet"]];

// ------------------------------------------------------------------ tree

const escAttr = (s) => String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const node = (name, pairs, children = [], text = "") => ({ name, attrs: Object.fromEntries(Object.entries(pairs).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, typeof v === "number" ? n(v) : String(v)])), children, text });
const write = (el) => {
  const body = escAttr(el.text ?? "") + el.children.map(write).join("");
  return body ? `<${el.name}${attrs(el.attrs)}>${body}</${el.name}>` : `<${el.name}${attrs(el.attrs)}/>`;
};
const walk = (el, visit, parent = null) => { visit(el, parent); for (const c of [...el.children]) walk(c, visit, el); };
const strip = (el, drop) => { el.children = el.children.filter((c) => !drop(c)); for (const c of el.children) strip(c, drop); };
const isSymbolArt = (c) => SHAPES.has(c.name) || (c.name === "text" && c.attrs["data-label"] === "symbol");

function readPorts(text) {
  const out = {};
  for (const p of String(text ?? "").split(";").filter(Boolean)) {
    const cut = p.lastIndexOf(":");
    const [x, y, dx, dy] = p.slice(cut + 1).split(",").map(Number);
    out[p.slice(0, cut)] = { at: [x, y], dir: [dx, dy] };
  }
  return out;
}

// ------------------------------------------------------------------ outlines

export function readParts(dir) {
  const file = join(dir, "outlines.json");
  const data = JSON.parse(readFileSync(file, "utf8"));
  if (data.schema !== SCHEMA) throw new Error(`${file}: schema must be ${SCHEMA}`);
  return new Map(Object.entries(data.parts).map(([id, p]) => [id, { id, ...p }]));
}

const inRings = ([x, y], rings) => {
  let inside = false;
  for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[ax, ay], [bx, by]] = [ring[i], ring[j]];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
};

// Where an outline stands: its point `anchor` (fractions) on the sheet point `at`, w x h mm, turned and mirrored.
function place(part, { at, anchor, w, h, turn = 0, mirror = false }) {
  const r = (turn * Math.PI) / 180;
  const [cos, sin, m] = [Math.round(Math.cos(r)), Math.round(Math.sin(r)), mirror ? -1 : 1];
  const toSheet = ([u, v]) => {
    const [x, y] = [(u - anchor[0]) * w * m, (v - anchor[1]) * h];
    return [at[0] + x * cos - y * sin, at[1] + x * sin + y * cos];
  };
  const covers = ([x, y]) => {
    const [dx, dy] = [x - at[0], y - at[1]];
    const u = ((dx * cos + dy * sin) * m) / w + anchor[0];
    const v = (-dx * sin + dy * cos) / h + anchor[1];
    return inRings([u * part.mm[0], v * part.mm[1]], part.silhouette);
  };
  const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(toSheet);
  const [xs, ys] = [corners.map((c) => c[0]), corners.map((c) => c[1])];
  return { part, toSheet, covers, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
}

// The inner lines a reader can tell apart at this size, longest first: no specks, none lying along a line already drawn.
function readable(inner, outer, unit) {
  const gap = APART * unit;
  const cells = new Map();
  const cell = ([x, y]) => [Math.floor(x / gap), Math.floor(y / gap)];
  const samples = (line) => segmentsOf(line).flatMap(([a, b]) => {
    const steps = Math.max(1, Math.ceil(dist(a, b) / (gap / 2)));
    return Array.from({ length: steps }, (_, i) => [a[0] + ((b[0] - a[0]) * (i + 0.5)) / steps, a[1] + ((b[1] - a[1]) * (i + 0.5)) / steps]);
  });
  const draw = (points) => { for (const p of points) { const k = cell(p).join(); cells.set(k, [...(cells.get(k) ?? []), p]); } };
  const taken = (p) => {
    const [i, j] = cell(p);
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) if ((cells.get(`${a},${b}`) ?? []).some((q) => dist(p, q) < gap)) return true;
    return false;
  };
  for (const line of outer) draw(samples(line));
  const length = (line) => segmentsOf(line).reduce((t, [a, b]) => t + dist(a, b), 0);
  return inner.map((line) => ({ line, long: length(line) })).filter(({ long }) => long >= SHORTEST * unit).sort((a, b) => b.long - a.long).filter(({ line }) => {
    const points = samples(line);
    if (points.filter(taken).length > 0.7 * points.length) return false;
    draw(points);
    return true;
  }).map(({ line }) => line);
}

// A placed part as line work. `unit` is the length of one sheet mm where it is drawn (a legend glyph sits in a scaled group); `edge`
// is the weight of the line round it.
function lineWork(spot, unit = 1, edge = EDGE) {
  const [w, h] = spot.part.mm;
  const onSheet = (lines) => lines.map((line) => line.map(([x, y]) => spot.toSheet([x / w, y / h])));
  const outer = onSheet(spot.part.outer);
  const inner = readable(onSheet(spot.part.inner), outer, unit);
  const paths = (lines, closed) => lines.map((line) => pathOf(line, closed)).join("");
  return [
    node("path", { fill: PAPER, "fill-rule": "evenodd", d: paths(onSheet(spot.part.silhouette), true) }),
    ...(inner.length ? [node("path", { stroke: INK, "stroke-width": DETAIL * unit, d: paths(inner) })] : []),
    node("path", { stroke: INK, "stroke-width": edge * unit, d: paths(outer) }),
  ];
}
const PEN = { fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" };
const drawn = (spot) => node("g", { "data-outline-of": spot.part.id, ...PEN }, lineWork(spot));

// The first solid point of an outline met from `from` along `dir`, or null.
function firstSolid(spot, from, dir, reach) {
  for (let s = 0; s <= reach; s += 0.1) {
    const p = [from[0] + dir[0] * s, from[1] + dir[1] * s];
    if (spot.covers(p)) return [p[0] + dir[0] * 0.3, p[1] + dir[1] * 0.3];
  }
  return null;
}

const crosses = ([a, b], box) => insideLength(a, b, box) > 0.05;

// ------------------------------------------------------------------ the drawing

export function outlineDrawing(svg, parts, { scale = null } = {}) {
  const view = collect(svg);
  const { root } = view;
  const warnings = [];
  const under = node("g", { "data-outline-leads": "1", fill: "none", stroke: INK });
  const over = node("g", { "data-outlines": "1" });

  // Which outline belongs to which symbol.
  const tags = new Set(view.symbols.map((s) => s.tag).filter(Boolean));
  const spare = new Map();
  for (const p of [...parts.values()].filter((p) => !tags.has(p.id)).sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }))) spare.set(p.kind, [...(spare.get(p.kind) ?? []), p]);
  const symbols = view.symbols.filter((s) => s.boxes.length).map((s) => ({ ...s, ports: readPorts(s.node.attrs["data-ports"]), part: s.tag ? parts.get(s.tag) : spare.get(s.kind)?.shift() }));
  const without = symbols.filter((s) => !s.part);

  // What an outline or label has to stay clear of.
  const placed = [];
  const lineEnds = new Map();
  for (const l of view.lines) lineEnds.set(l.id, [...(lineEnds.get(l.id) ?? []), l]);
  const pipeSegments = view.lines.flatMap((l) => segmentsOf(l.points).map((s) => ({ s, l })));
  const movable = new Set(["valve-tag", "line-number", "equipment-tag", "set", "fail"]);
  const labels = view.texts.filter((t) => !t.legendGlyph);
  const fixedText = labels.filter((t) => !movable.has(t.label) && t.label !== "symbol").map((t) => t.box);
  const touches = (l, ports) => [l.points[0], l.points.at(-1)].some((e) => Object.values(ports).some((p) => dist(p.at, e) < 0.6));
  const clear = (spot, own, ownLines) => {
    const box = grow(spot.box, 0.3);
    if (!contains(canvasBox, spot.box)) return false;
    if (placed.some((q) => boxesOverlap(box, q.box))) return false;
    if (symbols.some((s) => s !== own && !s.done && s.boxes.some((b) => boxesOverlap(box, b)))) return false;
    if (fixedText.some((b) => boxesOverlap(box, b))) return false;
    return !pipeSegments.some(({ s, l }) => !ownLines(l) && crosses(s, box));
  };
  const viewBox = root.attrs.viewBox.split(/[\s,]+/u).map(Number);
  const canvasBox = [viewBox[0], viewBox[1], viewBox[0] + viewBox[2], viewBox[1] + viewBox[3]];

  const settle = (sym, spot) => {
    sym.done = true;
    sym.spot = spot;
    placed.push(spot);
    strip(sym.node, isSymbolArt);
    over.children.push(drawn(spot));
  };
  // A line carries on from the symbol's edge to the part itself, in the line's own weight and dash.
  const lead = (points, line) => under.children.push(node("path", { d: pathOf(points), "stroke-width": line?.node.attrs["stroke-width"] ?? "0.35", "stroke-dasharray": line?.node.attrs["stroke-dasharray"], "data-lead": "1" }));
  const lineAt = (p) => view.lines.find((l) => dist(l.points[0], p) < 0.6 || dist(l.points.at(-1), p) < 0.6);
  const reach = new Map();   // hose end -> the way on to the outline's port

  // 1. Equipment fills its box; its lines run on to the ports in the outline.
  for (const sym of symbols.filter((s) => s.part?.role === "equipment")) {
    const box = sym.boxes[0];
    const [w0, h0] = [box[2] - box[0], box[3] - box[1]];
    const k = Math.min(w0 / sym.part.mm[0], h0 / sym.part.mm[1]);
    const spot = place(sym.part, { at: [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2], anchor: [0.5, 0.5], w: sym.part.mm[0] * k, h: sym.part.mm[1] * k });
    settle(sym, spot);
    for (const [name, port] of Object.entries(sym.ports)) {
      const line = lineAt(port.at);
      if (!line) continue;
      const shown = sym.part.ports[name];
      if (shown) {
        const q = spot.toSheet(shown);
        const corner = port.dir[0] ? [q[0], port.at[1]] : [port.at[0], q[1]];
        const off = port.dir[0] ? Math.abs(q[1] - port.at[1]) : Math.abs(q[0] - port.at[0]);
        const way = off < 0.3 ? [port.at, corner] : [port.at, corner, q];
        if (line.node.attrs["data-hose"]) reach.set(`${line.id}@${port.at.map(n)}`, way);
        else lead(way, line);
        if (off > 1.5) warnings.push(`${sym.part.id}.${name}: the line meets the box ${n(off)} mm away from the port in the outline; set the box and ports from --sizes`);
      } else {
        const inward = [-port.dir[0], -port.dir[1]];
        const hit = firstSolid(spot, port.at, inward, Math.max(w0, h0));
        if (hit) lead([port.at, hit], line);
        else warnings.push(`${sym.part.id}.${name}: its line does not meet the outline; move the port along the box`);
      }
    }
  }

  // 2. Valves and other inline items at one scale for the sheet, smaller only where the line leaves no room.
  const inline = symbols.filter((s) => s.part?.role === "inline");
  const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  const common = scale ?? (inline.length ? Math.min(VALVE_LENGTH / median(inline.map((s) => s.part.mm[0])), VALVE_HEIGHT / median(inline.map((s) => s.part.mm[1]))) : 0.2);
  const shrunk = [];
  const enlarged = [];
  const scaleFor = (p) => {
    const k = Math.max(common, SMALLEST / Math.max(...p.mm));
    if (k > common * 1.01) enlarged.push(`${p.id} ${(k / common).toFixed(1)}x`);
    return k;
  };
  const noted = (p, k, wanted) => { if (k < wanted * 0.99) shrunk.push(`${p.id} ${Math.round((100 * k) / wanted)}%`); };
  for (const sym of inline) {
    const { part, ports } = sym;
    const pair = PAIRS.find(([a, b]) => ports[a] && ports[b]);
    if (!pair) { warnings.push(`${part.id}: its symbol has no pair of line ports; left as a symbol`); continue; }
    const [a, b] = pair.map((k) => ports[k]);
    const straight = a.dir[0] === -b.dir[0] && a.dir[1] === -b.dir[1];
    const length = dist(a.at, b.at);
    const side = Object.entries(ports).find(([k]) => !pair.includes(k))?.[1];
    const pose = (k) => {
      const [w, h] = part.mm.map((v) => v * k);
      if (straight) {
        const at = [(a.at[0] + b.at[0]) / 2, (a.at[1] + b.at[1]) / 2];
        const turns = Math.abs(a.dir[0]) > 0.5 ? [0] : side ? [side.dir[0] > 0 ? 90 : -90] : [90, -90];
        return turns.map((turn) => place(part, { at, anchor: part.axis, w, h, turn }));
      }
      // The line turns here: the outline's inlet stands over the symbol's inlet and its outlet level with the symbol's outlet.
      const pin = part.ports[pair[0]] ?? [0, part.axis[1]];
      const pout = part.ports[pair[1]] ?? [1, part.axis[1]];
      const [flowX, flowY] = a.dir[1] ? [a.at[0], b.at[1]] : [b.at[0], a.at[1]];
      const [px, py] = a.dir[1] ? [pin[0], pout[1]] : [pout[0], pin[1]];
      const heading = (b.dir[0] || -a.dir[0]) < 0;
      return [place(part, { at: [flowX, flowY], anchor: [px, py], w, h, mirror: heading !== pout[0] < pin[0] })];
    };
    const wanted = scaleFor(part);
    const smallest = Math.min(wanted, Math.max(length, 6) / part.mm[0]);
    const own = (l) => touches(l, ports);
    let spot = null;
    let k = wanted;
    for (; !spot; k *= 0.94) {
      if (k < smallest) k = smallest;
      spot = pose(k).find((s) => clear(s, sym, own)) ?? null;
      if (!spot && k === smallest) { spot = pose(k)[0]; warnings.push(`${part.id}: no clear room for its outline even at symbol size; move its neighbours`); break; }
      if (spot) break;
    }
    noted(part, k, wanted);
    settle(sym, spot);
    const lineA = lineAt(a.at);
    if (straight) lead([a.at, b.at], lineA);
    else {
      const [pa, pb] = [spot.toSheet(part.ports[pair[0]] ?? [0, part.axis[1]]), spot.toSheet(part.ports[pair[1]] ?? [1, part.axis[1]])];
      lead([a.at, a.dir[1] ? [a.at[0], pa[1]] : [pa[0], a.at[1]]], lineA);
      lead([b.at, b.dir[0] ? [pb[0], b.at[1]] : [b.at[0], pb[1]]], lineAt(b.at));
    }
    for (const [name, port] of Object.entries(ports)) {
      if (pair.includes(name) || spot.covers(port.at)) continue;
      const hit = lineAt(port.at) && firstSolid(spot, port.at, [-port.dir[0], -port.dir[1]], 40);
      if (hit) lead([port.at, hit], lineAt(port.at));
    }
  }

  // 3. A field instrument keeps its bubble; its outline stands on the tap end of its process connection.
  for (const sym of symbols.filter((s) => s.part?.role === "instrument")) {
    const { part, ports } = sym;
    const line = view.lines.find((l) => l.kind === "connection" && touches(l, ports));
    if (!line) { warnings.push(`${part.id}: no process connection to stand its outline on; it stays a bubble`); continue; }
    const atStart = Object.values(ports).some((p) => dist(p.at, line.points[0]) < 0.6);
    const way = atStart ? [...line.points].reverse() : line.points;
    const [tap, next] = way;
    const room = dist(tap, next);
    const up = next[1] < tap[1] - 0.5;
    const own = (l) => l === line || (!up && touches(l, ports)) || dist(l.points[0], tap) < 0.6 || dist(l.points.at(-1), tap) < 0.6 || segmentsOf(l.points).some(([p, q]) => insideLength(p, q, grow([...tap, ...tap], 0.3)) > 0.1);
    let spot = null;
    const wanted = scaleFor(part);
    let k = wanted;
    for (; !spot && part.mm[1] * k >= 6; k *= 0.94) {
      const [w, h] = part.mm.map((v) => v * k);
      if (up) for (let raise = 0; !spot && raise + h <= room - 0.8; raise += 1) {
        const s = place(part, { at: [tap[0], tap[1] - raise], anchor: part.axis, w, h });
        if (clear(s, sym, own)) spot = s;
      } else {
        const s = place(part, { at: [(tap[0] + next[0]) / 2, (tap[1] + next[1]) / 2], anchor: [0.5, 0.5], w, h });
        if (clear(s, sym, own)) spot = s;
      }
      if (spot) break;
    }
    if (!spot) { warnings.push(`${part.id}: no clear room on its connection for an outline; it stays a bubble`); continue; }
    noted(part, k, wanted);
    placed.push(spot);
    sym.spot = spot;
    over.children.push(drawn(spot));
  }

  // 4. Hoses: a double line in place of the line, bent where the line turns, clamped at both ends.
  const hoses = [...lineEnds.values()].filter((ls) => ls[0].node.attrs["data-hose"]);
  for (const pieces of hoses) for (const piece of pieces) {
    const d = piece.node.attrs.d.replace(/A[^LMA]*?(-?[\d.]+)[ ,](-?[\d.]+)(?=[A-Z]|$)/gu, "L$1 $2");
    let pts = pathPolylines(d)[0].points;
    const first = reach.get(`${piece.id}@${pts[0].map(n)}`);
    const last = reach.get(`${piece.id}@${pts.at(-1).map(n)}`);
    pts = simplify([...(first ? [...first].reverse() : []), ...pts, ...(last ?? [])]);
    let path = `M${pts[0].map(n).join(" ")}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const [u, v, z] = [pts[i - 1], pts[i], pts[i + 1]];
      const [la, lb] = [dist(u, v), dist(v, z)];
      const r = Math.min(HOSE.bend, la / 2.05, lb / 2.05);
      const along = (t, len) => [v[0] + ((t[0] - v[0]) / len) * r, v[1] + ((t[1] - v[1]) / len) * r].map(n).join(" ");
      path += `L${along(u, la)}Q${v.map(n).join(" ")} ${along(z, lb)}`;
    }
    path += `L${pts.at(-1).map(n).join(" ")}`;
    piece.node.attrs["stroke-opacity"] = "0";
    const tube = node("g", { "data-hose-of": piece.id, fill: "none", "stroke-linejoin": "round" });
    for (const [stroke, width] of [[INK, HOSE.width], [PAPER, HOSE.width - 2 * EDGE]]) tube.children.push(node("path", { d: path, stroke, "stroke-width": width }));
    for (const [p, q] of [[pts[0], pts[1]], [pts.at(-1), pts.at(-2)]]) {
      const len = dist(p, q);
      const at = [p[0] + ((q[0] - p[0]) / len) * 1.8, p[1] + ((q[1] - p[1]) / len) * 1.8];
      const across = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]);
      const [w, h] = across ? [1.4, HOSE.width + 0.6] : [HOSE.width + 0.6, 1.4];
      tube.children.push(node("rect", { x: at[0] - w / 2, y: at[1] - h / 2, width: w, height: h, fill: PAPER, stroke: INK, "stroke-width": EDGE }));
    }
    over.children.push(tube);
  }
  const hoseIds = new Set(hoses.map((ls) => ls[0].id));

  // 5. Flow arrows under an outline move along their line to open pipe; on a hose they lie on top.
  const parents = new Map();
  walk(root, (el, parent) => parents.set(el, parent));
  const arrowNodes = [];
  walk(root, (el) => { if (el.attrs["data-arrow"]) arrowNodes.push(el); });
  for (const el of arrowNodes) {
    const id = el.attrs["data-arrow"];
    const pts = pathPolylines(el.attrs.d)[0].points.slice(0, 3);
    const mid = [0, 1].map((i) => pts.reduce((t, p) => t + p[i], 0) / 3);
    const free = (p, by) => ![...placed.map((q) => q.box), ...symbols.flatMap((s) => s.boxes)].some((b) => boxesOverlap([...p, ...p], grow(b, by)));
    if (!free(mid, 1.4)) {
      const runs = (lineEnds.get(id) ?? []).flatMap((l) => segmentsOf(l.points)).sort((p, q) => dist(...q) - dist(...p));
      let moved = false;
      for (const [p, q] of runs) for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) {
        const len = dist(p, q);
        const at = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
        if (moved || len < 5 || !free(at, 1.6)) continue;
        const [dx, dy] = [(q[0] - p[0]) / len, (q[1] - p[1]) / len];
        el.attrs.d = pathOf([[at[0] + dx * 1.3, at[1] + dy * 1.3], [at[0] - dx * 1.3 - dy * 0.95, at[1] - dy * 1.3 + dx * 0.95], [at[0] - dx * 1.3 + dy * 0.95, at[1] - dy * 1.3 - dx * 0.95]], true);
        moved = true;
      }
      if (!moved) { warnings.push(`${id}: its flow arrow lies under an outline and the line has no open run for it`); continue; }
    }
    if (hoseIds.has(id)) {
      parents.get(el).children = parents.get(el).children.filter((c) => c !== el);
      over.children.push(el);
    }
  }

  // 6. Labels an outline or hose now covers move to the nearest clear place beside their owner.
  const hoseBoxes = hoses.flatMap((ls) => ls.flatMap((l) => segmentsOf(l.points).map(([p, q]) => grow([Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])], HOSE.width / 2))));
  const covered = (box) => placed.some((q) => boxesOverlap(box, q.box)) || hoseBoxes.some((b) => boxesOverlap(box, b, 0.05));
  const fits = (box, self) => contains(canvasBox, box) && !covered(grow(box, 0.3)) && !symbols.some((s) => s.boxes.some((b) => boxesOverlap(grow(box, 0.3), b)))
    && !labels.some((t) => t !== self && boxesOverlap(grow(box, 0.4), t.box)) && !pipeSegments.some(({ s }) => crosses(s, grow(box, 0.3)));
  const boxAt = (c, text, size) => {
    const b = textBox(c.x, c.y, text, size, c.anchor);
    return c.rotate ? [c.x + (b[1] - c.y), c.y - (b[2] - c.x), c.x + (b[3] - c.y), c.y - (b[0] - c.x)] : b;
  };
  // A set pressure or fail position belongs beside its valve, so it always follows the outline.
  const ownerOf = (t) => symbols.find((s) => s.id === t.node.attrs["data-for-sym"] || s.node === t.symbol);
  for (const t of labels.filter((t) => movable.has(t.label) && (covered(t.box) || ((t.label === "set" || t.label === "fail") && ownerOf(t)?.done)))) {
    const owner = ownerOf(t);
    const candidates = [];
    if (t.label === "line-number") {
      const gap = hoseIds.has(t.node.attrs["data-for-line"]) ? HOSE.width / 2 : 0;
      for (const [p, q] of (lineEnds.get(t.node.attrs["data-for-line"]) ?? []).flatMap((l) => segmentsOf(l.points)).sort((u, v) => dist(...v) - dist(...u))) {
        const level = Math.abs(p[1] - q[1]) < 0.01;
        for (const f of [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8, 0.1, 0.9]) {
          const [x, y] = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
          if (level) candidates.push({ x, y: y - 1.3 - gap, anchor: "middle" }, { x, y: y + t.size + 0.9 + gap, anchor: "middle" });
          else candidates.push({ x: x - 1.3 - gap, y, anchor: "middle", rotate: -90 }, { x: x + t.size + 0.9 + gap, y, anchor: "middle", rotate: -90 });
        }
      }
    } else if (owner) {
      const [x0, y0, x1, y1] = owner.spot?.box ?? owner.boxes[0];
      const cx = (x0 + x1) / 2;
      if (t.label === "set" || t.label === "fail") for (const f of [0.35, 0.2, 0.5]) candidates.push({ x: x1 + 1.2, y: y0 + (y1 - y0) * f, anchor: "start" }, { x: x0 - 1.2, y: y0 + (y1 - y0) * f, anchor: "end" });
      for (const step of [0, t.size + 0.9, 2 * (t.size + 0.9)]) {
        candidates.push({ x: cx, y: y1 + t.size + 0.7 + step, anchor: "middle" }, { x: cx, y: y0 - 1 - step, anchor: "middle" });
        for (const f of [0.25, 0.5, 0.75, 0.95]) candidates.push({ x: x1 + 1.2 + step, y: y0 + (y1 - y0) * f, anchor: "start" }, { x: x0 - 1.2 - step, y: y0 + (y1 - y0) * f, anchor: "end" });
      }
    }
    const found = candidates.find((c) => fits(boxAt(c, t.content, t.size), t));
    if (!found) { warnings.push(`"${t.content}" lies under an outline and has no clear place near it; move a neighbour`); continue; }
    Object.assign(t.node.attrs, { x: n(found.x), y: n(found.y), "text-anchor": found.anchor });
    if (found.rotate) t.node.attrs.transform = `rotate(${found.rotate} ${n(found.x)} ${n(found.y)})`;
    else delete t.node.attrs.transform;
    t.box = boxAt(found, t.content, t.size);
  }

  // 7. The legend shows the same outlines, in thin lines at its small size. A packaged unit can be any machine: its row keeps the box.
  walk(root, (el) => {
    const kind = el.attrs["data-legend-glyph"];
    const spot = kind && kind !== "package.unit" && symbols.find((s) => s.kind === kind && s.done)?.spot;
    if (spot) {
      const b = artBox(el);
      if (!b) return;
      strip(el, isSymbolArt);
      let shown = 1;   // the glyph may sit in a group scaled down to its cell
      for (let up = el; up; up = parents.get(up)) if (up.attrs.transform) { const t = parseTransform(up.attrs.transform); shown *= Math.sqrt(Math.abs(t[0] * t[3] - t[1] * t[2])); }
      const k = Math.min(10 / spot.part.mm[0], Math.max(6.2, (b[3] - b[1]) * shown) / spot.part.mm[1]) / shown;
      const small = place(spot.part, { at: [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], anchor: [0.5, 0.5], w: spot.part.mm[0] * k, h: spot.part.mm[1] * k });
      el.children.push(node("g", PEN, lineWork(small, 1 / shown, DETAIL)));
    }
    const line = el.attrs["data-legend-line"];
    if (line && hoses.length && view.lines.filter((l) => l.kind === line).every((l) => hoseIds.has(l.id))) {
      Object.assign(el.attrs, { stroke: INK, "stroke-width": n(HOSE.width) });
      const { "data-legend-line": _, ...same } = el.attrs;
      const row = parents.get(el).children;
      row.splice(row.indexOf(el) + 1, 0, node(el.name, { ...same, stroke: PAPER, "stroke-width": HOSE.width - 2 * EDGE }));
      const text = parents.get(el)?.children.find((c) => c.attrs["data-label"] === "legend") ?? parents.get(parents.get(el))?.children.find((c) => c.attrs["data-label"] === "legend");
      if (text) text.text += ", hose";
    }
  });

  const canvas = parents.get(view.symbols[0].node);
  canvas.children.unshift(under);
  root.children.push(over);
  const left = [...parts.keys()].filter((id) => !symbols.some((s) => s.part?.id === id));
  return { svg: `<?xml version="1.0" encoding="UTF-8"?>\n${write(root)}\n`, placed: placed.length, scale: common, shrunk, enlarged, without, left, warnings };
}

// The box of the shapes in a legend glyph.
function artBox(el) {
  const pts = [];
  const visit = (c, chain) => {
    const m = c.attrs.transform ? [...chain, parseTransform(c.attrs.transform)] : chain;
    const at = (x, y) => m.reduceRight(([px, py], t) => [t[0] * px + t[2] * py + t[4], t[1] * px + t[3] * py + t[5]], [x, y]);
    const v = (k) => Number(c.attrs[k] ?? 0);
    if (c.name === "path") for (const p of pathPolylines(c.attrs.d)) pts.push(...p.points.map(([x, y]) => at(x, y)));
    if (c.name === "circle") pts.push(at(v("cx") - v("r"), v("cy") - v("r")), at(v("cx") + v("r"), v("cy") + v("r")));
    if (c.name === "rect") pts.push(at(v("x"), v("y")), at(v("x") + v("width"), v("y") + v("height")));
    for (const k of c.children) visit(k, m);
  };
  for (const c of el.children) visit(c, []);
  return pts.length ? [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))] : null;
}

// The S.unit box and ports each equipment outline wants, keeping the area its symbol has now. A port with no pipe in the model (a
// signal) keeps its place.
export function sizes(svg, parts) {
  const out = [];
  for (const s of collect(svg).symbols.filter((s) => s.tag && parts.get(s.tag)?.role === "equipment")) {
    const p = parts.get(s.tag);
    const b = s.boxes[0];
    const k = Math.sqrt(((b[2] - b[0]) * (b[3] - b[1])) / (p.mm[0] * p.mm[1]));
    const ports = Object.entries(readPorts(s.node.attrs["data-ports"])).map(([name, q]) => {
      const side = q.dir[0] ? (q.dir[0] > 0 ? "right" : "left") : q.dir[1] > 0 ? "bottom" : "top";
      const f = p.ports[name];
      return `${/^\w+$/u.test(name) ? name : JSON.stringify(name)}: ["${side}", ${(f ? (q.dir[0] ? f[1] : f[0]) : q.dir[0] ? (q.at[1] - b[1]) / (b[3] - b[1]) : (q.at[0] - b[0]) / (b[2] - b[0])).toFixed(3)}]`;
    });
    out.push(`${s.tag}  kind: "${s.kind}", w: ${n(p.mm[0] * k)}, h: ${n(p.mm[1] * k)}, ports: { ${ports.join(", ")} }`);
  }
  return out;
}

function main(argv) {
  const opt = (k) => { const i = argv.indexOf(k); return i < 0 ? null : argv[i + 1]; };
  const file = argv.find((a, i) => !a.startsWith("--") && !["--parts", "--out", "--scale"].includes(argv[i - 1]));
  if (!file || !opt("--parts") || (!opt("--out") && !argv.includes("--sizes"))) {
    console.error("usage: outlines.mjs drawing.svg --parts <dir> (--out outlined.svg [--scale <sheet mm per real mm>] | --sizes)");
    return 2;
  }
  let svg;
  let parts;
  try { svg = readFileSync(file, "utf8"); parts = readParts(opt("--parts")); } catch (e) { console.error(`outlines.mjs: ${e.message}`); return 2; }
  if (argv.includes("--sizes")) { console.log(sizes(svg, parts).join("\n")); return 0; }
  const r = outlineDrawing(svg, parts, { scale: opt("--scale") ? Number(opt("--scale")) : null });
  writeFileSync(opt("--out"), r.svg);
  console.log(`outlines: ${r.placed} of ${parts.size} placed · valves at ${r.scale.toFixed(3)} mm on the sheet per real mm${r.shrunk.length ? ` · smaller for room: ${r.shrunk.join(", ")}` : ""}${r.enlarged.length ? ` · larger to be seen: ${r.enlarged.join(", ")}` : ""}`);
  if (r.without.length) console.log(`symbols kept: ${r.without.map((s) => s.tag ?? s.kind).join(", ")}`);
  if (r.left.length) r.warnings.push(`outlines with no symbol: ${r.left.join(", ")}`);
  for (const w of r.warnings) console.log(`WARN ${w}`);
  console.log(opt("--out"));
  return r.warnings.length ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(process.argv.slice(2));
