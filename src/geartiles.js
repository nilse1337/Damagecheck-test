/* ================= AT A GLANCE: TILES ABOUT YOUR GEAR, BUILD AND JOB =================
   Each tile is an own tile {id, k, …options}. They always look at your real character, also while the page previews
   the suggested set (REALC, set in renderAll). Everything is measured on a plain target at your level: no defense, no element, always hit. */
let REALC = null;
const GTILE = {
  perf:["🏆", "#c2740a", "Perfect build"], upg:["⬆", "#2563eb", "Best next upgrade"], slots:["📜", "#0f8f80", "Open scroll slots"], next:["🎁", "#7c3aed", "New gear soon"],
  stat:["⚖", "#be2a78", "What raises your damage"], build:["🧭", "#0b87a8", "Build check"], job:["🎓", "#4f46e5", "About your job"]};
const GTILE_KINDS = [["Your gear and build", [
  ["perf", "🏆", "Perfect build", "How close your gear is to the best you can wear at your level.", {k:"perf"}],
  ["upg", "⬆", "Best next upgrade", "The change that adds the most damage, or the most for your mesos.", {k:"upg"}],
  ["slots", "📜", "Open scroll slots", "The slots you still have open and what to scroll on them.", {k:"slots"}],
  ["next", "🎁", "New gear soon", "Better gear you can wear within 10 levels.", {k:"next"}],
  ["build", "🧭", "Build check", "What to look at in your build: stats, accuracy, gear and skill.", {k:"build"}]]],
 ["Your job", [
  ["job", "🎓", "About your job", "Short tips for your job, worked out from your own character.", {k:"job"}],
  ["stat", "⚖", "What raises your damage", "What 5 points of each stat are worth to you.", {k:"stat"}]]]];

const G_ASK = `Scan your gear first. Then this tile knows what you wear.`;
const gReal = fn => { const R = REALC; if (!R) return fn(); const o = [S.char, S.baseAcc, RR]; S.char = R.char; S.baseAcc = R.acc; try { RR = rawRange(); return fn(); } finally { [S.char, S.baseAcc, RR] = o; } };
const gTarget = () => Object.assign({}, EVAL[0], {name:"", level:S.level, avoid:0, pdef:0, mdef:0, hp:1e12, accMin:0, el:{}});
const gOpen = () => SET_SLOTS.reduce((n, s) => { const g = S.gear[s]; return n + (g && g.slots > 0 && SCROLLS.some(x => x.target === SCROLL_TARGET[g.sub]) ? g.slots : 0); }, 0);   // open slots that have a scroll with attack, stats or ACC
const gHasGear = () => SET_SLOTS.some(s => S.gear[s]);
/* the Gear page's own choices (scroll %, goal) don't count here: the tile has its own */
function gWith(set, fn){ const old = {}; Object.keys(set).forEach(k => { old[k] = S[k]; S[k] = set[k]; }); try { return fn(); } finally { Object.keys(old).forEach(k => { if (old[k] === undefined) delete S[k]; else S[k] = old[k]; }); } }
const gScroll = g => ({slotGrade:{}, scrollGrade:g, usefulGoal:"damage", usefulNew:true, usefulScroll:g > 0, usefulRowGrade:Object.fromEntries(SET_SLOTS.map(s => [s, g]))});
/* the sums are heavy: kept until your character, gear or the options change */
const GMEMO = new Map();
function gMemo(k, fn){
  const key = JSON.stringify([k, S.level, S.char, S.baseAcc, S.gear, S.builds, S.gender, S[ammoKey()], S.skill, S.skillLv, S.pots, S.dmgBuffs, S.mode, S.darkness, cozyWorld(), !!PRICES.d]);
  if (!GMEMO.has(key)){ if (GMEMO.size > 60) GMEMO.clear(); GMEMO.set(key, fn()); }
  return GMEMO.get(key);
}
const gPc = v => `+${(v * 100).toFixed(v >= 0.0995 ? 0 : 1)}%`;
/* one slot of a set on its own against what you wear (an overall takes your top and bottom off, and the other way round) */
function gOne(R, slot, nw){ const l = {[slot]:nw};
  if (slot === "overall"){ if (S.gear.top) l.top = null; if (S.gear.bottom) l.bottom = null; } else if ((slot === "top" || slot === "bottom") && S.gear.overall) l.overall = null;
  return perHitPct(evalLoadout(l, R.model, R.mob, R.base), R.base); }
/* what you do now as a part of what you would do in the best gear you can wear at this level */
const gPerfect = g => gMemo(["perf", g], () => gWith(gScroll(g), () => {
  const R = computeSets({mob:gTarget()}), now = R.base.avgHit, best = R.withScrolls.v.avgHit;
  const rows = SLOTS.map(([slot, label]) => { const p = R.pick[slot], l = R.loadScrolled[slot]; if (!p || !l) return null; const sr = R.scrollRows[slot];
    const sc = sr && sr.bestSc && sr.free > 0 ? sr : null, g = gOne(R, slot, l), raw = gOne(R, slot, {st:p.st, sub:p.sub});
    return {label, p, g, raw, sc:sc && {n:sc.free, sc:sc.bestSc.sc, rate:sc.g}}; }).filter(x => x && x.g > 0.001).sort((a, b) => b.g - a.g);
  if (R.load.stars) rows.push({label:ammoKind() === "stars" ? "Stars" : "Arrows", p:{name:R.load.stars.name}, g:perHitPct(evalLoadout({stars:R.load.stars}, R.model, R.mob, R.base), R.base)});
  return {pc:best > 0 ? Math.min(1, now / best) : 1, rows:rows.sort((a, b) => b.g - a.g)}; }));
