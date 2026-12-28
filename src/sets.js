/* ================= SUGGESTED SET + SCROLLS + PREVIEW ================= */
if (!S.gearView || S.gearView === "scrolled") S.gearView = S.gearView ? "set" : "current";   // which gear the Monsters page uses: current | set | scrolled
S.scrollGrade = 60;                         // default per item (the global switch is gone)
if (!S.slotGrade) S.slotGrade = {};        // per slot: 0 = no scrolls, 100 / 60 / 10; missing = global choice
const gradeOf = slot => S.slotGrade[slot] !== undefined ? S.slotGrade[slot] : S.scrollGrade;
const CHAOS = -10;                         // the choice "Chaos": also 10%, but a failed one can destroy the item, so it is never mixed with the normal 10%
const scrollsFor = (target, g) => SCROLLS.filter(x => x.target === target && x.rate === Math.abs(g) && x.destroy === (g < 0));
const gradeLbl = g => g < 0 ? "Chaos" : g + "%";
const scRate = sc => (sc.destroy ? "Chaos " : "") + sc.rate + "%";
const TWO_HANDED = [12,13,14,15,16,19,20,22];
const SET_SLOTS = ["weapon","hat","overall","top","bottom","gloves","shoes","cape","shield","earrings"];
const addSt = (a, b, k) => { const o = Object.assign({}, a); Object.keys(b || {}).forEach(x => o[x] = (o[x] || 0) + b[x]*(k === undefined ? 1 : k)); return o; };

/* delta of a whole loadout (slot -> stats) against the current gear; weapon stats replace the (estimated) current weapon */
function loadoutDelta(load, model){
  let d = {};
  const curWeapon = S.gear.weapon;
  const curW = curWeapon ? (curWeapon.st.watk || 0) : model.watk;
  const curM = curWeapon ? (curWeapon.st.matk || 0) : Math.max(0, S.char.magic - Math.floor(S.char.int/2));
  for (const slot of SET_SLOTS){
    const cur = S.gear[slot], nw = load[slot];
    if (nw === undefined) continue;                       // slot unchanged
    const newSt = nw ? nw.st : {};
    if (slot === "weapon"){
      const o = Object.assign({}, newSt), c = Object.assign({}, cur ? cur.st : {});
      d.watk = (d.watk || 0) + (o.watk || 0) - curW; d.matk = (d.matk || 0) + (o.matk || 0) - curM;
      delete o.watk; delete o.matk; delete c.watk; delete c.matk;
      d = addSt(addSt(d, o), c, -1);
    } else d = addSt(addSt(d, newSt), cur ? cur.st : {}, -1);
  }
  if (load.stars) d.watk = (d.watk || 0) + load.stars.watk - curStar()[1];   // throwing stars add W.ATK
  return d;
}
function evalLoadout(load, model, mob, base){
  const d = loadoutDelta(load, model);
  const wsub = load.weapon ? load.weapon.sub : (S.gear.weapon ? S.gear.weapon.sub : defaultWeapon());
  let mdl = model, d2 = d;
  if (RR.sk.type !== "magic"){
    const wm = WEAPON_MODEL(wsub), c = S.char;
    mdl = Object.assign({}, model, {wm, P:c[wm.P] || 0, Q:wm.Q.reduce((s,k) => s + (c[k] || 0), 0), watk: Math.max(1, model.watk + (d.watk || 0))});
    d2 = Object.assign({}, d); delete d2.watk;
  }
  const v = valueWith(d2, mdl, mob);
  // you (almost) can't hit the monster: damage alone would show nothing, so value = damage per hit × (hit chance + 5%).
  // Accuracy then counts heavily (it's what lets you hit at all) and damage still counts.
  if (base.hitP != null && base.hitP < 0.05){
    // the share of your missing ACC this closes counts first (to 1% hit at least), damage per hit only adds a little
    const goal = Math.max(mob.accMin || 0, (base.acc || 0) + 1), gap = Math.max(1, goal - (base.acc || 0));
    const accPart = Math.min(1.5, Math.max(0, ((v.acc || 0) - (base.acc || 0)) / gap));
    const dmgPart = base.avgHit > 0 ? v.avgHit / base.avgHit - 1 : 0;
    return {d, wsub, v, pct: accPart + (v.hitP - base.hitP) * 5 + dmgPart * 0.15, ko: v.ko, accFocus:true}; }
  return {d, wsub, v, pct: base.perCast > 0 ? v.perCast/base.perCast - 1 : 0, ko: v.ko};
}
/* damage per hit only (hit chance left out): what the Damage goal ranks by */
const perHitPct = (e, base) => base.avgHit > 0 ? e.v.avgHit / base.avgHit - 1 : 0;

/* best wearable item per slot (current item counts as a candidate) */
/* opt.mob: another target than the monster you picked */
function computeSets(opt){
  const mob = opt && opt.mob || BYID.get(S.selectedId) || EVAL[0];
  const model = gearModel(), base = valueWith({}, model, mob), cls = S.char.cls;
  const single = (slot, nw) => evalLoadout({[slot]: nw}, model, mob, base).pct;
  const grade = S.scrollGrade;   // global default (per-slot choice via gradeOf)
  // value of an item after filling its free slots with the best scroll of the chosen grade
  const scOpts = {};
  const potential = (slot, st, sub, free) => {
    const raw = single(slot, {st, sub});
    const g = gradeOf(slot);
    if (!(free > 0) || !g) return {pct:raw, raw, sc:null, st};
    const target = SCROLL_TARGET[sub], ck = target + "|" + g;
    const opts = scOpts[ck] || (scOpts[ck] = scrollsFor(target, g));
    let bp = raw, bsc = null, bst = st;
    for (const sc of opts){ const s2 = addSt(st, sc.st, free), p = single(slot, {st:s2, sub}); if (p > bp + 1e-9){ bp = p; bsc = sc; bst = s2; } }
    return {pct:bp, raw, sc:bsc, st:bst};
  };
  const pick = {};
  for (const slot of SET_SLOTS){
    const cur = S.gear[slot];
    const subs = slot === "weapon" ? jobOf().weapons : SLOT_SUBS[slot];
    let best = null, keepBest = null;
    if (cur){ const pv = potential(slot, cur.st, cur.sub, cur.slots || 0); keepBest = {keep:true, it:null, st:cur.st, name:cur.name || SUBTYPES[cur.sub], sub:cur.sub, slots:cur.slots || 0, pct:pv.pct, raw:pv.raw, potSt:pv.st}; }
    for (const it of ITEMS){
      if (!subs.includes(it.sub) || !usable(it, cls)) continue;
      if (slot === "weapon" && !weaponOK(it.sub)) continue;
      if (!wearCheck(it, cur).ok) continue;
      const pv = potential(slot, it.st, it.sub, it.slots);
      // best fresh item (all slots free) for your level, regardless of what you wear now;
      // equal damage (e.g. shields, ACC-only hats): the higher-level / sturdier item wins
      const tot = st => Object.values(st).reduce((a,v) => a + v, 0);
      if (!best || pv.pct > best.pct + 1e-6 || (Math.abs(pv.pct - best.pct) <= 1e-6 && (best.keep || it.lv > best.it.lv || (it.lv === best.it.lv && tot(it.st) > tot(best.it.st))))) best = {keep:false, it, st:it.st, name:it.name, sub:it.sub, slots:it.slots, pct:pv.pct, raw:pv.raw, potSt:pv.st};
    }
    if (!best) best = keepBest;   // nothing in MeowDB you can wear for this slot
    // never suggest a swap that lowers your damage: keep what you wear when it is as good or better
    else if (keepBest && keepBest.pct >= best.pct - 1e-6) best = keepBest;
    if (slot === "shield" && pick.weapon && TWO_HANDED.includes(pick.weapon.sub)) best = null;   // no shield with a two-handed weapon
    if (best) pick[slot] = best;
  }
  // overall vs top + bottom, compared as complete outfits (taking off the other one counts too)
  const asLoad = p => p ? {st:p.potSt || p.st, sub:p.sub} : undefined;
  const ovLoad = {overall: asLoad(pick.overall)}; if (S.gear.top) ovLoad.top = null; if (S.gear.bottom) ovLoad.bottom = null;
  const tbLoad = {top: asLoad(pick.top), bottom: asLoad(pick.bottom)}; if (S.gear.overall) tbLoad.overall = null;
  const ovVal = pick.overall ? evalLoadout(ovLoad, model, mob, base).pct : -1e9;
  const tbVal = (pick.top || pick.bottom) ? evalLoadout(tbLoad, model, mob, base).pct : -1e9;
  const load = {};
  const useOverall = !!pick.overall && ovVal >= tbVal - 1e-9;
  for (const slot of SET_SLOTS){
    if (useOverall && (slot === "top" || slot === "bottom")){ if (S.gear[slot]) load[slot] = null; continue; }
    if (!useOverall && slot === "overall"){ if (S.gear.overall) load.overall = null; continue; }
    if (pick[slot]) load[slot] = {st:pick[slot].st, sub:pick[slot].sub};
  }
  const clawSet = (pick.weapon ? pick.weapon.sub : (S.gear.weapon || {}).sub) === 22 && S.char.cls === "thief";
  if (clawSet){ const b = bestStar(); if (b[1] > curStar()[1]) load.stars = {watk:b[1], name:b[0], id:b[2]}; }
  const set = evalLoadout(load, model, mob, base);
  // scrolls on the suggested set
  const scrolled = {}, scrollRows = {};
  for (const slot of SET_SLOTS){
    const p = pick[slot]; if (!p || load[slot] === null || load[slot] === undefined) continue;
    const free = p.keep ? (S.gear[slot].slots || 0) : p.slots;
    const target = SCROLL_TARGET[p.sub];
    const g = gradeOf(slot), opts = g ? scrollsFor(target, g) : [];
    let bestSc = null;
    for (const sc of opts){
      const trial = Object.assign({}, load, {[slot]: {st:addSt(p.st, sc.st), sub:p.sub}});
      const g = evalLoadout(trial, model, mob, base).pct - set.pct;
      if (g > 1e-6 && (!bestSc || g > bestSc.g)) bestSc = {sc, g};
    }
    // no scroll changes the damage (e.g. ACC on a hat): still apply the useful one you picked
    if (!bestSc && opts.length && free > 0){
      const pref = ["Accuracy","Crit","Crit. Damage","Attack","Magic Attack","STR","DEX","INT","LUK"];
      const sc = opts.slice().sort((a,b) => pref.indexOf(a.stat) - pref.indexOf(b.stat))[0];
      bestSc = {sc, g:0, noDmg:true};
    }
    scrollRows[slot] = {free, bestSc, g};
    scrolled[slot] = bestSc && free > 0 ? {st:addSt(p.st, bestSc.sc.st, free), sub:p.sub} : load[slot];
  }
  const loadScrolled = Object.assign({}, load, scrolled);
  const withScrolls = evalLoadout(loadScrolled, model, mob, base);
  return {mob, base, model, pick, load, set, useOverall, scrollRows, loadScrolled, withScrolls, grade};
}

/* character stats as they would be with a loadout: used for the Monsters page preview */
function previewChar(load, model){
  const c = S.char, d = loadoutDelta(load, model), n = Object.assign({}, c);
  REQ_KEYS.forEach(k => n[k] = Math.round((c[k] || 0) + (d[k] || 0)));
  n.critRate = c.critRate + (d.critRate || 0); n.critDmg = c.critDmg + (d.critDamage || 0);
  n.magic = Math.round(c.magic + (Math.floor(n.int/2) - Math.floor(c.int/2)) + (d.matk || 0));
  const wsub = load.weapon ? load.weapon.sub : (S.gear.weapon ? S.gear.weapon.sub : defaultWeapon());
  const wm = WEAPON_MODEL(wsub), P = n[wm.P] || 0, Q = wm.Q.reduce((s,k) => s + (n[k] || 0), 0), W = Math.max(1, model.watk + (d.watk || 0));
  n.atkMax = Math.round(W*(1 + (P*wm.W + Q)/100)); n.atkMin = Math.round(W*(0.8 + (P*model.m*wm.W + Q)/100));
  return {char:n, acc: Math.round(S.baseAcc + (d.acc || 0) + accFromStats(d)), d};
}

