import { $, root, api, esc, ms, table, bind } from "./common.js";
export async function portal(contact, photos) {
  const password = (label, name) =>
    `<label>${label}<input type="password" name="${name}" required autocomplete="${name === "new_password" ? "new-password" : "current-password"}"></label>`;
  if (location.hash.startsWith("#recuperar=")) {
    const token = location.hash.slice(11);
    history.replaceState(null, "", "/portal");
    root.innerHTML =
      '<form class="panel" id="reset">' +
      password("Nova palavra-passe (mínimo 12 caracteres)", "new_password") +
      '<button type="submit">Guardar palavra-passe</button><output></output></form>';
    bind($("#reset"), async (d) => {
      await api("recover", { password: d.new_password, token });
      location.reload();
    });
    return;
  }
  let me;
  try {
    me = (await api("driver/me")).driver;
  } catch {
    root.innerHTML = `<form class="panel" id="login"><label>Email<input type="email" name="email" required autocomplete="username"></label>${password("Palavra-passe", "password")}<div class="challenge"></div><button type="submit" class="primary">Entrar</button><output></output><a href="/servicos#contacto">Pedir conta ou recuperar acesso ↗</a></form>`;
    bind($("#login"), async (d) => {
      try {
        await api("driver/login", { ...d, token: d["cf-turnstile-response"] });
        location.reload();
      } finally {
        window.turnstile?.reset();
      }
    });
    return;
  }
  const [{ entries, laps }, { notes, results, photos: list }] =
    await Promise.all([api("driver/summary"), api("driver/panel")]);
  const groups = new Map();
  for (const l of laps) {
    if (!groups.has(l.session_id)) groups.set(l.session_id, []);
    groups.get(l.session_id).push(l);
  }
  root.innerHTML = `<div class="head"><h2>${esc(me.name)}</h2><button id="logout">Terminar sessão</button></div><p>${esc([me.car_number, me.team, me.category].join(" · "))}</p>
 <div class="stack"><details open><summary>Notificações (${notes.length})</summary>${notes.map((n) => "<p>" + esc(n.body) + "</p>").join("")}</details>
 <h3>As minhas fotografias</h3><div class="grid"></div>
 <h3>Inscrições</h3>${table(
   "Prova|Categoria|Número",
   entries.map((x) => [esc(x.event_name), esc(x.category), esc(x.car_number)]),
 )}
 <h3>Resultados oficiais</h3>${table(
   "Prova|Sessão|Posição|Pontos|Estado",
   results.map((x) => [
     esc(x.event),
     esc(x.name),
     x.position,
     x.points,
     esc(x.state),
   ]),
 )}
 <h3>Comparar sessões</h3>${table(
   "Prova|Sessão|Voltas|Melhor|Média",
   Array.from(groups.values(), (rows) => {
     const times = rows.map((l) => l.lap_time_ms);
     return [
       esc(rows[0].event_name),
       esc(rows[0].session_name),
       times.length,
       ms(Math.min(...times)),
       ms(Math.round(times.reduce((a, b) => a + b) / times.length)),
     ];
   }),
 )}
 ${table(
   "Sessão|Volta|Tempo|Duração",
   laps.map((l) => [
     esc(l.session_name),
     l.lap_number,
     ms(l.lap_time_ms),
     '<meter min="0" max="' +
       Math.max(...laps.map((x) => x.lap_time_ms)) +
       '" value="' +
       l.lap_time_ms +
       '"></meter>',
   ]),
 )}
 <details><summary>Falar com a equipa</summary>${contact}</details>
 <details><summary>Alterar palavra-passe</summary><form id="change">${password("Atual", "current_password")}${password("Nova", "new_password")}<button type="submit">Guardar e sair</button><output></output></form></details></div>`;
  photos($(".grid"), list, true);
  $("#contacto input").value = me.email;
  $("#contacto input").readOnly = true;
  $("#logout").onclick = async () => {
    await api("driver/logout", {});
    location.reload();
  };
  bind($("#change"), async (data) => {
    await api("driver/password", data);
    location.reload();
  });
}
