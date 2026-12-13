// outline.mjs: turn a text run into SVG path data from font files, with no dependency.
//
// Reads TrueType (glyf) and OpenType-CFF (Type 2 charstrings) files, maps characters through cmap and
// lays glyphs out by their advance widths (no GPOS kerning; the tracking argument tightens or opens the run).
// Coordinates come back in em units, so one run can mix fonts and be scaled once at the end.
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";

const MAX_FONT_BYTES = 64 * 1024 * 1024;

export function readFontFile(path) {
  const info = lstatSync(path);
  if (!info.isFile() || info.isSymbolicLink() || info.size > MAX_FONT_BYTES) throw new Error(`FONT_INPUT_BLOCKED ${path}`);
  const bytes = readFileSync(path);
  return { bytes, sha256: createHash("sha256").update(bytes).digest("hex") };
}

function tables(view) {
  const tag = view.getUint32(0);
  if (tag !== 0x00010000 && tag !== 0x74727565 && tag !== 0x4f54544f) throw new Error("FONT_FORMAT_UNSUPPORTED");
  const out = {};
  for (let i = 0, n = view.getUint16(4); i < n; i += 1) {
    const at = 12 + i * 16;
    const name = String.fromCharCode(view.getUint8(at), view.getUint8(at + 1), view.getUint8(at + 2), view.getUint8(at + 3));
    out[name] = { offset: view.getUint32(at + 8), length: view.getUint32(at + 12) };
  }
  return out;
}

function readCmap(view, table) {
  const base = table.offset;
  const records = [];
  for (let i = 0, n = view.getUint16(base + 2); i < n; i += 1) {
    const at = base + 4 + i * 8;
    records.push({ platform: view.getUint16(at), encoding: view.getUint16(at + 2), offset: base + view.getUint32(at + 4) });
  }
  const pick = records.find((r) => r.platform === 3 && r.encoding === 10) ?? records.find((r) => r.platform === 0 && r.encoding === 4)
    ?? records.find((r) => r.platform === 3 && r.encoding === 1) ?? records.find((r) => r.platform === 0);
  if (!pick) throw new Error("FONT_FORMAT_UNSUPPORTED cmap");
  const format = view.getUint16(pick.offset);
  if (format === 12) {
    const groups = view.getUint32(pick.offset + 12);
    return (cp) => {
      for (let g = 0; g < groups; g += 1) {
        const at = pick.offset + 16 + g * 12;
        const start = view.getUint32(at);
        const end = view.getUint32(at + 4);
        if (cp >= start && cp <= end) return view.getUint32(at + 8) + (cp - start);
      }
      return 0;
    };
  }
  if (format === 4) {
    const segs = view.getUint16(pick.offset + 6) / 2;
    const ends = pick.offset + 14;
    const starts = ends + segs * 2 + 2;
    const deltas = starts + segs * 2;
    const ranges = deltas + segs * 2;
    return (cp) => {
      if (cp > 0xffff) return 0;
      for (let s = 0; s < segs; s += 1) {
        if (cp > view.getUint16(ends + s * 2)) continue;
        const start = view.getUint16(starts + s * 2);
        if (cp < start) return 0;
        const delta = view.getUint16(deltas + s * 2);
        const rangeAt = ranges + s * 2;
        const range = view.getUint16(rangeAt);
        if (range === 0) return (cp + delta) & 0xffff;
        const gid = view.getUint16(rangeAt + range + (cp - start) * 2);
        return gid === 0 ? 0 : (gid + delta) & 0xffff;
      }
      return 0;
    };
  }
  throw new Error(`FONT_FORMAT_UNSUPPORTED cmap format ${format}`);
}

// ---- TrueType outlines --------------------------------------------------------------------------------

