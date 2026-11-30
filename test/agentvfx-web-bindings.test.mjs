import { test } from 'node:test';
import assert from 'node:assert/strict';

const B = await import(new URL('../plugins/video-covers/skills/agentvfx/web-bindings/bindings.js', import.meta.url));

test('importing the module changes nothing on a page that never calls attach', () => {
  assert.equal(typeof globalThis.window, 'undefined');
  assert.deepEqual(Object.keys(B).sort(), ['REST', 'activeSection', 'attach', 'clamp', 'clamp01', 'ease', 'limitParams', 'mix', 'pointerNorm', 'scrollProgress']);
});

test('ease halves the gap every half-life, regardless of frame rate', () => {
  assert.equal(B.ease(0, 1, 100, 100), 0.5);
  const steps = (n) => { let v = 0; for (let i = 0; i < n; i++) v = B.ease(v, 1, 200 / n, 100); return v; };
  assert.ok(Math.abs(steps(1) - steps(12)) < 1e-12);
  assert.equal(B.ease(0.2, 1, 16, 0), 1, 'no half-life: jump');
  assert.ok(Math.abs(B.ease(0.2, 1, -5, 100) - 0.2) < 1e-12, 'negative time does not run backwards');
});

test('pointerNorm is 0..1, top-left origin, and safe on a zero-size viewport', () => {
  assert.deepEqual(B.pointerNorm(0, 0, 800, 400), { x: 0, y: 0 });
  assert.deepEqual(B.pointerNorm(400, 100, 800, 400), { x: 0.5, y: 0.25 });
  assert.deepEqual(B.pointerNorm(-50, 900, 800, 400), { x: 0, y: 1 });
  assert.deepEqual(B.pointerNorm(5, 5, 0, 0), { x: 0.5, y: 0.5 });
});

test('scrollProgress: a tall target runs top-to-top .. bottom-to-bottom, a short one runs enter .. exit', () => {
  assert.equal(B.scrollProgress(0, 3000, 1000), 0);
  assert.equal(B.scrollProgress(-1000, 3000, 1000), 0.5);
  assert.equal(B.scrollProgress(-2000, 3000, 1000), 1);
  assert.equal(B.scrollProgress(400, 3000, 1000), 0, 'not reached yet');
  assert.equal(B.scrollProgress(-9000, 3000, 1000), 1, 'long gone');
  assert.equal(B.scrollProgress(1000, 500, 1000), 0, 'short target at the viewport bottom');
  assert.equal(B.scrollProgress(-500, 500, 1000), 1, 'short target just gone');
  assert.ok(Math.abs(B.scrollProgress(250, 500, 1000) - 0.5) < 1e-12);
  assert.equal(B.scrollProgress(Number.NaN, 500, 1000), 0);
});

test('activeSection picks the last section whose top is at or above the reading line', () => {
  assert.equal(B.activeSection([300, 1300, 2300], 1000), 0, 'before the first: first');
  assert.equal(B.activeSection([-100, 400, 1900], 1000), 1);
  assert.equal(B.activeSection([-1200, -200, 480], 1000), 2);
  assert.equal(B.activeSection([-1200, -200, 480], 1000, 0.4), 1, 'a higher line');
  assert.equal(B.activeSection([], 1000), 0);
});

test('limitParams clamps to the template INPUTS and leaves unknown names alone', () => {
  const inputs = [{ NAME: 'pitch', TYPE: 'float', MIN: 8, MAX: 80 }, { NAME: 'layoutMode', TYPE: 'long', MIN: 0, MAX: 1 }, { NAME: 'invert', TYPE: 'bool' }];
  assert.deepEqual(B.limitParams({ pitch: 500, layoutMode: 0.6, invert: true, other: 9 }, inputs), { pitch: 80, layoutMode: 1, invert: true, other: 9 });
  assert.deepEqual(B.limitParams({ pitch: -5 }, inputs), { pitch: 8 });
  assert.deepEqual(B.limitParams({ pitch: 5 }, null), { pitch: 5 });
});

