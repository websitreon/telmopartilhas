(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (v) =>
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
  const base =
    document.body.dataset.maintenance === "on" ? "/admin/painel" : "";
  async function api(url, options = {}) {
    const r = await fetch(base + url, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
    });
    const type = r.headers.get("content-type") || "";
    const d = type.includes("json")
      ? await r.json()
      : { error: await r.text() };
    if (!r.ok || d.ok === false) throw new Error(d.error || `HTTP ${r.status}`);
    return d;
  }
  const json = (url, data) =>
    api(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
  const formStatus = (selector, message, error = false) => {
    const el = $(selector);
    if (el) {
      el.textContent = message;
      el.classList.toggle("error", error);
    }
  };
  let cache = { drivers: [], events: [], sessions: [], media: [] };
  const moreMedia = $("#more-media");
  function renderMedia() {
    moreMedia.hidden = cache.next == null;
    $("#more-status").textContent =
      cache.next == null
        ? ""
        : cache.media.length + " fotografias carregadas. Há mais no arquivo.";
    $("#media-list").innerHTML =
      cache.media
        .map(
          (m) =>
            `<div class="list-row"><img loading="lazy" src="${esc(base + m.url)}" alt=""><span><b>${esc(m.title || m.filename)}</b><small>${esc(m.album || m.event_name || "Sem prova")} · ${m.is_public ? "PÚBLICA" : "PRIVADA"}${m.driver_id ? " · " + esc(cache.drivers.find((d) => d.id === m.driver_id)?.name || "Piloto") : ""}</small></span><a href="${esc(base + m.url)}" target="_blank" rel="noopener">Abrir ↗</a><button data-deliver="${esc(m.id)}">${m.driver_id ? "Alterar piloto" : "Atribuir"}</button>${m.builtin ? `<button data-edit="${esc(m.id)}">Editar</button>` : ""}</div>`,
        )
        .join("") || '<p class="list-empty">Ainda sem fotografias.</p>';
  }
  moreMedia.onclick = async () => {
    const current = cache;
    moreMedia.disabled = true;
    try {
      const page = await api("/api/admin/media?offset=" + current.next);
      if (cache !== current) return;
      cache.media.push(...page.media);
      cache.next = page.next;
      renderMedia();
      await setupCover();
    } catch {
      $("#more-status").textContent =
        "Não foi possível carregar mais fotografias. Tenta novamente.";
    } finally {
      moreMedia.disabled = false;
    }
  };
  async function refresh() {
    try {
      const health = await api("/api/health").catch(() => ({ ok: false }));
      $("#system-health").textContent =
        health.database && health.media_storage
          ? "D1 disponível · R2 configurado"
          : "Verificar ligação a D1 e R2";
      $("#system-health").classList.toggle("bad", !health.ok);
      const over = await api("/api/admin/overview");
      const [drivers, events, sessions, media, archive] = await Promise.all([
        api("/api/admin/drivers"),
        api("/api/admin/events"),
        api("/api/admin/sessions"),
        api("/api/admin/media"),
        api("/api/admin/archive"),
      ]);
      cache = {
        drivers: drivers.drivers,
        events: events.events,
        sessions: sessions.sessions,
        media: media.media,
        next: media.next,
        finals: archive.finals,
      };
      renderLists();
      showArchive();
      $("#roster-count").textContent =
        cache.drivers.filter((d) => d.profile).length +
        " perfis desportivos sem acesso · " +
        cache.drivers.filter((d) => !d.profile).length +
        " contas";
      fillSelects();
      dashboard(over.metrics);
    } catch (error) {
      $("#system-health").textContent = error.message.includes(
        "Cloudflare Access",
      )
        ? "Acesso restrito: inicia sessão no Cloudflare Access."
        : error.message;
      $("#system-health").classList.add("bad");
    }
  }
  function renderLists() {
    $("#drivers-list").innerHTML =
      cache.drivers
        .map(
          (d) =>
            `<div class="list-row"><span><b>${esc(d.car_number || "—")}</b> ${esc(d.name)}<small>${esc(d.category)} · ${d.profile ? "Arquivo 2026" : esc(d.email)}</small></span>${d.profile ? `<button data-profile="${esc(d.id)}">Criar conta</button>` : `<i>${d.active ? "ATIVO" : "INATIVO"}</i>`}</div>`,
        )
        .join("") || '<p class="list-empty">Ainda sem pilotos.</p>';
    $("#events-list").innerHTML =
      cache.events
        .map(
          (e) =>
            `<div class="list-row"><span><b>${esc(e.name)}</b><small>${esc(e.venue)} · ${new Date(e.start_date).toLocaleDateString("pt-PT")}</small></span><i>${e.entries_count} INSCRITOS</i></div>`,
        )
        .join("") || '<p class="list-empty">Ainda sem provas.</p>';
    $("#sessions-list").innerHTML =
      cache.sessions
        .map(
          (s) =>
            `<div class="list-row"><span><b>${esc(s.event_name)} · ${esc(s.name)}</b><small>${esc(s.session_type)} · ${esc(s.classification_mode)}</small></span><div class="row-actions"><i>${esc(s.status).toUpperCase()}</i>${s.status === "scheduled" ? `<button data-session-action="start" data-id="${esc(s.id)}">INICIAR</button>` : s.status === "live" ? `<button data-session-action="finish" data-id="${esc(s.id)}">TERMINAR</button>` : ""}</div></div>`,
        )
        .join("") ||
      '<p class="list-empty">Ainda não criaste sessões para cronometrar.</p>';
    renderMedia();
    document.querySelectorAll("[data-session-action]").forEach((button) =>
      button.addEventListener("click", async () => {
        button.disabled = true;
        try {
          await json(
            `/api/admin/sessions/${button.dataset.id}/${button.dataset.sessionAction}`,
            {},
          );
          await refresh();
        } catch (e) {
          button.disabled = false;
          alert(e.message);
        }
      }),
    );
  }
  function fillSelects() {
    const current = [
      "#entry-event",
      "#session-event",
      "#live-session",
      "#profile",
    ].map((k) => [k, $(k).value]);
    $("#profile").innerHTML =
      '<option value="">Novo piloto</option>' +
      cache.drivers
        .filter((d) => d.profile)
        .map(
          (d) =>
            `<option value="${esc(d.id)}">#${esc(d.car_number)} · ${esc(d.name)}</option>`,
        )
        .join("");

    const eventOptions =
      '<option value="">Escolher prova</option>' +
      cache.events
        .map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`)
        .join("");
    ["#session-event", "#entry-event", "#media-event"].forEach(
      (sel) =>
        ($(sel).innerHTML =
          sel === "#media-event"
            ? '<option value="">Sem prova associada</option>' +
              cache.events
                .map(
                  (e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`,
                )
                .join("")
            : eventOptions),
    );
    $("#entry-driver").innerHTML =
      '<option value="">Escolher piloto</option>' +
      cache.drivers
        .filter((d) => d.active)
        .map(
          (d) =>
            `<option value="${esc(d.id)}">${esc(d.car_number)} · ${esc(d.name)}</option>`,
        )
        .join("");
    $("#media-driver").innerHTML = $("#entry-driver").innerHTML.replace(
      "Escolher piloto",
      "Sem piloto associado",
    );
    $("#live-session").innerHTML =
      '<option value="">Escolher sessão</option>' +
      cache.sessions
        .filter((s) => s.status === "live")
        .map(
          (s) =>
            `<option value="${esc(s.id)}">${esc(s.event_name)} · ${esc(s.name)}</option>`,
        )
        .join("");
    for (const [key, value] of current)
      if (value && Array.from($(key).options).some((o) => o.value === value))
        $(key).value = value;
    if ($("#entry-event").value)
      $("#entry-event").dispatchEvent(new Event("change"));
    if (!$("#live-session").value && $("#live-session").options.length === 2)
      $("#live-session").selectedIndex = 1;
    $("#live-session").dispatchEvent(new Event("change"));
  }
  $("#driver-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      data = Object.fromEntries(f.entries());
    formStatus("#driver-status", "A criar piloto...");
    try {
      await json("/api/admin/drivers", data);
      e.target.reset();
      formStatus("#driver-status", "Conta criada com sucesso.");
      await refresh();
    } catch (err) {
      formStatus("#driver-status", err.message, true);
    }
  });
  $("#event-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      data = Object.fromEntries(f.entries());
    if (data.start_date)
      data.start_date = new Date(data.start_date).toISOString();
    if (data.end_date) data.end_date = new Date(data.end_date).toISOString();
    formStatus("#event-status", "A criar prova...");
    try {
      await json("/api/admin/events", data);
      e.target.reset();
      formStatus("#event-status", "Prova criada.");
      await refresh();
    } catch (err) {
      formStatus("#event-status", err.message, true);
    }
  });
  $("#session-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    formStatus("#session-status", "A criar sessão...");
    try {
      await json("/api/admin/sessions", data);
      e.target.reset();
      formStatus("#session-status", "Sessão criada.");
      await refresh();
    } catch (err) {
      formStatus("#session-status", err.message, true);
    }
  });
  $("#entry-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());
    formStatus("#entry-status", "A guardar inscrição...");
    try {
      await json("/api/admin/entries", data);
      formStatus("#entry-status", "Inscrição criada.");
      await refresh();
    } catch (err) {
      formStatus("#entry-status", err.message, true);
    }
  });
  $("#entry-event").addEventListener("change", async (e) => {
    try {
      const d = await api(
        `/api/admin/entries?event=${encodeURIComponent(e.target.value)}`,
      );
      $("#entries-list").innerHTML =
        d.entries
          .map(
            (x) =>
              `<div class="list-row"><span><b>${esc(x.car_number)} · ${esc(x.driver_name)}</b><small>${esc(x.transponder_code?.startsWith("manual:") ? "Cronometragem manual" : x.transponder_code)}</small></span></div>`,
          )
          .join("") || '<p class="list-empty">Sem inscrições nesta prova.</p>';
    } catch {}
  });
  $("#live-session").addEventListener("change", async (e) => {
    const select = $("#lap-entry");
    select.innerHTML = '<option value="">A carregar...</option>';
    try {
      const s = cache.sessions.find((x) => x.id === e.target.value);
      if (!s) {
        select.innerHTML =
          '<option value="">Seleciona primeiro a sessão</option>';
        return;
      }
      const d = await api(
        `/api/admin/entries?event=${encodeURIComponent(s.event_id)}`,
      );
      select.innerHTML =
        '<option value="">Selecionar piloto</option>' +
        d.entries
          .map(
            (x) =>
              `<option value="${esc(x.id)}">${esc(x.car_number)} · ${esc(x.driver_name)}</option>`,
          )
          .join("");
    } catch (err) {
      select.innerHTML = `<option value="">${esc(err.message)}</option>`;
    }
  });
  $("#manual-lap-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      seconds = Number(f.get("lap_seconds"));
    formStatus("#lap-status", "A registar volta...");
    try {
      await json("/api/admin/timing/manual-lap", {
        session_id: f.get("session_id"),
        entry_id: f.get("entry_id"),
        lap_time_ms: Math.round(seconds * 1000),
        note: f.get("note"),
      });
      formStatus(
        "#lap-status",
        "Volta guardada. A classificação pública será atualizada.",
      );
      e.target.elements.lap_seconds.value = "";
      e.target.elements.note.value = "";
      await livePanel();
    } catch (err) {
      formStatus("#lap-status", err.message, true);
    }
  });
  $("#media-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form),
      files = data.getAll("file"),
      btn = form.querySelector("button");
    if (btn.disabled) return;
    const failed = [];
    btn.disabled = true;
    try {
      for (const [i, file] of files.entries()) {
        formStatus(
          "#media-status",
          "A carregar " + (i + 1) + " de " + files.length + "…",
        );
        data.set("file", file);
        try {
          await api("/api/admin/media", { method: "POST", body: data });
        } catch (error) {
          failed.push(file.name + " — " + error.message);
        }
      }
      const visibility = data.has("is_public") ? "Públicas" : "Privadas";
      form.reset();
      previews();
      await refresh();
      formStatus(
        "#media-status",
        visibility +
          " · " +
          (files.length - failed.length) +
          " de " +
          files.length +
          " guardadas. " +
          failed.join(" / "),
        !!failed.length,
      );
    } finally {
      btn.disabled = false;
    }
  });
  document
    .querySelectorAll("[data-year]")
    .forEach((x) => (x.textContent = new Date().getFullYear()));

  function navigate() {
    const dest =
      Array.from(document.querySelectorAll("nav a")).find(
        (el) => el.hash === location.hash,
      ) || $("nav a");
    document
      .querySelectorAll("nav a")
      .forEach((el) => el.classList.toggle("on", el === dest));
    document
      .querySelectorAll("main>section")
      .forEach(
        (section) => (section.hidden = section.id !== dest.hash.slice(1)),
      );
    $("h1").textContent = dest.textContent;
    window.scrollTo(0, 0);
    if (dest.hash === "#tempos") livePanel();
  }
  window.addEventListener("hashchange", navigate);
  $("#refresh").onclick = refresh;
  for (const el of document.querySelectorAll(".filter")) {
    const list = el.nextElementSibling;
    const filter = () => {
      for (const row of list.children)
        row.hidden = !row.textContent
          .toLowerCase()
          .includes(el.value.toLowerCase());
    };
    el.oninput = filter;
    new MutationObserver(filter).observe(list, { childList: true });
  }
  let urls = [];
  function previews() {
    urls.forEach((url) => URL.revokeObjectURL(url));
    const files = Array.from($("#files").files);
    urls = files.slice(0, 10).map((f) => URL.createObjectURL(f));
    $("#uploads").innerHTML = files.length
      ? "<p>" +
        files.length +
        " selecionadas · " +
        (files.reduce((t, f) => t + f.size, 0) / 1048576).toFixed(1) +
        " MB</p>" +
        urls.map((url) => `<img alt="" src="${url}">`).join("")
      : "";
  }
  $("#files").onchange = previews;
  function dashboard(metrics) {
    $("#metrics").innerHTML = [
      ["Perfis", cache.drivers.length, "pilotos"],
      ["Provas", cache.events.length, "provas"],
      ["Em direto", metrics.live_sessions, "sessoes"],
      ["Voltas locais", metrics.laps, "tempos"],
      [
        "Fotografias",
        metrics.media + cache.media.filter((m) => m.builtin).length,
        "fotografias",
      ],
    ]
      .map(
        ([label, n, key]) =>
          `<a href="#${key}"><small>${label}</small><b>${n ?? "—"}</b></a>`,
      )
      .join("");
    $("#upcoming").innerHTML =
      cache.events
        .filter((e) => e.status === "upcoming")
        .sort((a, b) => a.start_date.localeCompare(b.start_date))
        .slice(0, 4)
        .map(
          (e) =>
            `<div class="list-row">${esc(e.name)} <b>${new Date(e.start_date).toLocaleDateString("pt-PT")}</b></div>`,
        )
        .join("") || "<p>Sem provas agendadas.</p>";
    $("#current").innerHTML =
      cache.sessions
        .filter((x) => x.status === "live")
        .map(
          (x) =>
            `<a class="list-row" href="#tempos">${esc(x.event_name)} · ${esc(x.name)} →</a>`,
        )
        .join("") || "<p>Sem sessões em direto.</p>";
    $("#recent").innerHTML =
      cache.media
        .slice(0, 6)
        .map(
          (m) =>
            `<a href="${esc(base + m.url)}" target="_blank" rel="noopener"><img src="${esc(base + m.url)}" alt="${esc(m.title || m.filename)}"><small>${m.is_public ? "Pública" : "Privada"}</small></a>`,
        )
        .join("") || "<p>Ainda não há carregamentos.</p>";
    setupCover().catch(
      () =>
        ($("#cover-status").textContent = "Não foi possível carregar a capa."),
    );
  }
  async function livePanel() {
    if ($("#tempos").hidden) return;
    try {
      const id = $("#live-session").value;
      const data = await api(
        id
          ? "/api/public/sessions/" + encodeURIComponent(id) + "/standings"
          : "/api/public/live",
      );
      $("#laps").innerHTML = data.session
        ? `<p>${esc(data.session.name)}</p>` +
          data.standings
            .map(
              (x) =>
                `<div class="list-row">${x.position}. ${esc(x.driver_name)} <b>${x.lap_count} v. · ${x.last_ms ? (x.last_ms / 1000).toFixed(3) + " s" : "—"}</b></div>`,
            )
            .join("")
        : "<p>Sem sessões ativas. Inicia uma sessão para acompanhar o direto.</p>";
    } catch {
      $("#laps").textContent = "Não foi possível consultar os tempos.";
    }
  }
  $("#live-session").addEventListener("change", livePanel);
  setInterval(() => {
    if (!document.hidden) livePanel();
  }, 10000);
  const form = $("#cover-form");
  let draft;
  function preview() {
    const data = Object.fromEntries(new FormData(form));
    const id = data.image0;
    if (!id) return;
    $("#mini").style.backgroundImage =
      'linear-gradient(90deg,#030507ed,transparent),url("' +
      (/^rx\d$/.test(id)
        ? base + "/assets/rx/" + id[2] + ".webp"
        : base + "/api/media/" + encodeURIComponent(id)) +
      '")';
    $("#mini strong").textContent = data.first + "\n" + data.second;
    $("#mini p").textContent = data.intro;
  }
  async function setupCover() {
    if (!draft) {
      draft = (await api("/api/public/home")).cover || {
        first: "Rallycross",
        second: "Sem filtros.",
        intro:
          "Da partida à bandeira de xadrez, pela objetiva de Telmo Partilhas.",
        images: ["rx0", "rx8", "rx4"],
      };
      for (const key of ["first", "second", "intro"])
        form.elements[key].value = draft[key];
    }
    const items = [
      ...cache.media
        .filter((x) => x.is_public)
        .map((x) => [x.id, x.title || x.filename]),
    ];
    const ids = $("#choices select")
      ? new FormData(form)
          .getAll("image0")
          .concat([form.elements.image1.value, form.elements.image2.value])
      : draft.images;
    $("#choices").innerHTML = ids
      .map(
        (id, i) =>
          `<label>Fotografia 0${i + 1}<select name="image${i}">${(items.some(([k]) => k === id) ? items : [...items, [id, "Imagem atual"]]).map(([k, v]) => `<option value="${esc(k)}" ${id === k ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`,
      )
      .join("");
    preview();
  }
  form.oninput = preview;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const btn = form.querySelector("button");
    btn.disabled = true;
    try {
      await json("/api/admin/cover", data);
      $("#cover-status").textContent =
        "Capa publicada. Abre o site para ver o resultado.";
    } catch (err) {
      $("#cover-status").textContent = err.message;
    } finally {
      btn.disabled = false;
    }
  };
  const profile = $("#profile");
  profile.onchange = () => {
    const d = cache.drivers.find((x) => x.id === profile.value);
    const fields = $("#driver-form").elements;
    for (const key of [
      "name",
      "car_number",
      "category",
      "team",
      "phone",
      "email",
      "password",
    ])
      fields[key].value = d?.[key] || "";
    $("#driver-status").textContent = "";
  };
  $("#drivers-list").onclick = (e) => {
    const id = e.target.dataset.profile;
    if (!id) return;
    profile.value = id;
    profile.onchange();
    $("#driver-form [name=email]").focus();
  };
  const edit = $("#photo-edit");
  const delivery = $("#delivery");
  delivery.onsubmit = async (ev) => {
    ev.preventDefault();
    const result = $("#delivery-status");
    result.textContent = "A guardar…";
    try {
      await json(
        "/api/admin/delivery",
        Object.fromEntries(new FormData(delivery)),
      );
      await refresh();
      result.textContent = "Associação atualizada.";
    } catch (error) {
      result.textContent = error.message;
    }
  };
  $("#media-list").onclick = (e) => {
    const item = cache.media.find((x) => x.id === e.target.dataset.deliver);
    if (item) {
      edit.hidden = true;
      delivery.hidden = false;
      $("#delivery-title").textContent = item.title || item.filename;
      $("#delivery-status").textContent = "";
      delivery.elements.id.value = item.id;
      const choices = delivery.elements.driver_id;
      choices.innerHTML = $("#media-driver").innerHTML;
      choices.options[0].textContent = "Sem piloto · retirar acesso";
      choices.value = item.driver_id || "";
      choices.focus();
      return;
    }
    const photo = cache.media.find(
      (m) => m.builtin && m.id === e.target.dataset.edit,
    );
    if (!photo) return;
    delivery.hidden = true;
    edit.hidden = false;
    for (const k of ["id", "title", "caption"])
      edit.elements[k].value = photo[k];
    $("#photo-result").textContent = "";
    edit.elements.title.focus();
  };
  edit.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await json(
        "/api/admin/portfolio",
        Object.fromEntries(new FormData(edit)),
      );
      await refresh();
      $("#photo-result").textContent = "Alterações guardadas na galeria.";
    } catch (err) {
      $("#photo-result").textContent = err.message;
    }
  };
  const race = $("#past-event"),
    category = $("#past-class");
  function showArchive() {
    const selected = race.value,
      cat = category.value;
    race.innerHTML = Array.from(new Set(cache.finals.map((f) => f.event)))
      .reverse()
      .map((name) => `<option>${esc(name)}</option>`)
      .join("");
    if (selected) race.value = selected;
    race.onchange();
    if (cat && Array.from(category.options).some((o) => o.value === cat)) {
      category.value = cat;
      category.onchange();
    }
    $("#past-list").innerHTML = cache.finals
      .map(
        (f, i) =>
          `<div class="list-row"><span>${esc(f.event)} · ${esc(f.category)}<small>${f.rows.length} posições</small></span><button data-race="${i}">Ver tempos</button></div>`,
      )
      .join("");
  }
  $("#past-list").onclick = (e) => {
    const f = cache.finals[e.target.dataset.race];
    if (!f) return;
    race.value = f.event;
    race.onchange();
    category.value = f.category;
    category.onchange();
    location.hash = "tempos";
  };
  race.onchange = () => {
    category.innerHTML = cache.finals
      .filter((f) => f.event === race.value)
      .map((f) => `<option>${esc(f.category)}</option>`)
      .join("");
    category.onchange();
  };
  category.onchange = () => {
    const f = cache.finals.find(
      (f) => f.event === race.value && f.category === category.value,
    );
    if (!f) return;
    $("#past-times").innerHTML =
      `<p>Melhor volta · <b>${esc(f.fast)} · ${esc(f.lap)}</b></p><div class="finish">${f.rows.map(([n, name, t], i) => `<div class="list-row"><b>${i + 1}.</b><span>#${n} · ${esc(name)}</span><b>${t ? (i ? "+ " : "") + esc(t) : "—"}</b></div>`).join("")}</div><a href="${esc(f.source)}" target="_blank" rel="noopener">Mapas da prova ↗</a>`;
  };

  navigate();
  refresh();
})();
