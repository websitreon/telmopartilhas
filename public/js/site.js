import { classify } from "./championship.js";
import { $, root, api, esc, ms, img, table, opts, bind } from "./common.js";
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
const link = (v, label) =>
  /^https:\/\//i.test(v)
    ? `<a href="${esc(v)}" rel="noopener noreferrer">${esc(label)} →</a>`
    : "";
const picture = (x, small = true) =>
  x ? `<img loading="lazy" src="${img(x, small)}" alt="">` : "";
const article = (x) =>
  `<a class="panel" href="/artigo/${x.id}">${picture(x.image)}<small>${esc(x.kind)}</small><h3>${esc(x.title)}</h3>${esc(x.body.slice(0, 125))}…</a>`;
const driver = (x) =>
  `<article class="panel">${picture(x.portrait)}<span class="label">#${esc(x.car_number)} / ${esc(x.category)}</span><h3>${esc(x.name)}</h3>${esc([x.team, x.car].filter(Boolean).join(" · "))}<p>${esc(x.bio)}</p><small>${esc(x.sponsors)}</small>${link(x.social, "Perfil")} <a href="/galeria?q=${encodeURIComponent(x.name)}">Fotografias →</a></article>`;
const album = (x) =>
  `<a class="tile" href="/galeria?album=${x.id}">${picture(x.cover)}<span class="label">${esc(x.category || "Portefólio")}</span><h3>${esc(x.name)} →</h3></a>`;
