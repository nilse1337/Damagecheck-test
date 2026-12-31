/* monsters that fly (MeowDB "fly" pose) */
const FLYING_MOBS = new Set(["stirge","golden stirge","malady","flyeye","jr. boogie 1","jr. boogie 2"]);   // Jr. Boogies float: out for warriors too
const ELEMENTS = ["fire","ice","lightning","holy","poison"];
function parseEl(code){
  const out = {fire:0, ice:0, lightning:0, holy:0, poison:0}; code = code || "";
  const map = {f:"fire", i:"ice", l:"lightning", h:"holy", p:"poison"};
  for (let k = 0; k < code.length; k++){
    const c = code[k], el = map[c.toLowerCase()]; if (!el) continue;
    if (c !== c.toLowerCase()) out[el] = 1; else out[el] = code[k+1] === "!" ? -2 : -1;
  }
  return out;
}

/* ---------- SKILLS (MeowDB MSCW skill tables, value per skill level) ---------- */
const R = (a, b, step, last) => { const o = []; for (let v = a; o.length < b; v += step) o.push(v); if (last !== undefined) o[o.length-1] = last; return o; };
/* 3rd job: checked against the skill texts of the closed test (maplestory.io, MCW CBT2), 31 Dec 2026. Left out: Shout (50%, for combos) and what is no plain % of your attack (Poison Mist, Shadow Meso, Meso Explosion, Band of Thieves) */
const SKILLS = [
  {k:"basic", cls:"all", job:"Any", name:"Basic attack", type:"phys", v:[100]},
  // Magician
  {k:"energy-bolt", cls:"magician", job:"1st", name:"Energy Bolt", type:"magic", v:R(90,20,2,130), ms:[1,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10]},
  {k:"magic-claw", cls:"magician", job:"1st", name:"Magic Claw", type:"magic", hits:2, v:R(45,20,1,65), ms:[1,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10]},
  {k:"fire-arrow", cls:"magician", job:"F/P", name:"Fire Arrow", type:"magic", el:"fire", v:R(120,30,2,180), ms:"A", note:"burn DoT not included"},
  {k:"poison-breath", cls:"magician", job:"F/P", name:"Poison Breath", type:"magic", el:"poison", v:R(60,30,1,90), ms:"A", note:"poison DoT not included"},
  {k:"cold-beam", cls:"magician", job:"I/L", name:"Cold Beam", type:"magic", el:"ice", v:R(120,30,2,180), ms:"A"},
  {k:"thunder-bolt", cls:"magician", job:"I/L", name:"Thunder Bolt", type:"magic", el:"lightning", tg:6, v:R(50,30,1,80), ms:"A"},
  {k:"holy-arrow", cls:"magician", job:"Cleric", name:"Holy Arrow", type:"magic", el:"holy", v:R(110,30,2,170), ms:[1,1,1,1,2,2,2,2,3,3,3,4,4,4,5,5,5,6,6,6,7,7,7,8,8,8,9,9,9,10]},
  {k:"explosion", cls:"magician", job:"F/P Mage", name:"Explosion", type:"magic", el:"fire", tg:4, v:R(90,30,3,180), ms:"B"},
  {k:"element-composition-fp", cls:"magician", job:"F/P Mage", name:"Element Composition", type:"magic", el:"fire", v:R(160,30,3,250), ms:"B"},   // fire and poison in one; only fire is counted on a monster
  {k:"ice-strike", cls:"magician", job:"I/L Mage", name:"Ice Strike", type:"magic", el:"ice", tg:6, v:R(60,30,2,120), ms:"B"},
  {k:"thunder-spear", cls:"magician", job:"I/L Mage", name:"Thunder Spear", type:"magic", el:"lightning", tg:2, v:R(150,30,3,240), ms:"B"},
  {k:"element-composition-il", cls:"magician", job:"I/L Mage", name:"Element Composition", type:"magic", el:"ice", v:R(160,30,3,250), ms:"B"},   // ice and lightning in one; only ice is counted on a monster
  {k:"shining-ray", cls:"magician", job:"Priest", name:"Shining Ray", type:"magic", el:"holy", tg:4, v:R(70,30,2,130), ms:"B"},
  // Warrior
  {k:"power-strike", cls:"warrior", job:"1st", name:"Power Strike", type:"phys", v:R(160,20,5,260)},
  {k:"slash-blast", cls:"warrior", job:"1st", name:"Slash Blast", type:"phys", tg:6, v:R(70,20,3,130)},
  {k:"panic", cls:"warrior", job:"Crusader", name:"Panic", type:"phys", v:R(230,30,3,320)},
  {k:"coma", cls:"warrior", job:"Crusader", name:"Coma", type:"phys", tg:6, v:R(100,30,2,160)},
  {k:"charged-blow", cls:"warrior", job:"White Knight", name:"Charged Blow", type:"phys", tg:4, v:R(150,30,2,210)},
  {k:"dragon-fury", cls:"warrior", job:"Dragon Knight", name:"Dragon Fury", type:"phys", tg:4, v:R(150,30,3,240)},
  {k:"dragon-roar", cls:"warrior", job:"Dragon Knight", name:"Dragon Roar", type:"phys", tg:8, v:R(120,30,2,180)},
  {k:"piercing-crusher", cls:"warrior", job:"Dragon Knight", name:"Piercing Crusher", type:"phys", tg:3, v:[170,175,180,185,190,200,110,114,118,122,126,130,134,140,100,104,108,112,116,120,124,130,90,94,98,102,106,110,114,120], hitsAt:lv => lv <= 14 ? 2 : 3},
  // Bowman
  {k:"arrow-blow", cls:"bowman", job:"1st", name:"Arrow Blow", type:"phys", v:R(160,20,4,240)},
  {k:"double-shot", cls:"bowman", job:"1st", name:"Double Shot", type:"phys", tg:2, v:R(80,20,2,120)},
  {k:"arrow-bomb", cls:"bowman", job:"Hunter", name:"Arrow Bomb", type:"phys", tg:6, v:R(70,30,2,130)},
  {k:"iron-arrow", cls:"bowman", job:"Crossbowman", name:"Iron Arrow", type:"phys", tg:6, v:R(120,30,2,180)},
  {k:"inferno", cls:"bowman", job:"Ranger", name:"Inferno", type:"phys", el:"fire", tg:4, v:R(115,30,2,175)},
  {k:"arrow-rain", cls:"bowman", job:"Ranger", name:"Arrow Rain", type:"phys", hits:2, tg:4, v:R(60,30,2,120)},
  {k:"strafe-r", cls:"bowman", job:"Ranger/Sniper", name:"Strafe", type:"phys", v:[80,82,84,86,88,90,92,94,96,98,100,102,104,106,110,85,86,87,88,89,90,91,92,93,94,95,96,97,98,100], hitsAt:lv => lv <= 15 ? 3 : 4},
  {k:"arrow-eruption", cls:"bowman", job:"Sniper", name:"Arrow Eruption", type:"phys", tg:4, v:R(130,30,4,250)},
  {k:"blizzard", cls:"bowman", job:"Sniper", name:"Blizzard", type:"phys", el:"ice", tg:4, v:R(130,30,2,190)},
  // Thief
  {k:"double-stab", cls:"thief", job:"1st", name:"Double Stab", type:"phys", hits:2, v:R(80,20,4,160)},
  {k:"lucky-seven", cls:"thief", job:"1st", name:"Lucky Seven", type:"l7", hits:2, v:R(50,20,4,130)},
  {k:"drain", cls:"thief", job:"Assassin", name:"Drain", type:"phys", v:R(180,30,2,240)},
  {k:"savage-blow", cls:"thief", job:"Bandit", name:"Savage Blow", type:"phys", v:[65,66,67,68,69,70,71,72,73,75,65,66,67,68,69,70,71,72,73,75,65,66,67,68,69,70,71,72,73,75], hitsAt:lv => lv <= 10 ? 4 : lv <= 20 ? 5 : 6},
  {k:"steal", cls:"thief", job:"Bandit", name:"Steal", type:"phys", tg:2, v:R(120,30,2,180)},
  {k:"avenger", cls:"thief", job:"Hermit", name:"Avenger", type:"phys", tg:4, v:R(90,30,2,150)},
  {k:"assaulter", cls:"thief", job:"Chief Bandit", name:"Assaulter", type:"phys", v:R(480,30,4,600)}
];
const MS_A = [1,1,1,1,1,2,2,2,3,3,3,4,4,4,5,5,5,6,6,6,7,7,7,8,8,8,9,9,9,10];
const MS_B = [1,1,1,2,2,2,3,3,3,4,4,4,5,5,5,6,6,6,7,7,7,8,8,8,9,9,9,10,10,10];
SKILLS.forEach(s => { if (s.ms === "A") s.ms = MS_A; if (s.ms === "B") s.ms = MS_B; s.max = s.v.length; });
const skillByKey = k => SKILLS.find(s => s.k === k) || SKILLS[0];

