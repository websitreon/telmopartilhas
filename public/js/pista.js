// Só o título acompanha o movimento. A fotografia mantém a resolução de apresentação.
export function drive(hero) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const title = hero.querySelector(".headline");
  const words = title.querySelector("h1");
  function fit() {
    words.dataset.title = words.textContent;
    words.setAttribute("aria-label", words.textContent);
    words.style.scale = Math.min(
      1,
      (hero.clientWidth * 0.91) / Math.max(1, words.scrollWidth),
    );
  }
  const resize = new ResizeObserver(fit);
  resize.observe(words);
  resize.observe(hero);
  new MutationObserver(fit).observe(words, { subtree: true, childList: true });
  fit();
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
      title.style.transform = "";
      words.style.removeProperty("--shine");
      return;
    }
    const depth = Math.min(1, travel * 1.8);
    const shift = (y * 4 + depth * 25).toFixed(2);
    title.style.transform =
      `perspective(${Math.max(800, rect.width * 1.2)}px) ` +
      `translate3d(${-x * 1.8}%, ${shift}%, 0) ` +
      `rotateY(${x * 8}deg) rotateX(${y * 9 + depth * 12}deg) scale(${1 - depth * 0.09})`;
    words.style.setProperty("--shine", 50 + x * 48 + "%");
  }
  function schedule() {
    if (!tick) tick = requestAnimationFrame(draw);
  }
  hero.addEventListener("pointermove", (e) => {
    if (reduced.matches) return;
    const r = hero.getBoundingClientRect();
    x = 1 - (2 * (e.clientX - r.left)) / r.width;
    y = 1 - (2 * (e.clientY - r.top)) / r.height;
    schedule();
  });
  function reset() {
    x = y = 0;
    schedule();
  }
  hero.addEventListener("pointerleave", reset);
  hero.addEventListener("pointercancel", reset);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  reduced.addEventListener("change", schedule);
  draw();
}

import { runTrack } from "./track.js?v=46";
const entrance = document.querySelector("#enter-grid");
entrance?.addEventListener("click", (event) => {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey ||
    event.button
  )
    return;
  event.preventDefault();
  runTrack(
    document.querySelector("#cover"),
    document.querySelector("#content"),
  );
});
