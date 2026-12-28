// Monsters and maps that are not in the game yet: in the lists and windows with the label, never in a tile or top 5, their drops always marked. Run after a build: node src/test/soon_test.js [site folder] [screenshot folder]
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path"), {execFile} = require("child_process");
const R = path.join(__dirname, "../.."), B = process.argv[2] || R, OUT = process.argv[3], SOON = JSON.parse(fs.readFileSync(path.join(__dirname, "../soon.json"), "utf8")), NAMES = SOON.mobs.map(m => m[1]);
{ // the data itself: every map has its pictures, a size and spots for its monsters; every drop has a picture
  const has = f => fs.existsSync(path.join(R, f)), maps = {...SOON.maps, ...SOON.npcMaps};
  for (const id in maps) assert(has(`maps/${id}.webp`) && has(`maps/small/${id}.webp`) && SOON.spawns.includes(id + "="), id);
  for (const [m, L] of Object.entries(SOON.mobMaps)) for (const [id, n] of L) assert(SOON.maps[id] && n > 0 && new RegExp(`(^|#)${id}=[^#]*\\|${m}:`).test(SOON.spawns), m + " " + id);
  for (const L of Object.values(SOON.npcs)) for (const q of L) assert(q[1] && has(`maps/npc/${q[0]}.webp`), q[1]);
  for (const L of Object.values(SOON.drops)) for (const r of L) assert(has(`icons/${r[0]}.png`), r[1]);
}
const CHAR = {level:62, baseAcc:140, char:{job:"fpwizard", str:4, dex:4, luk:66, int:300, magic:420, critRate:7, critDmg:122}, skill:"fire-arrow", skillLv:20, charImported:true};
(async () => {
  const b = await chromium.launch();
  await Promise.all([[1500, 1000], [390, 844]].map(async ([width, height]) => {
    const phone = width < 900, c = await b.newContext({viewport:{width, height}, isMobile:phone, hasTouch:phone, deviceScaleFactor:OUT ? 2 : 1}), p = await c.newPage(), errs = [], meow = []; p.on("pageerror", e => errs.push(e.message));
    await c.route("**/*", r => { const u = new URL(r.request().url()), f = [B, R].map(d => path.join(d, u.pathname === "/" ? "index.html" : decodeURIComponent(u.pathname))).find(f => fs.existsSync(f) && fs.statSync(f).isFile());
      if (/meowdb/.test(u.host)) meow.push(u.pathname);
      if (OUT && u.pathname.startsWith("/api/MCW/CBT2/mob/")) return new Promise(ok => execFile("curl", ["-sf", "-m", "20", u.href], {encoding:"buffer"}, (e, body) => ok(e ? r.abort() : r.fulfill({body, contentType:"image/png"}).catch(() => {}))));   // only for the screenshots
      return u.host === "damagecheck.it" && f ? r.fulfill({path:f}) : r.fulfill({status:404}); });
    await c.addInitScript(s => location.host && localStorage.setItem("msacc-fire-ice-v4", s), JSON.stringify(CHAR));
    const open = async (h, sel) => { await p.goto("about:blank"); await p.goto("https://damagecheck.it/" + h, {waitUntil:"domcontentloaded"}); await p.waitForSelector(sel, {timeout:15000}); await p.waitForTimeout(700); };
    const shot = n => OUT && p.evaluate(n => { if (/^(monsters|maps)$/.test(n)){ document.getElementById("mobTable").scrollIntoView(); scrollBy(0, -160); } }, n).then(() => p.waitForTimeout(1500)).then(() => p.screenshot({path:`${OUT}/${n}-${width}.png`}));
    const rows = () => p.$$eval("#tbody tr:is([data-id],[data-map])", L => L.map(r => ({n:r.querySelector(".mname").textContent, tag:!!r.querySelector(".t-soon"), cut:r.scrollWidth > r.clientWidth + 1})));
    const full = async () => { while (await p.evaluate(() => { const l = document.querySelector("#tbody > :is(.listload,.lmore)"); if (l){ l.scrollIntoView(); l.querySelector("button")?.click(); } return !!l; })) await p.waitForTimeout(100); };   // every row
    // the tiles and every top 5 behind them
    await open("", "#summary .tile[data-tid]"); const tiles = await p.$$eval("#summary .tile[data-tid]", L => L.map(t => t.dataset.tid));
    for (const id of tiles){ await p.evaluate(id => { const t = document.querySelector(`#summary [data-tid="${id}"]`), m = [...t.querySelectorAll("button,a,span")].find(x => /^Show more info/.test(x.textContent.trim())); if (m) m.click(); }, id); await p.waitForTimeout(300);
      const t = await p.evaluate(() => document.getElementById("summary").innerText + document.getElementById("topTrain").innerText); for (const n of NAMES) assert(!t.includes(n), `${n} in tile ${id}`); }
    // the lists: every new one has the label, no other has it; the filters show only them
    for (const [q, n, all] of [["region=orbis", 0, "Orbis"], ["region=elnath", 0, "El Nath"]]){ await open("#monsters?" + q, "#tbody tr[data-id]"); await full(); const L = await rows(); assert.equal(L.length, SOON.mobs.filter(m => m[4] === all).length, all); assert(L.every(r => r.tag && !r.cut), JSON.stringify(L.find(r => !r.tag || r.cut))); if (q.endsWith("elnath")) await shot("monsters"); }
    await open("#monsters?sort=level:1", "#tbody tr[data-id]"); await full(); { const L = await rows(); assert.equal(L.filter(r => r.tag).length, NAMES.length); assert(L.every(r => r.tag === NAMES.includes(r.n))); }
    for (const [cat, n] of [[9, "020000"], [10, "020001"]]){ await open("#maps?cat=" + cat, "#tbody tr[data-map]"); await full(); const L = await rows(); assert.equal(L.length, Object.keys(SOON.maps).filter(k => k.startsWith(n)).length, n); assert(L.every(r => r.tag && !r.cut), n); if (cat === 9) await shot("maps"); }
    // the windows
    await open("#monsters/mob-1019", "#insp .t-soon"); assert.match(await p.innerText("#insp"), /Star Pixie/); { const d = await p.innerText("#dropPanel"); assert.match(d, /Possible drops/); assert.match(d, /not certain yet/i); assert.match(d, /Star Pixie's Starpiece/); } await shot("window-monster");
    if (OUT){ await p.locator("#dropPanel").scrollIntoViewIfNeeded(); await shot("window-drops"); }
    await open("#maps/map-020001041", "#mapDrawer .smap i"); assert(await p.locator("#mapDrawer .ihead2 .t-soon").count()); assert.equal(await p.locator("#mapDrawer .mprow").count(), 5); await shot("window-map");
    for (const m of ["1049", "700005", "26"]){ await open("#monsters/mob-" + m, "#insp h2"); assert(await p.locator("#insp .t-soon").count() > 0, m); }
    // a drop that is in the game too opens its own window; the Items list has none of the others
    await open("#monsters/mob-1019", "#dropPanel a.idrop"); await p.locator("#dropPanel a.idrop").first().click(); await p.waitForSelector("#itemDrawer h2");
    await open("#drops?q=Star Pixie's", "#countNote"); assert.equal(await p.locator("#tbody tr[data-item]").count(), 0);
    assert.deepEqual(errs, []); const ours = meow.filter(u => /020[01]\d{5}|mob_(1\d{3}|700005)\./.test(u)); assert.deepEqual(ours, [], "no pictures of these from MeowDB"); await c.close(); console.log("ok", width, tiles.join());
  }));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