/* accuracy at the highest level, from the game's own skill texts (Classic World 3.1). Bless gives none here: 15% less damage taken */
const BUFFS = [["nimble","Nimble Body",15],["precise","Precise Strikes",20],["focus","Focus",25],["bless","Bless",0],["mastery","Sword Mastery",20]];
/* who gets them. Of all weapon masteries only Sword Mastery gives accuracy: Fighter, Page and what they become, with a sword in hand (9, 12; an unknown weapon counts as one) */
const BUFF_JOBS = {nimble:["thief"], focus:["bowman"], precise:["warrior"], mastery:["fighter","crusader","page","whiteknight"]};
const buffFits = (k, job, weapon) => !BUFF_JOBS[k] || (BUFF_JOBS[k].includes(job) || BUFF_JOBS[k].includes((JOBS[job] || {}).cls)) && !(k === "mastery" && weapon && ![9, 12].includes(weapon.sub));
const CLASSES = {
  warrior:{label:"Warrior",stat:"Total DEX",div:2.5,add:10},
  bowman:{label:"Bowman",stat:"Total DEX",div:4.8,add:20},
  thief:{label:"Thief",stat:"Total DEX",div:4,add:15},
  magician:{label:"Magician",stat:"Total INT",div:5.1,add:20},
  beginner:{label:"Beginner",stat:"Total DEX",div:2.5,add:5}
};

