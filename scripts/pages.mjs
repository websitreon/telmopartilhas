import { portfolio } from "../public/js/photos.js";
import { readFileSync, writeFileSync } from "node:fs";
const pages = {
  index: "Início",
  galeria: "Galeria",
  calendario: "Calendário",
  classificacoes: "Classificações",
  pilotos: "Pilotos",
  reportagens: "Reportagens",
  servicos: "Serviços",
  portal: "Área de piloto",
  privacidade: "Privacidade",
  cookies: "Cookies",
  termos: "Termos",
  404: "Página não encontrada",
};
const icon = (shape) =>
  `<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${shape}</svg>`;
const social = [
  [
    "Instagram",
    "https://www.instagram.com/telmo_partilhas_rx/",
    icon(
      '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.3"/><circle cx="17.5" cy="6.5" r=".45"/>',
    ),
  ],
  [
    "Facebook",
    "https://www.facebook.com/TelmoPartilhasRX/",
    icon(
      '<path stroke="none" fill="currentColor" d="M14 22v-9h3l.6-3.6H14V7c0-1 .6-1.6 1.8-1.6H18V2.2l-3-.2c-3.2 0-5.2 1.9-5.2 5v2.4H7V13h2.8v9Z"/>',
    ),
  ],
]
  .map(
    ([label, url, logo]) =>
      `<a href="${url}" rel="noopener noreferrer" target="_blank">${logo}${label}${icon('<path d="M5 19 19 5M6 5h13v13"/>')}</a>`,
  )
  .join("");
