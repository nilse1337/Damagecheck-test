// Phone scan from a computer, as on damagecheck.it: QR block, phone opens the link, result comes back; a pretend ntfy.sh in between.
// Run: node src/test/remote_test.js [site folder]
const {chromium, devices} = require("playwright"), fs = require("fs"), path = require("path"), S = path.resolve(process.argv[2] || path.join(__dirname, "../.."));
const mt = {html:"text/html", js:"text/javascript", mjs:"text/javascript", json:"application/json", wasm:"application/wasm", webp:"image/webp", png:"image/png"};
const ok = (c, t) => { console.log(c ? "ok  " : "FAIL", t); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  const open = async (opt, url, off, relay) => {
    const c = await b.newContext(opt); await c.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => document.createElement("canvas").captureStream(); });
    await c.route("**/*", r => { const q = r.request(), u = new URL(q.url()), cors = {"access-control-allow-origin":"*"};
      if (u.pathname === "/online") return r.fulfill({json:{ok:true, n:1, scans:1, off}, headers:cors});
      if (u.hostname === "ntfy.sh"){ if (q.method() === "POST"){ relay.push(q.postData()); return r.fulfill({json:{}, headers:cors}); }
        return r.fulfill({body:"retry: 300\n\n" + relay.map(m => "data: " + JSON.stringify({event:"message", message:m}) + "\n\n").join(""), contentType:"text/event-stream", headers:cors}); }
      if (u.hostname !== "damagecheck.it") return r.abort();
      const f = path.join(S, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname));
      return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({body:fs.readFileSync(f), contentType:mt[f.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status:404}); });
    const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", e => ok(false, "page error " + e.message)); await p.goto(url); await p.waitForTimeout(2500); return p; };
  const scan = async p => { await p.click("#welcomeTry").catch(() => {}); await p.waitForTimeout(800); await p.evaluate(() => document.querySelector("#btnNewScan").click()); await p.waitForTimeout(900); };
  const PC = {viewport:{width:1400, height:900}, permissions:["clipboard-read", "clipboard-write"]}, relay = [];
  const no = await open(PC, "https://damagecheck.it/", ["phonescan"], []); await scan(no);
  ok(await no.locator("[data-remotescan]").count() === 0, "switch off: no block on the computer");
  const pc = await open(PC, "https://damagecheck.it/", [], relay); await scan(pc);
  ok(/testing/i.test((await pc.locator(".scopt.beta").allInnerTexts()).join()), "computer shows the block in its beta frame");
  await pc.locator("#shotModal [data-close]").first().click({timeout:3000}).catch(() => {});   // the "Before you scan" explanation
  await pc.screenshot({path:"/tmp/remote_pc.png"});
  ok(await pc.locator("[data-statcam=statdbg],[data-pcfb]").count() === 0, "no debug parts");
  await pc.click(".scopt.beta [data-remotescan]"); await pc.waitForSelector(".qrsvg"); await pc.click("#remCopy");
  await pc.screenshot({path:"/tmp/remote_qr.png"});
  const url = await pc.evaluate(() => navigator.clipboard.readText()); ok(/^https:\/\/damagecheck\.it\/#remote=/.test(url), "link of the code goes to damagecheck.it");
  const ph = await open({...devices["Pixel 7"]}, url, [], relay); await ph.waitForTimeout(1500);
  ok(relay[0] === "hello", "phone says hello"); ok(/How to scan with your phone/.test(await ph.locator("#shotModal.open").innerText().catch(() => "")), "phone opens the camera explanation by itself");
  await ph.screenshot({path:"/tmp/remote_phone.png"});
  await pc.waitForFunction(() => /connected/.test((document.querySelector("#remState") || {}).textContent), null, {timeout:8000}).then(() => ok(true, "computer sees the phone"), () => ok(false, "computer sees the phone"));
  const msg = await ph.evaluate(async code => { const d = window.__remote.data(); d.S.charName = "Testy"; d.S.level = 42; return window.__remote.seal(code, d); }, url.split("#remote=")[1]);
  relay.push(msg); await pc.waitForTimeout(6000);
  ok(await pc.evaluate(() => Object.keys(localStorage).some(k => /"charName":"Testy"/.test(localStorage[k]))), "the result is loaded on the computer");
  await b.close();
})();
