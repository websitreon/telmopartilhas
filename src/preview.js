import { unavailable } from "./maintenance.js";

// Only a digest of a random 192-bit access key is deployed. Never use it as a cookie.
const verifier =
  "33a1b33a55eac451a3fe161abab5c016dc03ad21049d56b66758782f563c31e4";
const cookie = "__Host-tp_preview";
const lifetime = 8 * 3600;
const privateHeaders = {
  "Cache-Control": "private, no-store",
  "CDN-Cache-Control": "no-store",
  Vary: "Cookie",
};
const encode = new TextEncoder();
async function digest(input) {
  return new Uint8Array(
    await crypto.subtle.digest("SHA-256", encode.encode(input)),
  );
}
async function fingerprint(input) {
  return Array.from(await digest(input), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
function redirect(value, age) {
  return new Response(null, {
    status: 303,
    headers: {
      ...privateHeaders,
      Location: "/",
      "Set-Cookie":
        cookie +
        "=" +
        value +
        "; Path=/; Max-Age=" +
        age +
        "; Secure; HttpOnly; SameSite=Lax",
    },
  });
}
async function login(req, env) {
  const blocked = () =>
    unavailable(req, "/", "Aguarda um minuto antes de voltar a tentar.", 429);
  const limit = await env.PREVIEW_LIMIT.limit({
    key: req.headers.get("CF-Connecting-IP") || "local",
  });
  if (!limit.success) return blocked();
  if (
    !req.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded") ||
    Number(req.headers.get("content-length") || 9999) > 512
  )
    return unavailable(req, "/", "Pedido inválido.", 400);
  const key = String((await req.formData()).get("password") || "").trim();
  const expected = Uint8Array.from(verifier.match(/../g), (s) =>
    parseInt(s, 16),
  );
  if (!crypto.subtle.timingSafeEqual(await digest(key), expected))
    return unavailable(req, "/", "Palavra-passe incorreta.", 403);
  const value = crypto.randomUUID() + crypto.randomUUID();
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS tp_private_preview (id INTEGER PRIMARY KEY CHECK(id=1), session_digest TEXT NOT NULL, expires INTEGER NOT NULL)",
  ).run();
  await env.DB.prepare(
    "INSERT INTO tp_private_preview VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET session_digest=excluded.session_digest,expires=excluded.expires",
  )
    .bind(await fingerprint(verifier + value), Date.now() + lifetime * 1000)
    .run();
  return redirect(value, lifetime);
}
export async function preview(req, env, url, route) {
  const path = url.pathname;
  if (
    url.hostname !== "telmopartilhas.pt" ||
    path.startsWith("/admin") ||
    path.startsWith("/api/admin") ||
    path.startsWith("/api/timing")
  )
    return null;
  const post =
    req.method === "POST" && req.headers.get("origin") === url.origin;
  if (path === "/entrar" && post) return login(req, env);
  const value = req.headers
    .get("cookie")
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(cookie + "="))
    ?.slice(cookie.length + 1);
  if (!value || !/^[a-f0-9-]{72}$/.test(value)) return null;
  const hash = await fingerprint(verifier + value);
  if (path === "/sair" && post) {
    await env.DB.prepare(
      "DELETE FROM tp_private_preview WHERE id=1 AND session_digest=?",
    )
      .bind(hash)
      .run();
    return redirect("", 0);
  }
  const ok = await env.DB.prepare(
    "SELECT 1 FROM tp_private_preview WHERE id=1 AND session_digest=? AND expires>?",
  )
    .bind(hash, Date.now())
    .first();
  if (!ok) return null;
  let result;
  if (path.startsWith("/api/")) {
    if (!/^\/api\/(public|media|driver)\//.test(path)) return null;
    result = await route(req, env);
  } else if (["GET", "HEAD"].includes(req.method)) {
    result = await env.ASSETS.fetch(req);
    if (
      req.method === "GET" &&
      result.headers.get("content-type")?.includes("text/html")
    ) {
      result = new HTMLRewriter()
        .on("footer", {
          element(el) {
            el.before(
              '<form method="post" action="/sair" style="margin:20px auto;text-align:center;display:block"><button type="submit">Sair da pré-visualização</button></form>',
              { html: true },
            );
          },
        })
        .transform(result);
    }
  }
  if (!result) return null;
  const response = new Response(result.body, result);
  for (const [name, v] of Object.entries(privateHeaders))
    response.headers.set(name, v);
  return response;
}
