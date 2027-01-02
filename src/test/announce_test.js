// Announcements: the Worker (who may change what, Claude's one-time key), the admin page and the notice on the site, against a throwaway database.
// Against the built index.html in the repo root. Needs miniflare@3 and playwright; run: node src/test/announce_test.js pc|tel|site [screenshot folder] (admin page on a computer, on a phone, the site itself; they can run at the same time)
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), PART = process.argv[2], OUT = process.argv[3], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2", css: "text/css"};
(async () => {
  let fired = [], refuse = false;
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", CLAUDE_ANNOUNCE_TOKEN: "tok"},
    outboundService: async q => { if (!q.url.startsWith("https://api.anthropic.com/")) return new Response("{}", {status: 404}); if (refuse) return Response.json({error: {message: "nope"}}, {status: 401});
      fired.push(JSON.parse((await q.json()).text)); return Response.json({claude_code_session_url: "https://claude.ai/code/x"}); }});
  const db = await mf.getD1Database("DB");
  for (const q of fs.readFileSync(path.join(R, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const T = {11111: "a".repeat(30), 22222: "b".repeat(30), 33333: "c".repeat(30)};
  for (const id in T){ await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'T', 0, 1)").bind(id).run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(T[id]).digest("base64url"), id, Date.now() + 1e7).run(); }
  const call = async (p, body, id, o = "https://damagecheck.it") => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {...(o ? {Origin: o} : {}), ...(id ? {Authorization: "Bearer " + T[id]} : {})}, body: body && JSON.stringify(body)})).json();
  const act = (op, id, x = {}, who = 11111) => call("/admin/action", {action: "announce", op, id, ...x}, who), pub = async () => (await call("/announcements")).list, stamp = async () => (await call("/online")).ann, one = async id => (await call("/admin/announcements", null, 11111)).list.find(a => a.id === id);
  await call("/online"); await db.prepare("INSERT INTO admins (id, name, by, t) VALUES ('33333', 'x', 'x', 1)").run();

  // only an owner changes something; an admin may look
  assert.equal((await act("new", "", {}, 22222)).error, "not allowed"); assert.match((await act("new", "", {}, 33333)).error, /only an owner/); assert.equal((await call("/admin/announcements", null, 33333)).owner, false);
  // the site's own ones
  assert((await act("on", "xmas", {on: false})).ok); assert.deepEqual((await pub()).map(a => [a.id, a.on]), [["xmas", false]]); assert.match((await act("delete", "xmas")).error, /part of the site/); assert(!(await act("ask", "xmas", {wish: "something"})).ok);
  // a new one: off, then text, for whom and when; junk is cleaned
  const {id} = await act("new"), s0 = await stamp(); assert.equal((await act("on", id, {on: true})).error, "it has no text yet");
  const conf = {title: "Hello <b>", text: "First & last", button: "Go", link: "javascript:alert(1)", who: "x", cls: ["thief", "x"], lvMin: "10", lvMax: 999, dev: "pc", secs: 1e9, from: 5, to: null};
  assert((await act("save", id, conf)).ok); let a = await one(id); assert.deepEqual([a.link, a.who, a.cls, a.lvMin, a.lvMax, a.dev, a.secs, a.on], ["", "all", ["thief"], 10, null, "pc", 0, false]);
  assert.match((await act("save", id, {...conf, from: 9, to: 8})).error, /ends before/); assert.match((await act("save", id, {...conf, lvMin: 9, lvMax: 8})).error, /below/); assert.equal((await pub()).length, 1); assert.notEqual(await stamp(), s0);
  // Claude: a key that works once, only for this one, and only for a clean look
  const look = {title: "Snow <i>sale</i>", text: "Line 1\nLine 2", button: "See it", html: '<div class="b"><h1>{{title}}</h1><p>{{text}}</p><span class="btn">{{button}}</span></div>', css: ".b{height:200px;background:#0a5;color:#fff}", w: 320}, send = x => call("/announce-look", x, null, "");
  refuse = true; assert.equal((await act("ask", id, {wish: "make it snow"})).error, "Claude: nope"); assert(!(await one(id)).ask); refuse = false;
  assert((await act("ask", id, {wish: "make it snow"})).ok); const {key} = fired[0]; assert.equal(fired[0].wish, "make it snow"); a = await one(id); assert(!a.ask.key && a.ask.url); assert(!JSON.stringify(await pub()).includes("snow"));
  assert.match((await send({...look, id, key: "x"})).error, /key/); assert.match((await send({...look, id: "xmas", key})).error, /key/);
  for (const html of ["<script>1</script>", '<img src=x onerror="1">', '<a href="javascript:1">', "<iframe>"]) assert.match((await send({...look, id, key, html: look.html + html})).error, /no scripts/);
  assert.match((await send({...look, id, key, css: "</style><b>"})).error, /css/); assert.match((await send({...look, id, key, html: "x"})).error, /needs/);
  assert((await send({...look, id, key})).ok); assert.match((await send({...look, id, key})).error, /key/); a = await one(id); assert.equal(a.title, look.title); assert(!a.next);
  await act("on", id, {on: true}); assert.equal((await pub()).length, 2);
  await act("ask", id, {wish: "now red please"}); assert.equal(fired[1].now.look.w, 320); assert((await send({...look, title: "Red", id, key: fired[1].key})).ok);
  assert.equal((await pub())[1].title, look.title); assert(!("next" in (await pub())[1]));      // people keep the old one until it is approved
  await act("drop", id); assert.equal((await one(id)).title, look.title); await act("ask", id, {wish: "now red please"}); await send({...look, title: "Red", id, key: fired[2].key}); await act("use", id); assert.equal((await pub())[1].title, "Red");
  console.log("worker ok");

  /* ---- in the browser ---- */
  const b = await chromium.launch(), page = async (o, setup) => { const c = await b.newContext(o); c.on("weberror", e => { console.log("ERR", e.error().message); process.exitCode = 1; });
    await c.route("**/*", async r => { const q = r.request(), u = new URL(q.url());
      if (u.hostname.startsWith("damagecheck-auth")){ if (q.method() === "OPTIONS") return r.fulfill({status: 204, headers: {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}});
        const x = await mf.dispatchFetch(q.url(), {method: q.method(), headers: {Origin: "https://damagecheck.it", ...(q.headers().authorization ? {Authorization: q.headers().authorization} : {})}, body: q.postData() || undefined}); return r.fulfill({status: x.status, body: await x.text(), headers: {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}}); }
      if (u.hostname !== "damagecheck.it") return r.abort();
      const p = path.join(R, u.pathname === "/" ? "index.html" : u.pathname); return fs.existsSync(p) ? r.fulfill({body: fs.readFileSync(p), contentType: mime[p.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status: 404}); });
    if (setup) await c.addInitScript(setup, T[11111]); return c.newPage(); };
  const shot = (p, n) => OUT && p.screenshot({path: `${OUT}/${n}.png`}), PC = {viewport: {width: 1440, height: 900}}, TEL = {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true};
  const PV = d => d.frameLocator("dialog iframe[title=Preview]");
  await act("save", id, {...look, title: "Snow <i>sale</i>", text: "Line 1\nLine 2", link: "#gear", pos: "middle"});
  for (const [n, o] of [["pc", PC], ["tel", TEL]].filter(x => x[0] === PART)){
    const p = await page({...o, deviceScaleFactor: 2}, t => { try { localStorage.setItem("dc_admin_v1", t); } catch (e) {} }); await p.goto("https://damagecheck.it/admin.html#announcements"); await p.waitForSelector("[data-anew]"); await p.waitForTimeout(500);
    assert.equal(await p.locator("#nav svg").count(), await p.locator("#nav button").count()); await shot(p, n + "-lijst");
    assert.equal(await p.locator('[data-ann="xmas"]').isChecked(), false);
    await p.click('[data-aopen="xmas"] .fold'); await PV(p).locator(".medpop.on").waitFor({state: "attached", timeout: 40000}); await p.waitForTimeout(1200); await shot(p, n + "-kerst"); assert.match(await PV(p).locator(".medpop b").innerText(), /Merry Christmas/);
    // a click in the preview does what it does for a visitor: for a border the All borders button flashes, and that opens the window on it
    const opens = async (k, g) => { await PV(p).locator(".medpop").click(); if (k !== "medal"){ const c = PV(p).locator(".mall.call"); await c.waitFor({timeout: 5000}); await p.waitForTimeout(400); await shot(p, n + "-flits-" + k); assert.equal(await PV(p).locator("#medalModal.open").count(), 0); assert.equal(await p.locator(".pv").evaluate(e => e.scrollTop), 0); await c.click(); } await PV(p).locator(`#medalModal.open ${g}`).waitFor({timeout: 5000}); await p.waitForTimeout(500); await shot(p, n + "-klik-" + k); }; await opens("xmas", '[data-glow="b-xmas"]');
    assert.equal(await PV(p).locator("#newUserBar").count(), 0); await p.click("dialog [data-x]");
    for (const [k, s] of [["border", ".medpop.gift"], ["medal", ".medpop"], ["thanks", ".dcthank"], ["update", ".updtoast"]]){ await p.click(`[data-aopen="${k}"] .fold`); await PV(p).locator(s).first().waitFor({state: "attached", timeout: 40000}); await p.waitForTimeout(400); await shot(p, n + "-" + k); if (k === "border") await opens(k, "[data-fall]"); if (k === "medal") await opens(k, '[data-glow="day"]'); await p.click("dialog [data-x]"); }
    await p.click(`[data-aopen="${id}"] .fold`); await PV(p).locator(".annpop.on").waitFor({state: "attached", timeout: 40000}); await p.waitForTimeout(900); await shot(p, n + "-eigen");
    assert.equal(await PV(p).frameLocator(".annpop iframe").locator("h1").innerText(), "Snow <i>sale</i>");
    await p.click("[data-cog]"); await p.waitForTimeout(200); await shot(p, n + "-instellen"); await p.selectOption("[name=dev]", "all"); await p.selectOption("[name=pos]", "top"); await p.fill("[name=secs]", "20"); await p.click("dialog form .btn.acc"); await p.waitForFunction(() => document.querySelectorAll("dialog").length === 1);
    assert.equal((await one(id)).pos, "top"); assert.equal((await one(id)).secs, 20); await p.waitForTimeout(900); assert.equal(await PV(p).locator(".annpop").getAttribute("data-pos"), "top");
    await p.click("dialog [data-x]"); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => sessionStorage.length), 0); await p.click("[data-anew]"); await p.waitForTimeout(200); await shot(p, n + "-nieuw");
    if (n === "pc"){ await p.fill("#awish", "a new year wish"); await p.click("[data-go=ask]"); await p.waitForSelector(".ast progress"); const v = await p.locator(".ast progress").evaluate(e => e.value); await p.waitForTimeout(2200); assert(await p.locator(".ast progress").evaluate(e => e.value) > v); await shot(p, n + "-bezig"); assert.equal(await p.locator(".ast a").count(), 0); const f = fired.at(-1); assert.equal(f.wish, "a new year wish"); await p.waitForTimeout(3000); await send({...look, title: "Happy 2027", id: f.id, key: f.key});
      await p.waitForFunction(() => document.querySelector("dialog h2").textContent === "Happy 2027", null, {timeout: 15000}); assert.equal(await p.locator(".ast progress").count(), 0);
      refuse = true; await p.fill("#awish2", "make it red"); await p.click("[data-ask]"); await p.waitForSelector(".ast progress"); await p.waitForFunction(() => !document.querySelector(".ast progress")); refuse = false;
      await act("delete", f.id); }
    await p.context().close();
  }
  if (PART !== "site"){ await b.close(); await mf.dispose(); return console.log(PART, "ok"); }
  // the site: shows once, for the right people, at the right time
  const visit = async (o = PC, setup) => { const p = await page(o, setup); await p.goto("https://damagecheck.it/"); await p.waitForTimeout(800); await p.locator("#welcomeClose").click().catch(() => {}); return p; }, seen = async p => { await p.waitForTimeout(5000); return p.locator(".annpop").count(); };
  const set = x => act("save", id, {...look, title: "Snow <i>sale</i>", ...x});
  await set({link: "#gear", pos: "left"}); let p = await visit(); await p.locator(".annpop.on").waitFor({timeout: 15000}); await p.waitForTimeout(600); await shot(p, "site-pc");
  assert.equal(await p.locator(".annpop iframe").evaluate(f => f.style.height), "200px"); await p.locator(".annhit").click(); await p.waitForTimeout(600); assert.match(p.url(), /#gear/); assert.equal(await p.locator(".annpop").count(), 0);
  await p.goto("https://damagecheck.it/"); await p.reload(); assert.equal(await seen(p), 0); await p.context().close();
  for (const [x, n] of [[{who: "in"}, 0], [{who: "admin"}, 0], [{who: "char"}, 0], [{cls: ["thief"]}, 0], [{dev: "phone"}, 0], [{from: Date.now() + 1e6}, 0], [{at: "scan"}, 0], [{who: "out", dev: "pc", to: Date.now() + 1e6}, 1]]){ await set(x); p = await visit(); assert.equal(await seen(p), n, JSON.stringify(x)); await p.context().close(); }
  await set({who: "admin"}); p = await visit(PC, t => { try { localStorage.setItem("dc_auth_v1", JSON.stringify({token: t, user: {id: "11111", name: "T", avatar: ""}})); } catch (e) {} }); await p.locator(".annpop.on").waitFor({timeout: 15000}); await p.context().close();
  await set({pos: "bottom"}); p = await visit({...TEL, deviceScaleFactor: 2}); await p.locator(".annpop.on").waitFor({timeout: 15000}); await p.waitForTimeout(600); await shot(p, "site-tel"); await p.locator(".annx").click(); await p.waitForTimeout(500); assert.equal(await p.locator(".annpop").count(), 0); await p.context().close();
  // from the notice: the button glows, then arrows lead to the border, which glows until a click on it or until the window closes
  const guided = async p => { const go = p.locator(".mall.call"), arrows = p.locator("#medalGuide"), glow = p.locator('#medalBody [data-glow="b-xmas"]'); await go.waitFor({timeout: 5000}); await p.waitForTimeout(400); await shot(p, "site-knop"); assert.equal(await p.locator("#medalModal.open").count(), 0); await go.click();
    await glow.waitFor(); assert(await arrows.isVisible()); await p.waitForTimeout(400); await shot(p, "site-pijlen"); await glow.evaluate(e => e.scrollIntoView({block: "end"})); await arrows.waitFor({state: "hidden", timeout: 3000}); await p.waitForTimeout(200); await shot(p, "site-border");
    await p.locator('#medalBody [data-frame="xmas"]').click(); assert.equal(await glow.count(), 0); assert.match(await p.locator('#medalBody [data-frame="xmas"]').innerText(), /Selected/); await p.click("[data-close=medalModal]"); assert.equal(await p.locator(".mall.call").count(), 0); };
  // the Christmas gift: its notice is off, the gift itself stays; on = there it is
  await act("on", id, {on: false});
  const gift = async () => { p = await visit(); await p.evaluate(() => { const k = Object.keys(localStorage).find(k => { try { return JSON.parse(localStorage[k]).ev; } catch (e) {} }), M = JSON.parse(localStorage[k]); M.ev.border = ["xmas"]; M.ev.xmas = ["won"]; window.__k = [k, JSON.stringify(M)]; });
    const kv = await p.evaluate(() => window.__k); await p.context().addInitScript(([k, v]) => { if (!localStorage.gift){ localStorage.gift = 1; localStorage.setItem(k, v); } }, kv); await p.reload(); await p.waitForTimeout(800); await p.locator("#welcomeClose").click().catch(() => {}); await p.waitForTimeout(4000); const m = p.locator(".medpop", {hasText: "Merry Christmas"}), n = await m.count(); if (n){ await m.click(); await guided(p); } await p.context().close(); return n; };
  assert.equal(await gift(), 0); await act("on", "xmas", {on: true}); assert.equal(await gift(), 1);
  await b.close(); await mf.dispose(); console.log("site ok");
})().catch(e => { console.error(e); process.exit(1); });
