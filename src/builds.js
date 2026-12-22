/* ================= CLASS BUILDS (detected from base stats, shown only for your class) ================= */
// gear stat requirement in Victoria Island ≈ level − 10 for the secondary stat (e.g. Lv 50 mage hat: LUK 40)
const secReq = lv => Math.max(4, lv - 10);
const BUILDS = {
  magician: {stat:"luk", main:"int", list:[
    {k:"std", l:"Standard (LUK for gear)", d:"LUK kept around the gear requirement (≈ level − 10) so you can wear every mage item; the rest goes into INT."},
    {k:"low", l:"Low LUK", d:"Only enough LUK for the items you actually want; more INT, but some mage gear stays out of reach until gear LUK helps."},
    {k:"none", l:"LUKless", d:"Base LUK 4: everything in INT for the highest damage. Gear with a LUK requirement only fits through LUK on other gear."}]},
  warrior: {stat:"dex", main:"str", list:[
    {k:"std", l:"Standard (DEX for gear)", d:"DEX kept around the gear requirement (≈ level − 10) to wear all warrior armour; the rest in STR."},
    {k:"low", l:"Low DEX", d:"Just enough DEX for the gear you use; more STR."},
    {k:"none", l:"Pure STR (DEXless)", d:"Base DEX 4: all STR. Warrior armour with a DEX requirement only fits through DEX on other gear."}]},
  bowman: {stat:"str", main:"dex", list:[
    {k:"std", l:"Standard (STR for gear)", d:"STR kept around the gear requirement (≈ level − 10) to wear all bowman gear; the rest in DEX."},
    {k:"low", l:"Low STR", d:"Just enough STR for the gear you use; more DEX."},
    {k:"none", l:"Pure DEX (STRless)", d:"Base STR 4: all DEX. Bowman gear with a STR requirement only fits through STR on other gear."}]},
  assassin: {stat:"dex", main:"luk", list:[
    {k:"std", l:"Standard (DEX for gear)", d:"DEX kept around the gear requirement (≈ level − 10) for claws and thief gear; the rest in LUK."},
    {k:"low", l:"Low DEX", d:"DEX only for the gear you want; more LUK."},
    {k:"none", l:"DEXless", d:"5 LUK every level: base DEX stays at the starting 5 (MSCW has no DEX requirement for the Thief job). DEX for claws and armour only comes from gear and scrolls."}]},
  // Bandit plans as MeowDB's MSCW Bandit guide (Lv 30-70) lays them out: every dagger uses LUK as its main stat,
  // the builds differ in which requirement you pay with AP — DEX (DEX daggers), STR (STR daggers) or nothing.
  bandit: {stat:"dex", main:"luk", list:[
    {k:"std", l:"LUK bandit", d:"The standard (LUK) Bandit: mostly LUK, plus DEX for the DEX daggers of your level (Gephart, Shinkita, Deadly Fin, Kandine: DEX ≈ level − 5). DEX also adds a little damage and accuracy."},
    {k:"str", l:"STR bandit", d:"STR instead of DEX for the dagger: STR ≈ level − 5 for the STR daggers (Cass, Bazlud, Sai, Serpent's Coil, Golden River), DEX only for thief armour (≈ level − 10), the rest LUK."},
    {k:"low", l:"Low DEX", d:"DEX only for thief armour (≈ level − 10), no STR: more LUK, but the newest DEX daggers stay out of reach — you use older daggers or ones with DEX on your other gear."},
    {k:"none", l:"DEXless", d:"5 LUK every level: base DEX stays at the starting 5 (MSCW has no DEX requirement for the Thief job) and STR stays low. Every DEX requirement has to come from gear and scrolls. Bandit skills use the normal damage formula, where DEX counts too — so DEXless trades a bit of damage per LUK point and accuracy for the most LUK."}]}
};
const DEX_FLOOR = 5;
/* bandit: what each plan puts into DEX / STR (totals, gear included); the AP for it comes out of LUK */
function banditTargets(k, lv){
  const L = Math.max(30, lv);
  if (k === "std")  return {dex: L - 5, str: null};
  if (k === "str")  return {dex: L - 10, str: L - 5};
  if (k === "low")  return {dex: L - 10, str: null};
  if (k === "none") return {dex: null, str: null, dexBase: DEX_FLOOR};
  return null;
}
/* AP moved by a bandit plan compared with your real base stats (same total AP: the difference goes to/from LUK) */
function buildShift(k){
  const gk = buildGroup(); if (gk !== "bandit" || !S.charImported && !S.charTemplate) return {};
  const t = banditTargets(k, S.level); if (!t) return {};
  const b = baseStats(), gear = k2 => (S.char[k2] || 0) - b[k2], o = {};
  const want = {dex: t.dexBase != null ? t.dexBase : t.dex != null ? Math.max(DEX_FLOOR, t.dex - gear("dex")) : b.dex,
                str: t.str != null ? Math.max(4, t.str - gear("str")) : b.str};
  o.dex = want.dex - b.dex; o.str = want.str - b.str; o.luk = -(o.dex + o.str);
  if (b.luk + o.luk < 4){ o.luk = 4 - b.luk; }
  for (const k2 of ["dex","str","luk"]) if (!o[k2]) delete o[k2];
  return o;
}   // MSCW thieves start at 5 DEX and need no DEX to job advance
function buildGroup(){
  const c = S.char.cls; if (c === "thief") return /BANDIT/i.test(jobOf().sub || "") ? "bandit" : "assassin";
  return BUILDS[c] ? c : null;
}
function baseStats(){
  const b = {}; ["str","dex","int","luk"].forEach(k => b[k] = (S.char[k] || 0) - Object.values(S.gear || {}).reduce((a,g) => a + ((g.st && g.st[k]) || 0), 0));
  return b;
}
function detectBuild(){
  const gk = buildGroup(); if (!gk) return null;
  const G = BUILDS[gk], b = baseStats(), need = secReq(S.level), have = b[G.stat];
  if (gk === "bandit"){   // closest plan to your real stats
    const tot = {dex: S.char.dex || 0, str: S.char.str || 0};
    if (b.dex <= DEX_FLOOR + 3 && b.str <= 12) return "none";
    if (b.str >= 20 && b.str > b.dex - 15) return "str";
    return tot.dex >= Math.max(30, S.level) - 8 ? "std" : "low"; }
  const floor = gk === "assassin" ? DEX_FLOOR + 3 : 5;
  if (have <= floor && gk !== "bandit") return "none";
  return have >= need - 3 ? "std" : "low";
}
function buildCard(){
  const gk = buildGroup(); if (!gk || !(S.charImported || S.charTemplate)) return "";   // a scanned character or a random template
  try { ladderCheck(); } catch(e){}
  const G = BUILDS[gk], auto = detectBuild(), cur = (S.builds && S.builds[gk]) || auto;
  if ((gk === "assassin" || gk === "warrior") && ladderAllowed()){   // Assassin on the Standard build: offer DEX laddering as an extra option
    const seg = `<div class="seg">${G.list.map(x => `<button data-build="${gk}:${x.k}" class="${cur===x.k?'on':''}">${x.l}${x.k === auto ? ' <small>(detected)</small>' : ''}</button>`).join("")}<button data-build="${gk}:ladder" class="lo-segbtn ${cur === 'ladder' ? 'on' : ''}">⇅ Switch to DEX laddering</button></div>`;
    if (cur === "ladder") return ladderCard(seg);
    return buildCard0(gk, G, auto, cur).replace(/<div class="seg">[\s\S]*?<\/div><\/div>/, seg + '</div>');
  }
  return buildCard0(gk, G, auto, cur);
}
function buildCard0(gk, G, auto, cur){
  const B = G.list.find(x => x.k === cur) || G.list[0], b = baseStats(), need = secReq(S.level), up = G.stat.toUpperCase();
  const tip = cur === "std" ? (b[G.stat] < need ? `Put <b>${need - b[G.stat]}</b> more AP in ${up} to reach ≈ ${need} for Lv ${S.level} gear; everything else in ${G.main.toUpperCase()}.` : `${up} ${b[G.stat]} covers gear up to Lv ${b[G.stat] + 10}. Put new AP in ${G.main.toUpperCase()} and add ${up} only when you need it for the next gear (≈ 1 per level).`)
    : cur === "none" ? `Keep base ${up} at ${gk === "assassin" || gk === "bandit" ? DEX_FLOOR : 4}; all AP in ${G.main.toUpperCase()}. Gear ${up}: ${(S.char[G.stat] || 0) - b[G.stat]}.`
    : cur === "str" ? `Keep DEX low; raise STR only to the next STR dagger's requirement (≈ ${need} at Lv ${S.level}, you have ${b.str}); everything else in LUK.`
    : `Your base ${up} is ${b[G.stat]}: enough for gear up to about Lv ${b[G.stat] + 10}. All other AP in ${G.main.toUpperCase()}.`;
  if (gk === "bandit"){   // show the plan's numbers next to yours, and what changes
    const sh = buildShift(cur), pl = {str: b.str + (sh.str || 0), dex: b.dex + (sh.dex || 0), luk: b.luk + (sh.luk || 0)}, t = banditTargets(cur, S.level);
    const mv = ["str","dex","luk"].filter(k => sh[k]).map(k => `<b class="${sh[k] > 0 ? 'ok' : 'bad'}">${sh[k] > 0 ? '+' : '−'}${Math.abs(sh[k])} ${k.toUpperCase()}</b>`).join(" · ");
    const reqs = cur === "std" ? `DEX daggers need about DEX ${t.dex} at Lv ${Math.max(30, S.level)}` : cur === "str" ? `STR daggers need about STR ${t.str}, thief armour about DEX ${t.dex}` : cur === "low" ? `thief armour needs about DEX ${t.dex}` : `DEX only from gear (you have ${(S.char.dex || 0) - b.dex} from gear now)`;
    const explicit = S.builds && S.builds[gk] && S.builds[gk] !== auto;
    return `<div class="buildcard"><div class="bhead"><b>🧭 Thief · Bandit build</b>
      <div class="seg">${G.list.map(x => `<button data-build="${gk}:${x.k}" class="${cur===x.k?'on':''}">${x.l}${x.k === auto ? ' <small>(detected)</small>' : ''}</button>`).join("")}</div></div>
    <div class="note">${B.d}</div>
    <div class="note">Base stats now: STR ${b.str} · DEX ${b.dex} · LUK ${b.luk}. <b>${esc(B.l)}</b> at Lv ${S.level}: STR ${pl.str} · DEX ${pl.dex} · LUK ${pl.luk} (${reqs}).</div>
    <div class="note">${mv ? `To play it: ${mv} (same AP, moved with an AP reset). ` : 'Your stats already match this plan. '}${explicit && mv ? 'Damage and every suggestion below use these planned stats.' : 'Suggestions only include items this plan can wear.'}</div></div>`;
  }
  return `<div class="buildcard"><div class="bhead"><b>🧭 ${esc(CLASS_LABEL[S.char.cls] || "")}${gk === "bandit" ? " · Bandit" : gk === "assassin" && S.char.cls === "thief" ? " · Assassin / claw" : ""} build</b>
      <div class="seg">${G.list.map(x => `<button data-build="${gk}:${x.k}" class="${cur===x.k?'on':''}">${x.l}${x.k === auto ? ' <small>(detected)</small>' : ''}</button>`).join("")}</div></div>
    <div class="note">${B.d}</div>
    <div class="note">${cur === "str" ? `Suggestions use your current stats (STR ${S.char.str}, DEX ${S.char.dex}, LUK ${S.char.luk}) and only swap gear that adds damage, so LUK gear wins over DEX gear.` : cur === "std" ? `Suggestions count ${up} as ≈ ${Math.max(b[G.stat], need)} (gear level), so they can include items you reach by adding ${up}.` : cur === "none" ? `Suggestions only include items you can wear with ${up} at ${gk === "assassin" || gk === "bandit" ? DEX_FLOOR : 4} (plus ${up} from gear).` : `Suggestions use your current ${up} (${b[G.stat]} base).`}</div>
    <div class="note">Base stats (stat window minus gear): STR ${b.str} · DEX ${b.dex} · INT ${b.int} · LUK ${b.luk}. ${tip}</div></div>`;
}
document.addEventListener("click", ev => {
  const bt = ev.target.closest("[data-build]"); if (!bt) return;
  const [gk, k] = bt.dataset.build.split(":"); setBuild(gk, k); renderAll();
});

