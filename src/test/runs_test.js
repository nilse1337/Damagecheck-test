// The last run of the GitHub Actions on the admin page, and Claude finding out why one failed. Throwaway database, GitHub, Claude and Telegram played here.
// Needs miniflare@3; run: node src/test/runs_test.js
const {Miniflare} = require("miniflare"), assert = require("assert"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const R = path.join(__dirname, "../.."), src = fs.readFileSync(path.join(R, "src/auth/worker.js"), "utf8");
(async () => {
  const sent = [], fired = [], drops = {id: 1, run_attempt: 1, conclusion: "success"}; let claude = 200;
  const opt = token => ({modules: true, script: src, compatibilityDate: "2024-09-23", d1Databases: {DB: "db"},
    bindings: {DISCORD_CLIENT_ID: "x", DISCORD_CLIENT_SECRET: "x", ADMIN_IDS: "11111", TG_TOKEN: "123:abc", TG_CHAT: "999", GH_TOKEN: "old", ...(token ? {CLAUDE_ACTIONS_TOKEN: "x"} : {})},
    outboundService: async q => {
      if (q.url.includes("/sendMessage")){ sent.push((await q.json()).text); return Response.json({ok: true}); }
      if (q.url.includes("/fire")){ fired.push(JSON.parse((await q.json()).text)); return new Response("{}", {status: claude}); }
      if (q.headers.get("Authorization")) return new Response("{}", {status: 401});   // a token GitHub refuses: asked again without it
      const live = q.url.includes("Mob-Filer/actions/workflows/drops.yml"), x = live ? drops : {id: 9, run_attempt: 1, conclusion: "success"};
      return Response.json({workflow_runs: [{id: 99, run_attempt: 1, conclusion: "cancelled"}, {...x, run_started_at: "2027-01-01T01:00:00Z", html_url: "https://github.com/nilse1337/Mob-Filer/actions/runs/" + x.id}]}); }});
  const mf = new Miniflare(opt(false)); let db = await mf.getD1Database("DB"), tok = "a".repeat(30);
  for (const q of fs.readFileSync(path.join(R, "src/auth/schema.sql"), "utf8").replace(/--.*$/gm, "").split(";").filter(x => x.trim())) await db.prepare(q).run();
  await db.prepare("INSERT INTO users (id, name, updated, created) VALUES ('11111', 'N', 0, 1)").run();
  await db.prepare("INSERT INTO sessions (hash, user, expires) VALUES (?, '11111', ?)").bind(crypto.createHash("sha256").update(tok).digest("base64url"), Date.now() + 1e7).run();
  const look = async () => (await mf.getWorker()).scheduled({cron: "7,22,37,52 * * * *"});
  const last = async () => (await (await mf.dispatchFetch("https://a/admin/switches", {headers: {Origin: "https://damagecheck.it", Authorization: "Bearer " + tok}})).json()).switches;
  const done = async b => (await mf.dispatchFetch("https://a/run-done", {method: "POST", body: JSON.stringify(b)})).json();
  const fail = async (ago = 0) => { drops.id++; drops.conclusion = "failure"; if (ago) await db.prepare("UPDATE runs SET ask = ask - ?").bind(ago * 3600e3).run(); await look(); };

  await look(); let L = await last(); assert.equal(L.filter(s => s.run).length, 10); assert(L.every(s => !s.run || s.last.res === "success")); assert.equal(sent.length, 0);
  // the Action the Worker deploys with and its crontab must name the same time; every Action in the list exists
  assert(fs.readFileSync(path.join(R, ".github/workflows/workers.yml"), "utf8").includes('{cron: "7,22,37,52 * * * *"}')); assert(src.includes('RUN_CRON = "7,22,37,52 * * * *"'));
  for (const s of L) if ((s.run || "").startsWith("Damagecheck-test/")) assert(fs.existsSync(path.join(R, ".github/workflows", s.run.split("/")[1] + ".yml")), s.run);
  // not connected: only the message, once; connected later: Claude still looks into it
  await fail(); await look(); assert.equal(sent.length, 1); assert.match(sent[0], /MeowDB drops[^]*isn't connected/); assert.equal(fired.length, 0);
  await mf.setOptions({...opt(true)}); db = await mf.getD1Database("DB"); await look(); await look(); assert.equal(fired.length, 1); assert.equal(sent.length, 1);
  const get = async () => (await last()).find(s => s.k === "live-drops").last; assert.equal((await get()).state, "busy"); assert(!("key" in await get()));
  // the cause: only with the key, once
  assert(!(await done({id: "live-drops", key: "x", text: "no"})).ok); assert(!(await done({...fired[0], text: ""})).ok);
  assert((await done({...fired[0], text: "MeowDB blocks us"})).ok); assert(!(await done({...fired[0], text: "again"})).ok);
  assert.equal(sent.length, 2); assert.match(sent[1], /MeowDB blocks us/); assert.equal((await get()).why, "MeowDB blocks us");
  // keeps failing: once a day; worked in between: after 3 hours
  await fail(4); assert.equal(fired.length, 1); assert.equal((await get()).why, "MeowDB blocks us");
  await fail(24); assert.equal(fired.length, 2); assert.equal(fired[1].before, "MeowDB blocks us");
  // no answer from Claude: said once
  await db.prepare("UPDATE runs SET ask = ask - 11000000").run(); await look(); await look(); assert.equal(sent.length, 3); assert.match(sent[2], /no answer/);
  drops.id++; drops.conclusion = "success"; await look(); assert.equal((await get()).res, "success");
  claude = 401; await fail(4); assert.equal(fired.length, 3); assert.match(sent[3], /could not be started/); assert.equal((await get()).state, "none");
  console.log("runs ok"); await mf.dispose();
})().catch(e => { console.error(e); process.exit(1); });