/* ---------- ACCURACY MATH ---------- */
function hitChance(lv, acc, mobLv, eva, mode){
  if (eva <= 0) return 1;
  if (acc <= 0) return 0;
  const L = Math.max(0, mobLv - lv);
  if (mode === "prebb"){ const d = (1.84 + 0.07*L) * eva; return Math.max(0, Math.min(1, acc/d - 1)); }
  const A = acc*100/(10*L + 255);
  if (A <= 0) return 0;
  const D = A - eva;
  if (D >= 25 + L*(0.5*lv + 15)) return 1;
  const f = 0.15 + 0.20/(1 + Math.exp(D/12));
  const q = eva/A;
  if (q <= 1 - f) return 1;
  if (q >= 1 + f) return 0;
  return Math.max(0, Math.min(1, (1 + f - q)/(2*f)));
}
function exactAccFor(lv, mobLv, eva, rate, mode){
  if (eva <= 0) return 0;
  if (mode === "prebb"){ const b=(1.84+0.07*Math.max(0,mobLv-lv))*eva; return rate<=0?b:b*(1+rate); }
  const ok = a => { const p=hitChance(lv,a,mobLv,eva,mode); return rate<=0 ? p>0 : p>=rate; };
  let lo=0, hi=Math.max(50, eva*5);
  while(!ok(hi) && hi<1e5) hi*=2;
  for(let i=0;i<54;i++){ const m=(lo+hi)/2; if(ok(m)) hi=m; else lo=m; }
  return hi;
}
function intAccFor(lv, mobLv, eva, rate, mode){
  if (eva <= 0) return 0;
  const ex = exactAccFor(lv, mobLv, eva, rate, mode);
  const ok = a => { const p=hitChance(lv,a,mobLv,eva,mode); return rate<=0 ? p>0 : p>=rate; };
  let n = Math.max(0, Math.ceil(ex - 1e-9) - 2);
  while(n > 0 && ok(n-1)) n--;
  while(!ok(n)) n++;
  return n;
}
function when100(lv, acc, mobLv, eva, mode){
  if (hitChance(lv, acc, mobLv, eva, mode) >= 1) return {txt:"Now", cls:"ok", sort:0};
  for (let l = lv+1; l <= Math.min(200, mobLv); l++) if (hitChance(l, acc, mobLv, eva, mode) >= 1) return {txt:"Lv " + l, cls:"near", sort:l - lv};
  const need = intAccFor(Math.max(lv, mobLv), mobLv, eva, 1, mode) - acc;
  return {txt:"+" + need + " ACC", cls:"bad", sort:1000 + need};
}
const classAcc = (cls, lv, prim, luk) => { const c=CLASSES[cls]; return Math.floor((1.2*prim + 2*lv + 0.6*luk)/c.div + c.add); };

