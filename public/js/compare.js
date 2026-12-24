import { $, esc, ms, opts, table } from "./common.js";
import { classify } from "./championship.js";

export function compareDrivers(site) {
  const block = $("#comparison");
  if (!block) return;
  const seasons = site.seasons.filter((s) =>
    site.standings.some((r) => r.season_id === s.id),
  );
  if (site.standings.some((r) => !r.season_id))
    seasons.push({ id: "", name: "Sem época associada" });
  if (!seasons.length) {
    block.replaceChildren();
    return;
  }
  block.innerHTML = `<section class="panel compare"><div class="head"><h2>Frente a frente</h2><small>Resultados oficiais</small></div>
 <div class="tools"><label>Época<select id="cmpSeason">${opts(seasons, "Época")}</select></label>
 <label>Categoria<select id="cmpCategory"></select></label></div>
 <div class="tools"><label>Primeiro piloto<select id="cmpA"></select></label><label>Segundo piloto<select id="cmpB"></select></label></div>
 <div id="duel" aria-live="polite"></div></section>`;
  const season = $("#cmpSeason"),
    category = $("#cmpCategory"),
    a = $("#cmpA"),
    b = $("#cmpB"),
    result = $("#duel");
  season.remove(0);
  season.selectedIndex = 0;
  let list = [];
  function draw() {
    const pair = [a.value, b.value].map((id) => list.find((x) => x.id === id));
    if (!pair[0] || !pair[1] || a.value === b.value) {
      result.innerHTML =
        "<p>" +
        (list.length < 2
          ? "Ainda não há dois pilotos com resultados nesta seleção."
          : "Escolhe dois pilotos diferentes.") +
        "</p>";
      return;
    }
    const metric = (label, fn) => [label, ...pair.map(fn)];
    const rows = site.events
      .filter((e) => pair.every((x) => x.events.has(e.id)))
      .map((e) => {
        const scores = classify(
          site.standings,
          season.value,
          e.id,
          category.value,
        );
        const [left, right] = pair.map((p) =>
          scores.find((x) => x.id === p.id),
        );
        const diff = left.points - right.points;
        return [
          esc(e.name),
          left.points + " pts",
          right.points + " pts",
          diff === 0
            ? "Empate"
            : esc(pair[diff > 0 ? 0 : 1].name) + " +" + Math.abs(diff),
        ];
      });
    const titles = pair
      .map((x) => esc(x.name).replaceAll("|", "&#124;"))
      .join("|");
    result.innerHTML =
      table("Época|" + titles, [
        metric("Posição", (x) => x.place + "º"),
        metric("Pontos", (x) => '<b class="best">' + x.points + "</b>"),
        metric("Provas", (x) => x.starts),
        metric("Sessões ganhas", (x) => x.wins),
        metric("Melhor volta", (x) => ms(x.best)),
      ]) +
      "<h3>Provas em comum</h3>" +
      (rows.length
        ? table("Prova|" + titles + "|Vantagem", rows)
        : "<p>Sem provas em comum nesta seleção.</p>");
  }
  function fill() {
    list = classify(site.standings, season.value, "", category.value);
    const prior = [a.value, b.value];
    for (const [i, el] of [a, b].entries()) {
      el.innerHTML = opts(list, "Selecionar piloto");
      if (list.some((x) => x.id === prior[i])) el.value = prior[i];
      else
        el.value =
          list.find((x) => x.id !== (i ? a.value : prior[1]))?.id || "";
    }
    draw();
  }
  function refresh() {
    category.innerHTML = opts(
      [
        ...new Set(
          site.standings
            .filter((r) => (r.season_id ?? "") === season.value)
            .map((r) => r.category)
            .filter(Boolean),
        ),
      ],
      "Todas as categorias",
    );
    fill();
  }
  season.onchange = refresh;
  category.onchange = fill;
  a.onchange = b.onchange = draw;
  refresh();
}
