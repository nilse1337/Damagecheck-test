// damagecheck.it — optional "Log in with Discord" + saving your character and history in the cloud (Cloudflare Worker + D1).
// Nothing secret lives in this file. Worker settings:
//   DISCORD_CLIENT_ID      the Discord app's Client ID          (plain variable)
//   DISCORD_CLIENT_SECRET  the Discord app's Client Secret      (secret)
//   DB                     D1 database binding (damagecheck-users, tables in schema.sql)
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
      if (url.pathname === "/login") return login(url, env, redirect);
      if (url.pathname === "/callback") return await callback(req, url, env, redirect);
      // everything below: an API call from the site, with "Authorization: Bearer <token>"
      if (!okOrigin(origin)) return out({ok: false, error: "not allowed"}, 403);
      const user = await sessionUser(req, env);
      if (!user) return out({ok: false, error: "not logged in"}, 401);
      if (url.pathname === "/me" && req.method === "GET") return out({ok: true, user: pub(user), updated: user.updated || 0});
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
