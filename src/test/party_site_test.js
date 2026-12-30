// party-finder.it (src/deploy/party_site.sh), under its real address: node src/test/party_site_test.js <folder made by party_site.sh> [picture.png]
const {chromium} = require("playwright"), fs = require("fs"), path = require("path"), assert = require("assert"), R = process.argv[2], H = "https://party-finder.it";
const mime = {html: "text/html", txt: "text/plain", js: "text/javascript", css: "text/css", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2", wasm: "application/wasm"};
(async () => {
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1360, height: 900}}), miss = [], errs = []; let login = ""; p.on("pageerror", e => errs.push(e.message));
  await p.route("**/*", r => { const u = new URL(r.request().url()); if (u.pathname === "/login"){ login = u.searchParams.get("return"); return r.fulfill({contentType: "text/html", body: "login"}); }
    if (u.hostname.startsWith("damagecheck-auth")) return r.fulfill({headers: {"Access-Control-Allow-Origin": "*"}, json: u.pathname === "/party" ? {ok: true, list: [], queue: [], bot: "99999"} : {ok: true, off: []}});
    if (u.origin !== H) return r.abort(); const f = path.join(R, u.pathname === "/" ? "index.html" : u.pathname); if (!fs.existsSync(f)){ miss.push(u.pathname); return r.fulfill({status: 404}); } return r.fulfill({body: fs.readFileSync(f), contentType: mime[f.split(".").pop()] || "application/octet-stream"}); });
  await p.goto(H + "/#windia"); await p.locator("#pf-send", {hasText: "Log in with Discord"}).waitFor(); await p.locator("#pf-bot", {hasText: "Invite to Discord"}).waitFor();
  assert.equal(await p.title(), "Party finder for MapleStory Classic World"); assert.equal(await p.locator("link[rel=canonical]").getAttribute("href"), H + "/");
  await p.getByRole("button", {name: "Party quest", exact: true}).click(); await p.locator("#pf-pick .pf-opt", {hasText: "FHPQ"}).waitFor(); if (process.argv[3]) await p.screenshot({path: process.argv[3]});
  await p.locator("#siteBtn").click(); assert.equal(await p.locator("#siteMenu a", {hasText: "damagecheck"}).evaluate(a => a.href), "https://damagecheck.it/"); await p.keyboard.press("Escape");
  await p.evaluate(() => location.hash = "#gear"); await p.waitForTimeout(1500); assert.equal(new URL(p.url()).pathname, "/"); await p.evaluate(() => location.hash = "#home"); await p.waitForTimeout(500);
  await p.goto(H + "/"); await p.locator("#pf-send", {hasText: "Log in"}).click(); await p.getByText("login", {exact: true}).waitFor(); assert.equal(login, H + "/"); assert.deepEqual(errs, []); assert.deepEqual([...new Set(miss)], []);
  await b.close(); console.log("party-finder.it ok");
})().catch(e => { console.log(e); process.exit(1); });
