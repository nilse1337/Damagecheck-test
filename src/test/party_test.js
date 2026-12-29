// The party finder: the Worker (queueing, requirements, who may do what, what others see), the Discord bot (signature, commands, messages) and the page party-finder/ with the tile.
// Needs miniflare@3 and playwright, and the built index.html in the repo root; run: node src/test/party_test.js [screenshot folder, - = none] [char = only the character block and its scan, party_char.js]
const {Miniflare} = require("miniflare"), {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), OUT = process.argv[2] === "-" ? "" : process.argv[2], mime = {html: "text/html", js: "text/javascript", json: "application/json", webp: "image/webp", png: "image/png", woff2: "font/woff2", css: "text/css"};
(async () => {
  const keys = crypto.generateKeyPairSync("ed25519"), pubHex = keys.publicKey.export({format: "der", type: "spki"}).subarray(-32).toString("hex"), sent = [];
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"},
    bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", DISCORD_BOT_TOKEN: "t", DISCORD_PUBLIC_KEY: pubHex, DISCORD_APP_ID: "99999"},
    outboundService: async q => { const u = new URL(q.url); if (u.hostname !== "discord.com") return new Response("{}", {status: 404}); const b = q.method === "GET" ? null : await q.json(); sent.push([q.method, u.pathname.replace("/api/v10", ""), b]);
      return u.pathname.includes("/channels/404/") ? new Response("{}", {status: 403}) : Response.json({id: u.pathname.endsWith("/@me/channels") ? "dm" + b.recipient_id : "m" + sent.length, channel_id: "777"}); }});
  const db = await mf.getD1Database("DB"), T = {}, P = [["11111", "Owner", 35, "fighter"], ["22222", "Bella", 25, "cleric"], ["33333", "Carl", 22, "thief"], ["44444", "Dora", 28, "hunter"], ["55555", "Emil", 60, "priest"], ["66666", "Fay", 15, "magician"], ["77777", "Gus", 27, "page"]];
  for (const q of fs.readFileSync(path.join(R, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  await mf.dispatchFetch("https://a/online", {headers: {Origin: "https://damagecheck.it"}});
  for (const [id, n, lv, job] of P){ T[n] = id[0].repeat(30); await db.prepare("INSERT INTO users (id, name, updated, created) VALUES (?, ?, 0, 1)").bind(id, "discord-" + n).run();
    await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, ?, ?)").bind(crypto.createHash("sha256").update(T[n]).digest("base64url"), id, Date.now() + 1e8).run();
    await db.prepare("INSERT INTO chars (world, name, shown, level, job, score, t, user, claimed, data, lvby, hide) VALUES ('windia', ?, ?, ?, ?, ?, 1, ?, 1, '{}', 'scan', ?)").bind(n.toLowerCase(), n, lv, job, lv * 100, id, n === "Carl" ? ",score," : null).run(); }
  const call = async (n, b) => (await mf.dispatchFetch("https://a/party" + (b ? "" : "?world=windia"), {method: b ? "POST" : "GET", headers: {Origin: "https://damagecheck.it", ...(n ? {Authorization: "Bearer " + T[n]} : {})}, body: b && JSON.stringify({world: "windia", name: n, ...b})})).json();
  const names = p => p.mem.map(m => m.n).join(), KPQ = {op: "queue", kind: "pq", what: "kpq"}, settle = () => new Promise(r => setTimeout(r, 300)), MAP = "010003061";

  // queueing: the first one gets a party of its own, the fourth makes it ready; too low a level, a second party and someone else's character are refused
  assert.equal((await call(null, KPQ)).error, "not logged in"); assert.match((await call("Fay", KPQ)).error, /needs level 21/); assert.match((await call("Bella", {...KPQ, name: "Carl"})).error, /Scan this character/); assert(!(await call("Bella", {...KPQ, what: "constructor"})).ok);
  assert.equal(names((await call("Bella", {...KPQ, dm: true})).mine), "Bella"); assert.match((await call("Bella", KPQ)).error, /already/); assert.equal(names((await call("Carl", KPQ)).mine), "Bella,Carl"); await call("Dora", KPQ);
  let j = await call(null); assert.equal(j.list.length, 1); assert(!/\d{5}|discord-|"u":|"dm"|posts/.test(JSON.stringify(j.list).replace(/"(t|til)":\d+/g, "").replace('"what":"kpq"', "")), JSON.stringify(j.list)); assert.equal(j.list[0].mem[1].sc, null);   // no ids, no Discord names, a hidden score stays hidden
  j = await call("Gus", KPQ); assert(j.mine.full); assert.equal(names(j.mine), "Bella,Carl,Dora,Gus"); assert.equal((await call(null)).list.length, 0); await settle();
  assert.deepEqual(sent.filter(s => s[1] === "/users/@me/channels").map(s => s[2].recipient_id), ["22222"]);   // only who asked for a message
  // the leader leaves: the next one leads, and it looks for a new player by itself
  await call("Bella", {op: "leave"}); j = await call("Carl"); assert(j.mine.lead && !j.mine.full); assert.match((await call("Dora", {op: "open"})).error, /leader/); assert.equal((await call(null)).list.length, 1);
  assert(!(await call("Dora", {op: "close", id: j.mine.id})).ok); assert((await call("Owner", {op: "close", id: j.mine.id})).ok); assert.equal((await call("Carl")).mine, null);   // an admin can take a party away

  // a party with requirements; who queued alone is pulled in when it suits, and a queue on a map stays near your level
  const own = {op: "make", kind: "map", what: MAP, size: 3, lvMin: 20, lvMax: 30, jobs: ["cleric", "hunter"], note: "Bring  potions"};
  assert.equal(names((await call("Emil", {op: "queue", kind: "map", what: MAP})).mine), "Emil"); assert.equal(names((await call("Dora", {op: "queue", kind: "map", what: MAP})).mine), "Dora"); assert.equal((await call(null)).list.length, 2);
  for (const x of [{lvMin: 31}, {size: 7}, {size: 1}, {note: "join discord.gg/x"}, {note: "https://x.y"}, {at: Date.now() + 9 * 864e5}]) assert.match((await call("Owner", {...own, ...x})).error, /requirements/, JSON.stringify(x));
  j = await call("Owner", {...own, ch: 5}); assert.equal(names(j.mine), "Owner,Dora"); assert.equal(j.mine.note, "Bring potions"); assert.equal((await call(null)).list.length, 2);
  const id = j.mine.id; assert.match((await call("Carl", {op: "join", id})).error, /other jobs/); assert.match((await call("Emil", {op: "join", id})).error, /already/); await call("Emil", {op: "leave"}); assert.match((await call("Emil", {op: "join", id})).error, /up to level 30/);
  // the leader says yes first; sent away = not back
  assert((await call("Owner", {...own, op: "edit", auto: false})).ok); j = await call("Bella", {op: "join", id}); assert(j.mine.asked && !names(j.mine).includes("Bella")); assert.equal(j.mine.ask.length, 0); assert.equal((await call("Owner")).mine.ask[0].n, "Bella");
  // another map or party quest: only the leader, only what everyone may do, and back
  assert.match((await call("Dora", {op: "what", kind: "map", what: "000000040"})).error, /leader/); assert.match((await call("Owner", {op: "what", kind: "map", what: "x"})).error, /Pick/); assert.match((await call("Owner", {op: "what", kind: "pq", what: "road"})).error, /needs level 41/);
  j = await call("Owner", {op: "what", kind: "pq", what: "kpq"}); assert.deepEqual([j.mine.what, j.mine.size, j.mine.lv, names(j.mine)], ["kpq", 4, [21, 30], "Owner,Dora"]); assert((await call("Owner", {op: "what", kind: "map", what: MAP})).ok); assert.equal((await call("Dora")).mine.what, MAP);
  assert.match((await call("Dora", {op: "yes", n: "Bella"})).error, /leader/); assert.equal((await call("Owner", {op: "kick", n: "Dora"})).mine.mem.length, 1); assert.match((await call("Dora", {op: "join", id})).error, /no place/);
  j = await call("Owner", {op: "yes", n: "Bella"}); assert.equal(names(j.mine), "Owner,Bella"); assert.equal(j.mine.on, undefined);
  // the voice chat and the message are only for who is in it; Start, the active ones, two more hours by anyone in it, and a new player
  assert.match((await call("Owner", {...own, op: "edit", vc: "https://evil.example"})).error, /Discord invite/); assert((await call("Owner", {...own, op: "edit", auto: false, size: 3, vc: "discord.gg/abc", msg: "Meet there"})).ok); assert.equal((await call("Bella")).mine.vc, "https://discord.gg/abc"); assert(!/abc|Meet/.test(JSON.stringify(await call(null))) && !/abc|Meet/.test(JSON.stringify(await call("Carl"))));
  assert.match((await call("Owner", {op: "go", msg: "https://x.y"})).error, /Links/); assert.match((await call("Bella", {op: "go"})).error, /leader/); j = await call("Owner", {op: "go", ch: 9, msg: "Jump"}); assert(j.mine.full && j.mine.on); assert.deepEqual([j.mine.ch, j.mine.msg], [9, "Jump"]);
  j = await call(null); assert.deepEqual([j.list.length, j.active.length], [0, 1]); assert(!/abc|Jump/.test(JSON.stringify(j))); await db.prepare("UPDATE parties SET data = json_set(data, '$[0].til', ?)").bind(Date.now() + 6e4).run(); assert((await call("Bella", {op: "keep"})).mine.til > Date.now() + 2 * 36e5);
  j = await call("Owner", {op: "open"}); assert(j.mine.on && !j.mine.full); assert.equal((await call(null)).list.length, 1); assert((await call("Owner", {op: "go"})).mine.full);
  // the leader starts whenever they like, also alone: nobody can join any more and it stands under the active ones
  await call("Emil", {op: "queue", kind: "map", what: MAP}); j = await call("Emil", {op: "go"}); assert(j.mine.on && j.mine.full); assert.equal(j.mine.mem.length, 1); assert((await call(null)).active.some(p => p.id === j.mine.id)); assert(!(await call("Dora", {op: "join", id: j.mine.id})).ok); await call("Emil", {op: "leave"});
  await call("Owner", {op: "leave"}); await call("Bella", {op: "leave"}); assert.equal((await db.prepare("SELECT data FROM parties").first()).data, "[]");
  // a least gear score, and one that is hidden; a plan for later isn't filled by a queue; everyone at once ends up in the right number of parties
  j = await call("Owner", {...own, jobs: [], score: 2300, at: Date.now() + 864e5}); assert.match((await call("Carl", {op: "join", id: j.mine.id})).error, /gear score/); assert.equal(names((await call("Bella", {op: "queue", kind: "map", what: MAP})).mine), "Bella");
  for (const n of ["Owner", "Bella"]) await call(n, {op: "leave"}); await Promise.all(["Owner", "Bella", "Carl", "Dora", "Gus"].map(n => call(n, KPQ))); j = JSON.parse((await db.prepare("SELECT data FROM parties").first()).data); assert.deepEqual(j.map(p => p.mem.length), [4, 1]);
  // gone after its time; a deleted account is out of its party; the switch
  await db.prepare("UPDATE parties SET data = json_set(data, '$[0].til', 1)").run(); assert.equal((await call(null)).list.length, 1); const left = j[1].mem[0].n; await mf.dispatchFetch("https://a/account", {method: "DELETE", headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + T[left]}}); assert.equal((await call(null)).list.length, 0);
  const sw = on => mf.dispatchFetch("https://a/admin/action", {method: "POST", headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + "9".repeat(30)}, body: JSON.stringify({action: "switch", k: "party", on})});
  await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, '11111', ?)").bind(crypto.createHash("sha256").update("9".repeat(30)).digest("base64url"), Date.now() + 1e8).run();
  await sw(false); assert.match((await call(left === "Emil" ? "Fay" : "Emil", {op: "queue", kind: "pq", what: "road"})).error, /closed/); await sw(true); console.log("worker ok");

  /* ---- Discord ---- */
  const dc = async (b, bad) => { const body = JSON.stringify(b), ts = "1", r = await mf.dispatchFetch("https://a/discord", {method: "POST", headers: {"X-Signature-Timestamp": ts, "X-Signature-Ed25519": crypto.sign(null, Buffer.from(ts + body + (bad || "")), keys.privateKey).toString("hex")}, body}); return r.status === 200 ? r.json() : r.status; };
  const cmd = (user, name, o = {}, x = {}) => dc({type: 2, application_id: "99999", token: "tok", channel_id: "777", guild_id: "1", member: {user: {id: user}, permissions: "32", ...x}, data: {name: "party", options: [{name, type: 1, options: Object.entries(o).map(([name, value]) => ({name, value}))}]}});
  const ids = Object.fromEntries(P.map(p => [p[1], p[0]])), on = P.map(p => p[1]).filter(n => n !== left && n !== "Fay" && n !== "Emil"), [A, B] = on; await db.prepare("DELETE FROM parties").run();
  assert.equal(await dc({type: 1}, "x"), 401); assert.deepEqual(await dc({type: 1}), {type: 1});
  let r = await dc({type: 4, member: {user: {id: ids[A]}}, data: {options: [{name: "queue", options: [{name: "what", value: "wild boar", focused: true}]}]}}); assert(r.data.choices.length && r.data.choices.every(c => c.value.startsWith("map/") && c.name.length <= 100));
  assert.match((await cmd("88888", "queue", {what: "pq/kpq"})).data.content, /isn't known yet/); assert.match((await cmd(ids[A], "setup", {world: "windia", channel: "5"}, {permissions: "0"})).data.content, /manage/);
  assert.match((await cmd(ids[A], "setup", {world: "windia", channel: "404"})).data.content, /can't write/); assert.match((await cmd(ids[A], "setup", {world: "windia", channel: "555"})).data.content, /Done/); sent.length = 0;
  r = await cmd(ids[A], "make", {what: "pq/kpq", note: "hi *all* @everyone"}); assert.equal(r.type, 4); assert.deepEqual(r.data.allowed_mentions, {parse: []}); assert.match(r.data.embeds[0].description, /hi \\\*all\\\*/); await settle();
  const join = r.data.components[0].components[0].custom_id; assert(sent.some(s => s[0] === "POST" && s[1] === "/channels/555/messages")); sent.length = 0;   // posted in the server that wanted it
  r = await dc({type: 3, application_id: "99999", token: "tok", channel_id: "777", member: {user: {id: ids[B]}}, data: {custom_id: join}}); assert.equal(r.type, 7); assert(r.data.embeds[0].fields[0].value.includes(B)); await settle();
  assert.deepEqual(sent.filter(s => s[0] === "PATCH").map(s => s[1].split("/")[2]).sort(), ["555", "777"]);   // both messages follow
  assert.match((await dc({type: 3, member: {user: {id: ids[B]}}, data: {custom_id: join}})).data.content, /already/); assert((await cmd(ids[B], "status")).data.embeds); sent.length = 0;
  for (const n of on.slice(2, 4)) await call(n, KPQ); await settle(); assert.deepEqual(sent.filter(s => s[1] === "/users/@me/channels").map(s => s[2].recipient_id).sort(), [ids[A], ids[B]].sort());   // ready: a message for who came through Discord
  assert.match((await cmd(ids[B], "leave")).data.content, /left/); assert((await cmd(ids[B], "list")).data.embeds, "a complete party that someone leaves looks for a new player"); await db.prepare("INSERT INTO bans (id) VALUES (?)").bind(ids[B]).run(); assert.match((await cmd(ids[B], "queue", {what: "pq/kpq"})).data.content, /can't use/); await db.prepare("DELETE FROM bans").run();
  const C = JSON.parse(fs.readFileSync(path.join(R, "src/auth/commands.json"), "utf8")); for (const x of C[0].options.flatMap(s => [s, ...(s.options || [])])) assert(x.description.length <= 100 && /^[a-z_]{1,32}$/.test(x.name)); console.log("discord ok");
  await require("./party_page.js")({mf, db, T, P, R, OUT, mime, chromium, call, ids, left}); await mf.dispose(); console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });
