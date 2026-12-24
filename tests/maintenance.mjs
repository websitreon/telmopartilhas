import assert from "node:assert/strict";
import {maintenance} from "../src/maintenance.js";
const origin="https://telmopartilhas.pt";
async function check(p,method='GET',admin=false){
 const u=new URL(p,origin);
 return maintenance(new Request(u,{method}),{ASSETS:{fetch:async r=>new Response(new URL(r.url).pathname)}},u,async()=>admin,async r=>new Response(new URL(r.url).pathname));
}
for(const p of ['/','/index.html','/galeria','/portal','/api/public/home','/api/media/123','/assets/rx/8.webp','/admin/','/admin/painel/api/admin/overview','/js/site.js','/sitemap.xml','https://telmopartilhas.websitreon.workers.dev/']){
 const r=await check(p);
 assert.equal(r.status,503,p);
 assert.match(r.headers.get('cache-control'),/no-store/);
}
assert.equal((await check('/api/driver/login','POST')).status,503);
assert.equal(await (await check('/admin/painel/api/admin/cover','POST',true)).text(),'/api/admin/cover');
assert.equal((await check('/assets/mark.png')).status,200);
assert.equal((await check('/admin/painel/galeria','GET',true)).status,503);
console.log("Manutenção OK");
