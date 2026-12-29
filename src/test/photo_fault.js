// node src/test/photo_fault.js <debug clone> [site dir] : statFault (statrec.js) on real photos: the 42 hand-checked phone photos are fine, these are not
const {chromium} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const R = path.resolve(process.argv[2], "reports"), SITE = path.resolve(process.argv[3] || "/home/claude/acc-sim");
const good = JSON.parse(fs.readFileSync(__dirname + "/../train/statrec/phone_eval.json")).map(x => [x.file, null]);
const bad = JSON.parse(fs.readFileSync(__dirname + "/photo_fault.json"));
(async () => {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]), f = u.startsWith("/f/") ? path.join(R, u.slice(3)) : path.join(SITE, u === "/" ? "index.html" : u);
    fs.readFile(f, (e, d) => { if (e) r.statusCode = 404; if (/m?js$/.test(f)) r.setHeader("content-type", "text/javascript"); r.end(d); }); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage(); await p.route(/^https?:\/\/(?!localhost)/, r => r.abort()); await p.goto(`http://localhost:${srv.address().port}/`);
  let wrong = 0, ms = 0, n = 0;
  for (const [f, want] of [...good, ...Object.entries(bad)]){
    const [got, t] = await p.evaluate(async f => { const bm = await createImageBitmap(await (await fetch("/f/" + encodeURI(f))).blob()), c = window.__shrink(bm, 0, 0, bm.width, bm.height, 2200), t = performance.now(); return [window.__statRec.fault(c), performance.now() - t]; }, f);
    ms += t; n++; if (got !== want){ wrong++; console.log(f, "is", got, "want", want); } }
  // the camera still finds the window when the phone tints everything orange (Niels, 29 Dec: 10 of 42 before the window model)
  const warm = await p.evaluate(async L => { let hit = 0; for (const f of L){ const bm = await createImageBitmap(await (await fetch("/f/" + encodeURI(f))).blob()), c = window.__shrink(bm, 0, 0, bm.width, bm.height, 720), x = c.getContext("2d"), id = x.getImageData(0, 0, c.width, c.height), d = id.data;
    for (let i = 0; i < d.length; i += 4){ const [r, g, b] = d.slice(i, i + 3); d[i] = .9 * r + .21 * g - .12 * b + 45; d[i + 1] = -.12 * r + 1.02 * g - .1 * b + 30; d[i + 2] = -.09 * r + .14 * g + .64 * b + 25; }
    x.putImageData(id, 0, 0); if ((await window.__statRec.win(c)).good) hit++; } return hit; }, good.map(q => q[0]));
  console.log(`tinted orange: ${warm} of ${good.length} found`); assert(warm >= 40);
  await b.close(); srv.close(); console.log(`${n - wrong} of ${n} right, ${Math.round(ms / n)} ms a photo`); assert.equal(wrong, 0); console.log("ok");
})();
