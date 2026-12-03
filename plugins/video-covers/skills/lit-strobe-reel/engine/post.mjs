// Film-wide post settings. The page gets this function's source, so it must not reach outside itself.
// base: the engine's lens defaults; film: the look's post laid under the film's own; block: what one scene sets.
// A key the film sets is the film's texture: a block scales it by its own ratio to the default, never below
// a third of it, and tint stays the film's. A key the film leaves out behaves as it always did.
export function resolvePost(base, film, block) {
  const r = Object.assign({}, base, film, block);
  for (const k in film) {
    const f = film[k];
    if (k === 'tint' || !(k in block) || !f) { r[k] = f; continue; }
    const ratio = base[k] ? block[k] / base[k] : 1 + block[k];
    r[k] = Math.max(f / 3, f * ratio);
  }
  return r;
}

// "finish": "cause" (film or look). The page gets this source too. Aberration is only what a scene adds above the
// lens default, so a hit fringes and a rest does not; dust is off; grain holds within a quarter of the film's own,
// except a block that sets it to 0 (a print keeps its clean dots); halation turns warm (hw, htint) and the page
// raises its threshold, so only real highlights bloom.
export function causeFinish(r, base, film, block) {
  r.ca = 'ca' in block ? Math.max(0, block.ca - base.ca) : 0;
  r.dust = 0;
  const g = film.grain ?? base.grain;
  r.grain = block.grain === 0 ? 0 : Math.min(g * 1.25, Math.max(g * 0.75, r.grain));
  r.hw = 1;
  r.htint = film.halTint ?? [0.22, 0.11, 0.05];
  return r;
}

// "shake": "drift". The page gets this source too. The camera offset in px (at 1280 x 720) for frame f: three layers
// of smooth value noise (slow sway, a quicker wobble, a small jitter) weighted 0.6, 0.3 and 0.1, scaled by what the
// block asks for (amp, which scenes already let decay after a hit) and never below 1.5 px, so a held frame breathes
// like a hand-held camera instead of standing dead still or jumping to a new place every frame.
export function drift(f, amp, seed) {
  const h = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7 + seed * 74.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const n = (t, k) => { const i = Math.floor(t), u = t - i, s = u * u * (3 - 2 * u); return h(i, k) * (1 - s) + h(i + 1, k) * s; };
  const a = Math.max(amp, 1.5), o = (k) => (n(f / 14, k) * 0.6 + n(f / 6, k + 9) * 0.3 + n(f / 2.5, k + 17) * 0.1) * a;
  return [o(1), o(2)];
}
