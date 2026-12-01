import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const engine = join(root, 'plugins/video-covers/skills/lit-typographic-motion/engine');
const { validateTreatment } = await import(join(engine, 'node/treatment.mjs'));
const { judgeText, laneLegible, laneSeen, TYPE_LANE, TEXT_QA } = await import(join(engine, 'node/stage-qa.mjs'));
const { evaluateStageGate } = await import(join(engine, 'node/stage-gate.mjs'));
const { GATE } = await import(join(engine, 'core/constants.mjs'));
const base = JSON.parse(readFileSync(join(root, 'test/fixtures/stage-treatment.json'), 'utf8'));
const valid = (t) => validateTreatment(t, { examples: [] });

// ---- the treatment field ----

test('typeLane: "expressive" validates on the stage path and is kept; leaving it out changes nothing', () => {
  assert.equal(valid({ ...base, typeLane: 'expressive' }).typeLane, 'expressive');
  assert.equal('typeLane' in valid(base), false);
});

test('typeLane refuses any other value and the type path', () => {
  for (const bad of ['loud', '', true, null, 'Expressive', ['expressive']]) {
    assert.throws(() => valid({ ...base, typeLane: bad }), /typeLane: must be "expressive"/u);
  }
  assert.throws(() => valid({ ...base, path: 'type', typeLane: 'expressive' }), /typeLane: only the stage path/u);
});

// ---- a synthetic QA collection: one must-read line on a 320 x 180 frame, 10 fps rows over 20 s ----

const W = 320;
const H = 180;
const STEP = 6; // 60 fps, 10 fps rows
const LINE = 'Hold the line';
const GROUND = [12, 14, 19];
const INK = [233, 235, 228];

const treatment = () => ({ ...base, format: '16:9', register: 'minimal', world: undefined, copy: { source: 'user', lines: [LINE] } });
const run = (over = {}) => ({ id: 1, kind: 'dom', text: LINE, decor: false, rects: [[40, 60, 280, 100]], opacity: 1, fontSizePx: 40, capHeightPx: 40, gradient: false, color: '#E9EBE4', family: 'Archivo', whole: true, ...over });
const giant = (over = {}) => ({ id: 2, kind: 'dom', text: 'POSTER', decor: false, rects: [[0, 20, 320, 160]], opacity: 1, fontSizePx: 140, capHeightPx: 140, gradient: false, color: '#E9EBE4', family: 'Archivo', whole: false, ...over });

// Vertical stripes, 4 px of ink every 16 px, inside a box: the glyph stand-in (ink mask and painted pixels).
function paint(rgba, mask, box, colour) {
  for (let y = box[1] + 6; y < box[3] - 6; y++) {
    for (let x = box[0]; x < box[2]; x++) {
      if (x % 16 >= 4) continue;
      const p = y * W + x;
      rgba.set([...colour, 255], p * 4);
      mask[p] = 255;
    }
  }
}

function sample(frame, { lineInk = INK, extra = [], own = true } = {}) {
  const rgba = Buffer.alloc(W * H * 4);
  for (let p = 0; p < W * H; p++) rgba.set([...GROUND, 255], p * 4);
  const mask = Buffer.alloc(W * H);
  const ownMask = Buffer.alloc(W * H);
  paint(rgba, mask, [40, 60, 280, 100], lineInk);
  paint(Buffer.alloc(W * H * 4), ownMask, [40, 60, 280, 100], INK);
  const runs = [run(), ...extra];
  return { frame, beat: 0, mid: true, runs, mask, rgbaA: rgba, ...(own ? { own: { 1: ownMask } } : {}), discarded: false, stray: 0, fonts: {}, groundStd: 0.1 };
}

// `shown` is the [from, to) seconds the line is on screen; `over` changes its run.
function collect({ shown = [5, 8], over = {}, samples = [6, 7], extra = [], sampleOpts = {} } = {}) {
  const timeline = [];
  for (let f = 0; f < 20 * 60; f += STEP) {
    const t = f / 60;
    timeline.push({ frame: f, t, runs: [...(t >= shown[0] && t < shown[1] ? [run(over)] : []), ...extra] });
  }
  return { treatment: treatment(), width: W, height: H, timeline, samples: samples.map((s) => ({ ...sample(Math.round(s * 60), sampleOpts), runs: [run(over), ...extra] })) };
}

const status = (rules, id) => rules.find((x) => x.id === id)?.status;

// ---- the measured check ----

test('TEXT-LEGIBLE passes a must-read line that is whole, tall enough and clear of its surround for long enough', () => {
  const rule = laneLegible(collect());
  assert.equal(rule.status, 'PASS', rule.detail);
  assert.match(rule.detail, /tightest "Hold the line" whole for 3\.0 s of the 0\.91 s it needs/u);
});

test('TEXT-LEGIBLE fails a must-read line that is cropped the whole time', () => {
  const rule = laneLegible(collect({ over: { whole: false } }));
  assert.equal(rule.status, 'FAIL');
  assert.match(rule.detail, /never whole, opaque and at least 4 px tall/u);
});

test('TEXT-LEGIBLE fails a line that is whole for less than its reading floor, and one never on screen', () => {
  assert.match(laneLegible(collect({ shown: [6, 6.5] })).detail, /whole for at most 0\.5 s, under the 0\.91 s it needs/u);
  assert.match(laneLegible(collect({ shown: [0, 0] })).detail, /never on screen/u);
});

test('TEXT-LEGIBLE fails a line that is small, faint, or under 4.5:1 against its surround', () => {
  assert.match(laneLegible(collect({ over: { fontSizePx: 3 } })).detail, /never whole, opaque and at least 4 px tall/u);
  assert.match(laneLegible(collect({ over: { opacity: 0.8 } })).detail, /never whole, opaque/u);
  const dim = laneLegible(collect({ sampleOpts: { lineInk: [40, 44, 52] } }));
  assert.equal(dim.status, 'FAIL');
  assert.match(dim.detail, /against its surround where it is whole \(limit 4\.5:1\)/u);
});

test('TEXT-LEGIBLE needs one contrast measurement inside the stretch', () => {
  const unmeasured = laneLegible(collect({ samples: [2, 12] }));
  assert.equal(unmeasured.status, 'FAIL');
  assert.match(unmeasured.detail, /no QA sample inside it measured its contrast/u);
  assert.equal(laneLegible(collect({ sampleOpts: { own: false } })).status, 'FAIL');
});

test('TEXT-LEGIBLE measures the line against the poster-scale type around it, which the all-text ink mask cannot tell from the line', () => {
  // The giant word's letters are as bright as the line and fill the band behind it; they are not in the line's own mask.
  const s = collect({ extra: [giant()] });
  for (const x of s.samples) {
    for (let y = 54; y < 106; y++) for (let px = 0; px < W; px++) if (!x.own[1][y * W + px]) { x.rgbaA.set([...INK, 255], (y * W + px) * 4); x.mask[y * W + px] = 255; }
  }
  const rule = laneLegible(s);
  assert.equal(rule.status, 'FAIL');
  assert.match(rule.detail, /against its surround where it is whole/u);
});

test('laneSeen reads the run: opaque, whole and at least 2.4 % of the short side tall', () => {
  const dims = { width: 1920, height: 1080 };
  assert.equal(laneSeen(run({ fontSizePx: 26 }), dims), true);
  assert.equal(laneSeen(run({ fontSizePx: 25 }), dims), false);
  assert.equal(laneSeen(run({ whole: false }), dims), false);
  assert.equal(laneSeen(run({ opacity: 0.9 }), dims), false);
  assert.equal(laneSeen(run({ rects: [] }), dims), false);
  assert.equal(laneSeen(run({ whole: undefined, fontSizePx: 40 }), dims), true);
  assert.equal(TYPE_LANE.contrast, GATE.contrastBody);
});

// ---- the gate with and without the lane ----

const FIXED = ['TEXT-CONTRAST', 'TEXT-TITLE-SAFE', 'TEXT-READING', 'TEXT-OVERLAP', 'TEXT-ON-STYLE', 'TEXT-ZONE'];

// The line touches the left edge and a giant, cropped word sits over it: it breaks title-safe and overlap.
function crowded(lane) {
  const edge = { rects: [[0, 60, 240, 100]] };
  const collection = collect({ over: edge, extra: [giant()] });
  for (const s of collection.samples) {
    s.runs = [run(edge), giant()];
    paint(s.rgbaA, s.mask, [0, 20, 320, 160], INK);
  }
  const t = lane ? { ...collection.treatment, typeLane: 'expressive' } : collection.treatment;
  return judgeText({ ...collection, treatment: t });
}

