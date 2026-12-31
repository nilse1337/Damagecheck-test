// party-finder.it (src/partysite/worker.js) under its real address (prices.json is only on the live site): node src/test/party_site_test.js <folder with the built site> [picture.png]
const {chromium} = require("playwright"), fs = require("fs"), path = require("path"), assert = require("assert"), R = process.argv[2], H = "https://party-finder.it";
const mime = {html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2", wasm: "application/wasm"};
(async () => {
  const W = (await import("data:text/javascript," + encodeURIComponent(fs.readFileSync(path.join(__dirname, "../partysite/worker.js"), "utf8")))).default, miss = [];
  globalThis.fetch = async (x, o) => { const u = new URL(x); assert.equal(u.origin, "https://damagecheck.it"); assert.equal(o.headers.get("Cookie"), null); const f = path.join(R, u.pathname.endsWith("/") ? u.pathname + "index.html" : u.pathname);
    if (!fs.existsSync(f)){ miss.push(u.pathname); return new Response("", {status: 404}); } return new Response(fs.readFileSync(f), {headers: {"Content-Type": mime[f.split(".").pop()] || "application/octet-stream"}}); };
  const at = async (u, o) => { const r = await W.fetch(new Request(u, {headers: {Cookie: "a=b"}, ...o})); return r.status + " " + (r.headers.get("Location") || ""); };
  assert.equal(await at("https://www.party-finder.it/x?y=1"), "301 " + H + "/x?y=1"); assert.equal(await at(H + "/party-finder/"), "302 /"); assert.equal(await at(H + "/quester/?a=1"), "302 https://damagecheck.it/quester/?a=1");
  assert.equal(await at(H + "/mapdata.json"), "200 "); assert.equal(await at(H + "/", {method: "POST"}), "405 ");
  const b = await chromium.launch(), p = await b.newPage({viewport: {width: 1360, height: 900}}), errs = []; let login = ""; p.on("pageerror", e => errs.push(e.message));
  await p.route("**/*", async r => { const u = new URL(r.request().url()); if (u.pathname === "/login"){ login = u.searchParams.get("return"); return r.fulfill({contentType: "text/html", body: "login"}); }
    if (u.hostname.startsWith("damagecheck-auth")) return r.fulfill({headers: {"Access-Control-Allow-Origin": "*"}, json: u.pathname === "/party" ? {ok: true, list: [], queue: [], bot: "99999"} : {ok: true, off: []}});
    if (u.origin !== H) return r.abort(); const a = await W.fetch(new Request(u.href)); return r.fulfill({status: a.status, headers: Object.fromEntries(a.headers), body: Buffer.from(await a.arrayBuffer())}); });
  await p.goto(H + "/#windia"); await p.locator("#pf-send", {hasText: "Log in with Discord"}).waitFor(); await p.locator("#pf-bot", {hasText: "Invite to Discord"}).waitFor();
  assert.equal(await p.title(), "Party finder for MapleStory Classic World"); assert.equal(new URL(p.url()).host, "party-finder.it");
  await p.getByRole("button", {name: "Party quest", exact: true}).click(); await p.locator("#pf-pick .pf-opt", {hasText: "FHPQ"}).waitFor(); if (process.argv[3]) await p.screenshot({path: process.argv[3]});
  await p.locator("#siteBtn").click(); assert.equal(await p.locator("#siteMenu a", {hasText: "damagecheck"}).evaluate(a => a.href), "https://damagecheck.it/"); await p.keyboard.press("Escape");
  await p.evaluate(() => location.hash = "#gear"); await p.waitForTimeout(1500); assert.equal(new URL(p.url()).pathname, "/"); await p.evaluate(() => location.hash = "#home"); await p.waitForTimeout(500);
  await p.goto(H + "/"); await p.locator("#pf-send", {hasText: "Log in"}).click(); await p.getByText("login", {exact: true}).waitFor(); assert.equal(login, H + "/"); assert.deepEqual(errs, []); assert.deepEqual([...new Set(miss)].filter(f => f !== "/prices.json"), []);
  await b.close(); console.log("party-finder.it ok");
})().catch(e => { console.log(e); process.exit(1); });