/* the most damage for a budget: items and scrolls together, a slot may also get only a part of its scrolls. Only things with a known price.
   Per slot a list of what you could buy (cost, damage), then the best mix of all slots within the budget */
const gBudget = (g, max) => gMemo(["budget", g, max], () => gWith(gScroll(g), () => {
  const mob = gTarget(), model = gearModel(), base = valueWith({}, model, mob), R = {mob, model, base}, cls = S.char.cls, now = base.avgHit, N = 400, step = max / N;
  const twoW = g => !!g && TWO_HANDED.includes(g.sub), cost = n => { const p = priceOf(n); return p ? p[0] : null; };
  const options = (slot, okItem) => { const cur = S.gear[slot], subs = slot === "weapon" ? jobOf().weapons : SLOT_SUBS[slot], O = [];
    const add = (o, st, free, raw, c0) => { o = {...o, st0:st, free, c0}; if (c0 && raw > 0) O.push({...o, st, g:raw, raw, c:c0});
      if (g && free > 0) for (const sc of scrollsFor(SCROLL_TARGET[o.sub], g)){ const p = scrollPrice(sc); if (!p || c0 + p[0] > max) continue; const full = gOne(R, slot, {st:addSt(st, sc.st, free), sub:o.sub}); if (full <= raw + 1e-6) continue;
        for (let k = 1; k <= free && c0 + k * p[0] <= max; k++) O.push({...o, st:addSt(st, sc.st, k), g:raw + (full - raw) * k / free, raw, c:c0 + k * p[0], sc:{n:k, sc, rate:g}}); } };
    if (cur) add({slot, sub:cur.sub, keep:true, name:cur.name || SUBTYPES[cur.sub]}, cur.st, cur.slots || 0, 0, 0);
    for (const it of ITEMS){ if (!subs.includes(it.sub) || !usable(it, cls) || slot === "weapon" && !weaponOK(it.sub) || okItem && !okItem(it) || !wearCheck(it, cur).ok) continue; const c = cost(it.name); if (c == null || c > max) continue;
      add({slot, sub:it.sub, name:it.name}, it.st, it.slots, gOne(R, slot, {st:it.st, sub:it.sub}), Math.max(1, c)); }
    O.sort((a, b) => a.c - b.c || b.g - a.g); let top = 0; return O.filter(o => o.g > top + 1e-6 && (top = o.g)); };   // only what does more than everything cheaper
  const stars = () => { if (!usesStars()) return []; let top = 0; return AMMO().map(a => ({slot:"stars", name:a[0], w:a[1], c:Math.max(1, cost(a[0]) || 0), ok:cost(a[0]) != null && a[1] > curStar()[1]})).filter(o => o.ok && o.c <= max).map(o => ({...o, g:perHitPct(evalLoadout({stars:{watk:o.w}}, model, mob, base), base), raw:0})).sort((a, b) => a.c - b.c || b.g - a.g).filter(o => o.g > top + 1e-6 && (top = o.g)); };
  const memo = {}, opt = (k, f) => memo[k] || (memo[k] = f()), rest = ["hat", "gloves", "shoes", "cape", "earrings"].map(s => options(s)).concat([stars()]);
  // an overall or a top with a bottom, a two-handed weapon or a shield: every combination is worked out, the best one wins
  const bodies = S.gear.overall ? [["overall"]] : [["overall"], ["top", "bottom"]], arms = [["weapon"], ["weapon1", "shield"]].filter(a => a.length === 1 || !twoW(S.gear.weapon) || jobOf().weapons.some(w => !TWO_HANDED.includes(w)));
  let win = null;
  for (const b of bodies) for (const a of arms){
    const G = [...rest, ...b.map(s => opt(s, () => options(s))), ...a.map(s => opt(s, () => s === "weapon1" ? options("weapon", it => !TWO_HANDED.includes(it.sub)) : s === "weapon" ? options("weapon", it => !S.gear.shield || !TWO_HANDED.includes(it.sub)) : options(s)))];
    let best = new Float64Array(N + 1), how = [];
    for (const L of G){ const nx = best.slice(), h = new Int16Array(N + 1).fill(-1); L.forEach((o, i) => { const w = Math.ceil(o.c / step - 1e-9), v = Math.log1p(o.g); for (let m = N; m >= w; m--) if (best[m - w] + v > nx[m] + 1e-12){ nx[m] = best[m - w] + v; h[m] = i; } }); best = nx; how.push(h); }
    const pick = []; let m = N; for (let i = G.length - 1; i >= 0; i--){ const k = how[i][m]; if (k < 0) continue; const o = G[i][k]; pick.push(o); m -= Math.ceil(o.c / step - 1e-9); }
    if (pick.some(o => o.slot === "shield") && twoW(pick.find(o => o.slot === "weapon") || S.gear.weapon)) continue;
    const load = {}; pick.forEach(o => { if (o.slot === "stars") load.stars = {watk:o.w}; else load[o.slot] = {st:o.st, sub:o.sub}; }); if (load.overall){ if (S.gear.top) load.top = null; if (S.gear.bottom) load.bottom = null; }
    const v = evalLoadout(load, model, mob, base).v.avgHit; if (!win || v > win.v) win = {v, pick}; }
  const pick = win ? win.pick : [];
  return pick.sort((x, y) => y.g - x.g).map(o => ({slot:o.slot, name:o.keep ? "" : o.name, sc:o.sc ? o.sc.sc.stat : "", n:o.sc ? o.sc.n : 0})); }));