// A page stub: just enough of window, document, matchMedia and requestAnimationFrame for attach().
function page({ reduced = false, tops = [0, 1000, 2000], scrollY = 0 } = {}) {
  const win = { innerWidth: 1000, innerHeight: 1000, scrollY, listeners: {} };
  const root = { listeners: {}, scrollHeight: 3000 };
  const hook = (o) => { o.addEventListener = (t, f, opt) => { (o.listeners[t] ??= new Set()).add(f); (o.opts ??= {})[t] = opt; }; o.removeEventListener = (t, f) => o.listeners[t]?.delete(f); };
  hook(win); hook(root);
  const sections = tops.map((t) => ({ getBoundingClientRect: () => ({ top: t - win.scrollY, height: 1000 }) }));
  const mqListeners = new Set();
  const mq = { matches: reduced, addEventListener: (_, f) => mqListeners.add(f), removeEventListener: (_, f) => mqListeners.delete(f) };
  let queue = [], cancelled = 0, clock = 0;
  const env = {
    window: win, document: { documentElement: root, querySelectorAll: () => sections, querySelector: () => null }, matchMedia: () => mq,
    requestAnimationFrame: (f) => { queue.push(f); return queue.length; }, cancelAnimationFrame: () => { cancelled++; },
  };
  return {
    env, win, root, sections, mq,
    fire: (target, type, ev = {}) => [...(target.listeners[type] ?? [])].forEach((f) => f(ev)),
    setReduced: (v) => { mq.matches = v; mqListeners.forEach((f) => f()); },
    pending: () => queue.length,
    cancelled: () => cancelled,
    frames: (n, dt = 16) => { for (let i = 0; i < n && queue.length; i++) { const q = queue; queue = []; clock += dt; q.forEach((f) => f(clock)); } },
  };
}
const recorder = () => { const calls = []; return { calls, set: (p) => calls.push(p) }; };
const map = ({ pointerX, pointerY, scroll, section, sectionPos }) => ({ x: pointerX, y: pointerY, s: scroll, i: section, p: sectionPos });

test('attach with nothing to follow adds no listeners and touches nothing', () => {
  const p = page(), fx = recorder();
  const h = B.attach(fx, { map }, p.env);
  assert.equal(p.win.listeners.pointermove, undefined);
  assert.equal(p.pending(), 0);
  assert.deepEqual(fx.calls, []);
  h.destroy();
});

test('attach asks for a map and a mounted effect instead of failing silently', () => {
  const p = page();
  assert.throws(() => B.attach(recorder(), { pointer: true }, p.env), /map/);
  assert.throws(() => B.attach({}, { pointer: true, map }, p.env), /AgentVfx\.mount/);
});

test('pointer: passive listeners, one rAF per frame, eased toward the target, back to rest on leave', () => {
  const p = page(), fx = recorder();
  const h = B.attach(fx, { pointer: true, map }, p.env);
  assert.deepEqual(fx.calls.at(-1), { x: 0.5, y: 0.5, s: 0, i: 0, p: 0 }, 'rest values are applied on attach');
  assert.deepEqual(p.win.opts.pointermove, { passive: true });
  p.fire(p.win, 'pointermove', { clientX: 1000, clientY: 0 });
  p.fire(p.win, 'pointermove', { clientX: 1000, clientY: 0 });
  assert.equal(p.pending(), 1, 'many events, one frame');
  p.frames(1);
  const first = fx.calls.at(-1);
  assert.ok(first.x > 0.5 && first.x < 1 && first.y < 0.5 && first.y > 0, 'eased, not jumped');
  p.frames(200);
  assert.deepEqual(fx.calls.at(-1), { x: 1, y: 0, s: 0, i: 0, p: 0 });
  assert.equal(p.pending(), 0, 'settled: no frame scheduled');
  p.fire(p.root, 'pointerleave');
  p.frames(200);
  assert.deepEqual(fx.calls.at(-1), { x: 0.5, y: 0.5, s: 0, i: 0, p: 0 });
  h.destroy();
  assert.equal(p.win.listeners.pointermove.size, 0);
});

