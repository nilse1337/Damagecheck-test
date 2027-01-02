// "Take over all characters" and "Check character names" (admin page, Actions): what the login Worker does by itself on RUN_CRON. Throwaway database, ClassicRank and GitHub played here.
// Needs miniflare@3; run: node src/test/namecheck_test.js
const {Miniflare} = require("miniflare"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto"), R = path.join(__dirname, "../..");
(async () => {
  const CR = [["tyty", 81, "Wizard (Fire/Poison)", 49], ["Brilo", 58, "Spearman", 21], ["KooriSalad", 88, "Wizard (Ice/Lightning)", 42], ["Goodname", 60, "Assassin", 5], ["Twina", 40, "Bandit", 9], ["Twinb", 40, "Bandit", 9], ["Moxies", 40, "Assassin", 13], ["Lonely", 50, "Hunter", 90], ["Taken", 50, "Hunter", 30]]
    .map(([name, level, job, fame]) => ({world: "windia", name, level, job, fame, family: /Wiz/.test(job) ? "Magician" : /Spear/.test(job) ? "Warrior" : /Hunt/.test(job) ? "Bowman" : "Thief"}));
  const fame = {s1: 49, s2: 48, s3: 41, s5: 9, s6: 15, s7: 10, s9: 49, b1: 49, b2: 49, b3: 49}; let down = false, asked = 0;
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", GH_TOKEN: "x", DEBUG_REPO: "o/r", CLASSICRANK_KEY: "x"},
    outboundService: q => { const u = new URL(q.url), p = k => u.searchParams.get(k), m = /reports\/(\w+)\/scan\.txt/.exec(u.pathname);
      if (u.hostname === "classicrank.com"){ asked++; if (down) return new Response("", {status: 500}); const N = p("names") && p("names").toLowerCase().split(",");
        return Response.json({data: CR.filter(c => N ? N.includes(c.name.toLowerCase()) && (!p("world") || p("world") === c.world) : c.name.toLowerCase().includes(p("q").toLowerCase()) && c.family === p("family") && c.level >= +p("min_level") && c.level <= +p("max_level"))}); }
      return m && m[1] in fame ? new Response(`Character:   x${m[1] === "b2" ? "   (read: tyty)" : ""}\n\nAlso read:\nFame         ${fame[m[1]]}\n`) : new Response("{}", {status: 404}); }});
  const db = await mf.getD1Database("DB"), D = 864e5, now = Date.now(), names = async () => Object.fromEntries((await db.prepare("SELECT id, char FROM reports").all()).results.map(r => [r.id, r.char]));
  for (const q of fs.readFileSync(path.join(R, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const tick = async () => { await db.prepare("DELETE FROM crpace").run().catch(() => {}); await (await mf.getWorker()).scheduled({cron: "7,22,37,52 * * * *"}); }, run = k => db.prepare("SELECT * FROM runs WHERE k = ?").bind(k).first();
  await mf.dispatchFetch("https://a/me", {headers: {Origin: "https://damagecheck.it"}});   // makes the later columns
  const V = (job, lv) => JSON.stringify({job, level: String(lv), scanLevel: String(lv), expPct: "10", accuracy: "90", str: "4", dex: "50", int: "4", luk: "150", attackMin: "40", attackMax: "90", magic: "5", critRate: "5", critDamage: "120"});
  const scan = (id, char, job, lv, ago = 2, user = null) => db.prepare("INSERT INTO reports (id, user, kind, t, char, vals) VALUES (?, ?, 'stats', ?, ?, ?)").bind(id, user, now - ago * D, char, V(job, lv)).run();
  const user = (id, name, job, lv, fame, ago = 2) => db.prepare("INSERT INTO users (id, name, updated, created, data) VALUES (?, 'U', 5, ?, ?)").bind(id, now - ago * D, JSON.stringify({v: 1, t: 5, S: {charName: name, level: lv, fame, char: {job}, charImported: now - ago * D}, H: {snaps: []}})).run();
  const acc = async id => JSON.parse((await db.prepare("SELECT data FROM users WHERE id = ?").bind(id).first()).data).S.charName;

  // s1 one letter wrong; s2 a letter too many, with another job and fame; s3 I read as l; s4 known; s5 two characters fit; s6 two letters wrong; s7 another fame; s8 scanned today; s9 corrected by an admin before
  await scan("s1", "Tyly", "fpwizard", 81, 2, "22222"); await scan("s2", "BriloW", "page", 58); await db.prepare("INSERT INTO chars (world, name, shown, level, job, t, data, lvby) VALUES ('windia', 'brilow', 'BriloW', 58, 'page', ?, '{}', 'scan')").bind(now - 2 * D).run(); await scan("s3", "KooriSaIad", "ilwizard", 87); await scan("s4", "Goodname", "assassin", 60); await scan("s5", "Twinc", "bandit", 40);
  await scan("s6", "Foxins", "assassin", 40); await scan("s7", "Lonesy", "hunter", 50); await scan("s8", "Tyly", "fpwizard", 81, 0.5); await scan("s9", "Tyly", "fpwizard", 81); await db.prepare("UPDATE reports SET namok = 1 WHERE id = 's9'").run();
  // accounts: 22222 has the misread name of s1; 33333 never scanned; 44444 is from today; 55555's match is somebody else's character
  await user("22222", "Tyly", "fpwizard", 81, 49); await user("33333", "KooriSalud", "ilwizard", 88, 42); await user("44444", "Tyly", "fpwizard", 81, 49, 0.5); await user("55555", "Takem", "hunter", 50, 30);
  await db.prepare("INSERT INTO chars (world, name, shown, level, job, t, user, data, lvby) VALUES ('windia', 'taken', 'Taken', 50, 'hunter', 1, '99999', '{}', 'scan')").run();
  // while off nothing happens; ClassicRank down: said on the page, nothing ticked off
  await db.prepare("INSERT INTO offswitches (k) VALUES ('namecheck'), ('fillall')").run(); await tick(); assert.equal(asked, 0); await db.prepare("DELETE FROM offswitches WHERE k IN ('namecheck', 'fillall')").run();
  down = true; await tick(); assert.equal((await run("namecheck")).res, "failure"); assert.equal((await run("fillall")).res, "failure"); assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM reports WHERE namet IS NOT NULL").first()).n, 0); down = false;
  for (let i = 0; i < 4; i++) await tick();
  assert.deepEqual(await names(), {s1: "tyty", s2: "Brilo", s3: "KooriSalad", s4: "Goodname", s5: "Twinc", s6: "Foxins", s7: "Lonesy", s8: "Tyly", s9: "Tyly"});
  assert.equal((await db.prepare("SELECT job FROM chars WHERE name = 'brilo'").first()).job, "spearman");   // read as page: ClassicRank's job on its page
  assert.equal(await acc("22222"), "tyty"); assert.equal(await acc("33333"), "KooriSalad"); assert.equal(await acc("44444"), "Tyly"); assert.equal(await acc("55555"), "Takem");
  assert((await db.prepare("SELECT updated FROM users WHERE id = '22222'").first()).updated > 5);   // so its devices take it over
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM audit WHERE action = 'namescan' AND detail LIKE '%daily check%'").first()).n, 4); assert.equal((await run("namecheck")).res, "success");
  // nothing left: ClassicRank isn't asked again. Put back by an admin: stays
  const f = await run("fillall"); assert.equal(f.state, "done"); assert.match(f.why, /new pages/); assert((await db.prepare("SELECT 1 FROM chars WHERE name = 'goodname'").first()));
  asked = 0; await db.prepare("UPDATE reports SET char = 'Tyly', readas = NULL WHERE id = 's1'").run(); await tick(); assert.equal(asked, 0); assert.equal((await names()).s1, "Tyly");
  // the old name again. Saved by an account together with a new scan that was misread once more: corrected again. Put back without a new scan: on the ignore list, also for later scans
  await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, '22222', ?)").bind(crypto.createHash("sha256").update("b".repeat(30)).digest("base64url"), now + 1e8).run();
  const save = async (name, more) => { const u = await db.prepare("SELECT data, updated FROM users WHERE id = '22222'").first(), d = JSON.parse(u.data); Object.assign(d.S, {charName: name}, more);
    return (await mf.dispatchFetch("https://a/data", {method: "PUT", body: JSON.stringify({base: u.updated, data: d}), headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + "b".repeat(30)}})).json(); };
  const skip = async n => ((await db.prepare("SELECT skip FROM nameskip WHERE name = ?").bind(n).first()) || {}).skip, wait = () => db.prepare("UPDATE nameskip SET t = t - ?").bind(5 * D).run();   // as if it was corrected five days ago
  await wait(); assert((await save("Tyly", {charImported: now - 1.5 * D})).ok); assert.equal(await skip("tyly"), 0); await scan("b1", "Tyly", "fpwizard", 81, 1.5, "22222"); await tick();
  assert.equal((await names()).b1, "tyty"); assert.equal(await acc("22222"), "tyty");
  assert((await save("Tyly")).ok); assert.equal(await skip("tyly"), 1); await scan("b3", "Tyly", "fpwizard", 81, 1.5, "22222"); await tick();
  assert.equal((await names()).b3, "Tyly"); assert.equal(await acc("22222"), "Tyly"); assert.match((await run("namecheck")).why, /Ignore list: Tyly/);
  // filled in by the player at a new scan, while the scanner read something else: the same
  await db.prepare("UPDATE nameskip SET skip = 0, t = ? WHERE name = 'tyly'").bind(now - 5 * D).run(); await scan("b2", "Tyly", "fpwizard", 81, 1.5); await tick(); assert.equal((await names()).b2, "Tyly"); assert.equal(await skip("tyly"), 1); assert.equal(await skip("brilow"), 0);
  // the next day all characters are taken over again
  await db.prepare("UPDATE runs SET run = '2027-01-01' WHERE k = 'fillall'").run(); await tick(); assert(asked > 0);
  await mf.dispose(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