/* the list on the tile for a budget: the best mix, then 0 of the scrolls for your other open slots. With − and + it becomes your own list, kept on the tile
   (t.own, one per scroll % and budget) until Reset. A row = {slot, name of the new item ("" = what you wear), sc: stat of the scroll, n: how many; -1 = don't buy the item} */
const gMixKey = (g, max) => `${g}:${max}`;
const gMix = (own, g, max) => gMemo(["mix", own, g, max], () => gWith(gScroll(g), () => {
  const mob = gTarget(), model = gearModel(), base = valueWith({}, model, mob), R = {mob, model, base}, cost = n => { const p = priceOf(n); return p ? p[0] : 0; };
  const gain = (slot, st, sub) => gOne(R, slot, {st, sub});
  const row = x => { const cur = S.gear[x.slot], lbl = (SLOTS.find(s => s[0] === x.slot) || [])[1];
    if (x.slot === "stars"){ const a = usesStars() && AMMO().find(a => a[0] === x.name); if (!a || a[1] <= curStar()[1]) return null; const on = x.n >= 0, g1 = perHitPct(evalLoadout({stars:{watk:a[1]}}, model, mob, base), base);
      return {...x, label:ammoKind() === "stars" ? "Stars" : "Arrows", lo:-1, hi:0, load:on ? {watk:a[1]} : null, g:on ? g1 : 0, cost:on ? cost(x.name) : 0}; }
    const it = x.name ? ITEMS.find(i => i.name === x.name) : cur && {name:cur.name || SUBTYPES[cur.sub], sub:cur.sub, st:cur.st, slots:cur.slots || 0}; if (!it || x.name && cur && cur.name === x.name) return null;   // bought and scanned since
    const raw = x.name ? gain(x.slot, it.st, it.sub) : 0, free = g ? it.slots || 0 : 0;
    let L = free ? scrollsFor(SCROLL_TARGET[it.sub], g).filter(scrollPrice).map(sc => ({sc, p:scrollPrice(sc)[0], each:(gain(x.slot, addSt(it.st, sc.st, free), it.sub) - raw) / free})).filter(s => s.each > 1e-6) : [];
    const s = L.find(s => s.sc.stat === x.sc) || L.sort((a, b) => b.each / b.p - a.each / a.p)[0]; if (!x.name && !s) return null;
    const lo = x.name ? -1 : 0, hi = s ? free : 0, n = Math.max(lo, Math.min(hi, x.n)), k = Math.max(0, n), on = n >= 0;
    return {...x, n, lo, hi, label:lbl, sc:s ? s.sc.stat : "", each:s && s.each, unit:s && s.p, load:on && (x.name || k) ? {st:s ? addSt(it.st, s.sc.st, k) : it.st, sub:it.sub} : null, g:on ? raw + (s ? s.each * k : 0) : 0, cost:on ? cost(x.name) + (s ? s.p * k : 0) : 0}; };
  let rows = (own || gBudget(g, max)).map(row).filter(Boolean); const has = s => rows.some(x => x.slot === s);
  // the other things you wear that have open slots, unless the list replaces them
  rows = rows.concat(SET_SLOTS.filter(s => S.gear[s] && !has(s) && !(has("overall") && (s === "top" || s === "bottom"))).map(s => row({slot:s, name:"", sc:"", n:0})).filter(Boolean).sort((a, b) => b.each / b.unit - a.each / a.unit));
  const load = {}; rows.forEach(x => { if (x.load) load[x.slot] = x.load; }); if (load.overall){ if (S.gear.top) load.top = null; if (S.gear.bottom) load.bottom = null; } if ((load.top || load.bottom) && S.gear.overall) load.overall = null;
  const now = base.avgHit, all = now > 0 ? evalLoadout(load, model, mob, base).v.avgHit / now - 1 : 0;
  return {rows, spent:rows.reduce((s, x) => s + x.cost, 0), g:now >= 300 ? all : rows.reduce((v, x) => v * (1 + x.g), 1) - 1}; }));   // small numbers are rounded too much for the whole sum
const gUpgrades = g => gMemo(["upg", g], () => gWith(gScroll(g), () => { const L = usefulList(computeSets({mob:gTarget()})); L.forEach(x => { x.cost = PRICES.d ? upgradeCost(x).total : null; }); return L; }));
const gSoon = () => gMemo("next", () => { const lv = S.level, G = BUILDS[buildGroup()] || null;
  return gWith(gScroll(0), () => { const mob = gTarget(); WEAR_PLUS = G ? {[G.main]:40} : null;   // ten levels = 50 AP: about 10 for the stat your gear asks for, the rest in your main stat
    try { S.level = lv + 10; const R = computeSets({mob});
      return SLOTS.map(([slot, label]) => { const p = R.pick[slot]; if (!p || !p.it || p.it.lv <= lv || R.load[slot] == null) return null; return {label, name:p.name, lv:p.it.lv, g:gOne(R, slot, {st:p.st, sub:p.sub})}; }).filter(x => x && x.g > 0.001).sort((a, b) => b.g - a.g);
    } finally { WEAR_PLUS = null; S.level = lv; } }); });