/* Element Amplification (F/P and I/L Mage, 3rd job): Lv 1-29 = (104 + Lv)%, Lv 30 = 135% — only counts for those jobs */
function ampMul(){ const j = (typeof JOBS !== "undefined" && JOBS[S.char.job]) || {}; const tags = j.tags || [];
  if (!S.dmgBuffs.amp || !(tags.includes("F/P Mage") || tags.includes("I/L Mage"))) return 1;
  const lv = Math.max(1, Math.min(30, +S.dmgBuffs.ampLv || 30)); return lv >= 30 ? 1.35 : (104 + lv) / 100; }
/* ---------- DAMAGE MATH (MeowDB MSCW damage formula) ---------- */
function skillAt(sk, lv){
  lv = Math.max(1, Math.min(sk.max, lv || sk.max));
  return { S: sk.v[lv-1]/100, ms: sk.ms ? sk.ms[lv-1] : 0, hits: sk.hitsAt ? sk.hitsAt(lv) : (sk.hits || 1), lv };
}
function rawRange(sk = skillByKey(S.skill), lv = S.skillLv){
  const c = S.char, at = skillAt(sk, lv);
  if (sk.type === "magic"){
    const MT = c.magic + (S.dmgBuffs.meditation ? 25 : 0) + potSum("matk");
    const m = (at.ms/10 + 0.1) * 0.7;
    const amp = ampMul();
    return {min: at.S*MT*(1 + c.int*m/125)*amp, max: at.S*MT*(1 + c.int/125)*amp, at, sk, type:"magic"};
  }
  const potW = potSum("watk");
  if (sk.type === "l7"){
    const Q = c.str + c.dex;
    const watk = c.atkMax / (1 + (c.luk*2.5 + Q)/100) + potW;
    return {min: at.S*watk*(0.8 + (c.luk*0.5*3 + Q)/100), max: at.S*watk*(1 + (c.luk*3 + Q)/100), at, sk, type:"phys"};
  }
  // potion W.ATK: attack grows with total W.ATK; estimate your W.ATK from the stat-window attack
  let f = 1;
  if (potW){ const cl = c.cls, P = cl === "bowman" ? c.dex : cl === "thief" ? c.luk : c.str, Q = cl === "bowman" ? c.str : cl === "thief" ? c.str + c.dex : c.dex;
    const mult = cl === "warrior" ? 4.4 : 3.5, W = c.atkMax * 100 / Math.max(1, P * mult + Q); f = 1 + potW / Math.max(1, W); }
  return {min: c.atkMin*at.S*f, max: c.atkMax*at.S*f, at, sk, type:"phys"};
}
function levelScale(charLv, mobLv){
  const gap = mobLv - charLv;
  if (gap <= 0) return 1;
  if (gap < 10) return 1/(1 + gap*gap*0.005);
  return 1/(1 + gap*0.05);
}
function elMult(sk, mob){
  if (!sk.el) return 1;
  const r = mob.el[sk.el] || 0;
  return r === 1 ? S.weakMul : r === -1 ? S.strongMul : r === -2 ? 0 : 1;
}
const clampDmg = v => v <= 0 ? 0 : Math.trunc(Math.max(1, Math.min(99999, v)));
function damageVs(mob, rr, hit){
  const def = rr.type === "magic" ? mob.mdef : mob.pdef;
  const defF = 100/(def + 100), em = elMult(rr.sk, mob), ls = levelScale(S.level, mob.level);
  const k = defF*em*ls;
  const c = Math.max(0, Math.min(100, S.char.critRate + potSum("critRate")))/100, d = Math.max(0, (S.char.critDmg + potSum("critDamage"))/100 - 1);
  const lo = clampDmg(rr.min*k), hi = clampDmg(rr.max*k), critHi = clampDmg(rr.max*k*(1+d));
  const avgHit = (lo + hi)/2 * (1 + c*d);
  const hitP = hit;   // spells use the same hit check as physical attacks (MeowDB formula page)
  const perCast = avgHit * rr.at.hits * hitP;
  const ko = perCast > 0 ? Math.ceil(mob.hp / perCast) : Infinity;
  const best = critHi > 0 ? Math.ceil(mob.hp / (critHi*rr.at.hits)) : Infinity;
  const worst = lo > 0 ? Math.ceil(mob.hp / (lo*rr.at.hits)) : Infinity;
  const out = {def, defF, em, ls, lo, hi, critHi, avgHit, perCast, ko, best, worst, hitP, c, cm:1 + d, k, hp:mob.hp, lines:rr.at.hits};
  out.koAvg = ko; out.ko = reliableKo(out);   // count on a number of hits only when it kills more than 85% of the time
  return out;
}
/* fewest hits that kill more than 85% of the time (from the kill odds); a lower count with 85% or less isn't reliable */
function reliableKo(dm){
  if (!Number.isFinite(dm.ko) || dm.ko > 40 || !(dm.hi > 0)) return dm.ko;
  return hitsFor(dm, 0.85) || dm.ko;
}
/* fewest hits that kill more than a share p of the time; null = more than 99 hits */
function hitsFor(dm, p){
  const od = killOdds(dm); let cum = 0;
  if (od) for (let n = 1; n <= 99; n++){ cum += od(n); if (cum > p + 1e-9) return n; }
  return null;
}
/* chance to kill in exactly n casts (random damage in the range, crits, misses) */
const KILLODDS = new Map();   // the same numbers give the same answer: keep it between renders
function killOdds(dm){
  if (!(dm.hi > 0) || !Number.isFinite(dm.best)) return null;
  const key = dm.hp + "|" + dm.lo + "|" + dm.hi + "|" + dm.lines + "|" + dm.hitP + "|" + dm.c + "|" + dm.cm;
  const hit = KILLODDS.get(key); if (hit) return hit;
  if (KILLODDS.size > 4000) KILLODDS.clear();
  const f = killOddsExact(dm); KILLODDS.set(key, f); return f;
}
/* Worked out, not simulated, so more damage never needs more hits. First dead[k] = the chance that k hits that land are enough
   (the spread of their total damage), then the chance that k of the casts' hits land. Damage is counted in steps of g:
   1 up to KO_STEPS HP, larger above that. */
