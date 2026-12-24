import { createRemoteJWKSet, jwtVerify } from "jose";
let keys, issuer;
export async function identity(req: Request, env) {
  const jwt = req.headers.get("Cf-Access-Jwt-Assertion");
  if (
    !jwt ||
    !env.ACCESS_AUD ||
    !/^https:\/\/[a-z\d-]+\.cloudflareaccess\.com$/.test(env.ACCESS_ISSUER)
  )
    return null;
  try {
    if (issuer !== env.ACCESS_ISSUER) {
      issuer = env.ACCESS_ISSUER;
      keys = createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs"));
    }
    const { payload } = await jwtVerify(jwt, keys, {
      issuer,
      audience: env.ACCESS_AUD,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "email", "sub"],
    });
    const email = String(payload.email).trim().toLowerCase();
    if (!email) return null;
    const user = await env.DB.prepare("SELECT * FROM users WHERE email=?")
      .bind(email)
      .first();
    if (user && !user.active) return null;
    const role =
      user?.role ||
      (String(env.ADMIN_EMAILS || "")
        .toLowerCase()
        .split(",")
        .map((x) => x.trim())
        .includes(email)
        ? "super"
        : null);
    if (!role) return null;
    const extra = user
      ? (
          await env.DB.prepare("SELECT scope FROM permissions WHERE user_id=?")
            .bind(user.id)
            .all()
        ).results.map((x) => x.scope)
      : [];
    return {
      email,
      role,
      can: (scope: string) =>
        role === "super" ||
        (scope !== "super" &&
          (role === "admin" || role === scope || extra.includes(scope))),
    };
  } catch {
    return null;
  }
}
