import catalog from "../dist/catalog.json" with { type: "json" };
const { albums, photos } = catalog;
const site = {
  preview: true,
  albums,
  settings: [],
  news: [],
  sessions: [],
  drivers: [],
  sponsors: [],
  events: [],
  seasons: [],
  standings: [],
};
export default {
  async fetch(req, env) {
    const { pathname: p, origin, searchParams: q } = new URL(req.url);
    if (req.method !== "GET" || p.startsWith("/admin"))
      return Response.json({ error: "Versão pública de leitura" }, {status:403});
    if (p === "/robots.txt") return new Response("User-agent: *\nDisallow: /");
    if (p === "/api/public/site") return Response.json(site);
    if (p === "/api/public/live") return Response.json(null);
    const term = (q.get("q") || "").trim().toLowerCase();
    if (p === "/api/public/gallery" || p === "/api/public/search") {
      const list = photos.filter(
        (x) =>
          !q.has("fav") &&
          (!q.get("photo") || q.get("photo") === x.id) &&
          (!q.get("album") || q.get("album") === x.album_id) &&
          (!q.get("category") || q.get("category") === x.category) &&
          (x.title + " " + x.album).toLowerCase().includes(term),
      );
      return Response.json(
        p.endsWith("search")
          ? list.map((x) => ({
              title: x.title,
              kind: "Fotografia",
              url: "/galeria?photo=" + x.id,
            }))
          : list,
      );
    }
    if (p.startsWith("/api/media/")) {
      const photo = photos.find((x) => x.id === p.slice(11));
      if (photo && !q.has("download"))
        return env.ASSETS.fetch(
          new Request(origin + (q.has("thumb") ? photo.thumb : photo.preview)),
        );
    }
    if (p.startsWith("/api/") || p === "/sitemap.xml")
      return Response.json({ error: "Indisponível nesta versão" }, {status:404});
    return env.ASSETS.fetch(req);
  },
};
