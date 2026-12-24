const encoder = new TextEncoder();
const SESSION_COOKIE = "tp_driver";
const DRIVER_SESSION_DAYS = 30;
const PBKDF2_ITERATIONS = 600000;

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...headers,
    },
  });
const text = (value, max = 5000) =>
  String(value ?? "")
    .trim()
    .slice(0, max);
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const parseDate = (value) => {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
};

function corsSafe(request) {
  const origin = request.headers.get("Origin");
  return origin === new URL(request.url).origin;
}
function secureCookie(request, name, value, maxAge) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
function clearCookie(request, name) {
  return secureCookie(request, name, "", 0);
}
function getCookie(request, name) {
  const item = (request.headers.get("Cookie") || "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith(`${name}=`));
  return item ? item.slice(name.length + 1) : "";
}
function bytesToHex(bytes) {
  return [...new Uint8Array(bytes)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
function hexToBytes(hex) {
  if (!/^[a-f0-9]+$/i.test(hex) || hex.length % 2)
    throw new Error("Hex inválido");
  return new Uint8Array(hex.match(/.{2}/g).map((x) => parseInt(x, 16)));
}
async function sha256(value) {
  return bytesToHex(
    await crypto.subtle.digest(
      "SHA-256",
      typeof value === "string" ? encoder.encode(value) : value,
    ),
  );
}
async function derivePassword(
  password,
  saltHex,
  iterations = PBKDF2_ITERATIONS,
) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: hexToBytes(saltHex), iterations, hash: "SHA-256" },
    key,
    256,
  );
  return bytesToHex(bits);
}
async function verifyDriverSession(request, env) {
  const raw = getCookie(request, SESSION_COOKIE);
  if (!raw || !env.DB) return null;
  const digest = await sha256(raw);
  const row = await env.DB.prepare(
    `SELECT s.driver_id, d.name, d.email, d.car_number, d.category, d.team
    FROM driver_sessions s JOIN drivers d ON d.id=s.driver_id
    WHERE s.token_hash=? AND s.expires_at>? AND d.active=1 LIMIT 1`,
  )
    .bind(digest, now())
    .first();
  return row || null;
}
async function requireTimingToken(request, env) {
  const expected = String(env.TIMING_INGEST_TOKEN || "");
  const provided = String(request.headers.get("Authorization") || "").replace(
    /^Bearer\s+/i,
    "",
  );
  if (!expected || !provided || expected.length !== provided.length)
    return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++)
    diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  return diff === 0;
}
async function bodyJson(request) {
  const type = request.headers.get("content-type") || "";
  if (!type.includes("application/json"))
    throw new Error("Pedido tem de ser JSON.");
  return await request.json();
}

