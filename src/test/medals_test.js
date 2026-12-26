// Medals: merging over devices and counting invites, against a throwaway database. Needs miniflare@3 (npm i miniflare@3); run: node src/test/medals_test.js
const {Miniflare} = require("miniflare"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
(async () => {
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(__dirname, "../auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x"}});
  const db = await mf.getD1Database("DB"), O = {Origin: "https://damagecheck.it"};
  for (const q of fs.readFileSync(path.join(__dirname, "../auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const tok = id => id.repeat(6), add = async (id, created) => { await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'T', 0, ?)").bind(id, created).run();
    await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(tok(id)).digest("base64url"), id, Date.now() + 1e6).run(); };
  await add("11111", 1); await add("22222", Date.now()); await add("33333", 1); await add("44444", Date.now());
  const call = async (id, body) => (await mf.dispatchFetch("https://a/medals", {method: "POST", headers: {...O, Authorization: "Bearer " + tok(id)}, body: JSON.stringify(body)})).json();

  const a = await call("11111", {ev: {day: ["2026-12-01", "2026-12-02"]}, got: {day: [500]}, row: ["day"], frame: "gold", rowT: 10});
  assert.match(a.code, /^[\w-]{11}$/); assert.equal(a.invited, 0);
  assert.equal(a.admin, false); await db.prepare("INSERT INTO admins (id, name, by, t) VALUES ('33333', 'x', 'x', 1)").run();   // admins get every border; saying so yourself doesn't help
  assert.equal((await call("33333", {})).admin, true); assert.equal((await call("11111", {admin: true})).admin, false);
  const b = await call("11111", {ev: {day: ["2026-12-02", "2026-12-03"], "<x>": ["1"], idea: ["<b>", 5, "ok"]}, got: {day: [400, 900], idea: ["x"]}, row: ["idea", "<x>", 3], frame: "<b>", rowT: 5});   // another device: added up, older row loses, junk dropped
  assert.deepEqual(b.medals, {ev: {day: ["2026-12-01", "2026-12-02", "2026-12-03"], idea: ["ok"]}, got: {day: [400, 900], idea: []}, row: ["day", null, null, null, null], frame: "gold", rowT: 10});
  assert.equal(b.code, a.code);
  await call("11111", {by: a.code}); await call("33333", {by: a.code}); await call("22222", {by: "x".repeat(11)});     // yourself, an old account, an unknown link
  assert.equal((await call("11111", {})).invited, 0);
  await call("22222", {by: a.code}); await call("22222", {by: a.code}); await call("44444", {by: a.code});
  assert.equal((await call("11111", {})).invited, 2);                                                                 // new accounts, once each
  // asking for a new version of a border: admins only, and only a border's name
  const ask = async (id, border) => (await mf.dispatchFetch("https://a/admin/action", {method: "POST", headers: {...O, Authorization: "Bearer " + tok(id)}, body: JSON.stringify({action: "border", border})})).status;
  assert.deepEqual([await ask("11111", "zombie"), await ask("33333", "<b>"), await ask("33333", "zombie"), await ask("33333", "zombie")], [403, 400, 200, 200]);
  assert.deepEqual((await (await mf.dispatchFetch("https://a/borders")).json()).asks.map(x => x.k), ["zombie"]);
  // a border off for everyone, and on again: admins only
  const turn = async (id, border, on) => (await mf.dispatchFetch("https://a/admin/action", {method: "POST", headers: {...O, Authorization: "Bearer " + tok(id)}, body: JSON.stringify({action: "borderoff", border, on})})).status,
    off = async () => (await (await mf.dispatchFetch("https://a/online", {headers: O})).json()).off;
  assert.deepEqual([await turn("11111", "bat", false), await turn("33333", "<b>", false), await turn("33333", "bat"), await turn("33333", "bat", false), await turn("33333", "bat", false)], [403, 400, 400, 200, 200]);
  assert.deepEqual(await off(), ["border-bat"]); await turn("33333", "bat", true); assert.deepEqual(await off(), []);
  assert.equal((await mf.dispatchFetch("https://a/medals", {method: "POST", headers: O, body: "{}"})).status, 401);
  await mf.dispatchFetch("https://a/account", {method: "DELETE", headers: {...O, Authorization: "Bearer " + tok("11111")}});
  assert.equal((await db.prepare("SELECT (SELECT COUNT(*) FROM medals WHERE user = '11111') + (SELECT COUNT(*) FROM invited) AS n").first()).n, 0);
  // the Christmas gift: an account made at Christmas, or an old one with a stat scan then; not a scan of something else or on another day
  const X = Date.UTC(new Date(Date.now() - 90 * 864e5).getUTCFullYear(), 11, 25), rep = (id, user, kind, t) => db.prepare("INSERT INTO reports (id, user, kind, t) VALUES (?, ?, ?, ?)").bind(id, user, kind, t).run();
  await add("55555", X); await add("66666", X - 5 * 864e5); await add("77777", 1); await add("88888", 1);
  await rep("a", "77777", "stats", X); await rep("b", "88888", "item", X); await rep("c", "88888", "stats", X + 5 * 864e5);
  assert.deepEqual(await Promise.all(["55555", "66666", "77777", "88888"].map(async id => (await call(id, {})).xmas)), [true, false, true, false]);
  // Sakura Castle: only the account with a stat scan of Mitrandir on Windia; typed in, another account or the other world doesn't count
  const ch = (world, user, by) => db.prepare("INSERT OR REPLACE INTO chars (world, name, shown, level, job, t, user, lvby, data) VALUES (?, 'mitrandir', 'Mitrandir', 46, 'ilwizard', 1, ?, ?, '{}')").bind(world, user, by).run(), sakura = async id => (await call(id, {mitrandir: true})).mitrandir;
  await ch("windia", "55555", "cr"); await ch("zenith", "66666", "scan"); assert.deepEqual([await sakura("55555"), await sakura("66666")], [false, false]);
  await ch("windia", "55555", "scan"); assert.deepEqual([await sakura("55555"), await sakura("77777")], [true, false]);
  await db.prepare("INSERT INTO chars (world, name, shown, level, job, t, user, lvby, data) VALUES ('windia', 'inakula', 'INakula', 37, 'hunter', 1, '77777', 'scan', '{}')").run();   // Horntail: the same for iNakula
  assert.deepEqual(await Promise.all(["55555", "77777"].map(async id => (({mitrandir, inakula}) => [mitrandir, inakula])(await call(id, {inakula: true})))), [[true, false], [false, true]]);
  console.log("medals ok"); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
