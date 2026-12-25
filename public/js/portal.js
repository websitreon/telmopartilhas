(() => {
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
  const ms = (n) => {
    if (n == null) return "—";
    const x = Number(n),
      m = Math.floor(x / 60000),
      s = Math.floor((x % 60000) / 1000),
      z = x % 1000;
    return `${m}:${String(s).padStart(2, "0")}.${String(z).padStart(3, "0")}`;
  };
  async function api(url, options = {}) {
    const r = await fetch(url, {
      credentials: "same-origin",
      cache: "no-store",
      ...options,
    });
    const d = await r.json();
    if (!r.ok || d.ok === false)
      throw new Error(d.error || "Erro na operação.");
    return d;
  }
  async function showDashboard() {
    const [me, data] = await Promise.all([
      api("/api/driver/me"),
      api("/api/driver/summary"),
    ]);
    $("#portal-login").classList.add("hidden");
    $("#portal-dashboard").classList.remove("hidden");
    $("#portal-dashboard").hidden = false;
    $("#driver-name").textContent = me.driver.name;
    $("#driver-meta").textContent = [
      me.driver.car_number ? `Nº ${me.driver.car_number}` : "",
      me.driver.category,
      me.driver.team,
    ]
      .filter(Boolean)
      .join(" · ");
    const sessions = new Map();
    for (const lap of data.laps) {
      if (!sessions.has(lap.session_id)) sessions.set(lap.session_id, []);
      sessions.get(lap.session_id).push(lap);
    }
    const plot = $("#analysis");
    if (sessions.size) {
      plot.innerHTML =
        '<label>Analisar sessão<select id="choose"></select></label><div id="chart"></div>';
      for (const [id, [lap]] of sessions)
        $("#choose").add(
          new Option(lap.event_name + " · " + lap.session_name, id),
        );
      function graph() {
        const laps = sessions.get($("#choose").value).slice().reverse();
        const times = laps.map((x) => +x.lap_time_ms);
        const best = Math.min(...times),
          max = Math.max(...times);
        const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
        $("#chart").innerHTML =
          `<div class="podium"><div><small>Voltas válidas</small><b>${times.length}</b></div><div><small>Melhor volta</small><b>${ms(best)}</b></div><div><small>Média</small><b>${ms(avg)}</b></div></div><div class="bars">${laps.map((lap, i) => `<div><div style="height:${25 + (70 * (times[i] - best)) / Math.max(1, max - best)}px" class="${times[i] === best ? "quick" : ""}"></div>${ms(times[i])}<small>Volta ${lap.lap_number}</small></div>`).join("")}</div>`;
      }
      $("#choose").onchange = graph;
      graph();
    } else plot.textContent = "";
    const wall = $("#my-images"),
      items = [];
    const more = document.createElement("button");
    more.textContent = "Mostrar mais fotografias";
    wall.after(more);
    function addPhotos(batch) {
      const offset = items.length;
      items.push(...batch.images);
      wall.insertAdjacentHTML(
        "beforeend",
        batch.images
          .map((x, i) => {
            const id = encodeURIComponent(x.id);
            const title = esc(x.title || "Fotografia " + (offset + i + 1));
            const type = x.content_type.split("/")[1].toUpperCase();
            const size = x.size_bytes
              ? " · " +
                (x.size_bytes / 1048576).toLocaleString("pt-PT", {
                  maximumFractionDigits: 2,
                }) +
                " MB"
              : "";
            return `<article class="driver-shot"><button class="photo" data-index="${offset + i}" aria-label="Ampliar ${title}"><img loading="lazy" src="${/^rx[0-9]$/.test(x.id) ? "/assets/rx/" + x.id[2] + "-s.webp" : "/api/media/" + id}" alt="${title}"></button><div><strong>${title}</strong><small>${type}${size}</small><a class="button primary" href="/api/driver/download/${id}" download>Descarregar ↓</a></div></article>`;
          })
          .join(""),
      );
      more.hidden = batch.next === null;
      more.onclick = async () => {
        more.disabled = true;
        try {
          addPhotos(await api("/api/driver/photos?offset=" + batch.next));
        } catch {
          more.textContent = "Tentar carregar novamente";
        } finally {
          more.disabled = false;
        }
      };
    }
    wall.replaceChildren();
    addPhotos(data);
    if (!items.length) wall.innerHTML = "<p>Sem fotografias associadas.</p>";
    wall.onclick = (e) => {
      const el = e.target.closest("button[data-index]");
      if (el)
        document.dispatchEvent(
          new CustomEvent("pilot-view", {
            detail: { items, index: Number(el.dataset.index) },
          }),
        );
    };
    $("#personal-best").textContent = data.laps.length
      ? "Melhor volta nas últimas " +
        data.laps.length +
        " passagens válidas · " +
        ms(Math.min(...data.laps.map((l) => l.lap_time_ms)))
      : "";
    $("#driver-entries").innerHTML = data.entries.length
      ? data.entries
          .map(
            (x) =>
              `<article class="portal-event"><b>${esc(x.event_name)}</b><small>${esc(x.car_number)} · ${esc(x.category)} · ${new Date(x.start_date).toLocaleDateString("pt-PT")}</small></article>`,
          )
          .join("")
      : '<div class="empty-state">Ainda não tens inscrições em provas.</div>';
    $("#driver-laps").innerHTML = data.laps.length
      ? `<table class="data-table"><thead><tr><th>PROVA</th><th>SESSÃO</th><th>VOLTA</th><th>TEMPO</th><th>DATA</th></tr></thead><tbody>${data.laps.map((x) => `<tr><td>${esc(x.event_name)}</td><td>${esc(x.session_name)}</td><td>${x.lap_number}</td><td>${ms(x.lap_time_ms)}</td><td>${new Date(x.passed_at).toLocaleString("pt-PT")}</td></tr>`).join("")}</tbody></table>`
      : '<div class="empty-state">Ainda não tens voltas registadas.</div>';
  }
  $("#driver-login")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget),
      status = $("#login-status");
    status.textContent = "A validar credenciais...";
    try {
      await api("/api/driver/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: fd.get("email"),
          password: fd.get("password"),
        }),
      });
      await showDashboard();
    } catch (err) {
      status.textContent = err.message;
    }
  });
  $("#driver-logout")?.addEventListener("click", async () => {
    try {
      await api("/api/driver/logout", { method: "POST" });
    } finally {
      location.reload();
    }
  });
  $("#change-password")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget),
      status = $("#password-status");
    status.textContent = "A atualizar...";
    try {
      await api("/api/driver/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          current_password: fd.get("current_password"),
          new_password: fd.get("new_password"),
        }),
      });
      status.textContent = "Palavra-passe alterada. Volta a entrar.";
      setTimeout(() => location.reload(), 1200);
    } catch (err) {
      status.textContent = err.message;
    }
  });
  document
    .querySelectorAll("[data-year]")
    .forEach((x) => (x.textContent = new Date().getFullYear()));
  $("#reveal").onchange = () => {
    $("#driver-login [name=password]").type = $("#reveal").checked
      ? "text"
      : "password";
  };
  $("#driver-login").hidden = false;
  showDashboard().catch(() => {});
})();
