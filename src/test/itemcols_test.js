// node src/test/itemcols_test.js [folder of the built site] : the columns of the Items list: dragging the lines, the + with properties, sorting and filtering on them, phones without Dropped by
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), DIR = process.argv[2] || path.join(__dirname, "../..");
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1400, 900, 0], [850, 900, 0], [390, 844, 1], [360, 740, 1]].map(async ([width, height, phone]) => {
    const c = await b.newContext({viewport:{width, height}, isMobile:!!phone, hasTouch:!!phone}), p = await c.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.route("**/*", r => { const u = new URL(r.request().url()), f = path.join(DIR, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname)); return u.host === "damagecheck.it" && fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path:f}) : r.fulfill({status:404}); });
    const open = async (h = "#drops") => { await p.goto("about:blank"); await p.goto("https://damagecheck.it/" + h); await p.waitForFunction(() => document.querySelector("#tbody [data-item]"), null, {timeout:15000}); await p.evaluate(() => { bootShow(); document.getElementById("mobTable").scrollIntoView({block:"start"}); scrollBy(0, -150); }); await p.waitForTimeout(500); };
    const st = () => p.evaluate(() => ({cols:[...document.querySelectorAll("#thead th")].map(t => t.dataset.col), w:[...document.querySelectorAll("#thead th")].map(t => t.offsetWidth), sort:document.querySelector("#thead .sorted")?.dataset.col, n:parseInt(document.getElementById("countNote").textContent), first:document.querySelector("#tbody tr").innerText.replace(/\s+/g, " "), over:[...document.querySelectorAll("#tbody tr")].filter(r => r.scrollWidth > r.clientWidth + 1).length + Math.max(0, document.documentElement.scrollWidth - innerWidth)}));
    const shot = n => process.env.SHOTS && p.screenshot({path:`${process.env.SHOTS}/${n}-${width}.png`}), pick = k => p.evaluate(k => { if (!document.getElementById("dlPop")) document.getElementById("dlPlus").click(); document.querySelector(`#dlPop [data-dcol="${k}"]`).click(); }, k);
    await open(); let s = await st(), s0 = s; assert.deepEqual(s.cols, phone ? ["name", "lv", "price"] : width < 1000 ? ["name", "lv", "mobs", "price"] : ["name", "lv", "stats", "mobs", "price"]); assert.equal(s.over, 0); await shot("cols");
    // the line left of the last column, 30 px to the left: that column wider, the one before it narrower, nothing sorted
    const h = p.locator("#thead .thdrag").last(), box = await h.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2, n = s.w.length - 1; 
    const drag = async dx => { const b = await p.locator("#thead .thdrag").last().boundingBox(), x = b.x + b.width / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y); await p.mouse.move(x + dx, y); await p.mouse.up(); await p.waitForTimeout(60); };
    await drag(phone ? -3 : -30); s = await st(); assert(s.w[n] > s0.w[n] && s.w[n - 1] < s0.w[n - 1], s0.w + " > " + s.w); assert.equal(s.sort, "lv"); assert.equal(s.over, 0);
    await drag(-900); s = await st(); assert(s.w[n - 1] >= 38 && s.over === 0, "never narrower than its least " + s.w); await shot("narrow");
    const kept = s.w; await open(); s = await st(); assert(s.w.every((w, i) => Math.abs(w - kept[i]) < 3), "kept after a reload " + kept + " " + s.w);
    await p.locator("#thead .thdrag").last().dblclick(); s = await st(); assert(s.w.every((w, i) => Math.abs(w - s0.w[i]) < 3), "double-click: back " + s.w);
    // add STR: highest first after a click, the funnel leaves only items with it
    await p.click("#dlPlus"); await shot("menu"); { const r = await p.locator("#dlPop").boundingBox(); assert(r.x >= 0 && r.x + r.width <= width && r.y >= 0 && r.y + r.height <= height, JSON.stringify(r)); }
    await pick("str"); s = await st(); assert.equal(s.cols.at(-1), "str", s.cols + ""); assert.equal(s.over, 0); await p.keyboard.press("Escape"); assert(!await p.locator("#dlPop").count());
    await p.click('th[data-col="str"] .thl'); s = await st(); assert.equal(s.sort, "str"); assert.match(s.first, /\+\d+$/);
    await p.click('[data-dhas="str"]'); s = await st(); assert(s.n > 100 && s.n < 500, s.n); await shot("str"); const url = p.url(); assert.match(url, /sort=str/); assert.match(url, /f\.h_str=true/);
    await pick("str"); s = await st(); assert(!s.cols.includes("str") && s.n > 1000 && s.sort !== "str"); await p.keyboard.press("Escape");
    // a link shows the same, also where that column wasn't picked
    await open(url.slice(url.indexOf("#"))); s = await st(); assert(s.cols.includes("str") && s.n < 500 && s.sort === "str");
    // as many as fit: the rest can't be picked
    await open("#drops"); for (const k of ["dex", "wdef", "job", "spd", "slots", "rate", "luk", "int", "acc", "hp", "mp", "watk", "matk"]) await p.evaluate(k => { if (!document.getElementById("dlPop")) document.getElementById("dlPlus").click(); const b = document.querySelector(`#dlPop [data-dcol="${k}"]`); if (!b.disabled) b.click(); }, k);
    s = await st(); assert.equal(s.over, 0, s.cols + ""); assert(await p.locator("#dlPop button:disabled").count() > 0); await shot("full");
    await p.click("[data-dcolreset]"); s = await st(); assert.deepEqual(s.cols, s0.cols);
    // what an item doesn't have stays out: attack speed is for weapons only, an unknown amount is never shown as ✓; equips without a level count as level 1
    const all = h => open(h).then(() => p.evaluate(() => { return {n:parseInt(document.getElementById("countNote").textContent), rows:[...document.querySelectorAll("#tbody tr[data-item]")].map(r => [r.querySelector(".dlkind").textContent, r.lastElementChild.innerText.trim()])}; }));
    let r = await all("#drops?sort=spd&f.h_spd=true"); assert(r.n > 150 && r.n < 200, "attack speed: " + r.n); assert(r.rows.every(q => !/^(Hat|Top|Overall|Bottom|Gloves|Shoes|Cape|Shield|Earring)$/.test(q[0]) && q[1] !== "—"), JSON.stringify(r.rows.slice(0, 5)));
    r = await all("#drops?sort=wdef&f.h_wdef=true&f.rate=Greater"); assert(r.n >= 5 && r.rows.every(q => /^\+\d+$/.test(q[1])), JSON.stringify(r));
    r = await all("#drops?q=sword&f.lo=1&f.hi=9"); assert(r.n >= 1, "level 1-9 has the Sword"); r = await all("#drops?f.rate=Chaos"); assert(r.n > 20, "Chaos " + r.n);
    await open();
    if (phone){ await pick("mobs"); s = await st(); assert(s.cols.includes("mobs")); await pick("mobs"); }
    assert.deepEqual(errs, []); await c.close();
  }));
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
