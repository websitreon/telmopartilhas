import { $, esc, root, api, opts, bind, table } from "./common.js";
import { schema, fields } from "./schema.js";
const labels = {
  name: "Nome",
  value: "Valor",
  title: "Título",
  kind: "Tipo",
  body: "Texto",
  image: "Fotografia",
  published: "Publicado",
  url: "Ligação HTTPS",
  state: "Estado",
  event_id: "Prova",
  category: "Categoria",
  featured: "Em destaque",
  caption: "Legenda",
  album_id: "Álbum",
  driver_id: "Piloto",
  is_public: "Pública",
  download: "Autorizar original",
  archived: "Arquivada",
  phone: "Telefone",
  car_number: "Número",
  team: "Equipa",
  team_id: "Equipa registada",
  category_id: "Categoria registada",
  car: "Automóvel",
  bio: "Biografia",
  sponsors: "Patrocínios",
  social: "Rede social",
  portrait: "Retrato",
  active: "Ativo",
  championship_id: "Campeonato",
  location: "Localização",
  info: "Informação",
  championship: "Campeonato",
  season_id: "Época",
  circuit_id: "Circuito registado",
  venue: "Local",
  circuit: "Circuito",
  region: "Região",
  country: "País",
  start_date: "Início",
  end_date: "Fim",
  status: "Estado",
  description: "Descrição",
  transponder_code: "Transponder",
  session_type: "Tipo de sessão",
  classification_mode: "Critério",
  scheduled_at: "Horário local",
  minimum_lap_ms: "Mínimo (ms)",
  flag: "Bandeira",
  session_id: "Sessão",
  entry_id: "Inscrição",
  place: "Lugar na grelha",
  lap_time_ms: "Tempo (ms)",
  joker: "Joker Lap",
  valid: "Válida",
  note: "Nota",
  ms: "Penalização (ms)",
  points: "Pontos a retirar",
  reason: "Motivo",
  scale: "Pontos por lugar (25,18,15,12)",
  tie: "Desempate",
  role: "Função",
  user_id: "Utilizador",
  scope: "Permissão",
  email: "Email",
};
const words = {
  practice: "Treino",
  qualifying: "Qualificação",
  heat: "Manga",
  semi_final: "Semifinal",
  final: "Final",
  race: "Corrida",
  admin: "Administrador",
  photo: "Fotografia",
  timing: "Cronometragem",
  drivers: "Pilotos",
  editor: "Edição",
  super: "Superadministrador",
  scheduled: "Agendada",
  live: "Em direto",
  finished: "Terminada",
  cancelled: "Cancelada",
  upcoming: "Próxima",
  completed: "Realizada",
  confirmed: "Confirmada",
  withdrawn: "Retirada",
  excluded: "Excluída",
  best: "Melhor volta",
  grid: "Grelha",
  best_lap: "Melhor volta",
  laps_time: "Voltas e tempo",
};
let key, offset, choices, overview, water;
const call = (path, data) => api("admin/" + path, data);
function input({ name: n, type: t, required }, row) {
  const value =
    row[n] ??
    {
      valid: 1,
      active: 1,
      minimum_lap_ms: 8000,
      ms: 0,
      points: 0,
      country: "Portugal",
      championship: "Campeonato Nacional de Rallycross",
    }[n] ??
    "";
  const attr = `name="${n}" ${required ? "required" : ""}`;
  const label = esc(labels[n] || n);
  if (t === "?")
    return `<label><span><input type="checkbox" name="${n}" value="1" ${value ? "checked" : ""}> ${label}</span></label>`;
  let html;
  if (t.includes("|") || t.startsWith("@")) {
    const items = t.startsWith("@")
      ? choices[t.slice(1)]
      : t.split("|").map((id) => ({ id, label: words[id] || id }));
    html = `<select ${attr}>${t.startsWith("@") ? '<option value="">Escolher</option>' : ""}${items.map((x) => `<option value="${esc(x.id)}" ${value === x.id ? "selected" : ""}>${esc(x.label)}</option>`).join("")}</select>`;
  } else if (["description", "body", "bio", "value"].includes(n))
    html = `<textarea ${attr}>${esc(value)}</textarea>`;
  else
    html = `<input ${attr} type="${t}" value="${esc(t.startsWith("date") ? value.slice(0, t === "date" ? 10 : 16) : value)}">`;
  return `<label>${label}${required ? " *" : ""}${html}</label>`;
}
async function resize(bitmap, width) {
  const c = document.createElement("canvas"),
    s = Math.min(1, width / bitmap.width);
  c.width = bitmap.width * s;
  c.height = bitmap.height * s;
  const g = c.getContext("2d");
  g.drawImage(bitmap, 0, 0, c.width, c.height);
  if (water) {
    g.font = "bold " + Math.ceil(c.width / 44) + "px Arial";
    g.textAlign = "right";
    g.fillStyle = "#fffd";
    g.shadowBlur = 4;
    g.shadowColor = "#000";
    g.fillText(water, c.width * 0.96, c.height * 0.94);
  }
  return new Promise((ok, no) =>
    c.toBlob(
      (b) => (b ? ok(b) : no(Error("Imagem inválida"))),
      "image/webp",
      0.86,
    ),
  );
}
function edit(row = {}) {
  const isPhoto = key === "media" && !row.id;
  const removable =
    (key === "media" &&
      row.archived &&
      row.object_key.startsWith("photos/") &&
      overview.role === "super") ||
    [
      "permissions",
      "penalties",
      "news",
      "sponsors",
      "notifications",
      "settings",
      "grid",
      "scoring",
      "requests",
    ].includes(key);
  $("#edit").innerHTML =
    `<form class="panel"><h3>${row.id ? "Editar" : "Novo registo"} · ${schema[key][0]}</h3>
 ${key === "settings" ? "<p>Usa Título, Segunda linha, Subtítulo, Cor, Marca de água, Galerias, Instagram, Facebook, YouTube, Serviços, privacidade, termos ou cookies. Para Logótipo e Banner 1 a 3, usa o ID de uma imagem pública. Legenda 1 a 3 define a descrição.</p>" : ""}
 ${key === "requests" ? "<p>" + esc(row.email + " · " + row.kind + " · " + row.body) + "</p>" : ""}
 ${isPhoto ? '<label>Ficheiros até 24 MB cada<input type="file" accept="image/jpeg,image/webp,image/png" multiple required></label>' : ""}
 <div class="cards">${fields(key)
   .filter((f) => !isPhoto || !["caption", "archived"].includes(f.name))
   .map((f) => input(f, row))
   .join("")}</div>
 ${key === "drivers" ? "<label>Palavra-passe " + (row.id ? "(deixar em branco para manter)" : "inicial") + '<input autocomplete="new-password" name="password" type="password" minlength="12" ' + (row.id ? "" : "required") + "></label>" : ""}
 <div class="actions"><button type="submit" class="primary">Guardar</button><button type="button" id="cancel">Cancelar</button>${row.id && removable ? '<button type="button" class="danger" id="remove">Eliminar</button>' : ""}</div><output></output></form>`;
  $("#cancel").onclick = () => $("#edit").replaceChildren();
  if ($("#remove"))
    $("#remove").onclick = async () => {
      if (
        confirm(
          key === "media"
            ? "Eliminar definitivamente o original e as miniaturas do R2?"
            : "Eliminar este registo?",
        )
      )
        try {
          await call(key, { id: row.id, remove: true });
          await refresh();
        } catch (e) {
          $("#edit output").textContent = e.message;
        }
    };
  bind($("#edit form"), async (data) => {
    if (isPhoto) {
      const files = $("#edit input[type=file]").files;
      let i = 0;
      for (const file of files) {
        $("#edit output").textContent = `A carregar ${++i} de ${files.length}`;
        const f = new FormData();
        for (const k in data) f.set(k, data[k]);
        const bitmap = await createImageBitmap(file);
        f.set("original", file);
        f.set("preview", await resize(bitmap, 1920), "view.webp");
        f.set("thumb", await resize(bitmap, 480), "thumb.webp");
        bitmap.close();
        await call("upload", f);
      }
    } else await call(key, { ...data, id: row.id });
    await refresh();
    $("#flash").textContent = "Alterações guardadas.";
  });
  $("#edit").scrollIntoView();
}
async function refresh() {
  const k = key;
  const [rows, options] = await Promise.all([
    call(k + "?offset=" + offset),
    call("options"),
  ]);
  if (key !== k) return;
  choices = options;
  const create = !["requests", "audit_log"].includes(k);
  const summary = (r) =>
    [
      r.title ||
        r.name ||
        r.email ||
        r.actor_email ||
        r.body ||
        r.reason ||
        r.scale ||
        r.scope ||
        r.filename,
      r.car_number,
      r.status,
      r.state,
      r.role,
      r.action,
      r.entity,
      r.place,
      r.lap_number,
      r.lap_time_ms,
      r.kind,
      r.created_at,
    ]
      .filter(Boolean)
      .join(" · ");
  $("#workspace").innerHTML =
    `<div class="head"><h2>${schema[k][0]}</h2>${create ? '<button class="primary" id="new">+ ' + (k === "media" ? "Carregar fotografias" : "Adicionar") + "</button>" : ""}</div>
 ${k === "laps" ? '<details><summary>Importar CSV de voltas</summary><form id="csv"><p>session_id,entry_id,lap_time_ms,joker</p><input type="file" accept=".csv" required><button type="submit">Importar por ordem</button><output></output></form></details>' : ""}
 <div id="edit"></div><div class="stack">${
   rows
     .map(
       (
         r,
         i,
       ) => `<div class="panel">${k === "media" ? '<img loading="lazy" style="width:120px;display:block;margin-bottom:10px" alt="" src="/api/admin/thumbnail?id=' + encodeURIComponent(r.id) + '">' : ""}<b>${esc(summary(r))}</b>
 <small>${esc([r.driver_id && choices.drivers.find((x) => x.id === r.driver_id)?.label, r.session_id && choices.race_sessions.find((x) => x.id === r.session_id)?.label, r.entry_id && choices.event_entries.find((x) => x.id === r.entry_id)?.label, r.value, r.archived ? "Arquivada" : ""].filter(Boolean).join(" · "))}</small><small>ID ${esc(r.id)}</small>
 ${k !== "audit_log" ? `<button data-edit="${i}">Editar</button>` : ""}
 ${k === "drivers" ? `<button data-reset="${i}">Gerar ligação de recuperação</button>` : ""}
 ${k === "race_sessions" ? `<button data-history="${i}">Histórico</button><div id="history-${i}"></div>` : ""}
 ${k === "race_sessions" && r.status === "finished" ? `<button data-result="${i}">${r.official ? "Reabrir" : "Validar resultados"}</button>` : ""}</div>`,
     )
     .join("") || "<p>Sem registos.</p>"
 }</div><div class="tools">${offset ? '<button id="before">Anterior</button>' : ""}${rows.length === 50 ? '<button id="after">Seguinte</button>' : ""}</div>`;
  if (create) $("#new").onclick = () => edit();
  if ($("#csv"))
    bind($("#csv"), async () => {
      const lines = (await $("#csv input").files[0].text())
        .trim()
        .split(/\r?\n/);
      if (lines.shift() !== "session_id,entry_id,lap_time_ms,joker")
        throw Error("Cabeçalho inválido");
      let count = 0;
      for (const line of lines) {
        const [session_id, entry_id, lap_time_ms, joker] = line.split(",");
        try {
          await call("laps", {
            session_id,
            entry_id,
            lap_time_ms,
            joker,
            valid: 1,
          });
          count++;
        } catch (e) {
          throw Error(
            count +
              " voltas guardadas. Erro na linha " +
              (count + 2) +
              " — " +
              e.message,
          );
        }
      }
      await refresh();
      $("#flash").textContent = count + " voltas guardadas";
    });
  document
    .querySelectorAll("[data-edit]")
    .forEach((b) => (b.onclick = () => edit(rows[b.dataset.edit])));
  document.querySelectorAll("[data-history]").forEach((button) => {
    const i = button.dataset.history,
      target = $("#history-" + i);
    async function show(revision = "") {
      const data = await call(
        "history?" + new URLSearchParams({ session: rows[i].id, revision }),
      );
      if (!data.versions.length) {
        target.innerHTML = "<p>Sem versões anteriores.</p>";
        return;
      }
      target.innerHTML =
        "<label>Reabertura (UTC)<select>" +
        data.versions
          .map(
            (v, n) =>
              '<option value="' +
              esc(v.revision) +
              '">' +
              esc(v.reopened_at) +
              " · " +
              (n + 1) +
              "</option>",
          )
          .join("") +
        "</select></label>" +
        table(
          "Posição|Piloto|Categoria|Estado|Pontos",
          data.rows.map((x) => [
            x.position,
            esc(x.name),
            esc(x.category),
            esc(x.state),
            x.points,
          ]),
        );
      const menu = target.querySelector("select");
      if (revision) menu.value = revision;
      menu.onchange = () => show(menu.value);
    }
    button.onclick = () =>
      target.childElementCount ? target.replaceChildren() : show();
  });
  document.querySelectorAll("[data-result]").forEach(
    (b) =>
      (b.onclick = async () => {
        const r = rows[b.dataset.result];
        if (confirm(b.textContent + "?")) {
          await call("validate", { session_id: r.id, official: !r.official });
          await refresh();
        }
      }),
  );
  document.querySelectorAll("[data-reset]").forEach(
    (b) =>
      (b.onclick = async () => {
        const row = rows[b.dataset.reset];
        if (
          !confirm(
            "Criar ligação de 15 minutos para " +
              row.email +
              "? Partilha apenas com o titular verificado.",
          )
        )
          return;
        const { token } = await call("recovery", { id: row.id });
        prompt(
          "Copia e envia ao titular por um canal privado.",
          location.origin + "/portal#recuperar=" + token,
        );
      }),
  );
  if ($("#before"))
    $("#before").onclick = () => {
      offset -= 50;
      refresh();
    };
  if ($("#after"))
    $("#after").onclick = () => {
      offset += 50;
      refresh();
    };
}
async function start() {
  const [info, health, site] = await Promise.all([
    call("overview"),
    api("health"),
    api("public/site"),
  ]);
  overview = info;
  water = site.settings.find((x) => x.name === "Marca de água")?.value;
  root.innerHTML = `<div class="label">${esc(words[info.role])} · D1 ${health.database ? "✓" : "×"} · R2 ${health.media_storage ? "✓" : "×"}</div><div class="tools"><button id="dashboard">Resumo</button>${info.allowed.map((k) => `<button data-key="${k}">${schema[k][0]}</button>`).join("")}</div><section id="workspace" class="block"><div class="cards">${Object.entries(
    info.metrics,
  )
    .map(
      ([k, v]) =>
        `<div class="panel"><small>${k}</small><h3>${v || 0}</h3></div>`,
    )
    .join("")}</div><h3>Atividade recente</h3>${table(
    "Ação|Área|Data",
    info.activity.map((x) => [esc(x.action), esc(x.entity), esc(x.created_at)]),
  )}</section><output id="flash"></output>`;
  $("#dashboard").onclick = start;
  document.querySelectorAll("[data-key]").forEach(
    (b) =>
      (b.onclick = () => {
        document.querySelector(".tools .active")?.classList.remove("active");
        b.classList.add("active");
        key = b.dataset.key;
        offset = 0;
        $("#flash").textContent = "";
        refresh();
      }),
  );
}
window.onunhandledrejection = (e) =>
  (($("#flash") || root).textContent = e.reason.message);
start();
