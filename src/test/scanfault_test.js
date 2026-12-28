// Which scans count (scanFault, oldLevels, fixscan in auth/worker.js): impossible values get a reason and count nowhere, a typed level never counts, an admin's correction does.
// Needs miniflare@3; run: NODE_PATH=<folder with it> node src/test/scanfault_test.js
const {Miniflare, Response} = require("miniflare"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
(async () => {
  const src = fs.readFileSync(path.join(__dirname, "../auth/worker.js"), "utf8");
  const check = new Function(src.match(/const GEAR_TOP = [\s\S]*?\n\}\n/)[0] + src.match(/const cNum = .*/)[0] + "return scanFault;")(), st = (str, dex, int, luk, acc, atkMin, atkMax, magic) => ({str, dex, int, luk, acc, atkMin, atkMax, magic, critRate: 20, critDmg: 150});
  // real scans: the strongest ones seen until 25 Dec 2026 are fine
  for (const [job, lv, ...v] of [["fpwizard", 87, 4, 4, 455, 53, 173, 44, 59, 346], ["fpwizard", 32, 5, 5, 187, 25, 87, 24, 33, 187], ["cleric", 58, 4, 4, 321, 40, 140, 43, 57, 289], ["hunter", 66, 54, 339, 4, 4, 143, 621, 791, 2], ["assassin", 91, 4, 50, 4, 464, 163, 848, 1071, 2],
    ["spearman", 62, 307, 50, 4, 4, 107, 426, 1077, 2], ["bandit", 31, 11, 25, 4, 129, 73, 71, 208, 2], ["thief", 14, 4, 5, 4, 77, 37, 31, 93, 2], ["beginner", 35, 167, 39, 7, 7, 63, 89, 297, 3], ["fighter", 47, 233, 41, 4, 4, 116, 502, 617, 2]]) assert.equal(check(job, lv, st(...v)), null, job + lv);
  // no weapon on, ability points not spent or put in HP, and the best equipment there is with a perfect (Chaos) scroll on every slot plus buffs: all fine
  assert.equal(check("assassin", 63, st(4, 41, 4, 316, 125, 6, 7, 2)), null); assert.equal(check("beginner", 18, st(4, 9, 4, 8, 25, 5, 9, 2)), null); assert.equal(check("warrior", 80, st(380, 50, 4, 4, 107, 426, 1077, 2)), null);
  const GT = new Function(src.match(/const GEAR_TOP = [\s\S]*?\};/)[0] + "return GEAR_TOP;")();
  for (const [cls, main, mult] of [["warrior", "str", 3.5], ["bowman", "dex", 2.7], ["thief", "luk", 2.5], ["magician", "int", 0]]) for (let lv = 10; lv <= 100; lv += 10){
    const [s4, w, m, a] = GT[cls][lv / 10 - 1], q = {str: 4, dex: 4, int: 4, luk: 4}; q[main] = 25 + 5 * (lv - 1) - 12 + s4; const atk = Math.floor((w + 105) * (1 + (q[main] * mult + (cls === "magician" ? 0 : 8)) / 100));
    assert.equal(check(cls, lv, {...q, acc: Math.floor((1.2 * (cls === "magician" ? q.int : q.dex) + 2 * lv + 0.6 * q.luk) / {warrior: 2.5, bowman: 4.8, thief: 4, magician: 5.1}[cls]) + 10 + a + 40, atkMin: mult ? atk >> 1 : 5, atkMax: mult ? atk : 9, magic: mult ? 2 : (q.int >> 1) + m + 80, critRate: 60, critDmg: 200}), null, cls + lv + " with perfect equipment"); }
  // and what was wrong: level 73 read as 23, 61 as 161, attack misread, a stat with a digit too many, nothing read
  const wrong = (re, job, lv, ...v) => assert.match(String(check(job, lv, st(...v))), re);
  wrong(/too high for level 23/, "warrior", 23, 342, 68, 4, 4, 125, 434, 1092, 2); wrong(/too low for level 161/, "bandit", 161, 41, 31, 5, 278, 75, 310, 592, 22); wrong(/above the highest/, "assassin", 66, 5, 56, 5, 333, 141, 6, 2, 2);
  wrong(/too high/, "cleric", 58, 4, 4, 3210, 40, 140, 43, 57, 289); wrong(/Magic/, "cleric", 58, 4, 4, 321, 40, 140, 43, 57, 989); wrong(/Attack/, "hunter", 66, 54, 339, 4, 4, 143, 621, 7910, 2); wrong(/Accuracy/, "hunter", 66, 54, 339, 4, 4, 443, 621, 791, 2);
  wrong(/Not read: INT/, "hunter", 66, 54, 339, undefined, 4, 143, 621, 791, 2); assert.match(check("hunter", null, {}), /level/);

  const mf = new Miniflare({modules: true, script: src.replace("now - fillAt < 864e5", "false").replace("t < ?1 - 86400000", "t < ?1"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", CLASSICRANK_KEY: "k"},
    outboundService: r => { const q = new URL(r.url).searchParams; return Response.json({data: q.get("world") === "windia" && q.get("names").split(",").includes("typed") ? [{name: "Typed", level: 41, family: "Thief"}] : []}); }});
  const db = await mf.getD1Database("DB"), now = Date.now(), run = (q, ...b) => db.prepare(q).bind(...b).run();
  for (const q of fs.readFileSync(path.join(__dirname, "../auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await run(q);
  for (const [id, t] of [["11111", "a"], ["22222", "b"]]){ await run("INSERT INTO users (id, name, updated, created) VALUES (?, 'n', 0, 1)", id); await run("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)", crypto.createHash("sha256").update(t.repeat(30)).digest("base64url"), id, now + 1e9); }
  // the database as it was before 25 Dec: levels that were typed after the scan, or never scanned at all
  await run("ALTER TABLE reports ADD COLUMN char TEXT"); await run("ALTER TABLE reports ADD COLUMN vals TEXT");
  await run("CREATE TABLE chars (world TEXT, name TEXT, shown TEXT, level INTEGER, job TEXT, score INTEGER, t INTEGER, user TEXT, claimed INTEGER, data TEXT, hide TEXT, PRIMARY KEY (world, name))"); await run("CREATE TABLE charlevels (world TEXT, name TEXT, level INTEGER, t INTEGER, PRIMARY KEY (world, name, level))");
  const S = {str: 4, dex: 70, int: 4, luk: 180, acc: 96, atkMin: 300, atkMax: 700, critRate: 5, critDmg: 120}, vals = (level, o) => JSON.stringify({job: "bandit", level: "" + level, str: "4", dex: "70", int: "4", luk: "180", accuracy: "96", attackMin: "300", attackMax: "700", expPct: "10", ...o});
  const char = (n, level, user, t = now) => run("INSERT INTO chars (world, name, shown, level, job, score, t, user, data) VALUES ('windia', ?, ?, ?, 'bandit', 999, ?, ?, ?)", n.toLowerCase(), n, level, t, user, JSON.stringify({st: S})), rep = (id, n, v, t = now, user = null) => run("INSERT INTO reports (id, user, kind, t, char, vals) VALUES (?, ?, 'stats', ?, ?, ?)", id, user, t, n, v);
  await char("Edited", 99, "22222"); await rep("r1", "Edited", vals(45), now - 1000, "22222"); await rep("r0", "Edited", vals(44), now - 9e7, "22222"); await char("Same", 45, null); await rep("r2", "Same", vals(45), now - 5);
  await char("Typed", 99, "22222"); await char("Nowhere", 99, "22222"); await char("Broken", 15, null); await rep("r3", "Broken", vals(15), now - 5); await run("INSERT INTO charlevels VALUES ('windia', 'edited', 99, 5), ('windia', 'edited', 44, 4), ('windia', 'typed', 99, 5)");
  const call = async (p, who, body) => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: "https://damagecheck.it", ...(who ? {Authorization: "Bearer " + who.repeat(30)} : {})}, body: body && JSON.stringify(body)})).json();
  const one = async (n, who) => (await call("/chars?world=windia&name=" + n, who)).char, mine = async n => (await call("/chars?mine=1", "b")).chars.find(c => c.name === n), row = n => db.prepare("SELECT * FROM chars WHERE name = ?").bind(n).first();
  let c = await one("Edited"); assert.deepEqual([c.level, c.score, c.lvBy], [45, null, "scan"]); assert.deepEqual(c.levels.map(x => x[1]), [44]); assert.equal((await one("Same")).score, 999); assert.equal((await db.prepare("SELECT level FROM charsbak WHERE name = 'edited'").first()).level, 99);
  assert.equal(await one("Broken"), null); assert.match((await row("broken")).fault, /too high for level 15/);
  c = await mine("Typed"); assert.deepEqual([c.level, c.lvBy, c.score], [41, "cr", null]); assert.equal((await one("Typed")).level, 41); c = await mine("Nowhere"); assert.equal(c.level, null); assert.equal(c.open, false); assert.equal(await one("Nowhere"), null);
  assert(!(await call("/admin/noscore", "a")).chars.some(x => ["typed", "nowhere", "broken"].includes(x.name)));   // never scanned or impossible: no gear score, so in no ranking
  // new scans
  const scan = (o, who = "b") => call("/scan", who, {world: "windia", name: "Edited", job: "bandit", level: 46, score: 1000, st: S, ...o}), gear = {weapon: {name: "Maple Wagner", sub: 21, st: {watk: 60}}};
  await scan({}); assert.equal((await one("Edited")).level, 46); await scan({level: 90, score: 5000, equip: true, gear}); c = await one("Edited"); assert.deepEqual([c.level, c.score], [46, null]); assert(c.gear.weapon);   // the equipment step never changes the level
  await scan({level: null, score: null, equip: true, gear}); assert.equal((await one("Edited")).level, 46);
  await scan({st: {...S, luk: 1800}}); assert.equal(await one("Edited"), null); assert.match((await mine("Edited")).fault, /too high/); assert(!(await call("/chars?world=windia&names=edited")).chars.length);
  // the admin page: the reason, and a correction that counts until the next scan
  await rep("r9", "Edited", vals(46, {luk: "1800", scanLevel: "46"}), now + 5, "22222"); const rank = async () => (await call("/admin/ranking", "a")).chars.find(x => x.id === "r9"); assert.match((await rank()).fault, /too high/);
  assert.equal((await call("/admin/action", "b", {action: "fixscan", report: "r9", vals: {}})).ok, false); assert.equal((await call("/admin/action", "a", {action: "fixscan", report: "r9", vals: {job: "bandit", level: "46"}})).ok, false);
  const V = {...JSON.parse(vals(47)), luk: "185"}; assert.equal((await call("/admin/action", "a", {action: "fixscan", report: "r9", vals: V})).ok, true); let r = await rank(); assert.equal(r.fault, null); assert(r.fixed); assert.equal(JSON.parse(r.vals).level, 47); assert.equal(JSON.parse(r.read).luk, "1800");
  c = await one("Edited"); assert.deepEqual([c.level, c.st.luk, c.lvBy, c.fault], [47, 185, "admin", undefined]); await scan({st: {...S, luk: 1800}, equip: true, gear}); c = await one("Edited"); assert.deepEqual([c.level, c.st.luk, c.lvBy], [47, 185, "admin"]);   // new equipment leaves the correction
  await call("/admin/action", "a", {action: "fixscan", report: "r9", vals: null}); assert.match((await rank()).fault, /too high/); assert.equal(await one("Edited"), null);
  await scan({}); assert.equal((await one("Edited")).lvBy, "scan");
  // a scan whose level wasn't read and was typed in instead: no level of its own
  await rep("r10", "Unread", vals(45, {scanLevel: ""})); assert.match((await call("/admin/ranking", "a")).chars.find(x => x.id === "r10").fault, /level wasn't read/);
  await run("UPDATE users SET data = ? WHERE id = '22222'", JSON.stringify({S: {charName: "Edited", level: 99, charImported: 1, char: {job: "bandit", ...S}, baseAcc: 96}})); const u = (await call("/admin/users", "a")).users.find(x => x.id === "22222"); assert.deepEqual([u.lv, u.typed, u.fault], [46, false, null]);
  await mf.dispose(); console.log("scanfault ok");
})().catch(e => { console.error(e); process.exit(1); });
