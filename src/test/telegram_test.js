// Niels's Telegram bot in the login Worker: messages for big events, only his chat gets answers, the webhook secret, the daily summary. Throwaway database.
// Needs miniflare@3; run: node src/test/telegram_test.js
const {Miniflare} = require("miniflare"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../..");
(async () => {
  const sent = [];
  const mf = new Miniflare({modules: true, script: fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8"), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"},
    bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", TG_TOKEN: "123:abc", TG_CHAT: "999"},
    outboundService: async q => { if (q.url.startsWith("https://api.telegram.org/bot123:abc/sendMessage")) { sent.push(await q.json()); return Response.json({ok: true}); } return new Response("{}", {status: 404}); }});
  const db = await mf.getD1Database("DB"), tok = "a".repeat(30);
  for (const q of fs.readFileSync(path.join(R, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  await db.prepare("INSERT INTO users (id, name, updated, created) VALUES ('22222', 'Bob', 0, ?)").bind(Date.now()).run();
  await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, '22222', ?)").bind(crypto.createHash("sha256").update(tok).digest("base64url"), Date.now() + 1e7).run();
  const call = async (p, body) => (await mf.dispatchFetch("https://a" + p, {method: "POST", headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + tok}, body: JSON.stringify(body)})).json();
  const secret = crypto.createHash("sha256").update("tg123:abc").digest("base64url").slice(0, 40);
  const bot = (text, chat = 999, sec = secret) => mf.dispatchFetch("https://a/telegram", {method: "POST", headers: {"X-Telegram-Bot-Api-Secret-Token": sec}, body: JSON.stringify({message: {chat: {id: chat}, text}})});

  // events: an API key request and a Quester suggestion are sent; links in what a player typed can't be clicked
  assert((await call("/apikey", {name: "My tool", link: "https://tool.example/x", what: "I want gear scores, see https://evil.example"})).ok);
  assert.match(sent.at(-1).text, /^🔑 API key request from Bob: My tool/); assert(sent.at(-1).text.includes("https[:]//evil[.]example")); assert.equal(sent.at(-1).chat_id, "999");
  await call("/suggest", {app: "quester", part: "route", msg: "The route skips my quest"}); assert.match(sent.at(-1).text, /Quester suggestion from Bob/);
  const n = sent.length; await call("/suggest", {msg: "A suggestion from the site form"}); assert.equal(sent.length, n);   // the site's form goes through the relay
  // the switch stops the messages
  await db.prepare("INSERT INTO offswitches (k) VALUES ('whatsapp')").run(); await call("/suggest", {app: "quester", part: "route", msg: "Second one, switched off"}); assert.equal(sent.length, n);
  await db.prepare("DELETE FROM offswitches").run();
  // one kind switched off: only that kind stops
  await db.prepare("INSERT INTO offswitches (k) VALUES ('tg-quester')").run(); await call("/suggest", {app: "quester", part: "route", msg: "Third one, kind off"}); assert.equal(sent.length, n);
  await db.prepare("DELETE FROM offswitches").run();

  // the webhook: wrong secret refused; somebody else gets nothing; Niels gets answers, also while switched off
  assert.equal((await bot("/stats", 999, "wrong")).status, 403);
  assert.equal(await (await bot("/stats", 12345)).text(), "ok");
  let a = await (await bot("/stats")).json(); assert.equal(a.method, "sendMessage"); assert.equal(a.chat_id, 999); assert.match(a.text, /New accounts: 1/); assert.match(a.text, /Open requests: 5/);
  a = await (await bot("/requests")).json(); assert.match(a.text, /5 open requests/); assert(a.text.includes("The route skips my quest"));
  a = await (await bot("/user bo")).json(); assert.match(a.text, /👤 Bob \(22222\)/);
  a = await (await bot("/users")).json(); assert.match(a.text, /Bob/);
  a = await (await bot("/feedback")).json(); assert.match(a.text, /No item feedback/);
  a = await (await bot("/switches")).json(); assert.equal(a.text, "Everything is switched on.");
  a = await (await bot("delete everything")).json(); assert.match(a.text, /^I only know these/);
  // the daily summary
  const before = sent.length; const w = await mf.getWorker(); await w.scheduled({cron: "0 21 * * *"}); await new Promise(r => setTimeout(r, 300));
  assert.equal(sent.length, before + 1); assert.match(sent.at(-1).text, /^🌙 Daily summary/);
  console.log("telegram ok"); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
