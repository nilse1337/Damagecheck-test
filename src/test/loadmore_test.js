// node src/test/loadmore_test.js [folder of the built site] : the lists come in small steps while you scroll, they stop at 40 until Load more, the search looks through everything, and the map data only loads for a map
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), DIR = process.argv[2] || path.join(__dirname, "../..");
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1400, 900, 0], [390, 844, 1]].map(async ([width, height, phone]) => {
    const c = await b.newContext({viewport:{width, height}, isMobile:!!phone, hasTouch:!!phone}), p = await c.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.route("**/*", r => { const u = new URL(r.request().url()), f = path.join(DIR, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
      return u.host === "damagecheck.it" && fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path:f}) : r.abort(); });
    const n = () => p.evaluate(() => document.querySelectorAll("#tbody > tr:is([data-item],[data-map],[data-id])").length), btn = () => p.locator("#listMore").count();
    const total = () => p.evaluate(() => +document.getElementById("countNote").textContent.match(/^(\d+) of/)[1]);
    const ROW = {drops:"[data-item]", maps:"[data-map]", mobs:"[data-id]"}, asked = []; p.on("request", r => asked.push(new URL(r.url()).pathname));
    const tab = async t => { const c = await p.evaluate(t => { document.querySelector(`[data-listtab="${t}"]`).click(); return !!document.querySelector("#tbody > .listload .spin"); }, t); assert(c, "a circle at once"); await p.waitForSelector("#tbody > tr" + ROW[t], {state:"attached"}); }, type = t => p.evaluate(t => { const i = document.getElementById("inSearch"); i.value = t; i.dispatchEvent(new Event("input", {bubbles:true})); }, t);
    const full = async () => { while (await p.evaluate(() => { const l = document.querySelector("#tbody > .listload"); if (l) l.scrollIntoView(); return !!l; })) await p.waitForTimeout(60); };
    await p.goto("https://damagecheck.it/"); await p.waitForSelector("#tbody [data-id]", {state:"attached"}); await p.evaluate(() => { bootShow(); document.querySelectorAll(".modal.on, .modal.open").forEach(m => m.remove()); });
    for (const t of ["drops", "maps", "mobs"]){
      if (t === "maps") assert(!asked.includes("/mapdata.json"), "not before a map is needed");
      await p.evaluate(() => scrollTo(0, 0)); await tab(t); await full(); assert.equal(await n(), 40, t); assert.equal(await btn(), 1);
      const mid = await p.evaluate(() => { const a = document.getElementById("listMore").getBoundingClientRect(), l = document.getElementById("tbody").getBoundingClientRect(); return Math.abs(a.left + a.right - l.left - l.right) / 2; }); assert(mid < 3, "in the middle: " + mid);
      if (process.env.SHOTS){ await p.evaluate(() => { document.documentElement.classList.remove("lock"); document.getElementById("listMore").scrollIntoView({block:"center"}); }); await p.waitForTimeout(500); await p.screenshot({path:`${process.env.SHOTS}/more-${t}-${width}.png`}); }
      const last = await p.evaluate(() => { const L = document.querySelectorAll("#tbody > tr:is([data-item],[data-map],[data-id])"); return L[39].dataset.item || L[39].dataset.map || L[39].dataset.id; });
      const all = await total(); await p.evaluate(() => { document.querySelector("#tbody > tr").__same = 1; document.getElementById("listMore").click(); }); await full(); assert.equal(await n(), Math.min(80, all), "40 more"); assert(await p.evaluate(() => document.querySelector("#tbody > tr").__same), "the rows already there stay");
      while (await btn()){ await p.evaluate(() => document.getElementById("listMore").click()); await full(); } assert.equal(await n(), all, t + " all");
      if (process.env.SHOTS){ await p.evaluate(() => { document.querySelectorAll(".modal").forEach(m => m.style.display = "none"); document.querySelector("[data-listclose]").scrollIntoView({block:"center"}); }); await p.waitForTimeout(400); await p.screenshot({path:`${process.env.SHOTS}/close-${t}-${width}.png`}); }
      await p.evaluate(() => document.querySelector("[data-listclose]").click()); await p.waitForTimeout(1200); assert.equal(await n(), 40, "Close: the first 40 again"); assert.equal(await btn(), 1); assert(await p.evaluate(() => { const r = document.querySelector(".listsw .on").getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }), "the title is in view");
      assert.equal(await p.evaluate(() => { const L = document.querySelectorAll("#tbody > tr:is([data-item],[data-map],[data-id])"); return L[39].dataset.item || L[39].dataset.map || L[39].dataset.id; }), last);
      const end = await p.evaluate(() => { const L = document.querySelectorAll("#tbody > tr:is([data-item],[data-map],[data-id])"); return L[L.length - 1].querySelector(".mname").textContent; });
      await type(end); assert(await n() >= 1 && await p.evaluate(e => [...document.querySelectorAll("#tbody .mname")].some(m => m.textContent === e), end), "search finds the last one: " + end);
      await type(""); assert(await n() <= 40, "a new search starts at the top"); await full(); assert.equal(await btn(), 1);
    }
    // a map window: a circle until the map data is there, then the spots and the neighbours; the same for a monster
    await tab("maps"); assert(asked.includes("/mapdata.json"));
    for (const [row, win, done] of [["tr[data-map]", "#mapDrawer", ".smap i"], ["tr[data-id]", "#mobDrawer", "#killPanel h3"]]){
      if (win === "#mobDrawer") await tab("mobs");
      assert(await p.evaluate(([row, win]) => { document.querySelector("#tbody > " + row).click(); return document.querySelector(win).matches(".on.busy"); }, [row, win]), win + " opens at once");
      await p.waitForSelector(`${win}.on:not(.busy) ${done}`, {state:"attached", timeout:5000}); await p.keyboard.press("Escape"); }
    assert.deepEqual(errs, []); await c.close();
  }));
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
