// Dragging the Style tab up and down by its name, with the mouse and with a finger, against the built index.html in the repo root.
// Needs playwright; run: node src/test/styledrag_test.js [screenshot folder]
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path");
const R = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2"};
(async () => {
  const b = await chromium.launch();
  await Promise.all([["pc", {viewport: {width: 1440, height: 900}}], ["spots", {viewport: {width: 1920, height: 950}}], ["laptop", {viewport: {width: 1100, height: 700}}], ["phone", {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}]].map(async ([n, o]) => {
    const c = await b.newContext(o), p = await c.newPage(); p.on("pageerror", e => { console.log("ERR", n, e.message); process.exitCode = 1; });
    await c.route("**/*", r => { const u = new URL(r.request().url()); if (u.hostname !== "damagecheck.it") return r.abort(); const f = path.join(R, u.pathname === "/" ? "index.html" : u.pathname); return fs.existsSync(f) ? r.fulfill({body: fs.readFileSync(f), contentType: mime[f.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status: 404}); });
    await c.addInitScript(() => { for (const k of ["msacc-xmas26", "msacc-ny26", "msacc-toured", "msacc-welcomed"]) localStorage.setItem(k, "1"); });
    const load = async f => { await f(); await p.waitForTimeout(1800); await p.evaluate(() => { const w = document.getElementById("welcome"); if (w) w.classList.remove("on"); document.documentElement.classList.remove("touring", "modalopen"); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }); };   // the tab gets its spot in the frame it appears in
    const box = () => p.evaluate(() => { const e = document.querySelector(".dbgstyle"), r = e.getBoundingClientRect(), s = e.querySelector("span").getBoundingClientRect(); return {top: r.top, bottom: r.bottom, h: r.height, x: s.x + s.width / 2, y: s.y + s.height / 2, open: e.querySelector("button").getBoundingClientRect().height > 0, saved: localStorage.getItem("msacc-styley"), style: localStorage.getItem("msacc-style")}; });
    const cdp = o.hasTouch && await c.newCDPSession(p), H = o.viewport.height, near = (a, w, t) => assert(Math.abs(a - w) < 3, `${n} ${t}: ${a}, wanted ${w}`);
    const drag = async (x, y, to) => { const at = y => [{x, y}], t = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", {type, touchPoints});
      if (cdp) await t("touchStart", at(y)); else { await p.mouse.move(x, y); await p.mouse.down(); }
      for (let i = 1; i <= 8; i++) if (cdp){ await t("touchMove", at(y + (to - y) * i / 8)); await p.waitForTimeout(60); } else await p.mouse.move(x + i * 5, y + (to - y) * i / 8);
      if (cdp){ await p.waitForTimeout(200); await t("touchMove", at(to)); }   // at a human pace: after a very fast swipe Chrome swallows the next tap, on any page
      if (cdp) await t("touchEnd", []); else await p.mouse.up(); await p.waitForTimeout(150); };
    const click = async s => { cdp ? await p.touchscreen.tap(s.x, s.y) : await p.mouse.click(s.x, s.y); await p.waitForTimeout(150); };
    await load(() => p.goto("https://damagecheck.it/"));
    let s = await box(), y0 = s.top; assert(!s.open && !s.saved, n); await click(s); assert((await box()).open, n + " a click still opens it");
    assert.equal((await box()).saved, null, n + " a click moves nothing"); await load(() => p.evaluate(() => localStorage.setItem("msacc-stylemin", "1")).then(() => p.reload())); s = await box(); near(s.top, y0, "same place");
    await drag(s.x, s.y, s.y - 200); s = await box(); near(s.top, y0 - 200, "up"); assert(!s.open, n + " a drag does not open it"); assert.equal(+s.saved, Math.round(s.top));
    if (OUT) await p.screenshot({path: `${OUT}/${n}-boven.png`});
    const up = s.top; await load(() => p.reload()); s = await box(); near(s.top, up, "kept after a reload");
    await drag(s.x, s.y, cdp ? H - 2 : H + 300); s = await box(); near(s.bottom, H - 8, "never below the screen"); const low = s.top;
    await click(s); s = await box(); assert(s.open && s.bottom <= H && s.top >= 0, n + " unfolds whole on the screen"); if (OUT) await p.screenshot({path: `${OUT}/${n}-onder.png`});
    if (cdp) await click(s); else await p.click(".dbgstyle .stmin"); await p.waitForTimeout(150); s = await box(); assert(!s.open); near(cdp ? s.bottom : s.top, cdp ? H - 8 : low, "folded again: back where it was");
    await drag(s.x, s.y, cdp ? 2 : -200); near((await box()).top, 8, "never above the screen"); await p.setViewportSize({width: o.viewport.width, height: 500}); await p.waitForTimeout(200); near((await box()).top, 8, "small window");
    assert.equal(await p.evaluate(() => scrollY), 0, n + " the page itself stays"); await c.close(); console.log(n, "ok"); }));
  await b.close(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