/* ---------- render ---------- */
const deltaLine = d => GSTATS.filter(([k]) => Math.abs(d[k] || 0) >= 0.05).map(([k,l]) => { const v = d[k]; const r = Math.abs(v - Math.round(v)) < 0.05 ? Math.round(v) : v.toFixed(1); return `<span class="${v > 0 ? 'ok' : 'bad'}">${v > 0 ? '+' : ''}${r} ${l}</span>`; }).join(" · ");
const CHAOS_TIP = "Chaos scrolls: 10% chance. When one fails, it can destroy the item.";
function gradeBtns(slot, p){
  if (!SCROLLS.some(x => x.target === SCROLL_TARGET[p.sub])) return `<span class="bnoscroll" title="No attack, stat or ACC scrolls exist for ${SUBTYPES[p.sub].toLowerCase()}">no scrolls</span>`;
  const cur = gradeOf(slot);
  return `<div class="bseg" title="Scroll this item's slots">${[[0,"–"],[100,"100"],[60,"60"],[10,"10"],...(scrollsFor(SCROLL_TARGET[p.sub], CHAOS).length ? [[CHAOS,"Chaos"]] : [])].map(([v,l]) => `<button data-sgrade="${slot}:${v}" class="${cur===v?'on':''}" title="${v < 0 ? CHAOS_TIP : v ? v + '% scrolls' : 'no scrolls'}">${l}${v > 0 ? '%' : ''}</button>`).join("")}</div>`;
}
/* short "why this set" text: build focus + what it adds over what you wear */
function setWhy(R){
  const gk = typeof buildGroup === "function" ? buildGroup() : null, G = gk ? BUILDS[gk] : null;
  const bk = G ? ((S.builds && S.builds[gk]) || detectBuild()) : null, B = G ? (G.list.find(x => x.k === bk) || G.list[0]) : null;
  const magic = S.char.cls === "magician", main = G ? G.main.toUpperCase() : (magic ? "INT" : "your main stat"), sec = G ? G.stat.toUpperCase() : "";
  const atk = magic ? "M.ATK" : "W.ATK";
  let focus;
  if (gk === "bandit" && bk === "str") focus = `you're a STR bandit, so it stacks LUK and ${atk}, uses STR only where a dagger needs it and skips DEX`;
  else if (bk === "none") focus = `you play ${B.l}, so it puts everything into ${main} and ${atk} and only picks gear you can wear without adding ${sec}`;
  else if (bk === "low") focus = `you play ${B.l}, so it goes for ${main} and ${atk} and only uses ${sec} where an item needs it`;
  else focus = `you play ${B ? B.l : "your build"}, so it goes for ${main} and ${atk}, using the ${sec} you keep for gear to wear the best items for Lv ${S.level}`;
  // the build's goal and why this kind of set suits it
  const M = main, SE = sec;
  const goal = !G ? "" : (gk === "bandit" && bk === "str") ? `Goal of a STR bandit: the most damage per hit. Bandit damage comes from LUK, and STR-requirement daggers hit harder than DEX ones, so every point that isn't needed for a dagger goes into LUK; DEX gives a bandit almost nothing, so it's left out.`
    : bk === "none" ? `Goal of ${B.l}: the highest possible damage. Every AP in ${M} raises your damage directly, while ${SE} only unlocks gear. The trade-off is that items with a ${SE} requirement only fit through ${SE} on other gear, so the set picks what you can actually wear.`
    : bk === "low" ? `Goal of ${B.l}: more damage than a standard build, while still wearing the items that matter. ${SE} is only raised for specific gear, so more AP ends up in ${M}; the set uses ${SE} only where an item asks for it.`
    : `Goal of ${B.l}: the most flexible build. Keeping ${SE} near your level − 10 lets you wear every ${CLASS_LABEL[S.char.cls] ? CLASS_LABEL[S.char.cls].toLowerCase() : ''} item as soon as you reach its level, so the set can simply take the strongest item for each slot and fill it with ${M} and ${atk}.`;
  // biggest single gains
  const gains = [];
  for (const [slot, label] of SLOTS){ const p = R.pick[slot]; if (!p || (p.keep && !(R.scrollRows[slot] && R.scrollRows[slot].bestSc && R.scrollRows[slot].free > 0))) continue;
    const one = evalLoadout({[slot]: R.loadScrolled[slot] || {st:p.st, sub:p.sub}}, R.model, R.mob, R.base).pct; if (one > 0.005) gains.push([label, one, p.name || (p.it && p.it.name) || label]); }
  gains.sort((a, b) => b[1] - a[1]);
  const pct = R.withScrolls.pct, d = deltaLine(R.withScrolls.d);
  const koTxt = R.withScrolls.ko && R.base.ko && R.withScrolls.ko !== R.base.ko ? ` · ${esc(R.mob.name)} goes from <b>${R.base.ko}</b> to <b>${R.withScrolls.ko}</b> hit${R.withScrolls.ko > 1 ? 's' : ''} to kill` : '';
  const open = S.whyOpen === true;
  if (!open) return `<div class="setwhy closed" data-whytog="1" title="Show why this set was picked"><span class="whycar">▸</span> <b>🧭 Build goal & why this set</b></div>`;
  return `<div class="setwhy"><div class="whyhead" data-whytog="1" title="Hide"><span class="whycar">▾</span> <b>🧭 Build goal & why this set</b></div>${goal ? `<div class="sgoal"><b>Build goal:</b> ${goal}</div>` : ''}<b>Why this set:</b> ${focus}.
    ${pct > 0.0005 ? `Compared to what you wear it adds ${d || 'stats'} → <b class="ok">+${(pct*100).toFixed(1)}% damage</b>${koTxt}.` : `Your current gear is already the best for this build — nothing here beats it.`}
    ${gains.length ? `Biggest gains: ${gains.slice(0, 3).map(([l, g, n]) => `${esc(n)} (${l.toLowerCase()}, +${(g*100).toFixed(1)}%)`).join(', ')}.` : ''}</div>`;
}
function setColumn(R){
  const rows = [setWhy(R)];
  const num = v => { const r = Math.abs(v - Math.round(v)) < 0.05 ? Math.round(v) : v.toFixed(1); return (v > 0 ? '+' : '') + r; };
  for (const [slot, label, icon] of SLOTS){
    if (R.useOverall && (slot === "top" || slot === "bottom")) continue;
    if (!R.useOverall && slot === "overall") continue;
    const p = R.pick[slot], cur = S.gear[slot];
    if (!p){ rows.push(`<div class="brow empty"><div class="bico"></div><div class="bmain"><div class="bslot">${label}</div><div class="note">${slot === "shield" && TWO_HANDED.includes((R.pick.weapon || S.gear.weapon || {}).sub) ? "no shield with a two-handed weapon / claw" : "nothing to wear here"}</div></div></div>`); continue; }
    const sr = R.scrollRows[slot], scSt = R.loadScrolled[slot] ? R.loadScrolled[slot].st : p.st;
    const scrolled = sr && sr.bestSc && sr.free > 0;
    const curSt = cur ? cur.st : {};
    // stat chips after scrolls; green = more than you have now, red = less
    const chips = GSTATS.filter(([k]) => Math.abs(scSt[k] || 0) >= 0.05).map(([k,l]) => {
      const d = (scSt[k] || 0) - (curSt[k] || 0), cls = d > 0.05 ? 'up' : d < -0.05 ? 'down' : '';
      return `<span class="bchip ${cls}" title="${Math.abs(d) < 0.05 ? '' : 'vs now: ' + num(d)}">${l} ${num(scSt[k])}</span>`; }).join("") || '<span class="note">no attack stats</span>';
    const lost = p.keep ? [] : GSTATS.filter(([k]) => (curSt[k] || 0) > 0.05 && !(Math.abs(scSt[k] || 0) >= 0.05)).map(([k,l]) => `<span class="bchip down" title="you lose this">${l} −${num(curSt[k]).replace('+','')}</span>`);
    const w = p.it ? wearCheck(p.it, cur) : null;
    const meta = [p.it ? `Lv ${p.it.lv}` : "", scrolled ? `${sr.free}× ${itemLink(sr.bestSc.sc, `${esc(sr.bestSc.sc.stat)} ${scRate(sr.bestSc.sc)}`)}${sr.bestSc.sc.destroy ? " (a failed one can destroy it)" : ""}` : `${sr ? sr.free : p.slots} slots`].filter(Boolean).join(" · ");
    // kept items still gain from scrolling their free slots: show that gain too
    const one = p.keep && !scrolled ? 0 : evalLoadout({[slot]: R.loadScrolled[slot] || {st:p.st, sub:p.sub}}, R.model, R.mob, R.base).pct;
    const ico = iconImg(itemIconId(p.name), p.keep && IMGS[slot] && IMGS[slot].icon, "bimg");
    const tipTxt = (() => {
      const cur = S.gear[slot], sr = R.scrollRows[slot], gd = sr && sr.bestSc ? sr.bestSc.sc : null;
      const rawOne = p.keep ? 0 : evalLoadout({[slot]: {st:p.st, sub:p.sub}}, R.model, R.mob, R.base).pct;
      const dl = deltaLine(diff(scSt, curSt));
      if (p.keep) return `<b>Keep your ${esc(p.name)}</b><ul><li>No ${label.toLowerCase()} you can wear at Lv ${S.level} beats it for your build — even a fresh one with every scroll working.</li>${gd && sr.free > 0 ? `<li>Its ${sr.free} free slot${sr.free > 1 ? 's' : ''} with ${esc(gd.target)} ${esc(gd.stat)} ${gd.grade} scrolls are counted in the set total.</li>` : ''}</ul>`;
      const same = cur && cur.name && cur.name.toLowerCase() === String(p.name).toLowerCase();
      return `<b>Why ${same ? 'a fresh ' : ''}${esc(p.name)}</b><ul>${same ? `<li>Same item as yours, but new: all ${p.it ? p.it.slots : ''} slots free, so every scroll can still work (yours has failed or used slots).</li>` : ''}
        <li>${cur ? `Compared to your ${esc(cur.name || SUBTYPES[cur.sub])}` : `You have nothing in this slot`}: ${dl || 'same stats'}.</li>
        <li><b>${one >= 0 ? '+' : '−'}${Math.abs(one*100).toFixed(1)}%</b> = how much more damage per hit you'd do vs ${esc(R.mob.name)} with only this ${label.toLowerCase()} changed (the rest of your gear as it is now).</li>
        ${gd && sr.free > 0 ? `<li>Of that, the item itself gives ${rawOne >= 0 ? '+' : '−'}${Math.abs(rawOne*100).toFixed(1)}%; ${sr.free}× ${esc(gd.stat)} scroll${sr.free > 1 ? 's' : ''} (${gd.grade}, all assumed to work) add the rest.</li>` : ''}
        ${p.it ? `<li>Needs Lv ${p.it.lv}${p.it.req && p.it.req.some(Boolean) ? ' · ' + p.it.req.map((r, j) => r ? REQ_LBL[j] + ' ' + r : '').filter(Boolean).join(' ') : ''}.</li>` : ''}</ul>`;
    })();
    rows.push(`<div class="brow ${p.keep ? 'keep' : ''}" data-tip="${esc(tipTxt)}">
      <div class="bico">${ico}</div>
      <div class="bmain">
        <div class="btop"><span class="bslot">${label}</span><b class="bname">${itemLink(p.name, esc(p.name))}</b>${p.keep ? '<span class="tag t-cus">KEEP</span>' : ''}</div>
        <div class="bchips">${chips}${lost.join("")}</div>
        <div class="bmeta">${meta}${p.it && w && !w.ok ? ` · ${reqLine(p.it, w)}` : ''}</div>
      </div>
      <div class="bside">${p.keep && !(one > 0.0005) ? '' : `<span class="bpct ${one > 0.0005 ? 'ok' : one < -0.0005 ? 'bad' : ''}" >${one > 0.0005 ? '+' : one < -0.0005 ? '−' : '±'}${Math.abs(one*100).toFixed(1)}%</span>`}${gradeBtns(slot, p)}</div>
    </div>`);
  }
  if (usesStars() || R.load.stars){
    const c = curStar(), n = R.load.stars, keep = !n;
    const one = keep ? 0 : evalLoadout({stars:n}, R.model, R.mob, R.base).pct;
    rows.push(`<div class="brow ${keep ? 'keep' : ''}"><div class="bico"><img class="bimg" src="icons/${keep ? c[2] : n.id}.png" referrerpolicy="no-referrer" alt=""></div>
      <div class="bmain"><div class="btop"><span class="bslot">${ammoKind() === "stars" ? "Stars" : "Arrows"}</span><b class="bname">${itemLink(keep ? c[0] : n.name, esc(keep ? c[0] : n.name))}</b>${keep ? '<span class="tag t-cus">KEEP</span>' : ''}</div>
        <div class="bchips"><span class="bchip ${keep ? '' : 'up'}">W.ATK +${keep ? c[1] : n.watk}</span></div>
        <div class="bmeta">${keep ? 'best stars available' : `vs your ${esc(c[0])}${S[ammoKey()] ? '' : ' (assumed — click the stars in the inventory)'}`}</div></div>
      <div class="bside">${keep ? '' : `<span class="bpct ok">+${(one*100).toFixed(1)}%</span>`}</div></div>`);
  }
  if (!R.useOverall && S.gear.overall) rows.push(`<div class="note" style="padding:8px 2px">Top + bottom beat your overall.</div>`);
  if (R.useOverall && (S.gear.top || S.gear.bottom)) rows.push(`<div class="note" style="padding:8px 2px">An overall beats your top + bottom.</div>`);
  return `<div class="blegend note"><span class="bchip up">+</span>more than now <span class="bchip down">−</span>less · % = damage vs now</div>` + rows.join("");
}

