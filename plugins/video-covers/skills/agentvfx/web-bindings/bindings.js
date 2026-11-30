// Web bindings for an agentvfx web export (Apache-2.0, see ../LICENSE). Dependency-free ES module.
// Importing it does nothing: a page opts in by calling attach(). Reference: ./README.md.

export const REST = Object.freeze({ pointerX: 0.5, pointerY: 0.5, scroll: 0, section: 0, sectionPos: 0 });

const finite = (v, d) => (Number.isFinite(v) ? v : d);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, finite(v, lo)));
export const clamp01 = (v) => clamp(v, 0, 1);
export const mix = (a, b, t) => a + (b - a) * t;

/** Frame-rate independent easing: the gap to the target halves every halfLifeMs. */
export function ease(current, target, dtMs, halfLifeMs) {
  if (!(halfLifeMs > 0)) return target;
  return target + (current - target) * Math.pow(0.5, Math.max(0, dtMs) / halfLifeMs);
}

/** Pointer position in the viewport as 0..1, x left to right, y top to bottom. A zero-size viewport gives the rest value. */
export function pointerNorm(x, y, width, height) {
  if (!(width > 0) || !(height > 0)) return { x: REST.pointerX, y: REST.pointerY };
  return { x: clamp01(x / width), y: clamp01(y / height) };
}

/**
 * Scroll progress 0..1 of an element from its viewport rect (top, height) and the viewport height.
 * Taller than the viewport: 0 when its top meets the viewport top, 1 when its bottom meets the viewport bottom.
 * Not taller: 0 when its top meets the viewport bottom, 1 when its bottom leaves the viewport top.
 */
export function scrollProgress(top, height, viewportHeight) {
  const span = height - viewportHeight;
  if (span > 1) return clamp01(-top / span);
  return clamp01((viewportHeight - top) / (viewportHeight + height));
}

/** Index of the last section whose top edge is at or above the reading line (a fraction of the viewport height); 0 before the first. */
export function activeSection(tops, viewportHeight, line = 0.5) {
  const y = viewportHeight * line;
  let index = 0;
  for (let i = 0; i < tops.length; i++) if (tops[i] <= y) index = i;
  return index;
}

/** Clamp a map() result to the template's own INPUTS ranges (templates.<id>.fx.INPUTS); unknown names pass through. */
export function limitParams(params, inputs) {
  if (!inputs) return params;
  const out = {};
  for (const [name, value] of Object.entries(params)) {
    const input = inputs.find((i) => i.NAME === name);
    const ranged = input && typeof value === 'number' && Number.isFinite(input.MIN) && Number.isFinite(input.MAX);
    out[name] = !ranged ? value : input.TYPE === 'long' ? Math.round(clamp(value, input.MIN, input.MAX)) : clamp(value, input.MIN, input.MAX);
  }
  return out;
}

const REDUCED = '(prefers-reduced-motion: reduce)';
const defaultEnv = () => ({ window, document, matchMedia: window.matchMedia.bind(window), IntersectionObserver: window.IntersectionObserver,
  requestAnimationFrame: window.requestAnimationFrame.bind(window), cancelAnimationFrame: window.cancelAnimationFrame.bind(window) });

/**
 * Drive a mounted effect (the object AgentVfx.mount returns) from the pointer, the scroll progress of a
 * target element and the active section. map(inputs) returns template params; they reach the effect through fx.set().
 *
 * opts: map (required), pointer (true to follow the pointer), target (selector or element: scroll progress; true or
 * document-wide when omitted but sections is set), sections (selector, list or array), line (reading line, default 0.5),
 * halfLife ({ pointer, scroll, section } in ms, defaults 140, 200, 300), limits (templates.<id>.fx.INPUTS),
 * canvas (the effect's canvas: input work stops while it is off-screen), onSection(index), motion ('always' ignores prefers-reduced-motion).
 * Returns { values(), refresh(), destroy() }. With nothing to follow it does nothing and returns the same handle.
 */
