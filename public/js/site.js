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
$("#menu").onclick = (e) =>
  e.target.setAttribute("aria-expanded", $("nav").classList.toggle("open"));

const { albums, photos: archive } = {
  albums: [
    {
      id: "terra",
      name: "Terra no ar",
      event_id: null,
      category: "Rallycross",
      featured: 1,
      cover: "rx9",
    },
    {
      id: "lousada",
      name: "Lousada",
      event_id: null,
      category: "Rallycross",
      featured: 1,
      cover: "rx6",
    },
    {
      id: "limite",
      name: "No limite",
      event_id: null,
      category: "Rallycross",
      featured: 1,
      cover: "rx8",
    },
  ],
  photos: [
    {
      id: "rx9",
      title: "Saída da curva",
      caption: "",
      album_id: "terra",
      preview: "/assets/rx/9.webp",
      thumb: "/assets/rx/9-s.webp",
      category: "Rallycross",
      album: "Terra no ar",
    },
    {
      id: "rx8",
      title: "A. Sousa · 104",
      caption: "",
      album_id: "limite",
      preview: "/assets/rx/8.webp",
      thumb: "/assets/rx/8-s.webp",
      category: "Rallycross",
      album: "No limite",
    },
    {
      id: "rx7",
      title: "M. Munnich · 38",
      caption: "",
      album_id: "terra",
      preview: "/assets/rx/7.webp",
      thumb: "/assets/rx/7-s.webp",
      category: "Rallycross",
      album: "Terra no ar",
    },
    {
      id: "rx6",
      title: "Junto ao muro · 20",
      caption: "",
      album_id: "lousada",
      preview: "/assets/rx/6.webp",
      thumb: "/assets/rx/6-s.webp",
      category: "Rallycross",
      album: "Lousada",
    },
    {
      id: "rx5",
      title: "Kiss · 21",
      caption: "",
      album_id: "lousada",
      preview: "/assets/rx/5.webp",
      thumb: "/assets/rx/5-s.webp",
      category: "Rallycross",
      album: "Lousada",
    },
    {
      id: "rx4",
      title: "Euro RX de Portugal",
      caption: "",
      album_id: "lousada",
      preview: "/assets/rx/4.webp",
      thumb: "/assets/rx/4-s.webp",
      category: "Rallycross",
      album: "Lousada",
    },
    {
      id: "rx3",
      title: "Diante da bancada",
      caption: "",
      album_id: "lousada",
      preview: "/assets/rx/3.webp",
      thumb: "/assets/rx/3-s.webp",
      category: "Rallycross",
      album: "Lousada",
    },
    {
      id: "rx2",
      title: "Salto junto ao muro",
      caption: "",
      album_id: "limite",
      preview: "/assets/rx/2.webp",
      thumb: "/assets/rx/2-s.webp",
      category: "Rallycross",
      album: "No limite",
    },
    {
      id: "rx1",
      title: "Capotamento na curva",
      caption: "",
      album_id: "limite",
      preview: "/assets/rx/1.webp",
      thumb: "/assets/rx/1-s.webp",
      category: "Rallycross",
      album: "No limite",
    },
    {
      id: "rx0",
      title: "Duelo na terra",
      caption: "",
      album_id: "terra",
      preview: "/assets/rx/0.webp",
      thumb: "/assets/rx/0-s.webp",
      category: "Rallycross",
      album: "Terra no ar",
    },
  ],
};
const cfg = {};
const page = document.body.dataset.page,
  q = new URLSearchParams(location.search);