/* most useful single changes for your damage: a better item (with its scrolls) or scrolls on what you wear */
const GOALS = [["damage","Damage"],["attack","Attack"],["accuracy","Accuracy"],["crit","Crit"],["main","Main stat"]];
const goalLabel = (k, l) => k === "attack" && S.char.cls === "magician" ? "Magic Attack" : l;
/* hover help for the goal buttons, worded for your class and build */
function goalTip(k){
  const c = S.char.cls, magic = c === "magician";
  const gk = typeof buildGroup === "function" ? buildGroup() : null, G = gk ? BUILDS[gk] : null;
  const main = G ? G.main.toUpperCase() : ({warrior:"STR", bowman:"DEX", thief:"LUK"}[c] || "INT");
  const sec = G ? G.stat.toUpperCase() : "";
  const atk = magic ? "Magic Attack" : "Attack", atkS = magic ? "M.ATK" : "W.ATK";
  const head = "<b>Damage vs " + atk + "</b>";
  const T = {
    damage: `${head}<ul><li><b>Damage:</b> everything that raises your damage per hit, counted together: your main stat (${main}), ${atkS}, crit and accuracy — the strongest options on top.</li><li><b>${atk}:</b> only the ${atkS} on an item. Handy if you only want to scroll attack.</li></ul>`,
    attack: `${head}<ul><li><b>${atk}:</b> only the ${atkS} on an item. Handy if you only want to scroll attack.</li><li><b>Damage:</b> everything that raises your damage per hit, counted together: ${main}, ${atkS}, crit and accuracy.</li></ul>`,
    accuracy: magic
      ? `<b>Accuracy</b><ul><li>Spells can miss, just like weapons: your ACC counts, and <b>INT and LUK</b> give you ACC too (DEX doesn't).</li><li>Useful when you don't hit a monster 100%: a miss is 0 damage.</li></ul>`
      : `<b>Accuracy</b><ul><li>How often you hit: the ACC stat, plus DEX${c === "thief" ? " and LUK" : ""} (which give ACC too).</li><li>Useful when you don't hit a monster 100% — a miss is 0 damage.</li></ul>`,
    crit: `<b>Crit</b><ul><li>Critical rate (how often you crit) and critical damage (how hard a crit hits).</li><li>Mostly from gloves and earrings, plus crit scrolls.</li></ul>`,
    main: `<b>Main stat: ${main}</b><ul><li>Only your main stat${G ? ` for your ${G.list.find(x => x.k === ((S.builds && S.builds[gk]) || detectBuild()))?.l || ""} build` : ""}.</li><li>${main} raises ${magic ? "your spell damage" : "your damage range"} directly${sec ? `; ${sec} is only for wearing gear and isn't counted here` : ""}.</li></ul>`
  };
  return T[k] || "";
}
/* could your (unnamed) item be this one? base stats fit and the extra fits the slots already used */
function couldBe(it, cur){
  if (!it || !cur || it.sub !== cur.sub) return false;
  if ((cur.slots || 0) > it.slots) return false;
  let extra = 0;
  for (const [k] of GSTATS){ const b = it.st[k] || 0, c = cur.st[k] || 0; if (b > c + 0.1) return false; extra += c - b; }
  return extra <= (it.slots - (cur.slots || 0)) * 6 + 3;
}
const byGoal = (a, b) => b.m - a.m || b.g - a.g;   // equal for the goal (same M.ATK): the one that adds the most damage first
function usefulList(R, max = 10){
  const model = R.model, mob = R.mob, base = R.base, out = [];
  // scrolls on or off for the whole list, and per row which scroll % (100 / 60 / 10) is counted
  const gradeFor = slot => S.usefulScroll === false ? 0 : ((S.usefulRowGrade || {})[slot] || 60), grade = S.usefulScroll === false ? 0 : 60;
  const goal = S.usefulGoal || "damage", magic = RR.sk.type === "magic";
  let lastHit = null;
  // every goal except Accuracy: damage per hit only, so accuracy upgrades only show up under the Accuracy goal
  const gainOf = load => { const e = evalLoadout(load, model, mob, base); lastHit = e.v.hitP; return goal !== "accuracy" ? perHitPct(e, base) : e.pct; };
  const prim = () => magic ? "int" : WEAPON_MODEL(S.gear.weapon ? S.gear.weapon.sub : defaultWeapon()).P;
  // how much a change helps the chosen goal (higher = better); damage % is shown for every goal
  const metric = (slot, fromSt, toSt, sub, extra) => {
    const d = diff(toSt, fromSt);
    if (goal === "attack") return magic ? (d.matk || 0) : (d.watk || 0);
    if (goal === "crit") return (d.critRate || 0) + (d.critDamage || 0) * 0.5;
    if (goal === "main") return d[prim()] || 0;
    if (goal === "accuracy"){
      gainOf(Object.assign({}, extra, {[slot]: {st:toSt, sub}})); const h = lastHit;
      return ((h != null && base.hitP != null) ? (h - base.hitP) * 100 : 0) + ((d.acc || 0) + accFromStats(d)) * 0.01; }
    return gainOf(Object.assign({}, extra, {[slot]: {st:toSt, sub}}));
  };
  const goalWord = (fromSt, toSt, slot, sub, extra) => {
    const d = diff(toSt, fromSt); let best = null;
    for (const k of Object.keys(d)){ if (d[k] <= 0) continue;
      const g = gainOf(Object.assign({}, extra, {[slot]: {st:addSt(fromSt, {[k]: d[k]}), sub}})); const h = lastHit;
      if (!best || g > best.g) best = {k, g, h}; }
    if (!best || best.g <= 0.0002) return goal === "accuracy" ? "Accuracy" : goal === "crit" ? "Crit" : goal === "attack" ? (magic ? "Magic Atk" : "Attack") : "Damage";
    const k = best.k;
    if (k === "acc" || (best.h != null && base.hitP != null && best.h - base.hitP > 0.004 && (k === "dex" || k === "luk" || k === "int"))) return "Accuracy";
    if (k === "watk" || k === "matk") return magic ? "Magic Atk" : "Attack";
    if (k === "critRate" || k === "critDamage") return "Crit";
    return {str:"STR", dex:"DEX", int:"INT", luk:"LUK"}[k] || "Damage";
  };
  const opts = (sub, slot) => { const g = gradeFor(slot); return g ? scrollsFor(SCROLL_TARGET[sub], g) : []; };
  const bestFor = (slot, st, sub, free, fromSt, extra) => {     // best scroll (or none) for the goal
    let best = {m: metric(slot, fromSt, st, sub, extra), sc:null, to:st};
    if (free > 0) for (const sc of opts(sub, slot)){ const to = addSt(st, sc.st, free), m = metric(slot, fromSt, to, sub, extra); if (m > best.m + 1e-9) best = {m, sc, to}; }
    return best;
  };
  for (const slot of SET_SLOTS){
    const cur = S.gear[slot];
    if ((slot === "top" || slot === "bottom") && S.gear.overall) continue;
    const extra = {}; if (slot === "overall"){ if (S.gear.top) extra.top = null; if (S.gear.bottom) extra.bottom = null; }
    const fromSt = slot === "overall" && !cur ? sumSt(S.gear.top ? S.gear.top.st : {}, S.gear.bottom ? S.gear.bottom.st : {}) : (cur ? cur.st : {});
    // candidate fresh items: the best-set pick for Damage, every wearable item for the other goals
    let cands = [];
    if (goal === "damage"){ const p = R.pick[slot]; if (p && !p.keep && p.it) cands = [p.it]; }
    else {
      const subs = slot === "weapon" ? jobOf().weapons : SLOT_SUBS[slot];
      cands = ITEMS.filter(it => subs.includes(it.sub) && usable(it, S.char.cls) && (slot !== "weapon" || weaponOK(it.sub)) && wearCheck(it, cur).ok);
    }
    const clean = list => {
      // the same item you already wear is never an 'upgrade' (scrolling it is its own row)
      if (cur && cur.name) list = list.filter(it => it.name.toLowerCase() !== cur.name.toLowerCase());
      else if (cur) list = list.filter(it => !couldBe(it, cur));   // unnamed: skip items your current one could be (its base + scrolls fit)
      // never worse than what you have: skip items whose base your current item already beats on every stat (and slots)
      if (cur){ const bi = cur.name ? ITEMS.find(it => it.name.toLowerCase() === cur.name.toLowerCase()) : null, cb = bi ? bi.st : cur.st, cs = bi ? bi.slots : 99;
        list = list.filter(it => !(GSTATS.every(([k]) => (it.st[k] || 0) <= (cb[k] || 0) + 0.1) && it.slots <= cs)); }
      return list;
    };
    cands = clean(cands);
    const curLv = cur && cur.name ? ((ITEMS.find(it => it.name.toLowerCase() === cur.name.toLowerCase()) || {}).lv || 0) : 0;
    const curBest = cur ? bestFor(slot, cur.st, cur.sub, cur.slots || 0, fromSt, extra) : null;
    const curGain = cur && cur.slots > 0 ? gainOf(Object.assign({}, extra, {[slot]: {st:curBest.to, sub:cur.sub}})) : 0;
    // an item passes when it beats what you wear for this goal and for your damage
    const passes = (it, b) => {
      if (curBest && b.m <= curBest.m + 1e-9) return false;   // scrolling what you wear does at least as much for this goal
      if (curLv && it.lv < curLv && gainOf(Object.assign({}, extra, {[slot]: {st:it.st, sub:it.sub}})) < 0) return false;   // a lower-level item with a weaker base than yours is no upgrade
      const gg = gainOf(Object.assign({}, extra, {[slot]: {st:b.to, sub:it.sub}}));
      if (gg <= curGain + 0.0005) return false;   // and for your damage
      if (gg <= 0.0005) return false;   // never suggest something that lowers your damage
      return b.m > 1e-6;
    };
    const mk = (it, b) => {
      const g = gainOf(Object.assign({}, extra, {[slot]: {st:b.to, sub:it.sub}})), hit = lastHit;
      const raw = gainOf(Object.assign({}, extra, {[slot]: {st:it.st, sub:it.sub}}));
      const empty = slot === "weapon" ? gainOf({weapon: {st:{}, sub:it.sub}}) : gainOf(Object.assign({}, extra, {[slot]: null}));
      const fromItem = Math.max(0, raw - empty), fromScroll = Math.max(0, g - raw);
      return {kind:"item", slot, g, raw, m:b.m, share: fromItem + fromScroll > 0 ? fromItem / (fromItem + fromScroll) : 1, hit, it, from:fromSt, to:b.to,
        goal: goalWord(fromSt, b.to, slot, it.sub, extra), name:it.name, id:itemIconId(it.name), lv:it.lv, d:diff(b.to, fromSt), sc: b.sc ? {n:it.slots, sc:b.sc, rate:gradeFor(slot)} : null};
    };
    let bestItem = null;
    for (const it of cands){ const b = bestFor(slot, it.st, it.sub, it.slots, fromSt, extra); if (bestItem && b.m < bestItem.m) continue;
      if (!passes(it, b)) continue;
      const x = {it, b, m:b.m, g:gainOf(Object.assign({}, extra, {[slot]: {st:b.to, sub:it.sub}}))};
      if (!bestItem || byGoal(x, bestItem) < 0) bestItem = x; }
    if (bestItem && bestItem.b.m > 1e-6){
      const top = mk(bestItem.it, bestItem.b);
      // smaller upgrades for the same slot (shown when the row is opened): every wearable item that still beats yours for this goal
      const subs = slot === "weapon" ? jobOf().weapons : SLOT_SUBS[slot];
      const pool = goal === "damage" ? clean(ITEMS.filter(it => subs.includes(it.sub) && usable(it, S.char.cls) && (slot !== "weapon" || weaponOK(it.sub)) && wearCheck(it, cur).ok)) : cands;
      const alts = [];
      for (const it of pool){ if (it === bestItem.it) continue; const b = bestFor(slot, it.st, it.sub, it.slots, fromSt, extra); if (b.m < bestItem.b.m + 1e-9 && passes(it, b)) alts.push({it, b}); }
      top.alts = alts.map(a => mk(a.it, a.b)).filter(x => x.g > 0.0005).sort(byGoal).slice(0, 6);
      if (goal !== "damage" || top.g > 0.0005) out.push(top);
    }
    // failed scrolls on what you wear: a fresh copy of the same item, scrolled with all its slots, can beat it
    { const base = cur && cur.name ? ITEMS.find(it => it.name.toLowerCase() === cur.name.toLowerCase()) : null;
      const used = base ? base.slots - (cur.slots || 0) : 0;
      if (base && gradeFor(slot) && used > 0){
        const fresh = bestFor(slot, base.st, base.sub, base.slots, fromSt, extra);
        const gF = gainOf(Object.assign({}, extra, {[slot]: {st:fresh.to, sub:base.sub}})), hit = lastHit;
        const gC = cur.slots > 0 && curBest ? gainOf(Object.assign({}, extra, {[slot]: {st:curBest.to, sub:cur.sub}})) : 0;
        // how much the used slots actually gave, vs what they'd give if every scroll had worked
        // fewest successful scrolls that explain the extra stats (the in-game "+N" on the name): per stat, extra ÷ the biggest gain one scroll gives
        const all = SCROLLS.filter(sc => sc.target === SCROLL_TARGET[base.sub]);
        let succ = 0;
        if (Number.isFinite(cur.plus)) succ = cur.plus; else
        GSTATS.forEach(([k]) => { const ex = (cur.st[k] || 0) - (base.st[k] || 0); if (ex <= 0.1) return;
          const mx = Math.max(0, ...all.map(sc => sc.st[k] || 0)); if (mx > 0) succ = Math.max(succ, Math.ceil(ex / mx - 1e-6)); });
        const failed = Math.max(0, used - Math.min(used, succ));
        if (gF > gC + 0.0005 && failed > 0 && fresh.m > (curBest ? curBest.m : 0) + 1e-9){
          const raw = gainOf(Object.assign({}, extra, {[slot]: {st:base.st, sub:base.sub}}));
          out.push({kind:"item", rebuy:true, failed, used, slot, it:base, from:fromSt, to:fresh.to, g:gF, raw, m:fresh.m, share: 0, hit, goal: goalWord(fromSt, fresh.to, slot, base.sub, extra), name:base.name, id:itemIconId(base.name), lv:base.lv, d:diff(fresh.to, fromSt), sc: fresh.sc ? {n:base.slots, sc:fresh.sc, rate:gradeFor(slot)} : null});
        }
      } }
    if (cur && cur.slots > 0 && gradeFor(slot)){
      const b = bestFor(slot, cur.st, cur.sub, cur.slots, cur.st, {});
      if (b.sc && b.m > 1e-6){
        const g = gainOf({[slot]: {st:b.to, sub:cur.sub}}), hit = lastHit;
        if (goal !== "damage" || g > 0.0005) out.push({kind:"scroll", slot, g, raw:0, m:b.m, share:0, hit, goal: goalWord(cur.st, b.to, slot, cur.sub, {}), name:cur.name || SUBTYPES[cur.sub], d:diff(b.to, cur.st), sc:{n:cur.slots, sc:b.sc, rate:gradeFor(slot)}});
      }
    }
  }
  // throwing stars
  if (usesStars()){
    const c = curStar(), bs = bestStar();
    if (bs[1] > c[1]){ const g = gainOf({stars:{watk:bs[1]}}), hit = lastHit;
      const m = goal === "attack" ? bs[1] - c[1] : goal === "damage" ? g : 0;
      if (m > 0) out.push({kind:"stars", slot:"stars", g, raw:g, m, share:1, hit, goal:"Attack", name:bs[0], id:bs[2], d:{watk:bs[1] - c[1]}, sc:null}); }
  }
  // other goals: skip changes that cost more than 5% damage
  return out.filter(x => x.g > 0.0005 && (S.usefulNew !== false || x.kind === "scroll")).sort(byGoal).slice(0, max);   // a change that lowers damage is never useful
}
function goalValue(x, goal){
  const d = x.d || {}, f = v => (v > 0 ? '+' : '') + (Math.abs(v - Math.round(v)) < 0.05 ? Math.round(v) : v.toFixed(1));
  if (goal === "attack") return (RR.sk.type === "magic" ? f(d.matk || 0) + ' M.ATK' : f(d.watk || 0) + ' W.ATK');
  if (goal === "crit") return [d.critRate ? f(d.critRate) + ' crit %' : '', d.critDamage ? f(d.critDamage) + ' crit dmg' : ''].filter(Boolean).join(' · ') || '';
  if (goal === "main"){ const p = RR.sk.type === "magic" ? "int" : WEAPON_MODEL(S.gear.weapon ? S.gear.weapon.sub : defaultWeapon()).P; return f(d[p] || 0) + ' ' + p.toUpperCase(); }
  if (goal === "accuracy"){ const a = (d.acc || 0) + accFromStats(d); return (a ? f(a) + ' ACC' : '') + (x.hit != null && x.hit < 0.999 ? ' · hit ' + (x.hit*100).toFixed(1) + '%' : ''); }
  return '';
}
/* the best possible set as if you were wearing it (scrolls applied) */
function setAsGear(R){
  const g = {};
  for (const [slot] of SLOTS){
    const p = R.pick[slot], v = R.loadScrolled[slot]; if (!p || !v) continue;
    const sr = R.scrollRows[slot], scrolled = sr && sr.bestSc && sr.free > 0;
    const cur = S.gear[slot];
    g[slot] = {sub:v.sub, st:Object.assign({}, v.st), slots: scrolled ? 0 : (p.keep && cur ? (cur.slots || 0) : (p.it ? p.it.slots : 0)), name: p.keep && cur ? (cur.name || "") : (p.it ? p.it.name : (p.name || ""))};
  }
  return g;
}
function usefulOnSet(R, max){
  const keep = S.gear;
  try { S.gear = setAsGear(R); const R2 = computeSets(); return usefulList(R2, max); }
  finally { S.gear = keep; }
}
/* ---------- usual Free Market prices (Cozy Markets), fetched by a GitHub Action into prices.json ---------- */
const PRICES = {d:null, st:"idle"};
const PRICE_URLS = ["prices.json", "https://damagecheck.it/prices.json"];
function loadPrices(){
  if (PRICES.st !== "idle") return; PRICES.st = "loading";
  (async () => { for (const u of PRICE_URLS){ try { const r = await fetch(u, {cache:"no-cache"}); if (!r.ok) continue; const d = await r.json(); if (!d || !d.w) continue; PRICES.d = d; PRICES.st = "ok"; renderSoon(); return; } catch(e){} } PRICES.st = "none"; })();
}
const pnorm = x => String(x).toLowerCase().replace(/\u2019/g, "'").replace(/[^a-z0-9]/g, "");
const cozyWorld = () => (PRICES.d && PRICES.d.w && PRICES.d.w[S.cozyWorld]) ? S.cozyWorld : "windia";
function priceOf(name){
  const w = PRICES.d && PRICES.d.w && PRICES.d.w[cozyWorld()]; if (!w || !name) return null;
  const n = pnorm(name), g = (S.gender || detectGender() || "m") === "f" ? "w" : "m";
  return w[n] || w[n + "|" + g] || w[n + "|" + (g === "m" ? "w" : "m")] || null;
}
const SC_T = {"1H Sword":"One-Handed Sword","1H Axe":"One-Handed Axe","1H Blunt Weapon":"One-Handed Blunt Weapon","2H Sword":"Two-handed Sword","2H Axe":"Two-handed Axe","2H Blunt Weapon":"Two-handed Blunt Weapon","Overall":"Overall Armor"};
const SC_S = {"Crit":"Crit. Rate","Avoidability":"Evasion"};
const scrollPrice = sc => sc ? priceOf(`${SC_T[sc.target] || sc.target} ${SC_S[sc.stat] || sc.stat} Scroll: ${sc.grade}`) : null;
const fmtMz = v => v >= 1e9 ? (v/1e9).toFixed(v >= 1e10 ? 0 : 1).replace(/\.0$/, "") + "b" : v >= 1e6 ? (v/1e6).toFixed(v >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "m" : v >= 1e3 ? Math.round(v/1e3) + "k" : String(v);
const worldName = () => cozyWorld() === "zenith" ? "Zenith" : "Windia";
function priceChip(p, what){
  if (!p) return "";
  const few = p[1] < 3, url = `https://cozy.markets/items/${p[3]}${cozyWorld() !== "windia" ? "?world=" + cozyWorld() : ""}`;
  return `<a class="pzchip ${few ? 'few' : ''}" href="${url}" target="_blank" rel="noopener" data-tip="${esc(`<b>${what || 'Usual price'}: ~${p[0].toLocaleString()} mesos</b><br>Usual Free Market price on ${worldName()} (${p[4] === 's' ? 'what it sold for' : 'what it is listed for'}) · ${p[1]} sold / ${p[2]} listed this week${few ? '<br>Few sales: a rough estimate.' : ''}<br>Prices from Cozy Markets. Click to open it there.`)}">💰 ~${fmtMz(p[0])}</a>`;
}
/* what one scroll of the picked % costs, next to that scroll ("~450k each"); the money chip on the right stays the total */
function scrollEach(sc){
  if (!PRICES.d || !sc) return "";
  const p = scrollPrice(sc);
  return p ? `<span class="sceach" title="Usual price of one scroll on ${worldName()}">~${fmtMz(p[0])} each</span>` : `<span class="sceach none" title="No usual price on ${worldName()} yet">no price yet</span>`;
}
/* cost of one upgrade row: the item (if you buy one) plus n scrolls */
function upgradeCost(x){
  const ip = (x.kind === "item" || x.rebuy || x.kind === "stars") ? priceOf(x.name) : null;
  const sp = x.sc ? scrollPrice(x.sc.sc) : null, n = x.sc ? x.sc.n : 0;
  const parts = [];
  if (ip) parts.push(`item ~${fmtMz(ip[0])}`);
  if (n) parts.push(sp ? `${n}× scroll ~${fmtMz(sp[0])}` : `${n}× scroll <span class="dim">(no price yet)</span>`);
  const needItem = x.kind === "item" || x.rebuy || x.kind === "stars", total = (needItem ? (ip ? ip[0] : null) : 0) + (n ? (sp ? sp[0] * n : null) : 0);
  const complete = (!needItem || ip) && (!n || sp);
  return {ip, sp, n, parts, total: complete ? total : null};
}
function costLine(x){
  if (!PRICES.d) return "";
  const c = upgradeCost(x);
  if (!c.ip && !c.sp && (x.kind !== "scroll")) { if (!c.n) return `<div class="note ucost none">💰 no usual price on ${worldName()} yet</div>`; }
  if (!c.parts.length) return `<div class="note ucost none">💰 no usual price on ${worldName()} yet</div>`;
  return `<div class="note ucost">💰 ${c.parts.join(" + ")}${c.total != null && c.parts.length > 1 ? ` = <b>~${fmtMz(c.total)}</b>` : ''}</div>`;
}
function priceBar(){
  loadPrices(); try { renderWorldSel(); } catch(e){}
  if (PRICES.st === "loading" || PRICES.st === "idle") return `<div class="pzbar note">💰 Loading prices <i class="pzdots"><b></b><b></b><b></b></i></div>`;
  if (!PRICES.d) return `<div class="pzbar note">💰 Prices aren't available right now.</div>`;
  const ago = PRICES.d.updated_at ? Math.max(0, Math.round((Date.now() - Date.parse(PRICES.d.updated_at)) / 3600e3)) : null;
  return `<div class="pzbar note" data-tip="${esc(`Usual Free Market prices on <b>${worldName()}</b> from Cozy Markets. Change the world at the top right.`)}">💰 Prices updated ${ago == null ? 'recently' : ago < 1 ? 'less than an hour ago' : ago + ' h ago'}</div>`;
}
/* world select in the header (prices follow the world you play on) */
const WORLD_ICON = {windia:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAAFJElEQVR4AcRXi3WjMBBcpQNSglMCLgGXQEogJeASoAS7hKiEowRTQijBKoGbWSEsYxNsP96do9Wu/qNhV1Le5B//+oXfFM4/BzgFsFReHeACQb0xRoyZlzA+AF8dYJh4Lf00wLDDOW3MPDvGGME4lfP5LLH8/Pxo2Rg/Hv00PQ1wLWam8yRJMq3S8iJA3UaUGeN3aMx9ja7K0FQHtlzXSeecdNDOwYZu21bL1IoqyhYBRn3XMcEUuYIS52iJePYc5vdlGGOaBdgPP2OumUL1FUPnc4/yxZ/cwA4ZIiOjdK2o3bTStI3sv2qp6718fX2pbLc72e22mKtXMcNvFuC4hUXDgQl2uuzeMxKYYRsEBLEevVFAXyQYi+kGIBjShA3oeYWC7og+1CPy6D9u8J2YJdscpWkaOR6PV2KtlSBsUxZR9/39LZTT6SQUjeKfs67JtfvhdwPwty05SfCHHmAD+SWFctCXFrB7XUkXcHTAqA9NZTe57sv6EeAAeDzpUVbmHNmCX7XwGwpZahB5ZI+SZZlkOSTNJM1S0TLqNpuNUA6Hg1RVJWVZSVWWUsKuikJazoHobeGbXdupf1LL5DcCnNSPRWVNN5aMdRdrrFo0lDTNONnwJVCmpX6p9u00swBBmuD7SDfsMjCT5/nIEuv0k4Fl7S9OzzMyQVbzLAdTPOMo/syztZXa1rLf71U+Pz+FkbzbbmW72+lX6/te4IeaZgEKFhuOqdtt3dSAB6U1wZ4cwjfugIZoIgc/S6Jy3POe/Qa0mgCXqMcdaGesBZxI+Aj0GdCkNwHtQeiT1jYawbQ5jqzao5WjPYo91l4jchnNRV5IXuRSwA8pGtX4SgChawOHJs5D+YVBNkOwY08JmQBQVAlMKgow4ybgTlgC76zw5pAn2OBgvqBmAZIFrtV1AAW2GMEaebC7hlHXaOQVYCPPC6E/BknT1EMBbkbwAZGbI7Lpv4x8ip8fHXzP2XwWoB8RTYAog4P5amVQM1++kxNAzDRofonJBYD8uACCRHbIADWFLFF7H+qAHUyDct4WlBJnHvvT72xjpd7DF+vr6GUEz/le2PMiQKEP3ok6PfkBiDphnzAjNOtiBjVqsUk0ITnI42kWIBfRz4L5ODdPfLJF/6FmxAaxtsV9yzvYYgh7i7+P66O0eL3Y1grvXS8ntR+FOAuQE/ilEJnwHpx0rNJPSWNkiBsAg3zbXTGJeodxFCgOGQQNg/WIetNDB1nkC4LiOFZBIkDIHEEFXfAcyxG9vIdxY5RlgbOtlHSTyibdSHWo5FDhHsYdXFalMsl34MfHh1Ci9bCcMeOCE+NXBtmXL48EvkZbJUE+JSFB3ZDIWGCbVaEcNOuekVmA9EFKlqaS5bn/tADK+zUDa/ouxBmpiwFwi9uAwshlhNOmkK3393e8lneyxX37KHM6L7JZgGjTRJD8tCzwZUNNSehYCa1bicfctj5XMwI0wy/aofoiF9sMb7vNJkG0WhVcKGC10zuYTPFMo5Atyg4vk5ixaF5d6VGYI8BHB4R+jFhGLsuBYdpryw1A3R6yaMfKJP2KEhj1Lxirbzm+50L/qcZUV+nZDdwAXJqAABErS91Wa58FGLYdGEF5ZDIb/vdgxJ5Of/S/stAekKGsKZRf1bMAlyb0TOJ8EcQz1dKAF9sXASoNyKZMMrIvPjlz3rwIKh62CDDu/D/shwGCRE1TJnlTUKJ67bfWZh4GuNaCz87zNEClB1lgLGhUaXoWwFL/pwEuTbh2+18AAAD//3JCo74AAAAGSURBVAMA97zLbuOTAN4AAAAASUVORK5CYII=", zenith:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAYAAACM/rhtAAAF7ElEQVR4AbRYjYGqPBCcvA5CCVgCloAlaAlYgpagJUAJUoKWoCVICVLCfTML4ZSfk/N7z2Oz+dlsZidL4PiDD39fv/x9uAw+Bvjpgr+dNxtgnzDnHJybL/35c4HOBjjX4d+2ewswRO7cK1v3xxckp+sXTvcHzq0+nB+QrPMH1vkd6anRzr3OD37fBfQW4E8OahtkyQueDWkqu7waHr6m9hq03l8XkwBDhM41kbMNyUPMfX0BWpdFEnvElIpA2IWKhQQtYjZRcyw93JHmVySHK1KKc51fupVDjP4mAfattZD6pEVOrYIgtLhVNfgiZkmLtlNGNRllUyNUs64BQAuHhXNdhMYcydJlTrXAarWBZLmIsFg4bJeRSbGJICk3C5TbCLdyj6rYEyi3mSCrqgIofn2AX+dwrluHqw6ZHAA0BGMF/TcIBU8byA5eY6YvfTKnnVQ7CyQS4tI3Dl/M+40OoMFn4VwXkTGnfGIKYbFcYUnWFhEZixyqW4nqUvb9DdrB7rJdQFLfCpBWknhjvhJ2kgHJDs516xLFN5MdwIHn5w4yoOhh+nngg7ruaOIyX0H/4HcSoOaKOUGQrmcyJvufRKyL1WafuYr2WwtMTJoEKHsFixl5ItvfSwuON47tzoSDP7bhLJxrcuB8/8KZTwYFdeMNp7zT3RrmZ1kGyf1+x/V6tTzldKh9fzxwPZ/5VLnifDrhdD6Zjew0RxL8xAQWey5AnDzNmYfjufiWQa9k6eWIJ7U6/8JiQeupoR3j2g3vaoRBak5j2V4CZlU6lx3V2G6NAjRbm8wjayT3nsE51zC/WCwQUcqiRFEWUBBipigKlBTp45F3cN+vomn7xrZ6FGAXXMNDN10VW5iVoFntXQyPl6aGtesX6nrmxh5XDLo3PAAo35LG7rvWtIHj8QixIcaWy2XotrzMdhl22RrZOkPJM7K83cy24JzOsFfxfI57H8MnMWKf9EYx9kZdM/gAjJENpkx3eLLwPEM5OW0dRpq1lOucHjo7PWDwxhX0ZnLjI+TCm6yznKhkuqt3O+R5jkN+aBhjDorlI3NvYlrX7bn9JuwhjyxfrwHA70RVTK/GU60XprQgg5yyHe/3dm7PYvDCw68kjQV1QT3uEE3Okb2GuRzb/R777RbKt2fmdAaeeV6K6R3t+/5i5qBknabIkrQ/PJKDYiCY6bQO9RGtrQndYnHsbpUL8mNmY+M2oIKsN++YanzLYIv1vqZzrq5ufBOuECdrkzBFTEh2zLv1eh26kR0OOJAhMSY564lC8Txrau6d3QoEESaY33SNNElMyAvGkmoA0Lceapq3VcuPUFe3HCmIrg+skaqn9RmcTgP101ogWRVYqubiQpzS1Fk+z2Wzu/649qfnqeSyX0LC+TRiySjj+Jupgk+DY3GEzkAJp0Oic1GiPslms8FmpXfIJW1Xdnc/P0ny/GTP6yz12FGOqwh7ijBI6NOuAYNE1V5tTFTcobbv7yrjWP558k55ngSoXKyYh5qoGyDkjNr/R7xymruSxoD+I+Qe0V1TsjK4JgECnn+NveWjfDDapufzUjeDCDNXLGx3qKc8dgBtw1lo/yV1uUXF/8jqmncz/wur+LysfQKkGZDsEJMFsTrlOPT7ljG9Z56uD9ztHfFkwQts5ByiyHXvla79hfkdwNAx0AqR7PFGVOCvw+x/7Ri2BEITA0mmrYC6hxN6PQOAbQBOLErqyx61MSmvFF5yzROS/5V5+Cy3/2+T3RkxJeVXg1TfZOxLwp2E50h3h44xi4kF10HkppkLOAcAw8CPWrToEKMWs1RkwzL1e5oGZGM9REQLCKYFaJ2zikmArv2JRQlufBu+HNHpBlVziGtRSji8pWOOez5nqQQLK36BWPELhIvcLOYC+kmAwWBSE5Be6Y0oEWQMNdZqNsOh1vR/Ur4F2BLZ5aTYlOBGNi8F7/Qt6mLL7y+SjT2F9CTSt5mC32aOqwWO/F6jOc8S/L4D/RbgOwf/enw2wBBx0M9szKmHeUHPDWw2wLkO/7bdfwAAAP//mYeocwAAAAZJREFUAwDvhVVOiSgm7QAAAABJRU5ErkJggg=="};   // world icons (supplied by the site owner)
function renderWorldSel(){
  const box = $("worldSel"); if (!box) return;
  const ws = PRICES.d && PRICES.d.w ? Object.keys(PRICES.d.w) : ["windia", "zenith"], cur = cozyWorld();
  const W = {windia:["Windia","#34d399"], zenith:["Zenith","#a78bfa"]};
  box.innerHTML = ws.map(w => { const [nm, c] = W[w] || [w, "#94a3b8"]; return `<button data-cozyw="${w}" class="${cur === w ? 'on' : ''}" style="--wc:${c}" data-tip="${esc(`<b>World: ${nm}</b><br>Prices on the site use the ${nm} Free Market.`)}">${WORLD_ICON[w] ? `<img src="${WORLD_ICON[w]}" alt="">` : '<i></i>'}${nm}</button>`; }).join("")
    // phones: one button with the current world and a swap icon; a tap switches to the other world
    + (() => { const nx = ws[(ws.indexOf(cur) + 1) % ws.length] || ws[0], [nm, c] = W[cur] || [cur, "#94a3b8"], [nn] = W[nx] || [nx];
      return `<button class="wswap on" data-cozyw="${nx}" style="--wc:${c}" aria-label="World: ${nm}. Tap to switch to ${nn}">${WORLD_ICON[cur] ? `<img src="${WORLD_ICON[cur]}" alt="">` : '<i></i>'}${nm}<span class="wsw">⇄</span></button>`; })();
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-cozyw]"); if (!b) return; S.cozyWorld = b.dataset.cozyw; renderAll(); });
/* one money chip per row: the total cost, the breakdown in its tooltip */
function costChip(x, extra){
  if (!PRICES.d) return PRICES.st === "loading" || PRICES.st === "idle" ? `<span class="pzchip pzload" title="Loading prices…">💰 <i class="pzdots"><b></b><b></b><b></b></i></span>` : "";
  const c = upgradeCost(x), p = x.kind === "scroll" ? c.sp : (c.ip || c.sp);
  if (!c.ip && !c.sp) return `<span class="pzchip none" data-tip="${esc(`No usual price on ${worldName()} yet.`)}">💰 ?</span>`;
  const lines = [];
  if (c.ip) lines.push(`Item: ~${c.ip[0].toLocaleString()} mesos`);
  else if (x.kind === "item" || x.rebuy || x.kind === "stars") lines.push(`Item: no price yet`);
  if (c.n) lines.push(c.sp ? `${c.n}× scroll: ~${c.sp[0].toLocaleString()} each` : `${c.n}× scroll: no price yet`);
  const few = (c.ip && c.ip[1] < 3) || (c.sp && c.sp[1] < 3);
  const url = p ? `https://cozy.markets/items/${p[3]}${cozyWorld() !== "windia" ? "?world=" + cozyWorld() : ""}` : "https://cozy.markets";
  const tip = `<b>${c.total != null ? `Total: ~${c.total.toLocaleString()} mesos` : 'Partly priced'}</b><br>${lines.join("<br>")}${extra ? '<br>' + extra : ''}<br><span style="color:var(--muted)">Usual Free Market prices on ${worldName()}${few ? ' · few sales, rough estimate' : ''}. Click to open on Cozy Markets.</span>`;
  const v = c.total != null ? c.total : (c.ip ? c.ip[0] : c.sp[0] * c.n);
  return `<a class="pzchip ucchip ${few ? 'few' : ''}" href="${url}" target="_blank" rel="noopener" data-tip="${esc(tip)}">💰 ~${fmtMz(v)}${c.total == null ? '+' : ''} total</a>`;
}
const scShort = sc => `${sc.n}× ${itemLink(sc.sc, `${esc(sc.sc.target)} ${esc(sc.sc.stat)} ${scRate(sc.sc)}`)}`;
function splitLine(x){
  if (!x.sc || x.raw == null || x.rebuy || x.kind !== "item") return '';
  const p = v => +(v*100).toFixed(1), all = p(x.g), it = p(x.raw);   // scrolls = total − item as shown, so the line adds up
  const pm = (l, v) => `<span class="${v < 0 ? 'bad' : 'ok'}">${l} ${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(1)}%</span>`;
  return `<span class="usplit">${pm('item', it)} · ${pm('scrolls', +(all - it).toFixed(1))} · <strong>${pm('total', all)}</strong></span>`;
}
/* the goal that can actually help right now: no point in damage, attack, crit or main stat when you can't hit the monster,
   and no point in accuracy when you already hit it 100% */
let LAST_EG = null;
/* the goal we'd advise against this monster: Accuracy while you miss it more than 5% of the time, otherwise Damage */
function adviceGoal(R){ const h = R.base.hitP; return h != null && h < 0.95 ? "accuracy" : "damage"; }   // last shown monster + goal, for the "this goal can't help" pop-up
function effectiveGoal(R){
  const want = S.usefulGoal || "damage", h = R.base.hitP;
  const lbl = k => goalLabel(k, (GOALS.find(g => g[0] === k) || [k, k])[1]);
  if (h != null && h < 0.05 && want !== "accuracy"){
    const miss = Math.max(1, Math.round((R.mob.accMin || 0) - (R.base.acc || 0)));
    return {goal:"accuracy", note:`<b>${esc(lbl(want))} won't help yet:</b> you can't hit ${esc(R.mob.name)} (${(h*100).toFixed(h > 0 ? 1 : 0)}%). First you need about <b>+${miss} ACC</b> — so these are the best <b>Accuracy</b> upgrades. The % shows how much of that missing ACC each one covers.`};
  }
  if (want === "accuracy" && h != null && h >= 0.999)
    return {goal:"damage", note:`<b>Accuracy won't help:</b> you already hit ${esc(R.mob.name)} 100%. These are the best <b>Damage</b> upgrades instead.`};
  return {goal:want, note:""};
}
function usefulColumn(R){
  // the upgrades don't depend on one monster: they're ranked against a plain target at your level (no defense, no avoid,
  // no element, endless HP) so there is always something that adds to the goal you picked — even when you already
  // 1-hit everything with 100% hit
  const m0 = R.mob, dummy = Object.assign({}, m0, {name:"", level:S.level, avoid:0, pdef:0, mdef:0, hp:1e12, accMin:0, el:{}});
  const R2 = Object.assign({}, R, {mob:dummy, base:valueWith({}, R.model, dummy)});
  const onSet = S.gearView === "set", goal = S.usefulGoal || "damage";
  let L = [];
  const list = () => (onSet ? usefulOnSet : usefulList)(R2, 99);
  try { L = list();
    // a row whose picked scroll % has nothing for this goal mustn't vanish: show it with the % that does work, and say why
    const keepRG = S.usefulRowGrade || {};
    for (const [slot, g] of Object.entries(keepRG)){
      if (L.some(x => x.slot === slot)) continue;
      for (const alt of [60, 10, 100, CHAOS].filter(v => v !== g)){
        S.usefulRowGrade = Object.assign({}, keepRG, {[slot]: alt});
        let L2 = []; try { L2 = list(); } finally { S.usefulRowGrade = keepRG; }
        const rows = L2.filter(x => x.slot === slot); if (rows.length){ rows.forEach(x => { x.noGrade = g; x.altGrade = alt; }); L = L.concat(rows).sort(byGoal); break; }
      }
    }
  } catch(e){ console.error(e); return `<div class="empty">Something went wrong working out upgrades for your gear (${esc(e && e.message || "error")}). Please send feedback.</div>`; }
  L = stackBuys(L);
  if (S.usefulFixed) L = keepOrder(L, JSON.stringify([goal, onSet, S.usefulNew, S.level, Object.entries(S.gear).map(([k, g]) => [k, g.name, g.sub, g.slots])]));
  return usefulColumn0(R2, L.slice(0, 10), goal, onSet);
}
/* everything you can buy for one slot is one row, a new one of what you wear included: the best on top, the rest folds out under it. L is sorted, best first */
function stackBuys(L){
  const top = {};
  return L.filter(x => { const t = top[x.slot]; if (x.kind !== "item") return true; if (!t){ top[x.slot] = x; return true; }
    t.alts = [...(t.alts || []), x, ...(x.alts || [])].sort(byGoal); return false; });
}
/* Sorting on Fixed: the rows stay where they are when you pick another scroll %. Another goal or other gear is a new list, so that sorts once more.
   A row that wasn't there before comes right after the other row of its slot */
function keepOrder(L, list){
  const key = x => x.slot + "|" + x.kind, o = S.usefulOrder && S.usefulOrder.list === list ? S.usefulOrder.keys : L.map(key);
  L.forEach(x => { if (o.includes(key(x))) return; const at = o.findLastIndex(k => k.split("|")[0] === x.slot); o.splice(at < 0 ? o.length : at + 1, 0, key(x)); });
  S.usefulOrder = {list, keys:o};
  return L.sort((a, b) => o.indexOf(key(a)) - o.indexOf(key(b)));
}
function usefulColumn0(R, L, goal, onSet){
  if (!L.length && onSet) return `<div class="empty">Nothing beats the best possible upgrades for this goal — try another goal or scroll % above.</div>`;
  if (!L.length) return `<div class="empty">${(S.usefulScroll === false) ? "Without scrolls no item beats what you wear now. Turn Scrolls on above to see what scrolling adds." : goal === "crit" ? "No item or scroll you can use adds Crit right now — Crit mostly comes from gloves and earrings for other classes." : "Nothing left to add for this goal with the items and scrolls you can use at your level."}</div>`;
  const max = Math.max(...L.map(x => x.g)) || 1;
  const rowErr = [];
  const html = L.map((x, i) => { try { return urowHtml(x, i); } catch(e){ rowErr.push((x && x.name || "?") + ": " + (e && e.message)); console.error(e); return ""; } }).join("");
  return html + (rowErr.length ? `<div class="note" style="margin-top:6px">⚠ ${rowErr.length} upgrade${rowErr.length > 1 ? 's' : ''} couldn't be shown (${esc(rowErr.slice(0, 2).join(" · "))}). Please send feedback.</div>` : "")
    || `<div class="empty">Nothing left to add for this goal.</div>`;
  function urowHtml(x, i){
    const title = (x.kind === "scroll" ? "Scroll your " : "") + buyName(x);
    const facts = x.kind === "stars" ? `${ammoName()} · W.ATK +${x.d.watk} vs ${esc(curStar()[0])}`
      : x.kind === "scroll" ? `${scShort(x.sc)} → <b>${deltaLine(x.d)}</b> if all work`
      : `${SLOTS.find(s => s[0] === x.slot)[1]}${x.lv ? ' · Lv ' + x.lv : ''}${x.sc ? ' · ' + scShort(x.sc) : ''}`;
    const hitUp = x.hit != null && R.base.hitP != null && x.hit - R.base.hitP > 0.004 ? `<span class="uhit">🎯 hit rate ${(R.base.hitP*100).toFixed(1)}% → ${(x.hit*100).toFixed(1)}%</span>` : '';
    const extra = x.kind === "scroll" ? `Tip: a ${esc(x.name)} that's already scrolled like this may be cheaper on the Free Market.` : '';
    const it = x.g * (x.share === undefined ? 1 : x.share), scp = x.g - it;
    return `<div class="urow"><div class="urank">${i+1}</div><div class="uic" data-tip="${esc(gameTip(x))}">${x.kind === "scroll" ? scrollImg(x.sc.sc) : iconImg(x.id, "")}</div>
      <div class="umain"><div class="utitle"><b>${title}</b><span class="ugoal g-${x.goal.toLowerCase()}" title="What this upgrade mainly improves">${x.goal}</span></div>
        <div class="ufacts">${facts}</div>
        ${rowGrades(x)}
        ${splitLine(x) || hitUp ? `<div class="ufacts">${[splitLine(x), hitUp].filter(Boolean).join(' · ')}</div>` : ''}
        <div class="ubar">${it > 0 ? `<i class="ui" style="width:${it/max*100}%" title="item share"></i>` : ''}${scp > 0 ? `<i class="us" style="width:${Math.max(2, scp/max*100)}%" title="scroll share"></i>` : ''}</div></div>
      <div class="uside"><div class="upct ${x.g < -0.0005 ? 'neg' : ''}">${x.g >= 0 ? '+' : '−'}${Math.abs(x.g*100).toFixed(1)}%${goal !== "damage" ? `<small>${goalValue(x, goal)}</small>` : ''}</div>${costChip(x, extra)}${x.alts && x.alts.length ? `<button class="ualtbtn ${altOpen(x.slot) ? 'on' : ''}" data-ualt="${x.slot}" data-tip="${x.alts.length} smaller upgrade${x.alts.length > 1 ? 's' : ''} for this slot">${altOpen(x.slot) ? '︽' : '︾'}</button>` : ''}</div>
      ${x.alts && x.alts.length && altOpen(x.slot) ? `<div class="ualts"><div class="note ualthead">Smaller upgrades for your ${SLOTS.find(s => s[0] === x.slot)[1].toLowerCase()} — still better than what you wear for <b>${esc(goalLabel(goal, (GOALS.find(gl => gl[0] === goal) || [0, goal])[1]))}</b>, and you can wear them now</div>${x.alts.map(a => altRow(a, goal, R, max)).join("")}</div>` : ''}</div>`;
  }
}
/* per row: which scroll % to count for this item (100 / 60 / 10 — the rates Classic World has), with the scroll's own picture */
function rowGrades(x){
  if (S.usefulScroll === false || !x.slot || x.kind === "stars") return "";
  const it = x.it || (x.name ? ITEMS.find(i => i.name === x.name) : null), cur = S.gear[x.slot];
  const free = x.kind === "scroll" ? (cur && cur.slots) || 0 : it ? it.slots : 0; if (!free) return "";
  const g = (S.usefulRowGrade || {})[x.slot] || 60, sub = it ? it.sub : cur && cur.sub;
  const have = [100, 60, 10, CHAOS].filter(r => sub !== undefined && scrollsFor(SCROLL_TARGET[sub], r).length);
  if (!have.length) return "";
  const warn = x.noGrade ? `<div class="note" style="flex:1 1 100%;color:var(--warn,#f59e0b)">No ${gradeLbl(x.noGrade)} scroll adds this for your ${esc(SLOTS.find(s2 => s2[0] === x.slot)[1].toLowerCase())} — shown with ${gradeLbl(x.altGrade)}.</div>` : x.sc && x.sc.sc.destroy ? `<div class="note" style="flex:1 1 100%;color:var(--warn,#f59e0b)">A Chaos scroll that fails can destroy the item.</div>` : "";
  return `<div class="urgrade">${warn}<span class="note">Scroll %:</span>${have.map(r => `<button type="button" class="rg r${Math.abs(r)} ${r === g ? 'on' : ''}" data-rgrade="${x.slot}:${r}"${r < 0 ? ` title="${CHAOS_TIP}"` : ""}>${gradeLbl(r)}</button>`).join("")}${x.sc ? `<span class="rgsc">${scrollImg(x.sc.sc, "rgimg")}<i class="r${x.sc.sc.rate}">${scRate(x.sc.sc)}</i>${scrollEach(x.sc.sc)}</span>` : ''}</div>`;
}
/* the name of an upgrade, with why a new one of the item you wear helps */
function buyName(x){
  const why = x.rebuy ? ` class="whytip" data-tip="${esc(`<b>Why buy a new one?</b><br>Yours is +${x.used - x.failed} with ${x.failed} failed scroll${x.failed > 1 ? 's' : ''} (${x.used} slots used) — a fresh one with every scroll working beats it.`)}"` : '';
  return (x.rebuy ? `<span${why}>Buy a new</span> ` : "") + itemLink(x.name, esc(x.name));
}
const altOpen = slot => !!(S.altOpen && S.altOpen[slot]);
function altRow(a, goal, R, max){
  const sc = a.sc ? `${a.sc.n}× ${esc(a.sc.sc.target)} ${esc(a.sc.sc.stat)} Scroll ${scRate(a.sc.sc)}` : "";
  const w = wearCheck(a.it, S.gear[a.slot]);
  // what changes for you: yours → this item (with its scrolls), for the stats that differ
  const fmt = v => (v > 0 ? '+' : '') + (Math.abs(v - Math.round(v)) < 0.05 ? Math.round(v) : v.toFixed(1));
  const ch = GSTATS.filter(([k]) => Math.abs(((a.to || {})[k] || 0) - ((a.from || {})[k] || 0)) >= 0.05)
    .map(([k, l]) => { const f = (a.from || {})[k] || 0, t = (a.to || {})[k] || 0; return `<span class="${t > f ? 'ok' : 'bad'}">${l} ${fmt(f)} → ${fmt(t)}</span>`; }).join(" · ");
  const it = a.g * (a.share === undefined ? 1 : a.share), scp = a.g - it;
  return `<div class="ualt"><div class="sname"><span data-tip="${esc(gameTip(a))}">${iconImg(a.id, "")}</span><b>${buyName(a)}</b><span class="ugoal g-${a.goal.toLowerCase()}">${a.goal}</span><span class="uside" style="margin-left:auto"><span class="upct">+${(a.g*100).toFixed(1)}%${goal !== "damage" ? `<small>${goalValue(a, goal)}</small>` : ''}</span>${costChip(Object.assign({kind:"item"}, a))}</span></div>
    <div class="ufacts">${ch || 'same stats'}${a.sc ? ' · with ' + scShort(a.sc) + ' ' + scrollEach(a.sc.sc) : ''}</div>
    <div class="ufacts">${[a.sc ? splitLine(Object.assign({kind:"item"}, a)) : '', reqLine(a.it, w), a.hit != null && R.base.hitP != null && a.hit - R.base.hitP > 0.004 ? `🎯 hit rate ${(R.base.hitP*100).toFixed(1)}% → ${(a.hit*100).toFixed(1)}%` : ''].filter(Boolean).join(' · ')}</div>
    <div class="ubar">${it > 0 ? `<i class="ui" style="width:${it/max*100}%"></i>` : ''}${scp > 0 ? `<i class="us" style="width:${Math.max(2, scp/max*100)}%"></i>` : ''}</div></div>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-ualt]"); if (!b) return;
  S.altOpen = S.altOpen || {}; S.altOpen[b.dataset.ualt] = !S.altOpen[b.dataset.ualt]; renderAll();
});
function scrollColumn(R){
  const rows = [];
  for (const [slot, label, icon] of SLOTS){
    const sr = R.scrollRows[slot]; if (!sr) continue;
    const p = R.pick[slot];
    if (!sr.free){ rows.push(`<div class="srow empty"><span class="sslot">${icon} ${label}</span><span class="note">${esc(p.name)} · no upgrade slots left</span></div>`); continue; }
    if (!sr.g){ rows.push(`<div class="srow empty"><span class="sslot">${icon} ${label}</span><span class="note">${esc(p.name)} · not scrolled (your choice, ${sr.free} slots)</span></div>`); continue; }
    if (!sr.bestSc){ rows.push(`<div class="srow empty"><span class="sslot">${icon} ${label}</span><span class="note">${esc(p.name)} · no ${sr.g}% scroll helps your damage (${sr.free} slots)</span></div>`); continue; }
    const sc = sr.bestSc.sc, exp = addSt({}, sc.st, sr.free*sr.g/100), max = addSt({}, sc.st, sr.free);
    rows.push(`<div class="srow scroll"><span class="sslot">${icon} ${label}</span>
      <div class="smain">${scrollImg(sc)} <b>${sr.free}× ${esc(sc.target)} ${esc(sc.stat)} Scroll: ${esc(sc.grade)}</b> <span class="tag t-pq">${sc.rate}%</span>
        <div class="note">on ${esc(p.name)}${p.keep ? '' : ' (new)'} · each ${statLine(sc.st)}${sr.bestSc.noDmg ? ' · <span class="bad">no effect on your damage</span>' : ''}</div>
        <div class="note">all succeed: ${deltaLine(max)}${sr.g < 100 ? ` · on average ${deltaLine(exp)} (${sr.g}% chance each, a failed scroll still uses the slot)` : ''}</div></div></div>`);
  }
  return rows.join("") || `<div class="empty">Add your gear to see scroll plans.</div>`;
}
function colHead(title, sub, pct, ko, baseKo, key){
  const on = S.gearView === key;

  return `<div class="colhead ${on ? 'on' : ''}"><div><h3>${title}</h3><div class="note">${sub}</div></div>
    <div class="colstat"><b class="${pct > 0.0005 ? 'ok' : pct < -0.0005 ? 'bad' : ''}">${pct > 0.0005 ? '+' + (pct*100).toFixed(1) + '%' : pct < -0.0005 ? '−' + (-pct*100).toFixed(1) + '%' : 'baseline'}</b>${pct < -0.0005 && key === 'set' ? '<small>before scrolling the new items</small>' : ''}</div></div>`;
}
function renderHeaderGear(){
  const box = $("hdrGear"); if (!box) return;
  const HDR_OFF = true;   // "Monsters page uses …" switch: switched off for now (the Monsters page uses your current gear)
  box.style.display = S.charImported && !HDR_OFF ? "" : "none";
  if (HDR_OFF && S.gearView !== "current"){ S.gearView = "current"; }
  if (!S.charImported || HDR_OFF) return;
  $("viewSwitch").innerHTML = [["current","Current gear"],["set","Best possible upgrades"]].map(([k,l]) => `<button data-gview="${k}" class="${S.gearView===k?'on':''}">${l}</button>`).join("");
  const gd = S.gender || detectGender() || "m";
  $("genderSwitch").innerHTML = [["m","♂ Male"],["f","♀ Female"]].map(([k,l]) => `<button data-gender="${k}" class="${gd===k?'on':''}" title="${S.gender ? '' : 'Picked automatically'}">${l}</button>`).join("");
}
function setFoldUi(){
  const open = !!S.setOpen; $("sets3").classList.toggle("setclosed", !open);
  $("setFold").innerHTML = `<div class="setfold"><h3>✨ Best possible upgrades</h3><div class="note">Curious what your best possible item set looks like for your level and build?</div><button class="btn primary small" data-setfold="1">▾ Show my best set</button></div>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-setfold]"); if (!b) return; S.setOpen = b.dataset.setfold === "1"; if (S.setOpen) medalAdd("shop"); save(); renderAll(); });
/* the switch tab cut out of the panel's corner: the gap, the window's edge bending along it and the tab's edge.
   Colours and thicknesses come from the panel's own borders, so it fits every style */
function tabCut(btn){
  const P = btn && btn.closest(".panel"); if (!P) return;
  const cs = getComputedStyle(P), tw = parseFloat(cs.borderTopWidth) || 1, sw = parseFloat(cs.borderRightWidth) || 1;
  const tc = cs.borderTopColor, sc = cs.borderRightColor, g = 5, r = Math.max(2, Math.min(14, parseFloat(cs.borderTopRightRadius) || 0)), L = 20, TABW = 300, CW = 44, W = L + CW + TABW, H = 84;
  // local coordinates: the panel's top edge is at y = 4, its right edge at x = W. The gap's centre is an S from just above the top edge down to y = 51
  const c0 = 1.5, c1 = 51, B = t => { const u = 1 - t; return [u*u*u*L + 3*u*u*t*(L + CW/2) + 3*u*t*t*(L + CW/2) + t*t*t*(L + CW), (u*u*u + 3*u*u*t)*c0 + (3*u*t*t + t*t*t)*c1]; };
  const D = t => { const u = 1 - t, dx = 3*u*u*(CW*0.5) + 6*u*t*0 + 3*t*t*(CW*0.5), dy = 6*u*t*(c1 - c0); const l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
  const off = k => { const pts = []; for (let i = 0; i <= 48; i++){ const t = i / 48, [x, y] = B(t), [tx, ty] = D(t); pts.push([x - ty * k, y + tx * k]); } return pts; };   // + k = window side (below)
  const f = n => Math.round(n * 100) / 100, pl = pts => pts.map(([x, y]) => f(x) + " " + f(y)).join(" L");
  const up = off(-g / 2), lo = off(g / 2), yU = c1 - g / 2, yL = c1 + g / 2;
  // the see-through gap; its lower side rounds down into the right edge like a window corner
  const gap = `M${pl(up)} L${W + 4} ${yU} L${W + 4} ${yL + r} L${W} ${yL + r} A${r} ${r} 0 0 0 ${W - r} ${yL} L${pl(lo.slice().reverse())} Z`;   // runs 4px past the right edge, so no hairline of the side border stays
  const svgUrl = inner => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${W + 4}' height='${H}'>${inner}</svg>`)}")`;
  P.style.setProperty("--gapmask", `${svgUrl(`<path d='${gap}' fill='#000'/>`)} right -4px top -4px/${W + 4}px ${H}px no-repeat, linear-gradient(#000 0 0)`);
  // the edges: the window's top edge bends down along the gap (its own colour and thickness) and rounds into the right edge, tapering
  // to the side border like a real corner; the tab gets a thin edge in the side colour
  // both edges are thin. The window's edge leaves its (maybe thicker) top border and tapers to the thin side width while the colour
  // turns from the top colour to the side colour; at the right it rounds into the side border
  const ease = t => { const k = Math.min(1, t / 0.45); return k * k * (3 - 2 * k); };
  const offW = () => { const pts = []; for (let i = 0; i <= 48; i++){ const t = i / 48, [x, y] = B(t), [tx, ty] = D(t), k = g / 2 + tw + (sw - tw) * ease(t); pts.push([x - ty * k, y + tx * k]); } return pts; };
  const inner = offW(), tab = off(-g / 2 - sw / 2);
  const winShape = `M${pl(lo)} L${W - r} ${yL} A${r} ${r} 0 0 1 ${W} ${yL + r} L${W} ${yL + r + 3} L${W - sw} ${yL + r + 3} L${W - sw} ${yL + r} A${r - sw} ${r - sw} 0 0 0 ${W - r} ${yL + sw} L${pl(inner.slice().reverse())} Z`;
  let ov = P.querySelector(":scope > svg.tabcut"); if (!ov){ ov = document.createElementNS("http://www.w3.org/2000/svg", "svg"); ov.setAttribute("class", "tabcut"); P.appendChild(ov); }
  ov.setAttribute("width", W); ov.setAttribute("height", H); ov.setAttribute("viewBox", `0 0 ${W} ${H}`);
  ov.style.cssText = `position:absolute;top:${-tw - 4}px;right:${-sw}px;pointer-events:none;z-index:3;overflow:visible`;
  const id = "tc" + P.id;
  ov.innerHTML = `<defs><clipPath id="${id}c"><rect x="0" y="4" width="${W}" height="${H}"/></clipPath>
      <linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${L}" y1="0" x2="${L + CW * 0.55}" y2="0"><stop offset="0" stop-color="${tc}"/><stop offset="1" stop-color="${sc}"/></linearGradient></defs>
    <g clip-path="url(#${id}c)"><path d="${winShape}" fill="url(#${id}g)"/>
    <path d="M${pl(tab)} L${W} ${yU - sw / 2}" fill="none" stroke="${sc}" stroke-width="${sw}"/></g>`;
  btn.style.setProperty("--tew", tw); btn.style.setProperty("--sew", sw);
}
// colours come from the panel's borders: draw again whenever the style (or light/dark) changes
{ let raf = 0; new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll("#sets3 .gpswap").forEach(tabCut))); })
    .observe(document.body, {attributes:true, attributeFilter:["class"]}); }
