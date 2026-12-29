// The phone's camera scan as on damagecheck.it, with a fake camera: the framed beta card, the explanation before it, the stat window read
// right after its photos (28 Dec: it used to wait until after the items), and items that are not read yet surviving ✕ and a paused camera.
// run: node src/test/phonescan_test.js <scanner-tests folder of the project files> [build folder] [screenshot folder]
const {chromium, devices} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path");
const PICS = path.resolve(process.argv[2]), R = path.join(__dirname, "../.."), B = path.resolve(process.argv[3] || R), OUT = process.argv[4];
const mime = {html:"text/html", js:"text/javascript", mjs:"text/javascript", json:"application/json", wasm:"application/wasm", webp:"image/webp", png:"image/png"};
const serve = c => c.route("**/*", r => { const u = new URL(r.request().url()); if (u.hostname !== "damagecheck.it") return r.abort();
  const f = decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname), p = (f.startsWith("/f/") ? [PICS + f.slice(2)] : [B + f, R + f]).find(p => fs.existsSync(p));
  return p ? r.fulfill({body:fs.readFileSync(p), contentType:mime[p.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status:404, body:""}); });
(async () => {
  const b = await chromium.launch(), c = await b.newContext({...devices["Pixel 7"], ...(OUT ? {} : {deviceScaleFactor:1})}); await serve(c);
  // the camera: window.__show(picture) puts it in the middle of the outline
  await c.addInitScript(() => { const W = 1080, H = 2000, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d"); let pic = null;
    setInterval(() => { x.fillStyle = "#24402a"; x.fillRect(0, 0, W, H); x.fillStyle = Date.now() % 2 ? "#24402a" : "#24402b"; x.fillRect(0, 0, 4, 4); const fr = document.querySelector(".gcframe"), vd = document.querySelector(".gcam video"); if (!pic || !fr) return;
      const v = vd.getBoundingClientRect(), r = fr.getBoundingClientRect(), k = Math.max(v.width / W, v.height / H), s = Math.min(r.width / pic.width, r.height / pic.height) * .86 / k;
      x.drawImage(pic, (r.left + r.width / 2 - (v.width - W * k) / 2) / k - pic.width * s / 2, (r.top + r.height / 2 - (v.height - H * k) / 2) / k - pic.height * s / 2, pic.width * s, pic.height * s); }, 60);
    navigator.mediaDevices.getUserMedia = async () => window.__stream = cv.captureStream(20);
    window.__show = u => new Promise(ok => { pic = null; if (!u) return ok(); const i = new Image(); i.onload = () => { pic = i; ok(); }; i.src = "/f/" + u; }); });
  const p = await c.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); process.exitCode = 1; });
  // every photo: a light that goes on and a flash in the box; seen = the lights that were on at each flash
  await c.addInitScript(() => { window.__seen = []; new MutationObserver(L => L.forEach(m => { if (m.target.matches(".gcframe.shutter") && !/shutter/.test(m.oldValue)) __seen.push(document.querySelectorAll(".gcnum i.on").length); })).observe(document, {subtree:true, attributes:true, attributeFilter:["class"], attributeOldValue:true}); });
  const lights = async m => { assert.deepEqual(await p.evaluate(() => __seen.splice(0)), [1, 2, 3], m); };
  const shot = async n => { if (OUT){ await p.evaluate(() => document.getElementById("toast").classList.remove("on")); await p.waitForTimeout(500); await p.screenshot({path:`${OUT}/${n}.png`}); } };
  const tut = async (sel, n) => { await p.locator(sel).click(); assert.equal(await p.locator("#shotModal.open .shphone > li").count(), 3); assert.equal(await p.locator(".gcam").count(), 0, "first the explanation"); await shot(n); await p.click("[data-camtutok]"); await p.waitForSelector(".gcam"); };
  await p.goto("https://damagecheck.it/"); await p.click("#welcomeTry"); await p.waitForTimeout(800); await p.evaluate(() => document.getElementById("btnNewScan").click());
  assert(/in testing/i.test(await p.locator(".scopt.beta").innerText())); assert.equal(await p.locator('[data-statcam="statdbg"]').count(), 0, "no debug camera on the live site"); await shot("card");
  // the stat window: read right away, and only then on to the next step
  await p.evaluate(() => __show("stat_photos/cam_5ac5e243.jpg")); await tut('[data-statcam="stat"]', "tutorial-stat");
  await p.waitForSelector("#impResult", {state:"visible", timeout:60000}); await lights("stat window"); assert.equal(await p.inputValue("#impName"), "Tijgertje123"); assert.equal(await p.locator(".gcam").count(), 0); await p.waitForTimeout(300); assert(await p.evaluate(() => { const t = document.getElementById("impResult").getBoundingClientRect().top; return t > -5 && t < innerHeight / 2; }), "the stats are in view"); await shot("stats-read");
  await p.click("#impNext"); await p.waitForFunction(() => __mfGear.imp().step === "cinfo"); await p.click('[data-impgo="gear"]');
  // two items; the camera is paused in between, ✕ asks first
  await tut("[data-gearcam]", "tutorial-item");
  const item = async n => { await p.evaluate(n => __show(`tip_photos/clean/${n}.png`), n); await p.waitForSelector(".gcnum i.on >> nth=1", {timeout:20000}); await p.screenshot(OUT ? {path:`${OUT}/lights.png`} : {}); await p.waitForSelector(".gcflash", {timeout:20000}); await lights(n); await p.waitForSelector(".gcflash", {state:"detached"}); await p.evaluate(() => __show("")); await p.waitForTimeout(1000); };
  await item("aqua_golden_circlet_p1"); await p.evaluate(() => __stream.getTracks().forEach(t => t.stop())); await p.click(".gcpause button"); await item("blue_icarus_cape_p1");
  assert.equal(await p.locator(".gcth").count(), 2, "the item from before the pause is still there");
  await p.click('[data-gc="close"]'); await p.click('[data-ask="keep"]'); await p.click('[data-gc="check"]'); await p.waitForSelector(".gcam.reviewing", {timeout:60000}); assert.deepEqual(await p.evaluate(() => __gcLog.map(g => g.n)), [3, 3], "three photos per item"); await shot("items-read");
  while (await p.locator('[data-rok][aria-pressed="false"]').count()) await p.locator('[data-rok][aria-pressed="false"]').first().click();
  await p.click('[data-gc="apply"]'); assert.deepEqual(await p.evaluate(() => Object.values(__mfGear.S().gear).map(g => g.name).sort()), ["Aqua Golden Circlet", "Blue Icarus Cape"]); await p.waitForTimeout(1500); await shot("items-added");
  // a computer: no camera card there, and scanning with your phone by QR code stays off on the live site
  const d = await b.newContext({viewport:{width:1440, height:900}}); await serve(d); const q = await d.newPage(); await q.goto("https://damagecheck.it/"); await q.click("#welcomeTry"); await q.waitForTimeout(800); await q.click("#btnNewScan"); await q.waitForSelector(".scopts");
  assert.equal(await q.locator(".scopt.beta,[data-statcam]").count(), 0);
  console.log("phone scan ok"); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
