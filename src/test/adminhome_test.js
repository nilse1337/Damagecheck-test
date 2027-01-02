// Home of the admin page: the counts of /admin/stats against a throwaway database, the page itself, the button top left, and its picture per time of the year.
// Needs miniflare@3 and playwright; run: node src/test/adminhome_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), OUT = process.argv[2], src = f => fs.readFileSync(path.join(R, f), "utf8");
(async () => {
  const {publicKey: pub, privateKey: priv} = crypto.generateKeyPairSync("rsa", {modulusLength: 2048});   // stands in for GitHub's key
  const mf = new Miniflare({modules: true, script: src("src/auth/worker.js"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111"},
    outboundService: () => new Response(JSON.stringify({keys: [{...pub.export({format: "jwk"}), kid: "k1"}]}))}), db = await mf.getD1Database("DB");
  const T = {11111: "a".repeat(30), 22222: "b".repeat(30)}, now = Date.now(), run = (q, ...b) => db.prepare(q).bind(...b).run();
  for (const q of src("src/auth/schema.sql").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  for (const id in T){ await run("INSERT INTO users (id, name, updated, created, data) VALUES (?, 'T', ?, ?, ?)", id, now, now, JSON.stringify({S: {charName: "Test" + id, level: 40, char: {job: "hunter"}}, H: {snaps: [{}, {}]}}));
    await run("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)", crypto.createHash("sha256").update(T[id]).digest("base64url"), id, now + 1e7); }
  const call = async (p, id) => (await mf.dispatchFetch("https://a" + p, {headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + T[id]}})).json(), tz = new Date().getTimezoneOffset();
  const none = await call("/admin/stats?tz=" + tz, 11111); assert(none.ok); assert.equal(none.scans.n, 0);   // an empty database works too
  // visitor numbers: only with GitHub's signature, and only from the stats workflow on main of the live site
  assert.equal(none.visitors, null); const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url"), iso = ago => { const d = new Date(now); d.setDate(d.getDate() - ago); return d.toLocaleDateString("sv"); };
  const send = async (c = {}, key = priv, head = {}) => { const x = b64({alg: "RS256", kid: "k1", ...head}) + "." + b64({iss: "https://token.actions.githubusercontent.com", aud: "damagecheck-auth", exp: now / 1e3 + 300, workflow_ref: "nilse1337/Mob-Filer/.github/workflows/stats.yml@refs/heads/main", ...c});
    return (await mf.dispatchFetch("https://a/visitors", {method: "POST", headers: {Authorization: "Bearer " + x + "." + crypto.sign("sha256", Buffer.from(x), key).toString("base64url")}, body: JSON.stringify({days: {[iso(0)]: 41, [iso(1)]: 77}, tot: {7: 400, 30: 1900, 90: 2500, 365: 2600}, lists: {Countries: [["Netherlands", 900], ["<b>", 5]]}})})).status; };
  for (const c of [{aud: "x"}, {exp: now / 1e3 - 5}, {iss: "https://evil"}, {workflow_ref: "evil/Mob-Filer/.github/workflows/stats.yml@refs/heads/main"}, {workflow_ref: "nilse1337/Mob-Filer/.github/workflows/stats.yml@refs/heads/x"}]) assert.equal(await send(c), 403);
  assert.equal(await send({}, crypto.generateKeyPairSync("rsa", {modulusLength: 2048}).privateKey), 403); assert.equal(await send({}, priv, {alg: "none"}), 403); assert.equal((await mf.dispatchFetch("https://a/visitors", {method: "POST", body: "{}"})).status, 403);
  assert.equal(await send(), 200);
  for (const [i, ago, kind, user] of [[1, 0, "stats", "22222"], [2, 0, "stats", null], [3, 3, "stats", null], [4, 29, "stats", null], [5, 40, "stats", null], [6, 0, "equip", null], [7, 0, "item", null]]) await run("INSERT INTO reports (id, user, kind, char, t) VALUES (?, ?, ?, ?, ?)", "r" + i, user, kind, i === 2 ? "ALFA" : i < 3 ? "alfa" : "beta", now - ago * 864e5);
  const chars = [["windia", "alfa", 42, "hunter", 100, "22222", "scan", null, null], ["zenith", "beta", 48, "hunter", 300, null, "scan", null, null], ["zenith", "gamma", 9, "beginner", 9999, null, "scan", "too high", null], ["windia", "delta", 60, null, null, null, "cr", null, ",auto,"]];
  for (const [w, n, l, j, s, u, by, f, h] of chars) await run("INSERT INTO chars (world, name, shown, level, job, score, t, user, lvby, fault, hide, data) VALUES (?1, ?2, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)", w, n, l, j, s, now, u, by, f, h, JSON.stringify(n === "alfa" ? {gear: {hat: {}, cape: {}}} : {}));
  await run("INSERT INTO medals (user, code, data, t) VALUES ('22222', 'x', ?, 1)", JSON.stringify({got: {day: [1, 2], idea: [1]}, frame: "gold"}));
  for (const [i, topic, site, st] of [[1, "x", "live", "new"], [2, "x", "quester", "accepted"], [3, "ads", "live", "new"]]) await run("INSERT INTO suggestions (id, topic, site, status, t) VALUES (?, ?, ?, ?, 1)", "s" + i, topic, site, st);
  assert.equal((await call("/admin/stats", 22222)).ok, false);
  const j = await call("/admin/stats?tz=" + tz, 11111);
  assert.deepEqual(j.scans, {n: 5, today: 2, week: 3, chars: 2, login: 1, fixed: 0}); assert.deepEqual(j.days, [{d: 0, n: 1}, {d: 26, n: 1}, {d: 29, n: 2}]);
  assert.deepEqual(j.chars, {n: 4, claimed: 1, windia: 2, zenith: 2, typed: 1, fault: 1, scored: 2, avg: 200, top: 300}); assert.deepEqual(j.levels, [{k: 4, n: 2}]); assert.deepEqual(j.gear, {n: 2, chars: 1});
  assert.deepEqual(j.got.map(x => x.k).sort(), ["day", "idea"]); assert.deepEqual(j.frames, [{k: "gold", n: 1}]); assert.deepEqual(j.msgs.map(m => [m.k, m.n, m.fresh]), [["ads", 1, 1], ["quester", 1, 0], ["site", 1, 1]]); assert.deepEqual([j.rest.equip, j.rest.item], [1, 1]); console.log("worker ok");

  const b = await chromium.launch(), open = async (o, at, hash = "") => { const c = await b.newContext({...o, deviceScaleFactor: 2}), p = await c.newPage(); p.on("pageerror", e => { console.log("ERR", e.message); process.exitCode = 1; });
    await c.route("**/*", async r => { const q = r.request(), u = new URL(q.url()), f = path.join(R, u.pathname);
      if (u.hostname.startsWith("damagecheck-auth")){ if (q.method() === "OPTIONS") return r.fulfill({status: 204, headers: {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}});
        const x = await mf.dispatchFetch(q.url(), {headers: {Origin: "https://damagecheck.it", Authorization: q.headers().authorization || ""}}); return r.fulfill({status: x.status, body: await x.text(), headers: {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}}); }
      if (u.hostname === "maplestory.io") return OUT ? r.continue() : r.fulfill({contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'});
      return u.hostname === "damagecheck.it" && fs.existsSync(f) ? r.fulfill({body: fs.readFileSync(f), contentType: f.endsWith("html") ? "text/html" : "application/json"}) : r.fulfill({status: 404}); });
    await c.addInitScript(t => localStorage.setItem("dc_admin_v1", t), T[11111]); if (at) await p.clock.setFixedTime(new Date(at)); await p.goto("https://damagecheck.it/admin.html" + hash); return p; };
  for (const [n, o] of [["pc", {viewport: {width: 1440, height: 900}}], ["tel", {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}]]){
    const p = await open(o, null, "#log"); await p.waitForSelector(".count"); await p.click(".brand"); await p.waitForSelector(".home"); assert.equal(await p.innerText("#title"), "Home"); assert.equal(await p.locator("#nav .on").count(), 0);
    const tile = async l => (await p.locator(".home dl div", {has: p.getByText(l, {exact: true})}).first().locator("dd").innerText()); assert.deepEqual([await tile("accounts"), await tile("history snapshots"), await tile("stat window scans"), await tile("new today"), await tile("yesterday"), await tile("last 30 days")], ["2", "4", "5", "2", "77", "1,900"]); assert.match(await p.innerText(".home"), /Netherlands\s*900/);
    assert.deepEqual(await p.locator(".hd").last().locator("div").evaluateAll(L => [L.length, L[29].dataset.tip.split(": ")[1]]), [30, "2"]); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (OUT) await p.screenshot({path: `${OUT}/${n}.png`, fullPage: true}); await p.click('[data-v="users"]'); await p.waitForSelector("#tbl"); assert.equal(await p.locator("#tbl [data-user]").count(), 2);
    const nums = p.locator(".nums.two dl div"); assert.equal(await nums.count(), 6); const high = () => p.locator(".nums.two").evaluate(e => e.offsetHeight), h0 = await high();   // every number on top explains itself
    for (let i = 0; i < 6; i++){ await nums.nth(i).hover(); assert((await nums.nth(i).evaluate(e => getComputedStyle(e, "::after").content)).length > 40); assert.equal(await high(), h0); if (OUT) await p.screenshot({path: `${OUT}/${n}-acc${i}.png`}); }
    await p.context().close(); }
  for (const [at, id] of [["2026-12-29T12:00", 3992026], ["2027-01-01T09:59", 3992026], ["2027-01-01T10:00", 5120009], ["2027-01-07T09:59", 5120009], ["2027-01-07T10:00", 5120003], ["2027-02-14T12:00", 4140100], ["2027-02-20T12:00", 5120003], ["2027-04-01T12:00", 5240005], ["2027-07-01T12:00", 3010065], ["2027-09-20T12:00", 4001126], ["2027-10-31T12:00", 4031903], ["2027-11-15T12:00", 4001126], ["2027-12-01T00:01", 3992026]]){
    const p = await open({}, at); assert.match(await p.getAttribute(".brand img", "src"), new RegExp(`/${id}/`), at); await p.context().close(); }
  console.log("page ok"); await b.close(); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
