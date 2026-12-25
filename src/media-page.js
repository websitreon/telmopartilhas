// Cada consulta aplica a visibilidade antes de procurar ou paginar.
export async function mediaPage(db, params, admin = false) {
  const offset = Number(params.get("offset") || 0);
  if (!Number.isSafeInteger(offset) || offset < 0) return null;
  const where = ["m.content_type LIKE 'image/%'"],
    values = [];
  if (!admin) where.push("m.is_public=1");
  const event = params.get("event");
  if (event) {
    where.push("m.event_id=?");
    values.push(event);
  }
  const ids = params.get("ids")?.split(",");
  if (ids) {
    if (ids.length > 48 || ids.some((id) => !/^[a-f0-9-]{36}$/i.test(id)))
      return null;
    where.push("m.id IN (" + ids.map(() => "?").join(",") + ")");
    values.push(...ids);
  }
  const term = (params.get("q") || "").trim().replace(/^#/, "").slice(0, 100);
  if (term) {
    let expression =
      "(m.title || ' ' || m.caption || ' ' || coalesce(e.name,''))";
    for (const letter of "áàâãéêíóôõúç") {
      const plain = letter.normalize("NFD")[0];
      for (const accent of [letter, letter.toUpperCase()])
        expression =
          "replace(" + expression + ",'" + accent + "','" + plain + "')";
    }
    where.push("instr(lower(" + expression + "),?)>0");
    values.push(
      term
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase(),
    );
  }
  const fields = admin
    ? ",m.filename,m.driver_id,m.size_bytes,m.content_type,m.is_public"
    : "";
  const query = `SELECT m.id,m.title,m.caption,m.event_id,m.created_at,e.name AS event_name${fields}
 FROM media m LEFT JOIN events e ON e.id=m.event_id
 WHERE ${where.join(" AND ")} ORDER BY m.created_at DESC,m.id DESC LIMIT 49 OFFSET ?`;
  const { results } = await db
    .prepare(query)
    .bind(...values, offset)
    .all();
  return {
    items: results
      .slice(0, 48)
      .map((x) => ({ ...x, url: "/api/media/" + x.id })),
    next: results.length > 48 ? offset + 48 : null,
  };
}
