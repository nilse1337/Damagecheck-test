// Suggestions → admin Requests → one thank-you, against a throwaway database. Needs miniflare@3 (npm i miniflare@3); run: node src/test/suggestions_test.js
const {Miniflare} = require("miniflare"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
(async () => {
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(__dirname, "../auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111"}});
  const db = await mf.getD1Database("DB");
  for (const q of fs.readFileSync(path.join(__dirname, "../auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  const A = "a".repeat(30), B = "b".repeat(30);
  for (const [id, t] of [["11111", A], ["22222", B]]){ await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, 'T', 0, 1)").bind(id).run();
    await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(t).digest("base64url"), id, Date.now() + 1e6).run(); }
  const call = async (p, body, t, ip = "1") => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: "https://damagecheck.it", "CF-Connecting-IP": ip, ...(t ? {Authorization: "Bearer " + t} : {})}, body: body && JSON.stringify(body)})).json();
  const judge = (request, x) => call("/admin/action", {action: "request", request, ...x}, A), open = async (ids, t) => (await call("/thanks", {ids}, t)).thanks;

  const anon = (await call("/suggest", {msg: "The scanner misreads my screenshot", char: "Foo"})).id, mine = (await call("/suggest", {msg: "Please show drops for every monster", char: "Foo"}, B)).id;
  const other = (await call("/suggest", {msg: "Something else entirely", user: "22222", discord: {id: "22222"}}, null, "2")).id;   // claims an account: ignored
  let R = (await call("/admin/requests", null, A)).requests, by = id => R.find(r => r.id === id);
  assert.deepEqual([anon, mine, other].map(i => by(i).topic), ["scanner", "monsters", "other"]);
  assert.deepEqual([anon, mine, other].map(i => by(i).user), [null, "22222", null]);
  assert.equal((await call("/admin/users", null, A)).requests, 3);
  assert.equal((await call("/admin/requests", null, B)).error, "not allowed");
  // the account's profile has its own suggestions and admin log; the list has its last stat window scan (item reports don't count)
  for (const [id, kind, t] of [["r1", "stats", 50], ["r2", "stats", 90], ["r3", "item", 99]]) await db.prepare("INSERT INTO reports (id, user, kind, t) VALUES (?, '22222', ?, ?)").bind(id, kind, t).run();
  assert.deepEqual((await call("/admin/users", null, A)).users.map(u => [u.id, u.scan]).sort(), [["11111", null], ["22222", 90]]);
  await call("/admin/action", {action: "unban", id: "22222"}, A);
  const prof = await call("/admin/user?id=22222", null, A); assert.deepEqual(prof.requests.map(r => r.id), [mine]); assert.deepEqual(prof.audit.map(x => [x.action, x.by]), [["unban", "T"]]);
  // the site style an account uses: from its own calls, last one wins, nonsense is ignored
  for (const st of ["9", "10", "11", "x"]) await call("/me?style=" + st, null, B);
  assert.equal((await call("/admin/user?id=22222", null, A)).user.style, "10"); assert.deepEqual((await call("/admin/users", null, A)).users.map(u => [u.id, u.style]).sort(), [["11111", null], ["22222", "10"]]);
  assert.deepEqual(await open([anon, mine], B), []);                                  // not judged yet
  for (const id of [anon, mine]) assert((await judge(id, {status: "accepted"})).ok);
  assert((await judge(other, {status: "declined"})).ok);
  assert.deepEqual(await open([]), []);                                               // a stranger sees nothing
  assert.deepEqual(await open([anon, other]), [anon]);                                // the sending browser; declined = nothing
  assert.deepEqual(await open([], B), [mine]);                                        // the account, from any device
  await call("/thanks", {seen: [mine, other]});
  assert.deepEqual(await open([mine], B), []);                                        // once
  assert((await judge(mine, {status: "new"})).ok); assert((await judge(mine, {status: "accepted"})).ok);
  assert.deepEqual(await open([mine], B), []);                                        // accepted again: still once
  assert((await judge(anon, {topic: "design"})).ok); assert(!(await judge(anon, {topic: "x"})).ok); assert(!(await judge(anon, {status: "x"})).ok); assert(!(await judge("nope", {status: "new"})).ok);
  assert.equal((await call("/suggest", {msg: "short"})).error, "no message");
  for (let i = 0; i < 3; i++) assert((await call("/suggest", {msg: "Another suggestion " + i})).ok);
  assert.equal((await call("/suggest", {msg: "One suggestion too many"})).error, "too many");
  await mf.dispatchFetch("https://a/account", {method: "DELETE", headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + B}});
  R = (await call("/admin/requests", null, A)).requests; assert.equal(by(mine).user, null); assert.equal(by(mine).char, null);
  console.log("suggestions ok"); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
