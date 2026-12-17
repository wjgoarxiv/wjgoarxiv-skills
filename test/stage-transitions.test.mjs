import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const skill = join(root, 'plugins/video-covers/skills/lit-typographic-motion');
const { findChrome } = await import(join(skill, 'engine/node/chrome.mjs'));
const { evaluateInKit, transitionsBoard, TRANSITIONS_BOARD } = await import(join(skill, 'engine/node/styles.mjs'));
const { decodePng } = await import(join(skill, 'engine/node/png.mjs'));
const { lintStage } = await import(join(skill, 'engine/node/stage-lint.mjs'));
const skipNoChrome = !findChrome() && 'Chrome not found (set CHROME_PATH)';

// Two opaque 96 x 54 layers: the outgoing one has no blue, the incoming one only blue, so any mix of them shows.
const SETUP = `
const W = 96, H = 54;
const mk = (f) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); const d = x.createImageData(W, H); for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const [r, g, b] = f(i, y); const o = (y * W + i) * 4; d.data[o] = r; d.data[o + 1] = g; d.data[o + 2] = b; d.data[o + 3] = 255; } x.putImageData(d, 0, 0); return c; };
const px = (c) => Array.from(c.getContext('2d').getImageData(0, 0, W, H).data);
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const out = mk((x, y) => [(x * 37 + y * 11) % 256, (x * 5 + y * 91) % 256, 0]);
const inc = mk((x, y) => [0, 0, 40 + ((x * 13 + y * 29) % 200)]);
const at = (c, x, y) => { const d = c.getContext('2d').getImageData(x, y, 1, 1).data; return [d[0], d[1], d[2]]; };
`;
const run = (body) => evaluateInKit(`(() => { ${SETUP} ${body} })()`);

test('blockCut: the outgoing layer at p = 0, the incoming at p = 1, the same pixels for the same p', { skip: skipNoChrome }, async () => {
  const r = await run(`
    const f = (p) => px(LitStage.blockCut(out, inc, p, { cell: 16, peak: 0.5 }));
    const a = f(0.3); f(0.8);
    return { p0: same(f(0), px(out)), p1: same(f(1), px(inc)), again: same(a, f(0.3)), moved: !same(f(0.3), px(out)) };`);
  assert.deepEqual(r, { p0: true, p1: true, again: true, moved: true });
});

test('blockCut: just before the peak only the outgoing layer, at the peak only the incoming', { skip: skipNoChrome }, async () => {
  const r = await run(`
    const before = px(LitStage.blockCut(out, inc, 0.5 - 1e-6, { cell: 16, peak: 0.5 }));
    const at_ = px(LitStage.blockCut(out, inc, 0.5, { cell: 16, peak: 0.5 }));
    let outOnly = true, incOnly = true, coarse = false;
    for (let i = 0; i < before.length; i += 4) { if (before[i + 2] !== 0) outOnly = false; if (at_[i] !== 0 || at_[i + 1] !== 0) incOnly = false; }
    coarse = !same(before, px(out)) && before[0] === before[4];
    const late = px(LitStage.blockCut(out, inc, 0.5 + 1e-6, { cell: 16, peak: 0.5 }));
    let lateInc = true; for (let i = 0; i < late.length; i += 4) if (late[i] !== 0 || late[i + 1] !== 0) lateInc = false;
    return { outOnly, incOnly, coarse, lateInc };`);
  assert.deepEqual(r, { outOnly: true, incOnly: true, coarse: true, lateInc: true });
});

test('blockCut: the grid origin stays fixed and a block size is whole at its own step (cell 16 doubles 1, 2, 4, 8, 16)', { skip: skipNoChrome }, async () => {
  const r = await run(`
    // p = 0.25 with peak 0.5 is half way up the four doublings: exactly the 4 px blocks of the outgoing layer.
    const c = LitStage.blockCut(out, inc, 0.25, { cell: 16, peak: 0.5 });
    let aligned = true;
    for (let row = 0; row < H; row++) for (let col = 0; col < W; col++) if (!same(at(c, col, row), at(c, col - (col % 4), row - (row % 4)))) aligned = false;
    const edges = !same(at(c, 3, 0), at(c, 4, 0));
    return { aligned, edges };`);
  assert.deepEqual(r, { aligned: true, edges: true });
});

test('seamSplit: the outgoing layer at p = 0, the incoming at p = 1, the same pixels for the same p, on both axes', { skip: skipNoChrome }, async () => {
  const r = await run(`
    const res = {};
    for (const axis of ['x', 'y']) {
      const f = (p) => px(LitStage.seamSplit(out, inc, p, { axis, pivot: 0.5 }));
      const a = f(0.4); f(0.9);
      res[axis] = [same(f(0), px(out)), same(f(1), px(inc)), same(a, f(0.4))];
    }
    return res;`);
  assert.deepEqual(r, { x: [true, true, true], y: [true, true, true] });
});

test('seamSplit: the halves part along the pivot and uncover the incoming layer at its own scale', { skip: skipNoChrome }, async () => {
  const r = await run(`
    const c = LitStage.seamSplit(out, inc, 0.5, { axis: 'x', pivot: 0.5 });
    // Half way: the left half has moved 24 px left, the right half 24 px right; the middle 48 px show the incoming layer as it is.
    const left = same(at(c, 10, 7), at(out, 34, 7));
    const right = same(at(c, 80, 7), at(out, 56, 7));
    const seam = same(at(c, 48, 7), at(inc, 48, 7)) && same(at(c, 30, 20), at(inc, 30, 20));
    const v = LitStage.seamSplit(out, inc, 0.5, { axis: 'y', pivot: 0.5 });
    const top = same(at(v, 10, 5), at(out, 10, 19));
    const bottom = same(at(v, 10, 50), at(out, 10, 36));
    const off = LitStage.seamSplit(out, inc, 0.5, { axis: 'x', pivot: 0.25 });
    const pivot = same(at(off, 3, 7), at(out, 3 + 12, 7)) && same(at(off, 90, 7), at(out, 90 - 36, 7));
    return { left, right, seam, top, bottom, pivot };`);
  assert.deepEqual(r, { left: true, right: true, seam: true, top: true, bottom: true, pivot: true });
});

