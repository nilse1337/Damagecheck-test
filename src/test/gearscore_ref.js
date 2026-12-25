// Gear score: works out GS_JOB (src/gearscore.js) and checks that the score rises with every level.
// Each job at each level gets the standard build and the best gear it can wear, scrolled with 60%. Needs the readable build that build.py leaves behind: node src/test/gearscore_ref.js [/tmp/index.full.html]
const {chromium} = require("playwright"), fs = require("fs"), assert = require("assert");
const html = fs.readFileSync(process.argv[2] || "/tmp/index.full.html", "utf8").replace("\nfunction gearScore(", "\nwindow.__ev = c => eval(c);$&");   // a way into the page's own functions
(async () => { const b = await chromium.launch(), c = await b.newContext();
  await c.route("**/*", r => new URL(r.request().url()).pathname === "/" ? r.fulfill({body:html, contentType:"text/html"}) : r.abort());
  const p = await c.newPage(); p.on("pageerror", e => console.log("page error", e.message)); await p.goto("https://damagecheck.it/"); await p.waitForFunction("window.__ev", null, {timeout:8000});
  const T = await p.evaluate(f => window.__ev(`(${f})()`), String(() => { const out = {}, keep = S;
    for (const [job, J] of Object.entries(JOBS)){ if (J.third) continue; out[job] = {};
      const claw = job === "thief" ? [false, true] : [null];
      for (const cl of claw){ const key = cl ? "thief-claw" : job; out[key] = {};
      for (let lv = job === "beginner" ? 1 : J.sub ? 30 : 10; lv <= (J.sub ? 90 : job === "beginner" ? 15 : 30); lv++){
        S = {...JSON.parse(JSON.stringify(DEFAULTS)), page:"calc", level:lv, gear:{}, pots:[], dmgBuffs:{}, charImported:1, statWin:null, builds:{}, scrollGrade:60, gearView:"current"}; setJob(job); if (job === "thief" && !cl) S.skill = "double-stab";
        const main = {warrior:"str", magician:"int", bowman:"dex", thief:"luk", beginner:"str"}[J.cls], sec = {warrior:"dex", magician:"luk", bowman:"str", thief:"dex", beginner:"dex"}[J.cls];
        const base = {str:4, dex:4, int:4, luk:4}; base[sec] = Math.max(J.cls === "thief" ? 25 : 4, lv - 10); base[main] = 25 + 5 * (lv - 1) - Object.keys(base).filter(k => k !== main).reduce((a, k) => a + base[k], 0) ; if (base[main] < 4) base[main] = 4;
        Object.assign(S.char, base, {critRate:5, critDmg:120});
        const subs = job === "thief" ? [cl ? 22 : 21] : J.weapons.filter(w => job === "beginner" || w !== 9 || J.cls === "warrior"), A = J.cls === "magician" ? "matk" : "watk";
        // gear: per slot the item with the most attack + main stat, every slot scrolled at 60% for attack (weapon) or the main stat (armor)
        let best = null;
        for (const sub of subs){ const ok = q => ITEMS.filter(i => q.includes(i.sub) && usable(i, J.cls) && i.lv <= lv && i.req.every((r, k) => r <= Math.max([base.str, base.dex, base.int, base.luk][k] + 10, 0)));
          const val = i => (i.st[A] || 0) * 3 + (i.st[main] || 0) + (i.st.acc || 0) * .2, top = q => ok(q).sort((x, y) => val(y) - val(x))[0], g = {};
          const wp = top([sub]); if (!wp) continue; g.weapon = {sub, name:wp.name, st:{...wp.st, [A]:(wp.st[A] || 0) + (A === "matk" ? 2 : 2) * wp.slots * .6}};
          for (const [k, q] of [["hat", SLOT_SUBS.hat], ["gloves", SLOT_SUBS.gloves], ["shoes", SLOT_SUBS.shoes], ["cape", SLOT_SUBS.cape], ["earrings", SLOT_SUBS.earrings], ["overall", [2]]]){ const it = top(q); if (it) g[k] = {sub:it.sub, name:it.name, st:it.st}; }
          const gs = Object.values(g).reduce((a, x) => addSt(a, x.st), {}), ch = {...S.char}; ["str", "dex", "int", "luk"].forEach(k => ch[k] = base[k] + (gs[k] || 0));
          const wm = WEAPON_MODEL(sub), ammo = sub === 22 ? Math.min(27, 15 + lv / 6) : 0, W = (gs.watk || 0) + ammo, P = ch[wm.P], Q = wm.Q.reduce((s, k) => s + ch[k], 0), m = J.sub ? Math.min(.5, .15 + (lv - 30) * .02) : .15;
          ch.atkMax = Math.round(W * (1 + (P * wm.W + Q) / 100)); ch.atkMin = Math.round(W * (.8 + (P * m * wm.W + Q) / 100)); ch.magic = Math.floor(ch.int / 2) + (gs.matk || 0);
          const s0 = S; S = {...S, char:ch, gear:g, baseAcc:Math.round(accFromStatWindow(J.cls, lv, ch) + (gs.acc || 0))}; const r = gearScore(true), f = gearScore(); if (!best || r.n > best[0]) best = [r.n, f.n, r.sk.k, wp.name, S.baseAcc, W]; S = s0; }
        out[key][lv] = best; } } }
    S = keep; return out; }));
  const same = await p.evaluate(f => window.__ev(`(${f})()`), String(() => { randomTemplate(); const a = gearScore().n, k = JSON.stringify(S), pt = S.pots; S.pots = POTIONS.map(q => q[0]); S.dmgBuffs.meditation = true; const b = gearScore().n; S.pots = pt; delete S.dmgBuffs.meditation; return [a, b, JSON.stringify(S) === k]; }));
  assert(same[0] > 0 && same[0] === same[1] && same[2], "potions and buffs don't count, your own data stays as it was");
  // Powerhouse medal: a clean scan counts; a corrected number, a typed character or a doubtful scan doesn't
  const medal = await p.evaluate(f => window.__ev(`(${f})()`), String(() => { const scan = {level:60, str:4, dex:4, int:314, intBase:272, luk:43, lukBase:40, strBase:4, dexBase:4, attackMin:48, attackMax:63, magic:266, accuracy:132, critRate:7, critDamage:122};
    const go = (read, edit, vals = scan) => { MED = {ev:{}, got:{}, row:null, rowT:0}; S = {...JSON.parse(JSON.stringify(DEFAULTS)), gear:{}, pots:[]}; statShow({values:{...vals}}, document.createElement("canvas")); IMPW.scanLv = read; $("impCls").value = "cleric"; IMP_BUFFS = null;
      for (const k in edit) document.querySelector(`[data-imp="${k}"]`).value = edit[k]; applyImpFields(); return [medalRank("score"), +(MED.ev.score || [0])[0] === gearScore().n]; };
    return [go(60, {}), go(60, {magic:290}), go(0, {}), go(60, {}, {...scan, int:900})]; }));
  assert.deepEqual(medal, [[3, true], [0, false], [0, false], [0, false]]);
  await b.close();
  const jobs = Object.keys(T).filter(k => T[k][30] && T[k][60]), L = [35, 40, 45, 50, 55, 60, 65, 70, 75, 80], gm = a => Math.exp(a.reduce((s, x) => s + Math.log(x), 0) / a.length);
  const avg = Object.fromEntries(L.map(l => [l, gm(jobs.map(j => T[j][l][0]))]));
  for (const k in T){ console.log(k.padEnd(12), Object.keys(T[k]).filter(l => l % 5 === 0 || l < 10).map(l => T[k][l] ? `${l}:${T[k][l].join("/")}` : `${l}:-`).join("  "));
    const lv = Object.keys(T[k]), dn = lv.slice(1).filter((l, i) => T[k][l] && T[k][lv[i]] && T[k][l][1] <= T[k][lv[i]][1]); console.log("   no rise at:", dn.join(" ") || "none"); assert(!dn.length, k); }
  console.log("GS_JOB", Object.fromEntries(jobs.map(j => [j, +gm(L.map(l => avg[l] / T[j][l][0])).toFixed(2)])));
  console.log("spread", Object.fromEntries(L.map(l => [l, jobs.map(j => +(T[j][l][1] / avg[l]).toFixed(2))])));
})();
