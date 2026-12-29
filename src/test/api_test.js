// The public API (publicApi in auth/worker.js): what goes out and above all what doesn't, and that it answers as api/openapi.json says. Then the Swagger page on it.
// Needs miniflare@3 and @seriousme/openapi-schema-validator; run: NODE_PATH=<folder with them> node src/test/api_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "../.."), OUT = process.argv[2], spec = JSON.parse(fs.readFileSync(path.join(ROOT, "api/openapi.json")));
(async () => {
  const {Validator} = await import(require.resolve("@seriousme/openapi-schema-validator")), ok = await new Validator().validate(structuredClone(spec)); assert(ok.valid, JSON.stringify(ok.errors));
  const src = fs.readFileSync(path.join(ROOT, "src/auth/worker.js"), "utf8"), flag = /const API_OPEN = "\w*"/; assert(flag.test(src));
  const make = async open => {
    const mf = new Miniflare({modules: true, script: src.replace(flag, `const API_OPEN = "${open}"`), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111"}}), db = await mf.getD1Database("DB");
    for (const q of fs.readFileSync(path.join(ROOT, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
    const get = async (p, ip = "1", method = "GET") => { const r = await mf.dispatchFetch("https://a/api/v1" + p, {method, headers: {Origin: "https://elsewhere.example", "CF-Connecting-IP": ip}}), t = await r.text(); return {st: r.status, h: r.headers, t, b: t ? JSON.parse(t) : null}; };
    await mf.dispatchFetch("https://a/online", {headers: {Origin: "https://damagecheck.it"}});   // makes the tables
    const add = (name, o = {}) => { const c = {world: "windia", level: 45, job: "bandit", score: 1000, user: "22222", lvby: "scan", hide: null, fault: null, ...o};
      return db.prepare("INSERT INTO chars (world, name, shown, level, job, score, t, user, claimed, data, lvby, hide, fault) VALUES (?, ?, ?, ?, ?, ?, 1798500000000, ?, 1, ?, ?, ?, ?)").bind(c.world, name.toLowerCase(), name, c.level, c.job, c.score, c.user, JSON.stringify({st: {str: 987654}, gear: {weapon: {name: "Secretblade"}}, fame: 5}), c.lvby, c.hide, c.fault).run(); };
    await add("Good"); await add("Better", {score: 2000}); await add("Other", {world: "zenith"}); await add("Loose", {user: null});
    await add("Hidden", {hide: ",score,"}); await add("Noscore", {score: null}); await add("Faulty", {fault: "x"}); await add("Cranked", {lvby: "cr"});
    return {mf, db, get};
  };
  const shut = await make(""); assert.equal((await shut.get("/characters?world=windia")).st, 503); assert.equal((await shut.get("/characters/windia/Good")).st, 503); await shut.mf.dispose();

  const {mf, db, get} = await make("claimed"), FIELDS = spec.components.schemas.Character.required;
  let r = await get("/characters?world=windia"); assert.equal(r.st, 200); assert.equal(r.h.get("access-control-allow-origin"), "*");
  assert.deepEqual(r.b.characters.map(c => c.name), ["Better", "Good"]); assert.equal(r.b.total, 2); assert.deepEqual(Object.keys(r.b), spec.components.schemas.CharacterList.required);
  for (const c of r.b.characters) assert.deepEqual(Object.keys(c), FIELDS);
  assert(!/22222|987654|Secretblade|fame/.test(r.t));
  r = await get("/characters/windia/gOOd"); assert.deepEqual(r.b, {world: "windia", name: "Good", level: 45, job: "bandit", gearScore: 1000, scannedAt: new Date(1798500000000).toISOString()});
  const none = await get("/characters/windia/Nobody"); assert.equal(none.st, 404);
  for (const n of ["Loose", "Hidden", "Noscore", "Faulty", "Cranked", "Other"]){ const x = await get("/characters/windia/" + n); assert.equal(x.st, 404, n); assert.equal(x.t, none.t); }   // nothing tells a hidden one from an unknown one
  assert.deepEqual((await get("/characters?world=windia&limit=1&offset=1")).b.characters.map(c => c.name), ["Good"]);
  for (const q of ["", "?world=x", "?world=windia&limit=0", "?world=windia&limit=101", "?world=windia&limit=a", "?world=windia&offset=-1"]) assert.equal((await get("/characters" + q)).st, 400, q);
  assert.equal((await get("/characters/windia/a'b")).st, 400); assert.equal((await get("/nothing")).st, 404); assert.equal((await get("/characters?world=windia", "1", "POST")).st, 405); assert.equal((await get("/characters", "1", "OPTIONS")).st, 204);
  // hidden later: gone at once by name, from the list once the kept one is 5 minutes old
  await db.prepare("UPDATE chars SET hide = ',score,' WHERE name = 'better'").run(); assert.equal((await get("/characters/windia/Better")).st, 404);
  await db.prepare("UPDATE hub86 SET t = t - 300001 WHERE k LIKE 'api:%'").run(); assert.deepEqual((await get("/characters?world=windia")).b.characters.map(c => c.name), ["Good"]);
  // too many calls; someone else can go on
  for (let i = 0; i < 125; i++) r = await get("/nothing", "9"); assert.equal(r.st, 429); assert(+r.h.get("retry-after") > 0); assert.equal((await get("/characters/windia/Good", "8")).st, 200);
  // the switch on the admin page
  await db.prepare("INSERT INTO offswitches (k, t) VALUES ('api', 1)").run(); assert.equal((await get("/characters?world=windia", "7")).st, 503); await db.prepare("DELETE FROM offswitches").run();
  const all = await make("all"); assert.deepEqual((await all.get("/characters?world=windia")).b.characters.map(c => c.name), ["Better", "Good", "Loose"]); await all.mf.dispose();

  // the page: opens, no errors, asks nobody else, and Try it out works
  const b = await chromium.launch(), bad = [], mime = {html: "text/html", js: "text/javascript", css: "text/css", json: "application/json"};
  for (const [name, viewport] of [["pc", {width: 1280, height: 1000}], ["telefoon", {width: 390, height: 844}]]){
    const p = await b.newPage({viewport, deviceScaleFactor: 2}); p.on("pageerror", e => bad.push(e.message)); p.on("console", m => m.type() === "error" && !/favicon/.test(m.location().url) && bad.push(m.text()));
    await p.route("**/*", async q => { const u = new URL(q.request().url());
      if (u.origin === new URL(spec.servers[0].url).origin){ const x = await get(u.pathname.replace("/api/v1", "") + u.search, name); return q.fulfill({status: x.st, headers: Object.fromEntries(x.h), body: x.t}); }
      if (u.protocol === "data:" || u.protocol === "blob:") return q.continue(); if (u.host !== "site.test"){ bad.push("asks " + u.href); return q.abort(); }
      const f = path.join(ROOT, u.pathname.endsWith("/") ? u.pathname + "index.html" : u.pathname); return fs.existsSync(f) ? q.fulfill({body: fs.readFileSync(f), contentType: mime[f.split(".").pop()]}) : q.fulfill({status: 404}); });
    await p.goto("https://site.test/api/"); await p.waitForSelector(".opblock"); assert.equal(await p.locator(".opblock").count(), 2); assert.equal(await p.locator(".errors-wrapper").count(), 0);
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " scrolls sideways");
    if (OUT) await p.screenshot({path: path.join(OUT, name + ".png"), fullPage: true});
    await p.locator("#operations-Characters-listCharacters .opblock-summary-control").click(); await p.click(".try-out__btn"); await p.click(".execute"); await p.waitForSelector(".live-responses-table"); assert.match(await p.locator(".live-responses-table").innerText(), /"gearScore": 1000/);
    if (OUT) await p.screenshot({path: path.join(OUT, name + "-proberen.png"), fullPage: true});
  }
  await b.close(); await mf.dispose(); assert.deepEqual(bad, []); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
