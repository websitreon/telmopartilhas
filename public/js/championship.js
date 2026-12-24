// Cada linha de entrada corresponde a uma prova, categoria e piloto.
export function classify(rows, season, event = "", category = "") {
  const drivers = new Map();
  for (const x of rows) {
    if (
      (x.season_id ?? "") !== season ||
      (event && x.event_id !== event) ||
      (category && x.category !== category)
    )
      continue;
    const record = drivers.get(x.driver_id) ?? {
      id: x.driver_id,
      name: x.name,
      points: 0,
      wins: 0,
      best: null,
      events: new Set(),
    };
    record.events.add(x.event_id);
    record.points += x.points;
    record.wins += x.wins;
    if (x.best && (!record.best || record.best > x.best)) record.best = x.best;
    drivers.set(x.driver_id, record);
  }
  const compare = (a, b) =>
    b.points - a.points ||
    b.wins - a.wins ||
    (a.best ?? Infinity) - (b.best ?? Infinity) ||
    0;
  const list = Array.from(drivers.values()).sort(compare);
  let place = 0;
  return list.map((r, i) => {
    if (i === 0 || compare(list[i - 1], r)) place = i + 1;
    return { ...r, place, starts: r.events.size };
  });
}
