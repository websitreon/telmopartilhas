import assert from "node:assert/strict";
import { maintenance } from "../src/maintenance.js";
const origin = "https://telmopartilhas.pt";
async function check(p, method = "GET", admin = false) {
  const u = new URL(p, origin);
  return maintenance(
    new Request(u, { method }),
    { ASSETS: { fetch: async (r) => new Response(new URL(r.url).pathname) } },
    u,
    async () => admin,
    async (r) => new Response(new URL(r.url).pathname),
  );
}
for (const p of [
  "/",
  "/index.html",
  "/galeria",
  "/portal",
  "/api/public/home",
  "/api/media/123",
  "/assets/rx/8.webp",
  "/js/site.js",
  "/sitemap.xml",
  "https://telmopartilhas.websitreon.workers.dev/",
]) {
  const r = await check(p);
  assert.equal(r.status, 503, p);
  assert.match(r.headers.get("cache-control"), /no-store/);
}
assert.equal((await check("/api/driver/login", "POST")).status, 503);
assert.equal(
  await (await check("/admin/painel/api/admin/cover", "POST", true)).text(),
  "/api/admin/cover",
);
assert.equal((await check("/assets/mark.png")).status, 200);
assert.equal((await check("/admin/painel/galeria", "GET", true)).status, 503);
console.log("Manutenção OK");

for (const path of [
  "/admin",
  "/admin/",
  "/admin/index.html",
  "/admin/painel",
  "https://www.telmopartilhas.pt/admin/",
]) {
  const r = await check(path);
  assert.equal(r.status, 302);
  assert.equal(r.headers.get("location"), origin + "/admin/painel/");
}
const denied = await check("/admin/painel/");
assert.equal(denied.status, 403);
const html = await denied.text();
assert.match(html, /Cloudflare Access/);
assert.doesNotMatch(html, /<form|admin.js/);
const api = await check("/admin/painel/api/admin/overview");
assert.equal(api.status, 403);
assert.equal((await api.json()).ok, false);
assert.equal(
  await (await check("/admin/painel/", "HEAD", true)).text(),
  "/admin/",
);

for (const path of ["/app","/manifest.webmanifest","/sw.js","/js/app.js","/css/app.css","/assets/app-qr.svg","/assets/app-192.png","/assets/app-512.png"]) {
  assert.equal((await check(path)).status, 200, path);
  assert.equal((await check(path,"POST")).status, 503, path);
}
