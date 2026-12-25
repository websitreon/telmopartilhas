import {assignPhoto,publishedPortfolio,library,download} from './delivery.js';
import {finals,withCalendar,withRoster,useEvent,useDriver,photos,editPhoto} from './catalog.js';
import { preview } from './preview.js';
import { maintenance } from './maintenance.js';
const encoder = new TextEncoder();
const SESSION_COOKIE = 'tp_driver';
const DRIVER_SESSION_DAYS = 30;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const PBKDF2_ITERATIONS = 210000;

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers }
});
const text = (value, max = 5000) => String(value ?? '').trim().slice(0, max);
const id = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const parseDate = value => {
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
};
const csvEmails = value => String(value || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
const escapeLike = value => String(value || '').replace(/[\\%_]/g, '\\$&');

function corsSafe(request) {
  const origin = request.headers.get('Origin');
  return !origin || origin === new URL(request.url).origin;
}
function secureCookie(request, name, value, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}
function clearCookie(request, name) {
  return secureCookie(request, name, '', 0);
}
function getCookie(request, name) {
  const item = (request.headers.get('Cookie') || '').split(';').map(s => s.trim()).find(s => s.startsWith(`${name}=`));
  return item ? item.slice(name.length + 1) : '';
}
function bytesToHex(bytes) { return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join(''); }
function hexToBytes(hex) {
  if (!/^[a-f0-9]+$/i.test(hex) || hex.length % 2) throw new Error('Hex inválido');
  return new Uint8Array(hex.match(/.{2}/g).map(x => parseInt(x, 16)));
}
async function sha256(value) { return bytesToHex(await crypto.subtle.digest('SHA-256', typeof value === 'string' ? encoder.encode(value) : value)); }
async function derivePassword(password, saltHex, iterations = PBKDF2_ITERATIONS) {
  // Legacy hashes use one PBKDF2 operation. New records use three sequential
  // Web Crypto calls to keep each below the hosted runtime's iteration cap.
  const stages = saltHex.startsWith('v2:') ? 3 : 1;
  const salt = hexToBytes(stages === 3 ? saltHex.slice(3) : saltHex);
  let material = encoder.encode(password);
  for (let i=0;i<stages;i++) {
    const key = await crypto.subtle.importKey('raw',material,'PBKDF2',false,['deriveBits']);
    material = new Uint8Array(await crypto.subtle.deriveBits({ name:'PBKDF2', salt, iterations:iterations/stages, hash:'SHA-256' },key,256));
  }
  return bytesToHex(material);
}
async function verifyDriverSession(request, env) {
  const raw = getCookie(request, SESSION_COOKIE);
  if (!raw || !env.DB) return null;
  const digest = await sha256(raw);
  const row = await env.DB.prepare(`SELECT s.driver_id, d.name, d.email, d.car_number, d.category, d.team
    FROM driver_sessions s JOIN drivers d ON d.id=s.driver_id
    WHERE s.token_hash=? AND s.expires_at>? AND d.active=1 LIMIT 1`).bind(digest, now()).first();
  return row || null;
}
async function requireAdmin(request, env) {
  // A workers.dev preview host is directly reachable and does not, by itself,
  // prove that Cloudflare Access authenticated the request. Keep admin APIs
  // closed there; enable them only behind the protected custom domain.
  const hostname = new URL(request.url).hostname.toLowerCase();
  if (hostname.endsWith('.workers.dev')) return null;
  const email = String(request.headers.get('Cf-Access-Authenticated-User-Email') || '').trim().toLowerCase();
  const allow = csvEmails(env.ADMIN_EMAILS);
  return email && allow.includes(email) ? email : null;
}
function requireSameOrigin(request) {
  return corsSafe(request);
}
async function requireTimingToken(request, env) {
  const expected = String(env.TIMING_INGEST_TOKEN || '');
  const provided = String(request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!expected || !provided || expected.length !== provided.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  return diff === 0;
}
async function audit(env, actor, action, entity, entityId = '', details = '') {
  await env.DB.prepare(`INSERT INTO audit_log(id,actor_email,action,entity,entity_id,details,created_at)
    VALUES(?,?,?,?,?,?,?)`).bind(id(), actor, action, entity, entityId || null, text(details, 1000), now()).run();
}
function safeError(error) {
  const message = String(error?.message || error || 'Erro desconhecido');
  return message.length > 260 ? `${message.slice(0, 257)}...` : message;
}
async function bodyJson(request) {
  const type = request.headers.get('content-type') || '';
  if (!type.includes('application/json')) throw new Error('Pedido tem de ser JSON.');
  return await request.json();
}

async function getStandings(env, sessionId) {
  const session = await env.DB.prepare(`SELECT rs.id,rs.event_id,rs.name,rs.session_type,rs.classification_mode,rs.status,rs.started_at,rs.finished_at,e.name AS event_name
    FROM race_sessions rs JOIN events e ON e.id=rs.event_id WHERE rs.id=? AND e.published=1 AND rs.status IN ('live','finished')`).bind(sessionId).first();
  if (!session) return null;
  const { results = [] } = await env.DB.prepare(`SELECT ee.id AS entry_id, ee.car_number, ee.category,
      d.id AS driver_id, d.name AS driver_name, d.team,
      COUNT(CASE WHEN l.valid=1 THEN 1 END) AS lap_count,
      COALESCE(SUM(CASE WHEN l.valid=1 THEN l.lap_time_ms ELSE 0 END),0) AS total_time_ms,
      MIN(CASE WHEN l.valid=1 THEN l.lap_time_ms END) AS best_lap_ms,
      (SELECT last.lap_time_ms FROM laps last WHERE last.entry_id=ee.id AND last.session_id=? AND last.valid=1 ORDER BY last.lap_number DESC LIMIT 1) AS last_ms,
      MAX(l.passed_at) AS last_pass_at
    FROM event_entries ee
    JOIN drivers d ON d.id=ee.driver_id
    LEFT JOIN laps l ON l.entry_id=ee.id AND l.session_id=?
    WHERE ee.event_id=? AND ee.status='confirmed'
    GROUP BY ee.id, ee.car_number, ee.category, d.id, d.name, d.team`).bind(sessionId, sessionId, session.event_id).all();
  const rows = results.map(row => ({
    ...row,
    lap_count: Number(row.lap_count || 0),
    total_time_ms: Number(row.total_time_ms || 0),
    best_lap_ms: row.best_lap_ms == null ? null : Number(row.best_lap_ms),
    position: 0
  }));
  if (session.classification_mode === 'best_lap') {
    rows.sort((a, b) => (a.best_lap_ms ?? Number.MAX_SAFE_INTEGER) - (b.best_lap_ms ?? Number.MAX_SAFE_INTEGER) || a.car_number.localeCompare(b.car_number, 'pt'));
  } else {
    rows.sort((a, b) => b.lap_count - a.lap_count || a.total_time_ms - b.total_time_ms || a.car_number.localeCompare(b.car_number, 'pt'));
  }
  rows.forEach((row, index) => { row.position = index + 1; });
  return { session, standings: rows };
}
async function getLiveSnapshot(env) {
  const active = await env.DB.prepare(`SELECT rs.id, rs.event_id, rs.name, rs.session_type, rs.classification_mode, rs.status,
      e.name AS event_name, e.venue
    FROM race_sessions rs JOIN events e ON e.id=rs.event_id
    WHERE rs.status='live' AND e.published=1 ORDER BY rs.started_at DESC LIMIT 1`).first();
  if (!active) return { live: false, session: null, standings: [] };
  const data = await getStandings(env, active.id);
  return { live: true, session: active, standings: data?.standings || [] };
}
async function mediaResponse(request, env, mediaId) {
  const row = await env.DB.prepare(`SELECT object_key, content_type, size_bytes, is_public, driver_id
    FROM media WHERE id=? LIMIT 1`).bind(mediaId).first();
  const owner = row && !row.is_public && row.driver_id && (await verifyDriverSession(request, env))?.driver_id === row.driver_id;
  if (!row || (!row.is_public && !owner && !(await requireAdmin(request, env)))) {
    return new Response('Não encontrado', { status: 404 });
  }
  const object = await env.MEDIA.get(row.object_key, { range: request.headers, onlyIf: request.headers });
  if (!object) return new Response('Não encontrado', { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('content-type', row.content_type);
  headers.set('etag', object.httpEtag);
  headers.set('x-content-type-options', 'nosniff');
  headers.set('cache-control', row.is_public ? 'public, max-age=86400' : 'private, no-store');
  headers.set('accept-ranges', 'bytes');
  if (object.range?.offset !== undefined && object.range?.length !== undefined && object.size !== undefined) {
    headers.set('content-range', `bytes ${object.range.offset}-${object.range.offset + object.range.length - 1}/${object.size}`);
    headers.set('content-length', String(object.range.length));
    return new Response(object.body, { status: 206, headers });
  }
  return new Response(object.body, { headers });
}

// The first explicit publication creates the single-row settings table.
async function readCover(env){
  const exists=await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='tp_home_cover'").first();
  if(!exists)return null;
  const row=await env.DB.prepare("SELECT content FROM tp_home_cover WHERE id=1").first();
  return row ? JSON.parse(row.content) : null;
}
async function publicApi(request, env, url) {
  const path = url.pathname;
  if (path === '/api/public/home' && request.method === 'GET') {
    const [events, gallery, live] = await Promise.all([
      env.DB.prepare(`SELECT id,name,championship,venue,circuit,start_date,end_date,status FROM events
        WHERE published=1 AND (id NOT LIKE 'fpak-%' OR status='live') ORDER BY CASE status WHEN 'live' THEN 0 WHEN 'upcoming' THEN 1 ELSE 2 END, start_date DESC LIMIT 6`).all(),
      env.DB.prepare(`SELECT id,title,caption,event_id,created_at FROM media WHERE is_public=1 AND content_type LIKE 'image/%' ORDER BY created_at DESC LIMIT 8`).all(),
      getLiveSnapshot(env)
    ]);
    return json({ ok: true, events: events.results || [], gallery: gallery.results || [], live, cover: await readCover(env).catch(()=>null) });
  }
  if (path === '/api/public/drivers' && request.method === 'GET') {
    const rows = await env.DB.prepare(`SELECT id,name,car_number,category,team FROM drivers WHERE active=1 AND password_hash<>'' ORDER BY CAST(car_number AS INTEGER),name LIMIT 200`).all();
    return json({ ok: true, drivers: rows.results || [] });
  }
  if (path === '/api/public/sessions' && request.method === 'GET') {
    const rows = await env.DB.prepare(`SELECT rs.id,rs.name,rs.session_type,rs.status,rs.finished_at,e.name AS event_name,e.start_date
      FROM race_sessions rs JOIN events e ON e.id=rs.event_id WHERE e.published=1 AND rs.status IN ('finished','live')
      ORDER BY COALESCE(rs.finished_at,rs.started_at,rs.scheduled_at) DESC LIMIT 50`).all();
    return json({ ok: true, sessions: rows.results || [] });
  }
  if (path === '/api/public/events' && request.method === 'GET') {
    const { results = [] } = await env.DB.prepare(`SELECT e.id,e.name,e.championship,e.venue,e.circuit,e.region,e.country,e.start_date,e.end_date,e.status,e.description,
      (SELECT COUNT(*) FROM event_entries en WHERE en.event_id=e.id AND en.status='confirmed') AS drivers_count
      FROM events e WHERE e.published=1 ORDER BY e.start_date DESC LIMIT 50`).all();
    return json({ ok: true, events: results });
  }
  if (path === '/api/public/live' && request.method === 'GET') return json({ ok: true, ...(await getLiveSnapshot(env)) });
  const standingsMatch = path.match(/^\/api\/public\/sessions\/([a-f0-9-]+)\/standings$/i);
  if (standingsMatch && request.method === 'GET') {
    const data = await getStandings(env, standingsMatch[1]);
    return data ? json({ ok: true, ...data }) : json({ ok: false, error: 'Sessão não encontrada.' }, 404);
  }
  if (path === '/api/public/gallery' && request.method === 'GET') {
    const eventId = text(url.searchParams.get('event'), 80);
    const query = `SELECT m.id,m.title,m.caption,m.event_id,m.created_at,e.name AS event_name
      FROM media m LEFT JOIN events e ON e.id=m.event_id WHERE m.is_public=1 AND m.content_type LIKE 'image/%'
      ${eventId ? 'AND m.event_id=?' : ''} ORDER BY m.created_at DESC LIMIT 100`;
    const data = eventId ? await env.DB.prepare(query).bind(eventId).all() : await env.DB.prepare(query).all();
    return json({ ok: true, portfolio:await photos(env.DB), images: (data.results || []).map(x => ({ ...x, url: `/api/media/${x.id}` })) });
  }
  const mediaMatch = path.match(/^\/api\/media\/([a-f0-9-]+)$/i);
  if (mediaMatch && request.method === 'GET') return await mediaResponse(request, env, mediaMatch[1]);
  return null;
}

async function driverApi(request, env, url) {
  const path = url.pathname;
  if (path === '/api/driver/login' && request.method === 'POST') {
    if (!requireSameOrigin(request)) return json({ ok: false, error: 'Origem inválida.' }, 403);
    const body = await bodyJson(request);
    const email = text(body.email, 180).toLowerCase();
    const password = String(body.password || '');
    if (!email || password.length < 8) return json({ ok: false, error: 'Email ou palavra-passe inválidos.' }, 400);
    const driver = await env.DB.prepare(`SELECT id,name,email,password_hash,password_salt,password_iterations,active
      FROM drivers WHERE email=? COLLATE NOCASE LIMIT 1`).bind(email).first();
    if (!driver || !driver.active || !driver.password_hash) return json({ ok: false, error: 'Credenciais inválidas.' }, 401);
    const hash = await derivePassword(password, driver.password_salt, Number(driver.password_iterations || PBKDF2_ITERATIONS));
    if (hash !== driver.password_hash) return json({ ok: false, error: 'Credenciais inválidas.' }, 401);
    const token = `${id().replaceAll('-', '')}${id().replaceAll('-', '')}`;
    const expires = new Date(Date.now() + DRIVER_SESSION_DAYS * 86400000).toISOString();
    await env.DB.prepare(`INSERT INTO driver_sessions(id,driver_id,token_hash,expires_at,created_at) VALUES(?,?,?,?,?)`)
      .bind(id(), driver.id, await sha256(token), expires, now()).run();
    return json({ ok: true, driver: { id: driver.id, name: driver.name, email: driver.email } }, 200,
      { 'set-cookie': secureCookie(request, SESSION_COOKIE, token, DRIVER_SESSION_DAYS * 86400) });
  }
  if (path === '/api/driver/logout' && request.method === 'POST') {
    if (!requireSameOrigin(request)) return json({ ok: false }, 403);
    const token = getCookie(request, SESSION_COOKIE);
    if (token) await env.DB.prepare('DELETE FROM driver_sessions WHERE token_hash=?').bind(await sha256(token)).run();
    return json({ ok: true }, 200, { 'set-cookie': clearCookie(request, SESSION_COOKIE) });
  }
  if (path.startsWith('/api/driver/')) {
    const driver = await verifyDriverSession(request, env);
    if (!driver) return json({ ok: false, error: 'Inicia sessão para continuar.' }, 401);
    const requested=path.match(/^\/api\/driver\/download\/(rx[0-9]|[a-f0-9-]{36})$/);
    if(requested && request.method==='GET')return download(request,env,driver.driver_id,requested[1]);
    if(path==='/api/driver/photos' && request.method==='GET'){
      const offset=Number(url.searchParams.get('offset'));
      if(!Number.isSafeInteger(offset)||offset<0)return json({ok:false,error:'Página inválida.'},400);
      return json({ok:true,...await library(env.DB,driver.driver_id,offset)});
    }
    if (path === '/api/driver/me' && request.method === 'GET') return json({ ok: true, driver });
    if (path === '/api/driver/summary' && request.method === 'GET') {
      const entries = await env.DB.prepare(`SELECT ee.id,ee.car_number,ee.category,e.id AS event_id,e.name AS event_name,e.start_date
        FROM event_entries ee JOIN events e ON e.id=ee.event_id WHERE ee.driver_id=? ORDER BY e.start_date DESC LIMIT 30`).bind(driver.driver_id).all();
      const laps = await env.DB.prepare(`SELECT l.id,l.session_id,l.lap_number,l.lap_time_ms,l.passed_at,l.source,rs.name AS session_name,e.name AS event_name
        FROM laps l JOIN event_entries ee ON ee.id=l.entry_id JOIN race_sessions rs ON rs.id=l.session_id JOIN events e ON e.id=rs.event_id
        WHERE ee.driver_id=? AND l.valid=1 ORDER BY l.passed_at DESC LIMIT 100`).bind(driver.driver_id).all();
      return json({ok:true,entries:entries.results||[],laps:laps.results||[],...await library(env.DB,driver.driver_id)});
    }
    if (path === '/api/driver/password' && request.method === 'POST') {
      if (!requireSameOrigin(request)) return json({ ok: false }, 403);
      const body = await bodyJson(request), current = String(body.current_password || ''), next = String(body.new_password || '');
      const record = await env.DB.prepare('SELECT password_hash,password_salt,password_iterations FROM drivers WHERE id=?').bind(driver.driver_id).first();
      if (!record || await derivePassword(current, record.password_salt, Number(record.password_iterations)) !== record.password_hash) return json({ ok: false, error: 'Palavra-passe atual incorreta.' }, 400);
      if (next.length < 10) return json({ ok: false, error: 'A nova palavra-passe tem de ter pelo menos 10 caracteres.' }, 400);
      const salt = 'v2:'+bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await derivePassword(next, salt);
      await env.DB.prepare('UPDATE drivers SET password_hash=?,password_salt=?,password_iterations=?,updated_at=? WHERE id=?')
        .bind(hash, salt, PBKDF2_ITERATIONS, now(), driver.driver_id).run();
      await env.DB.prepare('DELETE FROM driver_sessions WHERE driver_id=?').bind(driver.driver_id).run();
      return json({ ok: true }, 200, { 'set-cookie': clearCookie(request, SESSION_COOKIE) });
    }
  }
  return null;
}

async function adminApi(request, env, url) {
  const path = url.pathname;
  if (!path.startsWith('/api/admin/')) return null;
  const actor = await requireAdmin(request, env);
  if (!actor) return json({ ok: false, error: 'Acesso administrativo não autorizado. Confirma o Cloudflare Access.' }, 403);
  if (!requireSameOrigin(request)) return json({ ok: false, error: 'Origem inválida.' }, 403);

  if(path==='/api/admin/delivery' && request.method==='POST'){
    if(request.headers.get('Origin')!==url.origin || !request.headers.get('Content-Type')?.startsWith('application/json'))return json({ok:false,error:'Pedido inválido.'},403);
    const input=await bodyJson(request);
    if(typeof input.driver_id!=='string'||typeof input.id!=='string'||!await assignPhoto(env.DB,input.id,input.driver_id))
      return json({ok:false,error:'Confirma a fotografia e o piloto.'},400);
    await audit(env,actor,'delivery','media',input.id,input.driver_id);
    return json({ok:true});
  }
  if(path==='/api/admin/archive' && request.method==='GET') return json({ok:true,finals});
  if(path==='/api/admin/portfolio' && request.method==='POST'){
    const b=await bodyJson(request);
    if(!await editPhoto(env.DB,b.id,text(b.title,180),text(b.caption,500)))return json({ok:false,error:'Confirma a fotografia e o título.'},400);
    await audit(env,actor,'edit','portfolio',b.id);
    return json({ok:true});
  }
  if(path==='/api/admin/cover' && request.method==='POST'){
    if(request.headers.get('Origin')!==url.origin || !request.headers.get('Content-Type')?.startsWith('application/json'))return json({ok:false,error:'Pedido inválido.'},403);
    const input=await bodyJson(request);
    const first=text(input.first,13),second=text(input.second,13),intro=text(input.intro,111);
    const images=[input.image0,input.image1,input.image2];
    if(!first||!second||!intro||first.length>12||second.length>12||intro.length>110||new Set(images).size!==3)
      return json({ok:false,error:'Revê o texto e escolhe três fotografias diferentes.'},400);
    const captions=[];
    for(const id of images){
      if(typeof id==='string' && /^rx[0-9]$/.test(id)){captions.push('');continue}
      const item=typeof id==='string' && /^[a-f0-9-]{36}$/.test(id) && await env.DB.prepare('SELECT title FROM media WHERE id=? AND is_public=1').bind(id).first();
      if(!item)return json({ok:false,error:'Escolhe apenas fotografias públicas.'},400);
      captions.push(item.title||'Telmo Partilhas')
    }
    const content=JSON.stringify({first,second,intro,images,captions});
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS tp_home_cover (id INTEGER PRIMARY KEY CHECK(id=1), content TEXT NOT NULL)').run();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO tp_home_cover(id,content) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET content=excluded.content').bind(content),
      env.DB.prepare("INSERT INTO audit_log(id,actor_email,action,entity,details,created_at) VALUES(?,?,'publish','cover',?,?)").bind(id(),actor,content,now())
    ]);
    return json({ok:true});
  }
  if (path === '/api/admin/overview' && request.method === 'GET') {
    const [drivers, events, sessions, media, laps] = await Promise.all([
      env.DB.prepare('SELECT COUNT(*) c FROM drivers WHERE active=1').first(),
      env.DB.prepare('SELECT COUNT(*) c FROM events').first(),
      env.DB.prepare("SELECT COUNT(*) c FROM race_sessions WHERE status='live'").first(),
      env.DB.prepare('SELECT COUNT(*) c FROM media').first(),
      env.DB.prepare('SELECT COUNT(*) c FROM laps').first()
    ]);
    return json({ ok: true, metrics: { drivers: drivers.c, events: events.c, live_sessions: sessions.c, media: media.c, laps: laps.c } });
  }
  if (path === '/api/admin/drivers' && request.method === 'GET') {
    const rows = await env.DB.prepare(`SELECT id,name,CASE WHEN password_hash='' THEN '' ELSE email END AS email,password_hash='' AS profile,phone,car_number,category,team,active,created_at FROM drivers ORDER BY name`).all();
    return json({ ok: true, drivers: withRoster(rows.results || []) });
  }
  if (path === '/api/admin/drivers' && request.method === 'POST') {
    const b = await bodyJson(request), name = text(b.name, 140), email = text(b.email, 180).toLowerCase(), password = String(b.password || '');
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10) return json({ ok: false, error: 'Nome, email válido e palavra-passe inicial (mín. 10 caracteres) são obrigatórios.' }, 400);
    const salt = 'v2:'+bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
    let hash;
    try { hash=await derivePassword(password,salt); }
    catch {return json({ok:false,error:'O servidor não conseguiu proteger a palavra-passe. Referência P01.'},503)}
    const profile=text(b.profile_id,80);
    const driverId=profile || id();
    try {
      const fields=[name,email,text(b.phone,40),text(b.car_number,12),text(b.category,80)||'Super Nacional',text(b.team,120),hash,salt,PBKDF2_ITERATIONS];
      if(profile) {
        if(!profile.startsWith('rx26-'))return json({ok:false,error:'Perfil inválido.'},400);
        await useDriver(env.DB,profile);
      }
      const save=profile ? env.DB.prepare("UPDATE drivers SET name=?,email=?,phone=?,car_number=?,category=?,team=?,password_hash=?,password_salt=?,password_iterations=?,updated_at=? WHERE id=? AND password_hash='' AND active=1").bind(...fields,now(),profile)
        : env.DB.prepare('INSERT INTO drivers(id,name,email,phone,car_number,category,team,password_hash,password_salt,password_iterations,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,1,?,?)').bind(driverId,...fields,now(),now());
      const log=env.DB.prepare("INSERT INTO audit_log(id,actor_email,action,entity,entity_id,details,created_at) SELECT ?,?,'create','driver',?,'',? WHERE changes()>0").bind(id(),actor,driverId,now());
      const [saved]=await env.DB.batch([save,log]);
      if(!saved.meta.changes)return json({ok:false,error:'Perfil indisponível ou já associado a uma conta.'},409);
      return json({ok:true,driver:{id:driverId,name,email}},201);
    } catch (error) {
      if(/unique/i.test(String(error)))return json({ok:false,error:'Já existe uma conta com este email.'},409);
      console.error('driver.save', /no such (table|column)/i.test(String(error))?'schema':'write');
      return json({ok:false,error:'Não foi possível guardar a conta na D1. Referência P02.'},503);
    }
  }
  if (path === '/api/admin/events' && request.method === 'GET') {
    const rows = await env.DB.prepare(`SELECT e.*,(SELECT COUNT(*) FROM event_entries en WHERE en.event_id=e.id) AS entries_count FROM events e ORDER BY start_date DESC`).all();
    return json({ ok: true, events: withCalendar(rows.results || []) });
  }
  if (path === '/api/admin/events' && request.method === 'POST') {
    const b = await bodyJson(request), name = text(b.name, 180), start = parseDate(b.start_date);
    if (!name || !start) return json({ ok: false, error: 'Nome e data de início válidos são obrigatórios.' }, 400);
    const eventId = id();
    await env.DB.prepare(`INSERT INTO events(id,name,championship,venue,circuit,region,country,start_date,end_date,status,description,published,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(eventId, name, text(b.championship, 180) || 'Campeonato Nacional de Rallycross', text(b.venue, 180), text(b.circuit, 180), text(b.region, 100), text(b.country, 80) || 'Portugal', start, parseDate(b.end_date) || '', 'upcoming', text(b.description, 2000), b.published === false ? 0 : 1, now(), now()).run();
    await audit(env, actor, 'create', 'event', eventId, name);
    return json({ ok: true, event_id: eventId }, 201);
  }
  if (path === '/api/admin/entries' && request.method === 'POST') {
    const b = await bodyJson(request), eventId = text(b.event_id, 80), driverId = text(b.driver_id, 80);
    await useDriver(env.DB,driverId);
    const driver = await env.DB.prepare('SELECT id,car_number,category FROM drivers WHERE id=? AND active=1').bind(driverId).first();
    await useEvent(env.DB,eventId);
    const event = await env.DB.prepare('SELECT id FROM events WHERE id=?').bind(eventId).first();
    if (!driver || !event) return json({ ok: false, error: 'Prova ou piloto não encontrado.' }, 404);
    const entryId = id();
    try {
      await env.DB.prepare(`INSERT INTO event_entries(id,event_id,driver_id,car_number,category,transponder_code,status,created_at)
        VALUES(?,?,?,?,?,?,'confirmed',?)`).bind(entryId, eventId, driverId, text(b.car_number, 12) || driver.car_number, text(b.category, 80) || driver.category, text(b.transponder_code, 100) || 'manual:'+entryId, now()).run();
      await audit(env, actor, 'create', 'entry', entryId, eventId);
      return json({ ok: true, entry_id: entryId }, 201);
    } catch (error) { return json({ ok: false, error: /unique/i.test(String(error)) ? 'Este piloto ou transponder já está inscrito nesta prova.' : safeError(error) }, 400); }
  }
  if (path === '/api/admin/sessions' && request.method === 'GET') {
    const rows = await env.DB.prepare(`SELECT rs.*,e.name AS event_name FROM race_sessions rs JOIN events e ON e.id=rs.event_id ORDER BY rs.created_at DESC`).all();
    return json({ ok: true, sessions: rows.results || [] });
  }
  if (path === '/api/admin/sessions' && request.method === 'POST') {
    const b = await bodyJson(request), eventId = text(b.event_id, 80), name = text(b.name, 140);
    await useEvent(env.DB,eventId);
    const event = await env.DB.prepare('SELECT id FROM events WHERE id=?').bind(eventId).first();
    if (!event || !name) return json({ ok: false, error: 'Seleciona a prova e indica o nome da sessão.' }, 400);
    const sessionId = id(), sessionType = ['practice','qualifying','heat','semi_final','final','race'].includes(b.session_type) ? b.session_type : 'race';
    const mode = b.classification_mode === 'best_lap' ? 'best_lap' : 'laps_time';
    await env.DB.prepare(`INSERT INTO race_sessions(id,event_id,name,session_type,classification_mode,status,scheduled_at,minimum_lap_ms,created_at,updated_at)
      VALUES(?,?,?,?,?,'scheduled',?,?,?,?)`).bind(sessionId, eventId, name, sessionType, mode, parseDate(b.scheduled_at) || '', Math.max(8000, Number(b.minimum_lap_ms) || Number(env.TIMING_MIN_LAP_MS) || 8000), now(), now()).run();
    await audit(env, actor, 'create', 'session', sessionId, name);
    return json({ ok: true, session_id: sessionId }, 201);
  }
  const sessionAction = path.match(/^\/api\/admin\/sessions\/([a-f0-9-]+)\/(start|finish|cancel)$/i);
  if (sessionAction && request.method === 'POST') {
    const [, sessionId, action] = sessionAction;
    const status = action === 'start' ? 'live' : action === 'finish' ? 'finished' : 'cancelled';
    if (action === 'start') {
      const active = await env.DB.prepare("SELECT id FROM race_sessions WHERE status='live' AND id<>? LIMIT 1").bind(sessionId).first();
      if (active) return json({ ok: false, error: 'Já existe outra sessão em direto. Termina-a antes de iniciar esta.' }, 409);
    }
    const row = await env.DB.prepare('SELECT id,event_id FROM race_sessions WHERE id=?').bind(sessionId).first();
    if (!row) return json({ ok: false, error: 'Sessão não encontrada.' }, 404);
    await env.DB.prepare('UPDATE race_sessions SET status=?,started_at=CASE WHEN ?=\'live\' THEN COALESCE(started_at,?) ELSE started_at END,finished_at=CASE WHEN ?=\'finished\' THEN ? ELSE finished_at END,updated_at=? WHERE id=?')
      .bind(status, status, now(), status, now(), now(), sessionId).run();
    await env.DB.prepare('UPDATE events SET status=? WHERE id=?').bind(action === 'start' ? 'live' : action === 'finish' ? 'completed' : 'upcoming', row.event_id).run();
    await audit(env, actor, action, 'session', sessionId);
    return json({ ok: true, status });
  }
  if (path === '/api/admin/timing/manual-lap' && request.method === 'POST') {
    const b = await bodyJson(request), sessionId = text(b.session_id, 80), entryId = text(b.entry_id, 80), lapMs = Number(b.lap_time_ms);
    if (!sessionId || !entryId || !Number.isInteger(lapMs) || lapMs < 1000 || lapMs > 3600000) return json({ ok: false, error: 'Sessão, piloto e tempo entre 1 segundo e 1 hora são obrigatórios.' }, 400);
    const session = await env.DB.prepare("SELECT id,event_id FROM race_sessions WHERE id=? AND status='live'").bind(sessionId).first();
    const entry = await env.DB.prepare("SELECT id FROM event_entries WHERE id=? AND event_id=? AND status='confirmed'").bind(entryId,session?.event_id||'').first();
    if (!session || !entry) return json({ ok: false, error: 'Sessão não está em direto ou inscrição não existe.' }, 400);
    const state = await env.DB.prepare('SELECT lap_number FROM timing_state WHERE session_id=? AND entry_id=?').bind(sessionId, entryId).first();
    const lapNumber = Number(state?.lap_number || 0) + 1;
    const passedAt = parseDate(b.passed_at) || now();
    await env.DB.prepare(`INSERT INTO laps(id,session_id,entry_id,lap_number,lap_time_ms,passed_at,source,valid,note,created_at)
      VALUES(?,?,?,?,?,?,'manual',1,?,?)`).bind(id(), sessionId, entryId, lapNumber, lapMs, passedAt, text(b.note, 180), now()).run();
    await env.DB.prepare(`INSERT INTO timing_state(session_id,entry_id,last_pass_at,lap_number,updated_at) VALUES(?,?,?,?,?)
      ON CONFLICT(session_id,entry_id) DO UPDATE SET last_pass_at=excluded.last_pass_at,lap_number=excluded.lap_number,updated_at=excluded.updated_at`)
      .bind(sessionId, entryId, passedAt, lapNumber, now()).run();
    await audit(env, actor, 'manual-lap', 'lap', sessionId, `${entryId}:${lapNumber}:${lapMs}`);
    return json({ ok: true, lap_number: lapNumber });
  }
  if (path === '/api/admin/entries' && request.method === 'GET') {
    const eventId = text(url.searchParams.get('event'), 80);
    if (!eventId) return json({ ok: false, error: 'Indica o ID da prova.' }, 400);
    const rows = await env.DB.prepare(`SELECT ee.id,ee.event_id,ee.driver_id,ee.car_number,ee.category,ee.transponder_code,ee.status,d.name AS driver_name
      FROM event_entries ee JOIN drivers d ON d.id=ee.driver_id WHERE ee.event_id=? ORDER BY CAST(ee.car_number AS INTEGER),d.name`).bind(eventId).all();
    return json({ ok: true, entries: rows.results || [] });
  }
  if (path === '/api/admin/media' && request.method === 'POST') {
    const form = await request.formData(), file = form.get('file');
    if (!file || typeof file.stream !== 'function') return json({ ok: false, error: 'Escolhe uma fotografia.' }, 400);
    const mime = String(file.type || '').toLowerCase();
    if (!['image/jpeg','image/png','image/webp'].includes(mime) || file.size > MAX_UPLOAD_BYTES) return json({ ok: false, error: 'Aceita JPG, PNG ou WEBP até 15 MB.' }, 415);
    // Privacy is opt-in: an absent/unchecked checkbox means private.
    const isPublic = ['on', 'true', '1'].includes(String(form.get('is_public') || '').toLowerCase());
    await useEvent(env.DB,text(form.get('event_id'),80)); await useDriver(env.DB,text(form.get('driver_id'),80));
    for (const [field,table] of [['driver_id','drivers'],['event_id','events']]) {
      const ref=text(form.get(field),80);
      if(ref && !await env.DB.prepare('SELECT id FROM '+table+' WHERE id=?').bind(ref).first()) return json({ok:false,error:'Associação inválida.'},400);
    }
    const mediaId = id(), ext = mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1];
    const key = `gallery/${new Date().toISOString().slice(0,10)}/${mediaId}.${ext}`;
    await env.MEDIA.put(key, file.stream(), { httpMetadata: { contentType: mime, cacheControl: isPublic?'public, max-age=86400':'private, no-store' } });
    try { await env.DB.prepare(`INSERT INTO media(id,object_key,filename,content_type,size_bytes,title,caption,event_id,driver_id,is_public,created_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?)`).bind(mediaId, key, text(file.name, 240), mime, file.size, text(form.get('title'), 180), text(form.get('caption'), 500), text(form.get('event_id'), 80) || null, text(form.get('driver_id'), 80) || null, isPublic ? 1 : 0, now()).run(); } catch(error) { await env.MEDIA.delete(key); throw error; }
    await audit(env, actor, 'upload', 'media', mediaId, file.name);
    return json({ ok: true, media: { id: mediaId, url: `/api/media/${mediaId}`, title: text(form.get('title'), 180), is_public: isPublic } }, 201);
  }
  if (path === '/api/admin/media' && request.method === 'GET') {
    const rows = await env.DB.prepare(`SELECT m.id,m.driver_id,m.filename,m.content_type,m.size_bytes,m.title,m.caption,m.is_public,m.created_at,e.name AS event_name
      FROM media m LEFT JOIN events e ON e.id=m.event_id ORDER BY m.created_at DESC LIMIT 100`).all();
    return json({ ok: true, media: [...(rows.results || []).map(x => ({ ...x, url: `/api/media/${x.id}` })),...await publishedPortfolio(env.DB)] });
  }
  return json({ ok: false, error: 'Endpoint administrativo não encontrado.' }, 404);
}

async function timingApi(request, env) {
  if (new URL(request.url).pathname !== '/api/timing/pass' || request.method !== 'POST') return null;
  if (!(await requireTimingToken(request, env))) return json({ ok: false, error: 'Token de cronometragem inválido.' }, 401);
  let body;
  try { body = await bodyJson(request); } catch (error) { return json({ ok: false, error: safeError(error) }, 400); }
  const transponder = text(body.transponder_code, 100);
  const passedAt = parseDate(body.passed_at) || now();
  const sourceId = text(body.pass_id, 140) || `${transponder}:${passedAt}`;
  if (!transponder || /^manual:/i.test(transponder)) return json({ ok: false, error: 'transponder_code é obrigatório.' }, 400);
  const duplicate = await env.DB.prepare('SELECT id FROM timing_ingest_log WHERE source_id=?').bind(sourceId).first();
  if (duplicate) return json({ ok: true, duplicate: true });
  const requestedSession = text(body.session_id, 80);
  let link;
  if (requestedSession) {
    link = await env.DB.prepare(`SELECT ee.id AS entry_id,rs.id AS session_id,rs.minimum_lap_ms
      FROM event_entries ee JOIN race_sessions rs ON rs.event_id=ee.event_id
      WHERE ee.transponder_code=? COLLATE NOCASE AND rs.id=? AND rs.status='live' AND ee.status='confirmed' LIMIT 1`).bind(transponder, requestedSession).first();
  } else {
    link = await env.DB.prepare(`SELECT ee.id AS entry_id,rs.id AS session_id,rs.minimum_lap_ms
      FROM event_entries ee JOIN race_sessions rs ON rs.event_id=ee.event_id
      WHERE ee.transponder_code=? COLLATE NOCASE AND rs.status='live' AND ee.status='confirmed' ORDER BY rs.started_at DESC LIMIT 1`).bind(transponder).first();
  }
  if (!link) {
    await env.DB.prepare(`INSERT OR IGNORE INTO timing_ingest_log(id,source_id,session_id,transponder_code,received_at,result)
      VALUES(?,?,?,?,?,'unmatched')`).bind(id(), sourceId, requestedSession || '', transponder, now()).run();
    return json({ ok: false, error: 'Transponder não associado a uma inscrição numa sessão ativa.' }, 404);
  }
  const state = await env.DB.prepare('SELECT last_pass_at,lap_number FROM timing_state WHERE session_id=? AND entry_id=?').bind(link.session_id, link.entry_id).first();
  let lap = null;
  if (!state) {
    await env.DB.prepare(`INSERT INTO timing_state(session_id,entry_id,last_pass_at,lap_number,updated_at) VALUES(?,?,?,0,?)`)
      .bind(link.session_id, link.entry_id, passedAt, now()).run();
  } else {
    const delta = Date.parse(passedAt) - Date.parse(state.last_pass_at);
    const min = Math.max(8000, Number(link.minimum_lap_ms || env.TIMING_MIN_LAP_MS || 8000));
    if (Number.isFinite(delta) && delta >= min && delta <= 3600000) {
      const lapNumber = Number(state.lap_number || 0) + 1;
      const lapId = id();
      await env.DB.prepare(`INSERT INTO laps(id,session_id,entry_id,lap_number,lap_time_ms,passed_at,source,valid,created_at)
        VALUES(?,?,?,?,?,?,'transponder',1,?)`).bind(lapId, link.session_id, link.entry_id, lapNumber, delta, passedAt, now()).run();
      lap = { id: lapId, lap_number: lapNumber, lap_time_ms: delta };
      await env.DB.prepare(`UPDATE timing_state SET last_pass_at=?,lap_number=?,updated_at=? WHERE session_id=? AND entry_id=?`)
        .bind(passedAt, lapNumber, now(), link.session_id, link.entry_id).run();
    } else if (Number.isFinite(delta) && delta > 3600000) {
      await env.DB.prepare(`UPDATE timing_state SET last_pass_at=?,updated_at=? WHERE session_id=? AND entry_id=?`)
        .bind(passedAt, now(), link.session_id, link.entry_id).run();
    }
  }
  await env.DB.prepare(`INSERT INTO timing_ingest_log(id,source_id,session_id,transponder_code,received_at,result)
    VALUES(?,?,?,?,?,'accepted')`).bind(id(), sourceId, link.session_id, transponder, now()).run();
  return json({ ok: true, session_id: link.session_id, lap });
}

async function route(request, env) {
  const url = new URL(request.url), path = url.pathname;
  if (path === '/api/health' && request.method === 'GET') {
    let db = false, media = false;
    try { await env.DB.prepare('SELECT COUNT(*) AS n FROM drivers').first(); db = true; } catch {}
    try { media = !!env.MEDIA; } catch {}
    return json({ ok: db && media, database: db, media_storage: media });
  }
  if (!path.startsWith('/api/')) return null;
  if (!env.DB) return json({ ok: false, error: 'A base de dados D1 nova ainda não está ligada.' }, 503);
  const timing = await timingApi(request, env); if (timing) return timing;
  const admin = await adminApi(request, env, url); if (admin) return admin;
  const driver = await driverApi(request, env, url); if (driver) return driver;
  const publicResult = await publicApi(request, env, url); if (publicResult) return publicResult;
  return json({ ok: false, error: 'Endpoint não encontrado.' }, 404);
}

function withSecurity(response) {
  const headers = new Headers(response.headers);
  headers.set('x-content-type-options', 'nosniff');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  headers.set('x-frame-options', 'DENY');
  headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      if(env.MAINTENANCE==='on'){
        const privateSite=await preview(request,env,url,route);
        if(privateSite)return withSecurity(privateSite);
        return withSecurity(await maintenance(request,env,url,requireAdmin,route));
      }
      if (url.pathname === '/admin/painel/' && request.method === 'GET') return Response.redirect('https://telmopartilhas.pt/admin/',302);
      if (url.hostname.endsWith('.workers.dev') && url.hostname !== 'telmopartilhas.websitreon.workers.dev') {
        if (url.pathname === '/portal' || url.pathname === '/portal.html') return Response.redirect('https://telmopartilhas.pt/portal',302);
        if (url.pathname.startsWith('/admin') || (url.pathname.startsWith('/api/') &&
          !(request.method === 'GET' && /^\/api\/(public\/|media\/|health$)/.test(url.pathname)))) return new Response('Área reservada ao domínio oficial',{status:403});
      }
      const api = await route(request, env);
      if (api) return withSecurity(api);
      return withSecurity(await env.ASSETS.fetch(request));
    } catch (error) {
      console.error('Telmo Partilhas Rallycross:', error);
      return withSecurity(json({ ok: false, error: 'Ocorreu um erro interno. Tenta novamente.' }, 500));
    }
  }
};
