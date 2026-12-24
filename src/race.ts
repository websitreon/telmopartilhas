type Row = Record<string, any>;
export function rank(
  rows: Row[],
  mode: string,
  scale: number[] = [],
  tie = "best",
) {
  const speed = mode === "best_lap";
  const order = (x: Row) => ({ OK: 0, DNF: 1, DNS: 2, DSQ: 3 })[x.state] ?? 4;
  const time = (x: Row) =>
    x.laps ? (speed ? x.best : x.total) + x.penalty : Infinity;
  const compare = (a: Row, b: Row) =>
    order(a) - order(b) ||
    (speed ? 0 : b.laps - a.laps) ||
    time(a) - time(b) ||
    (tie === "grid"
      ? a.place - b.place
      : (a.best || Infinity) - (b.best || Infinity));
  const gap = (x: Row, y: Row) =>
    !y || !x.laps || !y.laps || x.state !== y.state
      ? null
      : !speed && x.laps !== y.laps
        ? "+" + (y.laps - x.laps) + " V"
        : time(x) - time(y);
  const sorted = rows.slice().sort(compare);
  const best = Math.min(
    ...sorted
      .filter((x) => x.best && !["DSQ", "DNS"].includes(x.state))
      .map((x) => x.best),
  );
  const classes = new Map();
  let pos = 0;
  return sorted.map((x, i) => {
    const previous = sorted[i - 1];
    if (!i || compare(previous, x)) pos = i + 1;
    const group = classes.get(x.category) || { count: 0 };
    group.count++;
    if (!group.last || compare(group.last, x)) group.position = group.count;
    group.last = x;
    classes.set(x.category, group);
    return {
      ...x,
      position: pos,
      classPosition: group.position,
      fastest: x.best === best && !["DNS", "DSQ"].includes(x.state),
      adjusted: x.total + x.penalty,
      gap: gap(x, sorted[0]),
      interval: gap(x, previous),
      points:
        x.state === "OK" && x.laps
          ? (scale[group.position - 1] || 0) - x.deduction
          : 0,
    };
  });
}
export async function board(db: D1Database, id: string, external = true) {
  const s: any = await db
    .prepare(
      "SELECT s.*,e.name event_name,e.published,e.season_id FROM race_sessions s JOIN events e ON e.id=s.event_id WHERE s.id=?",
    )
    .bind(id)
    .first();
  if (!s || (external && !s.published)) return null;
  if (s.official)
    return {
      session: s,
      rows: (
        await db
          .prepare(
            "SELECT snapshot FROM results WHERE session_id=? ORDER BY position",
          )
          .bind(id)
          .all<any>()
      ).results.map((x) => JSON.parse(x.snapshot)),
    };
  const rule: any = await db
    .prepare("SELECT * FROM scoring WHERE season_id=? AND session_type=?")
    .bind(s.season_id, s.session_type)
    .first();
  const data = await db
    .prepare(
      `WITH p AS (SELECT entry_id,sum(ms) pen,sum(points) deduction FROM penalties WHERE session_id=?1 GROUP BY entry_id)
 SELECT en.id entry_id,d.id driver_id,d.name,d.team,en.category,en.car_number,
 COALESCE(g.place,9999) place,CASE en.status WHEN 'excluded' THEN 'DSQ' WHEN 'withdrawn' THEN 'DNS' ELSE coalesce(g.state,'OK') END state,
 count(l.id) laps,min(l.lap_time_ms) best,coalesce(sum(l.lap_time_ms),0) total,coalesce(sum(l.joker),0) joker,
 coalesce(p.pen,0) penalty,coalesce(p.deduction,0) deduction,
 (SELECT lap_time_ms FROM laps WHERE session_id=?1 AND entry_id=en.id AND valid=1 ORDER BY lap_number DESC LIMIT 1) last
 FROM event_entries en JOIN drivers d ON d.id=en.driver_id LEFT JOIN grid g ON g.entry_id=en.id AND g.session_id=?1
 LEFT JOIN laps l ON l.entry_id=en.id AND l.session_id=?1 AND l.valid=1 LEFT JOIN p ON p.entry_id=en.id
 WHERE en.event_id=?2 AND (g.id IS NOT NULL OR NOT EXISTS(SELECT 1 FROM grid WHERE session_id=?1)) GROUP BY en.id ORDER BY place,en.id`,
    )
    .bind(id, s.event_id)
    .all();
  return {
    session: s,
    rows: rank(
      data.results,
      s.classification_mode,
      rule?.scale.split(",").map(Number),
      rule?.tie,
    ),
  };
}
