/* several things that arrive after the first paint (item pictures, prices) ask for a re-render: do them together, once */
var RS_T = 0; function renderSoon(){ if (RS_T) return; RS_T = setTimeout(() => { RS_T = 0; if (TTA) return renderSoon(); if (window.__phone1 && dataBusy() && performance.now() < 15000) return renderSoon(); try { renderAll(); } catch(e){} }, 150); }
/* phones wait for all of it and draw once: is something still on its way? */
const dataBusy = () => EXPR.st === "loading" || DROPS.st === "loading" || PRICES.st === "loading" || PRICES.st === "idle";
/* ================= GEAR PAGE & UPGRADE ADVISOR ================= */
const ITEMS_RAW = /*__ITEMS__*/[];
const SCROLLS_RAW = /*__SCROLLS__*/[];
const SUBTYPES = ["Hat","Top","Overall","Bottom","Gloves","Shoes","Cape","Shield","Earring","One-Handed Sword","One-Handed Axe","One-Handed Blunt Weapon","Two-Handed Sword","Two-Handed Axe","Two-Handed Blunt Weapon","Spear","Polearm","Wand","Staff","Bow","Crossbow","Dagger","Claw"];
const SCROLL_TARGET = ["Hat","Topwear","Overall","Bottomwear","Gloves","Shoes","Cape","Shield","Earring","1H Sword","1H Axe","1H Blunt Weapon","2H Sword","2H Axe","2H Blunt Weapon","Spear","Polearm","Wand","Staff","Bow","Crossbow","Dagger","Claw"];
const SLOTS = [["weapon","Weapon","⚔"],["hat","Hat","🎩"],["overall","Overall","👘"],["top","Top","👕"],["bottom","Bottom","👖"],["gloves","Gloves","🧤"],["shoes","Shoes","👢"],["cape","Cape","🧣"],["shield","Shield","🛡"],["earrings","Earrings","💎"]];
const SUB_TO_SLOT = sub => sub >= 9 ? "weapon" : ["hat","top","overall","bottom","gloves","shoes","cape","shield","earrings"][sub];
const SLOT_SUBS = {weapon:[9,10,11,12,13,14,15,16,17,18,19,20,21,22], hat:[0], top:[1], overall:[2], bottom:[3], gloves:[4], shoes:[5], cape:[6], shield:[7], earrings:[8]};
const TYPE_TO_SUB = {"Hat":0,"Cap":0,"Top":1,"Topwear":1,"Overall":2,"Outfit":2,"Bottom":3,"Bottomwear":3,"Gloves":4,"Shoes":5,"Cape":6,"Shield":7,"Earrings":8,"Earring":8,
  "One-Handed Sword":9,"One-Handed Axe":10,"One-Handed Blunt Weapon":11,"One-Handed Mace":11,"Two-Handed Sword":12,"Two-Handed Axe":13,"Two-Handed Blunt Weapon":14,"Two-Handed Mace":14,
  "Spear":15,"Polearm":16,"Wand":17,"Staff":18,"Bow":19,"Crossbow":20,"Dagger":21,"Claw":22};
/* other tooltip stats (defense etc.): shown, not used for damage */
const EXSTATS = [["wdef","W.DEF"],["mdef","M.DEF"],["avoid","Avoid"],["hp","HP"],["mp","MP"],["speed","Speed"],["jump","Jump"]];
const exStats = v => { const o = {}; EXSTATS.forEach(([k]) => { if (typeof v[k] === "number" && v[k]) o[k] = v[k]; }); return o; };
const GSTATS = [["str","STR"],["dex","DEX"],["int","INT"],["luk","LUK"],["watk","W.ATK"],["matk","M.ATK"],["acc","ACC"],["critRate","Crit %"],["critDamage","Crit dmg"]];
const CODE = {s:"str", d:"dex", i:"int", l:"luk", w:"watk", m:"matk", a:"acc", c:"critRate", x:"critDamage", v:"avoid", p:"speed", j:"jump", h:"hp", n:"mp", e:"wdef", f:"mdef"};
const parseCode = s => { const o = {}; (s.match(/[a-z]-?\d+/g) || []).forEach(t => { const k = CODE[t[0]]; if (k) o[k] = +t.slice(1); }); return o; };
/* nothing confirms that these are in the game now: no drop, quest, shop, crafting recipe or sale (26 Dec 2026; the snowboards come 6 Jan 2027). A scan still knows them, the site never shows or advises them */
const UNSEEN = new Set("Black Huntress Armor|Black Huntress Pants|Dark Hunter’s Armor|Green Huntress Armor|Green Fairy Top|Green Fairy Skirt|Green Wizard Robe|Green Hwarang Shirt|Purple Qi Pao Skirt|Red Steal Pants|White Martial Arts Pants|Black Martial Arts Pants|Red Martial Arts Pants|Indigo Miniskirt|Red / Gold Stealer Pants|Henesys Earrings|Kerning City Earrings|Asianic Bow|Sky Snowboard|Aqua Snowboard|Silver Snowboard".split("|"));
const ITEMS = ITEMS_RAW.map(([name, sub, lv, job, slots, spd, code, req]) => ({name, sub, lv, job, slots, spd, off:UNSEEN.has(name), st:parseCode(code), req:(req || "0,0,0,0").split(",").map(Number)}));
const REQ_KEYS = ["str","dex","int","luk"], REQ_LBL = ["STR","DEX","INT","LUK"];
const SCROLLS_ALL = SCROLLS_RAW.map(([target, stat, grade, rate, destroy, code]) => ({target, stat, grade, rate, destroy:!!destroy, st:parseCode(code)})), SCROLLS = SCROLLS_ALL.filter((s, i) => SCROLLS_RAW[i][6]);
const JOB_BIT = {warrior:1, magician:2, bowman:4, thief:8, beginner:0};
const defaultWeapon = () => jobOf().weapons[0];
/* weapon action multiplier W, primary / secondary stats (MeowDB MSCW formula) */
const WEAPON_MODEL = sub => {
  if (sub === 19 || sub === 20) return {W:sub === 20 ? 2.7 : 2.5, P:"dex", Q:["str"]};
  if (sub === 22) return {W:2.5, P:"luk", Q:["str","dex"]};
  if (sub === 21) return {W:2.0, P:"luk", Q:["str","dex"]};
  const W = {9:2.0, 10:2.6, 11:2.6, 12:2.5, 13:3.0, 14:3.0, 15:3.5, 16:3.5, 17:1.8, 18:1.8}[sub] || 1.8;
  return {W, P:"str", Q:["dex"]};
};
const genderOK = it => { const x = itemGender(it); return !x || x === (S.gender || detectGender() || "m"); };
const jobFits = (it, cls) => it.job === 0 || !!(it.job & (JOB_BIT[cls] || 0));
const usable = (it, cls) => !it.off && jobFits(it, cls) && genderOK(it);
/* can this class wear a saved or scanned item? One without a known name goes by its type (a claw is never a mage's) */
function gearFits(g, cls){ const it = g.name && ITEMS.find(i => i.name === g.name); return !cls || g.sub === undefined && !it || (it ? jobFits(it, cls) : ITEMS.some(i => i.sub === g.sub && jobFits(i, cls))); }
const weaponOK = sub => jobOf().weapons.includes(sub);
const statLine = st => GSTATS.filter(([k]) => st[k]).map(([k,l]) => `${l} ${st[k] > 0 ? '+' : ''}${st[k]}`).join(" · ") || "no attack stats";

if (!S.gear) S.gear = {};
// the most any (scrolled) item gives of a stat — more than this was misread from a tooltip
const GEAR_MAX = {critDamage:40, critRate:30, acc:80, str:60, dex:60, int:60, luk:60, watk:250, matk:300};
if (!S.gearAt && Object.keys(S.gear).length){ S.gearAt = Date.now(); S.gearLv = S.level; }
Object.values(S.gear).forEach(g => { if (g && g.st) for (const k in g.st) if (g.st[k] > (GEAR_MAX[k] || 999)) delete g.st[k]; });   // clean misreads saved earlier
/* screenshots are kept in their own storage key so they survive a refresh */
const IMG_KEY = "msacc-gear-img-v1";
let IMGS = {};
try { IMGS = JSON.parse(localStorage.getItem(IMG_KEY) || "{}") || {}; } catch(e){ IMGS = {}; }
/* the pictures belong to the character they were scanned on: another character in use (switched, or loaded from your account) = they go */
function saveImgs(){
  for (const k in IMGS) if (!IMGS[k].own) IMGS[k].own = charKey(S.charName);
  try { localStorage.setItem(IMG_KEY, JSON.stringify(IMGS)); return true; }
  catch(e){ // storage full: first drop the big screenshots (oldest first) but keep the small item icons
    const keys = Object.keys(IMGS).sort((a,b) => (IMGS[a].t||0) - (IMGS[b].t||0));
    for (const k of keys){ if (k === "stat" || !IMGS[k].src) continue; delete IMGS[k].src; try { localStorage.setItem(IMG_KEY, JSON.stringify(IMGS)); return false; } catch(e2){} }
    while (keys.length){ delete IMGS[keys.shift()]; try { localStorage.setItem(IMG_KEY, JSON.stringify(IMGS)); return false; } catch(e2){} }
    return false;
  }
}
function iconCrop(canvas, box){
  if (!box) return null;
  const c = document.createElement("canvas"); c.width = 64; c.height = 64;
  const x = c.getContext("2d"); x.imageSmoothingEnabled = box.w > 64;
  x.drawImage(canvas, box.x + 1, box.y + 1, box.w - 2, box.h - 2, 0, 0, 64, 64);
  return c.toDataURL("image/png");
}
/* older saved screenshots: cut the icon out once */
function fillMissingIcons(){
  Object.entries(IMGS).forEach(([slot, im]) => {
    if (slot === "stat" || im.icon !== undefined || !im.src) return;
    im.icon = null;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
      const x = c.getContext("2d", {willReadFrequently:true}); x.drawImage(img, 0, 0);
      try { const r = TipOCR.read(x.getImageData(0, 0, c.width, c.height)); im.icon = iconCrop(c, r.icon); } catch(e){}
      saveImgs(); if (location.hash === "#gear") renderGear();
    };
    img.src = im.src;
  });
}
function snapshot(canvas){
  const max = 420, k = Math.min(1, max / Math.max(canvas.width, canvas.height));
  const c = document.createElement("canvas"); c.width = Math.round(canvas.width*k); c.height = Math.round(canvas.height*k);
  c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height);
  let url = c.toDataURL("image/webp", 0.9);
  if (!url.startsWith("data:image/webp")) url = c.toDataURL("image/png");
  return url;
}
if (!S.gearFilter) S.gearFilter = "all";

/* ---------- damage model for "what if" changes ---------- */
function gearModel(){
  const c = S.char, sk = RR.sk;
  const wsub = S.gear.weapon ? S.gear.weapon.sub : defaultWeapon();
  const wm = WEAPON_MODEL(wsub);
  const P = c[wm.P] || 0, Q = wm.Q.reduce((s,k) => s + (c[k] || 0), 0);
  const watk = c.atkMax / (1 + (P*wm.W + Q)/100);
  let m = ((c.atkMin / Math.max(1, watk) - 0.8)*100 - Q) / Math.max(1, P*wm.W);
  m = Math.max(0.07, Math.min(0.77, m));
  // a Bandit plan you picked by hand (not the one your stats already follow): its AP moves count in every damage number
  let bd = {};
  try { const cb = currentBuild(); if (cb && cb.gk === "bandit" && S.builds && S.builds.bandit && S.builds.bandit !== detectBuild()) bd = buildShift(cb.k); } catch(e){}
  return {wsub, wm, P, Q, watk, m, sk, bd};
}
const withBd = (d, model) => { const bd = (model && model.bd) || {}; if (!Object.keys(bd).length) return d; const o = Object.assign({}, d); for (const k in bd) o[k] = (o[k] || 0) + bd[k]; return o; };
function rangeWith(d, model){
  d = withBd(d, model);
  const c = S.char, at = RR.at, sk = RR.sk;
  if (sk.type === "magic"){
    const INT = c.int + (d.int || 0);
    const MT = c.magic + (Math.floor(INT/2) - Math.floor(c.int/2)) + (d.matk || 0) + (S.dmgBuffs.meditation ? 25 : 0);
    const mm = (at.ms/10 + 0.1) * 0.7, amp = ampMul();
    return {min: at.S*MT*(1 + INT*mm/125)*amp, max: at.S*MT*(1 + INT/125)*amp};
  }
  const {wm} = model;
  const P = model.P + (d[wm.P] || 0), Q = model.Q + wm.Q.reduce((s,k) => s + (d[k] || 0), 0), WATK = model.watk + (d.watk || 0);
  if (sk.type === "l7") return {min: at.S*WATK*(0.8 + (P*0.5*3 + Q)/100), max: at.S*WATK*(1 + (P*3 + Q)/100)};
  return {min: at.S*WATK*(0.8 + (P*model.m*wm.W + Q)/100), max: at.S*WATK*(1 + (P*wm.W + Q)/100)};
}
function accFromStats(d){
  const c = CLASSES[S.char.cls]; if (!c) return 0;
  const prim = S.char.cls === "magician" ? (d.int || 0) : (d.dex || 0);
  return (1.2*prim + 0.6*(d.luk || 0)) / c.div;
}
function valueWith(d, model, mob){
  const r = rangeWith(d, model);
  const acc = totalAcc() + (d.acc || 0) + accFromStats(withBd(d, model));
  const hit = hitChance(S.level, acc, mob.level, mob.avoid, S.mode) * (1 - Math.max(0, Math.min(100, S.darkness))/100);
  const save = S.char;
  S.char = Object.assign({}, save, {critRate: save.critRate + (d.critRate || 0), critDmg: save.critDmg + (d.critDamage || 0)});
  const out = damageVs(mob, Object.assign({}, RR, r), hit);
  S.char = save;
  out.acc = acc;
  return out;
}
const diff = (a, b) => { const o = {}; GSTATS.forEach(([k]) => { const v = (a[k] || 0) - (b[k] || 0); if (v) o[k] = v; }); return o; };

/* can the character wear this item? (stats checked without the item it would replace) */
let WEAR_PLUS = null;   // extra stats for a look ahead (New gear soon tile)
function wearCheck(it, cur){
  const c = typeof wearChar === "function" ? wearChar() : S.char, miss = [];
  it.req.forEach((r, i) => { if (!r) return; const k = REQ_KEYS[i]; const have = (c[k] || 0) + ((WEAR_PLUS && WEAR_PLUS[k]) || 0) - ((cur && cur.st[k]) || 0); if (have < r) miss.push({k, lbl:REQ_LBL[i], need:r, have, short:r - have}); });
  const lvShort = Math.max(0, it.lv - S.level);
  return {ok: !miss.length && !lvShort, lvShort, miss, statShort: miss.reduce((s,m) => s + m.short, 0)};
}
function reqLine(it, w){
  const parts = [`<span class="${w.lvShort ? 'bad' : 'ok'}">Lv ${it.lv}</span>`];
  it.req.forEach((r, i) => { if (!r) return; const m = w.miss.find(x => x.k === REQ_KEYS[i]); parts.push(`<span class="${m ? 'bad' : 'ok'}">${REQ_LBL[i]} ${r}${m ? ` (you ${m.have})` : ''}</span>`); });
  return `Req: ${parts.join(" · ")}`;
}
function buildAdvice(){
  const mob = BYID.get(S.selectedId) || EVAL[0];
  const model = gearModel(), base = valueWith({}, model, mob);
  const cls = S.char.cls, out = [];
  const gain = (d, mdl) => { const v = valueWith(d, mdl || model, mob); return {pct: base.perCast > 0 ? v.perCast/base.perCast - 1 : 0, ko:v.ko, v}; };
  const curWeapon = S.gear.weapon;
  const curW = curWeapon ? (curWeapon.st.watk || 0) : model.watk;
  const curM = curWeapon ? (curWeapon.st.matk || 0) : Math.max(0, S.char.magic - Math.floor(S.char.int/2));
  const weaponGain = it => {
    const d = diff(it.st, curWeapon ? curWeapon.st : {});
    delete d.watk; delete d.matk;
    if (RR.sk.type === "magic"){ d.matk = (it.st.matk || 0) - curM; return gain(d); }
    const wm = WEAPON_MODEL(it.sub), c = S.char;
    const mdl = Object.assign({}, model, {wm, P:c[wm.P] || 0, Q:wm.Q.reduce((s,k) => s + (c[k] || 0), 0), watk: Math.max(1, model.watk - curW + (it.st.watk || 0))});
    return gain(d, mdl);
  };
  // 1) scrolls on owned gear with free slots
  for (const [slot] of SLOTS){
    const g = S.gear[slot]; if (!g || !(g.slots > 0)) continue;
    const target = SCROLL_TARGET[g.sub];
    for (const sc of SCROLLS.filter(s => s.target === target)){
      const r = gain(sc.st); if (r.pct <= 0.0001) continue;
      const exp = r.pct * sc.rate/100;
      out.push({kind:"scroll", slot, sc, risky:sc.destroy, title:`${sc.target} ${sc.stat} Scroll: ${sc.grade}`, sub:`on your ${g.name || SUBTYPES[g.sub]} · ${sc.rate}% success${sc.destroy?' · item can be destroyed on fail':''} · ${statLine(sc.st)}`,
        pct:exp, pctIfSuccess:r.pct, ko:r.ko, all: g.slots > 1 ? `All ${g.slots} slots: ≈ +${(exp*g.slots*100).toFixed(1)}%` : ""});
    }
  }
  // 2) better items you can use now (or within 5 levels)
  for (const [slot] of SLOTS){
    const cur = S.gear[slot];
    const subs = slot === "weapon" ? jobOf().weapons : SLOT_SUBS[slot];
    const curSt = cur ? cur.st : {};
    const cands = ITEMS.filter(it => subs.includes(it.sub) && usable(it, cls) && it.lv <= S.level + 10 && (slot !== "weapon" || weaponOK(it.sub)));
    let bestNow = null, bestSoon = null;
    for (const it of cands){
      let d = diff(it.st, curSt);
      if (slot === "overall" && !cur) d = diff(it.st, sumSt(S.gear.top ? S.gear.top.st : {}, S.gear.bottom ? S.gear.bottom.st : {}));
      if ((slot === "top" || slot === "bottom") && S.gear.overall) continue;
      const r = slot === "weapon" ? weaponGain(it) : gain(d); if (r.pct <= 0.001) continue;
      const note = cur ? ` · vs your ${cur.name || 'current ' + SUBTYPES[cur.sub].toLowerCase()}` : slot === "weapon" ? ' · estimate (add your weapon for an exact number)' : ' · you haven’t added this slot';
      const otherType = slot === "weapon" && RR.sk.type !== "magic" && it.sub !== (curWeapon ? curWeapon.sub : defaultWeapon());
      const w = wearCheck(it, cur);
      // too far away: more than 10 levels, or more than 25 stat points short
      if (w.lvShort > 10 || w.statShort > 25) continue;
      const rec = {kind:"item", slot, it, otherType, w, title:it.name, sub:`${SUBTYPES[it.sub]} · ${statLine(it.st)} · ${it.slots} slots${note}`, req:reqLine(it, w), pct:r.pct, ko:r.ko, soon: !w.ok,
        soonTxt: w.ok ? "" : [w.lvShort ? `at Lv ${it.lv}` : "", ...w.miss.map(m => `+${m.short} ${m.lbl}`)].filter(Boolean).join(", ")};
      if (w.ok){ if (!bestNow || rec.pct > bestNow.pct) bestNow = rec; }
      else if (!bestSoon || rec.pct > bestSoon.pct) bestSoon = rec;
    }
    if (bestNow) out.push(bestNow);
    if (bestSoon && (!bestNow || bestSoon.pct > bestNow.pct * 1.15)) out.push(bestSoon);
  }
  out.sort((a,b) => b.pct - a.pct);
  // stat values
  const unit = [["int","+1 INT"],["luk","+1 LUK"],["str","+1 STR"],["dex","+1 DEX"],["matk","+1 M.ATK"],["watk","+1 W.ATK"],["acc","+1 ACC"],["critRate","+1% crit rate"],["critDamage","+1% crit dmg"]]
    .map(([k,l]) => ({k, l, pct: ["int","str","dex","luk"].includes(k) ? gain({[k]:2}).pct/2 : gain({[k]:1}).pct})).filter(x => x.pct > 0.00005).sort((a,b) => b.pct - a.pct);
  return {mob, base, out, unit, model};
}
const sumSt = (a, b) => { const o = Object.assign({}, a); Object.keys(b).forEach(k => o[k] = (o[k] || 0) + b[k]); return o; };

/* ---------- render ---------- */
function slotCard(slot, label, icon){
  const g = S.gear[slot], editing = S.gearEdit === slot;
  const hidden = (slot === "top" || slot === "bottom") && S.gear.overall && !g;
  if (hidden) return "";
  if (slot === "overall" && !g && (S.gear.top || S.gear.bottom)) return "";
  let body;
  if (editing) body = (IMGS[slot] && IMGS[slot].src ? `<div class="editshot"><img src="${IMGS[slot].src}" alt="" data-gimg="${slot}" title="The scanned tooltip — click to enlarge"></div>` : '') + gearEditForm(slot, g);
  else if (g) body = `<div class="gbody">${IMGS[slot] && IMGS[slot].src ? `<img class="gimg" src="${IMGS[slot].src}" data-gimg="${slot}" alt="" title="Click to enlarge">` : ''}<div style="min-width:0"><div class="gname">${itemIconId(g.name) ? iconImg(itemIconId(g.name), "", "iicon") + " " : ""}${esc(g.name || SUBTYPES[g.sub])}${Number.isFinite(g.plus) && g.plus > 0 ? ` <span class="gplus">(+${g.plus})</span>` : ""}</div>
      <div class="gstats">${GSTATS.filter(([k]) => g.st[k]).map(([k,l]) => `<span class="gchip ${k==='int'||k==='matk'?'mag':''}">${l} ${g.st[k]>0?'+':''}${g.st[k]}</span>`).join("")}${EXSTATS.filter(([k]) => g.ex && g.ex[k]).map(([k,l]) => `<span class="gchip def" title="Shown only — doesn't change damage">${l} ${g.ex[k]>0?'+':''}${g.ex[k]}</span>`).join("") || (GSTATS.some(([k]) => g.st[k]) ? '' : '<span class="note">no stats</span>')}</div>
      <div class="note">${g.slots > 0 ? `<b class="ok">${g.slots}</b> upgrade slot${g.slots>1?'s':''} left` : 'no slots left'}</div></div></div>`;
  else { const off = (S.gearOff || {})[slot], old = oldGear(slot);
    body = `<div class="gempty">${off ? `<b>${esc(off.name || SUBTYPES[off.sub])} is turned off</b>${esc(CLASS_LABEL[S.char.cls])}s can't wear it.<br>` : "No item yet · "}<a href="#" data-gedit="${slot}">✏️ type it in by hand</a>
      ${old.length ? `<div class="impalts" style="justify-content:center"><span>Select older gear:</span>${old.map(([k, g], i) => `<button type="button" class="altpick" data-gold="${slot}|${i}" title="${esc(statLine(g.st || {}))}">${itemIconId(g.name) ? iconImg(itemIconId(g.name), "", "iicon") : ""}${esc(g.name || SUBTYPES[g.sub])}${g.plus > 0 ? ` (+${g.plus})` : ""}</button>`).join("")}</div>` : ""}</div>`; }
  return `<div class="gcard ${g?'has':''}" data-gslot="${slot}">
    <div class="ghead"><span>${icon} ${label}</span>${g && !editing ? `<span class="gbtns"><button class="btn ghost small" data-gedit="${slot}" title="Edit">✎</button><button class="btn ghost small" data-gclear="${slot}" title="Remove">✕</button></span>` : ''}</div>
    ${body}</div>`;
}
function gearEditForm(slot, g){
  g = g || {sub: slot === "weapon" ? defaultWeapon() : SLOT_SUBS[slot][0], st:{}, slots:0, name:""};
  if (slot === "weapon" && !weaponOK(g.sub)) g = Object.assign({}, g, {sub: defaultWeapon()});
  const subs = SLOT_SUBS[slot];
  // every MSCW item for this slot: the ones for your class/gender first, the rest after
  // only items your job can equip: your class (and gender), and for the weapon slot only your job's weapon types
  // gender-locked clothes stay in the list (marked ♀/♂): you may want to look one up or plan for another character
  const fits = it => !it.off && (it.job === 0 || (it.job & (JOB_BIT[S.char.cls] || 0))) && (slot !== "weapon" || weaponOK(it.sub));
  const all = ITEMS.filter(it => subs.includes(it.sub) && fits(it)).sort((a,b) => a.lv - b.lv || a.name.localeCompare(b.name));
  const presets = all, others = [];
  const OPT = (it => { const w = wearCheck(it, S.gear[slot]), gx = itemGender(it); return `<option value="${ITEMS.indexOf(it)}">${w.ok ? '' : '✕ '}${gx ? (gx === "f" ? "♀ " : "♂ ") : ''}${esc(it.name)} (Lv ${it.lv}${it.req.some(Boolean) ? ' · ' + it.req.map((r,j) => r ? REQ_LBL[j] + ' ' + r : '').filter(Boolean).join(' ') : ''})</option>`; });
  return `<div class="gform">
    ${subs.length > 1 ? `<select id="gfSub">${subs.filter(s => slot !== "weapon" || weaponOK(s)).map(s => `<option value="${s}" ${s===g.sub?'selected':''}>${SUBTYPES[s]}</option>`).join("")}</select>` : ''}
    <select id="gfPreset"><option value="">Fill from item… (${all.length})</option><optgroup label="For your job">${presets.map(OPT).join("")}</optgroup>${others.length ? `<optgroup label="Other class / gender">${others.map(it => OPT(it).replace('">', '">' + (itemGender(it) && itemGender(it) !== (S.gender || detectGender() || "m") ? (itemGender(it) === "f" ? "♀ " : "♂ ") : ""))).join("")}</optgroup>` : ''}</select>
    <input class="txt" id="gfName" placeholder="Item name (optional)" value="${esc(g.name || '')}">
    <div class="gfgrid">${GSTATS.map(([k,l]) => `<label>${l}<input class="txt mono" data-gf="${k}" value="${g.st[k] || ''}" inputmode="numeric"></label>`).join("")}
      <label>Slots left<input class="txt mono" id="gfSlots" value="${g.slots || 0}" inputmode="numeric"></label></div>
    <div style="display:flex;gap:6px;justify-content:flex-end"><button class="btn small" data-gcancel="1">Cancel</button><button class="btn small primary" data-gsave="${slot}">Save</button></div>
  </div>`;
}
function charCard(){
  const c = S.char, j = jobOf();
  if (!S.charImported) return `<div class="charcard empty"><div><b>👤 Start with your CHARACTER STAT window</b><div class="note">Paste it here (Ctrl+V) once — job and stats are read automatically and saved for next time.</div></div>
    <button class="btn primary small" id="ccImport">📷 Add stat window</button></div>`;
  const d = new Date(S.charImported);
  const mainStats = c.cls === "magician" ? `INT ${c.int} · LUK ${c.luk} · Magic ${c.magic}` : c.cls === "bowman" ? `DEX ${c.dex} · STR ${c.str} · Attack ${c.atkMin}–${c.atkMax}` : c.cls === "thief" ? `LUK ${c.luk} · DEX ${c.dex} · STR ${c.str} · Attack ${c.atkMin}–${c.atkMax}` : `STR ${c.str} · DEX ${c.dex} · Attack ${c.atkMin}–${c.atkMax}`;
  return `<div class="charcard">${IMGS.stat ? `<img class="ccimg" src="${IMGS.stat.src}" data-gimg="stat" alt="" title="Click to enlarge">` : ''}<div style="flex:1;min-width:0"><div class="cctitle">👤 <select id="ccJob" class="txt" title="Job from your stat window — only jobs of your class">${jobOptions(c.job, statClass())}</select> <b>Lv ${S.level}${S.statWin && S.statWin.levelSrc === "derived" && S.level === S.statWin.level ? ' <span class="note" title="Calculated from your base stats">(≈ from stats)</span>' : ''}</b></div>
      <div class="note">${mainStats} · ACC ${S.baseAcc}${S.statWin && S.statWin.accSrc === 'derived' && S.baseAcc === S.statWin.acc ? ' (≈ from stats)' : ''} · Crit ${c.critRate}% / ${c.critDmg}% · from your stat window, ${d.toLocaleDateString()} ${d.toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"})}</div></div>
    <button class="btn small" id="ccImport" title="Paste or choose a new stat window screenshot">📷 Update</button></div>`;
}
const EQUIP_LAYOUT = [["hat",3,1,"HAT"],["earrings",4,2,"EAR ACC"],["cape",1,3,"CAPE"],["top",2,3,"TOP"],["weapon",4,3,"WEAPON"],["shield",5,3,"SHIELD"],["gloves",1,4,"GLOVES"],["bottom",2,4,"BOTTOM"],["shoes",2,5,"SHOES"]];
const SLOT_ICON = {weapon:"⚔", hat:"🎩", overall:"👘", top:"👕", bottom:"👖", gloves:"🧤", shoes:"👢", cape:"🧣", shield:"🛡", earrings:"💎"};
/* earlier items of this character for an empty slot, newest first (Niels, 25 Dec: "Select older gear") */
function oldGear(slot){
  const key = curKey(), seen = new Set(), L = [];
  for (const s of [...HIST.snaps].sort((a, b) => b.t - a.t)) if (skey(s) === key) for (const k of slot === "top" ? ["top", "overall"] : [slot]){ const g = s.gear && s.gear[k]; if (!g) continue;
    const it = ITEMS.find(i => i.name === g.name), sig = JSON.stringify([g.name, g.st, g.slots]); if (seen.has(sig) || !gearFits(g, S.char.cls) || it && it.lv > S.level) continue;
    seen.add(sig); L.push([k, Object.assign({}, g, it ? {sub:it.sub} : {})]); }
  return L.slice(0, 6);
}
/* gear another character left behind (older versions kept the previous character's gear when a new one was scanned):
   take out every item this character can't wear — wrong class or a higher level than the character. off: where it is kept, and
   where it comes back from when it does fit (the job was misread) */
function cleanGear(gear, cls, lv, off){
  let n = 0; if (!gear) return 0;
  for (const [k, g] of Object.entries(off || {})) if (!gear[k] && !(k === "overall" ? gear.top || gear.bottom : (k === "top" || k === "bottom") && gear.overall) && gearFits(g, cls) && !(lv && (ITEMS.find(i => i.name === g.name) || {}).lv > lv)){ gear[k] = g; delete off[k]; n++; }
  for (const [k, g] of Object.entries(gear)){
    if (!g || k === "stars") continue;
    const it = g.name && ITEMS.find(i => i.name === g.name), jobOk = gearFits(g, cls);
    if (!jobOk || (lv && it && it.lv > lv)){ delete gear[k]; if (off && !jobOk) off[k] = g; n++; }
  }
  return n;
}
function cleanMyGear(lv){   // the character in use. Its totals come from the stat window: an item that was never on it doesn't move them
  if (!S.gear || !(S.charImported || S.charTemplate)) return 0;
  const n = cleanGear(S.gear, S.char && S.char.cls, lv, S.gearOff = S.gearOff || {}); if (n) Object.keys(S.gearOff).forEach(k => delete IMGS[k]); if (n && S.statRef && S.statRef.gear) S.statRef.gear = gearSums();
  return n;
}
function cleanAllGear(){
  try {
    let n = 0;
    const cls = j => (JOBS[j] || {}).cls;
    n += cleanMyGear(S.level);
    if (typeof HIST !== "undefined") for (const sn of HIST.snaps) if (sn.gear){ const off = sn.gearOff || {}; n += cleanGear(sn.gear, cls(sn.job), sn.lv, off); if (Object.keys(off).length) sn.gearOff = off; else delete sn.gearOff; }
    const me = charKey(S.charName), many = new Set(HIST.snaps.map(s => charKey(s.name))).size > 1, bad = Object.keys(IMGS).filter(k => IMGS[k].own ? IMGS[k].own !== me : many);   // no owner: from before 25 Dec, could be another character's
    if (bad.length){ bad.forEach(k => delete IMGS[k]); n++; } saveImgs();
    if (n){ save(); if (typeof histSave === "function") histSave(); renderAll(); }
  } catch(e){ console.warn("cleanAllGear", e); }
}
setTimeout(cleanAllGear, 0);
/* another character: the pictures and what the live scan remembers of the last one's equipment go (an alt got the other's item names and pictures) */
function forgetGearScan(){ Object.keys(IMGS).forEach(k => delete IMGS[k]); saveImgs(); LIVE.inv = LIVE.invFe = LIVE.invCrop = LIVE.invSig = LIVE.invCells = LIVE.hist = LIVE.lock = LIVE.picked = null; LIVE.last = ""; LIVE.tipDone = []; }
/* a random set of starter (noob) gear, only to show what the equipment window looks like before anything is scanned */
function noobGear(){
  const pick = subs => { const l = ITEMS.filter(it => subs.includes(it.sub) && it.lv <= 10 && !it.job && !it.off && itemIconId(it.name)); return l.length ? l[Math.floor(Math.random() * l.length)] : null; };
  const g = {}, put = (k, it) => { if (it) g[k] = {sub:it.sub, st:{}, slots:0, name:it.name}; };
  put("hat", pick(SLOT_SUBS.hat)); put("top", pick([1])); put("bottom", pick([3])); put("shoes", pick(SLOT_SUBS.shoes));
  if (Math.random() < 0.5) put("gloves", pick(SLOT_SUBS.gloves));
  const ws = ITEMS.filter(it => it.lv <= 10 && !it.job && !it.off && itemIconId(it.name) && Object.values(JOBS).some(j => (j.weapons || []).includes(it.sub)));
  if (ws.length){ const w = ws[Math.floor(Math.random() * ws.length)]; g.weapon = {sub:w.sub, st:{}, slots:0, name:w.name}; }
  return g;
}
const EQ_POPPED = {};   // slot → the picture that already popped in
function equipWindow(demo, extra){
  const sel = demo ? null : S.gearSel, GR = demo || (extra ? Object.assign({}, extra, S.gear) : S.gear);
  const cells = EQUIP_LAYOUT.map(([slot, col, row, label]) => {
    let key = slot, g = GR[slot], blocked = false;
    if (slot === "top" && !g && GR.overall){ key = "overall"; g = GR.overall; }
    if (slot === "bottom" && GR.overall && !g) blocked = true;
    const im = demo ? null : IMGS[key];
    const inner = g ? (g.pic ? `<img src="${g.pic}" alt="">` : im && im.icon ? `<img src="${im.icon}" alt="">` : itemIconId(g.name) ? iconImg(itemIconId(g.name), SLOT_ICON[key], "eqico") : `<span class="eqemo">${SLOT_ICON[key]}</span>`) : blocked ? "" : `<span class="eqlbl">${label}</span>`;
    const turned = !g && !blocked && !demo && (S.gearOff || {})[key];
    const tip = turned ? `${turned.name || SUBTYPES[turned.sub]} is turned off: not for a ${CLASS_LABEL[S.char.cls]}. Click to select older gear` : g && g.pic ? `${g.name || label} — seen in your equipment window, hover it in game for its stats` : demo ? (g ? `Example: ${g.name}` : label) : g ? `${SUBTYPES[g.sub]}: ${statLine(g.st)}${g.slots ? ' · ' + g.slots + ' slots left' : ''}` : blocked ? "Covered by your overall" : `Empty — paste a ${label.toLowerCase()} tooltip or click to fill in`;
    // the pop-in only the first time this picture shows in this slot (Niels: every redraw played it again, as if all were added again)
    const seenNew = g && g.pic && !demo && EQ_POPPED[key] !== g.pic.length + "|" + (g.name || ""); if (seenNew) EQ_POPPED[key] = g.pic.length + "|" + (g.name || "");
    return `<div class="eqcell ${g ? 'has' : ''} ${g && g.pic ? (seenNew || demo ? 'seenc' : 'seenc seenq') : ''} ${blocked ? 'blocked' : ''} ${sel === key ? 'sel' : ''}" style="grid-column:${col};grid-row:${row}" data-gsel="${key}" data-gslot="${key}" title="${esc(tip)}">${inner}${g && g.slots ? `<span class="eqslots">${g.slots}</span>` : ''}${blocked ? '<span class="eqlbl">BOTTOM</span>' : ''}${turned ? '<span class="eqslots" style="color:#c2410c">!</span>' : ''}</div>`;
  }).join("");
  return `<div class="eqwin"><div class="eqtitle">EQUIPMENT INVENTORY</div>
    <div class="eqbody">
      <svg class="eqfig" viewBox="0 0 300 300" aria-hidden="true"><g fill="currentColor"><circle cx="150" cy="62" r="40"/><path d="M112 108 h76 l22 70 -24 6 -10-36 v92 h-24 v-60 h-4 v60 h-24 v-92 l-10 36 -24-6z"/></g></svg>
      <div class="eqgrid">${cells}${!demo && typeof starCell === "function" ? starCell() : ""}</div>
    </div></div>`;
}
function renderGear(){
  { const bc = buildCard(); $("charCard").innerHTML = bc; $("charCard").style.display = bc ? "" : "none"; $("buildHead").style.display = bc ? "" : "none"; }   // the character itself is shown on the Monsters page
  fillMissingIcons();
  nameOldItems();
  renderLive();
  try { renderSets(); } catch(e){ console.error(e); const m = `<div class="note" style="color:var(--bad);padding:10px">Something went wrong here: ${esc(String(e && e.message || e))}. Please send a screenshot of this message.</div>`; if ($("setList")) $("setList").innerHTML = m; if ($("scrollList")) $("scrollList").innerHTML = m; }
  if (!S.gearSel || (S.gearSel !== "stars" && !S.gear[S.gearSel] && S.gearEdit !== S.gearSel && !EQUIP_LAYOUT.some(e => e[0] === S.gearSel))){
    const first = SLOTS.find(([k]) => S.gear[k]); S.gearSel = first ? first[0] : "weapon";
  }
  const selLbl = SLOTS.find(s => s[0] === S.gearSel) || SLOTS[0];
  const starDetail = S.gearSel === "stars" && typeof curStar === "function" ? `<div class="gcard"><div class="gslothead"><span>${ammoKind() === 'stars' ? '⭐ STARS' : '🏹 ARROWS'}</span></div><div class="gbody">${IMGS[ammoKey()] && IMGS[ammoKey()].src ? `<img class="gimg" src="${IMGS[ammoKey()].src}" data-gimg="stars" alt="">` : ''}<div style="min-width:0"><div class="gname">${esc(curStar()[0])}</div><div class="note">W.ATK +${curStar()[1]}${S[ammoKey()] ? '' : ' (assumed)'}</div><div class="note">Click the stars in the inventory to choose, or paste a screenshot of their tooltip (Ctrl+V).</div></div></div></div>` : '';
  $("gearSlots").innerHTML = equipWindow() + `<div class="eqdetail">${starDetail || slotCard(selLbl[0], selLbl[1], selLbl[2]) || `<div class="note">Covered by your overall.</div>`}</div>`
    + (!starDetail && S.gear[S.gearSel] && S.gearEdit !== S.gearSel ? `<div class="gupd"><b>Upgraded or changed this item?</b><span class="note">Add a screenshot of its new tooltip below to update it.</span></div>` : "");   // stands right above #gpPaste
  if (!$("advList")) return;   // 'All upgrade ideas' panel removed
  const A = buildAdvice(), sk = RR.sk;
  const mobs = EVAL.filter(e => Math.abs(e.level - S.level) <= 20 || e.id === A.mob.id).sort((a,b) => a.level - b.level);
  $("advBasis").innerHTML = `${esc(jobOf().label)} · ${esc(sk.name)} Lv ${RR.at.lv} · training on
    <select id="advMob" class="txt" style="display:inline-block;width:auto;height:30px;font-size:12.5px;padding:0 6px">${mobs.map(e => `<option value="${e.id}" ${e.id===A.mob.id?'selected':''}>${esc(e.name)} (Lv ${e.level})</option>`).join("")}</select>
    <span class="note">${Number.isFinite(A.base.ko) ? A.base.ko + ' hit' + (A.base.ko>1?'s':'') + ' to kill now' : "can't kill"}</span>`;
  const u = A.unit; const top = u[0];
  $("advUnit").innerHTML = u.length ? u.slice(0,6).map(x => `<div class="uval ${x===top?'top':''}"><span>${x.l}</span><b>+${(x.pct*100).toFixed(2)}%</b></div>`).join("") : '<span class="note">Set your stats on the first page (📷 import) to see this.</span>';
  const f = S.gearFilter;
  const list = A.out.filter(r => f === "all" ? true : f === "safe" ? !r.risky : r.kind === f).slice(0, 14);
  const maxPct = Math.max(0.0001, ...list.map(r => r.pct));
  $("advFilters").innerHTML = [["all","All"],["scroll","📜 Scrolls"],["item","⚔ Items"],["safe","No-risk only"]].map(([k,l]) => `<span class="chip ${f===k?'on':''}" data-gfilter="${k}">${l}</span>`).join("");
  const anyGear = Object.keys(S.gear).length;
  $("advList").innerHTML = list.length ? list.map((r,i) => {
    const koTxt = Number.isFinite(r.ko) && Number.isFinite(A.base.ko) && r.ko < A.base.ko ? `<span class="kobadge">${A.base.ko} → ${r.ko} hits</span>` : "";
    return `<div class="adv ${r.risky?'risky':''}">
      <div class="advrank">${i+1}</div>
      <div class="advmain"><div class="advtitle">${r.kind==='scroll' ? scrollImg(r.sc) : iconImg(itemIconId(r.title), SLOT_ICON[r.slot] || '⚔')} ${esc(r.title)} ${r.risky?'<span class="tag t-boss">RISK</span>':''}${r.soon?`<span class="tag t-pq" title="You can't wear this yet">NEEDS ${esc(r.soonTxt)}</span>`:''}${r.kind==='item' && !r.soon?'<span class="tag t-ok">CAN WEAR</span>':''}${r.otherType?'<span class="tag t-cus" title="Different weapon type: needs the matching job branch and mastery skill">OTHER TYPE</span>':''} ${koTxt}</div>
        <div class="note">${esc(r.sub)}</div>
        ${r.req ? `<div class="note">${r.req}</div>` : ''}
        ${r.kind==='scroll' ? `<div class="note">If it succeeds: +${(r.pctIfSuccess*100).toFixed(1)}% · expected per scroll: +${(r.pct*100).toFixed(2)}%${r.all ? ' · ' + r.all : ''}</div>` : ''}
        <div class="advbar"><i style="width:${Math.max(3, r.pct/maxPct*100)}%"></i></div></div>
      <div class="advpct">+${(r.pct*100).toFixed(r.pct < 0.01 ? 2 : 1)}%<small>${r.kind==='scroll'?'expected':'damage'}</small></div>
    </div>`; }).join("")
    : `<div class="empty">${anyGear ? 'No damage upgrades found for this filter.' : 'Paste your gear tooltips on the left to get personal advice.<br><span class="note">Even without gear, the list shows the best items for your level.</span>'}</div>`;
}

/* ---------- events ---------- */
/* name the item from its read stats: same type, base stats ≤ read stats (scrolls only add), defenses must be close */
/* double check a name against MeowDB's numbers for that item: base stats, defense, total slots and what the used slots could have added */
function fitPenalty(it, g){
  let p = 0;
  const left = g.slots || 0; if (left > it.slots) p += 0.3;                 // more slots left than the item ever had
  const used = Math.max(0, it.slots - left), succ = Number.isFinite(g.plus) ? g.plus : used;
  if (Number.isFinite(g.plus) && g.plus > used) p += 0.3;                     // more successful scrolls than used slots
  const opts = SCROLLS.filter(x => x.target === SCROLL_TARGET[it.sub]);
  let need = 0;
  GSTATS.forEach(([k]) => { const b = it.st[k] || 0, r = g.st[k] || 0, ex = r - b;
    if (ex < -0.1) p += r ? 0.15 : 0.04;                                       // less than the item's base (0 = maybe a missed line)
    else if (ex > 0.1){ const mx = Math.max(0, ...opts.map(x => x.st[k] || 0)); need += mx ? Math.ceil(ex / mx - 1e-6) : 99; } });
  if (need > succ) p += 0.25;                                                 // the extra stats need more scrolls than were used
  const ex = g.ex || {}; ["wdef","mdef"].forEach(k => { const b = it.st[k] || 0; if (ex[k] && b && ex[k] < b - 0.5) p += 0.3; });   // defense never goes below the base
  if (typeof usable === "function" && S.char && !usable(it, S.char.cls)) p += 0.2;   // you can't wear it
  return p;
}
function guessName(g, v){
  const keys = [...GSTATS.map(([k]) => k), "wdef", "mdef"];
  const rd = k => (k === "wdef" || k === "mdef") ? (v[k] || 0) : (g.st[k] || 0);
  if (!keys.some(k => rd(k))) return "";
  let best = null, bs = Infinity, tie = false;
  ITEMS.filter(it => it.sub === g.sub && jobFits(it, S.char.cls)).forEach(it => {
    const hasDef = it.st.wdef || it.st.mdef, ks = hasDef ? keys : keys.filter(k => k !== "wdef" && k !== "mdef");   // no defense data for this item: compare the other stats only
    if (!ks.every(k => (it.st[k] || 0) <= rd(k) + 0.1)) return;
    if (fitPenalty(it, Object.assign({}, g, {ex: exStats(v)})) >= 0.25) return;   // MeowDB's numbers for it don't fit what you read
    let sc = hasDef ? 0 : 3; ks.forEach(k => { const d = rd(k) - (it.st[k] || 0); sc += (k === "wdef" || k === "mdef") ? d * 0.3 : d; });
    if (hasDef && ["wdef","mdef"].some(k => rd(k) && !(it.st[k]))) sc += 50;
    if (it.lv > S.level) sc += 30;
    if (sc < bs - 0.01){ bs = sc; best = it; tie = false; } else if (Math.abs(sc - bs) <= 0.01) tie = true;
  });
  return best && !tie && bs <= 25 ? best.name : "";
}
function tessNameInto(g, r){   // the name Tesseract read from the tooltip, when that item is of this type
  if (!r.tessName) return; const it = ITEMS.find(i => i.name === r.tessName);
  if (it && it.sub === g.sub){ g.name = it.name; g.nameSure = true; delete g.alts; if (r.values.slots === undefined) g.slots = it.slots; }
}
/* an item tooltip read from a photo → the item from the item list (MeowDB). The see-through tooltip shows a different
   background every time, so single words and numbers are often off. Every item gets a score from everything that was read:
   the name, the type, REQ LEV and REQ STR/DEX/INT/LUK, and whether the stats fit that item (base stats + scrolls).
   Stats that were read and fit are kept; missing or impossible ones get the item's standard value, and the item is
   marked "unsure" so you're asked to check it. */
/* the most defense an item can show when MeowDB has no defense numbers for it: grows with its level, more for overalls and
   shields, little for gloves and shoes; scrolls add up to 6 each (allow's upper end for a base of 0) */
const DEF_PER_LV = {0:1.5, 1:1.5, 2:2.5, 3:1.2, 4:0.8, 5:1.0, 6:1.2, 7:2.0, 8:1.2};
function defCap(it, k, allow){
  if (!(it.sub in DEF_PER_LV)) return 300;
  return Math.round(15 + (it.lv || 0) * DEF_PER_LV[it.sub]) + allow(k, 0, it)[1];
}
const NAME_NORM = () =>(NAME_NORM.v = NAME_NORM.v || ITEMS.map(it => normTxt(it.name)));
function photoItem(tv){
  if (!tv) return null;
  const lines = (tv.lines || []).slice(0, 14).map(l => normTxt(l.replace(/\(\s*\+\s*\d+\s*\)?/g, "").replace(/^[^A-Za-z]+/, ""))).filter(l => l.length >= 3);
  const req = tv.req || {}, v = tv.values || {}, sub = v.type !== undefined ? TYPE_TO_SUB[v.type] : undefined, plus = Number.isFinite(tv.plus) ? tv.plus : null;
  const keys = [...GSTATS.map(([k]) => k), ...EXSTATS.map(([k]) => k)];
  // no "(+N)" read after the name: the used upgrade slots say how many scrolls there can be at most
  const allow = (k, base, it) => { const pl = plus !== null ? plus : it ? Math.max(0, it.slots - (Number.isFinite(v.slots) && v.slots <= it.slots ? v.slots : 0)) : 0;
    const up = pl * (k === "watk" || k === "matk" ? 5 : k === "wdef" || k === "mdef" ? 6 : k === "hp" || k === "mp" ? 60 : 4) + Math.max(2, Math.round(base * 0.12));
    return [Math.max(0, base - Math.max(2, Math.round(base * 0.15))), base + up]; };   // base stats vary a little per drop; scrolls add on top
  const NN = NAME_NORM(); let best = null, second = null;
  ITEMS.forEach((it, i) => {
    const nn = NN[i]; let ns = 0;
    for (const l of lines){ const sc = l.includes(nn) && nn.length >= 5 ? 1 : (Math.abs(l.length - nn.length) <= 6 ? nameSimil(l, nn) : 0); if (sc > ns) ns = sc; }
    let s = ns >= 0.6 ? (ns - 0.6) * 25 : 0;
    if (sub !== undefined) s += it.sub === sub ? 4 : -5;
    if (req.lv !== undefined){ const d = Math.abs(it.lv - req.lv); s += d === 0 ? 4 : d <= 2 ? 1.5 : -Math.min(4, d / 4); }
    ["str","dex","int","luk"].forEach((k, j) => { if (req[k] === undefined) return; const b = it.req[j] || 0; s += req[k] === b ? (b ? 1.5 : 0.3) : -1; });
    keys.forEach(k => { if (v[k] === undefined) return; if ((k === "wdef" || k === "mdef") && !it.st.wdef && !it.st.mdef) return; const [lo, hi] = allow(k, it.st[k] || 0, it); s += v[k] >= lo && v[k] <= hi ? 0.7 : -0.7; });
    if (!best || s > best.s){ second = best; best = {it, s, ns}; } else if (!second || s > second.s) second = {it, s, ns};
  });
  if (!best) return null;
  const sure = (best.s >= 7 && (!second || best.s - second.s >= 1.5)) || best.ns >= 0.86;
  if (!sure && !(sub !== undefined && best.it.sub === sub && best.s >= 4)) return null;   // nothing fits well enough
  const it = best.it, st = {}, ex = {}, miss = [];
  keys.forEach(k => {
    const base = it.st[k] || 0, got = v[k], [lo, hi] = allow(k, base, it), into = GSTATS.some(([q]) => q === k) ? st : ex;
    const noDef = (k === "wdef" || k === "mdef") && !it.st.wdef && !it.st.mdef;   // MeowDB has no defense numbers for this item: take what was read
    // "Magic Attack +109 (83 +26)": the bracket adds up and its first number is this item's own base, so the total is right however high
    const brOk = tv.ok && tv.ok[k] && tv.base && tv.base[k] !== undefined && base > 0 && Math.abs(tv.base[k] - base) <= Math.max(2, Math.round(base * 0.15)) && got - tv.base[k] <= 120;
    if (got !== undefined && got > 0 && (brOk || (noDef ? got <= defCap(it, k, allow) : got >= lo && got <= hi))) into[k] = got;
    // "Magic Def.: +10" read as "+100" (a digit of the stat window behind the see-through tooltip ran into it): far more
    // defense than an item of this level and type can have, but without the last digit it fits → take that, unsure
    else if (noDef && got >= 10 && Math.floor(got / 10) >= 1 && Math.floor(got / 10) <= defCap(it, k, allow)){ into[k] = Math.floor(got / 10); miss.push(k); }
    else if (base > 0){ into[k] = base; miss.push(k); }
  });
  const slots = Number.isFinite(v.slots) && v.slots <= it.slots ? v.slots : Math.max(0, it.slots - (plus || 0));
  const g = {sub:it.sub, name:it.name, nameSure:sure, st, ex, slots};
  if (plus !== null) g.plus = plus;
  // a stat whose bracket didn't add up ("+25 (24 +7)"): one of the numbers was misread, so it isn't sure
  Object.keys(tv.bad || {}).forEach(k => { if ((st[k] !== undefined || ex[k] !== undefined) && !miss.includes(k)) miss.push(k); });
  if (miss.length){ g.unsure = true; g.unsureKeys = miss; }
  // armour always has defense, but MeowDB has no numbers for this one: say which one wasn't read (it can't be filled in)
  if (it.sub <= 8 && !it.st.wdef && !it.st.mdef){ const md = ["wdef", "mdef"].filter(k => !ex[k]); if (md.length) g.missDef = md; }
  if (!sure) g.alts = [it.name, ...(second && second.it.sub === it.sub ? [second.it.name] : [])];
  return {g, score:best.s, sure};
}
/* the live item camera reads the same item many times. itemReal: the stats a read really caught (st + ex, without the ones
   photoItem filled in from the item list); itemVote: every stat by majority over those reads, so a later read that only
   caught the name can't put the list's base value over a stat read right before (Mystic Shield MDef 43 → 42, 12 Dec);
   a stat no read caught keeps the filled-in value and stays unsure */
function itemReal(g){ const o = Object.assign({}, g.st, g.ex); (g.unsureKeys || []).forEach(k => delete o[k]); return o; }
function itemVote(reads, g){
  const st = Object.assign({}, g.st), ex = Object.assign({}, g.ex), miss = [];
  const keys = new Set([...reads.flatMap(o => Object.keys(o)), ...Object.keys(st), ...Object.keys(ex)]);
  for (const q of keys){
    const cnt = {}; let n = 0; reads.forEach((o, i) => { if (o[q] !== undefined){ n++; cnt[o[q]] = (cnt[o[q]] || 0) + 1 + i * 0.01; } });
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0], into = q in g.st || (!(q in g.ex) && GSTATS.some(([k]) => k === q)) ? st : ex;
    if (top && n * 2 >= reads.length){ into[q] = +top[0]; continue; }
    if (top && (g.unsureKeys || []).includes(q)){ into[q] = +top[0]; continue; }   // only filled in this time, but read before
    if ((g.unsureKeys || []).includes(q)){ miss.push(q); continue; }   // no read caught it: the filled-in value, unsure
    delete st[q]; delete ex[q];   // caught by too few of the reads: a stray number
  }
  const out = Object.assign({}, g, {st, ex}); delete out.unsure; delete out.unsureKeys;
  if (miss.length){ out.unsure = true; out.unsureKeys = miss; }
  return out;
}
function gearFromTip(res){
  const v = res.values; const sub = TYPE_TO_SUB[v.type];
  if (sub === undefined) return null;
  const st = {}; GSTATS.forEach(([k]) => { if (v[k] && !(v[k] > (GEAR_MAX[k] || 999))) st[k] = v[k]; });   // a number no item can have is a misread: left out
  const g = {sub, st, slots: v.slots || 0, name: "", ex: exStats(v)}; if (Number.isFinite(v.plus)) g.plus = v.plus;
  g.name = guessName(g, v);
  if (g.name && v.slots === undefined){ const it = ITEMS.find(i => i.name === g.name); if (it) g.slots = it.slots; }   // slots line not read: assume unscrolled
  return g;
}
function placeGear(g, forceSlot){
  const slot = forceSlot || SUB_TO_SLOT(g.sub);
  if ((S.charImported || S.charTemplate) && !gearFits(g, S.char.cls)){   // Niels, 25 Dec: refuse gear of another job, the job from the stat window decides
    toast(`✕ Not added: ${esc(g.name || SUBTYPES[g.sub])} is not for a ${esc(CLASS_LABEL[S.char.cls])}`); return null; }
  if (S.gearOff) (slot === "overall" ? ["overall", "top", "bottom"] : slot === "top" || slot === "bottom" ? [slot, "overall"] : [slot]).forEach(k => delete S.gearOff[k]);
  if (slot === "overall"){ delete S.gear.top; delete S.gear.bottom; }
  if (slot === "top" || slot === "bottom") delete S.gear.overall;
  // guess the item name from MeowDB: same subtype, base stats ≤ read stats, closest total
  const cands = ITEMS.filter(it => it.sub === g.sub && usable(it, S.char.cls) && GSTATS.every(([k]) => (it.st[k] || 0) <= (g.st[k] || 0) + 0.1));
  const score = it => GSTATS.reduce((s,[k]) => s + ((g.st[k] || 0) - (it.st[k] || 0)), 0) + Math.abs(it.lv - S.level)*0.01;
  S.gear[slot] = g; S.gearSel = slot; S.gearAt = Date.now(); S.gearLv = S.level;
  return slot;
}
/* read a tooltip at its own size and also enlarged ×1.5 / ×2 (small or blurry screenshots read better enlarged); keep the best result */
function tipBest(c){
  const MAXV = {critDamage:20, critRate:20, acc:60, avoid:60, speed:40, jump:30, slots:15, plus:15, hp:600, mp:600, watk:200, matk:220, str:40, dex:40, int:40, luk:40};
  const score = r => (r.values.type ? 5 : 0) + Object.keys(r.values).length + (r.values.slots !== undefined ? 1 : 0)
    - Object.entries(r.values).filter(([k, v]) => typeof v === "number" && (v > 999 || v > (MAXV[k] || 999))).length * 4   // numbers no item has: a misread
    - (r.lines || []).reduce((a, l) => a + Math.max(0, (l.conf || 0) - 0.1) * 10, 0);   // unclear label matches count against a read
  let best = {values:{}, lines:[]}, bs = -99;
  const ks = [1, 2, 1.5, 2.5, 3];
  for (let ii = 0; ii < ks.length; ii++){ const k = ks[ii], kx = Array.isArray(k) ? k[0] : k, ky = Array.isArray(k) ? k[1] : k;
    let cv = c;
    if (k !== 1){ if (c.width * kx > 2400) continue; cv = document.createElement("canvas"); cv.width = Math.round(c.width*kx); cv.height = Math.round(c.height*ky);
      const x2 = cv.getContext("2d", {willReadFrequently:true}); x2.imageSmoothingEnabled = true; x2.imageSmoothingQuality = "high"; x2.drawImage(c, 0, 0, cv.width, cv.height); }
    let r; try { r = TipOCR.read(cv.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, cv.width, cv.height)); } catch(e){ continue; }
    const s = score(r); if (s > bs){ bs = s; best = Object.assign(r, {canvas:cv}); }
    if (k === 1 && ii === 0){
      // a zoomed / stretched share: resize so the text is exactly 1× or 2× the game's own size (16 px per line) — the letter shapes match best there
      const b = r.bs || []; if (b.length >= 3){ const d = b.slice(1).map((o, i) => o.cy - b[i].cy).sort((a, c) => a - c), p = d[d.length >> 1];
        if (p > 8 && Math.abs(p - 16) > 0.8){
          // stretched game: the line spacing gives the height stretch; a 4:3 game on a wide screen is stretched
          // a third more sideways, so also try squeezing the width that much and let the best read win
          const z = [16 / p, 32 / p, 48 / p].filter(z => Math.abs(z - 1) > 0.05);
          ks.splice(1, 0, ...z, ...z.slice(0, 2).map(z => [z * 0.75, z])); } }
      else if (r.values.type && s >= 4) break;   // clean read at native size: done
      if (b.length >= 3 && Math.abs((b.length > 1 ? 0 : 0)) === 0 && r.values.type && s >= 4 && ks[1] === 2) break;
    }
  }
  return best;
}
function readTipFile(file, forceSlot){
  return new Promise(res => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
      c.getContext("2d", {willReadFrequently:true}).drawImage(img, 0, 0); URL.revokeObjectURL(url);
      readTipCanvas(c, forceSlot, res);
    };
    img.onerror = () => res({ok:false});
    img.src = url;
  });
}
/* the dark game background next to a tooltip can look like tooltip too: cut to the tooltip's own size.
   A MapleStory item tooltip is about 15 text lines wide and ends one line below its last bullet. */
function trimTip(c){
  try {
    const cut = (w, h) => { if (w >= c.width - 2 && h >= c.height - 2) return c; const o = document.createElement("canvas"); o.width = w; o.height = h; o.getContext("2d", {willReadFrequently:true}).drawImage(c, 0, 0, w, h, 0, 0, w, h); return o; };
    const fromBullets = (bs, k) => { bs = bs.map(b => ({cx: b.cx / k, cy: b.cy / k}));
      const d = bs.slice(1).map((b, i) => b.cy - bs[i].cy).sort((a, b) => a - b), pitch = d[d.length >> 1];
      if (!(pitch > 4)) return c;
      return cut(Math.min(c.width, Math.round(bs[0].cx + 14.6 * pitch)), Math.min(c.height, Math.round(bs[bs.length - 1].cy + 1.2 * pitch))); };
    // 1) normal size: the stat bullets give the tooltip's width (fast, one read)
    const r1 = TipOCR.read(c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, c.width, c.height));
    if ((r1.bs || []).length >= 3) return fromBullets(r1.bs, 1);
    // 2) small (shared-screen) tooltip: the orange job row (BEGINNER … THIEF) spans the tooltip's width — a cheap pixel pass
    const W = c.width, H = c.height, px = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data;
    let best = null;
    for (let y = Math.floor(H*0.25); y < H*0.8; y++){ let n = 0, x1 = -1; for (let x = 0; x < W; x++){ const o = (y*W + x)*4, r = px[o], g = px[o+1], b = px[o+2]; if (r > 70 && r - g > 25 && r - b > 15){ n++; x1 = x; } } if (n > 20 && (!best || n > best.n)) best = {n, x1}; }
    if (best){ const w = Math.min(W, Math.round(best.x1 * 1.07) + 2); return w >= W - 2 ? c : cut(w, H); }
    // 3) last try: read it twice as big (slower, rarely needed)
    const u = document.createElement("canvas"); u.width = W*2; u.height = H*2;
    const ux = u.getContext("2d", {willReadFrequently:true}); ux.imageSmoothingQuality = "high"; ux.drawImage(c, 0, 0, u.width, u.height);
    const r2 = TipOCR.read(ux.getImageData(0, 0, u.width, u.height));
    return (r2.bs || []).length >= 3 ? fromBullets(r2.bs, 2) : c;
  } catch(e){ return c; }
}
function readTipCanvas(c, forceSlot, res, live){
  // the better scanner (Tesseract) reads the words; the pixel reader still finds the item picture. Until it's loaded, the pixel reader does it all.
  if (TESS.state === "off") tessStart();
  if (TESS.state === "loading"){ TESS.ready.then(() => readTipCanvas(c, forceSlot, res, live)); return; }   // the precise scanner is the default: wait for it
  if (TESS.state !== "ready") return readTipCanvas0(c, forceSlot, res, live, null);
  let p = 0; try { const b = TipOCR.read(c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, c.width, c.height)).bs || []; if (b.length > 2){ const d = b.slice(1).map((o, i) => o.cy - b[i].cy).sort((a, z) => a - z); p = d[d.length >> 1]; } } catch(e){}
  tessTip(c, p).then(tv => readTipCanvas0(c, forceSlot, res, live, tv), () => readTipCanvas0(c, forceSlot, res, live, null));
}
function readTipCanvas0(c, forceSlot, res, live, tv){
      const x = c.getContext("2d", {willReadFrequently:true});
      let r = tipBest(c), cc = r.canvas || c;
      if (tv && tv.values.type && TYPE_TO_SUB[tv.values.type] !== undefined){   // Tesseract read it: its words win
        const keep = {}; if (r.values.slots !== undefined && tv.values.slots === undefined) keep.slots = r.values.slots;
        r.values = Object.assign(keep, tv.values); if (tv.plus !== undefined) r.values.plus = tv.plus;
        r.tessName = tv.name || ""; }
      if (live){   // screen share: only take clear equipment tooltips
        let g = r.values.type ? gearFromTip(r) : null;
        if (g) tessNameInto(g, r);
        // only clear equipment tooltips: besides the type there must be stats / defense / slots, and a weapon always has attack
        if (g){ const extra = Object.keys(r.values).filter(k => k !== "type").length;
          if (extra < 1 || (g.sub >= 9 && !(r.values.watk || r.values.matk))) g = null; }
        if (!g && typeof AMMO !== "undefined" && usesStars()){   // assassins: a throwing-star tooltip
          let w = r.values.watk; const ok = v => AMMO().some(s => s[1] === v);
          if (!ok(w)){ let nums = readStarAttack(c).filter(ok); if (!nums.length){ const c2 = document.createElement("canvas"); c2.width = c.width*2; c2.height = c.height*2; const x2 = c2.getContext("2d", {willReadFrequently:true}); x2.imageSmoothingQuality = "high"; x2.drawImage(c, 0, 0, c2.width, c2.height); nums = readStarAttack(c2).filter(ok); } w = nums.length ? nums[nums.length - 1] : 0; }
          const hit = w ? AMMO().filter(s => s[1] === w) : [];
          if (hit.length){ ammoIconOk(cc, r.icon).then(isAmmo => {   // potions etc. also show a "+N": the picture must look like stars / arrows
            if (!isAmmo){ res({ok:false}); return; }
            S[ammoKey()] = (hit.find(s => s[0] === S[ammoKey()]) || hit[0])[0]; IMGS[ammoKey()] = {src:snapshot(c), t:Date.now()}; saveImgs(); res({ok:true, stars:true}); }); return; }
        }
        if (!g){ res({ok:false}); return; }
        const slot = placeGear(g, null); if (!slot){ res({ok:false, job:true}); return; } IMGS[slot] = {src:snapshot(c), icon:iconCrop(cc, r.icon), t:Date.now()}; if (slot === "overall"){ delete IMGS.top; delete IMGS.bottom; } if (slot === "top" || slot === "bottom") delete IMGS.overall; saveImgs(); res({ok:true, slot, g, sure:!!tv && !g.unsure && tipSure(c, tv.values)}); return;
      }
      // stars slot selected: a throwing-star tooltip → match the stars by their W.ATK
      const starSel = (forceSlot || S.gearSel) === "stars";
      if (typeof AMMO !== "undefined" && (starSel || (!r.values.type && usesStars()))){
        let w = r.values.watk;
        if (!w){
          const ok = v => AMMO().some(s => s[1] === v);
          let nums = readStarAttack(c).filter(ok);
          if (!nums.length){ const c2 = document.createElement("canvas"); c2.width = c.width*2; c2.height = c.height*2; const x2 = c2.getContext("2d", {willReadFrequently:true}); x2.imageSmoothingQuality = "high"; x2.drawImage(c, 0, 0, c2.width, c2.height); nums = readStarAttack(c2).filter(ok); }
          if (nums.length) w = nums[nums.length - 1];
        }
        const hit = w ? AMMO().filter(s => s[1] === w) : [];
        if (hit.length){ (starSel ? Promise.resolve(true) : ammoIconOk(cc, r.icon)).then(isAmmo => {
            if (!isAmmo){ res({ok:false}); return; }
            S[ammoKey()] = (hit.find(s => s[0] === S[ammoKey()]) || hit[0])[0]; IMGS[ammoKey()] = {src:snapshot(c), t:Date.now()}; saveImgs(); S.gearSel = "stars"; res({ok:true, stars:true, amb:hit.length > 1}); }); return; }
        if (starSel){ res({ok:false, stars:true}); return; }
      }
      // a character stat window? apply it directly
      let sv = null;
      if (!r.lines.length && !live){ try { sv = StatOCR.read(x.getImageData(0, 0, c.width, c.height)); } catch(e){} }
      if (statShut(sv)){ res({ok:false, shut:true}); return; }
      if (sv && Object.keys(sv.values).length >= 5){ applyStat(sv); IMGS.stat = {src:snapshot(c), t:Date.now()}; saveImgs(); res({ok:true, stat:true}); return; }
      const g = gearFromTip(r); if (g) tessNameInto(g, r);
      if (g){ const slot = placeGear(g, forceSlot && SLOT_SUBS[forceSlot].includes(g.sub) ? forceSlot : null); if (!slot){ res({ok:false, job:true}); return; } IMGS[slot] = {src:snapshot(c), icon:iconCrop(cc, r.icon), t:Date.now()}; if (slot === "overall"){ delete IMGS.top; delete IMGS.bottom; } if (slot === "top" || slot === "bottom") delete IMGS.overall; saveImgs(); res({ok:true, slot, g}); }
      else if (r.lines.length && forceSlot){ IMGS[forceSlot] = {src:snapshot(c), icon:iconCrop(cc, r.icon), t:Date.now()}; saveImgs(); S.gear[forceSlot] = {sub:forceSlot === "weapon" ? defaultWeapon() : SLOT_SUBS[forceSlot][0], st:Object.fromEntries(GSTATS.filter(([k]) => r.values[k]).map(([k]) => [k, r.values[k]])), slots:r.values.slots || 0, name:"", ex:exStats(r.values)}; S.gear[forceSlot].name = guessName(S.gear[forceSlot], r.values); res({ok:true, slot:forceSlot}); }
      else {
        // maybe it's the character stat window
        let sv = null; try { sv = StatOCR.read(x.getImageData(0, 0, c.width, c.height)); } catch(e){}
        res({ok:false, stat: sv && sv.values && sv.values.level ? true : false});
      }
}

/* ---------- live screen share: find the item tooltip on the shared Maple window ---------- */
const LIVE = {stream:null, video:null, timer:null, last:"", busy:false, n:0, msg:"", mode:"gear", statOk:0};
const isTipBg = (r, g, b) => { const mx = Math.max(r, g, b), l = 0.3*r + 0.59*g + 0.11*b; return mx <= 150 && l < 95 && b >= r - 4 && b >= g - 12 && b >= 28; };   // dark, bluish/neutral (the tooltip is semi-transparent navy)
/* the tooltip by its own marks: the white line under the job row (224 px at normal size) with a column of orange dots under it.
   The see-through box itself can melt together with a dark map behind it (25 Dec: Brown Guiltian in a dark forest was never found).
   Starts at the item's name, so an owner's name above it ("BunnyLumi's") is left out. */
function tipByLine(c){
  const W = c.width, H = c.height, px = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data;
  const white = o => px[o] > 165 && px[o+1] > 165 && px[o+2] > 165, orange = o => px[o] > 125 && px[o] - px[o+1] > 22 && px[o] - px[o+2] > 12;
  let best = null;
  for (let y = 60; y < H - 30; y++) for (let x = 40; x < W; x += 40){   // the line is over 150 px long: every 40th pixel is enough to hit it
    if (!white((y*W + x)*4)) continue;
    const end = d => { let e = x; for (let i = x + d; i >= 0 && i < W && Math.abs(i - e) <= 3; i += d) if (white((y*W + i)*4)) e = i; return e; };   // a compressed share can break the line for a pixel or two
    const a = end(-1), z = end(1);
    const L = z - a + 1, sc = L / 224; x = Math.max(x, z);
    if (L < 150 || L > 900) continue;
    const dark = yy => { let n = 0; if (yy < 0 || yy >= H) return 0; for (let i = a; i <= z; i++) if (isTipBg(px[(yy*W + i)*4], px[(yy*W + i)*4+1], px[(yy*W + i)*4+2])) n++; return n / L; };
    if (dark(y - Math.ceil(3*sc)) < 0.6 || dark(y + Math.ceil(4*sc)) < 0.6) continue;
    const dots = []; let s = -1;
    for (let yy = y + Math.round(6*sc); yy < Math.min(H, y + 330*sc); yy++){
      let on = false; for (let i = a + Math.round(sc); i <= a + 10*sc && !on; i++) on = orange((yy*W + i)*4);
      if (on && s < 0) s = yy; if (!on && s >= 0){ if (yy - s <= 7*sc) dots.push((s + yy - 1) / 2); s = -1; } }
    if (dots.length < 2 || dots[0] - y > 26*sc) continue;
    const p = dots.slice(1).map((d, i) => d - dots[i]).find(d => d >= 10*sc && d <= 22*sc); if (!p) continue;
    let n = 1, last = dots[0]; for (const d of dots.slice(1)){ const k = Math.round((d - last) / p); if (k >= 1 && k <= 3 && Math.abs(d - last - k*p) <= p * 0.2){ last = d; n++; } }   // one or two dots may be lost
    if (n < 2) continue;
    if (!best || n > best.n){ const x0 = Math.max(0, Math.round(a - 7*sc)), y0 = Math.max(0, Math.round(y - 128*p/16));
      best = {x:x0, y:y0, w:Math.min(W, Math.round(a + 230*sc)) - x0, h:Math.min(H, Math.round(last + 1.2*p)) - y0, n}; }
  }
  return best;
}
function findTooltip(c){
  const bl = tipByLine(c); if (bl) return bl;
  const W = c.width, H = c.height, s = 4, gw = Math.floor(W / s), gh = Math.floor(H / s);
  const px = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data;
  const m = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++){ const o = ((y*s+2) * W + (x*s+2)) * 4; if (isTipBg(px[o], px[o+1], px[o+2])) m[y*gw+x] = 1; }
  // close small gaps (text, icons) so the tooltip is one block
  const d = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++){ let k = 0; for (let dy = -1; dy <= 1 && !k; dy++) for (let dx = -1; dx <= 1; dx++){ const yy = y+dy, xx = x+dx; if (yy >= 0 && yy < gh && xx >= 0 && xx < gw && m[yy*gw+xx]){ k = 1; break; } } d[y*gw+x] = k; }
  const seen = new Uint8Array(gw * gh); let best = null;
  for (let i = 0; i < gw*gh; i++){
    if (!d[i] || seen[i]) continue;
    const st = [i]; seen[i] = 1; let ax = gw, ay = gh, bx = 0, by = 0, n = 0, raw = 0, rx0 = gw, ry0 = gh, rx1 = 0, ry1 = 0;
    while (st.length){ const p = st.pop(), x = p % gw, y = (p / gw) | 0; n++; raw += m[p]; if (x<ax) ax=x; if (x>bx) bx=x; if (y<ay) ay=y; if (y>by) by=y;
      if (m[p]){ if (x<rx0) rx0=x; if (x>rx1) rx1=x; if (y<ry0) ry0=y; if (y>ry1) ry1=y; }
      for (const q of [p-1, p+1, p-gw, p+gw]) if (q >= 0 && q < gw*gh && d[q] && !seen[q] && !(q === p-1 && x === 0) && !(q === p+1 && x === gw-1)){ seen[q] = 1; st.push(q); } }
    const bw = (bx-ax+1) * s, bh = (by-ay+1) * s;
    if (bw < 150 || bh < 120 || bw > 900 || bh > 1100) continue;
    if (n < (bx-ax+1)*(by-ay+1) * 0.5 || raw < n * 0.3) continue;   // must be a filled navy box
    if (!best || n > best.n) best = {x:rx0*s, y:ry0*s, w:(rx1-rx0+1)*s, h:(ry1-ry0+1)*s, n};   // box of the navy cells themselves (not the gap-filled area)
  }
  if (!best) return null;
  // trim edges at full resolution: drop rows / columns that are mostly not tooltip background
  const frac = (x0, y0, x1, y1) => { let k = 0, t = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++){ const o = (y*W + x)*4; t++; if (isTipBg(px[o], px[o+1], px[o+2])) k++; } return t ? k / t : 0; };
  let {x, y, w, h} = best, x1 = Math.min(W-1, x + w - 1), y1 = Math.min(H-1, y + h - 1);
  while (x1 - x > 100 && frac(x, y, x, y1) < 0.45) x++;
  while (x1 - x > 100 && frac(x1, y, x1, y1) < 0.45) x1--;
  while (y1 - y > 80 && frac(x, y, x1, y) < 0.45) y++;
  while (y1 - y > 80 && frac(x, y1, x1, y1) < 0.45) y1--;
  return {x, y, w: x1 - x + 1, h: y1 - y + 1, n: best.n};
}
window.__mfGear = {S: () => S, crFind: n => crFind(n), photoItem: tv => photoItem(tv), imp: () => IMPW, live: () => LIVE, renderImp: () => renderImp(), nextGear: () => impNextGear(), noobWin: () => equipWindow(noobGear()), findTooltip: c => findTooltip(c), tipPrint: c => tipPrint(c), tipSame: (a, b) => tipSame(a, b), trimTip: c => trimTip(c), tipBest: c => tipBest(c), eqLearn: () => equipLearn(), eqLearned: () => equipLearned(), encFeat: f => encodeFeat(f), decFeat: s => decodeFeat(s)};
/* ---------- EQUIPMENT INVENTORY window: find it on the shared screen and name every worn item from its picture.
   Stats are NOT taken from here — only from the tooltip when you hover an item. ---------- */
// cell (row, column) of each slot in the 5-wide grid; 33 px per cell at the game's own size
const INV_CELLS = {hat:[1,2], earrings:[2,3], cape:[3,0], top:[3,1], weapon:[3,3], shield:[3,4], gloves:[4,0], bottom:[4,1], shoes:[5,1]};
const INV_BG = [178, 197, 213];   // the grey-blue of a filled slot
function findEquipWin(f){
  const W = f.width, H = f.height, px = f.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data;
  const red = o => px[o] > 150 && px[o+1] < 75 && px[o+2] < 75;
  const pink = o => px[o] > 185 && px[o+1] > 60 && px[o+1] < 155 && px[o+2] > 85 && px[o+2] < 175;
  for (let y = 20; y < H - 150; y += 1){
    let x = 0;
    while (x < W){
      if (!red((y*W + x)*4)){ x += 2; continue; }
      let a = x; while (a > 0 && red((y*W + a - 1)*4)) a--;
      let z = x; while (z < W - 1 && red((y*W + z + 1)*4)) z++;
      const L = z - a + 1; x = z + 2;
      if (L < 100 || L > 560) continue;   // the red line under the tabs: 168 px at normal size
      const sc = L / 168;
      if (!red(((y + Math.max(1, Math.floor(1.5*sc)))*W + a + (L >> 1))*4)) continue;   // it's ~3 px thick
      // the pink "Equip" tab sits right above its left end
      let n = 0; const ty0 = Math.round(y - 17*sc), ty1 = Math.round(y - 3*sc), tx0 = Math.round(a + 4*sc), tx1 = Math.round(a + 32*sc);
      if (ty0 < 0) continue;
      for (let yy = ty0; yy <= ty1; yy++) for (let xx = tx0; xx <= tx1; xx++) if (pink((yy*W + xx)*4)) n++;
      if (n < 40*sc*sc) continue;
      return {x0:a, y0:y, sc, px, W, H};
    }
  }
  return null;
}
// picture features of one slot (only the item: the slot's own grey-blue and its label are left out)
function invCellFeat(win, r, c){
  const {x0, y0, sc, px, W} = win, cx = Math.round(x0 + (3 + 33*c)*sc), cy = Math.round(y0 + (-6 + 33*r)*sc), cs = Math.round(31*sc);   // inside the grid lines
  const d = (o) => Math.abs(px[o]-INV_BG[0]) + Math.abs(px[o+1]-INV_BG[1]) + Math.abs(px[o+2]-INV_BG[2]);
  let bgN = 0; for (let y = cy; y < cy + cs; y++) for (let x = cx; x < cx + cs; x++) if (d((y*W + x)*4) < 24) bgN++;
  if (bgN < cs*cs*0.08) return null;   // empty (white) or blocked (red) slot
  // left out: the slot's grey-blue, its label ("HAT"), the grid lines and the shadow under the item — all blue-grey tints
  const greyBlue = o => { const r = px[o], g = px[o+1], b = px[o+2]; return b >= g - 4 && g >= r - 4 && b - r >= 12 && b - r <= 80 && Math.max(r, g, b) - Math.min(r, g, b) <= 80; };
  const on = o => d(o) > 70 && !greyBlue(o);
  let ax = 1e9, ay = 1e9, bx = -1, by = -1;
  for (let y = cy; y < cy + cs; y++) for (let x = cx; x < cx + cs; x++) if (on((y*W + x)*4)){ if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; }
  if (bx < 0 || bx - ax < 6*sc || by - ay < 6*sc) return null;
  const N = 16, fe = [];
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++){
    const x1 = ax + (bx-ax+1)*gx/N, x2 = ax + (bx-ax+1)*(gx+1)/N, y1 = ay + (by-ay+1)*gy/N, y2 = ay + (by-ay+1)*(gy+1)/N;
    let rr = 0, gg = 0, bb = 0, n = 0, t = 0;
    for (let y = Math.floor(y1); y < Math.ceil(y2); y++) for (let x = Math.floor(x1); x < Math.ceil(x2); x++){ const o = (y*W + x)*4; t++; if (on(o)){ rr += px[o]; gg += px[o+1]; bb += px[o+2]; n++; } }
    fe.push(n / Math.max(1, t) > 0.4 ? [rr/n, gg/n, bb/n] : null);
  }
  // small picture of the slot for the list
  const pc = document.createElement("canvas"); pc.width = pc.height = 32; const pctx = pc.getContext("2d"), id = pctx.createImageData(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++){ const o = ((cy + Math.floor(y*cs/32))*W + cx + Math.floor(x*cs/32))*4, q = (y*32 + x)*4; id.data[q] = px[o]; id.data[q+1] = px[o+1]; id.data[q+2] = px[o+2]; id.data[q+3] = 255; }
  pctx.putImageData(id, 0, 0);
  return {f:fe, ar:(bx-ax+1)/(by-ay+1), pic:pc.toDataURL(), sig:fe.map(v => v ? (v[0] >> 5) + "" + (v[1] >> 5) + (v[2] >> 5) : "-").join("")};
}
/* ---------- the EQUIP window learns (Niels 14 Dec), like the stat window: every scan you finish with Apply teaches it.
   A slot whose item you hovered (its tooltip named it, or you picked/fixed the name) is a known pair: this picture = this
   item. That pair is kept on this device straight away (next scan knows it), and on the test site it goes to the debug
   repo too, where src/train/equip/learn.js gathers everyone's pairs into equip_icons.json (shipped only when it reads
   better than before). Matching uses the learned pictures first, then the MeowDB / maplestory.io icons. ---------- */
const EQL_KEY = "mf_eqlearn_v1";
function encodeFeat(fe){
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"; let o = Math.round(fe.ar * 100) + ":", run = 0;
  const flush = () => { while (run > 0){ const n = Math.min(run, 63); o += "." + A[n]; run -= n; } };
  for (const v of fe.f){ if (!v){ run++; continue; } flush(); const q = x => Math.max(0, Math.min(15, Math.round(x / 17))), w = (q(v[0]) << 8) | (q(v[1]) << 4) | q(v[2]); o += A[w >> 6] + A[w & 63]; }
  return o;   // trailing empty cells are left out (decodeFeat fills them)
}
let EQ_LEARNED = null;
function equipLearned(){
  if (EQ_LEARNED) return EQ_LEARNED;
  EQ_LEARNED = fetch("equip_icons.json").then(r => r.ok ? r.json() : {}).catch(() => ({})).then(t => {
    const L = {}; const add = (n, f) => { try { (L[n] = L[n] || []).push(decodeFeat(f)); } catch(e){} };
    for (const [n, fs] of Object.entries((t && t.items) || {})) fs.forEach(f => add(n, f));
    try { for (const [n, fs] of Object.entries(JSON.parse(localStorage.getItem(EQL_KEY) || "{}"))) fs.forEach(f => add(n, f)); } catch(e){}
    return L; });
  return EQ_LEARNED;
}
// the EQUIP window cut out of the shared screen (for the debug repo: the training material)
function equipCrop(f, win){ const sc = win.sc, x = Math.max(0, Math.round(win.x0 - 12 * sc)), y = Math.max(0, Math.round(win.y0 - 40 * sc)),
  w = Math.min(f.width - x, Math.round(196 * sc)), h = Math.min(f.height - y, Math.round(240 * sc)); const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(f, x, y, w, h, 0, 0, w, h); return c; }
function equipLearn(){
  const fe = LIVE.invFe; if (!fe || !IMPW.slots) return;
  const pairs = [];
  for (const [slot, cell] of Object.entries(fe)){
    const g = (slot === "top" && S.gear && S.gear.overall && !S.gear.top) ? S.gear.overall : S.gear && S.gear[slot], hov = IMPW.slots[slot] || (slot === "top" && IMPW.slots.overall);
    if (!g || !g.name || !hov || !ITEMS.some(i => i.name === g.name)) continue;
    pairs.push({slot, name:g.name, f:encodeFeat(cell), sig:cell.sig});
  }
  if (!pairs.length) return;
  try { const L = JSON.parse(localStorage.getItem(EQL_KEY) || "{}"); let n = 0;
    for (const p of pairs){ const k = p.name.toLowerCase(), a = L[k] = (L[k] || []).filter(x => x !== p.f); a.unshift(p.f); L[k] = a.slice(0, 3); }
    for (const k of Object.keys(L)) n += L[k].length; if (n > 400) for (const k of Object.keys(L).slice(0, Object.keys(L).length >> 2)) delete L[k];
    localStorage.setItem(EQL_KEY, JSON.stringify(L)); } catch(e){}
  EQ_LEARNED = null;
}
document.addEventListener("click", ev => { if (ev.target.closest("#impFinish")) try { equipLearn(); } catch(e){} }, true);   // before the import is cleared
async function scanEquipWin(f){
  const win = findEquipWin(f); if (!win){ LIVE.invWin = false; return; }
  LIVE.invWin = true;
  const cells = {};
  for (const [slot, [r, c]] of Object.entries(INV_CELLS)){ const fe = invCellFeat(win, r, c); if (fe) cells[slot] = fe; }
  const sig = Object.entries(cells).map(([k, v]) => k + v.sig).join("|");
  if (sig === LIVE.invSig) return;   // same items as last time
  // a slot shows another item now (you put on something new): forget what we locked / picked / counted for that slot
  const prevCells = LIVE.invCells || {};
  for (const [slot, fe] of Object.entries(cells)) if (prevCells[slot] && prevCells[slot] !== fe.sig) forgetSlot(slot);
  LIVE.invCells = Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, v.sig]));
  LIVE.invFe = cells; try { LIVE.invCrop = equipCrop(f, win); } catch(e){}
  LIVE.invSig = sig;
  await mscwIcons();
  const out = {};
  for (const [slot, fe] of Object.entries(cells)){
    const want = slot === "top" ? ["top", "overall"] : [slot];
    const EL = await equipLearned();
    let cands = ITEMS.filter(it => want.includes(SUB_TO_SLOT(it.sub)) && (!S.level || it.lv <= S.level + 10) && ((MSCW_K && MSCW_K[it.name.toLowerCase()]) || EL[it.name.toLowerCase()]));
    if (S.char && S.char.cls && typeof usable === "function"){ const u = cands.filter(it => usable(it, S.char.cls)); if (u.length) cands = u; }   // items your job can wear
    const rk = [];
    for (const it of cands){ const ft = MSCW_K && MSCW_K[it.name.toLowerCase()] ? await loadIconFeat(itemIconId(it.name)) : null; let d = ft ? featDist(fe, ft) : 9;
      // what this item looked like in real EQUIP windows (learned from confirmed scans) counts first: it's the game's own drawing
      for (const lf of EL[it.name.toLowerCase()] || []) d = Math.min(d, featDist(fe, lf) * 0.8);
      if (d < 9) rk.push([d, it]); }
    rk.sort((a, b) => a[0] - b[0]); if (!rk.length) continue;
    const [d0, it0] = rk[0], d1 = rk[1] ? rk[1][0] : 9;
    if (d0 > 0.85) continue;   // nothing looks like it
    const sure = d0 < 0.6 || d1 - d0 > 0.05;
    out[SUB_TO_SLOT(it0.sub)] = {name:it0.name, sub:it0.sub, d:d0, sure, alts: sure ? null : rk.slice(0, 3).filter(([d]) => d - d0 < 0.05).map(([, it]) => it.name), pic:fe.pic};
  }
  LIVE.inv = out;
  // the equipment window is the truth: in the gear step, gear in a slot that's empty in the game goes
  if (IMPW.live && IMPW.step === "gear" && Object.keys(cells).length){
    const filled = new Set(Object.keys(cells)); if (filled.has("top")) filled.add("overall");
    // …but never one you hovered in this scan (Niels: items were read and then thrown away again — a tooltip over the
    // window hides the cells next to it, so they looked empty)
    for (const k of Object.keys(S.gear || {})) if (k !== "stars" && !filled.has(k) && !(k === "overall" && filled.has("top")) && !(IMPW.slots && IMPW.slots[k])){ delete S.gear[k]; }
    // and an item that's clearly another one than what the window shows
    for (const [k, v] of Object.entries(out)) if (v.sure && S.gear[k] && S.gear[k].name && S.gear[k].name !== v.name && !(IMPW.slots && IMPW.slots[k])) delete S.gear[k];
    if (IMPW.gearStash) for (const k of Object.keys(IMPW.gearStash)) if (k !== "stars" && !filled.has(k)) delete IMPW.gearStash[k];
  }
  if (IMPW.live && IMPW.step === "gear") renderLive(); else renderLive();
}
// the precise scanner (Tesseract + our MSCW model, ~4 MB the first time) only loads once someone starts scanning, not for every visitor:
// opening the scan window, pasting a screenshot or using a paste box starts it in the background
{ const go = () => { try { if (TESS.state === "off") tessStart(); } catch(e){} };
  // phones: the mobile scanner (≈11 MB) only starts once a phone scan is chosen, not when the scan window opens
  const phoneFlow = "[data-gearcam],[data-statcam],[data-mphelp],[data-mphoto]";
  document.addEventListener("click", ev => { if (ocrMobile() ? ev.target.closest(phoneFlow) : ev.target.closest("#btnNewScan,#btnImport,#gpPaste,.qview,.impcard,[data-scan],#impModal")) go(); }, true);
  document.addEventListener("paste", go, true); document.addEventListener("dragover", go, {capture: true, once: true}); }
   // item names, pictures and MeowDB links   // load the precise scanner in the background, right away
/* the name the equipment window gave this slot, if the hovered tooltip agrees (same type, stats fit the item) */
function invNameFor(slot, g){
  const iv = LIVE.inv && LIVE.inv[slot]; if (!iv || !iv.sure || !g || iv.sub !== g.sub) return null;   // only a clear match
  const it = ITEMS.find(x => x.name === iv.name); if (!it) return null;
  try { if (fitPenalty(it, g) > 0.45) return null; } catch(e){}
  return iv;
}
/* how different two stat sets are: number of stats that differ by more than 1 (a misread is usually one digit of one stat) */
function stDiff(a, b){ a = a || {}; b = b || {}; let n = 0; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (Math.abs((+a[k] || 0) - (+b[k] || 0)) > 1) n++; return n; }
/* the tooltip's own pixels (grey), to see whether the same tooltip shows again */
function tipPrint(c){ const w = c.width, h = c.height, d = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = (d[i*4] * 3 + d[i*4+1] * 6 + d[i*4+2]) / 10; return {w, h, g}; }
// same tooltip = same size and (allowing a 2 px shift of the box) no text pixel differs; another item or other scrolls changes letters
function tipSame(a, b){
  if (Math.abs(a.w - b.w) > 3 || Math.abs(a.h - b.h) > 3) return false;
  const w = Math.min(a.w, b.w) - 3, h = Math.min(a.h, b.h) - 3, LIM = 0;   // not one text pixel: a 3 and an 8 are only a few apart
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++){ let n = 0;
    for (let y = 3; y < h && n <= LIM; y++){ const ra = y * a.w, rb = (y + dy) * b.w + dx;
      for (let x = 3; x < w; x++){ const p = a.g[ra + x], q = b.g[rb + x]; if ((p > 140 || q > 140) && Math.abs(p - q) > 70) n++; } }
    if (n <= LIM) return true; }
  return false;
}
/* is this read certain? The pixel reader works in another way than Tesseract (v): at one of these sizes it must give the same number for every line, and never a stat Tesseract didn't see */
function tipSure(c, v){
  if (v.type === undefined || v.slots === undefined) return false;
  const left = new Set(Object.keys(v));
  for (const k of [1, 1.25, 1.5, 2]){ const u = document.createElement("canvas"); u.width = Math.round(c.width * k); u.height = Math.round(c.height * k);
    const x = u.getContext("2d", {willReadFrequently:true}); x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, u.width, u.height);
    let w; try { w = TipOCR.read(x.getImageData(0, 0, u.width, u.height)).values; } catch(e){ continue; }
    if (Object.keys(w).some(q => q !== "plus" && !(q in v))) return false;
    for (const q in w) if (w[q] === v[q]) left.delete(q);
    if (!left.size) return true; }
  return false;
}
/* the same item with exactly the same stats */
function sameItem(a, b){ const eq = (x = {}, y = {}) => [...new Set([...Object.keys(x), ...Object.keys(y)])].every(k => (+x[k] || 0) === (+y[k] || 0));
  return a.sub === b.sub && (a.slots || 0) === (b.slots || 0) && eq(a.st, b.st) && eq(a.ex, b.ex) && !(a.name && b.name && a.name !== b.name); }
/* how often this item was read since the screen is shared */
function tipCount(slot, g){ const c = (LIVE.cnt = LIVE.cnt || {})[slot]; LIVE.cnt[slot] = {g, n:c && sameItem(c.g, g) ? c.n + 1 : 1}; }
function sayAlready(slot){ const g = S.gear[slot], t = `Item already scanned: ${g.name || SLOTS.find(x => x[0] === slot)[1]} · ${[statLine(g.st), statLineEx(g)].filter(Boolean).join(" · ") || "no stats"}`; pipSay("ok", `${pipIcon(slot)}<span>${esc(t)}</span>${pipCount(slot)}`); return "✓ " + t; }
const tipForget = () => { LIVE.tipDone = (LIVE.tipDone || []).filter(x => x.sure); };
const statLineEx = g => EXSTATS.filter(([k]) => g.ex && g.ex[k]).map(([k, l]) => `${l} +${g.ex[k]}`).join(" · ");
function forgetSlot(slot){ for (const m of ["hist", "lock", "picked"]) if (LIVE[m]) delete LIVE[m][slot]; }
function liveTick(){
  if (!LIVE.video || LIVE.busy || LIVE.video.readyState < 2) return;
  const v = LIVE.video, W = v.videoWidth, H = v.videoHeight; if (!W || !H) return;
  LIVE.busy = true;
  try {
    const f = document.createElement("canvas"); f.width = W; f.height = H; f.getContext("2d", {willReadFrequently:true}).drawImage(v, 0, 0);
    if (LIVE.mode === "friends"){ LIVE.busy = false; friendTick(f); return; }   // the friend list (friends.js)
    if (LIVE.mode === "cinfo"){   // looking for the CHARACTER INFO window
      const ci = findCharInfo(f);
      if (!ci){ LIVE.busy = false; return; }
      LIVE.mode = "idle"; const pic = charInfoPic(ci);
      const done = info => { IMPW.cinfo = Object.assign({pic}, info || {}); IMPW.step = "cinfocheck"; LIVE.busy = false; renderLive(); };
      (TESS.state === "ready" ? readCharInfo(f, ci) : (TESS.ready || Promise.resolve()).then(() => readCharInfo(f, ci))).then(done, () => done({}));
      return;
    }
    if (LIVE.mode === "stat"){   // looking for the CHARACTER STAT window: accept a read once two frames agree
      let got = null; try { got = statRead(f, W, H); } catch(e){}
      const v = got ? got.res.values || {} : {};
      if (got && LIVE.shut !== statShut(got.res) && Object.keys(v).length >= 8){ LIVE.shut = !LIVE.shut; renderLive(); }   // DETAIL not clicked: ask for it and keep looking
      if (Object.keys(v).length >= 8 && v.level !== undefined && !LIVE.shut){
        const dj = detectJob(got.res.job, v), sig = JSON.stringify([dj.job, ...IMP_FIELDS.map(([k]) => v[k])]);
        const L = LIVE.sreads = (LIVE.sreads || []).concat([sig]).slice(-8);
        if (L.filter(x => x === sig).length >= 2 || L.length >= 6){
          LIVE.statOk = statShow(got.res, got.c, got.sc, dj); LIVE.mode = "idle"; LIVE.sreads = []; IMPW.step = "check"; renderLive();
          statDoubleCheck(got, dj);
          // test site: the 🐞 button for the PC scan too (the stat window it read + the whole shared screen, smaller)
          try { const pics = [{pic:got.c, values:v, job:got.res.job}]; if (W > 0) pics.push({pic:shrinkCanvas(f, 0, 0, W, H, 1600), values:{}});
            window.__scanDebug = {source:"screen", session:scanSession(true), pixelReader:v, video:[W, H], capSize:LIVE.capSize, soft:!!got.res.soft, photos:pics}; scanDebugBtn(); } catch(e){}
        }
      }
      LIVE.busy = false; return;
    }
    if (LIVE.mode !== "gear"){ LIVE.busy = false; return; }
    let b;
    if (W > 2400){   // big (4K) screens: look for the tooltip on a half-size copy, it's 4× less work
      const hf = document.createElement("canvas"); hf.width = W >> 1; hf.height = H >> 1; const hx = hf.getContext("2d", {willReadFrequently:true}); hx.imageSmoothingEnabled = false; hx.drawImage(f, 0, 0, hf.width, hf.height);
      const b0 = findTooltip(hf); b = b0 && {x:b0.x*2, y:b0.y*2, w:b0.w*2, h:b0.h*2, n:b0.n}; }
    else b = findTooltip(f);
    // every 1.5 s: is the EQUIPMENT INVENTORY open? name what's worn — only while no tooltip is up (it covers the cells next to it)
    if (!b && Date.now() - (LIVE.invT || 0) > 1500 && !LIVE.invBusy){
      LIVE.invT = Date.now(); LIVE.invBusy = true; scanEquipWin(f).catch(e => console.error(e)).then(() => { LIVE.invBusy = false; }); }
    if (!b){ LIVE.busy = false; LIVE.cur = null; if (LIVE.miss){ LIVE.miss = false; LIVE.last = ""; tipForget(); } return; }   // mouse went off an item that failed or wasn't certain: hovering it again reads it again
    const at = [b.x, b.y, b.w, b.h];
    if (LIVE.cur && LIVE.at.every((q, i) => Math.abs(q - at[i]) <= 3)){ LIVE.busy = false; return; }   // it has the stats and the tooltip hasn't moved: done, whatever moves behind it
    const pad = W > 2400 ? 3 : 2, x0 = Math.max(0, b.x - pad), y0 = Math.max(0, b.y - pad), w = Math.min(W - x0, b.w + pad*2), h = Math.min(H - y0, b.h + pad*2);
    const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d", {willReadFrequently:true}).drawImage(f, x0, y0, w, h, 0, 0, w, h);
    // same tooltip as last time? skip
    const sm = document.createElement("canvas"); sm.width = 24; sm.height = 24; const sx = sm.getContext("2d", {willReadFrequently:true}); sx.drawImage(c, 0, 0, 24, 24);
    const sig = Array.from(sx.getImageData(0, 0, 24, 24).data.filter((_, i) => i % 4 === 1), v => v >> 5).join("");
    if (sig === LIVE.last){ LIVE.busy = false; return; }
    LIVE.last = sig;
    const tc = trimTip(c);
    // an item read once is not read again (Niels: no refreshing after the first read) — only a swapped item, whose tooltip looks different, is read again
    const tp = tipPrint(tc), done = (LIVE.tipDone || []).find(x => S.gear[x.slot] === x.g && tipSame(tp, x.p));
    if (done){ LIVE.busy = false; if (LIVE.cur === done.slot){ LIVE.at = at; return; }   // still the same item under the mouse: its stats stay in view
      LIVE.cur = done.slot; LIVE.at = at; tipForget(); const m = sayAlready(done.slot);
      if (LIVE.msg !== m){ LIVE.msg = m; if (IMPW.live && IMPW.step === "gear") renderLive(); } return; }
    const had = Object.assign({}, S.gear), star0 = S[ammoKey()];
    readTipCanvas(tc, null, r => {
      LIVE.busy = false;
      if (!r.ok){ LIVE.miss = true; LIVE.cur = null; if (b.n){ clearTimeout(LIVE.badT);   // b.n: surely an item tooltip, not just a dark piece of the map. A moment later: a tooltip still opening is read again right away, that must not flash red
        LIVE.badT = setTimeout(() => pipSay("bad", r.job ? `✕ Not added: this item is not for a ${esc(CLASS_LABEL[S.char.cls])}` : "✕ Not scanned. Move your mouse off the item and hover it again"), 1000); } return; }
      if (r.slot) (LIVE.tipShot = LIVE.tipShot || {})[r.slot] = tc;   // the tooltip it read, for 🐞 on the test site
      LIVE.at = at;
      if (r.stars){ const st = LIVE.cur === "stars"; LIVE.cur = "stars"; clearTimeout(LIVE.badT); tipForget(); LIVE.tipDone.push({slot:"stars", p:tp}); LIVE.miss = true;
        if (st && star0 === S[ammoKey()]) return; tipCount("stars", {name:curStar()[0]}); }
      const old = r.slot && had[r.slot], same = !!old && sameItem(old, r.g), still = LIVE.cur === r.slot;
      const worse = still && !r.sure && LIVE.tipDone.some(x => x.sure && x.g === old) && old.sub === r.g.sub && old.name === r.g.name && !stDiff(old.st, r.g.st);   // the same item, read less well than before: something moved over it
      if (worse){ S.gear[r.slot] = old; return; }
      const again = same && !old.unsure && (still || r.sure && !(IMPW.live && IMPW.cr && !IMPW.slots[r.slot]));   // gear filled in from ClassicRank was never scanned
      if (r.slot) LIVE.cur = r.slot; clearTimeout(LIVE.badT);
      if (again) S.gear[r.slot] = old;   // you have it with exactly these stats: keep it as it is
      if (r.slot && S.gear[r.slot]){ tipForget(); LIVE.tipDone = LIVE.tipDone.filter(x => x.slot !== r.slot).concat([{slot:r.slot, g:S.gear[r.slot], p:tp, sure:r.sure}]); if (!r.sure) LIVE.miss = true; }   // certain: never read again; otherwise only when you hover it again
      if (again){ if (still) return; tipCount(r.slot, old); LIVE.n++; if (IMPW.live && IMPW.step === "gear") IMPW.slots[r.slot] = 1; LIVE.msg = sayAlready(r.slot); save(); if (!(IMPW.live && IMPW.step === "gear")) renderAll(); renderLive(); return; }
      if (r.slot && !r.sure){   // several reads of the same item: keep the stats read most often
        const g = S.gear[r.slot], k = r.slot + "|" + g.sub, now = Date.now();   // not the name: a changing guess must not reset the count
        const h = (LIVE.hist = LIVE.hist || {})[r.slot];
        // clearly different stats = a different item (you changed gear), not a misread: start counting again
        if (h && h.k === k && h.list.length && stDiff(JSON.parse(h.list[h.list.length - 1]).st, g.st) > 1) forgetSlot(r.slot);
        const h2 = LIVE.hist[r.slot];
        const list = h2 && h2.k === k && now - h2.t < 30000 ? h2.list : [];
        list.push(JSON.stringify({st:g.st, slots:g.slots, ex:g.ex || {}, plus:g.plus})); LIVE.hist[r.slot] = {k, t:now, list};
        const cnt = {}; list.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
        const best = Object.entries(cnt).sort((a, b) => b[1] - a[1] || list.lastIndexOf(b[0]) - list.lastIndexOf(a[0]))[0][0];
        const v = JSON.parse(best); g.st = v.st; g.slots = v.slots; g.ex = v.ex; if (v.plus !== undefined) g.plus = v.plus;
      }
      // same item still under the mouse (same slot, type and stats): keep the name we gave it, don't guess again → no flickering between look-alikes
      const g0 = r.slot && S.gear[r.slot], lk = g0 ? r.slot + "|" + g0.sub + "|" + JSON.stringify({st:g0.st, slots:g0.slots, ex:g0.ex || {}}) : null;
      const lock = lk && (LIVE.lock = LIVE.lock || {})[r.slot], locked = !!(lock && lock.k === lk && Date.now() - lock.t < 90000);
      if (locked){ g0.name = lock.name; if (lock.alts) g0.alts = lock.alts.slice(); else delete g0.alts; lock.t = Date.now(); }
      // the EQUIPMENT INVENTORY window already named this slot and the stats fit that item: take that name
      const ivn = !locked && g0 && !(LIVE.picked && LIVE.picked[r.slot]) ? invNameFor(r.slot, g0) : null;
      const useInv = () => { const g = S.gear[r.slot];   // the tooltip's picture agrees with (or can't tell from) what the equipment window showed
        if (ivn && g === g0 && (!g.name || g.name === ivn.name || (g.alts || []).includes(ivn.name))){ g.name = ivn.name; delete g.alts; } };
      const nm = r.slot && !locked ? nameFromIcon(r.slot).catch(() => {}).then(useInv) : null;
      if (nm) nm.then(() => { const g = S.gear[r.slot]; if (g === g0) LIVE.lock[r.slot] = {k:lk, t:Date.now(), name:g.name || "", alts:g.alts ? g.alts.slice() : null};
        setMsg(); if (IMPW.live && IMPW.step === "gear") renderLive(); });   // a late name still shows up
      if (r.slot) Promise.race([nm, new Promise(ok => setTimeout(ok, 700))]).then(() => {   // never keep the scan waiting on slow pictures
        const g = S.gear[r.slot]; let pk = (LIVE.picked || {})[r.slot];
        if (g && pk && pk.st && stDiff(pk.st, g.st) > 1){ forgetSlot(r.slot); pk = null; }   // another item in that slot now
        if (g && pk && pk.sub === g.sub){   // you already told us which item this is: keep it
          const it = ITEMS.find(x => x.name === pk.name); if (it && fitPenalty(it, g) < 0.25){ g.name = pk.name; g.alts = [pk.name]; GSTATS.forEach(([q]) => { const b = it.st[q] || 0; if (b > 0 && (g.st[q] || 0) < b) g.st[q] = b; }); save(); } }
        else if (g && g.alts && g.alts.length > 1 && IMPW.live && IMPW.step === "gear"){ LIVE.mode = "choose"; IMPW.choose = r.slot; }   // not sure: stop and let you pick
        if (S.gear[r.slot]) tipCount(r.slot, S.gear[r.slot]);
        setMsg(); scanToast(r); if (LIVE.mode === "choose") pipSay("ask", "Which item is this? Pick it on Damagecheck, then scanning goes on"); S.gearEdit = IMPW.edit || null; if (IMPW.live && IMPW.step === "gear"){ save(); renderLive(); } else { renderAll(); renderLive(); } }); else scanToast(r);
      LIVE.n++; if (IMPW.live && IMPW.step === "gear") IMPW.slots[r.stars ? "stars" : r.slot] = 1;
      function setMsg(){ if (r.stars) LIVE.msg = `✓ ${ammoName()} — ${curStar()[0]} (W.ATK +${curStar()[1]})`;
        else { const g = S.gear[r.slot]; if (g) LIVE.msg = `✓ ${SLOTS.find(s => s[0] === r.slot)[1]}${g.name ? ' — ' + g.name : ''}: ${statLine(g.st) || 'no attack stats'}`; } }
      if (!r.slot){   // a scanned item is only shown once its picture is checked: no quick wrong name first (that looked like flickering)
        setMsg(); S.gearEdit = IMPW.edit || null; if (IMPW.live && IMPW.step === "gear"){ save(); renderLive(); } else { renderAll(); renderLive(); } }   // in the import window only that window is redrawn: scanning stays quick
    }, true);
  } catch(e){ console.error(e); LIVE.busy = false; }
}
async function liveStart(mode){
  LIVE.mode = mode || "gear"; LIVE.shut = false; LIVE.statOk = 0; LIVE.sreads = [];
  if (mode === "stat"){ IMPW.live = true; IMPW.step = "stat"; IMPW.slots = {}; IMPW.gearKept = false; LIVE.tipDone = []; }
  if (LIVE.stream){ if (LIVE.mode === "gear") pipOpen(); renderLive(); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia){ alert("Your browser can't share a screen here. Use Chrome or Edge on a computer."); return; }
  let pip;
  try {
    const ask = navigator.mediaDevices.getDisplayMedia({video:{frameRate:10, width:{ideal:7680}, height:{ideal:4320}, resizeMode:"none", displaySurface:"window", cursor:"never"}, audio:false, preferCurrentTab:false, selfBrowserSurface:"exclude", surfaceSwitching:"include", monitorTypeSurfaces:"exclude"});   // opens the picker on the Window tab; the browser doesn't let a site pick MapleStory.exe itself
    if (LIVE.mode === "gear") pip = pipOpen();   // in the same click, after the picker: the other way round the picker opens inside the pop-up
    const st = await ask;
    // the game window at its own full size (2560×1600, 4K…): no scaling down by the browser, the reader needs every pixel
    try { const tr = st.getVideoTracks()[0], s0 = tr.getSettings(); await tr.applyConstraints({frameRate:10, width:{ideal:7680}, height:{ideal:4320}, resizeMode:"none"}); LIVE.capSize = [s0.width, s0.height, tr.getSettings().width, tr.getSettings().height]; } catch(e){}
    LIVE.stream = st; LIVE.video = document.createElement("video"); LIVE.video.muted = true; LIVE.video.playsInline = true; LIVE.video.srcObject = st; await LIVE.video.play();
    LIVE.last = ""; LIVE.n = 0; LIVE.msg = ""; LIVE.cnt = {}; LIVE.cur = null;
    st.getVideoTracks()[0].addEventListener("ended", liveStop);
    setTimeout(() => { try { TipOCR.read(new ImageData(4, 4)); } catch(e){} }, 30);   // build the letter shapes now, not on the first item
    LIVE.timer = setInterval(liveTick, 300);
  } catch(e){ LIVE.stream = null; if (pip) pip.then(pipClose); }
  renderLive();
}
/* the scan notice on top of the game: a small always-on-top window (Document Picture-in-Picture: Chrome, Edge). Only opens in a click; elsewhere the notice in the corner of the page is all there is */
let PIP = null;
const PIP_HINT = "Hover an item in MapleStory";
async function pipOpen(){
  const dpip = window.documentPictureInPicture; if (PIP || !dpip || matchMedia("(max-width:900px)").matches) return;
  try {
    const w = PIP = await dpip.requestWindow({width:420, height:100, preferInitialWindowPlacement:true});
    w.document.title = "Damagecheck scan";
    w.document.head.insertAdjacentHTML("beforeend", `<style>body{margin:0;height:100vh;overflow:hidden;background:#141a24;font:600 13.5px/1.35 system-ui,sans-serif}
      #m{box-sizing:border-box;height:100%;display:flex;align-items:center;gap:10px;padding:8px 14px;border:2px solid #3b4658;color:#e6ebf3;transition:background .4s,border-color .4s}
      #m.ok{background:#12351f;border-color:#2fbf71;color:#c9f7dc}#m.bad{background:#3d1519;border-color:#e5484d;color:#ffd9db}#m.ask{background:#3a2a0b;border-color:#f5a524;color:#ffe3ad}
      img{width:34px;height:34px;flex:none;border-radius:6px;background:#eef2f7;image-rendering:pixelated}.stok{font-size:18px}.stcnt{margin-left:auto;padding:1px 7px;border-radius:999px;background:#2fbf71;color:#08210f;font-size:11px;white-space:nowrap}</style>`);
    w.document.body.innerHTML = '<div id="m" role="status"></div>';
    w.addEventListener("pagehide", () => { if (PIP === w){ PIP = null; renderLive(); } });
    pipSay("", PIP_HINT); renderLive();
  } catch(e){ PIP = null; }
}
function pipClose(){ if (PIP) PIP.close(); }
function pipSay(cls, html){ clearTimeout(LIVE.badT); const m = PIP && PIP.document && PIP.document.getElementById("m"); if (m && m.dataset.v !== cls + html){ m.dataset.v = cls + html; m.className = cls; m.innerHTML = html; } }   // the same again: left alone, so it never flashes
const pipIcon = slot => IMGS[slot] && IMGS[slot].icon ? `<img src="${IMGS[slot].icon}" alt="">` : '<span class="stok">✓</span>';
const pipCount = slot => { const c = LIVE.cnt && LIVE.cnt[slot]; return c ? `<b class="stcnt">Scanned ${c.n}×</b>` : ""; };
const pipBtn = () => window.documentPictureInPicture && !PIP && LIVE.stream ? '<button type="button" class="btn small" data-pipopen="1">Show scan pop-up over the game</button>' : "";
function liveStop(){
  if (LIVE.stream && IMPW.only === "gear" && Object.keys(IMPW.slots).length) IMPW.held = true;   // stopped (by you, or by Looks good) while updating the gear: the window stays as it is, with the items that were read
  pipClose();
  clearInterval(LIVE.timer); LIVE.timer = null;
  if (LIVE.stream) LIVE.stream.getTracks().forEach(t => t.stop());
  LIVE.stream = null; LIVE.video = null; renderLive();
}
function renderLive(){
  if (LIVE.mode !== "gear" && LIVE.mode !== "choose") pipClose();
  const el = $("liveBox");
  if (el){
    const on = !!LIVE.stream && LIVE.mode === "gear";
    el.classList.toggle("on", on);
    el.innerHTML = on
      ? `<span class="scico"><span class="livedot"></span></span><span class="sctxt"><b>Scanning your Maple screen${LIVE.n ? ` · ${LIVE.n} read` : ''}</b><small>Hover your items in MapleStory one by one${usesStars() ? ` (also your ${ammoName().toLowerCase()})` : ''} — each tooltip is read automatically</small>${LIVE.msg ? `<span class="livemsg">${esc(LIVE.msg)}</span>` : ''}</span>${pipBtn()}<button class="btn small" id="liveStop">Stop</button>`
      : LIVE.stream
      ? `<span class="scico">🖥</span><span class="sctxt"><b>Your Maple screen is shared</b><small>Start scanning your equipment with it</small></span><button class="btn small go" data-livegear="1">Scan equipment</button>`
      : `<span class="scico">🖥</span><span class="sctxt"><b>Live scan from MapleStory</b><small>Share the <b>MapleStory</b> window (Window tab), then just hover your items — no screenshots needed</small></span><button class="btn small go" id="liveStart">Share Maple screen</button>`;
  }
  renderImp();
}
/* update only the stats or only the gear, with the same import window */
function openUpdate(what){
  IMPW.only = what; IMPW.held = false; IMPW.from = Date.now(); IMPW.lvl = false; IMPW.fromName = null; IMPW.crUsed = false; IMPW.slots = {}; IMPW.edit = null; IMPW.choose = null; IMPW.gearKept = false; IMPW.man = IMPW.cr = null; LIVE.tipDone = [];
  if (what === "gear"){ IMPW.live = true; IMPW.step = "gear"; if (LIVE.stream){ impNextGear(); } }
  else { IMPW.step = "stat"; IMPW.noob = null; IMPW.gearStash = null; if (LIVE.stream){ liveStart("stat"); } else IMPW.live = false; }
  $("impModal").classList.add("open"); try { renderLive(); } catch(e){}
}
/* ---------- import wizard: 1 stats → 2 equipment → all set ---------- */
const IMPW = {live:false, step:"stat", slots:{}};
function impCinfo(){ IMPW.step = "cinfo"; IMPW.cinfo = null; LIVE.mode = "cinfo"; renderAll(); renderLive(); }
function applyCinfo(ci){   // picture, fame and (when it differs) level and job from the CHARACTER INFO window
  if (!ci) return;
  if (ci.pic) S.charPic = ci.pic;
  if (ci.fame != null) S.fame = ci.fame;
  if (ci.name && ci.name.length >= 2 && !S.charName) S.charName = ci.name;
  if (ci.level && ci.level >= 1 && ci.level <= 200 && ci.level !== S.level){ S.level = ci.level; if (S.statWin){ S.statWin.level = ci.level; S.statWin.levelSrc = "stat"; } }
  if (ci.job && JOBS[ci.job] && ci.job !== S.char.job && (!S.char.cls || JOBS[ci.job].cls === S.char.cls || JOBS[ci.job].cls === "beginner")) setJob(ci.job);
  save();
}
document.addEventListener("click", ev => {   // closing the import mid-way with no items read: keep the old gear
  if (ev.target.closest('[data-close="impModal"]')){ scanClear(); setTimeout(() => { try { renderSaveSlot(); } catch(e){} }, 60); }
  if (ev.target.closest('[data-close="impModal"]') && IMPW.gearStash){ if (!Object.keys(S.gear || {}).length && stashFits()) S.gear = IMPW.gearStash; IMPW.gearStash = null; }
}, true);
// after "New scan" the gear put aside belongs to the character you had before: only give it back to that one
const stashFits = () => !IMPW.fromName || charKey(S.charName) === IMPW.fromName;
function impNextGear(){
  // a full import starts the equipment from empty: only items hovered now count (old or another character's gear
  // stays out of the window and the totals). Skipping the step puts the old gear back.
  // Back to this step later ("Change" on Equipment, after Continue): the items read in this import stay, to fix or add to
  if (IMPW.only !== "gear" && !IMPW.gearStash && !IMPW.gearKept){ IMPW.gearStash = S.gear || {}; S.gear = {}; S.gearOff = {}; IMPW.slots = {}; LIVE.tipDone = []; if (IMPW.cr) crGearFill(); }
  IMPW.step = "gear"; LIVE.mode = "gear"; LIVE.last = ""; LIVE.msg = ""; if (LIVE.stream) pipOpen(); renderAll(); renderLive(); }
/* phones: no screen sharing. The ways to import, best one first (Niels, 23 Dec). "Phone scan" = the camera (betaCard, live since 28 Dec); its photos for training only where phoneScanOn() (test site). "Take a photo" is gone; its button had data-mphelp="${kind}" */
const IMPBACK = `<button type="button" class="btn impback" data-close="impModal">◂ Back</button>`;   // first step: back to where you came from (the welcome window, or the page)
const liveScanOn = () => navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
/* the framed "in testing" card; btn: its button. Phones: data-statcam / data-gearcam open the explanation first (camTut) */
const betaCard = btn => `<div class="scopt beta"><span class="remtag">🧪 Bèta · in testing</span><span class="scbig">📱</span><b>Phone scan</b><small>Use your phone's camera. <b class="remwarn">Still in testing:</b> not everything is read well yet, so check every value — and please be patient if you decide to use this.</small>${btn}</div>`;
const scanBetaOn = () => !(window.__siteOff || []).includes("phonescan");   // the admin's switch
const camCard = kind => liveScanOn() && scanBetaOn() ? betaCard(`<button type="button" class="btn" ${kind === "gear" ? 'data-gearcam="1"' : `data-statcam="${kind}"`}>Try it</button>`) : "";
function phoneShot(kind, next){
  const what = kind === "gear" ? "Screenshots of your item tooltips" : kind === "cinfo" ? "Screenshot of your CHARACTER INFO window" : "Stat window screenshot, DETAIL open";
  const opt = (ico, t, sub) => `<span class="mpico" aria-hidden="true">${ico}</span><span class="mptxt"><b>${t}</b><small>${sub}</small></span>`;
  return `<div class="mphoto${next ? " mpnext" : ""}">${next ? `<span class="mpstep">✓ Stats done · Step 3 · Equipment</span><b>🛡 Do you want to scan your equipment too?</b>` : kind === "cinfo" ? "" : `<b>Choose how to import</b>`}
    ${kind === "cinfo" ? "" : `<button type="button" class="btn primary mpopt" data-impman="${kind}">${opt("✏️", kind === "gear" ? "Input equipment manually" : "Input all settings manually", kind === "gear" ? "Pick your items and their stats" : "Start with your character name")}</button>`}
    <label class="btn mpopt">${opt("🖼", "From gallery", what)}<input type="file" accept="image/*" ${kind === "gear" ? "multiple" : ""} hidden data-mphoto="${kind}"></label>
    ${camCard(kind)}
    ${kind === "stat" && phoneScanOn() && liveScanOn() ? `<button type="button" class="btn mpopt" data-statcam="statdbg">${opt("🐞", "Debug: stat window photos", "Only photos (camera or gallery), Done sends them for training")}</button>` : ""}
    ${kind === "cinfo" ? '<small class="mptip">The window is found by its pink LEVEL / JOB / FAME labels — just keep the whole window in the picture.</small>' : ''}${kind === "stat" ? IMPBACK : ""}</div>`;
}
/* "Input manually" on phones. Stats: first your name (IMPW.man "ask"), ClassicRank fills in what it knows (IMPW.cr), then the check form
   for the rest, typed or read from a screenshot ("fill"). Equipment: finish the import and open the fill-in form on Gear & Upgrades */
const crJob = l => { const n = x => x.replace(/ \((3rd|1st job)\)$/, ""), a = {Archer:"bowman", Swordsman:"warrior"}; return a[l] || Object.keys(JOBS).find(k => n(JOBS[k].label) === l); };
async function crChar(name, w = cozyWorld()){   // {name, world, level, job, fame, gear:{slot: item name}} · null = not on ClassicRank · undefined = couldn't ask
  const get = async u => { const r = await fetch(u, {referrerPolicy:"origin", signal:AbortSignal.timeout(8000)}); if (r.status === 404 && u.startsWith(CR_API)) return {data:null}; if (!r.ok) throw new Error(r.status); return r.json(); };
  let d; try { d = (await get(`${CR_HIST.replace("/levels", "/char")}?world=${w}&name=${name}`)).char; }   // our Worker: with the equipment
  catch(e){ try { d = (await get(`${CR_API}${name}?world=${w}&fields=name,level,job,fame`)).data; } catch(x){ return undefined; } }
  if (!d){ const x = await crWhere(name); return x && x !== w ? crChar(name, x) : d; }
  medalAdd("rank", 1);
  return {name:d.name, world:w, level:d.level, job:crJob(d.job), fame:d.fame, gear:d.gear || {}};
}
/* the items ClassicRank saw you wear, with their normal stats (it doesn't know your scrolls); an item you had here already keeps its own */
function crGearFill(){
  const old = IMPW.gearStash || {};
  for (const [k, n] of Object.entries(IMPW.cr.gear)){ const it = ITEMS.find(x => x.name === n); if (!it || SUB_TO_SLOT(it.sub) !== k || S.char.cls && !jobFits(it, S.char.cls)) continue;
    if (!(old[k] && old[k].name === n)) delete IMGS[k];
    S.gear[k] = old[k] && old[k].name === n ? old[k] : {name:n, sub:it.sub, st:Object.fromEntries(GSTATS.filter(([q]) => it.st[q]).map(([q]) => [q, it.st[q]])), ex:exStats(it.st), slots:it.slots}; }
  if (Object.keys(S.gear).length){ S.gearAt = Date.now(); S.gearLv = S.level; }
}
function manCard(){
  const c = IMPW.cr, w = cozyWorld();
  if (IMPW.man === "ask") return `<div class="mphoto"><b>✏️ What's your character's name?</b><small>We get what we can from <a href="https://classicrank.com" target="_blank" rel="noopener" style="color:inherit;font-weight:700">ClassicRank</a>: your level, job and equipment.</small>
    <input class="txt" id="manName" value="${esc(IMPW.manName || "")}" placeholder="Character name" aria-label="Character name" maxlength="12" autocomplete="off" autocapitalize="off" spellcheck="false">
    <div class="mpbtns">${["windia", "zenith"].map(x => `<button type="button" class="btn ${x === w ? "primary" : ""}" data-cozyw="${x}" aria-pressed="${x === w}"><img src="${WORLD_ICON[x]}" alt="">${x === "windia" ? "Windia" : "Zenith"}</button>`).join("")}</div>
    ${IMPW.manMsg ? `<small class="near" role="status">${esc(IMPW.manMsg)}</small>` : ""}
    <div class="mpbtns"><button type="button" class="btn" data-man="back">◂ Back</button><button type="button" class="btn primary" data-man="find" ${IMPW.manBusy ? "disabled" : ""}>${IMPW.manBusy ? "Looking you up…" : "Next ▸"}</button></div></div>`;
  const n = c ? Object.keys(c.gear).length : 0;
  return `<div class="mphoto">${c ? `<div class="crfound"><img src="https://classicrank.com/api/avatar/${w}/${encodeURIComponent(c.name)}" alt="" onerror="this.remove()"><div><b>${esc(c.name)}</b><small>Found on <a href="https://classicrank.com" target="_blank" rel="noopener" style="color:inherit;font-weight:700">classicrank.com</a></small><br><small>Lv ${c.level}${c.job ? ` · ${esc(JOBS[c.job].label)}` : ""}${n ? ` · ${n} item${n > 1 ? "s" : ""}` : ""}</small></div></div>` : ""}
    <b>${c ? "Now the rest" : "Your stats"}</b>${IMPW.manMsg ? `<small class="near" role="status">${esc(IMPW.manMsg)}</small>` : ""}<small>Fill in the empty fields below, or add ${liveScanOn() ? "a screenshot or phone scan" : "a screenshot"} of your CHARACTER STAT window (with DETAIL open).</small>
    <label class="btn go">🖼 Add stat window screenshot<input type="file" accept="image/*" hidden data-mphoto="stat"></label>
    ${camCard("stat")}
    <button type="button" class="btn" data-man="ask">◂ Other character</button></div>`;
}
function manFill(){   // the check form with what ClassicRank knows; the rest is empty
  const c = IMPW.cr, cv = document.createElement("canvas"); cv.width = cv.height = 1; IMPW.man = "fill";
  window.__scanDebug = null; window.__statPics = null;   // nothing was scanned: no scan picture to send along
  statShow({values:c ? {level:c.level} : {}, name:c ? c.name : IMPW.manName}, cv); IMPW.scanLv = 0;   // not from a scan
  $("impResult").classList.add("manual");
  impFault(""); $("impStatus").innerHTML = "Copy the numbers from your <b>CHARACTER STAT</b> window. Your job, level, STR, DEX, INT and LUK are required.";
  document.querySelectorAll("#impGrid .ok").forEach((e, i) => { if (c) e.innerHTML = i ? "✓ from classicrank.com" : `✓ found on <a href="https://classicrank.com" target="_blank" rel="noopener" style="color:inherit">classicrank.com</a>`; else e.remove(); });
  document.querySelectorAll("#impGrid .miss").forEach(e => e.classList.remove("miss"));
  renderLive();
}
document.addEventListener("input", ev => { if (ev.target.id === "manName") IMPW.manName = ev.target.value.trim(); });
document.addEventListener("keydown", ev => { if (ev.target.id === "manName" && ev.key === "Enter") document.querySelector('[data-man="find"]').click(); });
document.addEventListener("click", async ev => {
  if (IMPW.man === "ask" && ev.target.closest("#impLive [data-cozyw]")){ IMPW.manMsg = ""; setTimeout(renderLive, 0); return; }
  const b = ev.target.closest("[data-man]"); if (!b) return; const a = b.dataset.man;
  if (a === "back" || a === "ask"){ IMPW.man = a === "ask" ? "ask" : null; IMPW.cr = null; IMPW.manMsg = ""; $("impResult").style.display = "none"; renderLive(); return; }
  const name = IMPW.manName || ""; if (!/^[A-Za-z0-9]{3,12}$/.test(name)){ IMPW.manMsg = "Type your name as it is in the game (3 to 12 letters or numbers)."; renderLive(); return; }
  IMPW.manBusy = true; IMPW.manMsg = ""; renderLive();
  const c = await crChar(name); IMPW.manBusy = false;
  if (IMPW.man !== "ask" || IMPW.manName !== name){ renderLive(); return; }   // went on without it, or another name by now
  if (c) crWorld(c.world, c.name);
  IMPW.cr = c || null;   // not found: on to the form anyway, with the name you typed
  if (!c) IMPW.manMsg = c === null ? `${name} isn't on ClassicRank. Typed it wrong? Go back with "Other character".` : "Couldn't reach ClassicRank right now, so nothing is filled in for you.";
  manFill();
});
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-impman]"); if (!b) return;
  if (b.dataset.impman === "stat"){ IMPW.man = "ask"; IMPW.cr = null; IMPW.manMsg = ""; IMPW.manName = IMPW.only ? S.charName || "" : IMPW.hub || ""; $("impResult").style.display = "none"; renderLive(); $("manName").focus(); return; }
  if (IMPW.only === "gear") $("impModal").classList.remove("open");
  else {
    if (IMPW.gearStash && !Object.keys(S.gear || {}).length && stashFits()) S.gear = IMPW.gearStash;
    IMPW.gearStash = null; IMPW.step = "done"; LIVE.mode = "idle"; NEWSCAN_NOTOUR = true; renderLive(); $("impFinish").click();
    const n = $("setNotice"); if (n) n.remove(); }
  location.hash = "#gear"; setTimeout(() => $("btnManualGear").click(), 100);   // after the page switch
});
/* "Take a photo": first a short example of a good photo, then the camera */
function photoHelp(kind){
  const gear = kind === "gear";
  const box = document.createElement("div"); box.className = "mphelp"; box.setAttribute("role", "dialog");
  const scene = (good) => `<svg viewBox="0 0 160 120" aria-hidden="true">
    <rect x="6" y="10" width="148" height="88" rx="6" fill="#1b1f2a" stroke="#555c70" stroke-width="3"/><rect x="72" y="98" width="16" height="10" fill="#555c70"/><rect x="52" y="106" width="56" height="5" rx="2" fill="#555c70"/>
    <rect x="12" y="16" width="136" height="76" fill="#3d6b4f"/><circle cx="34" cy="70" r="7" fill="#f2c94c"/><rect x="26" y="77" width="16" height="10" fill="#7a5cff"/>
    <g transform="translate(${good ? 66 : 70},22)"><rect width="62" height="62" rx="3" fill="#f4ecd8" stroke="#8a6d3b"/>
      ${gear ? '<rect x="5" y="5" width="20" height="20" fill="#c9b27a"/><rect x="30" y="7" width="26" height="4" fill="#3b2f1c"/><rect x="5" y="31" width="40" height="3" fill="#7a6a4a"/><rect x="5" y="38" width="34" height="3" fill="#7a6a4a"/><rect x="5" y="45" width="44" height="3" fill="#7a6a4a"/>'
             : '<rect x="5" y="5" width="52" height="5" fill="#3b2f1c"/>' + [0,1,2,3,4,5,6].map(i => `<rect x="5" y="${15 + i * 6.5}" width="18" height="3.5" fill="#d9a441"/><rect x="27" y="${15 + i * 6.5}" width="${18 + (i * 7) % 14}" height="3.5" fill="#5c4a2a"/>`).join("")}</g>
    ${good ? '<rect x="58" y="16" width="78" height="76" rx="4" fill="none" stroke="#22c55e" stroke-width="3" stroke-dasharray="6 4"/>'
           : '<rect x="10" y="2" width="146" height="114" rx="6" fill="none" stroke="#ef4444" stroke-width="3" stroke-dasharray="6 4" transform="rotate(-9 80 60)"/><path d="M24 30 l26 -14" stroke="#fff" stroke-width="6" opacity=".55" stroke-linecap="round"/>'}
  </svg>`;
  box.innerHTML = `<div class="mphcard">
    <h3>📷 How to take the photo</h3>
    <div class="mphex"><figure class="ok">${scene(true)}<figcaption>✓ Close, straight, the ${gear ? "tooltip" : "stat window"} fills the photo</figcaption></figure>
      <figure class="bad">${scene(false)}<figcaption>✗ Far away, tilted, glare</figcaption></figure></div>
    <ol><li>Open ${gear ? "the item tooltip (hover the item)" : "the <b>CHARACTER STAT</b> window with <b>DETAIL</b> open"} in MapleStory.</li>
      <li>Hold your phone <b>straight in front</b> of the screen, close enough that the window fills most of the photo.</li>
      <li>Avoid glare: dim the room light or tilt the screen a bit. Keep still so it's sharp.</li>
      <li>After the photo, put the box <b>tightly around the window</b>: every label and number inside, as little else as possible. Only what's in the box is read.</li></ol>
    <div class="mphbtns"><button type="button" class="btn" data-mphclose="1">Cancel</button>
      <label class="btn go">📷 Open camera<input type="file" accept="image/*" capture="environment" hidden data-mphoto="${kind}"></label></div></div>`;
  document.body.appendChild(box);
  box.addEventListener("click", e => { if (e.target === box || e.target.closest("[data-mphclose]")) box.remove(); });
  box.querySelector("input").addEventListener("change", () => setTimeout(() => box.remove(), 0));
}
/* phone photos are big (often 4000×3000) and show much more than the window: let the person drag a box around it,
   then cut that part out and bring it to a size the reader handles well */
function photoCrop(img, done, kind, opt){
  opt = opt || {};
  const W = img.naturalWidth || img.width, H = img.naturalHeight || img.height;
  const ov = document.createElement("div"); ov.className = "mpcrop" + (opt.check ? " check" : "");
  ov.innerHTML = opt.check
    ? `<div class="mpctop"><b>Is the whole window in the green box?</b><small>If not, adjust the box accordingly. Then Accept — the numbers are read after this.</small></div>
    <div class="mpcstage"><canvas></canvas><div class="mpcbox"><i data-c="nw"></i><i data-c="ne"></i><i data-c="sw"></i><i data-c="se"></i></div></div>
    <div class="mpcbtns"><button type="button" class="btn bad" data-mpc="cancel">✕ Reject</button><button type="button" class="btn" data-mpc="rotl" aria-label="Turn 90° left">⟲ 90°</button><button type="button" class="btn" data-mpc="rot" aria-label="Turn 90° right">90° ⟳</button><button type="button" class="btn primary" data-mpc="ok">✓ Accept</button></div>`
    : `<div class="mpctop"><b>✂ Drag the box around the ${kind === "gear" ? "item tooltip" : "stat window"}</b><small>Only what's inside the box is read.</small></div>
    <div class="mpcstage"><canvas></canvas><div class="mpcbox"><i data-c="nw"></i><i data-c="ne"></i><i data-c="sw"></i><i data-c="se"></i></div></div>
    <div class="mpcbtns"><button type="button" class="btn" data-mpc="cancel">Cancel</button><button type="button" class="btn" data-mpc="rotl" aria-label="Turn 90° left">⟲ 90°</button><button type="button" class="btn" data-mpc="rot" aria-label="Turn 90° right">90° ⟳</button><button type="button" class="btn" data-mpc="all">Whole picture</button><button type="button" class="btn go" data-mpc="ok">✓ Read this part</button></div>`;
  document.body.appendChild(ov);
  const st = ov.querySelector(".mpcstage"), cv = ov.querySelector("canvas"), bx = ov.querySelector(".mpcbox");
  const maxW = Math.min(innerWidth - 24, 900), maxH = innerHeight - 190, k = Math.min(maxW / W, maxH / H);
  cv.width = Math.round(W * k); cv.height = Math.round(H * k); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
  st.style.width = cv.width + "px"; st.style.height = cv.height + "px";
  let r = opt.box ? {x: opt.box.x * k, y: opt.box.y * k, w: opt.box.w * k, h: opt.box.h * k} : {x: cv.width * .15, y: cv.height * .15, w: cv.width * .7, h: cv.height * .7};
  const draw = () => { bx.style.left = r.x + "px"; bx.style.top = r.y + "px"; bx.style.width = r.w + "px"; bx.style.height = r.h + "px"; };
  draw();
  let drag = null;
  st.addEventListener("pointerdown", e => {
    const p = st.getBoundingClientRect(), x = e.clientX - p.left, y = e.clientY - p.top, c = e.target.dataset && e.target.dataset.c;
    drag = {c: c || (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h ? "move" : "new"), x, y, r0: {...r}};
    if (drag.c === "new") r = {x, y, w: 1, h: 1}, drag.r0 = {...r}, drag.c = "se";
    st.setPointerCapture(e.pointerId); e.preventDefault();
  });
  st.addEventListener("pointermove", e => {
    if (!drag) return; const p = st.getBoundingClientRect(), x = e.clientX - p.left, y = e.clientY - p.top, dx = x - drag.x, dy = y - drag.y, o = drag.r0, M = 24;
    if (drag.c === "move"){ r.x = Math.max(0, Math.min(cv.width - o.w, o.x + dx)); r.y = Math.max(0, Math.min(cv.height - o.h, o.y + dy)); }
    else {
      let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
      if (drag.c.includes("w")) x0 = Math.min(x1 - M, Math.max(0, o.x + dx)); if (drag.c.includes("e")) x1 = Math.max(x0 + M, Math.min(cv.width, o.x + o.w + dx));
      if (drag.c.includes("n")) y0 = Math.min(y1 - M, Math.max(0, o.y + dy)); if (drag.c.includes("s")) y1 = Math.max(y0 + M, Math.min(cv.height, o.y + o.h + dy));
      r = {x: x0, y: y0, w: x1 - x0, h: y1 - y0};
    }
    draw();
  });
  st.addEventListener("pointerup", () => drag = null); st.addEventListener("pointercancel", () => drag = null);
  ov.addEventListener("click", async e => {
    const b = e.target.closest("[data-mpc]"); if (!b) return; const a = b.dataset.mpc;
    if (a === "rot" || a === "rotl"){   // turn the picture a quarter (right or left) and start the box over
      const src = img.naturalWidth ? (() => { const c = document.createElement("canvas"); c.width = W; c.height = H; c.getContext("2d").drawImage(img, 0, 0); return c; })() : img;
      ov.remove(); let box = null;
      const t = turnCanvas(src, a === "rotl" ? 270 : 90);
      try { const det = kind === "cinfo" ? photoCharInfoFind(t) : kind === "gear" ? null : await statWindow(t); if (det && det.good && det.box && det.canvas === t) box = det.box; } catch(err){}
      if (!box && kind === "gear"){ try { box = tipRegion(t); } catch(err){} }
      return photoCrop(t, done, kind, Object.assign({}, opt, {box})); }
    ov.remove();
    if (a === "cancel"){ if (opt.check) done(null); return; }
    const sx = a === "all" ? 0 : r.x / k, sy = a === "all" ? 0 : r.y / k, sw = a === "all" ? W : r.w / k, sh = a === "all" ? H : r.h / k;
    done(shrinkCanvas(img, sx, sy, sw, sh, a === "all" ? 2200 : 1600));
  });
}
/* cut out (sx,sy,sw,sh) and scale it down in halving steps (sharper than one big jump) until the long side fits */
/* a phone photo of a screen shows the screen's pixel grid (dots / lines every few photo pixels); shrinking it turns that
   grid into moiré waves. Find the grid's spacing across and down (the strongest repeat in the brightness), then average
   over exactly one grid cell: that wipes the pattern out but keeps the screen's own pixels (the text) apart.
   A screenshot has no such repeat and comes back unchanged. */
function screenPeriod(L, W, H, across){
  const n = across ? W : H, m = across ? H : W, lines = Math.min(160, m), maxLag = Math.min(24, n >> 3);
  if (maxLag < 3) return 0;
  const R = new Float64Array(maxLag + 1); let R0 = 0;
  const d = new Float32Array(n);
  for (let li = 0; li < lines; li++){
    const o = Math.floor((li + 0.5) * m / lines);
    for (let i = 0; i < n - 1; i++){ const a = across ? L[o * W + i] : L[i * W + o], b = across ? L[o * W + i + 1] : L[(i + 1) * W + o]; d[i] = b - a; }
    for (let i = 0; i < n - 1; i++) R0 += d[i] * d[i];
    for (let lag = 2; lag <= maxLag; lag++){ let s = 0; for (let i = 0; i + lag < n - 1; i++) s += d[i] * d[i + lag]; R[lag] += s; }
  }
  if (!R0) return 0;
  // the first clear peak: higher than its neighbours and a good part of the signal (a grid repeats very regularly)
  let best = 0, bv = 0.18;
  for (let lag = 2; lag < maxLag; lag++){ const v = R[lag] / R0; if (v > bv && v >= R[lag - 1] / R0 && v >= R[lag + 1] / R0){ best = lag; bv = v; break; } }
  if (!best) return 0;
  // sub-pixel spacing from the peak's neighbours (a grid of 4.6 photo pixels is common)
  const a = R[best - 1], b = R[best], c = R[best + 1], den = a - 2 * b + c;
  return best + (den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / den)) : 0);
}
function descreen(c){
  const W = c.width, H = c.height; if (W < 400 || H < 400 || W * H > 16e6 || window.__noDescreen) return c;
  const x = c.getContext("2d", {willReadFrequently:true}), id = x.getImageData(0, 0, W, H), D = id.data, L = new Float32Array(W * H);
  for (let i = 0, p = 0; p < W * H; p++, i += 4) L[p] = 0.3 * D[i] + 0.59 * D[i + 1] + 0.11 * D[i + 2];
  const px = screenPeriod(L, W, H, true), py = screenPeriod(L, W, H, false);
  c.__grid = [px, py]; if (!px && !py) return c;
  // a box exactly one grid cell wide (fractional edges weighted), across then down, on all three colours
  const box = (src, dst, len, n, stride, count, step) => {
    // running sum over a window of len pixels (the two edge pixels weighted by the fraction), edges clamped
    const r = len / 2, ri = Math.floor(r), fr = r - ri, w = 2 * ri + 1 + 2 * fr, at = (base, q) => src[base + Math.min(n - 1, Math.max(0, q)) * stride];
    for (let k = 0; k < count; k++){ const base = k * step; let s = 0;
      for (let j = -ri; j <= ri; j++) s += at(base, j);
      for (let i = 0; i < n; i++){
        dst[base + i * stride] = (s + fr * (at(base, i - ri - 1) + at(base, i + ri + 1))) / w;
        s += at(base, i + ri + 1) - at(base, i - ri); } } };
  const ch = [new Float32Array(W * H), new Float32Array(W * H), new Float32Array(W * H)], tmp = new Float32Array(W * H);
  for (let p = 0, i = 0; p < W * H; p++, i += 4){ ch[0][p] = D[i]; ch[1][p] = D[i + 1]; ch[2][p] = D[i + 2]; }
  for (const C of ch){
    if (px >= 2){ box(C, tmp, px, W, 1, H, W); C.set(tmp); }
    if (py >= 2){ box(C, tmp, py, H, W, W, 1); C.set(tmp); }
  }
  for (let p = 0, i = 0; p < W * H; p++, i += 4){ D[i] = ch[0][p]; D[i + 1] = ch[1][p]; D[i + 2] = ch[2][p]; }
  const o = document.createElement("canvas"); o.width = W; o.height = H; o.getContext("2d").putImageData(id, 0, 0); o.__grid = c.__grid; return o;
}
window.__shrink = (...a) => shrinkCanvas(...a);
function shrinkCanvas(img, sx, sy, sw, sh, maxSide){
  let c = document.createElement("canvas"); c.width = Math.round(sw); c.height = Math.round(sh);
  c.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  // a big photo (the camera's own picture, one from the gallery) that will be shrunk: take the screen's grid out first
  if (Math.max(c.width, c.height) > maxSide * 1.3 && maxSide >= 1200) c = descreen(c);
  while (Math.max(c.width, c.height) > maxSide){
    const f = Math.max(.5, maxSide / Math.max(c.width, c.height)), n = document.createElement("canvas");
    n.width = Math.round(c.width * f); n.height = Math.round(c.height * f);
    const x = n.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, n.width, n.height); c = n;
  }
  return c;
}

/* ---------- camera scanner for gear: live (reads every second) or photo-by-photo, all in one go ---------- */
/* the stat window with the camera: it looks for the window by itself (the coloured label columns), takes the picture
   when the whole window is in view and the phone is still, then you check the picture (and the box around it) */
/* turn a canvas by a quarter turn (90/180/270): a phone held sideways or upside down */
function turnCanvas(c, deg){
  if (!deg) return c; const o = document.createElement("canvas"), q = deg % 180 !== 0; o.width = q ? c.height : c.width; o.height = q ? c.width : c.height;
  const x = o.getContext("2d", {willReadFrequently:true}); x.translate(o.width / 2, o.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return o;
}
/* the camera's guide box in the shape of what you scan: the CHARACTER STAT window with its DETAIL panel next to it
   (an L-shaped outline, the label columns shown faintly), or an item tooltip. The box is as big as fits on the screen,
   with the window's own proportions, so the window fills it when it lines up */
const CAM_SHAPES = {
  // Niels's box (12 Dec): one plain rectangle around the whole window with its DETAIL panel. Line the corners up with the
  // window's top-left (CHARACTER STAT) and the DETAIL panel's bottom-right (the ← icon) and it fits; nothing is greyed out
  stat:{w:736, h:562, svg:`<path class="cfol" d="M10 0H726Q736 0 736 10V552Q736 562 726 562H10Q0 562 0 552V10Q0 0 10 0Z"/>
    <g class="cfcol"><rect x="16" y="65" width="95" height="266" fill="#d94c8a"/><rect x="16" y="349" width="95" height="138" fill="#b8c440"/><rect x="388" y="137" width="120" height="360" fill="#5a88b6"/></g>`},
  gear:{w:235, h:300, svg:`<path class="cfol" d="M8 0H227Q235 0 235 8V292Q235 300 227 300H8Q0 300 0 292V8Q0 0 8 0Z"/>`}
};
/* the camera picture under the box: paint what lies outside the window's shape (the game behind it, sky that looks like a
   blue label) a flat grey, so only the window itself is looked at */
function camMask(c, kind, pad){
  const sh = CAM_SHAPES[kind]; if (!sh || !sh.out || !c) return c;
  // pad: the picture reaches a bit past the outline on each side [left, top, right, bottom] (px): a window that's a little
  // off still is whole in it. The parts outside the shape stay grey, out to the picture's edge where they touch the outline's
  const [l, t, r, b] = pad || [0, 0, 0, 0], iw = c.width - l - r, ih = c.height - t - b;
  const x = c.getContext("2d"), kx = iw / sh.w, ky = ih / sh.h; x.fillStyle = "#808080";
  for (const [a, y0, w, h] of sh.out){ let X0 = l + a * kx, Y0 = t + y0 * ky, X1 = l + (a + w) * kx, Y1 = t + (y0 + h) * ky;
    if (a + w >= sh.w) X1 = c.width; if (y0 <= 0) Y0 = 0; if (y0 + h >= sh.h) Y1 = c.height; x.fillRect(X0, Y0, X1 - X0, Y1 - Y0); }
  return c;
}
function camShape(frame, kind){
  const sh = CAM_SHAPES[kind]; if (!sh) return () => {};
  frame.classList.add("shaped");
  frame.insertAdjacentHTML("afterbegin", `<svg class="cfshape" viewBox="0 0 ${sh.w} ${sh.h}" preserveAspectRatio="none" aria-hidden="true">${sh.svg}</svg>`);
  const fit = () => {
    // the room the stylesheet gives the box, then the biggest box with the window's proportions in its middle
    ["left", "top", "width", "height", "right", "bottom"].forEach(k => frame.style.removeProperty(k));
    const r = frame.getBoundingClientRect(), par = frame.offsetParent ? frame.offsetParent.getBoundingClientRect() : {left:0, top:0};
    if (!r.width || !r.height) return;
    const a = sh.w / sh.h, w = Math.min(r.width, r.height * a), h = w / a;
    Object.assign(frame.style, {left:(r.left - par.left + (r.width - w) / 2) + "px", top:(r.top - par.top + (r.height - h) / 2) + "px", width:w + "px", height:h + "px", right:"auto", bottom:"auto"});
  };
  requestAnimationFrame(fit); addEventListener("resize", fit);
  return () => removeEventListener("resize", fit);
}
/* how sharp a photo is: the spread of its edges (variance of the Laplacian) on a small grey copy. Only compared between
   photos of the same scan, so the scale doesn't matter */
function camSharpness(c){
  const k = Math.min(1, 480 / c.width), w = Math.max(8, Math.round(c.width * k)), h = Math.max(8, Math.round(c.height * k));
  const t = document.createElement("canvas"); t.width = w; t.height = h; const x = t.getContext("2d", {willReadFrequently:true}); x.drawImage(c, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, g = new Float32Array(w * h); for (let i = 0; i < w * h; i++) g[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let xx = 1; xx < w - 1; xx++){ const i = y * w + xx, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]; s += l; s2 += l * l; n++; }
  return n ? s2 / n - (s / n) * (s / n) : 0;
}
/* the phone paused the camera (another app, screen off): the picture freezes and the scan hangs. Notice it — the page
   comes back into view, the camera track ended or was muted, or the video stopped moving — and offer a restart in the
   middle of the screen */
/* a scanner on the phone only closes with its ✕: the back gesture / back button (easy to hit by tapping along the edge of
   the screen) asks first instead of leaving the scan */
function camGuard(ov, close){
  try { history.pushState({gcam:1}, ""); } catch(e){}
  const ask = () => { if (!ov.isConnected || ov.querySelector(".gcask")) return;
    const d = document.createElement("div"); d.className = "gcask";
    d.innerHTML = `<div><b>Stop scanning?</b><small>What you scanned so far is lost.</small><span><button type="button" class="btn primary" data-ask="keep">Keep scanning</button><button type="button" class="btn" data-ask="stop">Stop</button></span></div>`;
    d.addEventListener("click", e => { e.stopPropagation(); const b = e.target.closest("[data-ask]"); if (!b) return; d.remove(); if (b.dataset.ask === "stop") close(); }); ov.appendChild(d); };
  const pop = () => { if (!ov.isConnected) return done(); try { history.pushState({gcam:1}, ""); } catch(e){} ask(); };
  addEventListener("popstate", pop);
  const done = () => removeEventListener("popstate", pop);   // the extra history entry stays: a later back just steps over it
  return {ask, done};
}
function camWatch(ov, v, getStream, restart){
  let lastT = -1, still = 0, shown = false;
  const show = () => { if (shown || !ov.isConnected) return; shown = true;
    const d = document.createElement("div"); d.className = "gcpause";
    d.innerHTML = `<button type="button" class="btn primary"><b>⏸ Camera paused</b><small>You've been away — tap to restart</small></button>`;
    d.addEventListener("click", e => { e.stopPropagation(); stopWatch(); restart(); }); ov.appendChild(d); };
  const check = () => { if (!ov.isConnected) return stopWatch(); const st = getStream(); if (!st || shown) return;   // camera off on purpose (reading): nothing to watch
    const tr = st.getVideoTracks()[0];
    if (!tr || tr.readyState === "ended" || tr.muted || v.paused){ show(); return; }
    if (v.currentTime === lastT){ if (++still >= 3) show(); } else { still = 0; lastT = v.currentTime; } };
  const vis = () => { if (document.visibilityState === "visible") setTimeout(check, 700); else { lastT = -1; still = 0; } };
  const iv = setInterval(check, 1000); document.addEventListener("visibilitychange", vis);
  const stopWatch = () => { clearInterval(iv); document.removeEventListener("visibilitychange", vis); };
  return stopWatch;
}
/* 🐞 debug photos (test site; Niels 24 Dec): only photos, nothing is read on the phone. Take them with the shutter button and/or
   add them from the gallery (many at once); Done sends them all to the debug repo, 4 per report (the relay takes 8 MB / 8 photos).
   The training reads them later on GitHub (src/train/statrec): the values most photos of one series agree on become the labels */
function dbgCam(){
  const MAX = 80, PER = 4, photos = [], series = Math.random().toString(36).slice(2, 10);
  const ov = document.createElement("div"); ov.className = "gcam scam dbgm";
  ov.innerHTML = `<video playsinline autoplay muted></video>
    <div class="gctop"><button type="button" class="btn small" data-dc="close" aria-label="Close">✕</button><b class="gcstate">🐞 Debug photos</b><b class="gccount">0 photos</b><button type="button" class="btn small go" data-dc="done" disabled>Done</button></div>
    <div class="gcguide"><b>Tap the button for a photo</b><small>Or add photos from your gallery · Done sends them</small></div>
    <div class="gcbot"><label class="btn small dcgal">🖼 Add<input type="file" accept="image/*" multiple hidden></label><button type="button" class="gcshut on" data-dc="shut" aria-label="Take a photo"></button><span class="dcgal" aria-hidden="true"></span></div>`;
  document.body.appendChild(ov);
  const v = ov.querySelector("video"), guide = ov.querySelector(".gcguide"), cnt = ov.querySelector(".gccount"), done = ov.querySelector('[data-dc="done"]');
  const say = (big, small) => { guide.innerHTML = `<b>${esc(big)}</b>${small ? `<small>${esc(small)}</small>` : ""}`; };
  let stream = null, closed = false, sending = false, busy = 0;
  const camOff = () => { try { stream && stream.getTracks().forEach(t => t.stop()); } catch(e){} stream = null; };
  const stop = () => { closed = true; camOff(); ov.remove(); guard.done(); };
  const guard = camGuard(ov, () => { if (!sending) stop(); });
  const shown = () => { const n = photos.length; cnt.textContent = n + (n === 1 ? " photo" : " photos"); done.disabled = !n || !!busy; };
  // every photo is kept as a JPEG of at most 2400 px (50 full pictures would fill a phone's memory)
  const keep = async src => { const c = shrinkCanvas(src, 0, 0, src.videoWidth || src.width, src.videoHeight || src.height, 2400);
    const b = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.9)); if (b && photos.length < MAX) photos.push(b); shown(); };
  navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}, width:{ideal:3840}, height:{ideal:2160}}, audio:false})
    .then(st => { if (closed){ st.getTracks().forEach(t => t.stop()); return; } stream = st; v.srcObject = st; v.play().catch(() => {}); })
    .catch(e => say("Couldn't open the camera", "You can still add photos from your gallery."));
  async function shoot(){
    if (!stream || !v.videoWidth || photos.length >= MAX) return; busy++; shown();
    try { navigator.vibrate && navigator.vibrate(30); } catch(e){}
    ov.classList.add("flash"); setTimeout(() => ov.classList.remove("flash"), 140);
    let src = v;   // a real photo where the phone allows it (more pixels than the video), else the video frame
    try { const tr = stream.getVideoTracks()[0]; if (window.ImageCapture && tr){ src = await createImageBitmap(await Promise.race([new ImageCapture(tr).takePhoto(), new Promise((ok, no) => setTimeout(no, 3000))])); } } catch(e){ src = v; }
    try { await keep(src); } catch(e){} if (src !== v) try { src.close(); } catch(e){}
    busy--; shown(); if (photos.length >= MAX) say(`That's the most (${MAX})`, "Tap Done to send them");
  }
  async function gallery(files){
    busy++; shown(); let i = 0;
    for (const f of files){ if (closed || photos.length >= MAX) break; i++; say(`Adding photo ${i} of ${files.length}…`, "");
      try { const bm = await createImageBitmap(f, {imageOrientation:"from-image"}); await keep(bm); bm.close(); } catch(e){} }
    busy--; shown(); say("Tap the button for a photo", "Or add more from your gallery · Done sends them");
  }
  async function send(){
    sending = true; camOff(); ov.classList.add("camoff"); ov.querySelectorAll(".gcbot, [data-dc]").forEach(x => { if (x.dataset.dc !== "close") x.style.visibility = "hidden"; });
    const parts = Math.ceil(photos.length / PER), who = (typeof S !== "undefined" && S.charName) || "";
    const b64 = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => ok(""); r.readAsDataURL(b); });
    for (let i = 0; i < parts; i++){
      if (closed) return; say(`Sending… ${i + 1} of ${parts}`, `${photos.length} photos · keep this page open`);
      const pics = (await Promise.all(photos.slice(i * PER, i * PER + PER).map(b64))).filter(Boolean);
      const data = {when:new Date().toISOString(), source:"camera", debugMode:true, photoOnly:true, series, part:`${i + 1}/${parts}`, session:scanSession(true),
        discord:typeof dbgUser === "function" ? dbgUser() : undefined, ua:navigator.userAgent, form:{name:who}, photos:pics.map((p, j) => ({file:`photo-${j + 1}.jpg`}))};
      let ok = false;
      for (let t = 0; t < 3 && !ok; t++){ try { const r = await fetch(DBG_RELAY, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({data, photos:pics})});
        const j = await r.json().catch(() => ({})); ok = r.ok && j.ok; } catch(e){} if (!ok) await new Promise(q => setTimeout(q, 1500)); }
      if (!ok){ say(`Couldn't send part ${i + 1} of ${parts}`, "Check your connection and try again"); sending = false; return; }
    }
    toast(`🐞 ${photos.length} debug photos sent`); sending = false; stop();
  }
  ov.addEventListener("click", e => { const b = e.target.closest("[data-dc]"); if (!b) return;
    if (b.dataset.dc === "close" && !sending) stop();
    if (b.dataset.dc === "shut") shoot();
    if (b.dataset.dc === "done" && photos.length && !busy && !sending) send(); });
  ov.querySelector('input[type="file"]').addEventListener("change", e => { const f = [...e.target.files]; e.target.value = ""; if (f.length) gallery(f); });
}
// what a value in the stat window can be
const STAT_RANGE = {level:[1, 200], str:[4, 999], dex:[4, 999], int:[4, 999], luk:[4, 999], hp:[1, 99999], maxHp:[50, 99999], mp:[1, 99999], maxMp:[5, 99999], expPct:[0, 99], fame:[-999, 9999],
    attackMin:[1, 9999], attackMax:[1, 9999], wdef:[0, 3000], magic:[0, 2000], mdef:[0, 3000], accuracy:[0, 999], evasion:[0, 999], critRate:[0, 100], critDamage:[100, 400], speed:[100, 140], jump:[100, 123]};
function statCam(kind){
  if (kind === "statdbg") return dbgCam();   // debug photos: only photos, nothing read here
  // Niels (23 Dec), test site: "statdbg" = photos of the stat window only, as many as you like; Done → read, check, and all
  // photos with the checked values go to the debug repo (training material for the stat model, src/train/statrec)
  const dbgM = kind === "statdbg"; if (dbgM) kind = "stat";
  // Niels (23 Dec): in debug mode you take the photos yourself with the shutter button; the automatic photos are paused
  // (DBG_AUTO = true brings them back)
  const DBG_AUTO = false;
  let dbgDone = false, dbgCap = false, shutOk = null;
  const manualDbg = dbgM && !DBG_AUTO;
  const blobPic = async (x, max) => { const bm = await createImageBitmap(x.blob); const c = shrinkCanvas(bm, 0, 0, bm.width, bm.height, max || 2200); try { bm.close(); } catch(e){} return c; };
  const ci = kind === "cinfo", detect = ci ? photoCharInfoFind : statWindow, WN = ci ? "CHARACTER INFO" : "CHARACTER STAT";
  const ov = document.createElement("div"); ov.className = "gcam scam" + (dbgM && !DBG_AUTO ? " dbgm" : "");
  ov.innerHTML = `<video playsinline autoplay muted></video>
    <div class="gcframe"><canvas class="gcdbg"></canvas>${ci ? "" : camNums()}</div>
    <div class="gctop"><button type="button" class="btn small" data-sc="close" aria-label="Close">✕</button>${dbgM ? `<b class="gcstate">🐞 Debug photos</b><b class="gccount">0 photos</b><button type="button" class="btn small go" data-sc="done">Done</button>` : ""}</div>
    ${dbgM && !DBG_AUTO ? `<div class="gcbot"><button type="button" class="gcshut on" data-sc="shut" aria-label="Take a photo"></button></div>` : ""}
    <div class="gcguide"><b>Point at your ${WN} window</b><small>${ci ? "Double-click your character in MapleStory" : "Open it with DETAIL in MapleStory"}</small></div>
    ${ci ? `<div class="gchint">Hold your phone steady — the photo is taken by itself.</div>` : ""}`;
  document.body.appendChild(ov);
  const v = ov.querySelector("video"), frame = ov.querySelector(".gcframe"), guide = ov.querySelector(".gcguide"), dbg = ov.querySelector(".gcdbg");
  const unshape = camShape(frame, ci ? "" : "stat");
  // the readers load while you aim (on a phone the cell reader starts on its first cell otherwise)
  try { (TESS.state === "ready" ? Promise.resolve() : tessStart()).then(() => { if (TESS.mode === "paddle" && typeof pdTessWorker === "function") { pdTessWorker().catch(() => {}); pdTessWorker("mscw").catch(() => {}); } }); } catch(e){}
  let stream = null, timer = 0, busy = false, paused = false, steady = 0, lastBox = null, rot = 0, miss = 0, lookN = 0, raf = 0;
  const say = (state, big, small) => { frame.classList.toggle("good", state === "good"); frame.classList.toggle("bad", state === "bad");
    guide.className = "gcguide " + state; guide.innerHTML = `<b>${big}</b>${small ? `<small>${small}</small>` : ""}`; };
  let closed = false;
  // the camera off (the photos are taken): the reading goes on behind the card
  const camOff = () => { clearInterval(timer); cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; try { v.srcObject = null; } catch(e){} };
  const stop = () => { closed = true; unshape(); camOff(); ov.remove(); unwatch(); guard.done(); };
  const guard = camGuard(ov, () => stop());
  const unwatch = camWatch(ov, v, () => stream, () => { stop(); statCam(kind); });
  // the stat window's small digits need pixels: ask for 4K video (phones that can't give it take the best they have)
  const big = ci ? {width:{ideal:1920}, height:{ideal:1080}} : {width:{ideal:3840}, height:{ideal:2160}};
  navigator.mediaDevices.getUserMedia({video:Object.assign({facingMode:{ideal:"environment"}}, big), audio:false})
    .then(st => { stream = st; v.srcObject = st; v.play().catch(() => {}); timer = setInterval(tick, 420); })
    .catch(e => say("bad", "Couldn't open the camera", `${esc(e && e.name || "blocked")} — allow camera access for this site, or use "From gallery".`));
  // the part of the video under the guide box, and a margin around it (PADF of its size on each side, as far as the video
  // goes): the window doesn't have to sit exactly in the outline
  const PADF = ci ? 0 : 0.03;   // the window is always somewhere inside the outline (Niels): only a hair of margin
  const area = () => {
    const vr = v.getBoundingClientRect(), fr = frame.getBoundingClientRect();
    const k = Math.max(vr.width / v.videoWidth, vr.height / v.videoHeight), ox = (vr.width - v.videoWidth * k) / 2, oy = (vr.height - v.videoHeight * k) / 2;
    const fx = (fr.left - vr.left - ox) / k, fy = (fr.top - vr.top - oy) / k, fw = fr.width / k, fh = fr.height / k;
    const sx = Math.max(0, fx - fw * PADF), sy = Math.max(0, fy - fh * PADF), ex = Math.min(v.videoWidth, fx + fw * (1 + PADF)), ey = Math.min(v.videoHeight, fy + fh * (1 + PADF));
    return {sx, sy, sw:ex - sx, sh:ey - sy, pad:[Math.max(0, fx - sx), Math.max(0, fy - sy), Math.max(0, ex - fx - fw), Math.max(0, ey - fy - fh)]};
  };
  if (window.__camTest) window.__camTest = {grab: m => grab(m), detect: c => detect(c)};   // test hook
  const masked = (g, a, kk) => !ci && !rot ? camMask(g, "stat", a.pad.map(q => q * g.width / (a.sw * kk))) : g;
  // raw: no grey mask (the photos to read): the window only has to be roughly in the outline, so the mask's corner can lie
  // over a part of it (it hid the ATTACK row of a window held a bit high)
  const grab = (max, raw) => {
    if (!v.videoWidth) return null;
    const a = area(), g = shrinkCanvas(v, a.sx, a.sy, a.sw, a.sh, max); g.__pad = a.pad.map(q => q * g.width / a.sw); return raw ? g : masked(g, a, 1);
  };
  // the sharpest picture we can get: a real photo at full resolution where the browser allows it, else the video frame
  const sharp = async () => {
    const vid = grab(2400, true);
    try {
      const tr = stream && stream.getVideoTracks()[0];
      if (window.ImageCapture && tr && v.videoWidth){
        const bm = await createImageBitmap(await Promise.race([new ImageCapture(tr).takePhoto(), new Promise((ok, no) => setTimeout(no, 4000))]));
        const va = v.videoWidth / v.videoHeight, pa = bm.width / bm.height;
        const cw = pa > va ? bm.height * va : bm.width, ch = pa > va ? bm.height : bm.width / va, cx = (bm.width - cw) / 2, cy = (bm.height - ch) / 2, k = cw / v.videoWidth;
        const a = area(), ph = shrinkCanvas(bm, cx + a.sx * k, cy + a.sy * k, a.sw * k, a.sh * k, 3600);   // more room: the window may be well smaller than the outline
        if ((await detect(shrinkCanvas(turnCanvas(ph, rot), 0, 0, (rot % 180 ? ph.height : ph.width), (rot % 180 ? ph.width : ph.height), 720))).good) return ph;
      }
    } catch(e){}
    return vid;
  };
  // the window gets too few pixels from this video (the phone gave no 4K): a real camera photo has more
  let winFrac = 1;   // how much of the outline's width the window took, last time it was found
  const lowRes = () => { try { return !!window.ImageCapture && area().sw * winFrac < 1300; } catch(e){ return false; } };
  const check = async full => {
    paused = true; say("good", "📸 Got it!", "");
    const turned = turnCanvas(full, rot);
    let w = null; try { w = await detect(turned); } catch(e){}
    let pic = turned, box = null;
    if (w && w.box){ const b = w.box, m = Math.max(b.w, b.h) * 0.22, x0 = Math.max(0, b.x - m), y0 = Math.max(0, b.y - m), x1 = Math.min(w.canvas.width, b.x + b.w + m), y1 = Math.min(w.canvas.height, b.y + b.h + m);
      pic = photoBoxCut(w.canvas, {x:x0, y:y0, w:x1 - x0, h:y1 - y0}); box = {x:b.x - x0, y:b.y - y0, w:b.w, h:b.h}; }
    setTimeout(() => photoCrop(pic, cc => {
        if (!cc){ paused = false; steady = 0; lastBox = null; say("", `Point at your ${WN} window`, ""); return; }   // rejected: look again
        stop(); if (ci) handleCinfoPhoto(cc); else statFromImage(cc, cc.width, cc.height);
      }, ci ? "cinfo" : "stat", {check:true, box}), 200);
  };
  // debug lines: the labels it sees, drawn over the camera and eased from place to place so they don't jump around
  let shown = [], target = [], lost = 0, aimGood = false;
  // the lines stay up through a frame or two where the window isn't found (they'd blink otherwise); a fitted template counts.
  // Once the window is found (green) they stick: a new find only moves them when the window really moved, so a steady
  // phone gives steady lines — and they're green exactly when the window counts as found (the photos are taken then)
  // the window is always inside the outline (Niels): a find that pokes out of it is wrong (half a window can't be read)
  const inside = (w, src, tw, th) => {
    if (ci || !w || !(w.shape || w.box || w.ol)) return true;
    try { const ol = toView(Object.assign({}, w, {cells:[]}), src, tw, th)[0]; if (!ol || ol[0] !== 9) return true;
      const fr = frame.getBoundingClientRect(), mx = fr.width * 0.12, my = fr.height * 0.12;   // a little over the line is fine (the window filling the outline), half out is not
      return ol.slice(1).every(([x, y]) => x >= -mx && y >= -my && x <= fr.width + mx && y <= fr.height + my); } catch(e){ return true; } };
  const fence = (w, src, tw, th) => w && !w.at && !inside(w, src, tw, th) ? Object.assign({}, w, {good:false, shape:null, box:null, ol:null, cells:[], outside:true}) : w;
  const aim = (w, src, tw, th) => {
    if (w && w.good && aimGood && target.length && (w.held || !w.cells || !w.cells.length)){ lost = 0; return; }   // the same view as the last find: keep it
    if (w && (w.good || w.shape) && w.cells && w.cells.length){
      const nt = toView(w, src, tw, th), fr = frame.getBoundingClientRect();
      const moved = !aimGood || !w.good || !target.length || target[0][0] !== 9 || nt[0][0] !== 9 || nt[0].length !== target[0].length
        || nt[0].slice(1).some((p, i) => Math.hypot(p[0] - target[0][i + 1][0], p[1] - target[0][i + 1][1]) > fr.width * 0.012);   // coming a little closer already moves them (Niels, 29 Dec)
      if (moved) target = nt; aimGood = !!w.good; lost = 0;
    } else if (++lost > 6){ target = []; aimGood = false; } else if (lost > 2) aimGood = false; };   // a miss or two keeps it green (Niels: it let go too fast)
  const lit = n => camLit(ov, n), FAR = ["Too far away: the numbers are too small", `Come closer until the window ${ci ? "fills most of the box" : "nearly fills the outline"}.`];
  const draw = () => {
    raf = requestAnimationFrame(draw);
    const fr = frame.getBoundingClientRect(); if (dbg.width !== Math.round(fr.width)) { dbg.width = Math.round(fr.width); dbg.height = Math.round(fr.height); }
    const x = dbg.getContext("2d"); x.clearRect(0, 0, dbg.width, dbg.height);
    if (shown.length !== target.length || shown.some((q, i) => q.length !== target[i].length)) shown = target.map(t => t.map(p => p.slice ? p.slice() : p));
    shown.forEach((q, i) => { const t = target[i]; if (!t || t.length !== q.length) return; for (let j = 1; j < q.length; j++){ q[j][0] += (t[j][0] - q[j][0]) * 0.25; q[j][1] += (t[j][1] - q[j][1]) * 0.25; }
      // one grid that only changes colour: white while looking, green once the window is found (the photos are taken then)
      x.strokeStyle = aimGood ? (q[0] === 9 ? "rgba(34,197,94,.98)" : "rgba(34,197,94,.6)") : (q[0] === 9 ? "rgba(255,255,255,.85)" : "rgba(255,255,255,.5)");
      x.lineWidth = q[0] === 9 ? 4 : 1.5; x.setLineDash([]); x.beginPath(); x.moveTo(q[1][0], q[1][1]); for (let j = 2; j < q.length; j++) x.lineTo(q[j][0], q[j][1]); x.closePath(); x.stroke(); });
  };
  raf = requestAnimationFrame(draw);
  // label boxes (on the straightened, quarter-turned picture) back onto the camera view
  const toView = (w, small, turnedW, turnedH) => {
    const pd = small.__pad || [0, 0, 0, 0], fr = frame.getBoundingClientRect(), k = fr.width / Math.max(1, small.width - pd[0] - pd[2]), a = (w.ang || 0) * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), cr = w.canvas;
    const r = -rot * Math.PI / 180, cr2 = Math.cos(r), sr2 = Math.sin(r);
    const back = (px, py) => { let X = px - cr.width / 2, Y = py - cr.height / 2; let x1 = X * cs - Y * sn + turnedW / 2, y1 = X * sn + Y * cs + turnedH / 2;   // undo the straightening
      X = x1 - turnedW / 2; Y = y1 - turnedH / 2; return [(X * cr2 - Y * sr2 + small.width / 2 - pd[0]) * k, (X * sr2 + Y * cr2 + small.height / 2 - pd[1]) * k]; };   // undo the quarter turn
    const cells = (w.cells || []).map(([kk, x0, y0, x1, y1]) => [kk, back(x0, y0), back(x1, y0), back(x1, y1), back(x0, y1)]);
    if (w.shape) cells.unshift([9, ...w.shape.map(([px, py]) => back(px, py))]);   // the window's outline, in its own shape
    else if (w.box || w.ol){ const b = w.ol || w.box; cells.unshift([9, back(b.x, b.y), back(b.x + b.w, b.y), back(b.x + b.w, b.y + b.h), back(b.x, b.y + b.h)]); }   // the window's outline
    return cells;
  };
  // once the window is found it stays found: a frame where it isn't (the hand shakes a little, a blink of glare) keeps the
  // last find as long as the picture hardly changed — only a real move lets go
  let lock = null;
  const sig = c => { const t = document.createElement("canvas"); t.width = 24; t.height = 18; const x = t.getContext("2d", {willReadFrequently:true}); x.drawImage(c, 0, 0, 24, 18);
    const d = x.getImageData(0, 0, 24, 18).data, o = new Float32Array(24 * 18); for (let i = 0; i < o.length; i++) o[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; return o; };
  const held = (w, c) => {
    if (ci) return w;
    if (w && w.at && !w.good) return w;   // the model sees what is wrong: say that
    if (w && w.good){ lock = {w, sig:sig(c), t:Date.now(), W:c.width, H:c.height}; return w; }
    // only a moment (the trained model finds the window in nearly every frame): old lines would show a place that's no longer right
    if (!lock || Date.now() - lock.t > 1500 || c.width !== lock.W || c.height !== lock.H) return w;
    const s2 = sig(c); let dsum = 0; for (let i = 0; i < s2.length; i++) dsum += Math.abs(s2[i] - lock.sig[i]);
    if (dsum / s2.length > 16) { lock = null; return w; }   // the picture changed a lot: really moved
    // the same view: the last find, on this frame (when it wasn't turned straight, its own straightened frame)
    return Object.assign({}, lock.w, {canvas:Math.abs(lock.w.ang || 0) < 0.6 ? c : lock.w.canvas, held:true}); };
  // where is the window in the live picture now? The green lines follow
  const look = async () => { const small = grab(720); if (!small) return null;
    const turned = turnCanvas(small, rot), real = fence(await detect(turned), small, turned.width, turned.height), w = held(real, turned);
    aim(w, small, turned.width, turned.height); return {turned, real, w}; };
  async function tick(){
    if (busy || paused || !stream) return;
    if (dbgM && !DBG_AUTO){ paused = true; return multiRead(); }   // the shutter button takes the photos: no waiting for the window
    busy = true;
    try {
      const lk = await look(); if (!lk) return;
      const {turned, real, w} = lk;
      if (w.good && w.box) winFrac = w.box.w / turned.width;
      const far = w.good && w.box && w.box.w < turned.width * (ci ? 0.5 : 0.35);   // big enough to read; it doesn't have to fill the outline, smaller is fine
      const still = real.good && w.good && !far && lastBox && Math.abs(w.box.x - lastBox.x) < turned.width * 0.08 && Math.abs(w.box.y - lastBox.y) < turned.height * 0.08 && Math.abs(w.box.w - lastBox.w) < turned.width * 0.08;
      lastBox = real.good && !far ? w.box : (w.good && !far ? lastBox : null); steady = still ? steady + 1 : w.held ? steady : 0;   // the photos start only after two frames that found it themselves
      if (w.good || w.near || !ci) miss = 0; else if (++miss >= 2){ miss = 0; rot = [0, 90, 270, 180][([0, 90, 270, 180].indexOf(rot) + 1) % 4]; }   // nothing: maybe the phone is sideways / upside down (CHARACTER INFO only: the stat window is always read upright)
      if (w.why) say("bad", ...w.why);
      else if (w.good && !far) say("good", steady ? "Hold still…" : "Found it — hold still", rot ? `Your phone is ${rot === 180 ? "upside down" : "sideways"} — that's fine, I turn the picture.` : "");
      else if (far) say("bad", ...FAR);
      else if (!ci && !w.good && w.cells.length && statFault(turned, w) === "bright") say("bad", "Too bright", "Dim your screen or tilt your phone a little.");   // washed-out labels: the window isn't found at all
      else if (w.near) say("bad", "Keep the whole window inside the box", "Part of it is outside the box.");
      else if (!ci && ++lookN > 7) say("bad", "I don't see your CHARACTER STAT window", "Open it with DETAIL, hold your phone straight in front of it and get all of it inside the outline.");   // 3 seconds nothing
      else say("", `Point at your ${WN} window`, ci ? "Double-click your character in MapleStory" : "Open it with DETAIL in MapleStory");
      if (w.good || w.why) lookN = 0;
      if (steady >= 1){ try { navigator.vibrate && navigator.vibrate(40); } catch(e){} paused = true;
        if (!ci){ busy = false; return multiRead(); }
        const full = await sharp(); if (full) check(full); else paused = false; }
    } catch(e){} finally { busy = false; }
  }
  /* the stat window: several photos, each read on its own; a value counts once two photos agree on it. Meanwhile a card in
     the window's shape shows every field loading, and fills a field in as soon as it is sure */
  const FIELDS = {pink:[["name","Name"],["job","Job"],["level","Level"],["hp","HP"],["mp","MP"],["exp","EXP."],["fame","Fame"]],
    kh:[["str","STR"],["dex","DEX"],["int","INT"],["luk","LUK"]],
    blue:[["attack","Attack"],["wdef","Weapon Def."],["magic","Magic"],["mdef","Magic Def."],["accuracy","Accuracy"],["evasion","Evasion"],["critRate","Crit. Rate"],["critDamage","Crit. Damage"],["speed","Speed"],["jump","Jump"]]};
  const show = (k, v) => k === "hp" ? `${v.hp}/${v.maxHp}` : k === "mp" ? `${v.mp}/${v.maxMp}` : k === "attack" ? `${v.attackMin} - ${v.attackMax}` : k === "exp" ? `${v.exp}${v.expPct !== undefined ? ` (${v.expPct}%)` : ""}`
    : ["str","dex","int","luk"].includes(k) ? `${v[k]}${v[k + "Base"] !== undefined ? ` (${v[k + "Base"]}+${v[k + "Bonus"]})` : ""}` : k === "job" ? (JOBS[v.job] ? JOBS[v.job].label : v.job)
    : ["critRate","critDamage","speed","jump"].includes(k) ? v[k] + "%" : String(v[k]);
  // which read keys make up one field (HP is "hp/maxHp", STR is "total (base+bonus)")
  const parts = k => k === "hp" ? ["hp","maxHp"] : k === "mp" ? ["mp","maxMp"] : k === "attack" ? ["attackMin","attackMax"] : k === "exp" ? ["exp","expPct"] : ["str","dex","int","luk"].includes(k) ? [k, k + "Base", k + "Bonus"] : [k];
  async function multiRead(){
    dbgCap = true;
    const card = document.createElement("div"); card.className = "scread";
    const col = (g, list) => `<div class="scrcol ${g}">${list.map(([k, l]) => `<div class="scrrow" data-f="${k}"><span class="scrlab">${l}</span><span class="scrval"><i class="scrspin"></i></span></div>`).join("")}</div>`;
    card.innerHTML = `<div class="scrwin">${col("pink", FIELDS.pink)}${col("kh", FIELDS.kh)}</div><div class="scrdet">${col("blue", FIELDS.blue)}</div>`;
    const votes = {}, sure = {}, keys = [...FIELDS.pink, ...FIELDS.kh, ...FIELDS.blue].map(f => f[0]);
    const pics = [], nameReads = [], nameRaw = [], nameGrey = [], nSure = () => keys.filter(k => sure[k]).length;
    const fill = (k, val) => { const cell = card.querySelector(`[data-f="${k}"] .scrval`); if (cell){ cell.textContent = show(k, val); cell.parentElement.classList.add("ok"); } };
    let src = 0;   // which photo is voting: two reads of the same photo are one vote
    const vote = (k, val, cmp) => { const key = JSON.stringify(cmp); const t = votes[k] = votes[k] || {}; t[key] = t[key] || {n:0, val, from:[]};
      if (t[key].from.includes(src)) return; t[key].from.push(src); t[key].n++;
      if (!sure[k] && t[key].n >= 2){ sure[k] = t[key].val; fill(k, t[key].val); } };
    const count = (pv, from) => { const v = pv.values; src = from;
      for (const k of keys){
        if (k === "name"){ if (pv.name && pv.name.length >= 3) nameReads.push(pv.name); ((pv.txt && pv.txt.nameReads) || []).forEach(r => r.length >= 3 && nameRaw.push(r)); ((pv.txt && pv.txt.nameGrey) || []).forEach(r => nameGrey.push(r)); continue; }
        if (k === "job"){ if (pv.job) vote(k, {job:pv.job}, pv.job); continue; }
        const ps = parts(k), needQ = k === "exp" || ["str","dex","int","luk"].includes(k) ? [ps[0]] : ps;
        if (needQ.some(q => v[q] === undefined)) continue;
        if (v[k + "Base"] !== undefined && v[k + "Base"] + v[k + "Bonus"] !== v[k]) continue;   // "385 (343+42)" must add up to count
        if (ps.some(q => v[q] !== undefined && STAT_RANGE[q] && (v[q] < STAT_RANGE[q][0] || v[q] > STAT_RANGE[q][1]))) continue;   // impossible numbers don't vote
        if ((k === "hp" || k === "mp") && v[ps[0]] > v[ps[1]]) continue;
        const val = {}; ps.forEach(q => { if (v[q] !== undefined) val[q] = v[q]; }); vote(k, val, ps.map(q => v[q]));
      } };
    // 1) CAM_PHOTOS sharp photos while you hold the phone on the window (a blurry one is taken again); each is read as soon as
    //    it's taken, one after the other, while the next photo is being made
    const N = CAM_PHOTOS, share = 45 / N, shots = []; let tries = 0, fault = null, queue = Promise.resolve();
    const status = () => `${nSure()} of ${keys.length} values sure`;
    // every cut-out the reader read and what it made of it, for the 🐞 report (training pairs: picture → text)
    const logged = async (pic, opt) => { window.__tessLog = []; let pv = null; try { pv = await photoStat(pic, opt); } catch(e){} const log = window.__tessLog || []; window.__tessLog = null; return {pv, log}; };
    const readPic = pic => { queue = queue.then(async () => { if (closed) return; const {pv, log} = await logged(pic, {fast:true});
      if (pv){ pics.push({pv, pic, log, n:Object.keys(pv.values).length, id:pics.length + 1}); count(pv, pics.length); }
      if (!stream && !closed) prog(share * pics.length, share * Math.min(N, pics.length + 1), status()); }); };
    // after the photos: one percentage for all the reading (Niels: instead of "photo 1, 2, 3"). Each step has its share
    // (the photos 45% together, the careful check 25%, the name 2 × 15%); within a step it creeps on so it never stands still
    let pDone = 0, pNext = 0, pShown = 0, pSub = "", pT = 0;
    const pShow = () => { if (closed){ clearInterval(pT); return; } const goal = pDone + (pNext - pDone) * 0.9; pShown = Math.max(pShown, pShown + (goal - pShown) * 0.12);
      say("good", `Reading… ${Math.min(100, Math.round(pShown))}%`, pSub); };
    const prog = (done, next, sub) => { pDone = Math.max(pDone, done); pNext = Math.max(pDone, next); if (sub !== undefined) pSub = sub; pShown = Math.max(pShown, pDone);
      if (!pT) pT = setInterval(pShow, 120); pShow(); };
    lit(0);
    // debug photos (Niels 23 Dec): plain photos of the whole camera picture on each tap, no window search; 25 to 50 of them, read one by one after Done
    const DBG_MAX = manualDbg ? 60 : 16;
    while (stream && (dbgM ? !dbgDone && shots.length < DBG_MAX : shots.length < N && tries < 14)){
      // a frame of the live video (a full camera photo freezes the preview on many phones while it's taken): the picture
      // stays live the whole time, so you can see what the camera sees if you moved away
      const manual = manualDbg;
      if (manual){ say("", shots.length ? "Tap the button for the next photo" : "Tap the button to take a photo", "Take 25 to 50 · Done when finished");
        await new Promise(ok => { shutOk = ok; }); shutOk = null; if (dbgDone || !stream) break;
        const ph = shrinkCanvas(v, 0, 0, v.videoWidth, v.videoHeight, 2400), blob = await new Promise(ok => ph.toBlob(ok, "image/jpeg", 0.92));
        if (!blob) continue; shots.push({blob, w:ph.width, h:ph.height, sh:0}); frame.classList.add("snap"); setTimeout(() => frame.classList.remove("snap"), 160);
        const n = shots.length; ov.querySelector(".gccount").textContent = n + (n === 1 ? " photo" : " photos"); continue; }
      const full = lowRes() ? await sharp() : grab(2400, true); if (!full || !stream) break;
      const turned = turnCanvas(full, rot); let w = null; try { w = fence(await detect(turned), full, turned.width, turned.height); } catch(e){}   // every photo its own perspective, never the last one's
      try { aim(w, full, turned.width, turned.height); } catch(e){}
      // window out of view (you moved away): wait for it, the live picture shows where it is
      if (w && w.good && w.box) winFrac = w.box.w / turned.width;
      if (!w || !w.good){ say("bad", ...(w && w.why || ["I don't see your CHARACTER STAT window", "Point your phone at it again."])); await new Promise(ok => setTimeout(ok, 250)); continue; }
      say("good", "📸 Hold still", ""); tries++;
      const b0 = w.box, m = Math.max(b0.w, b0.h) * 0.22, x0 = Math.max(0, b0.x - m), y0 = Math.max(0, b0.y - m), x1 = Math.min(w.canvas.width, b0.x + b0.w + m), y1 = Math.min(w.canvas.height, b0.y + b0.h + m);
      const pic = w.straight ? w.straight() : photoBoxCut(w.canvas, {x:x0, y:y0, w:x1 - x0, h:y1 - y0}), sh = camSharpness(pic), best = Math.max(0, ...shots.map(s => s.sh));
      if (!manual && shots.length && sh < best * 0.6){ say("bad", "Too blurry: your phone moved", "Hold still."); continue; }   // much softer than the best one: again
      if (!dbgM && (fault = statFault(pic, w))){ say("bad", ...(fault === "bright" ? ["Too bright: the numbers are washed out", "Dim your screen or tilt your phone a little."] : winFrac < 0.55 ? FAR : ["Too blurry to read the numbers", "Hold still, or move back a little so the camera can focus."])); await new Promise(ok => setTimeout(ok, 700)); continue; }
      shots.push({pic, sh});   // Niels (12 Dec): the photos straight after each other, the reading only starts when all are taken
      say("good", "📸 Hold still", ""); if (!dbgM){ lit(shots.length); const gap = new Promise(ok => setTimeout(ok, CAM_GAP)); if (shots.length < N) try { await look(); } catch(e){} await gap; }
      if (dbgM){ const n = shots.length; ov.querySelector(".gccount").textContent = n + (n === 1 ? " photo" : " photos");
        say("good", `📸 ${n} photo${n === 1 ? "" : "s"}`, n >= DBG_MAX ? "That's the most — reading now" : "Move or tilt a little for the next one · Done when finished");
        if (!manual) await new Promise(ok => setTimeout(ok, 900)); }
    }
    if (closed) return;
    // debug photos: the 3 sharpest are read for the check (reading all would take minutes); every photo is sent
    const toRead = manualDbg ? shots : dbgM ? shots.slice().sort((a, b) => b.sh - a.sh).slice(0, 3) : shots;
    const readBlob = x => { queue = queue.then(async () => { if (closed) return; let pv = null; try { pv = await photoStat(await blobPic(x), {fast:true}); } catch(e){}
      pics.push({pv:pv || {values:{}}, pic:null, blob:x.blob, w:x.w, h:x.h, log:[], n:pv ? Object.keys(pv.values).length : 0, id:pics.length + 1}); if (pv) count(pv, pics.length);
      const d = pics.length, N2 = shots.length; if (!closed) prog(90 * d / N2, 90 * Math.min(N2, d + 1) / N2, `Photo ${d} of ${N2} · ${status()}`); }); };
    if (shots.length){ try { navigator.vibrate && navigator.vibrate(60); } catch(e){} toRead.forEach(x => manualDbg ? readBlob(x) : readPic(x.pic)); }
    if (!shots.length && dbgM && dbgDone){ stop(); return; }   // Done before any photo: just close
    if (!shots.length){ card.remove(); frame.classList.remove("reading"); paused = false; steady = 0; lastBox = null; say("bad", fault === "bright" ? "The photos are too bright" : "Couldn't get a sharp photo", fault === "bright" ? "Dim your screen or tilt your phone a little." : "Hold the phone still on the window."); return; }
    // 2) camera off: only the reading is left, the card with the fields shows up now
    const vidInfo = {video:[v.videoWidth, v.videoHeight], crop:Math.round(area().sw)};
    camOff(); ov.classList.add("camoff"); frame.appendChild(card); frame.classList.add("reading");
    prog(share * pics.length, share * Math.min(N, pics.length + 1), "You can put your phone down.");
    await queue; if (closed) return;
    // 3) what didn't agree yet: the clearest photo read once more, the careful (slower) way; it votes like a photo
    const need = keys.filter(k => k !== "job");
    if (!manualDbg && need.some(k => k !== "name" && !sure[k]) && pics.length){
      prog(45, 70, "Checking the last values…");
      const best = pics.slice().sort((a, b) => b.n - a.n)[0]; const {pv, log} = await logged(best.pic);
      if (pv && !closed){ count(pv, best.id); best.log = (best.log || []).concat(log); best.careful = {values:pv.values, name:pv.name, job:pv.job}; }
    }
    if (closed) return;
    // 4) the name matters most: read it again the careful way (more ways of cutting and sharpening) on the two sharpest
    //    photos, and vote over every read of every photo. It takes a moment longer, that's fine
    if (pics.length && !manualDbg && !nameRecPick(pics.map(q => q.pv.nameRec))){   // two photos agree on the name: done
      prog(70, 85, "Reading your name…"); let nr = 0;
      for (const q of pics.slice().sort((a, b) => (shots[b.id - 1] || {sh:0}).sh - (shots[a.id - 1] || {sh:0}).sh).slice(0, 2)){
        if (closed) return; const {pv, log} = await logged(q.pic, {only:"name"});
        if (pv){ if (pv.name && pv.name.length >= 3) nameReads.push(pv.name); ((pv.txt && pv.txt.nameReads) || []).forEach(r => r.length >= 3 && nameRaw.push(r)); ((pv.txt && pv.txt.nameGrey) || []).forEach(r => nameGrey.push(r)); q.log = (q.log || []).concat(log); }
        nr++; prog(70 + 15 * nr, 70 + 15 * Math.min(2, nr + 1));
      }
    }
    if (closed) return;
    // a digit between letters ("T1ir3014duil") is a misread letter: those reads only count when nothing cleaner was read
    const clean = r => !/[A-Za-z][0-9]+[A-Za-z]/.test(r), pool = [...nameReads, ...nameRaw], cl = pool.filter(clean);
    // the phone's grey reads (PaddleOCR) agree on one name and it was read more often than anything else: that's it (xEris 18-45:
    // the pixel-font model read "XETS"/"XENS"/"XETiS" in every way, the medoid landed in between; Paddle read xEris 6 of 6)
    const recName = nameRecPick(pics.map(q => q.pv.nameRec));
    if (recName || pool.length){ const nm = recName || nameGreyPick(nameRaw, nameGrey, 4) || nameMedoid(cl.length >= 2 ? cl : pool); sure.name = {name:nm}; fill("name", {name:nm}); nameReads.splice(0, nameReads.length, ...(cl.length >= 2 ? cl : pool)); }
    window.__statPics = manualDbg ? [] : pics.map(q => q.pic);   // for "↻ read again" on the name
    // test site: everything this scan saw, for the 🐞 button in the next step
    window.__scanDebug = Object.assign({source:"camera", session:scanSession(true)}, vidInfo, {photos:pics.map(q => ({pic:q.pic, blob:q.blob, w:q.w, h:q.h, values:q.pv.values, name:q.pv.name, job:q.pv.job, txt:q.pv.txt, log:q.log || [], careful:q.careful || null}))
      .concat(dbgM ? shots.filter(x => !toRead.includes(x)).map(x => ({pic:x.pic, values:null, unread:true})) : []), debugMode:dbgM || undefined, nameReads, votes, sure:Object.fromEntries(Object.entries(sure).map(([k, v]) => [k, v]))});
    // only what's sure is filled in: the rest stays empty for you to type (a single read of a photo is too often wrong)
    const out = {values:{}, name:"", job:null, txt:{}, ang:0};
    for (const k of keys){ const val = sure[k];
      if (!val) continue; if (k === "name"){ out.name = val.name; out.nameSure = !!recName || nameReads.length >= 3 && nameReads.filter(x => x === val.name).length >= 2; } else if (k === "job"){ out.job = val.job; out.jobSure = true; } else Object.assign(out.values, val); }
    // which fields are sure (green in the check), and the best guess for the rest (orange: read once, or the photos disagreed)
    out.sureKeys = Object.entries(sure).filter(([k]) => k !== "name" && k !== "job").flatMap(([, val]) => Object.keys(val));
    out.unsureKeys = [];
    for (const k of keys){ if (sure[k] || k === "name") continue; const t = votes[k]; if (!t) continue;
      const top = Object.values(t).sort((a, b) => b.n - a.n)[0]; if (!top) continue;
      if (k === "job"){ if (!out.job) out.job = top.val.job; continue; }
      for (const [q, x] of Object.entries(top.val)) if (out.values[q] === undefined){ out.values[q] = x; out.unsureKeys.push(q); } }
    // a buff the window showed ("342 (+25)"): the check step offers to take it off
    // (also W.Def "(-40)" from Rage, Speed "(+30)" from Haste, and a red ATTACK when most photos saw it)
    for (const bk of SEEN_BUFFS){ const mb = pics.map(q => q.pv.values[bk]).filter(x => x && Number.isFinite(x) && (bk === "wdefBuff" || x > 0)); if (mb.length > (/^crit/.test(bk) ? 1 : 0)) out.values[bk] = mb.sort((a, b) => mb.filter(x => x === b).length - mb.filter(x => x === a).length)[0]; }
    if (pics.filter(q => q.pv.values.attackRed).length * 2 > pics.length) out.values.attackRed = true;
    const best = pics.sort((a, b) => b.n - a.n)[0];
    if (best && manualDbg && best.blob){ try { best.pic = await blobPic(best); } catch(e){} }
    if (best){ out.canvas = best.pv.canvas || best.pic; out.ang = best.pv.ang; }
    const ns = nSure(); clearInterval(pT); pT = 0; if (pDone) say("good", "Reading… 100%", "");
    say(ns >= 4 ? "good" : "bad", ns >= 4 ? `✓ ${ns} of ${keys.length} values sure` : "Couldn't read the window", ns >= 4 && ns < keys.length ? "Fill in the rest in the next step." : "");
    await new Promise(ok => setTimeout(ok, 700)); if (closed) return;
    if (ns < 4 && !manualDbg){ stop(); statCam(kind); toast("Couldn't read the window — come a bit closer and hold still"); return; }
    stop(); statFromPhoto(out, best ? best.pic : null, null);
    $("impResult").scrollIntoView({block:"start"});   // the ways to import stand above it: without this it looks as if nothing was read
    const s2 = $("impStatus"); if (s2) s2.insertAdjacentHTML("beforeend", ` <span class="note">· ${pics.length} photos, ${ns} of ${keys.length} values sure</span>`);
  }
  ov.addEventListener("click", e => { const b = e.target.closest("[data-sc]"); if (b && b.dataset.sc === "close") stop();
    if (b && b.dataset.sc === "shut" && shutOk){ try { navigator.vibrate && navigator.vibrate(30); } catch(x){} shutOk(); }
    if (b && b.dataset.sc === "done"){ b.disabled = true; dbgDone = true; if (shutOk) shutOk(); if (!dbgCap) stop(); } });
}
document.addEventListener("click", e => { const b = e.target.closest("[data-statcam]"); if (!b) return; const k = b.dataset.statcam; k === "statdbg" ? statCam(k) : camTut(k, () => statCam(k)); });
/* a picture of the CHARACTER INFO window (photo, screenshot or camera) → the check step with your picture, level, job and fame */
async function handleCinfoPhoto(c){
  const im = $("impLive"); if (im) im.insertAdjacentHTML("beforeend", '<div class="note" id="ciRead" style="flex:1 1 100%;margin-top:8px">⏳ Reading your character info…</div>');
  let r = null; try { if (TESS.state !== "ready") await tessStart();
    // a real screenshot: the exact reader (the window at a known size, a clean cut-out)
    const ci = findCharInfo(c); if (ci){ const pic = charInfoPic(ci); let info = {}; try { info = await readCharInfo(c, ci); } catch(e){} if (pic) r = Object.assign({}, info, {pic}); }
    if (!r) for (const deg of [0, 180, 90, 270]){ const t = turnCanvas(c, deg), f = photoCharInfoFind(t); if (f && f.lx){ r = await photoCharInfo(t); break; } } } catch(e){}
  const d = $("ciRead"); if (d) d.remove();
  if (!r || !r.pic){ if (im) im.insertAdjacentHTML("beforeend", '<div class="note bad" style="flex:1 1 100%;margin-top:8px">Couldn\'t find the CHARACTER INFO window in that picture. Keep the whole window in view (with its pink LEVEL / JOB / FAME labels) and try again — or skip this step.</div>'); return; }
  // the name plate in a photo is hard to read: the name from the stat window wins (it was read and checked already)
  const nm = S.charName || (r.name && r.name.length >= 3 ? nameCap(r.name) : "");
  // everything checked against the stats you just scanned: a job of another class (or one that isn't out yet), a level far
  // off or nothing read → what the stat window said
  const sj = JOBS[S.char.job], rj = r.job && JOBS[r.job];
  const job = rj && !(rj.third && typeof THIRD_OUT !== "undefined" && !THIRD_OUT) && (!sj || rj.cls === sj.cls) ? r.job : S.char.job;
  const level = Number.isFinite(r.level) && Math.abs(r.level - S.level) <= 2 ? r.level : S.level;
  const fame = Number.isFinite(r.fame) && r.fame >= -999 && r.fame <= 9999 ? r.fame : S.fame;
  IMPW.cinfo = {pic:r.pic, level, job, jobText:JOBS[job] ? JOBS[job].label : "", fame, name:nm}; IMPW.step = "cinfocheck"; LIVE.mode = "idle";
  try { renderAll(); renderLive(); } catch(e){}
}
/* ClassicRank keeps a picture of every Classic World character: classicrank.com/api/avatar/{world}/{name} (96×96, open to other sites).
   Used for your character picture instead of cutting one out of a photo. Resolves to a data URL, or null when it isn't there. */
const CR_CACHE = {};
function crAvatar(name, world, fresh){
  name = (name || "").trim(); world = (world || (typeof cozyWorld === "function" ? cozyWorld() : "windia")).toLowerCase();
  if (!/^[A-Za-z0-9]{3,12}$/.test(name)) return Promise.resolve(null);
  const key = world + "/" + name.toLowerCase(); if (fresh) delete CR_CACHE[key]; if (CR_CACHE[key]) return CR_CACHE[key];
  return CR_CACHE[key] = new Promise(res => {
    const im = new Image(); im.crossOrigin = "anonymous"; im.referrerPolicy = "no-referrer";
    const to = setTimeout(() => res(null), 7000);
    im.onload = () => { clearTimeout(to); try { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d").drawImage(im, 0, 0); res(c.toDataURL("image/png")); } catch(e){ res(null); } };
    im.onerror = () => { clearTimeout(to); delete CR_CACHE[key]; res(null); };
    im.src = `https://classicrank.com/api/avatar/${encodeURIComponent(world)}/${encodeURIComponent(name)}${fresh ? "?t=" + Date.now() : ""}`;
  });
}
/* the same in whichever world the name is: {pic, world}, or null */
async function crPic(name, fresh){
  const pic = await crAvatar(name, null, fresh); if (pic) return {pic, world:cozyWorld()};
  const w = await crWhere(name), p = w && w !== cozyWorld() ? await crAvatar(name, w, fresh) : null; return p && {pic:p, world:w};
}
/* your picture is kept with your character (no ClassicRank request on every visit); the ↻ on the picture asks for a fresh one */
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-avarefresh]"); if (!b) return; ev.stopPropagation();
  if (!S.charName || b.classList.contains("busy")) return; b.classList.add("busy");
  const {pic} = await crPic(S.charName, true) || {}; b.classList.remove("busy");
  if (pic){ S.charPic = pic; save(); const a = $("cbAva"); if (a) a.dataset.v = ""; try { renderAll(); } catch(e){} toast && toast("🔄 Picture updated from ClassicRank"); }
  else { try { toast("Couldn't get a new picture from ClassicRank right now"); } catch(e){} }
}, true);
/* the name on the character card was changed: ask ClassicRank right away for that character's picture (Niels, 15 Dec).
   Only the spelling as typed, so a look-alike name can't bring someone else's picture; not found = the old picture stays */
let CR_NAMETK = 0;
async function crNameChanged(name){
  const tk = ++CR_NAMETK; if (!/^[A-Za-z0-9]{3,12}$/.test(name || "")) return;
  const {pic, world} = await crPic(name, true) || {}; if (tk !== CR_NAMETK || S.charName !== name) return;
  if (pic){ crWorld(world, name); S.charPic = pic; save(); const a = $("cbAva"); if (a) a.dataset.v = ""; try { renderAll(); } catch(e){} try { toast(`🔄 Picture of ${esc(name)} loaded from ClassicRank`); } catch(e){} }
  else { try { toast(`${esc(name)} wasn't found on ClassicRank — your picture stays as it was`); } catch(e){} }
}
/* find you on ClassicRank even when the name was misread: the pixel font mixes up i/j/l/1/I and o/0, so a few
   look-alike spellings are tried too. Resolves to {pic, world, name} with the name as ClassicRank knows it, or null. */
async function crFind(name){
  name = (name || "").trim(); if (!name) return null;
  const sw = {i:["j","l","1","I"], j:["i"], l:["I","1","i"], I:["l","1"], "1":["l","I"], o:["0"], O:["0"], "0":["o","O"], e:["c"], c:["e"], rn:["m"], m:["rn"]};
  const tries = [name]; if (IMPW.nmPick !== name)   // you chose between I and l yourself: only that spelling
  for (let p = 0; p < name.length && tries.length < 14; p++) for (const [a, bs] of Object.entries(sw)) if (name.startsWith(a, p) || !p && (name[0].toLowerCase() + name.slice(1)).startsWith(a)) for (const b of bs){ const v = name.slice(0, p) + b + name.slice(p + a.length); if (!tries.includes(v) && /^[A-Za-z0-9]{3,12}$/.test(v)) tries.push(v); }
  for (const t of tries.slice(0, 14)){ const f = t === name ? await crPic(t) : {pic:await crAvatar(t), world:cozyWorld()}; if (f && f.pic){ medalAdd("rank", 1); return {...f, name:t[0] === name[0] ? t : nameCap(t)}; } }
  return null;
}
/* a capital I and a small l look the same in the game, and players use that when a name is taken: choose the right one under the name (Niels, 29 Dec) */
function nameTwins(){
  const el = $("impName"), box = $("impTwin"); if (!el || !box) return; const n = el.value.trim(), two = (c, i) => c === "I" || c === "l" || !i && c === "L" && box.dataset.l;
  box.innerHTML = n.length > 12 || ![...n].some(two) ? "" : `Capital i or small L? They look the same in the game. Pick yours:<div class="twin">${[...n].map((c, i) => !two(c, i) ? esc(c) :
    `<span role="group" aria-label="Letter ${i + 1}">${["I", "l"].map(x => `<button type="button" data-twin="${i}${x}" aria-pressed="${c === x || c === "L" && x === "l"}" title="${x === "I" ? "Capital i" : "Small L"}" aria-label="${x === "I" ? "Capital i" : "Small L"}">${x}</button>`).join("")}</span>`).join("")}</div>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-twin]"), el = $("impName"); if (!b || !el) return;
  const i = parseInt(b.dataset.twin, 10), n = el.value.trim(), k = b.dataset.twin; el.value = IMPW.nmPick = n.slice(0, i) + k.slice(-1) + n.slice(i + 1);
  el.dispatchEvent(new Event("input", {bubbles:true})); const x = document.querySelector(`[data-twin="${k}"]`); if (x) x.focus(); });
document.addEventListener("input", ev => { if (ev.target && ev.target.id === "impName") nameTwins(); });
/* which of the readers' names is a character on ClassicRank with this level and class? Every I and l both ways. Just one: that's you. You typing or choosing meanwhile wins */
const twinKey = n => n.replace(/I/g, "l").toLowerCase();
let NAME_TK = 0;
async function nameKnown(cands, lv){
  const el = $("impName"), tk = ++NAME_TK, L = [...new Set(cands.filter(n => /^[A-Za-z0-9]{3,12}$/.test(n || "")))], all = new Set(), was = el && el.value; if (!el || !lv || !L.length || IMPW.man) return;
  for (const n of L){ let V = [""]; for (const c of n) V = V.length < 16 && /[Il]/.test(c) ? V.flatMap(v => [v + "l", v + "i"]) : V.map(v => v + c.toLowerCase()); V.forEach(v => all.size < 40 && all.add(v)); }
  const d = await fetch(`${CR_API.slice(0, -1)}?names=${[...all].slice(0, 20).join(",")}&fields=name,level,family`, {referrerPolicy:"origin", signal:AbortSignal.timeout(8000)}).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!d || tk !== NAME_TK || !el.isConnected || el.value !== was) return;
  const cls = (JOBS[($("impCls") || {}).value] || {}).cls, fit = (d.data || []).filter(c => c.level >= lv - 6 && c.level <= lv + 2 && (!cls || cls === "beginner" || cls === (c.family || "").toLowerCase()));
  const own = L.map(n => fit.filter(c => twinKey(c.name) === twinKey(n))).find(x => x.length) || []; if (own.length !== 1) return;   // 6 levels: ClassicRank can be behind
  const c = own[0], cap = nameCap(c.name), n = /^l/.test(c.name) ? c.name : charKey(cap) === charKey(c.name) ? cap : c.name[0].toUpperCase() + c.name.slice(1), ok = $("impNmOk"); if (ok) ok.textContent = `✓ on ClassicRank, Lv ${c.level}${c.world === "zenith" ? ", Zenith" : ""}`; IMPW.nmWorld = c; el.classList.remove("unsure");
  if (n !== was){ el.value = n; el.dispatchEvent(new Event("input", {bubbles:true})); }
}
async function crApply(){   // after the stats: your picture (and right name) from ClassicRank, so the character info step can be skipped
  const f = await crFind(S.charName); if (!f) return false;
  if (f.name !== S.charName){ S.charName = f.name; const nm = $("impName"); if (nm) nm.value = f.name; }
  if (f.world !== cozyWorld()){ crWorld(f.world, f.name); charSend(); }
  applyCinfo({pic:f.pic, level:S.level, job:S.char.job, fame:S.fame, name:f.name}); IMPW.crUsed = true; save(); return true;
}
document.addEventListener("click", async ev => {
  const b = ev.target.closest("[data-usecr]"); if (!b) return;
  const f = await crFind(S.charName); if (!f) return; const pic = f.pic; if (f.name !== S.charName) S.charName = f.name;
  IMPW.cinfo = {pic, level:S.level, job:S.char.job, jobText:(JOBS[S.char.job] || {}).label || "", fame:S.fame, name:S.charName, cr:true}; IMPW.step = "cinfocheck"; LIVE.mode = "idle";
  try { renderAll(); renderLive(); } catch(e){}
});
const CAM_PHOTOS = 3;   // photos per scan of the phone camera, stat window and items; a value counts once two photos agree on it (2 was tried on 29 Dec)
const CAM_GAP = 350;   // ms after each photo: time to see its flash and its light, and never more than 3 flashes a second
const camNums = () => `<div class="gcnum">${Array.from({length:CAM_PHOTOS}, (_, i) => `<i>${i + 1}</i>`).join("")}</div>`;
/* the numbered photo lights of the cameras: a photo taken turns its number into an orange badge with a pop and a poof */
/* Niels (12 Dec): the photos are taken → the screen goes green with a white tick in the middle and "Scanned" under it, fading away */
function camFlash(ov){ const f = document.createElement("div"); f.className = "gcflash"; f.innerHTML = `<i>✓</i><b>Scanned</b>`; ov.appendChild(f); setTimeout(() => f.remove(), 1300); }
function camLit(ov, n){ const fr = ov.querySelector(".gcframe"); ov.querySelectorAll(".gcnum i").forEach((el, i) => { const was = el.classList.contains("on"); el.classList.toggle("on", i < n);
    if (i < n && !was){   // just taken: a flash in the box, pop + a poof of little puffs
      fr.classList.add("shutter"); setTimeout(() => fr.classList.remove("shutter"), 140);   // no css animation: those are off on slow phones (html.lite)
      el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
      for (let j = 0; j < 7; j++){ const p = document.createElement("span"), a = j / 7 * Math.PI * 2; p.className = "gcpuff"; p.style.setProperty("--dx", Math.round(Math.cos(a) * 26) + "px"); p.style.setProperty("--dy", Math.round(Math.sin(a) * 26) + "px"); el.appendChild(p); setTimeout(() => p.remove(), 700); } } }); }
function gearCam(resume){
  const ov = document.createElement("div"); ov.className = "gcam";
  ov.innerHTML = `<video playsinline autoplay muted></video>
    <div class="gcframe"><canvas class="gcdbg"></canvas>${camNums()}<span>Put the item tooltip in this box</span><b class="gcnext">✓ Scanned — processing<br><small>Move to the next item</small></b></div>
    <div class="gctop"><button type="button" class="btn small" data-gc="close" aria-label="Close">✕</button>
      <b class="gcstate">⚡ Live scanning</b>
      <b class="gccount">0 items</b></div>
    <div class="gchint">Hover an item, hold still a moment — at <b>✓ Scanned</b>, go on to the next item.</div>
    <div class="gcstrip"></div>
    <div class="gcbot"><div class="gczoom" hidden><button type="button" data-zf="1">1×</button><button type="button" data-zf="3">3×</button><button type="button" data-zf="6">6×</button></div><button type="button" class="btn go" data-gc="check">Continue</button></div>
    <div class="gcrev" hidden></div>`;
  document.body.appendChild(ov);
  const v = ov.querySelector("video"), strip = ov.querySelector(".gcstrip"), frame = ov.querySelector(".gcframe"), rev = ov.querySelector(".gcrev");
  const unshape = camShape(frame, "gear");
  // debug lines, like the stat window's: the tooltip found in the picture (its outline, the name, picture and
  // requirement parts, the line under them, then one box per stat line, 16 px apart on a 235 px wide tooltip),
  // white while looking, green once it's found and big enough. Its own quick look every 0.35 s, also while a read runs
  const dbgC = ov.querySelector(".gcdbg"); let tipShown = [], tipTarget = [], tipGood = false, tipLost = 0;
  // when to take the photos of an item: the tooltip found in two looks in a row at about the same place; then not again
  // until it was gone (or another tooltip took its place: the picture inside the box changed)
  let capPrev = null, capGone = true, capSig = null, capBusy = false, capT = 0;
  const boxSig = (b, fr) => { try { const vr = v.getBoundingClientRect(), kk = Math.max(vr.width / v.videoWidth, vr.height / v.videoHeight), ox = (vr.width - v.videoWidth * kk) / 2, oy = (vr.height - v.videoHeight * kk) / 2;
      const t = document.createElement("canvas"); t.width = 16; t.height = 20; const x = t.getContext("2d", {willReadFrequently:true});
      x.drawImage(v, (fr.left - vr.left - ox + b.x) / kk, (fr.top - vr.top - oy + b.y) / kk, b.w / kk, b.h / kk, 0, 0, 16, 20);
      const d = x.getImageData(0, 0, 16, 20).data, o = []; for (let i = 0; i < d.length; i += 4) o.push(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]); return o; } catch(e){ return null; } };
  // three good looks in a row (whole, sharp, a real tooltip) at about the same place: ~0.75 s of holding still
  let capRun = 0;
  const capCheck = (b, fr) => {
    const near = capPrev && Math.abs(b.x - capPrev.x) < fr.width * 0.04 && Math.abs(b.y - capPrev.y) < fr.width * 0.04 && Math.abs(b.w - capPrev.w) < fr.width * 0.04;
    capPrev = b; capRun = near ? capRun + 1 : 1; if (capRun < 3 || capBusy || touching() || rev.hidden === false) return;
    const sg = boxSig(b, fr);
    if (!capGone && capSig && sg){ let dd = 0; for (let i = 0; i < sg.length; i++) dd += Math.abs(sg[i] - capSig[i]); if (dd / sg.length < 22 || Date.now() - capT < 1500) return; }   // still the item just taken
    if (!capGone && !capSig) return;
    capture(sg); };
  const nextMsg = ov.querySelector(".gcnext"), hintEl = frame.querySelector("span");
  const tipHint = q => { const t = !q ? "Put the item tooltip in this box" : q.why === "edge" || q.why === "corners" ? "Get the whole tooltip in the box" : q.why === "blur" ? "Hold still…" : q.ok ? "" : "Put the item tooltip in this box";
    if (hintEl.textContent !== t) hintEl.textContent = t; hintEl.style.display = t ? "" : "none"; };
  const capture = async sg => {
    capBusy = true; capGone = false; capSig = sg; capT = Date.now();
    try {
      const pics = []; let best = 0;
      // CAM_PHOTOS photos, each checked at full size: the whole tooltip, sharp, its corner points found (one taken while the
      // phone moved is taken again, up to 7 tries); each good one lights its number. Not all → nothing taken, try again
      for (let i = 0; i < 7 && pics.length < CAM_PHOTOS; i++){ if (i) await new Promise(r => setTimeout(r, pics.length ? CAM_GAP : 200)); if (!stream) break; const c = grab(); if (!c) continue;
        let q = null, C = null; try { const s = shrinkCanvas(c, 0, 0, c.width, c.height, 560); q = tipQuality(s, tipBox(s), {noEdge:true}); C = q.ok && q.ln ? tipCorners(s, q.ln) : null; } catch(e){}
        if (!q || !q.ok || !C || !C.tl) continue; const sh = q.sharp; if (pics.length && sh < best * 0.6) continue; best = Math.max(best, sh); pics.push(c); camLit(ov, pics.length); }
      if (pics.length < CAM_PHOTOS){ capGone = true; capSig = null; capRun = 0; setTimeout(() => { if (!capBusy) camLit(ov, 0); }, 400); return; }
      await new Promise(r => setTimeout(r, CAM_GAP)); setTimeout(() => camLit(ov, 0), 1300);
      const ph = thumb(pics[0], "wait pend proc"); ph.querySelector("small").innerHTML = SKEL;
      try { navigator.vibrate && navigator.vibrate(30); } catch(e){} frame.classList.add("hit"); setTimeout(() => frame.classList.remove("hit"), 400);
      camFlash(ov);
      groups.push({pics, ph});
    } finally { capBusy = false; } };
  const tipLook = () => {
    if (paused || !stream || !v.videoWidth) return;
    const vr = v.getBoundingClientRect(), fr = frame.getBoundingClientRect(), kk = Math.max(vr.width / v.videoWidth, vr.height / v.videoHeight), ox = (vr.width - v.videoWidth * kk) / 2, oy = (vr.height - v.videoHeight * kk) / 2;
    const sx = Math.max(0, (fr.left - vr.left - ox) / kk), sy = Math.max(0, (fr.top - vr.top - oy) / kk), sw = Math.min(v.videoWidth - sx, fr.width / kk), sh = Math.min(v.videoHeight - sy, fr.height / kk);
    // only inside the box (Niels): the tooltip has to be in it, nothing outside it counts
    const mx = 0, my = 0, ex = Math.max(0, sx - mx), ey = Math.max(0, sy - my), ew = Math.min(v.videoWidth - ex, sw + 2 * mx), eh = Math.min(v.videoHeight - ey, sh + 2 * my);
    let b = null, q = null, cor = null; try { const c = shrinkCanvas(v, ex, ey, ew, eh, 560); b = tipBox(c); q = tipQuality(c, b, {noEdge:true});
      const f = c.width / ew, g = fr.width / (sw * f), toFr = r => ({x:(r.x - (sx - ex) * f) * g, y:(r.y - (sy - ey) * f) * g, w:r.w * g, h:r.h * g});
      if (b) b = toFr(b);
      // the photos are of the box itself: the tooltip (as its line places it) has to be inside the box, give or take 3%
      // its corner points (dot, last bullet, the white line's ends): all four inside the box, give or take 3%
      if (q && q.ok){ const C = q.ln ? tipCorners(c, q.ln) : null, P = a => [(a[0] - (sx - ex) * f) * g, (a[1] - (sy - ey) * f) * g];
        if (!C || !C.tl) q = Object.assign({}, q, {ok:false, why:"corners"});
        else { cor = {tl:P(C.tl), tr:P(C.tr), br:P(C.br), bl:P(C.bl), eR:P(C.lineR), eT:P(C.A(223, -19))}; const e = fr.width * 0.01;
          // all four a little inside the box: a tooltip cut off at the box's edge would end on its last visible line
          if ([cor.tl, cor.tr, cor.br, cor.bl].some(([X, Y]) => X < e || Y < e || X > fr.width - e || Y > fr.height - e)) q = Object.assign({}, q, {ok:false, why:"edge"}); } } } catch(e){}
    const ok = b && b.w > fr.width * 0.3 && b.h > b.w * 0.45 && b.h < b.w * 2.2;
    tipHint(ok ? q : null); window.__gcQ = q;   // test hook: the last look
    if (!ok){ capPrev = null; capRun = 0; if (++tipLost > 2){ tipTarget = []; tipGood = false; capGone = true; } return; }
    if (q && q.ok) capCheck(b, fr); else { capPrev = null; capRun = 0; }
    // the debug lines (Niels): purple = the tooltip as its corner points make it, red = those points, green = where the
    // white line / job bar ends (the right side's reference); green once it's good to take, white while only the box is seen
    tipLost = 0; tipGood = !!(q && q.ok);
    // not pinned down yet: still a tooltip-shaped box (its 235 px width, at most as tall as a 10-line one), only its size
    // changes (Niels: like the stat window's), in the middle of what was found
    let tb = null; if (!cor){ const u = Math.min(b.w / 235, b.h / 150), w = 235 * u, h = Math.min(b.h, 300 * u); tb = {x:b.x + (b.w - w) / 2, y:b.y, w, h}; }
    tipTarget = cor ? [cor.tl, cor.tr, cor.br, cor.bl, cor.eT, cor.eR] : [[tb.x, tb.y], [tb.x + tb.w, tb.y], [tb.x + tb.w, tb.y + tb.h], [tb.x, tb.y + tb.h]]; };
  const tipDraw = () => { if (!ov.isConnected) return; requestAnimationFrame(tipDraw);
    const fr = frame.getBoundingClientRect(); if (dbgC.width !== Math.round(fr.width)){ dbgC.width = Math.round(fr.width); dbgC.height = Math.round(fr.height); }
    const x = dbgC.getContext("2d"); x.clearRect(0, 0, dbgC.width, dbgC.height);
    if (tipShown.length !== tipTarget.length) tipShown = tipTarget.map(t => t.slice());
    tipShown.forEach((q, i) => { const t = tipTarget[i]; q[0] += (t[0] - q[0]) * 0.35; q[1] += (t[1] - q[1]) * 0.35; });
    if (tipShown.length < 4) return;
    const P = tipShown; x.beginPath(); x.moveTo(P[0][0], P[0][1]); for (let i = 1; i < 4; i++) x.lineTo(P[i][0], P[i][1]); x.closePath();
    // one colour for the lines and points (Niels): white = looking, orange = the tooltip found, green = locked on it
    // and taking the photos
    const col = capBusy || (tipGood && capRun >= 2 && capGone) ? "rgba(34,197,94,.95)" : P.length > 4 ? "rgba(249,115,22,.95)" : "rgba(255,255,255,.85)";
    x.lineWidth = 3; x.strokeStyle = col; x.stroke();
    if (P.length > 4){
      x.lineWidth = 4; x.beginPath(); x.moveTo(P[4][0], P[4][1]); x.lineTo(P[5][0], P[5][1]); x.stroke();
      x.lineWidth = 2.5; for (let i = 0; i < 4; i++){ x.beginPath(); x.arc(P[i][0], P[i][1], 7, 0, Math.PI * 2); x.stroke(); } } };
  requestAnimationFrame(tipDraw); const tipTimer = setInterval(tipLook, 250);
  // what this scan found, per slot — nothing is saved until you check the items at the end
  const found = {};   // slot → {g, pic (data URL of the photo), rank, reads:[st…]}
  const shots = {};   // slot → the last full-size cut-outs read for it (kept in memory only: they go along with feedback on the test site)
  let stream = null, busy = false, timer = 0, queue = [], last = "", paused = false;
  // the phone can put the page to sleep (another app, screen off): keep the scan so far, to come back to the same point
  // saving the scan (with its photos) costs time: at most every 1.5 s while scanning, right away when it matters
  let saveT = 0, saveLast = 0;
  const persistNow = () => { clearTimeout(saveT); saveT = 0; saveLast = Date.now(); scanSave({cam:{found, review:!rev.hidden}}); };
  const persist = (now) => { if (now || Date.now() - saveLast > 1500) persistNow(); else if (!saveT) saveT = setTimeout(persistNow, 1500); };
  // the strip is being swiped: no reading for a moment, so scrolling stays smooth
  let touchT = 0; const touching = () => Date.now() - touchT < 900;
  // an item whose stats never got clear is dropped: once another item is read, or after 8 s without a clear read
  const dropPending = (keep) => { const now = Date.now(); Object.entries(found).forEach(([slot, f]) => {
      if (f.clear !== false || slot === keep || f.manual) return;
      if (keep !== undefined || now - (f.t0 || now) > 8000){ delete found[slot]; const el = strip.querySelector(`.gcth[data-slot="${slot}"]`); if (el) gone(el); } }); };
  const gone = el => { el.classList.add("gone"); el.style.width = el.offsetWidth + "px"; requestAnimationFrame(() => { el.style.width = "0px"; }); setTimeout(() => el.remove(), 260); setTimeout(count, 0); };
  const slotName = k => (SLOTS.find(x => x[0] === k) || [k, k])[1];
  const icon = g => { const id = g.name && itemIconId(g.name); return id ? `icons/${id}.png` : ""; };
  const count = () => { const n = Object.keys(found).length; ov.querySelector(".gccount").textContent = n + (n === 1 ? " item" : " items"); };
  // back after the phone slept: the items scanned before, with their pictures
  if (resume && resume.found) setTimeout(() => { Object.entries(resume.found).forEach(([slot, f]) => { found[slot] = f;
      const d = document.createElement("div"); d.className = "gcth ok"; d.dataset.slot = slot; d.innerHTML = `<img class="gcpic" src="${f.pic}" alt=""><small></small><button type="button" class="gcx" data-gcx="1" aria-label="Remove">✕</button>`;
      d.querySelector("small").innerHTML = tLabel(f); if (f.clear === false){ d.classList.add("pend"); f.t0 = Date.now(); } strip.appendChild(d); }); count(); if (resume.review) showReview(); }, 0);
  const close = (keep) => { unshape(); clearInterval(timer); clearInterval(tipTimer); camStop(); ov.remove(); unwatch(); guard.done(); if (!keep) scanSave({cam:null}); };
  const guard = camGuard(ov, () => close());
  // paused by the phone: start again with the items scanned so far
  const unwatch = camWatch(ov, v, () => paused ? null : stream, () => { persist(true); close(true); gearCam({found, groups}); });
  // the camera is off while you check your items (Niels): back on with "Scan more" / "Scan again"; reading goes on meanwhile
  const camStop = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; v.srcObject = null; };
  const camStart = () => { if (stream) return; navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}, width:{ideal:1920}, height:{ideal:1080}}, audio:false})
    .then(st => { if (!ov.isConnected){ st.getTracks().forEach(t => t.stop()); return; } stream = st; v.srcObject = st; v.play().catch(() => {}); zoomSetup(st); })
    .catch(e => { ov.querySelector(".gchint").innerHTML = `<b>Couldn't open the camera</b> (${esc(e && e.name || "blocked")}). Allow camera access for this site, or use "From gallery".`; }); };
  // zoom (Niels): a slider when the phone's camera can zoom (Chrome on Android); the last zoom is kept for next time
  // zoom (Niels 12 Dec): three buttons, 1× 3× 6× (only the ones the camera can do), the choice is remembered
  const zw = ov.querySelector(".gczoom"); let zMin = 1, zMax = 1, zf = 1;
  const zoomSetup = st => { try { const t = st.getVideoTracks()[0], c = t.getCapabilities ? t.getCapabilities() : {};
      if (!c.zoom || !(c.zoom.max > c.zoom.min)){ zw.hidden = true; return; }
      zMin = c.zoom.min || 1; zMax = c.zoom.max; let n = 0;
      zw.querySelectorAll("[data-zf]").forEach(b => { const ok = +b.dataset.zf === 1 || zMin * +b.dataset.zf <= zMax * 1.02; b.hidden = !ok; n += ok; });
      if (n < 2){ zw.hidden = true; return; }
      const want = +localStorage.getItem("mf_gczf") || 1; zf = zMin * want <= zMax * 1.02 ? want : 1; zw.hidden = false; zoomApply(); } catch(e){ zw.hidden = true; } };
  const zoomApply = () => { const t = stream && stream.getVideoTracks()[0]; if (!t) return;
    zw.querySelectorAll("[data-zf]").forEach(b => b.classList.toggle("on", +b.dataset.zf === zf));
    t.applyConstraints({advanced:[{zoom:Math.min(zMax, zMin * zf)}]}).catch(() => {}); try { localStorage.setItem("mf_gczf", zf); } catch(e){} };
  zw.addEventListener("click", e => { const b = e.target.closest("[data-zf]"); if (!b) return; e.stopPropagation(); zf = +b.dataset.zf; zoomApply(); });
  camStart(); timer = setInterval(tick, 300);
  const grab = pad => {   // the part of the video under the guide box (pad: and that much of its size around it, as the look sees it)
    if (!v.videoWidth) return null;
    const vr = v.getBoundingClientRect(), fr = frame.getBoundingClientRect();
    const k = Math.max(vr.width / v.videoWidth, vr.height / v.videoHeight), ox = (vr.width - v.videoWidth * k) / 2, oy = (vr.height - v.videoHeight * k) / 2;   // object-fit: cover
    let sx = Math.max(0, (fr.left - vr.left - ox) / k), sy = Math.max(0, (fr.top - vr.top - oy) / k), sw = Math.min(v.videoWidth - sx, fr.width / k), sh = Math.min(v.videoHeight - sy, fr.height / k);
    if (pad){ const mx = sw * pad, my = sh * pad, ex = Math.max(0, sx - mx), ey = Math.max(0, sy - my); sw = Math.min(v.videoWidth - ex, sw + 2 * mx); sh = Math.min(v.videoHeight - ey, sh + 2 * my); sx = ex; sy = ey; }
    return shrinkCanvas(v, sx, sy, sw, sh, pad ? 1600 : 1400);
  };
  const thumb = (c, cls) => { const d = document.createElement("div"); d.className = "gcth " + (cls || ""); const t = document.createElement("canvas"); t.width = 72; t.height = Math.round(72 * c.height / c.width); t.getContext("2d").drawImage(c, 0, 0, t.width, t.height); d.appendChild(t);
    d.insertAdjacentHTML("beforeend", `<small></small><button type="button" class="gcx" data-gcx="1" aria-label="Remove">✕</button>`); strip.prepend(d);
    if (!touching() && strip.scrollLeft > 4) strip.scrollTo({left:0, behavior:"smooth"});   // the newest item comes in on the left: keep it in view
    return d; };
  // read one picture → a candidate item, WITHOUT touching your saved gear
  const read = async c => {
    // straightened on its corner points first (Niels's points: item test 64 → 67/68); not found or no item → the photo as it is
    let tv = null, pi = null, st = null; try { if (TESS.state !== "ready") await tessStart(); st = tipStraightPhoto(c, 2); } catch(e){}
    if (st){ try { tv = await photoTip(st); } catch(e){} pi = photoItem(tv); }
    if (!pi){ try { tv = await photoTip(c); } catch(e){} pi = photoItem(tv); }   // the item list decides: name, type, requirements and stats together
    if (pi) return {ok:true, slot:SUB_TO_SLOT(pi.g.sub), g:pi.g, sure:pi.sure, raw:(tv && tv.raw || "").slice(0, 900), score:pi.score};
    // otherwise the screenshot reader, on a copy: whatever it writes into your gear is put back right after
    const keepG = JSON.parse(JSON.stringify(S.gear || {})), keepI = Object.assign({}, IMGS);
    const r = await new Promise(res => { try { if (tv && tv.values.type && TYPE_TO_SUB[tv.values.type] !== undefined) readTipCanvas0(c, null, res, true, tv); else readTipCanvas(c, null, res); } catch(e){ res({ok:false}); } });
    const g = r.ok && r.slot && S.gear[r.slot] ? JSON.parse(JSON.stringify(S.gear[r.slot])) : null;
    S.gear = keepG; Object.keys(IMGS).forEach(k => { if (!(k in keepI)) delete IMGS[k]; }); Object.assign(IMGS, keepI);
    return g && !r.stat && !r.stars ? {ok:true, slot:r.slot, g, sure:!!g.nameSure, weak:true} : {ok:false};
  };
  // while the stats aren't clear yet: only the photo, and three shimmering bars where the text will come
  const SKEL = '<span class="gcsk"></span><span class="gcsk"></span><span class="gcsk"></span>';
  const tLabel = f => f.clear === false ? SKEL : label(f.g);
  const drawThumb = (el, c) => { const t = el.querySelector("canvas"); if (!t) return; t.width = 72; t.height = Math.round(72 * c.height / c.width); t.getContext("2d").drawImage(c, 0, 0, t.width, t.height); };
  // how sure a read is: a named item beats a guess; all stats caught beats "standard stats filled in"
  const rankOf = r => (r.sure ? 4 : r.g.name ? 2 : 0) + (r.g.unsure ? 0 : 1) - (r.weak ? 1 : 0);
  const label = g => { const exl = EXSTATS.filter(([q]) => g.ex && g.ex[q]).map(([q, l]) => `${l} +${g.ex[q]}`).join(" · "), ic = icon(g);
    return `${ic ? `<img class="gcico" src="${ic}" referrerpolicy="no-referrer" alt="" onerror="this.remove()">` : ''}<b>${esc(g.name || "Unknown " + slotName(SUB_TO_SLOT(g.sub)).toLowerCase())}</b>${[statLine(g.st || {}), exl].filter(Boolean).join(" · ") || 'no stats'}${g.unsure ? '<i class="gcwarn">⚠ stats not quite caught</i>' : ''}`; };
  async function work(c, manual, grp, ph){   // grp: one of the photos taken of one item (read in the background); ph: its card
    const th = manual ? thumb(c, "wait pend") : ph || null; if (manual && th) th.querySelector("small").innerHTML = SKEL;
    const r = await read(c);
    if (!r.ok){ if (th){ th.className = "gcth bad"; th.querySelector("small").textContent = "couldn't read — try closer / straighter"; } return; }
    const slot = r.slot, rk = rankOf(r); let f = found[slot];
    if (!manual && r.weak && !r.g.name) return;   // live: a read that found no item at all is not added (it only got in the way)
    (shots[slot] = shots[slot] || []).push(c); if (shots[slot].length > 3) shots[slot].shift();
    if (!manual && !grp) dropPending(slot);   // the camera moved on to another item: unclear ones are let go
    if (f && f.rescan){ delete found[slot]; f = undefined; ov.querySelector(".gcstate").textContent = "⚡ Live scanning"; }   // asked to scan this one again: the new read replaces it
    if (f && f.g.name && r.g.name !== f.g.name && rk < f.rank){   // a worse read of another item never replaces a good one
      if (th){ th.className = "gcth bad"; th.querySelector("small").innerHTML = `kept your <b>${esc(f.g.name)}</b> — this read wasn't clear`; setTimeout(() => th.remove(), 3500); }
      return; }
    // the same item read again (live keeps reading while you hold still): every stat goes by majority
    let g = r.g, agree = false;
    if (f && f.g.name === g.name){
      agree = JSON.stringify(Object.entries(itemReal(r.g)).sort()) === JSON.stringify(Object.entries(itemReal(f.g)).sort());   // this read says the same as before
      f.reads.push(itemReal(g)); if (f.reads.length > 7) f.reads.shift();
      g = itemVote(f.reads, g);
    }
    // the stats are shown only once they're clear: two reads of the same item that agree (or a sure photo you took)
    const same = f && f.g.name === g.name, clear = !!g.name && !g.unsure && (agree || (manual && r.sure) || (same && f.clear === true));
    const key = slot + "|" + g.name + "|" + JSON.stringify(g.st);
    if (key === last && !manual && f && (!clear || f.clear)){ if (ph && ph.isConnected){ ph.dataset.dup = slot; gone(ph); } return; }   // same item still in view, nothing new to show (a second card for it goes)
    last = key;
    const wasClear = same && f.clear === true;
    // a new photo only for a new item or the moment its stats became clear (making one each read slowed the scan down)
    const pic = same && f.pic && !(clear && !wasClear) ? f.pic : snapshot(c);
    found[slot] = {ok:false, raw:r.raw || "", score:r.score, g, pic, clear, manual:!!manual || !!grp || (same && f.manual), t0:same && f.t0 || Date.now(), rank:Math.max(rk, same ? f.rank : -9), reads:same ? f.reads : [itemReal(g)]};
    // the item's card is updated where it is (no card taken away and put back: that flickered)
    const old = strip.querySelector(`.gcth[data-slot="${slot}"]`);
    let el = th || old;
    if (th && old && old !== th) old.remove();
    if (!el){ el = thumb(c, "ok"); } else if (!th && !same) drawThumb(el, c);   // another item in this slot: its picture
    el.className = "gcth ok" + (clear ? "" : " pend") + (grp && !clear ? " proc" : ""); el.dataset.slot = slot; el.querySelector("small").innerHTML = tLabel(found[slot]);
    count(); persist();
    if (clear && !wasClear){ try { navigator.vibrate && navigator.vibrate(30); } catch(e){} frame.classList.add("hit"); setTimeout(() => frame.classList.remove("hit"), 500); }
  }
  // Niels (12 Dec): no holding the phone up until an item is read. Once the tooltip is found and still, CAM_PHOTOS photos are taken
  // (a blurry one is skipped), "Scan next" shows, and the item gets a card that says Processing… while its photos are read
  // in the background, one item after the other. Its photos vote together; still not clear after all of them: it stays,
  // marked to check (the check step at the end shows it)
  const groups = resume && resume.groups || []; let finishing = false;   // photos not read yet from before the camera was paused
  groups.forEach(gp => strip.append(gp.ph));
  // Check items: the camera stops, every scanned item is read now (with a percentage), then the check list shows
  async function finish(){
    if (finishing) return; finishing = true; paused = true; camStop();
    const total = groups.length + (busy ? 1 : 0); if (!total){ finishing = false; return showReview(); }
    const pc = document.createElement("div"); pc.className = "gcproc"; ov.appendChild(pc);
    const upd = () => { const left = groups.length + (busy ? 1 : 0); pc.innerHTML = `<b>Processing your items… ${Math.round(100 * (total - left) / total)}%</b><small>${total - left} of ${total} read</small>`; };
    upd(); while ((groups.length || busy) && ov.isConnected){ await new Promise(r => setTimeout(r, 250)); upd(); }
    pc.remove(); finishing = false; if (ov.isConnected) showReview(); }
  async function workGroup(gp){
    for (let i = 0; i < gp.pics.length; i++){ if (!ov.isConnected) return;
      for (let w = 0; capBusy && w < 100; w++) await new Promise(r => setTimeout(r, 100));   // the next item's photos come first, then reading goes on
      await work(gp.pics[i], false, true, i === 0 ? gp.ph : null); await new Promise(r => setTimeout(r, 30)); }   // a breath between reads: the camera picture keeps moving
    const slot = gp.ph.dataset.slot || gp.ph.dataset.dup, f = slot && found[slot];
    (window.__gcLog = window.__gcLog || []).push({n:gp.pics.length, slot:slot || null, dup:!!gp.ph.dataset.dup});
    if (!f){ gp.ph.className = "gcth bad"; gp.ph.querySelector("small").textContent = "couldn't read — scan it again"; setTimeout(() => gp.ph.isConnected && gone(gp.ph), 4000); return; }
    const el = strip.querySelector(`.gcth[data-slot="${slot}"]:not(.gone)`);
    if (f.clear === false){ f.clear = true; f.g.unsure = true; f.g.unsureKeys = f.g.unsureKeys || []; }
    if (el){ el.classList.remove("pend", "proc"); el.querySelector("small").innerHTML = tLabel(f); }
    count(); persist();
  }
  async function tick(){
    if (!paused && !touching()) dropPending();   // also while a read is still busy
    if (busy || touching() || capBusy) return;   // Niels: first the photos of an item, then the processing
    // Niels (12 Dec): scan all items first; their photos are read only once you're done (Check items)
    busy = true; try { if (queue.length){ const c = queue.shift(); await work(c, !!c.__manual); } else if (groups.length && finishing) await workGroup(groups.shift()); } finally { busy = false; }
  }
  // the check at the end: every item with its stats, editable right here, then they go into your equipment
  const statRow = (slot, g) => { const it = ITEMS.find(i => i.name === g.name), keys = [...GSTATS, ...EXSTATS].filter(([k]) => (g.st && g.st[k]) || (g.ex && g.ex[k]) || (it && it.st[k]));
    const ro = found[slot] && found[slot].ok ? "readonly" : "";
    return keys.map(([k, l]) => `<label><span>${l}</span><input type="number" inputmode="numeric" ${ro} data-rv="${slot}|${k}" value="${(g.st && g.st[k]) || (g.ex && g.ex[k]) || ''}"></label>`).join("")
      + `<label><span>Slots left</span><input type="number" inputmode="numeric" ${ro} data-rv="${slot}|slots" value="${g.slots || 0}"></label>`; };
  const showReview = () => {
    Object.values(found).forEach(f => { if (!f.ok) ensureBase(f.g); });   // all standard stats on every item, also when the scan felt sure
    paused = true; camStop(); ov.classList.add("reviewing"); scanSave({cam:{found, review:true}});
    const slots = Object.keys(found);
    rev.hidden = false;
    rev.innerHTML = `<div class="gcrhead"><b>✓ Check your items</b><small>Is every item right? Fix a name or number here if needed — then they go into your equipment.</small></div>
      <div class="gcrlist">${slots.length ? slots.map(slot => { const f = found[slot], g = f.g, ic = icon(g);
        const opts = ITEMS.filter(i => i.sub === g.sub && (!i.off || i.name === g.name)).sort((a, b) => a.lv - b.lv || a.name.localeCompare(b.name));
        return `<div class="gcritem ${f.ok ? 'locked' : ''}" data-rslot="${slot}"><div class="gcrtop">${ic ? `<img class="gcrico" src="${ic}" referrerpolicy="no-referrer" alt="" onerror="this.style.visibility='hidden'">` : `<span class="gcrico">${(SLOTS.find(x => x[0] === slot) || [0, 0, "?"])[2]}</span>`}
          <div class="gcrname"><small>${esc(slotName(slot))}</small><select data-rname="${slot}" ${f.ok ? 'disabled' : ''}><option value="">— unknown item —</option>${opts.map(i => `<option ${i.name === g.name ? 'selected' : ''}>${esc(i.name)}</option>`).join("")}</select></div>
          <button type="button" class="gcrdel" data-rdel="${slot}" aria-label="Remove">✕</button></div>
          ${unsureNote(g, f)}
          <div class="gcrstats">${statRow(slot, g)}${f.ok ? '' : `<button type="button" class="gcradd" data-radd="${slot}">＋<small>Add stat</small></button>`}</div>
          <div class="gcract">${f.ok ? '' : `<button type="button" class="gcrsm" data-ragain="${slot}">↻ Scan again</button>`}${f.fb ? '<span class="gcrsm done">✓ Feedback sent</span>' : `<button type="button" class="gcrsm" data-rfb="${slot}">💬 Something's off? Send feedback</button>`}</div>
          <button type="button" class="gcrok" data-rok="${slot}" aria-pressed="${f.ok ? 'true' : 'false'}">${f.ok ? '✓ Confirmed <small>tap to edit</small>' : '👍 This is right'}</button></div>`; }).join("") : '<div class="note">No items scanned yet.</div>'}</div>
      <div class="gcrbtns"><button type="button" class="btn" data-gc="back">← Scan more</button>${(() => { const n = slots.filter(k => found[k].ok).length;
        return n === slots.length && n ? `<button type="button" class="btn primary" data-gc="apply">✓ Add ${n} item${n > 1 ? 's' : ''}</button>` : `<button type="button" class="btn primary" disabled>Confirm every item (${n} of ${slots.length})</button>`; })()}</div>`;
  };
  const readReview = () => {
    rev.querySelectorAll("[data-rv]").forEach(inp => { const [slot, k] = inp.dataset.rv.split("|"), f = found[slot]; if (!f) return; const n = parseInt(inp.value, 10);
      if (k === "slots"){ f.g.slots = Number.isFinite(n) ? Math.max(0, n) : 0; return; }
      const into = GSTATS.some(([q]) => q === k) ? (f.g.st = f.g.st || {}) : (f.g.ex = f.g.ex || {});
      if (Number.isFinite(n) && n) into[k] = n; else delete into[k]; });
  };
  const apply = () => {
    readReview();
    // fly from the check list into the EQUIPMENT INVENTORY, then save
    const cards = [...rev.querySelectorAll("[data-rslot]")].map(el => { const ic = el.querySelector("img.gcrico"); return {slot:el.dataset.rslot, r:(ic || el).getBoundingClientRect(), src:ic ? ic.src : found[el.dataset.rslot].pic}; });
    Object.entries(found).forEach(([slot, f]) => { const g = Object.assign({}, f.g); if (g.unsure && rev.querySelector(`[data-rslot="${slot}"]`)) { delete g.unsure; delete g.unsureKeys; g.edited = true; }
      const at = placeGear(g, null); if (at) IMGS[at] = {src:f.pic, t:Date.now()}; });
    saveImgs(); save(); close(); S.gearEdit = null; renderAll();   // close() also forgets the saved scan
    try { if ($("impModal").classList.contains("open")) renderLive(); } catch(e){}
    flyIn(cards);
  };
  // 💬 feedback on one scanned item: what was read and what came out of it, once per item
  const feedbackPop = slot => {
    readReview(); const f = found[slot]; if (!f || f.fb) return;
    const pop = document.createElement("div"); pop.className = "gcadd";
    pop.innerHTML = `<div class="gcaddc"><b>💬 What's off with this ${esc(slotName(slot).toLowerCase())}?</b><small>Your note and what the scanner read are sent to the maker of this site, so the scanner gets better. ${relayOn() ? "The scanner's photos of this item go along." : "No photos are sent."}</small>
      <div class="gcfbr"><span>Reason (optional)</span>${["Wrong item", "Wrong stats", "Missing stat", "Wrong type / slot", "Other"].map(t => `<button type="button" class="chip" data-fbr="${t}">${t}</button>`).join("")}</div>
      <label>What should it be? (optional)<textarea data-fbtxt maxlength="300" rows="3" placeholder="e.g. it's a Blue Calas (M), INT +19"></textarea></label>
      <div class="gcaddb"><button type="button" class="btn" data-addno>Cancel</button><button type="button" class="btn primary" data-fbok>Send</button></div></div>`;
    ov.appendChild(pop);
    pop.addEventListener("click", async ev => {
      if (ev.target === pop || ev.target.closest("[data-addno]")) return pop.remove();
      const rb = ev.target.closest("[data-fbr]"); if (rb){ const on = !rb.classList.contains("on"); pop.querySelectorAll("[data-fbr]").forEach(x => x.classList.remove("on")); rb.classList.toggle("on", on); return; }
      const ok = ev.target.closest("[data-fbok]"); if (!ok) return; ok.disabled = true; ok.textContent = "Sending…";
      const rsel = pop.querySelector("[data-fbr].on");
      const r = await sendScanFeedback({slot, item:f.g.name || "(unknown)", stats:Object.assign({}, f.g.st, f.g.ex, {slots:f.g.slots}), plus:f.g.plus, sure:f.rank, score:f.score, read:f.raw, reason:rsel ? rsel.dataset.fbr : "", note:pop.querySelector("[data-fbtxt]").value.trim(), shots:(shots[slot] || []).slice(), pic:f.pic});
      if (r === true){ f.fb = true; persist(); pop.remove(); showReview(); }
      else { ok.disabled = !/try/i.test(r); ok.textContent = r; }
    });
  };
  // ＋ Add stat: a small pop-up — which stat (the likely one already picked) and how much
  const addPop = slot => {
    readReview(); const f = found[slot]; if (!f) return;
    const pick = likelyStat(slot, f.g), all = [...GSTATS, ...EXSTATS];
    const pop = document.createElement("div"); pop.className = "gcadd";
    pop.innerHTML = `<div class="gcaddc"><b>What do you want to add?</b><small>A stat the scan missed on your ${esc(slotName(slot).toLowerCase())}${f.g.name ? ` (${esc(f.g.name)})` : ''} — for example from a scroll.</small>
      <label>Stat<select data-addk>${all.map(([k, l]) => `<option value="${k}" ${k === pick ? 'selected' : ''}>${l}</option>`).join("")}</select></label>
      <label>Amount<input type="number" inputmode="numeric" data-addv placeholder="e.g. 5"></label><small class="gcaddhas" data-addhas></small>
      <div class="gcaddb"><button type="button" class="btn" data-addno>Cancel</button><button type="button" class="btn primary" data-addok>＋ Add</button></div></div>`;
    ov.appendChild(pop); setTimeout(() => pop.querySelector("[data-addv]").focus(), 50);
    const cur = k => (f.g.st && f.g.st[k]) || (f.g.ex && f.g.ex[k]) || 0;
    const has = () => { const k = pop.querySelector("[data-addk]").value, c = cur(k); pop.querySelector("[data-addhas]").textContent = c ? `Already +${c} — what you type here comes on top (+${c} + your number).` : ""; };
    has(); pop.querySelector("[data-addk]").addEventListener("change", has);
    pop.addEventListener("click", ev => {
      if (ev.target === pop || ev.target.closest("[data-addno]")) return pop.remove();
      if (!ev.target.closest("[data-addok]")) return;
      const k = pop.querySelector("[data-addk]").value, n = parseInt(pop.querySelector("[data-addv]").value, 10);
      if (!Number.isFinite(n) || !n){ pop.querySelector("[data-addv]").focus(); return; }
      const into = GSTATS.some(([q]) => q === k) ? (f.g.st = f.g.st || {}) : (f.g.ex = f.g.ex || {}); into[k] = (into[k] || 0) + n;
      pop.remove(); persist(); showReview();
    });
  };
  ov.addEventListener("input", e => { if (e.target.closest("[data-rv]")){ readReview(); persist(); } });
  ov.addEventListener("change", e => {
    const sel = e.target.closest("[data-rname]"); if (!sel) return;
    readReview(); const slot = sel.dataset.rname, f = found[slot], it = ITEMS.find(i => i.name === sel.value);
    f.g.name = sel.value; f.g.nameSure = !!it;
    if (it){ GSTATS.forEach(([k]) => { if (it.st[k] && !(f.g.st && f.g.st[k])) (f.g.st = f.g.st || {})[k] = it.st[k]; }); }   // another item picked: its standard stats where nothing was read
    showReview();
  });
  let rmAt = 0, touchMoved = false, tx0 = 0;
  strip.addEventListener("pointerdown", e => { touchT = Date.now(); touchMoved = false; tx0 = e.clientX; }, {passive:true});
  strip.addEventListener("pointermove", e => { touchT = Date.now(); if (Math.abs(e.clientX - tx0) > 8) touchMoved = true; }, {passive:true});
  strip.addEventListener("scroll", () => { touchT = Date.now(); touchMoved = true; }, {passive:true});
  strip.addEventListener("pointerup", () => setTimeout(() => { touchMoved = false; }, 60), {passive:true});
  ov.addEventListener("click", e => {
    const x = e.target.closest("[data-gcx]");
    if (x){ const el = x.closest(".gcth"); if (touchMoved || el.classList.contains("gone") || Date.now() - rmAt < 450) return;   // a swipe or a double tap removes nothing
      rmAt = Date.now(); if (el.dataset.slot && found[el.dataset.slot]) delete found[el.dataset.slot]; gone(el); persist(true); last = ""; return; }
    const ok = e.target.closest("[data-rok]");
    if (ok){ readReview(); const f = found[ok.dataset.rok]; if (!f) return; f.ok = !f.ok; persist(); const y = rev.querySelector(".gcrlist").scrollTop; showReview(); rev.querySelector(".gcrlist").scrollTop = y;
      if (f.ok){ const card = rev.querySelector(`[data-rslot="${ok.dataset.rok}"]`); if (card){ card.classList.add("justlocked"); setTimeout(() => card.classList.remove("justlocked"), 700); } try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
      return; }
    const fbb = e.target.closest("[data-rfb]"); if (fbb) return feedbackPop(fbb.dataset.rfb);
    const ag = e.target.closest("[data-ragain]");
    if (ag){ readReview(); const slot = ag.dataset.ragain, f = found[slot]; if (f){ f.rescan = true; f.ok = false; } persist();
      rev.hidden = true; ov.classList.remove("reviewing"); paused = false; last = ""; camStart();
      ov.querySelector(".gcstate").textContent = `↻ Scan your ${slotName(slot).toLowerCase()} again`; return; }
    const ad = e.target.closest("[data-radd]"); if (ad) return addPop(ad.dataset.radd);
    const d = e.target.closest("[data-rdel]"); if (d){ readReview(); delete found[d.dataset.rdel]; persist(); const t = strip.querySelector(`.gcth[data-slot="${d.dataset.rdel}"]`); if (t) t.remove(); count(); showReview(); return; }
    const b = e.target.closest("[data-gc]"); if (!b) return;
    const a = b.dataset.gc;
    if (a === "close") return groups.length || Object.keys(found).length ? guard.ask() : close();
    if (a === "check") return groups.length || busy ? finish() : showReview();
    if (a === "back"){ readReview(); scanSave({cam:{found}}); rev.hidden = true; ov.classList.remove("reviewing"); paused = false; camStart(); Object.entries(found).forEach(([slot, f]) => { const t = strip.querySelector(`.gcth[data-slot="${slot}"] small`); if (t) t.innerHTML = tLabel(f); }); return; }
    if (a === "apply") return apply();
    if (a === "shot"){ const c = grab(); if (!c) return; c.__manual = true; queue.push(c); frame.classList.add("flash"); setTimeout(() => frame.classList.remove("flash"), 180); tick(); }
  });
}
/* the note on an item in the check list — only say what really happened */
function unsureNote(g, f){
  const nm = k => (GSTATS.concat(EXSTATS).find(x => x[0] === k) || [k, k])[1];
  if (g.unsureKeys && g.unsureKeys.length){ const L = g.unsureKeys.map(nm), it = ITEMS.find(i => i.name === g.name);
    const vals = it ? g.unsureKeys.map(k => it.st[k]).filter(v => v !== undefined) : [];
    return `<div class="gcrwarn">🤔 I couldn't read ${L.length > 1 ? L.slice(0, -1).join(", ") + " and " + L[L.length - 1] : L[0]} — so I filled in the item's standard value${L.length > 1 ? "s" : ""}${vals.length === L.length ? ` (${vals.join(", ")})` : ""}. Please check ${L.length > 1 ? "them" : "it"}.</div>`; }
  if (f && (f.rank < 4 || !g.name || g.unsure)) return `<div class="gcrwarn">🤔 I'm not too sure about the stats — please fill in the gaps where I couldn't see. Tap <b>＋</b> to add a stat.</div>`;
  return "";
}
function defNote(g){
  const md = (g.missDef || []).filter(k => !(g.ex && g.ex[k])); if (!md.length) return "";
  const L = md.map(k => k === "wdef" ? "W.DEF" : "M.DEF").join(" and ");
  return `<div class="gcrwarn">🛡 I couldn't see the ${L} of this item, and the item list has no standard value for it. Tap <b>＋</b> to add it.</div>`;
}
/* every standard stat of the item (MeowDB) must be on it: anything missing gets its standard value, and is listed */
function ensureBase(g){
  const it = ITEMS.find(i => i.name === g.name); if (!it) return;
  [...GSTATS, ...EXSTATS].forEach(([k]) => { const b = it.st[k] || 0; if (!b) return; const into = GSTATS.some(([q]) => q === k) ? (g.st = g.st || {}) : (g.ex = g.ex || {});
    if (!into[k]){ into[k] = b; g.unsure = true; g.unsureKeys = [...new Set([...(g.unsureKeys || []), k])]; } });
}
/* the stat you'd most likely add to an item: what scrolls for your class give on that slot in Classic World */
function likelyStat(slot, g){
  const cls = (jobOf() || {}).cls || "";
  if (slot === "gloves" || slot === "weapon") return cls === "magician" ? "matk" : "watk";
  return {magician:"int", warrior:"str", bowman:"dex", thief:"luk"}[cls] || "str";
}
/* the scan in progress, kept in the browser so a sleeping / closed phone can come back to the same point */
const SCAN_KEY = "mf_scan_v1";
function scanSave(part){
  try {
    const cur = JSON.parse(localStorage.getItem(SCAN_KEY) || "null") || {};
    const nx = Object.assign(cur, part, {t:Date.now(), imp:{step:IMPW.step, only:IMPW.only || null, gearStash:IMPW.gearStash || null, gearKept:!!IMPW.gearKept}});
    if (!nx.cam && !$("impModal").classList.contains("open")) localStorage.removeItem(SCAN_KEY);
    else localStorage.setItem(SCAN_KEY, JSON.stringify(nx));
  } catch(e){ try { if (part.cam && part.cam.found){ const lean = {}; Object.entries(part.cam.found).forEach(([k, f]) => lean[k] = Object.assign({}, f, {pic:""})); localStorage.setItem(SCAN_KEY, JSON.stringify({t:Date.now(), cam:{found:lean, review:part.cam.review}, imp:{step:IMPW.step, only:IMPW.only || null}})); } } catch(e2){} }
}
function scanClear(){ try { localStorage.removeItem(SCAN_KEY); } catch(e){} }
/* on opening the site: a scan that was interrupted less than a day ago → offer to go on with it */
function scanResumeOffer(){
  let sv = null; try { sv = JSON.parse(localStorage.getItem(SCAN_KEY) || "null"); } catch(e){}
  if (!sv || !sv.t || Date.now() - sv.t > 24 * 3600e3){ scanClear(); return; }
  const n = sv.cam && sv.cam.found ? Object.keys(sv.cam.found).length : 0, step = sv.imp && sv.imp.step;
  const chk = step === "stat" && !sv.cam && sv.chk;   // on the check of your stat window
  if (!n && !chk && (!step || step === "stat" || step === "check" || step === "done")){ scanClear(); return; }   // nothing worth coming back for yet
  const where = sv.cam ? (sv.cam.review ? "checking your items" : "scanning your items") : step === "gear" ? "the equipment step" : step === "build" ? "the build step" : step === "done" ? "the last step" : chk ? "checking your stats" : "the stats step";
  const box = document.createElement("div"); box.className = "gcresume"; box.setAttribute("role", "dialog");
  box.innerHTML = `<div class="gcresc"><b>📷 Continue your scan?</b><small>You were busy with ${where}${n ? ` — ${n} item${n > 1 ? "s" : ""} scanned` : ""}. Pick up right where you left off.</small>
    <div class="gcaddb"><button type="button" class="btn" data-res="no">Start over</button><button type="button" class="btn primary" data-res="yes">▶ Continue</button></div></div>`;
  document.body.appendChild(box);
  box.addEventListener("click", e => {
    const b = e.target.closest("[data-res]"); if (!b) return; box.remove();
    if (b.dataset.res === "no"){ if (sv.imp && sv.imp.gearStash && !Object.keys(S.gear || {}).length){ S.gear = sv.imp.gearStash; save(); renderAll(); } scanClear(); return; }
    IMPW.only = sv.imp ? sv.imp.only : null; IMPW.step = (sv.imp && sv.imp.step) || "stat"; IMPW.live = false; IMPW.slots = {}; IMPW.gearStash = sv.imp ? sv.imp.gearStash : null; IMPW.gearKept = !!(sv.imp && sv.imp.gearKept);
    if (IMPW.step === "check" || IMPW.step === "cinfo" || IMPW.step === "cinfocheck") IMPW.step = "stat";
    $("impModal").classList.add("open"); try { renderAll(); renderLive(); } catch(e){}
    if (sv.cam) gearCam(sv.cam);
    else if (chk){ const im = new Image(); im.onload = () => statFromPhoto(chk, shrinkCanvas(im, 0, 0, im.width, im.height, 900), null); im.src = chk.pic; }
  });
}
setTimeout(scanResumeOffer, 900);
/* the checked items fly from their cards into their places in the EQUIPMENT INVENTORY window */
function flyIn(cards){
  if (!cards.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const eq = document.querySelector("#impGear .impeq") || document.querySelector(".eqwin"); if (!eq) return;
  eq.scrollIntoView({block:"center"});
  requestAnimationFrame(() => cards.forEach((c, i) => {
    const cell = eq.querySelector(`[data-gslot="${c.slot}"]`) || (c.slot === "overall" ? eq.querySelector(`[data-gslot="top"]`) : null); if (!cell) return;
    const t = cell.getBoundingClientRect(); cell.classList.add("flyhide");
    const im = document.createElement("img"); im.className = "gcfly"; im.src = c.src; im.referrerPolicy = "no-referrer";
    const sz = Math.max(36, Math.min(64, c.r.width)), sx = c.r.left + c.r.width / 2, sy = Math.min(innerHeight - 40, Math.max(40, c.r.top + c.r.height / 2));
    Object.assign(im.style, {left:(sx - sz / 2) + "px", top:(sy - sz / 2) + "px", width:sz + "px", height:sz + "px"});
    document.body.appendChild(im);
    const dx = t.left + t.width / 2 - sx, dy = t.top + t.height / 2 - sy, k = Math.min(t.width, t.height) * 0.78 / sz;
    const a = im.animate([{transform:"translate(0,0) scale(1) rotate(0)"},
      {transform:`translate(${dx * 0.55}px,${dy * 0.55 - 70}px) scale(${(1 + k) / 2 * 1.25}) rotate(${i % 2 ? 12 : -12}deg)`, offset:0.55},
      {transform:`translate(${dx}px,${dy}px) scale(${k}) rotate(0)`}], {duration:820, delay:150 + i * 110, easing:"cubic-bezier(.45,.05,.3,1)", fill:"forwards"});
    a.onfinish = () => { im.remove(); cell.classList.remove("flyhide"); cell.classList.add("land"); setTimeout(() => cell.classList.remove("land"), 600); };
  }));
}
document.addEventListener("click", e => { if (e.target.closest("[data-gearcam]")) camTut("gear", () => gearCam()); });
if (window.__tess) window.__tess.item = tv => photoItem(tv);   // test hook: a tooltip read → the item
document.addEventListener("click", e => { const b = e.target.closest("[data-mphelp]"); if (b) photoHelp(b.dataset.mphelp); });
/* a gallery picture is being read (phones take a while): the fields stay hidden behind a loader until the values are in */
function impLoading(on, title, sub){
  const m = $("impModal"); if (!m) return; clearTimeout(impLoading.t);
  let d = $("impLoad");
  if (!on){ m.classList.remove("imploading"); if (d) d.remove(); return; }
  if (!d){ d = document.createElement("div"); d.id = "impLoad"; d.setAttribute("role", "status"); const h = m.querySelector("#impSteps") || m.querySelector(".mhead"); h.after(d); }
  d.innerHTML = `<span class="ilspin" aria-hidden="true"></span><b>${esc(title || "Reading your screenshot…")}</b><small>${esc(sub || "This can take a moment. We're reading the data from your screenshot.")}</small>`;
  m.classList.add("imploading");
  impLoading.t = setTimeout(() => impLoading(false), 120000);   // never spins for ever
}
document.addEventListener("click", e => { if (e.target.closest('[data-close="impModal"]')) impLoading(false); });
document.addEventListener("change", e => {
  const inp = e.target.closest && e.target.closest("[data-mphoto]"); if (!inp) return;
  const fs = [...inp.files], kind = inp.dataset.mphoto, cam = inp.hasAttribute("capture"); inp.value = ""; if (!fs.length) return;
  const one = f => new Promise(res => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); res(null); }; im.src = u; });
  const many = fs.length > 1, what = kind === "gear" ? (many ? "item screenshots" : "item screenshot") : kind === "cinfo" ? "character info" : "screenshot";
  impLoading(true, `Reading your ${what}…`);
  (async () => {
    const out = []; let bad = false;
    for (const f of fs){
      if (kind === "gear" && many) impLoading(true, `Reading your item screenshots… (${out.length + 1} of ${fs.length})`);
      await new Promise(r => setTimeout(r, 30));   // let the loader show before the heavy reading starts
      const im = await one(f); if (!im){ bad = true; continue; }
      if (kind === "cinfo"){   // CHARACTER INFO may be photographed with the phone sideways: turned the way the window is found
        // (or, found nowhere, a tall picture laid on its long side), then shown with ⟲ / ⟳ and the box to fix it yourself
        const c0 = shrinkCanvas(im, 0, 0, im.naturalWidth, im.naturalHeight, 2200); let t = null, box = null;
        for (const deg of [0, 180, 90, 270]){ const tt = turnCanvas(c0, deg); let f = null; try { f = photoCharInfoFind(tt); } catch(e){} if (f && f.lx){ t = tt; if (f.box && f.canvas === tt) box = f.box; break; } }
        if (!t) t = c0.height > c0.width ? turnCanvas(c0, 90) : c0;
        impLoading(false); photoCrop(t, cc => { if (cc){ impLoading(true, "Reading your character info…"); handleCinfoPhoto(cc).finally(() => impLoading(false)); } }, "cinfo", {check:true, box}); return; }
      const big = Math.max(im.naturalWidth, im.naturalHeight) > 2200;
      // camera photos and big pictures: crop first; normal screenshots go straight in
      // a tooltip photo: the box starts around the blue see-through tooltip (you can still move it)
      let box0 = null; if (kind === "gear"){ try { box0 = tipRegion(im); } catch(e){} }
      if (cam || big) impLoading(false);   // you crop it first
      const c = (cam || big) ? await new Promise(res => photoCrop(im, res, kind, box0 ? {box:box0} : undefined)) : null;
      if ((cam || big) && !c) continue;
      impLoading(true, `Reading your ${what}…`); await new Promise(r => setTimeout(r, 30));
      if (kind === "gear"){ const cc = c || shrinkCanvas(im, 0, 0, im.naturalWidth, im.naturalHeight, 2200);
        out.push(await new Promise(res => cc.toBlob(b => res(new File([b], f.name || "photo.png", {type:"image/png"})), "image/png"))); }
      else { const cc = c || im; statFromImage(cc, cc.width || cc.naturalWidth, cc.height || cc.naturalHeight, true); return; }
    }
    if (kind === "gear" && out.length) return handleGearFiles(out, null, (i, n) => { if (n > 1) impLoading(true, `Reading your item screenshots… (${i + 1} of ${n})`); })
      .then(rs => { impLoading(false); if ((rs || []).some(r => r && r.ok) && IMPW.step === "gear") gearFlash(rs); });
    impLoading(false);   // nothing could be opened (or the crop was cancelled)
    if (bad && !out.length) toast("⚠ Couldn't open that picture");
  })().catch(() => impLoading(false));
});
/* ---------- third way in: paste screenshots into boxes (Ctrl+V) — each box turns green once it's been read ---------- */
/* the stat window couldn't be read: a warning over the picture, with a small drawing of how to take the screenshot */
function statWarn(on){
  const cv = $("impCanvas"); if (!cv) return; const wrap = cv.parentElement; let w = wrap.querySelector(".statwarn");
  if (!on){ if (w) w.remove(); return; } if (w) return;
  wrap.classList.add("swrap"); w = document.createElement("div"); w.className = "statwarn";
  w.innerHTML = `<b>⚠ ${IMPW.shut ? "Your stat window is closed" : "Couldn't read your stat window"}</b>
    <div class="swmock" aria-hidden="true"><div class="swsel"><span class="swcut">✂ Windows+Shift+S</span>
      <div class="swl"><div class="swt">CHARACTER STAT</div><i class="p"></i><i class="p"></i><i class="p"></i><i class="p"></i><i class="g"></i><i class="g"></i><i class="g"></i><div class="swdet">DETAIL ▸</div></div>
      <div class="swr"><i class="b"></i><i class="b"></i><i class="b"></i><i class="b"></i><i class="b"></i><i class="b"></i></div></div></div>
    <ol><li>Open <b>CHARACTER STAT</b> and click <b>DETAIL ▸</b> so both halves show.</li><li>Press <kbd>Windows</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> and drag around the <b>whole</b> window, both halves.</li><li>Paste it with <kbd>Ctrl</kbd>+<kbd>V</kbd>. Nothing over the window, and the game at its normal size.</li></ol>
    <button class="btn small" type="button" data-swclose="1">Got it</button>`;
  wrap.appendChild(w);
}
document.addEventListener("click", ev => { if (ev.target.closest("[data-swclose]")) statWarn(false); });
document.addEventListener("click", ev => { if (ev.target.closest("[data-gsel2]")){ const q = qState(); q.gsel = true; renderLive(); return; } const g = ev.target.closest("[data-gpick]"); if (!g || ev.target.closest("input")) return; const i = g.querySelector("input[type=file]"); if (i) i.click(); });
/* the paste box on the gear page: green with what was added, then back */
function gpBoxFlash(rs){
  const box = $("gpPaste"); if (!box) return; const L = box.querySelector(".gpleft"); if (L) L.classList.remove("sel");
  const r = (rs || []).filter(x => x && x.ok && x.slot).pop(); if (!r || !L) return;
  const slot = (SLOTS.find(z => z[0] === r.slot) || [, r.slot])[1], nm = (S.gear[r.slot] || {}).name || "";
  if (!L.dataset.html) L.dataset.html = L.innerHTML;
  box.classList.add("ok"); L.innerHTML = `<span class="gpcheck">✓</span><b style="color:#4ade80">Item added!</b><small style="color:var(--text)">${esc(slot)}${nm ? " · " + esc(nm) : ""}</small>`;
  clearTimeout(box._t); box._t = setTimeout(() => { box.classList.remove("ok"); L.innerHTML = L.dataset.html; }, 1600);
}
document.addEventListener("click", ev => { const l = ev.target.closest("[data-gsel3]"); if (l) l.classList.add("sel"); else if (!ev.target.closest("#gpPaste")){ const s0 = document.querySelector("#gpPaste .gpleft.sel"); if (s0) s0.classList.remove("sel"); } });
function gearFlash(rs){ const q = qState(); q.gflash = Date.now(); q.gsel = false;
  const r = (rs || []).filter(x => x && x.ok && x.slot).pop(); q.glast = r ? {slot:(SLOTS.find(z => z[0] === r.slot) || [, r.slot])[1], name:(S.gear[r.slot] || {}).name || ""} : null; renderLive(); setTimeout(() => { try { renderLive(); } catch(e){} }, 1700); }
/* scanning from the PC with your phone (QR code) and the debug camera are still in testing: only on the test site for now. The phone's own camera scan: liveScanOn */
/* the QR code on a computer: also on damagecheck.it (Niels, 29 Dec); phoneScanOn() keeps the debug parts on the test site */
const remoteOn = () => scanBetaOn() && (phoneScanOn() || /^((www\.)?damagecheck|party-finder)\.it$/i.test(location.hostname));
function phoneScanOn(){ return typeof openRemote === "function" && (/github\.io$/i.test(location.hostname) && /damagecheck-test/i.test(location.pathname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname)); }
function qState(){ return IMPW.q || (IMPW.q = {sel:null, stat:{}, cinfo:{}, gear:{n:0}}); }
function qslotsHtml(){
  const q = qState();
  const box = (k, ico, name, hint) => { const st = q[k] || {}, cls = st.st === "ok" ? "ok" : st.st === "bad" ? "bad" : st.st === "busy" ? "busy" : "";
    return `<div class="qslot ${cls} ${q.sel === k ? "sel" : ""}" data-qslot="${k}" tabindex="0"><span class="qico">${st.st === "ok" ? "✓" : st.st === "busy" ? "⏳" : ico}</span><b>${name}</b>
      <small>${st.txt || hint}</small><label class="qpick" title="Choose a file instead">or pick a file<input type="file" accept="image/*" ${k === "gear" ? "multiple" : ""} hidden data-qfile="${k}"></label>${shotBtn(k)}</div>`; };
  return `<div class="qopt"><div class="qhead"><button class="btn small qback" data-qback="1" title="Back to the choices">◂ Back</button><span class="scico">🖼</span><span class="sctxt"><b>Paste Screenshots</b><small>Click a box, then paste with <kbd>Ctrl</kbd>+<kbd>V</kbd>. Tip: take the screenshot with <kbd>Windows</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> — it goes straight to your clipboard. A box turns green once it's read.</small></span></div>
    <div class="qgrid">${box("stat", "📊", "1 · CHARACTER STAT", "With DETAIL ▸ open")}${qCinfoBox(box)}${box("gear", "🛡", "3 · Item tooltips", q.gear.n ? `${q.gear.n} item${q.gear.n > 1 ? "s" : ""} added — paste more` : "Optional — paste them one by one")}</div></div>`;
}
// the character info box only shows once the stat window is in and ClassicRank has been asked for your picture
function qCinfoBox(box){
  const q = qState(); if (q.stat.st !== "ok" || !q.cr) return "";
  if (q.cr.st === "busy") return `<div class="qslot busy"><span class="qico">⏳</span><b>2 · CHARACTER INFO</b><small>Looking you up on ClassicRank…</small></div>`;
  if (q.cr.st === "found") return `<div class="qslot ok"><img class="qcrpic" src="${q.cr.pic}" alt=""><b>2 · Your picture</b><small>Found ${esc(q.cr.name)} on ClassicRank — no screenshot needed</small></div>`;
  return box("cinfo", "🧍", "2 · CHARACTER INFO", "Not on ClassicRank — paste your CHARACTER INFO window for your picture");
}
/* look the name in the stat form up on ClassicRank; run again whenever the name is changed (Niels, 15 Dec),
   only the newest lookup counts so a slow answer for an old spelling can't win */
function qCrCheck(){
  const q = qState(), nm = (($("impName") || {}).value || "").trim(), tk = q.crTk = (q.crTk || 0) + 1;
  q.cr = {st:"busy"}; q.crName = nm; try { renderLive(); } catch(e){}
  const done = f => { if (q.crTk !== tk || IMPW.q !== q) return; q.cr = f && f.pic ? {st:"found", pic:f.pic, name:f.name} : {st:"none"}; renderLive(); };
  (nm ? crFind(nm) : Promise.resolve(null)).then(done, () => done(null));
}
let QCR_T = 0;
document.addEventListener("input", ev => { if (!ev.target || ev.target.id !== "impName") return;
  const q = IMPW.q; if (!q || q.stat.st !== "ok") return;
  clearTimeout(QCR_T); QCR_T = setTimeout(() => { if (ev.target.value.trim() !== q.crName) qCrCheck(); }, 700); });
function qCinfoDone(){ const q = qState(); return q.cinfo.st === "ok" || (q.cr && q.cr.st === "found"); }
function qActive(){ const m = $("impModal"); return !!(m && m.classList.contains("open") && document.querySelector("#impLive .qopt, #impLive.scopts")); }
function qTarget(){ const q = qState(); return q.sel || (q.stat.st !== "ok" ? "stat" : (q.cr && q.cr.st === "none" && q.cinfo.st !== "ok") ? "cinfo" : "gear"); }
function qImg(file){ return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = rej; im.src = u; }); }
async function qPaste(kind, files){
  const q = qState(); files = [...files].filter(f => f && f.type && f.type.startsWith("image/")); if (!files.length) return;
  IMPW.qview = true; kind = kind || qTarget(); q[kind] = Object.assign(q[kind] || {}, {st:"busy", txt:"Reading…"}); renderLive();
  try {
    if (kind === "stat"){
      impLast = {}; const im = await qImg(files[0]); statFromImage(im, im.naturalWidth, im.naturalHeight);
      const t0 = Date.now(); let n = 0;   // the photo route reads a little later: wait for it
      while (Date.now() - t0 < 9000){ n = IMP_FIELDS.filter(([k]) => impLast[k] !== undefined).length; if (n >= 8 || IMPW.shut) break; await new Promise(r => setTimeout(r, 300)); }
      const v = impLast, J = JOBS[($("impCls") || {}).value];
      const ok = n >= 8 && !IMPW.shut; statWarn(!ok);
      q.stat = ok ? {st:"ok", txt:`Read ${n} values${v.level ? " · Lv " + v.level : ""}${J ? " · " + esc(J.label) : ""} — check them below`} : {st:"bad", txt:IMPW.shut ? "The right half is closed. Click DETAIL ▸ in the game and paste a new screenshot" : "Couldn't read the stat window — is DETAIL ▸ open and the whole window in the picture?"};
      if (ok && q.sel === "stat") q.sel = null;
      if (ok) qCrCheck();
    } else if (kind === "cinfo"){
      const im = await qImg(files[0]), c = shrinkCanvas(im, 0, 0, im.naturalWidth, im.naturalHeight, 2200);
      let found = false; for (const deg of [0, 180, 90, 270]){ const f = photoCharInfoFind(turnCanvas(c, deg)); if (f && f.lx){ found = true; break; } }
      if (found){ q.cinfoC = c; q.cinfoUsed = false; q.cinfo = {st:"ok", txt:"Found the window — it's read after your stats"}; if (q.sel === "cinfo") q.sel = null; }
      else q.cinfo = {st:"bad", txt:"No CHARACTER INFO window found — keep the whole window (pink LEVEL / JOB / FAME labels) in view"};
    } else if (q.stat.st === "ok" && $("impNext") && $("impNext").offsetParent){   // stats are in: straight on to the equipment page, the item comes along
      q.pendingGear = files; q.gear = {n:0}; q.sel = null; $("impNext").click(); return;
    } else {
      const rs = await handleGearFiles(files, null) || [];   // an item replacing one you already had counts too
      const got = rs.filter(r => r && r.ok && !r.stat), add = got.length;
      q.gear.slots = [...new Set([...(q.gear.slots || []), ...got.map(r => r.slot || r.stars && "stars" || Math.random())])]; q.gear.n = q.gear.slots.length;
      q.gear.st = q.gear.n ? "ok" : "bad"; q.gear.txt = add ? `${q.gear.n} item${q.gear.n > 1 ? "s" : ""} added — paste more` : "That wasn't an item tooltip we could read — hover the item and screenshot the whole tooltip";
    }
  } catch(e){ q[kind] = Object.assign(q[kind] || {}, {st:"bad", txt:"Couldn't open that image."}); }
  renderLive();
}
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-qopen]")){ IMPW.qview = true; renderLive(); return; }
  if (ev.target.closest("[data-qback]")){ IMPW.qview = false; const q = qState(); q.sel = null; renderLive(); return; }
  if (ev.target.closest("label.qpick")) return;
  const b = ev.target.closest("[data-qslot]"); if (!b) return; const q = qState(); q.sel = q.sel === b.dataset.qslot ? null : b.dataset.qslot; renderLive();
});
document.addEventListener("change", ev => { const i = ev.target.closest && ev.target.closest("[data-qfile]"); if (!i) return; const fs = [...i.files]; i.value = ""; qPaste(i.dataset.qfile, fs); });
document.addEventListener("dragover", ev => { const b = ev.target.closest && ev.target.closest("[data-qslot]"); if (b){ ev.preventDefault(); b.classList.add("over"); } });
document.addEventListener("dragleave", ev => { const b = ev.target.closest && ev.target.closest("[data-qslot]"); if (b) b.classList.remove("over"); });
document.addEventListener("drop", ev => { const b = ev.target.closest && ev.target.closest("[data-qslot]"); if (!b) return; ev.preventDefault(); b.classList.remove("over"); qPaste(b.dataset.qslot, ev.dataTransfer.files); });
function renderImp(){
  const im = $("impLive"); if (!im) return;
  if ($("impModal").classList.contains("open") && !IMPW.live) scanSave({});   // where you are in the import, for after a sleeping phone
  const show = (id, on) => { const e = $(id); if (e) e.style.display = on ? "" : "none"; };
  const set = (id, h) => { const e = $(id); if (e && e.innerHTML !== h) e.innerHTML = h; };
  const live = IMPW.live && (!!LIVE.stream || IMPW.held);
  set("impTitle", IMPW.only === "gear" ? "🛡 Update your gear" : IMPW.only === "stat" ? "📷 Update your stat window" : "📷 Import your character stats");
  { const nx = $("impNext"); if (nx){ const q = IMPW.q, boxes = !live && !IMPW.only && (IMPW.step === "stat" || IMPW.step === "check") && !matchMedia("(max-width:900px)").matches;
      const all = q && q.stat && q.stat.st === "ok" && qCinfoDone() && q.gear && q.gear.n > 0;
      nx.textContent = boxes ? (all ? "All boxes done — next ▸" : "Skip the other boxes — next ▸") : IMPW.only === "stat" && IMPW.lvl ? "Looks good ✓" : live ? "Looks good — next: character ▸" : IMPW.only === "stat" ? "Looks good ▸" : "Looks good — next: character ▸";
      nx.classList.toggle("primary", !boxes || !!all); nx.classList.toggle("qskip", boxes && !all); } }
  if (!live && IMPW.only === "gear"){   // update gear: share the screen first
    im.className = "implive"; im.style.display = "";
    im.innerHTML = matchMedia("(max-width:900px)").matches ? phoneShot("gear") : `<span class="scico">🖥</span><span class="sctxt"><b>Update your gear: share your Maple screen</b><small>Then open your EQUIPMENT inventory and hover your items — they're read one by one.</small></span><button class="btn small go" data-liveupdgear="1">Share Maple screen</button>`;
    ["impIntro","drop","impResult"].forEach(i => show(i, false)); show("impApply", false); show("impNext", false);
    ["impSteps","impSumStat","impSumGear","impGear","impBuild","impSumBuild","impDone"].forEach(i => set(i, ""));
    return;
  }
  const shotFull = !live && !IMPW.only;   // a full new scan from screenshots / phone photos: stats → equipment → build → all set
  if (!live && (IMPW.only || IMPW.step === "stat" || IMPW.step === "check")){   // plain screenshot import (with the option to share the screen)
    im.className = "implive"; im.style.display = "";
    const phone = matchMedia("(max-width:900px)").matches;
    const opts = shotFull && !IMPW.only && !phone;   // a new scan on a computer: three big choices, or the paste-screenshot boxes
    if (opts && IMPW.qview){ im.className = "implive qview"; im.innerHTML = qslotsHtml(); }
    else if (opts){ im.className = "implive scopts";
      im.innerHTML = `<div class="scopt main"><span class="scbig">🖥</span><b>Share MapleStory screen</b><small>Stats and equipment are read straight from MapleStory — step by step.</small><button class="btn go" data-livestat="1">Share screen</button></div>`
        + (remoteOn() ? betaCard('<button class="btn" data-remotescan="1">Try it</button>') : "")
        + `<div class="scopt paste" data-qopen="1">${shotBtn("imp")}<span class="scbig">🖼</span><b>Paste Screenshots</b><small>Paste your stat window, character info and item tooltips with <kbd>Ctrl</kbd>+<kbd>V</kbd>.</small><button class="btn" data-qopen="1">Open</button></div>` + IMPBACK;
    }
    else if (phone && IMPW.man) set("impLive", manCard());
    else im.innerHTML = phone ? phoneShot("stat") : `<span class="scico">🖥</span><span class="sctxt"><b>Share MapleStory screen</b><small>Stats and equipment are read straight from MapleStory — step by step.</small></span><button class="btn small go" data-livestat="1">Share Maple screen</button>`;
    ["impIntro","drop"].forEach(i => show(i, !phone && !(shotFull && !IMPW.only))); show("impApply", !shotFull); show("impNext", shotFull);
    ["impSumStat","impSumGear","impGear","impBuild","impSumBuild","impDone"].forEach(i => set(i, ""));
    set("impSteps", shotFull ? `<span class="cur">1 · Stats</span><span>2 · Character</span><span>3 · Equipment (optional)</span><span>4 · Build</span><span>5 · All set</span>` : "");
    return;
  }
  const st = IMPW.step, order = ["stat","check","cinfo","gear","build","done"], at = order.indexOf(st === "cinfocheck" ? "cinfo" : st);
  const chip = (t, from, to) => `<span class="${at > to ? 'ok' : at >= from ? 'cur' : ''}">${at > to ? '✓ ' : ''}${t}</span>`;
  const badge = TESS.state === "off" ? "" : TESS.state === "ready" ? `<span class="tbadge ok" title="Text is read with Tesseract${TESS.mode === 'page' ? ' (on the page)' : ''}">🔬 Precise scanner on</span>`
    : TESS.state === "fail" ? `<span class="tbadge bad" title="${esc(TESS.err)}">⚠ Precise scanner couldn't start — basic reader</span>` : `<span class="tbadge">⏳ Loading precise scanner…</span>`;
  set("impSteps", badge + (IMPW.only === "gear" ? chip("1 · Equipment", 3, 3) + chip("2 · All set", 5, 5) : IMPW.only === "stat" ? chip("1 · Stats", 0, 1) + (IMPW.lvl ? chip("2 · All set", 5, 5) : chip("2 · Character", 2, 2) + chip("3 · All set", 5, 5))
    : chip("1 · Stats", 0, 1) + chip(IMPW.crUsed ? "2 · Picture from ClassicRank" : "2 · Character", 2, 2) + chip("3 · Equipment (optional)", 3, 3) + chip("4 · Build", 4, 4) + chip("5 · All set", 5, 5)));
  ["impIntro","drop"].forEach(i => show(i, false)); show("impApply", false); show("impNext", st === "check");
  show("impResult", st === "check");
  im.className = ""; im.style.display = st === "stat" || st === "check" || st === "cinfo" || st === "cinfocheck" || (shotFull && st === "gear") ? "" : "none";
  if (shotFull && st === "gear"){   // equipment from photos / screenshots of the item tooltips (or switch to sharing the screen)
    { const q = qState(); if (q.pendingGear && q.pendingGear.length){ const fs = q.pendingGear; q.pendingGear = null; setTimeout(() => handleGearFiles(fs, null).then(rs => { if ((rs || []).some(r => r && r.ok)) gearFlash(rs); renderLive(); }), 30); } }
    const phone = matchMedia("(max-width:900px)").matches;
    im.className = "implive";
    if (phone) set("impLive", phoneShot("gear", !Object.values(S.gear || {}).filter(Boolean).length));   // back here with items: no "next step" banner
    else { im.className = "implive gearopts"; const q = qState(), n = Object.values(S.gear || {}).filter(Boolean).length, flash = q.gflash && Date.now() - q.gflash < 1600;
      set("impLive", `<div class="gearpaste qslot gearbox split ${flash ? "ok" : ""}">
          ${flash ? `<div class="gpleft gpdone"><span class="gpcheck">✓</span><b>Item added!</b>${q.glast ? `<small>${esc(q.glast.slot)}${q.glast.name ? " · " + esc(q.glast.name) : ""}</small>` : ""}</div>`
          : `<div class="gpleft ${q.gsel ? "sel" : ""}" tabindex="0" data-gsel2="1"><span class="qico">🛡</span><b>Paste your item tooltips here</b>
            <small>Click here, then paste with <kbd>Ctrl</kbd>+<kbd>V</kbd>. Take the screenshot with <kbd>Windows</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> — one by one, as many as you like.</small>
            ${n ? `<span class="gpcount">${n} item${n === 1 ? "" : "s"} in your gear so far</span>` : ""}</div>`}
          <div class="gpright" data-gpick="1" title="Pick screenshots"><input type="file" accept="image/*" multiple hidden data-mphoto="gear"><span class="qico">📁</span><b>Select files</b><small>Click to pick one or more tooltip screenshots</small></div>
          ${shotBtn("gear")}
        </div>
        <div class="otheropts"><h5>Other scan options</h5>
          <div class="oorow"><span class="ooico">🖥</span><span class="sctxt"><b>Share MapleStory screen</b><small>Want to try this anyway? Just hover your items.</small></span><button class="btn small go" data-liveupdgear="1">Share screen</button></div>
          ${remoteOn() ? `<div class="oorow beta"><span class="ooico">📱</span><span class="sctxt"><b>Phone scan <span class="betatag">bèta</span></b><small><b class="remwarn">Still in testing</b> — check every value and please be patient.</small></span><button class="btn small" data-remotescan="1">Try it</button></div>` : ""}
        </div>`); }
  }
  if (st === "cinfo") set("impLive", `<div class="impbig"><div style="flex:1"><h4>👉 Now open your CHARACTER INFO window</h4>
      <ol><li>In MapleStory, <b>double-click your character</b> (or press the character info key).</li><li>Keep the CHARACTER INFO window in view — your level, job and fame are checked and a picture of your character is cut out.</li></ol>
      <div class="look"><span class="livedot"></span> Looking for your character info… <button class="btn small" data-impgo="${IMPW.only === "stat" ? "done" : "gear"}" style="margin-left:8px">Skip this step</button></div></div>
      <div class="cimock" aria-hidden="true"><div class="swt">CHARACTER INFO</div><div class="cib"><div class="cip">🧍</div><div class="cil"><i></i><i></i><i></i><i class="g"></i></div></div></div></div>`);
  if (shotFull && st === "cinfo"){   // screenshots / phone: a picture of the CHARACTER INFO window
    const phone = matchMedia("(max-width:900px)").matches;
    set("impLive", `<div class="impbig" style="flex-wrap:wrap"><div style="flex:1;min-width:0"><h4>👉 Now your CHARACTER INFO window</h4>
      <ol><li>In MapleStory, <b>double-click your character</b>.</li><li>${phone ? "Pick a screenshot below" : "Take a screenshot and paste it here (Ctrl+V), or pick it"} — your picture, level, job and fame are read from it.</li></ol>
      ${phone ? phoneShot("cinfo") : `<div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0"><label class="btn small">🖼 Pick a screenshot<input type="file" accept="image/*" hidden data-mphoto="cinfo"></label></div>`}
      <button class="btn small" data-impgo="gear" style="margin-top:8px">Skip this step</button></div></div>`);
    // your picture from ClassicRank, when it has your character: one tap instead of a photo
    if (!phone && IMPW.q && IMPW.q.cinfoC && !IMPW.q.cinfoUsed){ IMPW.q.cinfoUsed = true; const qc = IMPW.q.cinfoC; setTimeout(() => handleCinfoPhoto(qc), 30); }
    if (S.charName && IMPW.crTried !== S.charName){ const nm = IMPW.crTried = S.charName; IMPW.crPic = null; crFind(nm).then(f => { if (IMPW.crTried !== nm) return; IMPW.crPic = f && f.pic; if (IMPW.step === "cinfo") renderLive(); }); }
    if (IMPW.crPic && IMPW.crTried === S.charName) im.insertAdjacentHTML("afterbegin", `<div class="crfound"><img src="${IMPW.crPic}" alt=""><div><b>Found ${esc(S.charName)} on ClassicRank</b><small>Use this picture — no photo needed.</small></div><button class="btn primary small" data-usecr="1">✓ Use this</button></div>`);
  }
  if (st === "cinfocheck"){
    const ci = IMPW.cinfo || {}, J = ci.job && JOBS[ci.job], same = ci.job && ci.job === S.char.job, lvOk = !ci.level || ci.level === S.level;
    const row = (lab, val, ok, note) => `<div class="cirow"><span class="lbl">${lab}</span><b>${val}</b>${ok === true ? '<span class="ok">✓ matches</span>' : ok === false ? `<span class="warn">⚠ ${note}</span>` : ''}</div>`;
    set("impLive", `<div class="impcheck"><span style="font-size:24px">🧍</span><div><b>Character info read — please check</b><div class="note">Your picture is used on the Characters page and next to your name.</div></div></div>
      <div class="cicheck"><div class="cipic">${ci.pic ? `<img src="${ci.pic}" alt="">` : '<span class="note">no picture</span>'}</div><div class="cirows">
        ${ci.name ? row("Name", esc(ci.name)) : ""}
        ${row("Level", ci.level != null ? ci.level : "—", ci.level != null ? lvOk : undefined, `stat window said Lv ${S.level} — Lv ${ci.level} will be used`)}
        ${row("Job", J ? esc(J.label) : esc(ci.jobText || "—"), J ? same : undefined, `stat window said ${esc(jobOf().label)} — ${J ? esc(J.label) : ''} will be used`)}
        ${row("Fame", ci.fame != null ? ci.fame : "—")}
      </div></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin:12px 0 14px"><button class="btn" data-cinforetry="1">↻ Read again</button><button class="btn primary" data-cinfook="1">${IMPW.only === "stat" ? "Looks good ▸" : "Looks good — next: equipment ▸"}</button></div>`);
  }
  if (st === "stat") set("impLive", `<div class="impbig"><div style="flex:1"><h4>👉 Now open your CHARACTER STAT window in MapleStory</h4>
      <ol><li>Go to the MapleStory window and open the CHARACTER STAT window.</li><li>Click <b>DETAIL ▸</b> so the right part with Attack, Magic and Accuracy shows.</li><li>Keep it in view — it's read automatically, then you come back here.</li></ol>
      ${LIVE.shut ? `<div class="impwarn" role="status">${SHUT_MSG.replace("make a new scan", "it is scanned again by itself")}</div>` : ""}
      <div class="look"><span class="livedot"></span> Looking for your stat window… <button class="btn small" id="liveStop" style="margin-left:8px">Stop sharing</button></div></div>
      <div class="swmock" aria-hidden="true"><div class="swt">CHARACTER STAT</div><div class="swb"><div class="swc"><div class="r"></div><div class="r"></div><div class="r"></div><div class="r w"></div><div class="r g"></div><div class="r g"></div><div class="r g"></div><div class="r g"></div></div><div class="swc"><div class="r b"></div><div class="r b"></div><div class="r b"></div><div class="r b"></div><div class="r b"></div><div class="r b"></div><div class="r b"></div></div></div><div class="swf"><span>ABILITY POINT</span><span class="swdet">DETAIL ▸</span></div></div></div>`);
  if (st === "check") set("impLive", `<div class="impcheck"><span style="font-size:24px">🔎</span><div><b>Stats read — please check</b><div class="note">Compare them with your game. Fix anything that's off, then press <b>Looks good</b>.</div></div></div>`);
  const c = S.char;
  set("impSumStat", at >= 2 && IMPW.only !== "gear" ? `<span>✓</span><span><b>Stats</b> · ${esc(jobOf().label)} · Lv ${S.level} · STR ${c.str} · DEX ${c.dex} · INT ${c.int} · LUK ${c.luk} · ACC ${S.baseAcc}</span><button class="btn small" data-impgo="check">Change</button>` : "");
  const got = shotFull ? Object.keys(S.gear || {}).filter(k => S.gear[k]).concat(IMPW.slots && IMPW.slots.stars ? ["stars"] : [])
    : Object.keys(IMPW.slots || {}).filter(k => k === "stars" || S.gear[k]);
  if (st === "gear"){
    const itemRow = k => { const g = S.gear[k];
      const alts = (g.alts || []).filter(n => n !== g.name);
      return `<div><b>${esc(SLOTS.find(x => x[0] === k)[1])}</b>${g.name ? ' · ' + esc(g.name) : ' · <i class="near">name unknown</i>'} <span class="s">${esc([GSTATS.filter(([q]) => g.st[q]).map(([q,l]) => `${l} ${g.st[q] > 0 ? '+' : ''}${g.st[q]}`).join(' · '), EXSTATS.filter(([q]) => g.ex && g.ex[q]).map(([q,l]) => `${l} +${g.ex[q]}`).join(' · ')].filter(Boolean).join(' · ') || 'no stats')}${g.slots ? ' · ' + g.slots + ' slots' : ''}</span>
        <button class="btn ghost small impedit" data-impedit="${k}" title="Change the name or stats">✎ Edit</button>${typeof phoneScanOn === "function" && phoneScanOn() && LIVE.tipShot && LIVE.tipShot[k] ? `<button class="btn ghost small impedit" data-pcfb="${k}" title="Read wrong? Send this tooltip to the scanner (test site)">🐞</button>` : ""}
        ${IMPW.pcfbDone && IMPW.pcfbDone[k] ? `<div class="pcfb note">${esc(IMPW.pcfbDone[k])}</div>` : IMPW.pcfb === k ? `<div class="pcfb"><input class="txt" maxlength="200" placeholder="What's wrong? (optional)" data-pcfbnote><button type="button" class="btn small go" data-pcfbsend="${k}">Send</button><span class="note" data-pcfbmsg></span></div>` : ""}
        ${g.unsure && g.unsureKeys && g.unsureKeys.length ? `<div class="impunsure">🤔 I couldn't read ${esc(g.unsureKeys.map(q => (GSTATS.concat(EXSTATS).find(x => x[0] === q) || [q, q])[1]).join(', '))} on this ${esc(SLOTS.find(x => x[0] === k)[1].toLowerCase())}, so I filled in the item's standard value. Could you check it? Tap <b>✎ Edit</b> to fix it, or scan it again.</div>` : ''}
        ${alts.length && (!g.name || g.alts.length > 1) && !(LIVE.mode === "choose" && IMPW.choose === k) ? `<div class="impalts"><span class="near">Not sure which item this is — pick it:</span> ${(g.name ? [g.name] : []).concat(alts).map(n => `<button class="altpick ${n === g.name ? 'on' : ''}" data-impname="${k}|${esc(n)}">${itemIconId(n) ? `<img src="icons/${itemIconId(n)}.png" referrerpolicy="no-referrer" alt="" onerror="this.style.display='none'">` : ''}${esc(n)}</button>`).join('')}</div>` : ''}
        ${IMPW.edit === k ? `<div class="impform">${slotCard(k, SLOTS.find(x => x[0] === k)[1], SLOTS.find(x => x[0] === k)[2])}</div>` : ''}</div>`; };
    const items = got.map(k => k === "stars" ? `<div><b>${ammoName()}</b> · ${esc(curStar()[0])} <span class="s">W.ATK +${curStar()[1]}</span></div>`
      : itemRow(k)).join("");
    // seen in the EQUIPMENT INVENTORY window but not hovered yet: name only, stats come from hovering
    const seen = Object.entries(LIVE.inv || {}).filter(([k]) => !got.includes(k) && !(k === "overall" && got.includes("top")) && !(k === "top" && got.includes("overall")));
    const seenRows = seen.map(([k, v]) => `<div class="impseen"><img src="${v.pic}" alt=""><span><b>${esc((SLOTS.find(x => x[0] === k) || [k, k])[1])}</b> · ${esc(v.sure ? v.name : (v.alts || [v.name]).join(' or '))}<small>Seen in your equipment window — hover it in game for its stats</small></span></div>`).join("");
    const ch = IMPW.choose && S.gear[IMPW.choose] && LIVE.mode === "choose" ? IMPW.choose : null;
    const choosePanel = ch ? (() => { const g = S.gear[ch], lbl = SLOTS.find(x => x[0] === ch)[1];
      return `<div class="impchoose"><b>Which ${esc(lbl.toLowerCase())} is this?</b><div class="note">The picture and stats fit more than one item. Pick the right one — scanning continues after that.</div>
        <div class="chopts">${g.alts.map(n => { const it = ITEMS.find(x => x.name === n) || {st:{}, lv:0, slots:0}, id = itemIconId(n);
          return `<button class="chopt" data-impname="${ch}|${esc(n)}">${id ? `<img src="icons/${id}.png" referrerpolicy="no-referrer" alt="" onerror="this.style.visibility='hidden'">` : ''}<span><b>${esc(n)}</b><small>Lv ${it.lv} · ${esc(statLine(it.st))} · ${it.slots} slots</small></span></button>`; }).join("")}
        <button class="chopt none" data-impname="${ch}|">None of these — keep it without a name</button></div></div>`; })() : '';
    const head = !got.length && !seen.length && shotFull ? ''   // nothing read yet: the scan block above already says what to do next
      : !got.length
      ? `<div class="impcheck" style="border-color:var(--accent)"><span class="livedot"></span><div><b>${seen.length ? `Found your equipment window — ${seen.length} item${seen.length > 1 ? 's' : ''} recognised` : 'Waiting for your items…'}</b><div class="note">${shotFull ? 'Add a photo or screenshot of each item tooltip (hover the item in game first). Each item shows up here.' : seen.length ? 'Now hover each item in MapleStory so its exact stats (scrolls included) are read.' : 'Hover each item in your EQUIPMENT inventory in MapleStory.'}</div></div></div>`
      : `<div class="impcheck"><span style="font-size:24px">🔎</span><div><b>${got.length} item${got.length > 1 ? 's' : ''} ${IMPW.cr ? 'from ClassicRank' : 'read'} — please check</b><div class="note">${IMPW.cr ? 'These are the normal stats of your items: ClassicRank doesn\'t know your scrolls. Tap <b>✎ Edit</b> to put in your own numbers, or add a screenshot of the item.' : shotFull ? 'Add more items, or the same item again to fix it.' : (IMPW.held && !LIVE.stream ? 'Your screen is no longer shared.' : 'Hover more items to add them.') + ' Click an item on the left to change it.'}${LIVE.msg ? '<br>' + esc(LIVE.msg) : ''}</div></div></div>`;
    set("impGear", `<div class="impgearwrap ${shotFull && !got.length ? 'noeq' : ''}">${shotFull && !got.length ? '' : `<div class="impeq ${seen.length ? 'lit' : ''} ${got.length ? 'pick' : ''}">${(() => {
        // items recognised in the game's EQUIPMENT window light up here with their own pictures; before that: example starter gear
        const sg = {}; seen.forEach(([k, v]) => { const it = ITEMS.find(i => i.name === v.name); sg[k] = {name:v.name, sub:it ? it.sub : 0, st:{}, pic:v.pic}; });
        return got.length ? equipWindow(null, sg) : seen.length ? equipWindow(sg) : equipWindow(IMPW.noob || (IMPW.noob = noobGear())); })()}${!got.length && !seen.length && !shotFull ? `<div class="impov"><div><b>${seen.length ? "✓ Equipment window found — now hover your items" : "👉 Open your EQUIPMENT inventory in MapleStory"}</b><div class="note">Press <kbd>E</kbd> in game, then hover your mouse over your items one by one${usesStars() ? ` (and your ${ammoName().toLowerCase()})` : ''}.<br>Each one is read and shows up here.</div></div></div>` : ''}</div>`}
      <div>${PIP ? '<div class="note" style="margin-bottom:8px">Can\'t see the scan pop-up over your game? Some full screen modes hide it: set MapleStory to windowed mode.</div>' : IMPW.held && !LIVE.stream ? '<button type="button" class="btn small" style="margin-bottom:8px" data-liveupdgear="1">Share Maple screen again</button>' : pipBtn().replace("<button", '<button style="margin-bottom:8px"')}${choosePanel || head}${TESS.state === 'loading' ? '<div class="note" style="margin:6px 2px">⏳ Loading the precise scanner (about 4 MB, only the first time)…</div>' : ''}<div class="impitems">${items}${seenRows}</div>${got.length ? (() => {   // everything your equipment adds up to
        const gs = Object.values(S.gear).filter(Boolean), tot = {}, ex = {};
        gs.forEach(g => { Object.entries(g.st || {}).forEach(([k, v]) => tot[k] = (tot[k] || 0) + v); Object.entries(g.ex || {}).forEach(([k, v]) => ex[k] = (ex[k] || 0) + v); });
        if (usesStars() && got.includes("stars")) tot.watk = (tot.watk || 0) + curStar()[1];
        const parts = GSTATS.filter(([k]) => tot[k]).map(([k, l]) => `<b>${l} ${tot[k] > 0 ? '+' : ''}${Math.round(tot[k]*10)/10}</b>`).concat(EXSTATS.filter(([k]) => ex[k]).map(([k, l]) => `${l} +${ex[k]}`));
        return parts.length ? `<div class="imptotal"><span>Total from your equipment</span><div>${parts.join(' · ')}</div></div>` : ''; })() : ''}${usesStars() ? `<div class="impammo"><div class="note"><b>Your ${ammoName().toLowerCase()}</b> — hover them in game, or pick them here:</div><div class="ammorow">${AMMO().map(x => `<button data-star="${esc(x[0])}" class="${x[0] === curStar()[0] && S[ammoKey()] ? 'on' : ''}" title="${esc(x[0])} · W.ATK +${x[1]}"><img src="icons/${x[2]}.png" referrerpolicy="no-referrer" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'"><b>+${x[1]}</b></button>`).join("")}</div></div>` : ''}
      <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;justify-content:flex-end;margin-top:12px">${IMPW.only !== "gear" && !got.length ? '<span class="note" style="flex:1 1 220px"><b>Scanning your equipment is optional.</b> You can also add it later under <b>Gear &amp; Upgrades</b>.</span>' : ''}${IMPW.only === "gear" ? `<button class="btn" data-close="impModal">Cancel</button>${got.length ? '<button class="btn primary" data-impgo="done">Looks good ▸</button>' : ''}` : `<button class="btn ${got.length ? '' : 'primary'}" data-impgo="build" data-impskip="1">Skip equipment${got.length ? '' : ' ▸'}</button>${got.length ? '<button class="btn primary" data-impgo="build">Looks good — next: build ▸</button>' : ''}`}</div></div></div>`);
  } else set("impGear", "");
  // step 3: the build, from your base stats (stat window minus the gear you just scanned)
  const gk = buildGroup(), G = gk ? BUILDS[gk] : null, auto = gk ? detectBuild() : null, bcur = gk ? ((S.builds && S.builds[gk]) || auto) : null;
  const bico = k => ((BUILD_SHOW[gk] || {})[k] || []).map(n => { const id = itemIconId(n); return id ? `<img src="icons/${id}.png" referrerpolicy="no-referrer" alt="" title="${esc(n)}" referrerpolicy="no-referrer" onerror="this.style.display='none'">` : ''; }).join("");
  if (st === "build" && G){ const b = baseStats();
    set("impBuild", `<div class="impcheck"><span style="font-size:24px">🧭</span><div><b>Build detected — please check</b><div class="note">From your base stats (STR ${b.str} · DEX ${b.dex} · INT ${b.int} · LUK ${b.luk}, without gear). Pick another one if it's wrong.</div></div></div>
      <div class="bopts">${G.list.map(x => `<button class="bopt ${bcur === x.k ? 'on' : ''}" data-impbuild="${gk}:${x.k}"><span class="bt">${bcur === x.k ? '✓ ' : ''}${esc(x.l)}${x.k === auto ? ' <small>detected</small>' : ''}</span><span class="bico">${bico(x.k)}</span><span class="note">${esc(x.d)}</span></button>`).join("")}</div>
      <div style="display:flex;justify-content:flex-end"><button class="btn primary" data-impgo="done">Looks good ▸</button></div>`);
  } else set("impBuild", "");
  const bl = G ? (G.list.find(x => x.k === bcur) || G.list[0]) : null;
  set("impSumBuild", st === "done" && G ? `<span>✓</span><span><b>Build</b> · ${esc(bl.l)}</span><span class="sbico">${bico(bl.k)}</span><button class="btn small" data-impgo="build">Change</button>` : "");
  set("impSumGear", (st === "build" || st === "done") && IMPW.only !== "stat" ? `<span>✓</span><span><b>Equipment</b> · ${got.length ? got.length + ' item' + (got.length > 1 ? 's' : '') + ' read' : 'skipped'}</span><button class="btn small" data-impgo="gear">Change</button>` : "");
  set("impDone", st === "done" ? `<div class="impdone"><h4>🎉 All set!</h4><div class="note">${IMPW.only === "gear" ? 'Your equipment is updated.' : IMPW.only === "stat" ? 'Your stats are updated.' : `Your stats${got.length ? ', equipment' : ''}${buildGroup() ? ' and build' : ''} are ready.`} Press Apply to use them everywhere on the site.</div><button class="btn primary" id="impFinish">Apply</button></div>` : "");
}
function gearNotice(){
  let n = $("setNotice"); if (n) n.remove();
  const a = $("navGear"); if (!a) return; const r = a.getBoundingClientRect();
  n = document.createElement("div"); n.id = "setNotice"; n.className = "setnotice left";
  n.innerHTML = `<button type="button" class="updx" data-closenote="1" aria-label="Close">✕</button><b>✓ Your character is saved</b><div class="note">You can still change your stats and gear set here in <b>Gear &amp; Upgrades</b>.</div><div class="snbtns"><button class="btn small" data-opengear="1">Open Gear &amp; Upgrades</button><button class="btn small ghost" data-closenote="1">OK</button></div>`;
  n.style.top = (r.bottom + 10) + "px"; n.style.left = Math.max(10, r.left) + "px";
  document.body.appendChild(n); a.classList.add("pulse"); setTimeout(() => a.classList.remove("pulse"), 2400);
  requestAnimationFrame(() => n.classList.add("on"));
  setTimeout(() => { if (!n.isConnected) return; n.classList.remove("on"); setTimeout(() => n.remove(), 600); }, 9000);
}
document.addEventListener("click", ev => {
  const go = ev.target.closest("[data-impgo]");
  const nm = ev.target.closest("[data-impname]");
  if (nm){ const [k, n] = nm.dataset.impname.split("|"); const g = S.gear[k]; const it = ITEMS.find(x => x.name === n);
    if (g && it){ g.name = n; GSTATS.forEach(([q]) => { const b = it.st[q] || 0; if (b > 0 && (g.st[q] || 0) < b) g.st[q] = b; }); g.alts = [n]; }
    else if (g && !n){ g.name = ""; g.alts = []; }
    if (g){ (LIVE.picked = LIVE.picked || {})[k] = {name: n, sub: g.sub, st: JSON.parse(JSON.stringify(g.st || {}))}; }
    if (LIVE.mode === "choose"){ LIVE.mode = "gear"; LIVE.last = ""; IMPW.choose = null; pipSay("", PIP_HINT); }   // go on scanning
    save(); renderAll(); renderLive(); return; }
  const ec = ev.target.closest("#impGear .impeq.pick [data-gsel]");   // click an item in the equipment window = ✎ Edit on that item
  if (ec){ ev.stopImmediatePropagation(); let k = ec.dataset.gsel; if (ec.classList.contains("blocked")) k = "overall"; if (!S.gear[k]) return;
    IMPW.edit = IMPW.edit === k ? null : k; S.gearSel = k; S.gearEdit = IMPW.edit; renderLive();
    if (IMPW.edit){ const f = document.querySelector("#impGear .impform"); if (f) f.scrollIntoView({block:"nearest", behavior:"smooth"}); } return; }
  const ie = ev.target.closest("[data-impedit]");
  if (ie){ const k = ie.dataset.impedit; IMPW.edit = IMPW.edit === k ? null : k; S.gearSel = k; S.gearEdit = IMPW.edit; renderLive(); return; }
  if (ev.target.closest("#impGear [data-gsave], #impGear [data-gcancel]")){ setTimeout(() => { IMPW.edit = null; renderLive(); }, 0); }
  const ib = ev.target.closest("[data-impbuild]");
  if (ib){ const [gk, k] = ib.dataset.impbuild.split(":"); setBuild(gk, k); renderAll(); renderLive(); return; }
  if (go){ let st = go.dataset.impgo; if (st === "build" && !buildGroup()) st = "done"; IMPW.step = st;
    if (go.dataset.impskip && IMPW.gearStash && !Object.keys(S.gear || {}).length && stashFits()) S.gear = IMPW.gearStash;
    if (st === "build" || st === "done"){ IMPW.gearStash = null; IMPW.gearKept = true; }
    if (st === "check"){ LIVE.mode = "idle"; $("impResult").style.display = ""; }
    if (st === "gear"){ impNextGear(); return; }
    if (st === "done" || st === "build") LIVE.mode = "idle";
    if (st === "done" && IMPW.only === "stat") renderAll();
    if (st === "done" && IMPW.only === "gear") liveStop();   // all read: sharing is no longer needed
    renderLive(); return; }
  if (ev.target.closest("[data-cinforetry]")){ IMPW.step = "cinfo"; IMPW.cinfo = null; LIVE.mode = "cinfo"; renderLive(); return; }
  if (ev.target.closest("[data-cinfook]")){ applyCinfo(IMPW.cinfo); if (IMPW.only === "stat"){ IMPW.step = "done"; LIVE.mode = "idle"; renderAll(); renderLive(); } else impNextGear(); return; }
  if (ev.target.closest("[data-liveupdgear]")){ IMPW.live = true; IMPW.step = "gear"; LIVE.mode = "gear"; liveStart("gear"); return; }
  if (ev.target.closest("#impFinish")){ scanClear(); const upd = IMPW.only; IMPW.only = null; IMPW.live = false; liveStop();
    const addNew = !upd && IMPW.fromName !== undefined; IMPW.fromName = undefined;
    setTimeout(() => { try { const known = HIST.snaps.some(x => skey(x) === skey(snapNow("")));
      const sn = histSnapshot(upd === "gear" ? "Gear updated" : upd === "stat" ? "Stats updated" : known ? "Character updated" : "Character imported");
      if (sn){ S.histChar = skey(sn); save(); try { renderHistory(); renderSaveSlot(); } catch(e){} }
      if (addNew && sn) toast(known ? `🔁 ${sn.name || "Your character"} updated in your saved characters` : `➕ ${sn.name || "New character"} added to your saved characters`); } catch(e){} }, 0);
    if (upd){ $("impModal").classList.remove("open"); save(); renderAll(); toast(upd === "gear" ? "✓ Gear updated" : `✓ Stats updated: ${jobOf().label}, Lv ${S.level}`); return; } $("impModal").classList.remove("open"); renderAll(); if (!(typeof tourAfterImport === "function" && tourAfterImport())) gearNotice(); return; }
  if (ev.target.closest("[data-opengear]")){ location.hash = "#gear"; const n = $("setNotice"); if (n) n.remove(); return; }
  if (ev.target.closest("[data-closenote]")){ const n = $("setNotice"); if (n) n.remove(); return; }
});
document.addEventListener("click", ev => {
  if (ev.target.closest("#liveStart")) liveStart("gear");
  else if (ev.target.closest("[data-livestat]")) liveStart("stat");
  else if (ev.target.closest("[data-livegear]")){   // keep the same share, switch to reading equipment tooltips
    LIVE.mode = "gear"; LIVE.last = ""; pipOpen(); location.hash = "#gear"; renderAll(); renderLive();
  }
  else if (ev.target.closest("[data-pipopen]")) pipOpen();
  else if (ev.target.closest("#liveStop")) liveStop();
});
/* ---------- name the item from its picture: compare the tooltip icon with maplestory.io icons of the same type ---------- */
const ICON_FEAT = new Map();
function iconFeat(img, useAlpha){
  const c = document.createElement("canvas"), W = c.width = img.naturalWidth || img.width, H = c.height = img.naturalHeight || img.height;
  const x = c.getContext("2d", {willReadFrequently:true}); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, W, H).data;
  let bg = [0, 0, 0];
  if (!useAlpha){ const ed = []; for (let i = 0; i < W; i++){ ed.push(i*4, ((H-1)*W + i)*4); } for (let j = 0; j < H; j++){ ed.push(j*W*4, (j*W + W-1)*4); }
    const ch = k => ed.map(o => d[o+k]).sort((a, b) => a - b)[ed.length >> 1]; bg = [ch(0), ch(1), ch(2)]; }
  const on = o => useAlpha ? d[o+3] > 128 : Math.abs(d[o]-bg[0]) + Math.abs(d[o+1]-bg[1]) + Math.abs(d[o+2]-bg[2]) > 70;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  const m = useAlpha ? 0 : 3;   // skip the box border of the crop
  for (let y = m; y < H-m; y++) for (let xx = m; xx < W-m; xx++) if (on((y*W + xx)*4)){ if (xx<x0) x0=xx; if (xx>x1) x1=xx; if (y<y0) y0=y; if (y>y1) y1=y; }
  if (x1 < 0) return null;
  const N = 16, f = [];
  for (let gy = 0; gy < N; gy++) for (let gx = 0; gx < N; gx++){
    const ax = x0 + (x1-x0+1)*gx/N, bx = x0 + (x1-x0+1)*(gx+1)/N, ay = y0 + (y1-y0+1)*gy/N, by = y0 + (y1-y0+1)*(gy+1)/N;
    let r = 0, g = 0, b = 0, n = 0, t = 0;
    for (let y = Math.floor(ay); y < Math.ceil(by); y++) for (let xx = Math.floor(ax); xx < Math.ceil(bx); xx++){ const o = (y*W + xx)*4; t++; if (on(o)){ r += d[o]; g += d[o+1]; b += d[o+2]; n++; } }
    f.push(n / Math.max(1, t) > 0.4 ? [r/n, g/n, b/n] : null);
  }
  return {f, ar:(x1-x0+1)/(y1-y0+1)};
}
function featDist(a, b){
  let s = 0, n = 0;
  for (let i = 0; i < a.f.length; i++){ const p = a.f[i], q = b.f[i]; if (!p && !q) continue; n++;
    if (!p || !q){ s += 1; continue; } s += Math.min(1, (Math.abs(p[0]-q[0]) + Math.abs(p[1]-q[1]) + Math.abs(p[2]-q[2])) / 300); }
  return n ? s / n + Math.abs(Math.log(a.ar / b.ar)) * 0.3 : 9;
}
/* MSCW draws many items differently from GMS: their pictures (from MeowDB) as features, loaded once from mscw_icons.json, only when you scan */
let MSCW_ICONS = null;
function mscwIcons(){
  if (!MSCW_ICONS) MSCW_ICONS = fetch("mscw_icons.json").then(r => r.ok ? r.json() : {}).catch(() => ({})).then(t => { if (t && t.k)MSCW_K = t.k; return t || {}; });
  return MSCW_ICONS;
}
function decodeFeat(s){
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", i = s.indexOf(":"), f = [];
  for (let k = i + 1; k < s.length;){
    if (s[k] === "."){ for (let n = A.indexOf(s[k+1]); n > 0; n--) f.push(null); k += 2; continue; }
    const v = (A.indexOf(s[k]) << 6) | A.indexOf(s[k+1]); f.push([(v >> 8) * 17, ((v >> 4) & 15) * 17, (v & 15) * 17]); k += 2;
  }
  while (f.length < 256) f.push(null);
  return {f, ar: +s.slice(0, i) / 100};
}
async function ammoIconOk(cc, box){
  try {
    const url = iconCrop(cc, box); if (!url) return false;
    const im = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = url; }); if (!im) return false;
    const mine = iconFeat(im, false); if (!mine) return false;
    const feats = await Promise.all(AMMO().map(a => loadIconFeat(a[2])));
    const d = Math.min(9, ...feats.filter(Boolean).map(ft => featDist(mine, ft)));
    return d <= 0.55;
  } catch(e){ return false; }
}
function loadIconFeat(id){
  if (ICON_FEAT.has(id)) return ICON_FEAT.get(id);
  const mp = mscwIcons().then(t => (t.f && t.f[id]) ? decodeFeat(t.f[id]) : null);
  const pr0 = mp.then(ft => ft || loadGmsFeat(id));
  ICON_FEAT.set(id, pr0); return pr0;
}
function loadGmsFeat(id){
  const pr = new Promise(res => { const im = new Image(); im.crossOrigin = "anonymous";
    const to = setTimeout(() => { im.src = ""; ICON_FEAT.delete(id); res(null); }, 1200);   // slow picture server: don't make the scan wait, try again next time
    im.onload = () => { clearTimeout(to); try { res(iconFeat(im, true)); } catch(e){ res(null); } }; im.onerror = () => { clearTimeout(to); res(null); };
    im.src = `icons/${id}.png`; });
  return pr;
}
async function nameFromIcon(slot){
  const g = S.gear[slot], im = IMGS[slot]; if (!g || !im || !im.icon || g.nameSure) return;   // name already read as text
  const crop = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = im.icon; });
  if (!crop) return; const mine = iconFeat(crop, false); if (!mine) return;
  const cands = ITEMS.filter(it => it.sub === g.sub && jobFits(it, S.char.cls) && it.lv <= S.level + 10 && itemIconId(it.name));
  if (cands.length > 400) return;   // features come from the table: a few hundred comparisons is still instant
  const feats = await Promise.all(cands.map(it => loadIconFeat(itemIconId(it.name))));
  let best = null, second = null; const rank = [];
  cands.forEach((it, i) => { const ft = feats[i]; if (!ft) return;
    // stats only grow with scrolls: an item whose base stats don't fit gets a penalty, not a ban (blurry reads miss lines)
    const d = featDist(mine, ft) + fitPenalty(it, g);   // the picture, double-checked against the item's stats, defense and slots
    rank.push({it, d});
    if (!best || d < best.d){ second = best; best = {it, d}; } else if (!second || d < second.d) second = {it, d}; });
  // confident if close, or clearly closer than any other item (blurry or partly covered pictures score higher)
  const ok = best && (best.d <= 0.45 || (best.d <= 0.65 && (!second || second.d - best.d >= 0.12)));
  if (S.gear[slot] !== g) return;
  // not sure (no clear winner): keep the closest few so you can pick the right one
  rank.sort((a, b) => a.d - b.d);
  if (!ok || (second && second.d - best.d < 0.08)) g.alts = rank.filter(x => x.d <= best.d + 0.25).slice(0, 4).map(x => x.it.name); else delete g.alts;
  if (typeof save === "function") save();
  if (!ok){   // not sure which item it is, but if the name guessed from stats clearly doesn't look like this picture, drop it
    const gi = g.name ? cands.findIndex(it => it.name === g.name) : -1;
    if (gi >= 0 && feats[gi] && best && featDist(mine, feats[gi]) - best.d > 0.2){ g.name = ""; if (typeof save === "function") save(); }
    return;
  }   // tested: Blue Calas 0.32 vs Dark Calas 0.43; Emerald 0.39 vs next 0.72
  if (g.name !== best.it.name){ g.name = best.it.name; }
  // a blurry read can miss a stat line: the item has at least its base stats
  GSTATS.forEach(([k]) => { const b = best.it.st[k] || 0; if (b > 0 && (g.st[k] || 0) < b) g.st[k] = b; });
  if (typeof save === "function") save();
}
/* items scanned before naming by picture: name them once */
const NAMED_TRY = new Set();
function nameOldItems(){
  // first: an unnamed item that can only be one item (base stats + used slots)
  Object.keys(S.gear).forEach(sl => { const g = S.gear[sl]; if (!g || g.name || typeof couldBe !== "function") return;
    const m = ITEMS.filter(it => it.lv <= S.level + 10 && jobFits(it, S.char.cls) && couldBe(it, g) && Object.keys(it.st).some(k => GSTATS.some(([q]) => q === k)));
    if (m.length === 1) g.name = m[0].name; });
  const todo = Object.keys(S.gear).filter(sl => S.gear[sl] && !S.gear[sl].name && IMGS[sl] && IMGS[sl].icon && !NAMED_TRY.has(sl + JSON.stringify(S.gear[sl].st)));
  if (!todo.length) return;
  todo.forEach(sl => NAMED_TRY.add(sl + JSON.stringify(S.gear[sl].st)));
  Promise.all(todo.map(sl => nameFromIcon(sl).catch(() => {}))).then(() => { if (todo.some(sl => S.gear[sl] && S.gear[sl].name)) renderAll(); });
}

/* green notification after a good scan: stats read and the picture saved; fades out slowly */
function scanToast(r){
  if (!r || !r.ok) return;
  let txt;
  if (r.stars) txt = `${ammoName()} scanned — ${curStar()[0]} (W.ATK +${curStar()[1]})`;
  else if (r.slot){ const g = S.gear[r.slot]; if (!g) return;   // also without a cut-out picture: you always see that it was scanned
    const exl = statLineEx(g);
    txt = `${SLOTS.find(s => s[0] === r.slot)[1]} scanned${g.name ? ' — ' + g.name : ''} · ${[statLine(g.st), exl].filter(Boolean).join(' · ') || 'no stats'}${g.slots ? ' · ' + g.slots + ' slots' : ''}`; }
  else return;
  let box = document.getElementById("scanToasts");
  if (!box){ box = document.createElement("div"); box.id = "scanToasts"; document.body.appendChild(box); }
  const key = r.stars ? "stars" : r.slot;
  const ico = r.slot && IMGS[r.slot] && IMGS[r.slot].icon ? `<img src="${IMGS[r.slot].icon}" alt="">` : '<span class="stok">✓</span>';
  // same item scanned again while its notice is still up: one notice, with a counter
  let t = box.querySelector(`.scantoast[data-k="${key}"]`);
  if (t){ t.dataset.n = +t.dataset.n + 1; t.classList.remove("fade"); }
  else { t = document.createElement("div"); t.className = "scantoast"; t.dataset.k = key; t.dataset.n = 1; box.appendChild(t); }
  const n = +t.dataset.n;
  t.innerHTML = `${ico}<span>${esc(txt)}</span>${n > 1 ? `<b class="stcnt" title="Confirmed ${n} times">${n}×</b>` : ''}<button type="button" class="updx" aria-label="Close">✕</button>`;
  t.lastChild.onclick = () => t.remove();
  pipSay("ok", `${ico}<span>${esc(txt)}</span>${pipCount(key)}`);
  clearTimeout(t._f); clearTimeout(t._r);
  t._f = setTimeout(() => t.classList.add("fade"), 1300);
  t._r = setTimeout(() => t.remove(), 2000);
}
async function handleGearFiles(files, forceSlot, step){
  const msgs = [], results = [];
  for (const f of files){ if (step) step(results.length, files.length);
    const r = await readTipFile(f, forceSlot); results.push(r);
    if (r.ok && r.slot) await nameFromIcon(r.slot).catch(() => {});
    scanToast(r);
    if (r.stars){ msgs.push(r.ok ? `<span class="ok">✓</span> ${ammoName()}: ${esc(curStar()[0])} (W.ATK +${curStar()[1]})${r.amb ? ' — two kinds have this W.ATK, click that slot to switch' : ''}` : `<span class="bad">✕ Couldn't read the stars from that screenshot.</span> Pick them from the list under the inventory.`); continue; }
    if (r.ok && r.stat){ msgs.push(`<span class="ok">✓</span> Character updated from your stat window: ${esc(jobOf().label)}, Lv ${S.level}`); continue; }
    if (r.shut){ msgs.push(`<span class="bad">✕</span> ${SHUT_MSG}`); continue; }
    if (r.ok){ const g = S.gear[r.slot]; msgs.push(`<span class="ok">✓</span> ${SLOTS.find(s => s[0] === r.slot)[1]}: ${statLine(g.st)}${g.slots ? ` · ${g.slots} slots` : ''}`); }
    else if (r.job) msgs.push(`<span class="bad">✕ Not added:</span> that item is not for a ${esc(CLASS_LABEL[S.char.cls])}.`);
    else msgs.push(`<span class="bad">✕ Couldn't read that tooltip.</span> Use an uncropped PNG screenshot with the whole tooltip visible.`);
  }
  $("gearMsg").innerHTML = msgs.join("<br>");
  clearTimeout(window.__gmT); window.__gmT = setTimeout(() => { const m = $("gearMsg"); if (m) m.innerHTML = ""; }, 6000);   // confirmation fades after a few seconds
  S.gearEdit = null; renderAll();
  try { if ($("impModal").classList.contains("open")) renderLive(); } catch(e){}
  return results;
}
document.addEventListener("click", ev => {
  if (ev.target.closest("#ccImport")){ $("impModal").classList.add("open"); renderLive(); return; }
  const cell = ev.target.closest("[data-gsel]");
  if (cell){ const k = cell.dataset.gsel; if (cell.classList.contains("blocked")){ S.gearSel = "overall"; } else S.gearSel = k; if (!S.gear[S.gearSel]) S.gearEdit = null; renderGear(); return; }
  const im = ev.target.closest("[data-gimg]");
  if (im && IMGS[im.dataset.gimg]){ $("lightImg").src = IMGS[im.dataset.gimg].src; $("lightbox").classList.add("open"); return; }
  const t = ev.target.closest("[data-gedit],[data-gclear],[data-gsave],[data-gcancel],[data-gfilter],[data-gpaste],[data-jumpcalc],[data-gold]");
  if (!t) return;
  if (t.dataset.gedit){ ev.preventDefault(); S.gearEdit = t.dataset.gedit; renderGear(); return; }
  if (t.dataset.gclear){ delete S.gear[t.dataset.gclear]; if (S.gearOff) delete S.gearOff[t.dataset.gclear]; delete IMGS[t.dataset.gclear]; saveImgs(); renderAll(); return; }
  if (t.dataset.gold){ const [s, i] = t.dataset.gold.split("|"), [k, g] = oldGear(s)[i];
    if (S.statRef) S.statRef.fillTo = Date.now() + 2000;   // your stat window already counted what you wear
    placeGear(JSON.parse(JSON.stringify(g)), k); delete IMGS[k]; saveImgs(); renderAll(); return; }
  if (t.dataset.gcancel){ S.gearEdit = null; renderGear(); return; }
  if (t.dataset.gfilter){ S.gearFilter = t.dataset.gfilter; renderAll(); return; }
  if (t.dataset.jumpcalc){ S.page = "calc"; }
  if (t.dataset.gsave){
    const slot = t.dataset.gsave, st = {};
    document.querySelectorAll("[data-gf]").forEach(el => { const v = parseInt(el.value, 10); if (Number.isFinite(v) && v) st[el.dataset.gf] = v; });
    const sub = $("gfSub") ? +$("gfSub").value : SLOT_SUBS[slot][0];
    const g = {sub, st, slots: Math.max(0, parseInt($("gfSlots").value, 10) || 0), name: $("gfName").value.trim(), edited:true};   // checked by hand: no longer "unsure"
    const old = S.gear[slot]; if (old && old.ex) g.ex = old.ex; if (old && Number.isFinite(old.plus)) g.plus = old.plus;
    S.gearEdit = null; placeGear(g, slot); renderAll();
  }
});
document.addEventListener("change", ev => {
  if (ev.target.id === "ccJob"){ setJob(ev.target.value); renderAll(); return; }
  if (ev.target.id === "advMob"){ S.selectedId = ev.target.value; renderAll(); return; }
  if (ev.target.id === "gfPreset" && ev.target.value !== ""){
    const it = ITEMS[+ev.target.value];
    document.querySelectorAll("[data-gf]").forEach(el => { el.value = it.st[el.dataset.gf] || ""; });
    $("gfSlots").value = it.slots; $("gfName").value = it.name; if ($("gfSub")) $("gfSub").value = it.sub;
  }
});

/* ---------- random example character: a believable MSCW character (Lv ≤ 92) with gear that fits its job ---------- */
function randomTemplate(){
  const R = a => a[Math.floor(Math.random() * a.length)], ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const cls = R(["warrior","magician","bowman","thief"]);
  const lv = ri(15, 92);
  const tier = lv >= 70 ? "third" : lv >= 30 ? "second" : "first";
  const jobs = Object.entries(JOBS).filter(([k, j]) => j.cls === cls && (tier === "third" ? j.third : tier === "second" ? (j.sub && !j.third) : !j.sub));
  const [job, J] = R(jobs);
  const grp = cls === "thief" ? (/BANDIT/.test(J.sub || "") ? "bandit" : "assassin") : cls;
  const G = BUILDS[grp], bk = R(G.list).k;
  // base stats: 25 AP at level 1 + 5 per level, the job's minimum first
  const total = 25 + 5 * (lv - 1), need = secReq(lv);
  const min = {warrior:{str:35}, magician:{int:20}, bowman:{dex:25}, thief:{dex:bk === "none" ? DEX_FLOOR : 25}}[cls];
  const base = {str:4, dex:4, int:4, luk:4};
  let sec = bk === "std" ? need + ri(0, 6) : bk === "low" ? Math.round(need * 0.55) : bk === "str" ? 25 : grp === "assassin" || grp === "bandit" ? DEX_FLOOR : 4;
  base[G.stat] = Math.max(sec, min[G.stat] || 4);
  if (bk === "str") base.str = Math.min(lv + ri(0, 20), Math.floor(total * 0.35));   // STR bandit: STR for STR daggers
  base[G.main] = total - Object.keys(base).filter(k => k !== G.main).reduce((a, k) => a + base[k], 0);
  // set the character first, so the gear checks use these stats
  S.level = lv; S.gear = {}; S.gearOff = {}; setJob(job);
  Object.assign(S.char, base, {critRate:5, critDmg:120});
  const pickFor = (subs, spread) => {
    const ok = ITEMS.filter(it => subs.includes(it.sub) && usable(it, cls) && it.lv <= lv && wearCheck(it, null).ok);
    const own = ok.filter(it => it.job !== 0), pool = own.length ? own : ok;   // prefer gear made for this class
    const top = pool.filter(it => it.lv >= lv - (spread || 20));
    const list = top.length ? top : pool.sort((a, b) => b.lv - a.lv).slice(0, 4);
    return list.length ? R(list) : null;
  };
  const put = (slot, it) => { if (it) S.gear[slot] = {sub:it.sub, st:Object.assign({}, it.st), slots:it.slots || 0, name:it.name}; };
  { // weapon: one of the strongest you can wear (STR bandits: a STR dagger)
    let ws = ITEMS.filter(it => J.weapons.includes(it.sub) && usable(it, cls) && it.lv <= lv && wearCheck(it, null).ok && (bk !== "str" || it.req[0] > 0));
    if (!ws.length) ws = ITEMS.filter(it => J.weapons.includes(it.sub) && usable(it, cls) && it.lv <= lv && wearCheck(it, null).ok);
    if (ws.some(it => it.job !== 0)) ws = ws.filter(it => it.job !== 0);   // a real class weapon, not a fun one (umbrella, plunger…)
    const pw = it => (cls === "magician" ? (it.st.matk || 0) : (it.st.watk || 0));
    ws.sort((a, b) => pw(b) - pw(a)); put("weapon", ws.length ? R(ws.slice(0, 3)) : null); }
  if (Math.random() < 0.5) put("overall", pickFor([2])); if (!S.gear.overall){ put("top", pickFor([1])); put("bottom", pickFor([3])); }
  ["hat","gloves","shoes","cape","earrings"].forEach(sl => { if (Math.random() < 0.85) put(sl, pickFor(SLOT_SUBS[sl])); });
  if (S.gear.weapon && !TWO_HANDED.includes(S.gear.weapon.sub) && cls !== "bowman" && Math.random() < 0.6) put("shield", pickFor([7]));
  // totals as the stat window would show them
  const gs = Object.values(S.gear).reduce((a, g) => addSt(a, g.st), {});
  ["str","dex","int","luk"].forEach(k => S.char[k] = base[k] + (gs[k] || 0));
  if (usesStars()){ const am = AMMO().filter(a => a[1] <= 15 + lv / 3); S[ammoKey()] = R(am.length ? am : AMMO())[0]; }
  const c = S.char, w = S.gear.weapon ? S.gear.weapon.sub : defaultWeapon(), wm = WEAPON_MODEL(w);
  const W = Math.max(1, (gs.watk || 0) + (usesStars() ? curStar()[1] : 0)), P = c[wm.P] || 0, Q = wm.Q.reduce((s, k) => s + (c[k] || 0), 0), m = tier === "first" ? 0.15 : 0.5;
  c.atkMax = Math.round(W * (1 + (P * wm.W + Q) / 100)); c.atkMin = Math.round(W * (0.8 + (P * m * wm.W + Q) / 100));
  c.magic = Math.floor(c.int / 2) + (gs.matk || 0);
  S.baseAcc = accFromStatWindow(cls, lv, c);
  S.builds = Object.assign({}, S.builds, {[grp]: bk}); S.buildTpl = grp; if (S.buildPick) delete S.buildPick[grp]; S.statWin = null; S.charTemplate = Date.now(); S.gearSel = null; S.charName = "Random template"; expSet(null); S.charPic = null; S.charLook = null;
  Object.keys(IMGS).forEach(k => delete IMGS[k]); saveImgs();
  renderAll();
  setTimeout(() => { try { histSnapshot("Random character"); renderSaveSlot(); renderHistory(); } catch(e){} }, 0);   // every random character gets a row in the history
  toast(`🎲 Example character: ${jobOf().label}, Lv ${lv}${BUILDS[grp] ? ' · ' + G.list.find(x => x.k === bk).l : ''}. Import your own stats any time.`);
}
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-randomchar]")) randomTemplate();
  if (ev.target.closest("[data-openimport]")) $("btnNewScan").click();
});

/* while the camera / check screens are open the page behind them must not scroll */
new MutationObserver(() => document.documentElement.classList.toggle("camopen", !!document.querySelector(".gcam,.mpcrop,.gcadd,.gcresume"))).observe(document.body, {childList:true});

/* feedback from the scanner → the site's contact form (Web3Forms). Once per item (the button is gone after), and at most
   8 a day from one device, so it can't be used to spam */
/* the name from many reads: the read closest to all the others (fewest letters to change, summed). A misread usually adds or
   swaps one letter, each in its own way ("Thiranduil", "Thrandulil", "Thranduyil"), so the true name sits in the middle */
function nameMedoid(reads){
  if (!reads.length) return "";
  const lev = (a, b) => { const d = Array.from({length:b.length + 1}, (_, j) => j); for (let i = 1; i <= a.length; i++){ let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++){ const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
  const uniq = [...new Set(reads)], n = r => reads.filter(x => x === r).length;
  return uniq.map(u => ({u, s:reads.reduce((t, r) => t + lev(u, r), 0)})).sort((a, b) => a.s - b.s || n(b.u) - n(a.u))[0].u;
}
/* the grey reads of the name (PaddleOCR on the plain grey strip) read names without a "j" nearly always right (Thranduil,
   xEris, SeizureVi), but "j" as "i". So they decide only when at least 80% of them (and at least `min`) are the same clean
   string AND all reads together have that string more often than any other: Tijgertje123 keeps winning on the pixel-font
   model's many exact reads when Paddle says "Tiigertje123" */
function nameGreyPick(all, grey, min){
  const ok = r => r.length >= 3 && /[A-Za-z]/.test(r) && !/[0-9][A-Za-z]/.test(r), c = {}, n = {};
  grey.filter(ok).forEach(r => c[r] = (c[r] || 0) + 1); const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0];
  if (!top || top[1] < min || top[1] < grey.length * 0.8) return null;
  all.forEach(r => n[r] = (n[r] || 0) + 1);
  return Object.entries(n).every(([k, v]) => k === top[0] || v < n[top[0]]) ? top[0] : null;
}
// one scan session: a stats scan starts a new one, the items scanned after it belong to it (same folder in the debug repo)
function scanSession(fresh){ if (fresh || !window.__scanSess) window.__scanSess = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19) + "-" + Math.random().toString(36).slice(2, 8); return window.__scanSess; }
// the test site has the debug relay: feedback goes there with the item's photos, so the scanner can learn from them
// who sent it, when logged in with Discord (window.mfDiscord = {id, name}, set by the login code); only used to tell Niels who wrote a hostile note
function dbgUser(){ const u = window.mfDiscord; return u && u.id ? {id:String(u.id), name:String(u.name || "")} : undefined; }
const relayOn = () => typeof DBG_RELAY !== "undefined" && !!DBG_RELAY && phoneScanOn();
// every finished stat window scan is saved (only its picture) on the live site too
const scanUploadOn = () => typeof DBG_RELAY !== "undefined" && !!DBG_RELAY;
/* PC scan, test site: 🐞 on an item row sends the tooltip it read (and your note) to the debug relay, like the phone's feedback */
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-pcfb]"); if (t){ IMPW.pcfb = IMPW.pcfb === t.dataset.pcfb ? null : t.dataset.pcfb; renderImp(); return; }
  const b = e.target.closest("[data-pcfbsend]"); if (!b || b.disabled) return;
  const k = b.dataset.pcfbsend, g = S.gear[k], box = b.closest(".pcfb"), note = (box.querySelector("[data-pcfbnote]") || {}).value || "", msg = box.querySelector("[data-pcfbmsg]");
  if (!g || !LIVE.tipShot || !LIVE.tipShot[k]) return; b.disabled = true; b.textContent = "Sending…";
  const r = await sendScanFeedback({slot:k, item:g.name || "", plus:g.plus, stats:g.st, sure:!!g.nameSure, score:null, note:note.trim(), reason:"pc", read:"", shots:[LIVE.tipShot[k]]});
  (IMPW.pcfbDone = IMPW.pcfbDone || {})[k] = r === true ? "🐞 Sent — thanks!" : (r || "Couldn't send"); if (r !== true) setTimeout(() => { delete IMPW.pcfbDone[k]; renderImp(); }, 4000);
  IMPW.pcfb = null; renderImp();
});
async function sendScanFeedback(info){
  if (relayOn()){
    const jpg = c => { try { return c.toDataURL("image/jpeg", 0.9).split(",")[1] || ""; } catch(e){ return ""; } };
    let photos = (info.shots || []).map(jpg).filter(Boolean).slice(-3);
    if (!photos.length && info.pic) photos = [await new Promise(res => { const im = new Image(); im.onload = () => { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d").drawImage(im, 0, 0); res(jpg(c)); }; im.onerror = () => res(""); im.src = info.pic; })].filter(Boolean);   // after a restart: the small picture on its card
    const data = {when:new Date().toISOString(), source:"item-feedback", session:scanSession(), discord:dbgUser(), ua:navigator.userAgent, screen:[screen.width, screen.height, devicePixelRatio],
      form:{name:"", job:jobOf().label, level:S.level}, item:{slot:info.slot, reason:info.reason || "", chose:info.item, plus:info.plus, stats:info.stats, rank:info.sure, score:info.score, note:info.note || "", read:info.read || ""},
      photos:photos.map((p, i) => ({file:`photo-${i + 1}.jpg`}))};
    try { const r = await fetch(DBG_RELAY, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({data, photos})});
      const j = await r.json().catch(() => ({})); if (r.ok && j.ok) return true; } catch(e){}
    // the relay didn't take it: the mail below still carries the text
  }
  const day = new Date().toISOString().slice(0, 10); let log = {}; try { log = JSON.parse(localStorage.getItem("mf_fb") || "{}"); } catch(e){}
  if (log.d !== day) log = {d:day, n:0};
  if (log.n >= 8) return "Thanks — that's enough feedback for today";
  if (typeof CF_KEY === "undefined") return "Couldn't send";
  const lines = [`Scanner feedback — ${info.slot}`, `Item it chose: ${info.item}${Number.isFinite(info.plus) ? ` (+${info.plus})` : ""}`, `Stats it ended with: ${JSON.stringify(info.stats)}`, `Confidence: rank ${info.sure}, score ${Math.round((info.score || 0) * 10) / 10}`,
    `Reason: ${info.reason || "(none)"}`, `Note: ${info.note || "(none)"}`, `Job / level: ${jobOf().label} · Lv ${S.level}`, `Device: ${navigator.userAgent.slice(0, 160)}`, "", "What the text reader saw:", info.read || "(nothing)"];
  try {
    const r = await fetch("https://api.web3forms.com/submit", {method:"POST", headers:{"Content-Type":"application/json", Accept:"application/json"},
      body:JSON.stringify({access_key:CF_KEY, subject:"[Damage Check] Scanner feedback: " + info.item, from_name:"Damage Check scanner", botcheck:"", message:lines.join("\n")})});
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.success === false) return "Couldn't send — try later";
    log.n++; try { localStorage.setItem("mf_fb", JSON.stringify(log)); } catch(e){}
    if (info.note) waNote({kind:"item", slot:info.slot, item:info.item, reason:info.reason || "", note:info.note, discord:dbgUser()});
    return true;
  } catch(e){ return "No connection — try later"; }
}
