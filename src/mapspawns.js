/* best map per monster (MeowDB map data: spawns of that monster / all spawns on the map, respawn rate) */
const MOB_MAP = {}; "Snail=Snail Hunting Ground I~Maple Road~40~40~0.7|Blue Snail=Snail Hunting Ground III~Maple Road~21~42~0.8|Shroom=Mushroom Garden~Rainbow Street~23~35~1|Red Snail=The Field West of Amherst~Rainbow Street~24~66~0.5|Stump=The Tree That Grew II~Victoria Road~28~70~1|Slime=The Tree That Grew II~Victoria Road~30~70~1|Pig=Thicket Around the Beach II~Victoria Road~18~48~1|Orange Mushroom=Mushroom Garden~Hidden Street~15~34~1.3|Ribbon Pig=L Forest I~Victoria Road~21~73~1|Dark Stump=West Domain of Perion~Victoria Road~21~65~1|Octopus=Damp Tree-Forest~Dungeon~19~46~0.8|Green Mushroom=West Rocky Mountain III~Victoria Road~32~67~0.9|Bubbling=Line 1 <Area 1>~Kerning City Subway~64~64~0.8|Axe Stump=The Forest North of Ellinia~Victoria Road~13~69~1|Blue Mushroom=The Blue Mushroom Forest~Hidden Street~16~32~1|Ghost Stump=Excavation Site I~Victoria Road~23~33~1.2|Stirge=Transfer Area~Kerning City Subway~38~38~0.7|Mano=Thicket Around the Beach III~Victoria Road~1~35~1.5|Jr. Necki=Dangerous Croko I~Warning Street~27~54~1|Horny Mushroom=Ant Tunnel IV~Dungeon~41~64~0.6|Dark Axe Stump=East Rocky Mountain V~Victoria Road~25~51~1.2|Wooden Mask=Excavation Site II~Victoria Road~30~53~0.8|Zombie Mushroom=Ant Tunnel III~Dungeon~61~99~0.6|Rocky Mask=Excavation Site III~Victoria Road~17~25~1.2|Wild Boar=The Land of Wild Boar II~Hidden Street~23~33~1|Evil Eye=The Cave of Evil Eye III~Dungeon~38~40~1.1|Iron Hog=Pig Park II~Hidden Street~22~22~0.7|Fairy=Lingering Regret~Deep Passage~5~42~0.5|King Clang=The King's Sandbar~Hidden Street~1~16~0.9|Ligator=The Swamp of Despair I~Warning Street~41~63~1|Fire Boar=The Burnt Land V~Warning Street~26~48~0.9|Curse Eye=Tree Dungeon, Forest Up North IX~Victoria Road~20~20~0.8|Jr. Wraith=Line 2 <Area 1>~Kerning City Subway~83~97~0.9|Jr. Boogie 1=The Valley of Death~Hidden Street~3~26~0.8|Jr. Boogie 2=Perilous Descent I~Deep Passage~3~23~0.5|Stumpy=Parched Land~Victoria Road~1~10~1|Lupin=Monkey Swamp I~Hidden Street~28~31~1|Lorang=A Look-Out Shed Around the Beach~Florina Road~36~63~1|Glowshroom=Hanging Gardens of Rot~Hidden Street~21~69~0.5|Cold Eye=The Tunnel That Lost Light I~Dungeon~32~52~0.8|Raffle=Forgotten Entrance II~Shallow Passage~14~32~0.8|Mushmom=Someone Else's House~Hidden Street~1~16~1.3|Zombie Lupin=Monkey Swamp III~Hidden Street~31~37~1.1|Golden Stirge=Primeval Forest II~Shallow Passage~6~19~1|Aqumander=Hanging Gardens of Rot~Hidden Street~29~69~0.5|Skeledog=Remains <Tomb> I~Victoria Road~16~23~1.1|Copper Drake=East Rocky Mountain VII~Victoria Road~22~57~0.8|Echopus=Lingering Regret~Deep Passage~16~42~0.5|Tortie=Hot Sand~Florina Road~25~38~1|Rafflesia=Hanging Gardens of Rot~Hidden Street~19~69~0.5|Mummydog=Remains <Tomb> III~Victoria Road~15~21~1.4|Wraith=Line 2 <Area 3>~Kerning City Subway~68~68~0.9|Shade=Cabin of the Forsaken~Hidden Street~1~1~1|Clang=Lorang and Clang~Florina Road~29~47~0.9|Drake=Drake's Meal Table~Dungeon~23~56~0.6|Duskmander=Rotting Shaft II~Deep Passage~14~23~0.8|Croco=Dangerous Croko II~Warning Street~24~54~1|Myewood=Lingering Regret~Deep Passage~21~42~0.5|Malady=The Forest of Evil II~Hidden Street~23~39~1|Zombie Mushmom=The Grave of Mushmom~Dungeon~1~16~1|Stone Golem=Golem's Temple III~Victoria Road~10~23~1.3|Rotten Mushroom=Precipice of Darkness~Deep Passage~17~38~0.6|Skeleton Soldier=Camp 1~Victoria Road~20~25~1|Dark Stone Golem=Sleepy Dungeon V~Dungeon~19~88~0.4|Sporewood=Dilapidated Tomb~Deep Passage~7~24~0.6|Red Drake=Dangerous Valley II~Hidden Street~17~30~1|Rotten Mushmom=Someone Else's Grave~Hidden Street~1~8~1|Wild Kargo=Wild Kargo's Area~Dungeon~14~31~1|Officer Skeleton=Camp 3~Victoria Road~14~20~1.1|Tauromacis=Sanctuary Entrance I~Dungeon~4~17~0.8|Commander Skeleton=Remains <Cliff>~Victoria Road~14~17~0.6|Taurospear=Sanctuary Entrance IV~Dungeon~5~12~0.8|Jr. Balrog=The Cursed Sanctuary~Dungeon~1~1~0.8".split("|").forEach(p => { const i = p.indexOf("="), [map, street, n, total, rate] = p.slice(i+1).split("~"); MOB_MAP[p.slice(0, i)] = {map, street, n:+n, total:+total, rate:+rate}; });
const mapId = m => m && (m.id || MAP_IDS[m.map + "~" + m.street]);
/* a map's EXP and mesos per hour come from every monster on it. They only stand for a monster that gives at least half as much of both (spawns x per kill) as the one that gives the most there:
   a level 4 Red Snail is not worth what the boars around it pay. And the number must be possible with that monster alone: no more kills an hour than KPH_MAX, no more of them looted than LOOT_MAX
   (the most anyone reached on maps with one kind of monster, 26 Dec: 2,095 and 1,268; there players pick up about half of what drops: LOOTED).
   Nor do players more than 10 levels above you say what you can earn */
const KPH_MAX = 2200, LOOT_MAX = 1300, LOOTED = 0.52;
const MAP_TOP = new Map();   // map id -> [EXP, mesos] of the monster that gives the most
function mobMain(e, m, n, x){
  const id = m.id, mr = mapMesoRate(m), mz = mobMesos(e).avg; if (x.exp > KPH_MAX * e.exp || x.lv > S.level + 10 || mr && (mr.mesos > LOOT_MAX * mz || mr.lv > S.level + 10)) return false;
  if (!MAP_TOP.has(id)) MAP_TOP.set(id, RAW.filter(x => !(x[5] & 1)).reduce((t, x) => { const q = (MOB_MAPS[x[0].slice(1)] || []).find(q => q[0] === id); return q ? [Math.max(t[0], q[1] * x[10]), Math.max(t[1], q[1] * mobMesos({id:x[0], name:x[1], level:x[2]}).avg)] : t; }, [0, 0]));
  const t = MAP_TOP.get(id); return n * e.exp * 2 >= t[0] && n * mz * 2 >= t[1];
}
/* the map to train a monster on: the one with the best average EXP / hr (Maple Classic Tracker, around your level),
   out of the maps with at least half as many of that monster as its fullest map where it is a main monster (mobMain). None tracked: the fullest map, without a rate (side) */
const MM = {d:0, lv:0, c:new Map()};
function mobMap(e){
  if (e.soon){ const [id, n] = (MOB_MAPS[e.id.slice(1)] || []).reduce((t, q) => q[1] > t[1] ? q : t, ["", 0]); return n ? {map:MAP_NAMES[id][0], street:MAP_NAMES[id][1], id, n, total:Object.values(MOB_MAPS).reduce((t, L) => t + ((L.find(q => q[0] === id) || [0, 0])[1]), 0), side:1} : null; }   // not in the game yet: its fullest map
  const base = MOB_MAP[e.name] || MOB_MAP[String(e.name).replace(/\s*\(.*\)$/, "")] || null;
  if (!base || base.n <= 1 || !EXPR.d) return base;
  if (MM.d !== EXPR.d || MM.lv !== S.level || MM.cls !== jobOf().cls){ MM.d = EXPR.d; MM.lv = S.level; MM.cls = jobOf().cls; MM.c.clear(); }
  if (MM.c.has(e.id)) return MM.c.get(e.id);
  let best = base, bk = [-1, -1];
  for (const [id, n] of MOB_MAPS[String(e.id).replace(/^m/, "")] || []){
    if (n * 2 < base.n || !MAP_NAMES[id]) continue;
    const [map, street] = MAP_NAMES[id], m = {map, street, id}, x = mapExpRate(m); if (!x || !mobMain(e, m, n, x)) continue;
    const k = [x.near ? 1 : 0, x.all ? x.all[0] : x.exp];
    if (k[0] > bk[0] || k[0] === bk[0] && k[1] > bk[1]){ bk = k;
      best = id === mapId(base) ? base : {map, street, id, n, total:Object.values(MOB_MAPS).reduce((t, L) => t + ((L.find(q => q[0] === id) || [0, 0])[1]), 0), rate:(Object.values(MOB_MAP).find(q => q.map === map && q.street === street) || base).rate}; }
  }
  best = bk[0] >= 0 ? {...best, best:1} : {...base, side:1};
  MM.c.set(e.id, best); return best;
}
/* the ideal way to train on a monster for YOUR class: map, solo/party size, spawns per person
   and how well it suits your job/skill */
