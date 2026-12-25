// The guild part of the login Worker against a pretend 86Hub. Needs miniflare@3 (npm i miniflare@3); run: node src/test/hub86_test.js
const {Miniflare} = require("miniflare"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
(async () => {
  let calls = [], crCalls = 0, down = false; const page = items => ({page: 0, items}), G = (id, name, world) => ({id, name, world, master: "Maia", memberCount: 3, url: "https://86hub.app/#/guilds/" + id});
  const m = (name, level, discordId = null) => ({name, rank: "Member", level, job: "Cleric", discordId}), prof = (g, recruitment, emblem = null) => ({...g, emblem, profile: {description: "Hi", minLevel: 30, jobs: [], recruitment}});
  const A = G(1, "Aa", "Windia"), B = G(2, "Bb", "Windia"), C = G(3, "Cc", "Zenith"), month = new Date().toISOString().slice(0, 7) + "-01";
  const hub = {"/guilds": page([A, B, C]), "/guilds/1": prof(A, "OPEN", {background: 1012, backgroundColor: 7, mark: 4010, markColor: 7}), "/guilds/2": prof(B, "OPEN"), "/guilds/3": prof(C, "OPEN"),
    "/guilds/1/members": page([m("Me", 40, "22222"), {...m("Pal", 50, "33333"), rank: null, job: null}]), "/guilds/2/members": page([m("Alt", 60, "22222")]),   // guild 3 keeps its list off: 404
    "/guilds/1/history": {events: [{at: "2026-12-01T00:00:00Z", text: "old"}, {at: "2026-12-20T00:00:00Z", text: "new"}]}, "/guilds/1/stats": {months: [{month, joined: 4, left: 1}]},
    "/guilds/1/contributions": {enabled: true, monthlyFee: 500000, nextReset: "2027-01-01", members: [{name: "Me", paid: false, exempt: false}]}, "/guilds/2/contributions": {enabled: true, members: []}};
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(__dirname, "../auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", HUB86_KEY: "k", CLASSICRANK_KEY: "c"},
    outboundService: async r => { const u = new URL(r.url); if (u.hostname === "classicrank.com"){ assert.equal(r.headers.get("Authorization"), "Bearer c"); const {Response} = require("miniflare"), n = u.pathname.split("/").pop();
        if (u.searchParams.get("names")){ crCalls++; return Response.json({data: u.searchParams.get("names").split(",").map(x => ({name: x, guild: x === "solo" ? null : {name: "Cr", emblem: "https://classicrank.com/x/1.2.1/1001-1-2011-3@2x.png"}}))}); }
        return n === "Gone" ? new Response("", {status: 404}) : new Response(JSON.stringify({data: {name: n, family: "Thief", guild: n === "Solo" ? null : {name: "Cr", id: 1, emblem: "https://classicrank.com/x/1.2.1/1001-1-2011-3@2x.png"}}})); }
      const p = u.pathname.replace("/api/public/v1", ""); calls.push(p); assert.equal(r.headers.get("X-API-Key"), "k"); const {Response} = require("miniflare"); return down ? new Response("", {status: 503}) : hub[p] ? Response.json(hub[p]) : new Response("{}", {status: 404}); }});
  const db = await mf.getD1Database("DB");
  for (const q of fs.readFileSync(path.join(__dirname, "../auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  for (const id of ["22222", "33333", "44444"]){ await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'T', 0, 1)").bind(id).run();
    await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(id[0].repeat(30)).digest("base64url"), id, Date.now() + 1e6).run(); }
  const ask = async (id, body) => (await mf.dispatchFetch("https://a/guild", {method: "POST", headers: {Origin: "https://damagecheck.it", ...(id ? {Authorization: "Bearer " + id[0].repeat(30)} : {})}, body: JSON.stringify(body)})).json();
  const old = () => db.prepare("UPDATE hub86 SET t = t - 700000").run();

  let r = await ask(null, {world: "windia", name: "Me"}); assert.equal(r.st, "login"); assert.equal(r.guild, null); assert.deepEqual(r.open.map(g => g.name), ["Aa", "Bb"]);
  assert(!calls.some(c => /members|contributions/.test(c)));                    // nobody logged in: no member lists needed
  r = await ask("22222", {world: "windia", name: "me"}); assert.equal(r.st, "ok"); const g = r.guild;
  assert.deepEqual([g.name, g.me, g.rank, g.joined, g.left, g.news, g.paid], ["Aa", "Me", "Member", 4, 1, "new", false]); assert.match(g.emblem.join(), /Mark\/Pattern\/00004010\/7,.*BackGround\/00001012\/7$/); assert.deepEqual([g.fee, g.reset], [500000, "2027-01-01"]);
  assert.deepEqual(r.open.map(x => x.name), ["Bb"]); assert(!/33333|22222|discord/i.test(JSON.stringify(r)), "a Discord id went to the page");
  const n = calls.length; await ask("22222", {world: "windia", name: "me"}); assert.equal(calls.length, n);   // kept for 10 minutes
  r = await ask("33333", {world: "windia", name: "Pal"}); assert.equal(r.guild.rank, "Member"); assert.equal(r.guild.mem.find(x => x[0] === "Pal")[2], "Unknown job");   // their OpenAPI file: rank and job may be null
  r = await ask("22222", {world: "windia", name: "Other"}); assert.equal(r.guild.me, "Alt"); assert.equal(r.guild.paid, null); assert.equal(r.guild.joined, null);   // the highest one; 86Hub leaves this member out of the payments
  r = await ask("33333", {world: "windia", name: "Me"}); assert.equal(r.guild.me, "Pal"); assert.equal(r.guild.paid, null);   // someone else's name doesn't give their payment
  assert.equal((await ask("44444", {world: "windia", name: "Me"})).st, "link");
  // v 2: only the character on the page
  const v2 = (id, name, world = "windia") => ask(id, {v: 2, world, name}); r = await v2("22222", "Me"); assert.deepEqual([r.st, r.guild.name, r.guild.paid, r.guild.mark, r.guilds], ["ok", "Aa", false, [1012, 7, 4010, 7], ["Aa", "Bb"]]);
  r = await v2("22222", "Other"); assert.deepEqual([r.st, r.guild, r.guilds], ["none", null, ["Aa", "Bb"]]); assert.equal((await v2("22222", "Me", "zenith")).st, "none");
  r = await v2("33333", "Me"); assert.deepEqual([r.st, r.guild.name, r.guild.paid, r.guild.fee, r.guilds], ["ok", "Aa", "off", undefined, ["Aa"]]); assert(!/33333|22222|discord/i.test(JSON.stringify(r)));   // not theirs: no payment
  assert.deepEqual([(await v2("44444", "Nobody")).st, (await v2(null, "Me")).st, (await v2(null, "Me")).guild], ["link", "login", null]);
  assert.equal((await ask("22222", {world: "mars"})).ok, false);
  await old(); down = true; r = await ask("22222", {world: "windia", name: "Me"}); assert.equal(r.guild.name, "Aa");       // 86Hub is down: the last answer
  await db.prepare("DELETE FROM hub86 WHERE k LIKE '%/2/members%'").run(); assert.equal((await ask("44444", {world: "windia", name: "Me"})).ok, false);   // a list is missing: no guess
  await db.prepare("DELETE FROM hub86").run(); assert.equal((await ask("22222", {world: "windia", name: "Me"})).ok, false);
  // ClassicRank's guild, for a character that isn't on 86Hub
  const cr = async n => (await (await mf.dispatchFetch(`https://a/char?world=windia&name=${n}`, {headers: {Origin: "https://damagecheck.it"}})).json()).char;
  assert.deepEqual((await cr("Kale")).guild, {name: "Cr", mark: [1001, 1, 2011, 3]}); assert.equal((await cr("Solo")).guild, null); assert.equal(await cr("Gone"), null);
  // rival guilds: average gear score per guild, 86Hub's members first, then ClassicRank's guild
  await db.prepare("DELETE FROM hub86").run(); down = false;
  const riv = async () => (await mf.dispatchFetch("https://a/rivals", {method: "POST", headers: {Origin: "https://damagecheck.it"}, body: JSON.stringify({world: "windia"})})).json();
  assert.deepEqual(await riv(), {ok: true, min: 3, guilds: []});
  for (const [n, s] of [["Me", 100], ["Pal", 300], ["Kale", 500], ["Bok", 600], ["Tom", 701], ["Solo", 900], ["Nix", null]]) await db.prepare("INSERT INTO chars (world, name, shown, score, t) VALUES ('windia', ?, ?, ?, 1)").bind(n.toLowerCase(), n, s).run();
  r = await riv(); assert.deepEqual(r.guilds, [{name: "Cr", url: null, mark: [1001, 1, 2011, 3], n: 3, of: null, avg: 600}, {name: "Aa", url: A.url, mark: [1012, 7, 4010, 7], n: 2, of: 3, avg: null}]); assert(!/Kale|Pal|33333/.test(JSON.stringify(r)));   // only totals
  const crn = crCalls; await riv(); assert.equal(crCalls, crn);   // kept for a day
  await mf.dispose(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
