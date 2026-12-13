// The frame a look keeps around the whole film. The page gets these functions' source, so they must not reach
// outside themselves. Drawing goes through g (rect, ring, text) on the 1920x1080 canvas; every text is a film
// word or a declared label.

/** where the scenes draw while the frame is on: [x, y, w, h], or null for the whole frame */
export function frameInset(kind) {
  return kind === 'rack' ? [300, 146, 1320, 742.5] : null;
}

/** f: kind, ink, paper, accent, words, labels, hist (recent sound levels, newest last), t (frame number) */
export function drawFrame(g, f) {
  if (!f.kind || f.kind === 'off') return;
  const L = f.labels && f.labels.length ? f.labels : f.words, P = f.paper, A = f.accent, K = f.ink;
  const lv = f.hist.length ? f.hist[f.hist.length - 1] : 0;
  // the designed frames: the picture stays full-bleed, at most two texts, no meters
  const m = f.margin ?? 64;
  if (f.kind === 'grain') {
    g.rect(1920 - m - 10, 1080 - m - 10, 10, 10, A);
    return;
  }
  if (f.kind === 'rule') {
    g.text(L[0], m, m + 50, 56, P, 'left', 0, 'display');
    g.rect(m, m + 76, 1920 - 2 * m, 1, P);
    g.rect(1920 - m - 10, m + 30, 10, 10, A);
    return;
  }
  if (f.kind === 'plate') {
    const b = 138;
    g.rect(0, 0, 1920, b, K); g.rect(0, 1080 - b, 1920, b, K);
    g.text(L[0].toUpperCase(), m, 1080 - b / 2 + 7, 18, P, 'left', 0);
    if (L.length > 1) g.text(L[1].toUpperCase(), 1920 - m, 1080 - b / 2 + 7, 18, P, 'right', 0);
    return;
  }
  if (f.kind === 'rack') {
    const [ix, iy, iw, ih] = frameInset('rack');
    g.rect(0, 0, 1920, iy, K); g.rect(0, iy + ih, 1920, 1080 - iy - ih, K); g.rect(0, iy, ix, ih, K); g.rect(ix + iw, iy, 1920 - ix - iw, ih, K);
    g.rect(ix - 2, iy - 2, iw + 4, 2, P); g.rect(ix - 2, iy + ih, iw + 4, 2, P); g.rect(ix - 2, iy, 2, ih, P); g.rect(ix + iw, iy, 2, ih, P);
    for (let i = 0; i < 6; i++) {
      const y = iy + i * (ih / 6) + 12;
      g.rect(60, y, 180, 1, P);
      g.text(L[i % L.length].toUpperCase(), 60, y + 26, 18, i === 0 ? A : P, 'left', 0);
      const v = f.hist[Math.max(0, f.hist.length - 1 - i * 3)] || 0;
      g.rect(60, y + 46, Math.min(180, 12 + v * 900), 10, i === 0 ? A : P);
    }
    for (let i = 0; i < 24; i++) g.rect(1680 + i * 7, iy + ih - 8 - Math.min(ih * .9, (f.hist[i] || 0) * 2400), 4, Math.min(ih * .9, (f.hist[i] || 0) * 2400), P);
    g.text(L[0].toUpperCase(), 1860, iy, 22, P, 'left', Math.PI / 2);
    for (let i = 0; i <= 32; i++) g.rect(ix + i * iw / 32, iy + ih + 14, 2, i % 8 ? 8 : 20, P);
    g.rect(ix + ((f.t * 3) % iw), iy - 18, 10, 10, A);
  } else if (f.kind === 'corners') {
    const m = 54, s = 64;
    for (const [a, b, dx, dy] of [[m, m, 1, 1], [1920 - m, m, -1, 1], [m, 1080 - m, 1, -1], [1920 - m, 1080 - m, -1, -1]]) {
      g.rect(dx > 0 ? a : a - s, b, s, 2, P); g.rect(a, dy > 0 ? b : b - s, 2, s, P);
    }
    for (let i = 1; i < 12; i++) { g.rect(i * 160, m - 10, 1, 10, P); g.rect(i * 160, 1080 - m, 1, 10, P); }
    L.slice(0, 3).forEach((s, i) => { g.text(s.toUpperCase(), m + 84 + i * 300, 1080 - m - 6, 18, P, 'left', 0); if (i) g.rect(m + 64 + i * 300, 1080 - m - 22, 2, 18, A); });
  } else if (f.kind === 'hud') {
    const cx = 960, cy = 540, r = 430, spin = f.t * .006;
    g.ring(cx, cy, r, 2, P, 0, Math.PI * 2);
    g.ring(cx, cy, r + 26, 6, A, spin, spin + .35 + lv * 9);
    for (let i = 0; i < 60; i++) { const q = spin * .5 + i * Math.PI / 30; g.ring(cx, cy, r - 14, i % 5 ? 2 : 8, P, q, q + .012); }
    g.text(L[0].toUpperCase(), 70, 540, 20, P, 'center', -Math.PI / 2);
    g.text(L[L.length > 1 ? 1 : 0].toUpperCase(), 1850, 540, 20, P, 'center', Math.PI / 2);
    for (let i = 0; i < 16; i++) g.rect(860 + i * 13, 1010, 7, -Math.min(60, (f.hist[i + 8] || 0) * 900), A);
  }
}
