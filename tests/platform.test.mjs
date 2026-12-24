import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { board } from "../src/race.ts";
import { schema, fields } from "../public/js/schema.js";
import { admin } from "../src/admin.ts";
import {
  driverApi,
  derivePassword,
  verifyDriverSession,
} from "../src/account.js";
function environment() {
  const db = new DatabaseSync(":memory:");
  for (const file of [
    "migrations/0001_initial.sql",
    "migrations/0002_platform.sql",
    "migrations/0003_recovery.sql",
    "migrations/0004_result_history.sql",
    "tests/demo.sql",
  ])
    db.exec(readFileSync(file, "utf8"));
  return {
    db,
    DB: {
      prepare(q) {
        return {
          bind(...params) {
            const st = db.prepare(q);
            const args = q.includes("?1")
              ? [Object.fromEntries(params.map((v, i) => ["?" + (i + 1), v]))]
              : params;
            return {
              first: () => st.get(...args),
              all: () => ({ results: st.all(...args) }),
              run: () => ({ meta: st.run(...args) }),
            };
          },
        };
      },
      batch(stmts) {
        db.exec("BEGIN");
        try {
          const result = stmts.map((s) => s.run());
          db.exec("COMMIT");
          return result;
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      },
    },
  };
}
const req = (path, body, cookie = "") =>
  new Request("https://example.invalid/api/" + path, {
    method: "POST",
    headers: {
      origin: "https://example.invalid",
      "content-type": "application/json",
      cookie,
    },
    body: JSON.stringify(body),
  });
test("Migrações e campos do painel", () => {
  const { db } = environment();
  for (const key in schema) {
    const cols = db
      .prepare("PRAGMA table_info(" + key + ")")
      .all()
      .map((x) => x.name);
    for (const field of fields(key))
      assert.ok(cols.includes(field.name), key + "." + field.name);
  }
  assert.equal(db.prepare("PRAGMA foreign_key_check").all().length, 0);
  assert.equal(db.prepare("select count(*) n from media").get().n, 10);
});
test("Cronometragem, validação, pontuação e reabertura", async () => {
  const env = environment(),
    actor = { email: "test@example.invalid", can: (k) => k === "timing" };
  const act = (k, b) => admin(req("admin/" + k, b), env, actor);
  assert.equal((await board(env.DB, "s")).rows[0].driver_id, "p2");
  await act("penalties", {
    session_id: "s",
    entry_id: "b",
    ms: 2000,
    points: 1,
    reason: "Teste",
  });
  assert.equal((await board(env.DB, "s")).rows[0].joker, 1);
  env.db.exec("UPDATE race_sessions SET status='finished'");
  await act("validate", { session_id: "s", official: true });
  assert.equal(
    env.db.prepare("select sum(points) n from standings").get().n,
    42,
  );
  assert.equal(
    env.db.prepare("select count(*) n from notifications").get().n,
    2,
  );
  assert.equal((await board(env.DB, "s")).session.official, 1);
  await act("validate", { session_id: "s", official: false });
  assert.equal(env.db.prepare("select count(*) n from standings").get().n, 0);
  assert.match(
    env.db.prepare("SELECT body FROM notifications LIMIT 1").get().body,
    /em revisão/,
  );
  const history = await admin(
    new Request("https://example.invalid/api/admin/history?session=s"),
    env,
    actor,
  );
  const data = await history.json();
  assert.equal(data.rows.length, 2);
  assert.equal(data.versions.length, 1);
  await act("validate", { session_id: "s", official: true });
  assert.equal(
    env.db.prepare("select count(*) n from notifications").get().n,
    2,
  );
});
test("Funções do painel e sessão de piloto suspenso", async () => {
  const env = environment();
  await assert.rejects(
    admin(req("admin/users", {}), env, { can: (s) => s === "photo" }),
    (r) => r.status === 403,
  );
  const salt = "11".repeat(16),
    password = crypto.randomUUID();
  env.db
    .prepare(
      "UPDATE drivers SET active=1,password_hash=?,password_salt=?,password_iterations=600000 WHERE id='p1'",
    )
    .run(await derivePassword(password, salt), salt);
  const r = req("driver/login", { email: "a@example.invalid", password });
  const login = await driverApi(r, env, new URL(r.url));
  const cookie = login.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly.*SameSite=Strict.*Secure/);
  const me = req("driver/me", {}, cookie.split(";")[0]);
  assert.equal((await verifyDriverSession(me, env)).driver_id, "p1");
  env.db.exec("UPDATE drivers SET active=0 WHERE id='p1'");
  assert.equal(await verifyDriverSession(me, env), null);
});
import { issue, recover } from "../src/recovery.ts";
test("Recuperação de utilização única", async () => {
  const env = environment();
  env.db.exec("UPDATE drivers SET active=1 WHERE id='p1'");
  const { token } = await (
    await issue(env.DB, "p1", { email: "test@example.invalid" })
  ).json();
  const reset = () =>
    recover(req("recover", { token, password: crypto.randomUUID() }), env.DB);
  assert.equal((await reset()).status, 200);
  await assert.rejects(reset(), (r) => r.status === 400);
});
import { timingApi } from "../src/account.js";
test("Passagens de transponder e deduplicação no adaptador local", async () => {
  const env = environment();
  env.TIMING_INGEST_TOKEN = crypto.randomUUID();
  env.db.exec("DELETE FROM laps");
  async function pass(pass_id, at) {
    const r = req("timing/pass", {
      session_id: "s",
      pass_id,
      transponder_code: "T11",
      passed_at: "2026-01-01T10:00:" + at + "Z",
    });
    r.headers.set("Authorization", "Bearer " + env.TIMING_INGEST_TOKEN);
    return (await timingApi(r, env)).json();
  }
  assert.equal((await pass("1", "00")).lap, null);
  assert.equal((await pass("2", "43")).lap.lap_time_ms, 43000);
  assert.equal((await pass("2", "43")).duplicate, true);
});
