import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { mediaPage } from "../src/media-page.js";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("migrations/0001_initial.sql", "utf8"));
db.exec(
  "INSERT INTO events(id,name,start_date) VALUES ('ev','Lousada','2026-01-02')",
);
const add = db.prepare(
  "INSERT INTO media(id,object_key,filename,content_type,title,event_id,is_public) VALUES(?,?,?,'image/webp',?,?,?)",
);
const id = (n) => String(n).padStart(36, "0");
for (let n = 0; n < 124; n++)
  add.run(
    id(n),
    id(n),
    "foto.webp",
    n === 1 ? "SÉRGIO · Mação" : "Prova " + n,
    n < 5 ? "ev" : null,
    n !== 0 ? 1 : 0,
  );
const adapter = {
  prepare(sql) {
    const stmt = db.prepare(sql);
    return {
      bind: (...args) => ({ all: () => ({ results: stmt.all(...args) }) }),
    };
  },
};
const page = (filters, admin) =>
  mediaPage(adapter, new URLSearchParams(filters), admin);
for (const admin of [false, true]) {
  let offset = 0;
  const images = [];
  do {
    const result = await page({ offset }, admin);
    images.push(...result.items);
    offset = result.next;
  } while (offset !== null);
  assert.equal(images.length, admin ? 124 : 123);
  assert.equal(new Set(images.map((x) => x.id)).size, images.length);
  assert.equal(
    images.some((x) => x.id === id(0)),
    admin,
  );
}
assert.equal((await page({ ids: id(0) })).items.length, 0);
assert.equal((await page({ ids: id(1) })).items[0].id, id(1));
assert.equal(
  (await page({ q: "sergio · macao", event: "ev" })).items.length,
  1,
);
assert.equal((await page({ event: "ev" })).items.length, 4);
assert.equal(await page({ offset: -2 }), null);
console.log("Paginação, pesquisa e visibilidade OK");