test('without the lane the fixed text rules judge the same film as before, and no lane rule appears', () => {
  const { rules } = crowded(false);
  assert.equal(rules.some((x) => x.id === 'TEXT-LEGIBLE'), false);
  assert.equal(status(rules, 'TEXT-TITLE-SAFE'), 'FAIL');
  assert.equal(status(rules, 'TEXT-OVERLAP'), 'FAIL');
  for (const id of FIXED) assert.notEqual(status(rules, id), 'N/A', id);
  assert.deepEqual(rules.map((x) => x.id), crowded(false).rules.map((x) => x.id));
});

test('with the lane the fixed copy-geometry rules report N/A and TEXT-LEGIBLE takes their place', () => {
  const { rules } = crowded(true);
  for (const id of ['TEXT-CONTRAST', 'TEXT-TITLE-SAFE', 'TEXT-READING', 'TEXT-OVERLAP', 'TEXT-ZONE']) {
    assert.equal(status(rules, id), 'N/A', id);
    assert.match(rules.find((x) => x.id === id).detail, /type lane declared: judged by TEXT-LEGIBLE/u);
  }
  // The style's colours and faces stand; only its size is released.
  assert.equal(status(rules, 'TEXT-ON-STYLE'), 'PASS');
  assert.match(rules.find((x) => x.id === 'TEXT-ON-STYLE').detail, /size is not held to the type scale/u);
  assert.equal(status(rules, 'TEXT-LEGIBLE'), 'FAIL');
  assert.notEqual(status(rules, 'TEXT-COPY-FOUND'), 'N/A');
  assert.notEqual(status(rules, 'TEXT-FONTS'), 'N/A');
});

test('the lane keeps the style colours: copy in a colour outside the style still fails TEXT-ON-STYLE', () => {
  const collection = collect({ over: { color: '#FF00FF' } });
  const { rules } = judgeText({ ...collection, treatment: { ...collection.treatment, typeLane: 'expressive' } });
  assert.equal(status(rules, 'TEXT-ON-STYLE'), 'FAIL');
});

test('a film in the lane passes when the must-read line is whole and clear while the poster type is cropped', () => {
  const collection = collect({ extra: [giant()] });
  const { rules } = judgeText({ ...collection, treatment: { ...collection.treatment, typeLane: 'expressive' } });
  assert.equal(status(rules, 'TEXT-LEGIBLE'), 'PASS', rules.find((x) => x.id === 'TEXT-LEGIBLE').detail);
  assert.equal(status(rules, 'TEXT-OVERLAP'), 'N/A');
});

// ---- the flash audit and every other gate number stay as they were ----

test('the flash audit thresholds are the same constants, and the lane code never touches them', () => {
  assert.deepEqual(GATE.flashGrid, [320, 180]);
  assert.equal(GATE.flashCellPx, 6);
  assert.equal(GATE.flashDelta, 0.1);
  assert.equal(GATE.flashDarkCeiling, 0.8);
  assert.deepEqual(GATE.flashWindowCells, [107, 60]);
  assert.equal(GATE.flashWindowArea, 0.25);
  assert.equal(GATE.flashEdgeFrames, 3);
  assert.equal(GATE.redRatio, 0.8);
  assert.equal(GATE.redScale, 320);
  assert.equal(GATE.redDelta, 20);
  assert.equal(GATE.maxFlashesPerSecond, 3);
  assert.equal(GATE.maxRedFlashesPerSecond, 3);
  assert.equal(GATE.contrastBody, 4.5);
  assert.deepEqual(GATE.titleSafe, [96, 54, 1824, 1026]);
  assert.equal(TEXT_QA.titleSafeInset, 0.05);
  assert.equal(TEXT_QA.overlapShare, 0.08);
  const source = readFileSync(join(engine, 'node/stage-qa.mjs'), 'utf8');
  assert.doesNotMatch(source, /flash/iu);
});

test('the stage gate reads the flash audit the same whether or not the film declares the lane', () => {
  const alternating = Array.from({ length: 60 }, (_, i) => ({ ...(i % 2 ? { general: 1, red: 0 } : { general: 0, red: 0 }), stepArea: 0 }));
  const gate = (typeLane) => evaluateStageGate({ masterFlash: alternating, fps: 60, frames: [], exports: {}, probe: null, treatment: { ...base, ...(typeLane ? { typeLane } : {}) }, width: 1080, height: 1920 });
  const flash = (g) => g.rules.find((x) => x.id === 'MO-C-03');
  assert.deepEqual(flash(gate('expressive')), flash(gate(undefined)));
});