const contact = `<section id="contacto" aria-labelledby="contact-title">
<img loading="lazy" src="/assets/rx/5.webp" alt="Carros de ralicross diante da bancada de Lousada">
<div class="contact-copy"><div class="tag">Contacto</div>
<h2 id="contact-title">Fala com o <em>Telmo.</em></h2>
<p>À procura da tua fotografia? Envia-me uma mensagem com a prova, o número do carro e a categoria.</p>
<div class="networks">${social}</div></div></section>`;
const footer = `<footer><div class="wrap">
<div class="pit-links">
<div class="signature"><a class="brand" href="/"><img loading="lazy" alt="" src="/assets/mark.png"><strong>Telmo<span>Partilhas</span></strong></a><p>Fotografia de automobilismo · Portugal</p></div>
<div><h2>Explorar</h2><a href="/galeria">Galeria</a><a href="/reportagens">Reportagens</a><a href="/servicos">Serviços</a></div>
<div><h2>Competição</h2><a href="/calendario">Calendário</a><a href="/classificacoes">Classificações</a><a href="/classificacoes#direto">Tempos em pista</a><a href="/portal">Área de piloto</a></div>
<div><h2>Contacto</h2>${social}<a href="/servicos#contacto">Falar com o Telmo</a></div>
<a class="to-top" href="#inicio" aria-label="Voltar ao topo">${icon('<path d="M12 21V3M4 11l8-8 8 8"/>')}</a></div>
<div class="legal"><span>© ${new Date().getFullYear()} Telmo Partilhas</span><a href="/privacidade">Privacidade</a><a href="/cookies">Cookies</a><a href="/termos">Termos</a><a href="/admin/">Administração →</a></div>
</div></footer>`;
const stories = [
  [
    "lousada",
    4,
    "Lousada à primeira curva",
    "À saída da reta, o arco do Euro RX de Portugal enquadra o pelotão. Na bancada, os olhos seguem os carros. Na curva, o espaço junto ao muro desaparece em segundos.",
  ],
  [
    "terra",
    7,
    "O desenho da terra",
    "O número 38 já aponta para a saída. Atrás dele, a terra desenha a trajetória que o carro acabou de fazer. Noutro enquadramento, a nuvem quase engole dois carros lado a lado.",
  ],
  [
    "limite",
    8,
    "Sob os holofotes",
    "À noite, a pista muda de cor. Ao acompanhar o número 104, as luzes da vedação transformam-se em linhas e o nome de A. Sousa continua legível no vidro.",
  ],
];
const copy = {
  index: `<section class="block feature"><div class="head"><h2>Galerias <em>em destaque</em></h2><a class="link" href="/galeria">Ver tudo →</a></div><div class="albums">${portfolio.albums
    .map(({ id, name }, i) => {
      const photos = portfolio.photos.filter((x) => x.album_id === id);
      const first = ["rx7", "rx4", "rx8"][i];
      photos.sort((a, b) => Number(b.id === first) - Number(a.id === first));
      return `<article class="tile" data-album="${id}">
 <button class="print" aria-label="Ampliar fotografia de ${name}"><img loading="lazy" src="${photos[0].thumb}" alt=""><span class="serial">Série 0${i + 1}</span><svg aria-hidden="true" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/></svg></button>
 <div class="proofs" role="group" aria-label="Pré-visualizar · ${name}">${photos.map((item, k) => `<button data-proof="${item.id}" aria-pressed="${k === 0}" aria-label="Ver fotografia ${k + 1} de ${photos.length}"><img loading="lazy" src="${item.thumb}" alt=""></button>`).join("")}</div>
 <a href="/galeria?album=${id}"><div><h3>${name}</h3><small>${photos.length} fotografias</small></div><svg aria-hidden="true" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 19 19 5M5 5h14v14"/></svg></a></article>`;
    })
    .join(
      "",
    )}</div></section><div id="agenda"></div><section class="block spread"><img loading="lazy" src="/assets/rx/3.webp" alt="Carro azul a levantar terra diante das bancadas de Lousada"><div><div class="tag">Atrás da objetiva</div><h2>Sou o Telmo.</h2><p>Fotografo automobilismo em Portugal, com especial atenção ao Campeonato Nacional de Rallycross. Gosto de apanhar o instante em que as quatro rodas saem do chão e a reação da bancada quando os carros voltam a tocar na pista.</p><a class="link" href="/reportagens">Ver reportagens →</a></div></section>${contact}`,
  reportagens:
    stories
      .map(
        ([id, n, title, body]) =>
          `<article class="spread block"><img src="/assets/rx/${n}.webp" alt="${title}" loading="lazy"><div><div class="tag">Rallycross</div><h2>${title}</h2><p>${body}</p><a class="link" href="/galeria?album=${id}">Abrir álbum →</a></div></article>`,
      )
      .join("") + contact,
  servicos: `<div class="cards offers">${[
    [
      "Pilotos",
      "Queres fotografias do teu carro em pista? Indica a prova, a categoria e o teu número.",
      8,
    ],
    [
      "Equipas",
      "Pede uma reportagem para a equipa. Inclui os pilotos, as sessões e as datas a acompanhar.",
      4,
    ],
    [
      "Publicações",
      "Para usar uma fotografia nas redes sociais, na imprensa ou numa campanha, indica a imagem e a utilização pretendida.",
      7,
    ],
  ]
    .map(
      ([t, d, n], i) =>
        `<article class="panel"><img src="/assets/rx/${n}-s.webp" alt=""><h3>${t}</h3><p>${d}</p><a class="link" href="/servicos?tipo=${["piloto", "equipa", "licenca"][i]}#pedido">${["Pedir fotografias", "Pedir reportagem", "Pedir autorização"][i]} →</a></article>`,
    )
    .join("")}</div><div id="pedido"></div>${contact}`,
  privacidade:
    '<p class="copy">A Telmo Partilhas publica fotografias e informação desportiva, incluindo nomes, números e tempos de pilotos. A área reservada usa o email da conta e uma sessão para autenticação. Para pedir acesso aos teus dados, uma correção ou a remoção de uma imagem, contacta o Telmo com a ligação relevante. As mensagens enviadas nas redes sociais ficam sujeitas às regras dessas plataformas.</p>' +
    contact,
  cookies:
    '<p class="copy">A área de piloto usa um cookie de sessão para manter a autenticação. Quando marcas uma fotografia como favorita, o site guarda apenas a referência no teu navegador. Podes desmarcá-la na galeria ou limpar os dados do site. As redes sociais só abrem quando segues uma ligação.</p>',
  termos:
    '<p class="copy">Podes partilhar as ligações desta galeria. Para reproduzir, editar ou publicar uma fotografia, pede autorização à Telmo Partilhas. Os tempos apresentados são informativos. Consulta a organização da prova para obter a classificação oficial.</p>' +
    contact,
  404: '<a class="button primary" href="/">Voltar ao início →</a>',
  portal: readFileSync("scripts/portal.html", "utf8"),
};
writeFileSync(
  "public/sitemap.xml",
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    Object.keys(pages)
      .filter((k) => !["portal", "404"].includes(k))
      .map(
        (k) =>
          "<url><loc>https://telmopartilhas.pt/" +
          (k === "index" ? "" : k) +
          "</loc></url>",
      )
      .join("") +
    "</urlset>",
);
for (const [key, name] of Object.entries(pages)) {
  const title =
    key === "index"
      ? "Telmo Partilhas · Fotografia de Rallycross"
      : name + " · Telmo Partilhas";
  const url = "https://telmopartilhas.pt/" + (key === "index" ? "" : key);
  writeFileSync(
    "public/" + key + ".html",
    `<!doctype html>
