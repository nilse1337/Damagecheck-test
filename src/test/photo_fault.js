// node src/test/photo_fault.js <debug clone> [site dir] : statFault (statrec.js) on real photos: the 42 hand-checked phone photos are fine, these are not
const {chromium} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const R = path.resolve(process.argv[2], "reports"), SITE = path.resolve(process.argv[3] || "/home/claude/acc-sim");
const good = JSON.parse(fs.readFileSync(__dirname + "/../train/statrec/phone_eval.json")).map(x => [x.file, null]);
const bad = JSON.parse(fs.readFileSync(__dirname + "/photo_fault.json"));
(async () => {
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split("?")[0]), f = u.startsWith("/f/") ? path.join(R, u.slice(3)) : path.join(SITE, u === "/" ? "index.html" : u);
    fs.readFile(f, (e, d) => { if (e) r.statusCode = 404; if (f.endsWith(".js")) r.setHeader("content-type", "text/javascript"); r.end(d); }); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage(); await p.route(/^https?:\/\/(?!localhost)/, r => r.abort()); await p.goto(`http://localhost:${srv.address().port}/`);
  let wrong = 0, ms = 0, n = 0;
  for (const [f, want] of [...good, ...Object.entries(bad)]){
    const [got, t] = await p.evaluate(async f => { const bm = await createImageBitmap(await (await fetch("/f/" + encodeURI(f))).blob()), c = window.__shrink(bm, 0, 0, bm.width, bm.height, 2200), t = performance.now(); return [window.__statRec.fault(c), performance.now() - t]; }, f);
    ms += t; n++; if (got !== want){ wrong++; console.log(f, "is", got, "want", want); } }
  await b.close(); srv.close(); console.log(`${n - wrong} of ${n} right, ${Math.round(ms / n)} ms a photo`); assert.equal(wrong, 0); console.log("ok");
})();
