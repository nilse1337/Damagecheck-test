// Admin ranking: the Worker's list and details against a throwaway database, then admin.html on it with the gear scores from the built index.html.
// Needs miniflare@3; run: NODE_PATH=<folder with it> node src/test/ranking_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2"};
const PIC = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
(async () => {
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(ROOT, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111"}});
  const db = await mf.getD1Database("DB"), T = "a".repeat(30), O = "b".repeat(30), now = Date.now();
  for (const q of fs.readFileSync(path.join(ROOT, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  for (const [id, name, t, S] of [["11111", "Owner", T], ["22222", "Player", O, {charName: "alpha", gear: {weapon: {name: "Maple Wagner", plus: 2, st: {watk: 60}}}}]]){
    await db.prepare("INSERT INTO users (id, name, data, updated, created) VALUES (?, ?, ?, 1, 1)").bind(id, name, S ? JSON.stringify({S}) : null).run();
    await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(t).digest("base64url"), id, now + 1e6).run(); }
  const call = async (p, t = T) => (await mf.dispatchFetch("https://a" + p, {headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + t}})).json();
  await call("/me");   // makes the later columns
  const v = (job, level, o) => ({job, level: String(level), expPct: "10", accuracy: "90", str: "4", dex: "25", int: "4", luk: "4", attackMin: "40", attackMax: "90", magic: "5", critRate: "5", critDamage: "120", ...o});
  const rows = [["s1", "Alpha", v("bandit", 40, {luk: "150", dex: "60"}), 50], ["s2", "ALPHA", v("bandit", 45, {luk: "180", dex: "70", attackMin: "300", attackMax: "700"}), 10, "22222"], ["s3", "Beta", v("cleric", 45, {int: "200", magic: "180", attackMax: ""}), 20],
    ["s4", "Gamma", v("cleric", 60, {int: "300", magic: "260", expPct: ""}), 90], ["s5", "Delta<b>", v("", 60, {expPct: "3"}), 5], ["x_debug1", "Omega", v("page", 99, {}), 1]];
  for (const [id, char, vals, min, user] of rows) await db.prepare("INSERT INTO reports (id, user, name, kind, t, char, vals, auto, pic) VALUES (?, ?, 'n', 'stats', ?, ?, ?, 1, ?)").bind(id, user || null, now - min * 60e3, char, JSON.stringify(vals), PIC).run();
  await db.prepare("INSERT INTO reports (id, kind, t, char) VALUES ('i1', 'item', ?, 'Item')").bind(now).run();

  const L = (await call("/admin/ranking")).chars;
  assert.deepEqual(L.map(r => [r.id, r.scans]).sort(), [["s2", 2], ["s3", 1], ["s4", 1], ["s5", 1]]);   // the newest scan of each, no debug series or items
  const one = await call("/admin/ranking?char=Alpha"); assert.deepEqual(one.scans.map(r => r.id), ["s2", "s1"]); assert.equal(one.account.id, "22222"); assert.equal(one.account.gear.weapon.name, "Maple Wagner");
  assert.equal((await call("/admin/ranking?char=Beta")).account, null); assert.equal((await call("/admin/ranking", O)).error, "not allowed");

  const b = await chromium.launch();
  for (const [n, o] of [["pc", {viewport: {width: 1600, height: 900}}], ["telefoon", {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}]]){
    const c = await b.newContext({...o, deviceScaleFactor: 2}), hosts = [];
    await c.route("**/*", async r => { const u = new URL(r.request().url()), cors = {"access-control-allow-origin": "https://damagecheck.it", "access-control-allow-headers": "authorization,content-type"};
      if (u.hostname === "damagecheck.it"){ const f = path.join(ROOT, u.pathname === "/" ? "index.html" : u.pathname); return fs.existsSync(f) ? r.fulfill({body: fs.readFileSync(f), contentType: mime[f.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status: 404, body: ""}); }
      if (u.hostname.startsWith("damagecheck-auth")){ if (r.request().method() === "OPTIONS") return r.fulfill({status: 204, headers: cors});
        if (u.pathname === "/admin/reportphotos") return r.fulfill({headers: cors, json: {ok: true, photos: [], text: "x\n\nAlso read:\nHP           1294 / 1294\nWeapon Def   147\n"}});
        const a = await mf.dispatchFetch("https://a" + u.pathname + u.search, {method: r.request().method(), body: r.request().postData() || undefined, headers: {Origin: "https://damagecheck.it", Authorization: r.request().headers().authorization || ""}}); return r.fulfill({status: a.status, headers: cors, json: await a.json()}); }
      if (u.hostname === "classicrank.com" && u.searchParams.get("names")) return r.fulfill({headers: cors, json: {data: u.searchParams.get("world") === "zenith" ? [{name: "Beta", level: 46, family: "Magician"}] : [{name: "Alpha", level: 45, family: "Thief"}, {name: "Beta", level: 90, family: "Warrior"}, {name: "Gamma", level: 12, family: "Magician"}]}});
      hosts.push(u.hostname); return r.abort(); });
    const p = await c.newPage(); p.on("pageerror", e => { throw e; });
    await p.goto("https://damagecheck.it/admin.html"); await p.evaluate(t => { localStorage.setItem("dc_admin_v1", t); localStorage.setItem("msacc-fire-ice-v4", "mine"); }, T);
    await p.goto("https://damagecheck.it/admin.html#ranking"); await p.reload();
    await p.waitForFunction(() => document.querySelector("#rank") && document.querySelector("#rstate").textContent === "", null, {timeout: 25000});
    const names = () => p.locator("#rank .fold").allInnerTexts(), scores = await p.locator("#rank tr.click td:nth-child(4)").allInnerTexts();
    console.log(n, await names(), scores);
    assert.equal(scores[3], "–"); const S = scores.slice(0, 3).map(x => +x.replace(/,/g, "")); assert(S.every(x => x > 0) && S[0] > S[1] && S[1] > S[2]); assert.equal((await names())[3], "Delta<b>");
    assert.deepEqual(await p.evaluate(() => [localStorage.getItem("msacc-fire-ice-v4"), localStorage.getItem("dc_newuser"), sessionStorage.length, document.querySelectorAll("iframe").length]), ["mine", null, 0, 0]);   // your own data untouched, no Debug view left
    assert(!hosts.includes("gc.zgo.at"));
    // priorities: job, then level: equal jobs are ordered by level; without a value = last
    await p.selectOption('[data-p="0"]', "job"); assert.equal(await p.inputValue('[data-p="1"]'), "level");
    assert.deepEqual(await names(), ["ALPHA", "Gamma", "Beta", "Delta<b>"]);
    await p.click('[data-pd="1"]'); assert.deepEqual(await names(), ["ALPHA", "Beta", "Gamma", "Delta<b>"]);
    // taking a criterion that stands elsewhere swaps the two
    await p.selectOption('[data-p="1"]', "job"); assert.deepEqual([await p.inputValue('[data-p="0"]'), await p.inputValue('[data-p="1"]')], ["level", "job"]);
    await p.selectOption('[data-p="1"]', ""); await p.selectOption('[data-p="1"]', "level"); assert.deepEqual([await p.inputValue('[data-p="0"]'), await p.inputValue('[data-p="1"]')], ["level", ""]);
    // a column heading: priority 1, again: the other way round. Equal level: EXP %, unknown last
    await p.click('[data-rk="magic"]'); await p.click('[data-rk="level"]'); assert.deepEqual(await names(), ["Delta<b>", "Gamma", "ALPHA", "Beta"]);
    await p.click('[data-rk="level"]'); assert.equal((await names())[3].slice(0, 5), "Gamma".slice(0, 5));
    await p.reload(); await p.waitForSelector("#rank table"); assert.equal(await p.inputValue('[data-p="0"]'), "level");   // remembered
    await p.waitForFunction(() => document.querySelector("#rstate").textContent === "", null, {timeout: 25000}); await p.click('[data-rk="score"]');
    await p.click('tr[data-char="ALPHA"] .fold'); await p.waitForSelector(".more .grid"); await p.waitForTimeout(400);
    const t = await p.locator(".more").innerText(); for (const x of ["Maple Wagner", "Player", "1294 / 1294", "Weapon Def", "Scans (2)"]) assert(t.includes(x), x);
    await p.click('[data-rk="magic"]'); await p.waitForSelector(".more .grid"); assert.equal(await p.locator(".more").count(), 1);   // stays open in another order
    if (OUT) await p.screenshot({path: `${OUT}/${n}.png`});
    await p.click('tr[data-char="ALPHA"]'); assert.equal(await p.locator(".more").count(), 0);
    // pages for older scans: Beta is another job on Windia, so Zenith; Gamma can't have lost levels
    if (n === "pc"){ await p.click("#rfill button"); await p.waitForFunction(() => /made/.test(document.querySelector("#rfill").textContent), null, {timeout: 15000}); assert(/2 character pages made. 1 not found/.test(await p.locator("#rfill").innerText()));
      assert.deepEqual((await db.prepare("SELECT world, name, user FROM chars ORDER BY name").all()).results, [{world: "windia", name: "alpha", user: null}, {world: "zenith", name: "beta", user: null}]); }
    await c.close();
  }
  await b.close(); await mf.dispose(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