test('orderReveal: the outgoing picture at p = 0, the incoming at p = 1, the same pixels for the same p', { skip: skipNoChrome }, async () => {
  const r = await run(`
    const order = mk((x) => [Math.round((x / (W - 1)) * 255), Math.round((x / (W - 1)) * 255), Math.round((x / (W - 1)) * 255)]);
    const base = document.createElement('canvas'); base.width = W; base.height = H;
    const frame = (p, opts) => {
      const el = document.createElement('canvas'); el.width = W; el.height = H;
      const g = base.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(out, 0, 0);
      LitStage.orderReveal(el, p, { source: inc, order: { canvas: order }, softness: 0.2, rim: 1, cell: 4, ...opts }); g.drawImage(el, 0, 0);
      return px(base);
    };
    const a = frame(0.5); frame(0.9);
    const mid = frame(0.5);
    const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(mid), W, H), 0, 0);
    return { p0: same(frame(0), px(out)), p1: same(frame(1), px(inc)), again: same(a, mid),
      leftFirst: same(at(c, 1, 5), at(inc, 1, 5)) && same(at(c, 94, 5), at(out, 94, 5)),
      rim: (() => { let n = 0; for (let i = 0; i < mid.length; i += 4) if (mid[i] > 120 && mid[i + 1] > 120 && mid[i + 2] > 120 && mid[i + 2] !== (px(inc)[i + 2])) n++; return n > 0; })() };`);
  assert.deepEqual(r, { p0: true, p1: true, again: true, leftFirst: true, rim: true });
});

test('orderReveal: the order can be the distance to a box, so the picture opens from that box', { skip: skipNoChrome }, async () => {
  const r = await run(`
    const el = document.createElement('canvas'); el.width = W; el.height = H;
    LitStage.orderReveal(el, 0.35, { source: inc, order: { box: { x: 40, y: 20, w: 16, h: 14 } }, softness: 0.1, cell: 2 });
    const a = (x, y) => el.getContext('2d').getImageData(x, y, 1, 1).data[3];
    return { insideBox: a(48, 27), farCorner: a(0, 0), farOther: a(95, 53) };`);
  assert.equal(r.insideBox, 255);
  assert.equal(r.farCorner, 0);
  assert.equal(r.farOther, 0);
});

test('the transitions board is 3 rows by 5 columns at p = 0, 0.25, 0.5, 0.75 and 1', { skip: skipNoChrome }, async () => {
  assert.deepEqual([TRANSITIONS_BOARD.rows.length, TRANSITIONS_BOARD.ps.length], [3, 5]);
  assert.deepEqual(TRANSITIONS_BOARD.ps, [0, 0.25, 0.5, 0.75, 1]);
  const dir = mkdtempSync(join(tmpdir(), 'transitions-'));
  try {
    const r = await transitionsBoard({ out: dir });
    assert.equal(r.file, join(dir, 'stills', 'transitions.png'));
    const img = decodePng(readFileSync(r.file));
    const [tw, th] = TRANSITIONS_BOARD.tile;
    const { gap, label } = TRANSITIONS_BOARD;
    assert.equal(img.width, 5 * tw + 6 * gap);
    assert.equal(img.height, 3 * (th + label) + 4 * gap);
    const tile = (row, col) => {
      const x0 = gap + col * (tw + gap);
      const y0 = gap + row * (th + gap + label);
      const bytes = [];
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const o = ((y0 + y) * img.width + x0 + x) * img.channels; bytes.push(img.pixels[o], img.pixels[o + 1], img.pixels[o + 2]); }
      return bytes.join(',');
    };
    // Every helper starts on the same outgoing picture and ends on the same incoming one, and moves in between.
    for (let row = 1; row < 3; row++) {
      assert.equal(tile(row, 0), tile(0, 0), `row ${row} starts on the outgoing picture`);
      assert.equal(tile(row, 4), tile(0, 4), `row ${row} ends on the incoming picture`);
    }
    assert.notEqual(tile(0, 0), tile(0, 4));
    for (let row = 0; row < 3; row++) for (const col of [1, 2, 3]) assert.notEqual(tile(row, col), tile(row, 0), `row ${row} column ${col} is part way`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('stage-lint lists each hand-off helper a page uses and where its p comes from', () => {
  const page = (script) => `<!doctype html><html><body><script>${script}</script></body></html>`;
  const ok = lintStage(page('const p = at(t, 3, 1.2, ease.inOutSine);\nblockCut(a, b, p, { cell: 32, peak: 0.5 });\nseamSplit(a, b, at(t, 5, 1), { axis: "x" });'));
  const rows = ok.findings.filter((f) => f.rule === 'handoff');
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((f) => f.status), ['ok', 'ok']);
  assert.match(rows[0].detail, /blockCut/u);
  assert.match(rows[0].detail, /at\(t, 3, 1\.2, ease\.inOutSine\)/u);
  assert.match(rows[1].detail, /seamSplit/u);
  const bad = lintStage(page('orderReveal(el, state.progress, { order: { canvas: c } });')).findings.find((f) => f.rule === 'handoff');
  assert.equal(bad.status, 'check');
  assert.match(bad.detail, /not driven by t/u);
  assert.equal(lintStage(page('const x = 1;')).findings.some((f) => f.rule === 'handoff'), false, 'no helper, no row');
});
