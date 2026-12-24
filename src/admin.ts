import { schema, fields } from "../public/js/schema.js";
import { id, now, json, derivePassword, bytesToHex } from "./account.js";
import { board } from "./race.ts";
export function check(ok: any, message = "Dados inválidos", status = 400) {
  if (!ok)
    throw new Response(JSON.stringify({ ok: false, error: message }), {
      status,
      headers: {
        "content-type": "application/json",
        "cache-control": "no-store",
      },
    });
}
export async function admin(req, env, actor) {
  const db = env.DB,
    url = new URL(req.url),
    key = url.pathname.split("/")[3],
    read = req.method === "GET";
  const sql = (q, ...v) => db.prepare(q).bind(...v);
  const all = async (q, ...v) => (await sql(q, ...v).all()).results;
  const log = (entity, ref, operation) =>
    sql(
      "INSERT INTO audit_log(id,actor_email,action,entity,entity_id) VALUES(?,?,?,?,?)",
      id(),
      actor.email,
      operation,
      entity,
      ref,
    );
  const allowed = Object.keys(schema).filter((k) => actor.can(schema[k][1]));
  if (key === "thumbnail" && read) {
    check(actor.can("photo"), "Sem permissão", 403);
    const photo = await sql(
      "SELECT object_key,thumb FROM media WHERE id=?",
      url.searchParams.get("id"),
    ).first();
    check(photo, "Imagem indisponível", 404);
    if (photo.object_key.startsWith("static:"))
      return env.ASSETS.fetch(new Request(url.origin + photo.thumb));
    const file = await env.MEDIA.get(photo.thumb || photo.object_key);
    check(file, "Imagem indisponível", 404);
    return new Response(file.body, {
      headers: {
        "cache-control": "private,no-store",
        "content-type": photo.thumb
          ? "image/webp"
          : file.httpMetadata?.contentType || "application/octet-stream",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'; sandbox",
      },
    });
  }
  if (key === "overview" && read) {
    const metrics = await sql(
      `SELECT (SELECT count(*) FROM drivers) pilotos,(SELECT count(*) FROM media WHERE archived=0) fotos,(SELECT count(*) FROM albums) álbuns,(SELECT count(*) FROM events WHERE status='completed') realizadas,(SELECT count(*) FROM events WHERE status='upcoming') próximas,(SELECT count(*) FROM laps) voltas,(SELECT sum(size_bytes) FROM media) bytes,(SELECT sum(hits) FROM views) visitas`,
    ).first();
    return json({
      allowed,
      metrics,
      role: actor.role,
      activity: await all(
        "SELECT action,entity,created_at FROM audit_log ORDER BY rowid DESC LIMIT 8",
      ),
    });
  }
  if (key === "options" && read) {
    const options = {};
    for (const k of [
      "teams",
      "categories",
      "drivers",
      "events",
      "seasons",
      "championships",
      "circuits",
      "race_sessions",
      "albums",
      "media",
      "event_entries",
      "users",
    ]) {
      if (k === "users" && !actor.can("super")) continue;
      const label =
        k === "users"
          ? "email"
          : k === "media"
            ? "coalesce(nullif(title,''),filename)"
            : k === "event_entries"
              ? "car_number||' · '||(SELECT name FROM drivers WHERE id=driver_id)||' / '||(SELECT name FROM events WHERE id=event_id)"
              : k === "race_sessions"
                ? "name||' / '||(SELECT name FROM events WHERE id=event_id)"
                : "name";
      options[k] = await all(
        "SELECT id," +
          label +
          " label FROM " +
          k +
          " ORDER BY rowid DESC LIMIT 1000",
      );
    }
    return json(options);
  }
  if (key === "upload" && !read) {
    check(actor.can("photo"), "Sem permissão", 403);
    check(+req.headers.get("content-length") < 32000000, "Máximo 32 MB");
    const form = await req.formData(),
      ref = id(),
      files = ["original", "preview", "thumb"].map((k) => form.get(k));
    for (const [i, f] of files.entries()) {
      check(
        f instanceof File && f.size > 0 && f.size <= (i ? 4000000 : 24000000),
        "Tamanho inválido",
      );
      const h = new Uint8Array(await f.slice(0, 12).arrayBuffer());
      const mime =
        h[0] === 255 && h[1] === 216 && h[2] === 255
          ? "image/jpeg"
          : h[0] === 137 && h[1] === 80 && h[2] === 78 && h[3] === 71
            ? "image/png"
            : String.fromCharCode(...h).match(/^RIFF....WEBP/s)
              ? "image/webp"
              : "";
      check(
        mime && mime === f.type && (!i || mime === "image/webp"),
        "Usa JPEG, PNG ou WebP",
      );
    }
    const [f] = files,
      paths = files.map((_, i) => "photos/" + ref + "/" + i);
    try {
      for (const [i, file] of files.entries())
        await env.MEDIA.put(paths[i], file.stream(), {
          httpMetadata: { contentType: file.type },
        });
      await db.batch([
        sql(
          "INSERT INTO media(id,object_key,preview,thumb,filename,content_type,size_bytes,title,album_id,event_id,driver_id,is_public,download) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
          ref,
          ...paths,
          f.name.slice(0, 180),
          f.type,
          files.reduce((s, f) => s + f.size, 0),
          String(form.get("title") || f.name).slice(0, 160),
          form.get("album_id") || null,
          form.get("event_id") || null,
          form.get("driver_id") || null,
          +(form.get("is_public") === "1"),
          +(form.get("download") === "1"),
        ),
        log("media", ref, "upload"),
      ]);
    } catch (e) {
      await env.MEDIA.delete(paths);
      throw e;
    }
    return json({ id: ref });
  }
  if (key === "history" && read) {
    check(actor.can("timing"), "Sem permissão", 403);
    const sid = url.searchParams.get("session");
    check(sid);
    const versions = await all(
      "SELECT revision, reopened_at FROM result_history WHERE session_id=? GROUP BY revision,reopened_at ORDER BY reopened_at DESC,max(rowid) DESC LIMIT 20",
      sid,
    );
    const rev = url.searchParams.get("revision") || versions[0]?.revision;
    const entries = rev
      ? await all(
          "SELECT snapshot FROM result_history WHERE session_id=? AND revision=? ORDER BY position",
          sid,
          rev,
        )
      : [];
    return json({ versions, rows: entries.map((x) => JSON.parse(x.snapshot)) });
  }
  if (key === "validate" && !read) {
    check(actor.can("timing"), "Sem permissão", 403);
    const { session_id: s, official } = await req.json();
    check(typeof official === "boolean" && typeof s === "string");
    const b = await board(db, s, false);
    check(
      b &&
        !!official !== !!b.session.official &&
        b.session.status === "finished" &&
        b.rows.length,
      "Termina a sessão e confirma os participantes",
    );
    const ops = [];
    if (!official) {
      ops.push(
        sql(
          "INSERT INTO result_history(revision,session_id,driver_id,position,snapshot) SELECT ?,session_id,driver_id,position,snapshot FROM results WHERE session_id=?",
          id(),
          s,
        ),
      );
      ops.push(
        sql(
          "UPDATE notifications SET body=?,created_at=CURRENT_TIMESTAMP WHERE id IN (SELECT 'result:'||session_id||':'||driver_id FROM results WHERE session_id=?)",
          b.session.event_name +
            " · " +
            b.session.name +
            " — resultados em revisão",
          s,
        ),
      );
    }
    ops.push(sql("DELETE FROM results WHERE session_id=?", s));
    if (official)
      for (const r of b.rows) {
        ops.push(
          sql(
            "INSERT INTO results VALUES(?,?,?,?,?,?,?,?,?)",
            id(),
            s,
            r.driver_id,
            r.category,
            r.position,
            r.points,
            r.best,
            r.state,
            JSON.stringify(r),
          ),
        );
        ops.push(
          sql(
            "INSERT INTO notifications(id,driver_id,body) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body, created_at=CURRENT_TIMESTAMP",
            "result:" + s + ":" + r.driver_id,
            r.driver_id,
            b.session.event_name +
              " · " +
              b.session.name +
              " — " +
              r.state +
              " · " +
              r.points +
              " pts",
          ),
        );
      }
    await db.batch([
      ...ops,
      sql("UPDATE race_sessions SET official=? WHERE id=?", +!!official, s),
      log("race_sessions", s, official ? "validate" : "reopen"),
    ]);
    return json({ ok: true });
  }
  check(allowed.includes(key), "Sem permissão", 403);
  const cols = fields(key).map((f) => f.name);
  if (read) {
    const columns = key === "drivers" ? "id," + cols.join(",") : "*";
    const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
    return json(
      await all(
        "SELECT " +
          columns +
          " FROM " +
          key +
          " ORDER BY rowid DESC LIMIT 50 OFFSET ?",
        offset,
      ),
    );
  }
  check(key !== "audit_log");
  const body = await req.json(),
    ref = body.id || id(),
    old = body.id
      ? await sql("SELECT * FROM " + key + " WHERE id=?", ref).first()
      : null;
  check(!body.id || old, "Registo inexistente");
  if (body.remove && key === "media") {
    check(
      old?.archived &&
        actor.can("super") &&
        old.object_key.startsWith("photos/") &&
        [old.object_key, old.preview, old.thumb].every((k) =>
          k?.startsWith("photos/" + ref + "/"),
        ),
      "Apenas o superadministrador pode eliminar carregamentos novos já arquivados.",
      403,
    );
    check(
      !(await sql("SELECT id FROM settings WHERE value=?", ref).first()),
      "Substitui primeiro a referência na identidade.",
    );
    await db
      .batch([
        sql("DELETE FROM media WHERE id=? AND archived=1", ref),
        log(key, ref, "purge"),
      ])
      .then(async (result) => {
        if (result[0].meta.changes === 1)
          await env.MEDIA.delete([old.object_key, old.preview, old.thumb]);
      });
    return json({ ok: true });
  }
  if (body.remove) {
    check(
      old &&
        [
          "permissions",
          "penalties",
          "news",
          "sponsors",
          "notifications",
          "settings",
          "grid",
          "scoring",
          "requests",
        ].includes(key),
    );
    if (old.session_id)
      check(
        !(
          await sql(
            "SELECT official FROM race_sessions WHERE id=?",
            old.session_id,
          ).first()
        ).official,
        "Reabre a sessão",
      );
    await db.batch([
      sql("DELETE FROM " + key + " WHERE id=?", ref),
      log(key, ref, "delete"),
    ]);
    return json({ ok: true });
  }
  check(old || !["media", "requests"].includes(key));
  const row: any = {};
  for (const { name: n, type: t, required } of fields(key)) {
    const v = String(body[n] ?? "").trim();
    check(
      (!required || v) &&
        v.length <=
          (["body", "description", "bio", "value"].includes(n) ? 12000 : 300),
      "Verifica " + n,
    );
    if (t.includes("|")) check(t.split("|").includes(v), n);
    if (t === "number") check(/^\d{1,8}$/.test(v), n);
    if (t === "url" && v) check(/^https:\/\/[^\s]+$/i.test(v), n);
    if (t === "email") check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), n);
    if (t.startsWith("date") && v) check(Number.isFinite(Date.parse(v)), n);
    row[n] =
      t === "?"
        ? +(v === "1")
        : t.startsWith("@") && !v
          ? null
          : t === "number"
            ? Number(v)
            : v;
  }
  if (key === "users")
    check(
      row.email.toLowerCase() !== actor.email && old?.email !== actor.email,
      "Usa outro superadministrador para esta alteração",
    );
  if (key === "drivers" && (body.password || !old)) {
    check(
      typeof body.password === "string" &&
        body.password.length >= 12 &&
        body.password.length <= 200,
      "Mínimo de 12 caracteres",
    );
    row.password_salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
    row.password_iterations = 600000;
    row.password_hash = await derivePassword(
      body.password,
      row.password_salt,
      row.password_iterations,
    );
  }
  if (key === "drivers")
    for (const [field, table] of [
      ["team", "teams"],
      ["category", "categories"],
    ])
      if (row[field + "_id"])
        row[field] = (
          await sql(
            "SELECT name FROM " + table + " WHERE id=?",
            row[field + "_id"],
          ).first()
        ).name;
  if (key === "media" && old.object_key.startsWith("static:"))
    check(
      row.is_public,
      "Imagens do repositório são públicas. Arquiva para ocultar.",
    );
  if (key === "scoring")
    check(/^\d{1,5}(,\d{1,5})*$/.test(row.scale), "Exemplo válido 25,18,15,12");
  if (key === "event_entries") {
    row.transponder_code ||= "manual-" + ref;
    if (old)
      check(
        row.event_id === old.event_id && row.driver_id === old.driver_id,
        "Não é possível trocar a identidade da inscrição",
      );
  }
  if (key === "race_sessions") {
    check(
      !old?.official &&
        (!old || row.event_id === old.event_id) &&
        row.minimum_lap_ms >= 1000,
      "Verifica a sessão, o mínimo ou a validação",
    );
    if (row.status === "live") row.started_at = old?.started_at || now();
    if (row.status === "finished") row.finished_at = old?.finished_at || now();
  }
  const ops = [];
  if (row.session_id) {
    const session = await sql(
      "SELECT s.* FROM race_sessions s JOIN event_entries e ON e.event_id=s.event_id WHERE s.id=? AND e.id=?",
      row.session_id,
      row.entry_id,
    ).first();
    check(
      session &&
        !session.official &&
        (!old ||
          (old.session_id === row.session_id && old.entry_id === row.entry_id)),
      "Confirma a prova, a inscrição e a validação",
    );
    if (key === "laps") {
      check(
        ["live", "finished"].includes(session.status) &&
          row.lap_time_ms >= session.minimum_lap_ms &&
          row.lap_time_ms <= 3600000,
        "Confirma o tempo mínimo e o estado da sessão",
      );
      if (!old) {
        row.lap_number = (
          await sql(
            "SELECT coalesce(max(lap_number),0)+1 n FROM laps WHERE session_id=? AND entry_id=?",
            row.session_id,
            row.entry_id,
          ).first()
        ).n;
        row.passed_at = now();
        ops.push(
          sql(
            "INSERT INTO timing_state(session_id,entry_id,last_pass_at,lap_number) VALUES(?,?,?,?) ON CONFLICT(session_id,entry_id) DO UPDATE SET last_pass_at=excluded.last_pass_at,lap_number=excluded.lap_number",
            row.session_id,
            row.entry_id,
            row.passed_at,
            row.lap_number,
          ),
        );
      }
    }
  }
  const names = Object.keys(row);
  ops.unshift(
    old
      ? sql(
          "UPDATE " +
            key +
            " SET " +
            names.map((n) => n + "=?").join(",") +
            " WHERE id=?",
          ...Object.values(row),
          ref,
        )
      : sql(
          "INSERT INTO " +
            key +
            "(id," +
            names.join(",") +
            ") VALUES(?," +
            names.map(() => "?").join(",") +
            ")",
          ref,
          ...Object.values(row),
        ),
  );
  if (row.password_hash)
    ops.push(sql("DELETE FROM driver_sessions WHERE driver_id=?", ref));
  if (
    key === "race_sessions" &&
    old?.status === "live" &&
    row.status !== "live"
  )
    ops.push(
      sql(
        "UPDATE events SET status=CASE WHEN ?='finished' AND NOT EXISTS(SELECT 1 FROM race_sessions WHERE event_id=? AND status='scheduled') THEN 'completed' ELSE 'upcoming' END WHERE id=? AND NOT EXISTS(SELECT 1 FROM race_sessions WHERE event_id=? AND status='live')",
        row.status,
        row.event_id,
        row.event_id,
        row.event_id,
      ),
    );
  if (key === "race_sessions" && row.status === "live")
    ops.push(sql("UPDATE events SET status='live' WHERE id=?", row.event_id));
  await db.batch([...ops, log(key, ref, old ? "edit" : "create")]);
  return json({ ok: true, id: ref });
}
