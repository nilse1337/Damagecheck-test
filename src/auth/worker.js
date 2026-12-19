// damagecheck.it — optional "Log in with Discord" + saving your character and history in the cloud (Cloudflare Worker + D1).
// Nothing secret lives in this file. Worker settings:
//   DISCORD_CLIENT_ID      the Discord app's Client ID          (plain variable)
//   DISCORD_CLIENT_SECRET  the Discord app's Client Secret      (secret)
//   DB                     D1 database binding (damagecheck-users, tables in schema.sql)
//   ADMIN_IDS              Discord user id(s) of the owner(s): always admin, and the only ones who can make others admin  (plain variable)
//   GH_TOKEN, DEBUG_REPO   optional: read-only GitHub token (secret) + "nilse1337/damagecheck-debug" (plain), so the admin page
//                          can show reports/flagged.txt and scans.txt and every report's full photos from the debug repo
// Stored per user: Discord id, display name, avatar hash, and the site's character + history data. No e-mail (scope "identify"),
// no Discord token (used once to read your name, then thrown away). Sessions: random token in the browser, only its SHA-256 here.
const ORIGINS = [/^https:\/\/(www\.)?damagecheck\.it$/, /^https:\/\/nilse1337\.github\.io$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];
const SESSION_DAYS = 30, MAX_DATA = 1.5e6, STATE_MIN = 10;
const okOrigin = o => ORIGINS.some(r => r.test(o || ""));

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get("Origin") || "";
    const cors = {"Access-Control-Allow-Origin": okOrigin(origin) ? origin : "https://damagecheck.it", "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Max-Age": "86400", "Vary": "Origin"};
    const out = (obj, status = 200) => new Response(JSON.stringify(obj), {status, headers: {...cors, "Content-Type": "application/json", "Cache-Control": "no-store"}});
    if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: cors});
    if (!env.DB || !env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) return out({ok: false, error: "login not set up"}, 500);
    const redirect = url.origin + "/callback";
    try {
      await ensure(env);
      if (url.pathname === "/login") return login(url, env, redirect);
      if (url.pathname === "/callback") return await callback(req, url, env, redirect);
      if (url.pathname === "/online") return await online(req, url, env, origin, out);
      // everything below: an API call from the site, with "Authorization: Bearer <token>"
      if (!okOrigin(origin)) return out({ok: false, error: "not allowed"}, 403);
      const user = await sessionUser(req, env);
      if (!user) return out({ok: false, error: "not logged in"}, 401);
      if (url.pathname.startsWith("/admin/")){
        // only the Discord ids in ADMIN_IDS (a Worker setting): checked here on every call, the page itself proves nothing
        if (!await isAdmin(env, user.id)) return out({ok: false, error: "not allowed"}, 403);
        return await admin(req, url, env, user, out);
      }
      if (url.pathname === "/me" && req.method === "GET") return out({ok: true, user: pub(user), updated: user.updated || 0, admin: await isAdmin(env, user.id), owner: isOwner(env, user.id)});
      if (url.pathname === "/data" && req.method === "GET"){
        const r = await env.DB.prepare("SELECT data, updated FROM users WHERE id = ?").bind(user.id).first();
        return out({ok: true, data: r && r.data ? JSON.parse(r.data) : null, updated: r ? r.updated || 0 : 0});
      }
      if (url.pathname === "/data" && req.method === "PUT"){
        const t = await req.text(); if (t.length > MAX_DATA) return out({ok: false, error: "too big"}, 413);
        let b; try { b = JSON.parse(t); } catch (e) { return out({ok: false, error: "bad json"}, 400); }
        if (!b || typeof b.data !== "object" || Array.isArray(b.data) || !b.data) return out({ok: false, error: "no data"}, 400);
        const now = Date.now(), base = +b.base || 0, data = JSON.stringify(b.data);
        // only overwrite what this device last saw: if another device saved in between, say so (the site merges and tries again)
        const r = await env.DB.prepare("UPDATE users SET data = ?, updated = ? WHERE id = ? AND COALESCE(updated, 0) = ?").bind(data, now, user.id, base).run();
        if (!r.meta.changes){ const cur = await env.DB.prepare("SELECT data, updated FROM users WHERE id = ?").bind(user.id).first();
          return out({ok: false, error: "conflict", data: cur && cur.data ? JSON.parse(cur.data) : null, updated: cur ? cur.updated || 0 : 0}, 409); }
        return out({ok: true, updated: now});
      }
      if (url.pathname === "/logout" && req.method === "POST"){ await env.DB.prepare("DELETE FROM sessions WHERE hash = ?").bind(user.hash).run(); return out({ok: true}); }
      if (url.pathname === "/account" && req.method === "DELETE"){
        await env.DB.batch([env.DB.prepare("DELETE FROM sessions WHERE user = ?").bind(user.id), env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id)]);
        return out({ok: true});
      }
      return out({ok: false, error: "not found"}, 404);
    } catch (e) { return out({ok: false, error: String(e.message || e).slice(0, 120)}, 500); }
  }
};

