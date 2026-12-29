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
  for (const [id, char, v, at, by] of [["peak", "hlscnoPeak", vals(), t], ["far", "Stranger", vals(), t + 9e6], ["shared", "Shared", vals(), t + 5e6], ["older", "Older", vals({luk: "111"}), t], ["login", "Shared", vals({luk: "300"}), t + 6e6, "33333"], ["old", "Shared", vals({luk: "290"}), t + 4e6, "33333"], ["bad", "Main", "", t]])
    await db.prepare("INSERT INTO reports (id, user, kind, t, char, vals, auto) VALUES (?, ?, 'stats', ?, ?, ?, 1)").bind(id, by || null, at, char, v).run();
  const of = async id => { const j = await call("/admin/user?id=" + id); return [j.reports.map(r => r.id), j.guest.map(r => r.id)]; };
  assert.deepEqual(await of("22222"), [[], ["peak"]]); assert.deepEqual(await of("33333"), [["login", "old"], []]); assert.deepEqual(await of("44444"), [[], ["older"]]);
  const acc = async n => (await call("/admin/ranking?char=" + n)).account;
  assert.deepEqual(await acc("hlscnoPeak"), {id: "22222", name: "Nacho", as: "NachoPeak", gear: {cape: {name: "Old Raggedy Cape"}}});
  assert.deepEqual(await acc("Older"), {id: "44444", name: "Alt", as: "Older", gear: {}});   // from its history: not the equipment of the character it plays now
  assert.equal(await acc("Stranger"), null); assert.equal((await acc("Shared")).id, "33333");
  // an admin corrects the name on the account page: its scans, page and levels follow; saving once more also does it for a name corrected before
  const act = async x => (await mf.dispatchFetch("https://a/admin/action", {method: "POST", headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + T}, body: JSON.stringify(x)})).json(), all = async q => (await db.prepare(q).all()).results;
  const rename = async (id, name, more) => { const u = (await call("/admin/user?id=" + id)).user; return act({action: "setchar", id, base: u.updated, S: {...u.data.S, charName: name, ...more}}); }, chr = async () => Object.fromEntries((await all("SELECT id, char FROM reports")).map(r => [r.id, r.char]));
  for (const [n, u] of [["hlscnopeak", "22222"], ["shared", "33333"], ["main", null]]){ await db.prepare("INSERT INTO chars (world, name, shown, level, job, t, user, data) VALUES ('windia', ?, ?, 90, 'assassin', ?, ?, '{}')").bind(n, n, t + 6e6, u).run(); await db.prepare("INSERT INTO charlevels (world, name, level, t) VALUES ('windia', ?, 90, 1)").bind(n).run(); }
  assert((await rename("22222", "NachoPeak", {level: 91})).ok); assert.equal((await chr()).peak, "hlscnoPeak");   // the player typed this name: not followed
  await db.prepare("INSERT INTO audit (t, admin, action, target, detail) VALUES (1, '11111', 'setchar', '22222', 'changed: charName')").run();
  assert((await rename("22222", "NachoPeak", {level: 90})).ok); assert.equal((await chr()).peak, "NachoPeak"); assert.deepEqual(await of("22222"), [[], ["peak"]]);
  assert((await rename("33333", "Fixed")).ok); const C = await chr(); assert.deepEqual([C.login, C.old, C.shared, C.far, C.older, C.bad], ["Fixed", "Fixed", "Shared", "Stranger", "Older", "Main"]);   // the namesake's scan keeps its name
  const pages = async () => (await all("SELECT name, shown FROM chars ORDER BY name")).map(r => r.name + " " + r.shown); assert.deepEqual(await pages(), ["fixed Fixed", "main main", "nachopeak NachoPeak"]);
  assert.deepEqual((await all("SELECT name FROM charlevels ORDER BY name")).map(r => r.name), ["fixed", "main", "nachopeak"]);
  // the scan's name was corrected first and the account's page stayed behind: it follows when the account has that name, not while it has another, and never over someone else's page
  const behind = u => db.prepare("UPDATE chars SET name = 'misread', shown = 'Misread', user = ? WHERE name IN ('nachopeak', 'misread')").bind(u).run(), save = async () => { const u = (await call("/admin/user?id=11111")).user; assert((await act({action: "setchar", id: "11111", base: u.updated, S: {charName: "Owner"}})).ok); };
  await db.prepare("UPDATE reports SET readas = 'Misread' WHERE id = 'peak'").run(); await behind("44444"); await save(); assert((await pages()).includes("misread Misread"));
  await behind("22222"); await db.prepare("INSERT INTO chars (world, name, shown, user, data) VALUES ('windia', 'nachopeak', 'x', '44444', '{}')").run(); await db.prepare("INSERT INTO audit (t, admin, action, target, detail) VALUES (1, '11111', 'setchar', '11111', 'changed: charName')").run(); await save(); assert((await pages()).includes("misread Misread"));
  await db.prepare("DELETE FROM chars WHERE name = 'nachopeak'").run(); await save(); assert.deepEqual(await pages(), ["fixed Fixed", "main main", "nachopeak NachoPeak"]);
  assert.equal((await act({action: "delchar", char: "MAIN"})).ok, true); assert.equal((await act({action: "delchar", char: "Main"})).ok, false); assert.equal((await act({action: "delchar"})).ok, false);
  assert.equal((await chr()).bad, undefined); assert.deepEqual(await pages(), ["fixed Fixed", "nachopeak NachoPeak"]); assert.equal((await all("SELECT 1 FROM users")).length, 4); console.log("worker ok");

  const b = await chromium.launch(), c = await b.newContext({viewport: {width: 1440, height: 900}, deviceScaleFactor: 2}); c.on("weberror", e => { console.log("ERR", e.error().message); process.exitCode = 1; });
  const cors = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"};
  await c.route("**/*", async r => { const q = r.request(), u = new URL(q.url());
    if (u.hostname.startsWith("damagecheck-auth")){ if (q.method() === "OPTIONS") return r.fulfill({status: 204, headers: cors}); const x = await mf.dispatchFetch(q.url(), {method: q.method(), headers: {Origin: "https://damagecheck.it", Authorization: q.headers().authorization || ""}, body: q.postData() || undefined}); return r.fulfill({status: x.status, body: await x.text(), headers: {...cors, "Content-Type": "application/json"}}); }
    return u.pathname === "/admin.html" ? r.fulfill({body: src("admin.html"), contentType: "text/html"}) : r.abort(); });
  await c.addInitScript(v => { try { localStorage.setItem("dc_admin_v1", v); } catch (e) {} }, T);
  const p = await c.newPage(); await p.goto("https://damagecheck.it/admin.html#user=22222"); const tab = p.locator("#secs button", {hasText: "Stat scans"}); await tab.waitFor(); assert.match(await tab.innerText(), /1/); await tab.click();
  const sec = p.locator("#sec-scans"); assert.match(await sec.innerText(), /NachoPeak[\s\S]*without login[\s\S]*797/); if (OUT) await p.screenshot({path: path.join(OUT, "stat-scans.png")});
  await p.goto("https://damagecheck.it/admin.html#ranking"); await p.getByText("Stranger", {exact: true}).first().click(); const del = p.locator("[data-a=delchar]"); await del.waitFor(); if (OUT) await p.screenshot({path: path.join(OUT, "ranking-verwijderen.png")});
  await del.click(); assert.equal((await chr()).far, "Stranger"); await del.click(); await p.getByText("Stranger", {exact: true}).first().waitFor({state: "detached"}); assert.equal((await chr()).far, undefined);
  console.log("page ok"); await b.close(); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
