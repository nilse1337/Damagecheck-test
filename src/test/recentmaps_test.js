// node src/test/recentmaps_test.js [folder of the built site] [screenshot folder] : Recent maps folds from its title and from the arrow at the bottom, and stays that way
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), DIR = process.argv[2] || path.join(__dirname, "../.."), OUT = process.argv[3];
(async () => {
  const b = await chromium.launch();
  for (const [width, height, phone] of [[1400, 900, 0], [390, 844, 1]]){
    const c = await b.newContext({viewport:{width, height}, deviceScaleFactor:2, isMobile:!!phone, hasTouch:!!phone}), p = await c.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.route("**/*", r => { const u = new URL(r.request().url()), f = [DIR, path.join(__dirname, "../..")].map(d => path.join(d, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname))).find(f => fs.existsSync(f) && fs.statSync(f).isFile()); return u.host === "damagecheck.it" && f ? r.fulfill({path:f}) : r.abort(); });
    const open = async (el = ".rcm") => { await p.goto("about:blank"); await p.goto("https://damagecheck.it/#maps"); await p.waitForSelector("#tbody " + el, {state:"attached"}); await p.waitForTimeout(1200); };
    await p.goto("https://damagecheck.it/"); await p.click("#welcomeTry"); await open("tr[data-map]");
    const ids = await p.evaluate(() => { const L = [...document.querySelectorAll("#tbody>tr[data-map]")].slice(0, 3).map(r => r.dataset.map); localStorage.setItem("dc_maps_v1", JSON.stringify({opened:L.map(id => [id, Date.now() - 3e5])})); return L; });
    const st = () => p.evaluate(ids => ({shut:document.querySelector(".rch").getAttribute("aria-expanded") === "false", box:document.querySelectorAll(".rcm [data-map]").length, list:ids.filter(id => document.querySelector(`#tbody>tr[data-map="${id}"]`)).length, focus:document.activeElement.matches(".rch"), win:document.body.classList.contains("mdrawer")}), ids);
    const isOpen = {shut:false, box:3, list:0, win:false}, isShut = {shut:true, box:0, list:3, win:false}, is = async (want, focus = true) => assert.deepEqual(await st(), {...want, focus});
    const shot = async n => { if (OUT){ await p.evaluate(() => document.querySelector(".rcm").scrollIntoView({block:"center"})); await p.waitForTimeout(300); await p.screenshot({path:`${OUT}/${n}-${width}.png`}); } };
    await open(); await is(isOpen, false); await shot("open");
    await p.click(".rch"); await is(isShut); await shot("dicht"); await open(); await is(isShut, false);
    await p.click(".rch"); await is(isOpen);
    await p.evaluate(() => { document.documentElement.classList.remove("lite"); const L = window.__hs = [], f = () => { L.push(document.querySelector(".rcm").offsetHeight); L.length < 60 && requestAnimationFrame(f); }; f(); });
    await p.click(".rcm .ttclose"); await p.waitForTimeout(900); await is(isShut);
    const hs = await p.evaluate(() => window.__hs), end = hs[hs.length - 1]; assert(hs.some(h => h < hs[0] && h > end), "folds up in steps: " + hs);
    assert.deepEqual(errs, []); await c.close();
  }
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