const contact = `<form id="contacto"><label>O teu email<input type="email" name="email" required autocomplete="email"></label><label>Assunto<select name="kind">${["Contacto", "Reportagem", "Compra de fotografia", "Conta de piloto", "Recuperar acesso", "Pedido RGPD"].map((x) => "<option>" + x + "</option>").join("")}</select></label><label>Mensagem<textarea name="body" maxlength="4000" required>${q.has("foto") ? "Fotografia " + esc(q.get("foto")) : ""}</textarea></label><div><input id="consent" type="checkbox" name="consent" required> <label style="display:inline" for="consent">Autorizo o tratamento dos dados para responder ao pedido.</label> <a class="link" href="/privacidade">Privacidade</a></div><div class="challenge"></div><button type="submit" class="primary">Enviar pedido</button><output></output></form>`;
let site, cfg;
function eventCard(x) {
  const list = site.sessions.filter((s) => s.event_id === x.id);
  return `<article class="panel"><div class="label">${date(x.start_date)} · ${status(x.status)}</div><h3>${esc(x.name)}</h3>${esc([x.circuit, x.venue, x.location, x.region].filter(Boolean).join(" · "))}<p>${esc(x.description)}</p><small>${esc(x.info)}</small>${list.map((s) => `<p><a href="/classificacoes?id=${s.id}">${esc(s.name)} · ${status(s.status)} →</a><small>${esc(s.scheduled_at.replace("T", " ").slice(0, 16))}</small></p>`).join("")}<a href="/galeria?event=${x.id}">Galeria →</a></article>`;
}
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
    dialog.innerHTML = `<img src="${img(x.id)}" alt="${esc(x.title)}"><div>${esc(x.title)} · ${i + 1} / ${items.length}</div><small>${esc(x.caption)}</small><div class="actions"><button aria-label="Anterior" id="back">←</button><button aria-label="Seguinte" id="forward">→</button>${personal ? "" : '<button id="save">' + (x.saved ? "♥ Guardada" : "♡ Favorita") + '</button><button id="share">Partilhar</button>'}${x.download ? '<a class="button" download href="' + img(x.id) + '?download">Descarregar</a>' : '<a class="button" href="/servicos?foto=' + x.id + '#contacto">Pedir foto</a>'}<button id="close">Fechar ×</button></div><output></output>`;
    $("#back").onclick = () => show(-1);
    $("#forward").onclick = () => show(1);
    $("#close").onclick = () => dialog.close();
    if (!personal) {
      $("#save").onclick = async () => {
        try {
          await api("favorite", { id: x.id, save: !x.saved });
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
    if (site.preview)
      dialog.querySelectorAll("#save,a").forEach((el) => el.remove());
    $("#close").focus();
  }
  dialog.onkeydown = (e) => {
    if (e.key === "ArrowLeft") show(-1);
    if (e.key === "ArrowRight") show(1);
  };
  dialog.onclose = () => dialog.remove();
  show(0);
  dialog.showModal();
}
export function photos(target, items, personal = false) {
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
async function gallery() {
  const filters = {
    album: [site.albums, "Álbuns"],
    event: [site.events, "Provas"],
    championship: [
      [...new Set(site.events.map((x) => x.championship))],
      "Campeonatos",
    ],
    season: [site.seasons, "Épocas"],
    category: [
      [
        ...new Set(
          [...site.albums, ...site.drivers]
            .map((x) => x.category)
            .filter(Boolean),
        ),
      ],
      "Categorias",
    ],
  };
  root.innerHTML = `<form class="tools" style="max-width:none"><input name="q" aria-label="Piloto ou número" placeholder="Piloto ou número" value="${esc(q.get("q"))}">${Object.entries(
    filters,
  )
    .map(
      ([k, [rows, title]]) =>
        `<select aria-label="${title}" name="${k}">${opts(rows, title)}</select>`,
    )
    .join(
      "",
    )}<span><input name="fav" type="checkbox" id="fav" ${q.has("fav") ? "checked" : ""}> <label style="display:inline" for="fav">Favoritas</label></span><button class="primary">Pesquisar</button><a href="/galeria">Limpar</a></form><div class="grid"></div><div class="tools" id="more"></div>`;
  if (site.preview) {
    $("#fav").parentElement.remove();
    for (const k of ["event", "season", "championship"])
      document.querySelector('[name="' + k + '"]').remove();
  }
  for (const k in filters)
    if ($("[name=" + k + "]")) $("[name=" + k + "]").value = q.get(k) || "";
  let items = [];
  async function more() {
    q.set("offset", items.length);
    const next = await api("public/gallery?" + q);
    items.push(...next);
    photos($(".grid"), items);
    $("#more").innerHTML =
      next.length === 24 ? "<button>Carregar mais</button>" : "";
    if ($("#more button")) $("#more button").onclick = more;
  }
  await more();
  if (q.has("photo") && items.length) lightbox(items, 0);
}
let previous = {},
  updating = false,
  queued = false;
async function live() {
  if (updating) {
    queued = true;
    return;
  }
  updating = true;
  try {
    const id = q.get("id") || "";
    const b = await api(
      "public/live" + (id ? "?id=" + encodeURIComponent(id) : ""),
    );
    const el = $("#live");
    if (!b) {
      el.innerHTML =
        '<div class="panel">Sem sessões em direto. <a href="/calendario">Consultar calendário →</a></div>';
      return;
    }
    const { session: s, rows } = b;
    el.innerHTML =
      `<div class="head"><h3>${esc(s.event_name)} / ${esc(s.name)}</h3><span class="${s.official ? "best" : "warn"}">${s.official ? "Oficial" : "Provisório"} · ${status(s.status)} · ${esc(s.flag)}</span></div>` +
      table(
        "Pos.|N.º|Piloto|Equipa|Categoria|Voltas|Última|Melhor|Total|Líder|Anterior|Joker|Pen.|Estado|Pts",
        rows.map((x) => {
          const old = previous[x.entry_id];
          previous[x.entry_id] = x.position;
          return [
            x.position +
              (old && old !== x.position
                ? old > x.position
                  ? '<span class="best"> ▲</span>'
                  : '<span class="danger"> ▼</span>'
                : ""),
            esc(x.car_number),
            esc(x.name),
            esc(x.team),
            esc(x.category),
            x.laps,
            ms(x.last),
            '<b class="' +
              (x.fastest ? "best" : "") +
              '">' +
              ms(x.best) +
              "</b>",
            ms(x.adjusted),
            ms(x.gap),
            ms(x.interval),
            x.joker,
            x.penalty
              ? '<span class="warn">+' + ms(x.penalty) + "</span>"
              : "—",
            esc(x.state),
            x.points,
          ];
        }),
      );
  } catch {
    $("#live").textContent = "Sem ligação aos tempos. A tentar novamente…";
  } finally {
    updating = false;
    if (queued) {
      queued = false;
      void live();
    }
  }
}
function connect(refresh = null) {
  let timer;
  function sync() {
    if (!refresh) return;
    clearTimeout(timer);
    timer = setTimeout(
      () =>
        refresh().catch(() => {
          const msg = $("#sync");
          if (msg) msg.textContent = "A recuperar a ligação à classificação…";
        }),
      250,
    );
  }
  live();
  if (site.preview) return;
  let ws;
  function open() {
    ws = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/api/live",
    );
    ws.onmessage = (e) => {
      live();
      if (e.data === "championship") sync();
    };
    ws.onopen = () => {
      live();
      sync();
    };
    ws.onclose = () => setTimeout(open, 15000);
  }
  open();
  setInterval(() => {
    if (!document.hidden) {
      live();
      if (ws.readyState !== WebSocket.OPEN) sync();
    }
  }, 30000);
}
function ranking() {
  root.innerHTML =
    `<div class="tools"><select aria-label="Sessão" id="session">${opts(
      site.sessions.map((s) => ({
        id: s.id,
        name: s.event_name + " / " + s.name,
      })),
      "Em direto",
    )}</select></div><div id="live"></div>` +
    section(
      "Campeonato",
      `<div class="tools"><select aria-label="Época" id="season">${opts(site.seasons, "Escolher época")}</select><select id="event" aria-label="Prova">${opts(site.events, "Todas as provas")}</select><select id="category" aria-label="Categoria">${opts([...new Set(site.standings.map((s) => s.category))], "Todas as categorias")}</select></div><div id="points"></div>`,
    );
  $("#session").value = q.get("id") || "";
  $("#session").onchange = (e) =>
    (location.href = "/classificacoes?id=" + e.target.value);
  function update() {
    const list = classify(
      site.standings,
      $("#season").value,
      $("#event").value,
      $("#category").value,
    );
    $("#points").innerHTML = table(
      "Pos.|Piloto|Pontos|Vitórias|Melhor volta",
      list.map((x) => [x.place, esc(x.name), x.points, x.wins, ms(x.best)]),
    );
  }
  root.insertAdjacentHTML(
    "beforeend",
    '<small id="sync" role="status"></small><div id="records"></div>',
  );
  function optionSet(id, rows, title, initial = false) {
    const el = $("#" + id),
      old = el.value;
    el.innerHTML = opts(rows, title);
    if (initial && rows.length) el.selectedIndex = 1;
    else if ([...el.options].some((o) => o.value === old)) el.value = old;
  }
  function filterOptions() {
    const events = site.events.filter(
      (e) => (e.season_id ?? "") === $("#season").value,
    );
    optionSet("event", events, "Todas as provas");
    optionSet(
      "category",
      [
        ...new Set(
          site.standings
            .filter((r) => (r.season_id ?? "") === $("#season").value)
            .map((r) => r.category)
            .filter(Boolean),
        ),
      ],
      "Todas as categorias",
    );
    update();
  }
  function render(initial) {
    optionSet(
      "session",
      site.sessions.map((s) => ({
        id: s.id,
        name: s.event_name + " / " + s.name,
      })),
      "Em direto",
    );
    optionSet("season", site.seasons, "Sem época associada", initial);
    filterOptions();
    const records = new Map();
    for (const x of site.standings) {
      const e = site.events.find((e) => e.id === x.event_id);
      if (!e?.circuit || !x.best) continue;
      const key = e.circuit + " · " + x.category;
      if (!records.has(key) || records.get(key).best > x.best)
        records.set(key, x);
    }
    $("#records").innerHTML = records.size
      ? section(
          "Recordes no arquivo",
          table(
            "Circuito e categoria|Piloto|Volta",
            Array.from(records, ([k, x]) => [esc(k), esc(x.name), ms(x.best)]),
          ),
        )
      : "";
    $("#sync").textContent = "";
  }
  $("#season").onchange = filterOptions;
  $("#event").onchange = $("#category").onchange = update;
  render(true);
  let revision = 0;
  connect(async () => {
    const request = ++revision;
    const data = await api("public/site");
    if (request !== revision) return;
    site = data;
    render(false);
  });
}
function challenge() {
  if (!site.sitekey || !$(".challenge")) return;
  const script = document.createElement("script");
  script.src =
    "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  script.onload = () =>
    document
      .querySelectorAll(".challenge")
      .forEach((el) => window.turnstile.render(el, { sitekey: site.sitekey }));
  document.head.append(script);
}
async function main() {
  site = await api("public/site" + (page === "index" ? "?visit" : ""));
  if (site.preview) {
    document
      .querySelector("header")
      .insertAdjacentHTML(
        "beforebegin",
        '<div style="text-align:center;padding:6px;background:#13272a;font-size:13px">Versão de testes · Portefólio em modo de leitura</div>',
      );
    if (page === "portal") {
      root.innerHTML =
        "<p>A área privada está desativada nesta versão de testes.</p>";
      return;
    }
  }
  cfg = Object.fromEntries(site.settings.map((x) => [x.name, x.value]));
  if (/^#[a-f0-9]{6}$/i.test(cfg.Cor))
    document.documentElement.style.setProperty("--a", cfg.Cor);
  if (cfg.Logótipo) $(".brand img").src = img(cfg.Logótipo);
  $("#social").innerHTML =
    ["Instagram", "Facebook", "YouTube"].map((k) => link(cfg[k], k)).join(" ") +
    site.news
      .filter((x) => x.kind === "Página")
      .map((x) => `<a href="/artigo/${x.id}">${esc(x.title)}</a>`)
      .join("");
  const upcoming = site.events.filter((x) =>
      ["upcoming", "live"].includes(x.status),
    ),
    news = site.news.filter((x) => x.kind !== "Página");
  const search = document.createElement("details");
  search.innerHTML =
    '<summary>Pesquisar no site</summary><form><input type="search" aria-label="Pesquisar no site" name="term" placeholder="Pilotos, provas, notícias e fotografias" required minlength="2"><button type="submit">Pesquisar</button><output></output><div class="stack"></div></form>';
  $("footer").before(search);
  search.className = "wrap";
  bind(search.querySelector("form"), async (d) => {
    const hits = await api("public/search?q=" + encodeURIComponent(d.term));
    search.querySelector(".stack").innerHTML = hits
      .map(
        (x) =>
          '<a class="link" href="' +
          esc(x.url) +
          '">' +
          esc(x.kind) +
          " · " +
          esc(x.title) +
          "</a>",
      )
      .join("");
    return hits.length + " resultados";
  });
  if (page === "index") {
    carousel();
    const last = site.sessions.find((x) => x.status === "finished"),
      featured = site.drivers.filter((d) => d.featured);
    root.innerHTML =
      section(
        cfg.Galerias || "Galerias em destaque",
        cards(
          site.albums.filter((a) => a.cover && a.featured).slice(0, 3),
          album,
        ),
        "/galeria",
        "Todas as fotografias",
      ) +
      section(
        "Na pista",
        '<div id="live"></div>',
        last ? "/classificacoes?id=" + last.id : "/classificacoes",
        last ? "Últimos resultados" : "Classificações",
      ) +
      section(
        "Próximas provas",
        cards(
          upcoming.slice(0, 3),
          eventCard,
          "Ainda não há novas datas confirmadas.",
        ),
        "/calendario",
        "Calendário",
      ) +
      (news.length
        ? section(
            "Últimas reportagens",
            cards(news.slice(0, 3), article),
            "/noticias",
          )
        : "") +
      (featured.length
        ? section("Pilotos em destaque", cards(featured, driver), "/pilotos")
        : "") +
      (site.sponsors.length
        ? section(
            "Parceiros",
            cards(
              site.sponsors,
              (x) =>
                `<div class="panel">${picture(x.image)}${link(x.url, x.name) || esc(x.name)}</div>`,
            ),
          )
        : "") +
      section("Contacta o Telmo", contact);
    connect();
  } else if (page === "galeria") await gallery();
  else if (page === "calendario")
    root.innerHTML =
      cards(upcoming, eventCard, "Sem provas agendadas.") +
      section(
        "Arquivo",
        cards(
          site.events.filter((x) => !upcoming.includes(x)).reverse(),
          eventCard,
        ),
      );
  else if (page === "classificacoes") ranking();
  else if (page === "noticias" || page === "pilotos") {
    const isNews = page === "noticias",
      list = isNews ? news : site.drivers;
    const x = site.news.find((x) => location.pathname === "/artigo/" + x.id);
    if (x)
      root.innerHTML = `<article class="panel copy">${picture(x.image, false)}<h2>${esc(x.title)}</h2><p>${esc(x.body)}</p></article>`;
    else {
      root.innerHTML =
        '<div class="tools"><input type="search" aria-label="Pesquisar" placeholder="Pesquisar por nome ou categoria"></div><div id="list"></div>';
      const filter = () =>
        ($("#list").innerHTML = cards(
          list.filter((x) =>
            Object.values(x)
              .join(" ")
              .toLowerCase()
              .includes($("#content input").value.toLowerCase()),
          ),
          isNews ? article : driver,
        ));
      $("#content input").oninput = filter;
      filter();
      if (!isNews) {
        $("#list").insertAdjacentHTML(
          "afterend",
          '<div id="comparison"></div>',
        );
        const { compareDrivers } = await import("./compare.js");
        compareDrivers(site);
      }
    }
  } else if (page === "portal")
    await (await import("./portal.js")).portal(contact, photos);
  else if (page === "servicos")
    root.innerHTML =
      `<div class="panel copy">${esc(cfg.Serviços || "Reportagens de provas, acompanhamento de pilotos e fotografias para equipas e parceiros. Indica a prova, o número do carro e como pretendes utilizar as imagens.")}</div>` +
      section("Fazer um pedido", contact);
  else
    root.innerHTML =
      '<div class="copy">' +
      esc(
        cfg[page] ||
          {
            privacidade:
              "Os contactos e pedidos ficam na base de dados da plataforma para que a equipa possa responder. Os dados das contas são usados para gerir o acesso e associar fotografias e resultados. Para pedir acesso, retificação ou eliminação, seleciona Pedido RGPD no formulário de contacto.",
            cookies:
              "O portal usa cookies de sessão para autenticação. Ao guardar favoritas sem conta, o navegador recebe um identificador durante 180 dias. A administração usa Cloudflare Access. O Turnstile verifica os pedidos de acesso e contacto.",
            termos:
              "As fotografias são da autoria de Telmo Partilhas. Contacta o fotógrafo para combinar uma licença de utilização. Os tempos são provisórios até à validação indicada na sessão.",
          }[page],
      ) +
      "</div>";
  if (site.preview && $("#contacto"))
    $("#contacto").outerHTML =
      "<p>O envio de pedidos está desativado nesta versão de testes.</p>";
  if ($("#contacto")) {
    if (q.has("foto")) $("#contacto select").value = "Compra de fotografia";
    bind($("#contacto"), async (data) => {
      try {
        await api("contact", { ...data, token: data["cf-turnstile-response"] });
        $("#contacto").reset();
        return "Pedido recebido pela equipa.";
      } finally {
        window.turnstile?.reset();
      }
    });
    if (location.hash === "#contacto") $("#contacto").scrollIntoView();
  }
  challenge();
}
main().catch((e) => {
  root.textContent = "Não foi possível carregar esta página. " + e.message;
  console.error(e);
});