const pub = u => ({id: u.id, name: u.name, avatar: u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=96`
  : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(u.id) >> 22n) % 6}.png`});
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rand = n => b64u(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => b64u(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
async function hmac(env, s){ const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.DISCORD_CLIENT_SECRET), {name: "HMAC", hash: "SHA-256"}, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(s))); }
const page = (msg, status = 400) => new Response(`<!doctype html><meta name="viewport" content="width=device-width"><title>Login</title><body style="font:16px system-ui;background:#111;color:#eee;display:grid;place-items:center;height:90vh"><p>${msg} <a style="color:#8ab4ff" href="https://damagecheck.it">Back to damagecheck.it</a></p>`, {status, headers: {"Content-Type": "text/html; charset=utf-8"}});

// 1. the site sends you here: remember where to go back to (signed, plus a cookie so only this browser can finish it), then on to Discord
async function login(url, env, redirect){
  let back; try { back = new URL(url.searchParams.get("return") || ""); } catch (e) {}
  if (!back || !okOrigin(back.origin)) return page("Unknown site.");
  const nonce = rand(16), body = b64u(new TextEncoder().encode(JSON.stringify({r: back.origin + back.pathname + back.search, n: nonce, t: Date.now()})));
  const state = body + "." + await hmac(env, body);
  const to = "https://discord.com/oauth2/authorize?" + new URLSearchParams({client_id: env.DISCORD_CLIENT_ID, response_type: "code", scope: "identify", redirect_uri: redirect, state, prompt: "none"});
  return new Response(null, {status: 302, headers: {"Location": to, "Set-Cookie": `dcn=${nonce}; Path=/callback; Max-Age=${STATE_MIN * 60}; HttpOnly; Secure; SameSite=Lax`}});
}

// 2. Discord sends you back here: check the state, read your name + avatar once, make a session, back to the site with the token in the #hash
async function callback(req, url, env, redirect){
  const state = url.searchParams.get("state") || "", code = url.searchParams.get("code"), [body, sig] = state.split(".");
  if (!body || !sig || sig !== await hmac(env, body)) return page("This login link isn't valid. Please try again.");
  let st; try { st = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)))); } catch (e) { return page("This login link isn't valid."); }
  const cookie = (req.headers.get("Cookie") || "").match(/(?:^|;\s*)dcn=([\w-]+)/);
  if (!cookie || cookie[1] !== st.n || Date.now() - st.t > STATE_MIN * 60e3) return page("This login took too long or was started in another browser. Please try again.");
  const back = new URL(st.r); if (!okOrigin(back.origin)) return page("Unknown site.");
  if (!code) return Response.redirect(back.href + "#dcauth=cancel", 302);    // you pressed Cancel on Discord
  const tr = await fetch("https://discord.com/api/oauth2/token", {method: "POST", headers: {"Content-Type": "application/x-www-form-urlencoded"},
    body: new URLSearchParams({grant_type: "authorization_code", code, redirect_uri: redirect, client_id: env.DISCORD_CLIENT_ID, client_secret: env.DISCORD_CLIENT_SECRET})});
  if (!tr.ok) return page("Discord didn't accept the login. Please try again.", 502);
  const tok = await tr.json();
  const ur = await fetch("https://discord.com/api/users/@me", {headers: {"Authorization": `Bearer ${tok.access_token}`}});
  if (!ur.ok) return page("Couldn't read your Discord profile. Please try again.", 502);
  const du = await ur.json(), id = String(du.id || ""); if (!/^\d{5,25}$/.test(id)) return page("Couldn't read your Discord profile.", 502);
  if (await env.DB.prepare("SELECT 1 FROM bans WHERE id = ?").bind(id).first()) return page("This Discord account can't log in here.", 403);
  const name = String(du.global_name || du.username || "Discord user").slice(0, 40), avatar = /^(a_)?[0-9a-f]{32}$/.test(du.avatar || "") ? du.avatar : null;
  const token = rand(32), now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users (id, name, avatar, updated, created) VALUES (?, ?, ?, 0, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, avatar = excluded.avatar").bind(id, name, avatar, now),
    env.DB.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(await sha(token), id, now + SESSION_DAYS * 864e5),
    env.DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(now)]);
  return new Response(null, {status: 302, headers: {"Location": back.href + "#dcauth=" + token, "Set-Cookie": "dcn=; Path=/callback; Max-Age=0; HttpOnly; Secure; SameSite=Lax"}});
}