test('scroll and sections: progress and active index follow the page, onSection fires on change only', () => {
  const p = page(), fx = recorder(), seen = [];
  B.attach(fx, { sections: p.sections, onSection: (i) => seen.push(i), map }, p.env);
  assert.deepEqual(seen, [0]);
  assert.equal(fx.calls.at(-1).s, 0);
  p.win.scrollY = 1400;
  p.fire(p.win, 'scroll');
  p.frames(300);
  const last = fx.calls.at(-1);
  assert.equal(last.i, 1);
  assert.ok(Math.abs(last.s - 0.7) < 1e-9, 'whole-document progress: 1400 of 2000');
  assert.equal(last.p, 1);
  p.win.scrollY = 2000; p.fire(p.win, 'scroll'); p.frames(300);
  assert.deepEqual(seen, [0, 1, 2]);
  assert.deepEqual(p.win.opts.scroll, { passive: true });
});

test('sectionPos eases between indices so a section change is not a step', () => {
  const p = page(), fx = recorder();
  B.attach(fx, { sections: p.sections, map }, p.env);
  p.win.scrollY = 1000; p.fire(p.win, 'scroll'); p.frames(1);
  const mid = fx.calls.at(-1);
  assert.equal(mid.i, 1);
  assert.ok(mid.p > 0 && mid.p < 1);
});

test('limits clamp what map returns before it reaches the effect', () => {
  const p = page(), fx = recorder();
  B.attach(fx, { pointer: true, limits: [{ NAME: 'pitch', TYPE: 'float', MIN: 8, MAX: 80 }], map: () => ({ pitch: 999 }) }, p.env);
  assert.deepEqual(fx.calls.at(-1), { pitch: 80 });
});

test('prefers-reduced-motion: inputs freeze at rest, no listeners, and come back when the setting changes', () => {
  const p = page({ reduced: true }), fx = recorder();
  const h = B.attach(fx, { pointer: true, sections: p.sections, map }, p.env);
  assert.deepEqual(fx.calls, [{ x: 0.5, y: 0.5, s: 0, i: 0, p: 0 }]);
  assert.equal(p.win.listeners.pointermove, undefined);
  assert.equal(p.win.listeners.scroll, undefined);
  p.win.scrollY = 1800;
  assert.equal(p.pending(), 0);
  p.setReduced(false);
  assert.equal(p.win.listeners.pointermove.size, 1);
  assert.equal(fx.calls.at(-1).i, 2, 'live again, reading the page as it is');
  p.setReduced(true);
  assert.deepEqual(fx.calls.at(-1), { x: 0.5, y: 0.5, s: 0, i: 0, p: 0 });
  assert.equal(p.win.listeners.pointermove.size, 0);
  h.destroy();
});

test('motion: "always" ignores the reduced-motion setting, as the runtime does', () => {
  const p = page({ reduced: true }), fx = recorder();
  B.attach(fx, { pointer: true, motion: 'always', map }, p.env);
  assert.equal(p.win.listeners.pointermove.size, 1);
});

test('an off-screen canvas stops the work and a return to the screen resumes it', () => {
  const p = page(), fx = recorder();
  let observe;
  p.env.IntersectionObserver = class { constructor(cb) { observe = cb; } observe() {} disconnect() {} };
  B.attach(fx, { pointer: true, canvas: {}, map }, p.env);
  observe([{ isIntersecting: false, intersectionRatio: 0 }]);
  p.fire(p.win, 'pointermove', { clientX: 900, clientY: 900 });
  assert.equal(p.pending(), 0, 'no frame while off-screen');
  observe([{ isIntersecting: true, intersectionRatio: 1 }]);
  assert.equal(p.pending(), 1);
});
