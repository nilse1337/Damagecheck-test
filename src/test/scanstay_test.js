// The check of your stat window stays (Niels 29 Dec): another window lies on top of it and works, a notice with Refresh or Load waits until the scan is closed, and a page that loads again offers to go on with the values it read.
// run: node src/test/scanstay_test.js <photo of a stat window> [build folder] [screenshot folder]
const {chromium, devices} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path");
const PIC = process.argv[2], R = path.join(__dirname, "../.."), B = path.resolve(process.argv[3] || R), OUT = process.argv[4];
const mime = {html:"text/html", js:"text/javascript", mjs:"text/javascript", json:"application/json", wasm:"application/wasm", webp:"image/webp", png:"image/png"};
(async () => {
  const b = await chromium.launch(), c = await b.newContext({...devices["Pixel 7"], serviceWorkers:"block"});
  await c.route("**/*", r => { const u = new URL(r.request().url()); if (u.hostname !== "damagecheck.it") return r.abort();
    const f = decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname), p = [B + f, R + f].find(p => fs.existsSync(p)); if (!p) return r.fulfill({status:404, body:""});
    return r.fulfill({body:fs.readFileSync(p), contentType:mime[p.split(".").pop()] || "application/octet-stream"}); });
  const p = await c.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); process.exitCode = 1; });
  const shot = async n => { if (OUT) await p.screenshot({path:`${OUT}/${n}.png`}); }, vals = () => p.evaluate(() => ["#impName", "#impCls", ...[...document.querySelectorAll("#impGrid [data-imp]")].map(e => `[data-imp=${e.dataset.imp}]`)].map(q => document.querySelector(q).value).join());
  await p.goto("https://damagecheck.it/"); await p.click("#welcomeTry"); await p.waitForTimeout(800); await p.evaluate(() => document.getElementById("btnNewScan").click());
  await p.evaluate(async d => { const i = new Image(); i.src = d; await i.decode(); window.__statFromImage(i, i.naturalWidth, i.naturalHeight); }, "data:image/jpeg;base64," + fs.readFileSync(PIC).toString("base64"));
  await p.waitForFunction(() => /read as a photo/.test(document.getElementById("impStatus").textContent), null, {timeout:90000}); const was = await vals(); console.log(was);
  // another window comes over it: you see that one, and the check is there again after it
  const top = () => p.evaluate(() => { const m = [...document.querySelectorAll(".modal.open")], z = e => +getComputedStyle(e).zIndex; return m.reduce((a, b) => z(b) >= z(a) ? b : a).id; });
  await p.evaluate(() => { const d = document.createElement("div"); d.className = "updtoast on"; d.textContent = "Refresh"; document.body.append(d); document.getElementById("bannerModal").classList.add("open"); }); await p.waitForTimeout(300); await shot("over");
  assert.equal(await top(), "bannerModal"); await p.click('#bannerModal [data-close]'); await p.waitForTimeout(300); await shot("check");
  assert.equal(await top(), "impModal"); assert.equal(await vals(), was); assert.equal(await p.locator(".updtoast").isVisible(), false, "no Refresh over the check"); await p.click("#impName");
  await p.reload(); await p.click('.gcresume [data-res="yes"]'); await p.waitForFunction(() => /read as a photo/.test(document.getElementById("impStatus").textContent)); await shot("again");
  assert.equal(await vals(), was, "the same values after loading again"); assert(await p.locator("#impNext").isVisible());
  await p.evaluate(() => { const d = document.createElement("div"); d.className = "updtoast on"; document.body.append(d); }); await p.click('#impModal .mhead [data-close="impModal"]'); await p.waitForTimeout(300); assert.notEqual(await p.evaluate(() => getComputedStyle(document.querySelector(".updtoast")).display), "none", "the notice comes after the scan");
  await p.reload(); await p.waitForTimeout(1500); assert.equal(await p.locator(".gcresume").count(), 0, "closed by yourself: nothing to go on with");
  console.log("scan stays ok"); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
