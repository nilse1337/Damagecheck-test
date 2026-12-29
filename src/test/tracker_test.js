// Level and EXP from Maple Classic Tracker, against a pretend tracker. Needs miniflare@3 and Playwright; run: node src/test/tracker_test.js <url of the readable build, /tmp/index.full.html, on localhost>
const {Miniflare, Response} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const URL_ = process.argv[2], NOW = Date.parse("2026-12-26T12:00:00Z"), DAY = 864e5, TOK = "2".repeat(30);
async function worker(){
  let status = 200, playing = true, calls = [];
  const mk = async key => { const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(__dirname, "../auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ...key},
    outboundService: async r => { calls.push([r.method, r.url, r.headers.get("X-Partner-Key"), await r.text()]); if (r.url.includes("characters.json")) return new Response(JSON.stringify({characters: r.url.includes("Twice") ? [{name: "Twice", level: 1}, {name: "Twice", level: 2}] : r.url.includes("Gone") ? [] : [{name: "Mainy", level: 36, exp: 500, exp_percent: 12.5}]})); return new Response(JSON.stringify(playing ? {playing: true, character: "Timmie", level: 70, exp: 412500, exp_percent: 45.83, map: {id: 10005060, name: "Ant Tunnel I", street: "Dungeon"}, at: "2026-12-25T20:15:04+00:00"} : {playing: false, character: null, level: null, exp: null, exp_percent: null, map: null, at: null}), {status, headers: {"Retry-After": "90"}}); }});
    const db = await mf.getD1Database("DB");
    for (const q of fs.readFileSync(path.join(__dirname, "../auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
    await db.prepare("INSERT INTO users (id, name, updated, created) VALUES ('123456789012345678', 'T', 0, 1)").run();
    await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, '123456789012345678', ?)").bind(crypto.createHash("sha256").update(TOK).digest("base64url"), Date.now() + 1e6).run();
    return {mf, db, ask: async (tok, q = "") => { const r = await mf.dispatchFetch("https://a/tracker" + q, {headers: {Origin: "https://damagecheck.it", ...(tok ? {Authorization: "Bearer " + tok} : {})}}); return {status: r.status, ...await r.json()}; }}; };
  const w = await mk({MCT_KEY: "k"});
  assert.equal((await w.ask()).status, 401); assert.equal(calls.length, 0, "no login, no call");
  assert.deepEqual(await w.ask(TOK), {status: 200, ok: true, playing: true, name: "Timmie", level: 70, exp: 412500, pct: 45.83, map: 10005060, at: Date.parse("2026-12-25T20:15:04Z")});
  assert.deepEqual(calls, [["POST", "https://mapleclassictracker.app/api/partner/current-map", "k", '{"discord_id":"123456789012345678"}']]);
  playing = false; assert.deepEqual(await w.ask(TOK), {status: 200, ok: true, playing: false});
  assert.deepEqual((await w.ask(TOK, "?name=mainy")).last, {level: 36, exp: 500, pct: 12.5}); { const k = calls.length; await w.ask(TOK, "?name=MAINY"); assert.equal(calls.length, k + 1, "the name is kept for 5 minutes"); }
  assert.deepEqual([(await w.ask(TOK, "?name=Gone")).last, (await w.ask(TOK, "?name=Twice")).last, (await w.ask(TOK, "?name=a%20b")).last], [null, null, undefined]);
  playing = true; { const k = calls.length; assert.equal((await w.ask(TOK, "?name=timmie")).last, undefined); assert.equal(calls.length, k + 1, "tracking it: no second call"); assert.equal((await w.ask(TOK, "?name=Mainy")).last.level, 36, "tracking another one"); } playing = false;
  await w.db.prepare("INSERT INTO offswitches (k) VALUES ('mctexp')").run(); let n = calls.length; assert.equal((await w.ask(TOK)).ok, false); assert.equal(calls.length, n, "switched off"); await w.db.prepare("DELETE FROM offswitches").run();
  status = 403; assert.deepEqual([(await w.ask(TOK)).status, calls.length], [502, n + 1]);
  status = 429; await w.ask(TOK); n = calls.length; status = 200; assert.equal((await w.ask(TOK)).ok, false); assert.equal(calls.length, n, "waits after a 429");
  const w2 = await mk({}); assert.equal((await w2.ask(TOK)).status, 503); assert.equal(calls.length, n, "no key"); await w.mf.dispose(); await w2.mf.dispose();
}
async function page(){
  const b = await chromium.launch(), errs = [], st = {str:20, dex:150, int:4, luk:4, acc:90, atkMin:50, atkMax:90, magic:0, critRate:5, critDmg:150};
  async function open(ans, o = {}){
    const c = await b.newContext(), p = await c.newPage(), n = {ask:0, put:0}; p.on("pageerror", e => errs.push(String(e))); await p.clock.install({time:new Date(NOW)});
    const S = {welcomeSeen:true, tour:"done", charName:"Mainy", charImported:NOW - DAY, level:34, exp:100, expPct:1, expOf:34, fame:1, baseAcc:90, gear:{}, curSnap:"a", char:Object.assign({cls:"bowman", job:"hunter"}, st), statWin:{level:34, scan:34, acc:90, cls:"bowman", job:"hunter"}, ...o.S};
    const H = {snaps:[{id:"a", t:NOW - DAY, why:"", name:"Mainy", pic:"", lv:34, scan:34, job:"hunter", fame:1, st, gear:{}, builds:null, buildPick:null}], pics:{}};
    await p.route(/^https:/, r => r.abort()); const J = (r, json) => r.fulfill({json, headers:{"Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"*", "Access-Control-Allow-Methods":"*"}});
    await p.route(/workers\.dev/, r => { const u = new URL(r.request().url()).pathname, m = r.request().method(); if (m === "OPTIONS") return J(r, {});
      if (u === "/online") return J(r, {ok:true, n:1, scans:1, off:["crdaily", ...(o.off || [])]});
      if (u === "/tracker"){ n.ask++; return J(r, ans.v); } if (u === "/me") return J(r, {ok:true, user:{id:"1", name:"T", avatar:""}, updated:1});
      if (u === "/data"){ if (m === "PUT") n.put++; return J(r, m === "PUT" ? {ok:true, updated:1} : {ok:true, data:null, updated:0}); } return J(r, {ok:false}); });
    await p.route(URL_, async r => { const x = await r.fetch(); r.fulfill({response:x, body:(await x.text()).replace('"use strict";', '"use strict";window.__ev = s => eval(s);')}); });
    await p.addInitScript(([s, h, a]) => { if (!localStorage.getItem("msacc-history-v1")){ localStorage.setItem("msacc-fire-ice-v4", s); localStorage.setItem("msacc-history-v1", h); if (a) localStorage.setItem("dc_auth_v1", a); } }, [JSON.stringify(S), JSON.stringify(H), o.out ? "" : JSON.stringify({token:TOK, user:null})]);
    await p.goto(URL_); const ev = f => p.evaluate(s => window.__ev(s), `(${f})()`);
    const run = async s => { const n = s > 600 ? 60 : 5; for (let i = 0; i < s / n; i++){ await p.clock.runFor(n * 1e3); await new Promise(r => setTimeout(r, 40)); } };
    await run(5); await ev(() => document.querySelectorAll(".modal.open").forEach(m => m.classList.remove("open")));
    return {p, n, ev, run, get:() => ev(() => [S.level, S.exp, S.expPct, S.statWin.scan]), bar:() => ev(() => $("cbExp").textContent)};
  }
  const A = (level, exp, pct, o) => ({ok:true, playing:true, name:"mainy", level, exp, pct, map:10005060, at:NOW, ...o});
  // four at a time, each with its own pages
  // not tracking: what the tracker last read is shown and never saved
  const off = last => ({v:{ok:true, playing:false, last}}), disk = t => t.ev(() => { save(); const s = JSON.parse(localStorage.getItem("msacc-fire-ice-v4")), n = snapNow(""); return [s.level, s.exp, s.expPct, s.expOf, s.statWin.level, n.lv, n.scan, n.exp]; }), own = [34, 100, 1, 34, 34, 34, 34, {pct:1, n:100, lv:34}];
  await Promise.all([async () => {
  let ans = {v:A(34, 5000, 45.83)}, t = await open(ans); await t.run(60);
  assert.deepEqual(await t.get(), [34, 5000, 45.83, 34]); assert.match(await t.bar(), /45\.83%.*5,000/); assert(t.n.ask >= 1);
  await t.ev(() => mctNext = 0);
  await t.run(120); const put = t.n.put, ask = t.n.ask; ans.v = A(34, 6000, 55); await t.run(180); assert.equal((await t.get())[1], 6000); assert.equal(t.n.put, put, "EXP alone is not sent to the account every time"); assert(t.n.ask - ask >= 2 && t.n.ask - ask <= 4, "about once a minute");
  ans.v = A(35, 10, 0.2); await t.run(70); assert.deepEqual(await t.get(), [35, 10, 0.2, 34], "level up, the scanned level stays"); assert.match(await t.ev(() => $("cbSub").textContent), /Lv 35/);
  ans.v = A(36, null, null); await t.run(70); assert.deepEqual((await t.get()).slice(0, 1).concat(await t.ev(() => $("cbExp").hidden)), [36, true], "no EXP known: no old EXP at the new level");
  await t.ev(() => mctApply({name:"Mainy", level:63, exp:1, pct:1, at:Date.now()})); ans.v = A(36, 20, 2); await t.run(130); assert.equal((await t.get())[0], 36, "misread once");
  ans.v = A(39, 30, 3); await t.run(200); assert.equal((await t.get())[0], 39, "several levels, said twice");
  ans.v = A(38, 1, 1); await t.run(70); assert.deepEqual((await t.get()).slice(0, 2), [39, 30], "never down");
  assert.deepEqual(await t.ev(() => charBody({...snapNow(""), scan:34}, {}, 1).exp), undefined, "a public page never gets EXP of another level");
  }, async () => {
  for (const [v, o, why] of [[A(40, 1, 1, {name:"Other"}), {}, "another character"], [A(40, 1, 1, {at:NOW - 2 * DAY}), {}, "older than the scan"], [{ok:true, playing:false}, {}, "not tracking"],
    [A(35, 1, 1), {S:{level:33}}, "trying out a level"], [A(35, 1, 1), {off:["mctexp"]}, "switched off"], [A(35, 1, 1), {out:1}, "not logged in"]]){
    const t = await open({v}, o); await t.run(200); assert.deepEqual((await t.get()).slice(0, 2), [o.S ? 33 : 34, 100], why); if (o.off || o.out) assert.equal(t.n.ask, 0, why); }
  }, async () => {
  let ans, t;
  ans = off({level:36, exp:500, pct:12.5}); t = await open(ans); await t.run(30); assert.deepEqual(await t.get(), [36, 500, 12.5, 34]); assert.match(await t.ev(() => $("cbSub").textContent), /Lv 36/); assert.match(await t.bar(), /12\.5/); assert.deepEqual(await disk(t), own);
  assert.deepEqual(await t.ev(() => HIST.snaps.filter(x => x.lv !== 34 || x.exp && x.exp.pct !== 1).length), 0, "not in the history either"); const k0 = t.n.put; await t.run(200); assert.equal(t.n.put, k0, "not sent to the account");
  await t.ev(() => { S.level = 50; renderAll(); }); assert.equal((await disk(t))[0], 50, "a level you try out is yours"); await t.ev(() => { S.level = S.statWin.level; renderAll(); });
  ans.v = A(36, 600, 14); await t.run(190); assert.deepEqual((await disk(t)).slice(0, 5), [36, 600, 14, 36, 36], "tracking: saved");
  }, async () => {
  let ans, t;
  ans = off({level:36, exp:500, pct:12.5}); t = await open(ans); await t.run(30); ans.v.last = null; await t.run(35 * 60); assert.deepEqual(await t.get(), [34, 100, 1, 34], "hidden since then: your own again");
  ans = off({level:36, exp:500, pct:12.5}); t = await open(ans); await t.run(30); await t.ev(() => histUse("a")); assert.equal((await t.get())[0], 36, "remembered when switching"); { const k = t.n.ask; await t.run(30); assert(t.n.ask > k, "asked anew after switching"); }
  for (const [last, why] of [[{level:34, exp:50, pct:0.5}, "less than here"], [{level:33, exp:5, pct:90}, "lower"], [{level:120, exp:5, pct:9}, "someone else"], [null, "not there"]]){ t = await open(off(last)); await t.run(30); assert.deepEqual(await t.get(), [34, 100, 1, 34], why); }
  t = await open(off({level:34, exp:900, pct:9})); await t.run(30); assert.deepEqual(await t.get(), [34, 900, 9, 34]); await t.ev(() => { mctNext = Infinity; applyStatValues({level:34, exp:300, expPct:3, str:20, dex:150, int:4, luk:4}, "hunter"); save(); }); assert.deepEqual((await disk(t)).slice(0, 4), [34, 300, 3, 34], "a new scan wins");
  }, async () => {
  const ans = off({level:36, exp:500, pct:12.5}), t = await open(ans); await t.run(30);
  // opening the page again: the last answer is there at once, also when asking fails; not saved, and gone after 20 hours
  const again = async () => { await t.p.reload(); await t.run(1); }; ans.v = {ok:false}; await again(); assert.equal(await t.ev(() => mctAsked), "", "nothing asked yet"); assert.match(await t.bar(), /12\.5/); assert.deepEqual(await disk(t), own); await t.run(200); assert.deepEqual(await t.get(), [36, 500, 12.5, 34], "stays when asking fails");
  await t.ev(() => { const m = JSON.parse(localStorage.getItem("dc_mct_v1")); m.mainy.t -= 21 * 3600e3; localStorage.setItem("dc_mct_v1", JSON.stringify(m)); }); await again(); assert.deepEqual(await t.get(), [34, 100, 1, 34], "too old"); assert.equal(await t.ev(() => localStorage.getItem("dc_mct_v1")), "{}");
  ans.v = off({level:36, exp:500, pct:12.5}).v; await t.ev(() => mctNext = 0); await t.run(30); ans.v = off(null).v; await t.ev(() => { mctNext = 0; mctAskT = 0; }); await t.run(30); await again(); assert.deepEqual(await t.get(), [34, 100, 1, 34], "hidden there: forgotten here too");
  }].map(f => f()));
  assert.deepEqual(errs, []); await b.close();
}
Promise.all([worker(), page()]).then(() => { console.log("ok"); process.exit(0); }).catch(e => { console.error(e); process.exit(1); });
