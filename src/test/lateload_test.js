// node src/test/lateload_test.js [folder of the built site] : the monster animations only load for an opened monster, they replace the still pictures without an empty frame, and the scanner's item pictures only load for a scan
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), DIR = process.argv[2] || path.join(__dirname, "../..");
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1400, 900, 0], [390, 844, 1]].map(async ([width, height, phone]) => {
    const c = await b.newContext({viewport:{width, height}, isMobile:!!phone, hasTouch:!!phone}), p = await c.newPage(), errs = [], asked = []; p.on("pageerror", e => errs.push(e.message));
    let go; const sheet = new Promise(r => go = r);
    await p.route("**/*", async r => { const u = new URL(r.request().url()), f = path.join(DIR, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname)); asked.push(u.pathname);
      if (u.host === "maplestory.io") return r.fulfill({path:path.join(DIR, "maps/mark/Perion.png")});
      if (/prices\.json$|mscw_icons\.json$/.test(u.pathname)) return r.fulfill({json:{}});
      if (/sprites\.webp$/.test(u.pathname)) await sheet;
      return u.host === "damagecheck.it" && fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({path:f}) : r.abort(); });
    p.goto("https://damagecheck.it/?lite=0").catch(() => {});
    await p.waitForFunction(() => document.body && document.querySelector("#welcomeTry") && !/\bboot/.test(document.documentElement.className), null, {timeout:15000});
    const shown = await p.evaluate(() => performance.now()); assert(shown < 3900, "shown before the 4 s limit: " + shown);
    await p.evaluate(() => document.getElementById("welcomeTry").click()); await p.waitForTimeout(1200); assert(!asked.some(u => /mobs\/sprites/.test(u)), "no animations before a monster is opened or pointed at");
    await p.evaluate(() => { document.querySelector('#tbody tr[data-id] .mname').click(); });   // a window with an animated monster as well
    await p.waitForFunction(() => [...document.querySelectorAll(".mobpic[data-mob]")].some(e => !e.closest("#tbody,#topTrain") && e.offsetWidth && e.querySelector("img").complete)); await p.waitForTimeout(800);
    await p.evaluate(() => { window.__gap = 0; window.__n = 0; const f = () => { for (const el of document.querySelectorAll(".mobpic[data-mob]")){ if (!el.offsetWidth || el.closest("#tbody,#topTrain,.mppic")) continue;
        const i = el.querySelector("img"), s = el.querySelector(".mobspr"), img = i && getComputedStyle(i).visibility === "visible" && i.complete && i.naturalWidth, o = s && s.offsetWidth ? +getComputedStyle(s).opacity : 0;
        __n++; if (!img && o < .99) __gap++; } requestAnimationFrame(f); }; f(); });
    go(); await p.waitForFunction(() => { const s = document.querySelector(".sprin > .mobspr"); return s && getComputedStyle(s).animationName === "mobRespawn"; }, null, {timeout:15000});   // fades in
    await p.waitForFunction(() => document.querySelector(".mobpic.spr:not(.sprin)"), null, {timeout:15000}); await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({gap:__gap, n:__n})); console.log(width, "shown", Math.round(shown), r); assert(r.n > 0); assert.equal(r.gap, 0, "no empty frame");
    assert(!asked.includes("/mscw_icons.json"), "not before a scan"); await p.evaluate(() => { document.querySelectorAll(".modal.open").forEach(m => m.classList.remove("open")); document.getElementById("btnNewScan").click(); }); await p.waitForTimeout(500);
    assert(asked.includes("/mscw_icons.json"), "loads for a scan"); assert.deepEqual(errs, []); await c.close();
  }));
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