async function sessionUser(req, env){
  const m = (req.headers.get("Authorization") || "").match(/^Bearer ([\w-]{20,80})$/); if (!m) return null;
  const hash = await sha(m[1]);
  const u = await env.DB.prepare("SELECT u.id, u.name, u.avatar, u.updated, s.expires FROM sessions s JOIN users u ON u.id = s.user WHERE s.hash = ?").bind(hash).first();
  if (!u || u.expires < Date.now()) return null;
  return Object.assign(u, {hash});
}

// tables added after the first setup: made here once per Worker start, so the schema never has to be run again by hand
let ready = false;
// "N online" under the site's logo. Every open page sends a random browser id (no login, nothing personal) about once a minute;
// whoever was seen in the last ONLINE_MS counts as online. A closing page says bye so it drops off right away.
const ONLINE_MS = 150e3;
async function online(req, url, env, origin, out){
  if (!okOrigin(origin)) return out({ok: false, error: "not allowed"}, 403);
  const id = url.searchParams.get("id") || "", now = Date.now(), db = env.DB;
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(id)) return out({ok: false, error: "bad id"}, 400);
  if (url.searchParams.get("bye")){ await db.prepare("DELETE FROM online WHERE id = ?").bind(id).run(); return out({ok: true}); }
  await db.batch([db.prepare("INSERT INTO online (id, t) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET t = excluded.t").bind(id, now),
    db.prepare("DELETE FROM online WHERE t < ?").bind(now - ONLINE_MS)]);
  const r = await db.prepare("SELECT COUNT(*) AS n FROM online").first();
  return out({ok: true, n: r ? r.n : 1});
}