/* average hit, crits counted, not rounded: small steps stay visible */
function gAvg(d, model){ const r = rangeWith(d, model), c = S.char, cr = Math.max(0, Math.min(100, c.critRate + potSum("critRate") + (d.critRate || 0))) / 100, cd = Math.max(0, (c.critDmg + potSum("critDamage") + (d.critDamage || 0)) / 100 - 1); return (r.min + r.max) / 2 * (1 + cr * cd); }
const gStats = () => gMemo("stat", () => { const model = gearModel(), b = gAvg({}, model), magic = RR.sk.type === "magic", up = k => k.toUpperCase(), ks = magic ? ["int"] : [model.wm.P, ...model.wm.Q], main = ks[0], atk = magic ? "matk" : "watk", A = magic ? "M.ATK" : "W.ATK";
  const v = d => b > 0 ? gAvg(d, model) / b - 1 : 0, rows = [[`+5 ${A}`, v({[atk]:5})], ...ks.map(k => [`+5 ${up(k)}`, v({[k]:5})]), ["+5% crit rate", v({critRate:5})], ["+5% crit damage", v({critDamage:5})]];
  const m1 = v({[main]:20}), a1 = v({[atk]:20});
  return {A, main:up(main), rate:m1 > 0 ? a1 / m1 : 0, rows:rows.sort((x, y) => y[1] - x[1]).slice(0, 5)}; });

/* ---------- build check: only things worth a look, the most important first ---------- */
const gChecks = () => gMemo("build", () => { const L = [], add = (t, x, bad) => L.push({t, x, bad:bad !== false}), G = BUILDS[buildGroup()] || null, cb = currentBuild(), sk = RR.sk;
  if (S.skillLv < sk.max) add(`${esc(sk.name)} is Lv ${S.skillLv} of ${sk.max}`, "Every level of your attack skill adds damage.");
  if (gHasGear()){
    if (S.gearLv && S.level > S.gearLv) add(`Gear scanned at Lv ${S.gearLv}, you are ${S.level}`, "Scan it again if you changed something.");
    if (G && cb && cb.gk !== "bandit" && S.charImported){ const b = baseStats(), up = G.stat.toUpperCase(), M = G.main.toUpperCase(), have = b[G.stat], need = secReq(S.level), floor = cb.gk === "assassin" ? DEX_FLOOR : 4;
      if (cb.k === "std" && have < need) add(`${need - have} more ${up} for gear of Lv ${S.level}`, `Your build keeps ${up} at about your level − 10. You have ${have} without gear.`);
      else if (cb.k === "std" && have > need + 10) add(`${have - need} more ${up} than your gear needs`, `Put your next points in ${M}.`);
      else if (cb.k === "none" && have > floor + 3) add(`You picked ${esc((G.list.find(x => x.k === "none") || {}).l || "")}, but have ${have} ${up}`, `That build keeps ${up} at ${floor}. Not your build? Pick another one on the Gear page.`); }
    const P = gPerfect(60), w = P.rows.find(x => x.label === "Weapon" && x.p.it && !x.p.keep); if (w && w.g > 0.05) add(`A better weapon: ${esc(w.p.name)}`, `${gPc(w.g)} damage per hit with 60% scrolls that all work.`);
    const none = P.rows.filter(x => { const s = SLOTS.find(y => y[1] === x.label); return s && !S.gear[s[0]] && !((s[0] === "top" || s[0] === "bottom") && S.gear.overall) && !(s[0] === "overall" && (S.gear.top || S.gear.bottom)); }).map(x => x.label.toLowerCase());
    if (none.length) add(`Nothing on: ${none.join(", ")}`, "You can already wear something there that adds damage.");
    const open = gOpen(); if (open) add(`${open} open scroll slot${open === 1 ? "" : "s"}`, "Free room for more damage."); }
  { const A = totalAcc(), near = EVAL.filter(e => !e.isPQ && !e.isBoss && !isSpecialMob(e) && Math.abs(e.level - S.level) <= 5), miss = near.filter(e => hitChance(S.level, A, e.level, e.avoid, S.mode) < 0.995);
    if (miss.length) add(near.length === 1 ? `You sometimes miss ${esc(miss[0].name)}` : `You sometimes miss ${miss.length === near.length ? "all" : miss.length + " of the"} ${near.length} monsters around your level`, `More ACC helps there: every ${S.char.cls === "magician" ? "INT" : "DEX"} gives ${(1.2 / CLASSES[S.char.cls].div).toFixed(2)} ACC.`); }
  return L; });