function trainPlan(e){
  const m = mobMap(e); if (!m) return null;
  const boss = e.isBoss || m.n <= 1;
  const party = boss ? Math.min(6, Math.max(2, Math.ceil(e.hp / 20000))) : Math.max(1, Math.min(6, Math.round(m.n / 9)));
  const per = m.n / party;
  const j = jobOf(), sk = RR.sk, magic = RR.type === "magic", el = sk.el;
  const healer = /Cleric|Priest/.test(j.label), mobSkill = (RR.at && RR.at.mobs > 1) || /bolt|blizzard|explosion|arrow bomb|strafe|panic|crusher|avenger|savage|meteor|thunder|poison mist/i.test(sk.name || "");
  // how it suits you
  const pro = [], con = [];
  if (el && e[el] === 1) pro.push(`weak to your ${el}`);
  if (el && e[el] === -1) con.push(`resists your ${el}`);
  if (healer && e.isUndead) pro.push("undead: your Heal hits it");
  if (e.raw < 1) con.push("you don't always hit it");
  const myDef = magic ? (e.mdef || 0) : (e.pdef || 0), otherDef = magic ? (e.pdef || 0) : (e.mdef || 0);
  if (myDef >= 25) con.push(`high ${magic ? "M" : "P"}.DEF`); else if (otherDef >= 25 && myDef < 10) pro.push(`low ${magic ? "M" : "P"}.DEF`);
  if (!boss && m.n >= 20 && mobSkill) pro.push("many spawns for your mobbing skill");
  const fit = con.length && !pro.length ? "poor" : pro.length > con.length ? "good" : "ok";
  // conditions to train here
  const cond = [];   // [level ok|warn|bad, text]
  const isWar = j.cls === "warrior", isBandit = /BANDIT/.test(j.sub || "");
  if (e.isFly) cond.push(isWar ? ["bad", "🪽 Flying — not doable for warriors (too little speed & jump)"]
    : isBandit ? ["warn", "🪽 Flying — only with max Haste"]
    : ["ok", `🪽 Flying — fine for ${magic ? "spells" : "ranged attacks"}`]);
  if (boss) cond.push(["warn", `👑 Boss — party of ${party} + potions`]);
  if (e.isUndead && healer) cond.push(["ok", "💀 Undead — your Heal damages it"]);
  if (el && e[el] === -1) cond.push(["warn", `resists ${el} — use a non-${el} skill`]);
  if (!cond.length) cond.push(["ok", "✓ No special conditions"]);
  return {m, party, per, boss, fit, pro, con, cond, me:j.label.replace(/ \(3rd\)| \(1st job\)/, "")};
}

/* mesos per kill (MeowDB player reports: [min, max, drop %]) */
const MOB_MESOS = {"m2":[3,4,100],"m8":[12,14,100],"m4":[6,9,100],"m5":[9,12,100],"m10":[18,23,100],"m6":[7,32,100],"m7":[12,16,100],"m9":[17,20,100],"m17":[40,49,100],"m12":[25,29,100],"m14":[31,37,100],"m11":[21,26,100],"m700004":[450,1100,100],"m15":[33,38,100],"m18":[42,51,100],"m13":[25,30,100],"m16":[36,44,100],"m23":[53,60,100],"m19":[43,51,100],"m22":[49,59,100],"m20":[46,50,100],"m24":[50,62,100],"m21":[50,76,100],"m26":[50,99,100],"m31":[63,79,100],"m35":[68,81,100],"m30":[63,77,100],"m29":[61,72,100],"m36":[64,92,100],"m32":[63,74,100],"m700007":[1000,1100,100],"m38":[80,97,100],"m40":[87,106,100],"m700000":[1800,2200,100],"m700006":[216,242,100],"m45":[98,117,100],"m43":[92,113,100],"m700002":[1150,1405,100],"m62":[100,120,100],"m63":[110,130,100]};
/* average mesos per kill; monsters without reports: estimated from level (≈ 2.15 × level, as the reported ones) */
function mobMesos(e){
  const base = String(e.name).replace(/\s*\(.*\)\s*$/, "").trim().toLowerCase();
  let r = MOB_MESOS[e.id];
  if (!r){ const twin = RAW.find(x => String(x[1]).trim().toLowerCase() === base && MOB_MESOS[x[0]]); if (twin) r = MOB_MESOS[twin[0]]; }
  if (r) return {avg: (r[0] + r[1]) / 2 * (r[2] / 100), min:r[0], max:r[1], est:false};
  const v = Math.round(e.level * 2.15 * (e.isBoss ? 25 : 1));
  return {avg:v, min:v, max:v, est:true};
}
/* rough kills per hour: attack time per hit + a little to move and loot, capped by how fast your share of the map respawns */
function killsPerHour(e, ko, plan){
  const hits = Math.max(1, ko), atk = RR.type === "magic" ? 0.9 : 0.75, mobs = Math.max(1, (RR.at && RR.at.mobs) || 1);
  let k = 3600 / (hits * atk + 1.0);
  if (plan && plan.m && !plan.boss){ k *= Math.min(mobs, Math.max(1, plan.per)); const cap = plan.per * 3600 * (plan.m.rate || 1) / 7; k = Math.min(k, cap); }
  return Math.min(k, e.isBoss ? 6 : KPH_MAX);
}
const mesosPerHour = (e, ko, plan) => mobMesos(e).avg * LOOTED * killsPerHour(e, ko, plan);

/* monster pictures: maplestory.io by GMS id ("version:id", or "region/version:id" for Classic World itself = MCW); a monster that is not in here gets MeowDB's still picture */
const MOB_GMS = {"Fairy":"95:3000001","Aqumander":"MCW/3.1:57","Axe Stump":1130100,"Blue Mushroom":2220100,"Blue Snail":100101,"Bubbling":1210103,"Clang":4230104,"King Clang":5220000,"Cold Eye":4230100,"Commander Skeleton":7130103,"Copper Drake":4130100,"Croco":5130103,"Curse Eye":3230100,"Dark Axe Stump":2130100,"Dark Stone Golem":5130102,"Dark Stump":1110101,"Darkwood":"MCW/3.1:800035","Drake":5130100,"Duskmander":"MCW/3.1:60","Echopus":"MCW/3.1:58","Evil Eye":2230100,"Fire Boar":3210100,"Ghost Stump":1140100,"Glowshroom":"MCW/3.1:54","Golden Stirge":"MCW/3.1:56","Green Mushroom":1110100,"Horny Mushroom":2110200,"Iron Hog":4230103,"Jr. Balrog":6400008,"Jr. Boogie 1":3230300,"Jr. Boogie 2":3230301,"Jr. Necki":2130103,"Jr. Wraith":3230101,"King Slime":9300003,"Ligator":3110100,"Lorang":3230102,"Lupin":3210800,"Malady":5300100,"Mano":2220000,"Mummydog":4230126,"Mushmom":6130101,"Myewood":"MCW/3.1:61","Octopus":1120100,"Officer Skeleton":6230602,"Orange Mushroom":1210102,"Pig":1210100,"Raffle":"MCW/3.1:55","Rafflesia":"MCW/3.1:59","Red Drake":6130100,"Red Snail":130101,"Ribbon Pig":1210101,"Rocky Mask":2230111,"Rotten Mushmom":"MCW/3.1:700003","Rotten Mushroom":"MCW/3.1:62","Shade":5090000,"Shroom":120100,"Skeledog":4230125,"Skeleton Soldier":5150001,"Slime":210100,"Snail":100100,"Sporewood":"MCW/3.1:63","Stirge":2300100,"Stone Golem":5130101,"Stump":130100,"Stumpy":3220000,"Tauromacis":7130100,"Taurospear":7130101,"Tortie":4130101,"Tutorial Jr. Sentinel":9300018,"Wild Boar":2230102,"Wild Kargo":6230100,"Wooden Mask":2230110,"Wraith":4230102,"Zombie Lupin":4230101,"Zombie Mushmom":6300005,"Zombie Mushroom":2230101};
/* At a glance tiles: every monster fills the space between the facts and Skip; one that is smaller in the game stays a little smaller.
   A tall one may stand up to MOB_UP px higher, next to a short name. w, h = game pixels; returns the scale */
const MOB_UP = 26, MOB_BIG = 214;
function mobTileFit(el, w, h){
  const cw = el.clientWidth, ch = el.clientHeight, box = Math.min(cw, ch + MOB_UP), size = Math.sqrt(w * h);
  const want = Math.min(4, box * Math.min(1, (size / MOB_BIG) ** .08) / size, cw / w), n = el.closest(".tile").querySelector(".tvname");
  let up = 0;
  if (n && h * want > ch){ const g = document.createRange(); g.selectNodeContents(n); const b = el.getBoundingClientRect(); up = g.getBoundingClientRect().right + 8 < b.left + (cw - w * want) / 2 ? MOB_UP : 0; }
  return Math.min(want, (ch + up) / h);
}
/* the still picture on a tile, at that size; again when the tile changes size */
const mobStillRo = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(es => es.forEach(x => mobStillFit(x.target.querySelector("img"))));
function mobStillFit(img){
  const el = img && img.closest("#summary .tbpic .mobpic"), W = img && img.naturalWidth, H = img && img.naturalHeight;
  if (!el || !W) return;
  if (!el._ro && mobStillRo){ el._ro = 1; mobStillRo.observe(el); }
  if (!el.clientWidth || !el.clientHeight || el.classList.contains("spr")) return;
  const px = el.getBoundingClientRect().width / el.clientWidth * devicePixelRatio;   // screen pixels per css pixel
  let sc = mobTileFit(el, W, H);
  if (sc * px > 1 && sc * px < 1.3) sc = 1 / px;   // almost its own size: exactly its own size, so every pixel is as sharp as in the picture
  const free = el.clientHeight - H * sc, top = Math.min(free / 2, free);
  for (const [k, v] of [["width", W * sc], ["height", H * sc], ["left", (el.clientWidth - W * sc) / 2], ["top", top]]) img.style.setProperty(k, v + "px", "important");
  img.style.position = "absolute";
  img.style.setProperty("image-rendering", sc * px < 1 ? "auto" : "pixelated", "important");   // smaller: mix the pixels, don't drop some of them
}
window.mobStillFit = mobStillFit;   // for onload in mobPic
/* the monster's address on maplestory.io; "" when it only has a MeowDB picture */
function mobApi(e){
  const g = String(MOB_GMS[String(e.name).replace(/\s*\(.*\)\s*$/, "").trim()] || ""), [v, gid] = g.includes(":") ? g.split(":") : ["83", g];
  return gid && `https://maplestory.io/api/${v.includes("/") ? v : "GMS/" + v}/mob/${gid}`;
}
function mobPic(e){
  const api = mobApi(e), id = String(e.id).replace(/^m/, "");
  const src = api ? `${api}/icon` : `https://meowdb.com/msclassic/monsters/sprites/mob_${id}.png`;
  return `<span class="mobpic" data-mob="${id}"><img src="${src}" alt="" ${window.__phone1 ? `decoding="sync"` : `loading="lazy"`} referrerpolicy="no-referrer" onload="mobStillFit(this)" onerror="this.parentNode.classList.contains('spr')||this.parentNode.classList.add('none')"></span>`;
}

