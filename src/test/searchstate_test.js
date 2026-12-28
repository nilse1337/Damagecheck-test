// node src/test/searchstate_test.js [folder of the built site] : the search field and the list while items load, when nothing is found and when filters hide it
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), DIR = process.argv[2] || path.join(__dirname, "../..");
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1400, 900, 0], [850, 900, 0], [390, 844, 1]].map(async ([width, height, phone]) => {
    const c = await b.newContext({viewport:{width, height}, isMobile:!!phone, hasTouch:!!phone}), p = await c.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    let go, fail = false; const wait = new Promise(r => go = r);
    await p.route("**/*", async r => { const u = new URL(r.request().url()), f = path.join(DIR, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname)), drops = /drops\.json$/.test(u.pathname);
      if (drops && fail) return r.abort(); if (drops) await wait;
      if (/prices\.json$/.test(u.pathname)) return;   // never answers: the items must not wait for it
      return u.host === "damagecheck.it" && fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path:f}) : r.abort(); });
    const st = () => p.evaluate(() => ({busy:document.querySelector(".msearch").classList.contains("busy"), none:document.getElementById("sNone").textContent, list:document.getElementById("tbody").textContent.trim(), rows:document.querySelectorAll("#tbody [data-item],#tbody [data-map],#tbody [data-id]").length}));
    const open = async h => { await p.goto("about:blank"); await p.goto("https://damagecheck.it/" + h); await p.waitForSelector("#inSearch", {state:"attached"}); }, type = t => p.evaluate(t => { const i = document.getElementById("inSearch"); i.value = t; i.dispatchEvent(new Event("input", {bubbles:true})); }, t);
    const shot = n => process.env.SHOTS && p.evaluate(() => { document.getElementById("inSearch").scrollIntoView({block:"center"}); }).then(() => p.screenshot({path:`${process.env.SHOTS}/${n}-${width}.png`}));
    await open("#drops?q=razor"); await p.waitForTimeout(1500); let s = await st(); assert(s.busy && !s.none && /Loading items/.test(s.list), JSON.stringify(s)); await shot("loading");
    go(); await p.evaluate(() => bootShow()); await p.waitForFunction(() => document.querySelector("#tbody [data-item]"), null, {timeout:3000}); s = await st(); assert(!s.busy && !s.none && s.rows === 1);
    await type("Zakum <Helmet> xyz"); s = await st(); assert(!s.busy && s.none === "Not found" && s.list === "No item found for “Zakum <Helmet> xyz”.", JSON.stringify(s)); await shot("none");
    await type("int cape"); s = await st(); assert(s.rows >= 3 && await p.evaluate(() => [...document.querySelectorAll("#tbody .mname")].every(n => /^Cape INT Scroll/.test(n.textContent))), "int cape");
    await type("60% gloves attack"); s = await st(); assert(!s.none && s.rows === 2);
    await p.evaluate(() => document.querySelector('#qChips [data-dcat="0"]').click()); s = await st(); assert(s.none === "Filtered out" && /filters hide/.test(s.list), JSON.stringify(s));
    await p.evaluate(() => document.querySelector('#qChips [data-dcat="0"]').click());
    const stat = async t => { await type(t); return p.evaluate(() => { const d = document.querySelector("#tbody .dlst"), b = d.getBoundingClientRect(); return [...d.children].filter(c => c.getBoundingClientRect().bottom <= b.bottom + 1).map(c => c.textContent); }); };
    assert.equal((await stat("black headband"))[0], "+6 W.Def"); assert.equal((await stat("cat's eye"))[0], "+30 M.Def"); assert.match((await stat("60% overall dex"))[0], / DEX$/);
    assert(!await p.evaluate(() => document.querySelector('[data-dsort="stats"]'))); assert.equal(await p.evaluate(() => !!document.querySelector("th.c-stats")), width >= 1000);
    await type(""); await shot("stats"); { const over = await p.evaluate(() => { const o = [...document.querySelectorAll("#tbody tr")].filter(r => r.scrollWidth > r.clientWidth + 1).length; return [o, document.documentElement.scrollWidth - innerWidth]; }); assert.equal(over[0], 0); assert(over[1] <= 0, over); }
    for (const [tab, what, hit] of [["maps", "map", "henesys"], ["mobs", "monster", "snail"]]){ await p.evaluate(t => document.querySelector(`[data-listtab="${t}"]`).click(), tab); await type("qqqq"); s = await st(); assert(s.none === "Not found" && s.list === `No ${what} found for “qqqq”.`, JSON.stringify(s)); await type(hit); s = await st(); assert(!s.none && s.rows > 0, tab); }
    fail = true; await open("#drops"); await p.waitForTimeout(2500); s = await st(); assert(!s.busy && !s.none && /could not be loaded/.test(s.list), JSON.stringify(s));
    assert.deepEqual(errs, []); await c.close();
  }));
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
