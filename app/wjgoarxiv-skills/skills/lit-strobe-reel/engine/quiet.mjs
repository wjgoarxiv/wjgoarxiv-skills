// Page helpers for quiet films. The page gets each function's source, so they reach only page globals
// (x, the frame's 2D context; c, its canvas; W, H, ZS).

// soften(o, {...}): call after drawing the plate and before any type. The plate gets a sharp band across
// focus (0 top, 1 bottom) that falls off into a blur, and a wide blurred copy screened over it as glow.
// The engine's own blur is switched off for the block, because it would blur the type too.
export function soften(o, { focus = 0.5, band = 0.1, blur = 8, glow = 0.28, vig = 0.36, hal = 0.4 } = {}) {
  const mk = () => { const q = document.createElement('canvas'); q.width = W; q.height = H; return q; };
  const s = soften.c || (soften.c = [mk(), mk()]), sx = s[0].getContext('2d'), gx = s[1].getContext('2d');
  gx.setTransform(1, 0, 0, 1, 0, 0); gx.clearRect(0, 0, W, H); gx.filter = `blur(${blur * 3 * ZS}px)`;
  gx.drawImage(c, -W * 0.03, -H * 0.03, W * 1.06, H * 1.06); gx.filter = 'none';
  sx.setTransform(1, 0, 0, 1, 0, 0); sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, W, H);
  sx.filter = `blur(${blur * ZS}px)`; sx.drawImage(c, -W * 0.02, -H * 0.02, W * 1.04, H * 1.04); sx.filter = 'none';
  const g = sx.createLinearGradient(0, 0, 0, H), cl = (v) => Math.min(1, Math.max(0, v));
  [[0, 0], [focus - band - 0.24, 0], [focus - band, 1], [focus + band, 1], [focus + band + 0.24, 0], [1, 0]]
    .forEach(([t, a]) => g.addColorStop(cl(t), `rgba(0,0,0,${a})`));
  sx.globalCompositeOperation = 'destination-out'; sx.fillStyle = g; sx.fillRect(0, 0, W, H); sx.globalCompositeOperation = 'source-over';
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none';
  x.drawImage(s[0], 0, 0);
  x.globalCompositeOperation = 'screen'; x.globalAlpha = glow; x.drawImage(s[1], 0, 0); x.restore();
  Object.assign(o, { blur: 0, dust: 0, ca: 0, vig, hal });
}

// phase(wave, lag): the scope's XY figure from one channel, each sample against the one lag points later.
// A negative lag gives no figure.
export function phase(wave, lag) {
  const r = [];
  if (!(lag >= 0)) return r;
  for (let i = 0; i + lag < wave.length; i++) r.push([wave[i], wave[i + lag]]);
  return r;
}
