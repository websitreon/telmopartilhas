import { writeFileSync } from "node:fs";
const pages = {
  index: "Início",
  galeria: "Galeria",
  calendario: "Calendário",
  classificacoes: "Classificações",
  pilotos: "Pilotos",
  noticias: "Notícias",
  servicos: "Serviços",
  portal: "Área de piloto",
  privacidade: "Privacidade",
  cookies: "Cookies",
  termos: "Termos",
  admin: "Administração",
};
for (const [key, name] of Object.entries(pages)) {
  const title = name + " · Telmo Partilhas";
  writeFileSync(
    "public/" + (key === "admin" ? "admin/index" : key) + ".html",
    `<!doctype html>
<html lang="pt-PT"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta name="description" content="${name} — fotografia de automobilismo, provas e tempos de rallycross em Portugal.">
<meta property="og:title" content="${title}"><meta property="og:image" content="https://telmopartilhas.pt/assets/rx/0.webp">
<meta property="og:type" content="website"><meta name="theme-color" content="#0a0c0e">
<link rel="icon" href="/assets/icon.png"><link rel="preload" href="/assets/display.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css">
${key === "index" ? '<link rel="preload" as="image" href="/assets/rx/0.webp">' : ""}
${["admin", "portal"].includes(key) ? '<meta name="robots" content="noindex">' : ""}
<script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite","name":"Telmo Partilhas","url":"https://telmopartilhas.pt/"}</script>
</head><body data-page="${key}">
<a class="skip" href="#main">Saltar para o conteúdo</a>
<header><div class="wrap bar">
<a class="brand" href="/"><img alt="" src="/assets/mark.png">Telmo<span>Partilhas</span></a>
<nav>${Object.entries(pages)
      .slice(0, 7)
      .map(
        ([k, v]) =>
          `<a ${k === key ? 'aria-current="page"' : ""} href="/${k === "index" ? "" : k}">${v}</a>`,
      )
      .join("")}</nav>
<a href="/portal" class="button outline"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="7" r="4"/><path d="M4 22v-3a8 7 0 0116 0v3"/></svg> Área de piloto</a>
<button id="menu" aria-label="Menu" aria-expanded="false">☰</button></div></header>
<main id="main">${
      key === "index"
        ? `<section class="hero"><img fetchpriority="high" id="cover" src="/assets/rx/0.webp" alt="Dois carros de rallycross numa nuvem de terra">
<div class="wrap heroInner"><div><div class="tag" id="strap">Fotografia de automobilismo em Portugal</div>
<h1><span id="headline">Rallycross</span><br><em id="second">em foco.</em></h1>
<div class="actions"><a class="button primary" href="/galeria">Explorar galeria <span>→</span></a><a class="button outline" href="/classificacoes"><i></i> Live timing</a></div></div>
<div class="slider"><button id="prev" aria-label="Anterior">←</button><button id="next" aria-label="Seguinte">→</button><b id="slide">01</b><div class="line"></div>03 <span id="caption">Duelo na terra</span></div></div></section>`
        : `<div class="wrap top"><div class="tag">Telmo Partilhas / ${key === "admin" ? "Equipa" : "Rallycross"}</div><h1>${name}</h1></div>`
    }
<div id="content" class="wrap"><p role="status">A carregar…</p></div></main>
<footer><div class="wrap"><b>© Telmo Partilhas · ${new Date().getFullYear()}</b><div id="social"></div><a href="/servicos#contacto">Contacto</a><a href="/privacidade">Privacidade</a><a href="/cookies">Cookies</a><a href="/termos">Termos</a><a href="/admin/">Administração →</a></div></footer>
<script type="module" src="/js/${key === "admin" ? "admin" : "site"}.js"></script></body></html>`,
  );
}