function glyfContours(view, t, long, gid, depth = 0) {
  if (depth > 6) throw new Error("FONT_FORMAT_UNSUPPORTED composite depth");
  const from = long ? view.getUint32(t.loca.offset + gid * 4) : view.getUint16(t.loca.offset + gid * 2) * 2;
  const to = long ? view.getUint32(t.loca.offset + gid * 4 + 4) : view.getUint16(t.loca.offset + gid * 2 + 2) * 2;
  if (to <= from) return [];
  let p = t.glyf.offset + from;
  const count = view.getInt16(p);
  p += 10;
  if (count >= 0) {
    const ends = [];
    for (let i = 0; i < count; i += 1) { ends.push(view.getUint16(p)); p += 2; }
    const total = count ? ends[count - 1] + 1 : 0;
    p += 2 + view.getUint16(p);
    const flags = [];
    while (flags.length < total) {
      const f = view.getUint8(p++);
      flags.push(f);
      if (f & 8) for (let r = view.getUint8(p++); r > 0; r -= 1) flags.push(f);
    }
    const coords = (shortBit, sameBit) => {
      const out = [];
      let v = 0;
      for (const f of flags) {
        if (f & shortBit) { const d = view.getUint8(p++); v += f & sameBit ? d : -d; } else if (!(f & sameBit)) { v += view.getInt16(p); p += 2; }
        out.push(v);
      }
      return out;
    };
    const xs = coords(2, 16);
    const ys = coords(4, 32);
    const contours = [];
    let start = 0;
    for (const end of ends) {
      const pts = [];
      for (let i = start; i <= end; i += 1) pts.push({ x: xs[i], y: ys[i], on: (flags[i] & 1) === 1 });
      contours.push(pts);
      start = end + 1;
    }
    return contours;
  }
  const out = [];
  for (let more = true; more;) {
    const flag = view.getUint16(p);
    const child = view.getUint16(p + 2);
    p += 4;
    let dx; let dy;
    if (flag & 1) { dx = view.getInt16(p); dy = view.getInt16(p + 2); p += 4; } else { dx = view.getInt8(p); dy = view.getInt8(p + 1); p += 2; }
    if (!(flag & 2)) { dx = 0; dy = 0; }
    let a = 1; let b = 0; let c = 0; let d = 1;
    const f2 = (at) => view.getInt16(at) / 16384;
    if (flag & 8) { a = f2(p); d = a; p += 2; } else if (flag & 0x40) { a = f2(p); d = f2(p + 2); p += 4; } else if (flag & 0x80) { a = f2(p); b = f2(p + 2); c = f2(p + 4); d = f2(p + 6); p += 8; }
    for (const contour of glyfContours(view, t, long, child, depth + 1)) out.push(contour.map((q) => ({ x: a * q.x + c * q.y + dx, y: b * q.x + d * q.y + dy, on: q.on })));
    more = (flag & 0x20) !== 0;
  }
  return out;
}

function quadPath(contours, k) {
  const f = (n) => Number((n * k).toFixed(5));
  let d = "";
  for (const pts of contours) {
    if (pts.length < 2) continue;
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    let first = pts.findIndex((q) => q.on);
    let ring = pts;
    let start;
    if (first >= 0) { ring = pts.slice(first).concat(pts.slice(0, first)); start = ring[0]; ring = ring.slice(1); } else { start = mid(pts[0], pts[pts.length - 1]); ring = pts; }
    d += `M${f(start.x)} ${f(-start.y)}`;
    let ctrl = null;
    for (const q of ring) {
      if (q.on) {
        d += ctrl ? `Q${f(ctrl.x)} ${f(-ctrl.y)} ${f(q.x)} ${f(-q.y)}` : `L${f(q.x)} ${f(-q.y)}`;
        ctrl = null;
      } else {
        if (ctrl) { const m = mid(ctrl, q); d += `Q${f(ctrl.x)} ${f(-ctrl.y)} ${f(m.x)} ${f(-m.y)}`; }
        ctrl = q;
      }
    }
    if (ctrl) d += `Q${f(ctrl.x)} ${f(-ctrl.y)} ${f(start.x)} ${f(-start.y)}`;
    d += "Z";
  }
  return d;
}

// ---- CFF outlines -------------------------------------------------------------------------------------

function cffIndex(view, at) {
  const count = view.getUint16(at);
  if (count === 0) return { items: [], end: at + 2 };
  const size = view.getUint8(at + 2);
  const off = (i) => { let v = 0; for (let b = 0; b < size; b += 1) v = v * 256 + view.getUint8(at + 3 + i * size + b); return v; };
  const data = at + 3 + (count + 1) * size - 1;
  const items = [];
  for (let i = 0; i < count; i += 1) items.push([data + off(i), data + off(i + 1)]);
  return { items, end: data + off(count) };
}

