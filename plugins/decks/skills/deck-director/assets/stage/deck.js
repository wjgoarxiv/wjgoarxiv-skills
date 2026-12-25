// Paging: #1 is the first slide; arrows, space, Page Up/Down, Home and End move.
(() => {
  const slides = [...document.querySelectorAll(".deck > .slide")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let at = -1;

  // <b data-count>1,240</b> runs up to its own text in 0.3 s. The text in the file is the final
  // value, and every way out of the animation puts exactly that text back.
  const counting = new Map();
  const settle = () => {
    for (const [el, run] of counting) {
      cancelAnimationFrame(run.frame);
      el.textContent = run.text;
    }
    counting.clear();
  };
  const count = (el) => {
    const text = el.textContent;
    const m = text.match(/\d[\d,]*(?:\.\d+)?/);
    if (!m || still.matches) return;
    const end = Number(m[0].replaceAll(",", ""));
    const digits = (m[0].split(".")[1] ?? "").length;
    const run = { text, frame: 0 };
    counting.set(el, run);
    const t0 = performance.now();
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / 300);
      if (k === 1) {
        el.textContent = text;
        counting.delete(el);
        return;
      }
      const now = (end * k).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: m[0].includes(",") });
      el.textContent = text.replace(m[0], now);
      run.frame = requestAnimationFrame(tick);
    };
    tick();
  };

  const show = (n) => {
    const next = Math.max(0, Math.min(slides.length - 1, n));
    if (next === at) return;
    settle();
    at = next;
    slides.forEach((s, i) => {
      s.classList.toggle("on", i === at);
      const marks = [...s.querySelectorAll("[data-at]")];
      for (const v of s.querySelectorAll("video")) {
        // <div data-at="2.5"> comes up 2.5 s into the film of its page. Without the film it is simply there.
        const mark = (all) => marks.forEach((m) => m.classList.toggle("later", !all && v.currentTime < Number(m.dataset.at)));
        v.ontimeupdate = v.onended = () => mark(still.matches || i !== at || v.ended);
        if (i === at) {
          v.currentTime = 0;
          mark(still.matches);
          v.play().catch(() => mark(true));
        } else {
          v.pause();
          mark(true);
        }
      }
    });
    slides[at].querySelectorAll("[data-count]").forEach(count);
    if (location.hash !== `#${at + 1}`) history.replaceState(null, "", `#${at + 1}`);
  };
  const fromHash = () => show((parseInt(location.hash.slice(1), 10) || 1) - 1);
  const fit = () => document.documentElement.style.setProperty("--fit", Math.min(innerWidth / 1280, innerHeight / 720));

  addEventListener("hashchange", fromHash);
  addEventListener("resize", fit);
  addEventListener("beforeprint", settle);
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea, [contenteditable]")) return;
    const to = { ArrowRight: at + 1, ArrowDown: at + 1, PageDown: at + 1, " ": at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, PageUp: at - 1, Home: 0, End: slides.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    show(to);
  });
  fit();
  fromHash();
})();
