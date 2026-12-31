// UNCLAIMED (src/charpage.js, claimHead): the red line under the EXP bar and its window, the label at other characters, claiming with a scan from before the login, and the block on Quester.
// The Worker is a pretend one. Needs playwright; run: node src/test/claim_test.js [folder for pictures]
const {chromium, devices} = require("playwright"), assert = require("assert"), fs = require("fs"), http = require("http"), path = require("path"), ROOT = path.join(__dirname, "../.."), OUT = process.argv[2];
const TYPE = {".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".webp":"image/webp", ".png":"image/png", ".woff2":"font/woff2", ".json":"application/json"};
const st = {str:4, dex:25, int:400, luk:83, atkMin:300, atkMax:400, magic:520, critRate:5, critDmg:20}, T = Date.now() - 864e5;
const S = o => ({charImported:T, charName:"Looked", cozyWorld:"windia", level:80, expPct:42.5, exp:12345, expLv:80, char:{cls:"magician", job:"fpwizard", ...st}, tour:"off", importDone:1, theme:"dark", friends:{windia:[{n:"Free", h:[[1, 40]]}, {n:"Taken", h:[[1, 50]]}]}, ...o});
const snap = (id, name, lv, t) => ({id, name, lv, job:"fpwizard", st:{...st, acc:100}, gear:{}, t}), H0 = {snaps:[snap("a", "Looked", 80, 2), snap("b", "Taken", 44, 1)], pics:{}};
(async () => {
  const srv = http.createServer((q, s) => { const u = q.url.split("?")[0]; fs.readFile(path.join(ROOT, u.endsWith("/") ? u + "index.html" : u), (e, b) => { if (e){ s.statusCode = 404; return s.end(); } s.setHeader("content-type", TYPE[path.extname(u)] || "text/html"); s.end(b); }); });
  await new Promise(r => srv.listen(0, r)); const O = "http://localhost:" + srv.address().port, b = await chromium.launch();
  for (const [n, o] of [["pc", {viewport:{width:1440, height:900}, deviceScaleFactor:OUT ? 2 : 1}], ["phone", (({defaultBrowserType, ...d}) => d)(devices["iPhone 13"])]]){
    const open = async (s, inn, url = "/", down, H = H0) => {
      const c = await b.newContext(o), sent = [], errs = [], claimed = new Set(["taken"]);
      await c.route(u => u.origin !== O, r => { const q = r.request(), u = new URL(q.url()); if (!/workers\.dev$/.test(u.hostname)) return r.abort(); if (down && u.pathname === "/chars") return r.abort(); sent.push([q.method(), u.pathname, u.search, q.postData() || ""]);
        const row = x => ({world:"windia", name:x[0].toUpperCase() + x.slice(1), level:44, job:"fpwizard", score:900, t:T, claimed:claimed.has(x), lvBy:"scan"}), p = u.searchParams; let J = {ok:true};
        if (u.pathname === "/chars") J = p.get("names") ? {ok:true, chars:p.get("names").toLowerCase().split(",").filter(x => x !== "looked").map(row)} : p.get("name") ? {ok:true, char:{...row(p.get("name").toLowerCase()), st, hide:[], levels:[], open:true}} : {ok:true, chars:[]};
        if (u.pathname === "/scan" && q.method() === "POST"){ if (inn) claimed.add(JSON.parse(q.postData()).name.toLowerCase()); J = {ok:true, saved:true, claimed:!!inn}; }
        if (u.pathname === "/me") J = {ok:true, user:{id:"1", name:"x"}, updated:7}; if (u.pathname === "/data") J = {ok:true, updated:7, data:{S:s, H, t:7}};
        r.fulfill({json:J, headers:{"access-control-allow-origin":"*", "access-control-allow-headers":"*", "access-control-allow-methods":"*"}}); });
      await c.addInitScript(k => { if (sessionStorage.t) return; sessionStorage.t = 1; for (const x in k) localStorage[x] = typeof k[x] === "string" ? k[x] : JSON.stringify(k[x]); }, {"msacc-fire-ice-v4":s, "msacc-history-v1":H, "quester.welcomed":"1", ...(inn ? {"dc_auth_v1":{token:"main", user:{id:"1", name:"x"}}, "dc_sync_v1":{base:7}} : {})});
      const p = await c.newPage(); p.setDefaultTimeout(15000); p.on("pageerror", e => errs.push(e.stack)); await p.goto(O + url); await p.waitForTimeout(2500); return {c, p, sent, errs, end:async () => { assert.deepEqual(errs, []); await c.close(); }};
    }, pic = async (p, k) => { if (OUT) await p.screenshot({path:path.join(OUT, `claim-${n}-${k}.png`)}); };
    // looked up, logged out: red line, window with the login first
    let x = await open(S()), p = x.p, L = p.locator("#cbClaim"); await L.waitFor(); assert.match(await L.innerText(), /UNCLAIMED/); assert(await p.evaluate(() => document.getElementById("cbExp").getBoundingClientRect().bottom <= document.getElementById("cbClaim").getBoundingClientRect().top), "under the EXP bar"); assert.equal(await p.locator("#remindCalc .remind").count(), 0, "no message about missing equipment");
    const ask = x.sent.filter(q => q[1] === "/chars" && !q[2].includes("levels")).flatMap(q => new URLSearchParams(q[2]).get("names").split(",")); assert.equal(new Set(ask).size, ask.length, "each name once"); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await pic(p, "kop");
    await L.click(); await p.locator("#claimModal.open [data-clmlogin]").waitFor(); assert.equal(await p.locator("[data-clm]").count(), 0); await pic(p, "uitgelogd");
    await p.locator('[data-close="claimModal"]').click(); await p.evaluate(() => { location.hash = "#history"; }); await p.waitForTimeout(500); assert.deepEqual(await p.locator(".hchr:has(.uncl) h3").allInnerTexts(), ["Looked"]); await pic(p, "characters");
    await p.evaluate(() => { location.hash = "#char/windia/Free"; }); await p.locator("#charBody .uncl").waitFor(); await pic(p, "pagina"); await x.end();
    // the label at your own saved characters starts it too, also at one that is not in use: the login first, then the window for that character, which gets switched to; somebody else's label does nothing
    const H2 = {snaps:[...H0.snaps, snap("c", "Looked2", 1, 3)], pics:{}}; x = await open(S(), false, "/", false, H2); p = x.p; await p.evaluate(() => { location.hash = "#history"; }); let g = p.locator('.hchr [data-clmgo="Looked2"]'); await g.click(); await p.locator("#claimModal.open [data-clmlogin]").waitFor(); assert.equal(await p.locator("#clmWho").innerText(), "Looked2"); await pic(p, "kaartje-uitgelogd"); await x.end();
    x = await open(S(), true, "/", false, H2); p = x.p; await p.evaluate(() => sessionStorage.setItem("dc_claim_v1", Date.now() + " Looked2")); await p.reload(); await p.locator("#claimModal.open").waitFor(); assert.equal(await p.locator("#clmWho").innerText(), "Looked2"); await p.locator('[data-close="claimModal"]').click();
    await p.evaluate(() => { location.hash = "#history"; }); await p.locator('[data-clmgo="Looked2"]').click(); await p.locator("#claimModal.open").waitFor(); await pic(p, "kaartje"); await p.locator("[data-clm=open]").click(); await p.locator("#impModal.open").waitFor(); assert.equal(await p.evaluate(() => JSON.parse(localStorage["msacc-fire-ice-v4"]).charName), "Looked2"); await x.end();
    x = await open(S()); await x.p.evaluate(() => { location.hash = "#char/windia/Free"; }); await x.p.locator("#charBody span.uncl").click(); assert(!await x.p.locator("#claimModal.open").count()); await x.end();
    // logged in: the ways to share the stat window lead to the import
    x = await open(S(), true); p = x.p; await p.locator("#cbClaim").click(); assert.equal(await p.locator("[data-clm]").count(), n === "pc" ? 3 : 1); await pic(p, "ingelogd");
    await p.locator("[data-clm=open]").click(); await p.locator("#impModal.open").waitFor(); assert(!await p.locator("#claimModal.open").count());
    if (n === "pc"){ await p.locator("#shotModal.open [data-scantutok]").click(); await p.locator('[data-close="impModal"]').first().click(); await p.locator("#cbClaim").click(); const f = p.waitForEvent("filechooser"); await p.locator("[data-clm=file]").click(); await f; }
    await x.end();
    // scanned before the login: one click claims it, and the line goes
    x = await open(S({scanOf:"windia/looked", statWin:{level:80, scan:80}}), true); p = x.p; await p.locator("#cbClaim").click(); await p.locator("[data-clm=now]").click(); await p.locator("#cbClaim").waitFor({state:"hidden"}); assert(!await p.locator("#claimModal.open").count()); assert.equal(x.sent.filter(q => q[1] === "/scan").length, 1); await x.end();
    // back from the login the window opens again; claimed, an example character or no answer = no line
    x = await open(S(), true); await x.p.evaluate(() => sessionStorage.setItem("dc_claim_v1", Date.now())); await x.p.reload(); await x.p.locator("#claimModal.open").waitFor(); await x.end();
    x = await open(S({charName:"Taken", gear:{weapon:{name:"Maple Staff", sub:12, st:{matk:60}}}, gearLv:70, gearAt:T - 9 * 864e5}), true); assert.equal(await x.p.locator(".remind").count(), 0, "no reminder after a level-up or an old gear scan"); assert(!await x.p.locator("#cbClaim").isVisible()); await x.end();
    x = await open(S(), true, "/", true); assert(!await x.p.locator("#cbClaim").isVisible()); await x.end();
    // Quester: the same line in the block, a click opens the window on the real site
    x = await open(S(), false, "/quester-proef/"); p = x.p; await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close())); const q = p.frameLocator("#dcHead iframe.on").locator("#cbClaim"); await q.waitFor(); await pic(p, "quester"); await q.click(); await p.waitForURL(O + "/"); await p.locator("#claimModal.open").waitFor(); await x.end();
  }
  await b.close(); srv.close(); console.log("claim ok");
})().catch(e => { console.error(e); process.exit(1); });