const KO_STEPS = 1500;
function killOddsExact(dm){
  const M = Math.ceil(Math.min(dm.hp, KO_STEPS)), g = dm.hp / M, edge = 0.5 + 0.5 / g;   // edge: the part of the last step that is really enough
  // a hit's damage is spread evenly over a..b: whole steps weigh the same, the first and last step count for a part
  const spread = (lo, hi, w) => { const a = (Math.min(99999, lo) - 0.5) / g + 0.5, b = Math.max((Math.min(99999, hi) - 0.5) / g + 0.5, a + 1e-6), A = Math.floor(a), B = Math.floor(b);
    return {A, B, first:w * (Math.min(b, A + 1) - a) / (b - a), mid:w / (b - a), last:B > A ? w * (b - B) / (b - a) : 0}; };
  const parts = [spread(dm.lo, dm.hi, 1 - dm.c)]; if (dm.c > 0) parts.push(spread(dm.lo * dm.cm, dm.hi * dm.cm, dm.c));
  let sum = new Float64Array(M + 1), open = 1; sum[0] = 1;   // sum[v] = chance that the hits so far did v steps together
  const dead = [0], at = (P, v) => v < 0 ? 0 : P[v];
  const more = () => { const P = new Float64Array(M + 1), next = new Float64Array(M + 1); let t = 0;   // one more hit that lands
    for (let v = 0; v <= M; v++){ P[v] = t += v < M ? sum[v] : 0; }
    for (const {A, B, first, mid, last} of parts) for (let v = A; v <= M; v++)
      next[v] += first * (v - A < M ? sum[v - A] : 0) + (B > A ? last * (v >= B ? sum[v - B] : 0) + mid * (at(P, v - A - 1) - at(P, v - B)) : 0);
    // what is left alive: everything below M, plus the part of step M that falls just short
    let live = 0; for (let v = 0; v < M; v++) live += next[v];
    live += next[M] * (1 - edge); sum = next; open = live; dead.push(1 - live); };
  const cum = [0]; let land = [1], tries = 0;   // land[k] = chance that k of the tries so far landed
  const upTo = n => { while (cum.length <= n){
      for (let l = 0; l < dm.lines; l++){ tries++; const L = new Array(land.length + 1).fill(0);
        land.forEach((p, k) => { L[k] += p * (1 - dm.hitP); L[k + 1] += p * dm.hitP; }); land = L; }
      let c = 0; for (let k = 0; k <= tries; k++){ if (k >= dead.length && open > 1e-9) more(); c += land[k] * (k < dead.length ? dead[k] : 1); }
      cum.push(c); }
    return cum[n]; };
  return n => n > 0 ? upTo(n) - upTo(n - 1) : 0;
}

