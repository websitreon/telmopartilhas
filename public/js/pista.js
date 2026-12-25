// A distância percorrida na página controla a câmara. O scroll permanece nativo.
export function drive(hero) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const scene = hero.querySelector(".scene"),
    title = hero.querySelector(".headline");
  const words = title.querySelector("h1");
  function fit() {
    words.style.scale = Math.min(
      1,
      (hero.clientWidth * 0.91) / Math.max(1, words.scrollWidth),
    );
  }
  new ResizeObserver(fit).observe(words);
  document.fonts.ready.then(fit);
  let tick,
    x = 0,
    y = 0;
  function draw() {
    tick = 0;
    const rect = hero.getBoundingClientRect();
    if (rect.bottom < -20 && !reduced.matches) return;
    const travel = Math.max(0, Math.min(1, -rect.top / rect.height));
    if (reduced.matches) {
      scene.style.transform = title.style.transform = "";
      return;
    }
    scene.style.transform =
      "translate3d(" +
      x * 0.9 +
      "%, " +
      (travel * 22 + y * 0.65) +
      "%, " +
      travel * 22 +
      "vmax) rotateY(" +
      -x * 0.85 +
      "deg) rotateX(" +
      y * 0.55 +
      "deg)";
    title.style.transform =
      "translate3d(" +
      -x * 2 +
      "%, " +
      (y * 2 - travel * 75) +
      "%, 0) scale(" +
      (1 - travel * 0.17) +
      ")";
  }
  function schedule() {
    if (!tick) tick = requestAnimationFrame(draw);
  }
  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || reduced.matches) return;
    const r = hero.getBoundingClientRect();
    x = 1 - (2 * (e.clientX - r.left)) / r.width;
    y = 1 - (2 * (e.clientY - r.top)) / r.height;
    schedule();
  });
  hero.addEventListener("pointerleave", () => {
    x = y = 0;
    schedule();
  });
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  reduced.addEventListener("change", schedule);
  draw();
}
