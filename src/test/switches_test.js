// Admin page switches: both Workers against a throwaway database. Needs miniflare@3 (npm i miniflare@3); run: node src/test/switches_test.js
const {Miniflare} = require("miniflare"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const src = f => fs.readFileSync(path.join(__dirname, "..", f, "worker.js"), "utf8");
(async () => {
  const w = (name, f, bindings) => ({name, modules: true, script: src(f), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings});
  const mf = new Miniflare({workers: [w("auth", "auth", {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", CLAUDE_BANNER_TOKEN: "x"}), w("relay", "relay", {WA_PHONE: "x", WA_KEY: "x"})]});
  const db = await mf.getD1Database("DB", "auth"), auth = await mf.getWorker("auth"), relay = await mf.getWorker("relay"), O = {Origin: "https://damagecheck.it"};
  for (const q of fs.readFileSync(path.join(__dirname, "../auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const tok = n => n.repeat(30), add = async (id, t) => { await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'T', 0, 1)").bind(id).run();
    await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(t).digest("base64url"), id, Date.now() + 1e6).run(); };
  await add("11111", tok("a")); await add("22222", tok("b")); await add("33333", tok("c"));
  const call = async (p, t, body) => (await auth.fetch("https://a" + p, {method: body ? "POST" : "GET", headers: {...O, Authorization: "Bearer " + t}, body: body && JSON.stringify(body)})).json();
  const off = async () => (await (await auth.fetch("https://a/online", {headers: O})).json()).off.filter(k => k !== "style-6");   // button 4 starts off: styles_test.js
  const sw = (k, on, t = tok("a")) => call("/admin/action", t, {action: "switch", k, on});
  const scan = async () => (await relay.fetch("https://r/", {method: "POST", headers: O, body: JSON.stringify({data: {source: "pc", form: {}}, photos: ["iVBORAAA"]})})).json();

  assert.deepEqual(await off(), []);
  assert((await call("/admin/switches", tok("a"))).switches.every(s => s.on));
  assert((await call("/admin/switches", tok("a"))).switches.every(s => s.topic));   // each one stands under a topic on the page
  assert.equal((await scan()).error, "relay not set up");          // on: goes on to save it
  for (const k of ["scans", "whatsapp", "test-drops"]) assert((await sw(k, false)).ok);
  assert((await sw("scans", false)).ok);                            // twice is fine
  assert.deepEqual((await off()).sort(), ["scans", "test-drops", "whatsapp"]);
  assert.deepEqual(await scan(), {ok: true, id: null, task: "off"});
  assert.equal((await (await relay.fetch("https://r/note", {method: "POST", headers: O, body: JSON.stringify({note: "hi"})})).json()).whatsapp, "off");
  assert.equal((await call("/admin/switches", tok("a"))).switches.find(s => s.k === "scans").on, false);
  assert((await sw("scans", true)).ok); assert.equal((await scan()).error, "relay not set up");
  assert(!(await sw("nope", false)).ok); assert(!(await sw("scans", "false")).ok);
  await db.prepare("INSERT INTO admins (id, name) VALUES ('22222', 'T')").run();
  assert.match((await sw("scans", false, tok("b"))).error, /owner/);  // an admin can look, not switch
  assert.equal((await call("/admin/switches", tok("b"))).owner, false);
  assert.equal((await call("/admin/switches", tok("c"))).error, "not allowed");
  // the counts are kept for 5 minutes, the switches never
  const scans = async () => (await call("/online", tok("a"))).scans; assert.equal(await scans(), 0);
  await db.prepare("INSERT INTO reports (id, kind) VALUES ('r1', 'stats')").run(); assert.equal(await scans(), 0);
  await db.prepare("UPDATE hub86 SET t = t - 300001 WHERE k = 'online'").run(); assert.equal(await scans(), 1);
  console.log("switches ok"); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