/* ---------- monster animations: idle on a loop, the death animation when you point at (or tap) the monster.
   On an At a glance tile (Niels, 26 Dec): still until the mouse is on that tile, death only through Skip; always still on touch screens.
   One sprite sheet (mobs/sprites.webp + .json, built from maplestory.io by scripts/build_mob_sprites.py).
   Every .mobpic with a data-mob that the sheet knows gets a sprite over its picture; a single timer moves
   the frames of the ones on screen. Without the sheet (or with reduced motion) the still pictures stay.
   The monster list (#tbody), the top 5 lists under the tiles (#topTrain) and the monster picker keep still pictures. Self-contained: damagecheck.it gets
   this part as its own script. ---------- */
const MOBSPR = {hover:typeof matchMedia === "function" && matchMedia("(hover:hover)"), d:null, vis:new WeakSet(), on:[], n:0};
function mobSprStart(){
  if (MOBSPR.started) return; MOBSPR.started = true;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  fetch("mobs/sprites.json").then(r => r.ok ? r.json() : null).catch(() => null).then(d => {
    if (!d || !d.m) return;
    const img = new Image(); img.fetchPriority = "low"; img.src = "mobs/sprites.webp";
    img.decode().then(() => {
      MOBSPR.d = d; MOBSPR.url = img.src;
      MOBSPR.io = new IntersectionObserver(es => es.forEach(x => x.isIntersecting ? MOBSPR.vis.add(x.target) : MOBSPR.vis.delete(x.target)));
      MOBSPR.ro = new ResizeObserver(es => es.forEach(x => { if (x.target._spr) x.target._spr.fit = 0; }));
      document.addEventListener("pointerover", ev => { const el = ev.target.closest && ev.target.closest(".mobpic.spr"); if (el && !el.closest("#summary, .dmpic")) mobSprDie(el); mobSprSkip(ev, 1); });
      document.addEventListener("pointerout", ev => mobSprSkip(ev, 0));
      document.addEventListener("click", ev => mobSprSkip(ev, 2), true);
      document.addEventListener("click", ev => { const z = ev.target.closest && ev.target.closest("[data-zoompic]"); if (z) setTimeout(() => mobSprZoom(z), 0); }, true);
      setInterval(mobSprTick, 40);
    }).catch(() => {});   // no sheet: the still pictures stay
  });
}
/* the big picture (click the monster picture in the details): the sprite in place of the still picture */
function mobSprZoom(z){
  const mp = z.querySelector(".mobpic[data-mob]"), img = document.querySelector("#picZoom .pzinner > img"), m = mp && MOBSPR.d.m[mp.dataset.mob];
  if (!img || !m || !m.i) return;
  const k = Math.max(1, Math.min(4, Math.round(Math.min(innerWidth * .8, innerHeight * .65) / Math.max(m.i[2], m.i[3]) / 2)));
  const sp = document.createElement("span"); sp.className = "mobpic pzspr"; sp.dataset.mob = mp.dataset.mob; sp.dataset.max = k;
  sp.title = "Point at it to see it die"; sp.style.width = m.i[2] * k + "px"; sp.style.height = m.i[3] * k + "px";
  img.replaceWith(sp);
}
function mobSprDie(el){ const s = el._spr; if (s && s.m.d && s.mode === "i") { s.mode = "d"; s.t0 = performance.now(); } }
/* Skip on an At a glance tile: pointing at it shows the first death frame (moving away = back to normal);
   clicking it plays the whole death while the monster falls out of the tile */
function mobSprSkip(ev, on){
  const b = ev.target.closest && ev.target.closest("#summary .tskip");
  if (!b || (on !== 2 && b.contains(ev.relatedTarget))) return;   // moving between parts of the button
  const el = b.closest(".tile") && b.closest(".tile").querySelector(".tbpic .mobpic.spr"), s = el && el._spr;
  if (!s || !s.m.d || s.skip) return;
  s.sp.classList.remove("gone");   // its death was just over: without this it stayed away
  if (on === 2){ s.skip = 1; s.hold = 0; s.mode = "d"; s.t0 = performance.now(); return; }
  s.hold = on; s.mode = on ? "d" : "i"; s.t0 = performance.now();
}
/* frame of an animation at time t (ms since it started); null when a one-shot animation is over */
function mobSprFrame(a, t, loop){
  const ds = a[4], tot = ds.reduce((x, y) => x + y, 0);
  if (loop) t %= tot; else if (t >= tot) return null;
  for (let k = 0; k < ds.length; k++){ if (t < ds[k]) return k; t -= ds[k]; }
  return ds.length - 1;
}
function mobSprTick(){
  const D = MOBSPR.d, now = performance.now(), gap = D.gap || 0;
  if (++MOBSPR.n % 100 === 0) MOBSPR.on = MOBSPR.on.filter(el => el.isConnected || (MOBSPR.io.unobserve(el), MOBSPR.ro.unobserve(el), false));   // pictures a re-render threw away
  for (const el of document.getElementsByClassName("mobpic")){
    let s = el._spr;
    if (!s){
      if (el._still) continue;
      const m = D.m[el.dataset.mob];
      if (!m || !m.i || el.closest("#tbody, #topTrain, .mppic")){ el._still = 1; continue; }
      const sp = document.createElement("i"); sp.className = "mobspr"; sp.style.backgroundImage = `url("${MOBSPR.url}")`;
      el.appendChild(sp); el.classList.remove("none");
      s = el._spr = {m, sp, mode:"i", t0:now - Math.random() * 2000, fit:0, k:-1, a:null, fade:MOBSPR.n === 1};   // fade: its still picture was there before the sheet was
      MOBSPR.io.observe(el); MOBSPR.ro.observe(el); MOBSPR.on.push(el);
      continue;   // the observers say on the next round whether it is on screen
    }
    if (!MOBSPR.vis.has(el)) continue;
    if (!s.fit){   // scale to the box the picture had: the idle animation fills it (at most twice its size)
      const cw = el.clientWidth, ch = el.clientHeight, i = s.m.i;
      if (!cw || !ch) continue;
      s.sc = el.closest("#summary .tbpic") ? mobTileFit(el, i[2], i[3]) : Math.min(cw / i[2], ch / i[3], +el.dataset.max || 2); s.bot = Math.max(0, (ch - i[3] * s.sc) / 2); s.fit = 1; s.a = null;
      s.sp.style.bottom = s.bot + "px"; s.sp.style.backgroundSize = `${D.W * s.sc}px ${D.H * s.sc}px`;
      s.sp.classList.toggle("px", s.sc > 1.2);
      el.classList.add("spr");   // only now the still picture may go
      if (s.fade){ s.fade = 0; el.classList.add("sprin"); setTimeout(() => el.classList.remove("sprin"), 750); }   // no animationend: the light version has no animations
    }
    if (el.classList.contains("sprin")){ if (s.mode === "i") s.t0 = now; else el.classList.remove("sprin"); }   // fades in on its first frame, the one of the still picture
    const tl = s.mode === "i" && el.closest("#summary .tile"); if (tl && !(MOBSPR.hover.matches && tl.matches(":hover"))) s.t0 = now;   // stands still on its first frame
    let a = s.m[s.mode], k = mobSprFrame(a, now - s.t0, s.mode === "i");
    if (s.hold && s.mode === "d") k = 0;   // pointing at Skip: the first death frame
    else if (k === null && s.skip){ s.sp.classList.add("gone"); continue; }   // skipped: stays gone until the tile is redrawn
    else if (k === null){   // death over: gone for a moment, then the monster comes back
      if (now - s.t0 < a[4].reduce((x, y) => x + y, 0) + 700){ s.sp.classList.add("gone"); continue; }
      s.mode = "i"; s.t0 = now; a = s.m.i; k = 0; s.sp.classList.remove("gone", "respawn"); void s.sp.offsetWidth; s.sp.classList.add("respawn");
    }
    if (a !== s.a){ s.a = a; s.sp.style.width = a[2] * s.sc + "px"; s.sp.style.height = a[3] * s.sc + "px"; s.k = -1;
      // both animations share the monster's own anchor point (feet; "io"/"do" in the sheet): the death plays on the spot the idle stood on
      const io = s.m.io, ao = s.mode === "d" ? s.m.do : io;
      if (io && ao){ const i = s.m.i, ax = el.clientWidth / 2 + (io[0] - i[2] / 2) * s.sc, ay = s.bot + (i[3] - io[1]) * s.sc;
        s.sp.style.left = ax - ao[0] * s.sc + "px"; s.sp.style.bottom = ay - (a[3] - ao[1]) * s.sc + "px"; s.sp.style.transform = "none"; } }
    if (k !== s.k){ s.k = k; s.sp.style.backgroundPosition = `${-(a[0] + k * (a[2] + gap)) * s.sc}px ${-a[1] * s.sc}px`; }
  }
}
/* the sheet is 1 MB: only when you first point at a tile or an animated monster, or open a monster (renderInspector) */
if (typeof addEventListener === "function") document.addEventListener("pointerover", function f(ev){ const t = ev.target.closest && ev.target.closest("#summary .tile,.mobpic"); if (!t || t.closest("#tbody,#topTrain,.mppic") || !(t.matches(".mobpic") || t.querySelector(".mobpic"))) return; document.removeEventListener("pointerover", f); mobSprStart(); });

