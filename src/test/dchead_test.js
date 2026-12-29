// The character block on Quester (?win=char, src/part.js, quester-proef/assets/dchead.js), PC and phone: the same block, nothing of the visitor's storage or account changes, a click goes to the real site,
// the character only on the account, the character Quester follows, another style, and no block without a character.
// Needs playwright; run: node src/test/dchead_test.js [folder for pictures]
const {chromium, devices} = require("playwright"), assert = require("assert"), fs = require("fs"), http = require("http"), path = require("path"), ROOT = path.join(__dirname, "../.."), OUT = process.argv[2];
const TYPE = {".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".webp":"image/webp", ".png":"image/png", ".woff2":"font/woff2", ".json":"application/json"}, KEY = "msacc-fire-ice-v4";
const st = {str:4, dex:25, int:400, luk:83, atkMin:300, atkMax:400, magic:520, critRate:5, critDmg:20}, char = {cls:"magician", job:"fpwizard", ...st};
const S = {charImported:1, charName:"Liam", cozyWorld:"windia", level:80, char, tour:"off", importDone:1, theme:"dark"}, snap = (id, name, lv, t) => ({id, name, world:"windia", lv, job:"fpwizard", st:{...st, acc:100}, gear:{}, t});
const H = {snaps:[snap("a", "Liam", 80, 2), snap("b", "Noor", 44, 1)], pics:{}}, MED = {ev:{}, got:{level:[1, 1, 1, 1], day:[1]}, row:null, frame:"sea", rowT:5};
(async () => {
  const srv = http.createServer((q, s) => { const u = q.url.split("?")[0]; fs.readFile(path.join(ROOT, u.endsWith("/") ? u + "index.html" : u), (e, b) => { if (e){ s.statusCode = 404; return s.end(); } s.setHeader("content-type", TYPE[path.extname(u)] || "text/html"); s.end(b); }); }).listen(0);
  const O = "http://localhost:" + srv.address().port, b = await chromium.launch();
  await Promise.all([["pc", {viewport:{width:1440, height:900}}], ["phone", (({defaultBrowserType, ...d}) => d)(devices["iPhone 13"])]].map(async ([n, o]) => {
    const open = async (keep, account) => {
      const c = await b.newContext(o), sent = [], errs = [];
      await c.route(u => u.origin !== O, r => { const q = r.request(), u = new URL(q.url()); if (!/workers\.dev$/.test(u.hostname)) return r.abort(); sent.push([q.method(), u.pathname, q.postData() || ""]);
        const J = /quester-auth/.test(u.hostname) ? {ok:true, user:{id:"1", name:"x"}, updated:0, data:null} : {"/me":{ok:true, user:{id:"1", name:"x"}, updated:7}, "/data":{ok:true, updated:7, data:{S, H, t:7}}, "/medals":{ok:true, medals:MED, admin:true},
          "/guild":{ok:true, st:"ok", guild:{name:"EightySix", rank:"Captain", n:37, mark:[3000, 1, 1009, 1]}}}[u.pathname] || {ok:true};
        r.fulfill({json:J, headers:{"access-control-allow-origin":"*", "access-control-allow-headers":"*", "access-control-allow-methods":"*"}}); });
      await c.addInitScript(k => { if (sessionStorage.t) return; sessionStorage.t = 1; for (const x in k) localStorage[x] = typeof k[x] === "string" ? k[x] : JSON.stringify(k[x]); }, {"quester.welcomed":"1", "quester.style":"1", "quester.xmas":"2026", "quester.lite":"0", "msacc-lite":"0", ...keep});
      const p = await c.newPage(); p.setDefaultTimeout(20000); p.on("pageerror", e => errs.push(e.stack)); await p.goto(O + "/quester-proef/"); await p.waitForSelector(".qlist .q, #qlist *");
      return {c, p, sent, errs, f:p.frameLocator("#dcHead iframe.on")};
    }, pic = async (p, k) => { await p.evaluate(() => document.querySelectorAll("dialog[open]").forEach(d => d.close())); if (OUT){ await p.waitForTimeout(1500); await p.screenshot({path:path.join(OUT, `head-${n}-${k}.png`)}); } };
    const old = {[KEY]:S, "msacc-history-v1":H, "dc_medals_v1":MED, "dc_auth_v1":{token:"main", user:{id:"1", name:"x"}}, "dc_sync_v1":{base:7}}, dcKeys = p => p.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => !k.startsWith("quester.")).sort()));
    { const {c, p, f, sent, errs} = await open(old); await p.waitForSelector("#dcHead iframe.on"); await f.locator("#cbSub").waitFor(); assert.match(await f.locator("#cbSub").textContent(), /Lv 80/); assert.equal(await f.locator("#inName").inputValue(), "Liam");
      await f.locator(".charbar.framed[data-frame=sea]").waitFor(); await f.locator("#cbGuild", {hasText:"EightySix"}).waitFor(); await pic(p, "blok");
      for (const q of ["header", "footer", "#summary", "#welcome", ".medpop", ".annpop"]) assert(!await f.locator(q).first().isVisible(), q);
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); assert.equal(await f.locator("#pageCalc").evaluate(e => Math.ceil(e.getBoundingClientRect().height)), await p.locator("#dcHead").evaluate(e => e.offsetHeight));
      const edge = await p.evaluate(() => { const r = e => e.getBoundingClientRect(), a = r(document.querySelector("#dcHead iframe").contentDocument.getElementById("charbar")), m = r(document.getElementById("qlist")); return [a.left - m.left, a.right - m.right]; }); assert(edge.every(x => Math.abs(x) < 1), "as wide as the list: " + edge);
      const was = await dcKeys(p); await p.evaluate(() => document.querySelector('[data-st="10"]').click()); await p.waitForFunction(() => { const f = document.querySelectorAll("#dcHead iframe"); return f.length === 1 && f[0].contentDocument.body && f[0].contentDocument.body.classList.contains("st10"); }); await p.waitForSelector("#dcHead iframe.on"); await pic(p, "stijl8");
      await p.waitForTimeout(3500); assert.equal(await dcKeys(p), was); assert(!sent.some(([m, u, d]) => m === "PUT" && u === "/data" && /"charName"/.test(d) || /thanks|announcements|spots|scan|social|party/.test(u) || u === "/medals" && m === "POST" && d !== "{}"), JSON.stringify(sent.map(x => x.slice(0, 2))));
      await p.locator("#nav a[data-page=route]").click(); await p.locator("#dcHead").waitFor({state:"hidden"}); await p.locator("#nav a[data-page=quests]").click(); await p.locator("#dcHead").waitFor();
      await f.locator(".edb[data-ed=pots]").click(); await p.waitForURL(O + "/"); await p.locator("#edWin[data-ed=pots]").waitFor(); assert.deepEqual(errs, []); await c.close(); }
    const q = {"quester.auth.v1":{token:"q", user:{id:"1", name:"x"}, base:1}, "quester.dc.v1":{token:"d", uid:"1"}};
    { const {c, p, f, sent, errs} = await open(q); await p.waitForSelector("#dcHead iframe.on"); assert.equal(await f.locator("#inName").inputValue(), "Liam"); await f.locator(".charbar.framed").waitFor(); assert.equal(await p.evaluate(k => localStorage[k], KEY), undefined);   // only on the account
      assert(sent.some(x => x[1] === "/medals")); await c.close(); assert.deepEqual(errs, []); }
    { const {c, p, f, errs} = await open({...old, ...q, "quester.v1":{profile:{job:"", log:[], syncedAt:0, at:0, dc:{key:"noor"}}}}); await p.waitForFunction(() => { const f = document.querySelector("#dcHead iframe.on"); return f && f.contentDocument.getElementById("inName").value === "Noor"; }); assert.match(await f.locator("#cbSub").textContent(), /Lv 44/); await c.close(); assert.deepEqual(errs, []); }
    { const {c, p, errs} = await open({}); await p.waitForTimeout(800); assert(!await p.locator("#dcHead").isVisible()); assert.equal(await p.locator("#dcHead iframe").count(), 0); await c.close(); assert.deepEqual(errs, []); }
  }));
  await b.close(); srv.close(); console.log("dchead ok");
})().catch(e => { console.error(e); process.exit(1); });
