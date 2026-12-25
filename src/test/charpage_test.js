// Character pages: the Worker's rules (who may see, claim, change and release a character) against a throwaway database, then the page and My Profile in the built index.html on it.
// Needs miniflare@3; run: NODE_PATH=<folder with it> node src/test/charpage_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2"};
(async () => {
  const src = fs.readFileSync(path.join(ROOT, "src/auth/worker.js"), "utf8"), opt = script => ({modules: true, script, compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111"}});
  assert(src.includes("const CHARS_PUBLIC = "));
  const make = async pub => {
    const mf = new Miniflare(opt(src.replace(/const CHARS_PUBLIC = \w+/, "const CHARS_PUBLIC = " + pub))), db = await mf.getD1Database("DB");
    for (const q of fs.readFileSync(path.join(ROOT, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
    for (const [id, t] of [["11111", "a"], ["22222", "b"], ["33333", "c"]]){ await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'Discordname', 0, 1)").bind(id).run();
      await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(t.repeat(30)).digest("base64url"), id, Date.now() + 1e9).run(); }
    const call = async (p, who, body, ip = "1") => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: "https://damagecheck.it", "CF-Connecting-IP": ip, ...(who ? {Authorization: "Bearer " + who.repeat(30)} : {})}, body: body && JSON.stringify(body)})).json();
    return {mf, db, call};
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
  assert.equal((await call("/scan", "c", ch("Loose"))).claimed, true); assert.equal((await call("/unclaim", "a", {world: "windia", name: "Loose"})).ok, true);   // an admin can too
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
  const v = {job: "cleric", level: "33", int: "150", accuracy: "80", attackMax: "", critDamage: "120", expPct: "12"};
  for (const [id, char] of [["o1", "OldOne"], ["o2", "Loose"], ["o3", "a b"]]) await P.db.prepare("INSERT INTO reports (id, user, name, kind, t, char, vals) VALUES (?, '22222', 'Discordname', 'stats', 5, ?, ?)").bind(id, char, JSON.stringify(v)).run();
  const fill = {action: "charfill", chars: ["o1", "o2", "o3"].map(id => ({id, world: "windia", score: 77}))};
  assert.equal((await P.call("/admin/action", "b", fill)).error, "not allowed"); assert.equal((await P.call("/admin/action", "a", fill)).n, 1);
  pl = await one("oldone"); assert.deepEqual([pl.name, pl.level, pl.score, pl.t, pl.claimed, pl.exp], ["OldOne", 33, 77, 5, false, 12]); assert.deepEqual(pl.st, {int: 150, acc: 80, critDmg: 120}); assert.equal((await one("loose")).level, 45); assert(!/Discordname|22222/.test(JSON.stringify(pl)));
  assert.deepEqual((await P.call("/admin/ranking", "a")).chars.map(c => c.page), [0, 1, 1]);
  // the levels: earlier scans at the fill, then one point per new level; a level above the last scan stays out
  for (const [id, lv, t] of [["p1", 28, 1], ["p2", 28, 2], ["p3", 88, 3], ["n1", 30, 9]]) await P.db.prepare("INSERT INTO reports (id, kind, t, char, vals) VALUES (?, 'stats', ?, 'Newer', ?)").bind(id, t, JSON.stringify({...v, level: "" + lv})).run();
  assert.equal((await P.call("/admin/action", "a", {action: "charfill", chars: [{id: "n1", world: "zenith", score: 1}]})).n, 1);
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
      await p.addInitScript(l => { for (const k in l) if (!localStorage.getItem(k)) localStorage.setItem(k, l[k]); }, {...(who ? {dc_auth_v1: JSON.stringify({token: who.repeat(30), user: {id: "22222", name: "Player", avatar: ""}})} : {}), ...ls});
      await p.goto("https://damagecheck.it/" + hash); await p.waitForTimeout(2500); return {c, p, sent};
    };
    const shot = async (p, k) => { assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), k + " too wide"); if (OUT) await p.screenshot({path: `${OUT}/${n}-${k}.png`, fullPage: true}); };
    // a visitor without a character of their own: the page, no welcome window over it, nothing to release
    let {c, p} = await open(null, "#char/windia/Owner");
    assert(await p.locator("#charBody h2", {hasText: "Owner"}).isVisible()); assert(!await p.locator("#welcome.on").count()); assert(!await p.locator("[data-cprelease]").count()); assert(await p.locator(".cpsec .lvc").count()); assert.equal(await p.locator(".cpsec .heq").count(), 2); await shot(p, "bezoeker");
    await p.evaluate(() => { location.hash = "#char/windia/Nobody"; }); await p.waitForTimeout(600); assert(/no page for Nobody/.test(await p.locator("#charBody").innerText())); await shot(p, "geen-pagina");
    await p.evaluate(() => { location.hash = "#profile"; }); await p.waitForTimeout(600); assert(await p.locator("#charBody [data-dcgo]").isVisible()); await c.close();
    // logged in: My Profile from the menu, switching between your characters, releasing one
    ({c, p} = await open("b", "")); if (await p.locator("#welcomeClose").isVisible()) await p.locator("#welcomeClose").click();
    await p.locator('.dcbtn[data-dc="menu"]').click(); if (OUT) await p.screenshot({path: `${OUT}/${n}-menu.png`}); await p.locator('[data-dc="profile"]').click(); await p.waitForTimeout(900);
    assert.equal(new URL(p.url()).hash, "#profile"); assert.equal(await p.locator("#charBody a.hchr").count(), 3); await shot(p, "profiel");
    await p.locator("a.hchr", {hasText: "Mine"}).click(); await p.waitForTimeout(700); assert.equal(await p.locator("#charBody h2").innerText(), "Mine"); await c.close();
    // an admin looks at a character nobody claimed
    ({c, p} = await open("a", "#char/windia/Loose")); assert(await p.locator(".cpfree").isVisible()); assert(await p.locator("#charBody [data-newscan]").isVisible()); await shot(p, "niet-geclaimd"); await c.close();
    console.log(n, "ok");
  }
  await b.close(); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
