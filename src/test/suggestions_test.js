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
  // the inbox: only the account's own conversations, only an admin starts one, never for a suggestion without an account
  const box = async (t, body = {}) => call("/inbox", body, t), unread = async t => (await call("/me", null, t)).unread, said = async () => (await box(B)).talks.map(k => [k.id, k.status, k.letters.map(l => l.msg)]);
  const l1 = (await call("/suggest", {msg: "A tip that gets an answer"}, B, "3")).id, l2 = (await call("/suggest", {msg: "A tip that is declined"}, B, "3")).id;
  assert.equal((await judge(anon, {reply: "hi"})).error, "sent without logging in, so there is no inbox");
  assert.equal((await box(B, {to: l1, msg: "hello?"})).error, "no such conversation"); assert.deepEqual(await said(), []);
  assert((await judge(l1, {status: "accepted", reply: "<b>Nice</b>\nidea"})).ok); assert((await judge(l2, {status: "declined", reply: "Not now"})).ok);
  assert.deepEqual(await said(), [[l2, "declined", ["Not now"]], [l1, "accepted", ["<b>Nice</b>\nidea"]]]); assert.equal(await unread(B), 2);
  let K = (await box(B)).talks; assert.deepEqual([Object.keys(K[0]).sort(), Object.keys(K[0].letters[0]).sort()], [["ad", "api", "id", "kofi", "letters", "msg", "status", "t"], ["admin", "fresh", "id", "msg", "t"]]);   // not who wrote it
  assert.equal((await box(null)).error, "not logged in"); assert.deepEqual((await box(A)).talks, []);
  await box(A, {seen: 999}); assert.equal(await unread(B), 2);                         // somebody else can't mark them read, or write in it
  assert.equal((await box(A, {to: l1, msg: "x"})).error, "no such conversation"); assert.equal((await box(B, {to: l1, msg: " "})).error, "no message");
  let th = await call("/thanks", {ids: []}, B); assert.deepEqual([th.thanks, th.letter], [[l1], true]);
  assert.equal((await call("/thanks", {ids: [l1]})).letter, false);                   // logged out: the thank-you, no message
  await box(B, {seen: K[1].letters[0].id}); assert.equal(await unread(B), 1);         // up to the older one
  // writing back: counted for the admin until read
  const todo = async () => (await call("/admin/users", null, A)).requests, before = await todo();
  assert((await box(B, {to: l1, msg: "Thanks!"})).ok); assert.equal(await todo(), before + 1); assert.equal(await unread(B), 1);
  R = (await call("/admin/requests", null, A)).requests; assert.deepEqual(by(l1).letters.map(l => [l.admin, l.msg, !!l.readt]), [[1, "<b>Nice</b>\nidea", true], [0, "Thanks!", false]]);
  assert((await judge(l1, {read: by(l1).letters[1].id})).ok); assert.equal(await todo(), before);
  assert.equal((await judge(l1, {reply: "Welcome"})).letters.length, 3); assert.equal(await unread(B), 2);
  assert((await judge(l2, {drop: by(l2).letters[0].id})).ok); assert.deepEqual((await said()).map(k => k[0]), [l1]);   // taken back
  assert((await judge(l1, {drop: by(l1).letters[1].id})).ok); assert.equal((await said())[0][2].length, 3);             // not the player's own
  for (let i = 0; i < 9; i++) assert((await box(B, {to: l1, msg: "more " + i})).ok); assert.equal((await box(B, {to: l1, msg: "too much"})).error, "too many");
  assert.equal((await judge(l1, {})).error, "bad request");
  assert((await judge(anon, {topic: "design"})).ok); assert(!(await judge(anon, {topic: "x"})).ok); assert(!(await judge(anon, {status: "x"})).ok); assert(!(await judge("nope", {status: "new"})).ok);
  assert.equal((await call("/suggest", {msg: "short"})).error, "no message");
  for (let i = 0; i < 3; i++) assert((await call("/suggest", {msg: "Another suggestion " + i})).ok);
  assert.equal((await call("/suggest", {msg: "One suggestion too many"})).error, "too many");
  // feedback from Quester: its own site and topics, no thank-you, an answer goes to the inbox
  const q1 = (await call("/suggest", {app: "quester", part: "route", msg: "The scanner route is wrong"}, B, "4")).id, q2 = (await call("/suggest", {app: "quester", part: "nope", msg: "Something is not right"}, null, "4")).id;
  const all = await call("/admin/requests", null, A); R = all.requests; assert.deepEqual([q1, q2].map(i => [by(i).site, by(i).topic, by(i).user]), [["quester", "route", "22222"], ["quester", "other", null]]); assert(all.qtopics.some(t => t.k === "route"));
  assert.equal(by(l1).site, "live"); assert((await judge(q1, {topic: "supplies"})).ok); assert(!(await judge(q1, {topic: "design"})).ok); assert(!(await judge(l1, {topic: "route"})).ok);
  assert((await judge(q1, {status: "accepted", reply: "Fixed"})).ok); assert((await judge(q2, {status: "accepted"})).ok); assert(!(await open([q1, q2], B)).some(i => i === q1 || i === q2)); assert((await said()).some(k => k[0] === q1));
  await mf.dispatchFetch("https://a/account", {method: "DELETE", headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + B}});
  R = (await call("/admin/requests", null, A)).requests; assert.equal(by(mine).user, null); assert.equal(by(mine).char, null); assert.deepEqual(by(l1).letters, []);
  console.log("suggestions ok"); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
