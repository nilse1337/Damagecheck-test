// The Quester tile: sends you to Quester first, then shows your own quests from there. Run after a build: node src/test/quests_test.js [site folder] [screenshot folder] [host]
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path");
const R = path.join(__dirname, "../.."), B = process.argv[2] || R, OUT = process.argv[3], HOST = process.argv[4] || "test.local", Q = HOST === "damagecheck.it" ? "quester/" : "quester-proef/";
const ids = new Function(fs.readFileSync(__dirname + "/../quests.js", "utf8").match(/function questerIds[\s\S]*?\n}/)[0] + "; return s => questerIds(JSON.stringify(s))")();
for (const s of [null, {}, {selected:[], done:[], profile:null}, {level:30, profile:{log:[], syncedAt:0}}, "x", {selected:"x"}]) assert.equal(ids(s), null);
assert.deepEqual(ids({done:["1"]}), []); assert.deepEqual(ids({selected:["1", "2", "3"], done:["2"], profile:{log:["3", "9"]}}), ["3", "1"]);   // the log first; what is done or taken off the route is gone
const mime = {html:"text/html", js:"text/javascript", json:"application/json", webp:"image/webp", png:"image/png", woff2:"font/woff2"}, K = "msacc-fire-ice-v4";
const many = JSON.parse(fs.readFileSync(`${B}/${Q}data/quester.json`, "utf8")).quests.filter(q => q.lv > 9 && q.need.length).slice(0, 14).map(q => q.id);
(async () => { const b = await chromium.launch();
  const run = async (name, viewport, theme) => { const c = await b.newContext({viewport, deviceScaleFactor:OUT ? 2 : 1, ...(viewport.width < 900 ? {isMobile:true, hasTouch:true} : {})}), away = [];
    await c.route("**/*", r => { const u = new URL(r.request().url()); if (u.hostname !== HOST){ away.push(u.hostname); return r.abort(); }
      const f = B + u.pathname + (u.pathname.endsWith("/") ? "index.html" : ""); return fs.existsSync(f) ? r.fulfill({body:fs.readFileSync(f), contentType:mime[f.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status:404, body:""}); });
    await c.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [K, JSON.stringify({level:30, charImported:1, tour:"done", welcomeSeen:true, theme, tiles:["dmg", "acc"], tileMoved:1})]);
    const p = await c.newPage(), errs = []; p.setDefaultTimeout(6000); p.on("pageerror", e => errs.push(e.message));
    const home = async () => { await p.goto(`https://${HOST}/`); await p.waitForSelector("#summary .tile", {state:"attached"}); }, tile = p.locator('#summary .tile:has(.qgo)'), set = s => p.evaluate(s => localStorage.setItem("quester.v1", JSON.stringify(s)), s);
    const shot = async n => { if (!OUT) return; await tile.scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, innerWidth < 900 ? -80 : 150)); await p.waitForTimeout(500); await p.screenshot({path:`${OUT}/${name}-${n}.png`}); };
    const whole = async () => { const L = await tile.evaluate(e => [...e.querySelectorAll("*")].filter(x => x.clientWidth && x.innerText && !x.closest(".gtip:not(.on)") && x.scrollWidth > x.clientWidth + 1).map(x => x.className + x.innerText)); assert.deepEqual(L, [], L.join()); };
    // add it from the window: nothing set up yet, so it sends you to Quester
    await home(); await p.locator("#summary .tadd[data-tileadd=r]").click(); await p.locator("[data-tilekind=quest]").click();
    assert.match(await tile.textContent(), /Quester[\s\S]*Not set up yet/); await whole(); await shot("instellen");
    await tile.locator(".qgo a").click(); await p.waitForURL(u => u.pathname === "/" + Q); assert.match(await p.title(), /Quester/i);
    // set up there and back: your own quests
    await set({selected:many, done:[], profile:{log:[many[3]], syncedAt:1}}); await home(); await tile.locator(".gtip.on").waitFor();
    assert.match(await tile.textContent(), /14 to do[\s\S]*Quest 1 of 10[\s\S]*See all 14/); await whole(); await shot("quests");
    const seen = new Set(); for (let i = 0; i < 10; i++){ seen.add(await tile.locator(".gtip.on > b").textContent()); await whole(); await tile.locator("button.gnav").last().click(); } assert(seen.size > 5, [...seen].join());
    assert.equal(await tile.locator("img").evaluateAll(L => L.filter(x => x.complete && !x.naturalWidth && x.src).length), 0, "broken picture");
    // changed on Quester in another tab: the tile follows. Everything done: pick new ones
    const q = await c.newPage(); await q.goto(`https://${HOST}/icons/2000000.png`).catch(() => {}); await q.evaluate(() => localStorage.setItem("quester.v1", JSON.stringify({done:["1"], selected:[]}))); await p.waitForFunction(() => /No quests picked/.test(document.querySelector("#summary").innerText)); await q.close();
    assert.deepEqual(errs, []); assert(!away.some(h => /meowdb/.test(h)), "a request to MeowDB"); console.log(name, "ok"); await c.close(); };
  await Promise.all([run("pc", {width:1400, height:1000}), run("licht", {width:1400, height:1000}, "light"), run("telefoon", {width:390, height:844})]);
  await b.close(); })().catch(e => { console.error(e); process.exit(1); });
