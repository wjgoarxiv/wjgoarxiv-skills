// hero.js: a WebGL2 hero field for the one <canvas data-fx-hero="sweep|ripple|bands"> of a page.
// Load with defer. It does nothing unless <html data-fx> lists "shader", and it needs --c-canvas,
// --c-accent, --c-accent-2 and --c-ink on the page; colours are read from them, never fixed here.
// Every field is a function of time t alone, so the same t gives the same picture:
// window.fxHero.frame(t) or data-fx-time="3" on the canvas renders t seconds and stops.
(() => {
  const root = document.documentElement;
  const canvas = document.querySelector("canvas[data-fx-hero]");
  if (!canvas || !(root.dataset.fx ?? "").split(/\s+/u).includes("shader")) return;
  if (!getComputedStyle(root).getPropertyValue("--c-accent").trim()) return; // no palette, no shader
  const DPR_CAP = 2;
  const STILL_T = 4; // the frame drawn under reduced motion
  const FIELDS = { sweep: 0, ripple: 1, bands: 2 };
  const field = FIELDS[canvas.dataset.fxHero] ?? 0;
  const pinned = canvas.dataset.fxTime === undefined ? null : Number(canvas.dataset.fxTime);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const VERT = "#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.0-1.0,0.0,1.0);}";
  // a: how much accent, b: how much of the second accent. Each field keeps a under 0.5, so ink stays readable.
  const FRAG = `#version 300 es
precision highp float;
uniform vec2 u_res; uniform float u_t; uniform int u_f;
uniform vec3 u_canvas, u_accent, u_accent2, u_ink;
out vec4 o;
void main(){
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  float a = 0.0, b = 0.0;
  if (u_f == 0) { // sweep: one wide band of light swinging across the frame, a period near 25 s
    float d = dot(p, normalize(vec2(1.0, 0.45))) + 0.08 * sin(p.y * 3.0 + u_t * 0.3);
    float k = (d - 1.1 * sin(u_t * 0.25)) * 1.6;
    a = 0.46 * exp(-k * k);
    b = smoothstep(-0.5, 0.5, p.y) * 0.5;
  } else if (u_f == 1) { // ripple: thin bright lines where layered waves bend, like light under water
    vec2 q = p * 3.0; float h = 0.0;
    for (int i = 0; i < 4; i++) {
      float f = float(i);
      vec2 dir = vec2(cos(f * 1.7 + 0.3), sin(f * 1.7 + 0.3));
      float ph = dot(q, dir) * (1.3 + 0.45 * f) + u_t * (0.18 + 0.05 * f) + f * 2.1;
      q += vec2(-dir.y, dir.x) * 0.35 * sin(ph);
      h += sin(ph);
    }
    a = 0.48 * pow(1.0 - abs(sin(h * 1.2)), 6.0);
    b = 0.5 + 0.5 * sin(h * 0.5);
  } else { // bands: soft stripes drifting and bending, a few seconds per stripe
    float y = p.y + 0.18 * sin(p.x * 2.2 + u_t * 0.2) + 0.1 * sin(p.x * 5.1 - u_t * 0.13 + 1.3);
    a = 0.4 * smoothstep(0.3, 0.7, 0.5 + 0.5 * sin(y * 7.0 - u_t * 0.3));
    b = 0.5 + 0.5 * sin(y * 3.0 + u_t * 0.1);
  }
  vec3 c = mix(u_canvas, u_accent2, 0.16 * b);
  c = mix(c, u_accent, a);
  c = mix(c, u_ink, 0.1 * a * a);
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); // fixed dither against banding
  o = vec4(c + (n - 0.5) / 255.0, 1.0);
}`;

  const swatch = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  swatch.canvas.width = swatch.canvas.height = 1;
  const probe = document.createElement("span");
  const read = (name) => { // resolve any CSS colour (hex, color-mix, light-dark) to 0..1 rgb
    probe.style.color = `var(${name})`;
    root.append(probe);
    swatch.fillStyle = "#000";
    swatch.fillStyle = getComputedStyle(probe).color;
    probe.remove();
    swatch.fillRect(0, 0, 1, 1);
    return [...swatch.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => v / 255);
  };
  const palette = {};
  const readPalette = () => Object.assign(palette, { u_canvas: read("--c-canvas"), u_accent: read("--c-accent"), u_accent2: read("--c-accent-2"), u_ink: read("--c-ink") });

  let gl = null, program = null, t = pinned ?? (still ? STILL_T : 0), last = 0, raf = 0, lost = false, onScreen = true;

  function setup() {
    gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) return false;
    program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    readPalette();
    return true;
  }
  function draw(time) {
    if (!gl || lost) return;
    const ratio = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(gl.getUniformLocation(program, "u_res"), w, h);
    gl.uniform1f(gl.getUniformLocation(program, "u_t"), time);
    gl.uniform1i(gl.getUniformLocation(program, "u_f"), field);
    for (const [name, rgb] of Object.entries(palette)) gl.uniform3fv(gl.getUniformLocation(program, name), rgb);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tick(now) {
    raf = 0;
    t += Math.min((now - last) / 1000, 0.1); // a pause never makes the field jump
    last = now;
    draw(t);
    raf = requestAnimationFrame(tick);
  }
  function sync() { // one place decides whether the loop runs
    cancelAnimationFrame(raf);
    raf = 0;
    if (!gl || lost) return;
    draw(t);
    if (pinned === null && !still && onScreen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }

  canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); lost = true; cancelAnimationFrame(raf); canvas.removeAttribute("data-fx-ready"); });
  canvas.addEventListener("webglcontextrestored", () => { lost = false; if (setup()) { canvas.toggleAttribute("data-fx-ready", true); sync(); } });
  if (!setup()) return; // no WebGL2: the canvas stays hidden and the poster behind it shows
  canvas.toggleAttribute("data-fx-ready", true);
  new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); }).observe(canvas);
  document.addEventListener("visibilitychange", sync);
  new ResizeObserver(() => draw(t)).observe(canvas);
  new MutationObserver(() => { readPalette(); sync(); }).observe(root, { attributes: true }); // a theme switch
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { readPalette(); sync(); });
  window.fxHero = { frame(time) { cancelAnimationFrame(raf); raf = 0; t = Number(time); draw(t); return t; } };
})();
