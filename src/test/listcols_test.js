// node src/test/listcols_test.js [folder of the built site] : the lines between the titles of Monsters and Maps (Items: itemcols_test.js): drag, limits, kept per list, double-click, sorting still works
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), DIR = process.argv[2] || path.join(__dirname, "../..");
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1400, 900, 0], [850, 900, 0], [390, 844, 1], [360, 740, 1]].map(async ([width, height, phone]) => {
    const c = await b.newContext({viewport:{width, height}, isMobile:!!phone, hasTouch:!!phone}), p = await c.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.route("**/*", r => { const u = new URL(r.request().url()), f = path.join(DIR, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname)); return u.host === "damagecheck.it" && fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path:f}) : r.fulfill({status:404}); });
    const st = () => p.evaluate(() => { const T = [...document.querySelectorAll("#thead th")], B = document.getElementById("mobTable"); return {w:T.map(t => t.offsetWidth), sort:document.querySelector("#thead .sorted")?.dataset.col, over:B.scrollWidth - B.clientWidth, lines:document.querySelectorAll("#thead .thdrag").length,
      off:Math.max(...[...document.querySelectorAll("#tbody tr:is([data-id],[data-map])")].slice(0, 6).flatMap(r => [...r.children].slice(1).map((d, i) => Math.abs(d.getBoundingClientRect().left - T[i + 1].getBoundingClientRect().left))))}; });
    const near = (a, b, m) => assert(a.every((w, i) => Math.abs(w - b[i]) < 3), `${width} ${m}: ${a} / ${b}`);
    const open = async (tab, sel) => { await p.goto("about:blank"); await p.goto("https://damagecheck.it/#" + tab); await p.waitForSelector(`#tbody ${sel}`, {timeout:15000}); await p.evaluate(() => { bootShow(); document.getElementById("mobTable").scrollIntoView({block:"start"}); scrollBy(0, -150); }); await p.waitForTimeout(500); };
    const drag = async dx => { const r = await p.locator("#thead .thdrag").first().boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y); await p.mouse.move(x + dx, y); await p.mouse.up(); await p.waitForTimeout(60); };
    const kept = {};
    for (const [tab, sel] of [["monsters", "tr[data-id]"], ["maps", "tr[data-map]"]]){
      await open(tab, sel); const s0 = await st(); assert.equal(s0.lines, s0.w.length - 1); assert.equal(s0.over, 0);
      await drag(-40); let s = await st(); assert(s.w[0] < s0.w[0] && s.w[1] > s0.w[1], s0.w + " > " + s.w); assert.equal(s.sort, s0.sort, "dragging doesn't sort"); assert.equal(s.over, 0); assert(s.off < 14, "rows under their titles " + s.off);
      if (process.env.SHOTS) await p.screenshot({path:`${process.env.SHOTS}/${tab}-${width}.png`});
      await drag(-900); s = await st(); assert(s.w[0] >= 125 && s.over === 0, "never narrower than its least " + s.w); if (process.env.SHOTS) await p.screenshot({path:`${process.env.SHOTS}/${tab}-min-${width}.png`});
      await p.locator("#thead .thdrag").first().dblclick(); near((await st()).w, s0.w, "double-click: back");
      await drag(-40); kept[tab] = (await st()).w;
      await p.locator('#thead th[data-col="name"] .thl').click(); assert.equal((await st()).sort, "name");
    }
    for (const [tab, sel] of [["monsters", "tr[data-id]"], ["maps", "tr[data-map]"]]){ await open(tab, sel); if (tab === "monsters") await p.locator('#thead th[data-col="level"] .thl').click(); near((await st()).w, kept[tab], tab + " kept after a reload"); }
    assert.deepEqual(errs, []); await c.close();
  }));
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
