// node src/test/hollow_test.js [address of the built site, default http://localhost:8123/] : the Forgotten Hollow map opens and closes the main site's monster window, PC and phone
const assert = require("assert"), {chromium, devices} = require("playwright"), R = process.argv[2] || "http://localhost:8123/", U = R + "map/forgotten-hollow-map/";
(async () => {
  const b = await chromium.launch();
  await Promise.all([{viewport:{width:1440, height:900}}, (({defaultBrowserType, ...d}) => d)(devices["iPhone 13"])].map(async o => {
    const p = await (await b.newContext(o)).newPage(), errs = [], at = () => p.url().split("#")[1], f = p.frameLocator(".win iframe"); p.on("pageerror", e => errs.push(e.message)); p.setDefaultTimeout(15000);
    // someone with a character: only then the site has tiles with moving monsters
    await p.goto(R); await p.waitForFunction(() => localStorage["msacc-fire-ice-v4"]);
    const S = await p.evaluate(() => JSON.stringify(Object.assign(JSON.parse(localStorage["msacc-fire-ice-v4"]), {charImported:true, charTemplate:false, charName:"Liam", tour:"done", tiles:["dmg", "train", "weak"], tileOff:[], tileMoved:1})));
    await p.addInitScript(S => { if (top === self && !sessionStorage.S){ sessionStorage.S = 1; localStorage["msacc-fire-ice-v4"] = S; localStorage["msacc-lite"] = "0"; } }, S);
    await p.goto(U + "#the-abandoned-house"); await p.locator(".card.on .row[data-mob='800035']").click(); await p.waitForSelector(".win.ready");
    assert.match(await f.locator("#mobWins").innerText(), /Darkwood/); assert.equal(at(), "the-abandoned-house/mob-800035");
    assert.equal(await f.locator("header").isVisible(), false); assert.equal(await f.locator("#summary").isVisible(), false);   // nothing of the site but the window
    await f.locator("#mobWins .mobpic.spr").first().waitFor(); const seen = () => f.locator(".mobpic, .mobspr").evaluateAll(e => e.filter(x => !x.closest("#mobWins") && getComputedStyle(x).visibility === "visible").length);
    if (!o.isMobile) await f.locator("#summary .mobpic.spr").first().waitFor({state:"attached"}); assert.equal(await seen(), 0);   // the site's other monsters stay hidden behind the window
    await f.locator(".mdclose:visible").first().click(); await p.waitForSelector(".win", {state:"hidden"}); assert.equal(at(), "the-abandoned-house");
    await p.locator(".card.on .back").click(); await p.locator(".mobs .row[data-mob='57']").click(); await p.waitForSelector(".win.ready"); await f.locator("#mobWins", {hasText:"Aqumander"}).waitFor();
    await p.keyboard.press("Escape"); await p.waitForSelector(".win", {state:"hidden"}); assert.equal(at(), "find-57"); assert.equal(await p.locator(".n.hit").count(), 6);
    assert.deepEqual(errs, []);
  }));
  await b.close(); console.log("ok");
})();
