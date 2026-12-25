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
import { scene } from "./circuit.js?v=46";
const photos = {};
function prepare() {
  for (const id of ["lousada-1912", 3, 6, 9]) {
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
function camera(t) {
  const time = t * duration;
  let i = 0;
  while (i < length - 1 && route[i + 1].time < time) i++;
  const f =
    (time - route[i].time) / ((route[i + 1]?.time ?? duration) - route[i].time);
  return (offset) => {
    const a = sample(i + offset),
      b = sample(i + offset + 1);
    const lerp = (key) => a[key] + (b[key] - a[key]) * f;
    return {
      x: lerp("x"),
      y: lerp("y"),
      height: lerp("height"),
      turn: lerp("turn"),
      dirt: a.dirt,
    };
  };
}

export function runTrack(photo, target) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  function arrive() {
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: "instant", block: "start" });
  }
  if (motion.matches || !photo.naturalWidth || !window.HTMLDialogElement)
    return arrive();
  prepare();
  if (!length) build();
  const layer = document.createElement("dialog");
  layer.className = "track-run";
  layer.setAttribute("aria-label", "Volta ao circuito de Lousada");
  layer.innerHTML = `<canvas aria-hidden="true"></canvas><div class="lap-cover"></div>
 <div class="lap-map"><svg viewBox="0 0 270 226" aria-hidden="true"><polyline points="${route.map((p) => p.x + "," + p.y).join(" ")}"/><polyline stroke="#f4b77a" points="${route
   .filter((p) => p.dirt)
   .map((p) => p.x + "," + p.y)
   .join(" ")}"/><circle r="9" fill="#22efd2" stroke="#041916"/></svg>
 <b>LOUSADA</b><span>Asfalto</span></div>
 <div class="lap-controls"><button class="pause-lap">Pausar</button><button class="pace" aria-label="Alterar velocidade">1×</button></div>
 <div class="run-progress"></div><button class="skip-run">Saltar animação →</button>`;
  const canvas = layer.firstChild,
    cover = layer.querySelector(".lap-cover"),
    bar = layer.querySelector(".run-progress"),
    pause = layer.querySelector(".pause-lap"),
    pace = layer.querySelector(".pace"),
    dot = layer.querySelector("circle"),
    surface = layer.querySelector("span");
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true });
  let frame,
    timer,
    paused = false,
    speed = 1,
    elapsed = 0,
    last,
    draw;
  function close() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    motion.removeEventListener("change", close);
    if (!layer.isConnected) return;
    layer.close();
    layer.remove();
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    arrive();
  }
  layer.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  layer.lastChild.onclick = close;
  pause.onclick = () => {
    paused = !paused;
    pause.textContent = paused ? "Retomar" : "Pausar";
    last = performance.now();
    if (!paused && draw) frame = requestAnimationFrame(paint);
    else cancelAnimationFrame(frame);
  };
  pace.onclick = () => {
    speed = speed === 1 ? 0.5 : speed === 0.5 ? 0.25 : 1;
    pace.textContent = String(speed).replace(".", ",") + "×";
  };
  cover.style.backgroundImage = 'url("' + photo.currentSrc + '")';
  document.body.append(layer);
  layer.showModal();
  motion.addEventListener("change", close);
  target.scrollIntoView({ behavior: "instant", block: "start" });
  // Sem aceleração gráfica mantém-se uma transição breve com a fotografia original.
  function fallback() {
    layer.classList.add("still");
    timer = setTimeout(close, 1200);
  }
  if (!gl) return fallback();
  canvas.addEventListener("webglcontextlost", close, { once: true });
  timer = setTimeout(close, 5500);
  Promise.all(Object.values(photos).map((img) => img.decode()))
    .then(() => {
      if (!layer.isConnected) return;
      draw = scene(
        gl,
        route,
        photos,
        panorama(ready(9), ready("lousada-1912")),
      );
      clearTimeout(timer);
      if (!paused) frame = requestAnimationFrame(paint);
    })
    .catch((error) => {
      console.warn("Volta indisponível", error);
      clearTimeout(timer);
      if (layer.isConnected) fallback();
    });
  let slowFrames = 0;
  function paint(now) {
    if (last && now - last > 46) slowFrames++;
    if (!layer.isConnected || paused) return;
    elapsed += Math.max(0, now - (last ?? now)) * speed;
    last = now;
    const t = clamp(elapsed / 15800);
    if (t >= 1) return close();
    const scale = Math.min(
      devicePixelRatio,
      1.5,
      (slowFrames > 5 ? 920 : 1600) / innerWidth,
      (slowFrames > 5 ? 920 : 1400) / innerHeight,
    );
    const w = Math.round(innerWidth * scale),
      h = Math.round(innerHeight * scale);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const at = camera(clamp((t - 0.023) / 0.953)),
      p = at(0);
    draw(at, w, h);
    dot.setAttribute("cx", p.x);
    dot.setAttribute("cy", p.y);
    const text = p.dirt ? "Terra" : "Asfalto";
    if (surface.textContent !== text) surface.textContent = text;
    if (t < 0.07) {
      cover.style.transform = "scale(" + (1 + 1.1 * (t / 0.07) ** 2) + ")";
      cover.style.opacity = 1 - ease(clamp((t - 0.02) / 0.05));
    } else cover.hidden = true;
    if (t > 0.966) layer.style.opacity = 1 - ease((t - 0.966) / 0.034);
    bar.style.transform = "scaleX(" + t + ")";
    frame = requestAnimationFrame(paint);
  }
}