const section = (title, body, url = "", link = "Ver tudo") =>
  `<section class="block"><div class="head"><h2>${esc(title)}</h2>${url ? `<a class="link" href="${url}">${link} →</a>` : ""}</div>${body}</section>`;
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
function carousel() {
  const slides = ["rx0", "rx8", "rx4"].map((id, i) => [
    cfg["Banner " + (i + 1)] || id,
    cfg["Legenda " + (i + 1)] ||
      ["Duelo na terra", "Sob os holofotes", "Euro RX de Portugal"][i],
  ]);
  let n = 0;
  function show(delta) {
    n = (n + delta + 3) % 3;
    $("#cover").src =
      slides[n][0] === "rx0" ? "/assets/rx/0.webp" : img(slides[n][0]);
    $("#caption").textContent = $("#cover").alt = slides[n][1];
    $("#slide").textContent = "0" + (n + 1);
    $(".line").style.setProperty("--progress", ((n + 1) * 100) / 3 + "%");
  }
  $("#prev").onclick = () => show(-1);
  $("#next").onclick = () => show(1);
  show(0);
  $("#headline").textContent = cfg.Título || "Rallycross";
  $("#second").textContent = cfg["Segunda linha"] || "em foco.";
  $("#strap").textContent = cfg.Subtítulo || "Fotografia de automobilismo";
}
function lightbox(items, initial, personal = false) {
  const dialog = document.createElement("dialog");
  document.body.append(dialog);
  let i = initial;
  function show(delta) {
    i = (i + delta + items.length) % items.length;
    const x = items[i];
    dialog.innerHTML = `<img src="${img(x.id)}" alt="${esc(x.title)}"><div>${esc(x.title)} · ${i + 1} / ${items.length}</div><small>${esc(x.caption)}</small><div class="actions"><button aria-label="Anterior" id="back">←</button><button aria-label="Seguinte" id="forward">→</button>${personal ? "" : '<button id="save">' + (x.saved ? "♥ Guardada" : "♡ Favorita") + '</button><button id="share">Partilhar</button>'}${x.download ? '<a class="button" download href="' + img(x.id) + '?download">Descarregar</a>' : '<a class="button" href="/servicos?foto=' + x.id + '#pedido">Pedir foto</a>'}<button id="close">Fechar ×</button></div><output></output>`;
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
    start = e.touches.length === 1 ? e.touches[0] : null;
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
    if (q.has("fav")) draw();
  };
  show(0);
  dialog.showModal();
}
function paint(target, items, personal = false) {
  target.innerHTML =
    items
      .map(
        (x, i) =>
          `<button class="photo" data-index="${i}"><img loading="lazy" src="${img(x.id, true)}" alt="${esc(x.title || "Fotografia")}"></button>`,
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
  root.innerHTML = `<form class="tools" style="max-width:none"><input name="q" aria-label="Pesquisar fotografias" placeholder="Nome, número ou título" value="${esc(q.get("q"))}"><select name="album" aria-label="Álbum">${opts(albums, "Todos os álbuns")}</select><span><input id="fav" type="checkbox" name="fav" ${q.has("fav") ? "checked" : ""}><label style="display:inline" for="fav"> Favoritas desta sessão</label></span><button class="primary">Pesquisar</button><a href="/galeria">Limpar</a></form><p id="count" role="status"></p><div class="grid"></div>`;
  $("select").value = q.get("album") || "";
  for (const el of [$("select"), $("#fav")])
    el.onchange = () => $("form").requestSubmit();
  try {
    const { images } = await api(
      "public/gallery" +
        (q.get("event") ? "?event=" + encodeURIComponent(q.get("event")) : ""),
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
function agenda(events) {
  return cards(
    events,
    (x) =>
      `<article class="panel"><div class="label">${esc(date(x.start_date))} · ${status(x.status)}</div><h3>${esc(x.name)}</h3>${esc(x.championship)}<p>${esc([x.venue, x.circuit, x.region].filter(Boolean).join(" · "))}</p>${esc(x.description)}</article>`,
    "Ainda não há provas publicadas.",
  );
}
async function home() {
  carousel();
  const { events, live, gallery } = await api("public/home");
  $("#agenda").innerHTML =
    (live.live
      ? section("Em pista", standings(live), "/classificacoes", "Acompanhar")
      : "") +
    (gallery.length
      ? section(
          "Últimas fotografias",
          '<div class="grid" id="latest"></div>',
          "/galeria",
        )
      : "") +
    (events.length
      ? section("Provas", agenda(events.slice(0, 3)), "/calendario")
      : "");
  if (gallery.length) paint($("#latest"), gallery.slice(0, 3));
}
function standings({ session, standings: rows }) {
  const best = Math.min(...rows.map((x) => x.best_lap_ms ?? Infinity));
  const leader = rows[0];
  return (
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
    '<label>Sessão<select></select></label><div id="timing"></div><p role="status" id="update"></p>';
  const sel = $("select");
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
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 10000);
}
async function start() {
  if (location.hostname.endsWith(".workers.dev"))
    document.querySelector('header a[href="/portal"]').href =
      "https://telmopartilhas.pt/portal";
  if (page === "index") return home();
  if (page === "galeria") return gallery();
  if (page === "calendario")
    root.innerHTML = agenda((await api("public/events")).events);
  if (page === "classificacoes") return timing();
  if (page === "pilotos") {
    const { drivers } = await api("public/drivers");
    root.innerHTML =
      '<div class="tools"><input type="search" aria-label="Filtrar pilotos" placeholder="Nome, equipa ou número"></div><div id="list"></div>';
    const render = () =>
      ($("#list").innerHTML = cards(
        drivers.filter((x) =>
          normal([x.name, x.car_number, x.team, x.category].join(" ")).includes(
            normal($("input").value),
          ),
        ),
        (x) =>
          `<article class="panel"><div class="label">#${esc(x.car_number)} / ${esc(x.category)}</div><h3>${esc(x.name)}</h3>${esc(x.team)}</article>`,
        drivers.length
          ? "Sem correspondências."
          : "Ainda não há pilotos publicados.",
      ));
    $("input").oninput = render;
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
start().catch(() => {
  if (page !== "index")
    root.innerHTML =
      '<p role="alert">Não foi possível atualizar os dados. <a href="">Tentar novamente</a></p>';
});