/* ---------- STATE ---------- */
const KEY = "msacc-fire-ice-v4";
const DEFAULTS = {
  level:30, baseAcc:65, potion:0, element:"none", buffs:{}, darkness:0, mode:"mscw",
  bClass:"warrior", bPrimary:25, bLuk:4, bGear:0, weakMul:1.25, strongMul:0.75,
  char:{cls:"warrior", job:"warrior", str:132, dex:30, int:4, luk:4, atkMin:59, atkMax:172, magic:2, critRate:5, critDmg:120},
  skill:"power-strike", skillLv:20, dmgBuffs:{}, tab:"acc",
  search:"", region:"all", status:"all", elFilter:"all", sort:"level:1",
  selectedId:"m19", pinned:{}, overrides:{}, customMobs:[], theme:"dark"
};
let S = JSON.parse(JSON.stringify(DEFAULTS));
try { const raw = localStorage.getItem(KEY); if (raw){ const p = JSON.parse(raw); S = Object.assign({}, S, p, {char:Object.assign({}, DEFAULTS.char, p.char || {})}); } } catch(e){}
if (!S.pots){ S.pots = S.potion >= 7 ? ["ssniper"] : S.potion >= 5 ? ["sniper"] : []; } S.potion = 0;   // old single ACC-potion setting
S.topCollapsed = true; S.topList = null;   // the top-5 lists start folded on every visit
function save(){ if (window.__resetting) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e){} }

