// The account page in the admin: the buttons that open its parts, and giving or taking achievements and unlocking borders, up to what the player then sees on the site. Against a throwaway database.
// Needs miniflare@3 and playwright, and a built index.html; run: node src/test/adminunlock_test.js [screenshot folder]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), OUT = process.argv[2], src = f => fs.readFileSync(path.join(R, f), "utf8");
(async () => {
  // the names on the admin page are those of the site
  const adm = src("admin.html"), cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a))), [AM, AB] = new Function(cut(adm, "const MEDALS =", "const RANKS =") + "return [MEDALS, BORDERS];")();
  const [SM, SF, SS] = new Function(cut(src("src/medals.js"), "const MEDALS = [", "const CR_TOP") + src("src/frames.js") + "return [MEDALS, FRAMES, FRAME_SETS];")();
  assert.deepEqual(AM, SM.map(m => [m.k, m.n, String(m.at.length)])); assert.deepEqual(AB, SS.map(([t, L]) => [t, L.map(k => [k, SF.find(f => f.k === k).n])]));

  const mf = new Miniflare({modules: true, script: src("src/auth/worker.js"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111"}}), db = await mf.getD1Database("DB");
  const T = {11111: "a".repeat(30), 22222: "b".repeat(30), 33333: "c".repeat(30), 44444: "d".repeat(30)};
  for (const q of src("src/auth/schema.sql").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const S = {charName: "Testje", level: 42, charImported: 1, char: {job: "hunter", str: 30, dex: 180, int: 4, luk: 4}, gear: {}}, t = Date.now() - 9e5;
  for (const id in T){ await db.prepare("INSERT INTO users (id, name, updated, created, data) VALUES (?, 'T', 1, 1, ?)").bind(id, id === "22222" ? JSON.stringify({v: 1, S, H: {snaps: [{id: "s1", t, name: "Testje", lv: 41, job: "hunter", why: "Stats updated"}], pics: {}}}) : null).run();
    await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(T[id]).digest("base64url"), id, Date.now() + 1e7).run(); }
  const call = async (p, body, id) => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + T[id]}, body: body && JSON.stringify(body)})).json();
  const act = (x, who = 11111) => call("/admin/action", {id: "22222", ...x}, who);
  await db.prepare("INSERT INTO admins (id, name, by, t) VALUES ('33333', 'x', 'x', 1)").run();
  assert.equal((await call("/medals", {ev: {}, got: {}}, 44444)).fix, null);
  // who may, and what is refused
  assert.equal((await act({action: "medal", k: "day", rank: 1}, 22222)).error, "not allowed"); assert.match((await act({action: "medal", k: "day", rank: 1, id: "11111"}, 33333)).error, /owner/); assert.equal((await act({action: "medal", k: "day", rank: 1, id: "99999"})).error, "no account");
  for (const x of [{action: "medal", k: "day", rank: 5}, {action: "medal", k: "<b>", rank: 1}, {action: "border", k: "gold"}]) assert.equal((await act(x)).error, "bad request");
  // the earned ranks stay as they are, whatever an admin changes; the player can't send a fix along
  await call("/medals", {ev: {border: ["gold"]}, got: {day: [t, t + 1], idea: [t]}, frame: "gold", rowT: 5}, 22222);
  assert.deepEqual((await act({action: "medal", k: "day", rank: 1})).fix.max, {day: 1}); assert.deepEqual((await act({action: "medal", k: "alts", rank: 3})).fix.min, {alts: 3}); assert.deepEqual((await act({action: "medal", k: "day", rank: 2})).fix.max, {});
  let m = await call("/medals", {got: {day: [t, t + 1]}, fix: {min: {top: 4}}}, 22222); assert.deepEqual([m.medals.got.day.length, m.medals.got.alts, m.fix], [2, undefined, {min: {alts: 3}, max: {}, give: []}]);
  // the public API: only with a login, and found back on the account that asked
  const ask = {name: "Guild site", link: "https://example.com/", what: "Scores of our guild"}; for (const h of [{}, {Authorization: "Bearer " + "z".repeat(30)}]) assert.equal((await mf.dispatchFetch("https://a/apikey", {method: "POST", headers: {Origin: "https://damagecheck.it", ...h}, body: JSON.stringify(ask)})).status, 401);
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM suggestions").first()).n, 0); assert((await call("/apikey", {...ask, user: "44444", uname: "x"}, 22222)).ok); const req = (await call("/admin/user?id=22222", null, 11111)).requests[0]; assert.deepEqual([req.user, req.uname, req.topic], ["22222", "T", "api"]);
  assert((await act({action: "medal", k: "alts", rank: 0})).ok); console.log("worker ok");

  const b = await chromium.launch(), mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2"};
  const ctx = async (o, key, id, val = T[id]) => { const c = await b.newContext({...o, deviceScaleFactor: 2}); c.setDefaultTimeout(15000); c.on("weberror", e => { console.log("ERR", e.error().message); process.exitCode = 1; });
    await c.route("**/*", async r => { const q = r.request(), u = new URL(q.url()), f = path.join(R, u.pathname === "/" ? "index.html" : u.pathname);
      if (u.hostname.startsWith("damagecheck-auth")){ if (q.method() === "OPTIONS") return r.fulfill({status: 204, headers: {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*"}});
        const x = await mf.dispatchFetch(q.url(), {method: q.method(), headers: {Origin: "https://damagecheck.it", Authorization: q.headers().authorization || ""}, body: q.postData() || undefined}); return r.fulfill({status: x.status, body: await x.text(), headers: {"Access-Control-Allow-Origin": "*", "Content-Type": "application/json"}}); }
      return u.hostname === "damagecheck.it" && fs.existsSync(f) ? r.fulfill({body: fs.readFileSync(f), contentType: mime[f.split(".").pop()] || "application/octet-stream"}) : r.abort(); });
    await c.addInitScript(([k, v]) => { try { localStorage.setItem(k, v); } catch (e) {} }, [key, val]); return c; };
  const PC = {viewport: {width: 1440, height: 900}}, TEL = {viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true};
  for (const [n, o] of [["pc", PC], ["tel", TEL]]){
    const c = await ctx(o, "dc_admin_v1", 11111), p = await c.newPage(), shot = async x => { await p.waitForTimeout(400); if (OUT) await p.screenshot({path: `${OUT}/${n}-${x}.png`}); }, open = () => p.locator('main section:visible').evaluateAll(L => L.map(s => s.id)), sec = k => p.click(`[data-sec="${k}"]`);
    await p.goto("https://damagecheck.it/admin.html#user=22222"); await p.waitForSelector("#secs"); assert.deepEqual(await open(), []); await shot("dicht");
    for (const k of await p.locator("[data-sec]").evaluateAll(L => L.map(x => x.dataset.sec))){ await sec(k); assert.deepEqual(await open(), ["sec-" + k]); }
    await p.click("[data-secup]:visible"); await p.waitForFunction(() => !document.querySelector("main section:not([hidden])"));   // the Close button, and a second click on its own button
    await sec("history"); await sec("history"); await p.waitForFunction(() => !document.querySelector("main section:not([hidden])"));
    await p.click('[data-a="edit"]'); await p.waitForSelector("#edit .ed"); assert.deepEqual(await open(), ["sec-char"]);
    await sec("medals"); assert.match(await p.innerText("#medals"), n === "pc" ? /Borders \(1 of 35 unlocked\)\s*Selected: Golden crown/ : /Borders \(3 of 35 unlocked\)\s*Selected: Golden crown/); assert.match(await p.innerText("#medals .sel"), /Golden crown\s*Selected/); assert.equal(await p.locator("[data-bgive]").count(), 34); assert.equal(await p.locator('[data-bgive="gold"]').count(), 0);   // no button at the one the player chose
    assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (n === "pc"){
      const wait = () => p.waitForFunction(() => !document.querySelector("#medals :disabled")), rank = async (k, v) => { await p.selectOption(`[data-mrank="${k}"]`, v); await wait(); };
      await rank("alts", "Gold"); await rank("day", "None"); for (const k of ["tiger", "slime", "xmas", "xmas"]){ await p.click(`[data-bgive="${k}"]`); await wait(); }   // Christmas: unlocked and locked again
      assert.match(await p.innerText("#medals"), /Slime\s*Unlocked · by admin\s*Lock again/); assert.match(await p.innerText("#medals"), /Christmas\s*Locked\s*Unlock/);
      await shot("achievements"); if (OUT) await p.locator("#medals .unl").nth(1).screenshot({path: `${OUT}/pc-borders.png`});
      await p.reload(); await sec("log"); assert.match(await p.innerText("#sec-log"), /Regular: none/); assert.match(await p.innerText("#sec-log"), /Slime: unlocked/);
    } else await shot("achievements");
    await sec("api"); const api = s => p.waitForFunction(s => ((document.querySelector("#sec-api > .card > p") || {}).textContent || "").startsWith(s), s);
    if (n === "pc"){ await api("asked for"); await p.click("#sec-api .req summary"); assert.match(await p.innerText("#sec-api .req"), /Discord account T · id 22222 · open in Discord/); assert(!/Guild site/.test(await p.locator("#sec-requests").textContent())); await shot("api");
      await p.click('#sec-api [data-st="accepted"]'); await api("approved, key not made yet"); assert((await call("/apikey", {make: true}, 22222)).key); await p.reload(); await sec("api"); await api("in use"); await p.click("#sec-api .req summary"); await shot("api-sleutel"); await p.click('#sec-api [data-st="declined"]'); await api("declined"); }
    else { await api("declined"); await shot("api"); }
    if (n === "pc"){ await p.goto("https://damagecheck.it/admin.html#user=33333"); await p.waitForSelector("#acts"); await sec("medals"); assert.equal(await p.locator("#medals .unl:last-child .no, [data-bgive]").count(), 0); }   // an admin has every border
    await c.close();
  }
  console.log("admin page ok");

  // the player: Full roster given, Regular held back (also after it is earned again), the golden crown still on, and a notice for each border unlocked for them
  const c = await ctx(PC, "dc_auth_v1", 22222, JSON.stringify({token: T[22222], user: {id: "22222", name: "T"}})), p = await c.newPage();
  await p.goto("https://damagecheck.it/#profile"); await p.waitForFunction(() => (JSON.parse(localStorage.getItem("dc_medals_v1") || "{}").fix || {}).min); await p.reload(); await p.waitForTimeout(2500);
  const names = await p.innerText("#profMedals"); assert.match(names, /Full roster\s*Gold/i); assert(!/Regular/.test(names), names); assert.equal(await p.locator("#charbar.framed").count(), 1);
  for (const x of ["Tiger", "Slime"]) await p.locator(".medpop.gift.on", {hasText: `You unlocked the ${x} border`}).waitFor({timeout: 30000}); await p.click('#profMedals [data-medals="borders"]'); await p.waitForSelector("#medalModal.open");
  const box = p.locator("#medalBody .fcard", {hasText: "Secret"}); assert.match(await box.innerText(), /Tiger\s*Click to wear/); await box.locator("[data-frame]").click(); await p.waitForFunction(() => document.querySelector("#charbar").dataset.frame === "tiger");
  console.log("site ok"); await b.close(); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