function cffDict(view, from, to) {
  const out = new Map();
  let args = [];
  for (let p = from; p < to;) {
    const b = view.getUint8(p++);
    if (b <= 21) { const op = b === 12 ? 1200 + view.getUint8(p++) : b; out.set(op, args); args = []; } else if (b === 28) { args.push(view.getInt16(p)); p += 2; } else if (b === 29) { args.push(view.getInt32(p)); p += 4; } else if (b === 30) {
      let text = "";
      for (let done = false; !done;) {
        const byte = view.getUint8(p++);
        for (const nib of [byte >> 4, byte & 15]) {
          if (nib === 15) { done = true; break; }
          text += nib < 10 ? nib : nib === 10 ? "." : nib === 11 ? "E" : nib === 12 ? "E-" : nib === 14 ? "-" : "";
        }
      }
      args.push(Number(text));
    } else if (b >= 32 && b <= 246) args.push(b - 139);
    else if (b >= 247 && b <= 250) args.push((b - 247) * 256 + view.getUint8(p++) + 108);
    else if (b >= 251 && b <= 254) args.push(-(b - 251) * 256 - view.getUint8(p++) - 108);
  }
  return out;
}

function openCff(view, table) {
  const base = table.offset;
  const header = view.getUint8(base + 2);
  const names = cffIndex(view, base + header);
  const tops = cffIndex(view, names.end);
  const strings = cffIndex(view, tops.end);
  const gsubrs = cffIndex(view, strings.end);
  const top = cffDict(view, tops.items[0][0], tops.items[0][1]);
  const charStrings = cffIndex(view, base + top.get(17)[0]);
  const privateSubrs = (dict) => {
    const [size, offset] = dict.get(18);
    const priv = cffDict(view, base + offset, base + offset + size);
    return priv.has(19) ? cffIndex(view, base + offset + priv.get(19)[0]).items : [];
  };
  if (!top.has(1236)) return { charStrings, subrs: [privateSubrs(top)], fdOf: () => 0, gsubrs };
  const fdArray = cffIndex(view, base + top.get(1236)[0]);
  const subrs = fdArray.items.map(([a, b]) => privateSubrs(cffDict(view, a, b)));
  const at = base + top.get(1237)[0];
  const format = view.getUint8(at);
  let fdOf;
  if (format === 0) fdOf = (gid) => view.getUint8(at + 1 + gid);
  else if (format === 3) {
    const ranges = view.getUint16(at + 1);
    fdOf = (gid) => {
      for (let i = 0; i < ranges; i += 1) {
        const from = view.getUint16(at + 3 + i * 3);
        const next = view.getUint16(at + 3 + (i + 1) * 3);
        if (gid >= from && gid < next) return view.getUint8(at + 5 + i * 3);
      }
      return 0;
    };
  } else throw new Error("FONT_FORMAT_UNSUPPORTED FDSelect");
  return { charStrings, subrs, fdOf, gsubrs };
}

const bias = (n) => (n < 1240 ? 107 : n < 33900 ? 1131 : 32768);

