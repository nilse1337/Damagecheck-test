// Admin ranking: the Worker's list and details against a throwaway database, then admin.html on it with the gear scores from the built index.html.
// Needs miniflare@3 and the readable build that build.py leaves behind (/tmp/index.full.html); run: NODE_PATH=<folder with it> node src/test/ranking_test.js [screenshot folder]
const {Miniflare, Response} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const ROOT = path.join(__dirname, "../.."), OUT = process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2"};
const PIC = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
(async () => {
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(ROOT, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", CLASSICRANK_KEY: "k"},
    outboundService: r => { const q = new URL(r.url).searchParams, L = q.get("world") === "zenith" ? [{name: "Beta", level: 46, family: "Magician"}] : [{name: "Alpha", level: 45, family: "Thief"}, {name: "Beta", level: 90, family: "Warrior"}, {name: "Gamma", level: 12, family: "Magician"}];
      return Response.json({data: L.filter(d => q.get("names").split(",").includes(d.name.toLowerCase()))}); }});
  const db = await mf.getD1Database("DB"), T = "a".repeat(30), O = "b".repeat(30), now = Date.now();
  for (const q of fs.readFileSync(path.join(ROOT, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  for (const [id, name, t, S] of [["11111", "Owner", T], ["22222", "Player", O, {charName: "alpha", gear: {weapon: {name: "Maple Wagner", plus: 2, st: {watk: 60}}}}]]){
    await db.prepare("INSERT INTO users (id, name, data, updated, created) VALUES (?, ?, ?, 1, 1)").bind(id, name, S ? JSON.stringify({S}) : null).run();
    await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(t).digest("base64url"), id, now + 1e6).run(); }
  const call = async (p, t = T) => (await mf.dispatchFetch("https://a" + p, {headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + t}})).json();
  await call("/me");   // makes the later columns
  const v = (job, level, o) => ({job, level: String(level), expPct: "10", accuracy: "90", str: "4", dex: "25", int: "4", luk: "4", attackMin: "40", attackMax: "90", magic: "5", critRate: "5", critDamage: "120", ...o});
  const rows = [["s1", "Alpha", v("bandit", 40, {luk: "150", dex: "60"}), 50], ["s2", "ALPHA", v("bandit", 45, {luk: "180", dex: "70", attackMin: "300", attackMax: "700"}), 10, "22222"], ["s3", "Beta", v("cleric", 45, {int: "200", magic: "180", attackMax: ""}), 20],
    ["s4", "Gamma", v("cleric", 60, {int: "300", magic: "260", accuracy: "120", expPct: ""}), 90], ["s5", "Delta<b>", v("", 60, {expPct: "3"}), 5], ["x_debug1", "Omega", v("page", 99, {}), 1]];
  for (const [id, char, vals, min, user] of rows) await db.prepare("INSERT INTO reports (id, user, name, kind, t, char, vals, auto, pic) VALUES (?, ?, 'n', 'stats', ?, ?, ?, 1, ?)").bind(id, user || null, now - min * 60e3, char, JSON.stringify(vals), PIC).run();
  await db.prepare("INSERT INTO reports (id, kind, t, char) VALUES ('i1', 'item', ?, 'Item')").bind(now).run();

  const L = (await call("/admin/ranking")).chars;
  assert.deepEqual(L.map(r => [r.id, r.scans]).sort(), [["s2", 2], ["s3", 1], ["s4", 1], ["s5", 1]]);   // the newest scan of each, no debug series or items
  const one = await call("/admin/ranking?char=Alpha"); assert.deepEqual(one.scans.map(r => r.id), ["s2", "s1"]); assert.equal(one.account.id, "22222"); assert.equal(one.account.gear.weapon.name, "Maple Wagner");
  assert.equal((await call("/admin/ranking?char=Beta")).account, null); assert.equal((await call("/admin/ranking", O)).error, "not allowed");

  // the equipment picture through the relay: a folder ..._equip in the debug repo and a row of kind "equip", which is no stat window scan
  const git = [], relay = new Miniflare({modules: true, script: fs.readFileSync(path.join(ROOT, "src/relay/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {GH_TOKEN: "x", REPO: "o/r"},
    outboundService: async r => { git.push(await r.text()); return new Response(JSON.stringify({sha: "s", object: {sha: "s"}, tree: {sha: "s"}}), {headers: {"Content-Type": "application/json"}}); }});
  const post = body => relay.dispatchFetch("https://r/", {method: "POST", headers: {Origin: "https://damagecheck.it"}, body}).then(r => r.json());
  const b = await chromium.launch();
  { // the site: finishing an import sends the items (Worker) and their tooltips (relay)
    const c = await b.newContext(), sent = [], html = fs.readFileSync("/tmp/index.full.html", "utf8").replace("\nfunction gearScore(", "\nwindow.__ev = c => eval(c);$&");
    await c.route("**/*", async r => { const q = r.request(), u = new URL(q.url()), headers = {"access-control-allow-origin": "https://damagecheck.it", "access-control-allow-headers": "authorization,content-type"};
      if (u.href === "https://damagecheck.it/") return r.fulfill({body: html, contentType: "text/html"}); if (!u.hostname.endsWith("workers.dev")) return r.abort(); if (q.method() !== "POST") return r.fulfill({status: 204, headers});
      sent.push([u.hostname.split(".")[0] + u.pathname, q.postData()]); return r.fulfill({headers, json: {ok: true, saved: true}}); });
    const p = await c.newPage(); p.on("pageerror", e => { throw e; }); await p.goto("https://damagecheck.it/"); await p.waitForFunction("window.__ev");
    await p.evaluate(() => __ev(`$("welcome") && $("welcome").classList.remove("on"); const pic = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").fillRect(0, 0, w, h); return c.toDataURL("image/png"); };
      $("btnNewScan").onclick(); setJob("bandit"); S.level = 45; S.charName = "Alpha"; S.charImported = Date.now(); S.scanOf = cpId({world:cozyWorld(), name:"Alpha"});
      S.gear = {weapon:{name:"Maple Wagner", sub:21, plus:2, slots:1, st:{watk:60}}, cape:{name:"Old Raggedy Cape", sub:6, st:{dex:1}}, hat:{name:"Metal Gear", sub:1, st:{str:1}}};
      IMGS.weapon = {src:pic(300, 400), t:Date.now()}; IMGS.cape = {src:pic(260, 200), t:Date.now()}; IMGS.hat = {src:pic(99, 99), t:5}; IMPW.step = "done"; renderLive();`));   // the hat's picture is from an older import
    await p.evaluate(() => document.querySelector("#impFinish").click()); await p.waitForTimeout(1500); await c.close();
    const scan = JSON.parse(sent.find(x => x[0].endsWith("/scan"))[1]), eq = sent.filter(x => x[0].startsWith("damagecheck-debug")); assert(scan.equip && scan.gear.weapon.st.watk === 60); assert.equal(eq.length, 1);
    const E = JSON.parse(eq[0][1]); assert.deepEqual(E.data.items.map(i => [i.slot, i.name, i.stats]), [["weapon", "Maple Wagner", "watk 60"], ["cape", "Old Raggedy Cape", "dex 1"]]); assert(E.photos[0].startsWith("/9j/") && E.thumb.startsWith("/9j/"));
    const a = await post(eq[0][1]); assert(/_Alpha_equip$/.test(a.id), JSON.stringify(a)); assert(git.some(x => x.includes("cape         Old Raggedy Cape   dex 1"))); await new Promise(r => setTimeout(r, 500));
    const row = await (await relay.getD1Database("DB")).prepare("SELECT * FROM reports").first(); assert.deepEqual([row.kind, row.char, row.vals], ["equip", "Alpha", null]);
    await db.prepare("INSERT INTO reports (id, kind, t, char, auto, pic) VALUES (?, 'equip', ?, 'Alpha', 1, ?)").bind(row.id, now, row.pic).run();
    await mf.dispatchFetch("https://a/scan", {method: "POST", headers: {Origin: "https://damagecheck.it"}, body: JSON.stringify(scan)});
    const x = await call("/admin/ranking?char=ALPHA"); assert.equal(x.gear.items.cape.name, "Old Raggedy Cape"); assert.equal(x.equip.id, row.id); assert.equal(x.scans.length, 2); assert.equal((await call("/admin/ranking")).chars.length, 4);
    await relay.dispose();
  }
  // Beta gets a page along with a visit: another job on Windia, so Zenith. Gamma can't have lost levels, so none
  await call("/online"); const pages = async () => (await db.prepare("SELECT world, name, user FROM chars ORDER BY name").all()).results; for (let i = 0; i < 40 && (await pages()).length < 2; i++) await new Promise(r => setTimeout(r, 200));
  assert.deepEqual(await pages(), [{world: "windia", name: "alpha", user: null}, {world: "zenith", name: "beta", user: null}]);
  for (const [n, o] of [["pc", {viewport: {width: 1600, height: 900}}], ["telefoon", {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true}]]){
    const c = await b.newContext({...o, deviceScaleFactor: 2}), hosts = [], avatars = []; let crDown = false;
    await c.route("**/*", async r => { const u = new URL(r.request().url()), cors = {"access-control-allow-origin": "https://damagecheck.it", "access-control-allow-headers": "authorization,content-type"};
      if (u.hostname === "damagecheck.it"){ const f = path.join(ROOT, u.pathname === "/" ? "index.html" : u.pathname); return fs.existsSync(f) ? r.fulfill({body: fs.readFileSync(f), contentType: mime[f.split(".").pop()] || "application/octet-stream"}) : r.fulfill({status: 404, body: ""}); }
      if (u.hostname.startsWith("damagecheck-auth")){ if (r.request().method() === "OPTIONS") return r.fulfill({status: 204, headers: cors});
        if (u.pathname === "/admin/reportphotos") return r.fulfill({headers: cors, json: {ok: true, photos: [], text: "x\n\nAlso read:\nHP           1294 / 1294\nWeapon Def   147\n"}});
        const a = await mf.dispatchFetch("https://a" + u.pathname + u.search, {method: r.request().method(), body: r.request().postData() || undefined, headers: {Origin: "https://damagecheck.it", Authorization: r.request().headers().authorization || ""}}); return r.fulfill({status: a.status, headers: cors, json: await a.json()}); }
      if (u.hostname === "classicrank.com" && u.pathname.startsWith("/api/avatar/")){ avatars.push(u.pathname.slice(12)); return /windia\/alpha|zenith\/gamma/i.test(u.pathname) ? r.fulfill({body: fs.readFileSync(path.join(ROOT, "maker.png")), contentType: "image/png", headers: {"access-control-allow-origin": "*"}}) : r.fulfill({status: 404, body: "", headers: {"access-control-allow-origin": "https://classicrank.com"}}); }   // their real "not found" has no CORS header, so fetch throws (Playwright adds one when it is left out)
      if (u.hostname === "classicrank.com" && u.pathname.startsWith("/api/v1/characters/")) return crDown ? r.abort() : r.fulfill({status: 404, json: {error: {status: 404}}, headers: {"access-control-allow-origin": "*"}});
      hosts.push(u.hostname); return r.abort(); });
    const p = await c.newPage(); p.on("pageerror", e => { throw e; });
    await p.goto("https://damagecheck.it/admin.html"); await p.evaluate(t => { localStorage.setItem("dc_admin_v1", t); localStorage.setItem("msacc-fire-ice-v4", "mine"); }, T);
    await p.goto("https://damagecheck.it/admin.html#ranking"); await p.reload();
    await p.waitForFunction(() => document.querySelector("#rank") && document.querySelector("#rstate").textContent === "" && /character pages/.test(document.querySelector("#rfill").textContent), null, {timeout: 25000});
    const names = () => p.locator("#rank .fold").allInnerTexts(), scores = await p.locator("#rank tr.click td:nth-child(4)").allInnerTexts();
    console.log(n, await names(), scores);
    assert.equal(scores[3], "–"); const S = scores.slice(0, 3).map(x => +x.replace(/,/g, "")); assert(S.every(x => x > 0) && S[0] > S[1] && S[1] > S[2]); assert.equal((await names())[3], "Delta<b>");
    assert.deepEqual(await p.evaluate(() => [localStorage.getItem("msacc-fire-ice-v4"), localStorage.getItem("dc_newuser"), sessionStorage.length, document.querySelectorAll("iframe").length]), ["mine", null, 0, 0]);   // your own data untouched, no Debug view left
    assert(!hosts.includes("gc.zgo.at"));
    // priorities: job, then level: equal jobs are ordered by level; without a value = last
    await p.selectOption('[data-p="0"]', "job"); assert.equal(await p.inputValue('[data-p="1"]'), "level");
    assert.deepEqual(await names(), ["ALPHA", "Gamma", "Beta", "Delta<b>"]);
    await p.click('[data-pd="1"]'); assert.deepEqual(await names(), ["ALPHA", "Beta", "Gamma", "Delta<b>"]);
    // taking a criterion that stands elsewhere swaps the two
    await p.selectOption('[data-p="1"]', "job"); assert.deepEqual([await p.inputValue('[data-p="0"]'), await p.inputValue('[data-p="1"]')], ["level", "job"]);
    await p.selectOption('[data-p="1"]', ""); await p.selectOption('[data-p="1"]', "level"); assert.deepEqual([await p.inputValue('[data-p="0"]'), await p.inputValue('[data-p="1"]')], ["level", ""]);
    // a column heading: priority 1, again: the other way round. Equal level: EXP %, unknown last
    await p.click('[data-rk="magic"]'); await p.click('[data-rk="level"]'); assert.deepEqual(await names(), ["Gamma", "ALPHA", "Beta", "Delta<b>"]);   // Delta: something is wrong with it, so always at the bottom
    await p.click('[data-rk="level"]'); assert.deepEqual((await names()).slice(2), ["Gamma", "Delta<b>"]);
    await p.reload(); await p.waitForSelector("#rank table"); assert.equal(await p.inputValue('[data-p="0"]'), "level");   // remembered
    await p.waitForFunction(() => document.querySelector("#rstate").textContent === "", null, {timeout: 25000}); await p.click('[data-rk="score"]');
    await p.click('tr[data-char="ALPHA"] .fold'); await p.waitForSelector(".more .grid"); await p.waitForTimeout(400);
    const t = await p.locator(".more").innerText(); for (const x of ["Maple Wagner", "Old Raggedy Cape", "Scanned", "Items (", "Player", "1294 / 1294", "Weapon Def", "Scans (2)", "Windia"]) assert(t.includes(x), x);
    // the picture: from ClassicRank in the row and the opened row, and a fresh one with the button; without a known world both are asked
    assert.equal(await p.locator('tr[data-char="ALPHA"] .pic img').count(), 1); assert.equal(await p.locator('tr[data-char="Gamma"] .pic img').count(), 0); let at = avatars.length;
    await p.click(".rpic button"); await p.waitForFunction(() => /✓/.test(document.querySelector(".rpic").textContent)); assert.deepEqual(avatars.slice(at), ["windia/ALPHA"]); assert(await p.evaluate(() => [...document.querySelectorAll('tr[data-char="ALPHA"] .pic img, .rpic img')].every(i => i.src.startsWith("blob:"))));
    await p.click('tr[data-char="Gamma"] .fold'); await p.waitForSelector('tr[data-char="Gamma"] + .more .rpic button'); at = avatars.length; await p.click('tr[data-char="Gamma"] + .more .rpic button'); await p.waitForSelector('tr[data-char="Gamma"] .pic img'); assert.deepEqual(avatars.slice(at), ["windia/Gamma", "zenith/Gamma"]); await p.click('tr[data-char="Gamma"] .fold');
    // a character ClassicRank doesn't have is something else than ClassicRank being down
    const D = 'tr[data-char="Delta<b>"]'; await p.click(D + " .fold"); for (const [down, text] of [[false, /doesn't have this character/], [true, /Couldn't reach/]]){ crDown = down; await p.click(D + " + .more .rpic button"); await p.waitForFunction(([d, t]) => new RegExp(t).test(document.querySelector(d + " + .more .rpic").textContent), [D, text.source]); }
    crDown = false; await p.click(D + " .fold");
    await p.click('[data-rk="magic"]'); await p.waitForSelector(".more .grid"); assert.equal(await p.locator(".more").count(), 1);   // stays open in another order
    if (OUT) await p.screenshot({path: `${OUT}/${n}.png`});
    await p.click('tr[data-char="ALPHA"]'); assert.equal(await p.locator(".more").count(), 0);
    // something wrong: a red triangle with the reason, no place in the ranking, and the values can be corrected here
    if (n === "pc"){ assert.equal(await p.locator('tr[data-char="Delta<b>"] td').first().innerText(), "–"); assert(await p.locator('tr[data-char="Delta<b>"] .tri').getAttribute("title"));
      await p.click('tr[data-char="Delta<b>"] .fold'); await p.waitForSelector(".fixf"); assert(/Doesn't count/.test(await p.locator(".more").innerText())); if (OUT){ await p.locator(".more").scrollIntoViewIfNeeded(); await p.screenshot({path: `${OUT}/${n}-driehoekje.png`}); }
      await p.selectOption('.fixf [name="job"]', "cleric"); for (const [k, v] of [["int", "300"], ["accuracy", "120"], ["magic", "250"]]) await p.fill(`.fixf [name="${k}"]`, v); await p.click("[data-fixsave]");
      await p.waitForFunction(() => !document.querySelector("#rank .tri") && document.querySelector("#rstate").textContent === "", null, {timeout: 25000}); assert.equal((await names()).length, 4);
      await p.click('tr[data-char="Delta<b>"] .fold'); await p.waitForSelector(".fix summary"); await p.click(".fix summary"); await p.click("[data-fixundo]"); await p.waitForSelector("#rank .tri"); await p.waitForFunction(() => document.querySelector("#rstate").textContent === "", null, {timeout: 25000});
    } else if (OUT){ await p.click('tr[data-char="Delta<b>"] .fold'); await p.waitForSelector(".fixf"); await p.locator(".fixf").scrollIntoViewIfNeeded(); await p.screenshot({path: `${OUT}/${n}-driehoekje.png`}); await p.click('tr[data-char="Delta<b>"] .fold'); }
    // pages without a gear score get one by themselves
    for (let i = 0; i < 40 && !(await db.prepare("SELECT score FROM chars WHERE name = 'beta'").first()).score; i++) await p.waitForTimeout(500);
    assert((await db.prepare("SELECT score FROM chars WHERE name = 'beta'").first()).score > 1000); assert(/2 character pages/.test(await p.locator("#rfill").innerText()));
    // the button: what is left is taken over with a moving "x of y", names it couldn't place are listed, gear scores go along
    await db.prepare("DELETE FROM chars WHERE name = 'beta'").run(); await p.evaluate(() => { window.__t = []; new MutationObserver(() => { const x = document.querySelector(".fill b"); if (x && __t.at(-1) !== x.textContent) __t.push(x.textContent); }).observe(document.querySelector("#rfill"), {childList: true, subtree: true}); });
    await p.click("#rgo"); assert(await p.locator("#rgo").isDisabled()); await p.waitForFunction(() => /Done|Stopped/.test(document.querySelector(".fill").textContent), null, {timeout: 25000}); const steps = await p.evaluate(() => __t), ft = await p.locator(".fill").innerText();
    assert(steps.includes("0 of 2 characters"), steps.join("|")); assert(/Done: 1 new pages, 1 without a page, 1 gear scores/.test(ft), ft); assert(/Another level or job on ClassicRank: gamma/.test(ft), ft); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (OUT) await p.screenshot({path: `${OUT}/${n}-fill.png`});
    await db.prepare("UPDATE chars SET score = NULL WHERE name = 'beta'").run();
    await c.close();
  }
  await b.close(); await mf.dispose(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
