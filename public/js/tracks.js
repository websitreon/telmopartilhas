// Fichas técnicas da Krono Racing e calendário CPRx da FPAK, consultados a 24/12/2026.
export const tracks = {
  lousada: [
    "Lousada",
    "870 / 910",
    "14 / 12",
    60,
    "Horário",
    "Direita",
    "41.266778,-8.294083",
  ],
  montalegre: [
    "Montalegre",
    "945 / 1 050",
    "15 / 15",
    60,
    "Horário",
    "Direita",
    "41.846917,-7.756556",
  ],
  sever: [
    "Sever do Vouga",
    "870 / 1 097",
    "16 / 16",
    60,
    "Horário",
    "Direita",
    "40.680444,-8.341833",
  ],
  castelo: [
    "Castelo Branco",
    "1 300 / 1 370",
    "16 / 14",
    45,
    "Anti-horário",
    "Esquerda",
    "39.863139,-7.457972",
  ],
  macao: [
    "Mação",
    "970 / 1 000",
    "16 / 13",
    36,
    "Anti-horário",
    "Esquerda",
    "39.541222,-8.007000",
  ],
};
export const rounds = [
  [
    "lousada",
    "Lousada I",
    "3–4 abr",
    "Clube Automóvel de Lousada",
    "2027-04-03-campeonato-portugal-ralicross-kartcross-lousada-i",
  ],
  [
    "montalegre",
    "Montalegre I",
    "30 abr – 2 mai",
    "Clube Automóvel de Vila Real",
    "2027-04-30-campeonato-de-portugal-de-ralicross-montalegre-i",
  ],
  [
    "sever",
    "56.º Ralicross de Sever do Vouga",
    "12–13 jun",
    "Vouga Sport Clube",
    "2027-06-12-56o-ralicross-sever-do-vouga",
  ],
  [
    "montalegre",
    "Montalegre II",
    "23–25 jul",
    "Clube Automóvel de Vila Real",
    "2027-07-23-campeonato-de-portugal-ralicross-montalegre-ii",
  ],
  [
    "sever",
    "57.º Ralicross de Sever do Vouga",
    "18–19 set",
    "Vouga Sport Clube",
    "2027-09-18-57o-ralicross-sever-do-vouga",
  ],
  [
    "castelo",
    "60.º Ralicross de Castelo Branco",
    "16–17 out",
    "Escuderia Castelo Branco",
    "2027-10-16-60o-ralicross-de-castelo-branco",
  ],
];
const out = (url, title) =>
  `<a class="link" href="${url}" target="_blank" rel="noopener noreferrer">${title} <svg aria-hidden="true" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" viewBox="0 0 16 16"><path d="M2 14 14 2M4 2h10v10"/></svg></a>`;
// Fotografias editoriais do portefólio, sem atribuir imagens às provas futuras.
const covers = [4, 0, 7, 2, 5, 9];
export function races27(limit = rounds.length) {
  return (
    '<div class="rx-rounds">' +
    rounds
      .slice(0, limit)
      .map(([id, title, date, club, path], i) => {
        const dates = date
          .split(" – ")
          .map(
            (part) =>
              `<span>${part.slice(0, -4)}<b>${part.slice(-3)}</b></span>`,
          )
          .join("–");
        return `<article>
 <img loading="lazy" decoding="async" src="/assets/rx/${covers[i]}-s.webp" alt="">
 <div class="round-top"><span class="round-date">${dates}</span><span class="round-id">Prova 0${i + 1}</span></div>
 <div class="round-copy"><h3>${title}</h3><small>${club}</small></div>
 <div class="round-bottom"><a href="/calendario#pista-${id}" aria-label="Ver pista · ${title}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>Ver pista</a>${out("https://www.fpak.pt/calendario/" + path, "FPAK")}</div></article>`;
      })
      .join("") +
    "</div>"
  );
}
export function circuits() {
  return `<div class="rx-tracks">${Object.entries(tracks)
    .map(([id, [name, length, width, asphalt, direction, pole, coords]]) => {
      const dates = rounds.filter(([key]) => key === id).map((r) => r[2]);
      return `<article class="panel" id="pista-${id}" tabindex="-1"><span class="label">${dates.join(" · ") || "Data por confirmar"}</span><h3>${name}</h3>
 <div class="rx-surface"><span>${asphalt}% asfalto</span><span>${100 - asphalt}% terra</span></div>
 <svg width="100%" height="6" aria-hidden="true"><rect width="100%" height="6" fill="var(--o)"/><rect width="${asphalt}%" height="6" fill="var(--a)"/></svg>
 <dl>${[
   ["Comprimento", length + " m"],
   ["Largura", width + " m"],
   ["Sentido", direction],
   ["Pole position", pole],
 ]
   .map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`)
   .join("")}</dl>
 ${out("https://www.google.com/maps?q=" + coords, "Abrir no Google Maps")}</article>`;
    })
    .join(
      "",
    )}</div><p class="race-note">Dados técnicos e localizações · ${out("https://www.kronoracing.com/contactos/pistas-e-clubes", "Krono Racing")}</p>`;
}