/* what to show next to your gear: you pick one of the two, only that one is worked out */
function gearPickUi(){
  const sec = $("sets3"), m = S.gearShow || "";
  sec.classList.toggle("pick-none", !m); sec.classList.toggle("pick-useful", m === "useful"); sec.classList.toggle("pick-set", m === "set");
  let gp = $("gearPick");
  if (!gp){ gp = document.createElement("div"); gp.id = "gearPick"; gp.className = "panel col gearpick"; $("setCol").insertAdjacentElement("afterend", gp); }
  gp.innerHTML = `<h3>What do you want to see?</h3>
    <button type="button" class="gpbig" data-gearshow="useful"><b>📈 Most useful upgrades</b><small>The changes that add the most to the goal you pick — scrolls, new items, re-scrolls. Keeps going as far as you want.</small></button>
    <button type="button" class="gpbig" data-gearshow="set"><b>✨ Best possible upgrades</b><small>The best item for every slot at your level and build, with the scrolls you pick.</small></button>`;
  const sw = (other, lbl) => `<button type="button" class="btn ghost small gpswap" data-gearshow="${other}" title="Show the other one">⇄ ${lbl}</button>`;
  const h1 = $("colScrHead").querySelector(".colhead"); if (m === "useful" && h1 && !h1.querySelector(".gpswap")) h1.insertAdjacentHTML("beforeend", sw("set", "Switch to Best possible upgrades"));
  const h2 = $("colSetHead").querySelector(".colhead"); if (m === "set" && h2 && !h2.querySelector(".gpswap")) h2.insertAdjacentHTML("beforeend", sw("useful", "Switch to Most useful upgrades"));
  document.querySelectorAll("#sets3 .gpswap").forEach(tabCut);
  // the title folds the list back to the two choices
  [[h1, m === "useful"], [h2, m === "set"]].forEach(([h, on]) => { const t = h && on && h.querySelector("h3"); if (t && !t.dataset.gearshow){ t.dataset.gearshow = ""; t.classList.add("foldtitle"); t.title = "Back to the two choices"; } });
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-gearshow]"); if (!b) return; S.gearShow = b.dataset.gearshow || null; if (S.gearShow === "set") S.setOpen = true; save(); renderAll();
  requestAnimationFrame(() => { const c = S.gearShow === "set" ? $("setCol") : $("scrollList"); if (c && c.getBoundingClientRect().top > innerHeight * 0.7) c.scrollIntoView({behavior:"smooth", block:"start"}); }); });
