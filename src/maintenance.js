const notice = `<!doctype html>
<html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Em manutenção · Telmo Partilhas</title><link rel="icon" href="/assets/icon.png">
<style>
*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100vh;min-height:100svh;background:radial-gradient(ellipse at 60% 0%,#123332,transparent 65%),#080b0f;color:white;font:16px/1.6 Arial,sans-serif}
main{width:min(88%,700px);text-align:center;padding:50px 0}img{width:108px}small{display:block;color:#24dbce;font-size:11px;letter-spacing:3px;font-weight:bold;text-transform:uppercase;margin-top:26px}
h1{font:bold italic clamp(40px,7vw,80px)/1 Arial;letter-spacing:-.055em;margin:20px auto;text-transform:uppercase}p{color:#c6cfd1;max-width:38ch;margin:auto}strong{color:#23dacb}span{display:block;margin:32px auto;background:repeating-linear-gradient(90deg,#ff9826 0 7px,transparent 7px 12px);transform:skew(-22deg);width:32px;height:16px}
form{margin:28px auto 0;max-width:380px;padding:20px;border:1px solid #354447;background:#091114;border-radius:12px;text-align:left}label{font-weight:bold;font-size:14px}input,button{box-sizing:border-box;font:inherit;width:100%;padding:12px;border-radius:6px;margin-top:9px}input{background:#121c20;color:white;border:1px solid #53656b}button{background:#24dbce;font-weight:bold;border:0;color:#061210;cursor:pointer}form p{font-size:14px;color:#ffb791;margin-top:8px}form p:empty{display:none}
</style></head><body><main><img src="/assets/mark.png" alt="Telmo Partilhas"><small>Site em manutenção</small><h1>De volta à pista<br><strong>em breve.</strong></h1><p>Estamos a atualizar a Telmo Partilhas. Obrigado pela tua paciência.</p><span></span><form method="post" action="/entrar"><label>Acesso privado<input type="password" name="password" autocomplete="current-password" placeholder="Palavra-passe" required maxlength="100"></label><p role="alert">ERROR_MESSAGE</p><button type="submit">Entrar no site →</button></form></main></body></html>`;

export function unavailable(request, path, message = "", status = 503) {
  const api = path.startsWith("/api/");
  const headers = {
    "Retry-After": status === 429 ? "60" : "3600",
    "Cache-Control": "private, no-store, max-age=0",
    "CDN-Cache-Control": "no-store",
    "Content-Security-Policy":
      "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    "Content-Type": api
      ? "application/json; charset=utf-8"
      : "text/html; charset=utf-8",
  };
  return new Response(
    request.method === "HEAD"
      ? null
      : api
        ? JSON.stringify({ ok: false, error: "Site em manutenção." })
        : notice.replace("ERROR_MESSAGE", message),
    { status, headers },
  );
}

// Never send a public request to ASSETS by default during maintenance.
export async function maintenance(request, env, url, authorize, route) {
  const path = url.pathname;
  const read = ["GET", "HEAD"].includes(request.method);
  if (
    read &&
    [
      "/assets/mark.png",
      "/assets/icon.png",
      "/css/admin.css",
      "/js/admin.js",
      "/assets/display.woff2",
    ].includes(path)
  )
    return env.ASSETS.fetch(request);
  if (
    url.hostname !== "telmopartilhas.pt" ||
    !path.startsWith("/admin/") ||
    !(await authorize(request, env))
  )
    return unavailable(request, path);

  if (read && (path === "/admin/" || path === "/admin/index.html")) {
    const page = await env.ASSETS.fetch(request);
    if (!page.ok || request.method === "HEAD") return page;
    const tagged = new HTMLRewriter()
      .on("body", {
        element(el) {
          el.setAttribute("data-maintenance", "on");
        },
      })
      .transform(page);
    tagged.headers.set("Cache-Control", "private, no-store");
    return tagged;
  }
  // Internal admin requests remain behind the same Access application as the panel.
  const prefix = "/admin/painel";
  if (path.startsWith(prefix + "/")) {
    const target = path.slice(prefix.length);
    if (read && /^\/assets\/rx\/[0-9]\.webp$/.test(target)) {
      url.pathname = target;
      const original = await env.ASSETS.fetch(new Request(url, request));
      const image = new Response(original.body, original);
      image.headers.set("Cache-Control", "private, no-store");
      return image;
    }
    if (
      target.startsWith("/api/admin/") ||
      (read &&
        /^\/api\/(health|public\/(home|live|sessions\/[a-f0-9-]+\/standings)|media\/[a-f0-9-]+)$/.test(
          target,
        ))
    ) {
      url.pathname = target;
      const response = await route(new Request(url, request), env);
      if (response) {
        const result = new Response(response.body, response);
        result.headers.set("Cache-Control", "private, no-store");
        return result;
      }
    }
  }
  return unavailable(request, path);
}
