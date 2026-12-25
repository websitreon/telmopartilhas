import { tracks, circuits, races27 } from "./tracks.js?v=30";
import {
  changeFinal,
  schedule,
  indexResults,
  results,
} from "./results.js?v=30";
const $ = (s) => document.querySelector(s),
  root = $("#content"),
  esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
async function api(url, data) {
  const r = await fetch(
    "/api/" + url,
    data === undefined
      ? {}
      : data instanceof FormData
        ? { method: "POST", body: data }
        : {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(data),
          },
  );
  const out = await r.json();
  if (!r.ok) throw Error(out?.error || "Operação indisponível");
  return out;
}
const ms = (n) =>
  n == null
    ? "—"
    : typeof n === "string"
      ? esc(n)
      : Math.floor(n / 60000) +
        ":" +
        ((n % 60000) / 1000).toFixed(3).padStart(6, "0");
const img = (id, small = false) =>
  /^rx[0-9]$/.test(id)
    ? "/assets/rx/" + id[2] + (small ? "-s" : "") + ".webp"
    : "/api/media/" + encodeURIComponent(id);
const table = (headers, rows) =>
  rows.length
    ? `<div class="scroll" tabindex="0"><table><thead><tr>${headers
        .split("|")
        .map((h) => "<th>" + h + "</th>")
        .join(
          "",
        )}</tr></thead><tbody>${rows.map((r) => "<tr>" + r.map((v) => "<td>" + v + "</td>").join("") + "</tr>").join("")}</tbody></table></div>`
    : "<p>Sem registos publicados.</p>";
const opts = (rows, first = "Todas") =>
  `<option value="">${first}</option>` +
  rows
    .map(
      (x) =>
        `<option value="${esc(x.id ?? x)}">${esc(x.label ?? x.name ?? x)}</option>`,
    )
    .join("");
$("#menu").onclick = () =>
  $("#menu").setAttribute("aria-expanded", $("nav").classList.toggle("open"));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("nav").classList.contains("open"))
    $("#menu").click();
});

import { portfolio } from "./photos.js";
const { albums, photos: archive } = portfolio;
const page = document.body.dataset.page,
  q = new URLSearchParams(location.search);
root.addEventListener("change", ({ target }) => {
  if (target.matches(".season-list select")) changeFinal(target);
});
const section = (title, body, url = "", link = "Ver tudo") =>
  `<section class="block"><div class="head"><h2>${esc(title).replace(/ (202[67])$/, ' <span class="year">$1</span>')}</h2>${url ? `<a class="link" href="${url}">${link} →</a>` : ""}</div>${body}</section>`;
const cards = (rows, render, empty = "Sem publicações de momento.") =>
  rows.length
    ? '<div class="cards">' + rows.map(render).join("") + "</div>"
    : "<p>" + empty + "</p>";