function renderSets(){ const r = renderSets0(); setFoldUi(); gearPickUi(); return r; }
function renderSets0(){
  for (const [k, g] of Object.entries(S.gear || {})){ if (!g || typeof g !== "object"){ delete S.gear[k]; continue; } if (!g.st) g.st = {}; if (g.sub === undefined && g.name){ const it = ITEMS.find(i => i.name.toLowerCase() === g.name.toLowerCase()); if (it) g.sub = it.sub; } }
  if (!S.charImported && !S.charTemplate && !Object.keys(S.gear || {}).length){   // nothing to work with yet: no made-up advice
    const m = (t) => `<div class="gempty"><b>${t}</b><div class="note">Import your stats or scan your items to fill this in.</div><button class="btn" data-randomchar="1">🎲 Use random template</button></div>`;
    $("colCurHead").innerHTML = colHead("Current gear", "what you pasted", 0, 0, 0, "current");
    $("colSetHead").innerHTML = `<div class="colhead"><div><h3>Best possible upgrades</h3></div></div>`;
    $("colScrHead").innerHTML = `<div class="colhead"><div><h3>Most useful upgrades</h3></div></div>`;
    $("setList").innerHTML = m("No stats or items yet"); $("scrollList").innerHTML = m("No stats or items yet");
    $("setTotals").innerHTML = ""; $("scrTotals").innerHTML = "";
    return null;
  }
  const R = computeSets();
  $("colCurHead").innerHTML = colHead("Current gear", "what you pasted", 0, R.base.ko, R.base.ko, "current");
  $("colSetHead").innerHTML = colHead("Best possible upgrades", "best item per slot for your level and build, all slots free, with the scrolls you pick", R.withScrolls.pct, R.withScrolls.ko, R.base.ko, "set");
  const ug = S.usefulGrade === undefined ? 60 : S.usefulGrade;
  const segs = (attr, opts, cur, tipf) => `<div class="seg">${opts.map(([v, l]) => `<button data-${attr}="${v}" class="${cur === v ? 'on' : ''}"${tipf ? ` data-tip="${esc(tipf(v))}"` : ''}>${l}</button>`).join("")}</div>`;
  $("colScrHead").innerHTML = `<div class="colhead uhead"><div><h3>Most useful upgrades</h3><div class="note">${S.gearView === "set" ? '<b style="color:var(--accent)">on top of the Best possible upgrades</b> · ' : ''}for the goal you pick — keeps going as far as you want</div>
    <div class="utool">
      <div class="uopt" id="goalRow"><span class="ulbl">Goal</span>${segs("ugoal", GOALS.map(([k, l]) => [k, goalLabel(k, l) + (k === adviceGoal(R) ? '<span class="gadv">Advice</span>' : '')]), (LAST_EG = {R, eg:{goal:S.usefulGoal || "damage"}}).eg.goal, goalTip)}</div>
      <div class="uopt"><span class="ulbl">Scrolls</span>${segs("uscroll", [[1,"Yes"],[0,"No"]], S.usefulScroll === false ? 0 : 1, v => v ? 'Count scrolls (pick 100 / 60 / 10% or Chaos per item below)' : 'Leave scrolls out')}</div>
      <div class="uopt"><span class="ulbl">New items</span>${segs("unew", [[1,"Yes"],[0,"No"]], S.usefulNew === false ? 0 : 1)}</div>
    </div>
    <div class="ufoot">${priceBar()}<span class="ulegend"><i class="ui"></i> item <i class="us"></i> scrolls</span>
      <div class="utool usort"><div class="uopt"><span class="ulbl">Sorting</span>${segs("usort", [[0,"Auto"],[1,"Fixed"]], S.usefulFixed ? 1 : 0, v => v ? 'Rows stay where they are when you pick another scroll %' : 'The biggest upgrade is always on top, also after you pick another scroll %')}</div></div></div></div></div>`;
  $("setList").innerHTML = setColumn(R);
  try { $("scrollList").innerHTML = S.gearShow === "useful" ? usefulColumn(R) : ""; } catch(e){ console.error(e); $("scrollList").innerHTML = `<div class="empty">Couldn't work out upgrades for your gear (${esc(e && e.message || "error")}). Please send feedback.</div>`; }
  $("setTotals").innerHTML = `<div class="note">Total change: ${deltaLine(R.withScrolls.d) || 'none'}</div>`;
  $("scrTotals").innerHTML = "";
  return R;
}
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-whytog]")){ S.whyOpen = !S.whyOpen; renderAll(); return; }
  const un = ev.target.closest("[data-unew]"); if (un){ S.usefulNew = un.dataset.unew === "1"; renderAll(); return; }
  const us = ev.target.closest("[data-usort]"); if (us){ S.usefulFixed = us.dataset.usort === "1"; S.usefulOrder = null; save(); renderAll(); return; }
  const v = ev.target.closest("[data-gview]"); if (v){ S.gearView = v.dataset.gview; renderAll(); return; }
  const ugo = ev.target.closest("[data-ugoal]"); if (ugo){
    const k = ugo.dataset.ugoal, keep = S.usefulGoal; S.usefulGoal = k;
    const eg = LAST_EG ? effectiveGoal(LAST_EG.R) : {goal:k};

    renderAll(); return; }
  const ugb = ev.target.closest("[data-ugrade]"); if (ugb){ S.usefulGrade = +ugb.dataset.ugrade; renderAll(); return; }
  const usc = ev.target.closest("[data-uscroll]"); if (usc){ S.usefulScroll = usc.dataset.uscroll === "1"; save(); renderAll(); return; }
  const rg = ev.target.closest("[data-rgrade]"); if (rg){ ev.stopPropagation(); const [slot, v] = rg.dataset.rgrade.split(":"); S.usefulRowGrade = Object.assign({}, S.usefulRowGrade, {[slot]: +v}); save(); renderAll(); return; }
  const gd = ev.target.closest("[data-gender]"); if (gd){ S.gender = gd.dataset.gender; renderAll(); return; }
  const sg = ev.target.closest("[data-sgrade]"); if (sg){ const [slot, v] = sg.dataset.sgrade.split(":"); if (+v === S.scrollGrade) delete S.slotGrade[slot]; else S.slotGrade[slot] = +v; renderAll(); return; }
  if (ev.target.closest("#previewOff")){ ev.preventDefault(); S.gearView = "current"; renderAll(); }
});

