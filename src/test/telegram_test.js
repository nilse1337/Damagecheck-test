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
  // Ko-fi: a purchase and a donation, both one kind, also Ko-fi's test button
  await db.prepare("INSERT INTO hub86 (k, data, t) VALUES ('kofi', ?, 0)").bind(crypto.createHash("sha256").update("vt").digest("base64url")).run();
  const kofi = d => mf.dispatchFetch("https://a/kofi", {method: "POST", headers: {"Content-Type": "application/x-www-form-urlencoded"}, body: new URLSearchParams({data: JSON.stringify({verification_token: "vt", timestamp: new Date().toISOString(), ...d})}).toString()});
  assert.equal((await kofi({message_id: "m1", type: "Shop Order", amount: "5.00", currency: "EUR", from_name: "Ann", shop_items: [{direct_link_code: "abc", variation_name: "Custom banner", quantity: 1}]})).status, 200);
  assert.match(sent.at(-1).text, /^🛒 Ko-fi purchase: 5\.00 EUR\nProduct: Custom banner\nFrom: Ann · not linked/);
  await kofi({message_id: "m2", type: "Donation", amount: "3", currency: "EUR", from_name: "Bo", message: "keep it up https://x.example"}); assert.match(sent.at(-1).text, /^☕ Ko-fi donation: 3\.00 EUR/); assert(sent.at(-1).text.includes("https[:]//x[.]example"));
  await kofi({message_id: "m3", type: "Donation", amount: "1", currency: "USD", kofi_transaction_id: "00000000-1111-2222-3333-444444444444"}); assert.match(sent.at(-1).text, /^🧪 TEST from Ko-fi · ☕ Ko-fi donation/);
  await db.prepare("INSERT INTO offswitches (k) VALUES ('tg-kofi')").run(); const k0 = sent.length; await kofi({message_id: "m4", type: "Donation", amount: "2", currency: "EUR"}); assert.equal(sent.length, k0); await db.prepare("DELETE FROM offswitches").run();
  // /test: one sample of every kind that is on; master off = a clear answer
  const t0 = sent.length; a = await (await bot("/test")).json(); assert.match(a.text, /^Sent a test message/); assert.equal(sent.length - t0, 13);   // every kind but comments
  await db.prepare("INSERT INTO offswitches (k) VALUES ('whatsapp')").run(); a = await (await bot("/test")).json(); assert.match(a.text, /switched OFF/); await db.prepare("DELETE FROM offswitches").run();
  // the daily summary
  const before = sent.length; const w = await mf.getWorker(); await w.scheduled({cron: "0 21 * * *"}); await new Promise(r => setTimeout(r, 300));
  assert.equal(sent.length, before + 1); assert.match(sent.at(-1).text, /^🌙 Daily summary/);
  console.log("telegram ok"); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