/* ---------- job tips: only what follows from the site's own skill, weapon and monster numbers ---------- */
const gTips = () => gMemo("job", () => { const j = jobOf(), T = [], add = (t, x) => T.push([t, x]), claw = (S.gear.weapon ? S.gear.weapon.sub : defaultWeapon()) === 22, L = skillsForJob().filter(s => s.k !== "basic" && (j.cls !== "thief" || claw === ["lucky-seven", "drain", "avenger"].includes(s.k))),   // thieves: only the skills of the weapon in hand
    cls = CLASSES[S.char.cls], G = BUILDS[buildGroup()] || null;
  const tot = s => { const a = skillAt(s, s.max); return a.S * a.hits; }, one = L.filter(s => !s.tg).sort((a, b) => tot(b) - tot(a))[0], many = L.filter(s => s.tg > 1).sort((a, b) => tot(b) * b.tg - tot(a) * a.tg)[0], pc = s => Math.round(tot(s) * 100);
  if (one && many){ let n = 2; while (n <= many.tg && tot(many) * n <= tot(one)) n++;
    if (n <= many.tg) add(`${many.name} from ${n} monsters`, `${one.name} does ${pc(one)}% to one monster, ${many.name} ${pc(many)}% to each of up to ${many.tg}. From <b>${n} monsters</b> together, ${many.name} does more in total. Both at their highest level, before weaknesses.`); 
    else add(`${one.name} for damage`, `${one.name} does ${pc(one)}% to one monster. That is more than ${many.name} does in total (${pc(many)}% to each of ${many.tg}).`); }
  else if (one && L.some(s => s !== one && !s.tg && tot(s) === tot(one))){ const E = L.filter(s => !s.tg && tot(s) === tot(one)).map(s => s.name); add(`${E.join(" and ")} hit equally hard`, `At their highest level they do ${pc(one)}% damage in total.`); }
  else if (one) add(`${one.name} is your main skill`, `At Lv ${one.max} it does ${pc(one)}% damage${skillAt(one, one.max).hits > 1 ? ` over ${skillAt(one, one.max).hits} hits` : ""}.`);
  [...new Set(L.map(s => s.el).filter(Boolean))].forEach(el => { const A = EVAL.filter(e => !e.isPQ && !e.isBoss && !isSpecialMob(e)), of = v => A.filter(e => (e.el && e.el[el]) === v), W = of(1).sort((a, b) => Math.abs(a.level - S.level) - Math.abs(b.level - S.level)), I = of(-2), N = el[0].toUpperCase() + el.slice(1);
    if (W.length) add(`${N}: ${W.length} weak monster${W.length === 1 ? "" : "s"}`, `${W.length === 1 ? "It takes" : "They take"} <b>+${Math.round((S.weakMul - 1) * 100)}%</b> damage from ${esc(L.filter(s => s.el === el).map(s => s.name).join(" and "))}. ${W.length === 1 ? "It is" : "Closest to your level:"} ${W.slice(0, 3).map(e => `<b>${esc(e.name)}</b> (Lv ${e.level})`).join(", ")}.${I.length ? ` Skip ${I.slice(0, 2).map(e => esc(e.name)).join(" and ")}: ${I.length === 1 ? "it is" : "they are"} immune.` : ""}`); });
  if (S.char.cls !== "magician" && S.char.cls !== "beginner"){ const W = j.weapons.filter(w => w !== 9 || j.cls === "warrior").map(w => [w, WEAPON_MODEL(w)]), s1 = [...new Set(W.map(x => x[1].W))].sort((a, b) => b - a), P = W[0][1].P.toUpperCase();
    if (s1.length > 1){ const g = v => W.filter(x => x[1].W === v).map(x => SUBTYPES[x[0]].toLowerCase()).join(" or "); add(`Your weapon changes what ${P} does`, `In your highest attack ${P} counts <b>${s1[0]}×</b> with a ${g(s1[0])}, ${s1.slice(1).map(v => `${v}× with a ${g(v)}`).join(", ")}. ${W[0][1].Q.map(x => x.toUpperCase()).join(" and ")} count${W[0][1].Q.length > 1 ? "" : "s"} 1×.`); }
    else add(`${P} counts ${s1[0]}×`, `In your highest attack every ${P} counts ${s1[0]} times as much as a point of ${W[0][1].Q.map(x => x.toUpperCase()).join(" or ")}.`);
    if (j.weapons.some(w => TWO_HANDED.includes(w)) && j.weapons.some(w => !TWO_HANDED.includes(w)) && j.cls === "warrior") add("One-handed leaves room for a shield", "You can't wear a shield with a two-handed weapon. Count the shield's stats when you compare the two."); }
  if (S.char.cls === "magician") add("Your spells can miss too", `Spells use the same hit check as weapons, with your ACC against the monster's avoid. You get <b>${(1.2 / cls.div).toFixed(2)} ACC</b> per INT, ${(0.6 / cls.div).toFixed(2)} per LUK and ${(2 / cls.div).toFixed(2)} per level. DEX gives you none.`);
  else if (cls) add(`1 DEX = ${(1.2 / cls.div).toFixed(2)} ACC`, `LUK gives ${(0.6 / cls.div).toFixed(2)} ACC per point, and every level ${(2 / cls.div).toFixed(2)}. ACC decides whether you hit monsters above your level.`);
  add("Higher monsters take less from you", `5 levels above you: ${Math.round((1 - levelScale(S.level, S.level + 5)) * 100)}% less damage. 10 levels above you: ${Math.round((1 - levelScale(S.level, S.level + 10)) * 100)}% less.`);
  if (!j.sub && S.char.cls !== "beginner"){ const next = Object.values(JOBS).filter(x => x.cls === j.cls && x.sub && !x.third); add("Your next job is at Lv 30", next.map(x => `<b>${esc(x.label)}</b>: ${x.weapons.filter(w => w !== 9 || j.cls !== "bowman").map(w => SUBTYPES[w].toLowerCase()).join(", ")}`).join(". ") + "."); }
  return [...gBuildTips(), ...T]; });

/* the builds of your job: yours first, then the others with what they would do to your damage now (the same AP, moved between the two stats) */
const GB_TXT = {std:(M, s, G) => `You keep ${s} at about your level − 10, so you can wear all gear of your class. The rest goes into ${M}.`, low:(M, s) => `Only as much ${s} as the gear you really want asks for, and more ${M}. Some gear stays out of reach.`,
  none:(M, s, G) => `No points in ${s} at all, everything in ${M}. Gear that asks for ${s} only fits with ${s} from your other gear.`};
