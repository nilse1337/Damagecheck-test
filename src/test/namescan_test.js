// Correcting the name of a scan on the admin page (fixscan with a name): the scan, its equipment picture and its page go to the right character, and back. Against a throwaway database.
// Then "Names to check" on the Ranking tab, with a list in the debug repo: one by one, a button per solution. Needs miniflare@3 and playwright; run: node src/test/namescan_test.js [screenshot folder]
const {Miniflare, Response} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto"), R = path.join(__dirname, "../..");
(async () => {
  const LIST = [{ids: ["n1", "n0"], read: "FnnRyder", to: "FlynnRyder", why: "w"}, {ids: ["n3"], read: "Alice", to: "AIice", why: "w"}, {ids: ["n4"], read: "THIEF", to: null, why: "w"}, {ids: ["gone"], read: "Gone", to: "Gone2"}, {ids: ["z1", "z2"], read: "JokesT", to: "Jokes", sure: true}];
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", GH_TOKEN: "x", DEBUG_REPO: "o/r"}, outboundService: r => new Response(r.url.endsWith("/names.json") ? JSON.stringify(LIST) : "")}), db = await mf.getD1Database("DB"), T = "a".repeat(30), H = 36e5, t0 = Date.now() - 9e8;
  for (const q of fs.readFileSync(path.join(R, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  await db.prepare("INSERT INTO users (id, name, updated, created) VALUES ('11111', 'Owner', 1, 1)").run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, '11111', ?)").bind(crypto.createHash("sha256").update(T).digest("base64url"), Date.now() + 1e6).run();
  const call = async (p, body) => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", body: body && JSON.stringify(body), headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + T}})).json();
  const fix = (report, name, vals = null) => call("/admin/action", {action: "fixscan", report, name, vals}), rank = async () => Object.fromEntries((await call("/admin/ranking")).chars.map(r => [r.char, r.scans]));
  await call("/me");   // makes the later columns
  const V = lv => ({job: "assassin", level: String(lv), scanLevel: String(lv), expPct: "10", accuracy: "90", str: "4", dex: "50", int: "4", luk: "250", attackMin: "240", attackMax: "500", magic: "5", critRate: "5", critDamage: "120"});
  const scan = (id, char, lv, h, user = null) => db.prepare("INSERT INTO reports (id, user, kind, t, char, vals) VALUES (?, ?, 'stats', ?, ?, ?)").bind(id, user, t0 + h * H, char, JSON.stringify(V(lv))).run();
  const page = async (name, lv, h, user = null) => { await db.prepare("INSERT INTO chars (world, name, shown, level, job, score, t, user, data, lvby) VALUES ('windia', ?, ?, ?, 'assassin', 9, ?, ?, '{}', 'scan')").bind(name.toLowerCase(), name, lv, t0 + h * H, user).run(); await db.prepare("INSERT INTO charlevels (world, name, level, t) VALUES ('windia', ?, ?, ?)").bind(name.toLowerCase(), lv, t0 + h * H).run(); };
  const pages = async () => (await db.prepare("SELECT shown, level, user FROM chars ORDER BY name").all()).results.map(r => [r.shown, r.level, r.user]), levels = async n => (await db.prepare("SELECT level, t FROM charlevels WHERE name = ? ORDER BY level").bind(n).all()).results.map(r => [r.level, (r.t - t0) / H]);

  // the right name has its own page, claimed by a player: one row, one page, still theirs, with the values of the newest scan
  await scan("f1", "FlynnRyder", 60, 0, "22222"); await scan("f2", "FnnRyder", 62, 20); await page("FlynnRyder", 60, 0, "22222"); await page("FnnRyder", 62, 20);
  await db.prepare("INSERT INTO reports (id, kind, t, char) VALUES ('f2e', 'equip', ?, 'FnnRyder')").bind(t0 + 20 * H + 3e5).run();
  assert.equal((await fix("f2", "x")).ok, false); assert.equal((await fix("f2", "FlynnRyder")).ok, true);
  assert.deepEqual(await rank(), {FlynnRyder: 2}); assert.deepEqual(await pages(), [["FlynnRyder", 62, "22222"]]); assert.deepEqual(await levels("flynnryder"), [[60, 0], [62, 20]]); assert.deepEqual(await levels("fnnryder"), []);
  let d = await call("/admin/ranking?char=flynnryder"); assert.equal(d.equip.id, "f2e"); assert.equal(d.scans[0].readas, "FnnRyder"); assert.equal(d.scans[0].fixed, false); assert.equal(JSON.parse((await db.prepare("SELECT vals FROM reports WHERE id = 'f2'").first()).vals).level, "62");
  // back to the scan
  await fix("f2"); assert.deepEqual(await rank(), {FlynnRyder: 1, FnnRyder: 1}); assert.deepEqual(await pages(), [["FlynnRyder", 60, "22222"]]); assert.deepEqual(await levels("flynnryder"), [[60, 0]]); assert.equal((await call("/admin/ranking?char=fnnryder")).equip.id, "f2e");
  await db.prepare("DELETE FROM reports").run(); await db.prepare("DELETE FROM chars").run(); await db.prepare("DELETE FROM charlevels").run();

  // no page under the right name yet: the page moves along. Another character read under the same wrong name keeps its own. Name and values in one go
  await scan("t1", "THIEF", 50, 0); await scan("t2", "THIEF", 55, 9); await page("THIEF", 55, 9);
  await fix("t2", "Second", {...V(56)}); assert.deepEqual(await rank(), {THIEF: 1, Second: 1}); assert.deepEqual(await pages(), [["THIEF", 50, null]]);
  await fix("t1", "First"); assert.deepEqual(await pages(), [["First", 50, null]]); assert.deepEqual(await levels("first"), [[50, 0]]);
  d = await call("/admin/ranking?char=second"); assert.equal(d.scans[0].fixed, true); assert.equal(JSON.parse(d.scans[0].vals).level, 56);
  // an older scan: the newer page keeps its values, only the day of that level is added. Only capitals: the same page
  await scan("o1", "F1rst", 45, -5); await fix("o1", "First"); assert.deepEqual(await pages(), [["First", 50, null]]); assert.deepEqual(await levels("first"), [[45, -5], [50, 0]]);
  await fix("t1", "FIRST"); assert.deepEqual(await pages(), [["FIRST", 50, null]]); await fix("t1"); assert.equal((await rank()).THIEF, 1);
  await db.prepare("DELETE FROM reports").run(); await db.prepare("DELETE FROM chars").run();

  // the list, one by one: same player (both scans), different players, another name
  await scan("n0", "FnnRyder", 61, 1); await scan("n1", "FnnRyder", 62, 2); await scan("n2", "FlynnRyder", 62, 3); await scan("n3", "Alice", 30, 4); await scan("n4", "THIEF", 40, 5);
  const b = await chromium.launch(), c = await b.newContext({viewport: {width: 1500, height: 900}, deviceScaleFactor: 2}), p = await c.newPage(); p.on("pageerror", e => { throw e; });
  await c.route("**/*", async r => { const u = new URL(r.request().url()), cors = {"access-control-allow-origin": "https://damagecheck.it", "access-control-allow-headers": "authorization,content-type"};
    if (u.href.startsWith("https://damagecheck.it/admin.html")) return r.fulfill({body: fs.readFileSync(path.join(R, "admin.html")), contentType: "text/html"});
    if (!u.hostname.startsWith("damagecheck-auth")) return r.abort(); if (r.request().method() === "OPTIONS") return r.fulfill({status: 204, headers: cors});
    const a = await mf.dispatchFetch("https://a" + u.pathname + u.search, {method: r.request().method(), body: r.request().postData() || undefined, headers: {Origin: "https://damagecheck.it", Authorization: r.request().headers().authorization || ""}}); return r.fulfill({status: a.status, headers: cors, json: await a.json()}); });
  await p.goto("https://damagecheck.it/admin.html"); await p.evaluate(t => localStorage.setItem("dc_admin_v1", t), T); await p.goto("https://damagecheck.it/admin.html#ranking"); await p.reload();
  const left = async n => p.waitForFunction(n => (document.querySelector("#rnames h3") || {textContent: "0 left"}).textContent.includes(n + " left") && !document.querySelector("#rnames button:disabled"), n);
  await left(3); assert.match(await p.locator("#rnames").innerText(), /read FnnRyder \(2 scans\)[^]*scan of FlynnRyder/i); if (process.argv[2]){ await p.screenshot({path: process.argv[2] + "/namen.png"}); await p.setViewportSize({width: 390, height: 844}); await p.screenshot({path: process.argv[2] + "/namen-telefoon.png"}); await p.setViewportSize({width: 1500, height: 900}); }
  await p.click("[data-nto]"); await left(2); assert.deepEqual(await rank(), {FlynnRyder: 3, Alice: 1, THIEF: 1});
  await p.click("[data-nskip]"); await p.waitForFunction(() => /THIEF/.test(document.querySelector("#rnames").textContent)); assert.equal(await p.locator("[data-nto]").count(), 0);
  await p.fill("#rnames input", "Bandito"); await p.click("#rnames form button"); await left(1); await p.click("[data-nok]"); await p.waitForFunction(() => !document.querySelector("#rnames h3"));
  assert.deepEqual(await rank(), {FlynnRyder: 3, Alice: 1, Bandito: 1}); await p.reload(); await p.waitForSelector("#rank table"); await p.waitForTimeout(500); assert.equal(await p.locator("#rnames h3").count(), 0);
  // the name field in an opened row: only the name goes, the values stay the scan's own
  await p.click('tr[data-char="Bandito"] .fold'); await p.waitForSelector(".fix summary"); await p.click(".fix summary"); if (process.argv[2]) await p.screenshot({path: process.argv[2] + "/naamveld.png"});
  await p.fill('.fixf [name="name"]', "Bandita"); await p.click("[data-fixsave]"); await p.waitForSelector('tr[data-char="Bandita"]'); assert.equal((await call("/admin/ranking?char=bandita")).scans[0].fixed, false);
  await p.click('tr[data-char="Bandita"] .fold'); await p.waitForSelector(".fix summary"); await p.click(".fix summary"); await p.click("[data-fixundo]"); await p.waitForSelector('tr[data-char="THIEF"]');
  // the certain ones go by themselves along with visits, once: put back = stays
  await scan("z1", "JokesT", 59, 6); await scan("z2", "JokesT", 60, 7); await scan("z3", "Jokes", 61, 8); const mf2 = async n => { for (let i = 0; i < n; i++){ await mf.dispatchFetch("https://a/online", {headers: {Origin: "https://damagecheck.it"}}); await new Promise(r => setTimeout(r, 300)); } };
  await mf2(4); assert.equal((await rank()).Jokes, 3); assert.equal((await rank()).JokesT, undefined); await fix("z2"); await mf2(2); assert.equal((await rank()).JokesT, 1);
  await b.close(); await mf.dispose(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