async function ensure(env){
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS bans (id TEXT PRIMARY KEY, name TEXT, reason TEXT, t INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, user TEXT, name TEXT, kind TEXT, slot TEXT, item TEXT, reason TEXT, note TEXT, t INTEGER)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS reports_user ON reports(user)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS admins (id TEXT PRIMARY KEY, name TEXT, by TEXT, t INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS audit (t INTEGER, admin TEXT, action TEXT, target TEXT, detail TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS online (id TEXT PRIMARY KEY, t INTEGER)")]);
  // report columns added later (the relay adds them too): character name, applied stat values, sent by itself, small picture
  for (const c of ["char TEXT", "vals TEXT", "auto INTEGER", "pic TEXT"]) try { await env.DB.prepare("ALTER TABLE reports ADD COLUMN " + c).run(); } catch (e) {}   // already there
  ready = true;
}

/* ---------- admin (admin.html): see every account and what is linked to it, and clean up ---------- */
// owners: the ids in the Worker setting ADMIN_IDS (can't be changed from the page). Admins: owners + whoever an owner made admin (table admins)
const isOwner = (env, id) => String(env.ADMIN_IDS || "").split(/[\s,]+/).filter(x => /^\d{5,25}$/.test(x)).includes(String(id));
const isAdmin = async (env, id) => isOwner(env, id) || !!(await env.DB.prepare("SELECT 1 FROM admins WHERE id = ?").bind(String(id)).first());
const okId = id => /^\d{5,25}$/.test(String(id || ""));
// report rows without their picture (fetched one by one with /admin/reportpic, so a list stays small)
const REP = "SELECT id, user, name, kind, slot, item, reason, note, t, char, vals, auto, (pic IS NOT NULL) AS haspic FROM reports";
async function admin(req, url, env, me, out){
  const p = url.pathname.slice(7), db = env.DB, now = Date.now();
  const log = (action, target, detail = "") => db.prepare("INSERT INTO audit (t, admin, action, target, detail) VALUES (?, ?, ?, ?, ?)").bind(now, me.id, action, String(target || ""), String(detail).slice(0, 300)).run();
  if (p === "users" && req.method === "GET"){
    // one row per account, with a short summary of the saved character (read inside the database, so big rows aren't sent)
    const {results} = await db.prepare(`SELECT u.id, u.name, u.avatar, u.created, u.updated, LENGTH(u.data) AS size,
        json_extract(u.data, '$.S.charName') AS cname, json_extract(u.data, '$.S.level') AS lv, json_extract(u.data, '$.S.char.job') AS job,
        json_array_length(u.data, '$.H.snaps') AS snaps,
        (SELECT COUNT(*) FROM sessions s WHERE s.user = u.id AND s.expires > ?1) AS sessions,
        (SELECT MAX(expires) FROM sessions s WHERE s.user = u.id) AS lastexp,
        (SELECT COUNT(*) FROM reports r WHERE r.user = u.id) AS reports,
        (SELECT COALESCE(reason, '') FROM bans b WHERE b.id = u.id) AS banned,
        (SELECT 1 FROM admins a WHERE a.id = u.id) AS admin
      FROM users u ORDER BY COALESCE(NULLIF(u.updated, 0), u.created) DESC LIMIT 2000`).bind(now).all();
    const bans = (await db.prepare("SELECT id, name, reason, t FROM bans ORDER BY t DESC").all()).results;
    const admins = (await db.prepare("SELECT id, name, by, t FROM admins ORDER BY t").all()).results;
    return out({ok: true, me: me.id, owner: isOwner(env, me.id), owners: String(env.ADMIN_IDS || "").split(/[\s,]+/).filter(okId), admins, users: results.map(r => Object.assign(r, {role: isOwner(env, r.id) ? "owner" : r.admin ? "admin" : "",avatar: pub(r).avatar, lastLogin: r.lastexp ? r.lastexp - SESSION_DAYS * 864e5 : null, lastexp: undefined})), bans});
  }
  if (p === "user" && req.method === "GET"){
    const id = url.searchParams.get("id"); if (!okId(id)) return out({ok: false, error: "bad id"}, 400);
    const u = await db.prepare("SELECT id, name, avatar, created, updated, data FROM users WHERE id = ?").bind(id).first();
    const sessions = (await db.prepare("SELECT expires FROM sessions WHERE user = ? ORDER BY expires DESC").bind(id).all()).results.map(s => ({start: s.expires - SESSION_DAYS * 864e5, expires: s.expires}));
    const reports = (await db.prepare(REP + " WHERE user = ? ORDER BY t DESC LIMIT 300").bind(id).all()).results;
    const ban = await db.prepare("SELECT reason, t FROM bans WHERE id = ?").bind(id).first(), adm = await db.prepare("SELECT by, t FROM admins WHERE id = ?").bind(id).first();
    const role = isOwner(env, id) ? "owner" : adm ? "admin" : "";
    if (!u && !reports.length && !ban) return out({ok: false, error: "not found"}, 404);
    return out({ok: true, user: u ? Object.assign(pub(u), {created: u.created, updated: u.updated, size: (u.data || "").length, data: u.data ? JSON.parse(u.data) : null}) : null, sessions, reports, ban, role, adminSince: adm ? adm.t : null, canManage: isOwner(env, me.id)});
  }
  if (p === "reports" && req.method === "GET"){
    const {results} = await db.prepare(REP + " ORDER BY t DESC LIMIT 300").all();
    return out({ok: true, reports: results, repo: env.DEBUG_REPO || ""});
  }
  if (p === "reportpic" && req.method === "GET"){
    const r = await db.prepare("SELECT pic FROM reports WHERE id = ?").bind(String(url.searchParams.get("id") || "")).first();
    return out({ok: true, pic: r && r.pic || null});
  }
  // a report's full photos from the private debug repo (read only, needs GH_TOKEN + DEBUG_REPO): the list, then one photo at a time
  if ((p === "reportphotos" || p === "reportphoto") && req.method === "GET"){
    if (!env.GH_TOKEN || !env.DEBUG_REPO) return out({ok: false, error: "not set up (GH_TOKEN / DEBUG_REPO missing in the login Worker)"}, 400);
    const id = String(url.searchParams.get("id") || ""), f = String(url.searchParams.get("f") || "");
    if (!/^[\w\-]+(\/items\/[\w\-]+)?$/.test(id) || id.length > 120) return out({ok: false, error: "bad id"}, 400);
    const gh = (path, raw) => fetch(`https://api.github.com/repos/${env.DEBUG_REPO}/contents/reports/${id}${path}`, {headers: {"Authorization": `Bearer ${env.GH_TOKEN}`,
      "Accept": raw ? "application/vnd.github.raw+json" : "application/vnd.github+json", "User-Agent": "damagecheck-admin", "X-GitHub-Api-Version": "2022-11-28"}});
    if (p === "reportphotos"){
      const r = await gh(""); if (r.status === 404) return out({ok: true, photos: []}); if (!r.ok) return out({ok: false, error: "GitHub: " + r.status}, 502);
      const j = await r.json(), list = j.filter(x => x.type === "file" && /^photo-\d{1,2}\.(png|jpg)$/.test(x.name)).map(x => ({name: x.name, size: x.size}))
        .sort((a, b) => parseInt(a.name.slice(6)) - parseInt(b.name.slice(6)));
      // scan.txt: what the scanner read (written by the relay), shown above the photos
      let text = ""; if (j.some(x => x.type === "file" && x.name === "scan.txt")){ const t = await gh("/scan.txt", true); if (t.ok) text = (await t.text()).slice(0, 20000); }
      return out({ok: true, photos: list, text});
    }
    if (!/^photo-\d{1,2}\.(png|jpg)$/.test(f)) return out({ok: false, error: "bad file"}, 400);
    const r = await gh("/" + f, true); if (!r.ok) return out({ok: false, error: "GitHub: " + r.status}, r.status === 404 ? 404 : 502);
    const u8 = new Uint8Array(await r.arrayBuffer()); let bin = ""; for (let i = 0; i < u8.length; i += 8192) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    return out({ok: true, pic: `data:image/${f.endsWith(".png") ? "png" : "jpeg"};base64,` + btoa(bin)});
  }
  // every saved scan folder in the debug repo (reports/<date>_<time>_<character>/), newest first, read only
  if (p === "debugscans" && req.method === "GET"){
    if (!env.GH_TOKEN || !env.DEBUG_REPO) return out({ok: true, setup: false});
    const r = await fetch(`https://api.github.com/repos/${env.DEBUG_REPO}/contents/reports`, {headers: {"Authorization": `Bearer ${env.GH_TOKEN}`,
      "Accept": "application/vnd.github+json", "User-Agent": "damagecheck-admin", "X-GitHub-Api-Version": "2022-11-28"}});
    if (r.status === 404) return out({ok: true, setup: true, repo: env.DEBUG_REPO, scans: []});
    if (!r.ok) return out({ok: false, error: "GitHub: " + r.status}, 502);
    const ids = (await r.json()).filter(x => x.type === "dir" && /^[\w\-]{1,120}$/.test(x.name)).map(x => x.name).sort().reverse().slice(0, 1000);
    // changed: the last commit that touched each folder (GitHub GraphQL, 100 folders per call)
    const changed = {}, [owner, name] = String(env.DEBUG_REPO).split("/");
    for (let i = 0; i < ids.length; i += 100){
      const part = ids.slice(i, i + 100), q = `query($o:String!,$n:String!){repository(owner:$o,name:$n){ref(qualifiedName:"main"){target{... on Commit{${part.map((id, j) =>
        `f${j}:history(first:1,path:${JSON.stringify("reports/" + id)}){nodes{committedDate}}`).join(" ")}}}}}}`;
      try { const g = await fetch("https://api.github.com/graphql", {method: "POST", headers: {"Authorization": `Bearer ${env.GH_TOKEN}`, "User-Agent": "damagecheck-admin", "Content-Type": "application/json"},
          body: JSON.stringify({query: q, variables: {o: owner, n: name}})}).then(x => x.json());
        const t = g && g.data && g.data.repository && g.data.repository.ref && g.data.repository.ref.target || {};
        part.forEach((id, j) => { const n = t["f" + j] && t["f" + j].nodes && t["f" + j].nodes[0]; if (n) changed[id] = Date.parse(n.committedDate); });
      } catch (e) {}
    }
    // who sent it: the Discord user the browser named (from the report list the relay keeps), unverified
    const who = {};
    for (let i = 0; i < ids.length; i += 90){
      const part = ids.slice(i, i + 90), rows = (await db.prepare(`SELECT id, user, name, t FROM reports WHERE id IN (${part.map(() => "?").join(",")})`).bind(...part).all()).results;
      for (const x of rows) who[x.id] = x;
    }
    const scans = ids.map(id => ({id, changed: changed[id] || null, user: who[id] && who[id].user || null, uname: who[id] && who[id].user ? who[id].name || "" : "", created: who[id] && who[id].t || null}));
    return out({ok: true, setup: true, repo: env.DEBUG_REPO, scans});
  }
  if (p === "audit" && req.method === "GET") return out({ok: true, audit: (await db.prepare("SELECT * FROM audit ORDER BY t DESC LIMIT 200").all()).results});
  if (p === "flagged" && req.method === "GET"){
    // from the private debug repo, read only: the hostile notes the scanner task wrote down, and the list of processed reports
    if (!env.GH_TOKEN || !env.DEBUG_REPO) return out({ok: true, setup: false});
    const get = async f => { const r = await fetch(`https://api.github.com/repos/${env.DEBUG_REPO}/contents/${f}`, {headers: {"Authorization": `Bearer ${env.GH_TOKEN}`,
      "Accept": "application/vnd.github.raw+json", "User-Agent": "damagecheck-admin", "X-GitHub-Api-Version": "2022-11-28"}});
      return r.status === 404 ? "" : r.ok ? (await r.text()).slice(-200000) : `(GitHub: ${r.status})`; };
    const [flagged, scans] = await Promise.all([get("reports/flagged.txt"), get("reports/scans.txt")]);
    return out({ok: true, setup: true, repo: env.DEBUG_REPO, flagged, scans});
  }
  if (p === "action" && req.method === "POST"){
    let b; try { b = await req.json(); } catch (e) { return out({ok: false, error: "bad json"}, 400); }
    const a = String(b.action || ""), id = String(b.id || "");
    if (a === "delreport"){ await db.prepare("DELETE FROM reports WHERE id = ?").bind(String(b.report || "")).run(); await log(a, b.report); return out({ok: true}); }
    if (!okId(id)) return out({ok: false, error: "bad id"}, 400);
    if (id === me.id && ["ban", "delete", "removeadmin"].includes(a)) return out({ok: false, error: "not on your own account"}, 400);
    // owners can't be touched from here; other admins only by an owner
    const tOwner = isOwner(env, id), tAdmin = tOwner || !!(await db.prepare("SELECT 1 FROM admins WHERE id = ?").bind(id).first()), owner = isOwner(env, me.id);
    if (tOwner && id !== me.id && a !== "logout") return out({ok: false, error: "that's an owner (set in the Worker's ADMIN_IDS)"}, 403);
    if (tAdmin && !owner && id !== me.id) return out({ok: false, error: "only an owner can change another admin"}, 403);
    if ((a === "makeadmin" || a === "removeadmin") && !owner) return out({ok: false, error: "only an owner can make or remove admins"}, 403);
    if (a === "makeadmin"){
      if (tOwner) return out({ok: false, error: "already owner"}, 400);
      const u = await db.prepare("SELECT name FROM users WHERE id = ?").bind(id).first(); if (!u) return out({ok: false, error: "they have to log in once first"}, 404);
      if (await db.prepare("SELECT 1 FROM bans WHERE id = ?").bind(id).first()) return out({ok: false, error: "unban them first"}, 400);
      await db.prepare("INSERT OR REPLACE INTO admins (id, name, by, t) VALUES (?, ?, ?, ?)").bind(id, u.name, me.id, now).run();
      await log(a, id, u.name); return out({ok: true});
    }
    if (a === "removeadmin"){ await db.prepare("DELETE FROM admins WHERE id = ?").bind(id).run(); await log(a, id); return out({ok: true}); }
    if (a === "logout"){ const r = await db.prepare("DELETE FROM sessions WHERE user = ?").bind(id).run(); await log(a, id, r.meta.changes + " sessions"); return out({ok: true}); }
    if (a === "wipe"){   // saved character + history gone, and logged out everywhere (or a logged-in device would just save its copy again)
      await db.batch([db.prepare("UPDATE users SET data = NULL, updated = ? WHERE id = ?").bind(now, id), db.prepare("DELETE FROM sessions WHERE user = ?").bind(id)]);
      await log(a, id); return out({ok: true});
    }
    if (a === "delsnap"){   // one history snapshot; listed as deleted, so a device that still has it drops it when it syncs
      const r = await db.prepare("SELECT data FROM users WHERE id = ?").bind(id).first(); if (!r || !r.data) return out({ok: false, error: "no data"}, 404);
      const d = JSON.parse(r.data), sid = String(b.snap || ""), H = d.H || {snaps: [], pics: {}}, sn = (H.snaps || []).find(x => x.id === sid);
      if (!sn) return out({ok: false, error: "no such snapshot"}, 404);
      H.snaps = H.snaps.filter(x => x.id !== sid);
      if (sn.pic && !H.snaps.some(x => x.pic === sn.pic) && H.pics) delete H.pics[sn.pic];
      d.gone = [...(d.gone || []), sid].slice(-500); d.H = H;
      if (d.S && d.S.histFav && typeof d.S.histFav === "object") delete d.S.histFav[sid];
      await db.prepare("UPDATE users SET data = ?, updated = ? WHERE id = ?").bind(JSON.stringify(d), now, id).run();
      await log(a, id, (sn.name || "") + " Lv " + (sn.lv || "?") + " " + new Date(sn.t || 0).toISOString().slice(0, 16)); return out({ok: true});
    }
    if (a === "setchar"){   // the admin page's editor: the whole character state (S); history untouched. Newest "t", so devices take it over when they sync
      const S = b.S; if (!S || typeof S !== "object" || Array.isArray(S)) return out({ok: false, error: "no character data"}, 400);
      const r = await db.prepare("SELECT data, updated FROM users WHERE id = ?").bind(id).first(); if (!r) return out({ok: false, error: "no account"}, 404);
      if ((r.updated || 0) !== (+b.base || 0)) return out({ok: false, error: "changed meanwhile: a device saved after you opened this. Reload and edit again."}, 409);
      const d = r.data ? JSON.parse(r.data) : {v: 1, H: {snaps: [], pics: {}}, gone: []}, old = d.S || {};
      if (!("charPic" in S) && old.charPic) S.charPic = old.charPic;   // the editor leaves the big picture out; keep it unless it was removed on purpose
      if (S.charPic === null) delete S.charPic;
      const keys = new Set([...Object.keys(old), ...Object.keys(S)]), changed = [...keys].filter(k => JSON.stringify(old[k]) !== JSON.stringify(S[k]));
      d.S = S; d.t = now; const t = JSON.stringify(d); if (t.length > MAX_DATA) return out({ok: false, error: "too big"}, 413);
      await db.prepare("UPDATE users SET data = ?, updated = ? WHERE id = ?").bind(t, now, id).run();
      await log(a, id, changed.length ? "changed: " + changed.join(", ") : "no changes"); return out({ok: true, updated: now});
    }
    if (a === "delete"){
      await db.batch([db.prepare("DELETE FROM sessions WHERE user = ?").bind(id), db.prepare("DELETE FROM users WHERE id = ?").bind(id), db.prepare("DELETE FROM admins WHERE id = ?").bind(id),
        ...(b.reports ? [db.prepare("DELETE FROM reports WHERE user = ?").bind(id)] : [])]);
      await log(a, id, b.reports ? "with reports" : ""); return out({ok: true});
    }
    if (a === "ban"){
      const u = await db.prepare("SELECT name FROM users WHERE id = ?").bind(id).first(), reason = String(b.reason || "").slice(0, 200);
      await db.batch([db.prepare("INSERT INTO bans (id, name, reason, t) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET reason = excluded.reason").bind(id, u ? u.name : String(b.name || "").slice(0, 40), reason, now),
        db.prepare("DELETE FROM sessions WHERE user = ?").bind(id), db.prepare("DELETE FROM admins WHERE id = ?").bind(id)]);   // a banned admin is no admin any more
      await log(a, id, reason); return out({ok: true});
    }
    if (a === "unban"){ await db.prepare("DELETE FROM bans WHERE id = ?").bind(id).run(); await log(a, id); return out({ok: true}); }
    return out({ok: false, error: "unknown action"}, 400);
  }
  return out({ok: false, error: "not found"}, 404);
}