function cffPath(view, cff, gid, k) {
  const f = (n) => Number((n * k).toFixed(5));
  let d = "";
  let x = 0; let y = 0; let open = false;
  let stack = []; let stems = 0; let done = false;
  const move = (dx, dy) => { if (open) d += "Z"; x += dx; y += dy; d += `M${f(x)} ${f(-y)}`; open = true; };
  const line = (dx, dy) => { x += dx; y += dy; d += `L${f(x)} ${f(-y)}`; };
  const curve = (a, b, c, e, g, h) => {
    const x1 = x + a; const y1 = y + b; const x2 = x1 + c; const y2 = y1 + e; x = x2 + g; y = y2 + h;
    d += `C${f(x1)} ${f(-y1)} ${f(x2)} ${f(-y2)} ${f(x)} ${f(-y)}`;
  };
  const run = (from, to, depth) => {
    if (depth > 10) throw new Error("FONT_FORMAT_UNSUPPORTED subr depth");
    for (let p = from; p < to && !done;) {
      const b = view.getUint8(p++);
      if (b >= 32 || b === 28) {
        if (b === 28) { stack.push(view.getInt16(p)); p += 2; } else if (b <= 246) stack.push(b - 139);
        else if (b <= 250) stack.push((b - 247) * 256 + view.getUint8(p++) + 108);
        else if (b <= 254) stack.push(-(b - 251) * 256 - view.getUint8(p++) - 108);
        else { stack.push(view.getInt32(p) / 65536); p += 4; }
        continue;
      }
      const s = stack;
      switch (b) {
        case 1: case 3: case 18: case 23: stems += s.length >> 1; stack = []; break;
        case 19: case 20: stems += s.length >> 1; stack = []; p += (stems + 7) >> 3; break;
        case 21: move(s[s.length - 2], s[s.length - 1]); stack = []; break;
        case 22: move(s[s.length - 1], 0); stack = []; break;
        case 4: move(0, s[s.length - 1]); stack = []; break;
        case 5: for (let i = 0; i + 1 < s.length; i += 2) line(s[i], s[i + 1]); stack = []; break;
        case 6: case 7: { let h = b === 6; for (const v of s) { if (h) line(v, 0); else line(0, v); h = !h; } stack = []; break; }
        case 8: for (let i = 0; i + 5 < s.length; i += 6) curve(...s.slice(i, i + 6)); stack = []; break;
        case 24: { let i = 0; for (; i + 7 < s.length; i += 6) curve(...s.slice(i, i + 6)); line(s[i], s[i + 1]); stack = []; break; }
        case 25: { let i = 0; for (; i + 7 < s.length; i += 2) line(s[i], s[i + 1]); curve(...s.slice(i, i + 6)); stack = []; break; }
        case 26: { let i = 0; let dx1 = 0; if (s.length & 1) { dx1 = s[0]; i = 1; } for (; i + 3 < s.length; i += 4) { curve(dx1, s[i], s[i + 1], s[i + 2], 0, s[i + 3]); dx1 = 0; } stack = []; break; }
        case 27: { let i = 0; let dy1 = 0; if (s.length & 1) { dy1 = s[0]; i = 1; } for (; i + 3 < s.length; i += 4) { curve(s[i], dy1, s[i + 1], s[i + 2], s[i + 3], 0); dy1 = 0; } stack = []; break; }
        case 30: case 31: {
          let h = b === 31;
          for (let i = 0; i + 3 < s.length; i += 4) {
            const last = s.length - i === 5 ? s[i + 4] : 0;
            if (h) curve(s[i], 0, s[i + 1], s[i + 2], last, s[i + 3]); else curve(0, s[i], s[i + 1], s[i + 2], s[i + 3], last);
            h = !h;
          }
          stack = []; break;
        }
        case 10: { const local = cff.subrs[cff.fdOf(gid)]; const n = s.pop() + bias(local.length); const [a, e] = local[n]; run(a, e, depth + 1); break; }
        case 29: { const n = s.pop() + bias(cff.gsubrs.items.length); const [a, e] = cff.gsubrs.items[n]; run(a, e, depth + 1); break; }
        case 11: return;
        case 14: if (open) d += "Z"; open = false; done = true; return;
        case 12: {
          const op = view.getUint8(p++);
          if (op === 35) { curve(s[0], s[1], s[2], s[3], s[4], s[5]); curve(s[6], s[7], s[8], s[9], s[10], s[11]); } else if (op === 34) { curve(s[0], 0, s[1], s[2], s[3], 0); curve(s[4], 0, s[5], -s[2], s[6], 0); } else if (op === 36) { curve(s[0], s[1], s[2], s[3], s[4], 0); curve(s[5], 0, s[6], s[7], s[8], -(s[1] + s[3] + s[7])); } else if (op === 37) {
            const dx = s[0] + s[2] + s[4] + s[6] + s[8]; const dy = s[1] + s[3] + s[5] + s[7] + s[9];
            curve(s[0], s[1], s[2], s[3], s[4], s[5]);
            if (Math.abs(dx) > Math.abs(dy)) curve(s[6], s[7], s[8], s[9], s[10], -dy); else curve(s[6], s[7], s[8], s[9], -dx, s[10]);
          }
          stack = []; break;
        }
        default: stack = [];
      }
    }
  };
  const [from, to] = cff.charStrings.items[gid];
  run(from, to, 0);
  if (open) d += "Z";
  return d;
}

