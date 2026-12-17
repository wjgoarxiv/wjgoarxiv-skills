// effects.js: moves the light of the one data-fx-pointer element to the pointer. Load with defer.
// It does nothing unless <html data-fx> lists "pointer", and nothing under reduced motion.
(() => {
  const listed = (document.documentElement.dataset.fx ?? "").split(/\s+/u).includes("pointer");
  const target = document.querySelector("[data-fx-pointer]");
  if (!listed || !target || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let frame = 0;
  target.addEventListener("pointermove", (event) => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const box = target.getBoundingClientRect();
      target.style.setProperty("--fx-x", ((event.clientX - box.left) / box.width).toFixed(3));
      target.style.setProperty("--fx-y", ((event.clientY - box.top) / box.height).toFixed(3));
    });
  });
})();
