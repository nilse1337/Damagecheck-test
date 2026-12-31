// node src/test/cr_daily.js <url of the readable build, /tmp/index.full.html, on localhost> : the daily ClassicRank refresh (needs Playwright). ClassicRank itself is faked
const assert = require("assert"), {chromium} = require("playwright");
const URL_ = process.argv[2], DAY = 864e5, NOW = Date.parse("2026-12-23T12:00:00Z"), KEY = "msacc-fire-ice-v4", HK = "msacc-history-v1";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const gear = {weapon:{name:"Battle Bow", sub:21, st:{atk:60}, ex:{}, slots:0}}, st = {str:20, dex:150, int:4, luk:4, acc:90, atkMin:50, atkMax:90, magic:0, critRate:5, critDmg:150};
const snap = (id, name, lv, job, t, o) => Object.assign({id, t, why:"", name, pic:"", lv, job, fame:1, st, gear, builds:null, buildPick:null, build:"Low STR"}, o);
const row = (name, level, job, fame) => ({world:"windia", name, level, job, fame, last_checked:new Date(NOW - 36e5).toISOString()});
(async () => {
  const b = await chromium.launch(), errs = [];
  async function open(rows, o = {}){
    const c = await b.newContext(), p = await c.newPage(), asked = []; p.on("pageerror", e => errs.push(String(e)));
    await p.clock.install({time:new Date(NOW)});
    await p.route(/^https:/, r => r.abort());
    await p.route(/classicrank\.com\/api\/v1\/characters\?/, r => { const q = new URL(r.request().url()).searchParams; assert(!q.get("world")); asked.push(q.get("names")); r.fulfill({json:{data:rows}, headers:{"Access-Control-Allow-Origin":"*"}}); });
    await p.route(/classicrank\.com\/api\/avatar/, r => r.fulfill({body:PNG, contentType:"image/png", headers:{"Access-Control-Allow-Origin":"*"}}));
    await p.route(/workers\.dev\/online/, r => r.fulfill({json:{ok:true, n:1, scans:1, off:o.off || []}, headers:{"Access-Control-Allow-Origin":"*"}}));
    if (o.dc) await p.addInitScript(() => { let f; Object.defineProperty(window, "__dcIn", {get:() => f && (() => true), set:x => f = x}); });   // as if logged in
    await p.route(URL_, async r => { const x = await r.fetch(); r.fulfill({response:x, body:(await x.text()).replace('"use strict";', '"use strict";window.__ev = s => eval(s);')}); });
    const snaps = [snap("a", "Mainy", 34, "hunter", NOW - 5 * DAY), snap("b", "Alty", 28, "bowman", NOW - 5 * DAY), snap("c", "Wrongy", 40, "cleric", NOW - 5 * DAY), snap("d", "Lowy", 50, "hunter", NOW - 5 * DAY)];
    const S = {welcomeSeen:true, tour:"done", charName:"Mainy", charImported:NOW - 5 * DAY, level:34, fame:1, baseAcc:90, gear, gearAt:NOW - 5 * DAY, gearLv:34, curSnap:"a", char:Object.assign({cls:"bowman", job:"hunter"}, st), statWin:{level:34, acc:90, cls:"bowman", job:"hunter"}};
    await p.addInitScript(([k, s, hk, h]) => { if (!localStorage.getItem(k)){ localStorage.setItem(k, s); localStorage.setItem(hk, h); } }, [KEY, JSON.stringify(S), HK, JSON.stringify({snaps, pics:{}})]);
    await p.goto(URL_); await p.clock.runFor(3000);
    const ev = f => p.evaluate(s => window.__ev(s), `(${f})()`);
    await ev(() => document.querySelectorAll(".modal.open").forEach(m => m.classList.remove("open")));
    const run = async ms => { for (let i = 0; i < 4; i++){ await p.clock.runFor(ms / 4); await new Promise(r => setTimeout(r, 250)); } };
    return {p, ev, run, asked, state:() => ev(() => ({lv:S.level, job:S.char.job, fame:S.fame, dex:S.char.dex, acc:S.baseAcc, gear:S.gear, cur:S.curSnap, pic:!!S.charPic, H:HIST.snaps}))};
  }
  const rows = [row("Mainy", 37, "Hunter", 9), row("Alty", 31, "Hunter", 2), row("Wrongy", 45, "Fighter", 5), row("Lowy", 20, "Hunter", 5)];
  let t = await open(rows); await t.run(12e3);
  let s = await t.state(); assert.equal(t.asked.length, 1); assert.deepEqual(t.asked[0].split(",").sort(), ["alty", "lowy", "mainy", "wrongy"]);
  assert.deepEqual([s.lv, s.job, s.fame, s.pic, s.cur], [37, "hunter", 9, true, "cra"]);
  assert.deepEqual([s.dex, s.acc, s.gear.weapon.st], [150, 90, {atk:60}], "stats and gear stay");
  const by = id => s.H.find(x => x.id === id);
  assert.deepEqual([by("a").lv, by("b").lv], [34, 28], "your own saves stay");
  assert.deepEqual([by("crb").lv, by("crb").job, by("crb").st.dex, by("crb").gear.weapon.st], [31, "hunter", 150, {atk:60}]);
  assert(!by("crc"), "another class"); assert(!by("crd"), "a lower level");
  assert.equal(s.H.length, 6);
  await t.run(120e3); const days = () => t.asked.filter(x => x.includes(",")).length; assert.equal(days(), 1, "once a day");
  assert.equal((await t.state()).H.length, 6, "no extra automatic save");
  await t.ev(() => { S.char.dex = 155; renderAll(); }); await t.run(4e3); assert.equal(new Set(await t.ev(() => HIST.snaps.filter(x => x.name === "Mainy").map(skey))).size, 1, "still one character");
  await t.ev(() => { HIST.snaps = HIST.snaps.filter(x => !x.auto); S.char.dex = 150; S.curSnap = "cra"; histSave(); });
  rows[0].level = 38; rows[0].last_checked = new Date(NOW + DAY).toISOString(); await t.p.clock.fastForward(DAY); await t.run(62e3); s = await t.state();
  assert.equal(days(), 2, "the next day again"); assert.deepEqual([s.lv, s.H.length, by("cra").lv], [38, 6, 38], "the same row");
  // saved again seconds before the refresh: still the same character
  t = await open(rows); await t.ev(() => { S.char.dex = 160; renderAll(); }); await t.run(12e3); s = await t.state(); assert.deepEqual([s.lv, s.dex], [38, 160]);
  assert.equal(new Set(await t.ev(() => HIST.snaps.filter(x => x.name === "Mainy").map(skey))).size, 1, "not split");
  // ClassicRank says the same as your saves: no new save, only the picture is filled in
  t = await open([row("Mainy", 34, "Hunter", 1), row("Alty", 28, "Archer", 1)]); await t.run(12e3); s = await t.state(); assert.equal(t.asked.length, 1);
  assert.deepEqual([s.H.map(x => [x.id, x.t]), s.cur, s.pic, by("a").why], [["a", "b", "c", "d"].map(i => [i, NOW - 5 * DAY]), "a", true, ""], "nothing changed"); assert(by("a").pic && by("b").pic && !by("c").pic);
  // Maple Classic Tracker shows a higher level: ClassicRank leaves it alone until it is higher itself
  { const r = [row("Mainy", 35, "Hunter", 1)]; t = await open(r); const up = () => t.ev(() => mctLast({level:36, exp:5, pct:50})); await up(); await t.run(12e3); s = await t.state(); assert.deepEqual([t.asked.length, s.lv, s.H.length, by("a").lv], [1, 36, 4, 34], "the tracker is higher");
    r[0].level = 37; r[0].last_checked = new Date(NOW + DAY).toISOString(); await t.p.clock.fastForward(DAY); await up(); await t.run(62e3); s = await t.state(); assert.deepEqual([s.lv, by("cra").lv], [37, 37], "ClassicRank is higher"); }
  t = await open(rows, {off:["crdaily"]}); await t.run(70e3); assert.equal(t.asked.length, 0, "switched off");
  t = await open(rows); await t.ev(() => $("impModal").classList.add("open")); await t.run(70e3); assert.equal(t.asked.length, 0, "during a scan");
  // from Zenith, while the world stands on Windia: asked in both worlds, its picture from its own; and Zenith stays Zenith without the prices
  { t = await open([{...row("Mainy", 37, "Hunter", 9), world:"zenith"}]); const pics = []; t.p.on("request", r => /api\/avatar/.test(r.url()) && pics.push(r.url())); await t.run(12e3); s = await t.state(); assert.deepEqual([s.lv, s.pic], [37, true]); assert(pics.some(u => u.includes("/zenith/Mainy")), pics.join());
    assert.equal(await t.ev(() => { S.cozyWorld = "zenith"; return cozyWorld() + !PRICES.d; }), "zenithtrue"); }
  // the site goes to the world of the character by itself: on opening it, and again for another character; picking a world yourself stays for this visit
  { t = await open([], {off:["none"]}); const W = {mainy:"zenith", alty:"windia"}, one = []; await t.p.route(/api\/v1\/characters\/\w+\?/, r => { const n = new URL(r.request().url()).pathname.split("/").pop(); one.push(n); r.fulfill({json:{data:{world:W[n], name:n, family:"Archer"}}, headers:{"Access-Control-Allow-Origin":"*"}}); });
    await t.ev(() => { crWorldOf = ""; }); await t.run(4e3); const w = () => t.ev(() => S.cozyWorld); assert.equal(await w(), "zenith"); assert.match(await t.ev(() => $("toast").textContent), /Mainy is in Zenith/);
    await t.ev(() => { S.cozyWorld = "windia"; }); await t.run(9e3); assert.equal(await w(), "windia", "your own pick stays"); await t.ev(() => { S.cozyWorld = "zenith"; S.charName = "Alty"; }); await t.run(4e3); assert.equal(await w(), "windia"); assert.equal(one.filter(n => n === "alty").length, 1); }
  // later that day, logged in: only the open character, every hour, only upwards, also when Maple Classic Tracker knows something
  const later = [row("Mainy", 34, "Hunter", 1)]; t = await open(later, {dc:1}); await t.run(12e3); const jump = async ms => { await t.p.clock.fastForward(ms); await t.run(25e3); };
  await t.run(25e3); assert.deepEqual(t.asked.slice(1), ["mainy"]); later[0].level = 36; await jump(20 * 60e3); assert.equal(t.asked.length, 2, "not yet an hour"); await jump(45 * 60e3); assert.deepEqual([t.asked.length, (await t.state()).lv], [3, 36]);
  later[0].level = 35; await jump(61 * 60e3); assert.deepEqual([t.asked.length, (await t.state()).lv], [4, 36], "never down"); later[0].level = 37;
  await t.ev(() => { S.level = 30; }); await jump(61 * 60e3); assert.deepEqual([t.asked.length, (await t.state()).lv], [4, 30], "trying out a level"); await t.ev(() => { S.level = 36; });
  await t.ev(() => mctLast({level:36, exp:5, pct:50})); later[0].level = 35; await jump(61 * 60e3); assert.deepEqual([t.asked.length, (await t.state()).lv], [5, 36], "the tracker is higher"); later[0].level = 37; await jump(61 * 60e3); assert.deepEqual([t.asked.length, (await t.state()).lv], [6, 37], "ClassicRank is higher than the tracker");
  // not logged in: once a day, and with a click on the EXP bar
  later[0].level = 34; t = await open(later); await t.run(12e3); await jump(61 * 60e3); assert.equal(t.asked.length, 1, "not every hour"); later[0].level = 35;
  await t.ev(() => { expSet({lv:34, pct:20, n:9}); renderCharHead(); }); const click = async () => { await t.p.click("#cbExp"); await t.run(500); return t.ev(() => $("toast").textContent); };
  assert.match(await click(), /Mainy is now Lv 35/); assert.deepEqual([t.asked.length, (await t.state()).lv], [2, 35]); await t.ev(() => { expSet({lv:35, pct:1, n:9}); renderCharHead(); });
  assert.match(await click(), /less than a minute/); assert.equal(t.asked.length, 2); await t.p.clock.fastForward(61e3); assert.match(await click(), /Nothing newer/); assert.equal(t.asked.length, 3);
  assert.deepEqual(errs, []); await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
