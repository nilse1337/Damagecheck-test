// Admin: a page whose answer (or error) comes in late may not draw over the page that was opened after it.
// Needs playwright; run: node src/test/adminstale_test.js [other admin.html]
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path");
const F = process.argv[2] || path.join(__dirname, "../../admin.html"), H = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Content-Type": "application/json"};
const A = {"/me": {user: {id: "11111", name: "T"}, admin: true}, "/admin/debugscans": {setup: true, scans: []}, "/admin/switches": {owner: true, switches: []}, "/admin/users": {users: [], bans: [], owners: [], admins: []},
  "/admin/user": {user: null, role: "", reports: [], requests: [], audit: []}, "/admin/reports": {reports: []}, "/admin/flagged": {setup: true, flagged: ""}, "/admin/requests": {requests: [], topics: [], qtopics: []}, "/admin/styles": {used: [], off: [], timers: []},
  "/admin/audit": {audit: []}, "/admin/ranking": {chars: []}, "/admin/spots": {ads: [], banners: []}, "/admin/announcements": {list: []}, "/admin/stats": {}, "/admin/noscore": {chars: []}};
(async () => {
  const b = await chromium.launch(), bad = [];
  for (const fail of [false, true]) for (const [tab, call] of Object.entries({scans: "debugscans", users: "users", "user=22222": "user", reports: "reports", ranking: "ranking", flagged: "flagged", requests: "requests", announcements: "announcements", ads: "spots", styles: "styles", actions: "switches", admins: "users", bans: "users", log: "audit", home: "stats"})){
    const to = tab === "log" ? "flagged" : "log", c = await b.newContext(), p = await c.newPage(); let free, asked; const held = new Promise(r => free = r), got = new Promise(r => asked = r);
    await c.addInitScript(() => localStorage.setItem("dc_admin_v1", "x"));
    await c.route("**/*", async r => { const u = new URL(r.request().url());
      if (u.pathname === "/admin.html") return r.fulfill({body: fs.readFileSync(F), contentType: "text/html"}); if (!u.hostname.startsWith("damagecheck-auth")) return r.fulfill({status: 404});
      const late = u.pathname === "/admin/" + call; if (late && r.request().method() === "GET"){ asked(); await held; }
      return r.fulfill({headers: H, body: JSON.stringify(late && fail ? {ok: false, error: "late error"} : {ok: true, ...A[u.pathname]})}); });
    await p.goto("https://damagecheck.it/admin.html#" + tab); await got; await p.evaluate(h => { location.hash = h; }, to); await p.waitForSelector(to === "log" ? ".count" : "pre, .card");
    const was = await p.innerHTML("main"); const back = p.waitForResponse(r => r.url().includes("/admin/" + call)); free(); await back; await p.waitForTimeout(150);
    if (await p.innerHTML("main") !== was) bad.push(tab + (fail ? " (error)" : "")); await c.close(); }
  await b.close(); assert.deepEqual(bad, []); console.log("ok");
})().catch(e => { console.error(e.message); process.exit(1); });
