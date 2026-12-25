// Lousada 2025, interpretação aproximada da vista aérea do circuito renovado.
// Referência geométrica: Auto News, artigo 73311. Sem imagens externas.
// Volta normal, sem o desvio da Joker. Coordenadas locais, não telemetria.
// Eixo da pista sobre a referência aérea de 1376 × 860, do pórtico de partida em diante.
const knots = [
  [541, 149],
  [625, 191],
  [866, 311],
  [1104, 429],
  [1165, 479],
  [1166, 563],
  [1095, 618],
  [967, 634],
  [691, 635],
  [346, 636],
  [227, 617],
  [165, 553],
  [174, 466],
  [215, 391],
  [192, 351],
  [138, 310],
  [178, 249],
  [264, 218],
  [368, 212],
  [436, 233],
  [506, 304],
  [590, 367],
  [644, 440],
  [713, 472],
  [800, 468],
  [844, 440],
  [824, 411],
  [754, 382],
  [634, 307],
  [556, 225],
  [516, 186],
  [508, 165],
];
const photos = {};
function prepare() {
  for (const id of ["lousada-1912", 3, 6, 9, 0]) {
    if (photos[id]) continue;
    const img = new Image();
    img.src =
      "/assets/rx/" + id + ".webp" + (id === "lousada-1912" ? "?v=41" : "");
    photos[id] = img;
  }
}
function ready(id) {
  const img = photos[id];
  return img?.complete && img.naturalWidth ? img : null;
}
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
      // Compensação aproximada da perspetiva da fotografia oblíqua.
      const depth = 1 + (at(1) - 395) * 0.00057,
        x = 135 + ((at(0) - 688) * 0.224) / depth,
        y = 122 + ((at(1) - 395) * 0.335) / depth,
        prev = dense.at(-1);
      if (prev) length += Math.hypot(x - prev.x, y - prev.y);
      dense.push({ x, y, s: length, dirt: i >= 8 && i < 20, landmark: i });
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
      landmark: p.landmark,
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
let skyline;
function panorama(mountain, arch) {
  if (skyline) return skyline;
  skyline = document.createElement("canvas");
  skyline.width = 4536;
  skyline.height = 394;
  const c = skyline.getContext("2d");
  // Mistura dos planos ao longe e das casas à esquerda do pórtico.
  for (let n = 0; n < 6; n++) {
    c.save();
    c.translate((n + (n % 2)) * 756, 0);
    c.scale(n % 2 ? -1 : 1, 1);
    c.drawImage(mountain, 110, 0, 756, 325, 0, 0, 756, 394);
    c.restore();
  }
  const ridge = document.createElement("canvas");
  ridge.width = 476;
  ridge.height = 348;
  const r = ridge.getContext("2d");
  // O poste à esquerda fica fora da textura repetida.
  r.drawImage(arch, 0, 277, 222, 348, 0, 0, 250, 348);
  r.drawImage(arch, 268, 277, 208, 348, 250, 0, 226, 348);
  r.globalCompositeOperation = "destination-out";
  for (let col = 0; col < 476; col++) {
    const edge = col < 250 ? 154 - col * 0.077 : 137 - (col - 250) * 0.16;
    const fade = r.createLinearGradient(0, edge - 10, 0, edge + 18);
    fade.addColorStop(0, "white");
    fade.addColorStop(1, "transparent");
    r.fillStyle = fade;
    r.fillRect(col, 0, 1, 348);
  }
  for (let col = 0; col < 4536; col++) {
    const angle = (col / 4536) * 2 * Math.PI;
    const y = 207 + 41 * Math.sin(angle * 3) + 23 * Math.cos(angle * 2);
    const u = col / 453.6 + 0.17 * Math.sin(angle * 4);
    const sx = Math.min(475, Math.floor(476 * Math.abs((u % 2) - 1)));
    c.drawImage(ridge, sx, 0, 1, 348, col, 394 - y, 1, y);
  }
  return skyline;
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
  const arch = ready("lousada-1912"),
    mountain = ready(9);
  ctx.fillStyle = gradient(0, horizon, "#599bd6", "#bad6e9");
  ctx.fillRect(0, 0, w, horizon + 1);
  // Panorama em coordenadas angulares, com passagem contínua em ±π.
  if (mountain && arch) {
    const sky = panorama(mountain, arch);
    const span = 2 * Math.PI * focus;
    const pos = w / 2 - (yaw / (Math.PI * 2) + 0.5) * span;
    const height = Math.min((span * sky.height) / sky.width, horizon * 0.93);
    for (let n = -1; n <= 1; n++) {
      const left = pos + n * span;
      if (left > w || left + span < 0) continue;
      ctx.drawImage(sky, left, horizon - height, span + 1, height + 1);
    }
    ctx.fillStyle = gradient(
      horizon - height,
      horizon,
      "#83b5dd",
      "#a0c9e400",
      "#fff3df26",
    );
    ctx.fillRect(0, 0, w, horizon);
  }
  ctx.fillStyle = gradient(horizon, h, "#8e864e", "#ada06b", "#63582e");
  ctx.fillRect(0, horizon, w, h);
  // Vedação perimetral no extremo oposto do circuito.
  ctx.fillStyle = "#625f55";
  ctx.fillRect(0, horizon - h * 0.008, w, h * 0.016);
  ctx.fillStyle = "#c2baa7";
  ctx.fillRect(0, horizon - h * 0.005, w, h * 0.01);
  // Uma faixa vertical da fotografia entre dois postes projetados.
  function wall(img, sx, sy, sw, sh, a, b, r, height) {
    const [x0, y0] = project(a, r, height),
      [x1, y1] = project(b, r, height);
    if (
      Math.max(x0, x1) < 0 ||
      Math.min(x0, x1) > w ||
      Math.abs(x1 - x0) < 0.01
    )
      return;
    const bottom = Math.max(project(a, r)[1], project(b, r)[1]);
    ctx.save();
    ctx.transform(x1 - x0, y1 - y0, 0, bottom - Math.min(y0, y1), x0, y0);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 1 + 0.65 / Math.abs(x1 - x0), 1);
    ctx.restore();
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
  // Restantes troços visíveis do outro lado do miolo.
  for (let m = i + 8; m < i + length - 8; m += 3) {
    const a = slice(m),
      b = slice(m + 3);
    if (Math.min(a.z, b.z) < 10 || Math.abs(a.side) > (a.z * w) / focus + 10)
      continue;
    poly(
      sample(m).dirt ? "#c79358" : "#5f5c58",
      ...project(a, -6),
      ...project(a, 6),
      ...project(b, 6),
      ...project(b, -6),
    );
    if (sample(m).landmark < 8 || sample(m).landmark > 19)
      poly(
        "#dfd8cc",
        ...project(a, -7),
        ...project(a, -7, 1),
        ...project(b, -7, 1),
        ...project(b, -7),
      );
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
    const section = sample(n).landmark;
    strip(-8, 8, dirt ? "#c7945c" : "#887c66");
    strip(-6, 6, dirt ? "#c08445" : "#3e3c3b");
    // Projetar o piso em bandas horizontais cada vez mais estreitas.
    const texture = dirt ? ready(0) : arch;
    if (texture && a.z < 65 && b.z > 0) {
      const tl = project(a, -6),
        tr = project(a, 6),
        br = project(b, 6),
        bl = project(b, -6);
      if (tr[0] >= 0 && tl[0] < w && tl[1] < h) {
        ctx.save();
        ctx.beginPath();
        for (const [u, v] of [tl, tr, br, bl]) ctx.lineTo(u, v);
        ctx.closePath();
        ctx.clip();
        const left = Math.min(tl[0], bl[0]),
          right = Math.max(tr[0], br[0]);
        const top = Math.min(tl[1], tr[1]),
          bottom = Math.max(bl[1], br[1]);
        ctx.globalAlpha = dirt ? 0.52 : 0.29;
        const row = Math.abs((idx % 12) - 6);
        if (dirt)
          ctx.drawImage(
            texture,
            0,
            582 + row * 14,
            305,
            15,
            left,
            top,
            right - left,
            bottom - top + 1,
          );
        else
          ctx.drawImage(
            texture,
            460,
            1130 + row * 18,
            1400,
            19,
            left,
            top,
            right - left,
            bottom - top + 1,
          );
        ctx.restore();
      }
    }
    if (section === 0 && idx % 10 < 2)
      for (const r of [-4, 0, 4]) {
        strip(r - 1, r - 0.93, "#fff9");
        strip(r + 0.93, r + 1, "#fff9");
        if (idx % 10 === 1) strip(r - 1, r + 1, "#ffffff2e");
      }
    for (let side of [-1, 1]) {
      strip(side * 0.83, side * 1.35, "#20171032");
      strip(side * 2.35, side * 2.55, "#1c130e20");
      if (!dirt) strip(side * 5.36, side * 5.48, "#ede7d4");
      if (side > 0 && section >= 3 && section < 29) {
        strip(5.52, 6.21, idx % 4 < 2 ? "#ae3924" : "#498751");
        strip(6.21, 6.32, "#e8c15c");
      }
      const r = side * 7.7;
      if (section < 8 || section >= 29 || side < 0) {
        if (side < 0 && a.z > 1 && b.z > 0) {
          const stand =
            section < 3 && idx > 31
              ? ready(3)
              : section >= 10 && section < 17
                ? ready(6)
                : null;
          if (stand) {
            const sx = Math.abs((idx % 80) - 40) * 17;
            if (section < 3) wall(stand, 110 + sx, 4, 18, 415, a, b, -12, 10);
            else wall(stand, 20 + sx, 18, 18, 315, a, b, -11, 6);
          }
        }
        strip(r, r, idx % 12 < 6 ? "#ddd7c8" : "#c6bfad", 0, 0.95);
        strip(r, r, "#665e56", 0, 0.12);
        if (side > 0 && section > 2 && section < 29) continue;
        strip(r, r, "#343c4055", 0.95, 3.1);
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
        if (section < 3 || section >= 29) {
          strip(r, r, "#131922", 0.05, 0.86);
          if (idx % 8 < 5) strip(r, r, "#0eb4aa", 0.06, 0.14);
          if (a.z > 2 && a.z < 56 && idx % 6 < 3)
            strip(r, r, "#f3efe0", 0.41, 0.48);
        }
      }
    }
    if (idx === 0 || idx === 1)
      for (let k = -6; k < 6; k++)
        strip(k, k + 1, (idx + k) % 2 ? "#181c22" : "#f9f8ef");
    if (
      [0, 1, 2, 30].includes(section) &&
      sample(n - 1).landmark !== section &&
      a.z > 1
    ) {
      const [cx, cy] = project(a, 0),
        k = focus / a.z;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(k, k);
      for (const post of [-7.55, 7.55]) {
        ctx.fillStyle = "#484a4b";
        ctx.fillRect(post - 0.13, -5, 0.26, 5);
        ctx.fillStyle = "#deded7";
        ctx.fillRect(post - 0.12, -5, 0.09, 5);
      }
      if (arch) {
        ctx.save();
        ctx.scale(15.1 / 1215, 15.1 / 1215);
        ctx.translate(-1131, -950);
        ctx.beginPath();
        ctx.moveTo(486, 472);
        ctx.lineTo(559, 472);
        ctx.quadraticCurveTo(1130, 325, 1702, 472);
        ctx.lineTo(1779, 472);
        ctx.lineTo(1779, 563);
        ctx.lineTo(1702, 563);
        ctx.quadraticCurveTo(1130, 420, 559, 563);
        ctx.lineTo(486, 563);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(arch, 0, 0);
        ctx.restore();
        if (section === 2)
          ctx.drawImage(arch, 1643, 600, 108, 42, 6, -3.95, 1.56, 0.61);
      }
      if (section === 2) {
        ctx.font = "900 .82px Arial";
        ctx.fillStyle = "#bd1b15";
        ctx.textAlign = "center";
        for (let j = 0; j < 7; j++)
          ctx.fillText("LOUSADA"[j], (j - 3) * 1.48, -6.8 + 0.046 * j * j);
      }
      ctx.restore();
    }
  }
  if (p.dirt) {
    ctx.fillStyle = gradient(
      horizon - h * 0.15,
      horizon + h * 0.18,
      "#ffc18000",
      "#ffca7855",
      "#ffd58a00",
    );
    ctx.fillRect(0, 0, w, h);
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
  ctx.translate(0, -11);
  ctx.beginPath();
  for (let j = 0; j < length; j += 2) ctx.lineTo(route[j].x, route[j].y);
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#c2d0d5";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  for (const node of route) if (node.dirt) ctx.lineTo(node.x, node.y);
  ctx.strokeStyle = "#edb068";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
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
  prepare();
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
