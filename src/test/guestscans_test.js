// Scans sent before logging in show on the account that saved the same values, also after its name was corrected; a shared name alone links nothing. Against a throwaway database.
// Needs miniflare@3 and playwright; run: node src/test/guestscans_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), OUT = process.argv[2], src = f => fs.readFileSync(path.join(R, f), "utf8");
(async () => {
  const mf = new Miniflare({modules: true, script: src("src/auth/worker.js"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111"}}), db = await mf.getD1Database("DB");
  for (const q of src("src/auth/schema.sql").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const T = "a".repeat(30), t = Date.now() - 4 * 864e5, st = {str: 4, dex: 40, int: 4, luk: 467, atkMin: 797, atkMax: 1013, magic: 2};
  const vals = o => JSON.stringify({job: "assassin", level: "90", accuracy: "168", str: "4", dex: "40", int: "4", luk: "467", attackMin: "797", attackMax: "1013", magic: "2", ...o});
  const user = (id, name, S, snaps = []) => db.prepare("INSERT INTO users (id, name, updated, created, data) VALUES (?, ?, 1, 1, ?)").bind(id, name, JSON.stringify({S, H: {snaps, pics: {}}})).run();
  await user("11111", "Owner", {});
  await user("22222", "Nacho", {charName: "NachoPeak", level: 90, charImported: t - 2000, char: {job: "assassin", ...st}, gear: {cape: {name: "Old Raggedy Cape"}}});   // the name was read wrong and corrected later
  await user("33333", "Namesake", {charName: "Shared", level: 90, charImported: t, char: {job: "assassin", ...st, luk: 300}});
  await user("44444", "Alt", {charName: "Main", char: {job: "page", ...st, str: 200}, gear: {cape: {name: "Of Main"}}}, [{id: "s", t: t + 9e8, name: "Older", lv: 90, st: {...st, luk: 111}}]);
  await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, '11111', ?)").bind(crypto.createHash("sha256").update(T).digest("base64url"), Date.now() + 1e7).run();
  const call = async p => (await mf.dispatchFetch("https://a" + p, {headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + T}})).json();
  await call("/me");   // makes the later columns
  for (const [id, char, v, at, by] of [["peak", "hlscnoPeak", vals(), t], ["far", "Stranger", vals(), t + 9e6], ["shared", "Shared", vals(), t + 5e6], ["older", "Older", vals({luk: "111"}), t], ["login", "Shared", vals({luk: "300"}), t + 6e6, "33333"], ["bad", "Main", "", t]])
    await db.prepare("INSERT INTO reports (id, user, kind, t, char, vals, auto) VALUES (?, ?, 'stats', ?, ?, ?, 1)").bind(id, by || null, at, char, v).run();
  const of = async id => { const j = await call("/admin/user?id=" + id); return [j.reports.map(r => r.id), j.guest.map(r => r.id)]; };
  assert.deepEqual(await of("22222"), [[], ["peak"]]); assert.deepEqual(await of("33333"), [["login"], []]); assert.deepEqual(await of("44444"), [[], ["older"]]);
  const acc = async n => (await call("/admin/ranking?char=" + n)).account;
  assert.deepEqual(await acc("hlscnoPeak"), {id: "22222", name: "Nacho", as: "NachoPeak", gear: {cape: {name: "Old Raggedy Cape"}}});
  assert.deepEqual(await acc("Older"), {id: "44444", name: "Alt", as: "Older", gear: {}});   // from its history: not the equipment of the character it plays now
  assert.equal(await acc("Stranger"), null); assert.equal((await acc("Shared")).id, "33333"); console.log("worker ok");

  const b = await chromium.launch(), c = await b.newContext({viewport: {width: 1440, height: 900}, deviceScaleFactor: 2}); c.on("weberror", e => { console.log("ERR", e.error().message); process.exitCode = 1; });
  const cors = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"};
  await c.route("**/*", async r => { const q = r.request(), u = new URL(q.url());
    if (u.hostname.startsWith("damagecheck-auth")){ if (q.method() === "OPTIONS") return r.fulfill({status: 204, headers: cors}); const x = await mf.dispatchFetch(q.url(), {method: q.method(), headers: {Origin: "https://damagecheck.it", Authorization: q.headers().authorization || ""}, body: q.postData() || undefined}); return r.fulfill({status: x.status, body: await x.text(), headers: {...cors, "Content-Type": "application/json"}}); }
    return u.pathname === "/admin.html" ? r.fulfill({body: src("admin.html"), contentType: "text/html"}) : r.abort(); });
  await c.addInitScript(v => { try { localStorage.setItem("dc_admin_v1", v); } catch (e) {} }, T);
  const p = await c.newPage(); await p.goto("https://damagecheck.it/admin.html#user=22222"); const tab = p.locator("#secs button", {hasText: "Stat scans"}); await tab.waitFor(); assert.match(await tab.innerText(), /1/); await tab.click();
  const sec = p.locator("#sec-scans"); assert.match(await sec.innerText(), /hlscnoPeak[\s\S]*without login[\s\S]*797/); if (OUT) await p.screenshot({path: path.join(OUT, "stat-scans.png")});
  console.log("page ok"); await b.close(); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
