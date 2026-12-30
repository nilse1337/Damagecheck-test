// Every notice has a cross that closes it: the short message at the bottom, a scanned item, a new medal or border (closed = not told again), the filtered-out monster, Maple Leaf and Quester.
// Needs the readable page of the last build (/tmp/index.full.html); run: node src/test/noticeclose_test.js [screenshot folder]
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path");
const R = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2"};
(async () => {
  const b = await chromium.launch();
  for (const [n, opt] of [["pc", {viewport: {width: 1400, height: 850}}], ["phone", {viewport: {width: 390, height: 844}, hasTouch: true, isMobile: true}]]){
    const c = await b.newContext({...opt, deviceScaleFactor: 2}), errs = []; c.setDefaultTimeout(15000);
    await c.route("**/*", r => { const u = new URL(r.request().url()); let f = path.join(R, u.pathname); if (u.hostname !== "damagecheck.it") return r.abort(); if (f.endsWith("/")) f += "index.html";
      if (u.pathname === "/") return r.fulfill({contentType: "text/html", body: fs.readFileSync("/tmp/index.full.html", "utf8").replace('"use strict";', () => '"use strict"; window.__ev = s => eval(s);')});
      return fs.existsSync(f) ? r.fulfill({body: fs.readFileSync(f), contentType: mime[f.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status: 404, body: ""}); });
    const p = await c.newPage(), ev = f => p.evaluate(s => __ev(s), `(${f})()`), shot = async k => { await p.waitForTimeout(500); if (OUT) await p.screenshot({path: `${OUT}/${n}-${k}.png`}); }; p.on("pageerror", e => errs.push(e.message));
    const closes = async (sel, x, k) => { await p.locator(sel).first().waitFor(); await shot(k); const box = await p.locator(sel).first().boundingBox(), xb = await p.locator(`${sel} ${x}`).first().boundingBox(); assert(xb.x >= box.x && xb.x + xb.width <= box.x + box.width + 1, `${n} ${k}: the cross stands in the notice`); await p.locator(`${sel} ${x}`).first().click(); await p.locator(sel).first().waitFor({state: "hidden", timeout: 1500}); };
    await p.addInitScript(() => { try { localStorage.setItem("msacc-welcomed", "1"); } catch (e) {} });
    await p.goto("https://damagecheck.it/"); await p.waitForTimeout(1500); await p.evaluate(() => { document.getElementById("welcome").classList.remove("on"); });
    await ev(() => toast("✓ <b>Scroll saved</b> to your gear")); await closes("#toast", ".updx", "toast");
    await ev(() => { medalQ.push("day"); }); await closes(".medpop", ".annx", "medal"); assert(!await ev(() => $("medalModal").classList.contains("open")), "closing doesn't open the medals");
    await ev(() => { MED.got = {...MED.got, level: [1, 1, 1, 1], use: [1, 1, 1, 1]}; MED.picked = 0; medalQ.length = 0; }); await closes(".medpop.gift", ".annx", "border"); await p.waitForTimeout(2500); assert.equal(await p.locator(".medpop").count(), 0, "told once");
    await ev(() => { S.gear.cape = {name: "Old Raggedy Cape", st: {}}; $("impModal").classList.add("open"); scanToast({ok: 1, slot: "cape"}); }); await closes(".scantoast", ".updx", "scan"); assert(await ev(() => $("impModal").classList.contains("open")), "the scan window stays"); await ev(() => $("impModal").classList.remove("open"));
    await ev(() => hiddenNotice("m1", "Snail")); await closes("#setNotice", ".updx", "hidden");
    await p.goto("https://damagecheck.it/maple-leaf/"); await p.waitForTimeout(800); await p.evaluate(() => toast("You follow the daily news")); await closes("#toast", "button", "leaf");
    await p.goto("https://damagecheck.it/quester-proef/"); await p.waitForTimeout(800); await p.evaluate(() => { document.querySelectorAll("dialog[open]").forEach(d => d.close()); document.getElementById("selVisible").click(); document.getElementById("doneSel").click(); }); await closes("#doneToast", "#doneToastClose", "quester");
    assert.deepEqual(errs, []); await c.close();
  }
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