const GB_BANDIT = {std:"Mostly LUK, with DEX at about your level − 5 for the DEX daggers of your level.", str:"STR at about your level − 5 for the STR daggers, DEX only for armor, and the rest in LUK.", low:"DEX only for armor, no STR and more LUK. The newest DEX daggers stay out of reach.", none:"No points in DEX or STR, everything in LUK. Gear that asks for DEX only fits with DEX from your other gear."};
function gBuildTips(){
  const gk = buildGroup(), G = gk && BUILDS[gk]; if (!G) return []; const cb = currentBuild(), M = G.main.toUpperCase(), s = G.stat.toUpperCase(), known = !!(S.charImported || S.charTemplate) && gHasGear(), b = baseStats(), model = gearModel(), now = gAvg({}, model);
  const text = B => gk === "bandit" ? GB_BANDIT[B.k] : GB_TXT[B.k](M, s), mine = cb && G.list.find(x => x.k === cb.k), T = [];
  if (mine) T.push([`Your build: ${esc(mine.l)}`, text(mine) + (known ? ` You have <b>${b[G.stat]} ${s}</b> without gear.` : "")]);
  G.list.filter(B => B !== mine).forEach(B => { let sh = null;
    if (known && gk === "bandit") sh = buildShift(B.k); else if (known && B.k !== "low"){ const x = (B.k === "std" ? secReq(S.level) : gk === "assassin" ? DEX_FLOOR : 4) - b[G.stat]; sh = {[G.stat]:x, [G.main]:-x}; }
    const L = sh ? Object.entries(sh).filter(([, v]) => v) : [], v = L.length && now > 0 ? gAvg(sh, model) / now - 1 : 0, big = L.some(([, n]) => Math.abs(n) >= 3);
    T.push([`${mine ? "Other build" : "Build"}: ${esc(B.l)}`, text(B) + (big ? ` For you now: ${L.map(([k, n]) => `${n > 0 ? "+" : "−"}${Math.abs(n)} ${k.toUpperCase()}`).join(", ")}, <b>${v < 0 ? "−" : "+"}${Math.abs(v * 100).toFixed(1)}%</b> damage per hit with the same gear.` : "")]); });
  return T; }

