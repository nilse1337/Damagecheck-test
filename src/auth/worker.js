// damagecheck.it — optional "Log in with Discord" + saving your character and history in the cloud (Cloudflare Worker + D1).
// Nothing secret lives in this file. Worker settings:
//   DISCORD_CLIENT_ID      the Discord app's Client ID          (plain variable)
//   DISCORD_CLIENT_SECRET  the Discord app's Client Secret      (secret)
//   DB                     D1 database binding (damagecheck-users, tables in schema.sql)
//   ADMIN_IDS              Discord user id(s) of the owner(s): always admin, and the only ones who can make others admin  (plain variable)
//   GH_TOKEN, DEBUG_REPO   optional: read-only GitHub token (secret) + "nilse1337/damagecheck-debug" (plain), so the admin page
//                          can show reports/flagged.txt and scans.txt and every report's full photos from the debug repo
//   STATREC_TOKEN          optional: GitHub token (secret, put here by the "Deploy workers" Action from the repository secret with the same
//                          name; fine-grained, only Damagecheck-test, Actions read and write) for the admin button that starts the stat model training
//   CLAUDE_ROUTINE_TOKEN   optional: the API token of the Claude task that trains the stat model (secret, from claude.ai/code/routines;
//                          put here by the "Deploy workers" Action from the repository secret with the same name). Without it Train now starts the GitHub Action
//   CLAUDE_ANNOUNCE_TOKEN  optional: the API token of the Claude task that designs announcements (secret, put here by the same Action). Without it an
//                          announcement keeps the standard look
//   CLAUDE_REQUEST_TOKEN   optional: the API token of the Claude task that carries out requests (secret, put here by the same Action), for "Send to Claude"
//   CLAUDE_BANNER_TOKEN    optional: the API token of the Claude task that makes the custom banners of Ko-fi supporters (secret, put here by the same Action). Without it nobody can ask for one
//   CLAUDE_ACTIONS_TOKEN   optional: the API token of the Claude task that finds out why an Action failed (secret, put here by the same Action). Without it a failure is only reported
//   CLASSICRANK_KEY        optional: ClassicRank API key (secret, put here by the "Deploy workers" Action from the repository secret with the same
//                          name), for the level history on the Your progress tile
//   HUB86_KEY              optional: 86Hub API key (secret, put here by the same Action from the repository secret with the same name), for the guild tiles
//   DISCORD_BOT_TOKEN, DISCORD_PUBLIC_KEY, DISCORD_APP_ID   optional: the party finder's Discord bot (put here by the same Action, all three from the repository secret DISCORD_BOT_TOKEN)
//   MCT_KEY                optional: Maple Classic Tracker key (secret, put here by the same Action), for the level and EXP while you track there
//   TG_TOKEN, TG_CHAT      optional: Niels's own Telegram bot (token from @BotFather) and his chat id (put here by the same Action from the repository
//                          secrets with the same names): a message for every big event, a daily summary at 22:00 and answers to his commands (telegram below)
//   TURNSTILE_SITEKEY, TURNSTILE_SECRET   the two keys of our Cloudflare Turnstile widget, the spam filter of "Ask for help" in the inbox (put here by the same
//                          Action from the repository secrets with the same names). Without them nobody can ask for help
// Stored per user: Discord id, display name, avatar hash, and the site's character + history data. No e-mail (scope "identify"),
// no Discord token (used once to read your name, then thrown away). Sessions: random token in the browser, only its SHA-256 here.
const ORIGINS = [/^https:\/\/((www\.)?damagecheck|party-finder)\.it$/, /^https:\/\/nilse1337\.github\.io$/, /^http:\/\/localhost(:\d+)?$/, /^http:\/\/127\.0\.0\.1(:\d+)?$/];
const STATREC_REPO = "nilse1337/Damagecheck-test", STATREC_AT = 50;
// Niels (24 Dec): "Train now" starts a Claude task (it reads the photos itself, then trains) — the scheduled task "Train phone stat model"
const STATREC_ROUTINE = "trig_01TKvPkokLtfd79g5sdqPoY6";   // where the stat model Action lives, and how many new debug photos start it
const ANN_ROUTINE = "trig_01JToKTwpDVjLE6ErREjnHmk";   // the scheduled task "Design an announcement": Claude makes the look of a notice on the site (announce below)
const REQ_ROUTINE = "trig_011i2B4TyNVfqwTVPFsTTrKS";   // the scheduled task "Handle a request": Claude carries out a request from the admin page (askClaude below)
const RUN_ROUTINE = "trig_01RFDRw42AcmKrbmdD88F7Gf";   // the scheduled task "Find out why an action failed" (runWatch below)
const SESSION_DAYS = 30, MAX_DATA = 1.5e6, STATE_MIN = 10;
const okOrigin = o => ORIGINS.some(r => r.test(o || ""));
// the Maple Leaf phone app (Lovable, Niels 1 Jan). A phone sends no Origin; its preview in the browser sends APP_WEB. Both reach only these two calls, with a login token.
// APP_BACK: where the login returns to in the app, that one address only
const APP_WEB = "https://id-preview--40167adb-11d9-4980-8c57-88d1ea6ebba9.lovable.app", APP_BACK = /^p40167adb11d949808c5788d1ea6ebba9:\/\/\/?login$/, APP_CALLS = ["/social", "/logout"];
const okApp = (o, path) => (!o || o === APP_WEB) && APP_CALLS.includes(path);
const okBack = u => okOrigin(u.origin) || u.origin === APP_WEB && u.pathname === "/login" || APP_BACK.test(u.href);

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), origin = req.headers.get("Origin") || "";
    const cors = {"Access-Control-Allow-Origin": okOrigin(origin) || origin && okApp(origin, url.pathname) ? origin : "https://damagecheck.it", "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Max-Age": "86400", "Vary": "Origin"};
    const out = (obj, status = 200) => new Response(JSON.stringify(obj), {status, headers: {...cors, "Content-Type": "application/json", "Cache-Control": "no-store"}});
    if (url.pathname.startsWith("/api/v1/")) return await publicApi(req, url, env);   // for everyone, from any site
    if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: cors});
    if (!env.DB || !env.DISCORD_CLIENT_ID || !env.DISCORD_CLIENT_SECRET) return out({ok: false, error: "login not set up"}, 500);
    const redirect = url.origin + "/callback";
    try {
      await ensure(env);
      if (url.pathname === "/login") return login(url, env, redirect);
      if (url.pathname === "/callback") return await callback(req, url, env, redirect);
      if (url.pathname === "/discord" && req.method === "POST") return await discord(req, env, ctx);   // the party finder's bot, signed by Discord
      if (url.pathname === "/telegram" && req.method === "POST") return await telegram(req, env);   // Niels's Telegram bot, with the secret Telegram got from setWebhook
      if (url.pathname === "/online" || url.pathname === "/chars") ctx.waitUntil(fillChars(env).catch(e => console.log("fill", e.message)));
      if (url.pathname === "/online") ctx.waitUntil(fixNames(env).catch(e => console.log("names", e.message)));
      if (url.pathname === "/online") ctx.waitUntil(mlTick(env).catch(e => console.log("maple leaf", e.message)));
      if (url.pathname === "/online") return await online(req, origin, env, out);
      if (url.pathname === "/announcements") return await announcements(origin, env, out);
      if (url.pathname === "/announce-look" && req.method === "POST") return await announceLook(req, env, out);   // from Claude, with the one-time key of that request
      if (url.pathname === "/request-done" && req.method === "POST") return await requestDone(req, env, out);   // from Claude, with the one-time key of that request
      if (url.pathname === "/visitors" && req.method === "POST") return await visitors(req, env, out);   // from the stats Action of the live site, with GitHub's own signature
      if (url.pathname === "/kofi" && req.method === "POST") return await kofi(req, env, out);   // from Ko-fi, with the token of our page there
      if (url.pathname === "/run-done" && req.method === "POST") return await runDone(req, env, out);   // from Claude, with the one-time key of that failed Action
      if (url.pathname === "/banner-done" && req.method === "POST") return await bannerDone(req, env, out, ctx);   // from Claude, with the one-time key of that wish
      if (url.pathname.startsWith("/banner/pic/")) return await bannerPic(url, env);
      if (url.pathname === "/spots") return await spots(origin, env, out);
      if (url.pathname.startsWith("/spot/")) return await spotPic(url, env);
      if (url.pathname.startsWith("/social/pic/")) return await socialPic(url, env);
      if (url.pathname === "/levels") return await levels(origin, url, env, out);
      if (url.pathname === "/char") return await charNow(origin, url, env, out);
      // everything below: an API call from the site, with "Authorization: Bearer <token>"
      if (!okOrigin(origin) && !okApp(origin, url.pathname)) return out({ok: false, error: "not allowed"}, 403);
      const user = await sessionUser(req, env);
      if (url.pathname === "/hop" && req.method === "POST") return await hop(req, env, user, out);
      if (url.pathname === "/suggest" && req.method === "POST") return await suggest(req, env, user, origin, out);   // these also work without a login
      if (url.pathname === "/thanks" && req.method === "POST") return await thanks(req, env, user, out);
      if (url.pathname === "/guild" && req.method === "POST") return await guild(req, env, user, out);
      if (url.pathname === "/rivals" && req.method === "POST") return await rivals(req, env, out);
      if (url.pathname === "/chars" && req.method === "GET") return await chars(url, env, user, out);
      if (url.pathname === "/scan" && req.method === "POST") return await saveScan(req, env, user, out, ctx);
      if (url.pathname === "/style" && req.method === "POST") return await guestStyle(req, env, out);
      if (url.pathname === "/party") return await party(req, url, env, user, out, ctx);
      if (!user) return out({ok: false, error: "not logged in"}, 401);
      { const st = url.searchParams.get("style");   // the site style this account uses (last device wins), for the admin page; written only when it changed
        if (STYLE_ID.test(st)) try { await env.DB.prepare("UPDATE users SET style = ?1 WHERE id = ?2 AND style IS NOT ?1").bind(st, user.id).run(); } catch (e) {} }
      if (url.pathname === "/medals" && req.method === "POST") return await medals(req, env, user, out);
      if (url.pathname === "/unclaim" && req.method === "POST") return await unclaim(req, env, user, out);
      if (url.pathname === "/score" && req.method === "POST") return await putScores(req, env, user, out);
      if (url.pathname === "/hide" && req.method === "POST") return await hideParts(req, env, user, out);
      if (url.pathname.startsWith("/admin/")){
        // only the Discord ids in ADMIN_IDS (a Worker setting): checked here on every call, the page itself proves nothing
        if (!await isAdmin(env, user.id)) return out({ok: false, error: "not allowed"}, 403);
        return await admin(req, url, env, user, out);
      }
      if (url.pathname === "/banner") return await banner(req, env, user, out);
      if (url.pathname === "/spotask") return await spotAsk(req, env, user, origin, out);
      if (url.pathname === "/apikey") return await apiKey(req, env, user, origin, out);
      if (url.pathname === "/social" && req.method === "POST") return await social(req, env, user, origin, out);
      if (url.pathname === "/inbox" && req.method === "POST") return await inbox(req, env, user, out);
      if (url.pathname === "/help" && req.method === "POST") return await help(req, env, user, origin, out);
      if (url.pathname === "/tracker" && req.method === "GET") return await tracker(env, user, url.searchParams.get("name") || "", out);
      if (url.pathname === "/me" && req.method === "GET") return out({ok: true, user: pub(user), updated: user.updated || 0, admin: await isAdmin(env, user.id), owner: isOwner(env, user.id), unread: (await env.DB.prepare("SELECT COUNT(*) AS n FROM suggestions s JOIN letters l ON l.sugg = s.id WHERE s.user = ? AND l.admin = 1 AND l.readt IS NULL").bind(user.id).first()).n, buds: await mlBell(env, user.id)});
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
        const back = await nameBack(env, user.id, b.data.S), r = await env.DB.prepare("UPDATE users SET data = ?, updated = ? WHERE id = ? AND COALESCE(updated, 0) = ?").bind(data, now, user.id, base).run();
        if (!r.meta.changes){ const cur = await env.DB.prepare("SELECT data, updated FROM users WHERE id = ?").bind(user.id).first();
          return out({ok: false, error: "conflict", data: cur && cur.data ? JSON.parse(cur.data) : null, updated: cur ? cur.updated || 0 : 0}, 409); }
        if (back) await nameKeep(env.DB, b.data.S.charName);
        return out({ok: true, updated: now});
      }
      if (url.pathname === "/logout" && req.method === "POST"){ await env.DB.prepare("DELETE FROM sessions WHERE hash = ?").bind(user.hash).run(); return out({ok: true}); }
      if (url.pathname === "/account" && req.method === "DELETE"){
        await env.DB.batch([env.DB.prepare("DELETE FROM sessions WHERE user = ?").bind(user.id), env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id), ...forget(env, user.id)]); await partyForget(env, user.id);
        return out({ok: true});
      }
      return out({ok: false, error: "not found"}, 404);
    } catch (e) { return out({ok: false, error: String(e.message || e).slice(0, 120)}, 500); }
  },
  // the daily summary on Telegram (cron trigger set by the "Deploy workers" Action: 21:00 UTC = 22:00 in the Netherlands in winter)
  async scheduled(ev, env, ctx){ if (ev.cron === RUN_CRON){ if (env.DB) await ensure(env).then(async () => { await newsRun(env).catch(e => console.log("news", e.message)); await runWatch(env); await fillAll(env); await checkNames(env); }).catch(e => console.log("runs", e.message)); return; }
    if (ev.cron === "* * * * *"){ if (env.DB && env.DISCORD_BOT_TOKEN) await (ensure(env).then(async () => { await paFlush(env); await lfTick(env); await env.DB.prepare("DELETE FROM partyforms WHERE t < ?").bind(Date.now() - 36e5).run(); await lfWatch(env); }).catch(e => console.log("party", e.message))); return; }
    if (env.DB && tgOn(env)) ctx.waitUntil(ensure(env).then(async () => tg(env, "🌙 Daily summary\n\n" + await tgStats(env), "daily")).catch(e => console.log("tg", e.message))); }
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
  if (!back || !okBack(back)) return page("Unknown site.");
  const nonce = rand(16), body = b64u(new TextEncoder().encode(JSON.stringify({r: APP_BACK.test(back.href) ? back.href : back.origin + back.pathname + back.search, n: nonce, t: Date.now()})));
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
  const back = new URL(st.r); if (!okBack(back)) return page("Unknown site.");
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
  const token = rand(32), now = Date.now(), fresh = !(await env.DB.prepare("SELECT 1 FROM users WHERE id = ?").bind(id).first());
  if (fresh) await tg(env, `🆕 New account: ${name} (Discord ${id})`, "account");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users (id, name, avatar, updated, created, handle) VALUES (?, ?, ?, 0, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, avatar = excluded.avatar, handle = excluded.handle").bind(id, name, avatar, now, String(du.username || "").slice(0, 40) || null),
    env.DB.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(await sha(token), id, now + SESSION_DAYS * 864e5),
    env.DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(now)]);
  return new Response(null, {status: 302, headers: {"Location": back.href + "#dcauth=" + token, "Set-Cookie": "dcn=; Path=/callback; Max-Age=0; HttpOnly; Secure; SameSite=Lax"}});
}

// from damagecheck.it to party-finder.it or back, still logged in (hop.html): logged in you get a code that works once, for a minute; with that code the other site gets a login of its own.
// The code stands in sessions as "hop:<hash>", which no login token can match
async function hop(req, env, user, out){
  const now = Date.now(), add = (hash, id, ms) => env.DB.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(hash, id, now + ms).run(), key = rand(32);
  if (user){ await add("hop:" + await sha(key), user.id, 6e4); return out({ok: true, code: key}); }
  const b = await req.json().catch(() => ({})), r = /^[\w-]{43}$/.test(b && b.code) && await env.DB.prepare("DELETE FROM sessions WHERE hash = ? RETURNING user, expires").bind("hop:" + await sha(b.code)).first();
  if (!r || r.expires < now) return out({ok: false, error: "not valid"}, 400);
  await add(await sha(key), r.user, SESSION_DAYS * 864e5); return out({ok: true, token: key});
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

/* ---------- switches: everything that runs by itself, on/off on the admin page (Actions tab). Only what is off is stored (table offswitches), so a new
   entry starts on. The GitHub Actions and the site read the off list from /online, the relay Worker reads the table; if that fails, things stay on. ---------- */
const API_OPEN = "all";   // the public API (publicApi below, described in api/openapi.json): "claimed" = scores of claimed characters, "all" = every scanned character, "" = closed. Niels, 29 Dec: all
const HUB_POWER = false;   // gear scores to 86Hub (hubPower below). true only once 86Hub has the call, our key has its permission and Niels says go
// the kinds of Telegram message, each with its own switch on the admin page (Actions)
const TG_KINDS = [["contact", "Contact messages", "Someone sends the contact form."], ["comments", "Feedback comments", "Item feedback notes, problem reports and suggestions (sent by the relay Worker)."], ["account", "New accounts", "Someone logs in with Discord for the first time."],
  ["quester", "Quester suggestions", "A suggestion sent on Quester."], ["apikey", "API key requests", "Someone asks for a key for the public API."], ["ad", "Ad requests", "Someone wants to advertise."],
  ["inbox", "Inbox answers", "A player answers a message you sent."], ["help", "Ask for help", "A player asks for help at the bottom of their inbox."], ["party", "Flagged players", "A party leader flags a player in the party finder."], ["kofi", "Ko-fi donations and purchases", "Every donation, shop purchase or membership on Ko-fi, with the amount, the product and who."], ["banner", "Custom banners", "A Ko-fi supporter asks for a custom banner (you approve it on the admin page, Ads), and it is ready or refused."], ["claude", "Claude finished a request", "After Send to Claude."], ["runs", "Failed actions", "A GitHub Action failed, with the cause Claude found."],
  ["daily", "Daily summary", "Visitors, new accounts, scans and open requests of the day."]];
// topic = the part it stands under on the admin page (Actions); group = where it runs; run = its GitHub Action (repository/file), whose last run is shown there (runWatch)
const SWITCHES = [
  {k: "live-drops", run: "Mob-Filer/drops", topic: "Prices, drops and EXP", group: "Live site · GitHub Actions", name: "MeowDB drops", when: "4x a day", what: "Fetches the confirmed monster drops."},
  {k: "live-exprates", run: "Mob-Filer/exprates", topic: "Prices, drops and EXP", group: "Live site · GitHub Actions", name: "Map EXP rates", when: "daily", what: "Fetches EXP and mesos per hour from Maple Classic Tracker."},
  {k: "live-prices", run: "Mob-Filer/prices", topic: "Prices, drops and EXP", group: "Live site · GitHub Actions", name: "Cozy Markets prices", when: "4x a day", what: "Fetches the item prices, also used by the test site."},
  {k: "live-stats", run: "Mob-Filer/stats", topic: "Maintenance", group: "Live site · GitHub Actions", name: "Visitor stats", when: "every hour", what: "Fetches the visitor numbers for the stats page."},
  {k: "live-quester", run: "Mob-Filer/quester", topic: "Quester", group: "Live site · GitHub Actions", name: "Copy Quester", when: "every 15 minutes", what: "Puts the latest Quester (repository Quester, main) on damagecheck.it/quester."},
  {k: "test-drops", run: "Damagecheck-test/drops", topic: "Prices, drops and EXP", group: "Test site · GitHub Actions", name: "MeowDB drops and quests", when: "daily", what: "Fetches the confirmed drops and the quests."},
  {k: "test-exprates", run: "Damagecheck-test/exprates", topic: "Prices, drops and EXP", group: "Test site · GitHub Actions", name: "Map EXP rates", when: "daily", what: "Fetches EXP and mesos per hour from Maple Classic Tracker."},
  {k: "test-statrec", run: "Damagecheck-test/statrec", topic: "Scanner", group: "Test site · GitHub Actions", name: "Retrain phone stat model", when: "every 50 debug photos", what: "Trains the phone scanner's stat model on the debug-camera photos; a better model goes on the test site."},
  {k: "workers", run: "Damagecheck-test/workers", topic: "Maintenance", group: "Test site · GitHub Actions", name: "Deploy workers", when: "when their code changes", what: "Puts new Cloudflare Worker code live. Code pushed while this is off is not deployed by itself later: switch it on, then run the Action by hand on GitHub."},
  {k: "spot-left", topic: "Ads and Ko-fi", group: "Ads · both sites", name: "Ad spot on the left", when: "computers only", what: "The spot left of the page: the ads, or \"Your ad here\"."},
  {k: "spot-right", topic: "Ads and Ko-fi", group: "Ads · both sites", name: "Ad spot on the right", when: "computers only", what: "The spot right of the page: the ads, or \"Your ad here\"."},
  {k: "crdaily", topic: "Player levels", group: "Outside GitHub · both sites", name: "Daily ClassicRank refresh", when: "daily per visitor", what: "Refreshes a visitor's characters from ClassicRank when they open the site."},
  {k: "fillall", topic: "Player levels", group: "Outside GitHub · both sites", name: "Take over all characters", when: "daily, just after 0:00 UTC", what: "Does what the button on the Ranking tab does: gives every scanned or saved character without a page its own page, and asks ClassicRank again for the names it didn't know."},
  {k: "namecheck", topic: "Player levels", group: "Outside GitHub · both sites", name: "Check character names", when: "a day after every scan and new account", what: "Asks ClassicRank for the name. Not there, but one character with nearly the same name, the same job and about the same level and fame is: then it gets that name. Every change is in the Admin log, and Back to the scan on the Ranking tab undoes it for good. A name the player puts back goes on the ignore list (shown at Last run) and is never changed again."},
  {k: "mctexp", topic: "Player levels", group: "Outside GitHub · both sites", name: "Level and EXP from Maple Classic Tracker", when: "every minute while a player tracks", what: "Asks Maple Classic Tracker, by Discord id, for the level and EXP of a logged-in visitor who has the site open."},
  {k: "social", topic: "Maple Leaf", group: "Outside GitHub · both sites", name: "Maple Leaf automatic posts", when: "every few minutes", what: "Looks for new levels, guilds and training sessions of people on Maple Leaf (ClassicRank, 86Hub, Maple Classic Tracker) and makes their automatic posts."},
  {k: "mlnews", run: "Damagecheck-test/news", topic: "Maple Leaf", group: "Test site · GitHub Actions", name: "Maple Leaf daily news", when: "daily, posted at 7:10 UTC", what: "Makes the daily news post on Maple Leaf: Cozy Markets prices, the fastest climbers on ClassicRank and the maps most people train on. Shown on both sites."},
  {k: "banner", topic: "Ads and Ko-fi", group: "Outside GitHub · both sites", name: "Custom banners by Claude", when: "after your approval", what: "Lets Ko-fi supporters ask for their own banner. Claude makes it once you approve it on Ads. While off, nobody can ask; banners that are ready stay."},
  {k: "phonescan", topic: "Scanner", group: "Outside GitHub · both sites", name: "Phone scan (beta)", when: "phones, and computers with a QR code", what: "The Phone scan block in the import window. While off, players type their stats or use a picture from their gallery."},
  {k: "scans", topic: "Scanner", group: "Outside GitHub · both sites", name: "Save stat window scans", when: "after every scan", what: "Saves the picture and values in the debug repo and lists them here. While off, the scan counter stands still."},
  {k: "party", topic: "Party finder", group: "Outside GitHub · both sites", name: "Party finder", when: "always", what: "Lets players queue for a party and make one, on the page and with the Discord bot. While off, parties that are there stay to be seen."},
  {k: "whatsapp", topic: "Telegram", group: "Outside GitHub · both sites", name: "Telegram messages", when: "with every comment and big event", what: "Sends comments, new accounts, requests, Ko-fi and a daily summary to Niels's Telegram. His commands keep working."},
  // which messages go to Telegram (the switch above stops them all); names here = TG_KINDS
  ...TG_KINDS.map(([k, name, what]) => ({k: "tg-" + k, topic: "Telegram", group: "Telegram · which messages", name, when: k === "daily" ? "22:00" : "when it happens", what})),
  {k: "backup", topic: "Maintenance", group: "Outside GitHub · both sites", name: "Backup of the GitHub repos", when: "daily", what: "Saves a full copy of the three repos, with their history, in the private project files; the last 3 are kept."},
  ...(API_OPEN ? [{k: "api", topic: "Public API and 86Hub", group: "Outside GitHub · both sites", name: "Public API", when: "always", what: "Gives other sites and tools the gear scores (damagecheck.it/api). Scores hidden on My Profile are never in it."}] : []),
  ...(HUB_POWER ? [{k: "hubpower", topic: "Public API and 86Hub", group: "Outside GitHub · both sites", name: "Gear scores to 86Hub", when: "after a scan by a logged-in player", what: "Sends the gear score of a claimed character to 86Hub, and tells players so."}] : []),
];
const STYLE_KEY = /^style-(2|[5-9]|10|12)$/;   // the looks of the site (admin page, Styles): the number is the saved key in style2.js. Style 1 is what everyone falls back to, so it has no switch
const STYLE_ID = /^([1-9]|10|12)$/;
// the style of somebody who scanned without a login, kept with the character nobody claimed (admin page, Styles). Accounts have users.style
async function guestStyle(req, env, out){
  const b = await readSmall(req), now = Date.now(); if (!b || !WORLDS.includes(b.world) || !charName(b.name) || !STYLE_ID.test(b.style)) return out({ok: false, error: "bad request"}, 400);
  const ip = await sha("style" + (req.headers.get("CF-Connecting-IP") || "?")); await env.DB.prepare("DELETE FROM suggrate WHERE t < ?").bind(now - 36e5).run();
  if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM suggrate WHERE ip = ?").bind(ip).first()).n >= 30) return out({ok: false, error: "too many"}, 429);
  await env.DB.batch([env.DB.prepare("INSERT INTO suggrate (ip, t) VALUES (?, ?)").bind(ip, now), env.DB.prepare("UPDATE chars SET style = ?1 WHERE world = ?2 AND name = ?3 AND user IS NULL AND style IS NOT ?1").bind(String(b.style), b.world, b.name.toLowerCase())]);
  return out({ok: true});
}
// everyone who ever scanned a stat window, per style: an account counts once, with its own style; a character that belongs to no account counts as one person. style NULL = not known (yet)
const styleUse = db => db.prepare(`SELECT acc, style, COUNT(*) AS n FROM (SELECT DISTINCT u.id IS NOT NULL AS acc, COALESCE(u.id, x.name) AS who, CASE WHEN u.id IS NULL THEN x.style ELSE u.style END AS style FROM (
    SELECT DISTINCT LOWER(r.char) AS name, COALESCE(a.id, (SELECT c.user FROM chars c WHERE c.world IN ('windia', 'zenith') AND c.name = LOWER(r.char) AND c.user IS NOT NULL LIMIT 1), MAX(a.id) OVER (PARTITION BY LOWER(r.char))) AS owner,
      (SELECT c.style FROM chars c WHERE c.world IN ('windia', 'zenith') AND c.name = LOWER(r.char) AND c.style IS NOT NULL ORDER BY c.t DESC LIMIT 1) AS style
    FROM reports r LEFT JOIN users a ON a.id = r.user WHERE ${REAL}) x LEFT JOIN users u ON u.id = x.owner) GROUP BY acc, style`).all();
const offKeys = async env => (await env.DB.prepare("SELECT k FROM offswitches").all()).results.map(r => r.k);
// a style with a timer (admin page, Styles): on or off at a moment. Nothing runs at that moment itself: the first page that asks (every open page does, each minute) carries it out
async function styleTimers(env){
  const now = Date.now(), {results} = await env.DB.prepare("SELECT k, at, state FROM styletimers WHERE at <= ? ORDER BY at").bind(now).all(); if (!results.length) return;
  await env.DB.batch(results.flatMap(({k, at, state}) => { const due = "FROM styletimers WHERE k = ?1 AND at = ?2";   // gone already = another page was first
    return [env.DB.prepare(state ? `DELETE FROM offswitches WHERE k IN (SELECT k ${due})` : `INSERT OR IGNORE INTO offswitches (k, t) SELECT k, at ${due}`).bind(k, at),
      env.DB.prepare(`INSERT INTO audit (t, admin, action, target, detail) SELECT at, '', 'switch', k, '${state ? "on" : "off"} (timer)' ${due}`).bind(k, at), env.DB.prepare(`DELETE ${due}`).bind(k, at)]; }));
}
// "N online" under the site's logo = the number of active logins (unexpired sessions), the same number as "active logins" on the admin page,
// plus "N scans" = how many stat window scans have been saved, and off = the switches that are off (the site and the GitHub Actions read it here).
async function online(req, origin, env, out){
  if (!okOrigin(origin)) return out({ok: false, error: "not allowed"}, 403);
  // both counts read every row, and every open page asks each minute: counted once per 5 minutes for all visitors (D1's free plan allows 5 million rows a day), kept in the answers table hub86
  const now = Date.now(), old = await env.DB.prepare("SELECT data FROM hub86 WHERE k = 'online' AND t > ?").bind(now - 3e5).first();
  let c = old && JSON.parse(old.data);
  if (!c){
    c = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM sessions WHERE expires > ?) AS n, (SELECT COUNT(*) FROM reports WHERE kind = 'stats') AS scans, (SELECT COALESCE(SUM(eur), 0) FROM kofi WHERE t >= ?) AS got").bind(now, monthStart(now)).first();
    await env.DB.prepare("INSERT OR REPLACE INTO hub86 (k, data, t) VALUES ('online', ?, ?)").bind(JSON.stringify(c), now).run(); }
  await styleTimers(env); const off = [...await offKeys(env), ...(env.CLAUDE_BANNER_TOKEN ? [] : ["banner"])], ann = (await env.DB.prepare("SELECT MAX(t) AS t FROM announcements").first()).t || 0;   // ann: changed = the page fetches /announcements again
  const fx = await rates(env), cur = MONEY[(req.cf || {}).country], per = fx[cur] || 1;   // the support bar in the money of the visitor's country; not known = euros
  return out({ok: true, ...c, got: c.got * per, goal: COST * per, cur: fx[cur] ? cur : "EUR", off, ann, hub: HUB_POWER && !off.includes("hubpower")});   // hub: the page tells players their gear score goes to 86Hub
}

/* ---------- the support bar in the footer: what came in through Ko-fi this calendar month (UTC) against what the website costs ----------
   Ko-fi calls /kofi after every payment (ko-fi.com/manage/webhooks; form field "data" = JSON). Only the SHA-256 of the token there is kept (hub86 'kofi'), an owner
   fills it in on the admin page, Ads. We keep the id, the amount in euros, the moment and, for a year at most, what an admin needs to approve the donation (Niels, 29 Dec): kofi.info = the name and message from Ko-fi, what was paid
   for, and the characters linked to the account at that moment. Whose it is: the payer's Discord id, or else a hash of the address that can't be turned back (until it is claimed); never the address itself.
   kofi.ok: empty = waits on the admin page, 1 = approved, 0 = declined. Its test button counts as 0: it only shows that the link works. */
const COST = 110, KOFI_TEST = "00000000-1111-2222-3333-444444444444";   // euros a month
const KOFI_CODE = /\bDC[-\s]?([2-9A-HJ-NP-Z]{6})\b/i;   // in the message of a payment: whose it is (kofilink)
const KOFI_WAIT = 36e5;   // someone who fills in an address we don't know yet: a payment with it in the next hour is theirs (kofiwait)
// country -> money, only what the European Central Bank has a rate for
const MONEY = Object.fromEntries("USD US PR GU EC SV PA,JPY JP,CZK CZ,DKK DK GL FO,GBP GB IM JE GG,HUF HU,PLN PL,RON RO,SEK SE,CHF CH LI,ISK IS,NOK NO,TRY TR,AUD AU,BRL BR,CAD CA,CNY CN,HKD HK,IDR ID,ILS IL,INR IN,KRW KR,MXN MX,MYR MY,NZD NZ,PHP PH,SGD SG,THB TH,ZAR ZA".split(",").flatMap(x => { const [m, ...L] = x.split(" "); return L.map(c => [c, m]); }));
// what one euro is worth, from the European Central Bank, looked up twice a day (hub86 'fx'). No answer: the last ones stay, tried again after an hour
async function rates(env){
  const now = Date.now(), old = await env.DB.prepare("SELECT data, t FROM hub86 WHERE k = 'fx'").first(), was = old ? JSON.parse(old.data) : {}; if (old && old.t > now - 12 * 3600e3) return was;
  let fx = {}; try { const x = await (await fetch("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml", {signal: AbortSignal.timeout(4000)})).text(); for (const [, m, r] of x.matchAll(/currency=['"]([A-Z]{3})['"] rate=['"]([\d.]+)['"]/g)) if (+r > 0) fx[m] = +r; } catch (e) {}
  const ok = Object.keys(fx).length > 0; if (!ok) fx = was;
  await env.DB.prepare("INSERT OR REPLACE INTO hub86 (k, data, t) VALUES ('fx', ?, ?)").bind(JSON.stringify(fx), ok ? now : now - 11 * 3600e3).run(); return fx;
}
const monthStart = t => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
// the character name a player put in the message (Niels, 31 Dec; before that the Discord name, which still counts). Anyone can type a name, so it proves nothing: the address isn't linked to it, and an admin sees how it was found.
// Only names of who opened the Ko-fi window here; the longest one in the message counts. The same name on two accounts: the one whose world is in the message too, else nobody
const kofiNorm = v => String(v || "").toLowerCase().replace(/\s+/g, " ").trim();
async function kofiName(env, msg){
  const m = kofiNorm(plain(msg, 2000)), w = /[\p{L}\p{N}_]/u, whole = n => { for (let i = -1; (i = m.indexOf(n, i + 1)) >= 0;) if (!w.test(m[i - 1] || " ") && !w.test(m[i + n.length] || " ")) return true; return false; };
  const L = (await env.DB.prepare("SELECT user, name, NULL AS world FROM kofilink WHERE INSTR(?1, name) UNION SELECT c.user, c.name, c.world FROM kofilink k CROSS JOIN chars c ON c.user = k.user WHERE INSTR(?1, c.name)").bind(m).all()).results.filter(x => whole(x.name));
  const top = L.filter(x => x.name.length === Math.max(...L.map(y => y.name.length))), one = A => { const U = new Set(A.map(x => x.user)); return U.size === 1 ? A[0].user : null; };
  return one(top) || one(top.filter(x => x.world && whole(x.world.toLowerCase())));
}
async function kofi(req, env, out){
  const t = await req.text(); let b; if (t.length < 60000) try { b = JSON.parse(new URLSearchParams(t).get("data")); } catch (e) {}
  const key = await env.DB.prepare("SELECT data FROM hub86 WHERE k = 'kofi'").first();
  if (!b || !key || await sha(String(b.verification_token || "")) !== key.data) return out({ok: false, error: "not allowed"}, 403);
  const n = +b.amount, id = String(b.message_id || "").slice(0, 80), at = Date.parse(b.timestamp) || Date.now(); if (!id || !(n >= 0 && n < 1e6)) return out({ok: false, error: "bad request"}, 400);
  const test = b.kofi_transaction_id === KOFI_TEST; let who = !test && n > 0 && okId(String(b.discord_userid)) ? String(b.discord_userid) : null, via = "account";   // via: how we know whose it is. "mail" = somebody typed the address, so an owner looks at it before a yes
  const addr = !test && n > 0 && b.email ? await hmac(env, "kofi" + String(b.email).trim().toLowerCase()) : null, code = !test && n > 0 && (KOFI_CODE.exec(String(b.message || "")) || [])[1];
  // the player's own code points at the account (the message itself isn't kept). Proven like that, or by the Discord id, the address belongs to the account and the next payment with it counts by itself
  if (!who && code) who = ((await env.DB.prepare("SELECT user FROM kofilink WHERE code = ?").bind(code.toUpperCase()).first()) || {}).user || null;
  if (who && addr) await env.DB.batch([env.DB.prepare("UPDATE kofilink SET mail = NULL WHERE mail = ? AND user != ?").bind(addr, who), env.DB.prepare("UPDATE kofilink SET mail = ? WHERE user = ?").bind(addr, who)]);
  if (!who && addr) who = ((await env.DB.prepare("SELECT user FROM kofilink WHERE mail = ?").bind(addr).first()) || {}).user || null;
  if (!who && !test && n > 0 && b.message){ who = await kofiName(env, b.message); if (who) via = "name"; }
  let mail = who ? null : addr;
  if (mail){ const w = await env.DB.prepare("DELETE FROM kofiwait WHERE mail = ? AND t > ? RETURNING user").bind(mail, Date.now() - KOFI_WAIT).first(); if (w){ who = w.user; mail = null; via = "mail"; } }   // the buyer was on the site before this message
  const info = test ? null : JSON.stringify({name: kofiFrom(b), msg: plain(b.message, 500), paid: `${n.toFixed(2)} ${kofiCur(b)}`, what: [kofiHead(b), ...kofiItems(b)].join(" · "), chars: who ? await linkedChars(env, who) : []});
  await env.DB.batch([env.DB.prepare("UPDATE kofi SET mail = NULL, info = NULL WHERE (mail IS NOT NULL OR info IS NOT NULL) AND t < ?").bind(Date.now() - 365 * 864e5),
    env.DB.prepare("INSERT OR IGNORE INTO kofi (id, eur, t, user, mail, via, info) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, test ? 0 : Math.round(n / ((await rates(env))[b.currency] || 1) * 100) / 100, at, who, mail, who ? via : null, info),   // sent twice = the same id, counts once
    env.DB.prepare("UPDATE hub86 SET t = 0 WHERE k = 'online'")]);   // counted again at the next look, so the bar moves right away
  await tg(env, kofiText(b, n, test, who && await env.DB.prepare("SELECT name FROM users WHERE id = ?").bind(who).first()), "kofi");   // Ko-fi's own test button too, so the link can be checked
  return out({ok: true});
}

// one Telegram message for everything from Ko-fi: a donation and a purchase (shop order) look alike, with what kind it is on top. What a supporter typed is information only
const kofiCur = b => String(b.currency || "").replace(/[^A-Z]/g, "").slice(0, 3), kofiFrom = b => plain(b.is_public === false ? "(private)" : b.from_name || "?", 60);
const kofiHead = b => { const type = String(b.type || ""); return /shop/i.test(type) ? "🛒 Ko-fi purchase" : /subscr/i.test(type) || b.is_subscription_payment ? "⭐ Ko-fi membership" : /commission/i.test(type) ? "🎨 Ko-fi commission" : "☕ Ko-fi donation"; };
const kofiItems = b => [...(Array.isArray(b.shop_items) && b.shop_items.length ? ["Product: " + b.shop_items.slice(0, 5).map(i => `${plain(i.variation_name || i.direct_link_code || "item", 60)}${+i.quantity > 1 ? " ×" + (+i.quantity) : ""}`).join(", ")] : []), ...(b.tier_name ? ["Tier: " + plain(b.tier_name, 60)] : [])];
// the characters linked to an account right now, as text
const linkedChars = async (env, id) => (await env.DB.prepare("SELECT shown, world, level, job FROM chars WHERE user = ? ORDER BY level DESC LIMIT 10").bind(id).all()).results.map(c => `${c.shown} (${[c.level && "Lv. " + c.level, c.job, c.world].filter(Boolean).join(", ")})`);
// an admin judges a donation. Only a yes opens the custom banner, and tells the player in the inbox on the site (Niels, 29 Dec). to: the Discord id or character name an admin filled in, for a payment that wasn't matched, or wrongly
async function kofiJudge(env, b, out, log){
  const db = env.DB, now = Date.now(), id = String(b.id || ""), K = await db.prepare("SELECT eur, user, info FROM kofi WHERE id = ? AND eur > 0 AND ok IS NOT 1").bind(id).first(); if (!K) return out({ok: false, error: "no such donation, or it is approved already"}, 404);
  if (b.yes !== true){ await db.prepare("UPDATE kofi SET ok = 0 WHERE id = ? AND ok IS NULL").bind(id).run(); await log("donation", K.user, `€${K.eur} declined`); return out({ok: true}); }
  const to = plain(b.to, 40), L = to ? (await db.prepare("SELECT id FROM users WHERE id = ?1 UNION SELECT user FROM chars WHERE name = ?2 AND user IS NOT NULL").bind(to, to.toLowerCase()).all()).results : [], who = to ? L.length === 1 && L[0].id : K.user;
  if (!who) return out({ok: false, error: !to ? "fill in whose donation it is first" : L.length ? "more accounts have a character with that name, use the Discord id" : "no account on the site with that Discord id or character"}, 400);
  const U = await db.prepare("SELECT name FROM users WHERE id = ?").bind(who).first(); if (!U) return out({ok: false, error: "that account is gone"}, 404);
  const info = JSON.stringify({...JSON.parse(K.info || "{}"), ...(who === K.user ? {} : {chars: await linkedChars(env, who)})}), s = rand(16), mine = "EXISTS (SELECT 1 FROM kofi WHERE id = ? AND ok IS NOT 1)";
  // seen: the inbox and its number are the notice, not the thank-you for a suggestion
  const r = await db.batch([db.prepare(`INSERT INTO letters (sugg, admin, msg, t) SELECT ?, 1, ?, ? WHERE ${mine}`).bind(s, "Your donation is approved, thank you so much for your support! As a thank-you you can get your own custom banner: a border around your character that nobody else has. Click the button to tell us how it should look, now or whenever you like.", now, id),
    db.prepare(`INSERT INTO suggestions (id, user, uname, msg, topic, status, t, decided, seen) SELECT ?, ?, ?, ?, 'kofi', 'accepted', ?, ?, ? WHERE ${mine}`).bind(s, who, U.name, `Your donation of €${K.eur} on Ko-fi`, now, now, now, id),
    db.prepare(`UPDATE kofi SET ok = 1, user = ?, mail = NULL, via = CASE WHEN user IS ? THEN via ELSE 'admin' END, info = ? WHERE id = ? AND ok IS NOT 1`).bind(who, who, info, id)]);
  if (r[2].meta.changes) await log("donation", who, `€${K.eur} approved`); return out({ok: true});
}
function kofiText(b, n, test, user){
  return [`${test ? "🧪 TEST from Ko-fi · " : ""}${kofiHead(b)}: ${Number.isFinite(n) ? n.toFixed(2) : "?"} ${kofiCur(b)}`, ...kofiItems(b).map(x => tgText(x, 300)),
    `From: ${tgText(kofiFrom(b), 60)}${user ? ` · account: ${tgText(user.name, 40)}` : " · not linked to an account yet"}`,
    ...(b.message ? ["", "“" + tgText(b.message, 400) + "”"] : []), ...(test ? [] : ["", "Waits for a yes: https://damagecheck.it/admin.html#ads"])].join("\n");
}

/* ---------- the custom banner of a Ko-fi supporter (src/banner.js): a border around the character block, made by Claude ----------
   Who supported: Ko-fi's message has the payer's Discord id when they linked Discord there, or the player's own code (kofilink); otherwise they type the e-mail address they used there. Of that address only a keyed
   hash is kept (kofi.mail), and only until it is claimed. One banner and two redesigns per account; a refused or lost wish doesn't count.
   A wish (banners) waits until an owner approves it on the admin page, Ads (Niels: nothing runs without him knowing). Only then it goes to a Claude task, that answers through /banner-done with a key that works once. Its text and picture come from a stranger: the task takes them as a wish for the look only.
   state: ask -> busy (approved) or no (declined) ; busy -> done | no (refused, with why) | late (no answer) ; done -> gone (taken off by an owner). The uploaded picture is deleted with the answer. */
const BANNER_ROUTINE = "trig_013NPo8wcuh8fPNgDQMaFeC8", BANNER_MAX = 3, BANNER_BUSY = 3 * 3600e3, BANNER_DAY = 25;
const BANNER_WHY = {rules: "it doesn't fit our rules", person: "it shows a real person", unclear: "we couldn't tell what it should look like", other: "it can't be made as a banner", owner: "it wasn't approved"};
const bannerOpen = async env => !!env.CLAUDE_BANNER_TOKEN && !(await offKeys(env)).includes("banner");
const bannerPaid = async (env, id) => !!await env.DB.prepare("SELECT 1 FROM kofi WHERE user = ? AND eur > 0 AND ok = 1").bind(id).first();   // Ko-fi itself told us of the payment (kofi), it belongs to this account, and an admin approved it
async function bannerState(env, user){
  const db = env.DB, now = Date.now();
  await db.prepare("UPDATE banners SET state = 'late', key = NULL WHERE user = ? AND state = 'busy' AND t < ?").bind(user.id, now - BANNER_BUSY).run();
  const L = (await db.prepare("SELECT id, k, state, why, img, t FROM banners WHERE user = ? ORDER BY t").bind(user.id).all()).results, last = L[L.length - 1];
  const wait = !L.length && !!await db.prepare("SELECT 1 FROM kofiwait WHERE user = ? AND t > ?").bind(user.id, now - KOFI_WAIT).first();
  const paid = await bannerPaid(env, user.id), can = paid, check = !can && !!await db.prepare("SELECT 1 FROM kofi WHERE user = ? AND eur > 0 AND ok IS NULL").bind(user.id).first();   // only a real donation, also for an owner (Niels, 29 Dec)
  return {can, paid, check, wait: wait && !can && !check, open: await bannerOpen(env), left: Math.max(0, BANNER_MAX - L.filter(b => ["ask", "busy", "done", "gone"].includes(b.state)).length), last: last ? {state: last.state, why: BANNER_WHY[last.why], k: last.k, t: last.t} : null,
    list: L.filter(b => b.state === "done").map(b => ({k: b.k, id: b.id, ...JSON.parse(b.img)}))};
}
async function banner(req, env, user, out){
  const db = env.DB, now = Date.now(), all = async () => out({ok: true, banner: await bannerState(env, user)}); if (req.method === "GET") return all();
  const t = await req.text(); let b; if (t.length < 900000) try { b = JSON.parse(t); } catch (e) {} if (req.method !== "POST" || !b || typeof b !== "object") return out({ok: false, error: "bad request"}, 400);
  if (b.op === "push"){   // a notice on this device when the banner is ready
    let u; try { u = new URL(String(b.to)); } catch (e) {} if (!u || u.protocol !== "https:" || u.port || u.href.length > 800 || !PUSH_HOST.test(u.hostname)) return out({ok: false, error: "bad request"}, 400);
    await db.batch([db.prepare("INSERT OR REPLACE INTO push (url, user, t) VALUES (?, ?, ?)").bind(u.href, user.id, now), db.prepare("DELETE FROM push WHERE user = ?1 AND url NOT IN (SELECT url FROM push WHERE user = ?1 ORDER BY t DESC LIMIT 5)").bind(user.id)]); return out({ok: true}); }
  if (b.op === "key") return out({ok: true, key: (await pushKey(env)).pub});
  if (b.op === "name"){   // to put in the message on Ko-fi. char: the character on the page when it is theirs, else the one they used last, with its world when somebody else has that name on the other one. name: the Discord name, for who has no character yet
    const u = await db.prepare("SELECT name, handle FROM users WHERE id = ?").bind(user.id).first(), name = String(u.handle || u.name).trim(), n = kofiNorm(name), ok = n.length > 1 && /[\p{L}\p{N}]/u.test(n);
    const c = await db.prepare("SELECT shown, world, EXISTS (SELECT 1 FROM chars o WHERE o.world != c.world AND o.name = c.name AND o.user IS NOT NULL AND o.user != c.user) AS twin FROM chars c WHERE user = ?1 ORDER BY name = ?2 AND world = ?3 DESC, name = ?2 DESC, t DESC LIMIT 1").bind(user.id, plain(b.char, 40).toLowerCase(), plain(b.world, 20)).first();
    if (!ok && !c) return out({ok: false, error: "no name"}, 404);
    await db.prepare("INSERT INTO kofilink (user, name) VALUES (?, ?) ON CONFLICT(user) DO UPDATE SET name = excluded.name").bind(user.id, ok ? n : null).run();
    return out({ok: true, name, char: c ? c.shown + (c.twin ? ` (${c.world[0].toUpperCase() + c.world.slice(1)})` : "") : null}); }
  if (b.op === "code"){   // the code from before the name; codes that are already in a message keep working. No letters or numbers that look alike
    const code = [...crypto.getRandomValues(new Uint8Array(6))].map(x => "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"[x & 31]).join("");
    await db.prepare("INSERT INTO kofilink (user, code) VALUES (?, ?) ON CONFLICT(user) DO UPDATE SET code = COALESCE(code, excluded.code)").bind(user.id, code).run(); const r = await db.prepare("SELECT code FROM kofilink WHERE user = ?").bind(user.id).first(); return r ? out({ok: true, code: "DC-" + r.code}) : out({ok: false, error: "try again"}, 503); }
  if (b.op === "mail"){
    const who = await sha("kofi" + user.id), mail = plain(b.mail, 200).toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(mail)) return out({ok: false, error: "bad address"}, 400);
    const [, tried] = await db.batch([db.prepare("INSERT INTO suggrate (ip, t) VALUES (?, ?)").bind(who, now), db.prepare("SELECT COUNT(*) AS n FROM suggrate WHERE ip = ? AND t > ?").bind(who, now - 36e5)]); if (tried.results[0].n > 5) return out({ok: false, error: "too many"}, 429);
    const h = await hmac(env, "kofi" + mail), r = await db.prepare("UPDATE kofi SET user = ?, mail = NULL, via = 'mail', info = json_set(COALESCE(info, '{}'), '$.chars', json(?)) WHERE mail = ? AND user IS NULL").bind(user.id, JSON.stringify(await linkedChars(env, user.id)), h).run();
    if (!r.meta.changes) await db.batch([db.prepare("DELETE FROM kofiwait WHERE user = ? OR t < ?").bind(user.id, now - KOFI_WAIT), db.prepare("INSERT OR IGNORE INTO kofiwait (mail, user, t) VALUES (?, ?, ?)").bind(h, user.id, now)]); return all(); }
  if (b.op !== "ask") return out({ok: false, error: "bad request"}, 400);
  const name = String(b.name || "").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 20), wish = plain(String(b.wish || "").replace(/[^\p{L}\p{N}\s.,!?'’"&():;+-]/gu, " ").replace(/\s+/g, " "), 300), pic = (/^data:image\/jpeg;base64,(\/9j\/[A-Za-z0-9+\/]+=*)$/.exec(b.pic) || [])[1]; if (wish.length < 5 && !pic) return out({ok: false, error: "no wish"}, 400);
  const s = await bannerState(env, user); if (!s.can) return out({ok: false, error: "not a supporter"}, 403); if (!s.open) return out({ok: false, error: "closed"}, 503);
  const id = rand(16), day = now - 864e5, redo = b.redo === true && s.list.length ? 1 : 0;   // redo: the last banner again, with these comments; else a new one
  const r = await db.prepare(`INSERT INTO banners (id, user, wish, state, t, name, redo) SELECT ?1, ?2, ?3, 'ask', ?4, ?8, ?9 WHERE (SELECT COUNT(*) FROM banners WHERE user = ?2 AND state IN ('ask', 'busy', 'done', 'gone')) < ?5
    AND NOT EXISTS (SELECT 1 FROM banners WHERE user = ?2 AND state IN ('ask', 'busy')) AND (SELECT COUNT(*) FROM banners WHERE user = ?2 AND t > ?6) < 5 AND (SELECT COUNT(*) FROM banners WHERE t > ?6) < ?7`).bind(id, user.id, wish, now, BANNER_MAX, day, BANNER_DAY, name, redo).run();
  if (!r.meta.changes) return out({ok: false, error: s.last && ["ask", "busy"].includes(s.last.state) ? "busy" : s.left ? "too many" : "none left"}, 429);
  if (pic) await db.prepare("INSERT INTO bannerpics (id, part, pic) VALUES (?, 'wish', ?)").bind(id, pic).run();
  const site = /github\.io$/.test(req.headers.get("Origin") || "") ? "https://nilse1337.github.io/Damagecheck-test" : "https://damagecheck.it";
  await tg(env, `🎨 ${user.name}${name ? ` (character ${name})` : ""} asks for ${redo ? "changes to their" : s.list.length ? "another" : "a"} custom banner${pic ? ", with a picture" : ""}\n\n“${tgText(wish, 400) || "only a picture"}”\n\nNothing happens until you approve it: ${site}/admin.html#ads`, "banner"); return all();
}
// an owner judges a wish on the admin page: only a yes starts Claude, with a new key
async function bannerJudge(env, id, yes, out){
  const db = env.DB, B = await db.prepare("SELECT user, wish, redo, EXISTS (SELECT 1 FROM bannerpics WHERE id = banners.id AND part = 'wish') AS pic, EXISTS (SELECT 1 FROM banners d WHERE d.user = banners.user AND d.state = 'done') AS had FROM banners WHERE id = ? AND state = 'ask'").bind(id).first();
  if (!B) return out({ok: false, error: "no such request"}, 404);
  if (!yes){ await db.batch([db.prepare("UPDATE banners SET state = 'no', why = 'owner', done = ? WHERE id = ? AND state = 'ask'").bind(Date.now(), id), db.prepare("DELETE FROM bannerpics WHERE id = ?").bind(id)]); await pushTo(env, B.user).catch(e => console.log("banner", e.message)); return out({ok: true}); }
  if (!await bannerPaid(env, B.user)) return out({ok: false, error: "no donation found for this account"}, 403);
  if (!await bannerOpen(env)) return out({ok: false, error: env.CLAUDE_BANNER_TOKEN ? "custom banners are switched off" : "the secret CLAUDE_BANNER_TOKEN is missing"}, 503);
  const old = B.redo && await db.prepare("SELECT id, wish FROM banners WHERE user = ? AND state = 'done' ORDER BY t DESC LIMIT 1").bind(B.user).first();
  const key = rand(32), hash = await sha(key); if (!(await db.prepare("UPDATE banners SET state = 'busy', key = ?, t = ? WHERE id = ? AND state = 'ask'").bind(hash, Date.now(), id).run()).meta.changes) return out({ok: false, error: "no such request"}, 404);
  const a = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${BANNER_ROUTINE}/fire`, {method: "POST", headers: {"Authorization": `Bearer ${env.CLAUDE_BANNER_TOKEN}`, "anthropic-version": "2023-06-01", "Content-Type": "application/json"},
    body: JSON.stringify({text: JSON.stringify({id, key, wish: B.wish, picture: !!B.pic, redesign: !!B.had, ...(old ? {before: old} : {})})})}).catch(e => ({ok: false, status: e.message}));
  if (a.ok) return out({ok: true});
  console.log("banner", a.status); await db.prepare("UPDATE banners SET state = 'ask', key = NULL WHERE id = ? AND key = ?").bind(id, hash).run(); return out({ok: false, error: `Claude didn't start (${a.status}). The request still waits`}, 502);
}
// for the task: the picture that came with the wish (as long as the key works). For the site: the parts of a finished banner, by an id nobody can guess
async function bannerPic(url, env){
  const [, , , id, part] = url.pathname.split("/"), key = url.searchParams.get("key"), wish = part === "wish";
  const r = await env.DB.prepare(`SELECT p.pic FROM banners b JOIN bannerpics p ON p.id = b.id AND p.part = ?2 WHERE b.id = ?1 AND ${wish ? "b.state = 'busy' AND b.key = ?3" : "b.state = 'done' AND ?3 != ''"}`).bind(String(id), String(part), wish ? await sha(String(key)) : "-").first();
  return r ? new Response(Uint8Array.from(atob(r.pic), c => c.charCodeAt(0)), {headers: {"Content-Type": wish ? "image/jpeg" : "image/webp", "Cache-Control": wish ? "no-store" : "public, max-age=604800", "X-Content-Type-Options": "nosniff"}}) : new Response("", {status: 404});
}
async function bannerDone(req, env, out, ctx){
  const t = await req.text(); let b; if (t.length < 3e6) try { b = JSON.parse(t); } catch (e) {} if (!b || typeof b !== "object") return out({ok: false, error: "bad json or over 3 MB"}, 400);
  const db = env.DB, id = String(b.id || ""), hash = await sha(String(b.key)), B = await db.prepare("SELECT user, (SELECT name FROM users WHERE id = banners.user) AS name FROM banners WHERE id = ? AND key = ? AND state = 'busy'").bind(id, hash).first();
  if (!B) return out({ok: false, error: "this key doesn't work (any more)"}, 403);
  const no = b.state === "no", parts = ["side", "top", ...(b.base ? ["base"] : []), "sky"], img = b.img, n = b.base ? 6 : 3;
  if (no ? !BANNER_WHY[b.why] || b.why === "owner" : b.state !== "done") return out({ok: false, error: `state must be done, or no with why: ${Object.keys(BANNER_WHY).join(", ")}`}, 400);
  if (!no){
    if (!Array.isArray(img) || img.length !== n || !img.every(Number.isInteger) || !(img[0] >= 40 && img[0] <= 400 && img[1] >= 20 && img[1] <= 200 && Math.abs(img[2]) <= 60) || b.base && !(img[3] >= 40 && img[3] <= 400 && img[4] >= 10 && img[4] <= 134 && Math.abs(img[5]) <= 60)) return out({ok: false, error: `img must be ${n} whole numbers: [width 40-400, height 20-200, lift${n > 3 ? ", width, height 10-134, drop" : ""}]`}, 400);
    const bad = parts.find(p => typeof b[p] !== "string" || b[p].length > 600000 || !/^UklGR[A-Za-z0-9+\/]+=*$/.test(b[p]) || atob(b[p].slice(0, 16)).slice(8, 12) !== "WEBP"); if (bad) return out({ok: false, error: bad + " must be a webp picture in base64, at most 440 KB"}, 400);
  }
  const mine = "WHERE id = ? AND key = ? AND state = 'busy'", {results} = await db.prepare("SELECT k FROM banners WHERE user = ? AND k IS NOT NULL").bind(B.user).all(), k = ["mya", "myb", "myc"].find(k => !results.some(r => r.k === k));
  const [r] = await db.batch([...(no ? [db.prepare(`UPDATE banners SET state = 'no', why = ?, done = ?, key = NULL ${mine}`).bind(b.why, Date.now(), id, hash)] : [db.prepare(`UPDATE banners SET state = 'done', k = ?, img = ?, done = ?, key = NULL ${mine}`).bind(k, JSON.stringify({img}), Date.now(), id, hash),
    ...parts.map(p => db.prepare("INSERT OR REPLACE INTO bannerpics (id, part, pic) VALUES (?, ?, ?)").bind(id, p, b[p]))]), db.prepare("DELETE FROM bannerpics WHERE id = ? AND part = 'wish'").bind(id)]);
  if (!r.meta.changes) return out({ok: false, error: "this key doesn't work (any more)"}, 403);
  ctx.waitUntil(Promise.all([pushTo(env, B.user), tg(env, no ? `🎨 The custom banner of ${B.name} was refused: ${BANNER_WHY[b.why]}` : `🎨 The custom banner of ${B.name} is ready. See it on the admin page, Ads`, "banner")]).catch(e => console.log("banner", e.message)));
  return out({ok: true});
}
/* a notice on a phone or computer, also when the site is closed (Web Push, RFC 8030 and 8292). Without contents: sw.js has the words, so nothing about a person goes through the push service.
   The key pair is made here once and kept in hub86 'vapid' */
const PUSH_HOST = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[\w-]+\.notify\.windows\.com)$/;
async function pushKey(env){
  const get = async () => { const r = await env.DB.prepare("SELECT data FROM hub86 WHERE k = 'vapid'").first(); return r && JSON.parse(r.data); }, old = await get(); if (old) return old;
  const p = await crypto.subtle.generateKey({name: "ECDSA", namedCurve: "P-256"}, true, ["sign", "verify"]), d = {pub: b64u(await crypto.subtle.exportKey("raw", p.publicKey)), jwk: await crypto.subtle.exportKey("jwk", p.privateKey)};
  await env.DB.prepare("INSERT OR IGNORE INTO hub86 (k, data, t) VALUES ('vapid', ?, ?)").bind(JSON.stringify(d), Date.now()).run(); return get();
}
async function pushTo(env, user){
  const L = (await env.DB.prepare("SELECT url FROM push WHERE user = ?").bind(user).all()).results; if (!L.length) return;
  const k = await pushKey(env), key = await crypto.subtle.importKey("jwk", k.jwk, {name: "ECDSA", namedCurve: "P-256"}, false, ["sign"]), enc = s => new TextEncoder().encode(s), part = o => b64u(enc(JSON.stringify(o)));
  await Promise.all(L.map(async ({url}) => {
    const body = part({typ: "JWT", alg: "ES256"}) + "." + part({aud: new URL(url).origin, exp: Math.floor(Date.now() / 1e3) + 12 * 3600, sub: "https://damagecheck.it"}), sig = b64u(await crypto.subtle.sign({name: "ECDSA", hash: "SHA-256"}, key, enc(body)));
    const r = await fetch(url, {method: "POST", redirect: "manual", headers: {"Authorization": `vapid t=${body}.${sig}, k=${k.pub}`, "TTL": "604800", "Urgency": "high"}}).catch(() => null);
    if (r && (r.status === 404 || r.status === 410)) await env.DB.prepare("DELETE FROM push WHERE url = ?").bind(url).run();   // that device doesn't want them any more
  }));
}

/* ---------- visitor numbers for the home page of the admin: the Action "Update visitor stats" in Mob-Filer sends a summary (scripts/fetch_stats.mjs there).
   No shared secret: GitHub signs who the Action is (OIDC token), and only that workflow on main is let in. Kept in the answers table hub86, given to admins only (/admin/stats) ---------- */
const GH_OIDC = "https://token.actions.githubusercontent.com", VIS_FLOW = "nilse1337/mob-filer/.github/workflows/stats.yml@refs/heads/main";
async function ghToken(t){
  const [h, b, s] = String(t || "").split("."), raw = x => Uint8Array.from(atob(x.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)), json = x => JSON.parse(new TextDecoder().decode(raw(x)));
  try {
    const c = json(b), now = Date.now() / 1e3, head = json(h); if (head.alg !== "RS256" || c.iss !== GH_OIDC || c.aud !== "damagecheck-auth" || !(c.exp > now) || c.nbf > now + 60) return null;
    const jwk = (await (await fetch(GH_OIDC + "/.well-known/jwks")).json()).keys.find(k => k.kid === head.kid), alg = {name: "RSASSA-PKCS1-v1_5", hash: "SHA-256"};
    const key = await crypto.subtle.importKey("jwk", {kty: jwk.kty, n: jwk.n, e: jwk.e}, alg, false, ["verify"]);
    return await crypto.subtle.verify(alg, key, raw(s), new TextEncoder().encode(h + "." + b)) ? c : null;
  } catch (e) { return null; }
}
async function visitors(req, env, out){
  const c = await ghToken((req.headers.get("Authorization") || "").replace(/^Bearer /, "")); if (!c || String(c.workflow_ref).toLowerCase() !== VIS_FLOW) return out({ok: false, error: "not allowed"}, 403);
  const b = await readSmall(req); if (!b || !b.days || !b.tot || !b.lists) return out({ok: false, error: "bad request"}, 400);
  await env.DB.prepare("INSERT OR REPLACE INTO hub86 (k, data, t) VALUES ('visitors', ?, ?)").bind(JSON.stringify({days: b.days, tot: b.tot, lists: b.lists}), Date.now()).run(); return out({ok: true});
}

/* ---------- announcements: the notices on the site (announce.js), managed on the admin page. One row each, everything in data (JSON). t = version, always goes up ----------
   The ones the site makes itself (ANN_OWN) only have a row once an owner changed something: on/off, for whom, from when until when.
   An own one: title, text and button, plus the look Claude made: html + css, shown in a frame where no script can run, with {{title}}, {{text}} and {{button}} in it.
   next = a newer design that waits for a yes. ask = Claude is busy; it answers through /announce-look with a key that works once, for that announcement only. */
const ANN_OWN = ["xmas", "border", "medal", "thanks", "update", "banner"], ANN_KEY = 2 * 3600e3;
const oneOf = (v, L) => L.includes(v) ? v : L[0], annT = v => Number.isFinite(v) && v > 0 ? Math.round(v) : null;
const annConf = b => ({who: oneOf(b.who, ["all", "in", "out", "new", "char", "admin"]), cls: ["beginner", "warrior", "magician", "bowman", "thief"].filter(c => Array.isArray(b.cls) && b.cls.includes(c)),
  lvMin: cNum(b.lvMin, 200) || null, lvMax: cNum(b.lvMax, 200) || null, dev: oneOf(b.dev, ["all", "pc", "phone"]), from: annT(b.from), to: annT(b.to)});
const annShow = b => ({at: oneOf(b.at, ["open", "scan"]), freq: oneOf(b.freq, ["once", "day", "visit"]), pos: oneOf(b.pos, ["left", "top", "middle", "bottom"]), secs: Math.round(cNum(b.secs, 3600) || 0),
  link: /^(#[\w\/=?&%.,-]{1,300}|https:\/\/[^\s"'<>]{4,300})$/.test(b.link || "") ? b.link : ""});
const annText = b => ({title: plain(b.title, 80), text: plain(b.text, 400), button: plain(b.button, 30)});
const annRow = async (env, id) => { const r = await env.DB.prepare("SELECT data, t FROM announcements WHERE id = ?").bind(id).first(); return r && {t: r.t, d: JSON.parse(r.data)}; };
// change one: f gets the data and returns the new data (or null: leave it). Somebody else saved in between: once more on the new data
async function annEdit(env, id, f){
  for (let i = 0; i < 4; i++){ const r = await annRow(env, id); if (!r) return null; const d = f(r.d); if (!d) return null;
    if ((await env.DB.prepare("UPDATE announcements SET data = ?, t = ? WHERE id = ? AND t = ?").bind(JSON.stringify(d), Math.max(Date.now(), r.t + 1), id, r.t).run()).meta.changes) return d; }
  throw new Error("busy, try again");
}
// for the site: what is on (and what the site makes itself, also when off), without what only the admin page needs
async function announcements(origin, env, out){
  if (!okOrigin(origin)) return out({ok: false, error: "not allowed"}, 403);
  const L = (await env.DB.prepare("SELECT id, data FROM announcements ORDER BY made").all()).results.map(r => ({id: r.id, ...JSON.parse(r.data), next: undefined, ask: undefined}));
  return out({ok: true, list: L.filter(a => ANN_OWN.includes(a.id) || a.on && !(a.to && a.to < Date.now()))});
}
async function announceLook(req, env, out){
  const t = await req.text(); let b; try { b = JSON.parse(t); } catch (e) {} if (t.length > 60000 || !b || typeof b !== "object") return out({ok: false, error: "bad json or over 60 KB"}, 400);
  const hash = await sha(String(b.key)), look = {html: String(b.html || ""), css: String(b.css || ""), w: Math.round(b.w)}, words = annText(b);
  const wrong = !words.title ? "title is missing" : !(look.w >= 220 && look.w <= 640) ? "w must be 220 to 640" : ["{{title}}", "{{text}}"].some(x => !look.html.includes(x)) ? "html needs {{title}} and {{text}}"
    : /<\s*(script|iframe|object|embed|form|input|link|meta|base)\b|\son\w+\s*=|javascript:/i.test(look.html) || /<|@import/i.test(look.css) ? "no scripts, frames, forms, event attributes, @import or < in the css" : null;
  let known = false;
  const d = await annEdit(env, String(b.id), a => { known = !!a.ask && a.ask.key === hash && Date.now() - a.ask.t < ANN_KEY; if (!known || wrong) return null;
    const got = {...words, look}; return {...a, ...(a.look || a.on ? {next: got} : got), ask: null}; });   // the first design goes straight in, unless people see it already
  return d ? out({ok: true}) : out({ok: false, error: known ? wrong : "this key doesn't work (any more)"}, known ? 400 : 403);
}
async function announce(b, env, me, out, log){
  if (!isOwner(env, me.id)) return out({ok: false, error: "only an owner can change announcements"}, 403);
  const id = String(b.id || ""), now = Date.now(), own = ANN_OWN.includes(id), add = (id, d) => env.DB.prepare("INSERT OR IGNORE INTO announcements (id, data, t, made) VALUES (?1, ?2, ?3, ?3)").bind(id, JSON.stringify(d), now).run();
  if (b.op === "new"){
    const id = "a" + rand(9); await add(id, {on: false, ...annConf({}), ...annShow({}), title: "New announcement", text: "", button: ""}); await log("announce", id, "made"); return out({ok: true, id}); }
  if (own) await add(id, {on: true, ...annConf({})});
  if (b.op === "delete"){ if (own) return out({ok: false, error: "this one is part of the site, turn it off instead"}, 400); await env.DB.batch([env.DB.prepare("DELETE FROM announcements WHERE id = ?").bind(id),
    env.DB.prepare("UPDATE announcements SET t = MAX(?, t + 1) WHERE id = (SELECT id FROM announcements LIMIT 1)").bind(now)]); await log("announce", id, "deleted"); return out({ok: true}); }   // the second: open pages see that something changed
  let f, what = b.op, key;
  if (b.op === "on" && typeof b.on === "boolean"){ if (b.on && !own && !((await annRow(env, id)) || {d: {}}).d.text) return out({ok: false, error: "it has no text yet"}, 400); f = a => ({...a, on: b.on}); what = b.on ? "on" : "off"; }
  if (b.op === "save"){ if (!own && !annText(b).title) return out({ok: false, error: "it needs a title"}, 400); if (annT(b.from) && annT(b.to) && b.to <= b.from) return out({ok: false, error: "it ends before it starts"}, 400);
    if (+b.lvMin && +b.lvMax && +b.lvMax < +b.lvMin) return out({ok: false, error: "the highest level is below the lowest"}, 400);
    f = a => ({...a, ...annConf(b), ...(own ? {} : {...annShow(b), ...annText(b)})}); }
  if (b.op === "use" && !own) f = a => a.next ? {...a, ...a.next, next: null} : null;
  if (b.op === "drop" && !own) f = a => ({...a, next: null});
  if (b.op === "ask" && !own){ const wish = plain(b.wish, 1500); if (wish.length < 5) return out({ok: false, error: "tell Claude what you want"}, 400);
    if (!env.CLAUDE_ANNOUNCE_TOKEN || !ANN_ROUTINE) return out({ok: false, error: "Claude isn't connected yet (CLAUDE_ANNOUNCE_TOKEN)"}, 400);
    key = rand(32); const h = await sha(key); f = a => ({...a, ask: {t: now, wish, key: h}}); what = "asked Claude: " + wish; }
  if (!f) return out({ok: false, error: "bad request"}, 400);
  const d = await annEdit(env, id, f); if (!d) return out({ok: false, error: "no such announcement"}, 404);
  if (key){
    const r = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${ANN_ROUTINE}/fire`, {method: "POST", headers: {"Authorization": `Bearer ${env.CLAUDE_ANNOUNCE_TOKEN}`, "anthropic-version": "2023-06-01", "Content-Type": "application/json"},
      body: JSON.stringify({text: JSON.stringify({id, key, wish: d.ask.wish, now: {title: d.title, text: d.text, button: d.button, look: d.look || null}, place: d.pos, link: d.link})})}).catch(e => ({ok: false, status: e.message, json: async () => ({})}));
    const j = await r.json().catch(() => ({}));
    if (!r.ok){ await annEdit(env, id, a => ({...a, ask: null})); return out({ok: false, error: "Claude: " + ((j.error && j.error.message) || r.status)}, 502); }
    await annEdit(env, id, a => a.ask ? {...a, ask: {...a.ask, url: /^https:\/\/claude\.ai\//.test(j.claude_code_session_url) ? j.claude_code_session_url : ""}} : null);
  }
  await log("announce", id, what); return out({ok: true});
}

/* ---------- /levels?world=windia&name=…: every level of a character with the date it got it, from ClassicRank (Premium Partner key) ----------
   Their export is only in the order of their own ids and can't be asked for one name. But the ids run in the order of first_seen, so the id is
   looked up with a few steps between the known marks (CR_MARKS + the table crmarks), once per character; after that it is a single request.
   Answers are kept for 12 hours. Their rules: at most 60 requests a minute, about one a second, and a visible link to classicrank.com on the page. */
const CR = "https://classicrank.com/api/v1", CR_KEEP = 12 * 3600e3, CR_MINUTE = 50, CR_STEPS = 14, CR_PAGE = 1000;
const CR_MARKS = [[1,1791837930],[92733,1792538002],[185456,1792635121],[278183,1792681403],[370934,1792731418],[463640,1792764586],[556404,1792812718],[649111,1792836118],[741838,1792862464],[834553,1792928236],[927288,1792945882],[1020003,1792955872],[1112783,1792972090],[1205503,1792983850],[1298289,1792996969],[1391042,1793011908],[1484025,1793026129],[1576554,1793045593],[1669091,1793082376],[1761849,1793138687],[1854644,1793211906],[1947328,1793297424],[2040006,1793341408],[2132733,1793363212],[2225519,1793382582],[2320305,1793402822],[2411139,1793418221],[2503830,1793438555],[2596438,1793459757],[2689110,1793475721],[2781840,1793492080],[2874590,1793510066],[2967293,1793525642],[3060069,1793541044],[3152736,1793557082],[3245522,1793573049],[3338366,1793591075],[3431056,1793612414],[3523656,1793632881],[3616511,1793649422],[3709515,1793666348],[3801825,1793682848],[3894624,1793699403],[3987339,1793715902],[4080086,1793732225],[4172909,1793749629],[4265555,1793766545],[4358367,1793784361],[4450975,1793803446],[4543823,1793822047],[4636889,1793844307],[4729277,1793866565],[4821870,1793888585],[4914589,1793910305],[5007535,1793933887],[5100469,1793958784],[5192934,1793984646],[5286128,1794014949],[5378187,1794055922],[5470926,1794118862],[5563791,1794189242],[5656687,1794252003],[5749260,1794360662],[5841822,1794388025],[5934569,1794404586],[6027313,1794424023],[6120016,1794473222],[6212787,1794580022],[6305486,1794637142],[6398230,1794691321],[6490921,1794764341],[6583664,1794809761],[6676374,1794834001],[6769108,1794853981],[6861993,1794881941],[6954628,1794911402],[7047275,1794943024],[7140020,1794980522],[7232741,1795080062],[7325479,1795157222],[7418285,1795166643],[7511303,1795174564],[7603797,1795182547],[7696416,1795185604],[7789314,1795197125],[7882119,1795205223],[7974755,1795217701],[8067397,1795239608],[8160080,1795249153],[8252748,1795258684],[8345678,1795270085],[8438246,1795278304],[8530937,1795288806],[8623788,1795297386],[8716769,1795308243],[8809400,1795316703],[8901849,1795331284],[8995514,1795348384],[9087290,1795360625],[9180188,1795378205],[9272898,1795395365],[9365654,1795411322],[9458243,1795425962],[9550987,1795441564],[9643650,1795458665],[9736480,1795470542],[9829790,1795480747],[9922220,1795488726],[10014670,1795497785],[10107987,1795506606],[10200164,1795514703],[10292862,1795523882],[10386025,1795532106],[10478190,1795572002],[10570957,1795582984],[10663828,1795616583],[10756370,1795670043],[10849096,1795741263],[10941888,1795807984],[11035030,1795831029],[11127325,1795845008],[11220114,1795866544],[11312734,1795890423],[11405489,1795907583],[11498329,1795930982],[11590984,1795951983],[11683724,1795973404],[11776381,1795995780],[11869113,1796024343],[11961849,1796049485],[12054717,1796069702],[12147302,1796093403],[12240016,1796115665],[12332731,1796144644],[12425663,1796175185],[12518430,1796199068],[12611014,1796219703],[12703788,1796247368],[12796388,1796273942],[12889147,1796302024],[12982040,1796332142],[13074661,1796360646],[13167336,1796388244],[13260154,1796409123],[13352890,1796435587],[13445492,1796456708],[13538326,1796471526],[13631019,1796486823],[13723778,1796505547],[13816397,1796541006],[13909184,1796600827],[14001848,1796629627],[14094550,1796647147],[14187356,1796672524],[14280086,1796701746],[14372768,1796730903],[14465535,1796751610],[14558466,1796763124],[14650916,1796792283],[14743775,1796812683],[14836864,1796826969],[14929106,1796901192],[15022124,1796982962],[15114689,1797022341],[15207312,1797046102],[15300084,1797068708],[15392763,1797092090],[15485614,1797115352],[15578260,1797137368],[15670916,1797158618],[15763715,1797180889],[15856392,1797202471],[15949186,1797223177],[16042039,1797241600],[16134587,1797258935],[16227360,1797278394],[16320071,1797296952],[16412807,1797312122],[16505481,1797324275],[16598541,1797330518],[16691295,1797340166],[16783641,1797354842],[16877409,1797370157],[16969208,1797387492],[17061943,1797409975],[17154970,1797433597],[17247347,1797456407],[17340330,1797478516],[17433011,1797498601],[17555257,1797532271],[17618319,1797550254],[17711072,1797578804],[17804026,1797613294],[17896815,1797633940],[17989130,1797646965],[18081889,1797668424],[18174666,1797706462],[18267625,1797713674],[18360016,1797721643],[18453603,1797728944],[18545543,1797735086],[18638395,1797742622],[18731750,1797749893],[18823743,1797756613],[18917343,1797764135],[19009415,1797771289],[19102715,1797777603],[19194858,1797785016],[19287279,1797792782],[19380627,1797799203],[19473403,1797806102],[19566394,1797814013],[19659225,1797820526],[19751325,1797826595],[19844304,1797834828],[19936442,1797841155],[20029133,1797847070],[20122063,1797853383],[20215171,1797859826],[20307334,1797865228]];   // [id, first_seen in seconds]
const nap = ms => new Promise(r => setTimeout(r, ms));
const crGet = async (env, path) => { const r = await fetch(CR + path, {headers: {"Authorization": `Bearer ${env.CLASSICRANK_KEY}`, "User-Agent": "LevelHistory/1.0"}});
  if (r.status === 404) return null; if (!r.ok) throw new Error("classicrank " + r.status); return r.text(); };
// room for n requests in this minute? (all visitors together)
async function crRoom(env, n){ const m = Math.floor(Date.now() / 60e3);
  const r = await env.DB.prepare("INSERT INTO crpace (m, n) VALUES (?1, ?2) ON CONFLICT(m) DO UPDATE SET n = n + ?2 WHERE n + ?2 <= ?3").bind(m, n, CR_MINUTE).run();
  return r.meta.changes > 0; }
// the rows of one character out of a page of the export: only its own lines are parsed (a page is about 1 MB)
function crRows(text, name){ const key = `"name":${JSON.stringify(name)},`, L = []; let i = text.indexOf(key);
  while (i >= 0){ const a = text.lastIndexOf("\n", i) + 1, b = text.indexOf("\n", i), end = b < 0 ? text.length : b; try { const o = JSON.parse(text.slice(a, end)); if (o.name === name) L.push(o); } catch (e) {} i = text.indexOf(key, end); }
  return L; }
async function crFindRows(env, world, name, seen){   // seen = its first_seen in seconds
  const near = await env.DB.batch([env.DB.prepare("SELECT id, t FROM crmarks WHERE t < ? ORDER BY t DESC, id DESC LIMIT 1").bind(seen), env.DB.prepare("SELECT id, t FROM crmarks WHERE t > ? ORDER BY t, id LIMIT 1").bind(seen)]);
  const M = [...CR_MARKS, ...near.flatMap(r => r.results.map(x => [x.id, x.t]))], add = [];
  let lo = M.filter(m => m[1] < seen).sort((a, b) => b[0] - a[0])[0] || [0, 0], hi = M.filter(m => m[1] > seen).sort((a, b) => a[0] - b[0])[0] || null;   // it is after lo and before hi
  for (let i = 0; i < CR_STEPS - 2 && (!hi || hi[0] - lo[0] > CR_PAGE); i++){
    // the time says about where; every other step just halves. Never closer to lo than one page, so a good guess is closed off by the next step
    const guess = !hi ? lo[0] + 5000 * 2 ** i : i % 2 || !lo[1] || !isFinite(hi[1]) ? (lo[0] + hi[0]) / 2 : lo[0] + (hi[0] - lo[0]) * (seen - lo[1]) / (hi[1] - lo[1]) - CR_PAGE / 2;
    const at = Math.floor(Math.max(guess, lo[0] + CR_PAGE - 50));
    const t = await crGet(env, `/export?dataset=characters&format=ndjson&world=all&limit=1&after=${at}`); await nap(1000);
    const o = t && t.trim() ? JSON.parse(t.split("\n")[0]) : null, m = o && [o.id, Math.floor(Date.parse(o.first_seen) / 1000)];
    if (!m || hi && m[0] >= hi[0]){ hi = [at + 1, hi ? hi[1] : Infinity]; continue; }   // nobody between here and hi
    if (m[1] === seen){ lo = [Math.max(lo[0], m[0] - CR_PAGE / 2), seen]; break; }      // the same second: right around here
    add.push(m); if (m[1] < seen) lo = m; else hi = m;
  }
  if (add.length) await env.DB.batch(add.map(m => env.DB.prepare("INSERT OR IGNORE INTO crmarks (id, t) VALUES (?, ?)").bind(m[0], m[1])));
  return crRows(await crGet(env, `/export?dataset=level_history&format=ndjson&world=${world}&limit=${CR_PAGE}&after=${lo[0]}`) || "", name);
}
async function levels(origin, url, env, out){
  if (!okOrigin(origin)) return out({ok: false, error: "not allowed"}, 403);
  const world = url.searchParams.get("world"), name = url.searchParams.get("name") || "", now = Date.now();
  if (!["windia", "zenith"].includes(world) || !/^[A-Za-z0-9]{3,12}$/.test(name)) return out({ok: false, error: "bad name"}, 400);
  if (!env.CLASSICRANK_KEY) return out({ok: false, error: "not set up"}, 503);
  const key = world + "/" + name.toLowerCase(), old = await env.DB.prepare("SELECT id, data, t FROM crlevels WHERE k = ?").bind(key).first(), L0 = old && old.data ? JSON.parse(old.data) : [];
  if (old && now - old.t < CR_KEEP) return out({ok: true, levels: L0});
  if (!await crRoom(env, old && old.id ? 2 : CR_STEPS)) return out(L0.length ? {ok: true, levels: L0} : {ok: false, error: "busy"}, L0.length ? 200 : 429);
  const keepIt = (id, L) => env.DB.prepare("INSERT INTO crlevels (k, id, data, t) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(k) DO UPDATE SET id = ?2, data = ?3, t = ?4").bind(key, id, JSON.stringify(L), now).run();
  const c = await crGet(env, `/characters/${name}?world=${world}&fields=name,first_seen`), d = c && JSON.parse(c).data;
  if (!d || !d.first_seen){ await keepIt(null, []); return out({ok: true, levels: []}); }   // not on ClassicRank (any more)
  let R = old && old.id ? crRows(await crGet(env, `/export?dataset=level_history&format=ndjson&world=${world}&limit=1&after=${old.id - 1}`) || "", d.name) : [];
  if (!R.length && !(old && old.id)) R = await crFindRows(env, world, d.name, Math.floor(Date.parse(d.first_seen) / 1000));
  const L = R.map(o => [Date.parse(o.reached_at), +o.level]).filter(x => x[0] > 0 && x[1] >= 1 && x[1] <= 200).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(-220);
  await keepIt(R.length ? R[0].id : null, L); return out({ok: true, levels: L});
}

/* /tracker (login needed): the character you are tracking right now on Maple Classic Tracker, found by your Discord id. They ask
   not to keep a history of the map: nothing of the answer is stored here. Their limit: 300 a minute for everybody together. */
let mctWait = 0;   // after a 429: no new calls before this time
/* &name=…: when you aren't tracking that character, how far it was when the tracker last read it (last: null = not there or hidden). Their limit: 60 a minute.
   They ask to keep an answer at most a day: here 5 minutes in memory, and the page never saves it */
const MCT_LAST = new Map(); let mctLastWait = 0;
async function mctLast(env, name){
  const k = name.toLowerCase(), old = MCT_LAST.get(k); if (old && Date.now() - old.t < 300e3) return old.v;
  if (Date.now() < mctLastWait) return undefined;
  const r = await fetch("https://mapleclassictracker.app/api/v1/characters.json?name=" + encodeURIComponent(name), {headers: {"X-Partner-Key": env.MCT_KEY, "User-Agent": "damagecheck.it/1.0"}});
  if (r.status === 429) mctLastWait = Date.now() + (+r.headers.get("Retry-After") || 60) * 1000;
  if (!r.ok){ console.log("tracker name", r.status); return undefined; }
  const L = ((await r.json()).characters || []).filter(c => String(c.name).toLowerCase() === k), v = L.length === 1 ? {level: L[0].level, exp: L[0].exp, pct: L[0].exp_percent} : null;   // two of that name (one in each world): no telling which
  if (MCT_LAST.size > 500) MCT_LAST.clear(); MCT_LAST.set(k, {t: Date.now(), v}); return v;
}
async function tracker(env, user, name, out){
  if (!env.MCT_KEY) return out({ok: false, error: "not set up"}, 503);
  if (Date.now() < mctWait || (await offKeys(env)).includes("mctexp")) return out({ok: false, error: "paused"}, 503);
  const r = await fetch("https://mapleclassictracker.app/api/partner/current-map", {method: "POST", headers: {"X-Partner-Key": env.MCT_KEY, "Content-Type": "application/json", "User-Agent": "damagecheck.it/1.0"}, body: JSON.stringify({discord_id: String(user.id)})});
  if (r.status === 429) mctWait = Date.now() + (+r.headers.get("Retry-After") || 60) * 1000;
  if (!r.ok){ console.log("tracker", r.status); return out({ok: false, error: "tracker " + r.status}, 502); }
  const d = await r.json(), last = /^[A-Za-z0-9]{3,12}$/.test(name) && !(d.playing && String(d.character).toLowerCase() === name.toLowerCase()) ? await mctLast(env, name).catch(() => undefined) : undefined;
  return out(d.playing ? {ok: true, playing: true, name: d.character, level: d.level, exp: d.exp, pct: d.exp_percent, map: d.map && d.map.id, at: Date.parse(d.at), last} : {ok: true, playing: false, last});
}

const crMark = G => (/\/(\d+)-(\d+)-(\d+)-(\d+)@/.exec(G.emblem) || []).slice(1).map(Number);
/* /char?world=windia&name=…: a character as ClassicRank has it now, with the names of its items and its guild (both only given with the key) */
async function charNow(origin, url, env, out){
  if (!okOrigin(origin)) return out({ok: false, error: "not allowed"}, 403);
  const world = url.searchParams.get("world"), name = url.searchParams.get("name") || "";
  if (!["windia", "zenith"].includes(world) || !/^[A-Za-z0-9]{3,12}$/.test(name)) return out({ok: false, error: "bad name"}, 400);
  if (!env.CLASSICRANK_KEY) return out({ok: false, error: "not set up"}, 503);
  if (!await crRoom(env, 1)) return out({ok: false, error: "busy"}, 429);
  const c = await crGet(env, `/characters/${name}?world=${world}&fields=all`), d = c && JSON.parse(c).data, G = d && d.guild;
  return out({ok: true, char: d ? {name: d.name, level: d.level, job: d.job, family: d.family, fame: d.fame, guild: G && G.name ? {name: G.name, mark: crMark(G)} : null, gear: Object.fromEntries(Object.entries(d.gear || {}).filter(([, g]) => g && g.name).map(([k, g]) => [k, g.name]))} : null});
}

/* ---------- /guild {world, name}: your guild on 86Hub and the guilds that take members (what the page gets: top of src/guild.js) ----------
   You are found in the member lists by the Discord id of your session here, so only you get your own payment. Discord ids never go to the page.
   Every answer of 86Hub is kept in hub86 for 10 minutes (theirs can be 10 minutes old too), shared by all visitors. Their limit: 60 calls a minute.
   shortcut: every visit reads all member lists; from about 100 guilds on, give the members a table of their own */
const HUB = "https://api.86hub.app/api/public/v1", HUB_KEEP = 10 * 60e3, HUB_CALLS = 30;
async function hubGet(env, paths, left){   // {path: answer, or null when 86Hub has no such part for that guild} · left.n = calls this visit may still make
  const now = Date.now(), {results} = await env.DB.prepare("SELECT k, data, t FROM hub86 WHERE k IN (SELECT value FROM json_each(?))").bind(JSON.stringify(paths)).all(), R = {}, old = {};
  results.forEach(r => { old[r.k] = r; R[r.k] = r.data ? JSON.parse(r.data) : null; });
  const go = paths.filter(k => !old[k] || now - old[k].t > HUB_KEEP).sort((a, b) => (old[a] ? old[a].t : 0) - (old[b] ? old[b].t : 0)).slice(0, left.n); left.n -= go.length;
  await Promise.all(go.map(async k => {
    // whoever moves the time on asks 86Hub, the others get the old answer meanwhile
    if (old[k] && !(await env.DB.prepare("UPDATE hub86 SET t = ? WHERE k = ? AND t = ?").bind(now, k, old[k].t).run()).meta.changes) return;
    let data; try { const r = await fetch(HUB + k, {headers: {"X-API-Key": env.HUB86_KEY, "Accept": "application/json", "User-Agent": "damagecheck.it/1.0"}}); if (r.ok) data = await r.json(); else if (r.status === 404) data = null; else console.log("86hub", r.status, k); } catch (e) {}
    if (data === undefined){ if (old[k]) await env.DB.prepare("UPDATE hub86 SET t = ? WHERE k = ?").bind(now - HUB_KEEP + 60e3, k).run(); return; }   // no answer: the old one stays, again in a minute
    R[k] = data; await env.DB.prepare("INSERT INTO hub86 (k, data, t) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET data = ?2, t = ?3").bind(k, data && JSON.stringify(data), now).run(); }));
  return R;
}
const hubMark = p => { const e = p && p.emblem; return e ? [e.background, e.backgroundColor, e.mark, e.markColor] : null; };   // Classic World's own numbers (86Hub changed to those on 24 Dec); emblem above is for pages from before 25 Dec
async function guild(req, env, user, out){
  let b; try { b = await req.json(); } catch (e) { b = null; } b = b || {}; const low = x => String(x || "").toLowerCase(), world = low(b.world), name = low(b.name);
  if (!["windia", "zenith"].includes(world)) return out({ok: false, error: "bad world"}, 400);
  if (!env.HUB86_KEY) return out({ok: false, error: "not set up"}, 503);
  const left = {n: HUB_CALLS}, list = "/guilds?size=200", all = (await hubGet(env, [list], left))[list]; if (!all) return out({ok: false, error: "86Hub didn't answer"}, 502);
  const G = all.items || [], mem = g => `/guilds/${g.id}/members?size=200`, prof = g => `/guilds/${g.id}`, here = G.filter(g => low(g.world) === world);
  // the emblem as [sign, background] pictures; maplestory.io can also put them together, but that takes it minutes the first time
  const wz = (dir, id, c) => id ? [`https://maplestory.io/api/wz/img/GMS/83/UI/GuildMark.img/${dir}/${String(+id).padStart(8, "0")}/${+c}`] : [];
  const pic = p => { const e = p && p.emblem; return e ? [...wz("Mark/" + {2: "Animal", 3: "Plant", 4: "Pattern", 5: "Letter", 9: "Etc"}[Math.floor(e.mark / 1000)], e.mark, e.markColor), ...wz("BackGround", e.background, e.backgroundColor)] : []; };
  let st = "login", mine = null, guilds = [];
  if (user){
    const M = await hubGet(env, G.map(mem), left);
    // v 2: only the guild of the character on your page, also when 86Hub doesn't know it's yours (then without the payment). Pages from before 25 Dec: that character first, then your
    // highest one in this world, then in the other
    const all = G.flatMap(g => ((M[mem(g)] || {}).items || []).map(m => ({g, m, own: !!m.discordId && String(m.discordId) === String(user.id)}))), here2 = all.filter(x => low(x.g.world) === world && low(x.m.name) === name);
    const me = b.v === 2 ? here2.find(x => x.own) || here2[0] : all.filter(x => x.own).map(({g, m}) => ({g, m, own: true, s: (low(g.world) === world ? 2000 : 0) + (low(m.name) === name ? 1000 : 0) + (m.level || 0)})).sort((x, y) => y.s - x.s)[0];
    if (!me && G.some(g => M[mem(g)] === undefined)) return out({ok: false, error: "86Hub didn't answer"}, 502);   // a list is missing: "not registered" would be a guess
    const own = all.filter(x => x.own); guilds = [...new Set(own.map(x => x.g.name))]; st = me ? "ok" : b.v === 2 && own.length ? "none" : "link";
    if (me){
      const {g, m} = me, sub = x => `/guilds/${g.id}/${x}`, F = await hubGet(env, [prof(g), sub("history"), sub("stats"), ...(me.own ? [sub("contributions?size=200")] : [])], left);
      const p = F[prof(g)] || {}, pr = p.profile || {}, mo = ((F[sub("stats")] || {}).months || []).find(x => String(x.month).slice(0, 7) === new Date().toISOString().slice(0, 7)), stats = F[sub("stats")], c = F[sub("contributions?size=200")], pay = c && (c.members || []).find(x => x.name === m.name);
      mine = {id: g.id, name: g.name, world: g.world, url: g.url, emblem: pic(p), mark: hubMark(p), master: g.master, n: g.memberCount, me: m.name, lv0: m.level, rank: m.rank || "Member", joined: stats ? mo ? mo.joined : 0 : null, left: stats ? mo ? mo.left : 0 : null, lv: pr.minLevel, desc: pr.description,
        news: ((F[sub("history")] || {}).events || []).map(e => [e.at, e.text]).sort((x, y) => x[0] < y[0] ? 1 : -1).map(e => e[1])[0] || null, paid: !c || !c.enabled ? "off" : !pay ? null : pay.exempt ? "exempt" : !!pay.paid, ...(c && c.enabled ? {fee: c.monthlyFee, reset: c.nextReset} : {}), mem: M[mem(g)].items.map(x => [x.name, x.level, x.job || "Unknown job", x.rank || "Member"])};
    }
  }
  const P = await hubGet(env, here.map(prof), left);
  const open = here.filter(g => !(mine && mine.id === g.id)).map(g => ({g, p: P[prof(g)]})).filter(x => x.p && x.p.profile && x.p.profile.recruitment === "OPEN")
    .map(({g, p}) => ({id: g.id, name: g.name, url: g.url, emblem: pic(p), mark: hubMark(p), n: g.memberCount, lv: p.profile.minLevel, jobs: p.profile.jobs || [], desc: p.profile.description}));
  return out({ok: true, st, guild: mine, guilds, open, hub: Object.fromEntries(here.map(g => [g.name, g.url]))});
}

/* ---------- /rivals {world}: 86Hub's guilds of a world by average gear score, best first ----------
   {ok, guilds: [{name, url, mark, avg, n: members with a score, of: all members}], more: the guilds without a score, most members first}. 86Hub has the guilds and their members but no gear score (its OpenAPI file, 25 Dec), so the scores
   are the ones of our character pages. One member with a score is enough for a place (Niels, 25 Dec: no minimum, no maximum) */
async function rivals(req, env, out){
  const b = await readSmall(req), world = String(b && b.world || "").toLowerCase(); if (!["windia", "zenith"].includes(world)) return out({ok: false, error: "bad world"}, 400);
  if (!env.HUB86_KEY) return out({ok: false, error: "not set up"}, 503);
  const left = {n: HUB_CALLS}, list = "/guilds?size=200", mem = g => `/guilds/${g.id}/members?size=200`, low = x => String(x).toLowerCase(), all = (await hubGet(env, [list], left))[list]; if (!all) return out({ok: false, error: "86Hub didn't answer"}, 502);
  const H = (all.items || []).filter(g => low(g.world) === world), M = await hubGet(env, H.map(mem), left), S = new Map((await charRows(env, null, world, null)).filter(c => c.score > 0).map(c => [low(c.name), c.score]));
  const A = H.map(g => ({g, L: ((M[mem(g)] || {}).items || []).map(m => S.get(low(m.name))).filter(Boolean)})), P = await hubGet(env, H.map(g => `/guilds/${g.id}`), left);
  const R = A.map(({g, L}) => ({name: g.name, url: g.url, mark: hubMark(P[`/guilds/${g.id}`]), n: L.length, of: g.memberCount, avg: L.length ? Math.round(L.reduce((x, y) => x + y, 0) / L.length) : null}));
  return out({ok: true, guilds: R.filter(g => g.n).sort((x, y) => y.avg - x.avg), more: R.filter(g => !g.n).sort((x, y) => y.of - x.of)});
}

/* ---------- suggestions from the site's form: judged on the admin page (Requests tab), and once accepted the sender gets one thank-you on the site.
   Who sent it: the logged-in account (from the session, not what the page says) and the random id only the sending browser gets back.
   The character name is typed by the visitor, so it is only shown to the admin and never decides who gets the thank-you. ---------- */
const TOPICS = [["scanner", "Scanner & import", /\b(scan\w*|ocr|screenshots?|import\w*|camera|photos?|misread\w*|recogni\w*)\b/gi],
  ["damage", "Damage & accuracy", /\b(damage|dmg|accuracy|acc|hits?|crit\w*|formulas?|skills?|avoid\w*|magic|attacks?|dps)\b/gi],
  ["monsters", "Monsters & maps", /\b(monsters?|mobs?|maps?|spawns?|drops?|exp|mesos?|train\w*|grind\w*|boss\w*|farm\w*)\b/gi],
  ["gear", "Gear & prices", /\b(gear|equip\w*|items?|scroll(s|ed|ing)?|upgrades?|weapons?|armou?rs?|prices?|market|stars?|arrows?|potions?)\b/gi],
  ["quests", "Quests", /\bquest\w*/gi],
  ["design", "Design & layout", /\b(design|layout|colou?rs?|themes?|dark|light|buttons?|fonts?|mobile|phone|tablet|tiles?|languages?|translat\w*)\b/gi],
  ["account", "Account & characters", /\b(accounts?|log ?in|discord|sync\w*|sav(e|ed|ing)|history|characters?|profiles?)\b/gi],
  ["api", "API keys", /(?!)/g],   // sent from the page api/ (apiKey below), never guessed from words. Accepted = the sender can make a key; declined afterwards = the key stops
  ["help", "Asked for help", /(?!)/g],   // from the inbox (help below)
  ["bug", "Problem reports", /(?!)/g],   // sent as one (suggest, kind "bug"); the reward for a right one is the accepted medal, as with a suggestion
  ["contact", "Contact messages", /(?!)/g],   // the plain contact form (suggest, kind "contact")
  ["party", "Flagged players", /(?!)/g],   // by a party leader (partyReport); about = the account of who was reported, only for admins
  ["social", "Maple Leaf reports", /(?!)/g],   // a reported post (social, op "report")
  ["other", "Other", null]];
const topicList = () => TOPICS.map(([k, name]) => ({k, name}));
// feedback from Quester (the quest planner, feedback.js there): the same table with site = "quester"; its topic is the part of the site the sender picked. No thank-you on damagecheck.it
const QUESTER_PARTS = [["quests", "Pick quests"], ["route", "Route"], ["supplies", "Supplies"], ["here", "Where am I?"], ["scan", "Scan game"], ["sync", "Sync quests"], ["account", "Login & My Profile"], ["other", "Something else"]];
const questerList = () => QUESTER_PARTS.map(([k, name]) => ({k, name}));
const topicOf = s => TOPICS.map(([k, , re]) => [k, re ? (s.match(re) || []).length : 0.5]).sort((a, b) => b[1] - a[1])[0][0];   // most matching words; none = other
const plain = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, "").trim().slice(0, n);
// an account is deleted: its medals, invites and claimed characters go, its suggestions stay without a name
const forget = (env, id) => ["UPDATE kofi SET user = NULL, info = NULL, ok = COALESCE(ok, 0) WHERE user = ?", "DELETE FROM kofiwait WHERE user = ?", "DELETE FROM kofilink WHERE user = ?", "DELETE FROM bannerpics WHERE id IN (SELECT id FROM banners WHERE user = ?)", "DELETE FROM banners WHERE user = ?", "DELETE FROM push WHERE user = ?", "DELETE FROM spotpics WHERE id IN (SELECT id FROM spots WHERE user = ?)", "DELETE FROM spots WHERE user = ?", "DELETE FROM letters WHERE sugg IN (SELECT id FROM suggestions WHERE user = ?)", "UPDATE suggestions SET user = NULL, uname = NULL, char = NULL, sender = NULL WHERE user = ?", "UPDATE suggestions SET about = NULL WHERE about = ?", "DELETE FROM pclear WHERE user = ?", "DELETE FROM apikeys WHERE user = ?", "DELETE FROM medals WHERE user = ?", "DELETE FROM charfree WHERE user = ?", "DELETE FROM invited WHERE by = ?", ...mlForget("SELECT 'c:' || world || '/' || name FROM chars WHERE user = ?1"), "DELETE FROM charlevels WHERE EXISTS (SELECT 1 FROM chars c WHERE c.world = charlevels.world AND c.name = charlevels.name AND c.user = ?)", "DELETE FROM chars WHERE user = ?", ...ML_FORGET].map(q => env.DB.prepare(q).bind(id));
async function readSmall(req){ const t = await req.text(); if (t.length > 12000) return null; try { const b = JSON.parse(t); return b && typeof b === "object" ? b : null; } catch (e) { return null; } }
async function suggest(req, env, user, origin, out){
  const b = await readSmall(req), msg = plain(b && b.msg, 2000), now = Date.now(), qu = !!b && b.app === "quester", ct = !qu && !!b && b.kind === "contact";
  // the contact form: {} gives the public key of Cloudflare's spam filter, a message needs the proof the filter gave the page. Opened on Advertise (ad): we must be able to answer
  if (ct && b.msg === undefined) return env.TURNSTILE_SITEKEY && env.TURNSTILE_SECRET ? out({ok: true, sitekey: env.TURNSTILE_SITEKEY}) : out({ok: false, error: "not set up"}, 503);
  if (ct && b.ad && plain(b.from, 80).length < 2) return out({ok: false, error: "no sender"}, 400);
  if (msg.length < 10) return out({ok: false, error: "no message"}, 400);
  // at most 5 an hour from one address and 200 a day in all; the address is only kept (hashed) for that hour
  const ip = await sha("sugg" + (req.headers.get("CF-Connecting-IP") || "?")), id = rand(16);
  await env.DB.prepare("DELETE FROM suggrate WHERE t < ?").bind(now - 36e5).run();
  const c = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM suggrate WHERE ip = ?) AS one, (SELECT COUNT(*) FROM suggestions WHERE t > ?) AS every").bind(ip, now - 864e5).first();
  if (c.one >= 5 || c.every >= 200) return out({ok: false, error: "too many"}, 429);
  if (ct && !await tsOk(env, req, b.token)) return out({ok: false, error: "spam filter"}, 403);
  await env.DB.batch([env.DB.prepare("INSERT INTO suggrate (ip, t) VALUES (?, ?)").bind(ip, now),
    env.DB.prepare("INSERT INTO suggestions (id, user, uname, char, sender, msg, topic, site, status, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'new', ?)").bind(id, user ? user.id : null, user ? user.name : null,
      plain(b.char, 60) || null, plain(b.from, 80) || null, msg, qu ? (QUESTER_PARTS.some(x => x[0] === b.part) ? b.part : "other") : ct ? "contact" : b.kind === "bug" ? "bug" : topicOf(msg), qu ? "quester" : /damagecheck\.it$/.test(origin) ? "live" : "test", now)]);
  if (ct) await tg(env, `${b.ad ? "📢 Question about an ad" : "📥 Inbox, new message"}\n\nFrom: ${user ? `${user.name} (Discord ${user.id})` : "someone not logged in"}${b.from ? `\nE-mail or Discord in the form: ${tgText(b.from, 80)}` : ""}\n\n“${tgText(msg, 2000)}”\n\n${user ? "Answer" : "See it"}: https://damagecheck.it/admin.html#requests`, "contact");
  // a problem or suggestion from the site's own form already reaches Telegram through the relay (/note); Quester's doesn't
  if (qu) await tg(env, `💡 Quester suggestion from ${user ? user.name : plain(b.from, 80) || "someone not logged in"}\n\n“${tgText(msg, 600)}”`, "quester");
  return out({ok: true, id});
}
// {ids: the ids this browser has}: its accepted suggestions, plus those of the logged-in account, not thanked yet. {seen: ids}: the thank-you was shown
async function thanks(req, env, user, out){
  const b = await readSmall(req) || {}, list = v => (Array.isArray(v) ? v : []).filter(x => typeof x === "string" && /^[\w-]{22}$/.test(x)).slice(0, 20), marks = L => L.map(() => "?").join(",");
  const seen = list(b.seen), ids = list(b.ids);
  if (seen.length){ await env.DB.prepare(`UPDATE suggestions SET seen = ? WHERE status = 'accepted' AND seen IS NULL AND id IN (${marks(seen)})`).bind(Date.now(), ...seen).run(); return out({ok: true}); }
  const {results} = await env.DB.prepare(`SELECT id, user, topic, EXISTS (SELECT 1 FROM letters WHERE sugg = suggestions.id AND admin = 1 AND readt IS NULL) AS letter FROM suggestions WHERE status = 'accepted' AND seen IS NULL AND site IS NOT 'quester' AND topic IS NOT 'ads' AND topic IS NOT 'api' AND topic IS NOT 'help' AND topic IS NOT 'contact' AND topic IS NOT 'party' AND topic IS NOT 'social' AND (user = ? OR id IN (${marks(ids)})) ORDER BY t LIMIT 20`).bind(user ? user.id : "", ...ids).all();
  return out({ok: true, thanks: results.map(r => r.id), bug: results.every(r => r.topic === "bug"), letter: !!user && results.some(r => r.letter && r.user === user.id)});   // letter: there is an unread personal message with it, in the inbox
}
// the inbox: the conversations an admin started about a suggestion, only those of the logged-in account. {seen: id}: read up to this message; {to: suggestion, msg}: write back
async function inbox(req, env, user, out){
  const b = await readSmall(req) || {}, now = Date.now(), mine = "sugg IN (SELECT id FROM suggestions WHERE user = ?)";
  if (b.seen !== undefined){ await env.DB.prepare(`UPDATE letters SET readt = ? WHERE admin = 1 AND readt IS NULL AND id <= ? AND ${mine}`).bind(now, +b.seen || 0, user.id).run(); return out({ok: true}); }
  if (b.to !== undefined){
    const to = String(b.to), msg = plain(b.msg, 2000); if (!msg) return out({ok: false, error: "no message"}, 400);
    if (!await env.DB.prepare("SELECT 1 FROM suggestions WHERE id = ? AND user = ? AND topic IS NOT 'kofi' AND (topic = 'ads' OR EXISTS (SELECT 1 FROM letters WHERE sugg = suggestions.id AND admin = 1))").bind(to, user.id).first()) return out({ok: false, error: "no such conversation"}, 404);
    if ((await env.DB.prepare(`SELECT COUNT(*) AS n FROM letters WHERE admin = 0 AND t > ? AND ${mine}`).bind(now - 36e5, user.id).first()).n >= 10) return out({ok: false, error: "too many"}, 429);
    await env.DB.prepare("INSERT INTO letters (sugg, admin, msg, t) VALUES (?, 0, ?, ?)").bind(to, msg, now).run();
    await tg(env, `✉️ ${user.name} answered in the inbox\n\n“${tgText(msg, 600)}”`, "inbox"); return out({ok: true});
  }
  // a request for an ad is a conversation from the start, anything else once there is a message
  const L = await withLetters(env.DB, "WHERE user = ? AND (topic = 'ads' OR EXISTS (SELECT 1 FROM letters WHERE sugg = suggestions.id)) ORDER BY COALESCE((SELECT MAX(t) FROM letters WHERE sugg = suggestions.id), t) DESC LIMIT 50", user.id);
  const A = L.some(s => s.topic === "ads") ? (await env.DB.prepare("SELECT s.id, s.weeks, s.state, s.til, p.pic FROM spots s LEFT JOIN spotpics p ON p.id = s.id WHERE s.user = ?").bind(user.id).all()).results : [], spot = id => { const a = A.find(x => x.id === id); return a && {weeks: a.weeks, price: SPOT_PRICE[a.weeks], state: a.state, til: a.til, pic: a.pic}; };
  return out({ok: true, talks: L.map(s => ({id: s.id, msg: s.msg, status: ["help", "contact", "party"].includes(s.topic) ? "new" : s.status, ad: s.topic === "ads", spot: spot(s.id), api: s.topic === "api", kofi: s.topic === "kofi", t: s.t, letters: s.letters.map(l => ({id: l.id, admin: l.admin, msg: l.msg, t: l.t, fresh: !!l.admin && !l.readt}))}))});
}
// the proof Cloudflare's spam filter (Turnstile) gave the page; it works once
const tsOk = async (env, req, token) => (await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {method: "POST", headers: {"Content-Type": "application/json"},
  body: JSON.stringify({secret: env.TURNSTILE_SECRET, response: String(token || ""), remoteip: req.headers.get("CF-Connecting-IP") || undefined})}).then(r => r.json()).catch(() => ({}))).success === true;
// "Ask for help" at the bottom of the inbox: straight to Niels's Telegram, and kept as a request so an admin can answer in that same inbox.
// {}: the public key for Cloudflare's spam filter (Turnstile); {msg, token}: the message with the proof the filter gave the page, which works once
async function help(req, env, user, origin, out){
  if (!env.TURNSTILE_SITEKEY || !env.TURNSTILE_SECRET) return out({ok: false, error: "not set up"}, 503);
  const b = await readSmall(req) || {}, now = Date.now(); if (b.msg === undefined) return out({ok: true, sitekey: env.TURNSTILE_SITEKEY});
  const msg = plain(b.msg, 2000); if (!msg) return out({ok: false, error: "no message"}, 400);
  if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM suggestions WHERE user = ? AND topic = 'help' AND t > ?").bind(user.id, now - 36e5).first()).n >= 3) return out({ok: false, error: "too many"}, 429);
  if (!await tsOk(env, req, b.token)) return out({ok: false, error: "spam filter"}, 403);
  await env.DB.prepare("INSERT INTO suggestions (id, user, uname, msg, topic, site, status, t) VALUES (?, ?, ?, ?, 'help', ?, 'new', ?)").bind(rand(16), user.id, user.name, msg, /damagecheck\.it$/.test(origin) ? "live" : "test", now).run();
  await tg(env, `🆘 ${user.name} asks for help (Discord ${user.id})\n\n“${tgText(msg, 2000)}”\n\nAnswer: https://damagecheck.it/admin.html#requests`, "help");
  return out({ok: true});
}
// suggestions with their conversation, oldest message first
async function withLetters(db, where, ...bind){
  const [S, L] = (await db.batch([db.prepare("SELECT * FROM suggestions " + where).bind(...bind), db.prepare(`SELECT * FROM letters WHERE sugg IN (SELECT id FROM suggestions ${where}) ORDER BY id`).bind(...bind)])).map(r => r.results), by = {};
  for (const l of L) (by[l.sugg] = by[l.sugg] || []).push(l);
  return S.map(s => ({...s, ai: s.ai ? {...JSON.parse(s.ai), key: undefined} : null, letters: by[s.id] || []}));
}
/* "Send to Claude" on a request: the Worker starts a Claude task with the request, the owner's comment and whether it may go live. suggestions.ai (JSON) =
   {t, comment, live, state: busy | live | test | pr | none | stuck, url, text, done}. Claude reports through /request-done with a key that works once.
   The player's text is untrusted: it goes along under its own name, and the task is told that only comment and live come from the owner. */
const AI_KEEP = 24 * 3600e3, AI_BUSY = 3 * 3600e3;   // how long the key works; after AI_BUSY without an answer it can be sent again
async function askClaude(b, env, me, out, log){
  if (!isOwner(env, me.id)) return out({ok: false, error: "only an owner can send a request to Claude"}, 403);
  if (!env.CLAUDE_REQUEST_TOKEN) return out({ok: false, error: "Claude isn't connected yet (CLAUDE_REQUEST_TOKEN)"}, 400);
  const db = env.DB, id = String(b.request || ""), now = Date.now(), [r] = await withLetters(db, "WHERE id = ?", id); if (!r) return out({ok: false, error: "no such suggestion"}, 404);
  const key = rand(32), hash = await sha(key), live = b.live === true, comment = plain(b.comment, 3000), ai = {t: now, comment, live, state: "busy", key: hash}, was = r.ai;
  if (!(await db.prepare("UPDATE suggestions SET ai = ?1 WHERE id = ?2 AND (ai IS NULL OR json_extract(ai, '$.state') != 'busy' OR json_extract(ai, '$.t') < ?3)").bind(JSON.stringify(ai), id, now - AI_BUSY).run()).meta.changes)
    return out({ok: false, error: "Claude is already working on it"}, 409);
  const text = JSON.stringify({id, key, site: r.site === "quester" ? "quester" : "damagecheck", live, comment, request: r.msg, topic: ((r.site === "quester" ? QUESTER_PARTS : TOPICS).find(x => x[0] === r.topic) || [])[1],
    talk: r.letters.slice(-10).map(l => ({from: l.admin ? "Damage Check" : "player", msg: l.msg})), before: was && was.state !== "busy" ? {state: was.state, text: was.text, url: was.url, comment: was.comment} : null});
  const a = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${REQ_ROUTINE}/fire`, {method: "POST", headers: {"Authorization": `Bearer ${env.CLAUDE_REQUEST_TOKEN}`, "anthropic-version": "2023-06-01", "Content-Type": "application/json"},
    body: JSON.stringify({text})}).catch(e => ({ok: false, status: e.message, json: async () => ({})}));
  const j = await a.json().catch(() => ({})), mine = "WHERE id = ? AND json_extract(ai, '$.key') = ?";
  if (!a.ok){ await db.prepare(`UPDATE suggestions SET ai = ? ${mine}`).bind(was ? JSON.stringify(was) : null, id, hash).run(); return out({ok: false, error: "Claude: " + ((j.error && j.error.message) || a.status)}, 502); }
  if (/^https:\/\/claude\.ai\//.test(j.claude_code_session_url)) await db.prepare(`UPDATE suggestions SET ai = json_set(ai, '$.run', ?) ${mine}`).bind(j.claude_code_session_url, id, hash).run();
  await log("claude", id, (live ? "sent to Claude, may go live" : "sent to Claude") + (comment ? ": " + comment : ""));
  return out({ok: true, ai: (await withLetters(db, "WHERE id = ?", id))[0].ai});
}
async function requestDone(req, env, out){
  const b = await readSmall(req) || {}, id = String(b.id || ""), hash = await sha(String(b.key)), bad = {ok: false, error: "this key doesn't work (any more)"};
  const r = await env.DB.prepare("SELECT ai FROM suggestions WHERE id = ? AND json_extract(ai, '$.key') = ?").bind(id, hash).first(), ai = r && JSON.parse(r.ai);
  if (!ai || Date.now() - ai.t > AI_KEEP) return out(bad, 403);
  const text = plain(b.text, 600); if (!["live", "test", "pr", "none", "stuck"].includes(b.state) || !text) return out({ok: false, error: "state must be live, test, pr, none or stuck, and text can't be empty"}, 400);
  const url = /^https:\/\/github\.com\/nilse1337\/[\w.\/-]{1,120}$/i.test(b.url) ? b.url : "";
  const done = await env.DB.prepare("UPDATE suggestions SET ai = ? WHERE id = ? AND json_extract(ai, '$.key') = ?").bind(JSON.stringify({...ai, key: undefined, state: b.state, text, url, done: Date.now()}), id, hash).run();
  if (done.meta.changes) await tg(env, `🤖 Claude finished a request: ${b.state}\n${tgText(text, 400)}${url ? "\n" + url : ""}`, "claude");
  return done.meta.changes ? out({ok: true}) : out(bad, 403);
}

/* ---------- the last run of every GitHub Action in SWITCHES, looked up every 15 minutes for the admin page (table runs). When one failed, a Claude task finds out why:
   it answers through /run-done with a key that works once, and Niels gets the cause on Telegram. ask = when Claude was asked, state = busy | done | none (no answer) | off (not connected).
   An Action that keeps failing is looked into once a day, one that worked in between at most once per 3 hours. ---------- */
const RUN_CRON = "7,22,37,52 * * * *", RUN_BAD = ["failure", "timed_out", "startup_failure"], RUN_BUSY = 3 * 3600e3;
const runMsg = (s, url, text) => `❌ Action failed: ${s.name} (${s.group})\n${text}\n${url}`;
async function runWatch(env){
  const db = env.DB, now = Date.now(), was = (await db.prepare("SELECT * FROM runs").all()).results;
  for (const s of SWITCHES) if (s.run) try {
    const [repo, file] = s.run.split("/"), get = h => fetch(`https://api.github.com/repos/nilse1337/${repo}/actions/workflows/${file}.yml/runs?branch=main&status=completed&per_page=5`, {headers: {"User-Agent": "damagecheck-admin", "Accept": "application/vnd.github+json", ...h}});
    let r = env.GH_TOKEN ? await get({"Authorization": `Bearer ${env.GH_TOKEN}`}) : await get(); if (!r.ok && env.GH_TOKEN) r = await get();   // the repositories are public, the token only gives more requests
    if (!r.ok) throw new Error("GitHub " + r.status);
    const x = (await r.json()).workflow_runs.find(x => !["cancelled", "skipped"].includes(x.conclusion)), old = was.find(o => o.k === s.k) || {}; if (!x) continue;
    const run = x.id + "." + x.run_attempt, fresh = run !== old.run;
    if (fresh) await db.prepare("INSERT INTO runs (k, run, t, res, url) VALUES (?, ?, ?, ?, ?) ON CONFLICT(k) DO UPDATE SET run = excluded.run, t = excluded.t, res = excluded.res, url = excluded.url").bind(s.k, run, Date.parse(x.run_started_at), x.conclusion, x.html_url).run();
    if (RUN_BAD.includes(x.conclusion) && (fresh ? now - (old.ask || 0) > (RUN_BAD.includes(old.res) ? 24 * 3600e3 : RUN_BUSY) : old.state === "off" && env.CLAUDE_ACTIONS_TOKEN)) await runAsk(env, s, x.html_url, old.why);
    else if (old.state === "busy" && now - old.ask > RUN_BUSY && (await db.prepare("UPDATE runs SET state = 'none' WHERE k = ? AND state = 'busy'").bind(s.k).run()).meta.changes) await tg(env, runMsg(s, old.url, "Claude was asked for the cause, but gave no answer."), "runs");
  } catch (e) { console.log("runs", s.k, e.message); }
}
async function runAsk(env, s, url, before){
  const key = rand(32), set = (state, hash) => env.DB.prepare("UPDATE runs SET ask = ?, state = ?, key = ?, why = NULL WHERE k = ?").bind(Date.now(), state, hash, s.k).run();
  if (!env.CLAUDE_ACTIONS_TOKEN){ await set("off", null); return tg(env, runMsg(s, url, "Claude isn't connected yet (CLAUDE_ACTIONS_TOKEN), so the cause isn't known."), "runs"); }
  await set("busy", await sha(key));
  const a = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${RUN_ROUTINE}/fire`, {method: "POST", headers: {"Authorization": `Bearer ${env.CLAUDE_ACTIONS_TOKEN}`, "anthropic-version": "2023-06-01", "Content-Type": "application/json"},
    body: JSON.stringify({text: JSON.stringify({id: s.k, key, name: `${s.name} (${s.group})`, run: url, before})})}).catch(e => ({ok: false, status: e.message}));
  if (!a.ok){ await set("none", null); await tg(env, runMsg(s, url, `Claude could not be started to find the cause (${a.status}).`), "runs"); }
}
async function runDone(req, env, out){
  const b = await readSmall(req) || {}, s = SWITCHES.find(x => x.run && x.k === b.id), text = plain(b.text, 600); if (!text) return out({ok: false, error: "text can't be empty"}, 400);
  const r = s && await env.DB.prepare("UPDATE runs SET state = 'done', why = ?, key = NULL WHERE k = ? AND key = ? AND ask > ? RETURNING url").bind(text, s.k, await sha(String(b.key)), Date.now() - 24 * 3600e3).first();
  if (!r) return out({ok: false, error: "this key doesn't work (any more)"}, 403);
  await tg(env, runMsg(s, r.url, tgText(text, 600)), "runs"); return out({ok: true});
}

/* ---------- medals (medals.js on the site): the achievements of an account, merged over its devices, and who came in through its invite link ----------
   An invite counts once per Discord account and only for an account made in the last hour, so old players and logging in again don't count. */
const cleanMedals = m => { const o = v => v && typeof v === "object" && !Array.isArray(v) ? Object.entries(v).filter(([k, L]) => /^[a-z]{2,10}$/.test(k) && Array.isArray(L)).slice(0, 30) : [];
  return {ev: Object.fromEntries(o(m.ev).map(([k, L]) => [k, L.filter(x => typeof x === "string" && /^[\w-]{1,24}$/.test(x)).slice(-100)])),
    got: Object.fromEntries(o(m.got).map(([k, L]) => [k, L.filter(x => Number.isFinite(x) && x > 0).slice(0, 4)])),
    row: Array.isArray(m.row) ? Array.from({length: 5}, (_, i) => /^[a-z]{2,10}$/.test(m.row[i] || "") ? m.row[i] : null) : null, frame: /^[a-z]{2,10}$/.test(m.frame || "") ? m.frame : null, rowT: Math.min(+m.rowT || 0, Date.now())}; };
function mergeMedals(a, b){
  const both = (x, y, f) => Object.fromEntries([...new Set([...Object.keys(x), ...Object.keys(y)])].map(k => [k, f(x[k] || [], y[k] || [])])), nw = b.rowT > a.rowT ? b : a;
  return {ev: both(a.ev, b.ev, (x, y) => [...new Set([...x, ...y])].slice(-100)), row: nw.row, frame: nw.frame, rowT: nw.rowT,
    got: both(a.got, b.got, (x, y) => Array.from({length: Math.max(x.length, y.length)}, (_, i) => Math.min(x[i] || Infinity, y[i] || Infinity)))};
}
const ownsSecret = async (env, id) => (await env.DB.prepare("SELECT name FROM chars WHERE world = 'windia' AND name IN ('mitrandir', 'inakula') AND user = ? AND lvby IN ('scan', 'admin') AND fault IS NULL").bind(id).all()).results.map(c => c.name);
async function medals(req, env, user, out){
  const t = await req.text(); if (t.length > 40000) return out({ok: false, error: "too big"}, 413);
  let b; try { b = JSON.parse(t); } catch (e) {} if (!b || typeof b !== "object") return out({ok: false, error: "bad json"}, 400);
  const old = await env.DB.prepare("SELECT data, code FROM medals WHERE user = ?").bind(user.id).first(), m = mergeMedals(cleanMedals(old ? JSON.parse(old.data) : {}), cleanMedals(b)), now = Date.now(), ban = await bannerState(env, user); if (!ban.paid) delete m.got.kofi;   // Supporter: only for a payment we know of
  const data = JSON.stringify(m);
  if (!old || old.data !== data) await env.DB.prepare("INSERT INTO medals (user, code, data, t) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(user) DO UPDATE SET data = ?3, t = ?4").bind(user.id, rand(8), data, now).run();
  // new ranks since the last time, as one post on Maple Leaf (the first time everything is new: no news). Who donated is private
  if (old){ const was = cleanMedals(JSON.parse(old.data)).got, got = Object.entries(m.got).filter(([k, L]) => k !== "kofi" && L.length > (was[k] || []).length).map(([k, L]) => [k, L.length]);
    if (got.length) try { const p = await env.DB.prepare("SELECT world, name FROM mlusers WHERE user = ?").bind(user.id).first(); if (p) await mlEvent(env, user.id, p.world, p.name, "medal", {got}); } catch (e) { console.log("maple leaf", e.message); } }
  if (typeof b.by === "string" && /^[\w-]{11}$/.test(b.by)) await env.DB.prepare("INSERT OR IGNORE INTO invited (who, by, t) SELECT ?1, m.user, ?2 FROM medals m WHERE m.code = ?3 AND m.user != ?4 AND EXISTS (SELECT 1 FROM users WHERE id = ?4 AND created > ?5)")
    .bind(await sha("invited" + user.id), now, b.by, user.id, now - 36e5).run();
  const r = await env.DB.prepare("SELECT code, fix, (SELECT COUNT(*) FROM invited WHERE by = ?1) AS n FROM medals WHERE user = ?1").bind(user.id).first();
  // Christmas gift: registered or scanned from 24 to 26 December, wherever you live (so a bit wider in UTC). Until spring it's about last Christmas
  const y = new Date(now - 90 * 864e5).getUTCFullYear(), xm = [user.id, Date.UTC(y, 11, 23, 10), Date.UTC(y, 11, 27, 12)];
  const xmas = !!await env.DB.prepare("SELECT 1 FROM users WHERE id = ?1 AND created BETWEEN ?2 AND ?3 UNION SELECT 1 FROM reports WHERE user = ?1 AND kind = 'stats' AND t BETWEEN ?2 AND ?3").bind(...xm).first();
  // Sakura Castle and Horntail: only the account that owns Mitrandir or iNakula (Windia), and only through a stat window scan (typed in = lvby 'cr')
  const own = await ownsSecret(env, user.id);
  return out({ok: true, medals: m, fix: r.fix ? JSON.parse(r.fix) : null, code: r.code, invited: r.n, xmas, mitrandir: own.includes("mitrandir"), inakula: own.includes("inakula"), banner: ban, admin: await isAdmin(env, user.id)});   // admin: every border on the site is unlocked
}

/* ---------- scanned characters: one row per world + name (table chars), for the character pages (charpage.js on the site) and the tiles that compare characters ----------
   Read them ONLY through charRows(): it leaves out what may not be public. The claimer's Discord id (column user) never goes to a page.
   POST /scan {world, name, level, job, score, st, gear, …}   after a stat window scan. Logged in = it is yours from then on, and only your scans change it
   GET /chars?world=&names=a,b,c   {chars: [{world, name, level, job, score, t, claimed}]}, only the ones that are there · &levels=1: each with levels: [[ms it was first scanned at that level, level], …]
   GET /chars?world=&q=ab          {chars: at most 20 whose name has "ab" in it, names that start with it first, then names that look like it (typing mistakes)}
   GET /chars?world=&name=a        {char: the same + st, fame, …, levels, gear (only when claimed, and scanned by the claimer), mine, can (release it), open (everyone may see it)} or null · ?mine=1: all of yours
   Characters from before there were pages come in by themselves (fillChars), without a gear score: the formula is in the site, so the claimer's My Profile or the admin page works it out
   GET /chars?world=&name=a&stats=1   {stats: [[ms, st], …]}: the stats of its scans over time, oldest first. Nothing for others when the claimer hides the stats or the levels
   POST /score {chars: [{world, name, t, score, scoreV}]}   … and sends it here. Only where there is none yet, only the claimer or an admin
   POST /hide {world, name, hide: [parts]}   what others don't get to see (CHAR_PARTS), only the claimer. The claimer still gets everything, with hide = the list
   POST /unclaim {world, name}     let go of a character: only the claimer, not an admin either (Niels, 2 Jan) */
const CHAR_PARTS = {score: ["score", "scoreV"], stats: ["st"], gear: ["gear"], exp: ["exp"], build: ["build", "skill", "skillLv"], fame: ["fame"], levels: ["levels"], posts: []};   // part of the page → fields. Kept in chars.hide as ",score,gear,"
const charHides = (r, k) => (r.hide || "").includes("," + k + ",");
const CHARS_PUBLIC = true;   // Niels, 25 Dec: every scan may be public, old ones too. False = visitors only get characters claimed by an owner (ADMIN_IDS) and their own; admins get everything
const WORLDS = ["windia", "zenith"], CHAR_MAX = 200, CHAR_OWN = 30, SCANS_HOUR = 40;
const owners = env => String(env.ADMIN_IDS || "").split(/[\s,]+/).filter(okId), charName = n => /^[A-Za-z0-9]{3,12}$/.test(n);
const charFind = (env, user, where, ...binds) => charCols(env, user, "*", where, ...binds);
async function charCols(env, user, cols, where, ...binds){
  const all = CHARS_PUBLIC || !!user && await isAdmin(env, user.id), see = JSON.stringify([...owners(env), ...(user ? [user.id] : [])]);
  return (await env.DB.prepare(`SELECT ${cols} FROM chars WHERE level > 0 AND fault IS NULL AND (?1 OR user IN (SELECT value FROM json_each(?2))) AND ${where}`).bind(all ? 1 : 0, see, ...binds).all()).results;
}
const charRow = r => ({world: r.world, name: r.shown, level: r.level, job: r.job, score: charHides(r, "score") ? null : r.score, t: r.t, claimed: !!r.user, lvBy: r.lvby});
async function charRows(env, user, world, names){   // names null = every character of that world
  return (await charFind(env, user, "world = ?3 AND (?4 IS NULL OR name IN (SELECT value FROM json_each(?4)))", world, names && JSON.stringify(names.map(n => String(n).toLowerCase())))).map(charRow); }
/* ---------- the public API (Niels, 29 Dec): gear scores for other sites and tools. Its description is api/openapi.json: change the two together ----------
   GET /api/v1/characters?world=&limit=&offset=   a world's characters, highest score first · GET /api/v1/characters/{world}/{name}   one
   With a key in the header X-API-Key: asked for on the page api/, judged on the admin page (Requests, topic API keys), made by the sender itself (apiKey).
   Only the fields in apiRow go out. A hidden score, no score, a faulty scan or a level that wasn't scanned = the character isn't in it, with the same 404 as a name we don't know */
const API_MIN = 60, apiHits = new Map();   // calls per minute per visitor, counted in the memory of this Worker: a brake, not an exact limit
const apiRow = r => ({world: r.world, name: r.name, level: r.level, job: r.job, gearScore: r.score, scannedAt: new Date(r.t).toISOString()});
const apiShows = r => r.score > 0 && ["scan", "admin"].includes(r.lvBy) && (API_OPEN === "all" || r.claimed);
async function publicApi(req, url, env){
  const say = (obj, status = 200, more) => new Response(req.method === "HEAD" ? null : JSON.stringify(obj), {status, headers: {"Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Cache-Control": status === 200 ? "private, max-age=300" : "no-store", ...more}});
  if (req.method === "OPTIONS") return new Response(null, {status: 204, headers: {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, HEAD", "Access-Control-Allow-Headers": "X-API-Key", "Access-Control-Max-Age": "86400"}});
  if (req.method !== "GET" && req.method !== "HEAD") return say({error: "only GET"}, 405, {Allow: "GET, HEAD"});
  if (!API_OPEN) return say({error: "the API is not open"}, 503);
  const now = Date.now(), m = Math.floor(now / 6e4), ip = req.headers.get("CF-Connecting-IP") || "?";
  if (apiHits.get("m") !== m){ apiHits.clear(); apiHits.set("m", m); }
  apiHits.set(ip, (apiHits.get(ip) || 0) + 1); if (apiHits.get(ip) > API_MIN) return say({error: "too many requests"}, 429, {"Retry-After": String(60 - Math.floor(now / 1000) % 60)});
  try {
    await ensure(env); if ((await offKeys(env)).includes("api")) return say({error: "the API is not open"}, 503);
    const key = req.headers.get("X-API-Key") || "";
    if (!/^dc_[\w-]{32}$/.test(key) || !await env.DB.prepare("SELECT 1 FROM apikeys k JOIN suggestions s ON s.id = k.sugg AND s.status = 'accepted' WHERE k.hash = ? AND k.user NOT IN (SELECT id FROM bans)").bind(await sha(key)).first()) return say({error: "a key is needed, ask for one on https://damagecheck.it/api/"}, 401);
    const [, one, w, name] = url.pathname.match(/^\/api\/v1\/characters(\/([^/]+)\/([^/]+))?$/) || []; if (one === undefined && url.pathname !== "/api/v1/characters") return say({error: "not found"}, 404);
    const world = one ? w : url.searchParams.get("world"); if (!WORLDS.includes(world)) return say({error: "world must be windia or zenith"}, 400);
    if (one){ if (!charName(name)) return say({error: "not a character name"}, 400);
      const r = (await charRows(env, null, world, [name])).find(apiShows); return r ? say(apiRow(r)) : say({error: "not found"}, 404); }
    const num = (k, d, min, max) => { const v = url.searchParams.get(k); return v === null ? d : /^\d{1,6}$/.test(v) && +v >= min && +v <= max ? +v : null; }, limit = num("limit", 50, 1, 100), offset = num("offset", 0, 0, 999999);
    if (limit === null || offset === null) return say({error: "limit is 1 to 100, offset 0 or more"}, 400);
    // the whole list reads every character of that world: worked out once per 5 minutes (D1's daily read limit), kept in the answers table hub86
    const k = `api:${API_OPEN}:${world}`, old = await env.DB.prepare("SELECT data FROM hub86 WHERE k = ? AND t > ?").bind(k, now - 3e5).first();
    const L = old ? JSON.parse(old.data) : (await charRows(env, null, world, null)).filter(apiShows).sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : 1)).map(apiRow);
    if (!old) await env.DB.prepare("INSERT OR REPLACE INTO hub86 (k, data, t) VALUES (?, ?, ?)").bind(k, JSON.stringify(L), now).run();
    return say({total: L.length, limit, offset, characters: L.slice(offset, offset + limit)});
  } catch (e) { console.log("api", e.message); return say({error: "something went wrong"}, 500); }
}
// the page api/, logged in. GET: your last request and whether you have a key. POST {name, link, what}: ask for one. POST {make: true}: make the key, or a new one that replaces it; it is given once
async function apiKey(req, env, user, origin, out){
  const db = env.DB, now = Date.now(), last = await db.prepare("SELECT id, status, t FROM suggestions WHERE user = ? AND topic = 'api' ORDER BY t DESC LIMIT 1").bind(user.id).first();
  if (req.method === "GET") return out({ok: true, status: last ? last.status : null, t: last ? last.t : null, key: ((await db.prepare("SELECT t FROM apikeys WHERE user = ? AND sugg = ?").bind(user.id, last ? last.id : "").first()) || {}).t || null});
  if (req.method !== "POST") return out({ok: false, error: "not found"}, 404);
  const b = await readSmall(req) || {};
  if (b.make === true){ if (!last || last.status !== "accepted") return out({ok: false, error: "not approved"}, 403);
    const key = "dc_" + rand(24); await db.prepare("INSERT OR REPLACE INTO apikeys (user, sugg, hash, t) VALUES (?, ?, ?, ?)").bind(user.id, last.id, await sha(key), now).run(); return out({ok: true, key, t: now}); }
  const name = plain(b.name, 60).replace(/\n/g, " "), what = plain(b.what, 1000); let link; try { link = new URL(String(b.link)); } catch (e) {}
  if (!link || link.protocol !== "https:" || link.username || link.password || link.href.length > 300) return out({ok: false, error: "bad link"}, 400);
  if (!name || what.length < 10) return out({ok: false, error: "bad request"}, 400);
  const id = rand(16), r = await db.prepare(`INSERT INTO suggestions (id, user, uname, msg, topic, site, status, t) SELECT ?1, ?2, ?3, ?4, 'api', ?5, 'new', ?6 WHERE NOT EXISTS (SELECT 1 FROM suggestions WHERE user = ?2 AND topic = 'api' AND (status != 'declined' OR t > ?7))`)
    .bind(id, user.id, user.name, `API key request: ${name}\n${link.href}\n${what}`, /damagecheck\.it$/.test(origin) ? "live" : "test", now, now - 864e5).run();   // one at a time, and at most one a day
  if (r.meta.changes) await tg(env, `🔑 API key request from ${user.name}: ${tgText(name, 60)}\n${tgText(link.href, 300)}\n\n“${tgText(what, 400)}”`, "apikey");
  return r.meta.changes ? out({ok: true}) : out({ok: false, error: "too many"}, 429);
}
// typing mistakes between what is typed so far and the start of a name: a letter wrong, missing, extra or swapped with the next. l, 1 and I look alike, and so do O and 0
function typoDist(t, name, whole){   // whole: against all of the name, and rn looks like m
  const f = s => (whole ? s.replace(/rn/g, "m") : s).replace(/[l1]/g, "i").replace(/0/g, "o"), a = f(t), b = f(name); let p2, p = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++){ const c = [i]; for (let j = 1; j <= b.length; j++){ c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); } p2 = p; p = c; }
  return whole ? p[b.length] : Math.min(...p); }
// the stats of every scan that counts. A report doesn't say which world or, without a login, whose it is: nothing when both worlds have that name, and once claimed only scans of the claimer or from before the claim
async function charStats(env, c){
  if (await env.DB.prepare("SELECT 1 FROM chars WHERE name = ? AND world != ?").bind(c.name, c.world).first()) return [];
  const L = (await env.DB.prepare(`SELECT r.t, r.vals, r.fix FROM reports r WHERE LOWER(r.char) = ?1 AND ${REAL} AND (?2 IS NULL OR r.user = ?2 OR r.user IS NULL AND r.t <= ?3) ORDER BY r.t DESC LIMIT 200`).bind(c.name, c.user, c.claimed).all()).results;
  const cls = j => Object.keys(FAM).find(k => FAM[k].test(j));   // another class or a higher level than now: a misread, or someone else
  return L.reverse().map(r => [r.t, readScan(r.vals, r.fix)]).filter(([, s]) => s && s.lv && s.lv <= c.level && !s.fault && (!cls(s.job) || cls(s.job) === cls(c.job))).map(([t, s]) => [t, s.st]);
}
async function charLevels(env, world, list, own){   // puts levels on the rows of charRows or full; hidden levels only when it is your own
  const by = {}; list.forEach(c => { c.levels = by[c.name.toLowerCase()] = []; });
  (await env.DB.prepare("SELECT name, level, t FROM charlevels WHERE world = ?1 AND name IN (SELECT value FROM json_each(?2)) AND (?3 OR name NOT IN (SELECT name FROM chars WHERE world = ?1 AND INSTR(hide, ',levels,'))) ORDER BY t, level").bind(world, JSON.stringify(Object.keys(by)), own ? 1 : 0).all()).results.forEach(r => by[r.name].push([r.t, r.level]));
  return list;
}
/* ---------- characters from before there were pages (Niels, 25 Dec: all of them, by themselves) ----------
   From the scans in reports, and from the accounts: a character saved there belongs to that account at once. Typed in (the account never sent a scan and
   nobody scanned that name): others see only name, level and job (hide has "auto"), until the owner shows more or scans it. ClassicRank says which world; a name it doesn't know was misread, except the character an account uses now. Runs along with visits, at most once a day;
   with user = only that account's, for My Profile. Two accounts with the same character: the first logged-in scan, else the first save. Released: not again */
const REAL = "r.kind = 'stats' AND r.char IS NOT NULL AND r.id NOT LIKE '%\\_debug%' ESCAPE '\\'", FILL_N = 60, MISS_KEEP = 3 * 864e5;
// every character saved in an account: v = its newest save (SQLite: next to a single MAX() the other columns come from that row), first = when it was first saved, cur = in use now
const inAccounts = `SELECT a.user, a.name, a.v, MAX(a.t) AS t, a.first, a.cur, a.world, (SELECT json_object('t', r.t, 'vals', r.vals, 'fix', r.fix) FROM reports r WHERE LOWER(r.char) = a.name AND (r.user IS NULL OR r.user = a.user) AND ${REAL} ORDER BY r.t DESC LIMIT 1) AS last,
    (SELECT MIN(r.t) FROM reports r WHERE r.user = a.user AND LOWER(r.char) = a.name AND ${REAL}) AS scan FROM (SELECT *, MIN(t) OVER (PARTITION BY user, name) AS first FROM (
  SELECT u.id AS user, LOWER(json_extract(s.value, '$.name')) AS name, s.value AS v, json_extract(s.value, '$.t') AS t, LOWER(json_extract(s.value, '$.name')) IS LOWER(json_extract(u.data, '$.S.charName')) AS cur, json_extract(u.data, '$.S.cozyWorld') AS world FROM users u, json_each(u.data, '$.H.snaps') s
  UNION ALL SELECT id, LOWER(json_extract(data, '$.S.charName')), json_object('name', json_extract(data, '$.S.charName'), 'lv', json_extract(data, '$.S.level'), 'job', json_extract(data, '$.S.char.job'), 'fame', json_extract(data, '$.S.fame'), 'gear', json_extract(data, '$.S.gear'),
      'skill', json_extract(data, '$.S.skill'), 'skillLv', json_extract(data, '$.S.skillLv'), 'st', json_patch(json_extract(data, '$.S.char'), json_object('acc', json_extract(data, '$.S.baseAcc')))),
    json_extract(data, '$.S.charImported'), 1, json_extract(data, '$.S.cozyWorld') FROM users WHERE json_extract(data, '$.S.charImported') > 0 AND json_type(data, '$.S.char') = 'object')) a
  WHERE a.name IS NOT NULL AND a.name NOT IN (SELECT name FROM chars WHERE user IS NOT NULL) AND NOT EXISTS (SELECT 1 FROM charfree f WHERE f.name = a.name AND f.user = a.user) GROUP BY a.user, a.name`;
/* ---------- does a scan count? (Niels, 25 Dec) ----------
   Everything that others see or get (character pages, rankings, 86Hub) uses the level and stats of the last stat window scan, never a level someone typed (column lvby: 'scan', 'admin' =
   corrected on the admin page, 'cr' = never scanned, the level is ClassicRank's). A scan that can't be right (column fault: why) counts nowhere until a new scan or a correction.
   GEAR_TOP: the most that equipment can add at level 10, 20 … 100: [STR + DEX + INT + LUK, W.ATK, M.ATK, accuracy], the best scroll (Chaos) passed on every slot (test/scan_limits.py).
   Very good equipment must never count as wrong (Niels, 25 Dec): the limits are a quarter + 15 above that best set, buffs come on top, and in doubt a scan counts */
const GEAR_TOP = {beginner: [[1,84,137,78],[21,94,151,78],[92,105,151,102],[93,112,151,103],[95,121,151,105],[95,121,151,105],[96,121,151,106],[96,121,151,106],[96,121,151,106],[96,121,151,106]],
  warrior: [[3,90,137,79],[68,97,151,81],[97,110,151,106],[99,120,151,110],[102,130,151,112],[102,137,151,114],[103,137,151,115],[103,137,151,115],[103,137,151,115],[103,137,151,115]],
  magician: [[4,84,137,78],[69,94,151,78],[97,105,165,102],[101,112,179,103],[106,121,193,105],[108,121,193,105],[109,121,193,106],[109,121,193,106],[109,121,193,106],[109,121,193,106]],
  bowman: [[3,90,137,78],[30,97,151,78],[96,107,151,102],[98,115,151,103],[107,127,151,105],[109,135,151,105],[114,143,151,106],[114,143,151,106],[114,143,151,106],[114,143,151,106]],
  thief: [[3,90,137,78],[30,94,151,78],[95,105,151,102],[99,113,151,103],[102,123,151,105],[104,123,151,105],[105,123,151,106],[105,123,151,106],[105,123,151,106],[105,123,151,106]]};
const FAM = {Warrior: /warrior|fighter|page|spearman|crusader|knight/, Magician: /mag|wizard|cleric|priest/, Bowman: /bow|hunter|ranger|sniper/, Thief: /thief|assassin|bandit|hermit/};
function scanFault(job, level, st){   // null = fine, else what is wrong, as text
  const lv = +level, v = k => cNum(st && st[k]), cls = (Object.keys(FAM).find(k => FAM[k].test(job)) || "beginner").toLowerCase(), mage = cls === "magician", F = [];
  if (!(lv >= 1 && lv <= 200)) return "The level wasn't read";
  const miss = [["str", "STR"], ["dex", "DEX"], ["int", "INT"], ["luk", "LUK"], ["acc", "accuracy"], ...(mage ? [["magic", "magic"]] : [["atkMin", "lowest attack"], ["atkMax", "highest attack"]])].filter(([k]) => v(k) === undefined).map(x => x[1]);
  if (miss.length) return "Not read: " + miss.join(", ");
  const top = GEAR_TOP[cls][Math.min(10, Math.ceil(lv / 10)) - 1].map(x => Math.round(x * 1.25) + 15), [S, D, I, L] = ["str", "dex", "int", "luk"].map(v);   // the room is for items that dropped better than normal and items we don't know yet
  const ap = 25 + 5 * (lv - 1), sum = S + D + I + L, gear = sum - ap;
  if (gear > top[0]) F.push(`STR + DEX + INT + LUK is ${sum}: too high for level ${lv} (${ap} from ability points, at most ${top[0]} from equipment)`);
  if (gear < -100 && sum < ap * 2 / 3) F.push(`STR + DEX + INT + LUK is ${sum}: too low for level ${lv}, which gives ${ap} ability points`);   // points not spent yet or put in HP are fine
  // what buffs can add to a stat window: potions 50 (attack), 7 (accuracy), Rage or Meditation 30, Bless and the job's own accuracy buff 40, stars 25
  const A = {warrior: [D, 2.5, 10], bowman: [D, 4.8, 20], thief: [D, 4, 15], magician: [I, 5.1, 20], beginner: [D, 2.5, 5]}[cls], own = Math.floor((1.2 * A[0] + 2 * lv + 0.6 * L) / A[1] + A[2]), acc = v("acc") - own;
  if (acc > top[3] + 47 || acc < -own / 2) F.push(`Accuracy ${v("acc")} is too ${acc < 0 ? "low" : "high"} for these stats`);
  if (mage){ const m = v("magic") - Math.floor(I / 2); if (m > top[2] + 80 || m < -2) F.push(`Magic ${v("magic")} is too ${m < 0 ? "low" : "high"} for ${I} INT`); }
  else { const [P, Q, w] = cls === "bowman" ? [D, S, 2.7] : cls === "thief" ? [L, S + D, 2.5] : [S, D, 3.5], W = v("atkMax") / (1 + (P * w + Q) / 100);   // W: the weapon attack behind it, with the strongest weapon type of the class
    if (v("atkMin") > v("atkMax")) F.push(`Lowest attack ${v("atkMin")} is above the highest, ${v("atkMax")}`);
    else if (W > top[1] + 105) F.push(`Attack ${v("atkMin")} to ${v("atkMax")} is too high for these stats`); }   // too low is fine: no weapon on
  if (v("critRate") > 100 || v("critDmg") > 300) F.push("Critical rate or damage is too high");
  return F.join(". ") || null;
}
// a report's values: fix = corrected on the admin page. scanLevel = the level as the scan read it, "" when it couldn't; reports from before 25 Dec only have the level that was applied
const RKEYS = [["str", "str"], ["dex", "dex"], ["int", "int"], ["luk", "luk"], ["acc", "accuracy"], ["atkMin", "attackMin"], ["atkMax", "attackMax"], ["magic", "magic"], ["critRate", "critRate"], ["critDmg", "critDamage"]];
function readScan(vals, fix){ let v; try { v = JSON.parse(fix || vals); } catch (e) {} if (!v || typeof v !== "object") return null;
  const lv = Math.round(cNum(v.scanLevel ?? v.level, 200)) || null, st = Object.fromEntries(RKEYS.map(([k, q]) => [k, cNum(v[q])]).filter(x => x[1] !== undefined));
  return {v, lv, st, job: v.job, exp: cNum(v.expPct, 100), by: fix ? "admin" : "scan", fault: fix ? null : scanFault(v.job, lv, st)}; }
// for the admin page: every report row with its values as they count, and why it doesn't
const withFault = r => { const s = r.kind && r.kind !== "stats" || r.id && r.id.includes("_debug") ? null : readScan(r.vals, r.fix); if (s && r.vals) Object.assign(r, {read: r.fix ? r.vals : undefined, vals: JSON.stringify({...s.v, level: s.lv, scanLevel: undefined}), fixed: !!r.fix, fault: s.fault}); delete r.fix; return r; };
/* once: the characters from before 25 Dec 2026 get the level of their last scan, and what was typed goes. The old levels stay in charsbak and levelsbak */
async function oldLevels(db){
  if (await db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'charsbak'").first()) return;
  const R = (await db.prepare(`SELECT LOWER(r.char) AS name, r.user, r.t, r.vals, r.fix FROM reports r WHERE ${REAL} ORDER BY r.t DESC`).all()).results.map(r => ({...r, s: readScan(r.vals, r.fix)})).filter(r => r.s && r.s.lv);
  const C = (await db.prepare("SELECT world, name, user, t, level, data FROM chars").all()).results.map(c => {
    const r = R.find(r => r.name === c.name && (!c.user || !r.user || r.user === c.user) && r.t <= c.t + 6e5), st = JSON.parse(c.data).st;
    return {world: c.world, name: c.name, level: r ? r.s.lv : null, by: r ? "scan" : null, fault: r ? scanFault(r.s.job, r.s.lv, st) : null}; });
  const of = k => `json_extract(j.value, '$.${k}')`;
  await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS charsbak AS SELECT world, name, level, score, t FROM chars"), db.prepare("CREATE TABLE IF NOT EXISTS levelsbak AS SELECT * FROM charlevels"),
    db.prepare(`UPDATE chars SET score = CASE WHEN level = ${of("level")} THEN score END, level = ${of("level")}, lvby = ${of("by")}, fault = ${of("fault")} FROM json_each(?) j WHERE chars.world = ${of("world")} AND chars.name = ${of("name")}`).bind(JSON.stringify(C)),
    db.prepare(`DELETE FROM charlevels WHERE NOT EXISTS (SELECT 1 FROM json_each(?) j WHERE ${of("n")} = charlevels.name AND ${of("l")} = charlevels.level)`).bind(JSON.stringify(R.filter(r => !r.s.fault).map(r => ({n: r.name, l: r.s.lv}))))]);
}
/* characters nobody ever scanned (typed in, or the level couldn't be read): ClassicRank's level. Not known there = no level, and then nobody else sees the character */
async function crLevels(env, now){
  const db = env.DB, L = (await db.prepare("SELECT world, name, job FROM chars WHERE level IS NULL AND name NOT IN (SELECT name FROM charmiss WHERE t > ?) LIMIT 40").bind(now - MISS_KEEP).all()).results; if (!L.length) return;
  for (const world of WORLDS){ const W = L.filter(c => c.world === world); if (!W.length || !await crRoom(env, Math.ceil(W.length / 20))) continue;
    for (let i = 0; i < W.length; i += 20){ const P = W.slice(i, i + 20), t = await crGet(env, `/characters?names=${P.map(c => c.name).join(",")}&world=${world}&fields=name,level,family`); if (!t) return;
      const D = new Map(JSON.parse(t).data.map(d => [String(d.name).toLowerCase(), d])), ok = c => { const d = D.get(c.name); return d && d.level >= 1 && (c.job === "beginner" || !FAM[d.family] || FAM[d.family].test(c.job)); };
      await db.batch(P.map(c => ok(c) ? db.prepare("UPDATE chars SET level = ?, lvby = 'cr', score = NULL WHERE world = ? AND name = ? AND level IS NULL").bind(D.get(c.name).level, world, c.name) : db.prepare("INSERT OR REPLACE INTO charmiss (name, t) VALUES (?, ?)").bind(c.name, now)));
      await nap(1000); } }
}
const moveWorld = async (db, to, name, user = null) => { const from = WORLDS.find(w => w !== to);   // user: only that account's page
  if ((await db.prepare("UPDATE OR IGNORE chars SET world = ?1 WHERE world = ?2 AND name = ?3 AND (?4 IS NULL OR user = ?4)").bind(to, from, name, user).run()).meta.changes)
    await db.batch(["charlevels", "mlstate"].map(t => db.prepare(`UPDATE OR IGNORE ${t} SET world = ? WHERE world = ? AND name = ?`).bind(to, from, name))); };
/* pages in the wrong world: a name exists in only one, and ClassicRank says which. Once a day, and right away the first time; worldbak = where everything stood before that (Niels, 31 Dec).
   shortcut: 900 characters a day, picked at random; go through them in turns when there are many more */
async function fixWorlds(env){
  const db = env.DB; await db.prepare("CREATE TABLE IF NOT EXISTS worldbak AS SELECT world, name, t FROM chars").run();
  const L = (await db.prepare("SELECT world, name, job, level FROM chars ORDER BY RANDOM() LIMIT 900").all()).results;
  for (let i = 0; i < L.length; i += 60){ if (i) await nap(1000); if (!await crRoom(env, 1)) return; const P = L.slice(i, i + 60), t = await crGet(env, `/characters?names=${P.map(c => c.name).join(",")}&fields=name,level,family&limit=60`); if (!t) return; const D = JSON.parse(t).data;
    for (const c of P){ const R = D.filter(d => String(d.name).toLowerCase() === c.name), d = R[0]; if (!d || !WORLDS.includes(d.world) || R.some(d => d.world === c.world) || d.level < (c.level || 1) - 3 || c.job !== "beginner" && FAM[d.family] && !FAM[d.family].test(c.job)) continue;   // someone else, or misread
      await moveWorld(db, d.world, c.name); } }
}
let fillAt = 0;
async function fillChars(env, user, hand){   // hand = the button on the Ranking tab: one group now ("count": only how many there are), answers {left, made, none: [[name, known on ClassicRank]]}, or {busy} / {off}
  const now = Date.now(), db = env.DB;
  const worlds = () => env.CLASSICRANK_KEY && fixWorlds(env).catch(e => console.log("worlds", e.message));
  let first = false; if (!user && !hand){ if (now - fillAt < 864e5) return; fillAt = now; if ((first = !await db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'worldbak'").first())) await worlds(); if (!(await db.prepare("UPDATE charmiss SET t = ?1 WHERE name = '' AND t < ?1 - 86400000").bind(now).run()).meta.changes) return; }
  if (!env.CLASSICRANK_KEY || (await offKeys(env)).includes("scans")) return {off: true};
  if (hand !== "count"){ if (!user) await fixPages(db); if (!user && !hand && !first) await worlds(); await crLevels(env, now); }
  const miss = new Set((await db.prepare("SELECT name FROM charmiss WHERE t > ?").bind(now - MISS_KEEP).all()).results.map(r => r.name)), L = new Map();
  const add = (c, v) => { try { v = JSON.parse(v); } catch (e) { return; } const l = c.last && JSON.parse(c.last), s = l && readScan(l.vals, l.fix), ok = s && s.lv && /^[a-z]{4,14}$/.test(s.job);   // s: its last scan. Without one the saved level only helps to find the world
    if (ok) v = {...v, lv: s.lv, job: s.job, st: s.st, exp: {pct: s.exp}}; if (v && charName(v.name) && !miss.has(c.name) && !L.has(c.name) && /^[a-z]{4,14}$/.test(v.job) && +v.lv >= 1) L.set(c.name, {...c, v, lv: Math.round(v.lv), s: ok ? s : null, t: ok ? l.t : c.t}); };
  (await db.prepare(inAccounts).all()).results.sort((a, b) => (a.scan ?? Infinity) - (b.scan ?? Infinity) || a.first - b.first || 0).forEach(c => add(c, c.v));
  if (user) L.forEach((c, k) => { if (c.user !== user) L.delete(k); });
  else (await db.prepare(`SELECT LOWER(r.char) AS name, MAX(r.t) AS t, json_object('name', r.char) AS v, json_object('t', r.t, 'vals', r.vals, 'fix', r.fix) AS last
    FROM reports r WHERE ${REAL} AND json_valid(r.vals) AND LOWER(r.char) NOT IN (SELECT name FROM chars) GROUP BY LOWER(r.char)`).all()).results.forEach(c => add(c, c.v));
  const go = [...L.values()].slice(0, hand ? 20 : FILL_N), left = L.size - go.length, known = new Set(); if (!go.length || hand === "count") return {left: L.size, made: 0, none: []};
  if (!await crRoom(env, 2 * Math.ceil(go.length / 20))) return {busy: true, left: L.size};
  for (const world of WORLDS) for (let i = 0; i < go.length; i += 20){
    if (i || world !== WORLDS[0]) await nap(1000);
    const t = await crGet(env, `/characters?names=${go.slice(i, i + 20).map(c => c.name).join(",")}&world=${world}&fields=name,level,family`);
    for (const d of t ? JSON.parse(t).data : []){ const c = L.get(String(d.name).toLowerCase()); if (!c) continue; known.add(c.name);
      const off = Math.abs(d.level - c.lv); if (c.s && d.level < c.lv - 3 && !c.s.fault || c.v.job !== "beginner" && FAM[d.family] && !FAM[d.family].test(c.v.job) || c.at && c.at.off <= off) continue; c.at = {world, off, level: d.level}; } }   // 3 levels: ClassicRank can be a little behind
  const rows = [], none = [];
  for (const c of go){ const v = c.v, world = c.at ? c.at.world : c.user && c.s && c.cur && !known.has(c.name) ? (WORLDS.includes(c.world) ? c.world : WORLDS[0]) : null; if (!world){ none.push(c.name); continue; }
    const gear = c.user ? charGear(v.gear) : {}, t = Math.min(+c.t || now, now);
    rows.push({world, name: c.name, shown: v.name, level: c.s ? c.lv : c.at.level, by: c.s ? c.s.by : "cr", fault: c.s && c.s.fault, job: v.job, t, user: c.user, hide: !c.user ? null : c.s ? ",gear," : `,auto,${Object.keys(CHAR_PARTS).filter(k => k !== "posts")},`, data: JSON.stringify({...charData({...v, exp: v.exp && v.exp.pct, build: v.build === "DEX daggers" ? "LUK bandit" : v.build}), ...(Object.keys(gear).length ? {gear, gearAt: t} : {})})}); }   // DEX daggers: its name in older saves
  const got = new Set(rows.map(c => c.name)), seen = (await db.prepare(`SELECT LOWER(r.char) AS n, r.t, r.vals, r.fix FROM reports r WHERE ${REAL}`).all()).results.filter(r => got.has(r.n)).map(r => ({n: r.n, t: r.t, s: readScan(r.vals, r.fix)})).filter(r => r.s && r.s.lv && !r.s.fault && r.t > 0).map(({n, t, s}) => ({n, t, l: s.lv}));
  const J = JSON.stringify(rows), of = k => `json_extract(j.value, '$.${k}')`, free = `NOT EXISTS (SELECT 1 FROM charfree f WHERE f.name = ${of("name")} AND f.user = ${of("user")})`,   // released meanwhile
    same = `${of("world")} = chars.world AND ${of("name")} = chars.name AND ${of("user")} IS NOT NULL AND ${free}`;
  await db.batch([
    // a page nobody claimed yet: the account's newer save replaces it, a newer scan keeps its values. The equipment comes from a private history, so others only see it once its owner shows it
    db.prepare(`DELETE FROM chars WHERE user IS NULL AND EXISTS (SELECT 1 FROM json_each(?) j WHERE ${same} AND ${of("t")} >= chars.t AND ${of("by")} != 'cr')`).bind(J),
    db.prepare(`INSERT OR IGNORE INTO chars (world, name, shown, level, job, t, user, lvby, fault, claimed, data, hide) SELECT ${["world", "name", "shown", "level", "job", "t", "user", "by", "fault"].map(of)}, CASE WHEN ${of("user")} IS NULL THEN NULL ELSE ?2 END, ${of("data")}, ${of("hide")} FROM json_each(?1) j WHERE ${free}`).bind(J, now),
    db.prepare(`UPDATE chars SET user = (SELECT ${of("user")} FROM json_each(?1) j WHERE ${same}), claimed = ?2, hide = COALESCE(hide, ',gear,') WHERE user IS NULL AND EXISTS (SELECT 1 FROM json_each(?1) j WHERE ${same})`).bind(J, now),
    // the first time at each level, from all scans that count; a level above the last scan was a misread
    db.prepare(`INSERT OR IGNORE INTO charlevels (world, name, level, t) SELECT c.world, c.name, ${of("l")}, MIN(${of("t")}) FROM chars c JOIN json_each(?1) j ON ${of("n")} = c.name
      WHERE c.lvby != 'cr' AND EXISTS (SELECT 1 FROM json_each(?2) q WHERE json_extract(q.value, '$.world') = c.world AND json_extract(q.value, '$.name') = c.name) AND ${of("l")} BETWEEN 1 AND c.level GROUP BY c.world, c.name, ${of("l")}`).bind(JSON.stringify(seen), J),
    db.prepare("INSERT OR REPLACE INTO charmiss (name, t) SELECT value, ?2 FROM json_each(?1)").bind(JSON.stringify(none), now)]);
  return {left, made: rows.length, none: none.map(n => [n, known.has(n)])};
}
// how a job of our own that runs on RUN_CRON did, for the admin page (Actions)
const ranOwn = (env, k, res, why, more = {}) => env.DB.prepare("INSERT OR REPLACE INTO runs (k, t, res, why, run, state, key) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(k, Date.now(), res, why, more.run || null, more.state || null, more.key || null).run();
/* "Take over older characters" by itself, once a day (Niels, 2 Jan): 100 characters each time RUN_CRON comes by, until there are none left. run = the day, key = what it did so far */
async function fillAll(env){
  const db = env.DB, run = new Date().toISOString().slice(0, 10); if (!env.CLASSICRANK_KEY || (await offKeys(env)).some(k => k === "fillall" || k === "scans")) return;
  const was = await db.prepare("SELECT run, state, key FROM runs WHERE k = 'fillall'").first(), again = was && was.run === run; if (again && was.state !== "busy") return;
  const n = again ? JSON.parse(was.key) : {made: 0, none: 0}, save = (res, state, why) => ranOwn(env, "fillall", res, why, {run, state, key: JSON.stringify(n)});
  if (!again){ await db.prepare("DELETE FROM charmiss WHERE name != ''").run(); await save("success", "busy", "Started"); }
  try {
    for (let i = 0, left = 1; i < 5 && left; i++){ const f = await fillChars(env, null, true); if (f.off || f.busy) break; n.made += f.made; n.none += f.none.length; left = f.left;
      await save("success", left ? "busy" : "done", `${n.made} new pages, ${n.none} names without a page${left ? `, ${left} to go` : ""}`); await nap(1000); }
  } catch (e) { await save("failure", "busy", e.message + " (tried again within 15 minutes)"); }
}
/* ---------- a day after every scan and every new account: does ClassicRank know the name? (Niels, 2 Jan) ----------
   Not there = probably misread. It only gets another name when exactly one character fits: at most one letter wrong, the same job, about the same level and fame (fame is in the scan.txt of the
   debug repo). Tried on 60 names that are right, as if ClassicRank didn't have them: two wrong letters already gave a wrong one. namet = looked at; namok = decided, so a name put back stays. In doubt nothing happens: "Names to check" and the name field on the Ranking tab are for those.
   shortcut: no beginners, and no 3rd jobs until ClassicRank has them */
/* table nameskip: the names this check changed (made = into what, t = when). Put back by the player or an admin: skip = 1, the ignore list, and then it stays (Niels, 2 Jan).
   The same misread in a new scan isn't putting it back: then our scanner did it */
const nameKeep = (db, name) => db.prepare("UPDATE nameskip SET skip = 1 WHERE name = ?").bind(String(name).toLowerCase()).run();
async function nameBack(env, id, S){   // an account is about to be saved: does it get the old name again, without a new character import?
  const s = S && charName(S.charName) && await env.DB.prepare("SELECT made FROM nameskip WHERE name = ? AND skip = 0").bind(S.charName.toLowerCase()).first(); if (!s) return false;
  const u = await env.DB.prepare("SELECT json_extract(data, '$.S.charName') AS name, json_extract(data, '$.S.charImported') AS t FROM users WHERE id = ?").bind(id).first();
  return !!u && String(u.name).toLowerCase() === s.made.toLowerCase() && (u.t || 0) === (S.charImported || 0); }
const NAME_WAIT = 864e5, CR_JOB = {fpwizard: "Wizard (Fire/Poison)", ilwizard: "Wizard (Ice/Lightning)"};
const nameFits = (c, d) => { const a = c.name.toLowerCase(), b = d.name.toLowerCase(), n = typoDist(a, b, true), lv = Math.abs(d.level - c.lv);
  if (a === b) return false; if (b.length > 3 && lv <= 1 && (/^[a-z]$/.test(a.slice(b.length)) && a.startsWith(b) || /^[a-z]$/.test(a.slice(0, -b.length)) && a.endsWith(b))) return true;   // one letter too many at an end, from the edge of the name box: also with a misread job or fame
  return (/^(warrior|magician|bowman|thief)$/.test(c.job) || d.job === (CR_JOB[c.job] || HUB_JOBS[c.job])) && (n === 0 || n === 1 && a.length > 3 && c.fame != null && d.fame != null && Math.abs(d.fame - c.fame) <= 10); };
async function crTwin(env, c){   // c = {name, job, lv, fame}: the one character on ClassicRank this must be, null = none or not sure, undefined = no room to ask now
  const fam = Object.keys(FAM).find(f => FAM[f].test(c.job)), k = c.name.length < 6 ? 2 : c.name.length < 9 ? 3 : 4, at = i => Math.floor(i * c.name.length / k); if (!fam || !(c.lv >= 1)) return null;
  const parts = Array.from({length: k}, (_, i) => c.name.slice(at(i), at(i + 1))).filter(s => s.length > 1), R = new Map(); if (!await crRoom(env, parts.length)) return undefined;   // one wrong letter leaves the other parts whole
  for (const q of parts){ const t = await crGet(env, `/characters?q=${q}&family=${fam}&min_level=${Math.max(1, c.lv - 3)}&max_level=${c.lv + 5}&limit=500&fields=world,name,level,job,fame`); for (const d of t ? JSON.parse(t).data : []) if (nameFits(c, d)) R.set(d.name, d); await nap(1000); }
  return R.size === 1 ? [...R.values()][0] : null; }
async function checkNames(env){
  const db = env.DB, now = Date.now(); if (!env.CLASSICRANK_KEY || !env.GH_TOKEN || !env.DEBUG_REPO || (await offKeys(env)).includes("namecheck")) return;
  const S = (await db.prepare(`SELECT r.id, r.char, r.readas, r.user, r.t, r.vals, r.fix FROM reports r WHERE ${REAL} AND r.namet IS NULL AND r.namok IS NULL AND r.readas IS NULL AND r.t < ? ORDER BY r.t DESC LIMIT 40`).bind(now - NAME_WAIT).all()).results
    .map(row => { const s = readScan(row.vals, row.fix) || {}; return {row, name: row.char, job: String(s.job), lv: s.lv}; });
  const U = (await db.prepare("SELECT id, json_extract(data, '$.S.charName') AS name, json_extract(data, '$.S.char.job') AS job, json_extract(data, '$.S.level') AS lv, json_extract(data, '$.S.fame') AS fame FROM users WHERE namet IS NULL AND created < ? LIMIT 15").bind(now - NAME_WAIT).all()).results.map(u => ({...u, job: String(u.job), lv: +u.lv}));
  const all = [...S, ...U], names = [...new Set(all.map(c => c.name).filter(charName).map(n => n.toLowerCase()))], seen = c => (c.row ? db.prepare("UPDATE reports SET namet = ? WHERE id = ?").bind(now, c.row.id) : db.prepare("UPDATE users SET namet = ? WHERE id = ?").bind(now, c.id)); if (!all.length) return;
  const done = []; let n = 0;
  try {
    if (names.length && !await crRoom(env, 1)) return;
    const t = names.length && await crGet(env, `/characters?names=${names.join(",")}&fields=name&limit=200`), known = new Set(t ? JSON.parse(t).data.map(d => String(d.name).toLowerCase()) : []), ok = c => !charName(c.name) || known.has(c.name.toLowerCase()), fine = all.filter(ok);
    if (fine.length){ await db.batch(fine.map(seen)); n += fine.length; }
    for (const c of all.filter(c => !ok(c)).slice(0, 3)){
      const old = await db.prepare("SELECT t, skip FROM nameskip WHERE name = ?").bind(c.name.toLowerCase()).first(); let typed = false;
      if (c.row && !(old && old.skip)){ const f = await debugFile(env, `reports/${c.row.id}/scan.txt`); if (f.startsWith("(GitHub")) throw new Error(f); const m = /^Fame\s+(-?\d+)/m.exec(f); c.fame = m ? +m[1] : null;
        typed = /^Character:.*\(read: /m.test(f); }   // the scanner read something else: the player filled this name in
      if (old && !old.skip && typed && c.row.t > old.t){ await nameKeep(db, c.name); old.skip = 1; }
      if (old && old.skip){ await seen(c).run(); n++; continue; }
      const d = await crTwin(env, c); if (d === undefined) break;
      if (d && await nameTo(env, c, d, now)) done.push(`${c.name} → ${d.name}`);
      await seen(c).run(); n++; }
    if (done.length) await fixPages(db);
    const skip = (await db.prepare("SELECT shown FROM nameskip WHERE skip = 1 ORDER BY shown").all()).results.map(x => x.shown);
    if (n) await ranOwn(env, "namecheck", "success", `${n} names checked, ${done.length ? "corrected: " + done.join(", ") : "nothing to correct"}${skip.length ? ". Ignore list: " + skip.join(", ") : ""}`);
  } catch (e) { await ranOwn(env, "namecheck", "failure", e.message + " (tried again within 15 minutes)"); }
}
async function nameTo(env, c, d, now){   // the scan and the account that has it under the same wrong name
  const db = env.DB, low = c.name.toLowerCase(), row = c.row, id = row ? row.user || ((await db.prepare(`SELECT a.user FROM ${SAVED_SCANS} AND r.id = ? AND LOWER(a.name) = ? LIMIT 1`).bind(row.id, low).first()) || {}).user : c.id;
  if (!row && await db.prepare("SELECT 1 FROM chars WHERE name = ? AND user != ?").bind(d.name.toLowerCase(), id).first()) return false;   // only saved, never scanned, and that character is somebody else's
  const u = id && await db.prepare("SELECT data, updated FROM users WHERE id = ?").bind(id).first(), D = u && u.data ? JSON.parse(u.data) : {};
  if (D.S && String(D.S.charName || "").toLowerCase() === low){ D.S.charName = d.name; D.t = now;   // the newest "t": devices take it over when they sync, as after a correction on the admin page
    if (!(await db.prepare("UPDATE users SET data = ?, updated = ? WHERE id = ? AND updated IS ?").bind(JSON.stringify(D), now, id, u.updated).run()).meta.changes) throw new Error("an account was saved meanwhile"); }
  if (row){ await renameScan(db, {...row, owner: id}, d.name); const job = Object.keys(HUB_JOBS).find(k => (CR_JOB[k] || HUB_JOBS[k]) === d.job), first = /^(warrior|magician|bowman|thief)$/;
    if (job && job !== c.job && !first.test(job) && !first.test(c.job)) await db.prepare("UPDATE chars SET job = ?, score = NULL WHERE name = ? AND t = ?").bind(job, d.name.toLowerCase(), row.t).run();   // the job was misread too: the page gets ClassicRank's
    await db.prepare("UPDATE reports SET namok = 1 WHERE id = ?").bind(row.id).run(); }
  await db.prepare("INSERT OR REPLACE INTO nameskip (name, shown, made, t, skip) VALUES (?, ?, ?, ?, 0)").bind(low, c.name, d.name, now).run();
  await db.prepare("INSERT INTO audit (t, admin, action, target, detail) VALUES (?, '', 'namescan', ?, ?)").bind(now, d.name, `was ${c.name} (daily check: ${d.job}, Lv ${d.level}, fame ${d.fame} on ClassicRank)`).run(); return true;
}
async function putScores(req, env, user, out){
  const b = await readSmall(req) || {}, L = (Array.isArray(b.chars) ? b.chars : []).slice(0, 500).filter(c => c && cNum(c.score) > 0).map(c => ({world: String(c.world), name: String(c.name).toLowerCase(), t: +c.t, score: Math.round(c.score), v: cNum(c.scoreV, 999) || 1}));
  const r = await env.DB.prepare(`UPDATE chars SET score = json_extract(j.value, '$.score'), data = json_set(data, '$.scoreV', json_extract(j.value, '$.v')) FROM json_each(?1) j WHERE chars.world = json_extract(j.value, '$.world') AND chars.name = json_extract(j.value, '$.name') AND chars.t = json_extract(j.value, '$.t')
    AND chars.score IS NULL AND chars.lvby IN ('scan', 'admin') AND (?2 OR chars.user = ?3)`).bind(JSON.stringify(L), await isAdmin(env, user.id) ? 1 : 0, user.id).run();
  return out({ok: true, n: r.meta.changes});
}
async function chars(url, env, user, out){
  const q = k => url.searchParams.get(k), world = q("world");
  const full = r => { const {gearAt, gearLoose, ...d} = JSON.parse(r.data); if (!r.user || gearLoose) delete d.gear;   // equipment is only for a claimed character's page, and only what its claimer scanned; the admin page has the rest
    const mine = !!user && r.user === user.id, hide = Object.keys(CHAR_PARTS).filter(k => charHides(r, k)), c = {...d, ...charRow(r), hide, mine, can: mine, open: r.level > 0 && !r.fault && (CHARS_PUBLIC || owners(env).includes(r.user)), fault: mine && r.fault || undefined};
    if (mine) c.score = r.score; else hide.forEach(k => CHAR_PARTS[k].forEach(f => delete c[f])); return c; };
  if (q("mine")){ if (!user) return out({ok: false, error: "not logged in"}, 401);
    try { await fillChars(env, user.id); } catch (e) { console.log("fill", e.message); }
    return out({ok: true, chars: (await env.DB.prepare("SELECT * FROM chars WHERE user = ? ORDER BY t DESC").bind(user.id).all()).results.map(full)}); }
  if (!WORLDS.includes(world)) return out({ok: false, error: "bad world"}, 400);
  if (q("names") !== null){ const L = await charRows(env, user, world, q("names").split(",").filter(charName).slice(0, CHAR_MAX)); return out({ok: true, chars: q("levels") ? await charLevels(env, world, L) : L}); }
  if (q("q") !== null){ if (!/^[A-Za-z0-9]{1,12}$/.test(q("q"))) return out({ok: false, error: "bad name"}, 400); const t = q("q").toLowerCase();
    const L = await charFind(env, user, "world = ?3 AND INSTR(name, ?4) ORDER BY INSTR(name, ?4) > 1, name LIMIT 20", world, t), max = t.length < 4 ? 0 : t.length < 6 ? 1 : t.length < 9 ? 2 : 3;
    if (max && L.length < 20){ const has = new Set(L.map(r => r.name)), near = (await charCols(env, user, "name", "world = ?3", world)).filter(r => !has.has(r.name)).map(r => [r.name, typoDist(t, r.name)]).filter(x => x[1] <= max).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 20 - L.length).map(x => x[0]);
      if (near.length) L.push(...(await charFind(env, user, "world = ?3 AND name IN (SELECT value FROM json_each(?4))", world, JSON.stringify(near))).sort((a, b) => near.indexOf(a.name) - near.indexOf(b.name))); }
    return out({ok: true, chars: L.map(charRow)}); }
  if (!charName(q("name"))) return out({ok: false, error: "bad name"}, 400);
  const r = (await charFind(env, user, "world = ?3 AND name = ?4", world, q("name").toLowerCase()))[0], own = !!r && !!user && r.user === user.id;
  if (q("stats") !== null) return out({ok: true, stats: r && (own || !charHides(r, "stats") && !charHides(r, "levels")) ? await charStats(env, r) : []});
  return out({ok: true, char: r ? (await charLevels(env, world, [full(r)], own))[0] : null});
}
const cNum = (v, max = 1e6) => v !== null && v !== "" && Number.isFinite(+v) && +v >= 0 && +v <= max ? +v : undefined;
const cNums = (o, max) => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k, v]) => /^[A-Za-z]{2,12}$/.test(k) && typeof v === "number" && Math.abs(v) <= max).slice(0, 20));
const charGear = o => Object.fromEntries(Object.entries(o && typeof o === "object" ? o : {}).filter(([k, g]) => /^[a-z]{3,8}$/.test(k) && g && typeof g === "object").slice(0, 12)
  .map(([k, g]) => [k, {name: plain(g.name, 60), sub: cNum(g.sub, 99), plus: cNum(g.plus, 20), slots: cNum(g.slots, 20), st: cNums(g.st, 9999)}]));
const charData = b => ({st: cNums(b.st, 1e6), fame: Number.isFinite(b.fame) ? b.fame : undefined, exp: cNum(b.exp, 100), build: plain(b.build, 40) || undefined, skill: /^[a-z0-9-]{2,30}$/.test(b.skill) ? b.skill : undefined, skillLv: cNum(b.skillLv, 30), scoreV: cNum(b.scoreV, 999)});
async function saveScan(req, env, user, out, ctx){
  const b = await readSmall(req), now = Date.now();
  if (!b || !WORLDS.includes(b.world) || !charName(b.name) || !/^[a-z]{4,14}$/.test(b.job) || b.level != null && !(cNum(b.level, 200) >= 1)) return out({ok: false, error: "bad character"}, 400);
  if ((await offKeys(env)).includes("scans")) return out({ok: true, saved: false});
  const ip = await sha("scan" + (req.headers.get("CF-Connecting-IP") || "?")), key = b.name.toLowerCase(), me = user ? user.id : null;
  await env.DB.prepare("DELETE FROM suggrate WHERE t < ?").bind(now - 36e5).run();   // the same hour list as the suggestions, under its own hash
  const c = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM suggrate WHERE ip = ?1) AS n, (SELECT COUNT(*) FROM chars WHERE user = ?2 AND NOT (world = ?3 AND name = ?4)) AS own").bind(ip, me, b.world, key).first();
  if (c.n >= SCANS_HOUR || c.own >= CHAR_OWN) return out({ok: false, error: "too many"}, 429);
  // a name exists in only one world: your page from before the right world was known comes along, with what you hid and its levels
  if (me) await moveWorld(env.DB, b.world, key, me);
  const gear = charGear(b.gear);
  const hasGear = Object.keys(gear).length > 0 && (!!me || b.equip === true);   // equip: sent after the equipment step (a page from before 25 Dec could still hold the character before this one). A scan without equipment (only the stat window) leaves the equipment that is there
  // the equipment comes after the stat window: it never changes the level, and nothing of what an admin corrected
  const old = await env.DB.prepare("SELECT level, job, lvby, data FROM chars WHERE world = ? AND name = ?").bind(b.world, key).first(), kept = b.equip === true && old && old.lvby === "admin", d = {...charData(b), ...(kept ? {st: JSON.parse(old.data).st, exp: JSON.parse(old.data).exp} : {})};
  const same = old && old.level && (b.equip === true && old.lvby !== "cr" || b.level == null), level = same ? old.level : b.level == null ? null : Math.round(b.level), by = same ? old.lvby : level && "scan", job = kept ? old.job : b.job;   // no level = the scan couldn't read it: the one that is there stays, else crLevels asks ClassicRank
  const fault = by === "scan" ? scanFault(job, level, d.st) : null, score = kept || by !== "scan" && by !== "admin" || cNum(b.score) === undefined || b.level != null && Math.round(b.level) !== level ? null : Math.round(b.score);   // null: worked out by My Profile or the admin page
  const data = JSON.stringify({...d, ...(hasGear ? {gear, gearAt: now, gearLoose: me ? undefined : 1} : {})});
  const [, r] = await env.DB.batch([env.DB.prepare("INSERT INTO suggrate (ip, t) VALUES (?, ?)").bind(ip, now),
    env.DB.prepare(`INSERT INTO chars (world, name, shown, level, job, score, t, user, claimed, data, lvby, fault) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?12, ?13) ON CONFLICT(world, name) DO UPDATE SET
      shown = ?3, level = ?4, job = ?5, score = ?6, t = ?7, lvby = ?12, fault = ?13, user = COALESCE(chars.user, ?8), claimed = COALESCE(chars.claimed, ?9), data = CASE WHEN ?11 OR json_extract(chars.data, '$.gear') IS NULL THEN ?10
        ELSE json_patch(?10, json_object('gear', json_extract(chars.data, '$.gear'), 'gearAt', json_extract(chars.data, '$.gearAt'), 'gearLoose', json_extract(chars.data, '$.gearLoose'))) END,
      hide = CASE WHEN INSTR(chars.hide, ',auto,') THEN CASE WHEN INSTR(chars.hide, ',posts,') THEN ',posts,' END ELSE chars.hide END WHERE chars.user IS NULL OR chars.user = ?8`)
      .bind(b.world, key, b.name, level, job, score, now, me, me ? now : null, data, hasGear ? 1 : 0, by, fault)]);
  if (r.meta.changes && by === "scan" && !fault) await env.DB.prepare("INSERT OR IGNORE INTO charlevels (world, name, level, t) VALUES (?, ?, ?, ?)").bind(b.world, key, level, now).run();
  if (me && r.meta.changes && by === "scan" && !fault) ctx.waitUntil(mlSeen(env, me, b.world, b.name, {level, score: String((await env.DB.prepare("SELECT hide FROM chars WHERE world = ? AND name = ?").bind(b.world, key).first() || {}).hide || "").includes(",score,") ? null : score}, "scan").catch(e => console.log("maple leaf", e.message)));
  if (HUB_POWER && me && r.meta.changes && !(await offKeys(env)).includes("hubpower")){
    await env.DB.prepare("INSERT INTO hubpower (world, name, t) VALUES (?1, ?2, ?3) ON CONFLICT(world, name) DO UPDATE SET t = ?3").bind(b.world, key, now).run(); ctx.waitUntil(hubPower(env)); }
  return out({ok: true, saved: r.meta.changes > 0, claimed: r.meta.changes > 0 && !!me});   // saved false: someone else claimed it
}
/* ---------- gear scores to 86Hub: POST /characters/power, as in their proposal of 25 Dec 2026 (check it against their OpenAPI file before HUB_POWER goes on) ----------
   Only claimed characters: the Discord id is the one that claimed it with a login here. What must be sent waits in table hubpower and is read from chars at that
   moment, so a released character or a hidden gear score is not sent.
   shortcut: what 86Hub couldn't take (busy, down, key) goes along with the next scan of anyone; give the Worker a cron trigger if that takes too long */
const HUB_JOBS = {beginner: "Beginner", warrior: "Swordsman", fighter: "Fighter", page: "Page", spearman: "Spearman", crusader: "Crusader", whiteknight: "White Knight", dragonknight: "Dragon Knight",
  magician: "Magician", fpwizard: "F/P Wizard", ilwizard: "I/L Wizard", cleric: "Cleric", fpmage: "F/P Mage", ilmage: "I/L Mage", priest: "Priest", bowman: "Archer", hunter: "Hunter", crossbowman: "Crossbowman",
  ranger: "Ranger", sniper: "Sniper", thief: "Rogue", assassin: "Assassin", bandit: "Bandit", hermit: "Hermit", chiefbandit: "Chief Bandit"};
async function hubPower(env){
  await env.DB.prepare("DELETE FROM hubpower WHERE t < ?").bind(Date.now() - 7 * 864e5).run();
  const {results} = await env.DB.prepare("SELECT q.t AS qt, q.world, q.name, c.shown, c.level, c.job, c.score, c.t, c.user, c.hide, c.lvby, c.fault, json_extract(c.data, '$.scoreV') AS v FROM hubpower q LEFT JOIN chars c ON c.world = q.world AND c.name = q.name ORDER BY q.t DESC LIMIT 10").all();
  for (const c of results){
    if (c.user && c.score !== null && !c.fault && (c.lvby === "scan" || c.lvby === "admin") && !charHides(c, "score") && HUB_JOBS[c.job]){
      const body = {discordId: String(c.user), name: c.shown, world: c.world[0].toUpperCase() + c.world.slice(1), level: c.level, job: HUB_JOBS[c.job], power: c.score, powerVersion: c.v || 1, scannedAt: new Date(c.t).toISOString()};
      let st = 0; try { st = (await fetch(HUB + "/characters/power", {method: "POST", headers: {"X-API-Key": env.HUB86_KEY, "Content-Type": "application/json", "Accept": "application/json", "User-Agent": "damagecheck.it/1.0"}, body: JSON.stringify(body)})).status; } catch (e) {}
      if (st !== 200 && st !== 404) console.log("86hub power", st);
      if (st === 401 || st === 403 || st === 429) return;   // key, permission or too many: the rest would get the same answer
      if (st !== 200 && st !== 400 && st !== 404) continue;   // down: later. 404 = not a character of this Discord account there, 400 = wrong for good: both never again
    }
    await env.DB.prepare("DELETE FROM hubpower WHERE world = ? AND name = ? AND t = ?").bind(c.world, c.name, c.qt).run();   // t: a newer scan stays
  }
}
async function unclaim(req, env, user, out){
  const b = await readSmall(req) || {};
  const bind = [String(b.world), String(b.name).toLowerCase(), user.id];
  const [, r] = await env.DB.batch([env.DB.prepare("INSERT OR IGNORE INTO charfree (world, name, user) SELECT world, name, user FROM chars WHERE world = ?1 AND name = ?2 AND user = ?3").bind(...bind),
    env.DB.prepare("UPDATE chars SET user = NULL, claimed = NULL, data = json_remove(data, '$.gear', '$.gearAt', '$.gearLoose') WHERE world = ?1 AND name = ?2 AND user = ?3").bind(...bind)]);
  return r.meta.changes ? out({ok: true}) : out({ok: false, error: "not yours"}, 403);
}
async function hideParts(req, env, user, out){
  const b = await readSmall(req) || {}, L = Object.keys(CHAR_PARTS).filter(k => Array.isArray(b.hide) && b.hide.includes(k));
  const r = await env.DB.prepare("UPDATE chars SET hide = ? WHERE world = ? AND name = ? AND user = ?").bind("," + L.join(",") + ",", String(b.world), String(b.name).toLowerCase(), user.id).run();
  if (!r.meta.changes) return out({ok: false, error: "not yours"}, 403);
  // what is hidden goes from Maple Leaf too, where others may follow this character
  const g = mlAny(b.world, b.name); if (L.includes("posts")) await mlWipe(env, [g]); else await env.DB.prepare("DELETE FROM mlposts WHERE user = ?1 AND (kind = 'level' AND ?2 OR kind = 'gear' AND ?3)").bind(g, L.includes("levels") ? 1 : 0, L.includes("score") ? 1 : 0).run();
  return out({ok: true, hide: L});
}

/* ---------- the party finder (party-finder/, and the Discord bot at the end of this block) ----------
   One mechanism: a party with free places. Queueing = into the fullest party that suits you and where you suit everyone, else a party of your own that others are put in.
   Who queued and is still alone (pQ: a quick party of one) is the player queue; a place to go is optional there. Leaders invite from it (inv), by hand or with seek: then who suits is invited, also who queues later.
   GET /party?world=   the parties with room, plus your own (mine), however full, the active ones, the queue and your invites   ·   POST /party {op, world, …}: see partyDo
   A character joins with what its last stat window scan says (level, job, gear score), and only its claimer can. Nobody gets to see a Discord id or name.
   Kept as one row per world: a page that asks every 20 seconds reads one row (D1's daily read limit), and a change only goes through when nobody else saved in between (partyEdit).
   shortcut: fine up to some hundreds of parties at once; a table with a row per party when it gets busier than that
   A party: {id, kind: "pq" | "map" | "boss", what (of a boss: the map it is on), size, min, lv: [from, to], jobs: [] = all, pl: [] = the jobs that places are kept for (the leader's own place doesn't count), lf: [] = the same without doubles, for a page from before pl; there it was only a wish, sc: least gear score, note, ch: channel, voice, auto: false = the leader says yes first, at: planned start,
     vc: a Discord invite to talk, msg: what the leader says at the start (both only for who is in it),
     run: ["rush", "bonus"] = what kind of run of a party quest (for who queues: what they want), inv: [{u, n, t, no}] invited, from the queue or from who went away (no: they said no; j: for the place kept for this job), seek: inviting by itself,
     out: [{…member, t, left}] who went away, for the page (kicked), to report and to invite back; left = by themselves, quick: made by queueing, t, til: gone after this, full: since when it is complete, on: since when it is playing (the leader pressed Start; it stays complete, unless they look for another player), mem: [{u, n, job, lv, sc, dm, mark}] (the first one leads), ask: same, no: [u] sent away, posts: [[channel, message]] on Discord} */
const PARTY_PQ = {"kpq":{"name":"Kerning City Party Quest","lv":21,"size":4,"min":4,"ch":{"windia":"3 to 9","zenith":"3 to 4"},"at":"Lakelis in Kerning City","pic":"010003000"},"road":{"name":"The Road Home (FHPQ)","lv":41,"size":4,"min":3,"ch":{"windia":"10 to 14","zenith":"5 to 6"},"at":"Moss Firefly in The Faded Threshold, after the quest Light for the Road","pic":"080004500"}};   // written by scripts/build_party.js
const PARTY_BOSS = {"010000013":["Mano",20],"010004057":["Stumpy",35],"010001005":["Mushmom",40],"010003112":["Shade",48],"010005078":["Zombie Mushmom",55],"010006121":["Rotten Mushmom",60],"010007042":["King Clang",50],"010005105":["Jr. Balrog",80]};   // written by scripts/build_party.js
const PARTY_MAPS = {"000000030":["East Entrance to Mushroom Town","Tutorial Jr. Sentinel Lv 1"],"000000040":["Snail Hunting Ground I","Snail Lv 1"],"000000041":["Snail Hunting Ground II","Snail Lv 1, Blue Snail Lv 2"],"000000042":["Snail Hunting Ground III","Blue Snail Lv 2, Snail Lv 1, Red Snail Lv 4"],"000000050":["A Split Road","Blue Snail Lv 2, Shroom Lv 3, Red Snail Lv 4"],"000001000":["The Field West of Amherst","Red Snail Lv 4, Shroom Lv 3, Blue Snail Lv 2, Snail Lv 1"],"000001001":["In a Small Forest","Snail Lv 1, Shroom Lv 3, Blue Snail Lv 2, Red Snail Lv 4"],"000001002":["Dangerous Forest","Snail Lv 1, Orange Mushroom Lv 8, Red Snail Lv 4, Blue Snail Lv 2"],"000001003":["Rainbow Street: Mushroom Garden","Shroom Lv 3, Snail Lv 1, Orange Mushroom Lv 8"],"000001004":["Snail Garden","Blue Snail Lv 2, Snail Lv 1, Red Snail Lv 4"],"000001005":["Hunting Ground Middle of the Forest I","Snail Lv 1, Blue Snail Lv 2, Shroom Lv 3, Red Snail Lv 4"],"000001006":["Hunting Ground Middle of the Forest II","Blue Snail Lv 2, Snail Lv 1, Shroom Lv 3, Red Snail Lv 4"],"000001014":["Snail Field of Flowers","Red Snail Lv 4, Blue Snail Lv 2, Snail Lv 1, Orange Mushroom Lv 8"],"000001020":["The Field East of Amherst","Red Snail Lv 4, Orange Mushroom Lv 8, Blue Snail Lv 2, Snail Lv 1"],"000001021":["Tomato Field","Snail Lv 1, Blue Snail Lv 2, Red Snail Lv 4, Orange Mushroom Lv 8"],"010000010":["Right Around Lith Harbor","Blue Snail Lv 2, Red Snail Lv 4, Slime Lv 6"],"010000011":["Thicket Around the Beach I","Snail Lv 1, Red Snail Lv 4, Blue Snail Lv 2, Stump Lv 5"],"010000012":["Thicket Around the Beach II","Pig Lv 7, Slime Lv 6, Snail Lv 1, Orange Mushroom Lv 8"],"010000013":["Thicket Around the Beach III","Snail Lv 1, Stump Lv 5, Orange Mushroom Lv 8, Red Snail Lv 4"],"010000020":["3-Way Road-Split","Slime Lv 6, Blue Snail Lv 2, Red Snail Lv 4, Orange Mushroom Lv 8"],"010000021":["The Pig Beach","Pig Lv 7, Ribbon Pig Lv 10, Red Snail Lv 4, Blue Snail Lv 2"],"010000022":["Beach Hunting Ground","Blue Snail Lv 2, Slime Lv 6, Ribbon Pig Lv 10, Red Snail Lv 4"],"010001002":["An Empty House","Orange Mushroom Lv 8"],"010001003":["Pig Park","Iron Hog Lv 28"],"010001004":["Pig Park II","Iron Hog Lv 28"],"010001005":["Someone Else's House","Iron Hog Lv 28, Fairy Lv 29, Mushmom Lv 40"],"010001010":["Henesys Hunting Ground I","Shroom Lv 3, Red Snail Lv 4, Slime Lv 6, Orange Mushroom Lv 8"],"010001011":["Henesys Hunting Ground II","Stump Lv 5, Slime Lv 6, Orange Mushroom Lv 8, Shroom Lv 3"],"010001012":["Henesys Hunting Ground III","Slime Lv 6, Green Mushroom Lv 14, Orange Mushroom Lv 8, Stump Lv 5"],"010001020":["A Hill West of Henesys","Stump Lv 5, Pig Lv 7, Ribbon Pig Lv 10, Slime Lv 6"],"010001021":["Hidden Street: Mushroom Garden","Orange Mushroom Lv 8, Shroom Lv 3, Red Snail Lv 4"],"010001030":["Forest West of Henesys","Blue Snail Lv 2, Snail Lv 1, Red Snail Lv 4, Slime Lv 6"],"010001060":["The Hill East of Henesys","Shroom Lv 3, Red Snail Lv 4, Slime Lv 6, Blue Snail Lv 2"],"010001070":["The Rain-Forest East of Henesys","Pig Lv 7, Ribbon Pig Lv 10"],"010001080":["The Forest East of Henesys","Pig Lv 7, Ribbon Pig Lv 10, Snail Lv 1, Slime Lv 6"],"010001081":["The Blue Mushroom Forest","Blue Mushroom Lv 19, Slime Lv 6, Blue Snail Lv 2, Red Snail Lv 4"],"010001090":["The Road to the Dungeon","Blue Mushroom Lv 19, Shroom Lv 3, Ribbon Pig Lv 10, Slime Lv 6"],"010001100":["Henesys Dungeon Entrance","Slime Lv 6, Green Mushroom Lv 14, Blue Mushroom Lv 19, Lupin Lv 37"],"010001101":["The Breathing Rock","Blue Mushroom Lv 19, Lupin Lv 37, Stone Golem Lv 56, Fairy Lv 29"],"010001102":["The Entrance of Golem's Temple","Blue Mushroom Lv 19, Stone Golem Lv 56, Fairy Lv 29"],"010001103":["Golem's Temple I","Stone Golem Lv 56, Blue Mushroom Lv 19, Lupin Lv 37, Fairy Lv 29"],"010001104":["Golem's Temple II","Stone Golem Lv 56, Blue Mushroom Lv 19, Lupin Lv 37, Fairy Lv 29"],"010001105":["Golem's Temple III","Stone Golem Lv 56, Lupin Lv 37, Blue Mushroom Lv 19, Fairy Lv 29"],"010001106":["Golem's Temple IV","Stone Golem Lv 56, Blue Mushroom Lv 19, Fairy Lv 29"],"010002010":["The Field South of Ellinia","Stump Lv 5, Slime Lv 6, Dark Stump Lv 11, Green Mushroom Lv 14"],"010002020":["The Forest of Wisdom","Green Mushroom Lv 14, Slime Lv 6, Snail Lv 1"],"010002021":["Monkey Forest I","Lupin Lv 37, Green Mushroom Lv 14"],"010002022":["Tree Dungeon, Monkey Forest I","Zombie Lupin Lv 41, Curse Eye Lv 33"],"010002023":["Monkey Forest II","Zombie Lupin Lv 41, Lupin Lv 37"],"010002024":["Tree Dungeon, Monkey Forest II","Zombie Lupin Lv 41, Curse Eye Lv 33"],"010002025":["The Forest of Evil I","Malady Lv 55, Zombie Lupin Lv 41"],"010002026":["The Forest of Evil II","Malady Lv 55, Zombie Lupin Lv 41"],"010002027":["Downstairs at the Forest","Horny Mushroom Lv 22, Green Mushroom Lv 14, Slime Lv 6, Lupin Lv 37"],"010002030":["The Forest South of Ellinia","Slime Lv 6, Stump Lv 5, Snail Lv 1, Green Mushroom Lv 14"],"010002031":["Dungeon, Southern Forest I","Slime Lv 6"],"010002032":["Dungeon, Southern Forest II","Green Mushroom Lv 14, Slime Lv 6"],"010002033":["Dungeon, Southern Forest III","Green Mushroom Lv 14, Slime Lv 6"],"010002034":["Dungeon, Southern Forest IV","Horny Mushroom Lv 22, Green Mushroom Lv 14, Slime Lv 6, Blue Mushroom Lv 19"],"010002050":["The Field Up North of Ellinia","Slime Lv 6, Stump Lv 5, Snail Lv 1"],"010002060":["The Tree That Grew I","Slime Lv 6, Dark Stump Lv 11, Stump Lv 5"],"010002061":["The Tree That Grew II","Slime Lv 6, Stump Lv 5, Dark Stump Lv 11"],"010002062":["The Tree That Grew III","Stump Lv 5, Dark Stump Lv 11, Green Mushroom Lv 14"],"010002070":["The Forest North of Ellinia","Slime Lv 6, Stump Lv 5, Axe Stump Lv 17, Snail Lv 1"],"010002072":["Tree Dungeon, Forest Up North I","Slime Lv 6, Horny Mushroom Lv 22"],"010002073":["Tree Dungeon, Forest Up North II","Horny Mushroom Lv 22, Green Mushroom Lv 14, Slime Lv 6"],"010002074":["Tree Dungeon, Forest Up North III","Green Mushroom Lv 14, Horny Mushroom Lv 22, Slime Lv 6"],"010002075":["Tree Dungeon, Forest Up North IV","Green Mushroom Lv 14, Slime Lv 6"],"010002076":["Tree Dungeon, Forest Up North V","Horny Mushroom Lv 22, Slime Lv 6, Green Mushroom Lv 14"],"010002080":["Tree Dungeon, Forest Up North VI","Curse Eye Lv 33, Fairy Lv 29"],"010002081":["Tree Dungeon, Forest Up North VII","Curse Eye Lv 33, Cold Eye Lv 40, Fairy Lv 29"],"010002082":["Tree Dungeon, Forest Up North VIII","Curse Eye Lv 33"],"010002083":["Tree Dungeon, Forest Up North IX","Curse Eye Lv 33"],"010003010":["Kerning City Construction Site","Stump Lv 5, Octopus Lv 12, Blue Snail Lv 2, Orange Mushroom Lv 8"],"010003011":["Caution Falling Down","Octopus Lv 12, Orange Mushroom Lv 8, Blue Mushroom Lv 19"],"010003020":["L Forest I","Ribbon Pig Lv 10, Shroom Lv 3, Pig Lv 7, Blue Snail Lv 2"],"010003030":["L Forest II","Ribbon Pig Lv 10, Pig Lv 7, Shroom Lv 3, Slime Lv 6"],"010003040":["L Forest III","Slime Lv 6, Red Snail Lv 4, Green Mushroom Lv 14, Pig Lv 7"],"010003050":["Kerning City Middle Forest I","Blue Snail Lv 2, Red Snail Lv 4, Slime Lv 6, Orange Mushroom Lv 8"],"010003051":["Kerning City Middle Forest II","Slime Lv 6, Blue Snail Lv 2, Red Snail Lv 4, Orange Mushroom Lv 8"],"010003052":["Kerning City Middle Forest III","Slime Lv 6, Orange Mushroom Lv 8, Red Snail Lv 4, Blue Snail Lv 2"],"010003061":["Kerning City Subway: Line 1 <Area 1>","Bubbling Lv 15"],"010003062":["Kerning City Subway: Transfer Area","Stirge Lv 20"],"010003063":["Kerning City Subway: Line 1 <Area 2>","Jr. Wraith Lv 34, Stirge Lv 20"],"010003064":["Kerning City Subway: Line 1 <Area 3>","Wraith Lv 48, Jr. Wraith Lv 34, Stirge Lv 20"],"010003065":["Kerning City Subway: Line 1 <Area 4>","Wraith Lv 48"],"010003066":["Kerning City Subway: Line 2 <Area 1>","Jr. Wraith Lv 34, Jr. Necki Lv 21"],"010003067":["Kerning City Subway: Line 2 <Area 2>","Wraith Lv 48, Jr. Wraith Lv 34, Jr. Necki Lv 21"],"010003068":["Kerning City Subway: Line 2 <Area 3>","Wraith Lv 48"],"010003070":["Sunset Sky","Stump Lv 5, Orange Mushroom Lv 8, Blue Snail Lv 2, Dark Stump Lv 11"],"010003080":["Construction Site North of Kerning City","Red Snail Lv 4, Dark Stump Lv 11, Orange Mushroom Lv 8, Octopus Lv 12"],"010003081":["Northern Top of Construction Site","Octopus Lv 12, Orange Mushroom Lv 8, Blue Mushroom Lv 19"],"010003090":["The Swamp of Despair I","Ligator Lv 31, Jr. Necki Lv 21, Slime Lv 6, Horny Mushroom Lv 22"],"010003091":["The Swamp of Despair II","Ligator Lv 31, Horny Mushroom Lv 22, Jr. Necki Lv 21, Slime Lv 6"],"010003092":["The Swamp of Despair III","Ligator Lv 31, Jr. Necki Lv 21, Slime Lv 6"],"010003093":["Dangerous Croko I","Jr. Necki Lv 21, Ligator Lv 31, Slime Lv 6, Croco Lv 52"],"010003094":["Dangerous Croko II","Croco Lv 52, Jr. Necki Lv 21, Slime Lv 6"],"010003095":["Monkey Swamp I","Lupin Lv 37, Jr. Necki Lv 21"],"010003096":["Monkey Swamp II","Zombie Lupin Lv 41, Lupin Lv 37, Jr. Necki Lv 21"],"010003097":["Monkey Swamp III","Zombie Lupin Lv 41, Jr. Necki Lv 21"],"010003102":["Line 3 Construction Site: B1 <Subway Depot>","Bubbling Lv 15"],"010003105":["Line 3 Construction Site: B2 <Subway Depot>","Jr. Wraith Lv 34, Jr. Boogie 1 Lv 35"],"010003109":["Line 3 Construction Site: B3 <Subway Depot>","Wraith Lv 48, Jr. Boogie 1 Lv 35, Jr. Boogie 2 Lv 35"],"010003110":["The Murky Swamp I","Ligator Lv 31, Jr. Necki Lv 21"],"010003111":["The Murky Swamp II","Ligator Lv 31, Jr. Necki Lv 21"],"010003112":["Cabin of the Forsaken","Shade Lv 48"],"010004010":["West Street Corner of Perion","Stump Lv 5, Dark Stump Lv 11, Blue Snail Lv 2, Green Mushroom Lv 14"],"010004020":["West Rocky Mountain I","Stump Lv 5, Red Snail Lv 4, Axe Stump Lv 17"],"010004021":["West Rocky Mountain II","Stump Lv 5, Red Snail Lv 4, Dark Stump Lv 11, Axe Stump Lv 17"],"010004022":["West Rocky Mountain III","Green Mushroom Lv 14, Red Snail Lv 4, Stump Lv 5, Dark Axe Stump Lv 23"],"010004023":["West Rocky Mountain IV","Wild Boar Lv 25, Dark Axe Stump Lv 23, Lupin Lv 37, Axe Stump Lv 17"],"010004030":["West Domain of Perion","Dark Stump Lv 11, Stump Lv 5, Green Mushroom Lv 14, Blue Snail Lv 2"],"010004040":["Perion Street Corner","Stump Lv 5, Dark Stump Lv 11, Red Snail Lv 4, Snail Lv 1"],"010004041":["Land of Wild Boar","Wild Boar Lv 25, Dark Axe Stump Lv 23, Jr. Boogie 1 Lv 35, Jr. Boogie 2 Lv 35"],"010004042":["Over the Wall","Axe Stump Lv 17, Dark Axe Stump Lv 23, Stump Lv 5, Dark Stump Lv 11"],"010004050":["East Rocky Mountain I","Red Snail Lv 4, Stump Lv 5, Dark Stump Lv 11, Blue Snail Lv 2"],"010004051":["East Rocky Mountain II","Stump Lv 5, Axe Stump Lv 17, Red Snail Lv 4"],"010004052":["East Rocky Mountain III","Dark Stump Lv 11, Axe Stump Lv 17, Red Snail Lv 4, Stump Lv 5"],"010004053":["East Rocky Mountain IV","Dark Axe Stump Lv 23, Dark Stump Lv 11, Snail Lv 1, Axe Stump Lv 17"],"010004054":["East Rocky Mountain V","Dark Axe Stump Lv 23, Dark Stump Lv 11, Red Snail Lv 4, Fire Boar Lv 32"],"010004055":["East Rocky Mountain VI","Dark Axe Stump Lv 23, Fire Boar Lv 32, Dark Stump Lv 11, Axe Stump Lv 17"],"010004056":["East Rocky Mountain VII","Copper Drake Lv 45, Fire Boar Lv 32, Dark Axe Stump Lv 23"],"010004057":["Parched Land","Axe Stump Lv 17, Dark Axe Stump Lv 23, Jr. Boogie 1 Lv 35, Jr. Boogie 2 Lv 35"],"010004060":["Rocky Road I","Stump Lv 5, Red Snail Lv 4, Snail Lv 1, Green Mushroom Lv 14"],"010004070":["Rocky Road II","Snail Lv 1, Stump Lv 5, Dark Stump Lv 11, Axe Stump Lv 17"],"010004080":["Rocky Road III","Dark Axe Stump Lv 23, Red Snail Lv 4, Wild Boar Lv 25, Axe Stump Lv 17"],"010004090":["East Domain of Perion","Blue Snail Lv 2, Green Mushroom Lv 14, Dark Stump Lv 11, Dark Axe Stump Lv 23"],"010004091":["The Land of Wild Boar II","Wild Boar Lv 25, Axe Stump Lv 17, Dark Stump Lv 11, Dark Axe Stump Lv 23"],"010004100":["Deep Valley I","Red Snail Lv 4, Dark Axe Stump Lv 23, Dark Stump Lv 11, Wild Boar Lv 25"],"010004101":["Dangerous Valley","Fire Boar Lv 32, Copper Drake Lv 45"],"010004102":["Dangerous Valley II","Red Drake Lv 60, Fire Boar Lv 32, Copper Drake Lv 45"],"010004110":["Deep Valley II","Axe Stump Lv 17, Dark Stump Lv 11, Dark Axe Stump Lv 23, Wild Boar Lv 25"],"010004111":["The Burnt Land I","Fire Boar Lv 32, Dark Axe Stump Lv 23"],"010004112":["The Burnt Land II","Fire Boar Lv 32, Dark Axe Stump Lv 23"],"010004113":["The Burnt Land III","Fire Boar Lv 32, Dark Axe Stump Lv 23"],"010004114":["The Burnt Land IV","Fire Boar Lv 32, Lupin Lv 37, Dark Axe Stump Lv 23"],"010004115":["The Burnt Land V","Fire Boar Lv 32, Lupin Lv 37, Dark Axe Stump Lv 23"],"010004120":["Deep Valley III","Axe Stump Lv 17, Dark Axe Stump Lv 23, Dark Stump Lv 11, Fire Boar Lv 32"],"010004121":["Perion Dungeon Entrance","Dark Axe Stump Lv 23, Wild Boar Lv 25, Dark Stump Lv 11, Fire Boar Lv 32"],"010004130":["Excavation Site I","Ghost Stump Lv 19, Wooden Mask Lv 23"],"010004131":["Excavation Site II","Wooden Mask Lv 23, Rocky Mask Lv 24, Ghost Stump Lv 19"],"010004132":["Excavation Site III","Rocky Mask Lv 24, Wooden Mask Lv 23"],"010004134":["Victoria Road: Remains <Tomb> I","Skeledog Lv 44, Mummydog Lv 47"],"010004135":["Victoria Road: Remains <Tomb> II","Skeledog Lv 44, Mummydog Lv 47, Skeleton Soldier Lv 57"],"010004136":["Victoria Road: Remains <Tomb> III","Mummydog Lv 47, Skeledog Lv 44, Skeleton Soldier Lv 57"],"010004137":["Victoria Road: Remains <Tomb> IV","Officer Skeleton Lv 63, Commander Skeleton Lv 73"],"010004138":["Victoria Road: Remains <Cliff>","Commander Skeleton Lv 73, Officer Skeleton Lv 63"],"010004140":["Camp 1","Skeleton Soldier Lv 57, Officer Skeleton Lv 63"],"010004141":["Camp 2","Skeleton Soldier Lv 57, Officer Skeleton Lv 63"],"010004142":["Camp 3","Officer Skeleton Lv 63, Skeleton Soldier Lv 57"],"010005010":["Swampy Land in a Deep Forest","Slime Lv 6, Green Mushroom Lv 14, Horny Mushroom Lv 22, Dark Stump Lv 11"],"010005011":["Hunting Ground in the Deep Forest I","Jr. Necki Lv 21, Curse Eye Lv 33, Slime Lv 6, Octopus Lv 12"],"010005012":["Hunting Ground in the Deep Forest II","Curse Eye Lv 33, Horny Mushroom Lv 22, Lupin Lv 37, Slime Lv 6"],"010005020":["Deep Forest","Slime Lv 6, Green Mushroom Lv 14, Snail Lv 1, Horny Mushroom Lv 22"],"010005030":["Damp Tree-Forest","Octopus Lv 12, Slime Lv 6, Jr. Necki Lv 21, Dark Axe Stump Lv 23"],"010005031":["Damp Forest","Octopus Lv 12, Jr. Necki Lv 21, Slime Lv 6"],"010005050":["Sleepy Dungeon I","Horny Mushroom Lv 22, Slime Lv 6, Green Mushroom Lv 14, Octopus Lv 12"],"010005051":["Sleepy Dungeon II","Lupin Lv 37, Slime Lv 6, Horny Mushroom Lv 22, Green Mushroom Lv 14"],"010005052":["Sleepy Dungeon III","Dark Stone Golem Lv 58, Curse Eye Lv 33, Lupin Lv 37, Jr. Necki Lv 21"],"010005053":["Sleepy Dungeon IV","Curse Eye Lv 33, Dark Stone Golem Lv 58, Jr. Necki Lv 21, Jr. Boogie 1 Lv 35"],"010005054":["Sleepy Dungeon V","Dark Stone Golem Lv 58, Jr. Necki Lv 21, Lupin Lv 37, Curse Eye Lv 33"],"010005060":["Ant Tunnel I","Horny Mushroom Lv 22, Zombie Mushroom Lv 24"],"010005061":["Ant Tunnel II","Zombie Mushroom Lv 24, Horny Mushroom Lv 22"],"010005062":["Ant Tunnel III","Zombie Mushroom Lv 24, Horny Mushroom Lv 22"],"010005063":["Ant Tunnel IV","Horny Mushroom Lv 22, Zombie Mushroom Lv 24"],"010005064":["Dark Cave","Stirge Lv 20, Horny Mushroom Lv 22, Zombie Mushroom Lv 24"],"010005065":["Dangerous Steam","Stirge Lv 20, Zombie Mushroom Lv 24, Horny Mushroom Lv 22"],"010005066":["Deep Ant Tunnel I","Zombie Mushroom Lv 24, Evil Eye Lv 27, Horny Mushroom Lv 22, Jr. Boogie 2 Lv 35"],"010005067":["Deep Ant Tunnel II","Evil Eye Lv 27, Horny Mushroom Lv 22, Zombie Mushroom Lv 24"],"010005070":["Ant Tunnel Park","Evil Eye Lv 27, Zombie Mushroom Lv 24, Horny Mushroom Lv 22"],"010005071":["The Cave of Evil Eye I","Evil Eye Lv 27, Jr. Boogie 2 Lv 35"],"010005072":["The Cave of Evil Eye II","Evil Eye Lv 27, Jr. Boogie 2 Lv 35"],"010005073":["The Cave of Evil Eye III","Evil Eye Lv 27, Jr. Boogie 2 Lv 35"],"010005074":["The Cave of Evil Eye IV","Evil Eye Lv 27, Jr. Boogie 2 Lv 35"],"010005075":["Drake Hunting Ground","Drake Lv 50, Horny Mushroom Lv 22, Jr. Boogie 2 Lv 35"],"010005076":["The Tunnel That Lost Light I","Cold Eye Lv 40, Drake Lv 50"],"010005077":["The Tunnel That Lost Light II","Cold Eye Lv 40, Drake Lv 50, Wild Kargo Lv 62"],"010005078":["The Grave of Mushmom","Zombie Mushroom Lv 24, Jr. Boogie 2 Lv 35, Zombie Mushmom Lv 55"],"010005090":["Drake's Meal Table","Drake Lv 50, Cold Eye Lv 40, Wild Kargo Lv 62, Snail Lv 1"],"010005091":["Wild Kargo's Area","Cold Eye Lv 40, Wild Kargo Lv 62"],"010005100":["Another Path","Cold Eye Lv 40"],"010005101":["Sanctuary Entrance I","Cold Eye Lv 40, Tauromacis Lv 70"],"010005102":["Sanctuary Entrance II","Cold Eye Lv 40, Tauromacis Lv 70"],"010005103":["Sanctuary Entrance III","Cold Eye Lv 40, Taurospear Lv 75, Tauromacis Lv 70"],"010005104":["Sanctuary Entrance IV","Cold Eye Lv 40, Taurospear Lv 75, Tauromacis Lv 70"],"010005105":["The Cursed Sanctuary","Jr. Balrog Lv 80"],"010006010":["Primeval Forest I","Aqumander Lv 43, Echopus Lv 45, Glowshroom Lv 39"],"010006020":["Primeval Forest II","Echopus Lv 45, Golden Stirge Lv 42, Aqumander Lv 43"],"010006022":["Hanging Gardens of Rot","Aqumander Lv 43, Glowshroom Lv 39, Rafflesia Lv 47"],"010006030":["Primeval Forest III","Aqumander Lv 43, Raffle Lv 40"],"010006031":["The Valley of Death","Rafflesia Lv 47, Zombie Lupin Lv 41, Zombie Mushroom Lv 24, Jr. Boogie 1 Lv 35"],"010006040":["Forgotten Entrance I","Aqumander Lv 43, Raffle Lv 40, Golden Stirge Lv 42"],"010006050":["Forgotten Entrance II","Raffle Lv 40, Glowshroom Lv 39, Lupin Lv 37"],"010006060":["Forgotten Entrance III","Glowshroom Lv 39, Raffle Lv 40, Curse Eye Lv 33"],"010006070":["The End of Fleeting Light","Rafflesia Lv 47, Aqumander Lv 43, Duskmander Lv 50, Glowshroom Lv 39"],"010006071":["Forgotten Dungeon Tunnel","Glowshroom Lv 39, Raffle Lv 40, Curse Eye Lv 33"],"010006072":["The Faded Canopy","Raffle Lv 40, Echopus Lv 45, Glowshroom Lv 39"],"010006080":["Forbidden Entrance","Rafflesia Lv 47, Duskmander Lv 50, Zombie Mushroom Lv 24, Golden Stirge Lv 42"],"010006090":["Perilous Descent I","Echopus Lv 45, Zombie Mushroom Lv 24, Jr. Boogie 2 Lv 35"],"010006100":["Perilous Descent II","Echopus Lv 45, Duskmander Lv 50, Zombie Mushroom Lv 24, Jr. Boogie 1 Lv 35"],"010006110":["Perilous Descent III","Duskmander Lv 50, Echopus Lv 45"],"010006120":["Decayed Tunnel I","Duskmander Lv 50, Evil Eye Lv 27"],"010006121":["Someone Else's Grave","Rotten Mushroom Lv 56, Zombie Mushroom Lv 24, Fairy Lv 29, Rotten Mushmom Lv 60"],"010006130":["Decayed Tunnel II","Rafflesia Lv 47, Zombie Lupin Lv 41, Jr. Boogie 2 Lv 35, Golden Stirge Lv 42"],"010006140":["Decayed Tunnel III","Rafflesia Lv 47, Myewood Lv 54, Golden Stirge Lv 42"],"010006141":["Rotting Shaft I","Rafflesia Lv 47, Duskmander Lv 50"],"010006142":["Rotting Shaft II","Duskmander Lv 50, Myewood Lv 54, Sporewood Lv 59, Fairy Lv 29"],"010006150":["Lingering Regret","Myewood Lv 54, Echopus Lv 45, Fairy Lv 29"],"010006160":["Precipice of Darkness","Rotten Mushroom Lv 56, Duskmander Lv 50, Zombie Lupin Lv 41, Zombie Mushroom Lv 24"],"010006161":["Dilapidated Tomb","Rotten Mushroom Lv 56, Sporewood Lv 59, Fairy Lv 29"],"010006162":["Another Sanctuary","Rotten Mushroom Lv 56, Sporewood Lv 59, Jr. Boogie 1 Lv 35, Golden Stirge Lv 42"],"010007010":["A Look-Out Shed Around the Beach","Lorang Lv 38, Lupin Lv 37"],"010007020":["Lorang Lorang","Lorang Lv 38, Lupin Lv 37"],"010007021":["Lorang Lorang Lorang","Lorang Lv 38, Tortie Lv 46"],"010007030":["Lorang and Clang","Clang Lv 49, Lorang Lv 38"],"010007031":["Clang and Lorang","Clang Lv 49, Lorang Lv 38, Tortie Lv 46"],"010007040":["Hot Sand","Tortie Lv 46, Clang Lv 49"],"010007042":["The King's Sandbar","Jr. Boogie 1 Lv 35, King Clang Lv 50"],"080000500":["Hidden Street: 1st Accompaniment <Bonus>","Horny Mushroom Lv 22, Green Mushroom Lv 14"]};   // written by scripts/build_party.js
const PARTY_CAP = 100;   // written by scripts/build_party.js
const PARTY_PAGE = "https://damagecheck.it/party-finder/";   // where the bot sends people
const PARTY_H = 36e5, PARTY_ASK = 9e5, PARTY_MAX = 200, PARTY_NEAR = 10;   // PARTY_NEAR: queueing for a map only puts you with people at most this many levels away (or who chose otherwise themselves); PARTY_ASK: this long before a playing party ends the page asks if it is still going
const PARTY_JOBS = ["beginner", "warrior", "fighter", "page", "spearman", "magician", "fpwizard", "ilwizard", "cleric", "bowman", "hunter", "crossbowman", "thief", "assassin", "bandit"];
const PARTY_CLS = {warrior: PARTY_JOBS.slice(1, 5), magician: PARTY_JOBS.slice(5, 9), cleric: ["cleric"], bowman: PARTY_JOBS.slice(9, 12), thief: PARTY_JOBS.slice(12)};   // for the bot, which asks for one
const PARTY_3RD = {crusader: "fighter", whiteknight: "page", dragonknight: "spearman", fpmage: "fpwizard", ilmage: "ilwizard", priest: "cleric", ranger: "hunter", sniper: "crossbowman", hermit: "assassin", chiefbandit: "bandit"};
const pJob = k => ({fpwizard: "F/P Wizard", ilwizard: "I/L Wizard", fpmage: "F/P Mage", ilmage: "I/L Mage", whiteknight: "White Knight", dragonknight: "Dragon Knight", chiefbandit: "Chief Bandit"})[k] || k[0].toUpperCase() + k.slice(1);
const pQ = p => !!p.quick && p.mem.length === 1 && !p.full && !p.on, pRun = (p, q) => !(p.run || []).length || !(q.run || []).length || p.run.every(x => q.run.includes(x));   // nothing ticked = either is fine
// pFits: room for this player; who just left may also come back while the others are playing
const pFits = (p, u) => pRoom(p) || p.mem.length < p.size && pAway(p).some(o => o.u === u), pLow = (p, m) => p.kind === "pq" && m.lv < PARTY_PQ[p.what].lv, pName = p => !p.what ? "any party quest, map or boss" : p.kind === "pq" ? PARTY_PQ[p.what].name : p.kind === "boss" ? PARTY_BOSS[p.what][0] : PARTY_MAPS[p.what][0], pKnown = (kind, what) => Object.hasOwn(kind === "pq" ? PARTY_PQ : kind === "map" ? PARTY_MAPS : kind === "boss" ? PARTY_BOSS : {}, what);
const pBase = m => PARTY_3RD[m.job] || m.job;
// pLeft: the jobs that the free places are still kept for; a player with that job takes such a place, whatever is ticked at Jobs, and the others need a place without one
const pLeft = p => { const L = [...(p.pl || [])]; for (const m of p.mem.slice(1)){ const i = L.indexOf(pBase(m)); if (i >= 0) L.splice(i, 1); } return L.slice(0, p.size - p.mem.length); };
const pTaken = (p, m) => { const L = pLeft(p); return L.length && !L.includes(pBase(m)) && L.length >= p.size - p.mem.length ? `it is looking for ${[...new Set(L)].map(pJob).join(", ")}` : null; };
const pWhy = (p, m) => m.lv < p.lv[0] ? `it needs level ${p.lv[0]}` : m.lv > p.lv[1] ? `it goes up to level ${p.lv[1]}` : pTaken(p, m) || (p.jobs.length && !p.jobs.includes(pBase(m)) && !pLeft(p).includes(pBase(m)) ? "it is looking for other jobs" : p.sc && !(m.sc >= p.sc) ? `it needs a gear score of ${p.sc}` : null);
const pRoom = p => !p.full && p.mem.length < p.size, pSoon = (p, now) => !p.at || p.at - now < PARTY_H / 2, pOf = (L, u) => L.find(p => [...p.mem, ...p.ask].some(m => m.u === u));
// the marks at a name, by Discord account, from what the admins decided about flags (page Requests): 1 = red flag, PARTY_FLAGS accepted flags from different leaders; 2 = white flag, PARTY_WRONG declined flags sent.
// pclear = an admin took the marks away: only what is decided after that counts
const PARTY_FLAGS = 2, PARTY_WRONG = 3;
async function pMarks(env, id = null){
  const by = {}; for (const r of (await env.DB.prepare(`SELECT s.about AS u, 1 AS bit FROM suggestions s LEFT JOIN pclear c ON c.user = s.about WHERE s.topic = 'party' AND s.status = 'accepted' AND s.about IS NOT NULL AND (?1 IS NULL OR s.about = ?1) AND s.decided > COALESCE(c.t, 0) GROUP BY s.about HAVING COUNT(DISTINCT s.user) >= ?2
    UNION ALL SELECT s.user, 2 FROM suggestions s LEFT JOIN pclear c ON c.user = s.user WHERE s.topic = 'party' AND s.status = 'declined' AND s.user IS NOT NULL AND (?1 IS NULL OR s.user = ?1) AND s.decided > COALESCE(c.t, 0) GROUP BY s.user HAVING COUNT(*) >= ?3`).bind(id, PARTY_FLAGS, PARTY_WRONG).all()).results) by[r.u] = (by[r.u] || 0) | r.bit;
  return by;
}
// after a decision: also in the parties somebody is in right now
async function pRemark(env, ids){
  const by = await pMarks(env); for (const w of WORLDS) await partyEdit(env, w, L => { const M = L.flatMap(p => [...p.mem, ...p.ask]).filter(m => ids.includes(m.u) && (m.mark || 0) !== (by[m.u] || 0)); M.forEach(m => m.mark = by[m.u]); return M.length ? {} : {no: "same"}; });
  return by;
}
const pMine = async (env, id) => { const [L, by] = await Promise.all([pChars(env, id), pMarks(env, id)]); return L.map(r => ({...r, mark: by[id]})); };
const pChars = async (env, id) => (await env.DB.prepare("SELECT world, shown, job, level, score, hide FROM chars WHERE user = ? AND level > 0 AND fault IS NULL AND lvby IN ('scan', 'admin') ORDER BY t DESC").bind(id).all()).results;
// the level in the party finder (Niels, 29 Dec): the newest one in the character history of the player's page, wherever it came from. Only here; rankings and partners keep the level of the last scan. The bot has no page: the scan
const pLv = v => Number.isInteger(v) && v >= 1 && v <= 200 ? v : null;
const pMember = (r, u, dm) => ({u, n: r.shown, job: r.job, lv: r.level, sc: charHides(r, "score") ? null : r.score, ...(r.mark ? {mark: r.mark} : {}), ...(dm ? {dm: 1} : {})});
async function partyEdit(env, world, f){   // f(list, now) changes the list and says what happened; {no: why} = nothing changes. Somebody else saved in between: once more on the new list
  for (let i = 0; i < 8; i++){
    const r = await env.DB.prepare("SELECT data, t FROM parties WHERE world = ?").bind(world).first(), now = Date.now(), all = r ? JSON.parse(r.data) : [], L = all.filter(p => p.til > now), a = f(L, now); if (a.no) return a; const inv = [...(a.inv || []), ...pSeek(L, now)];
    const save = r ? env.DB.prepare("UPDATE parties SET data = ?2, t = ?3 WHERE world = ?1 AND t = ?4").bind(world, JSON.stringify(L), Math.max(now, r.t + 1), r.t) : env.DB.prepare("INSERT OR IGNORE INTO parties (world, data, t) VALUES (?, ?, ?)").bind(world, JSON.stringify(L), now);
    if ((await save.run()).meta.changes) return {...a, L, v: r ? Math.max(now, r.t + 1) : now, inv, gone: [...(a.gone || []), ...all.filter(p => p.til <= now)]}; }
  throw new Error("busy, try again");
}
/* The level of who waits or plays comes from the page of that player, which may be closed or show another character. So ClassicRank is asked too, every half hour, 20 names in one request:
   a higher level counts at once (cr: never under it again). Only in the party finder: the character's own page, the rankings and partners keep the scanned level */
const lvAt = {};
async function partyLevels(env, world, L){
  const now = Date.now(), M = L.flatMap(p => [...p.mem, ...p.ask]).filter(m => !(now - m.crT < PARTY_H / 2)).slice(0, 20), k = world + M.map(m => m.n); if (!M.length || !env.CLASSICRANK_KEY || now - lvAt[world + "t"] < 6e4 && lvAt[world] === k) return; lvAt[world] = k; lvAt[world + "t"] = now;
  if (!await crRoom(env, 1)) return; const t = await crGet(env, `/characters?names=${M.map(m => m.n.toLowerCase()).join(",")}&world=${world}&fields=name,level,family`); if (!t) return; const D = new Map(JSON.parse(t).data.map(d => [String(d.name).toLowerCase(), d])), names = new Set(M.map(m => m.n));
  const a = await partyEdit(env, world, L => { for (const m of L.flatMap(p => [...p.mem, ...p.ask])) if (names.has(m.n)){ const d = D.get(m.n.toLowerCase()); m.crT = now; if (d && (m.job === "beginner" || !FAM[d.family] || FAM[d.family].test(m.job)) && pLv(d.level)){ m.cr = d.level; m.lv = Math.max(m.lv, d.level); } } return {}; }); await partyTell(env, world, a);
}
// what someone may choose for a party of their own; null = something is wrong with it
function partyConf(b, now){
  const pq = b.kind === "pq" && PARTY_PQ[b.what], from = Math.max(pq ? pq.lv : 1, Math.round(cNum(b.lvMin, 200) || 1)), to = Math.min(PARTY_CAP, Math.round(cNum(b.lvMax, 200) || 200)), size = Math.round(+b.size) || (pq ? pq.size : 0), run = pq && Array.isArray(b.run) ? ["rush", "bonus"].filter(x => b.run.includes(x)) : [], [note, msg] = [[b.note, 120], [b.msg, 200]].map(([s, n]) => plain(s, n).replace(/\s+/g, " ")), vc = String(b.vc || "").trim().replace(/^(?!https?:)(?=discord\.)/i, "https://"), at = b.at ? Math.round(+b.at) : null;
  if (from > to || !(size >= 2 && size <= 6) || at !== null && !(at > now - PARTY_H && at < now + 7 * 864e5) || /https?:|www\.|discord\.(gg|com)|\]\(/i.test(note + " " + msg)) return null;
  if (vc && !/^https:\/\/(discord\.gg\/|(www\.)?discord\.com\/(invite|channels)\/)[\w\/-]{2,80}$/i.test(vc)) return {bad: "The voice chat link must be a Discord invite, such as https://discord.gg/abc123."};
  const pl = Array.isArray(b.pl) ? b.pl.filter(j => PARTY_JOBS.includes(j)).slice(0, size - 1) : null, [jobs, lf] = [b.jobs, pl || b.lf].map(L => PARTY_JOBS.filter(j => Array.isArray(L) && L.includes(j))), odd = !pl && jobs.length && lf.find(j => !jobs.includes(j)); if (odd) return {bad: `You look for a ${pJob(odd)}, but that job can't join. Tick it at Jobs too.`};
  return {size, run, lv: [from, to], jobs, lf, pl: pl || [], sc: Math.round(cNum(b.score, 1e6) || 0) || null, note, ch: Math.round(cNum(b.ch, 40) || 0) || null, voice: b.voice === true || !!vc, vc: vc || null, msg, auto: b.auto !== false, at};
}
const pTil = (p, now) => p.on ? Math.max(p.til, now + 2 * PARTY_H + PARTY_ASK) : Math.max(now, p.at || 0) + 2 * PARTY_H;
function pDone(p, now){ if (p.mem.length < p.size) return; p.full = now; if (!p.on) p.til = pTil(p, now); p.ask = []; }
function pJoin(p, m, now){ p.ask = p.ask.filter(x => x.u !== m.u); p.mem.push(m); if (!p.at && !p.on) p.til = pTil(p, now); pDone(p, now); }
// someone left: a party that isn't playing yet looks for a new player by itself
function pLess(L, p, now){ if (p.full && !p.on){ p.full = null; p.til = pTil(p, now); } return p.full ? [] : pPull(L, p, now); }
// free places are filled with the people who queued for the same thing and are still on their own; gives the parties they leave empty
function pPull(L, p, now){
  const gone = []; if (!p.what || !p.auto || !pSoon(p, now)) return gone;
  for (const q of [...L]) if (pRoom(p) && q !== p && pQ(q) && q.kind === p.kind && q.what === p.what && pRun(p, q) && !p.no.includes(q.mem[0].u) && !pWhy(p, q.mem[0]) && p.mem.every(m => !pWhy(q, m))){ L.splice(L.indexOf(q), 1); gone.push(q); pJoin(p, q.mem[0], now); }
  return gone;
}
// invites: who left the queue is off the list (unless they were in this party less than half an hour ago), and a leader who searches invites as many as there are places (who wants the same first, then who waits longest). No answer after 5 minutes: somebody else gets a turn too
function pSeek(L, now){
  const Q = L.filter(pQ), out = [];
  for (const p of L){ if (!p.inv && !p.seek) continue; p.inv = (p.inv || []).filter(i => pFits(p, i.u) && (Q.some(q => q.mem[0].u === i.u) || !pOf(L, i.u) && pAway(p).some(o => o.u === i.u))); if (!p.seek || !pRoom(p)) continue;
    const wait = p.inv.filter(i => !i.no && now - i.t < 3e5), x = {...p, mem: [...p.mem, ...wait.map(i => (Q.find(q => q.mem[0].u === i.u) || {mem: [{}]}).mem[0])]};   // x: the party as if everyone who still thinks about it said yes
    for (const q of Q.filter(q => q !== p && (!q.what || q.kind === p.kind && q.what === p.what) && pRun(p, q) && !p.no.includes(q.mem[0].u) && !p.inv.some(i => i.u === q.mem[0].u)).sort((x, y) => !!y.what - !!x.what || x.t - y.t)) if (x.mem.length < p.size && !pWhy(x, q.mem[0])){ x.mem.push(q.mem[0]); p.inv.push({u: q.mem[0].u, n: q.mem[0].n, t: now, s: 1}); out.push({p, m: q.mem[0]}); } }
  return out;
}
/* everything you can do, on the list of one world. me = your character (pMember), or {u} for what needs none. Gives {p: the party, ev: what happened, who: to whom} or {no: why not}
   queue {kind, what, run} (without what: anywhere) · make {kind, what, …partyConf} · edit {…partyConf} · join {id} · leave · yes / kick {n: name} (kick also turns down who asks) · lead {n}: somebody else leads · go {ch, msg}: start with who is here · open: look for more · keep: 2 hours longer (when it is playing anyone in it may say so) · what {kind, what}: another map · close {id: admins only}
   invite {n}: somebody from the queue, also who doesn't suit, or who went away from this party less than half an hour ago · seek {on} · accept / decline {id}: your answer. Who queues may do anything else: that takes them out of the queue */
function partyDo(L, now, me, b, adm){
  const q = L.find(p => pQ(p) && p.mem[0].u === me.u), out = q && ["queue", "make", "join", "accept"].includes(b.op); if (out) L.splice(L.indexOf(q), 1);
  const a = partyOp(L, now, b.op === "accept" && q ? q.mem[0] : me, b, adm); return out && !a.no ? {...a, gone: [...(a.gone || []), q]} : a;
}
const pOut = (p, m, t, left) => { p.out = [...(p.out || []).filter(o => o.u !== m.u), {...m, t, left}].slice(-10); }, pAway = p => (p.out || []).filter(o => Date.now() - o.t < PARTY_H / 2 && !p.mem.some(m => m.u === o.u));   // pAway: gone less than half an hour ago
function partyOp(L, now, me, b, adm){
  const mine = pOf(L, me.u), lead = mine && mine.mem[0].u === me.u ? mine : null, op = b.op;
  if (op === "queue" || op === "make"){
    if (mine) return {no: "You are in a party already. Leave that one first."};
    const any = op === "queue" && !b.what; if (!any && !pKnown(b.kind, b.what)) return {no: "Pick a party quest or a map first."};
    if (L.length >= PARTY_MAX) return {no: "There are too many parties right now. Try again later."};
    const near = any || b.kind === "map" ? {lvMin: Math.max(1, me.lv - PARTY_NEAR), lvMax: Math.min(PARTY_CAP, me.lv + PARTY_NEAR), size: 6} : {size: any || b.kind !== "pq" || !pKnown(b.kind, b.what) ? 6 : PARTY_PQ[b.what].size}, c = partyConf(op === "queue" ? {kind: b.kind, what: b.what, run: b.run, ...near} : b, now); if (!c || c.bad) return {no: c ? c.bad : "Something in your requirements isn't right."};
    const p = {id: rand(6), kind: any ? "" : b.kind, what: any ? "" : b.what, ...c, ...(op === "queue" ? {quick: 1} : {}), t: now, til: Math.max(now, c.at || 0) + 2 * PARTY_H, by: me.u, mem: [me], ask: [], no: []};
    if (any){ L.push(p); return {p, ev: ""}; }
    if (op === "queue"){
      if (me.lv < c.lv[0]) return {no: `${pName(p)} needs level ${c.lv[0]}. ${me.n} was level ${me.lv} at the last scan.`};
      const to = L.filter(q => q.auto && pRoom(q) && pSoon(q, now) && q.kind === p.kind && q.what === p.what && pRun(q, p) && !q.no.includes(me.u) && !pWhy(q, me) && q.mem.every(m => !pWhy(p, m))).sort((x, y) => y.mem.length - x.mem.length || x.t - y.t)[0];
      if (to){ pJoin(to, me, now); return {p: to, ev: to.full ? "full" : "join"}; }
    }
    L.push(p); const gone = pPull(L, p, now); return {p, ev: p.full ? "full" : "new", gone};
  }
  if (op === "accept"){ const p = L.find(q => q.id === b.id), i = p && (p.inv || []).find(i => i.u === me.u && !i.no); if (mine) return {no: "You are in a party already. Leave that one first."}; if (!i || !pFits(p, me.u)) return {no: "This place is taken or the party is gone." + (me.n ? " You are still in the queue." : "")};
    if (!me.n){ const {t, left, ...m} = pAway(p).find(o => o.u === me.u) || {}; if (!m.n) return {no: "This invite is too old."}; me = m; }   // back in the party without the queue
    if (i.s && pTaken(p, me)) return {no: `This place is taken: ${pTaken(p, me)}. You are still in the queue.`};   // invited by searching, and somebody else was first
    if (pLow(p, me)) return {no: `${pName(p)} needs level ${PARTY_PQ[p.what].lv}.`}; if (i.j && pBase(me) !== i.j && pLeft(p).includes(i.j)) p.pl.splice(p.pl.indexOf(i.j), 1);   // the leader gave a place that was kept for a job to somebody else
    p.no = p.no.filter(x => x !== me.u); pJoin(p, me, now); return {p, ev: p.full ? "full" : "join"}; }
  if (op === "decline"){ const p = L.find(q => q.id === b.id), i = p && (p.inv || []).find(i => i.u === me.u); if (i) i.no = 1; return {ev: ""}; }
  if (op === "join"){
    const p = L.find(q => q.id === b.id && q.what); if (!p) return {no: "This party is gone."}; if (mine === p) return {no: "You are in this party already."}; if (mine) return {no: "You are in a party already. Leave that one first."};
    if (!pRoom(p) || p.no.includes(me.u)) return {no: "This party has no place for you any more."}; const why = pWhy(p, me); if (why) return {no: `${me.n} can't join: ${why}.`};
    if (!p.auto){ if (p.ask.length >= 10) return {no: "Too many people are asking already. Try another party."}; p.ask.push(me); return {p, ev: "ask"}; }
    pJoin(p, me, now); return {p, ev: p.full ? "full" : "join"};
  }
  if (op === "close"){ const p = adm && b.id ? L.find(q => q.id === b.id) : lead; if (!p) return {no: "Only the leader can close a party."}; L.splice(L.indexOf(p), 1); return {ev: "close", gone: [p]}; }
  if (!mine) return {no: "You are not in a party."};
  if (op === "leave"){ const p = mine, asked = p.ask.some(m => m.u === me.u), was = p.mem.find(m => m.u === me.u), first = p.mem[0]; if (was) pOut(p, was, now, 1); p.mem = p.mem.filter(m => m.u !== me.u); if (p.mem[0] && p.mem[0] !== first && (p.pl || []).includes(pBase(p.mem[0]))) p.pl.splice(p.pl.indexOf(pBase(p.mem[0])), 1);   // who leads now no longer fills a place
    p.ask = p.ask.filter(m => m.u !== me.u);
    if (!p.mem.length){ L.splice(L.indexOf(p), 1); return {ev: "close", gone: [p]}; } return {p, ev: asked ? "" : "left", gone: asked ? [] : pLess(L, p, now)}; }
  if (op === "lv"){ const m = [...mine.mem, ...mine.ask].find(m => m.u === me.u), lv = pLv(b.lv); if (!lv || m.n !== b.name) return {no: "This is another character."}; m.lv = Math.max(lv, m.cr || 0); return {p: mine, ev: ""}; }   // a new level while you wait or play
  if (op === "keep" && mine.on && mine.mem.some(m => m.u === me.u)){ mine.til = pTil(mine, now); return {p: mine, ev: ""}; }
  if (!lead) return {no: "Only the leader can do that."}; const p = lead; if (!p.what && op !== "keep") return {no: "Pick a party quest or a map first."};
  if (op === "invite"){ const q = L.find(q => pQ(q) && q !== p && q.mem[0].n === b.n), o = !q && pAway(p).find(o => o.n === b.n), m = q ? q.mem[0] : o, i = m && (p.inv || []).find(i => i.u === m.u); if (!m) return {no: "They are not in the queue any more."}; if (o && pOf(L, o.u)) return {no: `${o.n} is in the queue with another character or in another party.`}; if (!pFits(p, m.u)) return {no: "Your party has no free place."};
    if (pLow(p, m)) return {no: `${pName(p)} needs level ${PARTY_PQ[p.what].lv}. ${m.n} is level ${m.lv}.`}; if (i) return i.no ? {no: `${m.n} said no.`} : {p, ev: ""}; (p.inv = p.inv || []).push({u: m.u, n: m.n, t: now, ...(pLeft(p).includes(b.j) ? {j: b.j} : {})}); return {p, ev: "", inv: [{p, m}]}; }
  if (op === "seek"){ if (b.on && !pRoom(p)) return {no: "Your party has no free place."}; p.seek = b.on ? 1 : undefined; return {p, ev: ""}; }
  if (op === "yes"){ const m = p.ask.find(x => x.n === b.n); if (!m || !pRoom(p)) return {no: "That didn't work: they are gone, or the party is full."}; pJoin(p, m, now); return {p, ev: p.full ? "full" : "yes", who: m.u}; }
  if (op === "kick"){ const m = [...p.ask, ...p.mem.slice(1)].find(x => x.n === b.n); if (!m) return {no: "They are not in your party any more."}; p.no.push(m.u); if (p.mem.includes(m)) pOut(p, m, now); p.mem = p.mem.filter(x => x !== m); p.ask = p.ask.filter(x => x !== m); return {p, ev: "left", gone: pLess(L, p, now)}; }
  if (op === "lead"){ const m = p.mem.slice(1).find(m => m.n === b.n); if (!m) return {no: "They are not in your party any more."}; p.mem = [m, ...p.mem.filter(x => x !== m)]; if ((p.pl || []).includes(pBase(m))) p.pl.splice(p.pl.indexOf(pBase(m)), 1); return {p, ev: "lead"}; }   // who leads no longer fills a place
  if (op === "go"){ if (p.on && p.full) return {no: "Your party has started already."};
    if (b.msg !== undefined || b.ch !== undefined){ const c = partyConf({...b, kind: p.kind, what: p.what, size: p.size}, now); if (!c || c.bad) return {no: "Links are not possible in the message. The channel is a number up to 60."}; p.msg = c.msg; p.ch = c.ch; }
    const was = p.full; p.on = p.on || now; p.full = p.full || now; p.ask = []; p.til = pTil(p, now); return {p, ev: "start", was}; }
  if (op === "open"){ if (!p.full || p.mem.length >= p.size) return {no: "Your party has no free place."}; p.full = null; p.at = null; p.til = pTil(p, now); const gone = pPull(L, p, now); return {p, ev: p.full ? "full" : "", gone}; }
  if (op === "keep"){ p.til = Math.max(p.til, now + 2 * PARTY_H); return {p, ev: ""}; }
  if (op === "what"){   // another map or party quest: everyone stays, and so do the requirements
    if (!pKnown(b.kind, b.what)) return {no: "Pick a party quest or a map first."}; if (b.kind === p.kind && b.what === p.what) return {p, ev: ""};
    const pq = b.kind === "pq" && PARTY_PQ[b.what], low = pq && p.mem.find(m => m.lv < pq.lv);
    if (low) return {no: `${pq.name} needs level ${pq.lv}. ${low.n} was level ${low.lv} at the last scan.`}; if (pq && p.full && p.mem.length < pq.min) return {no: `${pq.name} needs ${pq.min} players.`};
    if (pq) p.lv = [Math.max(pq.lv, p.lv[0]), Math.max(pq.lv, p.lv[1])]; if (pq || p.kind === "pq") p.size = pq ? Math.max(pq.size, p.mem.length) : 6; if (!pq) p.run = [];
    p.kind = b.kind; p.what = b.what; if (p.full) return {p, ev: ""}; p.til = Math.max(p.til, pTil(p, now)); pDone(p, now); const gone = pPull(L, p, now); return {p, ev: p.full ? "full" : "", gone}; }
  if (op === "edit"){ const c = partyConf({...b, size: b.size || p.size, kind: p.kind, what: p.what}, now); if (!c || c.bad || c.size < p.mem.length) return {no: c && c.bad || (c ? `There are ${p.mem.length} players in your party already.` : "Something in your requirements isn't right.")};
    const play = p.on && p.full; delete p.quick; Object.assign(p, c); if (play) return {p, ev: ""};
    p.full = null; p.til = pTil(p, now); pDone(p, now); const gone = pPull(L, p, now); return {p, ev: p.full ? "full" : "", gone}; }
  return {no: "Unknown."};
}
// a party as a page gets it: without the ids. Who asks to join is only for the leader, the voice chat and the message only for who is in it
function pView(p, u){
  const {posts, lfp, hq, no, out, inv, mem, ask, vc, msg, by, ...x} = p, inn = !!u && mem.some(m => m.u === u), one = m => ({n: m.n, job: m.job, lv: m.lv, sc: m.sc, mark: m.mark, ...(m.u === u ? {me: 1} : {})}), lead = !!u && mem[0].u === u;
  return {...x, left: pLeft(p), ...(inn ? {vc, msg} : {}), mem: mem.map(one), ask: lead ? ask.map(one) : [], away: lead ? pAway(p).map(o => o.n) : undefined, went: lead ? pAway(p).map(one) : undefined, inv: lead ? (inv || []).map(i => ({n: i.n, no: i.no})) : [], asked: !!u && ask.some(m => m.u === u) || undefined, lead: lead || undefined};
}
const pSeen = {};
/* against spam (Niels, 30 Dec): 4 parties shortly after each other are fine, then it takes a while before the next one; on the page and in Discord together.
   partyads, a row per account that made one: made = when, posts = the Discord messages of its last party that is gone. A new party within PARTY_FAST takes those messages over instead of posting again (paSend) */
const PARTY_FAST = 6e5, PARTY_TIMES = 4;
async function partyMany(env, u){   // null = go ahead, else why not
  const r = await env.DB.prepare("SELECT made FROM partyads WHERE user = ?").bind(u).first(), now = Date.now(), L = r ? JSON.parse(r.made).filter(t => now - t < PARTY_FAST) : [], n = L.length >= PARTY_TIMES && Math.ceil((L[L.length - PARTY_TIMES] + PARTY_FAST - now) / 6e4);
  return n ? `You made ${PARTY_TIMES} parties in a short time. You can make the next one in ${n} minute${n > 1 ? "s" : ""}.` : null;
}
const partyMade = (env, u, now = Date.now()) => env.DB.batch([env.DB.prepare("DELETE FROM partyads WHERE t < ?").bind(now - PARTY_FAST), env.DB.prepare("INSERT INTO partyads (user, made, t) VALUES (?1, json_array(?2), ?2) ON CONFLICT(user) DO UPDATE SET made = json_insert(made, '$[#]', ?2), t = ?2").bind(u, now)]);
const partyOld = async (env, u) => JSON.parse((await env.DB.prepare("SELECT posts FROM partyads WHERE user = ? AND t > ?").bind(u, Date.now() - PARTY_FAST).first() || {}).posts || "[]").filter(x => x.length === 2);
async function party(req, url, env, user, out, ctx){
  const u = user ? user.id : null, b = req.method === "POST" ? await readSmall(req) : null, world = b ? b.world : url.searchParams.get("world"); if (!WORLDS.includes(world)) return out({ok: false, error: "bad world"}, 400);
  let L, a = {};
  if (b){
    if (!u) return out({ok: false, error: "not logged in"}, 401); if ((await offKeys(env)).includes("party")) return out({ok: false, error: "The party finder is closed for a moment. Try again later."}, 503);
    if (b.op === "report") return await partyReport(env, req, user, world, b, out);
    if (b.op === "who") return await partyWho(env, u, world, b.n, out);
    let me = {u}; if (["queue", "make", "join"].includes(b.op)){ const r = (await pMine(env, u)).find(r => r.world === world && r.shown === b.name); if (!r) return out({ok: false, error: "Scan this character on Damage Check first."}, 400); me = {...pMember(r, u, b.dm === true), lv: pLv(b.lv) || r.level}; }
    // Cloudflare's spam filter before a new party.
    if (b.op === "make" && env.TURNSTILE_SECRET && !await tsOk(env, req, b.token)) return out({ok: false, error: "The spam filter stopped this. Try again."}, 403);
    const many = b.op === "make" && await partyMany(env, u); if (many) return out({ok: false, error: many}, 429);
    const adm = b.op === "close" && !!b.id && await isAdmin(env, u); a = await partyEdit(env, world, (l, now) => { L = l; return partyDo(l, now, me, b, adm); }); if (a.no) return out({ok: false, error: a.no}, 400); if (b.op === "make") await partyMade(env, u);
    ctx.waitUntil(partyTell(env, world, a, u).catch(e => console.log("party", e.message)));
  } else {
    // &wait=<v of the last answer>: the answer comes as soon as something changes, or after 25 seconds. One row read every 2.5 seconds, shared by everybody who waits in the same Worker
    const v = +url.searchParams.get("wait"), at = () => { const o = pSeen[world]; return o && Date.now() - o.at < 2e3 ? o.r : (pSeen[world] = {at: Date.now(), r: env.DB.prepare("SELECT t FROM parties WHERE world = ?").bind(world).first()}).r; }; if (v) for (let i = 0; i < 10; i++){ const r = await at(); if (!r || r.t !== v) break; await nap(2500); }
    const r = await env.DB.prepare("SELECT data, t FROM parties WHERE world = ?").bind(world).first(), now = Date.now(); a.v = r ? r.t : 0; L = r ? JSON.parse(r.data).filter(p => p.til > now) : [];
    if (u) ctx.waitUntil(partyLevels(env, world, L).catch(e => console.log("party levels", e.message))); }
  const mine = u && pOf(L, u);
  const off = u && !mine && L.map(p => ({p, o: (p.out || []).find(o => o.u === u && !o.left && Date.now() - o.t < PARTY_H / 2)})).filter(x => x.o).sort((x, y) => y.o.t - x.o.t)[0];   // sent away from a party less than half an hour ago: the page asks if they want to queue again
  return out({ok: true, v: a.v, in: !!u, kicked: off ? {n: off.o.n, t: off.o.t, kind: off.p.kind, what: off.p.what, run: off.p.run || []} : undefined, mine: mine ? pView(mine, u) : null, queue: L.filter(p => p !== mine && pQ(p)).map(p => pView(p, u)), invites: u && (!mine || pQ(mine)) ? L.filter(p => pFits(p, u) && (p.inv || []).some(i => i.u === u && !i.no)).map(p => pView(p, u)) : [],
    list: L.filter(p => p !== mine && p.what && pRoom(p) && !(u && p.no.includes(u))).map(p => pView(p, u)), active: L.filter(p => p !== mine && p.full).map(p => pView(p, u)), bot: env.DISCORD_BOT_TOKEN && env.DISCORD_APP_ID || null});
}
// the mini profile of somebody in your own party: the border and the five medals next to their character, as they chose them, with what an admin changed. Only for who is in it too.
// The rest of that profile the page takes from /chars and /char. Who donated is private, so never the supporter medal or an own banner
async function partyWho(env, u, world, n, out){
  const r = await env.DB.prepare("SELECT data FROM parties WHERE world = ?").bind(world).first(), p = r && JSON.parse(r.data).find(p => p.til > Date.now() && p.mem.some(m => m.u === u)), m = p && p.mem.find(m => m.n === n); if (!m) return out({ok: false, error: "Not in your party."}, 400);
  const d = await env.DB.prepare("SELECT data, fix FROM medals WHERE user = ?").bind(m.u).first(), M = cleanMedals(d ? JSON.parse(d.data) : {}), {min = {}, max = {}} = d && d.fix ? JSON.parse(d.fix) : {}, got = k => M.got[k] || [], rank = k => k === "kofi" ? 0 : Math.min(max[k] ?? 9, Math.max(got(k).length, min[k] || 0));
  const row = M.row || [...new Set([...Object.keys(M.got), ...Object.keys(min)])].filter(rank).sort((x, y) => Math.max(0, ...got(y)) - Math.max(0, ...got(x))).slice(0, 5);
  return out({ok: true, row: row.filter(k => k && rank(k)).map(k => [k, rank(k)]), frame: /^my/.test(M.frame || "") ? null : M.frame});
}
// the leader reports somebody of the party, or who went away less than half an hour ago: a request for the admins (page Requests), and nothing happens to anybody by itself.
// Without why: the public key for the spam filter. The player's name and reason are in msg; the account only in about, because the sender can see msg in the inbox
async function partyReport(env, req, user, world, b, out){
  const no = (error, st) => out({ok: false, error}, st); if (!env.TURNSTILE_SITEKEY || !env.TURNSTILE_SECRET) return no("Flagging doesn't work right now.", 503);
  if (b.why === undefined) return out({ok: true, sitekey: env.TURNSTILE_SITEKEY});
  if (!await tsOk(env, req, b.token)) return no("The spam filter stopped this. Try again.", 403);
  const bad = await partyFlag(env, user.id, user.name, world, b.n, b.why, /damagecheck\.it$/.test(req.headers.get("Origin") || "") ? "live" : "test"); return bad ? no(...bad) : out({ok: true});
}
async function partyFlag(env, id, name, world, n, reason, site){   // null = sent, else [why not, status]
  const now = Date.now(), why = plain(reason, 1000); if (why.length < 5) return ["Write down the reason first.", 400];
  const r = await env.DB.prepare("SELECT data FROM parties WHERE world = ?").bind(world).first(), p = r && JSON.parse(r.data).find(p => p.til > now && p.mem[0].u === id), here = p && p.mem.slice(1).find(m => m.n === n), m = here || p && pAway(p).find(o => o.n === n);
  if (!m) return ["Only the leader can flag a player, up to half an hour after they left the party.", 400];
  if ((await env.DB.prepare("SELECT COUNT(*) AS n FROM suggestions WHERE user = ? AND topic = 'party' AND t > ?").bind(id, now - 36e5).first()).n >= 3) return ["You flagged 3 players already. Try again in an hour.", 429];
  const msg = `${m.n} flagged by ${p.mem[0].n} (${world[0].toUpperCase() + world.slice(1)}, ${pName(p)})\nLevel ${m.lv} ${pJob(m.job)}, ${here ? "in the party" : m.left ? "left the party" : "kicked from the party"}\n\nReason: ${why}`;
  await env.DB.prepare("INSERT INTO suggestions (id, user, uname, msg, topic, site, status, t, about) VALUES (?, ?, ?, ?, 'party', ?, 'new', ?, ?)").bind(rand(16), id, name || "", msg, site, now, m.u).run();
  await tg(env, `🚩 ${tgText(msg, 1300)}\n\nJudge it: https://damagecheck.it/admin.html#requests`, "party"); return null;
}
const partyForget = async (env, id) => { await env.DB.batch(["partyalerts WHERE user = ?1", "partyads WHERE user = ?1", "partyforms WHERE user IN (?1, ?1 || ':m')"].map(t => env.DB.prepare(`DELETE FROM ${t}`).bind(id))); for (const w of WORLDS){ const a = await partyEdit(env, w, (L, now) => pOf(L, id) ? partyDo(L, now, {u: id}, {op: "leave"}) : {no: "not in one"}); if (!a.no) await partyTell(env, w, a, id); } };   // an account that is deleted or banned

/* ---------- its Discord bot. No connection that stays open: Discord sends every command and click to POST /discord, signed ----------
   DISCORD_BOT_TOKEN, DISCORD_PUBLIC_KEY and DISCORD_APP_ID are put here by the "Deploy workers" Action, from the one repository secret DISCORD_BOT_TOKEN; it also gives Discord the commands (commands.json) and this address.
   Without the token nothing is sent and the page shows no bot. A Discord id is the id of the account here, so whoever scanned while logged in needs nothing more.
   partyalerts: who wants to hear about new parties, a row per wish: in a channel of a server (/server-alerts, guild and perhaps a role to ping) or as a direct message (/alerts, user; channel = the one with the bot).
     what: "" = everything, "pq" / "map" / "boss" = all of a kind, "map/010003061" = only that one · job: only when the leader asks for that job · every: also what none of their characters can join
   shortcut: at most 25 direct messages per new party, who waits longest first (a Worker may make 50 calls per request on the free plan); a queue when more want it */
const dcApi = async (env, path, method = "GET", body, st = {}) => { const r = await fetch("https://discord.com/api/v10" + path, {method, headers: {"Authorization": "Bot " + env.DISCORD_BOT_TOKEN, "User-Agent": "DiscordBot (https://damagecheck.it, 1.0)", ...(body ? {"Content-Type": "application/json"} : {})}, body: body && JSON.stringify(body)});
  st.s = r.status; if (!r.ok) console.log("discord", method, path.replace(/\d{5,}/g, "#"), r.status);
  if ((r.status === 403 || r.status === 404) && method === "POST" && path.endsWith("/messages")) await env.DB.batch(["partyalerts", "partychans"].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE channel = ?`).bind(path.split("/")[2])));   // the bot or the channel is gone
  return r.ok ? r.status === 204 ? {} : await r.json() : null; };
const dcTime = (t, f) => `<t:${Math.round(t / 1000)}:${f}>`, dcLink = (label, url) => ({type: 2, style: 5, label, url}), dcBtn = (label, custom_id, style = 2) => ({type: 2, style, label: label.slice(0, 80), custom_id}), dcRow = (...components) => ({type: 1, components});
const dcText = s => String(s || "").replace(/([*_~`|>\\\[\]])/g, "\\$1");
function dcCard(p, world, closed){   // a party as a Discord message
  const open = !closed && pRoom(p), pq = p.kind === "pq" && PARTY_PQ[p.what], need = [p.lv[1] < 200 ? `Level ${p.lv[0]} to ${p.lv[1]}` : `Level ${p.lv[0]} and up`, p.jobs.length ? p.jobs.map(pJob).join(", ") : "", p.sc ? `Gear score ${p.sc} or more` : "", (p.run || []).map(x => ({rush: "Rush", bonus: "Bonus stage"})[x]).join(", "), (L => L.length ? `Looking for: ${L.map(pJob).join(", ")}` : "")((p.pl || []).length ? pLeft(p) : p.lf || []), p.voice ? "Voice chat" : ""].filter(Boolean).join("\n");
  return {allowed_mentions: {parse: []}, embeds: [{title: (dcText(p.note) || pName(p)).slice(0, 250), color: closed ? 0x7a8580 : p.full ? 0x3fa66b : 0xe8b04a, thumbnail: {url: `https://damagecheck.it/maps/small/${pq ? pq.pic : p.what}.webp`},
    description: [p.note ? `**${pName(p)}**` : "", closed ? "This party is closed." : p.full ? p.on ? "This party is playing." : "This party is complete." : `Looking for ${p.size - p.mem.length} more, until ${dcTime(p.til, "t")}.`, p.at ? `Starts ${dcTime(p.at, "f")}.` : ""].filter(Boolean).join("\n"),
    fields: [{name: `Players ${p.mem.length}/${p.size}`, value: p.mem.map(m => `${m.n}, level ${m.lv} ${pJob(m.job)}`).join("\n") || "Nobody", inline: true}, ...(open ? [{name: "Needs", value: need, inline: true}] : []),
      {name: "World", value: world[0].toUpperCase() + world.slice(1) + (p.ch ? `, channel ${p.ch}` : pq ? `, channel ${pq.ch[world]}` : ""), inline: true}]}],
    components: [{type: 1, components: [...(open ? [{type: 2, style: 3, label: p.auto ? "Join" : "Ask to join", custom_id: `join:${world}:${p.id}`}] : []), dcLink("Open party finder", PARTY_PAGE)]}]};
}
const paWhat = v => { if (!v) return ""; if (["pq", "map", "boss"].includes(v)) return v; const [k, w] = String(v).split("/"); return pKnown(k, w) ? k + "/" + w : null; }, PA_ALL = {"": "Everything", pq: "All party quests", map: "All training maps", boss: "All bosses"};
const paName = r => `${PA_ALL[r.what] || pName({kind: r.what.split("/")[0], what: r.what.split("/")[1]})}, ${r.world[0].toUpperCase() + r.world.slice(1)}${r.job ? `, looking for a ${pJob(r.job)}` : ""}${r.every ? ", also what I can't join" : ""}`;
// the alerts of one person or one server, with a menu to take some off
const paGap = s => s ? `At most one message per channel every ${s} seconds. Parties that open in between come together in the next one.` : "Every new party is posted right away.";
async function paList(env, by, v, head){
  const g = by === "guild" && await env.DB.prepare("SELECT gap FROM partychans WHERE guild = ? LIMIT 1").bind(v).first();
  const L = (await env.DB.prepare(`SELECT * FROM partyalerts WHERE ${by} = ? ORDER BY rowid`).bind(v).all()).results, line = r => `${paName(r)}${r.guild ? ` in <#${r.channel}>${r.role ? `, pings <@&${r.role}>` : ""}` : ""}`;
  return {flags: 64, allowed_mentions: {parse: []}, content: [head, ...(L.length ? L.map(r => "- " + line(r)) : ["No alerts."]), g && L.length ? paGap(g.gap) : ""].filter(Boolean).join("\n").slice(0, 2000), components: L.length ? [dcRow({type: 3, custom_id: `drop:${by}`, placeholder: "Remove alerts", min_values: 1, max_values: L.length, options: L.map((r, n) => ({label: `${n + 1}. ${paName(r)}`.slice(0, 100), value: r.id}))})] : []};
}
/* a new party goes to who asked for it, not to who is in it or in another party: a direct message at once, a channel of a server through partychans.
   There every channel has a row: gap = at least so many seconds between two messages (/server-alerts frequency, the same for the whole server), last = when the last one went, wait = [{w: world, id, r: role, u: who to tag, a: from an alert}].
   Who used /queue in a channel is tagged there when a party opens that suits them, also without an alert. from = the channel the party was made in: its card is there already */
const PA_GAP = 60;
async function paSend(env, world, p, L, by, from){
  const R = (await env.DB.prepare("SELECT a.*, c.shown, c.level, c.job AS cjob, c.score, c.hide FROM partyalerts a LEFT JOIN chars c ON a.user IS NOT NULL AND c.user = a.user AND c.world = a.world AND c.level > 0 AND c.fault IS NULL AND c.lvby IN ('scan', 'admin') WHERE a.world = ?1 AND a.what IN ('', ?2, ?3) ORDER BY a.t LIMIT 500").bind(world, p.kind, p.kind + "/" + p.what).all()).results;
  const jobs = [...pLeft(p), ...(p.lf || []), ...(p.jobs.length < PARTY_JOBS.length ? p.jobs : [])], to = new Map(), chans = new Map();
  for (const r of R){ if (r.channel === from || r.job && !jobs.includes(r.job)) continue;
    if (r.guild){ if (!chans.has(r.channel)) chans.set(r.channel, {guild: r.guild, x: {w: world, id: p.id, a: 1, r: r.role || undefined}}); continue; }
    if (to.size >= 25 || to.has(r.channel) || r.user === by || p.no.includes(r.user) || L.some(q => !pQ(q) && q.mem.some(m => m.u === r.user)) || !r.every && (!r.shown || pWhy(p, pMember({...r, job: r.cjob}, r.user)))) continue; to.set(r.channel, r); }
  for (const q of L){ const m = q.mem[0]; if (q === p || !pQ(q) || !m.dc || m.u === by || !pRoom(p) || p.no.includes(m.u) || q.what && (q.kind !== p.kind || q.what !== p.what) || !pRun(p, q) || pWhy(p, m)) continue;
    const [c, guild] = m.dc; if (!chans.has(c)) chans.set(c, {guild, x: {w: world, id: p.id}}); const x = chans.get(c).x; (x.u = x.u || []).push(m.u); }
  if (to.size) await env.DB.prepare("UPDATE partyalerts SET t = ? WHERE id IN (SELECT value FROM json_each(?))").bind(Date.now(), JSON.stringify([...to.values()].map(r => r.id))).run();
  const mine = [];   // made shortly after the last one: the messages of that one change, where this party belongs too, and nobody is tagged again
  if (p.by === by) for (const [c, m] of await partyOld(env, by)) if ((c === from || chans.has(c) && chans.get(c).x.a) && await dcApi(env, `/channels/${c}/messages/${m}`, "PATCH", dcCard(p, world))){ chans.delete(c); mine.push([c, m]); }
  if (mine.length) await partyPosts(env, world, {[p.id]: mine}); await env.DB.prepare("UPDATE partyads SET posts = NULL WHERE user = ?").bind(by || "").run();
  if (chans.size) await env.DB.batch([...chans].map(([c, {guild, x}]) => env.DB.prepare(`${PA_CHAN} ON CONFLICT(channel) DO UPDATE SET wait = json_insert(COALESCE(wait, '[]'), '$[#]', json(?3))`).bind(c, guild, JSON.stringify(x))));
  const card = dcCard(p, world); await Promise.all([...to.values()].map(r => dcApi(env, `/channels/${r.channel}/messages`, "POST", {...card, components: [...card.components, dcRow(dcBtn("Stop this alert", "off:" + r.id))]})));
  await paFlush(env);
}
const PA_CHAN = `INSERT INTO partychans (channel, guild, gap, last, wait) VALUES (?1, ?2, COALESCE((SELECT gap FROM partychans WHERE guild = ?2 LIMIT 1), ${PA_GAP}), 0, CASE WHEN ?3 IS NULL THEN NULL ELSE json_array(json(?3)) END)`;
// several parties in one message, those that are still there
function dcMany(L, world, ids){
  const P = ids.map(id => L.find(p => p.id === id)).filter(Boolean); if (!P.length) return {content: "These parties are closed.", embeds: [], components: []};
  return {embeds: P.flatMap(p => dcCard(p, world).embeds), components: P.filter(pRoom).map(p => dcRow(dcBtn(`${p.auto ? "Join" : "Ask to join"} ${p.mem[0].n}: ${pName(p)}`, `join:${world}:${p.id}:list`, 3)))};
}
// what waits for a channel whose time has come: one message with at most 5 parties that still have room. After a new party, and every minute by the cron trigger. At most 15 channels at a time (50 calls per request on the free plan)
async function paFlush(env){
  const now = Date.now(), R = (await env.DB.prepare("SELECT * FROM partychans WHERE wait IS NOT NULL AND last + gap * 1000 <= ? ORDER BY last LIMIT 15").bind(now).all()).results; if (!R.length) return;
  const D = Object.fromEntries((await env.DB.prepare("SELECT world, data FROM parties").all()).results.map(r => [r.world, JSON.parse(r.data).filter(p => p.til > now)])), posts = {};
  await Promise.all(R.map(async r => {
    const all = JSON.parse(r.wait), w = all[0].w, L = D[w] || [], fit = all.filter(x => x.w === w).map(x => ({...x, p: L.find(p => p.id === x.id && pRoom(p)), u: (x.u || []).filter(u => L.some(q => pQ(q) && q.mem[0].u === u))})).filter(x => x.p && (x.a || x.u.length)), go = fit.slice(0, 5), rest = [...fit.slice(5).map(({p, ...x}) => x), ...all.filter(x => x.w !== w)];
    if (!(await env.DB.prepare("UPDATE partychans SET wait = ?1, last = ?2 WHERE channel = ?3 AND wait = ?4").bind(rest.length ? JSON.stringify(rest) : null, go.length ? now : r.last, r.channel, r.wait).run()).meta.changes || !go.length) return;   // somebody else was first
    const roles = [...new Set(go.map(x => x.r).filter(Boolean))], users = [...new Set(go.flatMap(x => x.u))].slice(0, 40), ids = go.map(x => x.id), many = ids.length > 1;
    const m = await dcApi(env, `/channels/${r.channel}/messages`, "POST", {...(many ? dcMany(L, w, ids) : dcCard(go[0].p, w)), content: [...roles.map(x => `<@&${x}>`), ...users.map(x => `<@${x}>`), users.length ? many ? "These parties suit you." : "This party suits you." : ""].filter(Boolean).join(" "), allowed_mentions: {parse: [], ...(roles.length ? {roles} : {}), ...(users.length ? {users} : {})}});
    if (m) for (const id of ids) ((posts[w] = posts[w] || {})[id] = posts[w][id] || []).push(many ? [r.channel, m.id, ids] : [r.channel, m.id]);
  }));
  for (const w in posts) await partyPosts(env, w, posts[w]);
}
// to who queued in a channel of a server (dc: [channel, server]): a tag there, else a direct message
async function dcTo(env, m, body){ if (!m.dc || !await dcApi(env, `/channels/${m.dc[0]}/messages`, "POST", {...body, content: `<@${m.u}> ${body.content}`, allowed_mentions: {users: [m.u]}})) await dcDm(env, m.u, body); }
async function dcDm(env, u, body){ const c = await dcApi(env, "/users/@me/channels", "POST", {recipient_id: u}); if (c) await dcApi(env, `/channels/${c.id}/messages`, "POST", body); }
// after a change: the messages on Discord follow, a new party goes to the servers that want it, and members who asked for it get a message. by = who did it, they see it already; from = the channel it was done in
async function partyTell(env, world, a, by, from){
  if (a.p && a.p.mem.length > 1 && (a.ev === "start" ? !a.was : a.ev === "full" && !a.p.on)) for (const m of a.p.mem) await mlEvent(env, m.u, world, m.n, "party", {what: pName(a.p), n: a.p.mem.length});   // a post on Maple Leaf, for who wants that
  if (!env.DISCORD_BOT_TOKEN) return; const {p, ev} = a, patch = (q, closed) => (q.posts || []).map(([c, m, ids]) => dcApi(env, `/channels/${c}/messages/${m}`, "PATCH", ids ? dcMany(a.L, world, ids) : dcCard(q, world, closed)));
  await Promise.all([...(a.gone || []).flatMap(q => [...patch(q, true), ...(q.lfp ? [lfClose(env, q)] : [])]), ...(p ? [...patch(p), lfSync(env, world, p)] : [])]);
  for (const q of a.gone || []) if (q.by && q.posts) await env.DB.prepare("UPDATE partyads SET posts = ? WHERE user = ?").bind(JSON.stringify(q.posts), q.by).run();
  await Promise.all((a.inv || []).filter(i => i.m.dm).map(i => dcTo(env, i.m, {content: `**${i.p.mem[0].n}** invites you to a party for **${pName(i.p)}**.`, allowed_mentions: {parse: []}, components: [{type: 1, components: [dcBtn("Accept", `accept:${world}:${i.p.id}`, 3), dcBtn("Decline", `decline:${world}:${i.p.id}`), dcLink("Open party finder", PARTY_PAGE)]}]})));
  if (!p) return;
  if (ev === "new") await paSend(env, world, p, a.L, by, from);
  const talk = p.vc ? `\nVoice chat: ${p.vc}` : "", go = [`Go to **${pName(p)}**${p.ch ? ` on channel ${p.ch}` : ""}.`, p.msg ? dcText(p.msg) : ""].filter(Boolean).join("\n");
  const names = p.mem.map(m => `${m.n} (level ${m.lv} ${pJob(m.job)})`).join(", "), say = {start: `Your party starts now! ${go}${talk}`, full: `Your party for **${pName(p)}** is complete: ${names}.${p.on ? `\n${go}` : ""}${talk}`, join: `Someone joined your party for **${pName(p)}**. In it now: ${names}.`, ask: `${(p.ask[p.ask.length - 1] || {}).n} asks to join your party for **${pName(p)}**.`, yes: `You are in the party for **${pName(p)}**: ${names}.${p.on ? `\n${go}` : ""}${talk}`}[ev];
  const to = ev === "full" || ev === "start" || ev === "join" && p.kind !== "pq" ? p.mem : ev === "ask" ? [p.mem[0]] : ev === "yes" ? p.mem.filter(m => m.u === a.who) : [];
  await Promise.all(to.filter(m => m.dm && m.u !== by).map(m => (say.includes(go) && p.msg || talk && say.endsWith(talk) ? (e, m, b) => dcDm(e, m.u, b) : dcTo)(env, m, {content: say, allowed_mentions: {parse: []}, components: [{type: 1, components: [dcLink("Open party finder", PARTY_PAGE)]}]})));
}
const partyPosts = (env, world, posts) => partyEdit(env, world, L => { const P = L.filter(p => posts[p.id]); P.forEach(p => p.posts = [...(p.posts || []), ...posts[p.id]].slice(-20)); return P.length ? {} : {no: "gone"}; });   // posts: {party: [[channel, message, all its parties when there are more]]}
/* ---------- the party channel of a server (/setup, Niels 30 Dec) ----------
   partyguilds, a row per server: chans = where commands may be used (null = everywhere), voice = links to a voice chat are allowed (off by default, Niels), lfp = the channel the bot runs, name = what it is called, msg = the message with Create party, always the last one,
     since = the bot's first message there (older ones stay), old = how the channel was, for when the owner picks another one, t = last looked at.
   There is no open connection to Discord, so nobody tells the bot that something changed: it looks every minute (cron) and at every click in that server, and puts things back.
   A party made in that server has lfp: {g, c, m: its message there, th: the private thread, tm: the message in it, in: [who was let in], q: the end that was asked about}.
   The site leads (Niels): a party made there gets its message and thread too, in the first of these servers its leader is in (hq = when that was looked up), and what is gone is made again.
   Only who joined through Discord or pressed Party chat (d) is let into the thread: a player from the site would show their Discord name to the others.
   partyforms: what somebody filled in last, to pick a map from a list or to try again (a dialog can't open another one); at "<user>:m" what a leader changed in Manage and didn't save yet */
const lfBits = (...n) => n.reduce((s, b) => s | 1n << BigInt(b), 0n), LF_VIEW = 1024n, LF_V2 = 64 | 32768;
// see, write, react, embed, read back, manage: channel, messages, permissions, threads; make threads and write in them. The same number is in workers.yml
const LF_NEED = lfBits(4, 6, 10, 11, 13, 14, 16, 28, 34, 35, 36, 38), LF_DENY = lfBits(4, 6, 11, 13, 34, 35, 36), LF_OPEN = lfBits(16, 38), LF_TOPIC = "Find a party for MapleStory Classic World. Press Create party below.";
const lfTitle = p => `${p.mem[0].n}'s party`;   // of a thread (Niels)
const lfRow = (env, guild) => env.DB.prepare("SELECT * FROM partyguilds WHERE guild = ?").bind(guild).first();
const lfInvite = (env, guild) => `https://discord.com/oauth2/authorize?client_id=${env.DISCORD_APP_ID}&scope=bot+applications.commands&permissions=${LF_NEED}&guild_id=${guild}&disable_guild_select=true`;
// who may see the channel stays as the owner set it; everything else is the same for everyone (Discord never lets this stop administrators)
function lfRights(env, guild, now){
  const bit = (o, k) => BigInt(o && o[k] || 0) & LF_VIEW, all = now.find(o => o.id === guild);
  return [...now.filter(o => o.id !== guild && o.id !== env.DISCORD_APP_ID && (bit(o, "allow") || bit(o, "deny"))).map(o => ({id: o.id, type: +o.type, allow: String(bit(o, "allow")), deny: String(bit(o, "deny"))})),
    {id: guild, type: 0, allow: String(LF_OPEN | bit(all, "allow")), deny: String(LF_DENY | bit(all, "deny"))}, {id: env.DISCORD_APP_ID, type: 1, allow: String(LF_NEED & ~lfBits(28)), deny: "0"}];   // 28: only administrators may set that one in a channel
}
const lfKey = L => L.map(o => [o.id, +o.type, o.allow, o.deny].join()).sort().join(" ");
const lfPanelMsg = () => ({embeds: [{title: "Looking for a party?", color: 0x3fa66b, description: "Press **Create party** and pick the map and your channel in the game. The rest is optional.\n\nYour party gets its own message here, where others can join, and a private thread to talk in. You manage it from there.\n\nYou need a character on Damage Check: log in there with this Discord account and scan your stat window once."}],
  components: [dcRow(dcBtn("Create party", "mk", 3), dcLink("Open Damage Check", new URL("..", PARTY_PAGE).href))]});
async function lfPanel(env, g){   // the message with the button again, as the last one
  const m = await dcApi(env, `/channels/${g.lfp}/messages`, "POST", lfPanelMsg()); if (!m) return;
  const won = (await env.DB.prepare("UPDATE partyguilds SET msg = ?1, since = COALESCE(since, ?1) WHERE guild = ?2 AND lfp = ?3 AND msg IS ?4").bind(m.id, g.guild, g.lfp, g.msg || null).run()).meta.changes, old = won ? g.msg : m.id;
  if (old) await dcApi(env, `/channels/${g.lfp}/messages/${old}`, "DELETE"); if (won) g.msg = m.id;
}
// the server has no party channel any more: its parties look for another place
async function lfOff(env, guild){ await env.DB.prepare("UPDATE partyguilds SET lfp = NULL, msg = NULL, since = NULL, old = NULL WHERE guild = ?").bind(guild).run();
  for (const w of WORLDS) await partyEdit(env, w, L => { const P = L.filter(p => p.lfp && p.lfp.g === guild); P.forEach(p => { delete p.lfp; delete p.hq; }); return P.length ? {} : {no: "none"}; }); }
async function lfFree(env, g){ for (const [, p] of await lfAll(env)) if (p.lfp && p.lfp.g === g.guild) await lfClose(env, p);
  if (g.msg) await dcApi(env, `/channels/${g.lfp}/messages/${g.msg}`, "DELETE"); await dcApi(env, `/channels/${g.lfp}`, "PATCH", JSON.parse(g.old || "{}")); await lfOff(env, g.guild); }
async function lfTake(env, guild, id){   // gives what went wrong
  const c = await dcApi(env, `/channels/${id}`), g = await lfRow(env, guild); if (!c) return "I can't see that channel. Let me see it first."; if (c.type !== 0) return "Pick a normal text channel.";
  if (g && g.lfp && g.lfp !== id) await lfFree(env, g); const same = g && g.lfp === id;
  if (!await dcApi(env, `/channels/${id}`, "PATCH", {topic: LF_TOPIC, rate_limit_per_user: 0, permission_overwrites: lfRights(env, guild, c.permission_overwrites || [])})) return "I may not change that channel. Give me the Manage Channels and Manage Roles permissions there.";
  await env.DB.batch([env.DB.prepare("INSERT INTO partyguilds (guild, lfp, name, old, t) VALUES (?1, ?2, ?3, ?4, 0) ON CONFLICT(guild) DO UPDATE SET lfp = ?2, name = ?3, old = COALESCE(old, ?4)").bind(guild, id, c.name, JSON.stringify({topic: c.topic || "", parent_id: c.parent_id || null, rate_limit_per_user: c.rate_limit_per_user || 0, permission_overwrites: (c.permission_overwrites || []).map(({id, type, allow, deny}) => ({id, type, allow, deny}))})),
    ...["partyalerts", "partychans"].map(t => env.DB.prepare(`DELETE FROM ${t} WHERE channel = ?`).bind(id))]);
  if (!same || !g.msg) await lfPanel(env, await lfRow(env, guild));
  for (const w of WORLDS) await partyEdit(env, w, L => { const P = L.filter(p => !p.lfp && p.hq); P.forEach(p => delete p.hq); return P.length ? {} : {no: "none"}; }); await lfHomes(env); return null;
}
// somebody deleted the channel: a new one just like it, with the parties in it. What was written in it is gone. The owner stops it with /setup, not by deleting (Niels)
async function lfAgain(env, g){
  if (!await dcApi(env, `/guilds/${g.guild}`)) return; const old = JSON.parse(g.old || "{}"), make = parent_id => dcApi(env, `/guilds/${g.guild}/channels`, "POST", {type: 0, name: g.name, topic: LF_TOPIC, permission_overwrites: lfRights(env, g.guild, old.permission_overwrites || []), ...(parent_id ? {parent_id} : {})});
  const c = await make(old.parent_id) || old.parent_id && await make(); if (!c) return;
  await env.DB.prepare("UPDATE partyguilds SET lfp = ?, msg = NULL, since = NULL WHERE guild = ? AND lfp = ?").bind(c.id, g.guild, g.lfp).run(); await lfPanel(env, await lfRow(env, g.guild));
  for (const [w, p] of (await lfAll(env)).filter(([, p]) => p.lfp && p.lfp.g === g.guild).slice(0, 4)) await lfPost(env, w, p.id, await lfRow(env, g.guild));   // the others: the next look
}
// a server that just invited the bot gets the setup by itself (Niels); one that sent it away is forgotten
async function lfServers(env){
  const G = await dcApi(env, "/users/@me/guilds?limit=200"); if (!Array.isArray(G)) return; const known = (await env.DB.prepare("SELECT guild FROM partyguilds").all()).results.map(r => r.guild);
  if (G.length < 200) for (const id of known.filter(id => !G.some(g => g.id === id)).slice(0, 5)){ await lfOff(env, id); await env.DB.prepare("DELETE FROM partyguilds WHERE guild = ?").bind(id).run(); }
  for (const {id} of G.filter(g => !known.includes(g.id)).slice(0, 3)) await lfHello(env, id);   // only when Discord's own message about the invite didn't arrive
}
// a direct message to the owner with the setup, right after the invite; nobody else in the server sees it (Niels). Not twice in two minutes, and not where the bot runs a channel already
async function lfHello(env, id){
  const now = Date.now(); if (!(await env.DB.prepare("INSERT INTO partyguilds (guild, t) VALUES (?1, ?2) ON CONFLICT(guild) DO UPDATE SET t = ?2 WHERE lfp IS NULL AND t < ?2 - 120000").bind(id, now).run()).meta.changes) return;
  let s = null; for (let n = 0; n < 4 && !s; n++){ if (n) await new Promise(f => setTimeout(f, 1500)); s = await dcApi(env, `/guilds/${id}`); } if (!s) return;   // the message can be earlier than the bot itself
  await dcDm(env, s.owner_id, {content: `Thanks for the invite to **${dcText(s.name)}**! Press the button to pick where I work and which channel becomes the party channel. You can also type /setup in your server. Only you, as the owner, can do this.`, allowed_mentions: {parse: []}, components: [dcRow(dcBtn("Start setup", `setup:open:${id}`, 3), dcLink("Open your server", `https://discord.com/channels/${id}`))]});
}
// everything back as it should be: name, topic, rights, no messages of others, the button at the bottom
async function lfGuard(env, g){
  if (!(await env.DB.prepare("UPDATE partyguilds SET t = ?1 WHERE guild = ?2 AND lfp IS NOT NULL AND t < ?1 - 5000").bind(Date.now(), g.guild).run()).meta.changes) return;   // somebody else looks right now
  const st = {}, c = await dcApi(env, `/channels/${g.lfp}`, "GET", undefined, st); if (!c) return st.s === 404 ? await lfAgain(env, g) : undefined;
  const now = c.permission_overwrites || [], ow = lfRights(env, g.guild, now), fix = {...(c.name !== g.name ? {name: g.name} : {}), ...((c.topic || "") !== LF_TOPIC ? {topic: LF_TOPIC} : {}), ...(c.rate_limit_per_user ? {rate_limit_per_user: 0} : {}), ...(lfKey(now) !== lfKey(ow) ? {permission_overwrites: ow} : {})};
  if (Object.keys(fix).length) await dcApi(env, `/channels/${g.lfp}`, "PATCH", fix);
  const L = await dcApi(env, `/channels/${g.lfp}/messages?limit=100`); if (!Array.isArray(L)) return; const own = m => m.author && m.author.id === env.DISCORD_APP_ID;
  await Promise.all(L.filter(m => !own(m) && g.since && BigInt(m.id) > BigInt(g.since)).slice(0, 5).map(m => dcApi(env, `/channels/${g.lfp}/messages/${m.id}`, "DELETE")));
  if ((L.find(own) || {}).id !== g.msg) await lfPanel(env, g);
  // the parties as the site has them: a message or thread that is gone comes back, the message in the thread stands at the bottom, and what belongs to no party goes
  const T = await dcApi(env, `/guilds/${g.guild}/threads/active`), P = (await lfAll(env)).filter(([, p]) => p.lfp && p.lfp.g === g.guild), last = L.length === 100 ? BigInt(L[99].id) : 0n; let n = 0; if (!T || !T.threads) return;
  for (const [w, p] of P){ const o = p.lfp, keep = {...o}, t = T.threads.find(t => t.id === o.th), s = {}; if (n > 2) break;
    if (!L.some(m => m.id === o.m) && !(o.m && BigInt(o.m) < last)) keep.m = null;
    if (!t && !(o.th && await dcApi(env, `/channels/${o.th}`, "PATCH", {archived: false}, s)) && (!o.th || s.s === 404)) keep.th = null;
    if (t && t.name !== lfTitle(p)) await dcApi(env, `/channels/${o.th}`, "PATCH", {name: lfTitle(p)});
    if (!keep.m || !keep.th){ n++; await lfPost(env, w, p.id, g, keep); } else if (t && t.last_message_id !== o.tm){ n++; await lfBottom(env, w, p); } }
  const old = id => Date.now() - Number((BigInt(id) >> 22n) + 1420070400000n) > 12e4, now2 = (await lfAll(env)).map(([, p]) => p.lfp).filter(Boolean), lost = (await lfRow(env, g.guild) || {}).msg;
  await Promise.all([...T.threads.filter(t => t.parent_id === g.lfp && t.owner_id === env.DISCORD_APP_ID && old(t.id) && !now2.some(o => o.th === t.id)).slice(0, 3).map(t => dcApi(env, `/channels/${t.id}`, "DELETE")),
    ...L.filter(m => own(m) && old(m.id) && m.id !== lost && !now2.some(o => o.m === m.id)).slice(0, 3).map(m => dcApi(env, `/channels/${g.lfp}/messages/${m.id}`, "DELETE"))]);
}
// every minute: what ran out is closed, a party that is about to is asked if it goes on, and the channels are looked at (the longest ago first; 50 calls per run on the free plan)
async function lfTick(env){
  const now = Date.now();
  for (const r of (await env.DB.prepare("SELECT world, data FROM parties").all()).results){ const P = JSON.parse(r.data).filter(p => p.lfp);
    if (P.some(p => p.til <= now)) await partyTell(env, r.world, await partyEdit(env, r.world, () => ({})));
    for (const p of P.filter(p => p.til > now && p.til - now < PARTY_ASK && p.lfp.q !== p.til).slice(0, 5)){ await lfSave(env, r.world, p.id, o => o.q = p.til);
      await dcApi(env, `/channels/${p.lfp.th}/messages`, "POST", {content: `Is this party still going? It closes ${dcTime(p.til, "R")}.`, components: [dcRow(dcBtn("2 hours longer", `kp:${r.world}:${p.id}`, 3))]}); } }
  await lfServers(env); const G = (await env.DB.prepare("SELECT * FROM partyguilds WHERE lfp IS NOT NULL ORDER BY t LIMIT 4").all()).results; if (!G.length) return; await lfHomes(env); await Promise.all(G.map(g => lfGuard(env, g)));
}
const lfAll = async env => (await env.DB.prepare("SELECT world, data FROM parties").all()).results.flatMap(r => JSON.parse(r.data).filter(p => p.til > Date.now()).map(p => [r.world, p]));
// a party without a place in Discord: made on the site, or in a server without a party channel. Looked up again after ten minutes
const lfLone = p => p.what && !pQ(p) && !p.lfp && !(Date.now() - p.hq < 6e5);
async function lfHomes(env){ for (const [w, p] of (await lfAll(env)).filter(([, p]) => lfLone(p)).slice(0, 3)) await lfHome(env, w, p); }
async function lfHome(env, world, p){
  if (!lfLone(p)) return; const G = (await env.DB.prepare("SELECT * FROM partyguilds WHERE lfp IS NOT NULL LIMIT 8").all()).results; if (!G.length) return;
  if ((await partyEdit(env, world, (L, now) => { const q = L.find(q => q.id === p.id); if (!q || !lfLone(q)) return {no: "taken"}; q.hq = now; return {}; })).no) return;
  for (const g of G) if (await dcApi(env, `/guilds/${g.guild}/members/${p.mem[0].u}`)) return await lfPost(env, world, p.id, g);
}
// between two minutes: every 5 seconds the message with Manage goes back to the bottom of its thread. One call per server shows the last message of all its threads.
// ponytail: 10 rounds and 24 calls, because a run may make 50 on the free plan; with many busy servers it gets slower, then a connection that stays open (a Durable Object) is the way
async function lfWatch(env){
  let left = 24; for (let n = 0; n < 10 && left > 0; n++){ await new Promise(f => setTimeout(f, +(env.LF_STEP || 5000)));
    const P = (await lfAll(env)).filter(([, p]) => p.lfp && p.lfp.th && p.lfp.tm), G = [...new Set(P.map(([, p]) => p.lfp.g))]; if (!G.length) continue; const g = G[n % G.length], T = await dcApi(env, `/guilds/${g}/threads/active`); left--;
    for (const [w, p] of P.filter(([, p]) => p.lfp.g === g)){ const t = ((T || {}).threads || []).find(t => t.id === p.lfp.th); if (t && t.last_message_id !== p.lfp.tm && left > 1){ left -= 2; await lfBottom(env, w, p); } } }
}
/* ---- a party in it ---- */
const lfSave = (env, world, id, f) => partyEdit(env, world, L => { const p = L.find(p => p.id === id); if (!p || !p.lfp) return {no: "gone"}; f(p.lfp); return {p}; });
const lfCard = (p, world) => { const c = dcCard(p, world); c.components[0].components.splice(-1, 0, dcBtn("Party chat", `ch:${world}:${p.id}`)); return c; };
function lfInside(p, world){   // the message in the thread: only the party sees it, so the instructions and the voice chat are in it
  const c = dcCard(p, world), m = p.mem[0], e = c.embeds[0]; e.fields = [{name: "Party leader", value: `${m.d ? `<@${m.u}>\n` : ""}${m.n}, level ${m.lv} ${pJob(m.job)}${m.sc ? `\nGear score ${m.sc}` : ""}`}, ...e.fields, ...(p.msg ? [{name: "Party instructions", value: dcText(p.msg)}] : []), ...(p.vc && (p.lfp || {}).v ? [{name: "Voice chat", value: p.vc}] : [])];
  return {...c, components: [dcRow(dcBtn("Party menu", `mg:${world}:${p.id}`, 1), dcBtn("Leave party", `lv:${world}:${p.id}`))]};   // Discord shows a button to everyone, so Manage is behind the first one: who doesn't lead only gets Leave party (Niels)
}
async function lfPost(env, world, id, g, keep = {}){   // message, thread, and the button below it again; keep = what is still there. Gives the thread
  const a = await partyEdit(env, world, (L, now) => { const p = L.find(p => p.id === id); if (!p) return {no: "gone"}; p.hq = now; return {p}; }); if (a.no) return null; const p = a.p, c = g.lfp;
  const m = keep.m ? {id: keep.m} : await dcApi(env, `/channels/${c}/messages`, "POST", lfCard(p, world)), t = keep.th ? {id: keep.th} : m && await dcApi(env, `/channels/${c}/threads`, "POST", {name: lfTitle(p), type: 12, invitable: false, auto_archive_duration: 1440});
  p.lfp = {...keep, v: g.voice ? 1 : 0}; const o = {...keep, v: g.voice ? 1 : 0, g: g.guild, c, m: m && m.id, th: t && t.id, nm: keep.th ? keep.nm : lfTitle(p), ...(keep.th ? {} : {in: [], tm: t && (await dcApi(env, `/channels/${t.id}/messages`, "POST", lfInside(p, world)) || {}).id})};
  if (m){ const a = await partyEdit(env, world, L => { const q = L.find(q => q.id === id); if (!q) return {no: "gone"}; q.lfp = o; return {p: q}; }); if (a.no) await lfClose(env, {lfp: o}); else await lfSync(env, world, a.p); }
  if (!keep.m) await lfPanel(env, await lfRow(env, g.guild)); return t && t.id;
}
async function lfBottom(env, world, p){   // the message with Manage again, as the last one in the thread
  const o = p.lfp, m = await dcApi(env, `/channels/${o.th}/messages`, "POST", {...lfInside(p, world), flags: 4096}); if (!m) return; let won = false;
  await lfSave(env, world, p.id, x => { won = x.tm === o.tm; if (won) x.tm = m.id; }); const old = won ? o.tm : m.id; if (old) await dcApi(env, `/channels/${o.th}/messages/${old}`, "DELETE");
}
async function lfSync(env, world, p){   // both messages and who is in the thread follow the party
  const o = p.lfp, st = {}; if (!o) return await lfHome(env, world, p); const add = p.mem.filter(m => m.d && !o.in.includes(m.u)).map(m => m.u), off = o.in.filter(u => !p.mem.some(m => m.u === u));
  await Promise.all([dcApi(env, `/channels/${o.c}/messages/${o.m}`, "PATCH", lfCard(p, world)), ...(o.th ? [...(o.nm !== lfTitle(p) ? [dcApi(env, `/channels/${o.th}`, "PATCH", {name: lfTitle(p)})] : []), ...(o.tm ? [dcApi(env, `/channels/${o.th}/messages/${o.tm}`, "PATCH", lfInside(p, world), st).then(() => st.s === 404 ? lfBottom(env, world, p) : 0)] : []), ...add.map(u => dcApi(env, `/channels/${o.th}/thread-members/${u}`, "PUT")), ...off.map(u => dcApi(env, `/channels/${o.th}/thread-members/${u}`, "DELETE"))] : [])]);
  if (add.length || off.length || o.nm !== lfTitle(p)) await lfSave(env, world, p.id, x => { x.nm = lfTitle(p); x.in = [...x.in.filter(u => !off.includes(u)), ...add.filter(u => !x.in.includes(u))]; });
}
const lfClose = async (env, {lfp: o}) => { await Promise.all([o.m && dcApi(env, `/channels/${o.c}/messages/${o.m}`, "DELETE"), o.th && dcApi(env, `/channels/${o.th}`, "DELETE")]); };
/* ---- the dialogs. Discord takes at most 5 fields in one, so the settings of the page are in two: n = a new party, a = the same for one that exists, b = the rest, d = a job per free place, instead of the blocks that you drag on the page. When it starts and the voice chat are only on the page (Niels) ---- */
const LF_RUN = [["rush", "Rush"], ["bonus", "Bonus stage"]], LF_SIZE = [2, 3, 4, 5, 6].map(n => [n, `${n} players`]);
const LF_PAGE = {n: ["lv", "pl", "note", "msg", "vc"], a: ["lv", "size", "note"], b: ["run", "sc", "auto", "msg", "vc"], d: ["p1", "p2", "p3", "p4", "p5"]}, LF_NAME = {n: "Create party", a: "Party settings", b: "More settings", d: "Places"};
function lfForm(id, page, v, pq){   // v = what is filled in already
  v = {...v, sc: v.sc || 0, ...Object.fromEntries([0, 1, 2, 3, 4].map(n => ["p" + (n + 1), (v.pl || [])[n] || 0]))}; const room = +[].concat(v.size || 6)[0] - 1;
  const text = (k, max, o = {}) => ({type: 4, custom_id: k, style: 1, max_length: max, required: false, ...(v[k] ? {value: String(v[k]).slice(0, max)} : {}), ...o}), pick = (k, L, o = {}) => ({type: 3, custom_id: k, required: false, min_values: 0, max_values: 1, options: L.map(([value, label]) => ({value: String(value), label, ...([].concat(v[k] ?? []).map(String).includes(String(value)) ? {default: true} : {})})), ...o}), jobs = PARTY_JOBS.map(j => [j, pJob(j)]);
  const F = {lv: ["Levels", text("lv", 12, {placeholder: "20-35, or empty for everyone"})], pl: ["Jobs you look for", pick("pl", jobs, {max_values: 5}), "Keeps a place for each of them"], note: ["Title", text("note", 120)],
    run: ["Kind of run", {...pick("run", LF_RUN), max_values: 2}], size: ["Players in total, with you", pick("size", LF_SIZE)], sc: ["Least gear score", pick("sc", lfSteps(v.top || 0, +[].concat(v.sc)[0]).map(n => [n, n ? `${n.toLocaleString("en")} and up` : "0, everyone"])), v.top ? `The highest right now is ${v.top.toLocaleString("en")}` : undefined],
    ...Object.fromEntries([1, 2, 3, 4, 5].map(n => ["p" + n, [`Place ${n + 1}`, pick("p" + n, [[0, "Any job"], ...jobs])]])), auto: ["Who can join", pick("auto", [["1", "Everyone who fits"], ["0", "I say yes first"]])], msg: ["Party instructions", text("msg", 200, {style: 2}), "Only for who is in the party"], vc: ["Link to the voice chat", text("vc", 100, {placeholder: "https://discord.gg/..."}), "Only for who is in the party"]};
  return {type: 9, data: {custom_id: id, title: (page === "n" ? `${LF_NAME.n}: ${v.what}` : LF_NAME[page]).slice(0, 45), components: LF_PAGE[page].filter(k => k === "vc" ? v.voice : k === "run" ? pq : !/^p\d/.test(k) || +k[1] <= room).map(k => { const [label, component, description] = F[k]; return {type: 18, label, ...(description ? {description} : {}), component}; })}};
}
// gear score: from 0 to the highest we know right now (Niels), in steps, because a list takes 25
const lfSteps = (top, cur) => { const s = Math.max(100, Math.ceil(top / 22 / 100) * 100), L = [0]; for (let n = s; n < top; n += s) L.push(n); return [...new Set([...L, top, Math.min(cur || 0, top)])].sort((a, b) => a - b); };
let lfTopS = [0, 0]; const lfTop = async env => { if (Date.now() - lfTopS[1] > 6e5) lfTopS = [Math.floor((await env.DB.prepare("SELECT MAX(score) AS s FROM chars WHERE user IS NOT NULL AND INSTR(COALESCE(hide, ''), ',score,') = 0").first()).s || 0), Date.now()]; return lfTopS[0]; };
const lfNow = p => ({what: pName(p), ch: p.ch, lv: p.lv[0] > 1 || p.lv[1] < PARTY_CAP ? p.lv.join("-") : "", pl: p.pl || [], note: p.note, size: p.size, run: p.run, sc: p.sc, auto: p.auto ? "1" : "0", msg: p.msg, vc: p.vc});
const lfRead = i => Object.fromEntries((i.data.components || []).map(x => x.component).filter(Boolean).map(c => [c.custom_id, c.values || String(c.value || "").trim()]));
// a dialog as partyConf wants it; {no} = not right. p = the party it changes
function lfConf(f, p, now){
  const b = p ? {kind: p.kind, what: p.what, size: p.size, run: p.run, lvMin: p.lv[0], lvMax: p.lv[1], jobs: p.jobs, pl: p.pl || [], score: p.sc, ch: p.ch, note: p.note, msg: p.msg, voice: p.voice, vc: p.vc, auto: p.auto, at: p.at > now ? p.at : null} : {size: 6}, one = k => [].concat(f[k] || [])[0];
  if (f.ch !== undefined){ if (!f.ch && !p) return {no: "Pick your channel in the game."}; b.ch = +f.ch || null; }
  if (f.lv !== undefined){ const n = (f.lv.match(/\d+/g) || []).map(Number); if (f.lv && !n.length || n.length > 2) return {no: "Write the levels as 20-35, or leave them empty."}; b.lvMin = n[0] || 1; b.lvMax = n[1] || 200; }
  if (f.pl) b.pl = f.pl;
  if (f.sc !== undefined) b.score = +one("sc") || 0;
  if (f.vc !== undefined){ b.vc = f.vc; b.voice = !!f.vc || !!b.voice && !p.vc; }
  for (const k of ["note", "msg", "run"]) if (f[k] !== undefined) b[k] = f[k]; if (one("size")) b.size = +one("size"); if (one("auto")) b.auto = one("auto") === "1";
  return b;
}
// the map, picked from lists (Niels: no typing). A list in Discord takes 25, so first a group: party quests, bosses, and the maps by the level of their first monster
const LF_GROUPS = (() => { const lv = who => +(who.match(/Lv (\d+)/) || [0, 1])[1], M = Object.entries(PARTY_MAPS).map(([k, [n, who]]) => [n, "map/" + k, who, lv(who)]).sort((a, b) => a[3] - b[3] || a[0].localeCompare(b[0])), G = [["Party quests", Object.entries(PARTY_PQ).map(([k, q]) => [q.name, "pq/" + k, `Level ${q.lv} and up`])], ["Bosses", Object.entries(PARTY_BOSS).map(([k, [n, lv]]) => [n, "boss/" + k, `Level ${lv}`])]];
  for (let i = 0; i < M.length; i += 25){ const L = M.slice(i, i + 25); G.push([`Maps, monsters level ${L[0][3]} to ${L[L.length - 1][3]}`, L]); } return G; })();
const lfNear = lv => { const n = LF_GROUPS.findIndex(([, L]) => L[0][3] && L[L.length - 1][3] >= lv); return n < 0 ? LF_GROUPS.length - 1 : n; };   // the maps for somebody of this level
// everything you pick for a new party in one message, with the button below it (Niels). What is picked so far travels in the ids: group.map.channel.page.size.score.auto.run
const lfSt = m => { const [n, to, ch, cp, size, sc, auto, run] = String(m || "").split("."); return {n: +n || 0, to: pKnown(...String(to || "").split("/")) ? to : "", ch: +ch > 0 && +ch <= 40 ? +ch : "", cp: +cp ? 1 : 0, size: +size || "", sc: +sc || 0, auto: auto === "0" ? "0" : "1", run: LF_RUN.map(r => r[0]).filter(k => (run || "").includes(k[0]))}; };
function lfMaps(at, page, st, back, top){
  const G = LF_GROUPS[st.n] || LF_GROUPS[0], tail = `${at}:${page}:${[st.n, st.to, st.ch, st.cp, st.size, st.sc, st.auto, st.run.map(k => k[0]).join("")].join(".")}`, list = (op, placeholder, L, cur, o) => dcRow({type: 3, custom_id: `${op}:${tail}`, placeholder, options: L.map(([label, value, d]) => ({label: label.slice(0, 100), value: String(value), ...(d ? {description: d.slice(0, 100)} : {}), ...([].concat(cur).map(String).includes(String(value)) ? {default: true} : {})})), ...o}), ch = (a, b) => Array.from({length: b - a + 1}, (_, i) => [`Channel ${a + i}`, a + i]), pq = st.to.startsWith("pq/") && PARTY_PQ[st.to.slice(3)];
  return lfV2(lfT("### Where does your party go?"), list("gp", "What", LF_GROUPS.map(([label], i) => [label, i]), st.n), list("fp", G[0] === "Bosses" ? "Pick a boss" : G[0] === "Party quests" ? "Pick a party quest" : "Pick a map", G[1], st.to),
    list("cp", st.ch ? `Channel ${st.ch}` : "Pick your channel", st.cp ? [["Channels 1 to 24", "p0", "Back to the first ones"], ...ch(25, 40)] : [...ch(1, 24), ["Channels 25 to 40", "p1", "Shows the others in this list"]], st.ch),   // 40 channels, but a list takes 25: the last line turns the page
    ...(page === "n" ? [list("zp", "Players", LF_SIZE.map(([n, l]) => [`${l}, with you`, n]), st.size || (pq ? pq.size : 6)), ...(pq ? [list("rp", "Kind of run: any", LF_RUN.map(([k, l]) => [l, k]), st.run, {min_values: 0, max_values: 2})] : []),
      list("sp", "Least gear score", lfSteps(top, st.sc).map(n => [n ? `Gear score ${n.toLocaleString("en")} and up` : "Any gear score", n]), Math.min(st.sc, top)), list("ap", "Who can join", [["Everyone who fits can join", 1], ["I say yes first", 0]], st.auto)] : []),
    dcRow({...dcBtn(page === "n" ? "Set up group" : "Done", `fn:${tail}`, 3), disabled: !st.to || page === "n" && !st.ch}, ...(back ? [dcBtn("Back", back)] : [])));
}
// another map and other settings for a party that exists
function pTurn(L, now, u, p, b){ const x = p.kind === b.kind && p.what === b.what ? {} : partyDo(L, now, {u}, {op: "what", kind: b.kind, what: b.what}), y = x.no ? x : partyDo(L, now, {u}, {...b, op: "edit"}); return y.no ? y : {...y, gone: [...(x.gone || []), ...(y.gone || [])]}; }
const lfV2 = (...components) => ({flags: LF_V2, allowed_mentions: {parse: []}, components}), lfT = content => ({type: 10, content});
function lfManage(p, world, head){   // for the leader only, as Niels drew it: the settings, everybody in it, disband, and Cancel and Save. Discord takes 40 parts in one message, a full party makes 39
  const id = `${world}:${p.id}`, e = dcCard(p, world).embeds[0], who = p.mem.slice(1), box = (...components) => ({type: 17, components});
  return lfV2(box(lfT([head || "", `### ${e.title}`, e.description, ...e.fields.filter(f => !/^Players/.test(f.name)).map(f => `**${f.name}:** ${f.value.replace(/\n/g, ", ")}`), p.msg ? `**Party instructions:** ${dcText(p.msg)}` : "", p.vc && (p.lfp || {}).v ? `**Voice chat link:** ${p.vc}` : ""].filter(Boolean).join("\n").slice(0, 2500)),
      dcRow(dcBtn("Map and channel", `gp:${id}:a`), dcBtn("Settings", `fo:${id}:a`, 1), dcBtn("Places", `fo:${id}:d`), dcBtn("More settings", `fo:${id}:b`))),
    box(...(who.length ? who.flatMap(m => [lfT(`**${m.n}**, level ${m.lv} ${pJob(m.job)}`), dcRow(dcBtn("Promote to leader", `pr:${id}:${m.n}`), dcBtn("Kick from party", `ki:${id}:${m.n}`, 4), {...dcBtn("Flag", `fl:${id}:${m.n}`), emoji: {name: "🚩"}})]) : [lfT("Nobody else is in your party yet.")])),
    dcRow(dcBtn("Disband party", `db:${id}`, 4), dcBtn("Leave party", `lv:${id}`), dcBtn("Cancel", `ca:${id}`), dcBtn("Save", `sv:${id}`, 3)));
}
// what a leader changed in Manage and didn't save yet, as filled in; f.w = the map that goes with f.what
const lfDraft = async (env, id, x) => { const r = await env.DB.prepare("SELECT data FROM partyforms WHERE user = ?").bind(id + ":m").first(), d = r && JSON.parse(r.data); return d && d.p === x ? d.f : {}; };
const lfKeep = (env, k, data) => (data ? env.DB.prepare("INSERT OR REPLACE INTO partyforms (user, data, t) VALUES (?, ?, ?)").bind(k, JSON.stringify(data), Date.now()) : env.DB.prepare("DELETE FROM partyforms WHERE user = ?").bind(k)).run();
function lfApply(L, now, u, x, f){ const p = L.find(p => p.id === x); if (!p) return {no: "This party is gone."}; if (p.mem[0].u !== u) return {no: "Only the party leader can do this."}; const b = lfConf(f, p, now); if (b.no) return b; if (f.w){ [b.kind, b.what] = f.w.split("/"); if (!(f.size || [])[0] && f.w !== `${p.kind}/${p.what}` && (b.kind === "pq" || p.kind === "pq")) b.size = b.kind === "pq" ? Math.max(PARTY_PQ[b.what].size, p.mem.length) : 6; } return pTurn(L, now, u, p, b); }
const lfSure = (text, yes, back) => lfV2(lfT(text), dcRow(dcBtn("Yes", yes, 4), dcBtn("No", back)));
const lfHeir = (p, world) => lfV2(lfT("You lead this party. Who leads it when you are gone?"), dcRow({type: 3, custom_id: `ld:${world}:${p.id}`, placeholder: "Pick the new leader", options: p.mem.slice(1).map(m => ({label: `${m.n}, level ${m.lv} ${pJob(m.job)}`.slice(0, 100), value: m.n}))}), dcRow(dcBtn("Cancel", `no:${world}:${p.id}`)));
// every click and dialog of this block; null = it isn't one
async function lfDo(env, ctx, i, click, id, rows, g, only, say){
  const [op, w, x, n, map] = click, now = Date.now(), at = `${w}:${x}`, later = f => ctx.waitUntil(f().catch(e => console.log("party", e.message))), v2 = !!((i.message || {}).flags & 32768), text = s => say({type: 7, data: v2 ? lfV2(lfT(s)) : {content: s, embeds: [], components: []}});
  const list = async w => JSON.parse((await env.DB.prepare("SELECT data FROM parties WHERE world = ?").bind(w).first() || {data: "[]"}).data).filter(p => p.til > now), find = async () => (await list(w)).find(p => p.id === x), edit = f => partyEdit(env, w, f), tell = a => later(() => partyTell(env, w, a, id, i.channel_id));
  if (op === "mk"){
    if (!g || !g.lfp) return only("This server has no party channel any more."); const many = await partyMany(env, id); if (many) return only(many);
    for (const w of WORLDS){ const p = pOf(await list(w), id); if (p && !pQ(p)) return only(`You are in a party already. Leave that one first.${p.lfp && p.lfp.th ? ` <#${p.lfp.th}>` : ""}`); }
    return say({type: v2 ? 7 : 4, data: rows.length > 1 ? lfV2(lfT("### Which character do you play with?"), dcRow({type: 3, custom_id: "mc", placeholder: "Pick a character", options: rows.slice(0, 25).map(r => ({label: `${r.shown}, level ${r.level} ${pJob(r.job)}`.slice(0, 100), description: r.world[0].toUpperCase() + r.world.slice(1), value: `${r.world}:${r.shown}`}))})) : lfMaps(`${rows[0].world}:${rows[0].shown}`, "n", {...lfSt(), n: lfNear(rows[0].level)}, "", await lfTop(env))});
  }
  if (op === "mc") return say({type: 7, data: lfMaps(i.data.values[0], "n", {...lfSt(), n: lfNear((rows.find(r => `${r.world}:${r.shown}` === i.data.values[0]) || {}).level || 1)}, "", await lfTop(env))});
  if (["gp", "fp", "cp", "zp", "rp", "sp", "ap"].includes(op)){ const v = String((i.data.values || [])[0] || ""), st = lfSt(map), back = n === "a" && `bk:${at}`;
    if (op === "rp") st.run = i.data.values || []; else if (!v && n === "a"){ const p = await find(), d = await lfDraft(env, id, x); if (!p) return text("This party is gone."); st.to = d.w || `${p.kind}/${p.what}`; st.ch = d.ch ?? p.ch ?? ""; st.cp = st.ch > 24 ? 1 : 0; st.n = Math.max(0, LF_GROUPS.findIndex(([, L]) => L.some(m => m[1] === st.to))); }
    else if (!v); else if (op === "zp") st.size = +v; else if (op === "sp") st.sc = +v; else if (op === "ap") st.auto = v; else if (op === "gp"){ st.n = +v; st.to = ""; } else if (op === "fp") st.to = v; else if (/^p\d$/.test(v)) st.cp = +v[1]; else st.ch = +v;
    return say({type: 7, data: lfMaps(at, n, st, back, n === "n" ? await lfTop(env) : 0)}); }
  if (op === "ch"){ const p = await find(); if (!p) return only("This party is gone."); if (!p.mem.some(m => m.u === id)) return only("Only who is in the party can open its chat. Join it first."); if (!p.lfp || !p.lfp.th) return only("This party has no chat.");
    later(async () => { const a = await edit(L => { const q = L.find(q => q.id === x), m = q && q.mem.find(m => m.u === id); if (!m) return {no: "gone"}; m.d = 1; if (q.lfp) q.lfp.in = q.lfp.in.filter(u => u !== id); return {p: q}; }); if (!a.no) await lfSync(env, w, a.p); }); return only(`The chat of your party: <#${p.lfp.th}>`); }
  if (["fo", "fr", "fs", "fn"].includes(op)){   // a dialog: open, again with what was filled in, sent; fn = the button below the map and the channel
    if (!LF_PAGE[n]) return only("That didn't work."); const fresh = n === "n", kept = op === "fr" ? JSON.parse((await env.DB.prepare("SELECT data FROM partyforms WHERE user = ?").bind(id).first() || {data: "{}"}).data) : {}, p = fresh ? null : await find();
    if (!fresh && (!p || p.mem[0].u !== id)) return only("Only the party leader can do this."); const st = lfSt(map), to = st.to, [kind, what] = to.split("/"); if ((fresh || op === "fn") && !to) return only("Pick where your party goes first.");
    if (fresh && op !== "fs") return say(lfForm(`fs:${at}:n:${map}`, "n", {...kept, what: pName({kind, what}), voice: g && g.voice}, kind === "pq")); const d = fresh ? {} : await lfDraft(env, id, x); if (op === "fo" || op === "fr") return say(lfForm(`fs:${at}:${n}`, n, {...(p ? lfNow(p) : {}), ...d, ...kept, top: n === "b" ? await lfTop(env) : 0, voice: g && g.voice}, p && (d.w || p.kind).startsWith("pq")));
    const raw = op === "fn" ? {} : lfRead(i);
    if (raw.p1){ raw.pl = [1, 2, 3, 4, 5].flatMap(k => raw["p" + k] || []).filter(j => j !== "0"); for (const k of [1, 2, 3, 4, 5]) delete raw["p" + k]; }
    const f = {...d, ...raw, ...(to ? {w: to, what: pName({kind, what}), ch: st.ch, ...(fresh ? {size: [st.size || (kind === "pq" ? PARTY_PQ[what].size : 6)], sc: [st.sc], auto: [st.auto], run: st.run} : {})} : {})}, bad = async s => { await lfKeep(env, id, f); return v2 ? say({type: 7, data: lfV2(lfT(s), dcRow(dcBtn("Try again", `fr:${at}:${n}${map ? ":" + map : ""}`, 1), dcBtn("Back", fresh ? `gp:${at}:n:${map}` : `bk:${at}`)))}) : only(s); }, b = lfConf(f, p, now); if (b.no) return await bad(b.no);
    if (!fresh){ const a = lfApply(await list(w), now, id, x, f); if (a.no) return await bad(a.no); await lfKeep(env, id + ":m", {p: x, f}); return say({type: v2 ? 7 : 4, data: lfManage(a.p, w, "**Not saved yet.** Press Save to change your party.")}); }
    [b.kind, b.what] = f.w.split("/");
    const r = rows.find(r => r.world === w && r.shown === x); if (!r) return only("Pick one of your own characters."); if (!g || !g.lfp) return only("This server has no party channel any more."); const many = await partyMany(env, id); if (many) return only(many);
    const a = await edit((L, now) => partyDo(L, now, {...pMember(r, id, true), d: 1}, {...b, op: "make"})); if (a.no) return await bad(a.no); await partyMade(env, id);
    later(async () => { const th = await lfPost(env, w, a.p.id, g); await partyTell(env, w, a, id, g.lfp); await dcApi(env, `/webhooks/${i.application_id}/${i.token}/messages/@original`, "PATCH", {components: [lfT(th ? `Your party is made. Its chat: <#${th}>` : "Your party is made, but I couldn't open its chat. The server owner can check my permissions with /setup.")]}); });
    return text("Your party is made. Its chat opens in a moment.");
  }
  if (op === "kp"){ const a = await edit((L, now) => pOf(L, id) && pOf(L, id).id === x ? partyDo(L, now, {u: id}, {op: "keep"}) : {no: "You are not in this party."}); if (a.no) return only(a.no); tell(a); return say({type: 7, data: {content: `This party goes on, until ${dcTime(a.p.til, "t")}.`, components: []}}); }
  if (op === "lv" || op === "lv2"){ const p = await find(); if (!p || !p.mem.some(m => m.u === id)) return only("You are not in this party any more."); const lead = p.mem[0].u === id; if (lead && p.mem.length > 1) return say({type: v2 ? 7 : 4, data: lfHeir(p, w)});
    if (op === "lv") return say({type: v2 ? 7 : 4, data: lfSure(lead ? "Are you sure you want to leave? You are the only one in this party, so it is disbanded and this chat is removed." : "Are you sure you want to leave this party?", `lv2:${at}`, `no:${at}`)});
    const a = await edit((L, now) => pOf(L, id) && pOf(L, id).id === x ? partyDo(L, now, {u: id}, {op: "leave"}) : {no: "You are not in this party any more."}); if (a.no) return text(a.no); tell(a); return text("You left the party."); }
  if (op === "ld"){ const a = await edit((L, now) => { const p = L.find(p => p.id === x), y = p && p.mem[0].u === id ? partyDo(L, now, {u: id}, {op: "lead", n: i.data.values[0]}) : {no: "You don't lead this party any more."}; return y.no ? y : partyDo(L, now, {u: id}, {op: "leave"}); }); if (a.no) return text(a.no); tell(a); return text(`You left the party. ${i.data.values[0]} leads it now.`); }
  if (op === "no") return text("Nothing changed.");
  if (!["mg", "bk", "pr", "pr2", "ki", "ki2", "fl", "ff", "db", "db2", "ca", "sv"].includes(op)) return null;
  const p = await find(); if (!p) return op === "mg" ? only("This party is gone.") : text("This party is gone."); if (op === "mg" && p.mem[0].u !== id) return p.mem.some(m => m.u === id) ? say({type: 4, data: lfV2(lfT(`You are in the party of **${p.mem[0].n}** for **${pName(p)}**.`), dcRow(dcBtn("Leave party", `lv:${at}`, 4)))}) : only("You are not in this party.");
  if (p.mem[0].u !== id) return only("Only the party leader can do this.");
  const draft = op === "mg" ? {} : await lfDraft(env, id, x), show = (p, head) => { const a = Object.keys(draft).length ? lfApply([structuredClone(p)], now, id, x, draft) : {no: 1}; return say({type: op === "mg" ? 4 : 7, data: a.no ? lfManage(p, w, head) : lfManage(a.p, w, [head, "**Not saved yet.** Press Save to change your party."].filter(Boolean).join("\n"))}); };
  if (op === "mg" || op === "ca") await lfKeep(env, id + ":m"); if (op === "ca") return text("Nothing changed in the settings."); if (op === "mg" || op === "bk") return show(p);
  if (op === "sv"){ if (!Object.keys(draft).length) return text("There was nothing to save."); const a = await edit((L, now) => lfApply(L, now, id, x, draft)); if (a.no) return show(p, a.no); await lfKeep(env, id + ":m"); tell(a); return text("Saved. Your party is changed."); }
  if (op === "db") return say({type: 7, data: lfSure("Are you sure you want to disband this party? Everybody is out and this chat is removed.", `db2:${at}`, `bk:${at}`)});
  if (["pr", "ki", "fl", "pr2", "ki2"].includes(op) && !p.mem.slice(1).some(m => m.n === n)) return show(p, `${n} is not in your party any more.`);
  if (op === "pr") return say({type: 7, data: lfSure(`Are you sure you want to make **${n}** the party leader? You stay in the party, but can't manage it any more.`, `pr2:${at}:${n}`, `bk:${at}`)});
  if (op === "ki") return say({type: 7, data: lfSure(`Are you sure you want to kick **${n}** from the party? They can't join it again by themselves.`, `ki2:${at}:${n}`, `bk:${at}`)});
  if (op === "fl") return say({type: 9, data: {custom_id: `ff:${at}:${n}`, title: `Are you sure you want to flag ${n}?`.slice(0, 45), components: [lfT(`An admin reads your reason and decides. ${n} doesn't see it.\n⚠️ **Flag somebody falsely and you can be banned yourself.**`), {type: 18, label: "Reason", description: "Tell what this player did, and when", component: {type: 4, custom_id: "why", style: 2, min_length: 5, max_length: 1000, required: true}}]}});
  if (op === "ff"){ const no = await partyFlag(env, id, ((await env.DB.prepare("SELECT name FROM users WHERE id = ?").bind(id).first()) || {}).name, w, n, lfRead(i).why, "live"); return show(p, no ? no[0] : `You flagged ${n}. An admin looks at it.`); }
  const a = await edit((L, now) => partyDo(L, now, {u: id}, {pr2: {op: "lead", n}, ki2: {op: "kick", n}, db2: {op: "close"}}[op])); if (a.no) return show(p, a.no); tell(a);
  return op === "db2" ? text("Your party is disbanded.") : op === "pr2" ? text(`**${n}** leads the party now.`) : show(a.p, `${n} is out of your party.`);
}
/* ---- /setup: only the owner of the server ---- */
const lfSum = g => { const L = JSON.parse(g && g.chans || "[]"); return [`**Channels where my commands work:** ${L.length ? L.map(c => `<#${c}>`).join(", ") : "all of them"}`, `**Party channel:** ${g && g.lfp ? `<#${g.lfp}>` : "none"}`, `**Voice chat links:** ${g && g.voice ? "allowed" : "not allowed"}`].join("\n"); };
// one dialog. In the direct message Discord knows no server, so there the channels are a plain list of the first 25
function lfPick(gid, g, list){
  const L = JSON.parse(g && g.chans || "[]"), pick = (custom_id, ids, max) => list ? {type: 3, custom_id, required: false, min_values: 0, max_values: Math.min(max, list.length), options: list.map(c => ({label: `#${c.name}`.slice(0, 100), value: c.id, ...(ids.includes(c.id) ? {default: true} : {})}))} : {type: 8, custom_id, required: false, channel_types: [0], min_values: 0, max_values: max, default_values: ids.map(id => ({id, type: "channel"}))}, one = (label, description, component) => ({type: 18, label, description, component});
  return {type: 9, data: {custom_id: `setup:save:${gid}`, title: "Party finder setup", components: [one("Party channel", "I take it over: only I write there, and I put back what others change", pick("lfp", g && g.lfp ? [g.lfp] : [], 1)), one("Channels where my commands work", "Nothing picked: all of them", pick("chans", L, 25)),
    one("Voice chat links in parties", "The link of a party's voice chat", {type: 3, custom_id: "voice", required: false, min_values: 0, max_values: 1, options: [["0", "Not allowed"], ["1", "Allowed"]].map(([value, label]) => ({value, label, ...(value === (g && g.voice ? "1" : "0") ? {default: true} : {})}))})]}};
}
async function lfSetup(env, ctx, i, click, id, only, say){
  const gid = i.guild_id || click && click[2]; if (!/^\d{1,20}$/.test(gid || "")) return only("Use this in your server."); const s = await dcApi(env, `/guilds/${gid}`), again = [dcLink("Give the permissions", lfInvite(env, gid))];
  if (!s) return only("I'm not in this server yet. Add me first.", again); if (s.owner_id !== id) return only("Only the owner of this server can do this.");
  const have = BigInt(i.app_permissions || 0); if (i.guild_id && !(have & 8n) && (have & LF_NEED) !== LF_NEED) return only("I need more permissions to run a party channel: manage channels, roles, messages and threads. Press the button, choose this server again, and use /setup once more.", again);
  const g = await lfRow(env, gid);
  if (i.type !== 5){ const list = i.guild_id ? null : (await dcApi(env, `/guilds/${gid}/channels`) || []).filter(c => c.type === 0).sort((a, b) => a.position - b.position).slice(0, 25); return list && !list.length ? only("I don't see a text channel in your server. Type /setup there.") : say(lfPick(gid, g, list)); }
  const f = lfRead(i), L = [].concat(f.chans || []).filter(c => /^\d+$/.test(c)), to = [].concat(f.lfp || []).filter(c => /^\d+$/.test(c))[0], voice = [].concat(f.voice || [])[0] === "1" ? 1 : 0;
  ctx.waitUntil((async () => { await env.DB.prepare("INSERT INTO partyguilds (guild, chans, voice, t) VALUES (?1, ?2, ?3, 0) ON CONFLICT(guild) DO UPDATE SET chans = ?2, voice = ?3").bind(gid, L.length ? JSON.stringify(L) : null, voice).run();
    const no = to ? await lfTake(env, gid, to) : g && g.lfp ? await lfFree(env, g) : null;
    if (voice !== (g && g.voice ? 1 : 0)) for (const [w, p] of (await lfAll(env)).filter(([, p]) => p.lfp && p.lfp.g === gid && p.vc)){ const a = await lfSave(env, w, p.id, o => o.v = voice); if (!a.no) await lfSync(env, w, a.p); }   // the running parties too
    await dcApi(env, `/webhooks/${i.application_id}/${i.token}/messages/@original`, "PATCH", {allowed_mentions: {parse: []}, content: `${no || "Saved."}\n${lfSum(await lfRow(env, gid))}\n\nUse /setup again to change this.`, ...(no ? {components: [dcRow(...again)]} : {})}); })().catch(e => console.log("party setup", e.message)));
  return say({type: 5, data: {flags: 64}});
}
async function discord(req, env, ctx){
  const raw = await req.text(), hex = s => Uint8Array.from(String(s || "").match(/../g) || [], x => parseInt(x, 16)), say = o => new Response(JSON.stringify(o), {headers: {"Content-Type": "application/json"}}); let ok = false;
  try { const key = await crypto.subtle.importKey("raw", hex(env.DISCORD_PUBLIC_KEY), {name: "Ed25519"}, false, ["verify"]); ok = await crypto.subtle.verify({name: "Ed25519"}, key, hex(req.headers.get("X-Signature-Ed25519")), new TextEncoder().encode(req.headers.get("X-Signature-Timestamp") + raw)); } catch (e) {}
  if (!ok) return new Response("bad signature", {status: 401});
  const i = JSON.parse(raw); if (i.type === 0 || i.event){ const e = i.event || {}, g = (e.data || {}).guild; if (e.type === "APPLICATION_AUTHORIZED" && g) ctx.waitUntil(ensure(env).then(() => lfHello(env, g.id)).catch(e => console.log("party hello", e.message))); return new Response(null, {status: 204}); }   // Discord tells that a server invited the bot
  if (i.type === 1) return say({type: 1});
  const only = (content, components) => say({type: 4, data: {content, flags: 64, allowed_mentions: {parse: []}, ...(components ? {components: [{type: 1, components}]} : {})}}), id = String(((i.member || i).user || {}).id); if (!okId(id)) return only("That didn't work.");
  const cmd = (i.data || {}).name, sub = ((i.data || {}).options || [])[0] || {}, o = Object.fromEntries((sub.options || []).map(x => [x.name, x.value])), [rows, ban, off, g] = await Promise.all([pMine(env, id), env.DB.prepare("SELECT 1 FROM bans WHERE id = ?").bind(id).first(), offKeys(env), i.guild_id ? lfRow(env, i.guild_id) : null]);   // together: Discord waits 3 seconds
  if (i.type === 4){   // typing: the choices
    const f = (sub.options || []).find(x => x.focused) || {}, t = String(f.value || "").toLowerCase(), hit = L => L.filter(([n, , more]) => (n + " " + (more || "")).toLowerCase().includes(t)).slice(0, 25).map(([n, value]) => ({name: n.slice(0, 100), value}));
    return say({type: 8, data: {choices: f.name === "character" ? hit(rows.map(r => [`${r.shown}, level ${r.level} ${pJob(r.job)}, ${r.world}`, `${r.world}/${r.shown}`]))
      : hit([...(f.name === "what" && cmd !== "party" ? ["pq", "map", "boss"].map(k => [PA_ALL[k], k]) : []), ...Object.entries(PARTY_PQ).map(([k, q]) => [`${q.name} (level ${q.lv} and up)`, "pq/" + k, "pq"]), ...Object.entries(PARTY_BOSS).map(([k, [n, lv]]) => [`${n} (boss, level ${lv})`, "boss/" + k]), ...Object.entries(PARTY_MAPS).map(([k, [n, who]]) => [`${n} (${who.split(", ")[0]})`, "map/" + k, who])].filter(x => f.name === "what" || x[1].startsWith({quest: "pq"}[f.name] || f.name)))}});
  }
  if (ban) return only("This Discord account can't use the party finder.");
  if (off.includes("party")) return only("The party finder is closed for a moment. Try again later.");
  const click = i.type === 3 || i.type === 5 ? String(i.data.custom_id).split(":") : null, tagged = (i.message || {}).mentions || []; if (click && ["accept", "decline"].includes(click[0]) && tagged.length && !tagged.some(u => u.id === id)) return only("This invite is for somebody else.");
  const page = [dcLink("Open party finder", PARTY_PAGE)], may = c => !g || !g.chans || JSON.parse(g.chans).includes(c);
  if (cmd === "setup" || click && click[0] === "setup") return await lfSetup(env, ctx, i, click, id, only, say); if (g && g.lfp) ctx.waitUntil(lfGuard(env, g).catch(e => console.log("party channel", e.message)));
  if (!click && !may(i.channel_id) && i.channel_id !== g.lfp && (i.channel || {}).parent_id !== g.lfp) return only(`My commands only work in ${JSON.parse(g.chans).map(c => `<#${c}>`).join(", ")}.`);
  if (!click && g && g.lfp === i.channel_id && (cmd === "queue" || sub.name === "make")) return only("In this channel you make a party with the button Create party.");
  const add = async (r, by, v) => { const what = paWhat(o.what), job = o.job || null; if (what === null || job && !PARTY_JOBS.includes(job)) return only("Pick one from the list that appears while you type.");
    const n = (await env.DB.prepare(`SELECT COUNT(*) AS n FROM partyalerts WHERE ${by} = ? AND NOT (channel = ? AND world = ? AND what = ? AND job IS ?)`).bind(v, r.channel, r.world, what, job).first()).n; if (n >= 25) return only("That is the most there can be: 25. Remove one first.");
    await env.DB.batch([env.DB.prepare("DELETE FROM partyalerts WHERE channel = ? AND world = ? AND what = ? AND job IS ?").bind(r.channel, r.world, what, job), env.DB.prepare("INSERT INTO partyalerts (id, world, what, job, channel, user, guild, role, every, t) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)").bind(rand(10), r.world, what, job, r.channel, r.user || null, r.guild || null, r.role || null, r.every || null)]); return say({type: 4, data: await paList(env, by, v, "Saved.")}); };
  const mgr = !!i.guild_id && !!((BigInt((i.member || {}).permissions || 0) >> 5n) & 1n), waiting = (p, w, inv = []) => say({type: 4, data: {flags: 64, allowed_mentions: {parse: []}, content: `**${p.mem[0].n}** is in the player queue for **${pName(p)}** until ${dcTime(p.til, "t")}. ${inv.length ? "These parties invite you:" : p.mem[0].dc ? `I tag you in <#${p.mem[0].dc[0]}> when a party suits you or a leader invites you.` : "You get a direct message when a leader invites you."}`,
    components: [...inv.map(q => dcRow(dcBtn(`Accept ${q.mem[0].n}: ${pName(q)}`, `accept:${w}:${q.id}`, 3), dcBtn("Decline", `decline:${w}:${q.id}`))), dcRow(dcBtn("Leave", `leave:${w}:${p.id}`, 4), ...page)]}});
  if (cmd === "server-alerts" || click && click[0] === "drop" && click[1] === "guild"){
    if (!mgr) return only("Only someone who may manage this server can do this."); if (!click && sub.name === "list") return say({type: 4, data: await paList(env, "guild", i.guild_id)});
    if (!click && sub.name === "frequency"){ const s = Math.round(+o.seconds); if (!(s >= 0 && s <= 86400)) return only("Pick 0 to 86400 seconds."); const r = await env.DB.prepare("UPDATE partychans SET gap = ? WHERE guild = ?").bind(s, i.guild_id).run(); return only(r.meta.changes ? `Saved. ${paGap(s)}` : "There are no alerts in this server yet. Use /server-alerts add first."); }
    if (!click){ if (!WORLDS.includes(o.world) || paWhat(o.what) === null) return only("Pick one from the list that appears while you type."); if (o.role === i.guild_id) return only("I don't ping everyone. Pick a role."); if (g && (g.lfp === o.channel || !may(o.channel))) return only(g.lfp === o.channel ? "That is the party channel: parties made in this server are in it already. Pick another one." : "The owner didn't pick that channel in /setup.");
      if (!await dcApi(env, `/channels/${o.channel}/messages`, "POST", {content: `New parties are posted here: ${paName({what: paWhat(o.what), world: o.world, job: PARTY_JOBS.includes(o.job) && o.job})}.`})) return only("I can't write in that channel. Let me see it, send messages and embed links there, then try again.");
      await env.DB.prepare(PA_CHAN + " ON CONFLICT(channel) DO NOTHING").bind(o.channel, i.guild_id, null).run(); return await add({guild: i.guild_id, channel: o.channel, world: o.world, role: o.role}, "guild", i.guild_id); }
  }
  if (click && click[0] === "drop"){ const by = click[1] === "guild" ? "guild" : "user", v = by === "guild" ? i.guild_id : id; await env.DB.prepare(`DELETE FROM partyalerts WHERE ${by} = ? AND id IN (SELECT value FROM json_each(?))`).bind(v, JSON.stringify(i.data.values || [])).run();
    if (by === "guild") await env.DB.prepare("UPDATE partychans SET wait = NULL WHERE guild = ?1 AND channel NOT IN (SELECT channel FROM partyalerts WHERE guild = ?1)").bind(v).run(); return say({type: 7, data: await paList(env, by, v, "Removed.")}); }
  if (click && click[0] === "off"){ await env.DB.prepare("DELETE FROM partyalerts WHERE id = ? AND user = ?").bind(click[1], id).run(); return only("Stopped. /alerts list shows what is left."); }
  if (!rows.length && !(click && click[0] === "drop")) { const known = await env.DB.prepare("SELECT 1 FROM users WHERE id = ?").bind(id).first(), site = new URL("..", PARTY_PAGE).href;
    return only(`${known ? "You are logged in, but your account has no scanned character yet" : "You need a Damage Check account to use this"}. Verify it on ${site}:\n- Scan your stat window${known ? "" : "\n- Log in with Discord, with this same account"}\nThen try again here.`, [dcLink("Open Damage Check", site)]); }
  if (click){ const r = await lfDo(env, ctx, i, click, id, rows, g, only, say); if (r) return r; }
  if (cmd === "alerts"){
    if (sub.name === "list") return say({type: 4, data: await paList(env, "user", id)});
    const chan = (await env.DB.prepare("SELECT channel FROM partyalerts WHERE user = ? LIMIT 1").bind(id).first() || {}).channel || (await dcApi(env, "/users/@me/channels", "POST", {recipient_id: id}) || {}).id; if (!chan) return only("I can't send you a direct message. Allow them for a server that we share, then try again.");
    return await add({user: id, channel: chan, world: WORLDS.includes(o.world) ? o.world : rows[0].world, every: o.all === true ? 1 : null}, "user", id);
  }
  const pick = click ? rows.find(r => r.world === click[1]) : o.character ? rows.find(r => `${r.world}/${r.shown}` === o.character) : rows[0]; if (!pick) return only(click ? `You have no scanned character in ${click[1]}.` : "Pick one of your own characters from the list.");
  const world = pick.world, now = Date.now(), read = async w => { const r = await env.DB.prepare("SELECT data FROM parties WHERE world = ?").bind(w).first(); return r ? JSON.parse(r.data).filter(p => p.til > now) : []; };
  if (!click && sub.name === "list"){ const me = pMember(pick, id), L = (await read(world)).filter(p => p.auto && pRoom(p) && !pWhy(p, me) && !p.no.includes(id) && !p.mem.some(m => m.u === id)).slice(0, 5); if (!L.length) return only(`No open party suits ${pick.shown} right now. Use /queue, then you are the first.`, page);
    const C = L.map(p => dcCard(p, world)); return say({type: 4, data: {flags: 64, allowed_mentions: {parse: []}, embeds: C.flatMap(c => c.embeds), components: L.map((p, n) => ({type: 1, components: [{type: 2, style: 3, label: `Join ${pName(p)}`.slice(0, 80), custom_id: `join:${world}:${p.id}:list`}]}))}}); }
  if (!click && sub.name === "status" || click && click[0] === "status"){ for (const w of WORLDS){ const p = pOf(await read(w), id); const inv = p && pQ(p) ? (await read(w)).filter(q => pFits(q, id) && (q.inv || []).some(i => i.u === id && !i.no)).slice(0, 4) : []; if (p && pQ(p)) return waiting(p, w, inv); if (p) return say({type: 4, data: {...dcCard(p, w), flags: 64, components: [{type: 1, components: [{type: 2, style: 4, label: "Leave", custom_id: `leave:${w}:${p.id}`}, ...page]}]}}); } return only("You are not in a party.", page); }
  let w = world, b;
  if (click && click[0] === "leave" || !click && sub.name === "leave"){ if (click) w = click[1]; else for (const x of WORLDS) if (pOf(await read(x), id)) w = x; b = {op: "leave"}; const p = pOf(await read(w), id); if (p && p.mem[0].u === id && p.mem.length > 1) return say({type: 4, data: lfHeir(p, w)}); }
  else if (click && ["join", "accept", "decline"].includes(click[0])) b = {op: click[0], id: click[2]};
  else if (o.voice_link && i.guild_id && !(g && g.voice)) return only("Links to a voice chat are off in this server. The owner can allow them with /setup.");
  else { const [kind, what] = String(o.what || o.map || o.quest || o.boss || "").split("/"); b = {op: cmd === "queue" ? "queue" : "make", kind, what, run: [o.run], size: o.size, lvMin: o.level_from, lvMax: o.level_to, jobs: PARTY_CLS[o.job], pl: [1, 2, 3, 4, 5].map(n => o["need_" + n]).filter(Boolean), score: o.gear_score, ch: o.channel, note: o.title, msg: o.instructions, voice: o.voice, vc: o.voice_link, auto: !o.ask_first, at: o.starts_in ? now + o.starts_in * 6e4 : null}; }
  const many = b.op === "make" && await partyMany(env, id), room = b.op === "make" && g && g.lfp ? g : null, ad = b.op === "make" && !room && (await partyOld(env, id)).find(x => x[0] === i.channel_id); let same = false; if (many) return only(many);   // ad: the message of your last party in this channel
  const doIt = (L, now) => partyDo(L, now, ["accept", "decline"].includes(b.op) ? {u: id} : {...pMember(pick, id, true), d: 1, ...(b.op === "queue" && i.guild_id && i.channel_id ? {dc: [i.channel_id, i.guild_id]} : {})}, b);
  const a = await partyEdit(env, w, (L, now) => {
    const own = b.op === "make" && L.find(p => p.mem[0].u === id && !pQ(p) && !p.on); same = !!own; if (!own) return doIt(L, now);   // you lead one that isn't playing yet: it changes, and so do its messages
    return pTurn(L, now, id, own, b); });
  if (a.no) return only(a.no, page); if (b.op === "make") await partyMade(env, id);
  ctx.waitUntil((async () => {
    if (room && !same) await lfPost(env, w, a.p.id, room); else if ((b.op === "queue" || b.op === "make") && a.p.what && !ad && !same){ const m = await dcApi(env, `/webhooks/${i.application_id}/${i.token}/messages/@original`); if (m && a.p) await partyPosts(env, w, {[a.p.id]: [[m.channel_id, m.id]]}); }   // so it follows what happens on the site
    await partyTell(env, w, a, id, i.channel_id); })().catch(e => console.log("party", e.message)));
  if (room && !same) return only(`Your party is made. You find it in <#${room.lfp}>, with its own chat.`);
  if (same || ad) return only(same ? "Your party is changed, and so are its messages." : "Your party is made. The message of your last party here shows it now.", [...(ad && i.guild_id ? [dcLink("Go to the message", `https://discord.com/channels/${i.guild_id}/${ad.join("/")}`)] : []), ...page]);
  if (b.op === "leave") return only("You left the party.");
  if (b.op === "decline") return say({type: 7, data: {content: "You said no to this invite.", embeds: [], components: []}});
  const card = p => p.lfp && i.message && i.message.id === p.lfp.m ? lfCard(p, w) : dcCard(p, w);
  if (b.op === "accept") return say({type: 7, data: {content: "", ...dcCard(a.p, w)}});
  if (!a.p.what) return waiting(a.p, w);
  if (b.op === "join") return a.ev === "ask" ? only("The leader gets your request. You get a message when they say yes.") : click[3] ? only(`You are in: ${a.p.mem.map(m => m.n).join(", ")}.`, page) : say({type: 7, data: card(a.p)});
  return say({type: 4, data: dcCard(a.p, w)});
}

/* ---------- the ad spots beside the page (src/spots.js) ----------
   A request is a row in spots, its picture in spotpics (JPEG, base64), and a suggestion with topic "ads" and the same id, so the conversation with the sender
   is the inbox that suggestions have. state: new -> yes (approved, not paid yet) or no; yes -> on (from at until til) -> stop. Paying happens outside the site. */
const SPOT_PRICE = {1: 25, 4: 30, 8: 60}, SPOT_OFFER = {4: 30, 8: 60}, SPOT_MAX = 3, SPOT_OPEN = 3, spotSide = s => s === "left" || s === "right";   // dollars per number of weeks (1 is no longer offered, its price stays for older requests); ads that share a spot; open requests per account
// price: for pages from before 1 January, offer: what can be asked for now
async function spots(origin, env, out){
  if (!okOrigin(origin)) return out({ok: false, error: "not allowed"}, 403);
  const L = (await env.DB.prepare("SELECT id, name, link, side, til FROM spots WHERE state = 'on' AND til > ? ORDER BY at").bind(Date.now()).all()).results;
  return out({ok: true, ads: L, price: {1: 25, 4: 80}, offer: SPOT_OFFER, off: (await offKeys(env)).filter(k => k.startsWith("spot-"))});
}
// only of an ad that is online: what nobody looked at yet can't be seen from outside
async function spotPic(url, env){
  const r = await env.DB.prepare("SELECT p.pic FROM spots s JOIN spotpics p ON p.id = s.id WHERE s.id = ? AND s.state = 'on' AND s.til > ?").bind(url.pathname.slice(6), Date.now()).first();
  return r ? new Response(Uint8Array.from(atob(r.pic), c => c.charCodeAt(0)), {headers: {"Content-Type": "image/jpeg", "Cache-Control": "public, max-age=604800", "X-Content-Type-Options": "nosniff"}}) : new Response("", {status: 404});
}
async function spotAsk(req, env, user, origin, out){
  if (req.method === "GET") return out({ok: true, ads: (await env.DB.prepare("SELECT name, weeks, state, til FROM spots WHERE user = ? ORDER BY t DESC LIMIT 20").bind(user.id).all()).results});
  if (req.method !== "POST") return out({ok: false, error: "not found"}, 404);
  const t = await req.text(); if (t.length > 900000) return out({ok: false, error: "too big"}, 413);
  let b; try { b = JSON.parse(t); } catch (e) {} if (!b || typeof b !== "object") return out({ok: false, error: "bad json"}, 400);
  const name = plain(b.name, 60).replace(/\n/g, " "), pic = (/^data:image\/jpeg;base64,(\/9j\/[A-Za-z0-9+\/]+=*)$/.exec(b.pic) || [])[1], now = Date.now(), id = rand(16);
  let link; try { link = new URL(String(b.link)); } catch (e) {} if (!link || link.protocol !== "https:" || link.username || link.password || link.href.length > 300) return out({ok: false, error: "bad link"}, 400);
  if (!name || !pic || !Object.hasOwn(SPOT_PRICE, b.weeks)) return out({ok: false, error: "bad request"}, 400);
  await env.DB.prepare("DELETE FROM spotpics WHERE id IN (SELECT id FROM spots WHERE state = 'on' AND til < ?)").bind(now).run();   // ended: the picture goes
  const [r] = await env.DB.batch([env.DB.prepare("INSERT INTO spots (id, user, name, link, weeks, state, t) SELECT ?1, ?2, ?3, ?4, ?5, 'new', ?6 WHERE (SELECT COUNT(*) FROM spots WHERE user = ?2 AND state IN ('new', 'yes')) < ?7").bind(id, user.id, name, link.href, +b.weeks, now, SPOT_OPEN),
    env.DB.prepare("INSERT INTO spotpics (id, pic) SELECT ?1, ?2 WHERE EXISTS (SELECT 1 FROM spots WHERE id = ?1)").bind(id, pic),
    env.DB.prepare("INSERT INTO suggestions (id, user, uname, msg, topic, site, status, t) SELECT ?1, ?2, ?3, ?4, 'ads', ?5, 'new', ?6 WHERE EXISTS (SELECT 1 FROM spots WHERE id = ?1)").bind(id, user.id, user.name, `Ad request: ${name}, ${b.weeks} week${b.weeks > 1 ? "s" : ""}, ${link.href}`, /damagecheck\.it$/.test(origin) ? "live" : "test", now)]);
  if (r.meta.changes) await tg(env, `📢 Ad request\n\nFrom: ${user.name} (Discord ${user.id})\nAd: ${tgText(name, 60)}, ${b.weeks} week${b.weeks > 1 ? "s" : ""}\n${tgText(link.href, 300)}\n\nAnswer: https://damagecheck.it/admin.html#ads`, "ad");
  return r.meta.changes ? out({ok: true}) : out({ok: false, error: "too many"}, 429);
}
// the admin page: approve or decline (with a message), put an approved one online on a side, take one off
async function spotEdit(b, env, out, log){
  const db = env.DB, id = String(b.id || ""), now = Date.now(), text = plain(b.reply, 2000), S = await db.prepare("SELECT * FROM spots WHERE id = ?").bind(id).first(); if (!S) return out({ok: false, error: "no such ad"}, 404);
  const letter = m => db.prepare("INSERT INTO letters (sugg, admin, msg, t) SELECT id, 1, ?, ? FROM suggestions WHERE id = ? AND user IS NOT NULL").bind(m, now, id), noPic = db.prepare("DELETE FROM spotpics WHERE id = ?").bind(id);
  const judge = s => db.prepare("UPDATE suggestions SET status = ?, decided = ? WHERE id = ?").bind(s, now, id);
  if (b.op === "yes" && S.state === "new") await db.batch([db.prepare("UPDATE spots SET state = 'yes' WHERE id = ?").bind(id), judge("accepted"), ...(text ? [letter(text)] : [])]);
  else if (b.op === "no" && (S.state === "new" || S.state === "yes")) await db.batch([db.prepare("UPDATE spots SET state = 'no' WHERE id = ?").bind(id), noPic, judge("declined"), ...(text ? [letter(text)] : [])]);
  else if (b.op === "on" && S.state === "yes" && spotSide(b.side)){ const til = now + S.weeks * 7 * 864e5;
    const r = await db.prepare("UPDATE spots SET state = 'on', side = ?1, at = ?2, til = ?3 WHERE id = ?4 AND state = 'yes' AND (SELECT COUNT(*) FROM spots WHERE state = 'on' AND side = ?1 AND til > ?2) < ?5").bind(b.side, now, til, id, SPOT_MAX).run();
    if (!r.meta.changes) return out({ok: false, error: `there are already ${SPOT_MAX} ads on the ${b.side}`}, 409);
    await letter(`Your ad "${S.name}" is online, until ${new Date(til).toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric"})}. Thank you!`).run(); }
  else if (b.op === "stop" && S.state === "on") await db.batch([db.prepare("UPDATE spots SET state = 'stop', til = MIN(til, ?) WHERE id = ?").bind(now, id), noPic]);
  else return out({ok: false, error: "not possible now, reload the page"}, 409);
  await log("ad", id, `${b.op} ${S.name}${b.op === "on" ? " " + b.side : ""}`); return out({ok: true});
}

/* ---------- Maple Leaf (maple-leaf/, logo maple-leaf.it): the social page. Posts, buddies, leaves (its like) and comments ----------
   Everything through POST /social {op, …} with a login; pictures through GET /social/pic/<post id>. Nobody has a profile until they made one there themselves (op "save"),
   and only with a character that a stat window scan claimed. A person is a random id (pid) with a character name: Discord ids and names never go to a page.
   Posts by themselves: mlEvent(env, user id, world, name, kind, data) makes one when that person switched this kind on (mlusers.auto) and does nothing otherwise. Who calls it:
   mlSeen (a new level, gear score or guild: from a scan, ClassicRank, 86Hub or Maple Classic Tracker), mlGrind (a long session on Maple Classic Tracker), medals, op "quests" (Quester) and the party finder.
   mlTick looks for news, along with /online (every open page asks that each minute): at most once a minute for everybody together.
   A character of somebody who isn't here can be followed too (Niels, 29 Dec): "Add friend" makes a row in mlusers with the id c:<world>/<name>, so posts, leaves and blocking work as for everybody. Only what is
   public about it: levels, guild and gear score, from ClassicRank, 86Hub and scans of its owner, never Maple Classic Tracker, medals or quests. Only who follows it gets its posts, nobody can comment on them, and it is gone
   when the last one stops following. Its owner turns it off with the part "posts" of /hide or by leaving; making a profile takes the posts and followers over (mlStart). ML_ANY says which characters may.
   Maple Classic Tracker: only asked for people who are logged in here, and never the map: its maker lets us keep no history of where somebody was. The map on a post is what the player filled in. mlstate holds the running session only while it runs. ClassicRank asks for a visible link on the page. */
const ML_AUTO = ["level", "grind", "guild", "gear", "medal", "quest", "party"], ML_OWN = ["text", "drop", "scroll", "grind"], ML_PIC = 420000, ML_GAP = 20 * 60e3, ML_QUESTS = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500];
const ML_TABLES = ["CREATE TABLE IF NOT EXISTS mlusers (user TEXT PRIMARY KEY, pid TEXT UNIQUE, world TEXT, name TEXT, bio TEXT, auto TEXT, see TEXT, t INTEGER, seen INTEGER, mct INTEGER DEFAULT 0, quests INTEGER, grind TEXT)",
  "CREATE TABLE IF NOT EXISTS mlposts (id TEXT PRIMARY KEY, user TEXT, world TEXT, name TEXT, kind TEXT, text TEXT, data TEXT, see TEXT, auto INTEGER, pic INTEGER, t INTEGER)",
  "CREATE INDEX IF NOT EXISTS mlposts_t ON mlposts(t)", "CREATE INDEX IF NOT EXISTS mlposts_user ON mlposts(user, t)",
  "CREATE TABLE IF NOT EXISTS mlpics (id TEXT PRIMARY KEY, pic TEXT)",
  "CREATE TABLE IF NOT EXISTS mlbuds (a TEXT, b TEXT, ok INTEGER, t INTEGER, PRIMARY KEY (a, b))", "CREATE INDEX IF NOT EXISTS mlbuds_b ON mlbuds(b)",   // a asked b; ok 1 = buddies, 0 = no answer yet, -1 = said no
  "CREATE TABLE IF NOT EXISTS mlleafs (post TEXT, user TEXT, t INTEGER, PRIMARY KEY (post, user))",
  "CREATE TABLE IF NOT EXISTS mlnotes (id TEXT PRIMARY KEY, post TEXT, user TEXT, text TEXT, t INTEGER)", "CREATE INDEX IF NOT EXISTS mlnotes_post ON mlnotes(post, t)", "CREATE INDEX IF NOT EXISTS mlnotes_user ON mlnotes(user, t)",
  "CREATE TABLE IF NOT EXISTS mlblocks (a TEXT, b TEXT, PRIMARY KEY (a, b))", "CREATE INDEX IF NOT EXISTS mlblocks_b ON mlblocks(b)",
  "CREATE TABLE IF NOT EXISTS mlstate (world TEXT, name TEXT, user TEXT, data TEXT, cr INTEGER DEFAULT 0, PRIMARY KEY (world, name))", "CREATE INDEX IF NOT EXISTS mlstate_user ON mlstate(user)"];
// everything of one account, also used when the account is deleted (forget)
const mlForget = who => ["mlpics WHERE id IN (SELECT id FROM mlposts WHERE user IN (@))", "mlleafs WHERE user IN (@) OR post IN (SELECT id FROM mlposts WHERE user IN (@))", "mlnotes WHERE user IN (@) OR post IN (SELECT id FROM mlposts WHERE user IN (@))",
  "mlposts WHERE user IN (@)", "mlbuds WHERE a IN (@) OR b IN (@)", "mlblocks WHERE a IN (@) OR b IN (@)", "mlstate WHERE user IN (@)", "mlusers WHERE user IN (@)"].map(s => "DELETE FROM " + s.replaceAll("@", who)), ML_FORGET = mlForget("?1");
const mlWipe = (env, ids) => env.DB.batch(mlForget("SELECT value FROM json_each(?1)").map(s => env.DB.prepare(s).bind(JSON.stringify(ids))));
// characters (chars c) of who isn't here, that others may follow; and the id of one
const ML_ANY = "c.level > 0 AND c.fault IS NULL AND INSTR(COALESCE(c.hide, ''), ',posts,') = 0 AND NOT EXISTS (SELECT 1 FROM mlusers WHERE user = c.user) AND NOT EXISTS (SELECT 1 FROM bans WHERE id = c.user)", mlAny = (world, name) => `c:${world}/${String(name).toLowerCase()}`;
const mlAuto = a => { a = a && typeof a === "object" ? a : {}; return {...Object.fromEntries(ML_AUTO.map(k => [k, a[k] !== false])), news: a.news !== false, hours: [1, 2, 3, 4, 6].includes(a.hours) ? a.hours : 2, off: (Array.isArray(a.off) ? a.off : []).filter(x => /^(windia|zenith)\/[a-z0-9]{3,12}$/.test(x)).slice(0, CHAR_OWN)}; };
// the characters somebody may use: claimed by a stat window scan, so nobody can take somebody else's name by typing it in
const mlChars = async (env, id) => (await env.DB.prepare("SELECT world, shown AS name, level, job FROM chars WHERE user = ? AND level > 0 AND fault IS NULL AND lvby IN ('scan', 'admin') ORDER BY t DESC").bind(id).all()).results;
// what ?1 may see of posts p: own ones, those for everyone, those of buddies. Never of someone who blocked them or whom they blocked, and nothing of banned accounts
const ML_BUDS = "SELECT b FROM mlbuds WHERE a = ?1 AND ok = 1 UNION SELECT a FROM mlbuds WHERE b = ?1 AND ok = 1", ML_OUT = "SELECT b FROM mlblocks WHERE a = ?1 UNION SELECT a FROM mlblocks WHERE b = ?1 UNION SELECT id FROM bans";
const ML_SEES = `(p.user = ?1 OR (p.see = 'all' OR p.user IN (${ML_BUDS})) AND p.user NOT IN (${ML_OUT}))`;

// one sentence without the name, for the tile and the notifications; the page writes its own
function mlLine(p){
  const d = p.data, many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  return p.kind === "level" ? `reached level ${d.lv}` : p.kind === "grind" ? `trained for ${d.min >= 60 ? many(Math.round(d.min / 30) / 2, "hour") : many(d.min, "minute")}` : p.kind === "guild" ? `joined ${d.guild}` : p.kind === "gear" ? `has a new best gear score, ${d.score.toLocaleString("en-US")}`
    : p.kind === "medal" ? `earned ${many(d.got.length, "medal")}` : p.kind === "quest" ? `finished ${d.n} quests` : p.kind === "party" ? `found a party for ${d.what}` : p.kind === "drop" ? `got a drop: ${d.item}` : p.kind === "scroll" ? `scrolled ${d.item}` : p.kind === "news" ? `has the news of ${new Date(d.day).toLocaleDateString("en-GB", {day: "numeric", month: "long", timeZone: "UTC"})}` : p.text ? `posted: ${p.text.replace(/\s+/g, " ").slice(0, 80)}` : "posted a picture";
}
async function mlEvent(env, user, world, name, kind, data){
  const u = await env.DB.prepare("SELECT auto, see FROM mlusers WHERE user = ?").bind(user).first(); if (!u || (await offKeys(env)).includes("social")) return false;
  const a = mlAuto(JSON.parse(u.auto)), now = Date.now(); if (!a[kind] || a.off.includes(world + "/" + name.toLowerCase()) || kind === "grind" && data.min < a.hours * 60) return false;
  if (user.startsWith("c:")){ const c = await env.DB.prepare("SELECT hide FROM chars WHERE world = ? AND name = ?").bind(world, name.toLowerCase()).first(); if (!c || charHides(c, "posts") || kind === "gear" && charHides(c, "score") || kind === "level" && charHides(c, "levels") && !charHides(c, "auto")) return false; }   // auto: nobody hid anything, and the level is on its page
  // a few levels in one evening stay one post
  if (kind === "level"){ const p = await env.DB.prepare("SELECT id, data FROM mlposts WHERE user = ? AND t > ? AND kind = 'level' AND auto = 1 AND world = ? AND name = ? ORDER BY t DESC LIMIT 1").bind(user, now - 3 * 36e5, world, name).first();
    if (p){ await env.DB.prepare("UPDATE mlposts SET data = ?, t = ? WHERE id = ?").bind(JSON.stringify({...JSON.parse(p.data), lv: data.lv}), now, p.id).run(); return true; } }
  if (kind === "party" && await env.DB.prepare("SELECT 1 FROM mlposts WHERE user = ? AND t > ? AND kind = 'party'").bind(user, now - 3 * 36e5).first()) return false;   // one party an evening is news enough
  await env.DB.prepare("INSERT INTO mlposts (id, user, world, name, kind, text, data, see, auto, t) VALUES (?, ?, ?, ?, ?, '', ?, ?, 1, ?)").bind(rand(12), user, world, name, kind, JSON.stringify(data), u.see, now).run(); return true;
}
/* what is known now about a character (level, score, guild {name, mark}), from src: scan, cr or mct. The first time a source is asked only sets the starting point: that is no news.
   Only the call that changes the row makes the post, so two at once never make two */
async function mlSeen(env, user, world, name, now, src){
  const key = name.toLowerCase(), r = await env.DB.prepare("SELECT s.data, s.user FROM mlstate s JOIN mlusers u ON u.user = s.user WHERE s.world = ? AND s.name = ? AND s.user IN (?, ?)").bind(world, key, user, mlAny(world, key)).first(); if (!r) return; user = r.user;
  const d = JSON.parse(r.data), n = {...d, src: {...d.src, [src]: 1}}, first = !(d.src || {})[src], L = [];
  if (now.level > 0){ if (now.level > (d.level || 0)){ if (!first && d.level && now.level - d.level <= 10) L.push(["level", {lv: now.level, from: d.level}]); n.level = now.level; } else if (src === "scan") n.level = now.level; }   // a scan is always right, also when it's lower (a misread before)
  if (now.score > 0 && now.score > (d.score || 0)){ if (d.score && now.score >= d.score * 1.02) L.push(["gear", {score: now.score, from: d.score}]); n.score = now.score; }
  if (now.guild !== undefined){ const g = now.guild && now.guild.name; if (g && g.toLowerCase() !== String(d.guild || "").toLowerCase()){ if (d.guild !== undefined) L.push(["guild", {guild: g, mark: now.guild.mark || null}]); n.guild = g; } else if (d.guild === undefined) n.guild = g || ""; }   // left a guild: no news
  const data = JSON.stringify(n); if (data === r.data) return;
  if (!(await env.DB.prepare("UPDATE mlstate SET data = ? WHERE world = ? AND name = ? AND user = ? AND data = ?").bind(data, world, key, user, r.data).run()).meta.changes) return;
  for (const [k, v] of L) await mlEvent(env, user, world, name, k, v);
}
// a training session out of the answers of Maple Classic Tracker: {t0, lv0, name, t, lv, exp, need, sum}. o = null: not playing now
function mlStep(g, o, now){
  const stop = g && (!o || o.name !== g.name || o.at - g.t > ML_GAP) && (o || now - g.t > ML_GAP) ? g : null; if (stop) g = null; if (!o) return {g, stop};
  const need = o.pct >= 1 ? o.exp / o.pct * 100 : g && g.lv === o.lv ? g.need : 0;
  if (!g) return {stop, g: {t0: o.at, lv0: o.lv, name: o.name, t: o.at, lv: o.lv, exp: o.exp, need, sum: 0}};
  if (o.at <= g.t || o.lv < g.lv) return {stop, g};
  const plus = o.lv === g.lv ? o.exp - g.exp : Math.max(0, (g.need || 0) - g.exp) + o.exp;   // a new level: the rest of the old one and what is on the bar now
  return {stop, g: {...g, t: o.at, lv: o.lv, exp: o.exp, need, sum: g.sum + Math.max(0, Math.round(plus))}};
}
async function mlGrind(env, u, now){
  const r = await fetch("https://mapleclassictracker.app/api/partner/current-map", {method: "POST", headers: {"X-Partner-Key": env.MCT_KEY, "Content-Type": "application/json", "User-Agent": "damagecheck.it/1.0"}, body: JSON.stringify({discord_id: String(u.user)})});
  if (r.status === 429) mctWait = now + (+r.headers.get("Retry-After") || 60) * 1000; if (!r.ok) return;
  const d = await r.json(), o = d.playing && charName(String(d.character)) && d.level > 0 ? {name: String(d.character), lv: +d.level, exp: +d.exp || 0, pct: +d.exp_percent || 0, at: Date.parse(d.at) || now} : null;
  const S = (await env.DB.prepare("SELECT world, name, data FROM mlstate WHERE user = ?").bind(u.user).all()).results, of = n => { const L = S.filter(s => s.name === n.toLowerCase()); return L.length === 1 ? L[0] : null; };   // the same name in both worlds: no telling which
  const {g, stop} = mlStep(u.grind ? JSON.parse(u.grind) : null, o && of(o.name) ? o : null, now);
  if (!(await env.DB.prepare("UPDATE mlusers SET grind = ?1 WHERE user = ?2 AND grind IS ?3").bind(g && JSON.stringify(g), u.user, u.grind).run()).meta.changes) return;
  if (o && of(o.name)) await mlSeen(env, u.user, of(o.name).world, o.name, {level: o.lv}, "mct");
  if (stop && stop.sum > 0 && of(stop.name)) await mlEvent(env, u.user, of(stop.name).world, stop.name, "grind", {min: Math.round((stop.t - stop.t0) / 6e4), exp: stop.sum, from: stop.lv0, lv: stop.lv});
}
/* the daily news: scripts/build_news.py puts every finished day in maple-leaf/news.json, here each new day becomes one post of the site itself (account "news"; blocking it hides the news).
   One post every 24 hours, for everybody at the same moment (Niels, 2 Jan): the news of a day comes at ML_NEWSAT, 7:10 UTC the day after. A day that was posted once never comes back, also not after an admin removed it */
const ML_PAPER = "https://nilse1337.github.io/Damagecheck-test/maple-leaf/news.json", ML_NEWSAT = (24 + 7) * 36e5 + 10 * 6e4, newsDue = now => new Date(now - ML_NEWSAT).toISOString().slice(0, 10);
async function mlNews(env, now){
  const db = env.DB, o = await db.prepare("SELECT data, t FROM hub86 WHERE k = 'mlnews'").first(), last = o && o.data || ""; if (last >= newsDue(now) || o && now - o.t < 5 * 6e4) return;
  await db.prepare("INSERT INTO hub86 (k, data, t) VALUES ('mlnews', '', ?1) ON CONFLICT(k) DO UPDATE SET t = ?1").bind(now).run();
  const r = await fetch(ML_PAPER, {headers: {"User-Agent": "damagecheck.it/1.0"}}); if (!r.ok) return; const L = Object.entries(await r.json()).filter(([d]) => /^\d{4}-\d\d-\d\d$/.test(d) && d > last && d <= newsDue(now)).sort().slice(-8); if (!L.length) return;
  await db.batch([db.prepare("INSERT OR IGNORE INTO mlusers (user, pid, world, name, bio, auto, see, t, seen) VALUES ('news', 'news', '', 'Maple Leaf', 'The news of Classic World, every day.', '{}', 'all', ?1, ?1)").bind(now),
    ...L.map(([d, x]) => db.prepare("INSERT OR IGNORE INTO mlposts (id, user, world, name, kind, text, data, see, auto, t) VALUES (?, 'news', '', 'Maple Leaf', 'news', '', ?, 'all', 1, ?)").bind("news" + d, JSON.stringify({day: d, ...x}), Math.min(now, Date.parse(d) + ML_NEWSAT))),
    db.prepare("UPDATE hub86 SET data = ? WHERE k = 'mlnews'").bind(L[L.length - 1][0])]);
}
// on RUN_CRON, also when nobody has a page open. GitHub starts its own schedule up to 9 hours late, so from 1:00 UTC on this starts the Action that makes yesterday's news, again every hour until it is there
async function newsRun(env){
  const db = env.DB, now = Date.now(), day = new Date(now - 864e5).toISOString().slice(0, 10); if ((await offKeys(env)).includes("mlnews")) return; await mlNews(env, now);
  if (!env.STATREC_TOKEN || new Date(now).getUTCHours() < 1 || !(await db.prepare("INSERT INTO hub86 (k, data, t) VALUES ('newsrun', NULL, ?1) ON CONFLICT(k) DO UPDATE SET t = ?1 WHERE t < ?1 - 3540000").bind(now).run()).meta.changes) return;
  const p = await fetch(ML_PAPER, {headers: {"User-Agent": "damagecheck.it/1.0"}}); if (p.ok && (await p.json())[day]) return;
  const r = await fetch(`https://api.github.com/repos/${STATREC_REPO}/actions/workflows/news.yml/dispatches`, {method: "POST", headers: {"Authorization": `Bearer ${env.STATREC_TOKEN}`, "User-Agent": "damagecheck-admin", "X-GitHub-Api-Version": "2022-11-28", "Accept": "application/vnd.github+json", "Content-Type": "application/json"}, body: JSON.stringify({ref: "main"})});
  if (r.status !== 204) throw new Error("GitHub " + r.status);
}
let mlAt = 0;
async function mlTick(env){
  const now = Date.now(), db = env.DB; if (now - mlAt < 6e4) return; mlAt = now;
  if (!(await db.prepare("INSERT INTO hub86 (k, data, t) VALUES ('mltick', NULL, ?1) ON CONFLICT(k) DO UPDATE SET t = ?1 WHERE t < ?1 - 55000").bind(now).run()).meta.changes) return;
  const off = await offKeys(env); if (!off.includes("mlnews")) await mlNews(env, now).catch(e => console.log("news", e.message)); if (off.includes("social")) return;
  // training sessions: everybody about once per 5 minutes, only while logged in here
  if (env.MCT_KEY && now >= mctWait && !off.includes("mctexp")){
    const L = (await db.prepare("SELECT user, grind FROM mlusers u WHERE mct < ?1 AND (json_extract(auto, '$.grind') OR json_extract(auto, '$.level')) AND EXISTS (SELECT 1 FROM sessions s WHERE s.user = u.user AND s.expires > ?2) ORDER BY mct LIMIT 20").bind(now - 29e4, now).all()).results;
    if (L.length){ await db.prepare("UPDATE mlusers SET mct = ? WHERE user IN (SELECT value FROM json_each(?))").bind(now, JSON.stringify(L.map(u => u.user))).run(); await Promise.all(L.map(u => mlGrind(env, u, now).catch(e => console.log("grind", e.message)))); } }
  // levels and guilds: every character about once per 3 hours, one world at a time, 60 names in one call
  if (!env.CLASSICRANK_KEY) return;
  const old = (await db.prepare("SELECT world FROM mlstate WHERE cr < ? ORDER BY cr LIMIT 1").bind(now - 3 * 36e5).first()); if (!old || !await crRoom(env, 1)) return;
  const C = (await db.prepare("SELECT s.world, s.name, s.user, c.job FROM mlstate s JOIN chars c ON c.world = s.world AND c.name = s.name AND (c.user = s.user OR s.user LIKE 'c:%') WHERE s.world = ? AND s.cr < ? ORDER BY s.cr LIMIT 60").bind(old.world, now - 3 * 36e5).all()).results;
  const gone = (await db.prepare(`SELECT user FROM mlusers u WHERE user LIKE 'c:%' AND (NOT EXISTS (SELECT 1 FROM mlbuds WHERE b = u.user) OR NOT EXISTS (SELECT 1 FROM chars c WHERE c.world = u.world AND c.name = LOWER(u.name) AND ${ML_ANY}))`).all()).results.map(r => r.user); if (gone.length) await mlWipe(env, gone);   // nobody follows it any more, or it may not be followed
  await db.batch([db.prepare("DELETE FROM mlstate WHERE user NOT LIKE 'c:%' AND NOT EXISTS (SELECT 1 FROM chars c WHERE c.world = mlstate.world AND c.name = mlstate.name AND c.user = mlstate.user)"),   // released, or somebody else's now
    db.prepare("UPDATE mlstate SET cr = ? WHERE world = ? AND name IN (SELECT value FROM json_each(?))").bind(now, old.world, JSON.stringify(C.map(c => c.name)))]); if (!C.length) return;
  const t = await crGet(env, `/characters?names=${C.map(c => c.name).join(",")}&world=${old.world}&fields=name,level,family,guild&limit=60`), R = new Map((t ? JSON.parse(t).data : []).map(d => [String(d.name).toLowerCase(), d])), hub = new Map();
  // 86Hub knows its own guilds best (same order as the guild tiles), ClassicRank the rest
  if (env.HUB86_KEY){ const left = {n: 8}, list = "/guilds?size=200", all = (await hubGet(env, [list], left))[list], G = (all && all.items || []).filter(g => String(g.world).toLowerCase() === old.world), mem = g => `/guilds/${g.id}/members?size=200`, M = await hubGet(env, G.map(mem), left);
    G.forEach(g => ((M[mem(g)] || {}).items || []).forEach(m => hub.set(String(m.name).toLowerCase(), g)));
    const P = await hubGet(env, [...new Set(C.map(c => hub.get(c.name)).filter(Boolean))].map(g => `/guilds/${g.id}`), left); hub.forEach((g, n) => hub.set(n, {name: g.name, mark: g.mark || hubMark(P[`/guilds/${g.id}`])})); }
  for (const c of C){ const d = R.get(c.name), h = hub.get(c.name); if (!d && !h) continue; if (d && FAM[d.family] && c.job !== "beginner" && !FAM[d.family].test(c.job)) continue;   // another class: somebody else by that name
    const shown = (await db.prepare("SELECT shown FROM chars WHERE world = ? AND name = ?").bind(c.world, c.name).first() || {}).shown || c.name;
    await mlSeen(env, c.user, c.world, shown, {level: d && d.level, guild: h || (d ? d.guild && d.guild.name ? {name: d.guild.name, mark: d.guild.emblem ? crMark(d.guild) : null} : null : undefined)}, "cr"); }
}

// what somebody types into a post, by kind: only known fields, within limits. null = something needed is missing
function mlData(kind, b){
  b = b && typeof b === "object" ? b : {}; const s = (v, n) => plain(v, n).replace(/\s+/g, " "), n = (v, max) => { const x = Math.round(cNum(v, max)); return x > 0 ? x : undefined; }, id = (v, re = /^\d{7}$/) => re.test(v) ? String(v) : undefined;
  const drops = (Array.isArray(b.drops) ? b.drops : []).filter(x => x && s(x.item, 60)).slice(0, 12).map(x => ({item: s(x.item, 60), id: id(x.id), n: n(x.n, 99999)}));
  const d = kind === "drop" ? {item: s(b.item, 60), id: id(b.id), from: s(b.from, 60) || undefined, mob: id(b.mob, /^\d{1,7}$/)} : kind === "scroll" ? {item: s(b.item, 60), id: id(b.id), scroll: s(b.scroll, 60) || undefined, ok: n(b.ok, 15), of: n(b.of, 15), stats: s(b.stats, 80) || undefined}
    : kind === "grind" ? {min: n(b.min, 1440), exp: n(b.exp, 1e10), mesos: n(b.mesos, 1e10), map: s(b.map, 60) || undefined, mid: id(b.mid, /^\d{9}$/), drops: drops.length ? drops : undefined} : {};
  return kind === "drop" && !d.item || kind === "scroll" && (!d.item || d.ok > d.of) || kind === "grind" && !d.min ? null : d;
}
// who is in a guild ("world/name"), from ClassicRank, kept for an hour. [] = no such guild, false = no answer now
async function mlGuild(env, worlds, name){
  const L = []; for (const w of worlds){ const k = `crg:${w}/${name.toLowerCase()}`, old = await env.DB.prepare("SELECT data FROM hub86 WHERE k = ? AND t > ?").bind(k, Date.now() - 36e5).first(); let R = old && JSON.parse(old.data);
    if (!R){ if (!env.CLASSICRANK_KEY || !await crRoom(env, 1)) return false; try { const t = await crGet(env, `/guilds/${w}/${encodeURIComponent(name)}`); R = t ? (JSON.parse(t).data.roster || []).filter(m => !m.probably_left).map(m => `${w}/${String(m.name).toLowerCase()}`) : []; } catch (e) { console.log("guild", e.message); return false; }
      await env.DB.prepare("INSERT OR REPLACE INTO hub86 (k, data, t) VALUES (?, ?, ?)").bind(k, JSON.stringify(R), Date.now()).run(); }
    L.push(...R); }
  return L;
}
// an admin may look at the page as the daily news sees it ({as: "news"}, the switch in the rail): only these calls, so nothing is posted or changed in its name (opening Activity does mark it as read)
const ML_LOOK = ["me", "feed", "notes", "who", "find", "buds", "news"];
async function social(req, env, user, origin, out){
  const raw = await req.text(); let b; try { b = raw.length > ML_PIC + 12000 ? null : JSON.parse(raw); } catch (e) {} if (!b || typeof b !== "object") return out({ok: false, error: raw.length > ML_PIC ? "too big" : "bad json"}, 400);
  const db = env.DB, as = b.as !== undefined, me = as ? "news" : user.id, now = Date.now(), op = String(b.op), q = (s, ...v) => db.prepare(s).bind(...v), rows = async (s, ...v) => (await q(s, ...v).all()).results, bad = (error, st = 400) => out({ok: false, error}, st), J = JSON.stringify;
  if (as && (b.as !== "news" || !await isAdmin(env, user.id))) return bad("not allowed", 403); if (as && !ML_LOOK.includes(op)) return bad("only looking", 403);
  let u = await q("SELECT * FROM mlusers WHERE user = ?", me).first();
  // who was asked is followed until the answer: what everyone may see
  const FOLLOW = ML_BUDS + " UNION SELECT b FROM mlbuds WHERE a = ?1 AND ok = 0";
  if (op === "me"){
    let C = await mlChars(env, me); if (!C.length && !as) try { await fillChars(env, me); C = await mlChars(env, me); } catch (e) { console.log("fill", e.message); }   // scanned before there were pages
    if (u && C.length && !C.some(c => c.world === u.world && c.name === u.name)){ await q("UPDATE mlusers SET world = ?, name = ? WHERE user = ?", C[0].world, C[0].name, me).run(); u = {...u, world: C[0].world, name: C[0].name}; }   // that character isn't theirs any more
    if (u) await mlStart(env, me, C);
    const n = u && await q(`SELECT (SELECT COUNT(*) FROM mlbuds WHERE b = ?1 AND ok = 0) AS asks, (SELECT COUNT(*) FROM (${ML_NEWS}) x WHERE x.t > ?2) AS news, (SELECT COUNT(*) FROM (${ML_BUDS})) AS buds`, me, u.seen || 0).first();
    return out({ok: true, chars: C, admin: await isAdmin(env, user.id), me: u && {pid: u.pid, world: u.world, name: u.name, bio: u.bio || "", see: u.see, auto: mlAuto(JSON.parse(u.auto)), ...n}});
  }
  if (op === "save"){   // make a profile, or change it
    const c = (await mlChars(env, me)).find(c => c.world === b.world && c.name === b.name); if (!c) return bad("scan this character first");
    await q("INSERT INTO mlusers (user, pid, world, name, bio, auto, see, t, seen) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8) ON CONFLICT(user) DO UPDATE SET world = ?3, name = ?4, bio = ?5, auto = ?6, see = ?7", me, rand(9), c.world, c.name, plain(b.bio, 160).replace(/\s+/g, " "), J(mlAuto(b.auto)), b.see === "bud" ? "bud" : "all", now).run();
    await mlStart(env, me, await mlChars(env, me)); return out({ok: true}); }
  // who isn't on Maple Leaf can ask somebody on Damage Check and answer a request on every site: saying yes or asking makes a small profile
  if (!u && op !== "told" && !(op === "bud" && (b.on === false || (u = await mlJoin(env, me))))) return bad("no profile", 403);
  if (op === "told"){ await q("UPDATE mlbuds SET told = 1 WHERE a = ? AND b = (SELECT user FROM mlusers WHERE pid = ?) AND ok = 1", me, String(b.pid)).run(); return out({ok: true}); }   // saw that this person said yes (buddybell.js)
  if (op === "leave"){ await db.batch([...ML_FORGET.map(s => q(s, me)), q("UPDATE chars SET hide = COALESCE(hide, ',') || 'posts,' WHERE user = ? AND INSTR(COALESCE(hide, ''), ',posts,') = 0", me)]);   // and nobody follows their characters after that
    return out({ok: true}); }
  // people as the page shows them: who = a list of accounts
  const people = async who => { const L = await rows(`SELECT u.user, u.pid, u.world, u.name, c.level, c.job, EXISTS (SELECT 1 FROM mlbuds WHERE a = ?1 AND b = u.user AND ok = 0) AS sent, EXISTS (SELECT 1 FROM mlbuds WHERE a = u.user AND b = ?1 AND ok = 0) AS asked, u.user IN (${ML_BUDS}) AS bud, json_extract(s.data, '$.level') AS lv
      FROM mlusers u LEFT JOIN chars c ON c.world = u.world AND c.name = LOWER(u.name) LEFT JOIN mlstate s ON s.world = u.world AND s.name = LOWER(u.name) AND s.user = u.user WHERE u.user IN (SELECT value FROM json_each(?2)) AND u.user NOT IN (${ML_OUT})`, me, J(who));
    return L.map(p => ({id: p.user, pid: p.pid, world: p.world, name: p.name, level: Math.max(p.level || 0, p.lv || 0) || null, job: p.job, any: p.user.startsWith("c:") || undefined, rel: p.user === me ? "me" : p.bud ? "bud" : p.sent ? p.user.startsWith("c:") ? "follow" : "sent" : p.asked ? "asked" : ""})); };
  const bare = L => L.map(({id, ...p}) => p), one = async pid => (await q("SELECT user FROM mlusers WHERE pid = ?", String(pid)).first() || {}).user;
  const post = async id => q(`SELECT p.* FROM mlposts p WHERE p.id = ?2 AND ${ML_SEES}`, me, String(id)).first();
  if (op === "feed"){
    const who = b.who === "bud" || b.who === "all" ? b.who : null, id = !who && b.who ? await one(b.who) : null, n = Math.min(20, cNum(b.n, 20) || 15); if (!who && !id && !b.id) return bad("not found", 404);
    const P = await rows(`SELECT p.*, u.pid, (SELECT COUNT(*) FROM mlleafs WHERE post = p.id) AS leafs, (SELECT COUNT(*) FROM mlnotes WHERE post = p.id) AS notes, EXISTS (SELECT 1 FROM mlleafs WHERE post = p.id AND user = ?1) AS mine FROM mlposts p JOIN mlusers u ON u.user = p.user
      WHERE p.t < ?2 AND ${ML_SEES} ${who === "all" ? "AND p.user NOT LIKE 'c:%'" : ""} ${who === "all" && !mlAuto(JSON.parse(u.auto)).news ? "AND p.user != 'news'" : ""} AND ${b.id ? "p.id = ?3" : id ? "p.user = ?3" : who === "bud" ? `p.user IN (${FOLLOW}) AND ?3 IS NULL` : "?3 IS NULL"} ORDER BY p.t DESC LIMIT ${n + 1}`, me, cNum(b.before, 1e14) || now + 1e6, b.id ? String(b.id) : id);
    // the last two comments stand under every post (a short list, with n, doesn't show them)
    const N = b.n || !P.length ? [] : await rows(`SELECT * FROM (SELECT n.id, n.post, n.text, n.t, n.user, u.pid, u.world, u.name, ROW_NUMBER() OVER (PARTITION BY n.post ORDER BY n.t DESC) AS k FROM mlnotes n JOIN mlusers u ON u.user = n.user WHERE n.post IN (SELECT value FROM json_each(?2)) AND n.user NOT IN (${ML_OUT})) WHERE k <= 2 ORDER BY t`, me, J(P.slice(0, n).filter(p => p.notes).map(p => p.id))), adm = N.length > 0 && await isAdmin(env, me);
    return out({ok: true, more: P.length > n, posts: P.slice(0, n).map(({user: by, ...p}) => { const x = {...p, data: JSON.parse(p.data), own: by === me, any: by.startsWith("c:") || undefined}; return {...x, line: mlLine(x), last: N.filter(c => c.post === p.id).map(({user: w, post, k, ...c}) => ({...c, can: w === me || by === me || adm}))}; })});
  }
  if (op === "post"){
    const kind = String(b.kind), C = (await mlChars(env, me)).find(c => c.world === b.world && c.name === b.name), data = ML_OWN.includes(kind) && mlData(kind, b.data), text = plain(b.text, 1000), pic = b.pic ? (/^data:image\/jpeg;base64,(\/9j\/[A-Za-z0-9+\/]+=*)$/.exec(b.pic) || [])[1] : null;
    if (!C) return bad("scan this character first"); if (!data || b.pic && !pic || pic && pic.length > ML_PIC || kind === "text" && !text && !pic) return bad("bad post");
    const id = rand(12), r = await q("INSERT INTO mlposts (id, user, world, name, kind, text, data, see, auto, pic, t) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, 0, ?9, ?10 WHERE (SELECT COUNT(*) FROM mlposts WHERE user = ?2 AND t > ?10 - 86400000 AND auto = 0) < 30", id, me, C.world, C.name, kind, text, J(data), b.see === "bud" ? "bud" : "all", pic ? 1 : null, now).run();
    if (!r.meta.changes) return bad("too many", 429); if (pic) await q("INSERT INTO mlpics (id, pic) VALUES (?, ?)", id, pic).run(); return out({ok: true, id}); }
  if (op === "edit"){   // the text and who sees it; on a training session also what the tracker can't know
    const p = await post(b.id); if (!p || p.user !== me) return bad("not found", 404); const text = plain(b.text, 1000), d = JSON.parse(p.data); if (p.kind === "text" && !text && !p.pic) return bad("bad post");
    if (p.kind === "grind" && b.data){ const x = mlData("grind", {...b.data, min: d.min}); Object.assign(d, {mesos: x.mesos, map: x.map, mid: x.mid, drops: x.drops}, p.auto ? {} : {exp: x.exp}); }
    await q("UPDATE mlposts SET text = ?, data = ?, see = ? WHERE id = ?", text, J(d), b.see === "bud" ? "bud" : "all", p.id).run(); return out({ok: true}); }
  if (op === "del"){ const adm = await isAdmin(env, me), p = await q("SELECT id, user FROM mlposts WHERE id = ?", String(b.id)).first(); if (!p || p.user !== me && !adm) return bad("not found", 404);
    await db.batch(["DELETE FROM mlpics WHERE id = ?", "DELETE FROM mlleafs WHERE post = ?", "DELETE FROM mlnotes WHERE post = ?", "DELETE FROM mlposts WHERE id = ?"].map(s => q(s, p.id))); if (p.user !== me) await q("INSERT INTO audit (t, admin, action, target, detail) VALUES (?, ?, 'social', ?, 'post removed')", now, me, p.user).run(); return out({ok: true}); }
  if (op === "leaf"){ const p = await post(b.id); if (!p) return bad("not found", 404); await (b.on ? q("INSERT OR IGNORE INTO mlleafs (post, user, t) VALUES (?, ?, ?)", p.id, me, now) : q("DELETE FROM mlleafs WHERE post = ? AND user = ?", p.id, me)).run();
    return out({ok: true, n: (await q("SELECT COUNT(*) AS n FROM mlleafs WHERE post = ?", p.id).first()).n}); }
  if (op === "notes" || op === "note"){ const p = await post(b.id), text = plain(b.text, 500); if (!p) return bad("not found", 404);
    if (op === "note"){ if (!text) return bad("no text"); if (p.user.startsWith("c:")) return bad("not found", 404); if (!(await q("INSERT INTO mlnotes (id, post, user, text, t) SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM mlnotes WHERE user = ?3 AND t > ?5 - 3600000) < 60", rand(9), p.id, me, text, now).run()).meta.changes) return bad("too many", 429); }
    const adm = await isAdmin(env, me);
    return out({ok: true, notes: (await rows(`SELECT n.id, n.text, n.t, n.user, u.pid, u.world, u.name FROM mlnotes n JOIN mlusers u ON u.user = n.user WHERE n.post = ?2 AND n.user NOT IN (${ML_OUT}) ORDER BY n.t LIMIT 200`, me, p.id)).map(({user: by, ...n}) => ({...n, can: by === me || p.user === me || adm}))}); }
  if (op === "delnote"){ const n = await q("SELECT n.id, n.user, p.user AS owner FROM mlnotes n JOIN mlposts p ON p.id = n.post WHERE n.id = ?", String(b.id)).first(); if (!n || n.user !== me && n.owner !== me && !await isAdmin(env, me)) return bad("not found", 404); await q("DELETE FROM mlnotes WHERE id = ?", n.id).run(); return out({ok: true}); }
  if (op === "who"){ const id = await one(b.pid), [p] = id ? await people([id]) : []; if (!p) return bad("not found", 404); const x = await q("SELECT bio, auto, t FROM mlusers WHERE user = ?", id).first(), off = mlAuto(JSON.parse(x.auto)).off;
    const n = await q(`SELECT (SELECT COUNT(*) FROM (${ML_BUDS})) AS buds, (SELECT COUNT(*) FROM mlposts WHERE user = ?1) AS posts, (SELECT COUNT(*) FROM mlleafs WHERE post IN (SELECT id FROM mlposts WHERE user = ?1)) AS leafs`, id).first();
    return out({ok: true, who: {...bare([p])[0], bio: x.bio, since: x.t, ...n, chars: p.any ? [{world: p.world, name: p.name, level: p.level, job: p.job}] : (await mlChars(env, id)).filter(c => !off.includes(c.world + "/" + c.name.toLowerCase()))}}); }
  if (op === "find"){   // by a name, by what f asks, or both: {world, job (a class of FAM or a job), from, to (level), guild, score, fame (at least), here (only who is on Maple Leaf)}
    const t = String(b.q || "").toLowerCase(), f = b.f && typeof b.f === "object" ? b.f : null; if (!(f && !t) && !/^[a-z0-9]{2,12}$/.test(t)) return bad("bad name");
    const F = f || {}, W = WORLDS.includes(F.world) ? [F.world] : WORLDS, jobs = !F.job ? null : Object.hasOwn(FAM, F.job) ? Object.keys(HUB_JOBS).filter(j => FAM[F.job].test(j)) : [String(F.job)], guild = plain(F.guild, 20), M = guild ? await mlGuild(env, W, guild) : null;
    if (M === false) return bad("busy", 429); if (M && !M.length) return bad("no guild", 404);
    // the level is that of the page (the last scan); a hidden gear score or fame never counts, so nobody finds out by trying
    const fits = `c.world IN (SELECT value FROM json_each(?2)) AND (?4 IS NULL OR c.job IN (SELECT value FROM json_each(?4))) AND (?5 IS NULL OR c.level >= ?5) AND (?6 IS NULL OR c.level <= ?6) AND (?7 IS NULL OR c.world || '/' || c.name IN (SELECT value FROM json_each(?7)))
      AND (?8 IS NULL OR c.score >= ?8 AND INSTR(COALESCE(c.hide, ''), ',score,') = 0) AND (?9 IS NULL OR json_extract(c.data, '$.fame') >= ?9 AND INSTR(COALESCE(c.hide, ''), ',fame,') = 0)`;
    const least = v => cNum(v) || null, V = [me, J(W), t, jobs && J(jobs), least(F.from), least(F.to), M && J(M), least(F.score), least(F.fame)], order = "ORDER BY CASE ?3 WHEN '' THEN -c.t ELSE LENGTH(c.name) END, c.name LIMIT";
    // who is here, by any character they show
    const L = (await rows(`SELECT s.user, s.world || '/' || s.name AS k, u.auto, c.shown AS name, c.level, c.job FROM mlstate s JOIN mlusers u ON u.user = s.user JOIN chars c ON c.world = s.world AND c.name = s.name WHERE s.user NOT LIKE 'c:%' AND INSTR(s.name, ?3) AND ?1 = ?1 AND ${f ? "c.user = s.user AND c.level > 0 AND c.fault IS NULL AND c.lvby IN ('scan', 'admin') AND " : ""}${fits} ${order} 40`, ...V))
      .filter(x => !mlAuto(JSON.parse(x.auto)).off.includes(x.k)), P = new Map((await people([...new Set(L.map(x => x.user))])).map(p => [p.id, p]));
    const own = p => p.world + "/" + p.name.toLowerCase(), hit = new Map(); L.forEach(x => { const p = P.get(x.user); if (p && (!hit.has(x.user) || own(p) === x.k)) hit.set(x.user, x); });   // their own pick first, otherwise the other character that fits
    const here = bare([...hit.values()].map(x => { const p = P.get(x.user), c = {level: x.level, job: x.job}; return !f ? p : own(p) === x.k ? {...p, ...c} : {...p, alt: {name: x.name, ...c}}; }));
    // and every other character Damage Check knows, by how its name starts (that reads only those rows)
    const rest = f && f.here ? [] : await rows(`SELECT c.world, c.shown AS name, c.level, c.job, g.pid, 1 AS any, CASE WHEN b.a IS NULL THEN '' ELSE 'follow' END AS rel FROM chars c LEFT JOIN mlusers g ON g.user = 'c:' || c.world || '/' || c.name LEFT JOIN mlbuds b ON b.a = ?1 AND b.b = g.user
      WHERE c.name >= ?3 AND c.name < ?3 || '~' AND (c.user IS NULL OR c.user != ?1) AND ${ML_ANY} AND ${fits} ${order} 21`, ...V);
    return out({ok: true, more: L.length === 40 || rest.length > 20, people: [...here, ...rest.slice(0, 20)]}); }
  if (op === "buds"){   // your buddies, who asked, and who you may know: names is the in-game buddy list this browser has from the Your friends tile
    const names = (Array.isArray(b.names) ? b.names : []).filter(charName).slice(0, 200).map(n => n.toLowerCase()), world = WORLDS.includes(b.world) ? b.world : "windia";
    const ids = (await rows(`SELECT b AS id FROM mlbuds WHERE a = ?1 AND ok >= 0 UNION SELECT a FROM mlbuds WHERE b = ?1 AND ok >= 0`, me)).map(r => r.id), know = names.length ? (await rows("SELECT s.user AS id, s.world || '/' || s.name AS k, u.auto FROM mlstate s JOIN mlusers u ON u.user = s.user WHERE s.world = ?1 AND s.name IN (SELECT value FROM json_each(?2)) AND s.user != ?3", world, J(names), me)).filter(x => !mlAuto(JSON.parse(x.auto)).off.includes(x.k)).map(r => r.id) : [];
    const L = await people([...new Set([...ids, ...know])]), out2 = L.filter(p => p.rel === "bud"); return out({ok: true, buds: bare(out2), asked: bare(L.filter(p => p.rel === "asked")), follow: bare(L.filter(p => p.rel === "follow")), sent: [...bare(L.filter(p => p.rel === "sent")), ...(await rows("SELECT ask FROM mlbuds WHERE a = ?1 AND ok = 0 AND ask IS NOT NULL AND b NOT IN (SELECT user FROM mlusers)", me)).map(r => { const [world, name] = r.ask.split("/"); return {world, name, rel: "sent"}; })], know: bare(L.filter(p => !p.rel))}); }
  if (op === "follow"){ await q("UPDATE mlusers SET auto = json_set(auto, '$.news', json(?)) WHERE user = ?", b.on ? "true" : "false", me).run(); return out({ok: true}); }   // the daily news in Everyone
  if (op === "near"){   // people like you, for who has no buddies yet: characters claimed on Damage Check, also of people who aren't here yet (their character page is public). Of somebody who is here only the character they picked
    const c = await q("SELECT level, job, score, (SELECT MAX(expires) FROM sessions WHERE user = ?1) AS at, (SELECT json_extract(data, '$.guild') FROM mlstate WHERE world = ?2 AND name = LOWER(?3)) AS guild FROM chars WHERE world = ?2 AND name = LOWER(?3)", me, u.world, u.name).first(); if (!c) return out({ok: true, near: []});
    const L = await rows(`SELECT c.user, c.shown AS name, c.level, c.job, c.score, c.hide, m.pid, (SELECT MAX(expires) FROM sessions WHERE user = c.user) AS at, json_extract(s.data, '$.guild') AS guild FROM chars c LEFT JOIN mlusers m ON m.user = c.user LEFT JOIN mlstate s ON m.user IS NOT NULL AND s.world = c.world AND s.name = c.name
      WHERE c.world = ?2 AND c.user IS NOT NULL AND c.user != ?1 AND c.level BETWEEN ?3 - 20 AND ?3 + 20 AND c.fault IS NULL AND c.lvby IN ('scan', 'admin') AND (m.user IS NULL AND INSTR(COALESCE(c.hide, ''), ',posts,') = 0 AND 'c:' || c.world || '/' || c.name NOT IN (SELECT b FROM mlbuds WHERE a = ?1) OR m.world = c.world AND LOWER(m.name) = c.name) AND c.user NOT IN (${ML_OUT}) AND c.user NOT IN (SELECT b FROM mlbuds WHERE a = ?1 UNION SELECT a FROM mlbuds WHERE b = ?1)`, me, u.world, c.level);
    const fam = j => Object.keys(FAM).find(k => FAM[k].test(j)), hour = t => t / 36e5 % 24, seen = new Set();   // at: the moment of the last login. It only helps the order: when somebody plays is never told
    const near = L.map(p => { const dl = Math.abs(p.level - c.level), gs = c.score && p.score && !charHides(p, "score") && !charHides(p, "levels") ? Math.abs(p.score / c.score - 1) : null, kin = fam(p.job) && fam(p.job) === fam(c.job), mates = c.guild && p.guild === c.guild, dh = p.at && c.at ? Math.abs(hour(p.at) - hour(c.at)) : 12;
      return {user: p.user, d: dl + (gs === null ? 5 : Math.min(10, gs * 20)) - (kin ? 4 : 0) - (mates ? 8 : 0) - (Math.min(dh, 24 - dh) <= 2 ? 2 : 0) - (p.pid ? 5 : 0), pid: p.pid || undefined, world: u.world, name: p.name, level: p.level, job: p.job, rel: "",
        why: [mates && "same guild", dl <= 2 && "your level", gs !== null && gs <= .1 && "gear score like yours", kin && `also a ${fam(p.job).toLowerCase()}`].filter(Boolean).slice(0, 2)}; }).sort((a, b) => a.d - b.d).filter(p => !seen.has(p.user) && seen.add(p.user)).slice(0, 10);
    return out({ok: true, near: near.map(({user, d, ...p}) => p)}); }
  if (op === "bud"){ const ask = !b.pid && WORLDS.includes(b.world) && charName(String(b.name)) ? b.world + "/" + b.name : null;   // a character by its name
    // whose it is. They get the request on all our sites (mlBell), also without a profile here
    const w = ask && await q(`SELECT user, EXISTS (SELECT 1 FROM mlstate s WHERE s.user = c.user AND s.world = c.world AND s.name = c.name) AS here, (SELECT auto FROM mlusers WHERE user = c.user) AS auto FROM chars c WHERE world = ?2 AND name = LOWER(?3) AND user IS NOT NULL AND user != ?1 AND level > 0 AND fault IS NULL AND lvby IN ('scan', 'admin') AND user NOT IN (${ML_OUT})`, me, b.world, b.name).first();
    if (ask && b.on !== false && !(w && w.auto)){   // follow a character of who isn't here
      const g = mlAny(b.world, b.name), n = await q("SELECT COUNT(*) AS n FROM mlbuds WHERE a = ? AND ok = 0", me).first(), c = await q(`SELECT shown FROM chars c WHERE world = ?2 AND name = LOWER(?3) AND (user IS NULL OR user != ?1) AND ${ML_ANY}`, me, b.world, b.name).first(); if (!c) return bad("not found", 404); if (n.n >= 200) return bad("too many", 429);
      const [r] = await db.batch([q("INSERT OR IGNORE INTO mlusers (user, pid, world, name, bio, auto, see, t, seen) VALUES (?, ?, ?, ?, '', '{}', 'all', ?, 0)", g, rand(9), b.world, c.shown, now), q("INSERT OR IGNORE INTO mlbuds (a, b, ok, t) VALUES (?, ?, 0, ?)", me, g, now), ...(w ? [q(ML_ASK, me, w.user, now, b.world + "/" + c.shown)] : []),
        q(`INSERT INTO mlstate (world, name, user, data) ${ML_FROM} ON CONFLICT(world, name) DO UPDATE SET user = excluded.user, data = excluded.data, cr = 0 WHERE mlstate.user != excluded.user`, b.world, b.name.toLowerCase(), g)]);
      if (r.meta.changes) await mlPast(env, g, b.world, b.name, "all"); return out({ok: true, asked: !!w, who: bare(await people([g]))[0] || null}); }
    if (ask && !(w && w.auto)){ if (!w) return bad("not found", 404); await q("DELETE FROM mlbuds WHERE a = ? AND b = ? AND ok = 0", me, w.user).run(); return out({ok: true, who: null}); }
    if (ask && (!w.here || mlAuto(JSON.parse(w.auto)).off.includes(ask.toLowerCase()))) return bad("not found", 404);   // a character they keep out of Maple Leaf doesn't tell whose it is
    const id = ask ? w.user : await one(b.pid); if (!id || id === me || id === "news") return bad("not found", 404);
    // a no is kept (ok -1): asking again then does nothing, so nobody keeps getting the same request. Adding them yourself later still makes you buddies
    if (b.on === false) await q("UPDATE mlbuds SET ok = -1 WHERE a = ? AND b = ? AND ok = 0", id, me).run().then(() => q("DELETE FROM mlbuds WHERE ok >= 0 AND (a = ?1 AND (b = ?2 OR ok = 0 AND 'c:' || LOWER(ask) = ?2) OR a = ?2 AND b = ?1)", me, id).run()).then(async () => { if (id.startsWith("c:") && !await q("SELECT 1 FROM mlbuds WHERE b = ?", id).first()) await mlWipe(env, [id]); });   // nobody follows it now
    else { if (!(await people([id])).length) return bad("not found", 404);
      if (!(await q("UPDATE mlbuds SET ok = 1, told = 0, t = ? WHERE a = ? AND b = ? AND ok < 1", now, id, me).run()).meta.changes){   // they had asked already: now you are buddies
        if (!await q("SELECT 1 FROM mlbuds WHERE a = ?1 AND b = ?2 OR a = ?2 AND b = ?1", me, id).first() && !(await q(ML_ASK, me, id, now, null).run()).meta.changes) return bad("too many", 429); } }
    return out({ok: true, who: bare(await people([id]))[0] || null}); }
  if (op === "block"){ if (b.pid === undefined) return out({ok: true, people: await rows("SELECT u.pid, u.world, u.name FROM mlblocks k JOIN mlusers u ON u.user = k.b WHERE k.a = ?", me)});
    const id = await one(b.pid); if (!id || id === me) return bad("not found", 404);
    await db.batch(b.on ? [q("INSERT OR IGNORE INTO mlblocks (a, b) VALUES (?, ?)", me, id), q("DELETE FROM mlbuds WHERE a = ?1 AND b = ?2 OR a = ?2 AND b = ?1", me, id)] : [q("DELETE FROM mlblocks WHERE a = ? AND b = ?", me, id)]); return out({ok: true}); }
  if (op === "news"){ const L = await rows(`SELECT x.*, u.pid, u.world, u.name, p.kind, p.text, p.data FROM (${ML_NEWS}) x JOIN mlusers u ON u.user = x.who LEFT JOIN mlposts p ON p.id = x.post WHERE x.who NOT IN (${ML_OUT}) ORDER BY x.t DESC LIMIT 40`, me); await q("UPDATE mlusers SET seen = ? WHERE user = ?", now, me).run();
    return out({ok: true, news: L.map(({who, kind, text, data, ...x}) => ({...x, fresh: x.t > (u.seen || 0), line: kind ? mlLine({kind, text, data: JSON.parse(data)}) : undefined}))}); }
  if (op === "quests"){ const n = cNum(b.n, 2000) || 0, at = ML_QUESTS.filter(x => x <= n).pop() || 0;   // from Quester in the same browser; the first time only sets the starting point
    if (at > (u.quests ?? -1) && (await q("UPDATE mlusers SET quests = ?1 WHERE user = ?2 AND quests IS ?3", at, me, u.quests).run()).meta.changes && u.quests !== null) await mlEvent(env, me, u.world, u.name, "quest", {n: at}); return out({ok: true}); }
  if (op === "report"){ const p = await post(b.id), why = plain(b.why, 300); if (!p) return bad("not found", 404);   // lands with the other messages on the admin page (Requests)
    const id = "ml" + (await sha(me + p.id)).slice(0, 20), who = await q("SELECT name, world FROM mlusers WHERE user = ?", p.user).first();
    await q("INSERT OR IGNORE INTO suggestions (id, user, uname, msg, topic, site, status, t) SELECT ?1, ?2, ?3, ?4, 'social', ?5, 'new', ?6 WHERE (SELECT COUNT(*) FROM suggestions WHERE user = ?2 AND topic = 'social' AND t > ?6 - 86400000) < 20", id, me, user.name, `Maple Leaf post reported, by ${who.name} (${who.world}): "${p.text || mlLine({...p, data: JSON.parse(p.data)})}"${why ? `\nWhy: ${why}` : ""}\nmaple-leaf/#post/${p.id}`, okApp(origin, "/social") || /damagecheck\.it$/.test(origin) ? "live" : "test", now).run(); return out({ok: true}); }
  return bad("not found", 404);
}
// what happened to you: leaves and comments on your posts, buddies who said yes, and who wants to be one. t = when, what = leaf | note | yes | ask
const ML_NEWS = `SELECT l.t, 'leaf' AS what, l.user AS who, l.post FROM mlposts p JOIN mlleafs l ON l.post = p.id WHERE p.user = ?1 AND l.user != ?1 UNION ALL SELECT n.t, 'note', n.user, n.post FROM mlposts p JOIN mlnotes n ON n.post = p.id WHERE p.user = ?1 AND n.user != ?1
  UNION ALL SELECT t, 'yes', b, NULL FROM mlbuds WHERE a = ?1 AND ok = 1 UNION ALL SELECT t, 'ask', a, NULL FROM mlbuds WHERE b = ?1 AND ok = 0`;
// a request; those you follow (c:) don't count for the 50
const ML_ASK = "INSERT OR IGNORE INTO mlbuds (a, b, ok, t, ask) SELECT ?1, ?2, 0, ?3, ?4 WHERE (SELECT COUNT(*) FROM mlbuds WHERE a = ?1 AND ok = 0 AND b NOT LIKE 'c:%') < 50";
/* what the bubble at the Discord icon shows (buddybell.js, through /me): asks = who wants to be your buddy, yes = who said yes since you last saw it (told = 0), fresh = you have no profile on Maple Leaf yet */
async function mlBell(env, id){
  const L = (await env.DB.prepare(`SELECT x.what, u.pid, u.world, u.name, c.level, c.job FROM (SELECT 'asks' AS what, a AS who, t FROM mlbuds WHERE b = ?1 AND ok = 0 UNION ALL SELECT 'yes', b, t FROM mlbuds WHERE a = ?1 AND ok = 1 AND told = 0) x
    JOIN mlusers u ON u.user = x.who LEFT JOIN chars c ON c.world = u.world AND c.name = LOWER(u.name) WHERE x.who NOT IN (${ML_OUT}) ORDER BY x.t LIMIT 20`).bind(id).all()).results, of = k => L.filter(x => x.what === k).map(({what, ...p}) => p);
  return {asks: of("asks"), yes: of("yes"), fresh: L.length > 0 && !await env.DB.prepare("SELECT 1 FROM mlusers WHERE user = ?").bind(id).first()};
}
// the small profile of who asks or says yes without having been on Maple Leaf: only buddies see its posts, and only what was public already makes one. Not for who left, or has no scanned character
async function mlJoin(env, id){
  const c = await env.DB.prepare("SELECT world, shown FROM chars WHERE user = ? AND level > 0 AND fault IS NULL AND lvby IN ('scan', 'admin') AND INSTR(COALESCE(hide, ''), ',posts,') = 0 ORDER BY t DESC").bind(id).first(); if (!c) return null; const now = Date.now();
  await env.DB.prepare("INSERT OR IGNORE INTO mlusers (user, pid, world, name, bio, auto, see, t, seen) VALUES (?, ?, ?, ?, '', ?, 'bud', ?, ?)").bind(id, rand(9), c.world, c.shown, JSON.stringify(mlAuto({grind: false, medal: false, quest: false, party: false})), now, now).run();
  await mlStart(env, id, await mlChars(env, id)); return env.DB.prepare("SELECT * FROM mlusers WHERE user = ?").bind(id).first();
}
// the starting point of every character: from here on something new is news
const ML_FROM = "SELECT world, name, ?3, json_object('level', level, 'score', CASE WHEN INSTR(COALESCE(hide, ''), ',score,') THEN NULL ELSE score END, 'src', json_object('scan', 1)) FROM chars WHERE world = ?1 AND name = ?2";
async function mlStart(env, id, C){
  if (!C.length) return; const db = env.DB, q = (s, ...v) => db.prepare(s).bind(...v), u = await q("SELECT auto, see FROM mlusers WHERE user = ?", id).first(), a = mlAuto(JSON.parse(u.auto)), on = c => !a.off.includes(c.world + "/" + c.name.toLowerCase());
  // followed before they were here: the posts become theirs and who followed now asks to be a buddy. Of a character they keep out nothing comes along
  const G = (await q("SELECT user FROM mlusers WHERE user IN (SELECT value FROM json_each(?))", JSON.stringify(C.map(c => mlAny(c.world, c.name)))).all()).results.map(r => r.user);
  for (const c of C.filter(on)){ const g = mlAny(c.world, c.name); if (G.includes(g)) await db.batch([q("UPDATE OR IGNORE mlbuds SET b = ?1 WHERE b = ?2 AND a != ?1 AND a NOT IN (SELECT b FROM mlbuds WHERE a = ?1 UNION SELECT b FROM mlblocks WHERE a = ?1)", id, g), q("UPDATE mlposts SET user = ?, see = ? WHERE user = ?", id, u.see, g)]); }
  if (G.length) await mlWipe(env, G);
  await mlBegin(env, id, C);
  // the levels Damage Check already knew, once for every character
  const L = a.level ? C.filter(on) : []; if (!L.length) return; const R = await db.batch(L.map(c => q("UPDATE mlstate SET data = json_set(data, '$.past', 1) WHERE world = ? AND name = ? AND user = ? AND json_extract(data, '$.past') IS NULL", c.world, c.name.toLowerCase(), id)));
  for (const [i, c] of L.entries()) if (R[i].meta.changes) await mlPast(env, id, c.world, c.name, u.see);
}
// the last three levels of the past month as posts, from the scans (charlevels, the graph on its page). Not when the owner hides them, and not twice
const mlPast = (env, user, world, name, see) => env.DB.prepare(`INSERT INTO mlposts (id, user, world, name, kind, text, data, see, auto, t) SELECT LOWER(HEX(RANDOMBLOB(8))), ?1, c.world, c.shown, 'level', '', json_object('lv', x.level, 'from', x.was), ?4, 1, x.t
  FROM (SELECT level, t, LAG(level) OVER (ORDER BY level) AS was, LAG(t) OVER (ORDER BY level) AS wt FROM charlevels WHERE world = ?2 AND name = ?3) x JOIN chars c ON c.world = ?2 AND c.name = ?3
  WHERE x.level - x.was BETWEEN 1 AND 10 AND x.t >= x.wt AND x.level <= c.level AND x.t > ?5 AND INSTR(COALESCE(c.hide, ''), ',levels,') = 0
  AND NOT EXISTS (SELECT 1 FROM mlposts p WHERE p.user = ?1 AND p.kind = 'level' AND p.world = ?2 AND LOWER(p.name) = ?3 AND json_extract(p.data, '$.from') < x.level AND json_extract(p.data, '$.lv') >= x.level) ORDER BY x.level DESC LIMIT 3`).bind(user, world, name.toLowerCase(), see, Date.now() - 30 * 864e5).run();
const mlBegin = (env, id, C) => C.length ? env.DB.batch(C.map(c => env.DB.prepare("INSERT INTO mlstate (world, name, user, data) SELECT world, name, user, json_object('level', level, 'score', score, 'src', json_object('scan', 1)) FROM chars WHERE world = ?1 AND name = ?2 AND user = ?3 ON CONFLICT(world, name) DO UPDATE SET user = excluded.user, data = excluded.data, cr = 0 WHERE mlstate.user != excluded.user").bind(c.world, c.name.toLowerCase(), id))) : null;
async function socialPic(url, env){
  const id = url.pathname.slice(12); if (id.startsWith("news")) return new Response(null, {status: await env.DB.prepare("SELECT 1 FROM mlposts WHERE id = ? AND user = 'news'").bind(id).first() ? 204 : 404});   // is the news of that day posted?
  const r = await env.DB.prepare("SELECT pic FROM mlpics WHERE id = ?").bind(id).first();
  return r ? new Response(Uint8Array.from(atob(r.pic), c => c.charCodeAt(0)), {headers: {"Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff", "Access-Control-Allow-Origin": "*"}}) : new Response("", {status: 404});
}

// Everything below ran in every new copy of the Worker: 3 seconds before the first answer, which is all the time Discord gives. Now one read, and only a changed ensure() (or table list) runs again
const ensureV = () => { let h = 0; for (const c of ensure.toString() + ML_TABLES.join() + oldLevels.toString()) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return String(h); };
async function ensure(env){
  if (ready) return; const v = ensureV(); try { if (await env.DB.prepare("SELECT 1 FROM schemav WHERE v = ?").bind(v).first()) return void (ready = true); } catch (e) {}   // not made yet
  await env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS bans (id TEXT PRIMARY KEY, name TEXT, reason TEXT, t INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, user TEXT, name TEXT, kind TEXT, slot TEXT, item TEXT, reason TEXT, note TEXT, t INTEGER)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS reports_user ON reports(user)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS admins (id TEXT PRIMARY KEY, name TEXT, by TEXT, t INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS crlevels (k TEXT PRIMARY KEY, id INTEGER, data TEXT, t INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS crmarks (id INTEGER PRIMARY KEY, t INTEGER)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS crmarks_t ON crmarks(t)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS crpace (m INTEGER PRIMARY KEY, n INTEGER)"),
    env.DB.prepare("DELETE FROM crpace WHERE m < ?").bind(Math.floor(Date.now() / 60e3) - 60),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS hub86 (k TEXT PRIMARY KEY, data TEXT, t INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS offswitches (k TEXT PRIMARY KEY, t INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS runs (k TEXT PRIMARY KEY, run TEXT, t INTEGER, res TEXT, url TEXT, ask INTEGER, state TEXT, key TEXT, why TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS styletimers (k TEXT, at INTEGER, state INTEGER, PRIMARY KEY (k, at))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS announcements (id TEXT PRIMARY KEY, data TEXT, t INTEGER, made INTEGER)"),
    env.DB.prepare("DELETE FROM offswitches WHERE k LIKE 'border-%' AND t < 1798071760000"),   // turned off before 24 Dec 2026 00:22:40 UTC: the ten old drawings, replaced since (Niels wants the new ones on)
    env.DB.prepare("CREATE TABLE IF NOT EXISTS suggestions (id TEXT PRIMARY KEY, user TEXT, uname TEXT, char TEXT, sender TEXT, msg TEXT, topic TEXT, site TEXT, status TEXT, t INTEGER, decided INTEGER, seen INTEGER)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS suggestions_user ON suggestions(user)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS letters (id INTEGER PRIMARY KEY AUTOINCREMENT, sugg TEXT, admin INTEGER, msg TEXT, t INTEGER, readt INTEGER)"),   // the conversation about a suggestion; admin 1 = from us, 0 = from its sender
    env.DB.prepare("CREATE INDEX IF NOT EXISTS letters_sugg ON letters(sugg)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS spots (id TEXT PRIMARY KEY, user TEXT, name TEXT, link TEXT, side TEXT, weeks INTEGER, state TEXT, t INTEGER, at INTEGER, til INTEGER)"),   // ads and requests for one
    env.DB.prepare("CREATE TABLE IF NOT EXISTS pclear (user TEXT PRIMARY KEY, t INTEGER)"),   // when an admin took somebody's marks in the party finder away
    env.DB.prepare("CREATE TABLE IF NOT EXISTS parties (world TEXT PRIMARY KEY, data TEXT, t INTEGER)"),   // the party finder: one row per world
    env.DB.prepare("CREATE TABLE IF NOT EXISTS partyalerts (id TEXT PRIMARY KEY, world TEXT, what TEXT, job TEXT, channel TEXT, user TEXT, guild TEXT, role TEXT, every INTEGER, t INTEGER)"),   // what the Discord bot tells about new parties, and where
    env.DB.prepare("CREATE INDEX IF NOT EXISTS partyalerts_what ON partyalerts(world, what)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS partychans (channel TEXT PRIMARY KEY, guild TEXT, gap INTEGER, last INTEGER, wait TEXT)"),   // how often the bot may post in a channel, and what waits for it (paSend)
    env.DB.prepare("CREATE TABLE IF NOT EXISTS partyguilds (guild TEXT PRIMARY KEY, chans TEXT, lfp TEXT, name TEXT, msg TEXT, since TEXT, old TEXT, t INTEGER, voice INTEGER)"),   // the party channel of a Discord server (/setup)
    env.DB.prepare("CREATE TABLE IF NOT EXISTS partyforms (user TEXT PRIMARY KEY, data TEXT, t INTEGER)"),   // what somebody filled in last in the bot's dialog, for an hour
    env.DB.prepare("CREATE TABLE IF NOT EXISTS partyads (user TEXT PRIMARY KEY, made TEXT, posts TEXT, t INTEGER)"),   // who made parties in the last minutes (partyMany)
    env.DB.prepare("CREATE TABLE IF NOT EXISTS kofi (id TEXT PRIMARY KEY, eur REAL, t INTEGER)"),   // payments through Ko-fi, for the support bar
    env.DB.prepare("CREATE TABLE IF NOT EXISTS banners (id TEXT PRIMARY KEY, user TEXT, k TEXT, wish TEXT, state TEXT, why TEXT, key TEXT, img TEXT, t INTEGER, done INTEGER, name TEXT, redo INTEGER)"),   // custom banners of supporters
    env.DB.prepare("CREATE TABLE IF NOT EXISTS kofilink (user TEXT PRIMARY KEY, code TEXT UNIQUE, mail TEXT UNIQUE)"),   // the code a player puts in the message on Ko-fi, and the keyed hash of the address of a payment that had it
    env.DB.prepare("CREATE TABLE IF NOT EXISTS kofiwait (mail TEXT PRIMARY KEY, user TEXT, t INTEGER)"),   // a keyed hash of an address whose payment is still on its way
    env.DB.prepare("CREATE INDEX IF NOT EXISTS banners_user ON banners(user)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS bannerpics (id TEXT, part TEXT, pic TEXT, PRIMARY KEY (id, part))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS push (url TEXT PRIMARY KEY, user TEXT, t INTEGER)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS push_user ON push(user)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS spotpics (id TEXT PRIMARY KEY, pic TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS medals (user TEXT PRIMARY KEY, code TEXT UNIQUE, data TEXT, t INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS invited (who TEXT PRIMARY KEY, by TEXT, t INTEGER)"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS invited_by ON invited(by)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS apikeys (user TEXT PRIMARY KEY, sugg TEXT, hash TEXT UNIQUE, t INTEGER)"),   // one key per account, only its SHA-256; it works while its request (suggestions) is accepted
    env.DB.prepare("CREATE TABLE IF NOT EXISTS suggrate (ip TEXT, t INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS chars (world TEXT, name TEXT, shown TEXT, level INTEGER, job TEXT, score INTEGER, t INTEGER, user TEXT, claimed INTEGER, data TEXT, PRIMARY KEY (world, name))"),
    env.DB.prepare("CREATE INDEX IF NOT EXISTS chars_user ON chars(user)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS charfree (world TEXT, name TEXT, user TEXT, PRIMARY KEY (world, name, user))"),   // released: an old scan doesn't claim it again
    env.DB.prepare("CREATE TABLE IF NOT EXISTS charmiss (name TEXT PRIMARY KEY, t INTEGER)"),   // names ClassicRank doesn't know (fillChars); the row '' = when it last ran
    env.DB.prepare("INSERT OR IGNORE INTO charmiss (name, t) VALUES ('', 0)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS hubpower (world TEXT, name TEXT, t INTEGER, PRIMARY KEY (world, name))"),   // gear scores that still have to go to 86Hub
    env.DB.prepare("CREATE TABLE IF NOT EXISTS charlevels (world TEXT, name TEXT, level INTEGER, t INTEGER, PRIMARY KEY (world, name, level))"),   // the first scan at each level
    ...ML_TABLES.map(s => env.DB.prepare(s)),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS audit (t INTEGER, admin TEXT, action TEXT, target TEXT, detail TEXT)"),
    // button 4 (Synthwave) starts off, asked by Niels on 29 Dec 2026: only once, the line in the admin log says it happened
    env.DB.prepare("INSERT OR IGNORE INTO offswitches (k, t) SELECT 'style-6', ?1 WHERE NOT EXISTS (SELECT 1 FROM audit WHERE target = 'style-6')").bind(Date.now()),
    env.DB.prepare("INSERT INTO audit (t, admin, action, target, detail) SELECT ?1, '', 'switch', 'style-6', 'off' WHERE NOT EXISTS (SELECT 1 FROM audit WHERE target = 'style-6')").bind(Date.now())]);
  // report columns added later (the relay adds them too): character name, applied stat values, sent by itself, small picture
  for (const c of ["char TEXT", "vals TEXT", "auto INTEGER", "pic TEXT"]) try { await env.DB.prepare("ALTER TABLE reports ADD COLUMN " + c).run(); } catch (e) {}   // already there
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS reports_char ON reports(LOWER(char), t)").run();   // without it every saved character reads all reports (fillChars)
  try { await env.DB.prepare("ALTER TABLE partyguilds ADD COLUMN voice INTEGER").run(); } catch (e) {}   // already there
  try { await env.DB.prepare("ALTER TABLE users ADD COLUMN style TEXT").run(); } catch (e) {}   // already there
  try { await env.DB.prepare("ALTER TABLE chars ADD COLUMN hide TEXT").run(); } catch (e) {}   // already there
  try { await env.DB.prepare("ALTER TABLE mlbuds ADD COLUMN told INTEGER").run(); } catch (e) {}   // already there. 0 = said yes, and who asked hasn't seen that yet
  try { await env.DB.prepare("ALTER TABLE mlbuds ADD COLUMN ask TEXT").run(); } catch (e) {}   // already there. The character that was asked, of somebody who isn't on Maple Leaf yet
  for (const q of ["chars ADD COLUMN lvby TEXT", "chars ADD COLUMN fault TEXT", "chars ADD COLUMN style TEXT", "reports ADD COLUMN fix TEXT", "reports ADD COLUMN readas TEXT", "reports ADD COLUMN namok INTEGER", "reports ADD COLUMN namet INTEGER", "users ADD COLUMN namet INTEGER", "medals ADD COLUMN fix TEXT", "suggestions ADD COLUMN ai TEXT", "suggestions ADD COLUMN about TEXT", "kofi RENAME COLUMN usd TO eur", "kofi ADD COLUMN user TEXT", "kofi ADD COLUMN mail TEXT", "kofi ADD COLUMN via TEXT", "kofi ADD COLUMN info TEXT", "kofi ADD COLUMN ok INTEGER", "kofilink ADD COLUMN name TEXT", "users ADD COLUMN handle TEXT", "banners ADD COLUMN name TEXT", "banners ADD COLUMN redo INTEGER"]) try { await env.DB.prepare("ALTER TABLE " + q).run(); } catch (e) {}   // already there
  await env.DB.batch([env.DB.prepare("CREATE INDEX IF NOT EXISTS kofi_user ON kofi(user)"), env.DB.prepare("CREATE INDEX IF NOT EXISTS suggestions_about ON suggestions(about)")]);
  try { await env.DB.batch([env.DB.prepare("INSERT INTO letters (sugg, admin, msg, t, readt) SELECT id, 1, reply, replyt, readt FROM suggestions WHERE reply IS NOT NULL"), env.DB.prepare("UPDATE suggestions SET reply = NULL WHERE reply IS NOT NULL")]); } catch (e) {}   // the single messages of the first hour (26 Dec); a new database never had them
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS nameskip (name TEXT PRIMARY KEY, shown TEXT, made TEXT, t INTEGER, skip INTEGER DEFAULT 0)").run();
  // the corrections of the first day, from before this table
  await env.DB.prepare("INSERT OR IGNORE INTO nameskip (name, shown, made, t) SELECT LOWER(n), n, target, t FROM (SELECT SUBSTR(detail, 5, INSTR(detail, ' (daily check') - 5) AS n, target, t FROM audit WHERE action = 'namescan' AND detail LIKE 'was % (daily check%' ORDER BY t DESC)").run();
  try { await oldLevels(env.DB); } catch (e) { console.log("old levels", e.message); }
  await env.DB.batch([env.DB.prepare("CREATE TABLE IF NOT EXISTS schemav (v TEXT PRIMARY KEY)"), env.DB.prepare("DELETE FROM schemav"), env.DB.prepare("INSERT INTO schemav (v) VALUES (?)").bind(v)]);
  ready = true;
}

const debugFile = async (env, f) => { const r = await fetch(`https://api.github.com/repos/${env.DEBUG_REPO}/contents/${f}`, {headers: {"Authorization": `Bearer ${env.GH_TOKEN}`,
  "Accept": "application/vnd.github.raw+json", "User-Agent": "damagecheck-admin", "X-GitHub-Api-Version": "2022-11-28"}});
  return r.status === 404 ? "" : r.ok ? (await r.text()).slice(-200000) : `(GitHub: ${r.status})`; };
/* the misread names that are certain (sure: true in names.json) are corrected along with visits, one scan each time; the list is looked at once an hour.
   namok = somebody decided about this scan already, so a name put back on the Ranking tab stays */
let nameAt = 0, nameQ = [];
async function fixNames(env){
  if (!env.GH_TOKEN || !env.DEBUG_REPO) return; const now = Date.now(), db = env.DB;
  if (now - nameAt > 36e5){ nameAt = now; const L = JSON.parse(await debugFile(env, "names.json") || "[]").filter(n => n.sure && charName(n.to)), open = new Set((await db.prepare("SELECT id FROM reports WHERE id IN (SELECT value FROM json_each(?)) AND namok IS NULL").bind(JSON.stringify(L.flatMap(n => n.ids))).all()).results.map(r => r.id));
    nameQ = L.flatMap(n => n.ids.filter(i => open.has(i)).map(i => [i, n.read, n.to])); }
  const x = nameQ.shift(); if (!x) return;
  if (!(await db.prepare("UPDATE reports SET namok = 1 WHERE id = ? AND namok IS NULL AND LOWER(char) = LOWER(?)").bind(x[0], x[1]).run()).meta.changes) return;
  const row = await db.prepare("SELECT id, char, readas, user, t, vals, fix FROM reports WHERE id = ?").bind(x[0]).first(); await renameScan(db, row, x[2]);
  await db.prepare("INSERT INTO audit (t, admin, action, target, detail) VALUES (?, '', 'namescan', ?, ?)").bind(now, x[2], "was " + row.char + " (names.json)").run();
}
const movePage = (db, world, a, to, b = to.toLowerCase()) => db.batch([
  db.prepare("UPDATE OR IGNORE chars SET name = ?1, shown = ?2 WHERE name = ?3 AND world = ?4").bind(b, to, a, world), db.prepare("DELETE FROM chars WHERE name = ? AND world = ?").bind(a, world),
  db.prepare("UPDATE OR IGNORE charlevels SET name = ?1 WHERE name = ?2 AND world = ?3").bind(b, a, world), db.prepare("DELETE FROM charlevels WHERE name = ? AND world = ?").bind(a, world)]);
/* claimed pages still under a misread name: moved once the scan's name is corrected and the account has that name too. Not when that name's page is someone else's */
async function fixPages(db){
  const L = (await db.prepare(`SELECT DISTINCT c.world, c.name, r.char FROM reports r JOIN chars c ON c.name = LOWER(r.readas) JOIN users u ON u.id = c.user
    WHERE r.kind = 'stats' AND r.readas IS NOT NULL AND LOWER(r.char) != c.name AND LOWER(json_extract(u.data, '$.S.charName')) = LOWER(r.char) AND (r.user IS NULL OR r.user = c.user)
    AND NOT EXISTS (SELECT 1 FROM reports x WHERE LOWER(x.char) = c.name AND x.user = c.user) AND NOT EXISTS (SELECT 1 FROM chars o WHERE o.world = c.world AND o.name = LOWER(r.char) AND o.user != c.user)`).all()).results;
  for (const c of L) await movePage(db, c.world, c.name, c.char);
}
/* a scan whose name was misread goes to the right character (back: to what was read, kept in readas), with the picture of its equipment, sent up to an hour later.
   The page the misread name got from it moves along, or goes when the right name has one already. Then both pages show their own last scan again. fillChars makes the pages that are missing.
   row.owner: the account it belongs to although it was sent without a login, so the page that account has moves along too */
async function renameScan(db, row, to, back){
  const a = row.char.toLowerCase(), b = to.toLowerCase(), H = 36e5;
  const page = await db.prepare("SELECT world, user FROM chars WHERE name = ?1 AND t >= ?2 AND (user IS NULL OR user = ?3) ORDER BY t LIMIT 1").bind(a, row.t - 6e5, row.owner || row.user).first();
  await db.prepare(`UPDATE reports SET char = ?1, readas = CASE WHEN ?2 THEN NULL ELSE COALESCE(readas, char) END WHERE id = ?3 OR kind = 'equip' AND LOWER(char) = ?4 AND user IS ?5 AND t BETWEEN ?6 AND ?6 + ${H} AND (readas IS NOT NULL OR NOT ?2)`).bind(to, back ? 1 : 0, row.id, a, row.user, row.t).run();
  await db.prepare("DELETE FROM charmiss WHERE name = ?").bind(b).run();
  if (a === b) return void await db.prepare("UPDATE chars SET shown = ? WHERE name = ?").bind(to, a).run();
  const last = n => db.prepare(`SELECT r.t, r.vals, r.fix FROM reports r WHERE LOWER(r.char) = ? AND ${REAL} ORDER BY r.t DESC LIMIT 1`).bind(n).first();
  if (page && (row.owner && page.user === row.owner || !await last(a))) await movePage(db, page.world, a, to);
  const own = readScan(row.vals, row.fix), lv = own && !own.fault && own.lv;   // the day it reached this level goes along
  if (lv) await db.batch([db.prepare("DELETE FROM charlevels WHERE name = ? AND level = ? AND t BETWEEN ? AND ?").bind(a, lv, row.t - 6e5, row.t + 6e5),
    db.prepare("INSERT INTO charlevels (world, name, level, t) SELECT world, name, ?2, ?3 FROM chars WHERE name = ?1 AND (SELECT COUNT(*) FROM chars WHERE name = ?1) = 1 ON CONFLICT DO UPDATE SET t = MIN(t, excluded.t)").bind(b, lv, row.t)]);
  for (const n of [a, b]){
    const l = await last(n), s = l && readScan(l.vals, l.fix), P = (await db.prepare("SELECT world, t FROM chars WHERE name = ?").bind(n).all()).results, p = page && P.find(x => x.world === page.world) || P.length === 1 && P[0];
    if (!p || !s || !s.lv || p.t > Math.max(l.t, row.t) + H) continue;   // newer than its last scan here: from the account
    await db.batch([db.prepare("UPDATE chars SET level = ?1, job = ?2, lvby = ?3, fault = ?4, score = NULL, t = ?5, data = json_set(data, '$.st', json(?6), '$.exp', ?7) WHERE world = ?8 AND name = ?9").bind(s.lv, s.job, s.by, s.fault, l.t, JSON.stringify(s.st), s.exp ?? null, p.world, n),
      db.prepare("DELETE FROM charlevels WHERE world = ? AND name = ? AND level > ?").bind(p.world, n, s.fault ? 200 : s.lv),
      ...(s.fault ? [] : [db.prepare("INSERT OR IGNORE INTO charlevels (world, name, level, t) VALUES (?, ?, ?, ?)").bind(p.world, n, s.lv, l.t)])]); }
}
/* ---------- admin (admin.html): see every account and what is linked to it, and clean up ---------- */
// owners: the ids in the Worker setting ADMIN_IDS (can't be changed from the page). Admins: owners + whoever an owner made admin (table admins)
const isOwner = (env, id) => String(env.ADMIN_IDS || "").split(/[\s,]+/).filter(x => /^\d{5,25}$/.test(x)).includes(String(id));
/* a scan sent without a login belongs to an account that saved exactly its values: under the scan's name, or within 2 minutes of the scan (the name may be corrected since).
   The same name alone is no proof. Add "AND a.user = ?" or "AND LOWER(r.char) = ?"; cur = the account's character of now, not one from its history */
const SAVED_SCANS = `reports r JOIN (SELECT id AS user, 1 AS cur, json_extract(data, '$.S.charName') AS name, json_extract(data, '$.S.charImported') AS t, json_extract(data, '$.S.char') AS st FROM users
    UNION ALL SELECT u.id, 0, json_extract(s.value, '$.name'), json_extract(s.value, '$.t'), json_extract(s.value, '$.st') FROM users u, json_each(u.data, '$.H.snaps') s) a
  ON (LOWER(a.name) = LOWER(r.char) OR ABS(a.t - r.t) < 120000) AND ${[["str", "str"], ["dex", "dex"], ["int", "int"], ["luk", "luk"], ["atkMin", "attackMin"], ["atkMax", "attackMax"]].map(([k, q]) => `CAST(json_extract(a.st, '$.${k}') AS INTEGER) = CAST(json_extract(r.vals, '$.${q}') AS INTEGER)`).join(" AND ")}
  WHERE r.user IS NULL AND json_valid(r.vals) AND ${REAL}`;
const isAdmin = async (env, id) => isOwner(env, id) || !!(await env.DB.prepare("SELECT 1 FROM admins WHERE id = ?").bind(String(id)).first());
const okId = id => /^\d{5,25}$/.test(String(id || ""));
// report rows without their picture (fetched one by one with /admin/reportpic, so a list stays small)
const REP = "SELECT id, user, name, kind, slot, item, reason, note, t, char, readas, vals, fix, auto, (pic IS NOT NULL) AS haspic FROM reports";
// an account's character on the list: the level that counts (else what is saved, typed: true) and what is wrong with it. Never scanned: the check is on what was typed in
const accountChar = r => { const p = r.page && JSON.parse(r.page), ok = p && p.lv && p.by !== "cr"; return {lv: p && p.lv || r.lv, typed: !!r.lv && !ok, fault: ok ? p.fault : r.st && r.cname ? scanFault(r.job, r.lv, JSON.parse(r.st)) : null}; };
async function admin(req, url, env, me, out){
  const p = url.pathname.slice(7), db = env.DB, now = Date.now();
  const log = (action, target, detail = "") => db.prepare("INSERT INTO audit (t, admin, action, target, detail) VALUES (?, ?, ?, ?, ?)").bind(now, me.id, action, String(target || ""), String(detail).slice(0, 300)).run();
  if (p === "users" && req.method === "GET"){
    // one row per account, with a short summary of the saved character (read inside the database, so big rows aren't sent)
    const {results} = await db.prepare(`SELECT u.id, u.name, u.avatar, u.style, u.created, u.updated, LENGTH(u.data) AS size,
        json_extract(u.data, '$.S.charName') AS cname, json_extract(u.data, '$.S.level') AS lv, json_extract(u.data, '$.S.char.job') AS job,
        CASE WHEN json_extract(u.data, '$.S.charImported') > 0 THEN json_patch(json_extract(u.data, '$.S.char'), json_object('acc', json_extract(u.data, '$.S.baseAcc'))) END AS st,
        (SELECT json_object('lv', c.level, 'by', c.lvby, 'fault', c.fault) FROM chars c WHERE c.user = u.id AND c.name = LOWER(json_extract(u.data, '$.S.charName')) ORDER BY c.t DESC LIMIT 1) AS page,
        json_array_length(u.data, '$.H.snaps') AS snaps,
        (SELECT COUNT(*) FROM sessions s WHERE s.user = u.id AND s.expires > ?1) AS sessions,
        (SELECT MAX(expires) FROM sessions s WHERE s.user = u.id) AS lastexp,
        (SELECT COUNT(*) FROM reports r WHERE r.user = u.id) AS reports,
        (SELECT MAX(t) FROM reports r WHERE r.user = u.id AND r.kind = 'stats') AS scan,
        (SELECT COALESCE(reason, '') FROM bans b WHERE b.id = u.id) AS banned,
        (SELECT 1 FROM admins a WHERE a.id = u.id) AS admin
      FROM users u ORDER BY COALESCE(NULLIF(u.updated, 0), u.created) DESC LIMIT 2000`).bind(now).all();
    const bans = (await db.prepare("SELECT id, name, reason, t FROM bans ORDER BY t DESC").all()).results;
    const admins = (await db.prepare("SELECT id, name, by, t FROM admins ORDER BY t").all()).results;
    const requests = (await db.prepare("SELECT COUNT(*) AS n FROM suggestions s WHERE topic IS NOT 'ads' AND (status = 'new' OR EXISTS (SELECT 1 FROM letters WHERE sugg = s.id AND admin = 0 AND readt IS NULL))").first()).n;
    const ads = (await db.prepare("SELECT COUNT(*) + (SELECT COUNT(*) FROM banners WHERE state = 'ask') + (SELECT COUNT(*) FROM kofi WHERE eur > 0 AND ok IS NULL) AS n FROM suggestions s WHERE topic = 'ads' AND (status = 'new' OR EXISTS (SELECT 1 FROM letters WHERE sugg = s.id AND admin = 0 AND readt IS NULL))").first()).n;
    return out({ok: true, requests, ads, me: me.id, owner: isOwner(env, me.id), owners: String(env.ADMIN_IDS || "").split(/[\s,]+/).filter(okId), admins, users: results.map(r => Object.assign(r, {role: isOwner(env, r.id) ? "owner" : r.admin ? "admin" : "",avatar: pub(r).avatar, lastLogin: r.lastexp ? r.lastexp - SESSION_DAYS * 864e5 : null, lastexp: undefined, st: undefined, page: undefined}, accountChar(r))), bans});
  }
  // the numbers on the home page of the admin: counts only. tz = the browser's getTimezoneOffset(), so a day starts at its own midnight
  if (p === "stats" && req.method === "GET"){
    const off = Math.max(-840, Math.min(840, +url.searchParams.get("tz") || 0)) * 60e3, today = Math.floor((now - off) / 864e5), one = q => db.prepare(q), day = d => (today - d) * 864e5 + off;
    const [scans, days, chars, jobs, levels, gear, medals, got, frames, msgs, rest] = (await db.batch([
      one("SELECT COUNT(*) AS n, SUM(t >= ?1) AS today, SUM(t >= ?2) AS week, COUNT(DISTINCT LOWER(char)) AS chars, COUNT(user) AS login, COUNT(fix) AS fixed FROM reports WHERE kind = 'stats'").bind(day(0), day(6)),
      one("SELECT CAST((t - ?1) / 86400000 AS INTEGER) - ?2 + 29 AS d, COUNT(*) AS n FROM reports WHERE kind = 'stats' AND t >= ?3 GROUP BY 1").bind(off, today, day(29)),
      one("SELECT COUNT(*) AS n, COUNT(user) AS claimed, SUM(world = 'windia') AS windia, SUM(world = 'zenith') AS zenith, SUM(COALESCE(INSTR(hide, ',auto,'), 0) > 0) AS typed, COUNT(fault) AS fault, COUNT(CASE WHEN fault IS NULL THEN score END) AS scored, AVG(CASE WHEN fault IS NULL THEN score END) AS avg, MAX(CASE WHEN fault IS NULL THEN score END) AS top FROM chars"),
      one("SELECT job AS k, COUNT(*) AS n FROM chars GROUP BY job ORDER BY n DESC, k"),
      one("SELECT level / 10 AS k, COUNT(*) AS n FROM chars WHERE level > 0 AND fault IS NULL AND lvby IN ('scan', 'admin') GROUP BY 1 ORDER BY 1"),
      one("SELECT COUNT(*) AS n, COUNT(DISTINCT c.world || c.name) AS chars FROM chars c, json_each(c.data, '$.gear')"),
      one("SELECT (SELECT COUNT(DISTINCT m.user) FROM medals m, json_each(m.data, '$.got') j WHERE j.value != '[]') AS players, (SELECT COUNT(*) FROM invited) AS invited"),
      one("SELECT j.key AS k, COUNT(*) AS n FROM medals m, json_each(m.data, '$.got') j WHERE j.value != '[]' GROUP BY j.key ORDER BY n DESC"),
      one("SELECT json_extract(data, '$.frame') AS k, COUNT(*) AS n FROM medals WHERE json_extract(data, '$.frame') != '' GROUP BY 1 ORDER BY n DESC"),
      one("SELECT CASE WHEN topic = 'ads' THEN 'ads' WHEN site = 'quester' THEN 'quester' ELSE 'site' END AS k, COUNT(*) AS n, SUM(status = 'new') AS fresh FROM suggestions WHERE topic IS NOT 'kofi' GROUP BY 1"),
      one("SELECT (SELECT COUNT(*) FROM reports WHERE kind = 'equip') AS equip, (SELECT COUNT(*) FROM reports WHERE kind = 'item') AS item, (SELECT COUNT(*) FROM charlevels) AS levels, (SELECT COUNT(*) FROM crlevels) AS crlevels, (SELECT COUNT(*) FROM letters) AS letters, (SELECT COUNT(*) FROM announcements) AS notices, (SELECT COUNT(*) FROM spots WHERE state = 'on' AND til > ?1) AS spots, (SELECT COUNT(*) FROM audit) AS audit, (SELECT COUNT(*) FROM parties, json_each(parties.data) j WHERE json_extract(j.value, '$.til') > ?1) AS parties, (SELECT COUNT(DISTINCT guild) FROM partyalerts) AS partybots, (SELECT COUNT(*) FROM mlusers) AS mlusers, (SELECT COUNT(*) FROM mlposts) AS mlposts, (SELECT COUNT(*) FROM mlnotes) AS mlnotes, (SELECT COUNT(*) FROM banners WHERE state = 'done') AS banners, (SELECT COUNT(DISTINCT user) FROM kofi) AS supporters").bind(now)])).map(r => r.results);
    const vis = await db.prepare("SELECT data, t FROM hub86 WHERE k = 'visitors'").first();
    return out({ok: true, visitors: vis && {...JSON.parse(vis.data), t: vis.t}, scans: scans[0], days, chars: chars[0], jobs, levels, gear: gear[0], medals: medals[0], got, frames, msgs, rest: rest[0]});
  }
  if (p === "user" && req.method === "GET"){
    const id = url.searchParams.get("id"); if (!okId(id)) return out({ok: false, error: "bad id"}, 400);
    const u = await db.prepare("SELECT id, name, avatar, style, created, updated, data FROM users WHERE id = ?").bind(id).first();
    const sessions = (await db.prepare("SELECT expires FROM sessions WHERE user = ? ORDER BY expires DESC").bind(id).all()).results.map(s => ({start: s.expires - SESSION_DAYS * 864e5, expires: s.expires}));
    const reports = (await db.prepare(REP + " WHERE user = ? ORDER BY t DESC LIMIT 300").bind(id).all()).results.map(withFault);
    const guest = (await db.prepare(REP + ` WHERE id IN (SELECT r.id FROM ${SAVED_SCANS} AND a.user = ?) ORDER BY t DESC LIMIT 300`).bind(id).all()).results.map(withFault);   // its scans from before it logged in
    const ban = await db.prepare("SELECT reason, t FROM bans WHERE id = ?").bind(id).first(), adm = await db.prepare("SELECT by, t FROM admins WHERE id = ?").bind(id).first();
    const role = isOwner(env, id) ? "owner" : adm ? "admin" : "";
    const requests = await withLetters(db, "WHERE user = ? AND topic IS NOT 'ads' AND topic IS NOT 'kofi' ORDER BY t DESC LIMIT 100", id);
    const audit = (await db.prepare("SELECT t, action, detail, (SELECT name FROM users WHERE id = admin) AS by FROM audit WHERE target = ? ORDER BY t DESC LIMIT 100").bind(id).all()).results;
    if (!u && !reports.length && !ban) return out({ok: false, error: "not found"}, 404);
    const mr = u && await db.prepare("SELECT data, fix FROM medals WHERE user = ?").bind(id).first(), md = mr && JSON.parse(mr.data), own = u ? await ownsSecret(env, id) : [];
    const medals = u && {got: md && md.got || {}, border: [...(md && md.ev && md.ev.border || []), ...(own.includes("mitrandir") ? ["sakura"] : []), ...(own.includes("inakula") ? ["horntail"] : [])], frame: md && md.frame, fix: mr && mr.fix ? JSON.parse(mr.fix) : {}, off: (await offKeys(env)).filter(k => k.startsWith("border-")).map(k => k.slice(7))};
    const key = await db.prepare("SELECT t FROM apikeys WHERE user = ?").bind(id).first();   // the public API: when the key was made; it works while the last request in `requests` is accepted
    const at = u && await db.prepare("SELECT world FROM chars WHERE name = LOWER((SELECT json_extract(data, '$.S.charName') FROM users WHERE id = ?)) ORDER BY t DESC LIMIT 1").bind(id).first();
    return out({ok: true, world: at ? at.world : null, apiKey: key ? key.t : null, user: u ? Object.assign(pub(u), {style: u.style, created: u.created, updated: u.updated, size: (u.data || "").length, data: u.data ? JSON.parse(u.data) : null}) : null, medals, sessions, reports, guest, requests, topics: topicList(), qtopics: questerList(), askAI: isOwner(env, me.id), audit, ban, role, adminSince: adm ? adm.t : null, canManage: isOwner(env, me.id)});
  }
  if (p === "reports" && req.method === "GET"){
    const {results} = await db.prepare(REP + " ORDER BY t DESC LIMIT 300").all();
    return out({ok: true, reports: results.map(withFault), repo: env.DEBUG_REPO || ""});
  }
  // ranking: every scanned character with the values of its last stat window scan; with ?char= one character's scans and the account it is saved on
  if (p === "ranking" && req.method === "GET"){
    const real = " FROM reports WHERE kind = 'stats' AND char IS NOT NULL AND id NOT LIKE '%\\_debug%' ESCAPE '\\'", char = url.searchParams.get("char");   // not the photo series for training
    // SQLite: next to a single MAX() the other columns come from that same row
    if (!char) return out({ok: true, chars: (await db.prepare("SELECT id, char, vals, fix, MAX(t) AS t, COUNT(*) AS scans, (SELECT c.world FROM chars c WHERE c.world IN ('windia', 'zenith') AND c.name = LOWER(reports.char) ORDER BY c.t DESC LIMIT 1) AS world" + real + " GROUP BY LOWER(char)").all()).results.map(withFault)});
    const scans = (await db.prepare(REP.replace(/ FROM reports$/, "") + real + " AND LOWER(char) = LOWER(?) ORDER BY t DESC LIMIT 100").bind(char).all()).results.map(withFault), by = scans.find(r => r.user);
    const own = await db.prepare(`SELECT a.user, a.cur, a.name FROM ${SAVED_SCANS} AND LOWER(r.char) = LOWER(?) ORDER BY a.cur DESC, r.t DESC LIMIT 1`).bind(char).first();
    const a = await db.prepare("SELECT id, name, LOWER(json_extract(data, '$.S.charName')) = LOWER(?1) AS same, json_extract(data, '$.S.gear') AS gear FROM users WHERE LOWER(json_extract(data, '$.S.charName')) = LOWER(?1) OR id = ?3 ORDER BY id = ?2 DESC, id = ?3 DESC, updated DESC LIMIT 1").bind(char, by ? by.user : "", own ? own.user : "").first();
    // the equipment of the last scan with equipment, and the picture of its tooltips (sent through the relay, kind "equip")
    const g = await db.prepare("SELECT json_extract(data, '$.gear') AS gear, COALESCE(json_extract(data, '$.gearAt'), t) AS t FROM chars WHERE name = LOWER(?) AND json_extract(data, '$.gear') NOT IN ('{}') ORDER BY 2 DESC LIMIT 1").bind(char).first();
    const equip = await db.prepare(REP + " WHERE kind = 'equip' AND LOWER(char) = LOWER(?) ORDER BY t DESC LIMIT 1").bind(char).first();
    return out({ok: true, scans, gear: g && {t: g.t, items: JSON.parse(g.gear)}, equip, account: a && {id: a.id, name: a.name, as: a.same ? char : own.name, gear: a.same || own.cur ? JSON.parse(a.gear || "{}") : {}}});
  }
  // pages without a gear score yet (admin.html works it out), and how the filling went
  if (p === "noscore" && req.method === "GET"){
    const L = (await db.prepare("SELECT world, name, t, job, level, data FROM chars WHERE score IS NULL AND fault IS NULL AND lvby IN ('scan', 'admin') LIMIT 500").all()).results.map(({data, ...c}) => { const d = JSON.parse(data); return {...c, st: d.st, gear: d.gear}; });
    const n = await db.prepare("SELECT (SELECT COUNT(*) FROM chars) AS pages, (SELECT COUNT(*) FROM chars WHERE INSTR(hide, ',auto,')) AS typed, (SELECT COUNT(*) FROM charmiss WHERE name != '' AND name NOT IN (SELECT name FROM chars)) AS unknown").first();
    return out({ok: true, chars: L, ...n});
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
  if (p === "requests" && req.method === "GET") return out({ok: true, topics: topicList(), qtopics: questerList(), askAI: isOwner(env, me.id), pmarks: await pMarks(env), requests: await withLetters(db, "WHERE topic IS NOT 'ads' AND topic IS NOT 'kofi' ORDER BY t DESC LIMIT 1000"), ads: await withLetters(db, "WHERE topic = 'ads' ORDER BY t DESC LIMIT 100")});
  if (p === "spots" && req.method === "GET"){
    const C = (await db.prepare("SELECT user, shown, name, level, job FROM chars WHERE user IN (SELECT user FROM spots) ORDER BY level DESC").all()).results;
    const [S, T, off] = [(await db.prepare("SELECT s.*, p.pic FROM spots s LEFT JOIN spotpics p ON p.id = s.id ORDER BY s.t DESC LIMIT 100").all()).results, await withLetters(db, "WHERE topic = 'ads' ORDER BY t DESC LIMIT 100"), await offKeys(env)];
    return out({ok: true, owner: isOwner(env, me.id), price: SPOT_PRICE, max: SPOT_MAX, off, kofi: {goal: COST, set: !!await db.prepare("SELECT 1 FROM hub86 WHERE k = 'kofi'").first(), ...await db.prepare("SELECT COALESCE(SUM(CASE WHEN t >= ? THEN eur END), 0) AS got, MAX(t) AS last FROM kofi").bind(monthStart(Date.now())).first()}, banners: (await db.prepare("SELECT b.id, b.user, b.name, b.redo, b.wish, b.state, b.why, b.t, u.name AS uname, CASE WHEN b.state = 'ask' THEN (SELECT pic FROM bannerpics WHERE id = b.id AND part = 'wish') END AS pic, (SELECT json_object('eur', eur, 't', t, 'via', via) FROM kofi WHERE user = b.user AND eur > 0 AND ok = 1 ORDER BY via = 'mail', t DESC LIMIT 1) AS paid FROM banners b LEFT JOIN users u ON u.id = b.user ORDER BY b.t DESC LIMIT 100").all()).results, donations: (await db.prepare("SELECT k.id, k.eur, k.t, k.user, k.via, k.info, k.ok, u.name AS uname FROM kofi k LEFT JOIN users u ON u.id = k.user WHERE k.eur > 0 ORDER BY k.ok IS NOT NULL, k.t DESC LIMIT 50").all()).results, claude: !!env.CLAUDE_BANNER_TOKEN, ads: S.map(s => { const t = T.find(x => x.id === s.id); return {...s, uname: t && t.uname, decided: t && t.decided, letters: t ? t.letters : [], chars: C.filter(c => c.user === s.user).map(c => ({name: c.shown || c.name, level: c.level, job: c.job}))}; })}); }
  if (p === "switches" && req.method === "GET"){ const off = await offKeys(env), last = (await db.prepare("SELECT k, t, res, url, ask, state, why FROM runs").all()).results; return out({ok: true, owner: isOwner(env, me.id), switches: SWITCHES.map(s => ({...s, on: !off.includes(s.k), last: last.find(r => r.k === s.k)}))}); }
  if (p === "styles" && req.method === "GET"){ await styleTimers(env); return out({ok: true, timers: (await db.prepare("SELECT k, at, state FROM styletimers ORDER BY at").all()).results, owner: isOwner(env, me.id), off: await offKeys(env), used: (await styleUse(db)).results, accounts: (await db.prepare("SELECT COUNT(*) AS n FROM users").first()).n}); }
  // the phone stat model: how many debug-camera photos are new since the last training (the Action trains at STATREC_AT), and its last run
  if (p === "statrec" && req.method === "GET"){
    const H = t => ({"Authorization": `Bearer ${t}`, "User-Agent": "damagecheck-admin", "X-GitHub-Api-Version": "2022-11-28", "Accept": "application/vnd.github+json"});
    let count = null, err = "";
    if (env.GH_TOKEN && env.DEBUG_REPO){
      try {
        const [tr, us] = await Promise.all([fetch(`https://api.github.com/repos/${env.DEBUG_REPO}/git/trees/HEAD?recursive=1`, {headers: H(env.GH_TOKEN)}),
          fetch(`https://raw.githubusercontent.com/${STATREC_REPO}/main/src/train/statrec/used.json`)]);
        if (!tr.ok) throw new Error("GitHub " + tr.status);
        const paths = ((await tr.json()).tree || []).map(x => x.path), used = new Set(us.ok ? await us.json() : []);
        const labelled = new Set(paths.map(x => (x.match(/^reports\/([^/]+_debug\d+)\/labels\.json$/) || [])[1]).filter(Boolean));
        count = paths.filter(x => { const m = x.match(/^reports\/([^/]+_debug\d+)\/photo-[^/]+$/); return m && labelled.has(m[1]) && !used.has(m[1]); }).length;
      } catch (e) { err = String(e.message || e); }
    } else err = "GH_TOKEN / DEBUG_REPO missing in the login Worker";
    let last = null;
    try { const r = await fetch(`https://api.github.com/repos/${STATREC_REPO}/actions/workflows/statrec.yml/runs?per_page=1`, {headers: env.STATREC_TOKEN ? H(env.STATREC_TOKEN) : {"User-Agent": "damagecheck-admin"}});
      const x = r.ok ? ((await r.json()).workflow_runs || [])[0] : null; if (x) last = {t: Date.parse(x.created_at), status: x.status, result: x.conclusion, url: x.html_url, manual: x.event === "workflow_dispatch"};
      // a run that's going: which step it is on (for the progress line on the admin page)
      if (x && x.status !== "completed"){ const j = await fetch(x.jobs_url, {headers: env.STATREC_TOKEN ? H(env.STATREC_TOKEN) : {"User-Agent": "damagecheck-admin"}});
        const jobs = j.ok ? (await j.json()).jobs || [] : [], steps = jobs.flatMap(q => q.steps || []), cur = steps.find(q => q.status === "in_progress");
        last.step = cur ? cur.name : ""; last.stepN = steps.filter(q => q.status === "completed").length; last.steps = steps.length; } } catch (e) {}
    let claude = null; try { claude = await db.prepare("SELECT t, url FROM statrec_fires ORDER BY t DESC LIMIT 1").first(); } catch (e) {}
    return out({ok: true, count, at: STATREC_AT, err, canStart: !!(env.STATREC_TOKEN || env.CLAUDE_ROUTINE_TOKEN) && isOwner(env, me.id), byClaude: !!env.CLAUDE_ROUTINE_TOKEN, claude, owner: isOwner(env, me.id), last});
  }
  if (p === "audit" && req.method === "GET") return out({ok: true, audit: (await db.prepare("SELECT * FROM audit ORDER BY t DESC LIMIT 200").all()).results});
  if ((p === "flagged" || p === "names") && req.method === "GET"){
    // from the private debug repo, read only: the hostile notes the scanner task wrote down, and the list of processed reports
    if (!env.GH_TOKEN || !env.DEBUG_REPO) return out({ok: true, setup: false, list: []});
    const get = f => debugFile(env, f);
    if (p === "names"){   // names that are probably misread (names.json, made by Claude: [{ids, read, to, why}]), without those already corrected or left as they are, and without the sure ones (fixNames does those); other = the scan of the right name closest in time
      let N = []; try { N = JSON.parse(await get("names.json") || "[]"); } catch (e) { return out({ok: false, error: "names.json can't be read"}, 502); }
      N = N.filter(n => !n.sure); const rows = new Map((await db.prepare(REP + " WHERE id IN (SELECT value FROM json_each(?)) AND namok IS NULL").bind(JSON.stringify(N.flatMap(n => n.ids))).all()).results.map(r => [r.id, withFault(r)])), list = [];
      for (const n of N){ const S = n.ids.map(i => rows.get(i)).filter(r => r && r.char.toLowerCase() === n.read.toLowerCase()).sort((a, b) => b.t - a.t); if (!S.length || n.read === n.to) continue;
        list.push({...n, ids: S.map(r => r.id), scan: S[0], other: n.to && withFault(await db.prepare(REP + " WHERE kind = 'stats' AND LOWER(char) = LOWER(?) ORDER BY ABS(t - ?) LIMIT 1").bind(n.to, S[0].t).first() || {}) || null}); }
      return out({ok: true, list});
    }
    const [flagged, scans] = await Promise.all([get("reports/flagged.txt"), get("reports/scans.txt")]);
    return out({ok: true, setup: true, repo: env.DEBUG_REPO, flagged, scans});
  }
  if (p === "announcements" && req.method === "GET"){
    const list = (await db.prepare("SELECT id, data FROM announcements ORDER BY made DESC").all()).results.map(r => { const d = JSON.parse(r.data); if (d.ask) delete d.ask.key; return {id: r.id, ...d}; });
    return out({ok: true, list, owner: isOwner(env, me.id), claude: !!(env.CLAUDE_ANNOUNCE_TOKEN && ANN_ROUTINE)}); }
  if (p === "action" && req.method === "POST"){
    let b; try { b = await req.json(); } catch (e) { return out({ok: false, error: "bad json"}, 400); }
    const a = String(b.action || ""), id = String(b.id || "");
    if (a === "nameok"){ await db.prepare("UPDATE reports SET namok = 1 WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify((Array.isArray(b.reports) ? b.reports : []).slice(0, 100).map(String))).run(); await log(a, b.reports && b.reports[0]); return out({ok: true}); }
    if (a === "delreport"){ await db.prepare("DELETE FROM reports WHERE id = ?").bind(String(b.report || "")).run(); await log(a, b.report); return out({ok: true}); }
    if (a === "delchar"){   // a character off the ranking: all its scans, its page and its levels. An account that saved it keeps it
      const name = String(b.char || "").toLowerCase(), n = name && (await db.prepare("DELETE FROM reports WHERE LOWER(char) = ? AND kind IN ('stats', 'equip')").bind(name).run()).meta.changes; if (!n) return out({ok: false, error: "no such character"}, 404);
      await db.batch(["chars", "charlevels"].map(t => db.prepare(`DELETE FROM ${t} WHERE name = ?`).bind(name))); await log(a, b.char, n + " scans"); return out({ok: true}); }
    if (a === "unmark"){ if (!id) return out({ok: false, error: "bad request"}, 400); await db.prepare("INSERT OR REPLACE INTO pclear (user, t) VALUES (?, ?)").bind(id, now).run(); await log(a, id, "flag in the party finder taken away"); return out({ok: true, pmarks: await pRemark(env, [id])}); }
    if (a === "request"){   // judge a suggestion, move it to another topic, or write to its sender (reply), alone or together; drop: take one of our messages back; read: their answers up to this one were read. Already thanked stays thanked: never twice
      const rid = String(b.request || ""), topic = b.topic !== undefined, status = b.status !== undefined, text = plain(b.reply, 2000), set = [];
      if (!(topic || status || text || b.drop || b.read) || status && !["new", "accepted", "declined"].includes(b.status)) return out({ok: false, error: "bad request"}, 400);
      const r = await db.prepare("SELECT user, site, topic, status, about FROM suggestions WHERE id = ?").bind(rid).first(); if (!r) return out({ok: false, error: "no such suggestion"}, 404);
      if (topic && !(r.site === "quester" ? QUESTER_PARTS : TOPICS).some(x => x[0] === b.topic)) return out({ok: false, error: "bad request"}, 400);
      if (text && !r.user) return out({ok: false, error: "sent without logging in, so there is no inbox"}, 400);
      if (b.read){ await db.prepare("UPDATE letters SET readt = ? WHERE sugg = ? AND admin = 0 AND readt IS NULL AND id <= ?").bind(now, rid, +b.read || 0).run(); return out({ok: true}); }
      if (topic) set.push(["topic", b.topic]);
      if (status) set.push(["status", b.status], ["decided", b.status === "new" ? null : now]);
      const Q = []; if (set.length) Q.push(db.prepare(`UPDATE suggestions SET ${set.map(x => x[0] + " = ?").join(", ")} WHERE id = ?`).bind(...set.map(x => x[1]), rid));
      if (text) Q.push(db.prepare("INSERT INTO letters (sugg, admin, msg, t) VALUES (?, 1, ?, ?)").bind(rid, text, now));
      if (r.topic === "api" && r.user && b.status === "accepted" && r.status !== "accepted") Q.push(db.prepare("INSERT INTO letters (sugg, admin, msg, t) VALUES (?, 1, ?, ?)").bind(rid, "Your request for an API key is approved. Make your key on https://damagecheck.it/api/", now));
      if (b.drop) Q.push(db.prepare("DELETE FROM letters WHERE id = ? AND sugg = ? AND admin = 1").bind(+b.drop || 0, rid));
      await db.batch(Q);
      await log(a, rid, [topic && "topic: " + b.topic, status && b.status, text && "message sent", b.drop && "message taken back"].filter(Boolean).join(", "));
      const pmarks = set.length && r.topic === "party" ? await pRemark(env, [r.about, r.user]) : undefined;
      return out({ok: true, ...Object.fromEntries(set), pmarks, letters: (await db.prepare("SELECT * FROM letters WHERE sugg = ? ORDER BY id").bind(rid).all()).results});
    }
    if (a === "fill"){   // the button on the Ranking tab: called again and again until left = 0. first: only counts, and will also ask again for the names ClassicRank didn't know
      if (b.first){ await db.prepare("DELETE FROM charmiss WHERE name != ''").run(); await log(a, "", "older characters taken over by hand"); }
      return out({ok: true, ...await fillChars(env, null, b.first ? "count" : true)});
    }
    if (a === "fixscan"){   // correct the values (vals) and/or the name of a scan, or take both back (neither). What was scanned stays in vals and readas. A correction counts as right
      const V = b.vals, id = String(b.report || ""), row = await db.prepare(`SELECT r.id, r.char, r.readas, r.user, r.t, r.vals, r.fix FROM reports r WHERE r.id = ? AND ${REAL}`).bind(id).first(); if (!row) return out({ok: false, error: "no such scan"}, 404);
      if (b.name && !charName(b.name)) return out({ok: false, error: "a name has 3 to 12 letters and digits"}, 400);
      if (V && (!/^[a-z]{4,14}$/.test(V.job) || !(cNum(V.level, 200) >= 1) || ["str", "dex", "int", "luk"].some(k => cNum(V[k]) === undefined))) return out({ok: false, error: "job, level, STR, DEX, INT and LUK are needed"}, 400);
      const to = b.name || !V && row.readas; if (to && to !== row.char){ await renameScan(db, row, to, !b.name); await nameKeep(db, to); await log("namescan", to, "was " + row.char); row.char = to; await fixPages(db); }
      if (b.name && !V) return out({ok: true});
      const fix = V ? JSON.stringify({...JSON.parse(row.vals), ...Object.fromEntries(["job", "level", "expPct", ...RKEYS.map(x => x[1])].filter(k => k in V).map(k => [k, plain(V[k], 14)])), scanLevel: String(Math.round(V.level))}) : null, s = readScan(row.vals, fix), name = row.char.toLowerCase(), was = readScan(row.vals);
      await db.prepare("UPDATE reports SET fix = ? WHERE id = ?").bind(fix, id).run();
      // its page, when this is the scan the page is made of
      const last = await db.prepare(`SELECT r.id FROM reports r WHERE LOWER(r.char) = ? AND ${REAL} ORDER BY r.t DESC LIMIT 1`).bind(name).first();
      if (last.id === id && s.lv){ await db.batch([
        db.prepare("DELETE FROM charlevels WHERE name = ? AND level = ? AND t >= ?").bind(name, was.lv, row.t - 6e5),
        db.prepare("UPDATE chars SET level = ?1, job = ?2, lvby = ?3, fault = ?4, score = NULL, data = json_set(data, '$.st', json(?5), '$.exp', ?6) WHERE name = ?7 AND t >= ?8 - 600000").bind(s.lv, s.job, s.by, s.fault, JSON.stringify(s.st), s.exp ?? null, name, row.t),
        ...(s.fault ? [] : [db.prepare("INSERT OR IGNORE INTO charlevels (world, name, level, t) SELECT world, name, level, ?2 FROM chars WHERE name = ?1 AND t >= ?2 - 600000").bind(name, row.t)])]); }
      await log(a, row.char, V ? `Lv ${s.lv}, ${s.job}` : "correction taken back"); return out({ok: true});
    }
    if (a === "claude") return await askClaude(b, env, me, out, log);
    if (a === "announce") return await announce(b, env, me, out, log);
    if (a === "borderoff"){   // take a border off the site for everyone, or put it back: kept with the switches, so /online tells the page
      if (!/^[a-z]{2,20}$/.test(b.border) || typeof b.on !== "boolean") return out({ok: false, error: "no such border"}, 400);
      const k = "border-" + b.border; await (b.on ? db.prepare("DELETE FROM offswitches WHERE k = ?").bind(k) : db.prepare("INSERT OR IGNORE INTO offswitches (k, t) VALUES (?, ?)").bind(k, now)).run();
      await log(a, b.border, b.on ? "on" : "off"); return out({ok: true});
    }
    if (a === "statrec"){   // start the training now, whatever the count: the Claude task when its token is there, else the Action statrec.yml
      if (!isOwner(env, me.id)) return out({ok: false, error: "only an owner can start the training"}, 403);
      if (env.CLAUDE_ROUTINE_TOKEN){
        const r = await fetch(`https://api.anthropic.com/v1/claude_code/routines/${STATREC_ROUTINE}/fire`, {method: "POST",
          headers: {"Authorization": `Bearer ${env.CLAUDE_ROUTINE_TOKEN}`, "anthropic-version": "2023-06-01", "Content-Type": "application/json"},
          body: JSON.stringify({text: `Started from the admin page by ${me.name || me.id}.`})});
        const j = await r.json().catch(() => ({}));
        if (!r.ok) return out({ok: false, error: "Claude: " + ((j.error && j.error.message) || r.status)}, 502);
        await db.prepare("CREATE TABLE IF NOT EXISTS statrec_fires (t INTEGER, url TEXT)").run();
        await db.prepare("INSERT INTO statrec_fires (t, url) VALUES (?, ?)").bind(now, String(j.claude_code_session_url || "")).run();
        await log(a, "claude", "started by hand"); return out({ok: true, claude: true, url: j.claude_code_session_url || ""});
      }
      if (!env.STATREC_TOKEN) return out({ok: false, error: "STATREC_TOKEN is not set up yet"}, 400);
      const r = await fetch(`https://api.github.com/repos/${STATREC_REPO}/actions/workflows/statrec.yml/dispatches`, {method: "POST",
        headers: {"Authorization": `Bearer ${env.STATREC_TOKEN}`, "User-Agent": "damagecheck-admin", "X-GitHub-Api-Version": "2022-11-28", "Accept": "application/vnd.github+json", "Content-Type": "application/json"},
        body: JSON.stringify({ref: "main", inputs: {force: "true"}})});
      if (r.status !== 204) return out({ok: false, error: "GitHub " + r.status}, 502);
      await log(a, "statrec.yml", "started by hand"); return out({ok: true});
    }
    if (a === "spot"){ if (!isOwner(env, me.id)) return out({ok: false, error: "only an owner can change ads"}, 403); return await spotEdit(b, env, out, log); }
    if (a === "banner"){   // take a custom banner off: gone for the player too, and it doesn't come back
      if (!isOwner(env, me.id)) return out({ok: false, error: "only an owner can judge or remove a banner"}, 403);
      if (typeof b.yes === "boolean"){ const r = await bannerJudge(env, id, b.yes, out); if (r.ok) await log(a, id, b.yes ? "approved" : "declined"); return r; }
      const r = await db.prepare("UPDATE banners SET state = 'gone' WHERE id = ? AND state = 'done'").bind(id).run(); if (!r.meta.changes) return out({ok: false, error: "no such banner"}, 404);
      await db.prepare("DELETE FROM bannerpics WHERE id = ?").bind(id).run(); await log(a, id, "removed"); return out({ok: true}); }
    if (a === "donation") return await kofiJudge(env, b, out, log);   // every admin may (Niels)
    if (a === "kofi"){
      if (!isOwner(env, me.id)) return out({ok: false, error: "only an owner can link Ko-fi"}, 403); const k = String(b.token || "").trim(); if (!/^[\w-]{16,80}$/.test(k)) return out({ok: false, error: "that is not a token"}, 400);
      await db.prepare("INSERT OR REPLACE INTO hub86 (k, data, t) VALUES ('kofi', ?, ?)").bind(await sha(k), now).run(); await log(a, "", "token filled in"); return out({ok: true});
    }
    if (a === "styletimer"){   // at = the moment, on = what happens then; on null = this timer goes away
      if (!isOwner(env, me.id)) return out({ok: false, error: "only an owner can set a timer"}, 403);
      if (!STYLE_KEY.test(b.k) || !Number.isInteger(b.at) || ![true, false, null].includes(b.on)) return out({ok: false, error: "bad timer"}, 400);
      if (b.on !== null && !(b.at > now && b.at < now + 2 * 366 * 864e5)) return out({ok: false, error: "pick a moment in the future, at most two years ahead"}, 400);
      await (b.on === null ? db.prepare("DELETE FROM styletimers WHERE k = ? AND at = ?").bind(b.k, b.at) : db.prepare("INSERT OR REPLACE INTO styletimers (k, at, state) VALUES (?, ?, ?)").bind(b.k, b.at, b.on ? 1 : 0)).run();
      await log(a, b.k, (b.on === null ? "removed" : b.on ? "on" : "off") + " at " + new Date(b.at).toISOString()); return out({ok: true});
    }
    if (a === "switch"){
      if (!isOwner(env, me.id)) return out({ok: false, error: "only an owner can switch actions"}, 403);
      const s = STYLE_KEY.test(b.k) ? {k: b.k} : SWITCHES.find(x => x.k === b.k); if (!s || typeof b.on !== "boolean") return out({ok: false, error: "no such action"}, 400);
      await (b.on ? db.prepare("DELETE FROM offswitches WHERE k = ?").bind(s.k) : db.prepare("INSERT OR IGNORE INTO offswitches (k, t) VALUES (?, ?)").bind(s.k, now)).run();
      await log(a, s.k, b.on ? "on" : "off"); return out({ok: true});
    }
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
    if (a === "medal" || a === "border"){   // give or take a rank of a medal (rank = what it becomes), or unlock a border (on; false takes that back) for one account. Kept in medals.fix, apart from what the player earned: devices keep sending that
      const k = String(b.k || ""), name = plain(b.name, 40) || k; if (!/^[a-z]{2,10}$/.test(k) || !(a === "medal" ? [0, 1, 2, 3, 4].includes(b.rank) : typeof b.on === "boolean")) return out({ok: false, error: "bad request"}, 400);
      if (!await db.prepare("SELECT 1 FROM users WHERE id = ?").bind(id).first()) return out({ok: false, error: "no account"}, 404);
      await db.prepare("INSERT OR IGNORE INTO medals (user, code, data, t) VALUES (?, ?, '{}', ?)").bind(id, rand(8), now).run();
      const r = await db.prepare("SELECT data, fix FROM medals WHERE user = ?").bind(id).first(), {min = {}, max = {}, give = []} = JSON.parse(r.fix || "{}"), f = {min, max, give};
      if (a === "border") f.give = [...give.filter(x => x !== k), ...(b.on ? [k] : [])];
      else { const got = ((JSON.parse(r.data).got || {})[k] || []).length; delete f.min[k]; delete f.max[k]; if (b.rank !== got) f[b.rank > got ? "min" : "max"][k] = b.rank; }
      await db.prepare("UPDATE medals SET fix = ? WHERE user = ?").bind(JSON.stringify(f), id).run();
      await log(a, id, `${name}: ${a === "border" ? b.on ? "unlocked" : "locked again" : b.rank ? "rank " + b.rank : "none"}`); return out({ok: true, fix: f});
    }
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
      // the name goes to its scans in the ranking too, but only one an admin put there (now or earlier), never one the player typed
      const was = String(old.charName || "").toLowerCase(), named = charName(S.charName) && (changed.includes("charName") || !changed.includes("charPic") && await db.prepare("SELECT 1 FROM audit WHERE action = 'setchar' AND target = ? AND detail LIKE '%charName%'").bind(id).first());
      const scans = !named ? [] : (await db.prepare(`SELECT id, char, readas, user, kind, t, vals, fix FROM reports WHERE id IN (SELECT id FROM reports WHERE user = ?1 AND LOWER(char) = ?2 AND kind IN ('stats', 'equip') UNION SELECT r.id FROM ${SAVED_SCANS} AND a.user = ?1 AND (a.cur OR LOWER(r.char) = ?2)) AND char != ?3 ORDER BY t DESC`).bind(id, was, S.charName).all()).results;
      d.S = S; d.t = now; const t = JSON.stringify(d); if (t.length > MAX_DATA) return out({ok: false, error: "too big"}, 413);
      await db.prepare("UPDATE users SET data = ?, updated = ? WHERE id = ?").bind(t, now, id).run();
      // the newest scan of each old name takes the page along, the others only need the name
      const lead = scans.filter((r, i) => r.kind === "stats" && scans.findIndex(x => x.kind === "stats" && x.char.toLowerCase() === r.char.toLowerCase()) === i);
      if (scans.length) await db.prepare("UPDATE reports SET readas = COALESCE(readas, char), char = ? WHERE id IN (SELECT value FROM json_each(?))").bind(S.charName, JSON.stringify(scans.filter(r => !lead.includes(r)).map(r => r.id))).run();
      for (const r of lead) await renameScan(db, {...r, owner: id}, S.charName);
      if (named){ await nameKeep(db, S.charName); await fixPages(db); }
      await log(a, id, (changed.length ? "changed: " + changed.join(", ") : "no changes") + (scans.length ? `. Name of ${scans.length} scans: ${[...new Set(scans.map(r => r.char))].join(", ")} → ${S.charName}` : "")); return out({ok: true, updated: now});
    }
    if (a === "delete"){
      await db.batch([db.prepare("DELETE FROM sessions WHERE user = ?").bind(id), db.prepare("DELETE FROM users WHERE id = ?").bind(id), db.prepare("DELETE FROM admins WHERE id = ?").bind(id), ...forget(env, id),
        ...(b.reports ? [db.prepare("DELETE FROM reports WHERE user = ?").bind(id)] : [])]); await partyForget(env, id);
      await log(a, id, b.reports ? "with reports" : ""); return out({ok: true});
    }
    if (a === "ban"){
      const u = await db.prepare("SELECT name FROM users WHERE id = ?").bind(id).first(), reason = String(b.reason || "").slice(0, 200);
      await db.batch([db.prepare("INSERT INTO bans (id, name, reason, t) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET reason = excluded.reason").bind(id, u ? u.name : String(b.name || "").slice(0, 40), reason, now),
        db.prepare("DELETE FROM sessions WHERE user = ?").bind(id), db.prepare("DELETE FROM admins WHERE id = ?").bind(id)]); await partyForget(env, id);   // a banned admin is no admin any more
      await log(a, id, reason); return out({ok: true});
    }
    if (a === "unban"){ await db.prepare("DELETE FROM bans WHERE id = ?").bind(id).run(); await log(a, id); return out({ok: true}); }
    return out({ok: false, error: "unknown action"}, 400);
  }
  return out({ok: false, error: "not found"}, 404);
}

/* ---------- Niels's Telegram bot: a message for every big event, a daily summary, and answers to his commands ----------
   Only his chat (TG_CHAT) gets messages and answers; anybody else who writes to the bot gets nothing. Telegram proves a call to /telegram is its own with
   the secret we gave it in setWebhook (a hash of the token, worked out the same way by the "Deploy workers" Action). The commands only read, never change.
   Whatever a player wrote is shown as plain text (no formatting, links made unclickable): it is information, never a command.
   The admin switch "whatsapp" (its old key, label Telegram messages) stops all messages, the tg-<kind> switches one kind each (TG_KINDS); commands keep working. */
const tgOn = env => !!(env.TG_TOKEN && /^-?\d{3,20}$/.test(String(env.TG_CHAT || "").trim()));
const tgText = (v, n) => plain(v, n).replace(/\n{3,}/g, "\n\n").replace(/(https?):\/\//gi, "$1[:]//").replace(/(\[:\]\/\/)(\S+)/g, (m, a, b) => a + b.replace(/\./g, "[.]")).replace(/www\./gi, "www[.]");
const tgSecret = async env => (await sha("tg" + env.TG_TOKEN)).slice(0, 40);
async function tg(env, text, kind){
  if (!tgOn(env)) return;
  try { const off = await offKeys(env); if (off.includes("whatsapp") || off.includes("tg-" + kind)) return; } catch (e) {}
  await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {method: "POST", headers: {"Content-Type": "application/json"},
    body: JSON.stringify({chat_id: String(env.TG_CHAT).trim(), text: String(text).slice(0, 4000), link_preview_options: {is_disabled: true}})}).catch(e => console.log("tg", e.message));
}
// midnight in the Netherlands, for "today"
const nlDay = t => { const s = new Date(t).toLocaleString("sv-SE", {timeZone: "Europe/Amsterdam"}), off = Math.round((Date.parse(s.replace(" ", "T") + "Z") - t) / 6e4) * 6e4;
  return {start: Date.parse(s.slice(0, 10) + "T00:00:00Z") - off, date: s.slice(0, 10)}; };
const nlTime = t => new Date(t).toLocaleString("en-GB", {timeZone: "Europe/Amsterdam", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
async function tgStats(env){
  const db = env.DB, now = Date.now(), d = nlDay(now), week = d.start - 6 * 864e5;
  const [r] = (await db.batch([db.prepare(`SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM users WHERE created >= ?1) AS newToday, (SELECT COUNT(*) FROM users WHERE created >= ?2) AS newWeek,
    (SELECT COUNT(*) FROM sessions WHERE expires > ?3) AS logins, (SELECT COUNT(*) FROM reports WHERE kind = 'stats') AS scans, (SELECT COUNT(*) FROM reports WHERE kind = 'stats' AND t >= ?1) AS scansToday,
    (SELECT COUNT(*) FROM reports WHERE kind = 'stats' AND t >= ?2) AS scansWeek, (SELECT COUNT(*) FROM chars) AS chars, (SELECT COUNT(*) FROM suggestions WHERE status = 'new') AS open,
    (SELECT COUNT(*) FROM suggestions WHERE t >= ?1 AND topic IS NOT 'kofi') AS suggToday, (SELECT COUNT(*) FROM reports WHERE kind = 'item' AND t >= ?1) AS fbToday, (SELECT COALESCE(SUM(eur), 0) FROM kofi WHERE t >= ?4) AS kofi`)
    .bind(d.start, week, now, monthStart(now))]))[0].results;
  const v = await db.prepare("SELECT data, t FROM hub86 WHERE k = 'visitors'").first().catch(() => null), vis = v && JSON.parse(v.data);
  const today = vis && vis.days ? vis.days[d.date] : null;
  return [`📅 Today (${d.date})`, `👥 Visitors: ${today != null ? today : "?"}${vis && vis.tot && vis.tot["7"] != null ? ` · 7 days: ${vis.tot["7"]}` : ""}${v ? ` (counted ${nlTime(v.t)})` : ""}`,
    `🆕 New accounts: ${r.newToday} · 7 days: ${r.newWeek}`, `📸 Stat scans: ${r.scansToday} · 7 days: ${r.scansWeek}`, `💬 Item feedback: ${r.fbToday} · requests: ${r.suggToday}`, "",
    `In all: ${r.users} accounts (${r.logins} logged in), ${r.chars} characters, ${r.scans} scans`, `📥 Open requests: ${r.open}`, `☕ Ko-fi this month: €${Math.round(r.kofi)} of €${COST}`].join("\n");
}
const TG_HELP = "Commands:\n/stats – today and totals\n/test – one sample of every kind of message, to see which arrive\n/requests – the open requests\n/feedback – the last item feedback comments\n/users – the newest accounts\n/user <name> – find an account\n/switches – what is switched off\n/help – this list";
async function tgAnswer(env, text){
  const db = env.DB, [cmd, ...rest] = text.trim().split(/\s+/), arg = rest.join(" ").slice(0, 40), c = cmd.toLowerCase().replace(/@\w+$/, "");
  if (c === "/start" || c === "/help") return TG_HELP;
  if (c === "/stats" || c === "/today") return await tgStats(env);
  if (c === "/daily"){ await tg(env, "🌙 Daily summary (asked now)\n\n" + await tgStats(env), "daily"); return "Sent the daily summary as a message (if Telegram messages and Daily summary are on)."; }
  if (c === "/test"){
    const off = await offKeys(env); if (off.includes("whatsapp")) return "⛔ Telegram messages is switched OFF on the admin page (Actions), so no message is sent. Switch it on there: https://damagecheck.it/admin.html#actions";
    for (const [k, name] of TG_KINDS.filter(([k]) => k !== "comments" && !off.includes("tg-" + k))) await tg(env, `🧪 Test: ${name}`, k);
    const no = TG_KINDS.filter(([k]) => off.includes("tg-" + k)).map(x => x[1]);
    return `Sent a test message for every kind that is on.${no.length ? " Off: " + no.join(", ") + "." : ""} Feedback comments come from the other Worker: send one on the site to test them.`;
  }
  if (c === "/requests"){
    const {results} = await db.prepare("SELECT uname, sender, msg, topic, site, t FROM suggestions WHERE status = 'new' ORDER BY t DESC LIMIT 6").all();
    const n = (await db.prepare("SELECT COUNT(*) AS n FROM suggestions WHERE status = 'new'").first()).n;
    return results.length ? `📥 ${n} open request${n === 1 ? "" : "s"}${n > 6 ? ", newest 6" : ""}:\n\n` + results.map(r => `• ${nlTime(r.t)} · ${tgText(r.uname || r.sender || "not logged in", 40)} · ${r.site}/${r.topic}\n“${tgText(r.msg, 200)}”`).join("\n\n") + "\n\nAnswer them on the admin page: https://damagecheck.it/admin.html" : "📥 No open requests.";
  }
  if (c === "/feedback"){
    const {results} = await db.prepare("SELECT name, slot, item, reason, note, t FROM reports WHERE kind = 'item' AND COALESCE(note, '') != '' ORDER BY t DESC LIMIT 6").all();
    return results.length ? "💬 Last item feedback:\n\n" + results.map(r => `• ${nlTime(r.t)} · ${tgText(r.name || "?", 40)} · ${tgText(r.slot || "item", 12)}: ${tgText(r.item || "?", 60)}${r.reason ? " · " + tgText(r.reason, 40) : ""}\n“${tgText(r.note, 200)}”`).join("\n\n") : "💬 No item feedback with a comment yet.";
  }
  if (c === "/users"){
    const {results} = await db.prepare("SELECT id, name, created FROM users ORDER BY created DESC LIMIT 8").all();
    return "🆕 Newest accounts:\n" + results.map(u => `• ${nlTime(u.created || 0)} · ${tgText(u.name, 40)} (${u.id})`).join("\n");
  }
  if (c === "/user"){
    if (arg.length < 2) return "Type a name after it, e.g. /user Thranduil";
    const q = "%" + arg.replace(/[%_]/g, "") + "%", {results} = await db.prepare(`SELECT u.id, u.name, u.created, (SELECT COUNT(*) FROM chars WHERE user = u.id) AS chars, (SELECT COUNT(*) FROM reports WHERE user = u.id AND kind = 'stats') AS scans,
      (SELECT MAX(expires) FROM sessions WHERE user = u.id) AS seen, EXISTS (SELECT 1 FROM bans WHERE id = u.id) AS banned FROM users u WHERE u.name LIKE ?1 OR u.id = ?2 OR u.id IN (SELECT user FROM chars WHERE name LIKE ?1) LIMIT 5`).bind(q, arg).all();
    return results.length ? results.map(u => `👤 ${tgText(u.name, 40)} (${u.id})${u.banned ? " · BANNED" : ""}\nSince ${nlTime(u.created || 0)} · ${u.chars} characters · ${u.scans} scans${u.seen ? ` · last login ${nlTime(u.seen - SESSION_DAYS * 864e5)}` : ""}`).join("\n\n") : "Nobody found with that name.";
  }
  if (c === "/switches"){ const off = await offKeys(env); return off.length ? "Switched off: " + off.map(k => (SWITCHES.find(x => x.k === k) || {name: k}).name).join(", ") : "Everything is switched on."; }
  return "I only know these.\n\n" + TG_HELP;
}
async function telegram(req, env){
  const ok = new Response("ok");
  if (!tgOn(env) || req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== await tgSecret(env)) return new Response("not allowed", {status: 403});
  const t = await req.text(); let u; if (t.length < 20000) try { u = JSON.parse(t); } catch (e) {}
  const m = u && u.message; if (!m || !m.chat || String(m.chat.id) !== String(env.TG_CHAT).trim() || typeof m.text !== "string") return ok;   // not Niels: no answer at all
  let text; try { text = await tgAnswer(env, m.text); } catch (e) { text = "That didn't work: " + String(e.message || e).slice(0, 100); }
  // the answer goes back in the reply to Telegram's call: no second request
  return new Response(JSON.stringify({method: "sendMessage", chat_id: m.chat.id, text: text.slice(0, 4000), link_preview_options: {is_disabled: true}}), {headers: {"Content-Type": "application/json"}});
}
