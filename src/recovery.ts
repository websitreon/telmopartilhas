import { id, sha256, derivePassword, bytesToHex, json } from "./account.js";
import { check } from "./admin.ts";
export async function issue(db, driver, actor) {
  const token = id() + id();
  const hash = await sha256(token);
  const expires = new Date(Date.now() + 900000).toISOString();
  await db.batch([
    db
      .prepare(
        "INSERT OR REPLACE INTO recovery(driver_id,token_hash,expires_at) VALUES(?,?,?)",
      )
      .bind(driver, hash, expires),
    db
      .prepare(
        "INSERT INTO audit_log(id,actor_email,action,entity,entity_id) VALUES(?,?,'recovery','drivers',?)",
      )
      .bind(id(), actor.email, driver),
  ]);
  return json({ token });
}
export async function recover(req, db) {
  const { password, token } = await req.json();
  check(
    typeof password === "string" &&
      password.length >= 12 &&
      password.length <= 200 &&
      typeof token === "string" &&
      token.length === 72,
  );
  const salt = bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
  const digest = await sha256(token);
  const row = await db
    .prepare(
      "SELECT driver_id FROM recovery WHERE token_hash=? AND expires_at>?",
    )
    .bind(digest, new Date().toISOString())
    .first();
  check(row, "Ligação inválida ou expirada.");
  // A atualização consome o pedido e termina as sessões através do trigger.
  const hash = await derivePassword(password, salt, 600000);
  const result = await db
    .prepare(
      "UPDATE drivers SET password_hash=?,password_salt=?,password_iterations=600000 WHERE active=1 AND id=(SELECT driver_id FROM recovery WHERE token_hash=? AND expires_at>?)",
    )
    .bind(hash, salt, digest, new Date().toISOString())
    .run();
  check(result.meta.changes === 1, "Ligação inválida ou expirada.");
  return json({ ok: true });
}