/* ---------- the tiles themselves ---------- */
const gSel = (t, k, lbl, L, cur) => `<label class="gsel"${k === "mx" ? ' title="What you want to spend in total, on items and scrolls together. Only things with a known price count"' : ""}><span>${lbl}</span><select data-gopt="${t.id}:${k}">${L.map(([v, n]) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${n}</option>`).join("")}</select></label>`;
const G_SC = [[0, "None"], [100, "100%"], [60, "60%"], [10, "10%"]], G_MAX = [[0, "Any"], [100e6, "100m"], [50e6, "50m"], [25e6, "25m"], [10e6, "10m"], [5e6, "5m"], [1e6, "1m"], [3e5, "300k"]];
const gGrade = t => G_SC.some(x => x[0] === t.sg) ? t.sg : 60, gMax = t => G_MAX.some(x => x[0] === t.mx) ? t.mx : 0;
const gRow = (l, v, tip, sub) => `<div${tip ? ` title="${esc(tip)}"` : ""}${sub ? ' class="g2"' : ""}><span class="gl">${l}</span><b>${v}</b>${sub || ""}</div>`;
const gStat = s => esc({"Magic Attack":"M.ATK", Attack:"W.ATK"}[s] || s);
const gMixRow = (t, x, i, g) => { const sc = x.sc ? `${gStat(x.sc)} ${g}%` : "", b = (d, s, a, off) => `<button type="button" data-gstep="${t.id}:${i}:${d}" aria-label="${a}: ${esc(x.name || x.label)}"${off ? " disabled" : ""}>${s}</button>`;
  return `<div class="gmr${x.n > 0 || x.n === 0 && x.name ? "" : " zero"}"><span class="gl" title="${esc(x.name || `Your ${x.label.toLowerCase()}`)}">${x.name ? esc(x.name) : `${x.label} ${sc}`}</span><span class="gstep gctl">${b(-1, "−", "One less", x.n <= x.lo)}<b>${x.n < 0 ? "✕" : x.hi ? x.n : 1}</b>${b(1, "+", "One more", x.n >= x.hi)}</span><b>${x.g > 0.00005 ? `<i class="up">${gPc(x.g)}</i>` : "—"}</b>
    <small class="gl">${x.n < 0 ? "Not buying it" : x.name ? sc ? `${sc}: +${(x.each * 100).toFixed(1)}% each` : x.label : `+${(x.each * 100).toFixed(1)}% each · ~${fmtMz(Math.round(x.unit))}`}</small><small>${x.cost ? `~${fmtMz(Math.round(x.cost))}` : ""}</small></div>`; };
const gBit = x => x.sc && x.sc.sc ? `${x.sc.n}× ${esc({"Magic Attack":"M.ATK", Attack:"W.ATK"}[x.sc.sc.stat] || x.sc.sc.stat)} ${x.sc.rate}%` : "";
/* how many scrolls, and what every one that works adds (the item itself left out) */
const gEach = x => { const v = (x.g - (x.raw || 0)) / x.sc.n; return v > 0.00005 ? `+${(v * 100).toFixed(v < 0.001 ? 2 : 1)}%` : ""; };
const gScr = x => { const b = gBit(x), e = b && gEach(x); return b ? `<small class="gl">${b} scroll${x.sc.n === 1 ? "" : "s"}</small><small>${e ? `${e} each` : ""}</small>` : ""; };
function gearTile(t, at, plain){ return gReal(() => { const [ico, col, lbl] = GTILE[t.k], go = `${at} data-tilego="#gear"`, out = (val, sub, ex, a) => plain(t, a || at, ico, col, lbl, val, sub, ex), opts = h => `<div class="gopts dctl gctl">${h}</div>`, rows = L => `<div class="xrows">${L.join("")}</div>`;
  if (t.k === "job"){ const T = gTips(), n = T.length, i = (GTIP[t.id] || 0) % n;   // every tip is there, on top of each other: the tile keeps its size and they fade over
    return out("", `${esc(jobOf().label.replace(/ \(.*/, ""))} · <span class="gtn">${i + 1}</span> of ${n}`, `<div class="gtips">${T.map((x, k) => `<div class="gtip${k === i ? " on" : ""}" aria-hidden="${k !== i}"><b>${x[0]}</b><p>${x[1]}</p></div>`).join("")}</div>${opts(`<button type="button" class="gnav" data-gtip="${t.id}:-1" aria-label="Previous tip">‹</button><span class="gdots">${T.map((_, k) => `<i class="${k === i ? "on" : ""}" data-gdot="${t.id}:${k}"></i>`).join("")}</span><button type="button" class="gnav" data-gtip="${t.id}:1" aria-label="Next tip">›</button>`)}`); }
  if (t.k === "stat"){ const s = gStats(); return out(s.rate ? `1 ${s.A} <span class="vunit">≈ ${s.rate.toFixed(1)} ${s.main}</span>` : "—", "Extra damage per hit, crits counted:", rows(s.rows.map(([l, v]) => gRow(l, `<i class="${v > 0.00005 ? "up" : ""}">+${(v * 100).toFixed(1)}%</i>`)))); }
  if (t.k === "build"){ const L = gChecks(), n = L.length; return out(n ? `${n} <span class="vunit">thing${n === 1 ? "" : "s"} to look at</span>` : `<span class="ok">Looks good</span>`, n ? "" : gHasGear() ? "Your stats, accuracy, gear and skill are in order for your level." : "Scan your gear too, so this tile can check it.", n ? `<div class="glist">${L.slice(0, 3).map(x => `<div><b>${x.t}</b><small>${x.x}</small></div>`).join("")}${n > 3 ? `<em>and ${n - 3} more: ${L.slice(3).map(x => x.t).join(" · ")}</em>` : ""}</div>` : "", gHasGear() ? go : at + ' data-tilego="#gear"'); }
  if (!gHasGear()) return out("—", G_ASK, `<div class="tf"><span class="tmore">Go to Gear</span></div>`, go);
  if (t.k === "perf"){ const g = gGrade(t), mx = PRICES.d ? gMax(t) : 0, own = mx && t.own && t.own[gMixKey(g, mx)];
    if (mx){ const M = gMix(own || null, g, mx), over = M.spent - mx, w = Math.min(100, M.spent / mx * 100), any = M.rows.length, sum = `~${fmtMz(Math.round(M.spent))}`;
      return out(`${gPc(M.g)} <span class="vunit">damage</span>`, own ? `Your own choice at Lv ${S.level}${g ? `, if every ${g}% scroll works` : ""}.` : any ? `The most you can add with <b>${fmtMz(mx)}</b> at Lv ${S.level}${g ? `, if every ${g}% scroll works` : ", without scrolls"}.` : `Nothing with a known price up to ${fmtMz(mx)} adds damage.`,
        `${any ? `<div class="xrows gmix">${M.rows.map((x, i) => gMixRow(t, x, i, g)).join("")}</div>` : ""}${opts(gSel(t, "sg", "Scrolls", G_SC, g) + gSel(t, "mx", "Budget", G_MAX, mx))}<div class="gsum gctl">${own ? `<button type="button" data-greset="${t.id}" title="Back to the best mix for ${fmtMz(mx)}">↺ Reset</button>` : ""}<div class="gbar${over > 0 ? " over" : ""}"><i style="width:${w}%"></i></div><b class="${over > 0 ? "over" : ""}">${sum}</b><small>of ${fmtMz(mx)}</small></div>`, go); }
    const P = gPerfect(g), pc = Math.round(P.pc * 1000) / 10, off = Math.round((100 - pc) * 10) / 10;
    return out(`${pc}<span class="vunit">%</span>`, `${off > 0 ? `<b>${off}%</b> below` : "This is"} the best gear you can wear at Lv ${S.level}${g ? `, every ${g}% scroll working` : ", without new scrolls"}.`,
      `<div class="gbar" role="img" aria-label="${pc}%"><i style="width:${pc}%"></i></div>${P.rows.length ? rows(P.rows.slice(0, 3).map(x => gRow(`${x.label}: ${x.p.keep ? "scroll yours" : esc(x.p.name)}`, `<i class="up">${gPc(x.g)}</i>`, x.p.name, gScr(x)))) : ""}${opts(gSel(t, "sg", "Scrolls", G_SC, g) + (PRICES.d ? gSel(t, "mx", "Budget", G_MAX, mx) : ""))}`, go); }
  if (t.k === "upg"){ const g = gGrade(t), by = t.by === "mesos" && PRICES.d ? "mesos" : "dmg", A = gUpgrades(g), L = by === "mesos" ? A.filter(x => x.cost > 0).sort((a, b) => b.g / b.cost - a.g / a.cost) : A, x = L[0];
    const nm = x => x.kind === "scroll" ? `Scroll your ${esc((SLOTS.find(s => s[0] === x.slot) || [])[1] || "item").toLowerCase()}` : x.rebuy ? `A fresh ${esc(x.name)}` : esc(x.name), ct = x => x.cost ? ` · ~${fmtMz(x.cost)}` : "";
    return out(x ? `<span class="gname">${nm(x)}</span>` : "—", x ? `<b class="gup">${gPc(x.g)}</b> damage per hit${ct(x)}${gBit(x) ? `<br>${gBit(x)} scroll${x.sc.n === 1 ? "" : "s"}${gEach(x) ? `, <b class="gup">${gEach(x)}</b> for each that works` : ""}` : ""}` : by === "mesos" ? "No upgrade with a known price right now." : "Nothing you can wear or scroll now adds damage.",
      `${L.length > 1 ? rows(L.slice(1, 4).map(y => gRow(nm(y), `<i class="up">${gPc(y.g)}</i>${y.cost ? ` <small>~${fmtMz(y.cost)}</small>` : ""}`, "", gScr(y)))) : ""}${opts(gSel(t, "sg", "Scrolls", G_SC, g) + (PRICES.d ? gSel(t, "by", "Sort by", [["dmg", "Damage"], ["mesos", "Per meso"]], by) : ""))}`, go); }
  if (t.k === "slots"){ const g = gGrade(t) || 60, n = gOpen(), L = n ? gUpgrades(g).filter(x => x.kind === "scroll") : [];
    return out(`${n} <span class="vunit">open slot${n === 1 ? "" : "s"}</span>`, !n ? "Everything you wear is fully scrolled." : L.length ? "What adds the most damage, if all scrolls work:" : "No scroll of this kind adds damage on them.",
      `${L.length ? rows(L.slice(0, 4).map(x => gRow((SLOTS.find(s => s[0] === x.slot) || [])[1], `<i class="up">${gPc(x.g)}</i>${x.cost ? ` <small>~${fmtMz(x.cost)}</small>` : ""}`, "", gScr(x)))) : ""}${n ? opts(gSel(t, "sg", "Scrolls", G_SC.slice(1), g)) : ""}`, go); }
  const L = gSoon(), x = L[0];
  return out(x ? `<span class="gname">${esc(x.name)}</span>` : "—", x ? `${x.label} from <b>Lv ${x.lv}</b>: <b class="gup">${gPc(x.g)}</b> damage per hit, without scrolls.` : `No new gear up to Lv ${S.level + 10} does more damage than what you can already wear.`,
    L.length > 1 ? rows(L.slice(1, 5).sort((a, b) => a.lv - b.lv).map(y => gRow(`Lv ${y.lv}: ${esc(y.name)}`, `<i class="up">${gPc(y.g)}</i>`, y.label))) : "", go); }); }
/* the line "Now: …" in the window behind the + */
function gearNow(t){ return gReal(() => t.k === "job" ? `${gTips().length} tips` : t.k === "stat" ? (s => s.rate ? `1 ${s.A} ≈ ${s.rate.toFixed(1)} ${s.main}` : "")(gStats()) : t.k === "build" ? (n => n ? `${n} to look at` : "looks good")(gChecks().length) : !gHasGear() ? "" :
  t.k === "perf" ? `${Math.round(gPerfect(60).pc * 100)}%` : t.k === "upg" ? (x => x ? `${x.name} ${gPc(x.g)}` : "")(gUpgrades(60)[0]) : t.k === "slots" ? `${gOpen()} open` : (x => x ? `${x.name} (Lv ${x.lv})` : "")(gSoon()[0])); }
document.addEventListener("change", ev => { const e = ev.target.closest && ev.target.closest("[data-gopt]"); if (!e) return; const [id, k] = e.dataset.gopt.split(":"), t = tileById(id); if (!t) return; t[k] = k === "by" ? e.value : +e.value; renderAll(); });
/* − and + on the list for a budget, and Reset. The list keeps its place while the tile is drawn again */
document.addEventListener("click", ev => { const b = ev.target.closest("[data-gstep],[data-greset]"); if (!b) return; const [id, i, d] = (b.dataset.gstep || b.dataset.greset).split(":"), t = tileById(id); if (!t) return;
  const g = gGrade(t), mx = gMax(t), k = gMixKey(g, mx), own = Object.assign({}, t.own), q = s => document.querySelector(`#summary [data-tid="${id}"] ${s}`), top = q(".gmix") ? q(".gmix").scrollTop : 0;
  if (b.dataset.greset) delete own[k]; else { const L = gReal(() => gMix(own[k] || null, g, mx)).rows.map(({slot, name, sc, n}) => ({slot, name, sc, n})); if (!L[i]) return; L[i].n += +d; own[k] = L; }
  if (Object.keys(own).length) t.own = own; else delete t.own;
  renderAll(); if (q(".gmix")) q(".gmix").scrollTop = b.dataset.greset ? 0 : top; const f = b.dataset.gstep && q(`[data-gstep="${b.dataset.gstep}"]`); if (f && !f.disabled) f.focus({preventScroll:true}); });
