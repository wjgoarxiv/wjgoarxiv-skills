// What only the finished picture of a page can tell. Colours are 0 to 255, boxes [left, top, right, bottom].
import { inflateSync } from "node:zlib";

/** An 8-bit RGB or RGBA PNG without interlace, which is what Chrome writes. */
export function readPng(file) {
  const parts = [];
  let width, height, step;
  for (let at = 8; at < file.length;) {
    const size = file.readUInt32BE(at);
    const type = file.toString("latin1", at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + size);
    if (type === "IHDR") {
      [width, height] = [body.readUInt32BE(0), body.readUInt32BE(4)];
      step = { 2: 3, 6: 4 }[body[9]];
      if (body[8] !== 8 || !step || body[12]) throw new Error("this kind of PNG is not read");
    } else if (type === "IDAT") parts.push(body);
    at += size + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const row = width * step;
  const data = Buffer.alloc(row * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (row + 1)];
    const from = y * (row + 1) + 1;
    const to = y * row;
    for (let i = 0; i < row; i++) {
      const a = i >= step ? data[to + i - step] : 0;
      const b = y ? data[to + i - row] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const c = i >= step && y ? data[to + i - row - step] : 0;
        const [pa, pb, pc] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      data[to + i] = raw[from + i] + add;
    }
  }
  return { width, height, step, data };
}

const clampBox = ({ width, height }, b) => [Math.max(0, Math.round(b[0])), Math.max(0, Math.round(b[1])), Math.min(width, Math.round(b[2])), Math.min(height, Math.round(b[3]))];

/** The largest single-colour rectangle of the body, on an 8 px grid: its share of the body, and its box. */
export function largestEmpty(img, { body, cell, range, minCells }) {
  const cols = Math.floor((body[2] - body[0]) / cell);
  const rows = Math.floor((body[3] - body[1]) / cell);
  const run = new Array(cols).fill(0);
  let best = { cells: 0, box: null };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const lo = [255, 255, 255];
      const hi = [0, 0, 0];
      for (let y = 0; y < cell; y++) {
        let k = ((body[1] + j * cell + y) * img.width + body[0] + i * cell) * img.step;
        for (let x = 0; x < cell; x++, k += img.step) {
          for (let c = 0; c < 3; c++) {
            if (img.data[k + c] < lo[c]) lo[c] = img.data[k + c];
            if (img.data[k + c] > hi[c]) hi[c] = img.data[k + c];
          }
        }
      }
      run[i] = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) < range ? run[i] + 1 : 0;
    }
    for (let i = 0; i < cols; i++) {
      let tall = Infinity;
      for (let k = i; k < cols && run[k]; k++) {
        tall = Math.min(tall, run[k]);
        const wide = k - i + 1;
        if (wide >= minCells[0] && tall >= minCells[1] && wide * tall > best.cells) {
          const x = body[0] + i * cell;
          const y = body[1] + (j - tall + 1) * cell;
          best = { cells: wide * tall, box: [x, y, x + wide * cell, y + tall * cell] };
        }
      }
    }
  }
  return { share: best.cells / (cols * rows), box: best.box };
}

/** The share of the body that carries something: cells of 24 px that are not one flat colour. */
export function filled(img, { body, cell, range }) {
  const cols = Math.floor((body[2] - body[0]) / cell);
  const rows = Math.floor((body[3] - body[1]) / cell);
  let used = 0;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const first = ((body[1] + j * cell) * img.width + body[0] + i * cell) * img.step;
    const lo = [...img.data.subarray(first, first + 3)];
    const hi = [...lo];
    let mixed = false;
    for (let y = 0; y < cell && !mixed; y++) for (let x = 0; x < cell * img.step && !mixed; x += img.step) for (let c = 0; c < 3; c++) {
      const v = img.data[first + y * img.width * img.step + x + c];
      if (v < lo[c]) lo[c] = v;
      if (v > hi[c]) hi[c] = v;
      if (hi[c] - lo[c] >= range) mixed = true;
    }
    if (mixed) used++;
  }
  return used / (cols * rows);
}

const light = (c) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** Contrast of a text colour with what lies behind the text: the value nine tenths of the ground reaches. */
export function contrastOver(ground, rects, [r, g, b, alpha]) {
  const all = [];
  for (const rect of rects) {
    const [x0, y0, x1, y1] = clampBox(ground, rect);
    for (let y = y0; y < y1; y += 2) {
      for (let x = x0; x < x1; x += 2) {
        const k = (y * ground.width + x) * ground.step;
        const back = [ground.data[k], ground.data[k + 1], ground.data[k + 2]];
        all.push(contrast([r, g, b].map((v, i) => v * alpha + back[i] * (1 - alpha)), back));
      }
    }
  }
  return all.length ? all.sort((p, q) => p - q)[Math.floor(all.length / 10)] : null;
}

/** The sides of a picture where something other than its ground reaches the edge. */
export function inkAtEdges(img, box) {
  const [x0, y0, x1, y1] = clampBox(img, box);
  if (x1 - x0 < 8 || y1 - y0 < 8) return [];
  const across = (y) => Array.from({ length: x1 - x0 - 4 }, (_, i) => [x0 + 2 + i, y]);
  const down = (x) => Array.from({ length: y1 - y0 - 4 }, (_, i) => [x, y0 + 2 + i]);
  const sides = { top: across(y0 + 2), right: down(x1 - 3), bottom: across(y1 - 3), left: down(x0 + 2) };
  return Object.keys(sides).filter((name) => {
    const line = sides[name].map(([x, y]) => [...img.data.subarray((y * img.width + x) * img.step, (y * img.width + x) * img.step + 3)]);
    const count = new Map();
    for (const c of line) count.set(c.map((v) => v >> 4).join(), [(count.get(c.map((v) => v >> 4).join())?.[0] ?? 0) + 1, c]);
    const ground = [...count.values()].sort((a, b) => b[0] - a[0])[0][1];
    return line.filter((c) => c.some((v, i) => Math.abs(v - ground[i]) > 40)).length > 0.02 * line.length;
  });
}
