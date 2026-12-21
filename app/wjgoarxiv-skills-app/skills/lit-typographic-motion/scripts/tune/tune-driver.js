// Served by tune.mjs only, never by the renderer. Plays the stage page in real time, fits the 1920x1080 (or 1080x1920)
// frame into the window, and shows the shared control panel for the page's window.litTune. The page's render(t) is a
// pure function of t, so every control change redraws the frame on screen at the current time.
import { createControls } from '/lit/live-controls.js';

const stage = window.litStage;
const tune = window.litTune;
const PANEL_W = 288;
const css = document.createElement('style');
css.textContent = `
html{background:#0b0b0e}body{transform-origin:0 0;position:absolute;left:0;top:0}
#lit-tune-bar{position:fixed;left:0;bottom:0;right:${PANEL_W}px;z-index:2147482000;display:flex;gap:10px;align-items:center;padding:6px 10px;
  background:rgba(18,18,22,.92);color:#ececf0;font:13px/1.4 system-ui,-apple-system,sans-serif;border-top:1px solid #3a3a44}
#lit-tune-bar.wide{right:0}
#lit-tune-bar button{font:inherit;color:inherit;background:#2c2c36;border:1px solid #4a4a58;border-radius:4px;padding:3px 10px;cursor:pointer}
#lit-tune-bar input[type=range]{flex:1}
#lit-tune-bar output{font-variant-numeric:tabular-nums;min-width:9ch;text-align:right}`;
document.head.append(css);

const bar = document.createElement('div');
bar.id = 'lit-tune-bar';
bar.setAttribute('data-lit-tune-bar', '');
const play = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Pause', title: 'Play or pause (Space)' });
const scrub = Object.assign(document.createElement('input'), { type: 'range', min: 0, max: stage ? stage.duration : 1, step: 0.01, value: 0 });
scrub.setAttribute('aria-label', 'Film time');
const clock = document.createElement('output');
const loop = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Loop on', title: 'Loop the film' });
bar.append(play, scrub, clock, loop);
document.documentElement.append(bar);

let t = 0;
let playing = true;
let looping = true;
let last = performance.now();
let seeking = false;

const draw = () => {
  if (!stage) return;
  try { stage.render(t); } catch (error) { clock.textContent = 'render error'; console.error(error); }
  if (!seeking) scrub.value = t;
  clock.textContent = `${t.toFixed(2)} / ${stage.duration.toFixed(2)} s`;
};
const fit = () => {
  if (!stage) return;
  const panelOpen = window.__liveControls && !window.__liveControls.hidden;
  bar.classList.toggle('wide', !panelOpen);
  const w = window.innerWidth - (panelOpen ? PANEL_W : 0);
  const h = window.innerHeight - bar.offsetHeight;
  document.body.style.transform = `scale(${Math.max(0.05, Math.min(w / stage.width, h / stage.height))})`;
};

if (!stage) {
  clock.textContent = 'This page never called LitStage.define';
} else if (!tune || !Array.isArray(tune.groups) || !tune.groups.length) {
  clock.textContent = 'No window.litTune on this page: add a TUNE block (references/stage.md, Tune)';
} else {
  const panel = createControls({
    title: tune.title ?? 'Film',
    storageKey: window.__litTuneKey ?? tune.storageKey ?? 'lit-tune',
    groups: tune.groups,
    onChange(values) { Object.assign(tune.values, values); draw(); },
  });
  document.documentElement.append(panel.root); // outside the scaled body, so it stays fixed to the window
}

play.addEventListener('click', () => { playing = !playing; play.textContent = playing ? 'Pause' : 'Play'; last = performance.now(); });
loop.addEventListener('click', () => { looping = !looping; loop.textContent = looping ? 'Loop on' : 'Loop off'; });
scrub.addEventListener('input', () => { seeking = true; t = Number(scrub.value); draw(); seeking = false; });
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !/^(INPUT|TEXTAREA|SELECT|BUTTON)$/u.test(e.target.tagName)) { e.preventDefault(); play.click(); }
});
window.addEventListener('resize', fit);

const frame = (now) => {
  if (stage && playing) {
    t += (now - last) / 1000;
    if (t >= stage.duration) { if (looping) t %= stage.duration; else { t = stage.duration - 1 / stage.fps; playing = false; play.textContent = 'Play'; } }
    draw();
  }
  last = now;
  fit();
  requestAnimationFrame(frame);
};
document.fonts?.ready.then(draw);
requestAnimationFrame(frame);
if (new URLSearchParams(location.search).get('controls') === '0') bar.hidden = true;
