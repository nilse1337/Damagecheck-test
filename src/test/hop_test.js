// Your login goes along between damagecheck.it and party-finder.it (hop.html, auth.js, "hop" in auth/worker.js), under the real addresses. Needs miniflare@3; run: node src/test/hop_test.js <folder with the built site>
const {chromium} = require("playwright"), {Miniflare} = require("miniflare"), assert = require("assert"), crypto = require("crypto"), fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "../.."), R = process.argv[2] || ROOT;
const DC = "https://damagecheck.it", PF = "https://party-finder.it", A = "https://damagecheck-auth.damagecheck.workers.dev", mime = {html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2"};
(async () => {
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(ROOT, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, outboundService: async () => new (require("miniflare").Response)("{}", {status: 404}), bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "1"}});
  const db = await mf.getD1Database("DB"), sha = s => crypto.createHash("sha256").update(s).digest("base64url"), T = "t".repeat(43);
  for (const q of fs.readFileSync(path.join(ROOT, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  await db.prepare("INSERT INTO users (id, name, updated, created) VALUES ('22222', 'Ann', 0, 1)").run(); await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, '22222', ?)").bind(sha(T), Date.now() + 1e9).run();
  // the Worker: a code works once, not after a minute, and is no login itself
  const hop = async (o, code, tok) => { const r = await mf.dispatchFetch(A + "/hop", {method: "POST", headers: {Origin: o, ...(tok ? {Authorization: "Bearer " + tok} : {})}, body: JSON.stringify({code})}); return {st: r.status, ...await r.json()}; };
  const c = (await hop(DC, "", T)).code; assert.equal(c.length, 43); assert.equal((await hop("https://evil.it", c)).st, 403); assert.equal((await hop(DC, "", c)).ok, false); assert.equal((await hop(DC, "", "hop:" + sha(c))).ok, false);
  const t2 = (await hop(PF, c)).token; assert.equal(t2.length, 43); assert.notEqual(t2, T); assert.equal((await hop(PF, c)).ok, false); assert((await hop(PF, "", t2)).code);
  const old = (await hop(DC, "", T)).code; await db.prepare("UPDATE sessions SET expires = 1 WHERE hash = ?").bind("hop:" + sha(old)).run(); assert.equal((await hop(PF, old)).ok, false);
  // the pages
  const W = (await import("data:text/javascript," + encodeURIComponent(fs.readFileSync(path.join(ROOT, "src/partysite/worker.js"), "utf8")))).default;
  const file = u => { const f = path.join(R, u.pathname.endsWith("/") ? u.pathname + "index.html" : u.pathname); return fs.existsSync(f) ? new Response(fs.readFileSync(f), {headers: {"Content-Type": mime[f.split(".").pop()] || "application/octet-stream"}}) : new Response("", {status: 404}); };
  globalThis.fetch = async x => file(new URL(x));
  const b = await chromium.launch(), x = await b.newContext({viewport: {width: 1360, height: 900}}), p = await x.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
  await x.route("**/*", async r => { const q = r.request(), u = new URL(q.url()); let a;
    if (u.origin === A){ const h = {...q.headers()}; delete h.host; const m = await mf.dispatchFetch(u.href, {method: q.method(), headers: h, body: q.postData() || undefined, redirect: "manual"}); return r.fulfill({status: m.status, headers: Object.fromEntries(m.headers), body: Buffer.from(await m.arrayBuffer())}); }
    if (u.origin === DC) a = file(u); else if (u.origin === PF) a = await W.fetch(new Request(u.href)); else return r.abort();
    if (a.status === 302) return r.fulfill({contentType: "text/html", body: `<script>location.replace(${JSON.stringify(a.headers.get("Location"))})</script>`});
    return r.fulfill({status: a.status, headers: Object.fromEntries(a.headers), body: Buffer.from(await a.arrayBuffer())}); });
  const ev = async f => { for (let i = 0; ; i++) try { return await p.evaluate(f); } catch(e){ if (i > 4 || !/context was destroyed/.test(e.message)) throw e; await p.waitForLoadState(); } };   // the page may load again by itself with your account's character
  const tok = () => ev(() => (JSON.parse(localStorage.getItem("dc_auth_v1") || "null") || {}).token || ""), link = async href => { await p.evaluate(h => { const a = document.createElement("a"); a.href = h; a.id = "tl"; document.body.append(a); a.click(); }, href); };
  await p.goto(DC + "/privacy/"); await p.evaluate(t => { localStorage.setItem("dc_auth_v1", JSON.stringify({token: t, user: {id: "22222", name: "Ann", avatar: ""}})); }, T);
  await p.goto(DC + "/"); await p.locator("#siteBtn").waitFor(); await link("party-finder/#windia"); await p.waitForURL(u => u.origin === PF && u.pathname === "/", {timeout: 15e3}); await p.locator("#pf-send").waitFor(); assert.match(p.url(), /#windia/);
  const t3 = await tok(); assert.equal(t3.length, 43); assert.notEqual(t3, T); await p.waitForFunction(() => { const b = document.querySelector("#pf-send"); return b && !/Log in/.test(b.textContent); });
  // back, to a page of its own: the login there is still the first one
  await p.waitForTimeout(1500); await link("privacy/"); await p.waitForURL(DC + "/privacy/"); assert.equal(await tok(), T);
  await p.evaluate(() => localStorage.clear()); await p.goto(PF + "/"); await p.locator("#pf-send").waitFor(); await p.waitForTimeout(1500); await link("https://damagecheck.it/privacy/#x"); await p.waitForURL(DC + "/privacy/#x"); const t4 = await tok(); assert(t4 && t4 !== T && t4 !== t3);
  // from somewhere else the code does nothing; logged out it is a plain link
  await p.goto(PF + "/hop.html"); await p.evaluate(() => localStorage.clear()); const c2 = (await hop(DC, "", T)).code; await x.route("https://evil.it/**", r => r.fulfill({contentType: "text/html", body: `<a href="${PF}/hop.html#${c2}/">x</a>`})); await p.goto("https://evil.it/"); await p.locator("a").click(); await p.waitForURL(PF + "/"); await p.locator("#pf-send").waitFor(); assert.equal(await tok(), "");
  await link("https://damagecheck.it/privacy/"); await p.waitForURL(DC + "/privacy/"); assert.deepEqual(errs, []);
  // Maple Leaf, the logo or logged out: party-finder/ on damagecheck.it goes on by itself, but not when you come from outside
  await p.evaluate(() => localStorage.clear()); await link("/party-finder/#windia"); await p.waitForURL(PF + "/#windia*"); await p.locator("#pf-send").waitFor(); assert.equal(await tok(), "");
  await p.goto(DC + "/party-finder/"); await p.locator("#pf-send").waitFor(); assert.equal(new URL(p.url()).origin, DC); await p.locator("body > header .title").click(); await p.waitForURL(u => u.origin === PF); await p.locator("#pf-send").waitFor();
  await p.goto(DC + "/privacy/"); await p.evaluate(t => localStorage.setItem("dc_auth_v1", JSON.stringify({token: t})), T); await link("/party-finder/"); await p.waitForURL(u => u.origin === PF && u.pathname === "/"); assert.equal((await tok()).length, 43); assert.deepEqual(errs, []);
  // logged out with a scanned character: asked once, No is remembered for that scan, Yes puts it here
  const chr = lv => p.evaluate(lv => { localStorage.removeItem("dc_auth_v1"); localStorage.setItem("msacc-fire-ice-v4", JSON.stringify({charName: "A<b>/é", level: lv, charImported: lv, char: {}})); localStorage.setItem("msacc-history-v1", JSON.stringify({snaps: [{id: "s" + lv, t: lv, name: "A<b>/é", lv, st: {atkMin: 1, atkMax: 2}, gear: {}, pic: "p1"}], pics: {}})); }, lv);
  const here = () => ev(() => (JSON.parse(localStorage.getItem("msacc-fire-ice-v4") || "null") || {}).level), go = async lv => { await p.goto(DC + "/privacy/"); await chr(lv); await link("/party-finder/#windia"); };
  await p.goto(PF + "/drops.json"); await p.evaluate(() => localStorage.clear()); await go(41);   // cleared on a file: the page itself could still write your login back
  await p.locator("#no").waitFor(); assert.equal(await p.locator("main p").textContent(), "A<b>/é, level 41"); assert.equal(await p.evaluate(() => location.hash), ""); if (process.env.SHOT) await p.screenshot({path: process.env.SHOT}); await p.click("#no"); await p.locator("#pf-send").waitFor(); assert.notEqual(await here(), 41);
  await go(41); await p.locator("#pf-send").waitFor(); await go(42); await p.click("#yes"); await p.locator("#pf-send").waitFor(); assert.match(p.url(), /#windia/); assert.equal(await here(), 42); assert(await p.evaluate(() => JSON.parse(localStorage.getItem("msacc-history-v1")).snaps.some(s => s.id === "s42")));
  await go(42); await p.locator("#pf-send").waitFor(); assert.deepEqual(errs, []);
  await b.close(); await mf.dispose(); console.log("hop ok");
})().catch(e => { console.log(e); process.exit(1); });
