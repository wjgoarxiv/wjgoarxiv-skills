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
