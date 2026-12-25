// Lousada 2025, interpretação aproximada da vista aérea do circuito renovado.
// Referência geométrica: Auto News, artigo 73311. Sem imagens externas.
// Volta normal, sem o desvio da Joker. Coordenadas locais, não telemetria.
const knots = [
  [855, 256],
  [1190, 425],
  [1470, 568],
  [1590, 657],
  [1620, 765],
  [1560, 838],
  [1400, 878],
  [965, 885],
  [470, 888],
  [308, 851],
  [228, 755],
  [237, 628],
  [292, 524],
  [200, 429],
  [267, 343],
  [443, 298],
  [558, 311],
  [704, 429],
  [823, 523],
  [893, 615],
  [1005, 666],
  [1123, 657],
  [1180, 614],
  [1148, 561],
  [994, 498],
  [858, 405],
  [764, 301],
  [736, 254],
  [775, 231],
];
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (t) => t * t * (3 - 2 * t);
const loop = (i, n) => ((i % n) + n) % n;
const route = [];
let length = 0,
  duration = 0;
function build() {
  // Catmull-Rom com reamostragem a intervalos de distância constantes.
  const dense = [];
  for (let i = 0; i < knots.length; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(
      (j) => knots[loop(i + j, knots.length)],
    );
    for (let n = 0; n < 80; n++) {
      const t = n / 80;
      const at = (k) =>
        b[k] +
        0.5 *
          t *
          (c[k] -
            a[k] +
            t *
              (2 * a[k] -
                5 * b[k] +
                4 * c[k] -
                d[k] +
                t * (3 * b[k] - a[k] - 3 * c[k] + d[k])));
      const x = at(0) * 0.155,
        y = at(1) * 0.233,
        prev = dense.at(-1);
      if (prev) length += Math.hypot(x - prev.x, y - prev.y);
      dense.push({ x, y, s: length, dirt: i >= 7 && i < 17 });
    }
  }
  let j = 0;
  for (let s = 0; s < Math.floor(length); s++) {
    while (dense[j].s < s) j++;
    const p = dense[j],
      q = dense[j - 1] || p,
      f = (p.s - s) / (p.s - q.s || 1);
    route.push({
      x: p.x + (q.x - p.x) * f,
      y: p.y + (q.y - p.y) * f,
      dirt: p.dirt,
    });
  }
  length = route.length;
  for (let i = 0; i < length; i++) {
    const a = sample(i - 2),
      b = sample(i + 2),
      p = route[i];
    p.angle = Math.atan2(b.y - a.y, b.x - a.x);
    p.nx = -Math.sin(p.angle);
    p.ny = Math.cos(p.angle);
  }
  for (let i = 0; i < length; i++) {
    const delta = sample(i + 10).angle - sample(i - 6).angle;
    route[i].time = duration;
    duration +=
      1 +
      Math.min(5, Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) * 2.5);
  }
}
function sample(i) {
  return route[loop(i, length)];
}
function track(ctx, w, h, travel) {
  if (!length) build();
  let i = 0;
  const time = travel * duration;
  while (i < length - 1 && route[i + 1].time < time) i++;
  const p = sample(i),
    q = sample(i + 1),
    f = (time - p.time) / ((route[i + 1]?.time ?? duration) - p.time);
  const x = p.x + (q.x - p.x) * f,
    y = p.y + (q.y - p.y) * f;
  const ahead = sample(i + 6),
    next = sample(i + 7);
  const yaw = Math.atan2(
    ahead.y + f * (next.y - ahead.y) - y,
    ahead.x + f * (next.x - ahead.x) - x,
  );
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw),
    focus = Math.max(w * 0.59, h * 0.6),
    horizon = h * 0.46;
  function poly(color, ...points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let k = 0; k < points.length; k += 2)
      ctx.lineTo(points[k], points[k + 1]);
    ctx.closePath();
    ctx.fill();
  }
  function gradient(top, bottom, ...colors) {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    colors.forEach((c, j) => g.addColorStop(j / (colors.length - 1), c));
    return g;
  }
  ctx.fillStyle = gradient(0, horizon, "#447baa", "#9fcceb", "#fff2cf");
  ctx.fillRect(0, 0, w, horizon + 1);
  for (let row = 0; row < 3; row++) {
    ctx.fillStyle = ["#7b9394", "#566f65", "#304b3b"][row];
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let u = 0; u <= w + 5; u += 4) {
      const theta = yaw + Math.atan((u - w * 0.5) / focus);
      ctx.lineTo(
        u,
        horizon -
          h *
            (0.125 -
              row * 0.033 +
              0.03 * Math.sin(theta * 6 + row) +
              0.012 * Math.cos(theta * 17) +
              0.004 * Math.sin(theta * 189 + row) +
              0.007 * Math.sin(theta * 79 + row) * Math.cos(theta * 127) +
              0.005 * Math.sin(theta * 311)),
      );
    }
    ctx.lineTo(w, horizon + 1);
    ctx.fill();
  }
  ctx.fillStyle = gradient(horizon, h, "#b8a575", "#8a853f", "#58552c");
  ctx.fillRect(0, horizon, w, h);
  // Casas ao fundo, em posições fixas no horizonte.
  for (let m = 0; m < 180; m++) {
    const angle = (m * 2 * Math.PI) / 180 - yaw;
    if (Math.cos(angle) < 0.3) continue;
    const u = w / 2 + Math.tan(angle) * focus;
    if (u < 0 || u > w) continue;
    const v = horizon - h * (0.012 + 0.027 * Math.sin(m * 1.72) ** 2);
    const k = h * (0.006 + 0.008 * Math.cos(m * 6.8) ** 2);
    ctx.fillStyle = m % 2 ? "#ddd4bd" : "#c6b59b";
    ctx.fillRect(u, v, k * 1.8, k);
    poly(
      "#935946",
      u - k * 0.12,
      v,
      u + k * 0.4,
      v - k * 0.38,
      u + k * 1.4,
      v - k * 0.38,
      u + 2 * k,
      v,
    );
    ctx.fillStyle = "#504b46";
    ctx.fillRect(u + k * 0.35, v + k * 0.2, k * 0.32, k * 0.46);
  }
  function slice(n) {
    const a = sample(n),
      dx = a.x - x,
      dy = a.y - y;
    return {
      z: dx * cos + dy * sin,
      side: dy * cos - dx * sin,
      nx: a.ny * cos - a.nx * sin,
      nz: a.nx * cos + a.ny * sin,
    };
  }
  // Projeção das duas margens, com plano de corte junto à câmara.
  function project(s, r, up = 0) {
    const k = focus / Math.max(0.25, s.z + r * s.nz);
    return [w * 0.5 + (s.side + s.nx * r) * k, horizon + (1.65 - up) * k];
  }
  let end = i + 2;
  while (end < i + 144 && slice(end + 1).z > slice(end).z) end++;
  for (let n = end; n > i; n--) {
    const a = slice(n),
      b = slice(n - 1),
      idx = loop(n, length),
      dirt = sample(n).dirt;
    function strip(lo, hi, color, low = 0, high = 0) {
      poly(
        color,
        ...project(a, lo, low),
        ...project(a, hi, high),
        ...project(b, hi, high),
        ...project(b, lo, low),
      );
    }
    const tone = (idx * 47) % 5;
    strip(-8, 8, dirt ? "#c79358" : "#7e7c68");
    strip(
      -6,
      6,
      dirt
        ? "rgb(" + (206 + tone) + "," + (150 + tone) + ",82)"
        : "rgb(" + (76 + tone) + "," + (76 + tone) + "," + (78 + tone) + ")",
    );
    for (let side of [-1, 1]) {
      strip(side * 0.83, side * 1.35, "#20171032");
      strip(side * 2.35, side * 2.55, "#1c130e20");
      if (!dirt) strip(side * 5.36, side * 5.48, "#ede7d4");
      strip(side * 5.52, side * 6.05, idx % 4 < 2 ? "#b93d2f" : "#eec04e");
      const r = side * 7.7;
      if (idx < 155 || idx > length - 20 || side < 0) {
        strip(r, r, idx % 12 < 6 ? "#ddd7c8" : "#c6bfad", 0, 0.95);
        strip(r, r, "#665e56", 0, 0.12);
        strip(r, r, "#343c4080", 0.95, 3.1);
        strip(r, r, "#222831", 3.04, 3.1);
        if (idx % 4 === 0 && a.z > 0) {
          const base = project(a, r, 0.95),
            top = project(a, r, 3.2);
          ctx.fillStyle = "#343943";
          ctx.fillRect(
            top[0],
            top[1],
            Math.max(0.7, (base[1] - top[1]) * 0.034),
            base[1] - top[1],
          );
        }
        if (a.z < 38)
          for (let j = 1; j <= 6; j++)
            strip(r, r, "#10192480", 0.95 + j * 0.3, 0.964 + j * 0.3);
        if (side < 0 && idx < 128) {
          strip(-10, -15, "#657787", 1, 5);
          for (let j = 0; j < 5; j++)
            strip(
              -10 - j,
              -10.65 - j,
              ["#e2af6c", "#353742", "#cd5b3e", "#d1d1cb"][(idx * 3 + j) % 4],
              1 + j * 0.8,
              1.52 + j * 0.8,
            );
        }
      }
    }
    if (idx === 0 || idx === 1)
      for (let k = -6; k < 6; k++)
        strip(k, k + 1, (idx + k) % 2 ? "#181c22" : "#f9f8ef");
    if ([0, 65, 136].includes(idx) && a.z > 1) {
      const [cx, cy] = project(a, 0),
        k = focus / a.z;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k, k);
      ctx.strokeStyle = "#24262b";
      ctx.lineWidth = 0.21;
      ctx.beginPath();
      ctx.moveTo(-7.6, 0);
      ctx.lineTo(-7.6, -5);
      ctx.quadraticCurveTo(0, -7.3, 7.6, -5);
      ctx.lineTo(7.6, 0);
      ctx.stroke();
      ctx.fillStyle = "#101826";
      ctx.fillRect(-6, -6.45, 12, 1.1);
      ctx.fillStyle = "#1ad4bc";
      ctx.fillRect(-6, -5.43, 12, 0.1);
      ctx.textAlign = "center";
      ctx.font = "900 .7px Arial";
      ctx.fillStyle = "#fff";
      ctx.fillText("EURO RX OF PORTUGAL", 0, -5.68);
      ctx.fillStyle = "#b4221e";
      ctx.font = "900 .95px Arial";
      ctx.fillText("L O U S A D A", 0, -6.59);
      ctx.restore();
    }
  }
  const vignette = ctx.createRadialGradient(
    w / 2,
    horizon,
    0,
    w / 2,
    horizon,
    0.6 * Math.hypot(w, h),
  );
  vignette.addColorStop(0, "#fff2cd13");
  vignette.addColorStop(0.4, "#0000");
  vignette.addColorStop(1, "#04111e94");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
  // Capô e mapa independente da orientação da câmara.
  const lip = h * 0.902;
  poly(
    gradient(lip, h, "#394653", "#080e15", "#151920"),
    0,
    h,
    0,
    lip + h * 0.032,
    w * 0.21,
    lip,
    w * 0.79,
    lip,
    w,
    lip + h * 0.032,
    w,
    h,
  );
  for (const s of [-1, 1])
    poly(
      "#10bfae",
      w * (0.5 + s * 0.31),
      lip,
      w * (0.5 + s * 0.36),
      lip,
      w * (0.5 + s * 0.46),
      h,
      w * (0.5 + s * 0.39),
      h,
    );
  const size = Math.max(86, Math.min(w * 0.28, h * 0.28, 230)),
    unit = size / 270;
  ctx.save();
  ctx.translate(w * 0.04, h * 0.045);
  ctx.fillStyle = "#08131dde";
  ctx.fillRect(0, 0, size, size * 0.92);
  ctx.scale(unit, unit);
  ctx.translate(-6, -26);
  ctx.beginPath();
  for (let j = 0; j < length; j += 2) ctx.lineTo(route[j].x, route[j].y);
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#c2d0d5";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 10, 0, Math.PI * 2);
  ctx.fillStyle = "#14efcd";
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#fff";
  ctx.font = "bold " + Math.round(size * 0.083) + "px Arial";
  ctx.textAlign = "center";
  ctx.fillText(
    "LOUSADA  /  " + (p.dirt ? "TERRA" : "ASFALTO"),
    w * 0.04 + size / 2,
    h * 0.045 + size * 0.85,
  );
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
  timer = setTimeout(close, 17800);
  function paint(now) {
    const t = clamp((now - clock) / 16600);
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
    if (t > 0.026) track(ctx, w, h, clamp((t - 0.026) / 0.953));
    if (t < 0.064) {
      const p = clamp(t / 0.064),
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
      ctx.globalAlpha = 1 - ease(clamp((t - 0.026) / 0.038));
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
    if (t > 0.961) layer.style.opacity = 1 - ease(clamp((t - 0.961) / 0.039));
    layer.querySelector(".run-progress").style.transform = "scaleX(" + t + ")";
    frame = requestAnimationFrame(paint);
  }
  // Preparar as galerias por detrás da pista antes da saída.
  target.scrollIntoView({ behavior: "instant", block: "start" });
  paint(clock);
}
