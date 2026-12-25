// Gear scores to 86Hub (hubPower in auth/worker.js) against a pretend 86Hub: nothing goes out while HUB_POWER is off, and what happens with each answer when it is on.
// Needs miniflare@3; run: NODE_PATH=<folder with it> node src/test/hubpower_test.js
const {Miniflare, Response} = require("miniflare"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
(async () => {
  const src = fs.readFileSync(path.join(__dirname, "../auth/worker.js"), "utf8"), re = /const HUB_POWER = \w+/; assert(re.test(src));
  const jobs = fs.readFileSync(path.join(__dirname, "../jobs.js"), "utf8").match(/^  [a-z]+(?=:\{label)/gm).map(x => x.trim()), map = src.match(/const HUB_JOBS = \{([\s\S]*?)\};/)[1];
  jobs.forEach(j => assert(new RegExp(`\\b${j}: "`).test(map), "no 86Hub name for " + j));
  for (const on of [false, true]){
    let got = [], answer = 200;
    const mf = new Miniflare({modules: true, script: src.replace(re, "const HUB_POWER = " + on), compatibilityDate: "2024-09-23", d1Databases: {DB: "db"}, bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", HUB86_KEY: "k"},
      outboundService: async r => { assert.equal(new URL(r.url).pathname, "/api/public/v1/characters/power"); assert.equal(r.headers.get("X-API-Key"), "k"); got.push(await r.json()); return new Response("{}", {status: answer}); }});
    const db = await mf.getD1Database("DB");
    for (const q of fs.readFileSync(path.join(__dirname, "../auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
    await db.prepare("INSERT INTO users (id, name, updated, created) VALUES ('123456789012345678', 'T', 0, 1)").run();
    await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, '123456789012345678', ?)").bind(crypto.createHash("sha256").update("b".repeat(30)).digest("base64url"), Date.now() + 1e9).run();
    const call = async (p, login, body) => (await mf.dispatchFetch("https://a" + p, {method: body ? "POST" : "GET", headers: {Origin: "https://damagecheck.it", ...(login ? {Authorization: "Bearer " + "b".repeat(30)} : {})}, body: body && JSON.stringify(body)})).json();
    const wait = () => new Promise(r => setTimeout(r, 250)), left = async () => (await db.prepare("SELECT name FROM hubpower ORDER BY name").all()).results.map(r => r.name).join();
    const scan = async (name, st, o = {}, login = true) => { answer = st; got = []; const r = await call("/scan", login, {world: "windia", name, level: 45, job: "fpwizard", score: 1234, st: {str: 4, dex: 4, int: 230, luk: 35, acc: 95, magic: 200}, ...o}); assert(r.ok); await wait(); return got; };
    assert.equal((await call("/online")).hub, on);
    if (!on){ assert.equal((await scan("xEris", 200)).length, 0); assert.equal(await left(), ""); await mf.dispose(); continue; }
    const [b] = await scan("xEris", 200, {scoreV: 2, discordId: "999"}); assert(Math.abs(Date.parse(b.scannedAt) - Date.now()) < 5000 && /Z$/.test(b.scannedAt)); delete b.scannedAt;
    assert.deepEqual(b, {discordId: "123456789012345678", name: "xEris", world: "Windia", level: 45, job: "F/P Wizard", power: 1234, powerVersion: 2}); assert.equal(await left(), "");
    assert.equal((await scan("Guest", 200, {}, false)).length, 0);                       // not logged in
    assert.equal((await scan("NoScore", 200, {score: null})).length, 0); assert.equal(await left(), "");
    for (const st of [404, 400]){ assert.equal((await scan("Aaa", st)).length, 1); assert.equal(await left(), ""); }   // not theirs or wrong: never again
    for (const st of [429, 401, 403, 500]){ await scan("Bbb", st); assert.equal(await left(), "bbb"); }                // later
    assert.deepEqual((await scan("Ccc", 200, {world: "zenith"})).map(x => x.name + x.world + x.powerVersion).sort(), ["BbbWindia1", "CccZenith1"]); assert.equal(await left(), "");
    await scan("Ddd", 429); await call("/unclaim", true, {world: "windia", name: "Ddd"}); assert.deepEqual((await scan("Eee", 200)).map(x => x.name), ["Eee"]); assert.equal(await left(), "");   // released meanwhile
    await scan("Hid", 429); await call("/hide", true, {world: "windia", name: "Hid", hide: ["score"]}); assert.deepEqual((await scan("Hid", 200)).length, 0); assert.equal(await left(), "");   // the player hides the gear score
    await db.prepare("INSERT INTO offswitches (k, t) VALUES ('hubpower', 1)").run(); assert.equal((await scan("Fff", 200)).length, 0); assert.equal((await call("/online")).hub, false);
    await mf.dispose();
  }
  console.log("hubpower ok");
})().catch(e => { console.error(e); process.exit(1); });
