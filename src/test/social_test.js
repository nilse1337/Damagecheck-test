// Maple Leaf in auth/worker.js: who sees what, buddies, leaves, comments, and the posts that make themselves (scan, ClassicRank, 86Hub, Maple Classic Tracker, medals, Quester).
// Needs miniflare@3; run: NODE_PATH=<folder with it> node src/test/social_test.js
const {Miniflare, Response} = require("miniflare"), assert = require("assert"), crypto = require("crypto"), fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../..");
(async () => {
  const src = fs.readFileSync(path.join(ROOT, "src/auth/worker.js"), "utf8").replace("if (now - mlAt < 6e4) return;", ""); const sha = s => crypto.createHash("sha256").update(s).digest("base64url"), O = "https://damagecheck.it";
  // a session on the tracker, step by step
  const mlStep = new Function("const ML_GAP = 20 * 60e3;" + src.match(/function mlStep[\s\S]*?\n}/)[0] + "return mlStep")(), M = 6e4, ob = (min, lv, exp, pct, name = "Ann") => ({name, lv, exp, pct, at: min * M});
  let g = null, s; for (const o of [ob(1, 30, 1000, 10), ob(6, 30, 3000, 30), ob(11, 31, 500, 4), ob(16, 31, 1000, 8)]){ s = mlStep(g, o, o.at); assert(!s.stop); g = s.g; }
  assert.equal(g.sum, 2000 + 7000 + 500 + 500); assert.equal(g.lv0, 30); assert.equal(mlStep(g, ob(16, 31, 1000, 8), 17 * M).g, g);   // the same answer twice adds nothing
  assert(!mlStep(g, null, 30 * M).stop); assert.equal(mlStep(g, null, 37 * M).stop, g); s = mlStep(g, ob(50, 31, 2000, 16), 50 * M); assert(s.stop && s.g.sum === 0); assert(mlStep(g, ob(17, 9, 1, 1, "Bob"), 17 * M).stop);

  // the other sites, made up
  const CR = {}, HUB = {}, MCT = {}, PAPER = {};
  const net = async req => { const u = new URL(req.url), J = (o, st = 200) => new Response(JSON.stringify(o), {status: st});
    if (u.hostname === "classicrank.com") return J({data: (u.searchParams.get("names") || "").split(",").map(n => CR[n]).filter(Boolean)});
    if (u.hostname === "api.86hub.app"){ const p = u.pathname.replace("/api/public/v1", ""); return J(p === "/guilds" ? {items: [{id: 1, name: "Leafers", world: "windia", url: "x"}]} : p === "/guilds/1/members" ? {items: HUB.m || []} : {emblem: {background: 1001, backgroundColor: 2, mark: 2003, markColor: 4}}); }
    if (u.hostname === "nilse1337.github.io") return PAPER.d ? J(PAPER.d) : J({}, 404);
    if (u.hostname === "mapleclassictracker.app") return J(MCT[(await req.json()).discord_id] || {playing: false});
    return J({}, 404); };
  const mf = new Miniflare({modules: true, script: src, compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, outboundService: net, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", CLASSICRANK_KEY: "k", HUB86_KEY: "k", MCT_KEY: "k"}}), db = await mf.getD1Database("DB");
  for (const q of fs.readFileSync(path.join(ROOT, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const go = async (p, body, id, o = {}) => { const r = await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: O, ...(id ? {Authorization: "Bearer " + String(id)[0].repeat(30)} : {}), ...o}, body: body && JSON.stringify(body)}); return r.json(); };
  await go("/online"); const so = (id, op, b = {}) => go("/social", {op, ...b}, id), A = 22222, B = 33333, C = 44444, ADM = 11111;
  for (const id of [A, B, C, ADM]){ await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'Secretname', 0, 1)").bind(String(id)).run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(sha(String(id)[0].repeat(30)), String(id), Date.now() + 1e9).run(); }
  const add = (name, user, o = {}) => db.prepare("INSERT INTO chars (world, name, shown, level, job, score, t, user, claimed, data, lvby) VALUES (?, ?, ?, ?, ?, ?, 1, ?, 1, '{}', ?)").bind(o.world || "windia", name.toLowerCase(), name, o.level || 40, "bandit", o.score || null, String(user), o.by || "scan").run();
  await add("Annie", A); await add("Annalt", A, {level: 12}); await add("Bobby", B); await add("Carol", C); await add("Typed", C, {by: "cr"}); await add("Boss", ADM);
  // no profile without asking for one, and only with your own scanned character
  assert.equal((await go("/social", {op: "me"})).error, "not logged in"); let r = await so(A, "me"); assert.equal(r.me, null); assert.deepEqual(r.chars.map(c => c.name).sort(), ["Annalt", "Annie"]); assert.equal((await so(A, "feed", {who: "all"})).error, "no profile");
  assert(!(await so(A, "save", {world: "windia", name: "Bobby"})).ok); assert(!(await so(C, "save", {world: "windia", name: "Typed"})).ok);
  const join = async (id, name, o = {}) => { assert((await so(id, "save", {world: "windia", name, ...o})).ok); return (await so(id, "me")).me; };
  const a = await join(A, "Annie", {bio: "hi", auto: {hours: 1, off: ["windia/annalt"]}}), b = await join(B, "Bobby"), c = await join(C, "Carol", {see: "bud"}), adm = await join(ADM, "Boss");
  // own posts, and what is left of nonsense
  const put = (id, name, kind, data, o = {}) => so(id, "post", {world: "windia", name, kind, data, text: "", ...o}); assert(!(await put(A, "Annie", "text")).ok); assert(!(await put(A, "Annie", "level", {lv: 200})).ok); assert(!(await put(A, "Bobby", "text", {}, {text: "x"})).ok); assert(!(await put(A, "Annie", "scroll", {item: "X", ok: 5, of: 2})).ok);
  const p1 = (await put(A, "Annie", "text", {}, {text: "Hello all"})).id, p2 = (await put(A, "Annie", "drop", {item: "Blue Napoleon", id: "1002285", from: "Mushmom", evil: 1}, {see: "bud"})).id, pc = (await put(C, "Carol", "text", {}, {text: "secret", see: "bud"})).id;
  const feed = async (id, o = {who: "all"}) => (await so(id, "feed", o)).posts.map(p => p.id); assert.deepEqual(await feed(B), [p1]); assert.deepEqual(await feed(A), [p2, p1]);
  for (const op of ["leaf", "note", "notes", "report"]) assert.equal((await so(B, op, {id: p2, on: true, text: "x"})).error, "not found", op); assert.equal((await so(B, "del", {id: p1})).error, "not found"); assert.equal((await so(B, "edit", {id: p1, text: "x"})).error, "not found");
  r = await so(A, "feed", {who: "all"}); assert.deepEqual(r.posts[0].data, {item: "Blue Napoleon", id: "1002285", from: "Mushmom"}); assert(!/22222|Secretname/.test(JSON.stringify([r, await so(B, "feed", {who: a.pid}), await so(B, "who", {pid: a.pid}), await so(B, "find", {q: "ann"}), await so(B, "news"), await so(B, "buds")])));
  // pictures
  const jpg = "data:image/jpeg;base64,/9j/4AAQ"; assert(!(await put(A, "Annie", "text", {}, {pic: "data:text/html;base64,PGI+"})).ok); const pp = (await put(A, "Annie", "text", {}, {pic: jpg})).id; const im = await mf.dispatchFetch("https://a/social/pic/" + pp); assert.equal(im.headers.get("content-type"), "image/jpeg"); assert.equal((await mf.dispatchFetch("https://a/social/pic/" + p1)).status, 404);
  // buddies: ask, answer, and then the posts for buddies
  assert.equal((await so(B, "find", {q: "annie"})).people[0].pid, a.pid); assert.deepEqual((await so(B, "find", {q: "annalt"})).people, []); assert.equal((await so(B, "bud", {pid: a.pid})).who.rel, "sent"); assert(!(await feed(B)).includes(p2)); assert.equal((await so(A, "me")).me.asks, 1); assert.equal((await so(A, "buds", {names: ["Carol", "annie"], world: "windia"})).know[0].name, "Carol");
  assert.equal((await so(A, "bud", {pid: b.pid})).who.rel, "bud"); assert((await feed(B)).includes(p2)); assert.deepEqual((await so(B, "feed", {who: "bud"})).posts.map(p => p.id), [pp, p2, p1]); assert.equal((await so(B, "buds")).buds[0].name, "Annie");
  // leaves and comments, and the news about them
  assert.equal((await so(B, "leaf", {id: p1, on: true})).n, 1); assert.equal((await so(B, "leaf", {id: p1, on: true})).n, 1); const note = (await so(B, "note", {id: p1, text: "Grats <b>"})).notes[0]; assert.equal(note.text, "Grats <b>"); assert.equal((await so(C, "delnote", {id: note.id})).error, "not found");
  assert.equal((await so(A, "me")).me.news, 2); r = await so(A, "news"); assert.deepEqual(r.news.map(n => n.what).sort(), ["leaf", "note"]); assert.equal((await so(A, "me")).me.news, 0); assert.equal((await so(B, "news")).news[0].what, "yes"); assert((await so(A, "delnote", {id: note.id})).ok);
  // blocked: gone for each other
  await so(A, "block", {pid: b.pid, on: true}); assert.deepEqual(await feed(B), []); assert.equal((await so(B, "who", {pid: a.pid})).error, "not found"); assert.deepEqual((await so(B, "buds")).buds, []); assert.equal((await so(B, "bud", {pid: a.pid})).error, "not found"); assert.equal((await so(A, "block")).people[0].name, "Bobby"); await so(A, "block", {pid: b.pid, on: false}); assert((await feed(B)).includes(p1)); assert(!(await feed(B)).includes(p2));
  // reported, and removed by an admin
  assert((await so(B, "report", {id: p1, why: "test"})).ok); await so(B, "report", {id: p1}); const S = (await db.prepare("SELECT * FROM suggestions WHERE topic = 'social'").all()).results; assert.equal(S.length, 1); assert.match(S[0].msg, /Annie.*Hello all/); assert((await so(ADM, "del", {id: p1})).ok); assert(!(await feed(A)).includes(p1));
  // by themselves: a scan
  const ST = {str: 20, dex: 60, int: 4, luk: 140, acc: 90, atkMin: 60, atkMax: 120}, last = async id => (await so(id, "feed", {who: "all"})).posts.filter(p => p.own)[0], scan = (id, name, level, score) => go("/scan", {world: "windia", name, level, job: "bandit", score, st: ST}, id, {"CF-Connecting-IP": "1"}), wait = () => new Promise(r => setTimeout(r, 300)), n0 = (await feed(A)).length;
  await scan(A, "Annie", 41, 9000); await wait(); r = await last(A); assert.equal(r.kind, "level"); assert.deepEqual(r.data, {lv: 41, from: 40}); assert.equal(r.line, "reached level 41"); await scan(A, "Annie", 43, 9900); await wait();
  let P = (await so(A, "feed", {who: "all"})).posts; assert.equal(P.length, n0 + 2); assert.deepEqual(P.find(p => p.kind === "level").data, {lv: 43, from: 40}); assert.deepEqual(P.find(p => p.kind === "gear").data, {score: 9900, from: 9000}); await scan(A, "Annalt", 14); await scan(A, "Annie", 43, 9900); await wait(); assert.equal((await feed(A)).length, n0 + 2);
  // by themselves: ClassicRank and 86Hub. The first look is the starting point
  const tick = async () => { await db.prepare("UPDATE mlstate SET cr = 0").run(); await db.prepare("UPDATE mlusers SET mct = 0").run(); await db.prepare("DELETE FROM hub86").run(); await go("/online"); await wait(); }, own = async id => (await so(id, "feed", {who: "all"})).posts.filter(p => p.own && p.auto);
  Object.assign(CR, {bobby: {name: "Bobby", level: 44, family: "Thief", guild: null}, carol: {name: "Carol", level: 90, family: "Magician", guild: {name: "Wrong"}}, annie: {name: "Annie", level: 43, family: "Thief", guild: {name: "Oldies"}}});
  await tick(); assert.deepEqual(await own(B), []); const nA = (await own(A)).length; CR.bobby = {...CR.bobby, level: 46, guild: {name: "Oldies", emblem: "https://classicrank.com/assets/guildmarks/cache/1.2.1/1015-16-2010-13@2x.png"}}; CR.annie.guild = null; HUB.m = [{name: "Annie"}]; await tick();
  P = await own(B); assert.deepEqual(P.map(p => p.kind).sort(), ["guild", "level"]); assert.deepEqual(P.find(p => p.kind === "level").data, {lv: 46, from: 44}); assert.equal(P.find(p => p.kind === "guild").data.guild, "Oldies"); assert.equal(P.find(p => p.kind === "guild").data.mark.length, 4);
  P = await own(A); assert.equal(P.length, nA + 1); assert.equal(P[0].data.guild, "Leafers"); assert.equal(P[0].data.mark.length, 4); assert.deepEqual(await own(C), []);   // Carol there has another class: somebody else
  HUB.m = []; await tick(); await tick(); assert.equal((await own(A)).length, nA + 1);   // left the guild: no news
  // by themselves: a training session. Nothing about the map is kept
  const T0 = Date.now() - 100 * M, play = (min, exp) => MCT[A] = {playing: true, character: "Annie", level: 43, exp, exp_percent: exp / 1000, map: "Secret map", at: new Date(T0 + min * M).toISOString()};
  for (let i = 0; i < 6; i++){ play(i * 15, 1000 + i * 5000); await tick(); } assert(!/Secret map/.test(JSON.stringify((await db.prepare("SELECT * FROM mlusers").all()).results))); assert.equal((await own(A))[0].kind, "guild"); MCT[A] = {playing: false}; await tick();   // 25 minutes after the last answer
  P = await own(A); assert.equal(P[0].kind, "grind"); assert.deepEqual(P[0].data, {min: 75, exp: 25000, from: 43, lv: 43}); assert((await so(A, "edit", {id: P[0].id, text: "nice", see: "all", data: {mesos: 5000, exp: 9e9, min: 900, drops: [{item: "Steely", id: "2070005", n: 1}]}})).ok); r = (await own(A))[0]; assert.equal(r.data.exp, 25000); assert.equal(r.data.min, 75); assert.equal(r.data.drops.length, 1); await tick(); assert.equal((await own(A)).length, nA + 2);
  // Quester: the first time is the starting point, then the milestones
  for (const n of [30, 40, 52, 53]) await so(A, "quests", {n}); P = await own(A); assert.deepEqual(P.filter(p => p.kind === "quest").map(p => p.data.n), [50]);
  // what is off stays off: one kind, one character, and everything (admin > Actions)
  await so(B, "save", {world: "windia", name: "Bobby", auto: {level: false}}); await scan(B, "Bobby", 47); await wait(); assert.equal((await own(B)).length, 2); assert((await db.prepare("SELECT data FROM mlstate WHERE name = 'bobby'").first()).data.includes("47"));
  // the daily news: every new day becomes one post of the site itself, a day that was removed stays away, and it can be switched off
  { const dn = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), x = {items: [["Razor", "1332000", 5000, 90, 0]]}, news = async () => (await so(A, "feed", {who: "news"})).posts || [], tick = async () => { await db.prepare("DELETE FROM hub86 WHERE k = 'mltick'").run(); await go("/online"); await wait(); }, late = () => db.prepare("UPDATE hub86 SET t = 0 WHERE k = 'mlnews'").run();
    await late(); PAPER.d = {[dn(3)]: x, [dn(2)]: x}; await tick(); r = await news(); assert.deepEqual(r.map(p => p.data.day), [dn(2), dn(3)]); assert(!r[0].own && /^has the news of \d+ /.test(r[0].line)); assert((await so(A, "feed", {who: "all"})).posts.some(p => p.kind === "news")); assert((await so(B, "note", {id: r[0].id, text: "wow"})).ok); assert.equal((await so(A, "bud", {pid: "news", on: true})).ok, false);
    { const x = await so(ADM, "del", {id: r[1].id}); assert(x.ok, x.error); } PAPER.d[dn(1)] = x; await tick(); assert.equal((await news()).length, 1);   // not asked again within 20 minutes
    await db.prepare("INSERT INTO offswitches (k) VALUES ('mlnews')").run();
    await late(); await tick(); assert.equal((await news()).length, 1); await db.prepare("DELETE FROM offswitches WHERE k = 'mlnews'").run(); await late(); await tick(); assert.deepEqual((await news()).map(p => p.data.day), [dn(1), dn(2)]);
    await so(A, "block", {pid: "news", on: true}); assert(!(await so(A, "feed", {who: "all"})).posts.some(p => p.kind === "news")); await so(A, "block", {pid: "news", on: false}); }
  // leaving, and deleting the account: nothing stays behind
  await so(A, "bud", {pid: b.pid}); await so(A, "leave"); assert.equal((await so(A, "me")).me, null); assert.deepEqual((await so(B, "buds")).sent, []); assert.deepEqual((await so(B, "buds")).asked, []);
  await put(B, "Bobby", "text", {}, {text: "bye", pic: jpg}); assert.equal((await mf.dispatchFetch("https://a/account", {method: "DELETE", headers: {Origin: O, Authorization: "Bearer " + "3".repeat(30)}})).status, 200); for (const [t, c] of [["mlusers", "user"], ["mlposts", "user"], ["mlstate", "user"], ["mlnotes", "user"], ["mlleafs", "user"]]) assert.equal((await db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${c} IN ('22222', '33333')`).first()).n, 0, t); assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM mlpics").first()).n, 0);
  console.log("social ok"); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
