// "Include new content" (S.newC): off by default, one switch for every list about EXP, mesos and maps; new monsters and maps get the label, and a dash for EXP and mesos per hour. Run after a build: node src/test/newcontent_test.js [site folder] [screenshot folder]
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), {execFile} = require("child_process");
const R = path.join(__dirname, "../.."), B = process.argv[2] || R, OUT = process.argv[3], SOON = JSON.parse(fs.readFileSync(path.join(__dirname, "../soon.json"), "utf8")), NAMES = SOON.mobs.map(m => m[1]), MAPS = Object.values(SOON.maps).map(m => m[0]);
const MAGE = {level:62, baseAcc:140, char:{job:"fpwizard", str:4, dex:4, luk:66, int:300, magic:420, critRate:7, critDmg:122}, skill:"fire-arrow"}, HUNTER = {level:50, baseAcc:150, char:{job:"hunter", str:60, dex:260, int:4, luk:4, atkMin:700, atkMax:1300, critRate:5, critDmg:120}, skill:"arrow-bomb"};
const TILES = {tiles:["train", {id:"xh", k:"train", g:"exphr"}, {id:"mh", k:"train", g:"mesos"}, {id:"mx", k:"maps", g:"exp"}, {id:"mm", k:"maps", g:"mesos"}, "weak", {id:"lv", k:"lvl"}, "dmg"], tileOff:["acc"], tileMoved:1, skillLv:20, charImported:true};
(async () => {
  const b = await chromium.launch();
  const run = async ([who, C, w]) => {
    const phone = w < 900, c = await b.newContext({viewport:{width:w, height:900}, isMobile:phone, hasTouch:phone, deviceScaleFactor:OUT ? 2 : 1}), p = await c.newPage(), errs = [], meow = []; p.on("pageerror", e => errs.push(e.message)); p.setDefaultTimeout(8000);
    await c.route("**/*", r => { const u = new URL(r.request().url()), f = [B, R].map(d => path.join(d, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname))).find(f => fs.existsSync(f) && fs.statSync(f).isFile());
      if (/meowdb/.test(u.host)) meow.push(u.pathname);
      if (OUT && u.pathname.startsWith("/api/MCW/CBT2/mob/")) return new Promise(ok => execFile("curl", ["-sf", "-m", "20", u.href], {encoding:"buffer"}, (e, body) => ok(e ? r.abort() : r.fulfill({body, contentType:"image/png"}).catch(() => {}))));   // only for the screenshots
      return u.host === "damagecheck.it" && f ? r.fulfill({path:f}) : r.fulfill({status:404}); });
    await c.addInitScript(s => location.host && !localStorage.getItem("msacc-fire-ice-v4") && localStorage.setItem("msacc-fire-ice-v4", s), JSON.stringify({...C, ...TILES}));
    const got = p.waitForResponse(/exprates/); await p.goto("https://damagecheck.it/"); await got; await p.waitForTimeout(1200);
    const ids = await p.$$eval("#summary .tile[data-tid]", L => L.map(t => t.dataset.tid));
    const open = async id => { await p.evaluate(id => { const t = document.querySelector(`#summary [data-tid="${id}"]`), m = [...t.querySelectorAll("[data-ttfold]")].find(x => /Show more info/.test(x.textContent)); if (m) m.click(); }, id); await p.waitForTimeout(500); };
    const rows = () => p.$$eval("#topTrain .ttrow", L => L.map(r => ({n:r.querySelector(".ttnm").textContent, rank:r.querySelector(".ttrank").textContent, tag:!!r.querySelector(".t-soon"), pick:(r.querySelector(".mpk b") || {}).textContent, hr:[...r.querySelectorAll(".ttstat")].filter(x => /\/ hr/i.test(x.textContent)).map(x => x.querySelector("b").textContent),
      cut:[r, ...r.querySelectorAll(".ttstat b,.ttstat small,.ttname")].filter(x => x.scrollWidth > x.clientWidth + 1).map(x => x.className || x.textContent)})));
    const lists = ["train", "xh", "mh", "mx", "mm", "weak"].filter(id => ids.includes(id) && !(id === "weak" && who === "hunter")), old = {}, isNew = r => NAMES.includes(r.n) || MAPS.includes(r.n) && r.tag;
    const lvl = await p.innerText("#summary [data-tid=lv]"), dmg = await p.innerText("#summary [data-tid=dmg]");
    for (const id of lists){ await open(id); old[id] = await rows(); assert(old[id].every(r => !r.tag && !isNew(r)), id + " off"); assert.equal(await p.locator("[data-newc]:checked").count(), 0); assert.equal(await p.locator("[data-newc]").count(), 1, id + " has the box"); }
    await open(lists[0]); await p.locator(".kmnew").click(); await p.waitForTimeout(500);
    for (const id of lists){ await open(id); const L = await rows(), per = !["train", "weak"].includes(id), nw = L.filter(r => r.tag); assert(await p.locator("[data-newc]").isChecked(), id);
      assert(L.every(r => r.tag === isNew(r)), id + JSON.stringify(L)); { const was = new Set(old[id].flatMap(r => r.cut)); L.forEach(r => assert.deepEqual(r.cut.filter(x => !was.has(x)), [], id + " cut off " + r.n)); }   // nothing that wasn't before
      nw.forEach(r => { assert(r.hr.length); assert(r.hr.every(v => v === "—"), JSON.stringify(r)); });
      if (per){ assert.deepEqual(L.filter(r => !r.tag).map(r => [r.n, r.rank, r.pick]), old[id].map(r => [r.n, r.rank, r.pick]), id + ": the top 5 stays"); assert(nw.length && nw.length <= 5, id); assert(nw.every(r => r.rank === "–" && r.pick === "—")); }
      else assert(L.length <= 5);
      const over = await p.evaluate(() => { const t = document.querySelector("#topTrain"), q = t.getBoundingClientRect(); return [...t.querySelectorAll(".kmgrp,.ttrow,.tthead")].filter(x => x.getBoundingClientRect().right > q.right + 1).length; }); assert.equal(over, 0, id + " sticks out");
      console.log(who, w, id, L.map(r => (r.tag ? "*" : "") + r.n + " " + r.pick).join(" | "));
      if (OUT){ await p.waitForTimeout(700); await p.locator("#glanceBox").screenshot({path:`${OUT}/${who}-${w}-${id}.png`}); } }
    assert.equal(await p.innerText("#summary [data-tid=lv]"), lvl, "level tile"); assert.equal(await p.innerText("#summary [data-tid=dmg]"), dmg, "damage tile");
    await p.reload(); await p.waitForTimeout(1200); await open("train"); assert(await p.locator("[data-newc]").isChecked(), "remembered");
    await p.locator(".kmnew").click(); await p.waitForTimeout(400); assert.deepEqual(await rows(), old.train, "off again");
    assert.deepEqual(errs, []); assert.deepEqual(meow.filter(u => /02000[01]\d{4}|mob_(1\d{3}|700005)\./.test(u)), []); await c.close(); };
  await Promise.all([["mage", MAGE, 1500], ["hunter", HUNTER, 1500], ["mage", MAGE, 1100], ["mage", MAGE, 820], ["mage", MAGE, 390]].map(run));
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
