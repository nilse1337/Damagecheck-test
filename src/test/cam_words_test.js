// what the phone camera says when the stat window can't be read (statWhy, statrec.js): real photos, cut off or covered on each side
// usage: node src/test/cam_words_test.js <damagecheck-debug clone> [built site]   (after build.py: uses /tmp/index.full.html)
const {chromium} = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), SITE = process.argv[3] || "/home/claude/acc-sim";
(async () => {
  const mt = {".wasm":"application/wasm", ".js":"text/javascript", ".mjs":"text/javascript", ".html":"text/html"};
  const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url), f = u.startsWith("/f/") ? path.join(process.argv[2], "reports", u.slice(3)) : u === "/" ? "/tmp/index.full.html" : path.join(SITE, u);
    fs.readFile(f, (e, d) => { if (e) r.statusCode = 404; r.setHeader("content-type", mt[path.extname(f)] || "application/octet-stream"); r.end(d); }); }).listen(0);
  const b = await chromium.launch(), p = await b.newPage(); await p.route(/^https?:\/\/(?!localhost)/, r => r.abort()); await p.goto(`http://localhost:${srv.address().port}/`);
  const files = JSON.parse(fs.readFileSync(path.join(__dirname, "../train/statrec/phone_eval.json"))).map(x => x.file).filter((f, i) => i % 6 === 0); let bad = 0;
  for (const f of files) for (const [n, box, cover, want] of [["whole", [-.05, -.05, 1.05, 1.05], 0, /^ok$/], ["left", [.2, -.05, 1.05, 1.05], 0, /^The left side .*outside/], ["right", [-.05, -.05, .8, 1.05], 0, /^The right side .*outside/], ["top", [-.05, .25, 1.05, 1.05], 0, /^The top .*outside/],
    ["bottom", [-.05, -.05, 1.05, .75], 0, /^The bottom .*outside/], ["close", [.15, .15, .85, .85], 0, /^Too close/], ["covered", [-.12, -.12, .6, 1.12], 1, /right side/]]){
    const said = await p.evaluate(async ([f, [a, b, c, d], cover]) => { const bm = await createImageBitmap(await (await fetch("/f/" + encodeURI(f))).blob()), o = document.createElement("canvas"); o.width = 720; o.height = Math.round(720 * bm.height / bm.width); o.getContext("2d").drawImage(bm, 0, 0, 720, o.height);
      const q = (await __statRec.win(o)).at.corners, X = Math.min(...q.map(v => v[0])), Y = Math.min(...q.map(v => v[1])), W = Math.max(...q.map(v => v[0])) - X, H = Math.max(...q.map(v => v[1])) - Y, k = 720 / bm.width, e = document.createElement("canvas"), w = cover ? 1.24 : c - a;
      e.width = 720; e.height = Math.round(720 * (d - b) * H / (w * W)); const g = e.getContext("2d"); g.fillStyle = "#24402a"; g.fillRect(0, 0, 720, e.height); g.drawImage(bm, (X + a * W) / k, (Y + b * H) / k, (c - a) * W / k, (d - b) * H / k, 0, 0, 720 * (c - a) / w, e.height);
      const r = await __statRec.win(e); return r.why ? r.why[0] : r.good ? "ok" : "nothing"; }, [f, box, cover]);
    if (!want.test(said)){ bad++; console.log(f, n, "->", said); } }
  console.log(bad ? bad + " wrong" : "camera words ok"); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
})();