/* About your job: the next tip by itself every 10 seconds, round and round. It waits while you point at the tile, or drag one, or the page is in the background */
const GTIP = {}, GTIP_MS = 10000; let gtipAt = performance.now();
function gtipShow(id, i){ const el = document.querySelector(`#summary [data-tid="${id}"]`), L = el ? [...el.querySelectorAll(".gtip")] : [], n = L.length; if (!n) return; GTIP[id] = i = ((i % n) + n) % n;
  L.forEach((x, k) => { x.classList.toggle("on", k === i); x.setAttribute("aria-hidden", k !== i); }); el.querySelectorAll(".gdots i").forEach((x, k) => x.classList.toggle("on", k === i)); el.querySelector(".gtn").textContent = i + 1; }
document.addEventListener("click", ev => { const b = ev.target.closest("[data-gtip],[data-gdot]"); if (!b) return; const [id, i] = (b.dataset.gtip || b.dataset.gdot).split(":"); gtipAt = performance.now(); gtipShow(id, b.dataset.gtip ? (GTIP[id] || 0) + +i : +i); });
setInterval(() => { const el = document.querySelector("#summary .tile:has(.gtips)"); if (!el || document.hidden || DRAG || el.matches(":hover") && matchMedia("(hover:hover)").matches || el.querySelector(":focus-visible")){ gtipAt = el ? Math.max(gtipAt, performance.now() - GTIP_MS / 2) : performance.now(); return; }
  if (performance.now() - gtipAt < GTIP_MS) return; gtipAt = performance.now(); gtipShow(el.dataset.tid, (GTIP[el.dataset.tid] || 0) + 1); }, 500);