/* MeowDB map page ids (name~street) */
const MAP_IDS = {"A Look-Out Shed Around the Beach~Florina Road":"010007010","Another Sanctuary~Deep Passage":"010006162","Ant Tunnel III~Dungeon":"010005062","Ant Tunnel IV~Dungeon":"010005063","Cabin of the Forsaken~Hidden Street":"010003112","Camp 1~Victoria Road":"010004140","Camp 3~Victoria Road":"010004142","Damp Tree-Forest~Dungeon":"010005030","Dangerous Croko II~Warning Street":"010003094","Dangerous Croko I~Warning Street":"010003093","Dangerous Valley II~Hidden Street":"010004102","Dilapidated Tomb~Deep Passage":"010006161","Drake's Meal Table~Dungeon":"010005090","East Rocky Mountain VII~Victoria Road":"010004056","East Rocky Mountain V~Victoria Road":"010004054","Excavation Site III~Victoria Road":"010004132","Excavation Site II~Victoria Road":"010004131","Excavation Site I~Victoria Road":"010004130","Forbidden Entrance~Shallow Passage":"010006080","Forgotten Entrance II~Shallow Passage":"010006050","Golem's Temple III~Victoria Road":"010001105","Hanging Gardens of Rot~Hidden Street":"010006022","Hot Sand~Florina Road":"010007040","L Forest I~Victoria Road":"010003020","Line 1 <Area 1>~Kerning City Subway":"010003061","Line 2 <Area 1>~Kerning City Subway":"010003066","Line 2 <Area 3>~Kerning City Subway":"010003068","Lingering Regret~Deep Passage":"010006150","Lorang and Clang~Florina Road":"010007030","Monkey Swamp III~Hidden Street":"010003097","Monkey Swamp I~Hidden Street":"010003095","Mushroom Garden~Hidden Street":"010001021","Mushroom Garden~Rainbow Street":"000001003","Parched Land~Victoria Road":"010004057","Pig Park II~Hidden Street":"010001004","Primeval Forest II~Shallow Passage":"010006020","Remains <Cliff>~Victoria Road":"010004138","Remains <Tomb> III~Victoria Road":"010004136","Remains <Tomb> I~Victoria Road":"010004134","Sanctuary Entrance IV~Dungeon":"010005104","Sanctuary Entrance I~Dungeon":"010005101","Sleepy Dungeon V~Dungeon":"010005054","Snail Hunting Ground III~Maple Road":"000000042","Snail Hunting Ground I~Maple Road":"000000040","Someone Else's Grave~Hidden Street":"010006121","Someone Else's House~Hidden Street":"010001005","The Blue Mushroom Forest~Hidden Street":"010001081","The Burnt Land V~Warning Street":"010004115","The Cave of Evil Eye III~Dungeon":"010005073","The Cursed Sanctuary~Dungeon":"010005105","The Field West of Amherst~Rainbow Street":"000001000","The Forest North of Ellinia~Victoria Road":"010002070","The Forest of Evil II~Hidden Street":"010002026","The Grave of Mushmom~Dungeon":"010005078","The Land of Wild Boar II~Hidden Street":"010004091","The Swamp of Despair I~Warning Street":"010003090","The Tree That Grew II~Victoria Road":"010002061","The Tunnel That Lost Light I~Dungeon":"010005076","Thicket Around the Beach III~Victoria Road":"010000013","Thicket Around the Beach II~Victoria Road":"010000012","Transfer Area~Kerning City Subway":"010003062","West Domain of Perion~Victoria Road":"010004030","West Rocky Mountain III~Victoria Road":"010004022","Wild Kargo's Area~Dungeon":"010005091","Ant Tunnel II~Dungeon":"010005061","Deep Ant Tunnel I~Dungeon":"010005066","Ant Tunnel Park~Dungeon":"010005070","Ant Tunnel I~Dungeon":"010005060","Deep Ant Tunnel II~Dungeon":"010005067","Perilous Descent I~Deep Passage":"010006090","Dark Cave~Dungeon":"010005064","The Valley of Death~Hidden Street":"010006031","Dangerous Steam~Dungeon":"010005065","Perilous Descent II~Deep Passage":"010006100","Precipice of Darkness~Deep Passage":"010006160","The Cave of Evil Eye II~Dungeon":"010005072","The Cave of Evil Eye IV~Dungeon":"010005074","The Cave of Evil Eye I~Dungeon":"010005071","Decayed Tunnel I~Deep Passage":"010006120","Tree Dungeon, Forest Up North IX~Victoria Road":"010002083","Hunting Ground in the Deep Forest II~Dungeon":"010005012","Tree Dungeon, Forest Up North VIII~Victoria Road":"010002082","Tree Dungeon, Forest Up North VI~Victoria Road":"010002080","Sleepy Dungeon IV~Dungeon":"010005053","Tree Dungeon, Forest Up North VII~Victoria Road":"010002081","Hunting Ground in the Deep Forest I~Dungeon":"010005011","Forgotten Entrance III~Shallow Passage":"010006060","Sleepy Dungeon III~Dungeon":"010005052","Tree Dungeon, Monkey Forest I~Victoria Road":"010002022","Forgotten Dungeon Tunnel~Shallow Passage":"010006071","Tree Dungeon, Monkey Forest II~Hidden Street":"010002024","Sleepy Dungeon I~Dungeon":"010005050","Sleepy Dungeon II~Dungeon":"010005051","Land of Wild Boar~Hidden Street":"010004041","B3 <Subway Depot>~Line 3 Construction Site":"010003109","B2 <Subway Depot>~Line 3 Construction Site":"010003105","The King's Sandbar~Hidden Street":"010007042","Drake Hunting Ground~Dungeon":"010005075","Decayed Tunnel II~Deep Passage":"010006130","Monkey Forest I~Hidden Street":"010002021","The Burnt Land IV~Warning Street":"010004114","Monkey Swamp II~Hidden Street":"010003096","Monkey Forest II~Victoria Road":"010002023","The Breathing Rock~Hidden Street":"010001101","Lorang Lorang~Florina Road":"010007020","Henesys Dungeon Entrance~Warning Street":"010001100","Golem's Temple II~Victoria Road":"010001104","Golem's Temple I~Victoria Road":"010001103","West Rocky Mountain IV~Victoria Road":"010004023","East Rocky Mountain VI~Victoria Road":"010004055","Downstairs at the Forest~Hidden Street":"010002027","L Forest II~Victoria Road":"010003030","The Forest of Evil I~Hidden Street":"010002025","The Faded Canopy~Shallow Passage":"010006072","Primeval Forest I~Shallow Passage":"010006010","The End of Fleeting Light~Shallow Passage":"010006070","Forgotten Entrance I~Shallow Passage":"010006040","Primeval Forest III~Shallow Passage":"010006030","Decayed Tunnel III~Deep Passage":"010006140","Perilous Descent III~Deep Passage":"010006110","Rotting Shaft I~Deep Passage":"010006141","Rotting Shaft II~Deep Passage":"010006142"};
/* opens the map window (droplist.js); in a new tab: our page with that map open */
const mapHref = id => `#maps/map-${id}`;
const mapUrl = m => { const id = mapId(m); return id ? mapHref(id) : null; };

