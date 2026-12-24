// O arquivo não tem credenciais. Só criamos registos operacionais ao utilizá-los.
import { season, categories } from "../public/js/season26.js";
import { rounds, tracks } from "../public/js/tracks.js";
import { portfolio } from "../public/js/photos.js";

export const finals = season.flatMap((e) =>
  e.finals.map((f) => ({
    event: e.name,
    source: "https://www.kronoracing.com/resultados?id=" + e.id,
    category:
      categories[f.cat] +
      (f.cat === "SuperCars" && ["153", "161"].includes(e.id)
        ? " / Open RX"
        : ""),
    rows: f.rows,
    fast: f.fast,
    lap: f.lap,
  })),
);
const roster = new Map();
for (const f of finals)
  for (const [number, name] of f.rows) {
    const key =
      number +
      "-" +
      name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
    const id = "rx26-" + key;
    roster.set(id, {
      id,
      name,
      car_number: number,
      category: f.category,
      active: 1,
      profile: true,
    });
  }
const lastDays = ["04-04", "05-02", "06-13", "07-25", "09-19", "10-17"];
const calendar = rounds.map(([track, name, , club, path], i) => ({
  id: "fpak-" + path.slice(0, 10),
  name,
  venue: tracks[track][0],
  championship: "Campeonato de Portugal de Ralicross",
  start_date: path.slice(0, 10) + "T00:00:00.000Z",
  end_date: "2027-" + lastDays[i] + "T00:00:00.000Z",
  description: club,
  status: "upcoming",
  entries_count: 0,
}));
export function withCalendar(rows) {
  return [
    ...rows,
    ...calendar.filter(
      (x) =>
        !rows.some(
          (r) =>
            r.id === x.id ||
            (r.name === x.name &&
              r.start_date.slice(0, 10) === x.start_date.slice(0, 10)),
        ),
    ),
  ];
}
export function withRoster(rows) {
  const known = new Set(rows.map((x) => x.id));
  const matches = new Set(
    rows.map((r) => r.name.trim().toLowerCase() + "|" + r.car_number),
  );
  return [
    ...rows,
    ...[...roster.values()].filter(
      (x) =>
        !known.has(x.id) &&
        !matches.has(x.name.toLowerCase() + "|" + x.car_number),
    ),
  ];
}
export async function useEvent(db, id) {
  const e = calendar.find((x) => x.id === id);
  if (e)
    await db
      .prepare(
        "INSERT INTO events(id,name,venue,championship,start_date,end_date,description) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
      )
      .bind(
        id,
        e.name,
        e.venue,
        e.championship,
        e.start_date,
        e.end_date,
        e.description,
      )
      .run();
}
export async function useDriver(db, id) {
  const d = roster.get(id);
  if (d)
    await db
      .prepare(
        "INSERT INTO drivers(id,name,car_number,category,email,password_hash,password_salt) VALUES(?,?,?,?,?,'','') ON CONFLICT(id) DO NOTHING",
      )
      .bind(id, d.name, d.car_number, d.category, "profile:" + id)
      .run();
}
export async function photos(db) {
  const exists = await db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='tp_portfolio'",
    )
    .first();
  const changes = exists
    ? (await db.prepare("SELECT id,title,caption FROM tp_portfolio").all())
        .results
    : [];
  return portfolio.photos.map((x) => ({
    ...x,
    ...changes.find((y) => y.id === x.id),
    url: x.preview,
    is_public: 1,
    builtin: true,
  }));
}
export async function editPhoto(db, id, title, caption) {
  if (!title || !portfolio.photos.some((x) => x.id === id)) return false;
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS tp_portfolio(id TEXT PRIMARY KEY,title TEXT NOT NULL,caption TEXT NOT NULL)",
    )
    .run();
  await db
    .prepare(
      "INSERT INTO tp_portfolio VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,caption=excluded.caption",
    )
    .bind(id, title, caption)
    .run();
  return true;
}
