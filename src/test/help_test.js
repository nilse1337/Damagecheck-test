// "Ask for help" in the inbox: the Worker (spam filter, limit, Telegram, the answer in the inbox) and the form on the site, against the built index.html.
// Cloudflare's Turnstile is played by this test. Needs miniflare@3 and playwright; run: node src/test/help_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2", css: "text/css"};
(async () => {
  const sent = [], used = new Set(), start = keys => new Miniflare({modules: true, script: fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"},
    bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", TG_TOKEN: "123:abc", TG_CHAT: "999", ...keys},
    outboundService: async q => {
      if (q.url.startsWith("https://api.telegram.org/")){ sent.push((await q.json()).text); return Response.json({ok: true}); }
      if (q.url === "https://challenges.cloudflare.com/turnstile/v0/siteverify"){ const b = await q.json(), ok = b.secret === "sec" && /^good/.test(b.response) && !used.has(b.response); used.add(b.response); return Response.json({success: ok}); }
      return new Response("{}", {status: 404}); }});
  const T = {11111: "a".repeat(30), 22222: "b".repeat(30)}, caller = mf => async (p, body, id) => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: "https://damagecheck.it", ...(id ? {Authorization: "Bearer " + T[id]} : {})}, body: body && JSON.stringify(body)})).json();
  const fill = async mf => { const db = await mf.getD1Database("DB");
    for (const q of fs.readFileSync(path.join(R, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
    for (const id in T){ await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'Tester', 0, 1)").bind(id).run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(T[id]).digest("base64url"), id, Date.now() + 1e7).run(); } return db; };
  // without the keys: nobody can ask
  const bare = start({}); await fill(bare); assert.equal((await caller(bare)("/help", {msg: "hi", token: "good"}, 22222)).error, "not set up"); await bare.dispose();

  const mf = start({TURNSTILE_SITEKEY: "site", TURNSTILE_SECRET: "sec"}), db = await fill(mf), call = caller(mf), ask = (msg, token) => call("/help", {msg, token}, 22222);
  assert.equal((await call("/help", {msg: "hi", token: "good"})).error, "not logged in"); assert.deepEqual(await call("/help", {}, 22222), {ok: true, sitekey: "site"});
  assert.equal((await ask("  ", "good0")).error, "no message"); for (const t of [undefined, "bad", {a: 1}]) assert.equal((await ask("spam", t)).error, "spam filter"); assert.equal(sent.length, 0);
  assert((await ask("My gear is gone, see https://evil.example", "good1")).ok); assert.match(sent[0], /^🆘 Tester asks for help \(Discord 22222\)/); assert(sent[0].includes("https[:]//evil[.]example"));
  assert.equal((await ask("again", "good1")).error, "spam filter");   // a proof works once
  // an admin answers it in the inbox; no "suggestion accepted" there and no thank-you
  const r = (await call("/admin/requests", null, 11111)).requests[0]; assert.deepEqual([r.topic, r.user, r.status], ["help", "22222", "new"]);
  assert((await call("/admin/action", {action: "request", request: r.id, status: "accepted", reply: "Look in your history"}, 11111)).ok);
  const talk = (await call("/inbox", {}, 22222)).talks[0]; assert.deepEqual([talk.status, talk.letters[0].msg], ["new", "Look in your history"]); assert.equal((await call("/thanks", {ids: [r.id]}, 22222)).thanks.length, 0);
  assert((await ask("two", "good2")).ok); assert((await ask("three", "good3")).ok); assert.equal((await ask("four", "good4")).error, "too many"); assert.equal(sent.length, 3);
  // switched off in the admin: no Telegram, still kept
  await db.prepare("UPDATE suggestions SET t = 1").run(); await db.prepare("INSERT INTO offswitches (k) VALUES ('tg-help')").run(); assert((await ask("quiet", "good5")).ok); assert.equal(sent.length, 3); await db.prepare("DELETE FROM offswitches").run(); await db.prepare("UPDATE suggestions SET t = 1").run();
  console.log("worker ok");

  /* ---- in the browser ---- */
  const b = await chromium.launch(), fake = `let n = 0; window.turnstile = {render: (el, o) => { window.__ts = o; const d = document.createElement("div"); d.style.cssText = "height:65px;border:1px solid #888;box-sizing:border-box;padding:20px"; d.textContent = "(Cloudflare Turnstile)"; document.querySelector(el).append(d); setTimeout(() => o.callback(), 50); return "w1"; }, getResponse: () => "goodsite" + location.hash + innerWidth + n, reset: () => { n++; setTimeout(() => window.__ts.callback(), 50); }};`;
  for (const [name, o] of [["pc", {viewport: {width: 1440, height: 950}}], ["telefoon", {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}]]){
    const c = await b.newContext({...o, deviceScaleFactor: 2}); c.on("weberror", e => { console.log("ERR", e.error().message); process.exitCode = 1; }); let loads = 0;
    await c.route("**/*", async r => { const q = r.request(), u = new URL(q.url());
      if (u.hostname === "challenges.cloudflare.com"){ loads++; return r.fulfill({body: fake, contentType: "text/javascript"}); }
      if (u.hostname.startsWith("damagecheck-auth")){ if (q.method() === "OPTIONS") return r.fulfill({status: 204, headers: {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}});
        const x = await mf.dispatchFetch(q.url(), {method: q.method(), headers: {Origin: "https://damagecheck.it", ...(q.headers().authorization ? {Authorization: q.headers().authorization} : {})}, body: q.postData() || undefined}); return r.fulfill({status: x.status, body: Buffer.from(await x.arrayBuffer()), headers: {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}}); }
      if (u.hostname !== "damagecheck.it") return r.abort();
      const p = path.join(R, u.pathname === "/" ? "index.html" : u.pathname); return fs.existsSync(p) ? r.fulfill({body: fs.readFileSync(p), contentType: mime[p.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status: 404}); });
    await c.addInitScript(t => { try { localStorage.setItem("dc_auth_v1", JSON.stringify({token: t, user: {id: "22222", name: "Tester", avatar: ""}})); } catch (e) {} }, T[22222]);
    const p = await c.newPage(), shot = n => OUT && p.screenshot({path: `${OUT}/${n}-${name}.png`}); await p.goto("https://damagecheck.it/"); await p.locator("#welcomeClose").click({timeout: 3000}).catch(() => {});
    await p.locator("[data-dc=menu]:visible").first().click(); await p.locator("[data-dc=inbox]:visible").first().click(); await p.locator(".inmsg").waitFor(); assert.equal(loads, 0);   // nothing of Cloudflare before you open it
    await shot("inbox"); await p.click("#helpAsk"); await p.waitForFunction(() => { const b = document.querySelector("#helpBox form .btn"); return b && !b.disabled; }); await p.fill("#helpBox textarea", "Help from " + name); await p.waitForTimeout(300); await shot("ask");
    const w = await p.evaluate(() => { const m = document.querySelector("#inboxModal .panel"); return m.scrollWidth - m.clientWidth; }); assert(w <= 1, "too wide: " + w);
    await p.click("#helpBox [data-foldup]"); await p.waitForFunction(() => document.querySelector("#helpBox").hidden); await p.click("#helpAsk"); assert.equal(await p.inputValue("#helpBox textarea"), "Help from " + name);   // folding keeps what you typed
    const n = sent.length; await p.click("#helpBox form .btn"); await p.waitForFunction(() => document.querySelector("#helpBox").hidden); assert.equal(sent.length, n + 1); assert(sent.at(-1).includes("Help from " + name)); assert.equal(loads, 1); await c.close();
  }
  await b.close(); await mf.dispose(); console.log("site ok");
})().catch(e => { console.error(e); process.exit(1); });