/* ---------- what it takes to 1-, 2- or 3-hit the selected monster ---------- */
function needFor(stat, n, mode, model, mob){
  // smallest extra amount of one stat so that the average (or guaranteed) hits-to-kill is <= n
  const ok = x => { const v = valueWith({[stat]: x}, model, mob); return (mode === "avg" ? v.ko : v.worst) <= n; };
  if (ok(0)) return 0;
  let lo = 0, hi = 8; while (!ok(hi) && hi < 4000) hi *= 2;
  if (!ok(hi)) return null;
  while (hi - lo > 1){ const m = (lo + hi) >> 1; if (ok(m)) hi = m; else lo = m; }
  return hi;
}
function renderKillGoals(){
  // follow the "Monsters page uses" switch: current gear or the suggested set (with picked scrolls)
  if (S.gearView === "set" && !renderKillGoals.busy){
    const saved = {char:S.char, acc:S.baseAcc, gear:S.gear, rr:RR, ev:EVAL, by:BYID};
    try {
      const R = computeSets(), prev = previewChar(R.loadScrolled, R.model);
      const g = Object.assign({}, S.gear); Object.entries(R.loadScrolled).forEach(([k,v]) => { if (v) g[k] = Object.assign({}, S.gear[k] || {}, {sub:v.sub, st:v.st}); else delete g[k]; });
      S.char = prev.char; S.baseAcc = prev.acc; S.gear = g;
      RR = rawRange(); EVAL = monsters().map(m => evaluate(m, RR)); BYID = new Map(EVAL.map(e => [e.id, e]));
      renderKillGoals.busy = true; renderKillGoals();
      const h = $("killPanel").querySelector("h3"); if (h) h.insertAdjacentHTML("beforeend", ` <span class="tag t-ok" style="vertical-align:middle">BEST POSSIBLE UPGRADES</span>`);
      const n = $("killPanel").querySelector(".note:last-child"); if (n) n.innerHTML = n.innerHTML.replace("on top of your current gear", "on top of the best possible upgrades (with the scrolls you picked)");
    } finally {
      renderKillGoals.busy = false;
      S.char = saved.char; S.baseAcc = saved.acc; S.gear = saved.gear; RR = saved.rr; EVAL = saved.ev; BYID = saved.by;
    }
    return;
  }
  const mob = BYID.get(S.selectedId) || EVAL[0];
  const model = gearModel(), base = valueWith({}, model, mob), sk = RR.sk;
  const magic = sk.type === "magic";
  const wm = model.wm, prim = magic ? "int" : wm.P;
  const stats = magic ? [["matk","M.ATK"],["int","INT"]] : [["watk","W.ATK"],[prim, prim.toUpperCase()]];
  const hits = RR.at.hits;
  const mobs = EVAL.filter(e => Math.abs(e.level - S.level) <= 20 || e.id === mob.id).sort((a,b) => a.level - b.level);
  const cards = [1,2,3].map(n => {
    const perCast = mob.hp / n;
    const avgOk = base.ko <= n, minOk = base.worst <= n;
    const line = mode => stats.map(([k,l]) => { const x = needFor(k, n, mode, model, mob); return x === null ? `<span class="bad">out of reach</span>` : x === 0 ? "" : `+${x} ${l}`; }).filter(Boolean);
    const avgNeed = avgOk ? null : line("avg"), minNeed = minOk ? null : line("min");
    // levels of AP into the main stat: 5 AP per level, minus what the build keeps for its second stat (next gear's requirement)
    const apPer = (() => { const gk = typeof buildGroup === "function" ? buildGroup() : null; const bk = gk ? ((S.builds && S.builds[gk]) || detectBuild()) : "std"; return bk === "none" ? 5 : bk === "low" ? 4.5 : 4; })();
    const lvFor = mode => { const x = needFor(prim, n, mode, model, mob); return x === null ? null : x === 0 ? 0 : Math.ceil(x / apPer); };
    const lvA = avgOk ? 0 : lvFor("avg"), lvM = minOk ? 0 : lvFor("min");
    const lvTip = `<b>Levels to get there with AP alone</b><ul><li>You get 5 AP per level. Your build keeps about ${5 - apPer === 0 ? 'none' : (5 - apPer) + ' AP per level'} for its second stat, so new gear (and weapons that may come out later) stays wearable — that leaves ≈ ${apPer} AP per level for ${prim.toUpperCase()}.</li><li>Counts only the AP: no new gear, scrolls or skill levels on the way. Leveling up also makes the monster's level gap smaller, so the real number can be a bit lower.</li></ul>`;
    const lvS = (v, mode) => { const need = needFor(prim, n, mode, model, mob), w = mode === "avg" ? "on average" : "every time";
      const gk = typeof buildGroup === "function" ? buildGroup() : null, G = gk ? BUILDS[gk] : null;
      const bl = G ? ((G.list.find(x => x.k === ((S.builds && S.builds[gk]) || detectBuild())) || {}).l || "") : "";
      const P = prim.toUpperCase(), sec = G ? G.stat.toUpperCase() : "";
      const tip = `<b>Level up to Lv ${S.level + (v || 0)} to ${n}-hit ${esc(mob.name)} ${w}</b><ul>
        <li>You need <b>+${need} ${P}</b> on top of what you have now — that's <b>+${v} levels</b> of AP.</li>
        <li>${esc(jobOf().label)}${bl ? ` · ${esc(bl)} build` : ''}: 5 AP per level, ≈ ${apPer} into ${P}${apPer < 5 && sec ? ` and the rest into ${sec} so gear (also weapons that come out later) stays wearable` : ''}.</li>
        <li>Starting from your stat window: ${magic ? `INT ${S.char.int} · LUK ${S.char.luk} · Magic ${S.char.magic}` : `${P} ${S.char[prim]} · Attack ${S.char.atkMin}–${S.char.atkMax}`}, ${esc(sk.name)} Lv ${RR.at.lv}${hits > 1 ? ` (${hits} hits per cast)` : ''}.</li>
        <li>Gear: ${S.gearView === "set" ? "your <b>best possible upgrades</b> (with the scrolls you picked)" : "your <b>current gear</b>"} — switch it at the top under "Monsters page uses".</li>
        <li>Only AP counts here: no new gear, scrolls or skill levels on the way. Leveling also shrinks the level gap with ${esc(mob.name)}, so it can be a bit sooner.</li></ul>`;
      return v === null || S.level + v > 200 ? `<div class="klv">⬆ <span class="bad">Not reachable by leveling up</span> ${w} <span class="qmark" data-tip="${esc(tip.replace(/<li>You need[^]*?<\/li>/, `<li>You need +${need === null ? '?' : need} ${P}: more than leveling to 200 gives.</li>`))}">?</span></div>`
        : `<div class="klv">⬆ Level up to <b>Lv ${S.level + v}</b> to ${n}-hit ${w} <span class="qmark" data-tip="${esc(tip)}">?</span></div>`; };
    const fmtNeed = arr => arr.map(x => x.replace(/^\+(\d+)/, '<span class="kneed">+$1</span>')).join('<span class="or">or</span>');
    return `<div class="kcard ${avgOk ? 'done' : ''}"><h4>${n}<small>HIT${n > 1 ? 'S' : ''}</small></h4><div class="kbody">
      <div class="note">${avgOk && minOk ? `You already ${n}-hit ${esc(mob.name)}` : `Stats you still miss to <b>${n}-hit</b> ${esc(mob.name)}`} · needs <span class="kbig">${fmt(perCast)}</span> damage per ${hits > 1 ? `cast (${fmt(perCast/hits)} per hit)` : 'hit'}</div>
      <div class="need">${avgOk ? '<span class="ok">✓ you already do this on average</span>' : `Average: ${fmtNeed(avgNeed)}`}</div>
      ${avgOk ? '' : lvS(lvA, "avg")}
      <div class="need">${minOk ? '<span class="ok">✓ every time, even on a low roll</span>' : `Every time: ${fmtNeed(minNeed)}`}</div>
      ${minOk ? '' : lvS(lvM, "min")}
    </div></div>`;
  }).join("");
  $("killPanel").innerHTML = `<div class="khead"><h3>What it takes to 1-, 2- or 3-hit <span class="note" style="font-weight:600">${esc(mob.name)}</span></h3></div>
    <div class="kgrid">${cards}</div>
    <div class="note" style="margin-top:8px">Extra stats on top of your current gear (one stat on its own). "Every time" uses your lowest damage roll, so the kill is guaranteed when you hit.</div>`;
}
document.addEventListener("change", ev => { if (ev.target.id === "killMob"){ S.selectedId = ev.target.value; renderAll(); } });
window.__mf = {computeSets, usefulColumn, usefulList, setJob, histSnapshot, renderHistory, findCharInfo, charInfoPic, readCharInfo, mergeStat, tessStat, tessStart, tessTip, tessText, TESS, scanEquipWin, findEquipWin, LIVE, IMPW, trimTip, fitPenalty, IMGS, loadIconFeat, nameFromIcon, itemIconIdF: itemIconId, tipBest: typeof tipBest === "function" ? tipBest : null, gearFromTip: typeof gearFromTip === "function" ? gearFromTip : null, setJob, renderAll, JOBS, applyStatValues, itemIconId, iconFeat, featDist, findTooltip, readTipCanvas, computeSets, getS:()=>S, syncStatsToGear, gearSums, ITEMS, SCROLLS, gearModel, valueWith, evalLoadout};

