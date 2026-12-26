import { tracks, circuits, races27 } from "./tracks.js?v=30";
import {
  seasonDrivers,
  changeFinal,
  schedule,
  indexResults,
  results,
} from "./results.js?v=33";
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
  !small && id === "rx0"
    ? "/assets/rx/0.jpg"
    : !small && id === "rx4"
      ? "/assets/rx/lousada-1912.webp?v=41"
      : !small && id === "rx8"
        ? "/assets/rx/" + id[2] + ".webp?v=39"
        : /^rx[0-9]$/.test(id)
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
// Compatível com as capas antigas que guardavam três fotografias.
function setCover(cover) {
  const id = cover?.images?.[0] || "rx4";
  const title =
    cover?.captions?.[0] ||
    archive.find((x) => x.id === id)?.title ||
    "Telmo Partilhas";
  const photo = $("#cover");
  $(".hero").dataset.shot = id;
  photo.alt = title;
  if (id !== "rx4") photo.src = img(id);
  if (cover) {
    $(".headline h1 span").textContent = cover.first;
    $(".intro p").textContent = cover.intro;
  }
  $(".view-photo").onclick = () =>
    lightbox([{ id, title, saved: sessionStorage["fav." + id] === "1" }], 0);
}
if (page === "portal")
  document.addEventListener("pilot-view", (e) =>
    lightbox(e.detail.items, e.detail.index, true),
  );
