// node src/test/loadmore_test.js [folder of the built site] : items and maps show 100 rows, Load more adds the rest, and the search looks through everything
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), DIR = process.argv[2] || path.join(__dirname, "../..");
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1400, 900, 0], [390, 844, 1]].map(async ([width, height, phone]) => {
    const c = await b.newContext({viewport:{width, height}, isMobile:!!phone, hasTouch:!!phone}), p = await c.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.route("**/*", r => { const u = new URL(r.request().url()), f = path.join(DIR, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
      return u.host === "damagecheck.it" && fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path:f}) : r.abort(); });
    const n = () => p.evaluate(() => document.querySelectorAll("#tbody > tr:is([data-item],[data-map],[data-id])").length), btn = () => p.locator("#listMore").count();
    const total = () => p.evaluate(() => +document.getElementById("countNote").textContent.match(/^(\d+) of/)[1]);
    const tab = t => p.evaluate(t => document.querySelector(`[data-listtab="${t}"]`).click(), t), type = t => p.evaluate(t => { const i = document.getElementById("inSearch"); i.value = t; i.dispatchEvent(new Event("input", {bubbles:true})); }, t);
    const full = async () => { await p.evaluate(() => scrollBy(0, 200)); await p.waitForFunction(() => !document.querySelector("#tbody > .listload")); };
    await p.goto("https://damagecheck.it/#drops"); await p.waitForSelector("#tbody [data-item]", {state:"attached"}); await p.evaluate(() => { bootShow(); document.querySelectorAll(".modal.on, .modal.open").forEach(m => m.remove()); });
    for (const t of ["drops", "maps"]){
      await tab(t); await full(); assert.equal(await n(), 100, t); assert.equal(await btn(), 1);
      const mid = await p.evaluate(() => { const a = document.getElementById("listMore").getBoundingClientRect(), l = document.getElementById("tbody").getBoundingClientRect(); return Math.abs(a.left + a.right - l.left - l.right) / 2; }); assert(mid < 3, "in the middle: " + mid);
      if (process.env.SHOTS){ await p.evaluate(() => { document.documentElement.classList.remove("lock"); document.getElementById("listMore").scrollIntoView({block:"center"}); }); await p.waitForTimeout(500); await p.screenshot({path:`${process.env.SHOTS}/more-${t}-${width}.png`}); }
      const last = await p.evaluate(() => { const L = document.querySelectorAll("#tbody > tr:is([data-item],[data-map])"); return L[99].dataset.item || L[99].dataset.map; });
      await p.evaluate(() => document.getElementById("listMore").click()); assert.equal(await n(), await total(), t + " all"); assert.equal(await btn(), 0);
      assert.equal(await p.evaluate(() => { const L = document.querySelectorAll("#tbody > tr:is([data-item],[data-map])"); return L[99].dataset.item || L[99].dataset.map; }), last);
      const end = await p.evaluate(() => { const L = document.querySelectorAll("#tbody > tr:is([data-item],[data-map])"); return L[L.length - 1].querySelector(".mname").textContent; });
      await p.evaluate(() => document.querySelector("#thead [data-dsort=lv]").click()); assert.equal(await n(), await total(), "sorting keeps them all");
      await type(end); assert(await n() >= 1 && await p.evaluate(e => [...document.querySelectorAll("#tbody .mname")].some(m => m.textContent === e), end), "search finds the last one: " + end);
      await type(""); assert.equal(await n(), 100, "a new search starts at 100"); assert.equal(await btn(), 1);
    }
    await tab("mobs"); assert.equal(await btn(), 0); assert(await n() > 50, "monsters stay as they were"); await tab("drops"); assert.equal(await n(), 100);
    assert.deepEqual(errs, []); await c.close();
  }));
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