/* slow hover tooltips: [data-tip] shows after a short hover, fades out when you leave */
(() => {
  let tip = null, timer = null, cur = null, lastTouch = 0;
  const hide = () => { clearTimeout(timer); timer = null; cur = null; if (tip){ const t = tip; t.classList.remove("on"); setTimeout(() => { if (!t.classList.contains("on")) t.style.display = "none"; }, 350); } };
  let grace = null;
  document.addEventListener("mouseover", ev => {
    if (matchMedia("(hover: none)").matches || Date.now() - lastTouch < 900) return;   // phones: a tap is not a hover (press and hold shows it, below)
    if (tip && tip.contains(ev.target)){ clearTimeout(grace); return; }   // inside an interactive tooltip: keep it open
    const el = ev.target.closest && ev.target.closest("[data-tip]");
    if (el === cur){ clearTimeout(grace); return; }
    if (tip && tip.classList.contains("live") && tip.classList.contains("on") && !el){ clearTimeout(grace); grace = setTimeout(hide, 300); return; }   // give time to move into it
    clearTimeout(grace); hide(); if (!el || !el.dataset.tip) return;
    cur = el;
    timer = setTimeout(() => showNow(el), el.dataset.tip.startsWith('<div class="mtip"') ? 60 : 850);   // not too eager: only when you really rest on it; the game's item tooltip comes at once, like in the game
  });
  function showNow(el, html){
    {
      if (!tip){ tip = document.createElement("div"); tip.className = "ftip"; document.body.appendChild(tip); }
      tip.innerHTML = html || el.dataset.tip; tip.style.display = "block"; tip.classList.toggle("live", !!tip.querySelector("[data-spawntog]")); const game = !!tip.querySelector(".mtip"); tip.classList.toggle("mt", game);
      const r = el.getBoundingClientRect(), vw = document.body.getBoundingClientRect().right, w = game ? 236 : Math.min(340, vw - 20);   // body, not the window: the scrollbar strip covers the rest
      tip.style.width = w + "px";
      tip.style.left = Math.max(10, Math.min(vw - w - 10, r.left + r.width/2 - w/2)) + "px";
      // below the thing it explains; above it only when there's no room below AND that doesn't cover the site's header
      // (title, tabs, buttons). It never takes clicks (pointer-events: none), so it can't block a button.
      const place = () => { const h = tip.offsetHeight, hd = document.querySelector("body > header"), hb = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0, inHd = hd && hd.contains(el);
        let top = r.bottom + 8;
        if (top + h > window.innerHeight - 10 && !inHd && r.top - h - 8 >= hb + 6) top = r.top - h - 8;
        tip.style.top = Math.max(inHd ? r.bottom + 8 : hb + 6, Math.min(top, window.innerHeight - h - 10)) + "px"; };
      place(); tip.querySelectorAll("img").forEach(im => im.addEventListener("load", place, {once:true}));   // pictures (map previews) change the height
      requestAnimationFrame(() => tip.classList.add("on"));
    }
  }
  // phones: press and hold something with an explanation to see it (same pop-up as hovering with a mouse)
  let lp = null, lpXY = null, lpShown = false;
  document.addEventListener("touchstart", ev => {
    lastTouch = Date.now();
    if (tip && tip.contains(ev.target)) return;
    const el = ev.target.closest && ev.target.closest("[data-tip],[title]"); clearTimeout(lp);
    if (lpShown){ hide(); lpShown = false; }
    if (!el) return;
    const t = ev.touches[0]; lpXY = [t.clientX, t.clientY];
    lp = setTimeout(() => {
      const html = el.dataset.tip || (el.getAttribute("title") ? esc(el.getAttribute("title")) : ""); if (!html) return;
      cur = el; showNow(el, html); lpShown = true;
      try { navigator.vibrate && navigator.vibrate(12); } catch(e){}
    }, 600);
  }, {passive:true});
  document.addEventListener("touchmove", ev => { if (!lpXY) return; const t = ev.touches[0]; if (Math.abs(t.clientX - lpXY[0]) > 10 || Math.abs(t.clientY - lpXY[1]) > 10) clearTimeout(lp); }, {passive:true});
  document.addEventListener("touchend", ev => { clearTimeout(lp); if (lpShown){ ev.preventDefault(); } }, {passive:false});   // a long press opens the pop-up, it doesn't also tap the button
  document.addEventListener("contextmenu", ev => { if (lpShown || (ev.target.closest && ev.target.closest("[data-tip]") && matchMedia("(hover:none)").matches)) ev.preventDefault(); });
  document.addEventListener("scroll", () => { hide(); lpShown = false; }, true);
})();