/* every map a monster spawns on (all of them, most spawns first; MeowDB, checked 2026-12-07): mob id -> [[map id, count]], map id -> [name, street] */
const MOB_MAPS = {"1":[["000000030",6]],"2":[["000000040",40],["000000041",29],["000000042",20],["010000011",20],["010002030",15],["000001002",14],["000001005",14],["010000013",13],["010001030",13],["000001001",12],["010004070",12],["000001004",11],["010004053",11],["000001006",10],["010002050",10],["000001021",9],["010000012",9],["010002070",9],["010004060",9],["000001000",7],["000001003",7],["010001080",7],["010005020",7],["000001014",6],["010004030",6],["010004040",6],["010000020",5],["010003052",5],["010003040",4],["000001020",3],["010002020",3],["010004090",3],["010000022",2],["010003030",1],["010005011",1],["010005012",1],["010005090",1]],"3":[["000000042",21],["010000010",20],["010001030",20],["000001004",19],["000000050",17],["000001006",16],["010004090",15],["010000020",14],["010003050",14],["000000041",13],["000001000",13],["000001005",12],["010000011",12],["000001020",11],["010000022",11],["000001014",10],["010004010",10],["010003051",9],["010004050",9],["000001021",8],["010003010",8],["010003020",8],["010004030",8],["000001001",7],["010001081",7],["010003070",7],["010003040",6],["010003052",6],["010001060",5],["010001010",4],["010001090",4],["000001002",3],["010001011",3],["010001080",3],["010000021",2],["010001012",2],["010003030",2],["010000013",1],["010001020",1],["010004040",1],["010004100",1]],"4":[["000001003",23],["010001060",22],["000001000",17],["000000050",14],["000001001",12],["000001005",10],["010001010",10],["010001021",10],["010001090",10],["010003020",9],["010003030",8],["000001006",7],["010001011",6],["010003040",5],["010003050",3],["010003051",3],["010000022",2],["010001080",2]],"5":[["000001000",24],["010003080",23],["010004020",22],["010004050",16],["010004100",15],["010003040",14],["010000011",13],["000001014",12],["000001020",12],["010000010",12],["010004021",12],["000000050",11],["000001004",11],["010000020",11],["010001030",11],["010004060",11],["010003050",10],["010001021",9],["010004022",9],["010004051",9],["000001005",8],["010003051",8],["010003052",8],["010004052",8],["010004080",8],["010001060",7],["010003020",7],["010004040",7],["000001006",6],["010001010",6],["010001011",6],["010001012",6],["010001080",6],["000001001",5],["000001002",5],["010001020",5],["010003030",5],["010004054",5],["010004090",5],["000001021",4],["010000021",4],["010000022",4],["010004070",4],["010000013",2],["010001090",2],["000000042",1],["010001081",1],["010004030",1]],"6":[["010002061",28],["010002010",27],["010002062",27],["010004020",27],["010003010",24],["010004010",24],["010002070",21],["010004021",20],["010002030",19],["010001020",16],["010004051",16],["010003070",15],["010004030",15],["010004040",15],["010004060",15],["010004050",14],["010001011",12],["010002050",12],["010000011",11],["010000013",10],["010001012",10],["010004022",9],["010002060",8],["010004052",8],["010004090",8],["010004070",6],["010001030",5],["010001010",4],["010004042",4],["010005020",4],["010003030",3],["010003040",3],["010003020",2],["010004080",2]],"7":[["010002061",30],["010002070",26],["010002020",25],["010002030",24],["010003040",23],["010002060",22],["010002031",21],["010002010",18],["010000020",17],["010001012",17],["010002050",16],["010005010",16],["010002072",15],["010005020",15],["010001100",14],["010002076",14],["010002075",13],["010003052",13],["010005030",13],["010000012",12],["010002074",12],["010000010",11],["010000011",11],["010002032",11],["010002033",10],["010003050",10],["010003051",10],["010001030",9],["010003090",9],["010003094",9],["010005051",9],["010001011",8],["010001081",8],["010005011",8],["010001060",7],["010001080",7],["010002027",7],["010003092",7],["010003093",7],["010000022",6],["010001020",6],["010001090",6],["010003020",6],["010003030",6],["010003091",6],["010001010",5],["010005050",4],["010005054",4],["010002034",2],["010002073",2],["010005012",2],["010005031",2]],"8":[["010000012",18],["010001020",16],["010001080",15],["010003020",9],["010003030",9],["010000021",8],["010003040",7],["010000020",6],["010001070",5],["010001030",3],["010001060",3],["010003050",3],["010003052",3],["010001090",2],["010003051",2],["010000022",1]],"9":[["010001021",15],["000001002",12],["000001020",12],["010001012",11],["010003052",10],["010000012",9],["010000020",9],["010003080",9],["010000013",8],["010001011",8],["010003010",8],["010003050",8],["010003051",8],["010003070",8],["010003020",7],["000001006",6],["000001014",6],["010001002",6],["010001080",6],["010003081",6],["000001000",5],["000001003",5],["010001010",5],["010003011",5],["000001001",4],["000001021",4],["010000022",3],["010001030",3],["010003030",3],["010001060",2],["010001090",2]],"10":[["010003020",21],["010001080",11],["010001020",10],["010003030",10],["010000021",8],["010001090",7],["010003040",7],["010000020",6],["010000022",5],["010003050",5],["010003051",5],["010001070",4],["010001060",3],["010003052",3],["010001030",1]],"11":[["010004030",21],["010004053",17],["010004054",17],["010004010",14],["010004052",14],["010002010",13],["010002062",13],["010004050",13],["010002061",12],["010003080",11],["010004040",11],["010002060",10],["010004021",10],["010004090",10],["010004120",10],["010004121",10],["010003070",7],["010004100",6],["010004070",5],["010004110",5],["010004042",4],["010004055",4],["010005010",4],["010004022",3],["010004060",3],["010004091",2],["010005020",1]],"12":[["010005030",19],["010005031",15],["010003011",12],["010003081",12],["010003010",10],["010003080",8],["010005010",2],["010005011",2],["010005050",2]],"13":[["010004022",32],["010002075",31],["010002020",30],["010002032",16],["010002033",16],["010002074",16],["010005010",16],["010002073",14],["010004030",14],["010001012",13],["010002076",13],["010002027",12],["010004090",12],["080000500",12],["010003040",10],["010001100",9],["010002021",9],["010002034",9],["010002010",8],["010002062",8],["010005020",8],["010003070",7],["010005051",7],["010004060",6],["010001010",5],["010004010",5],["010001011",4],["010003030",4],["010005050",4],["010002030",3],["010003020",3],["010003010",2],["010003051",2],["010003052",2],["010005011",2]],"14":[["010003061",64],["010003102",9]],"15":[["010002070",13],["010004051",12],["010004052",12],["010004120",12],["010004042",11],["010004110",11],["010004090",8],["010004021",7],["010004053",6],["010004091",6],["010004022",5],["010004057",5],["010004070",5],["010004020",4],["010004055",3],["010004080",3],["010002030",2],["010003080",2],["010004023",1],["010004100",1]],"16":[["010001081",16],["010001101",12],["010001102",12],["010001090",11],["010001103",7],["010001106",7],["010001100",5],["010001105",5],["010001104",4],["010003040",4],["010003011",3],["010003081",3],["010001080",2],["010003030",2],["010002034",1],["010003080",1]],"17":[["010003062",38],["010005065",38],["010005064",35],["010003063",21],["010003064",18]],"18":[["010003093",27],["010003094",21],["010003092",19],["010003067",18],["010003091",17],["010003110",16],["010003066",14],["010003111",12],["010003097",11],["010005011",11],["010005031",11],["010003090",10],["010005054",9],["010005030",8],["010005051",5],["010005052",4],["010003095",3],["010003096",3],["010005010",3],["010005053",3],["010005050",1]],"19":[["010005063",41],["010005062",38],["080000500",24],["010003091",20],["010002027",17],["010002074",16],["010005012",16],["010005066",16],["010002073",15],["010002076",15],["010005060",15],["010005061",15],["010002072",14],["010002034",13],["010005050",10],["010005010",9],["010005051",9],["010005064",9],["010005067",9],["010005020",6],["010005065",5],["010005070",4],["010003090",3],["010005075",2]],"20":[["010004054",25],["010004053",23],["010004055",17],["010004056",15],["010004121",15],["010004023",14],["010004113",13],["010004112",12],["010004080",11],["010004120",11],["010004090",10],["010004114",10],["010004115",10],["010004022",9],["010004100",8],["010004041",7],["010004111",7],["010005051",7],["010005030",6],["010004042",5],["010004070",5],["010004110",5],["010004057",2],["010004091",2],["010005020",2]],"21":[["010005062",61],["010005061",32],["010005066",29],["010005070",23],["010005063",23],["010005078",13],["010005060",11],["010005067",9],["010006090",7],["010005064",7],["010006031",6],["010005065",6],["010006100",4],["010006080",4],["010006121",2],["010006160",2]],"22":[["010004091",23],["010004041",22],["010004023",15],["010004121",11],["010004080",7],["010004120",7],["010004100",5],["010004110",5],["010004070",4]],"23":[["010005073",38],["010005072",36],["010005070",31],["010005074",23],["010005066",21],["010005071",19],["010005067",16],["010006120",9]],"24":[["010001004",22],["010001003",20],["010001005",13],["010001100",3],["010001090",2],["010000021",1],["010003020",1]],"26":[["010006150",5],["010006161",4],["010001102",3],["010001005",2],["010002080",2],["010002081",2],["010001101",2],["010006142",1],["010006121",1],["010001104",1],["010001103",1],["010001106",1],["010001105",1]],"29":[["010003090",41],["010003091",36],["010003092",28],["010003110",17],["010003093",14],["010003111",14]],"30":[["010004115",26],["010004113",24],["010004101",21],["010004114",21],["010004056",20],["010004112",19],["010004111",18],["010004055",10],["010004120",9],["010004121",9],["010004102",8],["010004110",5],["010004054",4],["010004100",4]],"31":[["010002083",20],["010005012",20],["010002082",17],["010002080",15],["010005053",14],["010002081",13],["010005011",11],["010006060",11],["010005052",6],["010002022",5],["010005054",5],["010006071",4],["010002024",4],["010005050",2],["010005051",2]],"32":[["010003066",83],["010003063",69],["010003067",32],["010003064",31],["010003105",12]],"33":[["010006031",3],["010006162",3],["010005053",3],["010004041",3],["010005054",3],["010006100",2],["010004057",1],["010003109",1],["010003105",1],["010007042",1],["010005052",1],["010005011",1]],"34":[["010006090",3],["010005053",3],["010004041",3],["010005078",2],["010005071",2],["010005075",2],["010006130",2],["010005074",2],["010005072",2],["010005073",2],["010005066",2],["010004057",1],["010003109",1],["010005054",1]],"35":[["010003095",28],["010007010",27],["010005012",15],["010002021",14],["010004114",14],["010004115",12],["010003096",10],["010002023",10],["010005051",10],["010005054",8],["010001105",7],["010005052",6],["010006050",6],["010001101",5],["010007020",5],["010001100",4],["010001104",3],["010001103",3],["010004023",3],["010004055",3],["010002027",3],["010005050",2],["010003030",1]],"36":[["010007010",36],["010007020",35],["010007030",18],["010007021",17],["010007031",8]],"37":[["010005076",32],["010005077",25],["010005100",23],["010005090",22],["010005091",17],["010005102",15],["010005101",13],["010005103",8],["010005104",5],["010002081",4]],"38":[["010003097",31],["010002024",26],["010002022",26],["010002023",25],["010002026",16],["010003096",13],["010002025",11],["010006031",7],["010006160",6],["010006130",4]],"39":[["010004130",23],["010004131",11]],"40":[["010004056",22],["010004101",13],["010004102",5]],"41":[["010007040",25],["010007021",6],["010007031",6]],"42":[["010004131",30],["010004130",10],["010004132",8]],"43":[["010003068",68],["010003065",59],["010003067",57],["010003064",48],["010003109",10]],"44":[["010007030",29],["010007031",17],["010007040",13]],"45":[["010005090",23],["010005076",20],["010005075",18],["010005077",15]],"46":[["010003094",24],["010003093",6]],"47":[["010002026",23],["010002025",15]],"48":[["010001105",10],["010001102",9],["010001103",9],["010001106",8],["010001104",7],["010001101",4],["010001100",3]],"49":[["010005054",19],["010005052",9],["010005053",7]],"50":[["010004102",17]],"51":[["010005091",14],["010005090",10],["010005077",7]],"52":[["010005101",4],["010005102",4],["010005103",2],["010005104",2]],"53":[["010005104",5],["010005103",4]],"54":[["010006022",21],["010006060",19],["010006071",12],["010006050",12],["010006072",12],["010006010",3],["010006070",1]],"55":[["010006050",14],["010006060",14],["010006072",13],["010006071",12],["010006040",10],["010006030",5]],"56":[["010006020",6],["010006040",6],["010006140",3],["010006080",3],["010006130",2],["010006162",2]],"57":[["010006022",29],["010006010",11],["010006040",11],["010006030",6],["010006070",6],["010006020",4]],"58":[["010006150",16],["010006090",13],["010006072",13],["010006100",12],["010006020",9],["010006010",6],["010006110",5]],"59":[["010006022",19],["010006130",14],["010006080",13],["010006141",12],["010006070",12],["010006140",10],["010006031",10]],"60":[["010006142",14],["010006160",13],["010006141",12],["010006080",12],["010006120",11],["010006100",11],["010006110",9],["010006070",6]],"61":[["010006150",21],["010006142",6],["010006140",5]],"62":[["010006160",17],["010006162",15],["010006161",13],["010006121",4]],"63":[["010006161",7],["010006162",7],["010006142",2]],"64":[["010004132",17],["010004131",12]],"65":[["010004134",16],["010004135",13],["010004136",4]],"66":[["010004136",15],["010004135",10],["010004134",7]],"67":[["010004140",20],["010004141",12],["010004142",6],["010004135",2],["010004136",2]],"68":[["010004142",14],["010004137",9],["010004141",8],["010004140",5],["010004138",3]],"69":[["010004138",14],["010004137",5]],"700000":[["010001005",1]],"700001":[["010005105",1]],"700002":[["010005078",1]],"700003":[["010006121",1]],"700004":[["010000013",1]],"700006":[["010003112",1]],"700007":[["010004057",1]],"800000":[["080000000",22]],"800001":[["080000400",6]],"800002":[["080000400",3]],"800003":[["080000400",1]],"800010":[["080001000",15]],"800011":[["080001000",15]],"800012":[["080001100",13]],"800013":[["080001100",13]],"800014":[["080001200",13]],"800015":[["080001200",13]],"800016":[["080001300",15]],"800017":[["080001300",15]],"700009":[["010007042",1]]};
const MAP_NAMES = {"000000040":["Snail Hunting Ground I","Maple Road"],"000000041":["Snail Hunting Ground II","Maple Road"],"000000042":["Snail Hunting Ground III","Maple Road"],"000000050":["A Split Road","Maple Road"],"000001001":["In a Small Forest","Rainbow Street"],"000001002":["Dangerous Forest","Rainbow Street"],"000001003":["Mushroom Garden","Rainbow Street"],"000001004":["Snail Garden","Rainbow Street"],"000001005":["Hunting Ground Middle of the Forest I","Rainbow Street"],"000001020":["The Field East of Amherst","Rainbow Street"],"010000011":["Thicket Around the Beach I","Victoria Road"],"010000012":["Thicket Around the Beach II","Victoria Road"],"010000013":["Thicket Around the Beach III","Victoria Road"],"010001012":["Henesys Hunting Ground III","Victoria Road"],"010001020":["A Hill West of Henesys","Victoria Road"],"010001030":["Forest West of Henesys","Victoria Road"],"010001080":["The Forest East of Henesys","Victoria Road"],"010001090":["The Road to the Dungeon","Warning Street"],"010001100":["Henesys Dungeon Entrance","Warning Street"],"010001102":["The Entrance of Golem's Temple","Victoria Road"],"010001103":["Golem's Temple I","Victoria Road"],"010001105":["Golem's Temple III","Victoria Road"],"010001106":["Golem's Temple IV","Victoria Road"],"010002020":["The Forest of Wisdom","Victoria Road"],"010002022":["Tree Dungeon, Monkey Forest I","Victoria Road"],"010002023":["Monkey Forest II","Victoria Road"],"010002025":["The Forest of Evil I","Hidden Street"],"010002026":["The Forest of Evil II","Hidden Street"],"010002030":["The Forest South of Ellinia","Victoria Road"],"010002032":["Dungeon, Southern Forest II","Victoria Road"],"010002061":["The Tree That Grew II","Victoria Road"],"010002062":["The Tree That Grew III","Victoria Road"],"010002070":["The Forest North of Ellinia","Victoria Road"],"010002074":["Tree Dungeon, Forest Up North III","Victoria Road"],"010002075":["Tree Dungeon, Forest Up North IV","Victoria Road"],"010002083":["Tree Dungeon, Forest Up North IX","Victoria Road"],"010003020":["L Forest I","Victoria Road"],"010003030":["L Forest II","Victoria Road"],"010003052":["Kerning City Middle Forest III","Victoria Road"],"010003062":["Transfer Area","Kerning City Subway"],"010003063":["Line 1 <Area 2>","Kerning City Subway"],"010003064":["Line 1 <Area 3>","Kerning City Subway"],"010003065":["Line 1 <Area 4>","Kerning City Subway"],"010003066":["Line 2 <Area 1>","Kerning City Subway"],"010003067":["Line 2 <Area 2>","Kerning City Subway"],"010003068":["Line 2 <Area 3>","Kerning City Subway"],"010003080":["Construction Site North of Kerning City","Victoria Road"],"010003090":["The Swamp of Despair I","Warning Street"],"010003091":["The Swamp of Despair II","Warning Street"],"010003092":["The Swamp of Despair III","Warning Street"],"010003093":["Dangerous Croko I","Warning Street"],"010003094":["Dangerous Croko II","Warning Street"],"010003102":["B1 <Subway Depot>","Line 3 Construction Site"],"010004020":["West Rocky Mountain I","Victoria Road"],"010004022":["West Rocky Mountain III","Victoria Road"],"010004023":["West Rocky Mountain IV","Victoria Road"],"010004030":["West Domain of Perion","Victoria Road"],"010004050":["East Rocky Mountain I","Victoria Road"],"010004051":["East Rocky Mountain II","Victoria Road"],"010004052":["East Rocky Mountain III","Victoria Road"],"010004053":["East Rocky Mountain IV","Victoria Road"],"010004054":["East Rocky Mountain V","Victoria Road"],"010004055":["East Rocky Mountain VI","Victoria Road"],"010004056":["East Rocky Mountain VII","Victoria Road"],"010004057":["Parched Land","Victoria Road"],"010004080":["Rocky Road III","Victoria Road"],"010004100":["Deep Valley I","Warning Street"],"010004113":["The Burnt Land III","Warning Street"],"010004114":["The Burnt Land IV","Warning Street"],"010004115":["The Burnt Land V","Warning Street"],"010004120":["Deep Valley III","Warning Street"],"010004121":["Perion Dungeon Entrance","Warning Street"],"010004130":["Excavation Site I","Victoria Road"],"010004131":["Excavation Site II","Victoria Road"],"010004132":["Excavation Site III","Victoria Road"],"010004135":["Remains <Tomb> II","Victoria Road"],"010004136":["Remains <Tomb> III","Victoria Road"],"010004137":["Remains <Tomb> IV","Victoria Road"],"010004138":["Remains <Cliff>","Victoria Road"],"010004140":["Camp 1","Victoria Road"],"010004141":["Camp 2","Victoria Road"],"010004142":["Camp 3","Victoria Road"],"010005011":["Hunting Ground in the Deep Forest I","Dungeon"],"010005012":["Hunting Ground in the Deep Forest II","Dungeon"],"010005030":["Damp Tree-Forest","Dungeon"],"010005031":["Damp Forest","Dungeon"],"010005052":["Sleepy Dungeon III","Dungeon"],"010005053":["Sleepy Dungeon IV","Dungeon"],"010005054":["Sleepy Dungeon V","Dungeon"],"010005061":["Ant Tunnel II","Dungeon"],"010005062":["Ant Tunnel III","Dungeon"],"010005063":["Ant Tunnel IV","Dungeon"],"010005064":["Dark Cave","Dungeon"],"010005065":["Dangerous Steam","Dungeon"],"010005066":["Deep Ant Tunnel I","Dungeon"],"010005070":["Ant Tunnel Park","Dungeon"],"010005072":["The Cave of Evil Eye II","Dungeon"],"010005073":["The Cave of Evil Eye III","Dungeon"],"010005074":["The Cave of Evil Eye IV","Dungeon"],"010005075":["Drake Hunting Ground","Dungeon"],"010005076":["The Tunnel That Lost Light I","Dungeon"],"010005077":["The Tunnel That Lost Light II","Dungeon"],"010005078":["The Grave of Mushmom","Dungeon"],"010005091":["Wild Kargo's Area","Dungeon"],"010005100":["Another Path","Dungeon"],"010005101":["Sanctuary Entrance I","Dungeon"],"010005102":["Sanctuary Entrance II","Dungeon"],"010005103":["Sanctuary Entrance III","Dungeon"],"010005104":["Sanctuary Entrance IV","Dungeon"],"010005105":["The Cursed Sanctuary","Dungeon"],"010006020":["Primeval Forest II","Shallow Passage"],"010006030":["Primeval Forest III","Shallow Passage"],"010006040":["Forgotten Entrance I","Shallow Passage"],"010006050":["Forgotten Entrance II","Shallow Passage"],"010006060":["Forgotten Entrance III","Shallow Passage"],"010006070":["The End of Fleeting Light","Shallow Passage"],"010006071":["Forgotten Dungeon Tunnel","Shallow Passage"],"010006072":["The Faded Canopy","Shallow Passage"],"010006080":["Forbidden Entrance","Shallow Passage"],"010006090":["Perilous Descent I","Deep Passage"],"010006100":["Perilous Descent II","Deep Passage"],"010006110":["Perilous Descent III","Deep Passage"],"010006120":["Decayed Tunnel I","Deep Passage"],"010006130":["Decayed Tunnel II","Deep Passage"],"010006140":["Decayed Tunnel III","Deep Passage"],"010006150":["Lingering Regret","Deep Passage"],"010006161":["Dilapidated Tomb","Deep Passage"],"010006162":["Another Sanctuary","Deep Passage"],"010007020":["Lorang Lorang","Florina Road"],"010007030":["Lorang and Clang","Florina Road"],"010007031":["Clang and Lorang","Florina Road"],"010007040":["Hot Sand","Florina Road"],"080001000":["Ant Tunnel For Bowman","Hidden Street"],"080001100":["Magician's Tree Dungeon","Hidden Street"],"080001200":["Thief's Construction Site","Hidden Street"],"080001300":["Warrior's Rocky Mountain","Hidden Street"],"000000030":["East Entrance to Mushroom Town","Maple Road"],"000001000":["The Field West of Amherst","Rainbow Street"],"000001006":["Hunting Ground Middle of the Forest II","Rainbow Street"],"000001014":["Snail Field of Flowers","Rainbow Street"],"000001021":["Tomato Field","Rainbow Street"],"010000010":["Right Around Lith Harbor","Victoria Road"],"010000020":["3-Way Road-Split","Victoria Road"],"010000021":["The Pig Beach","Hidden Street"],"010000022":["Beach Hunting Ground","Hidden Street"],"010001002":["An Empty House","Hidden Street"],"010001003":["Pig Park","Hidden Street"],"010001004":["Pig Park II","Hidden Street"],"010001005":["Someone Else's House","Hidden Street"],"010001010":["Henesys Hunting Ground I","Victoria Road"],"010001011":["Henesys Hunting Ground II","Victoria Road"],"010001021":["Mushroom Garden","Hidden Street"],"010001060":["The Hill East of Henesys","Victoria Road"],"010001070":["The Rain-Forest East of Henesys","Victoria Road"],"010001081":["The Blue Mushroom Forest","Hidden Street"],"010001101":["The Breathing Rock","Hidden Street"],"010001104":["Golem's Temple II","Victoria Road"],"010002010":["The Field South of Ellinia","Victoria Road"],"010002021":["Monkey Forest I","Hidden Street"],"010002024":["Tree Dungeon, Monkey Forest II","Hidden Street"],"010002027":["Downstairs at the Forest","Hidden Street"],"010002031":["Dungeon, Southern Forest I","Victoria Road"],"010002033":["Dungeon, Southern Forest III","Victoria Road"],"010002034":["Dungeon, Southern Forest IV","Victoria Road"],"010002050":["The Field Up North of Ellinia","Victoria Road"],"010002060":["The Tree That Grew I","Victoria Road"],"010002072":["Tree Dungeon, Forest Up North I","Victoria Road"],"010002073":["Tree Dungeon, Forest Up North II","Victoria Road"],"010002076":["Tree Dungeon, Forest Up North V","Victoria Road"],"010002080":["Tree Dungeon, Forest Up North VI","Victoria Road"],"010002081":["Tree Dungeon, Forest Up North VII","Victoria Road"],"010002082":["Tree Dungeon, Forest Up North VIII","Victoria Road"],"010003010":["Kerning City Construction Site","Victoria Road"],"010003011":["Caution Falling Down","Hidden Street"],"010003040":["L Forest III","Victoria Road"],"010003050":["Kerning City Middle Forest I","Victoria Road"],"010003051":["Kerning City Middle Forest II","Victoria Road"],"010003061":["Line 1 <Area 1>","Kerning City Subway"],"010003070":["Sunset Sky","Victoria Road"],"010003081":["Northern Top of Construction Site","Hidden Street"],"010003095":["Monkey Swamp I","Hidden Street"],"010003096":["Monkey Swamp II","Hidden Street"],"010003097":["Monkey Swamp III","Hidden Street"],"010003105":["B2 <Subway Depot>","Line 3 Construction Site"],"010003109":["B3 <Subway Depot>","Line 3 Construction Site"],"010003110":["The Murky Swamp I","Hidden Street"],"010003111":["The Murky Swamp II","Hidden Street"],"010003112":["Cabin of the Forsaken","Hidden Street"],"010004010":["West Street Corner of Perion","Victoria Road"],"010004021":["West Rocky Mountain II","Victoria Road"],"010004040":["Perion Street Corner","Victoria Road"],"010004041":["Land of Wild Boar","Hidden Street"],"010004042":["Over the Wall","Hidden Street"],"010004060":["Rocky Road I","Victoria Road"],"010004070":["Rocky Road II","Victoria Road"],"010004090":["East Domain of Perion","Victoria Road"],"010004091":["The Land of Wild Boar II","Hidden Street"],"010004101":["Dangerous Valley","Hidden Street"],"010004102":["Dangerous Valley II","Hidden Street"],"010004110":["Deep Valley II","Warning Street"],"010004111":["The Burnt Land I","Warning Street"],"010004112":["The Burnt Land II","Warning Street"],"010004134":["Remains <Tomb> I","Victoria Road"],"010005010":["Swampy Land in a Deep Forest","Dungeon"],"010005020":["Deep Forest","Dungeon"],"010005050":["Sleepy Dungeon I","Dungeon"],"010005051":["Sleepy Dungeon II","Dungeon"],"010005060":["Ant Tunnel I","Dungeon"],"010005067":["Deep Ant Tunnel II","Dungeon"],"010005071":["The Cave of Evil Eye I","Dungeon"],"010005090":["Drake's Meal Table","Dungeon"],"010006010":["Primeval Forest I","Shallow Passage"],"010006022":["Hanging Gardens of Rot","Hidden Street"],"010006031":["The Valley of Death","Hidden Street"],"010006121":["Someone Else's Grave","Hidden Street"],"010006160":["Precipice of Darkness","Deep Passage"],"010007010":["A Look-Out Shed Around the Beach","Florina Road"],"010007021":["Lorang Lorang Lorang","Hidden Street"],"080000000":["1st Accompaniment <1st Stage>","Hidden Street"],"080000400":["1st Accompaniment <Last Stage>","Hidden Street"],"080000500":["1st Accompaniment <Bonus>","Hidden Street"],"010007042":["The King's Sandbar","Hidden Street"],"010006141":["Rotting Shaft I","Deep Passage"],"010006142":["Rotting Shaft II","Deep Passage"]};

