// Character pages: the Worker's rules (who may see, claim, change and release a character) against a throwaway database, then the page and My Profile in the built index.html on it.
// Needs miniflare@3; run: NODE_PATH=<folder with it> node src/test/charpage_test.js [screenshot folder]
const {Miniflare, Response} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2"};
(async () => {
  const src = fs.readFileSync(path.join(ROOT, "src/auth/worker.js"), "utf8"), CRANK = {windia: [["OldOne", 34, "Magician"], ["First", 40, "Thief"], ["Alt", 41, "Thief"], ["Both", 40, "Thief"], ["Typed", 40, "Thief"], ["Anon1", 40, "Thief"], ["Oldthief", 41, "Thief"], ["Oldzen", 41, "Warrior"]], zenith: [["Newer", 31, "Magician"], ["First", 20, "Thief"], ["Oldzen", 42, "Thief"]]};
  const opt = script => ({modules: true, script: script.replace("now - fillAt < 864e5", "false").replace("t < ?1 - 86400000", "t < ?1"), outboundService: r => { const u = new URL(r.url), q = u.searchParams; assert.equal(u.hostname, "classicrank.com"); const N = q.get("names").split(",");
    return Response.json({data: (q.get("world") ? [q.get("world")] : ["windia", "zenith"]).flatMap(world => CRANK[world].filter(x => N.includes(x[0].toLowerCase())).map(([name, level, family]) => ({world, name, level, family})))}); }, compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", CLASSICRANK_KEY: "k"}});
  assert(src.includes("const CHARS_PUBLIC = "));
  const make = async pub => {
    const mf = new Miniflare(opt(src.replace(/const CHARS_PUBLIC = \w+/, "const CHARS_PUBLIC = " + pub))), db = await mf.getD1Database("DB");
    for (const q of fs.readFileSync(path.join(ROOT, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
    for (const [id, t] of [["11111", "a"], ["22222", "b"], ["33333", "c"]]){ await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'Discordname', 0, 1)").bind(id).run();
      await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(t.repeat(30)).digest("base64url"), id, Date.now() + 1e9).run(); }
    const call = async (p, who, body, ip = "1") => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: "https://damagecheck.it", "CF-Connecting-IP": ip, ...(who ? {Authorization: "Bearer " + who.repeat(30)} : {})}, body: body && JSON.stringify(body)})).json();
    const filled = async f => { for (let i = 0; i < 40; i++){ await call("/online"); await new Promise(r => setTimeout(r, 200)); if (await f()) return; } throw new Error("not filled"); };   // pages come in along with a visit
    return {mf, db, call, filled};
  };
  const ch = (name, o) => ({world: "windia", name, job: "bandit", level: 45, score: 1234, st: {str: 4, dex: 70, int: 4, luk: 180, acc: 96, atkMin: 300, atkMax: 700, magic: 5, critRate: 5, critDmg: 120}, fame: 3, exp: 42.5, build: "LUK bandit", skill: "savage-blow", skillLv: 20,
    gear: {weapon: {name: "Maple Wagner", sub: 9, plus: 2, slots: 1, st: {watk: 60, luk: 2}}, cape: {name: "Old Raggedy Cape", sub: 6, st: {dex: 1}}}, ...o});

  const {mf, db, call} = await make(false), get = async (n, who) => (await call(`/chars?world=windia&name=${n}`, who)).char, names = async (l, who) => (await call(`/chars?world=windia&names=${l}`, who)).chars.map(c => c.name).sort();
  assert.equal((await call("/scan", null, ch("Loose"))).claimed, false);
  assert.deepEqual(await call("/scan", "b", ch("Mine")), {ok: true, saved: true, claimed: true});
  assert.equal((await call("/scan", "a", ch("Owner"))).claimed, true);
  // not public yet: a visitor only gets the owner's, a player also their own, an admin all
  assert.deepEqual(await names("loose,MINE,owner"), ["Owner"]); assert.deepEqual(await names("loose,mine,owner", "b"), ["Mine", "Owner"]); assert.deepEqual(await names("loose,mine,owner", "c"), ["Owner"]); assert.deepEqual(await names("loose,mine,owner", "a"), ["Loose", "Mine", "Owner"]);
  assert.equal(await get("mine"), null); assert.equal((await get("mine", "b")).open, false); assert.equal((await get("owner")).open, true);
  assert.equal((await call("/chars?mine=1")).error, "not logged in");
  // claimed: only the claimer changes it
  assert.equal((await call("/scan", "c", ch("mine", {level: 99}))).saved, false); assert.equal((await call("/scan", null, ch("mine", {level: 99}))).saved, false); assert.equal((await get("mine", "b")).level, 45);
  assert.equal((await call("/scan", "b", ch("Mine", {level: 46}))).saved, true); assert.equal((await get("mine", "b")).level, 46);
  // a scan without login first, claimed later by a scan with login
  assert.equal((await call("/scan", "c", ch("Loose"))).claimed, true);
  assert.equal((await call("/unclaim", "b", {world: "windia", name: "Loose"})).ok, false); assert.equal((await call("/unclaim", "c", {world: "windia", name: "Loose"})).ok, true); assert.equal((await get("loose", "a")).claimed, false);
  assert.equal((await call("/scan", "c", ch("Loose"))).claimed, true); assert.equal((await call("/unclaim", "a", {world: "windia", name: "Loose"})).ok, false); assert.deepEqual([(await get("loose", "a")).can, (await get("loose", "c")).can], [false, true]); assert.equal((await call("/unclaim", "c", {world: "windia", name: "Loose"})).ok, true);   // an admin can't either
  // first saved in the wrong world: the owner's next scan takes the page along, with what is hidden; someone else's scan leaves it
  await call("/scan", "b", ch("Zeni")); await call("/hide", "b", {world: "windia", name: "Zeni", hide: ["stats"]}); await call("/scan", null, ch("Zeni", {world: "zenith"}), "3"); assert(await get("zeni", "b")); await db.batch(["chars", "charlevels"].map(t => db.prepare(`DELETE FROM ${t} WHERE world = 'zenith'`)));
  assert.equal((await call("/scan", "b", ch("Zeni", {world: "zenith", level: 46}))).claimed, true); assert.equal(await get("zeni", "b"), null);
  assert.deepEqual((await db.prepare("SELECT world, level, hide FROM chars WHERE name = 'zeni'").all()).results, [{world: "zenith", level: 46, hide: ",stats,"}]); assert.deepEqual((await db.prepare("SELECT world, level FROM charlevels WHERE name = 'zeni' ORDER BY level").all()).results, [{world: "zenith", level: 45}, {world: "zenith", level: 46}]); await db.prepare("DELETE FROM chars WHERE name = 'zeni'").run();
  // pages that stand in the wrong world move by themselves, claimed or not; never when the class or the level says it is someone else, or the name is in both worlds
  { const Z = await make(true), at = async () => Object.fromEntries((await Z.db.prepare("SELECT name, world FROM chars").all()).results.map(c => [c.name, c.world])); CRANK.zenith.push(["Zena", 45, "Thief"], ["Zenb", 45, "Thief"], ["Zenc", 45, "Warrior"], ["Zend", 20, "Thief"]);
    await Z.call("/scan", "b", ch("Zena")); for (const n of ["Zenb", "Zenc", "Zend", "First"]) await Z.call("/scan", null, ch(n)); await Z.call("/hide", "b", {world: "windia", name: "Zena", hide: ["gear"]});
    await Z.db.prepare("DROP TABLE IF EXISTS worldbak").run(); await Z.filled(async () => (await at()).zenb === "zenith"); assert.deepEqual(await at(), {zena: "zenith", zenb: "zenith", zenc: "windia", zend: "windia", first: "windia"});
    assert.deepEqual(await Z.db.prepare("SELECT hide, user FROM chars WHERE name = 'zena'").first(), {hide: ",gear,", user: "22222"}); assert.equal((await Z.db.prepare("SELECT world FROM charlevels WHERE name = 'zena'").first()).world, "zenith"); assert.equal((await Z.db.prepare("SELECT COUNT(*) AS n FROM worldbak WHERE world = 'windia'").first()).n, 5); await Z.mf.dispose(); }
  // bad input, and nothing of the account in any answer
  for (const o of [{world: "x"}, {name: "a<b>"}, {job: "<i>"}, {level: 0}, {level: 300}]) assert.equal((await call("/scan", null, ch("Fine", o), "2")).ok, false);
  await call("/scan", "b", ch("Dirty", {gear: {weapon: {name: "x".repeat(99), st: {watk: "<b>", luk: 3}}, "<b>": {name: "y"}}, build: 5, fame: "x", skill: "<i>"}));
  const d = await get("dirty", "b"); assert.deepEqual(Object.keys(d.gear), ["weapon"]); assert.deepEqual(d.gear.weapon.st, {luk: 3}); assert.equal(d.gear.weapon.name.length, 60); assert(!("fame" in d) && !("skill" in d));
  assert(!/22222|11111|Discordname/.test(JSON.stringify([await get("mine", "a"), await call("/chars?mine=1", "b"), await get("owner"), await call("/chars?world=windia&names=owner")])));
  let r; for (let i = 0; i < 45; i++) r = await call("/scan", null, ch("Flood"), "9"); assert.equal(r.error, "too many");
  // scans switched off on the admin page: nothing is kept
  await db.prepare("INSERT INTO offswitches (k, t) VALUES ('scans', 1)").run(); assert.equal((await call("/scan", null, ch("Later"), "3")).saved, false); await db.prepare("DELETE FROM offswitches").run();
  // public: everybody gets everything, equipment only of claimed characters
  const P = await make(true), one = async n => (await P.call("/chars?world=windia&name=" + n)).char; await P.call("/scan", null, ch("Loose")); await P.call("/scan", "b", ch("Mine"));
  let pl = await one("loose"); assert.equal(pl.claimed, false); assert.equal(pl.open, true); assert(!pl.gear); assert((await one("mine")).gear.weapon);
  await P.call("/unclaim", "b", {world: "windia", name: "Mine"}); assert(!(await one("mine")).gear);
  // equipment scanned without a login: kept for the admin page, on no public page, also not when someone claims the character with only a stat window
  const rank = async n => (await P.call("/admin/ranking?char=" + n, "a")).gear, bare = o => ({gear: undefined, ...o});
  await P.call("/scan", null, ch("Anon", bare())); assert.equal(await rank("anon"), null); await P.call("/scan", null, ch("Anon")); assert.equal(await rank("anon"), null);   // a page from before: could be another character's
  await P.call("/scan", null, ch("Anon", {equip: true})); assert.equal((await rank("Anon")).items.weapon.name, "Maple Wagner"); let an = await one("anon"); assert(!("gear" in an || "gearAt" in an || "gearLoose" in an));
  await P.call("/scan", null, ch("Anon", bare({level: 47}))); assert.equal((await rank("Anon")).items.weapon.plus, 2); assert.equal((await one("anon")).level, 47);   // a new stat window leaves the equipment
  await P.call("/scan", "b", ch("Anon", bare())); an = await one("anon"); assert(an.claimed && !an.gear); assert((await rank("Anon")).items.weapon);
  await P.call("/scan", "b", ch("Anon", {equip: true})); assert((await one("anon")).gear.weapon); await P.call("/scan", "b", ch("Anon", bare())); assert((await one("anon")).gear.weapon);
  // old scans get a page: values from the scan, never over a newer row, nothing of who sent it
  const v = {job: "cleric", level: "33", str: "4", dex: "4", int: "150", luk: "25", accuracy: "80", magic: "130", attackMax: "", critDamage: "120", expPct: "12"};
  for (const [id, char] of [["o1", "OldOne"], ["o2", "Loose"], ["o3", "a b"]]) await P.db.prepare("INSERT INTO reports (id, user, name, kind, t, char, vals) VALUES (?, '22222', 'Discordname', 'stats', 5, ?, ?)").bind(id, char, JSON.stringify(v)).run();
  await P.filled(() => one("oldone")); assert.equal((await one("oldone")).score ?? null, null);
  const none = (await P.call("/admin/noscore", "a")); assert.deepEqual([none.chars.map(c => c.name), none.typed], [["oldone"], 0]); assert.equal((await P.call("/admin/noscore", "b")).error, "not allowed");
  const sc = o => ({chars: [{world: "windia", name: "OldOne", t: 5, score: 77, ...o}]}); assert.equal((await P.call("/score", null, sc())).ok, false); assert.equal((await P.call("/score", "b", sc())).n, 0); assert.equal((await P.call("/score", "a", sc({t: 6}))).n, 0); assert.equal((await P.call("/score", "a", sc())).n, 1); assert.equal((await P.call("/score", "a", sc({score: 99}))).n, 0);
  pl = await one("oldone"); assert.deepEqual([pl.name, pl.level, pl.score, pl.t, pl.claimed, pl.exp], ["OldOne", 33, 77, 5, false, 12]); assert.deepEqual(pl.st, {str: 4, dex: 4, int: 150, luk: 25, acc: 80, magic: 130, critDmg: 120}); assert.equal((await one("loose")).level, 45); assert(!/Discordname|22222/.test(JSON.stringify(pl)));
  // the levels: earlier scans at the fill, then one point per new level; a level above the last scan stays out
  await P.db.batch([["p1", 28, 1], ["p2", 28, 2], ["p3", 88, 3], ["n1", 30, 9]].map(([id, lv, t]) => P.db.prepare("INSERT INTO reports (id, kind, t, char, vals) VALUES (?, 'stats', ?, 'Newer', ?)").bind(id, t, JSON.stringify({...v, level: "" + lv}))));   // at once: a fill of an earlier visit can still be busy
  await P.filled(async () => (await P.call("/chars?world=zenith&name=newer")).char);
  await P.call("/scan", null, ch("Newer", {world: "zenith", level: 31})); await P.call("/scan", null, ch("Newer", {world: "zenith", level: 31}));
  const lv = (await P.call("/chars?world=zenith&names=newer,nobody&levels=1")).chars; assert.equal(lv.length, 1); assert.deepEqual(lv[0].levels.map(x => x[1]), [28, 30, 31]); assert.equal(lv[0].levels[0][0], 1);
  assert.deepEqual((await P.call("/chars?world=zenith&name=Newer")).char.levels, lv[0].levels);
  // search: part of a name, names that start with it first, one world
  await P.call("/scan", null, ch("Anew")); await P.call("/scan", null, ch("Newbie")); const find = async (q, w = "windia") => (await P.call(`/chars?world=${w}&q=${q}`)).chars;
  assert.deepEqual((await find("NEW")).map(c => c.name), ["Newbie", "Anew"]); assert.deepEqual((await find("new", "zenith")).map(c => c.name), ["Newer"]); assert.deepEqual(await find("zzz"), []); for (const t of ["newbei", "nwebie", "newby", "nevbie", "newble", "newbiee"]) assert.equal((await find(t))[0].name, "Newbie", t); assert.deepEqual(await find("thranduil"), []); assert.equal((await P.call("/chars?world=windia&q=%25")).ok, false);
  await P.mf.dispose();
  // account deleted: its characters go too
  await call("/scan", "c", ch("Gone")); await mf.dispatchFetch("https://a/account", {method: "DELETE", headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + "c".repeat(30)}}); assert.equal(await get("gone", "a"), null); assert.equal(await db.prepare("SELECT 1 FROM charlevels WHERE name = 'gone'").first(), null);
  await call("/scan", "b", ch("Second", {job: "cleric", level: 31, gear: {}, score: 800})); await call("/scan", null, ch("Loose"));
  // characters saved in accounts from before there were pages: that account's at once, without a visit of its owner
  const O = await make(true), T0 = Date.now() - 9e6, rep = (id, user, char, t, level = 40) => O.db.prepare("INSERT INTO reports (id, user, kind, t, char, vals) VALUES (?, ?, 'stats', ?, ?, ?)").bind(id, user, t, char, JSON.stringify({job: "bandit", level: "" + level, str: 4, dex: 70, int: 4, luk: 180, accuracy: 96, attackMin: 300, attackMax: 700, expPct: 12.5})).run();
  const sv = (name, t = T0 + 9, lv = 40) => ({name, t, lv, job: "bandit", st: ch("x").st, gear: ch("x").gear, exp: {pct: 12.5}, build: "DEX daggers"}), seen = async (n, who) => (await O.call("/chars?world=windia&name=" + n, who)).char;
  const own = (id, S, ...snaps) => O.db.prepare("UPDATE users SET data = ? WHERE id = ?").bind(JSON.stringify({S, H: {snaps}}), id).run(), mine = async who => (await O.call("/chars?mine=1", who)).chars.map(c => c.name).sort();
  await O.call("/me", "b"); await O.call("/scan", null, ch("Alt", {level: 44}));   // Alt: a newer scan without login keeps its values and becomes yours
  await own("22222", {charName: "First"}, sv("First", T0, 38), sv("First"), sv("Alt"), sv("Both"), sv("Misread"));
  await own("33333", {charName: "Newguy", charImported: T0, level: 12, char: {job: "bandit", str: 4, dex: 30}, baseAcc: 50, cozyWorld: "zenith"}, sv("Both"), sv("Alt", T0 + 20));
  await own("11111", {charName: "Typed"}, sv("Typed"), sv("Anon1"));   // this account never sent a scan: only the name someone scanned
  await rep("r1", "22222", "FIRST", T0 - 9, 37); await rep("r5", "33333", "Both", T0 + 3); await rep("r4", "22222", "Both", T0 + 5); await rep("r8", null, "Anon1", T0); await rep("r9", null, "Nobody1", T0);
  let f0; await O.filled(() => seen("first")); assert.deepEqual(await mine("b"), ["Alt", "First"]); assert.deepEqual(await mine("c"), ["Both"]); assert.deepEqual(await mine("a"), ["Anon1", "Typed"]);   // Both: the first scan wins. Newguy: never scanned and not on ClassicRank, so there is no level that counts
  f0 = await seen("typed"); assert.deepEqual(Object.keys(f0).sort(), ["can", "claimed", "hide", "job", "level", "levels", "lvBy", "mine", "name", "open", "t", "world"]); assert.deepEqual(f0.levels, []); assert.deepEqual([f0.level, f0.lvBy], [40, "cr"]); assert(!f0.hide.includes("auto")); assert((await seen("typed", "a")).st);   // never scanned: name, level and job
  await O.call("/scan", "a", ch("Typed")); assert.deepEqual((await seen("typed")).hide, []); await O.db.prepare("UPDATE chars SET hide = ',auto,score,' WHERE name = 'typed'").run();
  assert.equal(await seen("nobody1"), null); assert.equal(await seen("misread"), null);
  const ns = await O.call("/admin/noscore", "a"); assert.deepEqual([ns.pages, ns.typed, ns.unknown], [5, 1, 3]); assert(!/22222|33333/.test(JSON.stringify(ns)));
  let f = await seen("first", "b"); assert.equal(f.t, T0 - 9); assert.equal(f.build, "LUK bandit"); assert.equal(f.exp, 12.5); assert.deepEqual(f.levels, [[T0 - 9, 37]]); assert(f.gear.weapon); assert.deepEqual(f.hide, ["gear"]); assert(!(await seen("first")).gear);   // from your private history: hidden until you show it
  assert.equal((await O.call("/score", "c", {chars: [{world: "windia", name: "First", t: f.t, score: 1234}]})).n, 0); assert.equal((await O.call("/score", "b", {chars: [{world: "windia", name: "First", t: f.t, score: 1234}]})).n, 1);
  f = await seen("alt", "b"); assert.equal(f.level, 44); assert.equal(f.mine, true);
  // released: the old save doesn't take it back, a new scan does
  await O.call("/unclaim", "b", {world: "windia", name: "Alt"}); await O.call("/unclaim", "c", {world: "windia", name: "Both"}); assert.deepEqual(await mine("b"), ["Both", "First"]); assert.deepEqual(await mine("c"), ["Alt"]);   // but the other account that has it saved gets it
  await O.call("/unclaim", "c", {world: "windia", name: "Alt"}); assert.deepEqual(await mine("c"), []); assert.deepEqual(await mine("b"), ["Both", "First"]); assert.equal((await O.call("/scan", "b", ch("Alt"))).claimed, true);
  // hiding: only the claimer, and the Worker leaves it out everywhere
  assert.equal((await O.call("/hide", "a", {world: "windia", name: "First", hide: ["score"]})).ok, false); assert.equal((await O.call("/hide", null, {world: "windia", name: "First", hide: []})).ok, false);
  const all = ["score", "stats", "gear", "exp", "build", "fame", "levels"]; assert.deepEqual((await O.call("/hide", "b", {world: "windia", name: "First", hide: [...all, "x"]})).hide, all);
  for (const who of [null, "a", "c"]){ f = await seen("first", who); for (const k of ["st", "gear", "exp", "build", "skill", "skillLv", "fame"]) assert(!(k in f), k); assert(!f.score); assert.deepEqual(f.levels || [], []); }
  f = (await O.call("/chars?world=windia&names=first&levels=1", "a")).chars[0]; assert.equal(f.score, null); assert.deepEqual(f.levels, []); assert.equal((await O.call("/chars?world=windia&q=first")).chars[0].score, null);
  f = await seen("first", "b"); assert.equal(f.score, 1234); assert(f.st && f.gear && f.levels.length === 1); await O.call("/scan", "b", ch("First")); assert.equal((await seen("first")).score ?? null, null);   // a new scan keeps your choice
  await O.call("/hide", "b", {world: "windia", name: "First", hide: []}); assert.equal((await seen("first")).score, 1234);
  // the stats over time: only scans that count, of the claimer or from before the claim, and nothing for others when stats or levels are hidden
  const hist = async who => (await O.call("/chars?world=windia&name=first&stats=1", who)).stats, now = Date.now(), old = (await hist()).length; assert.equal(old, 1);
  await rep("h1", "22222", "First", T0 - 99, 30); await rep("h2", null, "First", now + 5e3); await rep("h3", "33333", "First", T0 - 50); await rep("h4", "22222", "First", T0 - 40, 99); await rep("h5", null, "First", T0 - 30); await rep("h6", "22222", "First", T0 - 20); await O.db.prepare("UPDATE reports SET vals = json_set(vals, '$.job', 'cleric') WHERE id = 'h6'").run();
  assert.deepEqual((await hist()).map(x => x[0]), [T0 - 99, T0 - 30, T0 - 9]); assert.equal((await hist())[0][1].luk, 180); assert(!/22222|33333/.test(JSON.stringify(await hist())));
  for (const h of ["stats", "levels"]){ await O.call("/hide", "b", {world: "windia", name: "First", hide: [h]}); for (const who of [null, "a", "c"]) assert.deepEqual(await hist(who), []); assert.equal((await hist("b")).length, 3); }
  await O.call("/hide", "b", {world: "windia", name: "First", hide: []}); await O.call("/scan", null, ch("First", {world: "zenith"})); assert.deepEqual(await hist("b"), []);   // that name in both worlds: a report doesn't say which
  await O.mf.dispose();
  // for the browser part: an account with two old characters
  await db.prepare("INSERT INTO users (id, name, updated, created) VALUES ('44444', 'x', 0, 1)").run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, '44444', ?)").bind(crypto.createHash("sha256").update("d".repeat(30)).digest("base64url"), Date.now() + 1e9).run();
  const snap = (id, name, job, lv) => ({id, t: Date.now() - 1e6, name, lv, job, st: {str: 4, dex: 60, int: 4, luk: 150, acc: 90, atkMin: 200, atkMax: 500, magic: 5, critRate: 5, critDmg: 120}, gear: {weapon: {name: "Maple Wagner", sub: 16, st: {watk: 60}, slots: 1}}, skill: "savage-blow", skillLv: 10});
  const HD = {snaps: [snap("s1", "Oldthief", "bandit", 40), snap("s2", "Oldzen", "bandit", 41), snap("s3", "Misread", "bandit", 41)], pics: {}};
  const reset = async () => { await db.prepare("DELETE FROM chars WHERE user = '44444'").run(); await db.prepare("DELETE FROM charfree").run(); await db.prepare("DELETE FROM suggrate").run(); await db.prepare("UPDATE users SET data = ?, updated = 5 WHERE id = '44444'").bind(JSON.stringify({v: 1, S: {charName: "Other"}, H: HD, gone: [], t: 1})).run(); };
  await reset(); for (const s of HD.snaps) await db.prepare("INSERT INTO reports (id, user, kind, t, char, vals) VALUES (?, '44444', 'stats', ?, ?, ?)").bind("old" + s.id, s.t, s.name, JSON.stringify({job: s.job, level: "" + s.lv, str: 4, dex: 60, int: 4, luk: 180, accuracy: 90, attackMin: 200, attackMax: 500})).run();
  for (const [i, luk, atk] of [[9, 120, 420], [6, 140, 520], [3, 165, 640]]) await db.prepare("INSERT INTO reports (id, user, kind, t, char, vals) VALUES (?, '22222', 'stats', ?, 'Mine', ?)").bind("over" + i, Date.now() - i * 864e5, JSON.stringify({job: "bandit", level: 45 - i, str: 4, dex: 70, int: 4, luk, accuracy: 96 - i, attackMin: 200, attackMax: atk, magic: 5, critRate: 5, critDamage: 120})).run();
  console.log("worker ok");

  const b = await chromium.launch();
  for (const [n, o] of [["pc", {viewport: {width: 1600, height: 900}}], ["telefoon", {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}]]){
    const open = async (who, hash, ls = {}) => {
      const c = await b.newContext({...o, deviceScaleFactor: 2}), sent = [];
      await c.route("**/*", async r => { const q = r.request(), u = new URL(q.url()), cors = {"access-control-allow-origin": "https://damagecheck.it", "access-control-allow-headers": "authorization,content-type", "access-control-allow-methods": "*"};
        if (u.hostname === "damagecheck.it"){ const f = path.join(ROOT, u.pathname === "/" ? "index.html" : u.pathname); return fs.existsSync(f) ? r.fulfill({body: fs.readFileSync(f), contentType: mime[f.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status: 404, body: ""}); }
        if (u.hostname.startsWith("damagecheck-auth")){ if (q.method() === "OPTIONS") return r.fulfill({status: 204, headers: cors}); sent.push(u.pathname);
          if (u.pathname === "/levels") return r.fulfill({headers: cors, json: {ok: true, levels: [30, 35, 40, 44].map((l, i) => [Date.now() - (9 - i * 2) * 864e5, l])}});
          const a = await mf.dispatchFetch("https://a" + u.pathname + u.search, {method: q.method(), headers: {Origin: "https://damagecheck.it", Authorization: q.headers().authorization || ""}, body: q.postData() || undefined}); return r.fulfill({status: a.status, headers: cors, json: await a.json()}); }
        if (u.hostname === "classicrank.com" && u.pathname.includes("avatar")) return r.fulfill({body: fs.readFileSync(path.join(ROOT, "maker.png")), contentType: "image/png", headers: {"access-control-allow-origin": "*"}});
        return r.abort(); });
      const p = await c.newPage(); p.on("pageerror", e => { console.log(n, "ERR", e.message); process.exitCode = 1; });
      await p.addInitScript(l => { for (const k in l) if (!localStorage.getItem(k)) localStorage.setItem(k, l[k]); }, {...(who ? {dc_auth_v1: JSON.stringify({token: who.repeat(30), user: {id: who === "d" ? "44444" : "22222", name: "Player", avatar: ""}})} : {}), ...ls});
      await p.goto("https://damagecheck.it/" + hash); await p.waitForTimeout(2500); return {c, p, sent};
    };
    const shot = async (p, k) => { assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), k + " too wide"); if (OUT) await p.screenshot({path: `${OUT}/${n}-${k}.png`, fullPage: true}); };
    // a visitor without a character of their own: the page, no welcome window over it, nothing to release
    let {c, p} = await open(null, "#char/windia/Owner");
    assert(await p.locator("#charBody h2", {hasText: "Owner"}).isVisible()); assert(!await p.locator("#welcome.on").count()); assert(!await p.locator("[data-cprelease]").count()); assert(await p.locator(".cpsec .lvc").count());
    const dot = p.locator(".cpsec .lvh").nth(2); await dot.hover(); await p.waitForTimeout(300); assert.deepEqual(await dot.locator("text").evaluate(e => [e.textContent, getComputedStyle(e).opacity]), ["40", "1"], "the level under the dot"); if (OUT) await p.locator(".cpsec .lvc").screenshot({path: `${OUT}/${n}-level.png`}); await p.mouse.move(0, 0);
    assert.equal(await p.locator(".cpsec .heq").count(), 2); await shot(p, "bezoeker");
    await p.evaluate(() => { location.hash = "#char/windia/Nobody"; }); await p.waitForTimeout(600); assert(/no page for Nobody/.test(await p.locator("#charBody").innerText())); await shot(p, "geen-pagina");
    await p.evaluate(() => { location.hash = "#profile"; }); await p.waitForTimeout(600); assert(await p.locator("#charBody [data-dcgo]").isVisible()); assert(await p.locator("#profMedals .mall").isVisible()); await shot(p, "uitgelogd"); await c.close();
    // logged in: My Profile from the menu, switching between your characters, releasing one
    ({c, p} = await open("b", "")); if (await p.locator("#welcomeClose").isVisible()) await p.locator("#welcomeClose").click();
    await p.locator('.dcbtn[data-dc="menu"]').click(); if (OUT) await p.screenshot({path: `${OUT}/${n}-menu.png`}); assert.equal(await p.locator(".dcmenu [data-dc='admin']").count(), 0, "Admin Panel is for admins only"); await p.locator('[data-dc="profile"]').click(); await p.waitForTimeout(900);
    assert.equal(new URL(p.url()).hash, "#profile"); assert.equal(await p.locator("#charBody a.hchr").count(), 3); await shot(p, "profiel");
    await p.locator("a.hchr", {hasText: "Mine"}).click(); await p.waitForTimeout(700); assert.equal(await p.locator("#charBody h2").innerText(), "Mine");
    // the stats over time next to the levels, which take a third on a computer; a stat that never changed has no line
    await p.waitForSelector(".cpover.cpboth .kst svg"); assert.equal(await p.locator(".cpover .kst svg").count(), 3); if (n === "pc"){ const r = await p.evaluate(() => document.querySelector(".cpover .lvc").offsetWidth / document.querySelector(".cpover").offsetWidth); assert(r > .3 && r < .34, "a third: " + r); }
    await shot(p, "over-tijd"); await c.close();
    // an admin looks at a character nobody claimed
    ({c, p} = await open("a", "#char/windia/Loose")); await p.locator('.dcbtn[data-dc="menu"]').click(); assert(await p.locator(".dcmenu").getByRole("button", {name: "Admin Panel"}).isVisible()); if (OUT) await p.screenshot({path: `${OUT}/${n}-menu-admin.png`}); await p.locator('.dcbtn[data-dc="menu"]').click(); assert(await p.locator("#charBody .uncl").isVisible()); assert.equal(await p.locator("#charBody :is([data-newscan],[data-dcgo])").count(), 0); await shot(p, "niet-geclaimd"); await c.close();   // no claim offer on someone else's page
    // old characters: there on opening My Profile, the misread name not, gear scores filled in. Then hide a part
    await reset(); ({c, p} = await open("d", "#profile", {"msacc-history-v1": JSON.stringify(HD)})); await p.waitForSelector("#charBody a.hchr", {timeout: 20000});
    assert.deepEqual((await p.locator("#charBody a.hchr h3").allInnerTexts()).sort(), ["Oldthief", "Oldzen"]); await p.waitForTimeout(800); assert.deepEqual((await db.prepare("SELECT world, name, score > 0 AS s FROM chars WHERE user = '44444' ORDER BY name").all()).results, [{world: "windia", name: "oldthief", s: 1}, {world: "zenith", name: "oldzen", s: 1}]);
    assert.equal(await p.locator('[data-cphide="gear"]').getAttribute("aria-pressed"), "false"); assert(!await p.locator('[data-cphide="score"]').isVisible()); await p.locator(".cpshow summary").click(); await p.locator('[data-cphide="score"]').click(); await p.waitForSelector('[data-cphide="score"][aria-pressed="false"]'); assert(/Gear score/.test(await p.locator(".cpfacts").innerText()));
    assert(await p.locator(".cpshow[open]").count(), "stays open"); const nm = await p.locator("#charBody h2").innerText(); assert.equal((await db.prepare("SELECT hide FROM chars WHERE shown = ?").bind(nm).first()).hide, ",score,gear,"); await shot(p, "zelf-kiezen");
    // the medals are here, also the button to their window; releasing asks first
    assert(await p.locator("#profMedals .cpmed > div").count()); await p.locator("#profMedals [data-medals=all]").click(); await p.waitForSelector("#medalModal.open"); await p.keyboard.press("Escape");
    const own = async () => (await db.prepare("SELECT user FROM chars WHERE shown = ?").bind(nm).first()).user, rel = p.locator("[data-cprelease]");
    if (n === "pc"){ await rel.hover(); await p.waitForTimeout(1500); assert(await p.getByText("no longer linked to your account").isVisible()); assert(await p.evaluate(() => document.querySelector(".ftip").getBoundingClientRect().right <= document.body.getBoundingClientRect().right), "tooltip under the scrollbar"); if (OUT) await p.screenshot({path: `${OUT}/${n}-release-tip.png`}); }
    await rel.click(); assert(/Do you really want to unclaim this character\?/.test(await p.locator("#releaseModal").innerText())); if (OUT) await p.screenshot({path: `${OUT}/${n}-release.png`}); await p.locator("#releaseModal .btn", {hasText: "Cancel"}).click(); await p.waitForTimeout(400); assert.equal(await own(), "44444");
    await rel.click(); await p.locator("#relOk").click(); await p.waitForTimeout(900); assert.equal(await own(), null); await c.close();
    console.log(n, "ok");
  }
  await b.close(); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
