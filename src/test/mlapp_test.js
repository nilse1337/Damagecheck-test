// The Maple Leaf phone app at the login Worker: what it may call, and that a login only returns to the app's own address.
// Needs miniflare@3; run: NODE_PATH=<folder with it> node src/test/mlapp_test.js
const {Miniflare, Response} = require("miniflare"), assert = require("assert"), fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../..");
(async () => {
  const net = async req => { const u = new URL(req.url); return new Response(JSON.stringify(u.pathname === "/api/oauth2/token" ? {access_token: "x"} : u.pathname === "/api/users/@me" ? {id: "22222", username: "ann"} : {}), {status: u.hostname === "discord.com" ? 200 : 404}); };
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(ROOT, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, outboundService: net, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "22222"}});
  const db = await mf.getD1Database("DB");
  for (const q of fs.readFileSync(path.join(ROOT, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const A = "https://a", WEB = "https://id-preview--40167adb-11d9-4980-8c57-88d1ea6ebba9.lovable.app", APP = "p40167adb11d949808c5788d1ea6ebba9://login", get = (p, headers = {}) => mf.dispatchFetch(A + p, {headers, redirect: "manual"});
  // the whole login: to Discord, back here, and on to the address it was asked for
  const login = async (back, code = "&code=1") => { const r = await get("/login?return=" + encodeURIComponent(back)); if (r.status !== 302) return null;
    const c = await get("/callback?state=" + encodeURIComponent(new URL(r.headers.get("Location")).searchParams.get("state")) + code, {Cookie: r.headers.get("Set-Cookie").split(";")[0]}); return c.headers.get("Location"); };
  const at = await login(APP); assert(at.startsWith(APP + "#dcauth="), at); const T = at.split("=")[1]; assert.equal(T.length, 43);
  assert.equal(await login(APP, ""), APP + "#dcauth=cancel"); assert((await login(WEB + "/login")).startsWith(WEB + "/login#dcauth=")); assert((await login("https://damagecheck.it/maple-leaf/")).startsWith("https://damagecheck.it/maple-leaf/#dcauth="));
  for (const bad of [WEB + "/", WEB + ".evil.it/login", "https://other.lovable.app/login", "p40167adb11d949808c5788d1ea6ebba9://evil", "p40167adb11d949808c5788d1ea6ebba9://login/x", "exp://1.2.3.4/--/login", "javascript:alert(1)", "https://evil.it/login"]) assert.equal(await login(bad), null, bad);
  // calls: only Maple Leaf and logging out, only with a login; everything else stays shut, also for an admin
  const call = async (p, origin, tok, method = "POST") => { const r = await mf.dispatchFetch(A + p, {method, headers: {...(origin ? {Origin: origin} : {}), ...(tok ? {Authorization: "Bearer " + tok} : {})}, body: method === "POST" ? '{"op":"me"}' : undefined}); return {st: r.status, cors: r.headers.get("Access-Control-Allow-Origin"), ...await r.json()}; };
  for (const o of ["", WEB]){ const r = await call("/social", o, T); assert(r.ok && Array.isArray(r.chars), JSON.stringify(r)); if (o) assert.equal(r.cors, WEB); assert.equal((await call("/social", o)).st, 401);
    for (const [p, m] of [["/me", "GET"], ["/data", "GET"], ["/admin/users", "GET"], ["/hop", "POST"], ["/account", "DELETE"]]){ const x = await call(p, o, T, m); assert.equal(x.st, 403, p); assert.notEqual(x.cors, WEB); } }
  for (const o of ["null", "https://evil.it", "https://other.lovable.app"]) assert.equal((await call("/social", o, T)).st, 403, o);
  assert.equal((await mf.dispatchFetch(A + "/social", {method: "OPTIONS", headers: {Origin: WEB}})).headers.get("Access-Control-Allow-Origin"), WEB);
  assert((await call("/logout", "", T)).ok); assert.equal((await call("/social", "", T)).st, 401);
  await mf.dispose(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
