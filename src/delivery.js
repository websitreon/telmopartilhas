import { photos, useDriver } from "./catalog.js";

// R2 uses the existing media.driver_id. Bundled photos only need an association.
const bundled = (id) => /^rx[0-9]$/.test(id);
async function assignments(db) {
  const table = await db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='tp_photo_driver'",
    )
    .first();
  return table
    ? (await db.prepare("SELECT photo_id,driver_id FROM tp_photo_driver").all())
        .results
    : [];
}
export async function publishedPortfolio(db) {
  const links = await assignments(db);
  return (await photos(db)).map((x) => ({
    ...x,
    driver_id: links.find((r) => r.photo_id === x.id)?.driver_id || null,
  }));
}
export async function assignPhoto(db, id, driver) {
  if (
    !bundled(id) &&
    !(await db.prepare("SELECT id FROM media WHERE id=?").bind(id).first())
  )
    return false;
  if (driver) {
    await useDriver(db, driver);
    if (
      !(await db
        .prepare("SELECT id FROM drivers WHERE id=? AND active=1")
        .bind(driver)
        .first())
    )
      return false;
  }
  if (bundled(id)) {
    await db
      .prepare(
        "CREATE TABLE IF NOT EXISTS tp_photo_driver(photo_id TEXT PRIMARY KEY,driver_id TEXT REFERENCES drivers(id) ON DELETE CASCADE)",
      )
      .run();
    await db
      .prepare(
        "INSERT INTO tp_photo_driver(photo_id,driver_id) VALUES(?,?) ON CONFLICT(photo_id) DO UPDATE SET driver_id=excluded.driver_id",
      )
      .bind(id, driver || null)
      .run();
  } else
    await db
      .prepare("UPDATE media SET driver_id=? WHERE id=?")
      .bind(driver || null, id)
      .run();
  return true;
}
export async function library(db, driverId, offset = 0) {
  const originals = await db
    .prepare(
      "SELECT id,title,caption,content_type,size_bytes FROM media WHERE driver_id=? AND content_type LIKE 'image/%' ORDER BY created_at DESC,id LIMIT 61 OFFSET ?",
    )
    .bind(driverId, offset)
    .all();
  const images = originals.results.slice(0, 60);
  if (!offset)
    for (const p of await publishedPortfolio(db)) {
      if (p.driver_id === driverId)
        images.push({
          id: p.id,
          title: p.title,
          caption: p.caption,
          content_type: "image/webp",
        });
    }
  return { images, next: originals.results.length > 60 ? offset + 60 : null };
}
export async function download(request, env, driverId, id) {
  const missing = () =>
    new Response("Fotografia indisponível.", {
      status: 404,
      headers: { "Cache-Control": "private, no-store" },
    });
  let body, type, size;
  if (bundled(id)) {
    const permitted = (await assignments(env.DB)).some(
      (r) => r.photo_id === id && r.driver_id === driverId,
    );
    if (!permitted) return missing();
    const asset = await env.ASSETS.fetch(
      new URL("/assets/rx/" + id[2] + ".webp", request.url),
    );
    if (!asset.ok) return missing();
    type = "image/webp";
    body = asset.body;
  } else {
    const row = await env.DB.prepare(
      "SELECT object_key,content_type FROM media WHERE id=? AND driver_id=?",
    )
      .bind(id, driverId)
      .first();
    if (!row) return missing();
    const file = await env.MEDIA.get(row.object_key);
    if (!file) return missing();
    type = row.content_type;
    body = file.body;
    size = file.size;
  }
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[
    type
  ];
  if (!ext) return missing();
  const headers = new Headers({
    "Content-Type": type,
    "Content-Disposition":
      'attachment; filename="Telmo-Partilhas-' + id + "." + ext + '"',
    "Cache-Control": "private, no-store",
    "CDN-Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  if (size) headers.set("Content-Length", String(size));
  return new Response(body, { headers });
}
