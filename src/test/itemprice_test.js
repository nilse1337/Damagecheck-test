// node src/test/itemprice_test.js [folder of the built site] : the prices in the item window (Cozy Markets, NPC) and the price filter of the Items list
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), DIR = process.argv[2] || path.join(__dirname, "../..");
{ const mz = new Function(fs.readFileSync(path.join(__dirname, "../droplist.js"), "utf8").match(/const mzNum = .*/)[0] + "; return mzNum")();
  for (const [t, v] of [["50000", 50000], ["50.000", 50000], ["1,000,000", 1e6], ["50k", 50000], ["1.5m", 1.5e6], ["1,5 M", 1.5e6], ["", ""], ["abc", ""], ["0", ""]]) assert.strictEqual(mz(t), v, t); }
const row = (v, sold, basis) => [v, sold, 9, 123, basis], PRICES = {updated_at:new Date().toISOString(), w:{windia:{redpotion:row(45, 900, "s"), apple:row(90000, 0, "l"), bamboosword:row(13111, 70, "s"), orangemushroomcap:row(1200, 50, "s"), omoktable:row(5, 5, "s")}, zenith:{redpotion:row(60, 3, "s")}}};
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1400, 900, 0], [390, 844, 1]].map(async ([width, height, phone]) => {
    const c = await b.newContext({viewport:{width, height}, isMobile:!!phone, hasTouch:!!phone, deviceScaleFactor:2}), p = await c.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.route("**/*", r => { const u = new URL(r.request().url()), f = path.join(DIR, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname)); if (u.pathname === "/prices.json" && !process.env.REAL) return r.fulfill({json:PRICES}); return u.host === "damagecheck.it" && fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path:f}) : r.fulfill({status:404}); });
    const open = async h => { await p.goto("about:blank"); await p.goto("https://damagecheck.it/" + h); await p.waitForFunction(() => document.querySelector("#tbody [data-item]"), null, {timeout:15000}); await p.waitForTimeout(700); };
    const shot = n => process.env.SHOTS && p.screenshot({path:`${process.env.SHOTS}/${n}-${width}.png`});
    const win = async name => { await open("#drops?q=" + encodeURIComponent(name)); await p.evaluate(n => [...document.querySelectorAll("#tbody [data-item]")].find(r => r.querySelector(".mname").textContent === n).click(), name); await p.waitForSelector(".iprice"); await p.waitForTimeout(500); await shot(name.replace(/ /g, "-")); return p.evaluate(() => { const e = document.querySelector(".iprice"); return {t:e.innerText.replace(/\s+/g, " "), href:e.querySelector("a")?.href, over:e.scrollWidth - e.clientWidth}; }); };
    if (process.env.REAL){ for (const n of ["Red Potion", "Elixir", "Bamboo Sword", "Orange Mushroom Cap", "Omok Table"]) console.log(n, (await win(n)).t); }
    else {
      let w = await win("Red Potion"); assert.match(w.t, /~45 mesos Windia, 900 sold.*Buy from an NPC 50 mesos.*Sell to an NPC 5 mesos/); assert.equal(w.href, "https://cozy.markets/items/123"); assert(w.over <= 0);
      w = await win("Apple"); assert.match(w.t, /Cozy Markets — no price on Windia yet.*NPC 20 mesos.*NPC 2 mesos/);   // only an asking price
      w = await win("Bamboo Sword"); assert.match(w.t, /~13,111 mesos.*Sell to an NPC 11,500 mesos/); assert(!/Buy from/.test(w.t));
      w = await win("Omok Table"); assert.match(w.t, /— can't be traded/);
    }
    // the filter: the funnel on the title opens it, from / to, also in the address
    await open("#drops"); await p.evaluate(() => { bootShow(); document.getElementById("mobTable").scrollIntoView({block:"start"}); scrollBy(0, -200); }); const n = () => p.evaluate(() => parseInt(document.getElementById("countNote").textContent)), all = await n();
    if (phone){ await p.click("#btnFilters"); await p.focus("#fPrice"); } else await p.click("[data-dprice]"); await p.keyboard.type("1k"); await p.fill('[data-mf="priceHi"]', "5k"); await p.waitForTimeout(300); await shot("filter"); const few = await n();
    assert(few > 0 && few < all, few + " of " + all); if (!process.env.REAL) assert.equal(few, 1);
    assert.equal(await p.locator("#fCount").textContent(), "1"); const url = p.url(); assert.match(url, /f\.price=1000&f\.priceHi=5000/);
    await p.keyboard.press("Escape"); await p.evaluate(() => document.getElementById("countNote").click()); await p.waitForTimeout(200); await shot("list"); assert.equal(await p.locator("[data-dprice].on").count(), phone ? 0 : 1);
    await open(url.slice(url.indexOf("#"))); assert.equal(await n(), few); assert(await p.evaluate(() => [...document.querySelectorAll("#tbody tr")].every(r => r.scrollWidth <= r.clientWidth + 1) && document.documentElement.scrollWidth <= innerWidth));
    await p.click("#btnResetFilters"); await p.waitForTimeout(300); assert.equal(await n(), all);
    assert.deepEqual(errs, []); await c.close();
  }));
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
