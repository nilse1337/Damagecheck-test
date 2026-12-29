// ↻ on a field that no photo gave: it reads that field again from the photos; nothing there: it becomes a camera. Run after a build:
// node src/test/reread_test.js <scanner-tests folder of the project files> [build folder] [screenshot folder]
const {chromium, devices} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path");
const PICS = path.resolve(process.argv[2]), R = path.join(__dirname, "../.."), B = path.resolve(process.argv[3] || R), OUT = process.argv[4];
const HTML = fs.readFileSync("/tmp/index.full.html", "utf8").replace("\nfunction gearScore(", "\nwindow.__ev=s=>eval(s);$&");
const mime = {html:"text/html", js:"text/javascript", mjs:"text/javascript", json:"application/json", wasm:"application/wasm", webp:"image/webp", png:"image/png"};
(async () => {
  const b = await chromium.launch(), c = await b.newContext(devices["Pixel 7"]), errs = [];
  await c.route("**/*", r => { const u = new URL(r.request().url()); if (u.hostname !== "damagecheck.it") return r.abort(); const f = decodeURIComponent(u.pathname);
    if (f === "/") return r.fulfill({body:HTML, contentType:"text/html"}); const p = (f.startsWith("/f/") ? [PICS + f.slice(2)] : [B + f, R + f]).find(p => fs.existsSync(p));
    return p ? r.fulfill({body:fs.readFileSync(p), contentType:mime[p.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status:404, body:""}); });
  await c.addInitScript(() => { localStorage.setItem("dc_scantut_v1", "1"); navigator.mediaDevices.getUserMedia = async () => { throw new Error("no camera here"); }; });
  const p = await c.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto("https://damagecheck.it/"); await p.click("#welcomeTry"); await p.waitForTimeout(800); await p.evaluate(() => document.getElementById("btnNewScan").click());
  const show = blank => p.evaluate(async blank => { const bm = await createImageBitmap(await (await fetch("/f/stat_photos/cam_5ac5e243.jpg")).blob()), c = window.__shrink(bm, 0, 0, bm.width, bm.height, 2400);
    if (blank){ c.getContext("2d").fillStyle = "#999"; c.getContext("2d").fillRect(0, 0, c.width, c.height); }
    window.__statPics = [c, c]; window.__c = c; window.__ev('statFromPhoto({values:{level:76, exp:1, expPct:2, accuracy:151, str:5, dex:5, int:385, attackMin:52, attackMax:70, magic:317, critRate:7}, sureKeys:["level"], name:"Tijgertje123"}, window.__c, null)'); }, blank);
  await show(); const f = k => p.locator(`[data-fldre="${k}"]`); assert.deepEqual(await p.$$eval("[data-fldre]", L => L.map(e => e.dataset.fldre)), ["job", "luk", "critDamage"], "only what was not read");
  const box = await f("luk").boundingBox(), inp = await p.locator('[data-imp="luk"]').boundingBox(); assert(box.y >= inp.y - 1 && box.y + box.height <= inp.y + inp.height + 1 && box.x + box.width <= inp.x + inp.width + 1, JSON.stringify([box, inp]));
  if (OUT){ await f("luk").scrollIntoViewIfNeeded(); await p.addStyleTag({content:"#toast{display:none!important}"}); await p.waitForTimeout(400); await p.screenshot({path:OUT + "/opnieuw.png"}); }
  for (const [k, want] of [["luk", "50"], ["critDamage", "123"]]){ await f(k).click(); await f(k).waitFor({state:"detached", timeout:60000}); assert.equal(await p.inputValue(`[data-imp="${k}"]`), want); assert(await p.locator(`[data-imp="${k}"].sure`).count(), "two photos agree"); }
  await f("job").click(); await f("job").waitFor({state:"detached", timeout:60000}); assert.equal(await p.inputValue("#impCls"), "fpwizard");
  assert((await p.$$eval("#impBuffs [data-impbuff], #impBuffs .impbufbar", L => L.length)) > 0);
  await show(true); await f("luk").click(); await p.waitForSelector('[data-fldre="luk"][data-cam]', {timeout:60000}); assert.equal(await p.inputValue('[data-imp="luk"]'), ""); if (OUT) await p.screenshot({path:OUT + "/camera.png"});
  await f("luk").click(); await p.waitForSelector(".gcam");
  assert.deepEqual(errs, []); console.log("read again ok"); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