/* stats used for "can you wear it" in the suggestions, following the chosen build:
   Standard / STR bandit: the secondary stat is assumed at the gear level (≈ level − 10, you add AP for it)
   Low: your real stats · LUKless / DEXless / pure: secondary base stat at the minimum (+ what gear gives) */
/* a build you pick yourself is marked (S.buildPick): one that came along with a random example character is not yours */
function setBuild(gk, k){ S.builds = S.builds || {}; S.buildPick = S.buildPick || {}; if (S.buildTpl === gk) delete S.buildTpl;
  if (k === detectBuild()){ delete S.builds[gk]; delete S.buildPick[gk]; } else { S.builds[gk] = k; S.buildPick[gk] = 1; } }
/* a real character: the example's build goes. Saves from before the mark: a LUKless / DEXless / STRless build nobody picked, while your own stats say otherwise, goes too */
function buildsClean(){
  if (!S.charImported || !S.builds) return;
  const gk = buildGroup(), G = gk && gk !== "bandit" ? BUILDS[gk] : null; if (!G || S.builds[gk] !== "none" || (S.buildPick || {})[gk]) return;
  if (baseStats()[G.stat] > (gk === "assassin" ? DEX_FLOOR : 4) + 10) delete S.builds[gk];
}
function currentBuild(){ const gk = buildGroup(); if (!gk) return null; return {gk, k:(S.builds && S.builds[gk]) || detectBuild()}; }
function wearChar(){
  const cb = currentBuild(); if (!cb || !(S.charImported || S.charTemplate)) return S.char;
  const G = BUILDS[cb.gk], k = G.stat, c = Object.assign({}, S.char), b = baseStats(), gearPart = (S.char[k] || 0) - b[k];
  if (cb.gk === "bandit"){ const sh = buildShift(cb.k); for (const k2 in sh) c[k2] = (c[k2] || 0) + sh[k2]; return c; }
  if (cb.k === "std") c[k] = Math.max(b[k], secReq(S.level)) + gearPart;
  // STR bandit: your current stats (STR already raised for the daggers you use, the rest is LUK)
  else if (cb.k === "none") c[k] = (cb.gk === "assassin" || cb.gk === "bandit" ? DEX_FLOOR : 4) + gearPart;
  return c;
}

/* items that show what a build is about (pictures in the import window) */
const BUILD_SHOW = {
  magician:{std:["Dark Calas","Cromi","Golden Pride"], low:["Blue Wizard Robe","Fairy Wand","Lemona"], none:["Blue Plain Robe","Lemona","Blue Bamboo Hat"]},
  warrior:{std:["Black Dragon Robe","Jeweled Katar","Metal Gear"], low:["Blood Fitted Mail","Lion’s Fang"], none:["Blue Sauna Robe","Brown Bamboo Hat"]},
  bowman:{std:["Blue Lumati","Olympus"], low:["Red Lumati","Rower"], none:["Blue Sauna Robe","Brown Bamboo Hat"]},
  assassin:{std:["Purple Avenger","Steel Slain"], low:["Dark Avenger","Dark Avarice"], none:["Red Sauna Robe","Brown Bamboo Hat","Steel Guards"]},
  bandit:{std:["Shinkita","Purple Avenger"], str:["Sai","Bazlud","Red Avenger"], low:["Korean Fan","Dark Avenger"], none:["Korean Fan","Red Sauna Robe","Brown Bamboo Hat"]}
};