/* EXP per hour that players really get on a map (Maple Classic Tracker), fetched by a GitHub Action into exprates.json
   exprates.json: {t: time, r: {"All" / "Warrior" / "Magician" / "Bowman" / "Thief": {"<level, steps of 5>": {"<map id>": [exp per hour, players, mesos per hour, potion cost per hour]}}}} (the last two only per class) */
const EXPR = {d:null, st:"idle"};
const EXPR_URLS = ["exprates.json", "https://damagecheck.it/exprates.json"];
function loadExpRates(){
  if (EXPR.st !== "idle") return; EXPR.st = "loading";
  (async () => { for (const u of EXPR_URLS){ try { const r = await fetch(u, {cache:"no-cache"}); if (!r.ok) continue; const d = await r.json(); if (!d || !d.r) continue; EXPR.d = d; EXPR.st = "ok"; renderSoon(); return; } catch(x){} } EXPR.st = "none"; })();
}
if (typeof window !== "undefined") setTimeout(loadExpRates, 0);   // before the first list opens, else it is drawn twice while it unfolds
const EXPR_CLS = {Warrior:"Warriors", Magician:"Magicians", Bowman:"Bowmen", Thief:"Thieves"};   // the tracker knows the class, not the job
/* the rate for your level (steps of 5): your own class first, else the average player of any class; nobody near your level: the closest level there is */
function mapExpRate(m){
  loadExpRates(); if (m && m.side) return null;
  const id = mapId(m), R = EXPR.d && EXPR.d.r; if (!id || !R) return null;
  const c = jobOf().cls, cls = c[0].toUpperCase() + c.slice(1), near = Math.round(S.level / 5) * 5;
  const at = (k, lv) => (R[k] && R[k][lv] && R[k][lv][+id]) || null;
  const lvs = [...new Set(Object.values(R).flatMap(o => Object.keys(o)))].map(Number).sort((a, b) => Math.abs(a - near) - Math.abs(b - near) || Math.abs(a - S.level) - Math.abs(b - S.level));
  for (const lv of lvs){
    const own = Math.abs(lv - near) <= 5 ? at(cls, lv) : null, r = own || at("All", lv); if (!r) continue;
    return {exp:r[0], lv, far:lv !== near, near:Math.abs(lv - near) <= 5, own:own ? cls : null, cls, mesos:own && r[2], pots:own && r[3], all:at("All", lv), per:Object.keys(EXPR_CLS).map(k => [k, at(k, lv)])};
  }
  return null;
}
/* mouseover: every class on this map at that level, your own one marked */
function expRateTip(m, r){
  const row = (n, x, on) => `<tr${on ? ' class="on"' : ''}><td>${n}</td><td>${x ? `${fmt(x[0])} / hr` : "too few players"}</td><td>${x ? `${x[1]} players` : ""}</td></tr>`;
  return `<b>EXP per hour on ${esc(m.map)}</b><br>Players around <span class="ok">level ${r.lv}</span>${r.far ? ` (too little data at your level ${S.level})` : ""}:`
    + `<table class="exprt">${r.per.map(([k, x]) => row(EXPR_CLS[k], x, k === r.own)).join("")}${row("Map average", r.all, !r.own)}</table>`
    + (r.mesos != null ? `${EXPR_CLS[r.own]} also pick up ${fmt(r.mesos)} mesos / hr${r.pots != null ? ` and use ${fmt(r.pots)} mesos of potions / hr` : ""}.<br>` : "")
    + `${r.own ? "Shown: your class. The data has no split per job." : EXPR_CLS[r.cls] ? "Shown: the map average, too few of your class were tracked here." : "Shown: the map average."}<br>Half of the players got more, half got less.`;
}
/* mesos per hour players really pick up on the map, same idea: your class, else the average of the other classes (weighted by players; the API has no all-class number), else the closest level */
function mapMesoRate(m){
  loadExpRates(); if (m && m.side) return null;
  const id = mapId(m), R = EXPR.d && EXPR.d.r; if (!id || !R) return null;
  const c = jobOf().cls, cls = c[0].toUpperCase() + c.slice(1), near = Math.round(S.level / 5) * 5, K = Object.keys(EXPR_CLS);
  const at = (k, lv) => { const x = R[k] && R[k][lv] && R[k][lv][+id]; return x && x[2] != null ? x : null; };
  const lvs = [...new Set(K.flatMap(k => Object.keys(R[k] || {})))].map(Number).sort((a, b) => Math.abs(a - near) - Math.abs(b - near) || Math.abs(a - S.level) - Math.abs(b - S.level));
  for (const lv of lvs){
    const per = K.map(k => [k, at(k, lv)]), L = per.map(x => x[1]).filter(Boolean); if (!L.length) continue;
    const own = Math.abs(lv - near) <= 5 ? at(cls, lv) : null, n = L.reduce((t, x) => t + x[1], 0), avg = L.reduce((t, x) => t + x[2] * x[1], 0) / n;
    return {mesos:own ? own[2] : Math.round(avg / 100) * 100, lv, far:lv !== near, near:Math.abs(lv - near) <= 5, own:own ? cls : null, cls, pots:own && own[3], avg, n, per};
  }
  return null;
}
/* what a per-hour number stands for, shown right under it: your class or the average, plus the level when it isn't yours */
const rateFrom = r => `${r.own ? `map average<br>for ${r.own}` : '<em class="avgt">map average</em>'}${r.far ? `<br>Lv ${r.lv}` : ''}`;
function mesoRateTip(m, r){
  const row = (n, v, pl, on) => `<tr${on ? ' class="on"' : ''}><td>${n}</td><td>${v != null ? `${fmt(v)} / hr` : "too few players"}</td><td>${v != null ? `${pl} players` : ""}</td></tr>`;
  return `<b>Mesos per hour on ${esc(m.map)}</b><br>Players around <span class="ok">level ${r.lv}</span>${r.far ? ` (too little data at your level ${S.level})` : ""}:`
    + `<table class="exprt">${r.per.map(([k, x]) => row(EXPR_CLS[k], x && x[2], x && x[1], k === r.own)).join("")}${row("Map average", Math.round(r.avg / 100) * 100, r.n, !r.own)}</table>`
    + (r.pots != null ? `${EXPR_CLS[r.own]} use ${fmt(r.pots)} mesos of potions / hr there.<br>` : "")
    + `Mesos picked up, before potions${r.own ? "" : EXPR_CLS[r.cls] ? ". Shown: the map average, too few of your class were tracked here" : ". Shown: the map average"}.`;
}