/* "Select a different monster": a pop-up with the monster list; clicking one picks it and closes the pop-up */
function renderMobPick(){
  const q = ($("mpSearch").value || "").trim().toLowerCase();
  const L = EVAL.filter(e => (S.showSpecial || !isSpecialMob(e)) && (!q || e.name.toLowerCase().includes(q))).sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  $("mpList").innerHTML = L.length ? L.map(e => { const ko = e.dmg && Number.isFinite(e.dmg.ko) ? e.dmg.ko : '∞';
    return `<button type="button" class="mprow ${e.id === (TPICK && TPICK.dmg ? (S.dmgT || {}).mob : S.selectedId) ? 'on' : ''}" data-mppick="${esc(e.id)}"><span class="mppic">${mobPic(e)}</span><span class="mpname">${esc(e.name)}</span><span class="mplv">Lv ${e.level}</span><span class="mphit ${e.raw >= 1 ? 'ok' : e.hit > 0.5 ? 'near' : 'bad'}">${Math.round(e.hit * 100)}% hit</span><span class="mpko">${ko} hit${ko === 1 ? '' : 's'}</span></button>`; }).join("") : `<div class="empty">No monster matches “${esc(q)}”.</div>`;
}
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-pickmob]")){ $("mpSearch").value = ""; renderMobPick(); $("mobPick").classList.add("open"); setTimeout(() => { $("mpSearch").focus(); const on = $("mpList").querySelector(".on"); if (on) on.scrollIntoView({block:"center"}); }, 30); return; }
  const r = ev.target.closest("[data-mppick]"); if (!r) return;
  S.selectedId = r.dataset.mppick; $("mobPick").classList.remove("open"); renderAll();
  try { toast(`🎯 Upgrades now for ${BYID.get(S.selectedId).name}`); } catch(e){}
});
document.addEventListener("input", ev => { if (ev.target.id === "mpSearch") renderMobPick(); });
document.addEventListener("keydown", ev => { if (ev.target.id === "mpSearch" && ev.key === "Enter"){ const f = $("mpList").querySelector("[data-mppick]"); if (f) f.click(); } });

/* small pop-up above the goal bar when a goal can't help against the selected monster */
function goalBlocked(k, R){
  const row = $("goalRow"); if (!row) return;
  const nm = esc(R.mob.name), lbl = esc(goalLabel(k, (GOALS.find(g => g[0] === k) || [k, k])[1])), h = R.base.hitP || 0, cant = k !== "accuracy";
  const txt = cant
    ? `<b>Improving ${lbl} has no meaning</b> while you can't hit ${nm} (${(h*100).toFixed(h > 0 ? 1 : 0)}% hit). You first need about <b>+${Math.max(1, Math.round((R.mob.accMin || 0) - (R.base.acc || 0)))} ACC</b>, so Accuracy stays selected.`
    : `<b>More Accuracy adds nothing:</b> you already hit ${nm} 100%, so Damage stays selected.`;
  let pop = $("goalPop"); if (pop) pop.remove();
  row.insertAdjacentHTML("beforeend", `<div class="goalpop" id="goalPop" role="dialog"><button class="gpx" data-gpclose="1" aria-label="Close">✕</button><div>${txt}</div><button type="button" class="btn primary small" data-gppick="1">🎯 Select a different monster</button></div>`);
  requestAnimationFrame(() => { const p = $("goalPop"); if (p) p.classList.add("on"); });
}
document.addEventListener("click", ev => {
  const pop = $("goalPop"); if (!pop) return;
  if (ev.target.closest("[data-gppick]")){ pop.remove(); const b = document.querySelector("[data-pickmob]"); if (b) b.click(); return; }
  if (ev.target.closest("[data-gpclose]") || (!ev.target.closest("#goalPop") && !ev.target.closest("[data-ugoal]"))) pop.remove();
});