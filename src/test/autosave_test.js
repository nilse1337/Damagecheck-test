// The automatic save (histAuto): nothing changed = no new save. Needs the readable build of build.py (/tmp/index.full.html); run: node src/test/autosave_test.js
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs");
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  const html = fs.readFileSync("/tmp/index.full.html", "utf8").replace("\nfunction gearScore(", "\nwindow.__ev = c => eval(c);$&");
  await p.route("**/*", r => r.request().url() === "https://damagecheck.it/" ? r.fulfill({body: html, contentType: "text/html"}) : r.abort());
  p.on("pageerror", e => { console.log("ERR", e.message); process.exitCode = 1; }); await p.goto("https://damagecheck.it/"); await p.waitForFunction("window.__ev"); await p.waitForTimeout(500);
  const ev = s => p.evaluate(s => __ev(s), s), n = () => ev("HIST.snaps.length"), old = "HIST.snaps.forEach(s => s.t -= 36e5)";
  await ev(`HIST.snaps = []; S.charImported = 1; S.charName = "Tester"; S.level = 40; S.statWin = null; S.gear = {weapon:{name:"Maple Wagner", sub:9, st:{watk:60, luk:2}}, cape:{name:"Old Raggedy Cape", sub:6, st:{dex:1}}}; renderAll(); histSnapshot("Character imported"); ${old}`);
  const t = await ev("HIST.snaps[0].t"); assert.equal(await n(), 1); assert.equal(await ev("histDirty()"), null);
  // the same in another order, or without a value that was empty: not a change
  await ev(`S.gear = {cape:{st:{dex:1}, sub:6, name:"Old Raggedy Cape", slots:undefined}, weapon:{st:{luk:2, watk:60}, name:"Maple Wagner", sub:9}}`); assert.equal(await ev("histDirty()"), null); await ev("histAuto()"); assert.equal(await n(), 1);
  // only a new picture: into the last save, with its own date
  await ev(`S.charPic = "data:image/png;base64,AAAA"`); assert.equal(await ev("histDirty()"), "changed"); await ev("histAuto()"); assert.deepEqual(await ev("[HIST.snaps.length, HIST.snaps[0].t, HIST.pics[HIST.snaps[0].pic], HIST.snaps[0].why, histDirty()]"), [1, t, "data:image/png;base64,AAAA", "Character imported", null]);
  // a real change is a new save; put back soon after = that one is gone again
  await ev("S.level = 41; histAuto()"); assert.equal(await n(), 2); await ev("S.level = 42; histAuto()"); assert.deepEqual(await ev("HIST.snaps.map(s => s.lv)"), [40, 42]); await ev("S.level = 40; histAuto()"); assert.deepEqual(await ev("[HIST.snaps.map(s => s.lv), HIST.snaps[0].t, S.curSnap === HIST.snaps[0].id]"), [[40], t, true]);
  // later: both stay, and a favourite is never taken away
  await ev(`S.level = 41; histAuto(); ${old}; S.level = 40; histAuto()`); assert.deepEqual(await ev("HIST.snaps.map(s => s.lv)"), [40, 41, 40]);
  await ev(`${old}; S.level = 43; histAuto(); S.histFav = {[S.curSnap]:1}; S.level = 40; histAuto()`); assert.equal(await n(), 4);
  // an older save in use with only another picture: into that one, no copy at the end
  await ev(`HIST.snaps = HIST.snaps.slice(0, 2); S.histFav = {}; S.curSnap = HIST.snaps[0].id; S.level = 40; S.charPic = "data:image/png;base64,BBBB"; histAuto()`); assert.deepEqual(await ev("[HIST.snaps.map(s => s.lv), HIST.pics[HIST.snaps[0].pic]]"), [[40, 41], "data:image/png;base64,BBBB"]);
  // saving by hand always makes one
  await ev(`histSnapshot("Saved by hand", true); histSnapshot("Saved by hand", true)`); assert.equal(await n(), 4);
  await b.close(); console.log("autosave ok");
})().catch(e => { console.error(e); process.exit(1); });