async function driverApi(request, env, url) {
  const path = url.pathname;
  if (path === "/api/driver/login" && request.method === "POST") {
    if (!corsSafe(request))
      return json({ ok: false, error: "Origem inválida." }, 403);
    const body = await bodyJson(request);
    const email = text(body.email, 180).toLowerCase();
    const password = String(body.password || "");
    if (!email || password.length < 8 || password.length > 200)
      return json(
        { ok: false, error: "Email ou palavra-passe inválidos." },
        400,
      );
    const driver = await env.DB.prepare(
      `SELECT id,name,email,password_hash,password_salt,password_iterations,active
      FROM drivers WHERE email=? COLLATE NOCASE LIMIT 1`,
    )
      .bind(email)
      .first();
    if (!driver || !driver.active)
      return json({ ok: false, error: "Credenciais inválidas." }, 401);
    const hash = await derivePassword(
      password,
      driver.password_salt,
      Number(driver.password_iterations || PBKDF2_ITERATIONS),
    );
    if (hash !== driver.password_hash)
      return json({ ok: false, error: "Credenciais inválidas." }, 401);
    const token = `${id().replaceAll("-", "")}${id().replaceAll("-", "")}`;
    const expires = new Date(
      Date.now() + DRIVER_SESSION_DAYS * 86400000,
    ).toISOString();
    await env.DB.prepare(
      `INSERT INTO driver_sessions(id,driver_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)`,
    )
      .bind(id(), driver.id, await sha256(token), expires, now())
      .run();
    return json(
      {
        ok: true,
        driver: { id: driver.id, name: driver.name, email: driver.email },
      },
      200,
      {
        "set-cookie": secureCookie(
          request,
          SESSION_COOKIE,
          token,
          DRIVER_SESSION_DAYS * 86400,
        ),
      },
    );
  }
  if (path === "/api/driver/logout" && request.method === "POST") {
    if (!corsSafe(request)) return json({ ok: false }, 403);
    const token = getCookie(request, SESSION_COOKIE);
    if (token)
      await env.DB.prepare("DELETE FROM driver_sessions WHERE token_hash=?")
        .bind(await sha256(token))
        .run();
    return json({ ok: true }, 200, {
      "set-cookie": clearCookie(request, SESSION_COOKIE),
    });
  }
  if (path.startsWith("/api/driver/")) {
    const driver = await verifyDriverSession(request, env);
    if (!driver)
      return json({ ok: false, error: "Inicia sessão para continuar." }, 401);
    if (path === "/api/driver/me" && request.method === "GET")
      return json({ ok: true, driver });
    if (path === "/api/driver/summary" && request.method === "GET") {
      const entries = await env.DB.prepare(
        `SELECT ee.id,ee.car_number,ee.category,e.id AS event_id,e.name AS event_name,e.start_date
        FROM event_entries ee JOIN events e ON e.id=ee.event_id WHERE ee.driver_id=? ORDER BY e.start_date DESC LIMIT 30`,
      )
        .bind(driver.driver_id)
        .all();
      const laps = await env.DB.prepare(
        `SELECT l.session_id,l.id,l.lap_number,l.lap_time_ms,l.passed_at,l.source,rs.name AS session_name,e.name AS event_name
        FROM laps l JOIN event_entries ee ON ee.id=l.entry_id JOIN race_sessions rs ON rs.id=l.session_id JOIN events e ON e.id=rs.event_id
        WHERE ee.driver_id=? AND l.valid=1 ORDER BY l.passed_at DESC LIMIT 100`,
      )
        .bind(driver.driver_id)
        .all();
      return json({
        ok: true,
        entries: entries.results || [],
        laps: laps.results || [],
      });
    }
    if (path === "/api/driver/password" && request.method === "POST") {
      if (!corsSafe(request)) return json({ ok: false }, 403);
      const body = await bodyJson(request),
        current = String(body.current_password || ""),
        next = String(body.new_password || "");
      const record = await env.DB.prepare(
        "SELECT password_hash,password_salt,password_iterations FROM drivers WHERE id=?",
      )
        .bind(driver.driver_id)
        .first();
      if (
        !record ||
        (await derivePassword(
          current,
          record.password_salt,
          Number(record.password_iterations),
        )) !== record.password_hash
      )
        return json(
          { ok: false, error: "Palavra-passe atual incorreta." },
          400,
        );
      if (next.length < 12 || next.length > 200)
        return json(
          {
            ok: false,
            error: "A nova palavra-passe tem de ter pelo menos 12 caracteres.",
          },
          400,
        );
      const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await derivePassword(next, salt);
      await env.DB.prepare(
        "UPDATE drivers SET password_hash=?,password_salt=?,password_iterations=?,updated_at=? WHERE id=?",
      )
        .bind(hash, salt, PBKDF2_ITERATIONS, now(), driver.driver_id)
        .run();
      await env.DB.prepare("DELETE FROM driver_sessions WHERE driver_id=?")
        .bind(driver.driver_id)
        .run();
      return json({ ok: true }, 200, {
        "set-cookie": clearCookie(request, SESSION_COOKIE),
      });
    }
  }
  return null;
}

