// node src/test/random_tile.js <url of the readable build, /tmp/index.full.html> : the Random tile (needs Playwright). Runs on a fake clock
const assert = require("assert"), {chromium} = require("playwright");
(async () => {
  const b = await chromium.launch();
  await Promise.all([["fpwizard", "acc", {width:1500, height:950}], ["hunter", "weak", {width:390, height:844}]].map(async ([job, out, vp]) => {
    const p = await b.newPage({viewport:vp, deviceScaleFactor:2}), errs = []; p.on("pageerror", e => errs.push(String(e)));
    await p.clock.install({time:new Date("2026-12-23T12:00:00Z")});
    await p.addInitScript(() => { if (!localStorage.getItem("msacc-fire-ice-v4")) localStorage.setItem("msacc-fire-ice-v4", JSON.stringify({welcomeSeen:true, tour:"done"})); });
    await p.route(process.argv[2], async r => { const x = await r.fetch(); r.fulfill({response:x, body:(await x.text()).replace('"use strict";', '"use strict";window.__ev = s => eval(s);')}); });   // the page's own functions, for the test
    const ev = (f, a) => p.evaluate(s => window.__ev(s), `(${f})(${JSON.stringify(a)})`);
    const hop = async ms => { await p.clock.fastForward(ms); await p.clock.runFor(1500); };
    await p.goto(process.argv[2]); await p.clock.runFor(6000);
    await ev(j => { S.char.job = j; S.char.cls = JOBS[j].cls; S.skill = JOBS[j].skill; S.level = 45; $("welcomeClose").click(); document.querySelectorAll(".modal.open").forEach(m => m.classList.remove("open")); TPICK = {side:"r"}; tileSet({k:"rnd"}); }, job); assert.equal(await ev(() => tileOut()), out);
    const now = () => ev(() => ({sig:tileSig(S.rnd), k:S.rnd.k, raw:S.tiles.find(x => x.k === "rnd"), dup:tilesOn().filter(x => tileSig(x) === tileSig(S.rnd)).length, dom:document.querySelectorAll("#summary .tile[data-rnd]").length, lbl:document.querySelector("#summary .tile[data-rnd] .lbl")?.textContent, bad:/didn't load|Empty tile/.test(document.querySelector("#summary").textContent)}));
    let last = await now(); const seen = [last.lbl];
    await hop(4 * 60e3); assert.equal((await now()).sig, last.sig, "changed too early");
    await hop(62e3);
    for (let i = 0; i < 25; i++){ const n = await now(); seen.push(n.lbl);
      assert.notEqual(n.sig, last.sig, "not changed"); assert.equal(n.dom, 1); assert.equal(n.dup, 0, "twice on the page"); assert(!n.bad); assert(!["rnd", "mob", out].includes(n.k), n.k); assert.deepEqual(Object.keys(n.raw).sort(), ["id", "k"]);
      last = n; if (i === 3) await p.locator("#glanceBox").screenshot({path:`/tmp/rnd_${job}.png`}); await hop(301e3); }
    // the same tile added by hand: Random steps aside. An open list holds it
    const r = await ev(() => { const old = S.rnd, sig = tileSig(old), {id, at, ...def} = old; TPICK = {side:"r"}; tileSet(def); return [sig, tileSig(S.rnd), tilesOn().length]; });
    assert.notEqual(r[0], r[1]);
    const h = await ev(() => { S.rnd = {id:S.rnd.id, at:Date.now(), k:"train", g:["mesos", "exp"].find(g => !tileTaken({k:"train", g}, S.rnd.id))};   // one that is not on the page
      S.topList = "x" + S.rnd.id; renderAll(); return tileSig(S.rnd); }); assert.match(h, /^train/);
    await hop(601e3); assert.equal((await now()).sig, h, "changed under an open list");
    await ev(() => { S.topList = null; renderAll(); }); await p.clock.runFor(2000); assert.notEqual((await now()).sig, h);
    // reload keeps it, removing works
    const k = (await now()).sig; await p.reload(); await p.clock.runFor(3000); assert.equal((await now()).sig, k, "reload");
    await ev(() => document.querySelector("#summary .tile[data-rnd] [data-tiledel]").click()); assert.equal(await p.locator("#summary .tile[data-rnd]").count(), 0);
    await ev(() => tilePickOpen({side:"r"})); assert.equal(await p.locator('[data-tilekind="rnd"]:not([disabled])').count(), 1);
    await p.locator('[data-tilekind="rnd"]').scrollIntoViewIfNeeded(); if (job === "fpwizard") await p.screenshot({path:"/tmp/rnd_pick.png"});
    assert.deepEqual(errs, []); console.log(job, "ok:", [...new Set(seen)].join(", ")); await p.close(); }));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