const $ = id => document.getElementById(id);
const clamp = (v, lo, hi, def) => { v = parseInt(v, 10); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pct = p => (p*100).toFixed(1) + "%";
const fmt = n => Number.isFinite(n) ? String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : "∞";   // same as toLocaleString("en-US"), much faster

/* potions & food buffs (the game's own item texts, Classic World 3.1). A new one only when a drop, a quest reward or a sale confirms it. Different groups stack; within a group the newest one counts */
const POTIONS = [
  ["warrior","Warrior Potion","atk",{watk:10}],["drake","Drake's Blood","atk",{watk:12}],["cider","Cider","atk",{watk:15, acc:-5}],["turkey","Turkey Leg (event)","atk",{watk:30}],
  ["magicpot","Magic Potion","matk",{matk:10}],["sap","Sap of Ancient Tree","matk",{matk:12}],["cranberry","Cranberry Sauce (event)","matk",{matk:30}],
  ["inkwell","Inkwell's Blessing (event)","both",{watk:50, matk:50}],
  ["sniper","Sniper Potion","acc",{acc:5}],["ricecake","Moon Bunny's Flower Rice Cake","acc",{acc:5}],["ssniper","Supreme Sniper Potion","acc",{acc:7}],
  ["sharp","Sharpness Potion","crit",{critRate:3}],["keeneye","GM's Blessing of the Keen Eye","crit",{critRate:10}],
  ["destruct","Destructive Potion","critd",{critDamage:3}],
  ["speedpot","Speed Potion","speed",{speed:8}],
  ["dexpot","Dexterity Potion","eva",{evasion:5}],["sdex","Supreme Dexterity Potion","eva",{evasion:7}],
  ["drakemeat","Drake's Meat","def",{wdef:10}]];
const POT_GROUPS = {atk:"Weapon attack", matk:"Magic attack", both:"Weapon + magic attack", acc:"Accuracy", crit:"Critical rate", critd:"Critical damage", speed:"Speed", eva:"Evasion", def:"Defense"};
function potSum(k){ return (S.pots || []).reduce((t, id) => { const p = POTIONS.find(x => x[0] === id); return t + (p && p[3][k] || 0); }, 0) + (k === "watk" && S.dmgBuffs.rage ? 40 : 0); }   // Rage counts like a potion
/* "Show all" under Buffs: party buffs of every job, then your job's own skills [id, name, who (class or 2nd job tag; "" = everyone), skill id of the picture (per first weapon of the job), what it does].
   At the highest level, from the game's own skill texts (Classic World 3.1). Only Rage and Meditation change a number on the site */
const PARTY_BUFFS = [["rage","Rage","",1101004,"+40 W.ATK · −40 W.DEF"],["meditation","Meditation","",2101000,"+25 Magic"],["haste","Haste","",4101001,"+30 Speed · +10 Jump"]];
const OWN_BUFFS = [["ironbody","Iron Body","warrior",1001000,"+40% W.DEF"],["ironwill","Iron Will","SPEARMAN",1301004,"+50 W.DEF · 35% no knockback"],
  ["booster","Weapon Booster","2nd",{9:1101002, 15:1301002, 19:3101001, 20:3201001, 21:4201000, 22:4101000},"Attack speed +2 stages"],
  ["mguard","Magic Guard","magician",2001000,"Damage goes to MP"],["marmor","Magic Armor","magician",2001001,"+120 W.DEF · +120 M.DEF"],["invincible","Invincible","CLERIC",2301002,"Less physical damage"],
  ["soul","Soul Arrow","bow2",{19:3101003, 20:3201003},"No arrows used up"],["darksight","Dark Sight","thief",4001001,"Can't be hit, can't attack"],["nimblefeet","Nimble Feet","","0001002","+10 Speed for 30 sec"]];
// the ones a job has itself, with their picture
const ownBuffs = job => { const j = JOBS[job] || {}, tg = j.tags || [], sub = j.sub, mage = j.cls === "magician";
  return OWN_BUFFS.filter(([, , w]) => !w || w === j.cls || (w === "2nd" ? !!sub && !mage : w === "bow2" ? !!sub && j.cls === "bowman" : w === "CLERIC" ? tg.includes("Cleric") : w === "SPEARMAN" && /SPEARMAN|DRAGON/.test(sub || "")))
    .map(([k, n, w, ic, fx]) => [k, n, w, ic[(j.weapons || [])[0]] || ic, fx]); };
function buffSum(){ return BUFFS.reduce((s,[k,,v]) => s + (S.buffs[k] && buffFits(k, S.char.job, (S.gear || {}).weapon) ? v : 0), 0); }
function totalAcc(){ return Math.max(0, S.baseAcc + potSum("acc") + buffSum()); }

/* raw: RAW, or SOON.mobs (not in the game yet: ids without the m) */
function monsters(raw = RAW){
  const soon = raw !== RAW, base = raw.map(([rid,name,level,avoid,region,flags,code,hp,pdef,mdef,exp]) => {
    const id = soon ? "m" + rid : rid, ov = S.overrides[id] || null;
    const el = parseEl(code);
    const fire = ov && ov.fire !== undefined ? ov.fire : el.fire, ice = ov && ov.ice !== undefined ? ov.ice : el.ice;
    return {
      id, name, region, soon, isBoss:!!(flags&1), isUndead:!!(flags&2), isPQ:!!(flags&4), isFly:FLYING_MOBS.has(String(name).replace(/\s*\(.*\)\s*$/,"").trim().toLowerCase()), isCustom:false,
      def:{level, avoid, fire:el.fire, ice:el.ice, hp, pdef, mdef},
      level: ov ? clamp(ov.level,1,200,level) : level,
      avoid: ov ? clamp(ov.avoid,0,999,avoid) : avoid,
      hp: ov && ov.hp !== undefined ? ov.hp : hp, pdef: ov && ov.pdef !== undefined ? ov.pdef : pdef, mdef: ov && ov.mdef !== undefined ? ov.mdef : mdef, exp,
      fire, ice, el:Object.assign({}, el, {fire, ice}),
      elSrc: ov && (fire !== el.fire || ice !== el.ice) ? "edited" : (code ? "mscw" : "none"),
      isEdited: !!ov
    };
  });
  if (soon) return base;
  const cus = S.customMobs.map(m => Object.assign({}, m, {isCustom:true, isEdited:false, elSrc:"custom", exp:0,
    el:{fire:m.fire, ice:m.ice, lightning:0, holy:0, poison:0}, def:{level:m.level, avoid:m.avoid, fire:m.fire, ice:m.ice, hp:m.hp, pdef:m.pdef, mdef:m.mdef}}));
  return base.concat(cus);
}

function evaluate(m, rr){
  const lv=S.level, acc=totalAcc(), mode=S.mode;
  const raw = hitChance(lv, acc, m.level, m.avoid, mode);
  const hit = raw * (1 - Math.max(0, Math.min(100, S.darkness))/100);
  const acc100 = intAccFor(lv, m.level, m.avoid, 1, mode);
  const accMin = intAccFor(lv, m.level, m.avoid, 0, mode);
  const missing = Math.max(0, acc100 - acc);
  const w = when100(lv, acc, m.level, m.avoid, mode);
  const skEl = rr.sk.el;
  const myWeak = skEl ? m.el[skEl] === 1 : false;
  const myStrong = skEl ? m.el[skEl] < 0 : false;
  const dmg = damageVs(m, rr, hit);
  return Object.assign({}, m, {raw, hit, acc100, accMin, missing, spare: acc - acc100, when:w, myWeak, myStrong, dmg,
    elScore:(m.fire===1?2:0)+(m.ice===1?2:0)+(m.fire===-1||m.ice===-1?0.5:0)});
}

