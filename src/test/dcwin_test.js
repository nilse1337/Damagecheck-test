// dcwin.js: Damage Check's item, map and monster windows over another page, PC and phone: opens from a link, closes with ✕, Esc, Back and a click beside it, unknown ids, an NPC that lights up, and nothing of the visitor's storage changes.
// Needs playwright; run: node src/test/dcwin_test.js [folder for pictures]
const {chromium, devices} = require("playwright"), assert = require("assert"), fs = require("fs"), http = require("http"), path = require("path"), ROOT = path.join(__dirname, "../.."), OUT = process.argv[2];
const TYPE = {".html":"text/html", ".js":"text/javascript", ".css":"text/css", ".webp":"image/webp", ".png":"image/png", ".woff2":"font/woff2", ".json":"application/json"};
const PAGE = `<!doctype html><meta name=viewport content="width=device-width"><body style="background:#cfe;height:3000px"><h1>Another page</h1><a id=i href="../#drops/item-2070005">item</a> <a id=m href="../#maps/map-010000000?npc=NPC">npc</a> <a id=o href="../#monsters/mob-57">mob</a> <a id=u href="../#drops/item-9999999">unknown</a><script src="../dcwin.js"></script>`;
(async () => {
  const D = JSON.parse(fs.readFileSync(path.join(ROOT, "mapdata.json"))), key = Object.keys(D).find(k => /npcs?$/i.test(k) && D[k]["010000000"]), [npc, , ] = D[key]["010000000"][0], page = PAGE.replace("NPC", npc);
  const srv = http.createServer((q, s) => { const u = q.url.split("?")[0]; if (u === "/x/"){ s.setHeader("content-type", "text/html"); return s.end(page); } fs.readFile(path.join(ROOT, u.endsWith("/") ? u + "index.html" : u), (e, b) => { if (e){ s.statusCode = 404; return s.end(); } s.setHeader("content-type", TYPE[path.extname(u)] || "text/html"); s.end(b); }); }).listen(0); const O = "http://localhost:" + srv.address().port, b = await chromium.launch();
  await Promise.all([["pc", {viewport:{width:1440, height:900}}], ["phone", (({defaultBrowserType, ...d}) => d)(devices["iPhone 13"])]].map(async ([n, o]) => {
    const c = await b.newContext(o), errs = [], away = []; await c.route(u => u.origin !== O, r => { away.push(r.request().url()); r.abort(); }); const p = await c.newPage(); p.setDefaultTimeout(20000); p.on("pageerror", e => errs.push(e.stack));
    await p.goto(O + "/x/"); await p.evaluate(() => { localStorage["msacc-fire-ice-v4"] = JSON.stringify({charImported:true, charName:"Liam", level:40, tour:"on", importDone:1, theme:"light"}); localStorage["dc_auth_v1"] = '{"token":"secret","user":{"id":"1","name":"x"}}'; }); const kept = () => p.evaluate(() => JSON.stringify(Object.entries(localStorage).sort())), was = await kept();
    const f = p.frameLocator(".dcwin iframe"), on = () => p.waitForSelector(".dcwin.on"), off = () => p.waitForFunction(() => !document.querySelector(".dcwin").open), pic = async k => { if (OUT){ await p.waitForTimeout(900); await p.screenshot({path:path.join(OUT, `win-${n}-${k}.png`)}); } };
    await p.click("#i"); await on(); await f.locator("#itemDrawer h2").waitFor(); assert.match(await f.locator("#itemDrawer").innerText(), /Steely/); await pic("item");
    for (const q of ["header", "footer", "#summary", ".sechead", "#welcome", "#tour"]) assert.equal(await f.locator(q).first().isVisible(), false, q);
    assert.equal(await f.locator("body").evaluate(() => getComputedStyle(document.body).backgroundColor + getComputedStyle(document.documentElement).backgroundColor), "rgba(0, 0, 0, 0)rgba(0, 0, 0, 0)");
    await f.locator("#itemDrawer [data-jump]").first().click(); await f.locator("#mobDrawer.on").waitFor(); await pic("mob"); assert(await p.locator(".dcwin.on").count());   // on from there, in the same frame
    await f.locator(".mdclose:visible").first().click(); await off(); assert.equal(await p.evaluate(() => document.activeElement.id), "i");
    await p.click("#m"); await on(); await f.locator("#mapDrawer .npc.hit").first().waitFor({state:"attached"}); assert.equal(await f.locator("#mapDrawer .npcs .lit").count(), 1); await pic("npc"); await p.keyboard.press("Escape"); await off();
    await p.click("#o"); await on(); await f.locator("#mobDrawer.on").waitFor(); await p.goBack(); await off(); assert.equal(new URL(p.url()).pathname, "/x/");   // Back closes only the window
    if (n === "pc"){ await p.click("#i"); await on(); await p.mouse.click(40, 450); await off(); }
    assert.equal(await kept(), was);   // before the new tab below: that is the main site itself, which may write
    const [tab] = await Promise.all([c.waitForEvent("page"), p.click("#u")]); await off(); await tab.close();   // not known there: the old way, a new tab
    assert.equal(await p.evaluate(() => new Promise(r => dcWin("#maps/map-999999999", () => r("missing")))), "missing");
    assert(!away.some(u => /\/online|\/spots|\/announcements|goatcounter|\/data/.test(u)), away.join("\n")); assert.deepEqual(errs, []);
  }));
  await b.close(); srv.close(); console.log("dcwin ok");
})().catch(e => { console.error(e); process.exit(1); });
