import { season, categories, documents } from "./season26.js";
const events = season.slice().reverse();
const base = "https://www.kronoracing.com/";
const external = (path, title) =>
  `<a href="${base}${path}" target="_blank" rel="noopener noreferrer">${title} <svg aria-hidden="true" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 16 16"><path d="M2 14 14 2M4 2h10v10"/></svg></a>`;
const link = (e) => "/classificacoes?prova=" + e.id;
const divisionName = (e, f) =>
  f.cat === "SuperCars" && ["153", "161"].includes(e.id)
    ? "Super Cars / Open RX"
    : categories[f.cat];
function leaders(e, f) {
  return `<ol>${f.rows
    .slice(0, 3)
    .map(
      ([n, name, t], i) =>
        `<li><b>${i + 1}</b><a href="/classificacoes?piloto=${encodeURIComponent(name)}">${name}</a><span>${t ? (i ? "+" : "") + t : "—"}</span></li>`,
    )
    .join("")}</ol>
 <a class="final-link" href="${link(e)}&amp;categoria=${f.cat}">Ver final <span aria-hidden="true">→</span></a>`;
}
export function schedule(limit = events.length) {
  return (
    '<div class="season-list">' +
    events
      .slice(0, limit)
      .map((e) => {
        const first = e.finals[0];
        return `<article><div class="finish"><span class="label">${e.date}</span><a href="${link(e)}">${e.finals.length} finais →</a></div>
 <h3>${e.name}</h3><small>${e.club}</small>
 <select aria-label="Categoria · ${e.name}" data-event="${e.id}">${e.finals.map((f) => `<option value="${f.cat}">${divisionName(e, f)}</option>`).join("")}</select>
 <div class="leaders" aria-live="polite">${leaders(e, first)}</div></article>`;
      })
      .join("") +
    "</div>"
  );
}
export function changeFinal(select) {
  const e = events.find((item) => item.id === select.dataset.event);
  const f = e?.finals.find((item) => item.cat === select.value);
  if (f) select.nextElementSibling.innerHTML = leaders(e, f);
}
export function indexResults(sources) {
  const people = new Set();
  for (const e of events) {
    sources.push([e.name, link(e), "Resultados 2026"]);
    for (const f of e.finals)
      for (const [n, name] of f.rows) {
        const label = name + " · #" + n;
        if (!people.has(label))
          sources.push([
            label,
            "/classificacoes?piloto=" + encodeURIComponent(name),
            "Finais 2026",
          ]);
        people.add(label);
      }
  }
}
function docName(path) {
  const type = path.includes("Grelha")
    ? "Grelha"
    : path.includes("Oficial")
      ? "Oficial"
      : path.includes("Apos")
        ? "Acumulado"
        : path.includes("Participantes")
          ? "Lista"
          : "Tempos";
  const part =
    path.match(/MeiaFinal([AB])/i)?.[1] ||
    path.match(/(Div[12]|1000|1600|OpenRx|SuperCars)_/)?.[1] ||
    "";
  return type + " " + part;
}
function maps(e, f) {
  const prefix = "mapas/2026/" + e.folder + "/" + f.cat + "/";
  const links = Object.entries(f.docs)
    .map(
      ([stage, ids]) =>
        `<div><b>${stage}</b>${ids.map((id) => external(prefix + documents[id], docName(documents[id]))).join("")}</div>`,
    )
    .join("");
  return `<details class="maps"><summary>Mapas da prova · PDF</summary>${links}</details>`;
}
export function results(root, normal, esc) {
  const params = new URLSearchParams(location.search);
  const options = (list) =>
    list.map(([v, t]) => `<option value="${v}">${t}</option>`).join("");
  root.innerHTML = `<div class="head"><h2>Finais 2026</h2><a class="link" href="#direto">Tempos em pista ↓</a></div>
 <div class="race-filters">
 <label>Prova<select id="race"><option value="">Todas as provas</option>${options(events.map((e) => [e.id, e.name]))}</select></label>
 <label>Categoria<select id="division"><option value="">Todas as categorias</option>${options(Object.entries(categories))}</select></label>
 <label>Piloto ou dorsal<input id="racer" type="search" maxlength="90" placeholder="Nome ou nº"></label>
 <button type="button" class="button outline" id="resetRace">Limpar</button></div>
 <div class="race-info"><span id="race-count" role="status"></span>${external("resultados/2026", "Fonte · Krono Racing")}</div>
 <p class="race-note">Tempos de pista. O traço indica que a diferença não foi publicada. Para confirmar classificações e penalizações, consulta os mapas oficiais disponíveis em cada final.</p>
 <div id="races"></div>`;
  const get = (id) => root.querySelector("#" + id);
  const race = get("race"),
    division = get("division"),
    racer = get("racer");
  race.value =
    params.get("prova") ??
    (params.has("piloto") || params.has("categoria") ? "" : events[0].id);
  division.value = params.get("categoria") || "";
  racer.value = (params.get("piloto") || "").slice(0, 90);
  function render(sync = true) {
    const term = normal(racer.value).replace(/^#/, "");
    const matches = ([n, name]) =>
      !term ||
      (/^\d+$/.test(term)
        ? Number(n) === Number(term)
        : normal(name).includes(term));
    let count = 0;
    get("races").innerHTML =
      events
        .filter((e) => !race.value || race.value === e.id)
        .map((e) => {
          const finals = e.finals.filter(
            (f) =>
              (!division.value || division.value === f.cat) &&
              f.rows.some(matches),
          );
          if (!finals.length) return "";
          count += finals.length;
          return `<section class="race"><div class="label">${e.date} 2026 · ${e.club}</div><div class="head"><h2>${e.name}</h2>${external("resultados?id=" + e.id, "Ver prova")}</div><div class="finals">${finals
            .map((f) => {
              const title = divisionName(e, f);
              return `<article class="panel"><h3><a href="${link(e)}&amp;categoria=${f.cat}">${title} <svg aria-hidden="true" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 16 16"><path d="M2 14 14 2M4 2h10v10"/></svg></a></h3>
 <table aria-label="${title} · ${e.name}"><thead><tr><th>Pos.</th><th>Nº</th><th>Piloto</th><th>Tempo / Dif.</th></tr></thead><tbody>${f.rows
   .map((row, i) => {
     const [n, name, time] = row;
     return `<tr class="${term && matches(row) ? "matched" : ""}"><td>${i + 1}</td><td>${n}</td><td><a href="/classificacoes?piloto=${encodeURIComponent(name)}">${esc(name)}</a></td><td>${time ? (i ? "+ " : "") + time : "—"}</td></tr>`;
   })
   .join("")}</tbody></table>
 <div class="best-lap"><span>Melhor volta · ${esc(f.fast)}</span><b>${f.lap}</b></div>${maps(e, f)}</article>`;
            })
            .join("")}</div></section>`;
        })
        .join("") ||
      "<p>Sem resultados para estes filtros. Experimenta outra prova ou limpa a pesquisa.</p>";
    get("race-count").textContent = count === 1 ? "1 final" : count + " finais";
    if (sync) {
      const q = new URLSearchParams({ prova: race.value });
      if (division.value) q.set("categoria", division.value);
      if (racer.value) q.set("piloto", racer.value);
      history.replaceState(null, "", "?" + q);
    }
  }
  race.onchange = division.onchange = racer.oninput = () => render();
  get("resetRace").onclick = () => {
    race.value = division.value = racer.value = "";
    render();
  };
  render(false);
}

// Agrupar por nome e dorsal mantém estes resultados separados das contas.
export function seasonDrivers() {
  const byEntry = new Map();
  for (const event of events)
    for (const final of event.finals) {
      for (const [car_number, name] of final.rows) {
        const key = name + "|" + car_number;
        if (!byEntry.has(key))
          byEntry.set(key, { name, car_number, classes: new Set(), starts: 0 });
        const entry = byEntry.get(key);
        entry.starts++;
        entry.classes.add(divisionName(event, final));
      }
    }
  return [...byEntry.values()].sort((a, b) =>
    a.name.localeCompare(b.name, "pt"),
  );
}
