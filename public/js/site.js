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
    : !small && (id === "rx4" || id === "rx8")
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
let gestures;
function carousel(cover) {
  gestures?.abort();
  gestures = new AbortController();
  const options = { passive: true, signal: gestures.signal };
  const hero = $(".hero");
  const play = $("#play-slides");
  const photo = $("#cover"),
    viewer = $(".view-photo");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let progress;
  function countdown() {
    progress?.cancel();
    if (!reduced.matches)
      progress = play
        .querySelector("circle")
        .animate(
          [{ strokeDashoffset: "100" }, { strokeDashoffset: "0" }],
          5500,
        );
  }
  const stop = () => {
    progress?.cancel();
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
    countdown();
    slideClock = setInterval(() => {
      if (
        !document.hidden &&
        !document.querySelector("dialog[open]") &&
        hero.getBoundingClientRect().bottom > 0
      ) {
        show(1);
        countdown();
      }
    }, 5500);
  };
  hero.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      stop();
      show(e.key === "ArrowLeft" ? -1 : 1);
    }
  };
  const slides = (cover?.images || ["rx4", "rx0", "rx8"]).map((id, i) => {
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
    $(".headline h1 span").textContent = cover.first;
    $(".headline h1 em").textContent = cover.second;
    $(".intro p").textContent = cover.intro;
  }
  let n = 0;
  const wide = matchMedia("(min-width:1152px) and (min-height:600px)");
  function previews() {
    if (!wide.matches) return;
    for (const [selector, step] of [
      [".wing.before", -1],
      [".wing.after", 1],
    ]) {
      const button = $(selector),
        index = (n + step + 3) % 3;
      button.querySelector("img").src = img(slides[index][0]);
      button.querySelector("span").textContent = "0" + (index + 1);
      button.onclick = () => {
        stop();
        show(step);
      };
    }
  }
  wide.addEventListener("change", previews, options);
  function show(delta) {
    n = (n + delta + 3) % 3;
    previews();
    document
      .querySelectorAll("[data-frame]")
      .forEach((el, i) => el.setAttribute("aria-pressed", i === n));
    const url = img(slides[n][0]);
    const previousShot = hero.dataset.shot;
    hero.dataset.shot = slides[n][0];
    hero.querySelector(".previous")?.remove();
    if (delta && !reduced.matches && photo.complete && photo.naturalWidth) {
      // Manter a imagem visível até à descodificação da próxima.
      const last = photo.cloneNode(false);
      last.removeAttribute("id");
      last.dataset.shot = previousShot;
      last.classList.add("previous");
      last.alt = "";
      photo.after(last);
      photo.src = url;
      photo
        .decode()
        .then(() => {
          if (!last.isConnected) return;
          const fade = last.animate([{ opacity: 1 }, { opacity: 0 }], {
            duration: 420,
            easing: "ease-out",
            fill: "forwards",
          });
          fade.onfinish = () => last.remove();
        })
        .catch(() => last.remove());
    } else photo.src = url;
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
  $("#expand").onclick = () => {
    stop();
    lightbox(
      slides.map(([id, title]) => ({
        id,
        title,
        saved: sessionStorage["fav." + id] === "1",
      })),
      n,
    );
  };
  let start,
    suppressUntil = 0;
  viewer.onclick = (event) => {
    if (event.detail && performance.now() < suppressUntil) return;
    $("#expand").click();
  };
  function resetDrag() {
    start = null;
    $(".headline").style.transform = "";
  }
  hero.addEventListener(
    "touchstart",
    (e) => {
      resetDrag();
      if (e.touches.length === 1) start = e.touches[0];
    },
    options,
  );
  hero.addEventListener(
    "touchmove",
    (e) => {
      if (!start || e.touches.length !== 1) return resetDrag();
      const dx = e.touches[0].clientX - start.clientX,
        dy = e.touches[0].clientY - start.clientY;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) return resetDrag();
      if (Math.abs(dx) > 10 && !reduced.matches)
        $(".headline").style.transform =
          "translateX(" + Math.max(-2.6, Math.min(2.6, dx / 35)) + "%)";
    },
    options,
  );
  hero.addEventListener("touchcancel", resetDrag, options);
  hero.addEventListener(
    "touchend",
    (e) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX,
        dy = e.changedTouches[0].clientY - start.clientY;
      resetDrag();
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        suppressUntil = performance.now() + 400;
        stop();
        show(dx < 0 ? 1 : -1);
      }
    },
    options,
  );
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
    dialog.setAttribute("aria-label", x.title || "Fotografia");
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
        const url =
          location.origin + "/galeria?photo=" + encodeURIComponent(x.id);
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
  import("./pista.js?v=39")
    .then(({ drive }) => drive($(".hero")))
    .catch(() => {});
  carousel();
  const { events, live, gallery, cover } = await api("public/home").catch(
    () => ({ events: [], live: {}, gallery: [] }),
  );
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
