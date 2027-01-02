// Styles switched off on the admin page: the Worker (button 4 starts off once, who may switch, the counts), the admin page and the site.
// Against the built index.html in the repo root. Needs miniflare@3 and playwright; run: node src/test/styles_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2", css: "text/css"};
(async () => {
  const start = () => new Miniflare({modules: true, script: fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, d1Persist: dir, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", CLAUDE_BANNER_TOKEN: "x"}, outboundService: () => new Response("{}", {status: 404})});
  const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "styles-")); let mf = start();
  let db = await mf.getD1Database("DB");
  for (const q of fs.readFileSync(path.join(R, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const T = {11111: "a".repeat(30), 22222: "b".repeat(30), 33333: "c".repeat(30)};
  for (const id in T){ await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'Tester', 0, 1)").bind(id).run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(T[id]).digest("base64url"), id, Date.now() + 1e8).run(); }
  const call = async (p, id, body) => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: "https://damagecheck.it", ...(id ? {Authorization: "Bearer " + T[id]} : {})}, body: body && JSON.stringify(body)})).json();
  const sw = (k, on, id = 11111) => call("/admin/action", id, {action: "switch", k, on}), off = async () => (await call("/online")).off;

  assert.deepEqual(await off(), ["style-6"]);                        // button 4 starts off
  assert((await sw("style-6", true)).ok); assert.deepEqual(await off(), []);
  await mf.dispose(); mf = start(); db = await mf.getD1Database("DB"); assert.deepEqual(await off(), []);   // a new Worker start leaves what the owner chose alone
  assert.equal((await call("/admin/audit", 11111)).audit.filter(r => r.target === "style-6").length, 2);
  for (const k of ["style-1", "style-3", "style-11", "style-", "style-66"]) assert(!(await sw(k, false)).ok, k);
  assert.equal((await sw("style-2", false, 22222)).error, "not allowed"); assert.equal((await call("/admin/styles", 22222)).error, "not allowed");
  await call("/me?style=6", 22222); await call("/me?style=12", 33333);   // New Year is counted too
  // everyone who scanned: an account once with its own style, a character without an account as one person; accounts that never scanned are left out
  const scan = (id, char, user) => db.prepare("INSERT INTO reports (id, kind, t, char, user, vals) VALUES (?, 'stats', 1, ?, ?, '{}')").bind(id, char, user || null).run(), chr = (name, user, world = "windia") => db.prepare("INSERT INTO chars (world, name, shown, t, user, data) VALUES (?, ?, ?, 1, ?, '{}')").bind(world, name.toLowerCase(), name, user || null).run();
  const used = async () => Object.fromEntries((await call("/admin/styles", 11111)).used.map(u => [(u.acc ? "acc " : "guest ") + u.style, u.n])), guest = (name, style, world = "windia") => call("/style", null, {world, name, style});
  assert.deepEqual(await used(), {}); assert.equal((await call("/admin/styles", 11111)).accounts, 3);
  await scan("a1", "Alice", "22222"); await scan("a2", "AliceAlt", "22222"); await scan("a3", "ALICE"); await chr("Alice", "22222");   // two characters and a scan before logging in: still one
  await scan("c1", "Carol"); await chr("Carol", "33333"); await scan("g1", "Guest"); await scan("g2", "guest"); await chr("Guest"); await scan("o1", "Oldie"); await chr("Oldie"); await scan("d1", "Gone", "99999"); await scan("x_debug1", "Photo");
  assert.deepEqual(await used(), {"acc 6": 1, "acc 12": 1, "guest null": 3});
  assert((await guest("Guest", "7")).ok); await guest("GUEST", "8"); await guest("Carol", "2"); await guest("Nobody", "2"); assert.deepEqual(await used(), {"acc 6": 1, "acc 12": 1, "guest 8": 1, "guest null": 2});
  for (const x of [["Guest", "3x"], ["Guest", "66"], ["G", "2"], ["Guest", "2", "mars"]]) assert(!(await guest(...x)).ok, x.join()); for (let i = 0; i < 30; i++) await guest("Nobody", "2"); assert.equal((await guest("Guest", "2")).error, "too many"); await db.prepare("DELETE FROM suggrate").run();
  // timers: on or off at a moment; the first page that asks afterwards carries it out
  const tm = (k, at, on, id = 11111) => call("/admin/action", id, {action: "styletimer", k, at, on}), H = 36e5, now = Date.now(), timers = async () => (await call("/admin/styles", 11111)).timers.map(t => [t.k, t.at, t.state]), past = (k, ms) => db.prepare("UPDATE styletimers SET at = at - ? WHERE k = ?").bind(ms, k).run();
  for (const x of [["style-1", now + H, false], ["style-2", now - H, false], ["style-2", now + 3 * 366 * 864e5, true], ["style-2", "tomorrow", true], ["style-2", now + H, "on"], ["scans", now + H, false]]) assert(!(await tm(...x)).ok, x.join());
  assert.equal((await tm("style-2", now + H, false, 22222)).error, "not allowed"); await db.prepare("INSERT INTO admins (id, name) VALUES ('33333', 'x')").run(); assert.match((await tm("style-2", now + H, false, 33333)).error, /only an owner/);
  assert((await tm("style-2", now + H, false)).ok); assert((await tm("style-2", now + 2 * H, true)).ok); assert((await tm("style-5", now + H, false)).ok); assert.equal((await timers()).length, 3); assert.deepEqual(await off(), []);
  assert((await tm("style-5", now + H, null)).ok); await past("style-2", H + 1); await Promise.all([off(), off(), off()]); assert.deepEqual(await off(), ["style-2"]); assert.equal((await timers()).length, 1);
  await past("style-2", H); assert.deepEqual(await off(), []); assert.deepEqual(await timers(), []);
  await tm("style-2", now + H, true); await tm("style-2", now + 2 * H, false); await past("style-2", 3 * H); assert.deepEqual(await off(), ["style-2"]);   // nobody asked for hours: both in their order
  assert.deepEqual((await call("/admin/audit", 11111)).audit.filter(r => / \(timer\)/.test(r.detail)).map(r => r.detail).sort(), ["off (timer)", "off (timer)", "on (timer)", "on (timer)"]); await sw("style-2", true);
  assert((await sw("style-6", false)).ok); console.log("worker ok");

  /* ---- in the browser ---- */
  const b = await chromium.launch(), open = async (o, key, val, time) => { const c = await b.newContext(o), p = await c.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); process.exitCode = 1; });
    await c.route("**/*", async r => { const q = r.request(), u = new URL(q.url());
      if (u.hostname.startsWith("damagecheck-auth")){ if (q.method() === "OPTIONS") return r.fulfill({status: 204, headers: {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}});
        const x = await mf.dispatchFetch(q.url(), {method: q.method(), headers: {Origin: "https://damagecheck.it", ...(q.headers().authorization ? {Authorization: q.headers().authorization} : {})}, body: q.postData() || undefined}); return r.fulfill({status: x.status, body: Buffer.from(await x.arrayBuffer()), headers: {"Access-Control-Allow-Origin": "*", "Content-Type": x.headers.get("content-type") || "text/plain"}}); }
      if (u.hostname !== "damagecheck.it") return r.abort();
      const f = path.join(R, u.pathname === "/" ? "index.html" : u.pathname); return fs.existsSync(f) ? r.fulfill({body: fs.readFileSync(f), contentType: mime[f.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status: 404}); });
    await c.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); localStorage.setItem("msacc-xmas26", "1"); localStorage.setItem("msacc-ny26", "1"); localStorage.setItem("msacc-stylemin", "0"); }, [key, val]); if (time) await p.clock.install({time: new Date(time)}); return p; };
  const look = p => p.evaluate(() => ({buttons: [...document.querySelectorAll(".dbgstyle [data-st]")].filter(x => !x.hidden).map(x => x.textContent).join(""), on: document.querySelector(".dbgstyle .on").textContent, st6: document.body.classList.contains("st6"), saved: localStorage.getItem("msacc-style")}));
  const heard = p => p.waitForFunction(() => localStorage.getItem("msacc-styleoff")), W = {viewport: {width: 1440, height: 900}};
  // someone who had button 4: style 1, but the choice stays; the next visit starts in style 1 at once, without waiting for the Worker
  let p = await open(W, "msacc-style", "6", "2026-11-10T12:00:00Z"); await p.goto("https://damagecheck.it/"); await heard(p); assert.deepEqual(await look(p), {buttons: "123456", on: "1", st6: false, saved: "6"});
  if (OUT) await p.screenshot({path: `${OUT}/site.png`});
  await p.route("**/online", r => r.abort()); await p.reload(); assert.deepEqual(await look(p), {buttons: "123456", on: "1", st6: false, saved: "6"}); await p.unroute("**/online");
  // on again: it comes back; off while the page is open: gone within a minute
  await sw("style-6", true); await p.reload(); await p.waitForFunction(() => localStorage.getItem("msacc-styleoff") === "[]"); await p.reload(); assert.deepEqual(await look(p), {buttons: "1234567", on: "4", st6: true, saved: "6"});
  await sw("style-6", false); await p.clock.runFor(61e3); await p.waitForFunction(() => !document.body.classList.contains("st6")); assert.equal((await look(p)).buttons, "123456"); await p.context().close();
  // New Year: its season still decides, and the switch goes on top of that
  p = await open(W, "msacc-style", "12", "2026-12-30T12:00:00Z"); await p.goto("https://damagecheck.it/"); await heard(p); assert.deepEqual([(await look(p)).buttons, (await look(p)).on], ["12345678", "8"]);
  await sw("style-12", false); await sw("style-9", false); await p.clock.runFor(61e3); await p.waitForFunction(() => !document.body.classList.contains("ny")); assert.deepEqual([(await look(p)).buttons, (await look(p)).on], ["123456", "1"]); await p.clock.runFor(61e3); assert.equal((await look(p)).buttons, "123456"); await p.context().close();
  await sw("style-12", true); await sw("style-9", true);
  // a visitor without an account who scanned: the style goes along by itself, and again when it changes; someone who never scanned sends nothing
  const gst = async () => (await db.prepare("SELECT style FROM chars WHERE name = 'guest'").first()).style, calls = []; p = await open(W, "msacc-style", "5", "2026-11-10T12:00:00Z"); p.on("request", r => { if (r.method() === "POST" && r.url().endsWith("/style")) calls.push(r.postData()); });
  await p.goto("https://damagecheck.it/"); await p.clock.runFor(6e3); await heard(p); assert.deepEqual(calls, []);
  await p.evaluate(() => localStorage.setItem("msacc-fire-ice-v4", JSON.stringify({charName: "Guest", charImported: 1, scanOf: "windia/guest", level: 60}))); await p.reload(); await p.clock.runFor(6e3); const til = async n => { for (let i = 0; i < 50 && await gst() !== n; i++) await new Promise(r => setTimeout(r, 100)); assert.equal(await gst(), n); }; await til("5");
  await p.evaluate(() => document.querySelector('.dbgstyle [data-st="7"]').click()); await p.clock.runFor(100); await til("7"); await p.reload(); await p.clock.runFor(6e3); await p.waitForTimeout(500); assert.equal(calls.length, 2); await p.context().close();
  // the admin page, on a computer and a phone
  for (const [n, o] of [["admin-pc", {viewport: {width: 1440, height: 800}, deviceScaleFactor: 2}], ["admin-telefoon", {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 2}]]){
    p = await open(o, "dc_admin_v1", T[11111], "2027-12-30T12:00:00Z"); await p.goto("https://damagecheck.it/admin.html#styles"); const s = p.locator('[data-k="style-6"]'); await s.waitFor(); assert(!await s.isChecked()); assert(await p.locator('[data-k="style-1"]').isDisabled()); assert.equal(await p.locator(".sw").count(), 9);
    const nrs = () => p.locator(".acttab tr:has(.sw) td:nth-child(2)").evaluateAll(L => L.map(x => x.textContent.split(" ·")[0]).join("")); assert.equal(await nrs(), "123–45678"); await sw("style-2", false); await p.reload(); await s.waitFor(); assert.equal(await nrs(), "1–2–34567"); await sw("style-2", true); await p.reload(); await s.waitFor();
    assert.deepEqual(await p.locator(".acttab tr", {hasText: "Forest"}).locator("td.num").allInnerTexts(), ["1", "0", "1", "33%"]); assert.deepEqual(await p.locator(".acttab tr").last().locator("td.num").allInnerTexts(), ["5", "2", "3"]); assert.match(await p.locator("main").innerText(), /never scanned \(1\)/);
    if (OUT){ await p.evaluate(() => document.querySelector(".acttab").scrollIntoView()); await p.waitForTimeout(400); await p.screenshot({path: `${OUT}/${n}.png`}); }
    await s.click(); await p.getByText("Synthwave is on").waitFor(); assert.deepEqual(await off(), []); await s.click(); await p.getByText("Synthwave is off").waitFor(); assert.deepEqual(await off(), ["style-6"]);
    // a timer: the opposite of now is filled in, the moment is in your own time, and the cross takes it away
    await p.click('[data-timer="6"]'); assert.equal(await p.locator("dialog [name=on]").inputValue(), "1"); await p.fill("dialog [name=at]", "2028-06-05T07:30"); if (OUT){ await p.waitForTimeout(200); await p.screenshot({path: `${OUT}/${n}-venster.png`}); }
    await p.click("dialog .btn.acc"); await p.getByText("Turns on 05 Jun 2028, 07:30").waitFor(); assert.deepEqual(await timers(), [["style-6", new Date("2028-06-05T07:30").getTime(), 1]]);
    await p.click('[data-timer="12"]'); assert.equal(await p.locator("dialog [name=on]").inputValue(), ""); assert.match(await p.locator("dialog").innerText(), /own season/); await p.click("dialog .btn.acc"); await p.locator('[data-tdel][data-k="style-12"]').waitFor(); if (OUT){ await p.evaluate(() => document.querySelector(".acttab").scrollIntoView()); await p.waitForTimeout(3000); await p.screenshot({path: `${OUT}/${n}.png`}); }
    for (const x of ["6", "12"]){ await p.click(`[data-tdel][data-k="style-${x}"]`); await p.waitForFunction(k => !document.querySelector(`[data-tdel][data-k="style-${k}"]`), x); } assert.deepEqual(await timers(), []);
    if (n === "admin-pc"){ await p.click('[data-timer="2"]'); await p.fill("dialog [name=at]", "2020-01-01T10:00"); await p.click("dialog .btn.acc"); assert(await p.locator("dialog").isVisible()); assert.deepEqual(await timers(), []); }
    await p.context().close(); }
  await b.close(); await mf.dispose(); fs.rmSync(dir, {recursive: true}); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
