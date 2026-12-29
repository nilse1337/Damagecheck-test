// The notice "A new version is available": shows on an open page once a newer build is online (also in the minified page), not when it is the same build.
// run: node src/test/newversion_test.js [build folder] [older built index.html to have open]
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path");
const B = path.resolve(process.argv[2] || path.join(__dirname, "../..")), now = fs.readFileSync(path.join(B, "index.html"), "utf8"), open = process.argv[3] ? fs.readFileSync(process.argv[3], "utf8") : now;
const ver = now.match(/<!-- const BUILD_VER = "(\d+)"/)[1], newer = now.replaceAll(ver, String(+ver + 60));
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); let online = open;
  await p.route("**/*", r => { const u = new URL(r.request().url()); return u.hostname === "damagecheck.it" && u.pathname === "/" ? r.fulfill({body: online, contentType: "text/html"}) : r.abort(); });
  await p.goto("https://damagecheck.it/"); await p.waitForTimeout(10500);   // without the list of notices the page waits 10 s
  const look = async () => { await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(1500); return p.locator("#updGo").count(); };
  assert.equal(await look(), 0, "same build: no notice"); online = newer; assert.equal(await look(), 1, "newer build: notice");
  console.log("new version notice ok"); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
