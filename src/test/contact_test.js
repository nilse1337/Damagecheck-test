// The contact form (footer, Advertise, #contact): Telegram "Inbox, new message" and admin > Requests; an ad request: Telegram "Ad request" and Requests too.
// Needs miniflare@3 and playwright; run on the built site: node src/test/contact_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium, devices} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2", css: "text/css"};
(async () => {
  const sent = [], used = new Set(), mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"},
    bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", TG_TOKEN: "123:abc", TG_CHAT: "999", TURNSTILE_SITEKEY: "site", TURNSTILE_SECRET: "sec"},
    outboundService: async q => { if (q.url.startsWith("https://api.telegram.org/")){ sent.push((await q.json()).text); return Response.json({ok: true}); }
      if (q.url === "https://challenges.cloudflare.com/turnstile/v0/siteverify"){ const b = await q.json(), ok = b.secret === "sec" && /^good/.test(b.response) && !used.has(b.response); used.add(b.response); return Response.json({success: ok}); } return new Response("{}", {status: 404}); }});
  const db = await mf.getD1Database("DB"), T = {11111: "a".repeat(30), 22222: "b".repeat(30)};
  for (const q of fs.readFileSync(path.join(R, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  for (const id in T){ await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'Tester', 0, 1)").bind(id).run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(T[id]).digest("base64url"), id, Date.now() + 1e7).run(); }
  const call = async (p, body, id) => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: "https://nilse1337.github.io", ...(id ? {Authorization: "Bearer " + T[id]} : {})}, body: body && JSON.stringify(body)})).json();
  const reqs = () => call("/admin/requests", null, 11111);

  // ---- the server
  assert.deepEqual(await call("/suggest", {kind: "contact"}), {ok: true, sitekey: "site"}); for (const token of [undefined, "bad", {a: 1}]) assert.equal((await call("/suggest", {kind: "contact", msg: "Buy cheap mesos", token})).error, "spam filter");
  assert.equal((await call("/suggest", {kind: "contact", ad: true, msg: "What does it cost?", from: " ", token: "good9"})).error, "no sender"); assert.equal(sent.length, 0);
  await call("/suggest", {kind: "contact", ad: true, msg: "What does it cost?", from: "me#1", token: "good8"}); assert.match(sent.pop(), /^📢 Question about an ad\n/); await db.prepare("DELETE FROM suggestions").run(); await db.prepare("DELETE FROM suggrate").run();
  const id = (await call("/suggest", {kind: "contact", msg: "Can my guild get a discount?", token: "good1"}, 22222)).id;
  assert.match(sent[0], /^📥 Inbox, new message\n\nFrom: Tester \(Discord 22222\)/); let r = (await reqs()).requests[0]; assert.deepEqual([r.topic, r.user, r.status], ["contact", "22222", "new"]);
  assert((await call("/admin/action", {action: "request", request: id, status: "accepted", reply: "Yes"}, 11111)).ok); assert.deepEqual((await call("/thanks", {ids: [id]}, 22222)).thanks, []);   // no "your suggestion was accepted"
  const talk = (await call("/inbox", {}, 22222)).talks[0]; assert.deepEqual([talk.status, talk.letters[0].msg], ["new", "Yes"]);
  // a problem report: in Requests, and once accepted the thank-you (and with it the medal) says so
  const bug = (await call("/suggest", {kind: "bug", msg: "The scanner misreads my level"})).id; assert.equal((await reqs()).requests.find(x => x.id === bug).topic, "bug");
  await call("/admin/action", {action: "request", request: bug, status: "accepted"}, 11111); const th = await call("/thanks", {ids: [bug]}); assert.deepEqual([th.thanks, th.bug], [[bug], true]);
  assert((await call("/spotask", {name: "My guild", link: "https://example.com/x", weeks: 4, pic: "data:image/jpeg;base64,/9j/4AAQSkZJRg=="}, 22222)).ok); assert.equal(sent.length, 2); assert.match(sent[1], /^📢 Ad request\n\nFrom: Tester/); assert.equal((await reqs()).ads.length, 1);
  await db.prepare("INSERT INTO offswitches (k) VALUES ('tg-contact')").run(); assert((await call("/suggest", {kind: "contact", msg: "Telegram is off now", token: "good2"})).ok); assert.equal(sent.length, 2); await db.prepare("DELETE FROM offswitches").run(); await db.prepare("DELETE FROM suggrate").run();
  console.log("worker ok");

  // ---- the site
  const b = await chromium.launch(), bad = []; let mails = 0;
  const fake = `let n = 0; window.turnstile = {render: (el, o) => { window.__ts = o; const d = document.createElement("div"); d.style.cssText = "height:65px;border:1px solid #888;box-sizing:border-box;padding:20px"; d.textContent = "(Cloudflare Turnstile)"; document.querySelector(el).append(d); setTimeout(() => o.callback(), 50); return "w1"; }, getResponse: () => "goodsite" + innerWidth + n, reset: () => { n++; setTimeout(() => window.__ts.callback(), 50); }};`;
  const ctx = async (o, id) => { const c = await b.newContext({...o, defaultBrowserType: undefined, deviceScaleFactor: 2}); c.on("weberror", e => bad.push(e.error().message));
    await c.route("**/*", async q => { const rq = q.request(), u = new URL(rq.url());
      if (u.hostname === "api.web3forms.com" || u.pathname === "/note") mails++;
      if (u.hostname === "challenges.cloudflare.com") return q.fulfill({body: fake, contentType: "text/javascript"});
      if (u.hostname.startsWith("damagecheck-auth")){ if (rq.method() === "OPTIONS") return q.fulfill({status: 204, headers: {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}});
        const x = await mf.dispatchFetch(rq.url(), {method: rq.method(), headers: {Origin: "https://damagecheck.it", ...(rq.headers().authorization ? {Authorization: rq.headers().authorization} : {})}, body: rq.postData() || undefined}); return q.fulfill({status: x.status, body: Buffer.from(await x.arrayBuffer()), headers: {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}}); }
      if (u.hostname !== "damagecheck.it") return q.abort();
      const p = path.join(R, u.pathname.endsWith("/") ? u.pathname + "index.html" : u.pathname); return fs.existsSync(p) ? q.fulfill({body: fs.readFileSync(p), contentType: mime[p.split(".").pop()] || "application/octet-stream"}) : q.fulfill({status: 404}); });
    if (id) await c.addInitScript(t => { try { localStorage.setItem("dc_admin_v1", t); localStorage.setItem("dc_auth_v1", JSON.stringify({token: t, user: {id: "22222", name: "Tester", avatar: ""}})); } catch (e) {} }, T[id]); return c; };
  for (const [name, o] of [["pc", {viewport: {width: 1440, height: 950}}], ["telefoon", devices["iPhone 13"]]]){
    const c = await ctx(o), p = await c.newPage(), seg = () => p.locator("#cfSeg").isVisible(), shut = () => p.click('[data-close="sfContact"]');
    await p.goto("https://damagecheck.it/#advertise"); await p.locator("#welcomeClose").click({timeout: 3000}).catch(() => {});
    await p.locator("#pageAdv [data-sfpop=sfContact]").click(); await p.waitForSelector("#sfContact.open"); assert.equal(await seg(), false); await p.waitForFunction(() => !document.querySelector("#cfSend").disabled);
    assert.match(await p.getAttribute("#cfFrom", "placeholder"), /required/); await p.fill("#cfMsg", "Is a spot free in " + name); await p.waitForTimeout(4100); let k = sent.length; await p.click("#cfSend"); assert.equal(await p.evaluate(() => document.querySelector("#cfFrom").matches(":invalid")), true); await p.fill("#cfFrom", " "); await p.click("#cfSend"); await p.waitForFunction(() => /so we can answer/.test(document.querySelector("#cfStatus").textContent)); assert.equal(sent.length, k);
    assert.deepEqual(await p.evaluate(() => ["cfMsg", "cfFrom"].map(i => getComputedStyle(document.getElementById(i)).color)).then(c => c[0] === c[1]), true, "typed text is readable");
    if (OUT) await p.screenshot({path: `${OUT}/contact-${name}.png`}); await p.fill("#cfFrom", "Buyer"); await p.click("#cfSend"); await p.waitForFunction(() => /Sent/.test(document.querySelector("#cfStatus").textContent)); assert.match(sent.at(-1), /^📢 Question about an ad/); await shut();
    await p.locator(".sitefoot [data-cfopen=idea]").click(); assert.equal(await seg(), true, "a suggestion still has both choices"); assert.equal(await p.locator("#cfTs").isVisible(), false); assert.equal(await p.locator("#cfSend").isDisabled(), false); await shut();
    assert.equal(await p.locator("#footHelp, .sitefoot [href='#advertise']").count(), 0); await p.locator(".sitefoot [data-cfopen=bug]").click(); assert.match(await p.textContent("#cfHint"), /reward/); assert.equal(await p.locator("[data-cftype=bug].on").count(), 1);
    if (OUT) await p.screenshot({path: `${OUT}/report-${name}.png`}); await shut(); await p.locator("#btnHelp").click(); await p.waitForSelector("#helpModal.open"); await p.click('[data-close="helpModal"]');
    await p.locator(".sitefoot [data-sfpop=sfContact]:not([data-cfopen])").click(); assert.equal(await seg(), false); assert.match(await p.getAttribute("#cfFrom", "placeholder"), /optional/); await p.waitForFunction(() => !document.querySelector("#cfSend").disabled);
    await p.fill("#cfMsg", "Hello from " + name); await p.fill("#cfFrom", "me@example.com"); await p.waitForTimeout(4100); const n = sent.length; await p.click("#cfSend"); await p.waitForFunction(() => /Sent/.test(document.querySelector("#cfStatus").textContent));
    assert.equal(sent.length, n + 1); assert.match(sent.at(-1), /^📥 Inbox, new message/); assert(sent.at(-1).includes("me@example.com") && sent.at(-1).includes("Hello from " + name)); assert.equal(mails, 0);
    const q = await c.newPage(); await q.goto("https://damagecheck.it/#contact"); await q.waitForSelector("#sfContact.open"); assert.equal(await q.locator("#cfSeg").isVisible(), false); await q.waitForFunction(() => !document.querySelector("#cfSend").disabled); await c.close();
  }
  // ---- the admin page
  const c = await ctx({viewport: {width: 1440, height: 1000}}, 11111), p = await c.newPage(); await p.goto("https://damagecheck.it/admin.html#requests"); await p.getByText("Ad requests (1)").waitFor();
  assert.equal(await p.getByText(/^Contact messages \(5\)/).count(), 1); await p.locator(".req", {hasText: "Hello from pc"}).locator("summary").click(); await p.locator(".req", {hasText: "Ad request:"}).locator("summary").click();
  if (OUT) await p.screenshot({path: `${OUT}/admin.png`, fullPage: true}); assert.equal(await p.locator(".req", {hasText: "Ad request:"}).locator("select").count(), 0); await p.getByText("Answer on the Ads page").click(); await p.waitForSelector(".adrow");
  for (const w of [1440, 390]){ await p.setViewportSize({width: w, height: 900}); await p.goto("https://damagecheck.it/admin.html#requests"); await p.locator(".req .who").first().waitFor(); if (OUT) await p.screenshot({path: `${OUT}/admin-account-${w}.png`});   // the sender's name in the list opens the account
    assert.equal(await p.locator(".req", {hasText: "The scanner misreads"}).locator(".who").count(), 0); await p.locator(".req", {hasText: "Ad request:"}).locator(".who").click(); await p.waitForFunction(() => location.hash === "#user=22222" && /22222/.test(document.querySelector("main").textContent)); }
  assert.deepEqual(bad, []); await b.close(); await mf.dispose(); console.log("site ok");
})().catch(e => { console.error(e); process.exit(1); });