/* what every monster drops: from Maple Classic Tracker (mctdrops.json), and from MeowDB (drops.json) only what is missing there (Niels, 26 Dec). Both fetched by a GitHub Action.
   mctdrops.json: {m: {"<monster id>": {"<item>": [1 confirmed / 0 likely, kills per drop or 0]}}} · drops.json: {m: {"<monster id>": [[itemId, iconId, name, type E/U/S/O, up, down], ...]}}.
   The tracker has no item ids, pictures or types, so those come from drops.json by name; icon(name) = the picture of an equip that isn't in there.
   Together: {"<monster id>": [[itemId, iconId, name, type, kills per drop or 0, 1 = the tracker has it], ...]}, fewest kills first. Items have no links to other sites (Niels) */
const DROPS = {d:null, st:"idle"};
const mctKey = n => n.toLowerCase().replace(/’/g, "'");
const DROP_SAME = {27:"26", 28:"26"};   // the three Fairies are one monster here
const dropRank = (kills, mct) => kills || (mct ? 1e9 : 2e9);
function dropMerge(meow, mct, icon){
  const known = new Map(Object.values(meow).flat().map(r => [mctKey(r[2]), r])), T = {}, out = {};
  for (const [id, L] of Object.entries(mct)) for (const [n, v] of Object.entries(L)){ const t = T[DROP_SAME[id] || id] ||= new Map(), o = t.get(mctKey(n)); t.set(mctKey(n), {n, sure:v[0] || o && o.sure, kills:o && o.kills || v[1]}); }
  for (const id of new Set([...Object.keys(meow), ...Object.keys(T)])){
    const t = T[id] || new Map(), L = (meow[id] || []).map(r => { const q = t.get(mctKey(r[2])); return [...r.slice(0, 4), q ? q.kills : 0, q ? 1 : 0]; }), has = new Set(L.map(r => mctKey(r[2])));
    for (const [k, q] of t) if (q.sure && !has.has(k)){   // only "likely" there and not on MeowDB: not confirmed
      const r = known.get(k), ico = !r && icon && icon(q.n); if (r || ico) L.push([...(r ? r.slice(0, 4) : [+ico, String(ico), q.n, "E"]), q.kills, 1]); }
    if (L.length) out[id] = L.sort((a, b) => dropRank(a[4], a[5]) - dropRank(b[4], b[5]));
  }
  return out;
}
function loadDrops(){
  if (DROPS.st !== "idle") return; DROPS.st = "loading";
  const get = async f => { for (const u of [f, "https://damagecheck.it/" + f]){ try { const r = await fetch(u, {cache:"no-cache"}), d = r.ok && await r.json(); if (d && d.m) return d.m; } catch(x){} } return null; };
  Promise.all([get("drops.json"), get("mctdrops.json")]).then(([a, b]) => { if (a){ DROPS.d = {m:dropMerge(a, b || {}, itemIconId)}; DROPS.st = "ok"; if ($("topTrain").offsetHeight || $("pageGear").classList.contains("on")) renderSoon(); } else DROPS.st = "none";
    if (S.listTab === "drops") renderList(); if (MDRAWER){ renderInspector(); winDraw(); winPlace(); } });   // only what shows drops: drawing the whole page again made the list wait
}
var DROPS_OPEN = false;
const DROP_SHOW = 4, DROP_T = {E:"Equip", U:"Use", S:"Setup", O:"Etc"};
/* drops sorted by category, from the game's own item ids (130-159 weapons, 204 scrolls, 401/402 ores); inside a category the order stays */
const DROP_CATS = ["Weapons", "Armor", "Scrolls", "Use", "Ores", "Etc", "Setup"];
function dropCat(r){
  const g = Math.floor(+r[1] / 1e4), t = r[3];
  return t === "E" ? (g >= 130 && g < 160 ? 0 : 1) : t === "U" ? (g === 204 ? 2 : 3) : t === "S" ? 6 : g === 401 || g === 402 ? 4 : 5;
}
const dropSort = L => L.slice().sort((a, b) => dropCat(a) - dropCat(b));
function mobDrops(e){
  const id = String(e.id).replace(/^m/, ""), m = DROPS.d && DROPS.d.m;
  if (!m) return null;
  if (m[id]) return m[id];
  const base = String(e.name).replace(/\s*\(.*\)\s*$/, "").trim().toLowerCase();   // "(alt)" copies: same drops as the normal one
  const twin = RAW.find(x => String(x[1]).trim().toLowerCase() === base && m[String(x[0]).replace(/^m/, "")]);
  return twin ? m[String(twin[0]).replace(/^m/, "")] : [];
}
function dropsHtml(e){
  const id = String(e.id).replace(/^m/, "");
  if (e.isCustom || !/^\d+$/.test(id)) return "";
  loadDrops();
  if (DROPS.st === "none" && !e.soon) return "";
  const head = e.soon ? `<div class="idhead">🎁 Possible drops <span class="tag t-soon">Not certain yet</span></div><div class="note" style="margin:0 0 8px">These are its drops in old MapleStory. In Classic World they can be different.</div>` : `<div class="idhead">🎁 Confirmed drops</div>`;
  if (e.soon) dropItems();   // an item that is in the game already opens its window
  if (e.soon && !mapData.ok) mapData().then(() => { if (mapData.ok && MDRAWER && S.selectedId === e.id) renderInspector(); });
  const L = e.soon && !mapData.ok ? null : e.soon ? (SOON.drops[id] || []).map(([ico, name, t]) => [DIX.ids.get(pnorm(name)), ico, name, t]) : mobDrops(e);
  if (!L) return `<div class="idrops">${head}<div class="note">Loading drops…</div></div>`;
  if (!L.length) return `<div class="idrops">${head}<div class="note">${e.soon ? "No drops known." : "No confirmed drops known yet."}</div></div>`;
  const chip = (r, i) => { const [iid, ico, name, t, kills] = r;
    const p = iid ? itemPrice(dropItems().get(+iid)) : priceOf(name);
    const tip = `<b>${esc(name)}</b><br>${DROP_T[t] || "Item"}${itemLv(iid) ? ` · ${itemLv(iid)}` : ""}${kills ? `<br>About 1 in ${fmt(kills)} kills (Maple Classic Tracker)` : ""}${p ? `<br>Usual price ~${p[0].toLocaleString()} mesos` : ''}${iid ? "<br>Click for its stats and where it drops." : ""}`, tag = iid ? "a" : "span";
    return `<${tag} class="idrop d${t}${i >= DROP_SHOW ? ' imx' : ''}"${iid ? ` data-item="${+iid}" href="#drops/item-${+iid}"` : ""} data-tip="${esc(tip)}">${ico ? `<img src="icons/${esc(ico)}.png" referrerpolicy="no-referrer" loading="lazy" alt="">` : ''}<span>${esc(name)}</span>${itemLv(iid) ? `<small>${itemLv(iid)}</small>` : ""}</${tag}>`; };
  const cats = DROP_CATS.map((n, c) => [n, L.filter(r => dropCat(r) === c)]).filter(q => q[1].length);
  const more = cats.reduce((n, q) => n + Math.max(0, q[1].length - DROP_SHOW), 0);   // folded: the first few of every category
  return `<div class="idrops ${DROPS_OPEN ? 'all' : ''}">${head}${cats.map(([n, R]) => `<div class="idcat"><h5>${n}</h5><div class="idlist">${R.map(chip).join("")}</div></div>`).join("")}${more > 0 ? `<button type="button" class="imore" data-dropsmore="1">${DROPS_OPEN ? 'Show fewer' : `+${more} more drop${more > 1 ? 's' : ''}`}</button>` : ''}</div>`;
}
document.addEventListener("click", ev => { const b = ev.target.closest("[data-dropsmore]"); if (!b) return; DROPS_OPEN = !DROPS_OPEN; const box = b.closest(".idrops"); box.classList.toggle("all", DROPS_OPEN);
  const n = box.querySelectorAll(".imx").length; b.textContent = DROPS_OPEN ? "Show fewer" : `+${n} more drop${n > 1 ? "s" : ""}`; try { fitWkbg(); } catch(x){} });
