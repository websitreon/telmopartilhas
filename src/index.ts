import { issue, recover } from "./recovery.ts";
import { identity } from "./access.ts";
import { admin, check } from "./admin.ts";
import { board } from "./race.ts";
import {
  driverApi,
  timingApi,
  verifyDriverSession,
  json,
  id,
  getCookie,
  secureCookie,
  sha256,
} from "./account.js";
import { DurableObject } from "cloudflare:workers";

export class RaceHub extends DurableObject {
  async fetch(req: Request) {
    if (req.method === "POST") {
      for (const ws of this.ctx.getWebSockets())
        try {
          ws.send(
            new URL(req.url).pathname === "/championship"
              ? "championship"
              : "update",
          );
        } catch {}
      return new Response(null, { status: 204 });
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }
}
const paths = [
  "",
  "galeria",
  "pilotos",
  "classificacoes",
  "calendario",
  "noticias",
  "servicos",
  "privacidade",
  "cookies",
  "termos",
];
async function route(req: Request, env, ctx) {
  const url = new URL(req.url),
    p = url.pathname,
    q = url.searchParams,
    db = env.DB,
    read = req.method === "GET";
  const sql = (query, ...args) => db.prepare(query).bind(...args);
  const all = async (query, ...args) =>
    (await sql(query, ...args).all()).results;
  const one = (query, ...args) => sql(query, ...args).first();
  const driver = () => verifyDriverSession(req, env);
  const hub = () => env.LIVE.get(env.LIVE.idFromName("rx"));
  const notify = (refresh = false) =>
    ctx.waitUntil(
      hub()
        .fetch(refresh ? "https://live/championship" : "https://live/update", {
          method: "POST",
        })
        .catch(() => {}),
    );
  const same = req.headers.get("origin") === url.origin;
  if (p === "/sitemap.xml") {
    const links = paths.concat(
      (await all("SELECT id FROM news WHERE published=1")).map(
        (n) => "artigo/" + encodeURIComponent(n.id),
      ),
    );
    return new Response(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        links
          .map((l) => "<url><loc>" + url.origin + "/" + l + "</loc></url>")
          .join("") +
        "</urlset>",
      { headers: { "content-type": "application/xml" } },
    );
  }
  if (p.startsWith("/artigo/")) {
    const article = await one(
      "SELECT * FROM news WHERE published=1 AND id=?",
      p.slice(8),
    );
    check(article, "Não encontrado", 404);
    const r = await env.ASSETS.fetch(new Request(url.origin + "/noticias"));
    return new HTMLRewriter()
      .on("title", {
        element(e) {
          e.setInnerContent(article.title + " · Telmo Partilhas");
        },
      })
      .on('meta[property="og:title"]', {
        element(e) {
          e.setAttribute("content", article.title);
        },
      })
      .on('meta[name="description"]', {
        element(e) {
          e.setAttribute("content", article.body.slice(0, 160));
        },
      })
      .transform(r);
  }
  if (
    env.STAGING_HOST
      ? url.hostname !== env.STAGING_HOST
      : url.hostname.endsWith(".workers.dev")
  )
    check(
      !p.startsWith("/api/") && !p.startsWith("/admin"),
      "Pré-visualização sem dados. Configura um ambiente isolado.",
      403,
    );
  if (p.startsWith("/admin") || p.startsWith("/api/admin/")) {
    const actor = await identity(req, env);
    check(actor, "Acesso reservado à equipa via Cloudflare Access.", 403);
    if (p.startsWith("/admin")) return env.ASSETS.fetch(req);
    check(read || (req.method === "POST" && same), "Origem inválida", 403);
    if (p === "/api/admin/recovery" && !read) {
      check(actor.can("drivers"), "Sem permissão", 403);
      return issue(db, ((await req.json()) as any).id, actor);
    }
    const result = await admin(req, env, actor);
    if (
      !read &&
      /\/(laps|grid|penalties|race_sessions|validate|event_entries|events|seasons|championships|scoring)$/.test(
        p,
      )
    )
      notify(!/\/(laps|grid|penalties|event_entries)$/.test(p));
    return result;
  }
  if (!p.startsWith("/api/")) return env.ASSETS.fetch(req);
  if (p === "/api/timing/pass" && !read) {
    const r = await timingApi(req, env);
    if (r?.ok) notify();
    return r || json({ error: "Método inválido" }, 405);
  }
  if (
    p === "/api/live" &&
    same &&
    req.headers.get("Upgrade")?.toLowerCase() === "websocket"
  )
    return hub().fetch(req);
  if (!read) {
    check(req.method === "POST" && same, "Origem inválida", 403);
    check(Number(req.headers.get("content-length")) <= 64000);
    const ip = req.headers.get("CF-Connecting-IP") || "local";
    if (p !== "/api/driver/logout")
      check(
        (await env.LIMIT.limit({ key: p + ":" + ip })).success,
        "Tenta novamente dentro de um minuto",
        429,
      );
    if (p === "/api/recover") return recover(req, db);
    if (["/api/contact", "/api/driver/login"].includes(p)) {
      const body: any = await req.clone().json();
      if (env.TURNSTILE_SECRET) {
        const result: any = await (
          await fetch(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify",
            {
              method: "POST",
              body: new URLSearchParams({
                secret: env.TURNSTILE_SECRET,
                response: body.token || "",
                remoteip: ip,
              }),
            },
          )
        ).json();
        check(
          result.success && result.hostname === url.hostname,
          "Repete a verificação",
          403,
        );
      } else
        check(
          ["localhost", "127.0.0.1"].includes(url.hostname),
          "Falta configurar o Turnstile",
          503,
        );
      if (p === "/api/contact") {
        const d = await driver(),
          email = d?.email || String(body.email);
        check(
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) &&
            email.length < 200 &&
            body.consent &&
            body.body?.trim() &&
            body.body.length <= 4000,
        );
        await sql(
          "INSERT INTO requests(id,email,body,kind,driver_id,consent) VALUES(?,?,?,?,?,1)",
          id(),
          email,
          body.body,
          String(body.kind || "Contacto").slice(0, 80),
          d?.driver_id || null,
        ).run();
        return json({ ok: true });
      }
    }
  }
  if (p.startsWith("/api/driver/")) {
    if (p === "/api/driver/panel" && read) {
      const d = await driver();
      check(d, "Inicia sessão", 401);
      const key = d.driver_id;
      return json({
        photos: await all(
          "SELECT id,title,download FROM media WHERE archived=0 AND driver_id=? ORDER BY rowid DESC LIMIT 100",
          key,
        ),
        notes: await all(
          "SELECT body,created_at FROM notifications WHERE driver_id=? ORDER BY rowid DESC LIMIT 50",
          key,
        ),
        results: await all(
          "SELECT position,points,state,s.name,e.name event FROM results r JOIN race_sessions s ON r.session_id=s.id JOIN events e ON e.id=s.event_id WHERE r.driver_id=? AND s.official=1",
          key,
        ),
      });
    }
    const r = await driverApi(req, env, url);
    if (r) return r;
  }
  const owner = async () => {
    const d = await driver(),
      token = getCookie(req, "tp_fav") || id();
    return {
      key: d ? "d:" + d.driver_id : await sha256(token),
      cookie: secureCookie(req, "tp_fav", token, 15552000),
    };
  };
  if (p === "/api/favorite" && !read) {
    const { key, cookie } = await owner(),
      b: any = await req.json();
    check(
      await one(
        "SELECT id FROM media WHERE id=? AND is_public=1 AND archived=0",
        b.id,
      ),
    );
    await (
      b.save
        ? sql("INSERT OR IGNORE INTO favorites VALUES(?,?,?)", id(), key, b.id)
        : sql("DELETE FROM favorites WHERE owner=? AND media_id=?", key, b.id)
    ).run();
    return json({ ok: true }, 200, { "set-cookie": cookie });
  }
  check(read, "Método inválido", 405);
  if (p === "/api/health") {
    const database = !!(await one("SELECT id FROM settings LIMIT 1")
      .then(() => true)
      .catch(() => false));
    const media_storage = await env.MEDIA.head("health")
      .then(() => true)
      .catch(() => false);
    return json({ ok: database && media_storage, database, media_storage });
  }
  if (p.startsWith("/api/media/")) {
    const m = await one(
      "SELECT * FROM media WHERE id=? AND archived=0",
      p.slice(11),
    );
    check(m, "Não encontrado", 404);
    if (!m.is_public) {
      const d = await driver();
      check(d && m.driver_id === d.driver_id, "Não encontrado", 404);
    }
    const download = q.has("download");
    check(!download || m.download, "Download não autorizado", 403);
    if (m.object_key.startsWith("static:"))
      return env.ASSETS.fetch(
        new Request(url.origin + (q.has("thumb") ? m.thumb : m.preview)),
      );
    const object = await env.MEDIA.get(
      download
        ? m.object_key
        : (q.has("thumb") ? m.thumb : m.preview) || m.object_key,
    );
    check(object, "Não encontrado", 404);
    return new Response(object.body, {
      headers: {
        "cache-control": "private, no-store",
        "content-type": download || !m.preview ? m.content_type : "image/webp",
        "x-content-type-options": "nosniff",
        ...(download ? { "content-disposition": "attachment" } : {}),
      },
    });
  }
  if (p === "/api/public/gallery") {
    const { key } = await owner(),
      filters = ["m.is_public=1", "m.archived=0"],
      args: any[] = [key];
    for (const [k, col] of Object.entries({
      event: "coalesce(m.event_id,a.event_id)",
      album: "a.id",
      category: "coalesce(nullif(a.category,''),d.category)",
      season: "e.season_id",
      championship: "e.championship",
      photo: "m.id",
    }))
      if (q.get(k)) {
        filters.push(col + "=?");
        args.push(q.get(k));
      }
    if (q.has("fav")) filters.push("f.id IS NOT NULL");
    if (q.get("q")) {
      filters.push(
        "lower(m.title||' '||coalesce(d.name,'')||' '||coalesce(d.car_number,'' )||' '||coalesce(m.caption,'')) LIKE lower(?)",
      );
      args.push("%" + q.get("q").slice(0, 100) + "%");
    }
    return json(
      await all(
        `SELECT m.id,m.title,m.caption,m.download,a.name album,a.id album_id,f.id IS NOT NULL saved FROM media m LEFT JOIN albums a ON a.id=m.album_id LEFT JOIN events e ON e.id=coalesce(m.event_id,a.event_id) LEFT JOIN drivers d ON d.id=m.driver_id LEFT JOIN favorites f ON f.media_id=m.id AND f.owner=? WHERE ` +
          filters.join(" AND ") +
          " ORDER BY m.rowid DESC LIMIT 24 OFFSET ?",
        ...args,
        Math.max(0, Number(q.get("offset")) || 0),
      ),
    );
  }
  if (p === "/api/public/search") {
    const term =
      "%" +
      String(q.get("q") || "")
        .trim()
        .slice(0, 100) +
      "%";
    check(term.length >= 4, "Introduz pelo menos dois caracteres.");
    return json(
      await all(
        `SELECT name title,'/calendario' url,'Prova' kind FROM events WHERE published=1 AND name LIKE ?1
 UNION ALL SELECT name,'/pilotos','Piloto' FROM drivers WHERE active=1 AND (name LIKE ?1 OR car_number LIKE ?1)
 UNION ALL SELECT title,'/artigo/'||id,kind FROM news WHERE published=1 AND (title LIKE ?1 OR body LIKE ?1)
 UNION ALL SELECT title,'/galeria?photo='||id,'Fotografia' FROM media WHERE archived=0 AND is_public=1 AND (title LIKE ?1 OR caption LIKE ?1) LIMIT 40`,
        term,
      ),
    );
  }
  if (p === "/api/public/site") {
    if (q.has("visit") && req.headers.get("Sec-Fetch-Site") === "same-origin")
      ctx.waitUntil(
        sql(
          "INSERT INTO views VALUES(date('now'),1) ON CONFLICT(day) DO UPDATE SET hits=hits+1",
        ).run(),
      );
    const queries = {
      settings: "SELECT name,value FROM settings",
      sponsors: "SELECT * FROM sponsors",
      albums:
        "SELECT a.*,(SELECT id FROM media WHERE album_id=a.id AND is_public=1 AND archived=0 ORDER BY rowid DESC LIMIT 1) cover FROM albums a ORDER BY featured DESC,rowid DESC",
      news: "SELECT * FROM news WHERE published=1 ORDER BY rowid DESC LIMIT 150",
      drivers:
        "SELECT id,name,team,category,car_number,car,bio,sponsors,social,portrait,featured FROM drivers WHERE active=1 ORDER BY featured DESC,name",
      events:
        "SELECT e.*,c.info,c.location FROM events e LEFT JOIN circuits c ON c.id=e.circuit_id WHERE published=1 ORDER BY start_date",
      sessions:
        "SELECT s.*,e.name event_name FROM race_sessions s JOIN events e ON e.id=s.event_id WHERE e.published=1 AND s.status<>'cancelled' ORDER BY s.status='live' DESC,coalesce(s.finished_at,s.started_at,s.scheduled_at) DESC",
      seasons:
        "SELECT s.id,c.name||' · '||s.name name FROM seasons s JOIN championships c ON c.id=s.championship_id ORDER BY s.name DESC",
      standings:
        "SELECT r.season_id,r.event_id,r.driver_id,r.category,d.name,sum(r.points) points,sum(r.position=1 AND r.state='OK') wins,min(CASE WHEN r.state NOT IN ('DSQ','DNS') THEN r.best END) best FROM standings r JOIN drivers d ON d.id=r.driver_id GROUP BY r.season_id,r.event_id,r.driver_id,r.category",
    };
    const rows = await db.batch(
      Object.values(queries).map((x) => db.prepare(x)),
    );
    return json({
      ...Object.fromEntries(
        Object.keys(queries).map((k, i) => [k, rows[i].results]),
      ),
      sitekey: env.TURNSTILE_SITE_KEY || "",
    });
  }
  if (p === "/api/public/live") {
    const key =
      q.get("id") ||
      (
        await one(
          "SELECT s.id FROM race_sessions s JOIN events e ON s.event_id=e.id WHERE e.published=1 AND s.status='live' ORDER BY s.rowid DESC LIMIT 1",
        )
      )?.id;
    return json(key ? await board(db, key) : null);
  }
  return json({ error: "Não encontrado" }, 404);
}
export default {
  async fetch(req, env, ctx) {
    try {
      return await route(req, env, ctx);
    } catch (e) {
      if (e instanceof Response) return e;
      if (e instanceof SyntaxError)
        return json({ error: "JSON inválido" }, 400);
      if (/constraint/i.test(String(e)))
        return json(
          { error: "Verifica duplicados, referências e valores." },
          409,
        );
      console.error("Erro de serviço", new URL(req.url).pathname, e.name);
      return json({ error: "Serviço indisponível" }, 500);
    }
  },
};