async function timingApi(request, env) {
  if (
    new URL(request.url).pathname !== "/api/timing/pass" ||
    request.method !== "POST"
  )
    return null;
  if (!(await requireTimingToken(request, env)))
    return json({ ok: false, error: "Token de cronometragem inválido." }, 401);
  let body;
  try {
    body = await bodyJson(request);
  } catch (error) {
    return json({ ok: false, error: "JSON inválido" }, 400);
  }
  const transponder = text(body.transponder_code, 100);
  const passedAt = parseDate(body.passed_at) || now();
  const sourceId = text(body.pass_id, 140) || `${transponder}:${passedAt}`;
  if (!transponder)
    return json({ ok: false, error: "transponder_code é obrigatório." }, 400);
  const duplicate = await env.DB.prepare(
    "SELECT id FROM timing_ingest_log WHERE source_id=?",
  )
    .bind(sourceId)
    .first();
  if (duplicate) return json({ ok: true, duplicate: true });
  const requestedSession = text(body.session_id, 80);
  let link;
  if (requestedSession) {
    link = await env.DB.prepare(
      `SELECT ee.id AS entry_id,rs.id AS session_id,rs.minimum_lap_ms
      FROM event_entries ee JOIN race_sessions rs ON rs.event_id=ee.event_id
      WHERE ee.transponder_code=? COLLATE NOCASE AND rs.id=? AND rs.status='live' AND ee.status='confirmed' LIMIT 1`,
    )
      .bind(transponder, requestedSession)
      .first();
  } else {
    link = await env.DB.prepare(
      `SELECT ee.id AS entry_id,rs.id AS session_id,rs.minimum_lap_ms
      FROM event_entries ee JOIN race_sessions rs ON rs.event_id=ee.event_id
      WHERE ee.transponder_code=? COLLATE NOCASE AND rs.status='live' AND ee.status='confirmed' ORDER BY rs.started_at DESC LIMIT 1`,
    )
      .bind(transponder)
      .first();
  }
  if (!link) {
    await env.DB.prepare(
      `INSERT OR IGNORE INTO timing_ingest_log(id,source_id,session_id,transponder_code,received_at,result)
      VALUES(?,?,?,?,?,'unmatched')`,
    )
      .bind(id(), sourceId, requestedSession || "", transponder, now())
      .run();
    return json(
      {
        ok: false,
        error: "Transponder não associado a uma inscrição numa sessão ativa.",
      },
      404,
    );
  }
  const state = await env.DB.prepare(
    "SELECT last_pass_at,lap_number FROM timing_state WHERE session_id=? AND entry_id=?",
  )
    .bind(link.session_id, link.entry_id)
    .first();
  let lap = null;
  if (!state) {
    await env.DB.prepare(
      `INSERT INTO timing_state(session_id,entry_id,last_pass_at,lap_number,updated_at) VALUES(?,?,?,0,?)`,
    )
      .bind(link.session_id, link.entry_id, passedAt, now())
      .run();
  } else {
    const delta = Date.parse(passedAt) - Date.parse(state.last_pass_at);
    const min = Math.max(
      8000,
      Number(link.minimum_lap_ms || env.TIMING_MIN_LAP_MS || 8000),
    );
    if (Number.isFinite(delta) && delta >= min && delta <= 3600000) {
      const lapNumber = Number(state.lap_number || 0) + 1;
      const lapId = id();
      await env.DB.prepare(
        `INSERT INTO laps(id,session_id,entry_id,lap_number,lap_time_ms,passed_at,source,valid,created_at)
        VALUES(?,?,?,?,?,?,'transponder',1,?)`,
      )
        .bind(
          lapId,
          link.session_id,
          link.entry_id,
          lapNumber,
          delta,
          passedAt,
          now(),
        )
        .run();
      lap = { id: lapId, lap_number: lapNumber, lap_time_ms: delta };
      await env.DB.prepare(
        `UPDATE timing_state SET last_pass_at=?,lap_number=?,updated_at=? WHERE session_id=? AND entry_id=?`,
      )
        .bind(passedAt, lapNumber, now(), link.session_id, link.entry_id)
        .run();
    } else if (Number.isFinite(delta) && delta > 3600000) {
      await env.DB.prepare(
        `UPDATE timing_state SET last_pass_at=?,updated_at=? WHERE session_id=? AND entry_id=?`,
      )
        .bind(passedAt, now(), link.session_id, link.entry_id)
        .run();
    }
  }
  await env.DB.prepare(
    `INSERT INTO timing_ingest_log(id,source_id,session_id,transponder_code,received_at,result)
    VALUES(?,?,?,?,?,'accepted')`,
  )
    .bind(id(), sourceId, link.session_id, transponder, now())
    .run();
  return json({ ok: true, session_id: link.session_id, lap });
}

export {
  driverApi,
  timingApi,
  verifyDriverSession,
  derivePassword,
  sha256,
  secureCookie,
  getCookie,
  bytesToHex,
  json,
  id,
  now,
};
