// The ad spots: the Worker (who may do what, what is refused), asking for a spot on the site, judging it on the admin page and the ads beside the page.
// Against the built index.html in the repo root. Needs miniflare@3 and playwright; run: node src/test/spots_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2", css: "text/css"};
(async () => {
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111"}, outboundService: () => new Response("{}", {status: 404})});
  const db = await mf.getD1Database("DB");
  for (const q of fs.readFileSync(path.join(R, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const T = {11111: "a".repeat(30), 22222: "b".repeat(30), 33333: "c".repeat(30)};
  for (const id in T){ await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'Tester', 0, 1)").bind(id).run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(T[id]).digest("base64url"), id, Date.now() + 1e8).run(); }
  const call = async (p, body, id) => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: "https://damagecheck.it", ...(id ? {Authorization: "Bearer " + T[id]} : {})}, body: body && JSON.stringify(body)})).json();
  const act = (op, id, x = {}, who = 11111) => call("/admin/action", {action: "spot", op, id, ...x}, who), all = async () => (await call("/admin/spots", null, 11111)).ads, pic = async id => (await mf.dispatchFetch("https://a/spot/" + id)).status;
  await call("/online"); await db.prepare("INSERT INTO admins (id, name, by, t) VALUES ('33333', 'x', 'x', 1)").run();
  const jpg = "data:image/jpeg;base64,/9j/4AAQSkZJRg==", good = {name: "My guild", link: "https://example.com/x", weeks: 4, pic: jpg};

  // asking
  assert.equal((await call("/spotask", good)).error, "not logged in");
  for (const x of [{link: "http://example.com"}, {link: "javascript:alert(1)"}, {link: "https://a:b@example.com"}, {name: ""}, {weeks: 2}, {weeks: "constructor"}, {pic: "data:image/svg+xml;base64,PHN2Zz4="}, {pic: "data:image/jpeg;base64,PHN2Zz4="}]) assert.equal((await call("/spotask", {...good, ...x}, 22222)).ok, false, JSON.stringify(x));
  for (let i = 0; i < 3; i++) assert((await call("/spotask", {...good, name: "Ad " + i}, 22222)).ok); assert.equal((await call("/spotask", good, 22222)).error, "too many");
  assert.equal((await all()).length, 3); assert.equal((await call("/admin/requests", null, 11111)).requests.length, 0); const u = await call("/admin/users", null, 11111); assert.deepEqual([u.requests, u.ads], [0, 3]);
  // judging: owner only, the picture is only public while the ad is online
  const id = n => all().then(L => L.find(a => a.name === n).id), a0 = await id("Ad 0"), a1 = await id("Ad 1"), a2 = await id("Ad 2");
  assert.equal((await act("yes", a0, {}, 22222)).error, "not allowed"); assert.match((await act("yes", a0, {}, 33333)).error, /only an owner/); assert(!(await act("on", a0, {side: "left"})).ok); assert.equal(await pic(a0), 404);
  assert((await act("yes", a0, {reply: "Pay please"})).ok); assert(!(await act("yes", a0)).ok); assert.equal(await pic(a0), 404); assert.equal((await call("/spots")).ads.length, 0);
  const talk = (await call("/inbox", {}, 22222)).talks[0]; assert.deepEqual([talk.ad, talk.status, talk.letters[0].msg], [true, "accepted", "Pay please"]); assert.equal((await call("/thanks", {ids: [a0]}, 22222)).thanks.length, 0);
  assert(!(await act("on", a0, {side: "top"})).ok); assert((await act("on", a0, {side: "left"})).ok); assert.equal(await pic(a0), 200);
  const pub = (await call("/spots")).ads; assert.deepEqual(Object.keys(pub[0]).sort(), ["id", "link", "name", "side", "til"]); assert(Math.abs(pub[0].til - Date.now() - 28 * 864e5) < 1e5);
  assert((await act("no", a1, {reply: "Sorry"})).ok); assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM spotpics WHERE id = ?").bind(a1).first()).n, 0);
  // at most 3 share a side; ended = gone from the site
  for (const n of [4, 5, 6]){ await db.prepare("INSERT INTO spots (id, user, name, link, weeks, state, t) VALUES (?, '33333', 'x', 'https://x.y/', 1, 'yes', 1)").bind("x" + n).run(); }
  assert((await act("on", "x4", {side: "left"})).ok); assert((await act("on", "x5", {side: "left"})).ok); assert.match((await act("on", "x6", {side: "left"})).error, /already 3/); assert((await act("on", "x6", {side: "right"})).ok);
  await db.prepare("UPDATE spots SET til = 5 WHERE id = 'x6'").run(); assert.equal((await call("/spots")).ads.length, 3); assert((await act("stop", a0)).ok); assert.equal(await pic(a0), 404);
  // an account that is deleted takes its ads along
  assert((await mf.dispatchFetch("https://a/account", {method: "DELETE", headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + T[33333]}})).ok); assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM spots WHERE user = '33333'").first()).n, 0);
  for (const t of ["spots", "spotpics", "letters", "suggestions"]) await db.prepare("DELETE FROM " + t).run();
  console.log("worker ok");

  /* ---- in the browser ---- */
  const b = await chromium.launch(), page = async (o, setup, arg) => { const c = await b.newContext(o); c.on("weberror", e => { console.log("ERR", e.error().message); process.exitCode = 1; });
    await c.route("**/*", async r => { const q = r.request(), u = new URL(q.url());
      if (u.hostname.startsWith("damagecheck-auth")){ if (q.method() === "OPTIONS") return r.fulfill({status: 204, headers: {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}});
        const x = await mf.dispatchFetch(q.url(), {method: q.method(), headers: {Origin: "https://damagecheck.it", ...(q.headers().authorization ? {Authorization: q.headers().authorization} : {})}, body: q.postData() || undefined}); return r.fulfill({status: x.status, body: Buffer.from(await x.arrayBuffer()), headers: {"Access-Control-Allow-Origin": "*", "Content-Type": x.headers.get("content-type") || "text/plain"}}); }
      if (u.hostname !== "damagecheck.it") return r.abort();
      const p = path.join(R, u.pathname === "/" ? "index.html" : u.pathname); return fs.existsSync(p) ? r.fulfill({body: fs.readFileSync(p), contentType: mime[p.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status: 404}); });
    if (setup) await c.addInitScript(setup, arg); return c.newPage(); };
  const shot = (p, n) => OUT && p.screenshot({path: `${OUT}/${n}.png`}), W = (width, height = 950) => ({viewport: {width, height}}), site = [([id, t]) => { try { localStorage.setItem("dc_auth_v1", JSON.stringify({token: t, user: {id, name: "Tester", avatar: ""}})); } catch (e) {} }, ["22222", T[22222]]];
  const calm = p => p.locator("#welcomeClose").click({timeout: 3000}).catch(() => {}), free = async p => p.evaluate(() => {   // nothing of the page lies under a spot
    const m = document.querySelector("main.on").getBoundingClientRect(), v = document.querySelector("#tview"), t = v && v.offsetWidth ? v.getBoundingClientRect() : m; return [...document.querySelectorAll(".spot")].map(s => { const r = s.getBoundingClientRect(); return r.left >= 0 && r.right <= document.documentElement.clientWidth && (r.right <= Math.min(m.left, t.left) + 1 || r.left >= Math.max(m.right, t.right) - 1); }); });
  // empty spots, on every width; never on a phone or a small window
  await Promise.all([1700, 1745, 1920, 2560].map(async w => { const p = await page(W(w)); await p.goto("https://damagecheck.it/"); await calm(p); await p.waitForSelector(".spot.right"); await p.waitForTimeout(700); assert.deepEqual(await free(p), [true, true], "width " + w); assert(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)); await shot(p, "leeg-" + w); await p.context().close(); }));
  await Promise.all([[W(1440)], [{viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}]].map(async ([o]) => { const p = await page(o); let asked = 0; p.on("request", q => { if (/\/spots$/.test(q.url())) asked++; }); await p.goto("https://damagecheck.it/"); await p.waitForTimeout(3500); assert.equal(await p.locator(".spot").count(), 0); assert.equal(asked, 0); await p.context().close(); }));
  // ask for one
  let p = await page(W(1920), ...site); await p.goto("https://damagecheck.it/#advertise"); await p.waitForSelector("#advPrice dd"); assert.match(await p.locator("#advBody").innerText(), /about 1,900 per 30 days/); assert.equal(await p.locator("#welcome.on").count(), 0); await p.waitForTimeout(800); await shot(p, "advertise");
  const art = async (w, h) => Buffer.from(await p.evaluate(([w, h]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#7c3aed"); g.addColorStop(1, "#0ea5e9"); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = "#fff"; x.font = `800 ${w / 6}px sans-serif`; x.textAlign = "center"; x.fillText("My guild", w / 2, h / 3); x.fillText("Join us!", w / 2, h / 2); return c.toDataURL("image/png").split(",")[1]; }, [w, h]), "base64");
  const put = async (w, h) => p.setInputFiles("#advForm [name=pic]", {name: "a.png", mimeType: "image/png", buffer: await art(w, h)});
  await put(100, 300); await p.waitForSelector(".advno"); await put(600, 1000); await p.getByText("edges are cut off").waitFor(); await put(320, 1200); await p.waitForFunction(() => /^This is/.test((document.querySelector("#advPic .note") || {}).textContent || ""));
  await p.fill("#advForm [name=name]", "My <b>guild"); await p.fill("#advForm [name=link]", "https://example.com/guild"); await shot(p, "advertise-ingevuld"); await p.click("#advForm .btn.primary"); await p.locator("#advMine li").waitFor(); assert.match(await p.locator("#advMine li").innerText(), /My <b>guild[\s\S]*Waiting/); await p.context().close();
  // the admin page: approve, put online, switch off
  p = await page({...W(1440), deviceScaleFactor: 2}, t => { try { localStorage.setItem("dc_admin_v1", t); } catch (e) {} }, T[11111]); await p.goto("https://damagecheck.it/admin.html#ads"); await p.waitForSelector("[data-op=yes]"); assert.equal(await p.locator("#nav svg").count(), await p.locator("#nav button").count()); await p.waitForTimeout(300); await shot(p, "admin-nieuw");
  assert.match(await p.locator(".adrow textarea").inputValue(), /\$80/); await p.click("[data-op=yes]"); await p.waitForSelector("[data-op=on]"); await shot(p, "admin-betaald"); await p.click("[data-op=on][data-side=left]"); await p.waitForSelector("[data-op=stop]"); await p.waitForTimeout(300); await shot(p, "admin-online");
  let s = await page(W(1920), ...site); await s.goto("https://damagecheck.it/"); await calm(s); const im = s.locator(".spot.left img"); await im.waitFor(); await s.waitForTimeout(600); assert(await im.evaluate(i => i.naturalWidth === 320)); assert.deepEqual(await s.locator(".spot.left .spbox").evaluate(a => [a.href, a.rel, a.target]), ["https://example.com/guild", "sponsored noopener", "_blank"]); await shot(s, "online");
  await s.goto("https://damagecheck.it/#gear"); await s.waitForTimeout(800); assert.deepEqual(await free(s), [true, true]); await shot(s, "online-gear");
  await s.goto("https://damagecheck.it/#maps/map-010001010/mob-7"); await s.reload(); await s.waitForSelector("body.mdrawer"); await s.waitForTimeout(2500); assert.equal(await s.locator(".spot:visible").count(), 0);   // not over the windows
  await s.goto("https://damagecheck.it/#gear"); await s.reload();
  await p.locator('[data-k="spot-right"]').click(); await p.getByText("Ads on the right are off").waitFor(); await s.reload(); await s.waitForFunction(() => document.querySelector(".spot.left") && !document.querySelector(".spot.right")); await p.locator('[data-k="spot-left"]').click(); await p.getByText("Ads on the left are off").waitFor(); await s.reload(); await s.waitForFunction(() => !document.querySelector(".spot") && !document.documentElement.classList.contains("spots"));
  await p.click("[data-op=stop]"); await p.click("[data-op=stop]"); await p.getByText("Ended or declined").waitFor(); assert.equal((await call("/spots")).ads.length, 0);
  // three ads take turns
  await call("/admin/action", {action: "switch", k: "spot-left", on: true}, 11111); for (const n of [1, 2]){ await db.prepare("INSERT INTO spots (id, name, link, side, weeks, state, t, at, til) VALUES (?, ?, 'https://x.y/', 'left', 1, 'on', 1, ?, ?)").bind("t" + n, "Turn " + n, n, Date.now() + 1e8).run(); }
  s = await page(W(1920)); await s.goto("https://damagecheck.it/#tools"); await s.waitForSelector(".spot.left img"); const one = await s.locator(".spot.left img").getAttribute("alt"); await s.waitForFunction(x => document.querySelector(".spot.left img").alt !== x, one, {timeout: 12000});
  // the cross: closes that side for the day, also after a refresh, and doesn't open the ad
  await call("/admin/action", {action: "switch", k: "spot-right", on: true}, 11111); await s.reload(); await calm(s); await s.waitForSelector(".spot.right"); await shot(s, "kruisje"); await s.click(".spot.left .spx"); assert.equal(await s.locator(".spot.left").count(), 0); assert.equal(s.context().pages().length, 1);
  await s.reload(); await calm(s); await s.waitForSelector(".spot.right"); assert.equal(await s.locator(".spot.left").count(), 0); await s.click(".spot.right .spx"); assert(await s.evaluate(() => !document.documentElement.classList.contains("spots")));
  await s.evaluate(() => localStorage.setItem("dc_spots_shut_v1", '{"left":"Mon Dec 28 2020","right":"Mon Dec 28 2020"}')); await s.reload(); await calm(s); await s.waitForSelector(".spot.left"); assert.equal(await s.locator(".spot").count(), 2);   // the next day it is back
  await s.locator(".spot.left .sptop").getByText("Turn off ads").click(); assert.equal(await s.locator(".spot").count(), 0); await s.reload(); await s.waitForTimeout(2500); assert.equal(await s.locator(".spot").count(), 0);   // both sides at once
  await b.close(); await mf.dispose(); console.log("site ok");
})().catch(e => { console.error(e); process.exit(1); });
