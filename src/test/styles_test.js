// Styles switched off on the admin page: the Worker (button 4 starts off once, who may switch, the counts), the admin page and the site.
// Against the built index.html in the repo root. Needs miniflare@3 and playwright; run: node src/test/styles_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2", css: "text/css"};
(async () => {
  const start = () => new Miniflare({modules: true, script: fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, d1Persist: dir, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111"}, outboundService: () => new Response("{}", {status: 404})});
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
  const used = Object.fromEntries((await call("/admin/styles", 11111)).used.map(u => [u.style, u.n])); assert.deepEqual(used, {null: 1, 6: 1, 12: 1});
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
  // the admin page, on a computer and a phone
  for (const [n, o] of [["admin-pc", {viewport: {width: 1440, height: 800}, deviceScaleFactor: 2}], ["admin-telefoon", {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 2}]]){
    p = await open(o, "dc_admin_v1", T[11111], "2026-12-30T12:00:00Z"); await p.goto("https://damagecheck.it/admin.html#styles"); const s = p.locator('[data-k="style-6"]'); await s.waitFor(); assert(!await s.isChecked()); assert(await p.locator('[data-k="style-1"]').isDisabled()); assert.equal(await p.locator(".sw").count(), 9);
    const nrs = () => p.locator(".acttab td:nth-child(2)").evaluateAll(L => L.map(x => x.textContent.split(" ·")[0]).join("")); assert.equal(await nrs(), "123–45678"); await sw("style-2", false); await p.reload(); await s.waitFor(); assert.equal(await nrs(), "1–2–34567"); await sw("style-2", true); await p.reload(); await s.waitFor();
    if (OUT){ await p.waitForTimeout(400); await p.screenshot({path: `${OUT}/${n}.png`}); }
    await s.click(); await p.getByText("Synthwave is on").waitFor(); assert.deepEqual(await off(), []); await s.click(); await p.getByText("Synthwave is off").waitFor(); assert.deepEqual(await off(), ["style-6"]);
    // a timer: the opposite of now is filled in, the moment is in your own time, and the cross takes it away
    await p.click('[data-timer="6"]'); assert.equal(await p.locator("dialog [name=on]").inputValue(), "1"); await p.fill("dialog [name=at]", "2027-06-05T07:30"); if (OUT){ await p.waitForTimeout(200); await p.screenshot({path: `${OUT}/${n}-venster.png`}); }
    await p.click("dialog .btn.acc"); await p.getByText("Turns on 05 Jun 2027, 07:30").waitFor(); assert.deepEqual(await timers(), [["style-6", new Date("2027-06-05T07:30").getTime(), 1]]);
    await p.click('[data-timer="12"]'); assert.equal(await p.locator("dialog [name=on]").inputValue(), ""); assert.match(await p.locator("dialog").innerText(), /own season/); await p.click("dialog .btn.acc"); await p.locator('[data-tdel][data-k="style-12"]').waitFor(); if (OUT){ await p.waitForTimeout(3000); await p.screenshot({path: `${OUT}/${n}.png`}); }
    for (const x of ["6", "12"]){ await p.click(`[data-tdel][data-k="style-${x}"]`); await p.waitForFunction(k => !document.querySelector(`[data-tdel][data-k="style-${k}"]`), x); } assert.deepEqual(await timers(), []);
    if (n === "admin-pc"){ await p.click('[data-timer="2"]'); await p.fill("dialog [name=at]", "2020-01-01T10:00"); await p.click("dialog .btn.acc"); assert(await p.locator("dialog").isVisible()); assert.deepEqual(await timers(), []); }
    await p.context().close(); }
  await b.close(); await mf.dispose(); fs.rmSync(dir, {recursive: true}); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
