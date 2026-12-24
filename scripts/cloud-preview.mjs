// The production Worker and its migrations must never run on a version URL.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
if (process.env.WORKERS_CI_BRANCH === "teste/plataforma-rx") {
  const db = new DatabaseSync(":memory:");
  for (const file of ["0001_initial.sql", "0002_platform.sql"])
    db.exec(readFileSync("migrations/" + file, "utf8"));
  const albums = db
    .prepare(
      "SELECT a.*,(SELECT id FROM media WHERE album_id=a.id AND is_public=1 ORDER BY rowid DESC LIMIT 1) cover FROM albums a",
    )
    .all();
  const photos = db
    .prepare(
      "SELECT m.id,m.title,m.caption,m.album_id,m.preview,m.thumb,a.category,a.name album FROM media m JOIN albums a ON m.album_id=a.id WHERE is_public=1 ORDER BY m.rowid DESC",
    )
    .all();
  db.close();
  if (!photos.length || !albums.length) throw Error("Falta o catálogo público");
  mkdirSync("dist", { recursive: true });
  writeFileSync("dist/catalog.json", JSON.stringify({ albums, photos }));
  writeFileSync("wrangler.toml", readFileSync("wrangler.preview.toml", "utf8"));
  console.log("Versão de leitura isolada para Workers Builds");
}