const date = (x) =>
  new Date(x).toLocaleDateString("pt-PT", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
const status = (x) =>
  ({
    upcoming: "Agendada",
    completed: "Terminada",
    live: "Em direto",
    cancelled: "Cancelada",
    scheduled: "Agendada",
    finished: "Terminada",
  })[x] || "—";
let slideClock;
// A pré-visualização e a ampliação seguem a mesma ordem que a tira de imagens.
for (const tile of document.querySelectorAll(".tile[data-album]")) {
  const buttons = Array.from(tile.querySelectorAll("[data-proof]"));
  const images = buttons.map((b) =>
    archive.find((x) => x.id === b.dataset.proof),
  );
  const print = tile.querySelector(".print");
  let selected = 0;
  const choose = (i) => {
    if (i === selected) return;
    buttons[selected].setAttribute("aria-pressed", "false");
    selected = i;
    buttons[i].setAttribute("aria-pressed", "true");
    print.querySelector("img").src = images[i].thumb;
    if (matchMedia("(prefers-reduced-motion:no-preference)").matches)
      print
        .querySelector("img")
        .animate([{ opacity: 0.6 }, { opacity: 1 }], { duration: 280 });
  };
  buttons.forEach((button, i) => {
    button.onclick = () => choose(i);
    button.onkeydown = (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      choose(
        (i + (e.key === "ArrowLeft" ? -1 : 1) + buttons.length) %
          buttons.length,
      );
      buttons[selected].focus();
    };
  });
  print.onclick = () =>
    lightbox(
      images.map((x) => ({
        ...x,
        saved: sessionStorage["fav." + x.id] === "1",
      })),
      selected,
    );
}
function carousel(cover) {
  const hero = $(".hero");
  const play = $("#play-slides");
  const motion = matchMedia(
    "(prefers-reduced-motion: no-preference) and (pointer:fine)",
  );
  hero.onpointermove = (e) => {
    if (!motion.matches) return;
    const box = hero.getBoundingClientRect();
    $("#cover").style.translate =
      (0.5 - (e.clientX - box.left) / box.width) * 1.8 +
      "% " +
      (0.5 - (e.clientY - box.top) / box.height) * 2.8 +
      "%";
  };
  hero.onpointerleave = () => ($("#cover").style.translate = "");
  const stop = () => {
    clearInterval(slideClock);
    slideClock = null;
    play.setAttribute("aria-label", "Reproduzir destaques");
    play.setAttribute("aria-pressed", "false");
  };
  stop();
  play.onclick = () => {
    if (slideClock) return stop();
    play.setAttribute("aria-label", "Pausar destaques");
    play.setAttribute("aria-pressed", "true");
    show(1);
    slideClock = setInterval(() => {
      if (
        !document.hidden &&
        !document.querySelector("dialog[open]") &&
        hero.getBoundingClientRect().bottom > 0
      )
        show(1);
    }, 5500);
  };
  hero.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      stop();
      show(e.key === "ArrowLeft" ? -1 : 1);
    }
  };
  const slides = (cover?.images || ["rx8", "rx0", "rx4"]).map((id, i) => {
    const title =
      cover?.captions[i] ||
      (id === "rx8"
        ? "Sob os holofotes"
        : archive.find((x) => x.id === id)?.title) ||
      "Telmo Partilhas";
    const frame = $('[data-frame="' + i + '"] img');
    frame.src = img(id, true);
    return [id, title];
  });
  if (cover) {
    $(".intro h1 span").textContent = cover.first;
    $(".intro h1 em").textContent = cover.second;
    $(".intro p").textContent = cover.intro;
  }
  let n = 0;
  function show(delta) {
    n = (n + delta + 3) % 3;
    document
      .querySelectorAll("[data-frame]")
      .forEach((el, i) => el.setAttribute("aria-pressed", i === n));
    if (delta && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      $("#cover").animate(
        [
          { opacity: 0.55, transform: "scale(1.03)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 480 },
      );
    if (delta && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      $(".speed-flash").animate(
        [
          { transform: "translateX(-140%) skewX(-22deg)", opacity: 0 },
          { opacity: 0.8, offset: 0.36 },
          { transform: "translateX(670%) skewX(-22deg)", opacity: 0 },
        ],
        { duration: 630, easing: "ease-out" },
      );
    }
    $("#cover").src =
      slides[n][0] === "rx0" ? "/assets/rx/0.webp" : img(slides[n][0]);
    $("#caption").textContent = $("#cover").alt = slides[n][1];
    $("#slide").textContent = "0" + (n + 1);
    $(".line").style.setProperty("--progress", ((n + 1) * 100) / 3 + "%");
  }
  $("#prev").onclick = () => {
    stop();
    show(-1);
  };
  $("#next").onclick = () => {
    stop();
    show(1);
  };
  show(0);
  const strip = $(".frames");
  strip.onclick = (e) => {
    const el = e.target.closest("[data-frame]");
    if (el) {
      stop();
      show(Number(el.dataset.frame) - n);
    }
  };
  $("#expand").onclick = () =>
    lightbox(
      slides.map(([id, title]) => ({
        id,
        title,
        saved: sessionStorage["fav." + id] === "1",
      })),
      n,
    );
  let start;
  $(".hero").ontouchstart = (e) => (start = e.touches[0].clientX);
  $(".hero").ontouchend = (e) => {
    let dx = e.changedTouches[0].clientX - start;
    if (Math.abs(dx) > 70) {
      stop();
      show(dx < 0 ? 1 : -1);
    }
  };
}
if (page === "portal")
  document.addEventListener("pilot-view", (e) =>
    lightbox(e.detail.items, e.detail.index, true),
  );
function lightbox(items, initial, personal = false) {
  const dialog = document.createElement("dialog");
  document.body.append(dialog);
  let i = initial;
  function show(delta) {
    i = (i + delta + items.length) % items.length;
    const x = items[i];
    dialog.innerHTML = `<div class="lens"><img src="${img(x.id)}" alt="${esc(x.title)}"></div><div>${esc(x.title)} · ${i + 1} / ${items.length}</div><small>${esc(x.caption)}</small><div class="actions"><button aria-label="Anterior" id="back">←</button><button aria-label="Seguinte" id="forward">→</button>${personal ? "" : '<button id="save">' + (x.saved ? "♥ Guardada" : "♡ Favorita") + '</button><button id="share">Partilhar</button>'}<button id="zoom" aria-pressed="false">Ampliar 2×</button>${personal ? '<a class="button primary" download href="/api/driver/download/' + encodeURIComponent(x.id) + '">Descarregar ↓</a>' : '<a class="button" href="/servicos?foto=' + x.id + '#pedido">Pedir foto</a>'}<button id="close">Fechar ×</button></div><output></output>`;
    const lens = dialog.querySelector(".lens");
    const zoom = dialog.querySelector("#zoom");
    const point = (e) => {
      const r = lens.getBoundingClientRect();
      lens.firstChild.style.transformOrigin =
        ((e.clientX - r.left) / r.width) * 100 +
        "% " +
        ((e.clientY - r.top) / r.height) * 100 +
        "%";
    };
    zoom.onclick = () => {
      const active = lens.classList.toggle("enlarged");
      zoom.setAttribute("aria-pressed", active);
      zoom.textContent = active ? "Reduzir" : "Ampliar 2×";
      if (!active) lens.firstChild.style.transformOrigin = "";
    };
    lens.onclick = (e) => {
      point(e);
      zoom.click();
    };
    lens.onpointermove = (e) => {
      if (lens.classList.contains("enlarged")) point(e);
    };
    $("#back").onclick = () => show(-1);
    $("#forward").onclick = () => show(1);
    $("#close").onclick = () => dialog.close();
    if (!personal) {
      $("#save").onclick = async () => {
        try {
          sessionStorage["fav." + x.id] = x.saved ? "" : "1";
          x.saved = !x.saved;
          show(0);
        } catch (e) {
          dialog.querySelector("output").textContent = e.message;
        }
      };
      $("#share").onclick = async () => {
        const url = location.origin + "/galeria?photo=" + x.id;
        try {
          if (navigator.share) await navigator.share({ url });
          else {
            await navigator.clipboard.writeText(url);
            dialog.querySelector("output").textContent = "Ligação copiada.";
          }
        } catch {
          dialog.querySelector("output").textContent = url;
        }
      };
    }

    $("#close").focus({ preventScroll: true });
  }
  dialog.onkeydown = (e) => {
    if (e.key === "ArrowLeft") show(-1);
    if (e.key === "ArrowRight") show(1);
  };
  let start;
  dialog.ontouchstart = (e) => {
    start =
      e.touches.length === 1 && !dialog.querySelector(".enlarged")
        ? e.touches[0]
        : null;
  };
  dialog.ontouchend = (e) => {
    if (!start) return;
    const d = e.changedTouches[0].clientX - start.clientX;
    if (
      Math.abs(d) > 55 &&
      Math.abs(d) > Math.abs(e.changedTouches[0].clientY - start.clientY)
    )
      show(d < 0 ? 1 : -1);
    start = null;
  };
  dialog.onclose = () => {
    dialog.remove();
    if (page === "galeria" && q.has("fav")) draw();
  };
  show(0);
  dialog.showModal();
}
function paint(target, items, personal = false) {
  target.innerHTML =
    items
      .map(
        (x, i) =>
          `<button class="photo" data-caption="${esc(x.title || x.event_name || "Rallycross")}" data-index="${i}"><img loading="lazy" src="${img(x.id, true)}" alt="${esc(x.title || "Fotografia")}"></button>`,
      )
      .join("") || "<p>Sem fotografias.</p>";
  target.onclick = (e) => {
    const el = e.target.closest("button");
    if (el) lightbox(items, +el.dataset.index, personal);
  };
}
const normal = (x) =>
  String(x ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
let all = archive;
function draw() {
  const list = all.filter(
    (x) =>
      (!q.get("album") || x.album_id === q.get("album")) &&
      (!q.get("event") || x.event_id === q.get("event")) &&
      (!q.has("fav") || x.saved) &&
      normal([x.title, x.caption, x.album, x.event_name].join(" ")).includes(
        normal(q.get("q")).replace(/^#/, ""),
      ),
  );
  $("#count").textContent =
    list.length === 1 ? "1 fotografia" : list.length + " fotografias";
  paint($(".grid"), list);
  const i = list.findIndex((x) => x.id === q.get("photo"));
  if (i >= 0) lightbox(list, i);
  else if (q.has("photo"))
    $("#count").textContent =
      "Fotografia indisponível. Explora a seleção pública.";
  q.delete("photo");
}
async function gallery() {
  root.innerHTML = `<form class="tools" style="max-width:none"><input name="q" aria-label="Pesquisar fotografias" placeholder="Nome, número ou título" value="${esc(q.get("q"))}"><select name="album" aria-label="Álbum">${opts(albums, "Todos os álbuns")}</select><span><input id="fav" type="checkbox" name="fav" ${q.has("fav") ? "checked" : ""}><label style="display:inline" for="fav"> Favoritas desta sessão</label></span><button class="primary">Pesquisar</button><a href="/galeria">Limpar</a></form><div class="head"><p id="count" role="status"></p><div class="layouts"><button aria-pressed="true" id="mosaic">Grelha</button><button aria-pressed="false" id="wide">Grande</button></div></div><div class="grid"></div>`;
  for (const key of ["mosaic", "wide"])
    $("#" + key).onclick = () => {
      $(".grid").classList.toggle("wide", key === "wide");
      for (const b of document.querySelectorAll(".layouts button"))
        b.setAttribute("aria-pressed", b.id === key);
    };
  $("select").value = q.get("album") || "";
  for (const el of [$("select"), $("#fav")])
    el.onchange = () => $(".tools").requestSubmit();
  try {
    const { images, portfolio: edited } = await api(
      "public/gallery" +
        (q.get("event") ? "?event=" + encodeURIComponent(q.get("event")) : ""),
    );
    if (edited)
      for (const x of archive)
        Object.assign(
          x,
          edited.find((y) => y.id === x.id),
        );
    all = [...images.filter((x) => /^[a-f0-9-]+$/i.test(x.id)), ...archive];
  } catch {
    root.insertAdjacentHTML(
      "beforeend",
      "<p>Não foi possível consultar os novos carregamentos. O portefólio continua disponível.</p>",
    );
  }
  for (const x of all)
    try {
      x.saved = sessionStorage["fav." + x.id] === "1";
    } catch {}
  draw();
}
function empty(label, description, url, cta) {
  return `<div class="empty"><div class="tag">${label}</div><p>${description}</p><a class="link" href="${url}">${cta} →</a></div>`;
}
function agenda(events) {
  return cards(
    events,
    (x) =>
      `<article class="panel"><div class="label">${esc(date(x.start_date))} · ${status(x.status)}</div><h3>${esc(x.name)}</h3>${esc(x.championship)}<p>${esc([x.venue, x.circuit, x.region].filter(Boolean).join(" · "))}</p>${esc(x.description)}<p><a href="/galeria?event=${encodeURIComponent(x.id)}">Fotografias da prova →</a></p></article>`,
    "Ainda não há provas publicadas.",
  );
}
async function home() {
  carousel();
  const { events, live, gallery, cover } = await api("public/home");
  if (cover) carousel(cover);
  $("#agenda").innerHTML =
    (live.live
      ? section(
          "Em pista",
          standings(live),
          "/classificacoes#direto",
          "Acompanhar",
        )
      : "") +
    (gallery.length
      ? section(
          "Últimas fotografias",
          '<div class="grid" id="latest"></div>',
          "/galeria",
        )
      : "") +
    section("Ralicross 2027", races27(3), "/calendario", "Ver calendário") +
    section("Resultados 2026", schedule(3), "/classificacoes?prova=") +
    (events.length
      ? section("Provas", agenda(events.slice(0, 3)), "/calendario")
      : "");
  if (gallery.length) paint($("#latest"), gallery.slice(0, 3));
}
function standings({ session, standings: rows }) {
  const best = Math.min(...rows.map((x) => x.best_lap_ms ?? Infinity));
  const leader = rows[0];
  return (
    (leader && Number.isFinite(best)
      ? `<div class="podium"><div><small>Líder</small><b>${esc(leader.driver_name)}</b></div><div><small>Melhor volta · ${esc(rows.find((x) => x.best_lap_ms === best)?.driver_name)}</small><b>${ms(best)}</b></div><div><small>Em classificação</small><b>${rows.length}</b></div></div>`
      : "") +
    `<h3>${esc(session.event_name)} · ${esc(session.name)}</h3><div class="label">${status(session.status)} · Provisório</div>` +
    table(
      "Pos.|N.º|Piloto|Equipa|Categoria|Voltas|Última|Melhor|Total|Diferença",
      rows.map((x) => {
        const fast = session.classification_mode === "best_lap";
        const gap = fast
          ? x.best_lap_ms - leader.best_lap_ms
          : x.total_time_ms - leader.total_time_ms;
        return [
          x.position,
          esc(x.car_number),
          esc(x.driver_name),
          esc(x.team),
          esc(x.category),
          x.lap_count,
          ms(x.last_ms),
          x.best_lap_ms === best
            ? '<b class="best">' + ms(best) + "</b>"
            : ms(x.best_lap_ms),
          ms(x.total_time_ms),
          !x.lap_count || x === leader
            ? "—"
            : !fast && leader.lap_count !== x.lap_count
              ? "−" + (leader.lap_count - x.lap_count) + " v."
              : "+" + ms(gap),
        ];
      }),
    )
  );
}
async function timing() {
  root.innerHTML =
    '<div id="archive26"></div><section id="direto" class="block"><h2>Tempos em pista</h2><label>Sessão<select id="timingSession"></select></label><div id="timing"></div><p role="status" id="update"></p></section>';
  results($("#archive26"), normal, esc);
  const sel = $("#timingSession");
  let n = 0;
  async function refresh() {
    const ticket = ++n;
    try {
      if (!sel.options.length || !sel.value) {
        const { sessions } = await api("public/sessions");
        if (ticket !== n) return;
        sel.innerHTML = opts(
          sessions.map((s) => ({
            id: s.id,
            name: s.event_name + " · " + s.name,
          })),
          "Em direto",
        );
        if (q.has("id")) {
          sel.value = sessions.some((s) => s.id === q.get("id"))
            ? q.get("id")
            : "";
          q.delete("id");
        }
      }
      const data = await api(
        sel.value
          ? "public/sessions/" + encodeURIComponent(sel.value) + "/standings"
          : "public/live",
      );
      if (ticket !== n) return;
      $("#timing").innerHTML = data.session
        ? standings(data)
        : '<p>Sem sessão em direto. <a class="link" href="/calendario">Consultar calendário →</a></p>';
      $("#update").textContent =
        "Atualizado às " + new Date().toLocaleTimeString("pt-PT");
    } catch {
      if (ticket === n)
        $("#update").textContent =
          "Sem ligação à cronometragem. A tentar novamente…";
    }
  }
  sel.onchange = refresh;
  await refresh();
  if (location.hash === "#direto" || location.search.includes("id="))
    $("#direto").scrollIntoView();
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 10000);
}
async function start() {
  if (location.hostname.endsWith(".workers.dev"))
    $('footer a[href="/admin/"]').href = "https://telmopartilhas.pt/admin/";
  if (location.hostname.endsWith(".workers.dev"))
    document.querySelector('header a[href="/portal"]').href =
      "https://telmopartilhas.pt/portal";
  if (page === "index") return home();
  if (page === "galeria") return gallery();
  if (page === "calendario") {
    const { events } = await api("public/events").catch(() => ({
      events: null,
    }));

    const start = (events || [])
      .filter(
        (e) =>
          ["upcoming", "live"].includes(e.status) &&
          !(e.id.startsWith("fpak-") && e.status === "upcoming"),
      )
      .sort((a, b) => a.start_date.localeCompare(b.start_date));
    const past = (events || []).filter(
      (e) => !["upcoming", "live"].includes(e.status),
    );
    root.innerHTML =
      (!events
        ? '<p role="status">Não foi possível carregar as provas adicionais.</p>'
        : "") +
      (start.length ? section("Em calendário", agenda(start)) : "") +
      section(
        "Ralicross 2027",
        races27(),
        "https://www.fpak.pt/calendario?term_node_tid_depth=14",
        "Calendário FPAK",
      ) +
      section("Pistas de 2027", circuits()) +
      (past.length ? section("Arquivo", agenda(past)) : "") +
      section("Resultados 2026", schedule(), "/classificacoes?prova=");
  }
  if (page === "calendario" && location.hash.startsWith("#pista-"))
    document.getElementById(location.hash.slice(1))?.focus();
  if (page === "classificacoes") return timing();
  if (page === "pilotos") {
    const { drivers } = await api("public/drivers");
    if (!drivers.length) {
      root.innerHTML = empty(
        "Área de piloto",
        "Ainda não há perfis públicos. Para pedir acesso à tua área de piloto, contacta o Telmo.",
        "/servicos#contacto",
        "Pedir acesso",
      );
      return;
    }
    root.innerHTML =
      '<div class="tools"><input type="search" aria-label="Filtrar pilotos" placeholder="Nome, equipa ou número"></div><div id="list"></div>';
    const render = () =>
      ($("#list").innerHTML = cards(
        drivers.filter((x) =>
          normal([x.name, x.car_number, x.team, x.category].join(" ")).includes(
            normal($("#content input").value),
          ),
        ),
        (x) =>
          `<article class="panel"><div class="label">#${esc(x.car_number)} / ${esc(x.category)}</div><h3>${esc(x.name)}</h3>${esc(x.team)}</article>`,
        drivers.length
          ? "Sem correspondências."
          : "Ainda não há pilotos publicados.",
      ));
    $("#content input").value = q.get("q") || "";
    $("#content input").oninput = render;
    render();
  }
  if (page === "servicos" && /^(rx\d|[a-f0-9-]{36})$/i.test(q.get("foto"))) {
    const id = q.get("foto"),
      url = location.origin + "/galeria?photo=" + id;
    $("#pedido").innerHTML =
      `<div class="panel"><h3>Pedir fotografia</h3><p>Copia esta mensagem e envia-a através de uma das redes abaixo.</p><label>Mensagem<textarea readonly>Olá, Telmo! Gostava de saber o preço e as condições de utilização desta fotografia. ${esc(url)}</textarea></label><button id="copy">Copiar mensagem</button> <output></output></div>`;
    $("#copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText($("textarea").value);
        $("output").textContent = "Mensagem copiada.";
      } catch {
        $("textarea").select();
        $("output").textContent = "Seleciona Copiar no teu dispositivo.";
      }
    };
    $("#pedido").scrollIntoView();
  }
}
const finder = $("#searchBox"),
  term = $("#searchBox input");
const sources = Array.from(
  document.querySelectorAll("nav a,header a[href='/portal']"),
).map((a) => [a.textContent, a.getAttribute("href"), "Página"]);
for (const photo of archive)
  sources.push([photo.title, "/galeria?photo=" + photo.id, photo.album]);
for (const [id, [name]] of Object.entries(tracks))
  sources.push([name, "/calendario#pista-" + id, "Pista 2027"]);
indexResults(sources);
function suggest() {
  const match = sources
    .filter(([label, , group]) =>
      normal(label + " " + group).includes(
        normal(term.value).replace(/^#/, ""),
      ),
    )
    .slice(0, 12);
  $("#matches").innerHTML =
    match
      .map(
        ([label, url, type]) =>
          `<a href="${esc(url)}"><span>${esc(label)}</span><small>${esc(type)} →</small></a>`,
      )
      .join("") || "<p>Sem correspondências.</p>";
}
term.oninput = suggest;
$("#dismiss").onclick = () => finder.close();
let indexed = false;
$("#find").onclick = async () => {
  finder.showModal();
  suggest();
  term.focus();
  if (indexed) return;
  indexed = true;
  await Promise.allSettled(
    ["drivers", "events", "gallery"].map(async (k) => {
      const data = await api("public/" + k);
      for (const x of data[k === "gallery" ? "images" : k]) {
        const url =
          k === "drivers"
            ? "/pilotos?q=" + encodeURIComponent(x.name)
            : k === "events"
              ? "/calendario"
              : "/galeria?photo=" + encodeURIComponent(x.id);
        sources.push([
          x.name || x.title || x.event_name || "Fotografia",
          url,
          k === "drivers"
            ? "Piloto " + x.car_number
            : k === "events"
              ? "Prova"
              : "Fotografia",
        ]);
      }
      suggest();
    }),
  );
};
start().catch(() => {
  if (page !== "index")
    root.innerHTML =
      '<p role="alert">Não foi possível atualizar os dados. <a href="">Tentar novamente</a></p>';
});