// ---- fonts and runs -----------------------------------------------------------------------------------

export function openFont(path, expected = {}) {
  const { bytes, sha256 } = readFontFile(path);
  if (expected.sha256 && expected.sha256 !== sha256) throw new Error(`FONT_HASH_MISMATCH ${path}`);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const t = tables(view);
  for (const name of ["head", "hhea", "hmtx", "maxp", "cmap"]) if (!t[name]) throw new Error(`FONT_FORMAT_UNSUPPORTED ${name}`);
  const upem = view.getUint16(t.head.offset + 18);
  const long = view.getInt16(t.head.offset + 50) === 1;
  const metrics = view.getUint16(t.hhea.offset + 34);
  const advance = (gid) => view.getUint16(t.hmtx.offset + Math.min(gid, metrics - 1) * 4);
  const cmap = readCmap(view, t.cmap);
  const cff = t["CFF "] ? openCff(view, t["CFF "]) : null;
  if (!cff && !(t.glyf && t.loca)) throw new Error("FONT_FORMAT_UNSUPPORTED outlines");
  const os2 = t["OS/2"];
  const capHeight = os2 && view.getUint16(os2.offset) >= 2 ? view.getInt16(os2.offset + 88) / upem : 0.7;
  const cache = new Map();
  const glyph = (gid) => {
    if (!cache.has(gid)) {
      const k = 1 / upem;
      const d = cff ? cffPath(view, cff, gid, k) : quadPath(glyfContours(view, t, long, gid), k);
      cache.set(gid, { d, advance: advance(gid) * k });
    }
    return cache.get(gid);
  };
  return { path, sha256, upem, capHeight, ascent: view.getInt16(t.hhea.offset + 4) / upem, descent: view.getInt16(t.hhea.offset + 6) / upem, gidFor: cmap, glyph };
}

// Lay out `text` in em units from x = 0 on the baseline. `fonts` is tried in order for each character.
// Returns { d, width, glyphs, fonts } where d is SVG path data and width the advance in em.
export function layoutRun(text, fonts, { tracking = 0 } = {}) {
  let x = 0;
  let d = "";
  let glyphs = 0;
  const used = new Set();
  const cps = [...text];
  cps.forEach((ch, i) => {
    const cp = ch.codePointAt(0);
    const font = fonts.find((candidate) => candidate.gidFor(cp) !== 0);
    if (!font) throw new Error(`FONT_GLYPH_MISSING U+${cp.toString(16).toUpperCase().padStart(4, "0")}`);
    const g = font.glyph(font.gidFor(cp));
    if (g.d) { d += shift(g.d, x); glyphs += 1; }
    used.add(font.path);
    x += g.advance + (i < cps.length - 1 ? tracking : 0);
  });
  return { d, width: x, glyphs, fonts: [...used] };
}

// Move absolute path data right by dx (every x coordinate; y stays).
function shift(d, dx) {
  if (dx === 0) return d;
  return d.replace(/([MLQC])([^MLQCZ]*)/gu, (_, cmd, args) => {
    const n = args.trim().split(/\s+/u).map(Number);
    return cmd + n.map((v, i) => Number((i % 2 === 0 ? v + dx : v).toFixed(5))).join(" ");
  });
}

// Scale and place path data: x' = x * size + ox, y' = y * size + oy.
export function placePath(d, size, ox, oy) {
  const r = (v) => Number(v.toFixed(1));
  return d.replace(/([MLQC])([^MLQCZ]*)/gu, (_, cmd, args) => {
    const n = args.trim().split(/\s+/u).map(Number);
    return cmd + n.map((v, i) => (i % 2 === 0 ? r(v * size + ox) : r(v * size + oy))).join(" ");
  });
}