export function attach(fx, opts = {}, env = null) {
  const { pointer = false, target = null, sections = null, line = 0.5, limits = null, canvas = null, onSection = null, map } = opts;
  const half = { pointer: 140, scroll: 200, section: 300, ...opts.halfLife };
  const handle = { values: () => ({ ...cur }), refresh: () => {}, destroy: () => {} };
  const cur = { ...REST };
  if (!pointer && !target && !sections) return handle;
  if (typeof map !== 'function') throw new TypeError('agentvfx bindings: opts.map(inputs) must return template params');
  if (!fx || typeof fx.set !== 'function') throw new TypeError('agentvfx bindings: attach needs the object AgentVfx.mount returned');
  const e = env ?? defaultEnv();
  const doc = e.document;
  const pick = (what) => (typeof what === 'string' ? doc.querySelector(what) : what);
  const scrollEl = pick(target) || null;
  const sectionEls = !sections ? [] : typeof sections === 'string' ? [...doc.querySelectorAll(sections)] : [...sections];
  const raw = { ...REST };
  const mq = e.matchMedia(REDUCED);
  let active = false, visible = true, dirty = true, rafId = 0, last = 0, io = null;

  const apply = (values) => {
    const out = map({ ...values, sections: sectionEls.length });
    if (out && typeof out === 'object') fx.set(limitParams(out, limits));
  };
  const measure = () => {
    const vh = e.window.innerHeight;
    const el = scrollEl ?? doc.documentElement;
    const rect = scrollEl ? el.getBoundingClientRect() : { top: -(e.window.scrollY ?? 0), height: el.scrollHeight ?? 0 };
    if (scrollEl || sectionEls.length) raw.scroll = scrollProgress(rect.top, rect.height, vh);
    if (sectionEls.length) raw.section = activeSection(sectionEls.map((s) => s.getBoundingClientRect().top), vh, line);
  };
  const settled = () => Math.abs(cur.pointerX - raw.pointerX) + Math.abs(cur.pointerY - raw.pointerY) + Math.abs(cur.scroll - raw.scroll)
    + Math.abs(cur.sectionPos - raw.section) < 1e-3;
  const frame = (now) => {
    rafId = 0;
    if (!active || !visible) return;
    const dt = last ? Math.min(now - last, 100) : 16;
    last = now;
    if (dirty) measure();
    dirty = false;
    cur.pointerX = ease(cur.pointerX, raw.pointerX, dt, half.pointer);
    cur.pointerY = ease(cur.pointerY, raw.pointerY, dt, half.pointer);
    cur.scroll = ease(cur.scroll, raw.scroll, dt, half.scroll);
    cur.sectionPos = ease(cur.sectionPos, raw.section, dt, half.section);
    const done = settled();
    if (done) Object.assign(cur, { pointerX: raw.pointerX, pointerY: raw.pointerY, scroll: raw.scroll, sectionPos: raw.section });
    if (cur.section !== raw.section) { cur.section = raw.section; if (onSection) onSection(cur.section); }
    apply(cur);
    if (done) last = 0;
    else wake();
  };
  const wake = () => { if (active && visible && !rafId) rafId = e.requestAnimationFrame(frame); };
  const touch = () => { dirty = true; wake(); };
  const onMove = (ev) => {
    const p = pointerNorm(ev.clientX, ev.clientY, e.window.innerWidth, e.window.innerHeight);
    raw.pointerX = p.x; raw.pointerY = p.y;
    wake();
  };
  const onLeave = () => { raw.pointerX = REST.pointerX; raw.pointerY = REST.pointerY; wake(); };
  const passive = { passive: true };
  const listen = (on) => {
    const m = on ? 'addEventListener' : 'removeEventListener';
    if (scrollEl || sectionEls.length) { e.window[m]('scroll', touch, passive); e.window[m]('resize', touch, passive); }
    if (pointer) { e.window[m]('pointermove', onMove, passive); doc.documentElement[m]('pointerleave', onLeave, passive); }
  };
  const start = () => {
    if (active) return;
    active = true; dirty = true; last = 0;
    listen(true);
    if (canvas && e.IntersectionObserver && !io) {
      io = new e.IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        visible = !entry || entry.isIntersecting || entry.intersectionRatio > 0;
        if (visible) touch();
        else { e.cancelAnimationFrame(rafId); rafId = 0; last = 0; }
      });
      io.observe(canvas);
    }
    measure();
    Object.assign(cur, { scroll: raw.scroll, sectionPos: raw.section, section: raw.section });
    apply(cur);
    if (onSection && sectionEls.length) onSection(cur.section);
  };
  const stop = () => {
    active = false;
    e.cancelAnimationFrame(rafId); rafId = 0;
    listen(false);
    if (io) { io.disconnect(); io = null; }
  };
  // Reduced motion: inputs freeze at their rest values and the effect keeps its rest frame.
  const freeze = () => { stop(); Object.assign(cur, REST); Object.assign(raw, REST); apply(cur); };
  const sync = () => (opts.motion !== 'always' && mq.matches ? freeze() : start());
  mq.addEventListener('change', sync);
  sync();

  handle.refresh = touch;
  handle.destroy = () => { stop(); mq.removeEventListener('change', sync); };
  return handle;
}
