// Cada etapa ocupa uma altura de ecrã. O scroll nativo move a câmara pelo túnel.
export function openTrack(shots, start, inspect) {
  const box = document.createElement("dialog");
  box.id = "track";
  box.setAttribute("aria-label", "Na pista · Telmo Partilhas");
  const arrow =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 12h18m-7-7 7 7-7 7"/></svg>';
  box.innerHTML = `
    <div class="tunnel" aria-hidden="true">
      <div class="rig"><div class="road"></div><div class="roof"></div><div class="wall left"></div><div class="wall right"></div></div>
    </div>
    <div class="route" tabindex="0" aria-label="Percurso fotográfico"></div>
    <div class="tour-bar"><div><img src="/assets/mark.png" alt="Telmo Partilhas"> <strong>NA PISTA</strong></div><span class="guide">Desliza na vertical ou usa as setas</span><button class="leave">Sair &nbsp; ×</button></div>
    <div class="tour-hud">
      <div class="tour-info" aria-live="polite" aria-atomic="true"><small></small><h2></h2></div>
      <div class="tour-nav"><button aria-label="Etapa anterior">${arrow}</button><button class="inspect">Ver fotografia</button><button aria-label="Etapa seguinte">${arrow}</button></div>
      <div class="tour-links"><a href="/galeria">Galeria</a><a href="/classificacoes#direto">Tempos em pista</a></div>
    </div>`;
  const el = (s) => box.querySelector(s);
  const route = el(".route"),
    rig = el(".rig"),
    back = el(".tour-nav button"),
    next = el(".tour-nav button:last-child");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const panels = shots.map(({ src }, i) => {
    const panel = document.createElement("div");
    panel.className = "gate";
    panel.innerHTML = '<span></span><img alt=""><i></i>';
    panel.firstChild.textContent = "RX  /  0" + (i + 1);
    panel.querySelector("img").src = src;
    rig.append(panel);
    route.append(document.createElement("div"));
    return panel;
  });
  document.body.append(box);
  box.showModal();
  let active = -1,
    frame;
  function paint() {
    const pos = route.scrollTop / Math.max(1, route.clientHeight);
    const current = Math.min(shots.length - 1, Math.max(0, Math.round(pos)));
    panels.forEach((p, i) => {
      const d = reduced.matches ? current - i : pos - i;
      p.style.transform = "translateZ(" + d * 110 + "vmax)";
      p.style.opacity = Math.max(0, Math.min(1, 1.55 - d * 2.7, 1 + d * 1.35));
    });
    rig.style.setProperty(
      "--shift",
      reduced.matches ? "0px" : pos * 110 + "vmax",
    );
    if (current === active) return;
    active = current;
    el(".tour-info small").textContent =
      "ETAPA 0" + (active + 1) + " / 0" + shots.length;
    el(".tour-info h2").textContent = shots[active].title;
    back.disabled = active === 0;
    next.disabled = active === shots.length - 1;
  }
  function go(to, instant = false) {
    const dest = Math.min(shots.length - 1, Math.max(0, to));
    route.scrollTo({
      top: dest * route.clientHeight,
      behavior: instant || reduced.matches ? "instant" : "smooth",
    });
    paint();
  }
  route.onscroll = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
  };
  // Um gesto curto percorre uma etapa, independentemente da altura do ecrã.
  let drag;
  route.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = { id: e.pointerId, from: active, y: e.clientY };
    route.setPointerCapture(e.pointerId);
    route.style.scrollSnapType = "none";
  };
  route.onpointermove = (e) => {
    if (drag?.id !== e.pointerId || reduced.matches) return;
    const h = route.clientHeight,
      delta = (drag.y - e.clientY) * 1.6;
    route.scrollTop = drag.from * h + Math.max(-h, Math.min(h, delta));
  };
  route.onpointercancel = route.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    const delta = drag.y - e.clientY;
    const step =
      e.type === "pointerup" && Math.abs(delta) > 42 ? Math.sign(delta) : 0;
    const dest = drag.from + step;
    drag = null;
    route.style.scrollSnapType = "";
    go(dest);
  };
  back.onclick = () => go(active - 1);
  next.onclick = () => go(active + 1);
  el(".leave").onclick = () => box.close();
  el(".inspect").onclick = () => {
    box.close();
    inspect(active);
  };
  box.onkeydown = (e) => {
    const jump = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -1,
      ArrowDown: 1,
      PageUp: -1,
      PageDown: 1,
    }[e.key];
    if (jump) {
      e.preventDefault();
      go(active + jump);
    }
  };
  box.onpointermove = (e) => {
    if (e.pointerType !== "mouse" || reduced.matches) return;
    rig.style.transform =
      "rotateY(" +
      (e.clientX / box.clientWidth - 0.5) * -5 +
      "deg) rotateX(" +
      (e.clientY / box.clientHeight - 0.5) * 4 +
      "deg)";
  };
  const resize = () => go(active, true);
  window.addEventListener("resize", resize);
  box.onclose = () => {
    window.removeEventListener("resize", resize);
    cancelAnimationFrame(frame);
    box.remove();
  };
  go(start, true);
  route.focus({ preventScroll: true });
  if (!reduced.matches)
    rig.animate(
      [{ transform: "translateZ(-65vmax)" }, { transform: "translateZ(0)" }],
      { duration: 900, easing: "cubic-bezier(.17,.75,.2,1)" },
    );
}
