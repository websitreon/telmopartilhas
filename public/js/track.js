// Percurso gráfico em perspetiva. As distâncias pertencem à animação.
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));

function track(ctx, w, h, travel) {
  const focal = Math.max(0.69 * w, 0.81 * h),
    horizon = h * 0.449;
  const distance = travel * 166;
  const bend = (z) => 6 * Math.sin(z * 0.041) - 3 * Math.cos(z * 0.077);
  const x0 = bend(distance);
  const yaw = (bend(distance + 14) - x0) / 14;
  function point(z) {
    const k = focal / (z - distance);
    return {
      x: w * 0.5 + (bend(z) - x0 - yaw * (z - distance)) * k,
      y: horizon + 2.25 * k,
      k,
    };
  }
  const sky = ctx.createRadialGradient(
    w * 0.52,
    horizon,
    0,
    w * 0.52,
    horizon,
    Math.max(w, h) * 0.63,
  );
  sky.addColorStop(0, "#b3f6eb");
  sky.addColorStop(0.075, "#287e80");
  sky.addColorStop(0.32, "#09242d");
  sky.addColorStop(1, "#02060b");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const poly = (color, ...coords) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2)
      ctx.lineTo(coords[i], coords[i + 1]);
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = "#061219";
  ctx.fillRect(0, horizon, w, h);
  // Pórticos, rails e faixas partilham a projeção da estrada.
  function gate({ x, y, k }, finish) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    const line = (color, width) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(-7, -5.1);
      ctx.lineTo(-5.4, -6.7);
      ctx.lineTo(5.4, -6.7);
      ctx.lineTo(7, -5.1);
      ctx.lineTo(7, 0);
      ctx.stroke();
    };
    line("#041017", 0.98);
    line("#08636a", 0.19);
    line("#54ffea", 0.06);
    ctx.fillStyle = "#06141c";
    ctx.fillRect(-3.9, -7.3, 7.8, 1.2);
    ctx.fillStyle = "#fff";
    ctx.font = "italic 900 .75px Arial,sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(finish ? "TELMO PARTILHAS" : "RALLYCROSS", 0, -6.44, 7.2);
    ctx.restore();
  }
  const near = distance + Math.max(0.45, (1.65 * focal) / h);
  for (let z = Math.floor(distance) + 116; z > near; z--) {
    const a = point(z),
      b = point(Math.max(z - 1, near));
    ctx.globalAlpha = clamp((distance + 116 - z) / 84);
    function band(left, right, color) {
      poly(
        color,
        a.x + left * a.k,
        a.y,
        a.x + right * a.k,
        a.y,
        b.x + right * b.k,
        b.y + 1,
        b.x + left * b.k,
        b.y + 1,
      );
    }
    band(-7, 7, z % 6 < 3 ? "#14242d" : "#162730");
    for (const side of [-1, 1]) {
      band(side * 5.2, side * 5.27, "#b7fff8");
      band(side * 5.35, side * 5.95, z % 6 < 3 ? "#e56b22" : "#f9f2da");
      band(side * 3.1, side * 3.42, "#11212b");
      if (z % 8 < 3) band(side * 2.7, side * 2.76, "#7c9da1");
      const ax = a.x + side * 6.4 * a.k,
        bx = b.x + side * 6.4 * b.k;
      for (const [low, high, c] of [
        [0, 1.05, "#081921"],
        [0.82, 0.94, "#15e1cf"],
        [0.12, 0.16, "#577584"],
      ]) {
        poly(
          c,
          ax,
          a.y - low * a.k,
          bx,
          b.y - low * b.k,
          bx,
          b.y - high * b.k,
          ax,
          a.y - high * a.k,
        );
      }
      if (z % 4 === 0) {
        ctx.fillStyle = "#36e9de";
        ctx.fillRect(ax, a.y - a.k * 2.7, 0.065 * a.k, 1.7 * a.k);
        ctx.fillStyle = "#ffae52";
        ctx.fillRect(ax, a.y - a.k * 2.7, 0.1 * a.k, 0.36 * a.k);
      }
    }
    if (z === 150 || z === 151)
      for (let j = -5; j < 5; j++)
        band(j, j + 1, (j + z) % 2 ? "#eee" : "#101214");
    if (z % 30 === 0 && z <= 150) gate(a, z === 150);
  }
  ctx.globalAlpha = 1;
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "#02070c9c");
  shade.addColorStop(0.48, "#0000");
  shade.addColorStop(0.8, "#0000");
  shade.addColorStop(1, "#010509ab");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
}

export function runTrack(photo, target) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function arrive() {
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: "instant", block: "start" });
  }
  if (
    motion.matches ||
    !photo.complete ||
    !photo.naturalWidth ||
    !window.HTMLDialogElement
  )
    return arrive();
  const layer = document.createElement("dialog");
  layer.className = "track-run";
  layer.setAttribute("aria-label", "Entrada na pista");
  layer.innerHTML =
    '<canvas aria-hidden="true"></canvas><div class="run-progress"></div><button class="skip-run">Saltar animação →</button>';
  const canvas = layer.firstChild,
    ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return arrive();
  const startRect = photo.getBoundingClientRect();
  const lousada = photo.closest(".hero").dataset.shot === "rx4";
  const clock = performance.now();
  let frame, timer;
  function close() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    motion.removeEventListener("change", close);
    if (!layer.isConnected) return;
    layer.close();
    layer.remove();
    arrive();
  }
  layer.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  layer.lastChild.onclick = close;
  document.body.append(layer);
  layer.showModal();
  motion.addEventListener("change", close);
  timer = setTimeout(close, 4500);
  function paint(now) {
    const t = clamp((now - clock) / 3600);
    if (t >= 1) return close();
    const scale = Math.min(
      1.5,
      devicePixelRatio,
      1600 / innerWidth,
      1400 / innerHeight,
    );
    const w = Math.round(innerWidth * scale),
      h = Math.round(innerHeight * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.fillStyle = "#070a0d";
    ctx.fillRect(0, 0, w, h);
    if (t > 0.12) track(ctx, w, h, Math.pow(clamp((t - 0.12) / 0.81), 1.25));
    if (t < 0.29) {
      const p = clamp(t / 0.29),
        zoom = 1 + 2.15 * p * p * p;
      const width =
        photo.naturalWidth *
        Math.max(
          startRect.width / photo.naturalWidth,
          startRect.height / photo.naturalHeight,
          w / scale / photo.naturalWidth,
          h / scale / photo.naturalHeight,
        ) *
        scale;
      const height = (width * photo.naturalHeight) / photo.naturalWidth;
      const x = (startRect.left + startRect.width / 2) * scale;
      const y = (startRect.top + startRect.height / 2) * scale;
      ctx.globalAlpha = 1 - ease((t - 0.12) / 0.17);
      ctx.drawImage(
        photo,
        x + (w / 2 - x) * p - width * zoom * (0.5 + (lousada ? 0.078 : 0) * p),
        Math.max(
          h - height * zoom,
          Math.min(
            0,
            y +
              (h / 2 - y) * p -
              height * zoom * (0.5 + (lousada ? 0.044 : 0) * p),
          ),
        ),
        width * zoom,
        height * zoom,
      );
      ctx.globalAlpha = 1;
    }
    if (t > 0.82) layer.style.opacity = 1 - ease((t - 0.82) / 0.18);
    layer.querySelector(".run-progress").style.transform = "scaleX(" + t + ")";
    frame = requestAnimationFrame(paint);
  }
  // Preparar as galerias por detrás da pista antes da saída.
  target.scrollIntoView({ behavior: "instant", block: "start" });
  paint(clock);
}
