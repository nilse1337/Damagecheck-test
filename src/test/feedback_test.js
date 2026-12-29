// node src/test/feedback_test.js [site folder] : #feedback opens the suggestion form by itself, alone on the screen, on PC and phone, for new and known visitors
const {chromium, devices} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const R = path.resolve(process.argv[2] || __dirname + "/../.."), T = {".html":"text/html", ".js":"text/javascript", ".json":"application/json", ".webp":"image/webp", ".png":"image/png", ".css":"text/css"};
const srv = http.createServer((q, r) => { let f = path.join(R, decodeURIComponent(q.url.split("?")[0])); if (f.endsWith("/")) f += "index.html"; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, {"Content-Type":T[path.extname(f)] || "application/octet-stream"}); r.end(b); }); });
srv.listen(0, async () => {
  const U = `http://localhost:${srv.address().port}/`, b = await chromium.launch();
  const state = p => p.evaluate(() => ({win:document.documentElement.dataset.win, type:document.querySelector("[data-cftype].on").dataset.cftype, hash:location.hash}));
  for (const [name, dev] of [["pc", {viewport:{width:1366, height:800}}], ["phone", devices["iPhone 13"]]]){
    const c = await b.newContext({...dev, defaultBrowserType:undefined}); await c.route(u => u.hostname !== "localhost", r => r.abort());
    const open = async h => { const p = await c.newPage(); await p.goto(U + h, {waitUntil:"domcontentloaded"}); await p.waitForTimeout(1500); return p; };
    let p = await open(""); assert.equal((await state(p)).win, "welcome", name + ": the plain address still welcomes a new visitor");
    await p.evaluate(() => { location.hash = "#feedback"; }); await p.waitForTimeout(300); assert.equal((await state(p)).win, "sfContact", name + ": also on a page that is already open"); await p.close();
    p = await open("#feedback"); assert.deepEqual(await state(p), {win:"sfContact", type:"idea", hash:""}, name + ": new visitor");
    if (process.env.SHOT) await p.screenshot({path:`${process.env.SHOT}/feedback-${name}.png`});
    await p.fill("#cfMsg", "typing works"); await p.click('[data-close="sfContact"]'); await p.waitForTimeout(300); assert.equal((await state(p)).win, "", name + ": closed, the page is free");
    // someone whose tour is still to come: it waits for the next visit
    await p.evaluate(() => { for (const k of Object.keys(localStorage)){ try { const o = JSON.parse(localStorage[k]); if (o && o.stats !== undefined || o && o.char){ o.importDone = 1; delete o.tour; localStorage[k] = JSON.stringify(o); window.__k = k; } } catch(e){} } });
    const k = await p.evaluate(() => window.__k); await p.close(); assert(k, "saved state found");
    p = await open(""); const tour = (await state(p)).win; await p.close();
    p = await open("#feedback"); assert.equal((await state(p)).win, "sfContact", name + ": no tour over the form"); console.log(name, "ok; plain address shows:", tour); await c.close();
  }
  await b.close(); srv.close();
});