function lightbox(items, initial, personal = false) {
  if (!items.length) return;
  const dialog = document.createElement("dialog");
  dialog.className = "viewer";
  document.body.append(dialog);
  const icon = (path) =>
    `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const heart = icon("M12 21 3.8 13C-2 7 6 0 12 6.5 18 0 26 7 20.2 13Z");
  const magnify = (active) =>
    icon(
      "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6M7 10h6" +
        (active ? "" : "M10 7v6"),
    );
  const multi = items.length > 1;
  let i = initial;
  dialog.innerHTML = `
    <div class="vtop">
      <div class="vheading" aria-live="polite"><div class="vindex"></div><h2></h2></div>
      <button id="zoom" aria-pressed="false" aria-label="Ampliar 2×"></button>
      <button id="close" aria-label="Fechar" title="Fechar (Esc)" autofocus>${icon("M6 6l12 12M18 6 6 18")}</button>
    </div>
    <div class="vstage">
      <button class="vstep" aria-label="Anterior" id="back">${icon("M15 5l-7 7 7 7")}</button>
      <div class="lens"><img alt="" draggable="false"></div>
      <button class="vstep" aria-label="Seguinte" id="forward">${icon("M9 5l7 7-7 7")}</button>
      <output></output>
    </div>
    <div class="vcaption"></div>
    <div class="vbar">
      <div class="vtools">${personal ? "" : `<button id="save"></button><button id="share" aria-label="Partilhar" title="Partilhar">${icon("M9 11l7-4M9 13l7 4M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0")}<span>Partilhar</span></button>`}</div>
      <div class="vstrip" role="group" aria-label="Miniaturas"></div>
      <a class="button vorder">${personal ? icon("M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4") + "Descarregar" : "Pedir foto" + icon("M5 12h14m-6-6 6 6-6 6")}</a>
    </div>`;
  const get = (selector) => dialog.querySelector(selector);
  const lens = get(".lens"),
    photo = lens.firstChild,
    zoom = get("#zoom"),
    strip = get(".vstrip"),
    order = get(".vorder"),
    message = get("output");
  const compact = matchMedia("(max-width:760px) and (min-height:541px)");
  function positionStrip() {
    if (compact.matches) get(".vstage").append(strip);
    else order.before(strip);
  }
  positionStrip();
  compact.addEventListener("change", positionStrip);
  get("#back").hidden = get("#forward").hidden = strip.hidden = !multi;
  dialog.classList.toggle("single", !multi);
  const number = (n) => String(n).padStart(2, "0");
  function setZoom(active) {
    lens.classList.toggle("enlarged", active);
    zoom.setAttribute("aria-pressed", active);
    const label = active ? "Reduzir" : "Ampliar 2×";
    zoom.setAttribute("aria-label", label);
    zoom.title = label;
    zoom.innerHTML = magnify(active) + "<span>" + label + "</span>";
    if (!active) photo.style.transformOrigin = "";
  }
  function favorite() {
    const save = get("#save"),
      saved = !!items[i].saved;
    save.innerHTML =
      heart + "<span>" + (saved ? "Guardada" : "Favorita") + "</span>";
    save.setAttribute("aria-pressed", saved);
    save.title = saved ? "Remover das favoritas" : "Adicionar às favoritas";
    save.setAttribute("aria-label", save.title);
  }
  function show(delta) {
    const fromStrip = strip.contains(document.activeElement);
    i = (i + delta + items.length) % items.length;
    const x = items[i],
      title = x.title || x.event_name || "Fotografia";
    message.textContent = "";
    dialog.setAttribute("aria-label", title);
    get("h2").textContent = title;
    get("h2").title = title;
    get(".vindex").textContent =
      (personal ? "Área de piloto" : "Galeria") +
      "   /   " +
      number(i + 1) +
      " de " +
      number(items.length);
    get(".vcaption").textContent = x.caption || "";
    setZoom(false);
    photo.alt = title;
    photo.src = img(x.id);
    dialog.style.setProperty("--shot", 'url("' + img(x.id, true) + '")');
    const id = encodeURIComponent(x.id);
    if (personal) {
      order.download = "";
      order.href = "/api/driver/download/" + id;
    } else {
      order.href = "/servicos?foto=" + id + "#pedido";
      favorite();
    }
    if (!multi) return;
    const first = Math.max(0, Math.min(i - 2, items.length - 5));
    strip.replaceChildren();
    for (let k = first; k < Math.min(items.length, first + 5); k++) {
      const thumb = document.createElement("button");
      thumb.style.backgroundImage = 'url("' + img(items[k].id, true) + '")';
      thumb.setAttribute("aria-label", "Ver fotografia " + (k + 1));
      thumb.setAttribute("aria-current", k === i);
      thumb.onclick = () => show(k - i);
      strip.append(thumb);
    }
    if (fromStrip)
      strip.querySelector("[aria-current=true]").focus({ preventScroll: true });
  }
  function point(e) {
    const r = lens.getBoundingClientRect();
    photo.style.transformOrigin =
      ((e.clientX - r.left) / r.width) * 100 +
      "% " +
      ((e.clientY - r.top) / r.height) * 100 +
      "%";
  }
  zoom.onclick = () => setZoom(!lens.classList.contains("enlarged"));
  let dragged = false;
  lens.onclick = (e) => {
    if (dragged) return;
    point(e);
    zoom.click();
  };
  lens.onpointerdown = () => {
    dragged = false;
  };
  lens.onpointermove = (e) => {
    if (lens.classList.contains("enlarged")) {
      if (e.pointerType === "touch") dragged = true;
      point(e);
    }
  };
  get("#back").onclick = () => show(-1);
  get("#forward").onclick = () => show(1);
  get("#close").onclick = () => dialog.close();
  if (!personal) {
    get("#save").onclick = () => {
      const x = items[i];
      try {
        sessionStorage["fav." + x.id] = x.saved ? "" : "1";
        x.saved = !x.saved;
        favorite();
      } catch {
        message.textContent =
          "Não foi possível guardar a favorita nesta sessão.";
      }
    };
    get("#share").onclick = async () => {
      const x = items[i],
        url = location.origin + "/galeria?photo=" + encodeURIComponent(x.id);
      try {
        if (navigator.share) await navigator.share({ url });
        else {
          await navigator.clipboard.writeText(url);
          if (items[i] === x) message.textContent = "Ligação copiada.";
        }
      } catch (e) {
        if (e.name !== "AbortError" && items[i] === x)
          message.textContent = url;
      }
    };
  }
  dialog.onkeydown = (e) => {
    if (!multi || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      show(e.key === "ArrowLeft" ? -1 : 1);
    }
  };
  let start;
  lens.ontouchstart = (e) => {
    start =
      multi && e.touches.length === 1 && !lens.classList.contains("enlarged")
        ? e.touches[0]
        : null;
  };
  lens.ontouchend = (e) => {
    if (!start) return;
    const d = e.changedTouches[0].clientX - start.clientX;
    if (
      Math.abs(d) > 55 &&
      Math.abs(d) > Math.abs(e.changedTouches[0].clientY - start.clientY)
    ) {
      dragged = true;
      show(d < 0 ? 1 : -1);
    }
    start = null;
  };
  dialog.onclose = () => {
    compact.removeEventListener("change", positionStrip);
    dialog.remove();
    if (page === "galeria") {
      if (q.has("fav")) draw();
      else
        document
          .querySelectorAll(".grid .photo")
          .forEach((el, k) => el.classList.toggle("marked", !!items[k]?.saved));
    }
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
    const el = e.target.closest("button.photo");
    if (el) lightbox(items, +el.dataset.index, personal);
  };
}
const normal = (x) =>
  String(x ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
let all = archive,
  nextPage = null;
function remember(x) {
  try {
    x.saved = sessionStorage["fav." + x.id] === "1";
  } catch {}
  return x;
}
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
  if (!list.length)
    $(".grid").innerHTML =
      `<div class="no-photos"><h3>${q.has("fav") ? "Sem favoritas" : "Sem fotografias"}</h3><p>${q.has("fav") ? "Abre uma fotografia e marca-a como favorita para a veres aqui durante esta sessão." : "Experimenta outro título ou remove os filtros."}</p><a class="link" href="/galeria">Ver toda a galeria →</a></div>`;
  $("#more-photos").hidden = nextPage == null || !!q.get("album");
  for (const el of document.querySelectorAll(".grid .photo"))
    el.classList.toggle("marked", !!list[el.dataset.index].saved);
  const i = list.findIndex((x) => x.id === q.get("photo"));
  if (i >= 0) lightbox(list, i);
  else if (q.has("photo"))
    $("#count").textContent =
      "Fotografia indisponível. Explora a seleção pública.";
  q.delete("photo");
}
async function gallery() {
  root.innerHTML = `<form class="tools" style="max-width:none"><input name="q" aria-label="Pesquisar fotografias" type="search" maxlength="100" placeholder="Nome, número ou título" value="${esc(q.get("q"))}"><select name="album" aria-label="Álbum">${opts(albums, "Todos os álbuns")}</select><span><input id="fav" type="checkbox" name="fav" ${q.has("fav") ? "checked" : ""}><label style="display:inline" for="fav"> Favoritas desta sessão</label></span><button class="primary">Pesquisar</button><a href="/galeria">Limpar</a></form><div class="head"><p id="count" role="status"></p><div class="layouts"><button aria-pressed="true" id="mosaic">Grelha</button><button aria-pressed="false" id="wide">Grande</button></div></div><div class="grid"></div><button hidden id="more-photos">Carregar mais fotografias ↓</button><p role="status" id="load-status"></p>`;
  for (const key of ["mosaic", "wide"])
    $("#" + key).onclick = () => {
      $(".grid").classList.toggle("wide", key === "wide");
      for (const b of document.querySelectorAll(".layouts button"))
        b.setAttribute("aria-pressed", b.id === key);
    };
  $("select").value = q.get("album") || "";
  for (const el of [$("select"), $("#fav")])
    el.onchange = () => $(".tools").requestSubmit();
  const form = $(".tools");
  const params = new URLSearchParams();
  if (q.get("event")) {
    const event = document.createElement("input");
    event.type = "hidden";
    event.name = "event";
    event.value = q.get("event");
    form.append(event);
    params.set("event", event.value);
    form.elements.album.hidden = true;
  }
  if (q.get("q")) params.set("q", q.get("q"));
  const more = $("#more-photos"),
    status = $("#load-status");
  const read = (p) => api("public/gallery?" + p);
  more.onclick = async () => {
    more.disabled = true;
    status.textContent = "A carregar…";
    try {
      const data = await read(
        new URLSearchParams([...params, ["offset", String(nextPage)]]),
      );
      const added = data.images
        .filter((x) => !all.some((y) => y.id === x.id))
        .map(remember);
      const first = all.findIndex((x) => x.album_id);
      all.splice(first < 0 ? all.length : first, 0, ...added);
      nextPage = data.next;
      draw();
      status.textContent = added.length + " fotografias adicionadas.";
    } catch {
      status.textContent =
        "Não foi possível carregar mais fotografias. Tenta novamente.";
    } finally {
      more.disabled = false;
    }
  };
  try {
    const requested = q.get("photo");
    const data = await read(params);
    for (const x of archive)
      Object.assign(
        x,
        data.portfolio?.find((y) => y.id === x.id),
      );
    const uploads = data.images;
    if (q.has("fav")) {
      let ids = [];
      try {
        ids = Object.keys(sessionStorage)
          .filter(
            (k) => /^fav\.[a-f0-9-]{36}$/i.test(k) && sessionStorage[k] === "1",
          )
          .map((k) => k.slice(4));
      } catch {}
      while (ids.length) {
        const batch = await read(
          new URLSearchParams([
            ...params,
            ["ids", ids.splice(0, 48).join(",")],
          ]),
        );
        uploads.push(...batch.images);
      }
    } else {
      nextPage = data.next;
      if (
        /^[a-f0-9-]{36}$/i.test(requested) &&
        !uploads.some((x) => x.id === requested)
      ) {
        const direct = await read(
          new URLSearchParams([...params, ["ids", requested]]),
        );
        uploads.unshift(...direct.images);
      }
    }
    all = [...new Map([...uploads, ...archive].map((x) => [x.id, x])).values()];
  } catch {
    status.textContent =
      "Não foi possível consultar os novos carregamentos. O portefólio continua disponível.";
  }
  all.forEach(remember);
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
  import("./pista.js?v=46")
    .then(({ drive }) => drive($(".hero")))
    .catch(() => {});
  setCover();
  const { events, live, gallery, cover } = await api("public/home").catch(
    () => ({ events: [], live: {}, gallery: [] }),
  );
  if (cover) setCover(cover);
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
  const official = "https://www.kronoracing.com/online";
  root.innerHTML = `<div id="archive26"></div>
  <section id="direto" class="block" aria-labelledby="timing-title">
    <div class="head"><h2 id="timing-title">Tempos <em>em pista</em></h2>
    <a class="link" href="#archive26">Finais de 2026 ↑</a></div>
    <div class="timing-sources">
    <section class="krono-panel">
      <div class="tag">Fonte externa</div>
      <h3>Krono Racing</h3>
      <p>Consulta o Live Timing em paralelo com os tempos da Telmo Partilhas. A prova e as atualizações dependem da Krono Racing.</p>
      <div class="actions">
      <button id="compare" class="primary" aria-expanded="false" aria-controls="external-clock">Ver em paralelo</button>
      <a class="button outline" href="${official}" target="_blank" rel="noopener noreferrer">Abrir noutro separador ↗</a></div>
      <small id="notice">Ao abrir, ligas-te à Krono Racing, que pode usar cookies. Se o painel não aparecer, abre o site noutro separador.</small>
      <div id="external-clock" hidden></div>
    </section>
    <section class="local-clock"><div class="tag">Telmo Partilhas</div>
    <label>Sessão local<select id="timingSession"><option value="">Em direto</option></select></label>
    <div class="clock-state"><p role="status" id="update">A consultar os tempos…</p><button id="check-clock">Atualizar</button></div>
    <div id="timing"></div></section>
    </div></section>`;
  const compare = $("#compare"),
    panel = $("#external-clock");
  compare.onclick = () => {
    const opening = panel.hidden;
    panel.hidden = !opening;
    compare.setAttribute("aria-expanded", String(opening));
    compare.textContent = opening ? "Fechar painel" : "Ver em paralelo";
    $(".timing-sources").classList.toggle("parallel", opening);
    panel.replaceChildren();
    if (opening) {
      const frame = document.createElement("iframe");
      frame.title = "Krono Racing · Live Timing externo";
      frame.referrerPolicy = "no-referrer";
      frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
      frame.src = official;
      panel.append(frame);
      $("#direto").scrollIntoView();
    }
  };
  results($("#archive26"), normal, esc);
  const sel = $("#timingSession");
  let n = 0;
  async function refresh() {
    const ticket = ++n;
    $("#check-clock").disabled = true;
    try {
      if (!sel.value) {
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
      const left = $("#timing .scroll")?.scrollLeft || 0;
      $("#timing").innerHTML = data.session
        ? standings(data)
        : '<p>Sem sessão local em direto. <a class="link" href="/calendario">Consultar calendário →</a></p>';
      if ($("#timing .scroll")) $("#timing .scroll").scrollLeft = left;
      $("#update").textContent =
        "Consulta local às " + new Date().toLocaleTimeString("pt-PT");
    } catch {
      if (ticket === n)
        $("#update").textContent =
          "Sem ligação local. Os tempos podem estar desatualizados.";
    } finally {
      if (ticket === n) $("#check-clock").disabled = false;
    }
  }
  sel.onchange = () => {
    $("#timing").replaceChildren();
    $("#update").textContent = "A consultar a sessão…";
    refresh();
  };
  $("#check-clock").onclick = refresh;
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refresh();
  });
  await refresh();
  if (location.hash === "#direto" || location.search.includes("id="))
    $("#direto").scrollIntoView();
  setInterval(() => {
    if (!document.hidden && !$("#check-clock").disabled) refresh();
  }, 10000);
}
async function start() {
  if (location.hostname.endsWith(".workers.dev"))
    $('footer a[href="/admin/"]').href = "https://telmopartilhas.pt/admin/";
  if (location.hostname.endsWith(".workers.dev"))
    document
      .querySelectorAll('a[href="/portal"]')
      .forEach((a) => (a.href = "https://telmopartilhas.pt/portal"));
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
    const { drivers } = await api("public/drivers").catch(() => ({
      drivers: null,
    }));
    const entrants = seasonDrivers();
    root.innerHTML = `<div class="head"><h2>Pilotos <em>em pista</em></h2><a class="link" href="/portal">Área de piloto →</a></div>
    ${drivers === null ? '<p role="status">Não foi possível consultar os perfis registados.</p>' : ""}
    <div class="tools"><input type="search" maxlength="90" id="driver-query" aria-label="Filtrar pilotos" placeholder="Nome, equipa ou dorsal">
    <select aria-label="Lista de pilotos" id="driver-source">${drivers?.length ? '<option value="registados">Pilotos registados</option>' : ""}<option value="2026">Finais de 2026</option></select>
    <select aria-label="Categoria" id="driver-class"></select><button id="driver-clear">Limpar</button></div>
    <div class="race-info"><span id="driver-count" role="status"></span><a href="/servicos#contacto">Pedir acesso →</a></div><div id="list"></div>`;
    const search = $("#driver-query"),
      source = $("#driver-source"),
      category = $("#driver-class");
    if (q.get("epoca") === "2026") source.value = "2026";
    search.value = q.get("q") || "";
    const choices = () =>
      source.value === "2026"
        ? entrants
        : drivers.map((d) => ({
            ...d,
            classes: new Set([d.category].filter(Boolean)),
          }));
    const updateClasses = () => {
      category.innerHTML = opts(
        [...new Set(choices().flatMap((d) => [...d.classes]))].sort(),
        "Todas as categorias",
      );
    };
    updateClasses();
    category.value = q.get("categoria") || "";
    if (!category.value) category.value = "";
    function render() {
      const term = normal(search.value).replace(/^#/, "");
      const rows = choices().filter(
        (x) =>
          (!category.value || x.classes.has(category.value)) &&
          (/^\d+$/.test(term)
            ? String(x.car_number || "")
                .replace(/^0+(?=\d)/, "")
                .startsWith(term.replace(/^0+(?=\d)/, ""))
            : normal([x.name, x.team, ...x.classes].join(" ")).includes(term)),
      );
      $("#driver-count").textContent =
        rows.length +
        (rows.length === 1 ? " piloto" : " pilotos") +
        (source.value === "2026" ? " · Arquivo de 2026" : "");
      $("#list").innerHTML = cards(
        rows,
        (
          x,
        ) => `<article class="panel competitor"><div class="entry-no"><b>${x.car_number ? "#" + esc(x.car_number) : "—"}</b><span>${esc([...x.classes].join(" · ") || "Piloto")}</span></div><h3>${esc(x.name)}</h3>
    ${x.starts ? `<a href="/classificacoes?piloto=${encodeURIComponent(x.name)}">Ver resultados · ${x.starts} ${x.starts === 1 ? "final" : "finais"} →</a>` : `<small>${esc(x.team || "")}</small>`}</article>`,
        "Sem pilotos para estes filtros.",
      );
      const params = new URLSearchParams();
      if (search.value) params.set("q", search.value);
      if (category.value) params.set("categoria", category.value);
      if (source.value === "2026") params.set("epoca", "2026");
      history.replaceState(
        null,
        "",
        location.pathname + (params.size ? "?" + params : ""),
      );
    }
    source.onchange = () => {
      updateClasses();
      render();
    };
    search.oninput = category.onchange = render;
    $("#driver-clear").onclick = () => {
      category.value = search.value = "";
      render();
      search.focus();
    };
    render();
  }
  if (page === "servicos") {
    const id = q.get("foto");
    const templates = new Map([
      [
        "piloto",
        [
          "Pedir fotografias",
          "Olá, Telmo! Tens fotografias do carro nº [número], da categoria [categoria], na prova [prova]?",
        ],
      ],
      [
        "equipa",
        [
          "Pedir reportagem",
          "Olá, Telmo! Gostaríamos de uma reportagem para a equipa [equipa] na prova [prova], em [data]. Os pilotos e números são [lista]. Podes indicar a disponibilidade e o preço?",
        ],
      ],
      [
        "licenca",
        [
          "Pedir autorização",
          "Olá, Telmo! Gostava de usar a fotografia [ligação] em [publicação]. Quais são as condições e os créditos que devo incluir?",
        ],
      ],
    ]);
    const entry = /^(rx\d|[a-f0-9-]{36})$/i.test(id)
      ? [
          "Pedir fotografia",
          "Olá, Telmo! Gostava de saber o preço e as condições de utilização desta fotografia. " +
            location.origin +
            "/galeria?photo=" +
            id,
        ]
      : templates.get(q.get("tipo"));
    if (!entry) return;
    $("#pedido").innerHTML =
      `<div class="panel"><h3>${esc(entry[0])}</h3><p>Personaliza o texto, copia-o e envia-o pelo Instagram ou Facebook.</p><label>Mensagem<textarea rows="4" maxlength="1500">${esc(entry[1])}</textarea></label><button class="primary" id="copy">Copiar mensagem</button> <output></output></div>`;
    $("textarea").oninput = () => {
      $("output").textContent = "";
    };
    $("#copy").onclick = async () => {
      try {
        await navigator.clipboard.writeText($("textarea").value);
        $("output").textContent =
          "Mensagem copiada. Escolhe uma rede abaixo para a enviar.";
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
sources.unshift([
  "Krono Racing · Live Timing",
  "/classificacoes#direto",
  "Cronometragem",
]);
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
finder.querySelector("form").onsubmit = (e) => {
  const first = $("#matches a");
  if (term.value.trim() && first) {
    e.preventDefault();
    first.click();
  }
};
$("#dismiss").onclick = () => finder.close();
let indexed = false;
$("#find").onclick = async () => {
  if ($("nav").classList.contains("open")) $("#menu").click();
  finder.showModal();
  suggest();
  term.focus();
  if (indexed) return;
  indexed = true;
  await Promise.allSettled(
    ["drivers", "events", "gallery"].map(async (k) => {
      const data = await api("public/" + k);
      if (k === "gallery")
        for (const item of data.portfolio || []) {
          const ref = sources.find(
            (row) => row[1] === "/galeria?photo=" + item.id,
          );
          if (ref) ref[0] = item.title;
        }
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