<html lang="pt-PT"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${name} — fotografia de automobilismo, provas e tempos de rallycross em Portugal.">
<link rel="canonical" href="${url}"><meta property="og:url" content="${url}"><meta property="og:locale" content="pt_PT"><meta property="og:title" content="${title}"><meta property="og:image" content="https://telmopartilhas.pt/assets/rx/8.webp">
<meta property="og:type" content="website"><meta name="theme-color" content="#0a0c0e">
<link rel="icon" href="/assets/icon.png"><link rel="preload" href="/assets/display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/rx.css?v=foto39">
${key === "index" ? '<link rel="preload" as="image" href="/assets/rx/4.webp?v=39"><link rel="stylesheet" href="/css/pista.css?v=39">' : ""}
${["404", "portal"].includes(key) ? '<meta name="robots" content="noindex">' : ""}
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"Telmo Partilhas","url":"https://telmopartilhas.pt/"}</script>
</head><body id="inicio" data-page="${key}">
<a class="skip" href="#main">Saltar para o conteúdo</a>
<header><div class="wrap bar">
<a class="brand" href="/"><img alt="" src="/assets/mark.png"><strong>Telmo<span>Partilhas</span></strong></a>
<nav>${Object.entries(pages)
      .filter(
        ([k]) =>
          !["404", "portal", "cookies", "termos", "privacidade"].includes(k),
      )
      .map(
        ([k, v]) =>
          `<a ${k === key ? 'aria-current="page"' : ""} href="/${k === "index" ? "" : k}">${v}</a>`,
      )
      .join("")}</nav>
<div class="shortcuts"><button id="find" aria-label="Pesquisar no site"><svg width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></button><a href="/portal" class="button outline"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 7 0 0116 0v3"/></svg> Área de piloto</a>
<button id="menu" aria-label="Menu" aria-expanded="false">☰</button></div></div></header><dialog id="searchBox" aria-label="Pesquisa"><div class="head"><h2>Pesquisar</h2><button id="dismiss" aria-label="Fechar pesquisa">×</button></div><form action="/galeria"><input type="search" name="q" aria-label="Texto a pesquisar" placeholder="Fotografia, piloto, prova ou página" autofocus><button class="primary">Pesquisar na galeria →</button></form><div id="matches"></div></dialog>
<main id="main">${
      key === "index"
        ? `<section class="hero" data-shot="rx4" aria-label="Destaques">
<div class="camera"><div class="scene">
<img fetchpriority="high" class="exposure" id="cover" src="/assets/rx/4.webp?v=39" alt="Euro RX de Portugal">
<div class="headline"><h1><span>Rallycross</span> <em>sem filtros.</em></h1></div>
<div class="grid-cars" aria-hidden="true"></div></div></div>
<button type="button" class="view-photo" tabindex="-1" aria-label="Abrir fotografia em destaque"></button>
<button type="button" class="wing before" aria-label="Fotografia anterior"><img alt=""><span aria-hidden="true">01</span></button>
<button type="button" class="wing after" aria-label="Fotografia seguinte"><img alt=""><span aria-hidden="true">03</span></button>
<div class="wrap heroInner"><div class="intro">
<p>Da partida à bandeira de xadrez, pela objetiva de Telmo Partilhas.</p>
<div class="actions"><a class="button primary" href="/galeria"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 7h5l2-3h6l2 3h5v13H2Z"/><circle cx="12" cy="13" r="4"/></svg>Explorar galeria</a><a class="button outline" href="/classificacoes#direto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 0v4m0 8 4-4m2-2 2-2"/></svg>Tempos em pista</a></div></div>
<div class="strip"><div class="slider"><button id="prev" aria-label="Anterior"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 10H3m6-6-6 6 6 6"/></svg></button><button id="play-slides" aria-label="Reproduzir destaques"><svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="20" fill="none" stroke="currentColor" stroke-width="2" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/></svg></button><button id="next" aria-label="Seguinte"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10h14m-6-6 6 6-6 6"/></svg></button><b id="slide">01</b><div class="line"></div><span class="total">03</span><span id="caption" aria-live="polite">Euro RX de Portugal</span></div><div class="frames">${[4, 0, 8].map((n, i) => `<button data-frame="${i}" aria-label="Mostrar fotografia ${i + 1}"><img alt="" src="/assets/rx/${n}-s.webp"></button>`).join("")}<button id="expand" aria-label="Ampliar fotografia"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/></svg></button></div></div></div></section>`
        : `<div class="top" style="--art:url(/assets/rx/${{ galeria: 7, servicos: 3, pilotos: 6, reportagens: 9, calendario: 4, classificacoes: 8, portal: 5 }[key] ?? 2}.webp)"><div class="wrap"><div class="tag"><a href="/">Início</a> / Telmo Partilhas</div><h1>${name}</h1></div></div>`
    }
<div id="content" class="wrap">${copy[key] || '<p role="status">A carregar…</p>'}</div></main>
${footer}
<script type="module" src="/js/site.js?v=foto39"></script>${key === "portal" ? '<script defer src="/js/portal.js?v=foto39"></script>' : ""}</body></html>`,
  );
}
