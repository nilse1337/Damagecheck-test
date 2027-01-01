// The other tools beside the rail of maple-leaf/: every way to switch keeps the rail, back works, a login and a log out leave the frame. Plays damagecheck.it out of this folder, with made-up answers.
// Needs playwright; run: node src/test/mltools_test.js [folder for pictures]
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../.."), OUT = process.argv[2], O = "https://damagecheck.it";
const TYPE = {".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json"};
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (width, height, phone) => {
    const c = await b.newContext({viewport: {width, height}, isMobile: !!phone, hasTouch: !!phone, serviceWorkers: "block", deviceScaleFactor: OUT ? 2 : 1, colorScheme: "dark"});
    await c.addInitScript(() => { if (location.origin !== "https://damagecheck.it" || sessionStorage.getItem("t")) return; sessionStorage.setItem("t", 1); localStorage.setItem("dc_auth_v1", JSON.stringify({token: "x".repeat(43), user: {id: "1", name: "Tester"}})); localStorage.setItem("msacc-fire-ice-v4", JSON.stringify({tour: "off", charImported: 1, charName: "Appelmoes", level: 42, job: "assassin"})); });
    await c.route("**/*", r => { const u = new URL(r.request().url()), cors = {"access-control-allow-origin": O, "access-control-allow-headers": "*"};
      if (u.origin === O){ let f = path.join(ROOT, u.pathname.replace(/^\/quester\//, "/quester-proef/")); if (f.endsWith("/")) f += "index.html"; return fs.existsSync(f) ? r.fulfill({body: fs.readFileSync(f), contentType: TYPE[path.extname(f)] || "text/plain"}) : r.fulfill({status: 404}); }
      if (u.hostname.endsWith("workers.dev")){ if (u.pathname === "/login") return r.fulfill({contentType: "text/html", body: "<h1>Discord</h1>"});
        const op = u.pathname === "/social" && (r.request().postDataJSON() || {}).op, me = {pid: "me1", world: "windia", name: "Appelmoes", auto: {}, asks: 0, news: 2, buds: 9};
        if (!/^\/(social|hop)$/.test(u.pathname)) return r.abort(); return r.fulfill({headers: cors, json: u.pathname === "/hop" ? {ok: true, code: "c".repeat(43)} : op === "me" ? {ok: true, me, chars: [{world: "windia", name: "Appelmoes"}]} : op === "buds" ? {ok: true, asked: [], buds: [], follow: [], know: [], sent: []} : {ok: true, posts: [], near: [], news: []}}); }
      return r.abort(); });
    const p = await c.newPage(); p.setDefaultTimeout(20000); p.on("pageerror", e => errs.push(e.stack.slice(0, 300))); await p.goto(O + "/maple-leaf/"); await p.locator("#rail a").first().waitFor({state: "attached"}); return p; };
  const at = async (p, k, file, sel) => { await p.waitForFunction(k => location.hash === "#" + k && document.querySelector("#rail .tl[aria-current]"), k); await p.frameLocator(".tool").locator(sel).first().waitFor(); assert.equal(await p.evaluate(() => document.querySelector(".tool").contentWindow.location.pathname), file); assert(await p.locator("#rail").isVisible());
    await p.waitForFunction(() => document.querySelector(".tool").contentDocument.readyState === "complete"); await p.waitForTimeout(600);
    assert.deepEqual(await p.evaluate(() => { const f = document.querySelector(".tool").getBoundingClientRect(), r = document.querySelector("#rail").getBoundingClientRect(); return [document.documentElement.scrollWidth <= innerWidth, document.documentElement.scrollHeight <= innerHeight, r.width < r.height ? f.left >= r.right - 1 : f.bottom <= r.top + 1]; }), [true, true, true], k); };
  const pic = async (p, n) => { if (OUT){ await p.waitForTimeout(2500); await p.screenshot({path: path.join(OUT, n + ".png")}); } }, DC = ["damage-check", "/", "#siteBtn"], QU = ["quester", "/quester/", "#siteBtn"], PF = ["party-finder", "/party-finder/", "#pfHome, .pfg #siteBtn, #siteBtn"];

  let p = await open(1440, 900); await pic(p, "home");
  for (const [t, n] of [[DC, "damage-check"], [QU, "quester"], [PF, "party-finder"]]){ await p.locator("#rail .tl", {hasText: {"damage-check": "Damage", quester: "Quester", "party-finder": "Party"}[n]}).click(); await at(p, ...t); await pic(p, n); }
  assert(!await p.locator("#side").isVisible());
  // the browser's Back, then a page of Maple Leaf itself
  await p.goBack(); await at(p, ...QU); await p.click('#rail [href="#home"]'); await p.waitForFunction(() => !document.querySelector(".tool")); assert(await p.locator("#side").isVisible());
  // the list under the icon inside a tool, also to the party finder (auth.js would go to party-finder.it)
  await p.click("#rail .tl"); await at(p, ...DC); const f = p.frameLocator(".tool"); await p.evaluate(() => document.querySelector(".tool").contentDocument.querySelectorAll(".modal.open").forEach(m => m.classList.remove("open")));
  for (const [u, t] of [["quester/", QU], ["party-finder/", PF]]){ await p.evaluate(u => document.querySelector(".tool").contentDocument.querySelector(`#siteMenu a[href*="${u}"]`).click(), u); await at(p, ...t); await p.click("#rail .tl"); await at(p, ...DC); }
  // the pop-up over the game comes from the tab itself
  assert(await p.evaluate(() => document.querySelector(".tool").contentWindow.documentPictureInPicture === window.documentPictureInPicture));
  // a link back to Maple Leaf from inside: no second one in the frame
  await p.evaluate(() => { document.querySelector(".tool").contentWindow.location.href = "/maple-leaf/#buddies"; }); await p.waitForFunction(() => location.hash === "#buddies" && !document.querySelector(".tool"));
  // the footer opens its window in Damage Check beside the rail
  await p.click('.sitefoot [data-sfpop="sfAbout"]'); await at(p, ...DC);
  // logged out inside the tool: on with the tool alone; a login goes through the whole tab
  await p.evaluate(() => { document.querySelector(".tool").contentWindow.location.href = "https://damagecheck-auth.damagecheck.workers.dev/login?return=x"; }); await p.getByText("Discord").waitFor(); assert.match(p.url(), /\/login/);
  await p.goto(O + "/maple-leaf/#damage-check"); await at(p, ...DC); await p.evaluate(() => document.querySelector(".tool").contentWindow.localStorage.removeItem("dc_auth_v1")); await p.waitForURL(u => u.pathname === "/");
  // wide: the buddies stay too. Phone: the bar at the bottom becomes the list of tools
  p = await open(1920, 1000); await p.click("#rail .tl"); await at(p, ...DC); assert(await p.locator("#side").isVisible()); await pic(p, "wide");
  p = await open(375, 780, 1); await pic(p, "phone-home"); await p.click("#rail .totl"); await at(p, ...DC); await pic(p, "phone"); await p.locator("#rail .tl").nth(1).click(); await at(p, ...QU); await p.click("#rail .mark"); await p.waitForFunction(() => !document.querySelector(".tool"));
  assert.deepEqual(errs, []); console.log("tools beside the rail ok"); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
