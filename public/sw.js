// Só navegações de leitura. Nunca guardar respostas, sessões, API ou fotografias.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  const url = new URL(request.url);
  if (
    url.origin !== self.location.origin ||
    /^\/(admin|api|cdn-cgi|entrar|sair)(\/|$)/.test(url.pathname)
  )
    return;
  event.respondWith(
    fetch(request).catch(
      () =>
        new Response(
          `<!doctype html>
<html lang="pt-PT"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sem ligação · Telmo Partilhas</title>
<style>body{display:grid;place-items:center;min-height:100svh;margin:0;background:#0a0e10;color:white;font:16px/1.6 Arial}main{max-width:28rem;padding:2rem}b{color:#23dbce;letter-spacing:.15em}a{display:inline-block;background:#23dbce;color:#071211;text-decoration:none;padding:.75rem 1rem;border-radius:6px;font-weight:bold}</style>
<main><b>TELMO PARTILHAS</b><h1>Sem ligação</h1><p>Verifica a ligação à internet e volta a abrir esta página.</p><a href="">Tentar novamente</a></main></html>`,
          {
            status: 503,
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
              "Content-Security-Policy":
                "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
            },
          },
        ),
    ),
  );
});
