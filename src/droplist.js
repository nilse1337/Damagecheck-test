/* ---------- Drop list and map list (the titles Monsters / Maps / Items switch the lists), the item window and the map window ----------
   Everything comes from DROPS (mapspawns.js: which monster drops what), MORE_ITEMS and the item, map and spawn data the site already has. */
/* what potions and food do (MeowDB); arrows, ores and most Etc items have no stats of their own */
const USE_FX = {"Red Potion":"+100 HP", "Orange Potion":"+250 HP", "White Potion":"+500 HP", "Blue Potion":"+200 MP", "Elixir":"+35% HP and MP", "Orange":"+50 MP", "Lemon":"+150 MP", "Green Apple":"+30 MP", "Rainbow-colored Snail Shell":"+50 HP",
  "Warrior Potion":"+10 W.ATK, 10 min", "Magic Potion":"+10 M.ATK, 10 min", "Sniper Potion":"+5 ACC, 10 min", "Dexterity Potion":"+5 Avoid, 10 min", "Speed Potion":"+8 Speed, 10 min", "Drake's Blood":"+12 W.ATK, 5 min", "Sap of Ancient Tree":"+12 M.ATK, 5 min", "Drake's Meat":"+10 W.DEF, 5 min",
  "Ilbi Throwing Stars":"27 W.ATK",
  "Power Elixir":"+100% HP and MP", "Mana Elixir":"+50% MP", "Supreme Sniper Potion":"+7 ACC, 15 min", "Supreme Dexterity Potion":"+7 Avoid, 15 min", "Sharpness Potion":"+3% Crit rate, 15 min", "Destructive Potion":"+3% Crit damage, 15 min", "Apple":"+40 HP", "Egg":"+60 HP", "Meat":"+160 HP", "Watermelon":"+800 HP, +800 MP", "Salad":"+200 MP", "Fried Chicken":"+120 HP", "Cake":"+100 HP and MP", "Pizza":"+360 HP", "Hamburger":"+500 HP", "Hot Dog":"+300 HP", "Hot Dog Supreme":"+600 HP", "Dried Squid":"+300 HP", "Fat Sausage":"+800 HP", "Orange Juice":"+450 MP", "Grape Juice":"+900 MP", "Ice Cream Pop":"+1,500 HP", "Red Bean Sundae":"+1,500 MP", "Mrs. Ming Ming's Stew":"+300 HP, +300 MP", "Andre's Seafood Soup":"+300 HP, +300 MP", "Moon Bunny's Rice Cake":"+300 MP", "Pure Water":"+800 MP", "Unagi":"+1,000 HP", "Bronze Arrows for Bows":"1 W.ATK", "Iron Arrows for Bows":"2 W.ATK", "Adamantium Arrows for Bows":"3 W.ATK", "Bronze Arrows for Crossbows":"1 W.ATK", "Iron Arrows for Crossbows":"2 W.ATK", "Mithril Arrows for Crossbows":"3 W.ATK"};
/* what a shop NPC asks for an item, in mesos (two guides that agree: maplestory-classic.com and fullboosts.com, 29 Dec 2026; the game files only hold what it pays, NPC_PAYS in npcprices.js,
   and that is a tenth or half of this, Elixir a sixth). Prices of weapons, armor and scrolls are left out: the guides differ. NPC_CIT = only in the shops for citizens of a town */
const NPC_ASK = {"Red Potion":50, "Orange Potion":150, "White Potion":350, "Blue Potion":220, "Elixir":3000, "Warrior Potion":500, "Magic Potion":500, "Sniper Potion":500, "Dexterity Potion":500, "Speed Potion":500, "Supreme Sniper Potion":600, "Supreme Dexterity Potion":600, "Sharpness Potion":750, "Destructive Potion":750,
  "Apple":20, "Egg":30, "Meat":80, "Orange":50, "Lemon":150, "Watermelon":1920, "Salad":220, "Fried Chicken":60, "Pizza":252, "Hot Dog":180, "Dried Squid":180, "Fat Sausage":800, "Orange Juice":540, "Ice Cream Pop":1500, "Red Bean Sundae":2250, "Pure Water":1120, "Unagi":1000,
  "Return Scroll - Nearest Town":400, "Return Scroll to Lith Harbor":500, "Return Scroll to Ellinia":500, "Return Scroll to Perion":500, "Return Scroll to Henesys":500, "Return Scroll to Kerning City":500, "Return Scroll to Sleepywood":600, "Return Scroll to Forgotten Hollow":800, "Subi Throwing Stars":500, "Wolbi Throwing Stars":1000};
const NPC_CIT = ["Elixir", "Supreme Sniper Potion", "Supreme Dexterity Potion", "Sharpness Potion", "Destructive Potion", "Salad", "Pizza", "Fat Sausage", "Orange Juice", "Wolbi Throwing Stars"];
const DROP_COL = ["#f97316", "#60a5fa", "#c084fc", "#34d399", "#facc15", "#94a3b8", "#f472b6"];   // per DROP_CATS
/* what the game has besides what monsters drop, the equips and the scrolls the site counts with. Only what is confirmed: a reward in NiaDB's quests, or sold or offered on Cozy Markets (26 Dec 2026). A list on a fan site is no proof */
const MORE_ITEMS = "2000005=Power Elixir|2000006=Mana Elixir|2002011=Supreme Sniper Potion|2002012=Supreme Dexterity Potion|2002013=Sharpness Potion|2002014=Destructive Potion|2010001=Apple|2010002=Egg|2010003=Meat|2010006=Watermelon|2020000=Salad|2020001=Fried Chicken|2020002=Cake|2020003=Pizza|2020005=Hot Dog|2020007=Dried Squid|2020008=Fat Sausage|2020009=Orange Juice|2020012=Ice Cream Pop|2020013=Red Bean Sundae|2020024=Moon Bunny's Rice Cake|2022000=Pure Water|2022003=Unagi|2030000=Return Scroll - Nearest Town|2030001=Return Scroll to Lith Harbor|2030002=Return Scroll to Ellinia|2030003=Return Scroll to Perion|2030004=Return Scroll to Henesys|2030005=Return Scroll to Kerning City|2030006=Return Scroll to Sleepywood|2030007=Return Scroll to Forgotten Hollow|2040003=Hat Accuracy Scroll: Chaos|2040303=Earring STR Scroll: Chaos|2040307=Earring DEX Scroll: Chaos|2040311=Earring INT Scroll: Chaos|2040315=Earring LUK Scroll: Chaos|2040507=Overall Armor STR Scroll: Chaos|2040511=Overall Armor DEX Scroll: Chaos|2040515=Overall Armor INT Scroll: Chaos|2040907=Shield Accuracy Scroll: Chaos|2041011=Cape STR Scroll: Chaos|2041015=Cape DEX Scroll: Chaos|2041019=Cape INT Scroll: Chaos|2041023=Cape LUK Scroll: Chaos|2041027=Cape Accuracy Scroll: Chaos|2043003=One-Handed Sword Attack Scroll: Chaos|2043103=One-Handed Axe Attack Scroll: Chaos|2043203=One-Handed Blunt Weapon Attack Scroll: Chaos|2043303=Dagger Attack Scroll: Chaos|2043703=Wand Magic Attack Scroll: Chaos|2043803=Staff Magic Attack Scroll: Chaos|2044003=Two-handed Sword Attack Scroll: Chaos|2044102=Two-handed Axe Attack Scroll: Greater|2044103=Two-handed Axe Attack Scroll: Chaos|2044203=Two-handed Blunt Weapon Attack Scroll: Chaos|2044303=Spear Attack Scroll: Chaos|2044403=Polearm Attack Scroll: Chaos|2044503=Bow Attack Scroll: Chaos|2044603=Crossbow Attack Scroll: Chaos|2044703=Claw Attack Scroll: Chaos|2060001=Bronze Arrows for Bows|2060002=Iron Arrows for Bows|2061001=Bronze Arrows for Crossbows|2061002=Iron Arrows for Crossbows|2070000=Subi Throwing Stars|2070008=Snowball|2120000=Pet Food|2430005=Leaf Points (5,000) Exchange Coupon|2430047=Adventurer's Journal|3000000=Oak Window|3000001=Cherry Lattice Window|3000002=Flower Bud Ceiling Light|3000003=Brass Candlestick|3000004=Cherry Bookshelf|3000005=Cherry Bed|3000006=Cherry Wardrobe|3000007=Oak Bench|3000008=Cherry Bench|3000009=Potted Sunflower|3000010=Steel Milk Can|3000012=Rope-Wrapped Jug|3000013=Corked Storage Jar|3000014=Assorted Pottery Set|3000015=Oak Barrel|3000020=Tomato Tree|3000021=Strawberry Patch|3000022=Tall Sunflower|3000023=Little Sunflower|3000024=Yellow Butterfly|3000025=Small Garden Plot|3000027=Metal Window|3000028=Metal Ceiling Light|3000029=Metal Wall Light|3000031=Rustic Bed|3000032=Metal Wardrobe|3000034=Purple Barstool|3000036=Small Potted Vine|3000046=Metal Trash Can|3000050=Little Bug|3000054=Lakelis Statue|3000081=Glowspore Pendant Lights|3000082=Fairy Crystal Ball|3000083=Fairy Tapestry|3010000=The Green Relaxer|3010003=Sky-blue Wooden Chair|3010005=Red Chair|3020000=Worn Wooden Chest|3020002=Rusty Safe|3030000=Anvil|3030001=Weaponcrafting Station|3030002=Sewing Machine|3030003=Woodworking Station|3030004=Leatherworking Station|3030005=Arcane Station|4003000=Screw|4003001=Processed Wood|4003004=Piece of Ice|4003005=Fairy Wing|4003006=Processed Leather|4003007=Spool of Thread|4003008=Processed Cloth|4003009=Processed Parchment|4010100=Bronze Ingot|4010101=Iron Ingot|4010102=Mithril Ingot|4010103=Adamantium Ingot|4010104=Silver Ingot|4010105=Orihalcon Ingot|4010106=Gold Ingot|4010107=Moon Rock|4020100=Garnet|4020101=Amethyst|4020102=Aquamarine|4020103=Emerald|4020104=Opal|4020105=Sapphire|4020106=Topaz|4020107=Diamond|4020108=Black Crystal|4020109=Star Rock|4080000=Slime & Mushroom Omok Set|4080100=Set of Match Cards|5050100=AP Reset Scroll";
const STAT_LBL = [...GSTATS, ...EXSTATS];
const stText = st => STAT_LBL.filter(([k]) => st[k]).map(([k, l]) => `${st[k] > 0 ? "+" : ""}${st[k]} ${l}`).join(", ");
/* the Stats column: the main stats first, without those the defence first, then the rest */
const statList = st => { const L = STAT_LBL.filter(([k]) => st[k]), def = ([k]) => k === "wdef" || k === "mdef"; return (REQ_KEYS.some(k => st[k]) ? L : [...L.filter(def), ...L.filter(q => !def(q))]).map(([k, l]) => `${st[k] > 0 ? "+" : ""}${st[k]} ${l.replace("DEF", "Def")}`); };
/* the drops turned around: every item once, with the monsters that drop it (fewest kills first) */
function dropIndex(m){
  const by = new Map();
  for (const [mob, L] of Object.entries(m)) for (const r of L){
    let x = by.get(r[0]); if (!x) by.set(r[0], x = {id:r[0], ico:r[1], name:r[2], cat:dropCat(r), by:[]});
    x.by.push([mob, r[4], r[5]]);
  }
  for (const x of by.values()) x.by.sort((a, b) => dropRank(a[1], a[2]) - dropRank(b[1], b[2]));
  return by;
}
const DIX = {d:null, by:new Map(), ids:new Map()};
function dropItems(){
  loadDrops(); if (!DROPS.d || DIX.d === DROPS.d) return DIX.by;
  const key = n => n.toLowerCase().replace(/’/g, "'"), scName = s => `${SC_T[s.target] || s.target} ${SC_S[s.stat] || s.stat} Scroll: ${s.grade}`, it = new Map(ITEMS.map(i => [key(i.name), i])), sc = new Map(SCROLLS_ALL.map(s => [key(scName(s)), s]));
  DIX.d = DROPS.d; DIX.by = dropIndex(DROPS.d.m);
  const ico = new Map(ITEMS.map(i => [itemIconId(i.name), i])), scIco = new Map(SCROLLS.map(s => [scrollIconId(s), s]));
  for (const x of DIX.by.values()){ x.it = it.get(key(x.name)) || ico.get(x.ico); x.sc = sc.get(key(x.name)) || scIco.get(x.ico); }
  // everything else in the game goes under its picture id, 7 digits, which no drop has
  const has = new Set([...DIX.by.values()].flatMap(x => [x.it || x.ico, key(x.name)]));
  const add = (id, name, t, i, s) => { if (id && !has.has(i || id) && (i || !has.has(key(name)))) DIX.by.set(+id, {id:+id, ico:id, name, cat:dropCat([0, id, name, t]), by:[], it:i, sc:s}); };
  for (const [id, i] of ico) if (!i.off) add(id, i.name, "E", i);
  for (const s of SCROLLS) add(scrollIconId(s), scName(s), "U", null, s);
  for (const r of MORE_ITEMS.split("|")){ const [id, n] = r.split("="); add(id, n, {2:"U", 3:"S"}[id[0]] || "O", null, sc.get(key(n))); }
  const moon = [...DIX.by.values()].find(x => x.ico === "1032011"); if (moon) moon.it = {name:moon.name, sub:8, lv:40, job:0, slots:5, spd:0, st:parseCode("v3f33"), req:[0, 0, 0, 0]};   // the earring, not the top of the same name
  for (const x of DIX.by.values()){ const star = STAR_LIST.find(s => s[0] === x.name), w = /^(\d+) W\.ATK$/.exec(USE_FX[x.name]); x.st = x === moon ? x.it.st : x.it ? {...x.it.st, ...MORE_ST[itemIconId(x.it.name)]} : x.sc ? x.sc.st : star ? {watk:star[1]} : w ? {watk:+w[1]} : MORE_ST[x.ico] || {}; }
  DIX.ids = new Map([...DIX.by.values()].flatMap(x => [[pnorm(x.name), x.id], [x.sc, x.id], [pnorm(x.it ? x.it.name : x.name), x.id]]));
  return DIX.by;
}
/* the name of an item (or a scroll: its line from SCROLLS) as a link that opens the item window; plain text when it isn't in the list */
const itemLink = (k, html) => { dropItems(); const id = DIX.ids.get(typeof k === "string" ? pnorm(k) : k); return id ? `<a class="itlink" data-item="${id}" href="#drops/item-${id}">${html}</a>` : html; };
const dropMobs = x => x.by.map(([id, kills]) => ({e:BYID.get("m" + id), kills})).filter(q => q.e && (S.showSpecial || !isSpecialMob(q.e)));
const itemPic = x => `<span class="dlpic">${x.ico ? `<img src="icons/${esc(x.ico)}.png" referrerpolicy="no-referrer" loading="lazy" alt="" onerror="this.remove()">` : ""}</span>`;
/* the level an equip needs, as "Lv 30"; other items have none */
const itemLv = id => { const x = dropItems().get(+id); return x && x.it && x.it.lv ? `Lv ${x.it.lv}` : ""; };
/* its usual price on Cozy Markets. Quest items (4031...) can't be traded, and of potions, ores and the like one that nobody bought this week only has someone's asking price (Apples stood there for 90,000) */
const itemPrice = x => { const p = x && !/^4031/.test(x.ico) ? priceOf(x.name) : null; return p && (p[1] || x.it || x.cat === 2) ? p : null; };
const itemKind = x => x.it ? SUBTYPES[x.it.sub] : DROP_CATS[x.cat];

/* ---- the list: same table as the monsters ---- */
const DLS = {q:"", cat:-1, sort:"lv", dir:1, f:{}}, MLS = {q:"", cat:-1, sort:"lv", dir:1, f:{}};
const listState = () => S.listTab === "drops" ? DLS : S.listTab === "maps" ? MLS : null;   // null: the monster list, which keeps its search and filters in S
/* the filter panel's fields of the shown list; both lists keep what is picked in their f */
const fEls = t => document.querySelectorAll(`#fPanel .${S.listTab === "drops" ? "fdrop" : "fmap"} ${t}`);
const fCount = f => (f.lo || f.hi ? 1 : 0) + (f.price || f.priceHi ? 1 : 0) + Object.keys(f).filter(k => !["lo", "hi", "price", "priceHi"].includes(k) && f[k]).length;
/* an amount of mesos as people type it: 50000, 50.000, 50k, 1.5m */
const mzNum = t => { const m = /^([\d.,\s]+)([kmb]?)$/i.exec(t.trim()); return m ? Math.round(m[2] ? parseFloat(m[1].replace(",", ".")) * {k:1e3, m:1e6, b:1e9}[m[2].toLowerCase()] : +m[1].replace(/\D/g, "")) || "" : ""; };
/* search box, quick filters, filter panel and column titles; L = the list's state, chips = [name, colour], cols = [key, title, html behind the title] */
function listTop(L, chips, cols, widths){
  const f = L.f, n = fCount(f); $("fLvT").textContent = L === DLS ? "Item level" : "Monster level";
  fEls("[data-mf]").forEach(x => { if (x.type === "checkbox") x.checked = !!f[x.dataset.mf]; else if (x !== document.activeElement) x.value = f[x.dataset.mf] || ""; });
  fEls("[data-mlv]").forEach(x => x.classList.toggle("on", mapLv(x).join() === [f.lo || "", f.hi || ""].join()));
  $("fCount").textContent = n || ""; $("btnFilters").classList.toggle("on", n > 0);
  setVal("inSearch", L.q);
  $("btnResetFilters").classList.toggle("dirty", !!L.q.trim() || L.cat >= 0 || n > 0);
  $("qChips").innerHTML = chips.map(([n, col], c) => `<button type="button" class="qchip ${L.cat === c ? "on" : ""}" data-dcat="${c}" style="--qc:${col}" aria-pressed="${L.cat === c}"><i></i>${n}</button>`).join("");
  qFold();
  $("mobTable").style.setProperty("--mcols", widths);
  $("thead").innerHTML = cols.map(([k, l, more]) => `<th ${k === "stats" ? "" : `data-dsort="${k}"`} data-col="${k}" class="c-${k} ${L.sort === k ? "sorted" : ""}"><span class="thl">${l}</span> ${L.sort === k ? `<span class="arr${L.dir > 0 ? "" : " dn"}"></span>` : ""}${more || ""}</th>`).join("");
}
/* the towns above the map list: three, or as many as fit in a bit less than half of the search bar; the picked one always shows */
function qFold(){
  const box = $("qChips"); box.querySelector(".qmore")?.remove(); if (S.listTab !== "maps"){ box.classList.remove("open"); return; }
  let left = $("inSearch").offsetWidth * .45 - 90, n = 0;   // 90: the filter icon and the reset button
  [...box.children].forEach((b, i) => { left -= 36 + b.textContent.length * 7.2; const x = i > 2 && left < 0 && !b.classList.contains("on"); b.classList.toggle("qx", x); n += x; });
  if (n) box.insertAdjacentHTML("beforeend", `<button type="button" class="qchip qmore" title="Show all towns" aria-label="Show ${n} more towns">+${n}</button>`);
}
for (const [t, on] of [["pointerenter", true], ["pointerleave", false]]) $("qChips").addEventListener(t, ev => { if (ev.pointerType === "mouse" && S.listTab === "maps") $("qChips").classList.toggle("open", on); });
document.addEventListener("click", ev => { const c = $("qChips"); if (ev.target.closest(".qmore")) c.classList.add("open"); else if (!ev.composedPath().includes(c)) c.classList.remove("open"); });
/* what stands in the search field: a turning circle for the magnifying glass while the list loads, or that nothing was found */
const searchState = (t, busy) => { document.querySelector(".msearch").classList.toggle("busy", !!busy); $("sNone").textContent = t || ""; };
/* a list without rows; what = item, map or monster, there = the search does find something, but the picked filters hide it */
const listEmpty = (what, q, there) => { searchState(q && (there ? "Filtered out" : "Not found"));
  $("tbody").innerHTML = `<tr><td class="empty" style="grid-column:1/-1">${!q ? `No ${what}s match these filters.` : there ? `Your filters hide what matches “${esc(q)}”.` : `No ${what} found for “${esc(q)}”.`}</td></tr>`; $("tbody")._html = $("tbody").style.minHeight = ""; LIST = null; };
const listBusy = t => { searchState("", true); $("tbody").innerHTML = `<tr class="listload"><td colspan="99"><span class="spin"></span> ${t}</td></tr>`; $("tbody")._html = ""; LIST = null; };
/* another list was clicked: its title and a turning circle at once, the rows right after. The page keeps its height meanwhile */
function listSoon(){
  document.querySelectorAll("[data-listtab]").forEach(b => { const on = b.dataset.listtab === S.listTab; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
  const tb = $("tbody"); tb.style.minHeight = Math.min(tb.offsetHeight, 1200) + "px"; listBusy("Loading…"); if (S.listTab === "maps") mapData(); afterPaint(renderList);
}
const dropFits = ({x, mobs, lv, p}, f) => (!f.lo || (x.it ? lv || 1 : 0) >= f.lo) && (!f.hi || x.it && lv <= f.hi) && (!f.hit || mobs.some(q => q.e.raw >= 1)) && (!f.job || x.it && jobFits(x.it, f.job === "me" ? S.char.cls : f.job))
  && (!f.boss || (f.boss === "yes" ? mobs.length && mobs.every(q => q.e.isBoss) : mobs.some(q => !q.e.isBoss))) && (!f.sub || x.it && "e" + x.it.sub === f.sub) && (!f.st || x.st[f.st] > 0) && (!f.rate || x.cat === 2 && x.name.endsWith(": " + f.rate)) && (!f.price || p && p[0] >= f.price) && (!f.priceHi || p && p[0] <= f.priceHi) && IC_X.every(([k]) => !f["h_" + k] || icVal(x, k) !== undefined);
$("fSub").insertAdjacentHTML("beforeend", SUBTYPES.map((n, i) => `<option value="e${i}">${n}</option>`).join(""));
$("fSt").insertAdjacentHTML("beforeend", STAT_LBL.map(([k, l]) => `<option value="${k}">${l}</option>`).join(""));
/* the search: every word somewhere in the name, in any order; a number is a scroll's success rate ("int cape", "60% gloves attack"). Halfway typed counts too, "10%" is not 100%, and "int" is the stat, not Intermediate */
const SC_RATE = {Lesser:100, Intermediate:60, Greater:10, Chaos:10};
const dropHit = (name, q) => { const low = t => t.toLowerCase().replace(/’/g, "'"), n = low(name), r = SC_RATE[name.split(" Scroll: ")[1]] + "%";
  return low(q).split(/\s+/).every(w => (w === "int" ? n.replace(": intermediate", "") : n).includes(w) || /^\d+%?$/.test(w) && r.startsWith(w)); };
/* the columns: what stands there by itself, and the properties the + behind the last title adds. A click on a title sorts, the funnel of an added one (f.h_<key>) shows only the items that have it.
   Per device: S.dlCols = the shown ones, S.dlW = the widths, {s: phone, w: wider; sMaps, wMaps, sMobs, wMobs: the other two lists} */
const IC_BASE = [["lv", "Item level", "Lv"], ["stats", "Stats"], ["mobs", "Dropped by", "Mobs"], ["price", "Price"]], IC_X = [...STAT_LBL.map(([k, l]) => [k, l.replace("DEF", "Def")]), ["slots", "Slots"], ["spd", "Attack speed", "Speed "], ["job", "Job"], ["rate", "Scroll success", "Success"]];
const icSlim = () => matchMedia("(max-width:759px)").matches, icWide = () => matchMedia("(min-width:1000px)").matches;   // in between: the stats stand under the name
const itemJobs = it => Object.entries(JOB_BIT).filter(([, b]) => b && it.job & b).map(([k]) => k[0].toUpperCase() + k.slice(1)), itemSpd = n => n <= 3 ? "Faster" : n <= 5 ? "Fast" : n === 6 ? "Normal" : n <= 8 ? "Slow" : "Slower";
/* undefined = the item doesn't have it (attack speed: only weapons) */
const icVal = (x, k) => (k === "slots" || k === "spd" ? x.it && x.it[k] : k === "job" ? x.it && (itemJobs(x.it).join(", ") || "All") : k === "rate" ? SC_RATE[x.name.split(" Scroll: ")[1]] : x.st[k]) || undefined;
const icText = (v, k) => v === undefined ? '<span class="dim">—</span>' : k === "spd" ? itemSpd(v) : k === "rate" ? v + "%" : k === "slots" || k === "job" ? v : (v > 0 ? "+" : "") + v;
const icOn = () => S.dlCols || (icSlim() ? ["lv", "stats", "price"] : IC_BASE.map(c => c[0]));
/* [narrowest, normal width, does it grow along] of a column; the last one also holds the + */
const icW = (k, last) => { const [a, b, g] = icSlim() ? {name:[92, 150, 1], lv:[46, 48], mobs:[44, 60], price:[50, 58]}[k] || [54, 68] : {name:[170, 260, 1], lv:[72, 128], stats:[80, 220, 1], mobs:[76, 200, 1], price:[60, 100], spd:[60, 120], job:[60, 120], rate:[60, 110]}[k] || [64, 100]; return [a + last * 22, b + last * 22, g]; };
const icNeed = K => K.reduce((t, k, i) => { const [a, b, g] = icW(k, i === K.length - 1); return t + (g || icWid() ? a : b); }, 0), colKey = () => (icSlim() ? "s" : "w") + ({drops:"", maps:"Maps"}[S.listTab] ?? "Mobs"), icWid = () => (S.dlW || {})[colKey()], icRoom = () => $("mobTable").clientWidth ? $("mobTable").clientWidth - 18 : 1e4;   // 18: the edge around the rows
/* the shown columns: the fixed ones in their own order, then the added ones; also what the list is sorted or filtered by. What doesn't fit on this screen stays away */
function icCols(){
  const on = [...icOn()]; for (const [k] of [...IC_BASE, ...IC_X]) if ((DLS.sort === k || DLS.f["h_" + k]) && !on.includes(k)) on.push(k);
  const K = ["name", ...IC_BASE.map(c => c[0]).filter(k => on.includes(k) && (k !== "stats" || icWide())), ...on.filter(k => IC_X.some(c => c[0] === k))];
  while (K.length > 2 && icNeed(K) > icRoom()) K.pop();
  return K;
}
/* the same for the columns of Maps and Monsters; without a normal width: as wide as what stands in it; a fourth number: dragging stops there, many columns may still squeeze it */
const COL_W = {maps:{w:{name:[200, 240, 1], lv:[72, 142], mobs:[80, 200, 1], n:[64, 90], exp:[72, 130]}, s:{name:[134, 150, 1], lv:[48, 58], exp:[50, 68]}},
  mobs:{w:{name:[200, 400, 1, 230], level:[62, 90], hp:[64, 110], exp:[62, 100], avoid:[72, 90], hit:[86, 170], missing:[66, 100], ko:[62, 100], eph:[86, 110], mesos:[74, 100]}, s:{name:[110, 200, 1, 168], level:[40], hp:[40], exp:[36], avoid:[46], hit:[54], missing:[44], ko:[40], eph:[46], mesos:[46]}}};
const colW = (k, last) => S.listTab === "drops" ? icW(k, last) : COL_W[S.listTab === "maps" ? "maps" : "mobs"][icSlim() ? "s" : "w"][k];
const icGrid = K => K.map((k, i) => { const [a, b, g] = colW(k, i === K.length - 1), w = icWid(); return w ? `minmax(${a}px,${w[k] || b || a}fr)` : g ? `minmax(${a}px,${b}fr)` : b ? `minmax(${a}px,${b}px)` : "max-content"; }).join(" ");
const colLine = (i, title) => i ? `<i class="thdrag" data-dragcol="${i}" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Width of ${title}" title="Drag to change the width. Double-click: back to normal"></i>` : "";
const icTitle = k => { const c = [["name", "Item"], ...IC_BASE, ...IC_X].find(c => c[0] === k); return icSlim() && c[2] || c[1]; };
const icHead = (k, i, K) => colLine(i, icTitle(k))
  + (IC_X.some(c => c[0] === k) ? `<button type="button" class="thfun${DLS.f["h_" + k] ? " on" : ""}" data-dhas="${k}" aria-pressed="${!!DLS.f["h_" + k]}" title="Only items with ${icTitle(k)}" aria-label="Only items with ${icTitle(k)}"><svg viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 2h13l-5 6.2V13l-3 1.5V8.2z"/></svg></button>` : "")
  + (k === "price" && !icSlim() ? `<button type="button" class="thfun${DLS.f.price || DLS.f.priceHi ? " on" : ""}" data-dprice="1" title="Filter on price" aria-label="Filter on price"><svg viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 2h13l-5 6.2V13l-3 1.5V8.2z"/></svg></button>` : "")
  + (i === K.length - 1 ? `<button type="button" class="thplus" id="dlPlus" aria-haspopup="true" aria-expanded="${!!$("dlPop")}" title="Add or remove columns" aria-label="Add or remove columns">+</button>` : "");
function renderDropList(){
  const every = [...dropItems().values()].map(x => ({x, mobs:dropMobs(x), lv:x.it ? x.it.lv : 0, p:itemPrice(x)})), q = DLS.q.trim().toLowerCase(), all = every.filter(r => r.mobs.length || !r.x.by.length);
  const slim = icSlim(), wide = icWide(), K = icCols(), under = !wide && icOn().includes("stats"), dim = '<span class="dim">—</span>';
  listTop(DLS, DROP_CATS.map((n, c) => [n, DROP_COL[c]]), K.map((k, i) => [k, icTitle(k), icHead(k, i, K)]), icGrid(K));
  const stats = x => { const L = statList(x.st); return L.length ? `<span class="dlst" title="${L.join(", ")}">${L.map(t => `<span>${t}</span>`).join("")}</span>` : wide ? dim : ""; };
  const by = DLS.sort, own = IC_X.some(c => c[0] === by), val = {lv:r => r.lv || undefined, mobs:r => r.mobs.length, price:r => r.p ? r.p[0] : 0}[by] || (own ? r => icVal(r.x, by) : null), nm = (a, b) => a.x.name.localeCompare(b.x.name);
  const cmp = (a, b) => { const v = val(a), w = val(b); return v === undefined || w === undefined ? (v === undefined) - (w === undefined) : (typeof v === "string" ? v.localeCompare(w) : v - w) * DLS.dir; };   // without a level or that property: always last
  const rows = all.filter(r => (DLS.cat < 0 || r.x.cat === DLS.cat) && (!q || dropHit(r.x.name, q)) && dropFits(r, DLS.f)).sort((a, b) => val ? cmp(a, b) || a.x.cat - b.x.cat || nm(a, b) : nm(a, b) * DLS.dir);
  $("countNote").innerHTML = DROPS.d ? `${rows.length} of ${all.length} items${linkNote()}` : "";
  if (!DROPS.d && DROPS.st !== "none") return listBusy("Loading items…");
  if (!rows.length){ listEmpty("item", DLS.q.trim(), all.some(r => dropHit(r.x.name, q))); if (!DROPS.d){ searchState(); $("tbody").querySelector("td").textContent = "The items could not be loaded. Try again later."; } return; }
  const cell = {lv:r => r.lv ? `<span class="lvpill ${r.lv > S.level ? "up" : ""}">${slim ? "" : "Lv "}${r.lv}</span>` : dim, stats:r => stats(r.x), price:r => r.p ? `<span class="mz">~${fmtMz(r.p[0])}</span>` : dim,
    mobs:({mobs}) => slim ? mobs.length : !mobs.length ? '<span class="dim">No known monster</span>' : `${esc(mobs[0].e.name)}${mobs.length > 1 ? ` <span class="dim">+${mobs.length - 1} more</span>` : ""}`};
  const rowHtml = r => { const x = r.x; return `<tr data-item="${x.id}" tabindex="0">
      <td class="mcell c-name"><div class="mc">${itemPic(x)}<div class="mtxt"><div class="mline"><span class="mname">${esc(x.name)}</span></div><small class="dlkind" style="--qc:${DROP_COL[x.cat]}">${itemKind(x)}</small>${under ? stats(x) : ""}</div></div></td>
      ${K.slice(1).map(k => `<td class="c-${k}">${cell[k] ? cell[k](r) : icText(icVal(x, k), k)}</td>`).join("")}</tr>`; };
  listDraw(rows, rowHtml, "drops");
}

/* the lines between the titles, on all three lists: what the column on one side gets, the one on the other side gives */
{ const mins = K => K.map((k, i) => { const c = colW(k, i === K.length - 1); return c[3] || c[0]; });
  const now = () => { const T = [...$("thead").querySelectorAll("th")]; const K = T.map(t => t.dataset.col), m = mins(K); return {K, w:T.map((t, i) => Math.max(m[i], t.offsetWidth)), z:T[0].getBoundingClientRect().width / T[0].offsetWidth || 1}; };
  const put = ({K, w}, i, d) => { const m = mins(K), v = [...w]; d = Math.max(m[i - 1] - w[i - 1], Math.min(w[i] - m[i], d)); v[i - 1] += d; v[i] -= d;
    const s = colKey(); S.dlW = {...S.dlW, [s]:{...(S.dlW || {})[s], ...Object.fromEntries(K.map((k, n) => [k, v[n]]))}}; $("mobTable").style.setProperty("--mcols", icGrid(K)); };
  const head = $("thead"), hit = ev => ev.target.closest(".thdrag");
  head.addEventListener("pointerdown", ev => { const h = hit(ev); if (!h || ev.button) return; ev.preventDefault();
    const a = now(), i = +h.dataset.dragcol, x0 = ev.clientX, id = ev.pointerId; let moved = false; document.body.classList.add("coldrag");
    const move = e => { if (e.pointerId === id && (moved ||= Math.abs(e.clientX - x0) > 2)) put(a, i, (e.clientX - x0) / a.z); };
    const end = e => { if (e.pointerId !== id) return; removeEventListener("pointermove", move); for (const t of ["pointerup", "pointercancel"]) removeEventListener(t, end); document.body.classList.remove("coldrag");
      if (moved){ save(); COL_DRAG = true; setTimeout(() => COL_DRAG = false); } };   // the click that follows must not sort
    addEventListener("pointermove", move); for (const t of ["pointerup", "pointercancel"]) addEventListener(t, end); });
  head.addEventListener("dblclick", ev => { if (!hit(ev) || !S.dlW) return; S.dlW = {...S.dlW, [colKey()]:undefined}; save(); renderList(); });
  head.addEventListener("keydown", ev => { const h = hit(ev), d = {ArrowLeft:-16, ArrowRight:16}[ev.key]; if (h && d){ ev.preventDefault(); put(now(), +h.dataset.dragcol, d); save(); } });
  for (const m of ["(max-width:759px)", "(min-width:1000px)"]) matchMedia(m).addEventListener("change", () => { icClose(); renderList(); });
}
let COL_DRAG = false;
/* the window of the + : which columns there are */
function icMenu(){
  const K = icCols(), on = icOn(), full = k => !on.includes(k) && !(k === "stats" && !icWide()) && icNeed([...K, k]) > icRoom();
  const chips = L => `<div class="colchips">${L.map(([k, l]) => { const o = on.includes(k) || K.includes(k); return `<button type="button" class="colchip${o ? " on" : ""}" data-dcol="${k}" aria-pressed="${o}"${!o && full(k) ? " disabled" : ""}>${o ? "✓" : "+"} ${l.trim()}</button>`; }).join("")}</div>`;
  let p = $("dlPop"); if (!p){ p = document.createElement("div"); p.id = "dlPop"; p.className = "dlpop"; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "Columns"); document.body.append(p); }
  p.innerHTML = `<h4>Columns</h4>${chips(IC_BASE)}<h4>Add a property</h4>${chips(IC_X)}<p class="note">${IC_X.some(([k]) => full(k)) ? "No room for more columns: remove one first." : "Click a title to sort by it. The funnel next to it shows only the items that have it."}</p>${S.dlCols || icWid() ? '<button type="button" class="btn small" data-dcolreset="1">Back to the normal columns</button>' : ""}`;
  const b = $("dlPlus"); b.setAttribute("aria-expanded", true); const r = b.getBoundingClientRect(), z = r.width / b.offsetWidth || 1, W = innerWidth / z, H = innerHeight / z, top = r.bottom / z + 8;
  p.style.left = Math.max(8, Math.min(W - p.offsetWidth - 8, r.right / z - p.offsetWidth)) + "px"; p.style.top = Math.max(8, Math.min(top, H - p.offsetHeight - 8)) + "px";
}
const icClose = () => { const p = $("dlPop"); if (!p) return; p.remove(); $("dlPlus")?.setAttribute("aria-expanded", false); };
function icPick(k){
  const on = [...icOn()], shown = on.includes(k) || icCols().includes(k);
  if (shown){ S.dlCols = on.filter(q => q !== k); DLS.f = {...DLS.f}; delete DLS.f["h_" + k]; if (DLS.sort === k) Object.assign(DLS, {sort:S.dlCols.includes("lv") ? "lv" : "name", dir:1}); } else S.dlCols = [...on, k];
  save(); renderList(); icMenu();
}
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && $("dlPop")){ ev.stopPropagation(); icClose(); $("dlPlus")?.focus(); } }, true);
document.addEventListener("scroll", ev => { if (ev.target.id !== "dlPop") icClose(); }, true);

/* the maps: every map with monsters, their levels, and the EXP per hour players get there */
/* the town a map belongs to = the start of its id */
const MAP_AREAS = [["Maple Island", "#a3e635", "00000"], ["Lith Harbor", "#38bdf8", "010000"], ["Henesys", "#4ade80", "010001"], ["Ellinia", "#2dd4bf", "010002"], ["Perion", "#fb923c", "010004"], ["Kerning City", "#94a3b8", "010003"], ["Sleepywood", "#c084fc", "010005"], ["Florina Beach", "#facc15", "010007"], ["Forgotten Hollow", "#f472b6", "010006"], ["Orbis", "#7dd3fc", "020000"], ["El Nath", "#e2e8f0", "020001"]];
const mapArea = id => (MAP_AREAS.find(a => id.startsWith(a[2])) || [""])[0];
/* the map's own icon in the game (its "map mark"), by the start of its id; the last ones are the party quest and job test maps */
const MAP_MARKS = {"000000":"MushroomVillage", "000001":"Amherst", "010000":"Rith", "010001":"Henesys", "010002":"Ellinia", "010003":"KerningCity", "010004":"Perion", "010005":"Dungeon", "010006":"ForgottenHollow", "010007":"Rith", "020000":"Orbis", "020001":"ElNath", "000000060":"SouthPerry", "000000061":"SouthPerry",
  "080000":"Dungeon", "080000000":"KerningCity", "080001000":"Henesys", "080001100":"Ellinia", "080001200":"KerningCity", "080001300":"Perion"};
const mapMark = id => { const m = id && (MAP_MARKS[id] || MAP_MARKS[id.slice(0, 6)]); return m ? `<img class="mmark" src="maps/mark/${m}.png" alt="">` : "📍"; };
/* the filter panel: does this monster fit; a map stays when at least half of its spawns do */
const mapMobFits = (e, f) => (!f.lo || e.level >= f.lo) && (!f.hi || e.level <= f.hi) && (!f.hit || e.raw >= 1) && (!f.ko || (e.hit > 0 && e.dmg.ko <= f.ko))
  && (!f.el || (f.el === "mine" ? e.myWeak : f.el === "holy" ? !!(e.el && e.el.holy === 1) : e[f.el] === 1));
const mapFits = (r, f) => r.mobs.reduce((t, q) => t + (mapMobFits(q.e, f) ? q.n : 0), 0) * 2 >= r.n && r.n >= (f.sp || 0) && (!f.boss || (f.boss === "yes") === r.mobs.some(q => q.e.isBoss)) && (!f.xp || !!(r.xr && r.xr.near));
let MAP_MOBS = null;   // map id -> [[monster, spawns]]: looking through every monster for every map made opening the list slow
const mapMobs = id => { if (!MAP_MOBS){ MAP_MOBS = {}; for (const mob in MOB_MAPS) for (const [map, n] of MOB_MAPS[mob]) (MAP_MOBS[map] = MAP_MOBS[map] || []).push([mob, n]); }
  return (MAP_MOBS[id] || []).map(([mob, n]) => ({mob, n, e:BYID.get("m" + mob)})).filter(q => q.n && q.e && (S.showSpecial || !isSpecialMob(q.e))).sort((a, b) => b.n - a.n); };
const mapRate = (m, ok) => { const mobs = mapMobs(m.id), L = mobs.map(q => q.e.level); return {...m, mobs, n:mobs.reduce((t, q) => t + q.n, 0), good:mobs.reduce((t, q) => t + (ok(q.e) ? q.n : 0), 0), lvs:[...new Set([Math.min(...L), Math.max(...L)])].join("–")}; };
/* the maps that pay you the most EXP or mesos per hour (g). At least half of what spawns there must be a monster you can train on (ok);
   maps tracked around your level first, and none where only players more than 10 levels above you were tracked */
const mapRank = (g, ok) => Object.entries(MAP_NAMES).map(([id, [map, street]]) => ({id, map, street, r:(g === "mesos" ? mapMesoRate : mapExpRate)({map, street, id})})).filter(m => m.r && m.r.lv <= S.level + 10)
  .map(m => ({...mapRate(m, ok), v:g === "mesos" ? m.r.mesos : m.r.exp}))
  .filter(m => m.n && m.good * 2 >= m.n).sort((a, b) => b.r.near - a.r.near || b.v - a.v);
/* the maps that are not in the game yet: no one has a rate there, so by the EXP one hit gives on average (ko = hits to kill), with the same rule about half of the spawns */
const mapNew = (ok, ko) => Object.entries(SOON.maps).map(([id, [map, street]]) => mapRate({id, map, street, soon:true}, ok)).filter(m => m.n && m.good * 2 >= m.n)
  .map(m => ({...m, v:m.mobs.reduce((t, q) => t + (ok(q.e) ? q.n * q.e.exp / ko(q.e) : 0), 0) / m.n})).sort((a, b) => b.v - a.v);
/* every map with a name: the ones with monsters, and the towns, shops and other maps that only have NPCs (NPC_MAPS in spawns.js) */
const mapName = id => MAP_NAMES[id] || NPC_MAPS[id];
const ago = t => { const s = (Date.now() - t) / 1e3; return s < 60 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : new Date(t).toLocaleDateString(); };
/* Recent maps on top of the map list: the three maps you opened last on this site, kept only in this browser ({opened: [[map id, ms], …]}, newest first) */
const MAPS_KEY = "dc_maps_v1"; let MAPS_NEW = false;
const mapsSeen = (L, id, t) => [[id, t], ...L.filter(r => r[0] !== id)].slice(0, 3);
const mapsOpened = () => { try { return JSON.parse(localStorage.getItem(MAPS_KEY)).opened || []; } catch(e){ return []; } };
const mapsAdd = id => { try { localStorage.setItem(MAPS_KEY, JSON.stringify({opened:mapsSeen(mapsOpened(), id, Date.now())})); } catch(e){} };
function renderMapList(){
  const every = Object.entries({...NPC_MAPS, ...MAP_NAMES}).map(([id, [map, street]]) => { const mobs = mapMobs(id), n = mobs.reduce((t, q) => t + q.n, 0), L = mobs.map(q => q.e.level);
    return {id, map, street, area:mapArea(id), mobs, n, lv:n && mobs.reduce((t, q) => t + q.n * q.e.level, 0) / n, npcs:(MAP_NPCS[id] || []).map(q => q[1]), lo:Math.min(...L), hi:Math.max(...L), xr:mapExpRate({map, street, id})}; }), all = every.filter(r => r.n), q = MLS.q.trim().toLowerCase(), words = q.split(/\s+/), hit = t => words.every(w => t.toLowerCase().includes(w));
  if (q && !mapData.ok) mapData().then(() => { if (mapData.ok && listState() === MLS) renderList(); });   // the NPCs come with it
  const slim = matchMedia("(max-width:759px)").matches, cat = MAP_AREAS[MLS.cat], f = MLS.f;
  { const o = document.querySelector('#fPanel [data-mf="el"] [value="mine"]'); o.hidden = o.disabled = !RR.sk.el; if (!RR.sk.el && f.el === "mine") f.el = ""; }
  const C = slim ? [["name", "Map"], ["lv", "Lv"], ["exp", "EXP/hr"]] : [["name", "Map"], ["lv", "Monster level"], ["mobs", "Monsters"], ["n", "Spawns"], ["exp", "EXP/hr"]];
  listTop(MLS, MAP_AREAS, C.map(([k, l], i) => [k, l, colLine(i, l)]), icGrid(C.map(c => c[0])));
  const val = {lv:r => r.lv, mobs:r => r.mobs.length, n:r => r.n, exp:r => r.xr ? r.xr.exp : 0}[MLS.sort], nm = (a, b) => a.map.localeCompare(b.map), last = r => r.map.toLowerCase() === q ? -1 : MLS.sort !== "name" && !r.n || MLS.sort === "exp" && !(r.xr && r.xr.near);   // the map with exactly this name first; no monsters, or EXP tracked at another level: behind the rest
  // a map without monsters only shows up when you search for it or its NPCs
  const found = r => !q || [r.map, r.street, r.area, ...r.mobs.map(m => m.e.name), ...r.npcs].some(hit), fits = r => (!cat || r.area === cat[0]) && (r.n ? mapFits(r, f) : !fCount(f)) && found(r), rows = (q ? every : all).filter(fits).sort((a, b) => last(a) - last(b) || (val ? (val(a) - val(b)) * MLS.dir || nm(a, b) : nm(a, b) * MLS.dir));
  const top = q ? [] : mapsOpened();
  const when = new Map(top), rec = top.map(([id]) => every.find(r => r.id === id)).filter(r => r && fits(r));
  $("countNote").innerHTML = `${rows.length} of ${q ? every.length : all.length} maps${linkNote()}`;
  if (!rows.length && !rec.length) return listEmpty("map", MLS.q.trim(), every.some(found));
  const more = L => `${esc(L[0])}${L.length > 1 ? ` <span class="dim">+${L.length - 1} more</span>` : ""}`;
  const npc = r => { const L = q ? r.npcs.filter(hit) : []; return L.length ? `<span class="npcf">🧑 ${more(L)}</span>` : ""; };
  const row = r => `<tr data-map="${r.id}" tabindex="0">
      <td class="mcell c-name"><div class="mc"><span class="dlpic dlmap"><img src="maps/small/${r.id}.webp" loading="lazy" alt="" onerror="this.remove()"></span><div class="mtxt"><div class="mline"><span class="mname">${esc(r.map)}</span>${mapSoon(r.id) ? SOON_TAG : ""}</div><small class="dim">${mapMark(r.id)}${esc(slim ? r.area || r.street : [...new Set([r.area, r.street])].filter(Boolean).join(" · "))}${!S.rcShut && rec.includes(r) ? ` <span class="rct">Opened ${ago(when.get(r.id))}</span>` : ""}</small>${npc(r)}</div></div></td>
      <td class="num c-lv">${!r.n ? '<span class="dim">—</span>' : `<span class="lvpill ${r.lv > S.level ? "up" : ""}">${slim ? "" : "Lv "}${r.lo === r.hi ? r.lo : `${r.lo}–${r.hi}`}</span>`}</td>
      ${slim ? "" : `<td class="c-mobs">${r.n ? more(r.mobs.map(m => m.e.name)) : `<span class="dim">${NPC_MAPS[r.id] ? "No monsters" : "—"}</span>`}</td><td class="num c-n">${r.n || '<span class="dim">—</span>'}</td>`}
      <td class="num c-exp">${r.xr ? `<span class="${r.xr.near ? "eph" : "dim"}">${fmtMz(r.xr.exp)}</span>${r.xr.near || slim ? "" : ` <small class="dim">Lv ${r.xr.lv}</small>`}` : '<span class="dim">—</span>'}</td></tr>`;
  // the framed ones are a table in one row, so they look and line up like every other row
  // folded (S.rcShut): only the title; its maps are back at their own place in the list
  const box = `<tr class="rcm"><td><button type="button" class="rch" aria-expanded="${!S.rcShut}"><b>🕘 Recent maps</b><svg class="gchev" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.4 8.3 12 14.9l6.6-6.6 1.9 1.9L12 18.7l-8.5-8.5z"/></svg></button>${S.rcShut ? "" : `<table><tbody>${rec.map(row).join("")}</tbody></table>${foldEnd(".rch", "Recent maps")}`}</td></tr>`;
  listDraw(rec.length ? [box, ...S.rcShut ? rows : rows.filter(r => !rec.includes(r))] : rows, r => r === box ? box : row(r), "maps");
}
/* a level button in the panel: "20-29", or "me" = within 10 levels of yours */
const mapLv = b => b.dataset.mlv === "me" ? [Math.max(1, S.level - 10), S.level + 10] : b.dataset.mlv.split("-").map(v => +v || "");
$("fPanel").addEventListener("input", ev => { const x = ev.target.closest("[data-mf]"); if (!x) return; listState().f[x.dataset.mf] = x.type === "checkbox" ? x.checked : x.dataset.mz ? mzNum(x.value) : /^\d+$/.test(x.value) ? +x.value : x.value; renderList(); });
$("fPanel").addEventListener("click", ev => { const b = ev.target.closest("[data-mlv]"); if (!b) return; const f = listState().f; [f.lo, f.hi] = b.classList.contains("on") ? ["", ""] : mapLv(b); renderList(); });

document.addEventListener("click", ev => { if (!ev.target.closest("[data-ownf]")) return; ev.preventDefault(); LINKED = false; MLS.q = DLS.q = ""; listsOwn(); renderAll(); });

/* ---- the item window ---- */
const mobRow = (e, right, dot) => `<button type="button" class="mprow" data-jump="${esc(e.id)}"><span class="mppic">${mobPic(e)}</span><span class="mpname">${dot ? `<i class="mdot" style="--sc:${dot}"></i>` : ""}${esc(e.name)}</span><span class="mplv">Lv ${e.level}</span><span class="mphit ${e.raw >= 1 ? "ok" : e.hit > 0.5 ? "near" : "bad"}">${Math.round(e.hit * 100)}% hit</span><span class="mpko">${right}</span></button>`;
/* the prices in the item window: on Cozy Markets (a link, like the price chips), in an NPC's shop when it is known to sell the item, and what an NPC pays you */
function priceBlock(x){
  const p = itemPrice(x), ask = NPC_ASK[x.name], pays = NPC_PAYS[x.ico], mz = v => `${v.toLocaleString()} <i>mesos</i>`, box = (l, v, sub) => `<div><span>${l}</span><b>${v}</b><small>${sub}</small></div>`;
  return `<h3 class="ptitle">💰 Price</h3><div class="mstat iprice">${!p ? box("Cozy Markets", "—", /^4031/.test(x.ico) ? "can't be traded" : PRICES.d ? `no price on ${worldName()} yet` : PRICES.st === "none" ? "not available right now" : "loading…")
      : `<a href="https://cozy.markets/items/${p[3]}${cozyWorld() !== "windia" ? "?world=" + cozyWorld() : ""}" target="_blank" rel="noopener">${box("Cozy Markets ↗", "~" + mz(p[0]), `${worldName()}, ${p[4] === "s" ? "" : "asking price, "}${p[1].toLocaleString()} sold this week`)}</a>`}
    ${ask ? box("Buy from an NPC", mz(ask), NPC_CIT.includes(x.name) ? "in the shop for citizens of a town" : "in the shop") : ""}${box("Sell to an NPC", pays ? mz(pays) : "—", pays ? "what a shop pays you" : "a shop doesn't pay for it")}</div>`;
}
const winHead = (pic, name, tags, note) => `<div class="ihead2"><div class="ipic">${pic}</div><div class="iwho"><h2>${esc(name)}</h2><div class="itags">${tags}</div>${note ? `<div class="note">${note}</div>` : ""}</div></div>`;
function itemHtml(id){
  const x = dropItems().get(+id) || window.__win && [...dropItems().values()].find(x => +x.ico === +id); if (!x) return "";
  const {it, sc} = x, B = [], K = [], star = STAR_LIST.find(s => s[0] === x.name), fx = USE_FX[x.name], rate = icVal(x, "rate");
  if (it){
    const req = REQ_LBL.map((l, i) => ["Needs " + l, it.req[i]]).filter(q => q[1]), jobs = itemJobs(it);
    const wpn = SUB_TO_SLOT(it.sub) === "weapon", mag = x.st.matk > (x.st.watk || 0) ? "matk" : "watk", hi = it.lv > S.level;
    const st = STAT_LBL.filter(([k]) => x.st[k]).map(([k, l]) => [l, `${x.st[k] > 0 && !wpn ? "+" : ""}${x.st[k]}`, "", x.st[k] < 0 ? "bad" : "ok", k]);
    if (wpn) st.sort((a, b) => (b[4] === mag) - (a[4] === mag));
    if (it.spd) st.splice(1, 0, ["Attack speed", itemSpd(it.spd), `speed ${it.spd}`, it.spd <= 6 ? "ok" : it.spd <= 8 ? "near" : "bad"]);
    if (it.slots) st.push(["Upgrade slots", it.slots, "", "ok"]);
    B.push(...st.splice(0, 2));   // a weapon: its attack and speed; other items: their first two stats
    K.push(["Item level", hi ? `<span class="bad" title="${it.lv - S.level} above you">${it.lv}</span>` : it.lv || "Any"], ...st.map(q => q.slice(0, 2)), ...req, ["Job", jobs.join(", ") || "All", jobs.length > 1]);
  } else if (sc) B.push(["Effect", stText(sc.st), `on ${esc(sc.target)}`, "ok"], ["Success", sc.rate + "%", sc.destroy ? "can destroy the item" : "", sc.rate >= 60 ? "ok" : sc.rate >= 30 ? "near" : "bad"]);
  else if (rate) B.push(["Effect", stText(x.st), `on ${/^((Overall|Pet) )?\w+/.exec(x.name)[0]}`, "ok"], ["Success", rate + "%", /Chaos$/.test(x.name) ? "can destroy the item" : "", rate >= 60 ? "ok" : "bad"]);
  else if (star) B.push(["W.ATK", star[1], "", "ok"]);
  else if (fx) B.push(["Effect", ...fx.split(/, (?=\d+ min$)/).concat("").slice(0, 2), "ok"]);
  // the maps: every map one of these monsters spawns on, most of them first
  const mobs = dropMobs(x), M = new Map();
  for (const {e} of mobs) for (const [map, n] of MOB_MAPS[e.id.slice(1)] || []){ if (!MAP_NAMES[map]) continue; const q = M.get(map) || {n:0, who:[]}; q.n += n; q.who.push(`${n} ${e.name}`); M.set(map, q); }
  const maps = [...M].sort((a, b) => b[1].n - a[1].n), more = maps.length - 6;
  return winHead(itemPic(x), x.name, `<span class="dlkind" style="--qc:${DROP_COL[x.cat]}">${itemKind(x)}</span>`)
    + (B.length ? statBlock(B, K) : `<div class="note" style="margin:0 0 12px">${x.cat < 2 ? "Its stats are not known here yet." : "This item has no stats."}</div>`)
    + priceBlock(x)
    + (!x.by.length ? `<div class="note" style="margin:0 0 12px">No monster is known to drop this. It can come from a shop, crafting or a quest, or its drop hasn't been found yet.</div>` : `<h3 class="ptitle">👾 Dropped by <small>${mobs.length} monster${mobs.length === 1 ? "" : "s"}, fewest kills first</small></h3><div class="dlmobs">${mobs.map(({e, kills:k}) => mobRow(e, k ? `<span title="About one in ${fmt(k)} kills, from Maple Classic Tracker">1 in ${fmt(k)} kills</span>` : "")).join("")}</div>`)
    + (maps.length ? `<h3 class="ptitle">📍 Where they are <small>${maps.length} map${maps.length === 1 ? "" : "s"}</small></h3><div class="imaps ${MAPS_OPEN ? "all" : ""}">${maps.map(([map, q], i) => `<a class="imap${i > 5 ? " imx" : ""}" href="${mapHref(map)}"><span class="imnm">${mapMark(map)}${esc(MAP_NAMES[map][0])}${mapSoon(map) ? SOON_TAG : ""}<small>${esc(q.who.join(", "))}</small></span><span class="imapn">👾 <b>${q.n}</b></span></a>`).join("")}${more > 0 ? `<button type="button" class="imore" data-mapsmore="1">${MAPS_OPEN ? "Show fewer" : `+${more} more map${more > 1 ? "s" : ""}`}</button>` : ""}</div>` : "");
}

/* ---- the map window: the map in large with every monster on it ---- */
const MAP_DOTS = ["#f43f5e", "#38bdf8", "#facc15", "#4ade80", "#c084fc", "#fb923c", "#f1f5f9", "#2dd4bf"];
/* the maps next to this one, each on the side where its portal is: [side, map, portal x, y]; a map that only leads here goes on the side across from its own portal */
function mapNear(id){
  const side = (x, y) => x < 25 ? "l" : x > 75 ? "r" : y < 50 ? "t" : "b", out = (MAP_LINKS[id] || []).map(([to, x, y]) => [side(x, y), to, x, y]);
  for (const from in MAP_LINKS){ const p = MAP_LINKS[from].find(q => q[0] === id); if (p && !out.some(q => q[1] === from)) out.push([side(100 - p[1], 100 - p[2]), from]); }
  return out.sort((a, b) => (a[2] ?? 999) - (b[2] ?? 999));
}
function nearCard([, to, x], i, dir){
  const L = mapMobs(to).map(q => q.e.level), lo = Math.min(...L), hi = Math.max(...L);
  return `<a class="near" href="${mapHref(to)}"><span class="nearpic"><img src="maps/small/${to}.webp" loading="lazy" alt="" onerror="this.remove()">${x == null ? "" : `<b>${i + 1}</b>`}</span><span class="nearnm"><span>${dir} ${esc(mapName(to)[0])}</span>${mapSoon(to) ? SOON_TAG : ""}<small>${[L.length ? `Lv ${lo === hi ? lo : `${lo}–${hi}`}` : "", x == null ? "only leads here" : ""].filter(Boolean).join(" · ")}</small></span></a>`;
}
function mapHtml(id){
  const [map, street] = mapName(id), npcs = MAP_NPCS[id] || [], near = mapNear(id), mq = listState() === MLS && MLS.q.trim().toLowerCase(), d = MOB_SPAWNS[id], m = {map, street, id}, on = S.showSpawns !== false;
  const mobs = mapMobs(id);
  mobs.forEach((q, i) => { q.c = d && d.mobs[q.mob] ? MAP_DOTS[i % MAP_DOTS.length] : ""; });
  const dots = mobs.filter(q => q.c), xr = mapExpRate(m), mr = mapMesoRate(m), tot = mobs.reduce((t, q) => t + q.n, 0);
  return winHead(mapMark(id), map, `<span class="note">${esc(street)}</span>${mapSoon(id) ? SOON_TAG : ""}`)
    + `<div class="mapnet"${d ? ` style="--ar:${d.w / d.h}"` : ""}><div>${near.length ? `<h3 class="ptitle">🧭 Connected maps <small>${near.length}</small></h3>` : ""}${Object.entries({t:"↑", l:"←", r:"→", b:"↓"}).map(([k, dir]) => { const h = near.map((q, i) => q[0] === k ? nearCard(q, i, dir) : "").join(""); return h && `<div class="nears n${k}">${h}</div>`; }).join("")}<div class="smapwrap"><div class="smap${on ? "" : " off"}"${d ? ` style="--ar:${d.w / d.h}"` : ""}><img src="maps/${id}.webp" alt="Map of ${esc(map)}" referrerpolicy="no-referrer" onerror="if(this.parentNode.classList.contains('mini'))this.closest('.smapwrap').remove();else{this.parentNode.classList.add('mini');this.src='https://meowdb.com/msclassic/maps/minimaps/${id}.png'}">${dots.map(q => d.mobs[q.mob].map(([x, y]) => `<i style="left:${x}%;top:${y}%;--sc:${q.c}"></i>`).join("")).join("")}${npcs.map(([n, name, x, y, w]) => `<img class="npc${mq && name.toLowerCase().includes(mq) || String(n) === NPC_LIT ? " hit" : ""}" src="maps/npc/${n}.webp" style="left:${x}%;top:${y}%;width:${w}%" alt="" title="${esc(name)}">`).join("")}${near.map(([, to, x, y], i) => x == null ? "" : `<a class="prt" href="${mapHref(to)}" title="To ${esc(mapName(to)[0])}" style="left:${Math.min(98, Math.max(2, x))}%;top:${Math.min(98, Math.max(4, y))}%">${i + 1}</a>`).join("")}</div>${dots.length ? `<button type="button" class="spawntog${on ? " on" : ""}" data-spawntog><span class="sw"></span>Show spawns</button>` : ""}</div></div></div>`
    + (mobs.length ? `<h3 class="ptitle">👾 Monsters here <small>${tot} spawn${tot === 1 ? "" : "s"}</small></h3><div class="dlmobs">${mobs.map(q => mobRow(q.e, `👾 ${q.n}`, q.c)).join("")}</div>${dots.some(q => d.mobs[q.mob].length < q.n) ? `<div class="note" style="margin:-6px 0 14px">Some spawn spots on this map are not known yet.</div>` : ""}` : "")
    + (npcs.length ? `<h3 class="ptitle">🧑 NPCs here</h3><div class="npcs">${npcs.map(([n, name]) => `<span${String(n) === NPC_LIT ? ' class="lit"' : ""}><img src="maps/npc/${n}.webp" alt="">${esc(name)}</span>`).join("")}</div>` : "")
    + (xr || mr ? `<div class="maprates">${xr ? `<div>${expRateTip(m, xr)}</div>` : ""}${mr ? `<div>${mesoRateTip(m, mr)}</div>` : ""}</div>` : "");
}

/* ---- the windows: monster, item and map open next to each other, each new one to the left of the one it was opened from.
   WINS is the trail that led here; as many of its last steps as fit on the screen are shown (phones: one). Back goes one step back. ---- */
let WINS = [];
const WIN_EL = {mob:"mobDrawer", item:"itemDrawer", map:"mapDrawer"}, WIN_W = {mob:[780, 920], item:[400, 440], map:[400, 1104]}, WIN_GAP = 12;
/* which windows fit in `free` px, right to left: [index in L, width]; two of the same kind can't be open side by side */
function winFit(L, free, phone){
  const vis = []; let left = free;
  for (let i = L.length - 1; i >= 0; i--){
    const w = WIN_W[L[i].k][0] + (vis.length ? WIN_GAP : 0);
    if (vis.length && (phone || w > left || vis.some(([j]) => L[j].k === L[i].k))) break;
    vis.unshift([i, WIN_W[L[i].k][0]]); left -= w;
  }
  for (const k of ["map", "item", "mob"]) for (const v of vis) if (L[v[0]].k === k){ const add = Math.max(Math.min(0, left), Math.min(left, WIN_W[k][1] - v[1])); v[1] += add; left -= add; }
  return vis;
}
/* from = something inside the window it was opened from; nothing = opened from the page */
function winOpen(k, id, from){
  const box = from && from.closest("#mobWins .rcol"), i = box ? WINS.map(w => WIN_EL[w.k]).lastIndexOf(box.id) : -1;
  const nx = WINS[i + 1]; NPC_LIT = "";
  if (i >= 0 && nx && nx.k === k && nx.id === String(id) && $(WIN_EL[k]).classList.contains("linked")){ winShow(WINS.slice(0, i + 1)); return; }   // the one that is open already: closes it, like a tile and its top 5
  const keep = i >= 0 && k === "map" && WINS[i].k === k ? i : i + 1;   // from map to map: the next one takes its place, like walking through the portal
  winShow([...WINS.slice(0, keep), {k, id:String(id)}], true); $(WIN_EL[k]).scrollTop = 0;
}
/* later = opened with a click: first the window, then what is in it */
function winShow(L, later){
  const m = L[L.length - 1]; if (m && m.k === "map" && !WINS.some(w => w.k === "map" && w.id === m.id)){ mapsAdd(m.id); MAPS_NEW = true; }
  else if (MAPS_NEW && !L.some(w => w.k === "map")){ MAPS_NEW = false; if (S.listTab === "maps") renderList(); }   // only once the map is closed: the rows must not move under your mouse
  if (window.__win && (L.length || WINS.length)) __win(L.length ? "open" : "shut"); WINS = L; shareSync(); MDRAWER = L.length > 0; document.body.classList.toggle("mdrawer", MDRAWER);
  if (!MDRAWER){ $("winBack").hidden = true; $("winLines").innerHTML = ""; document.body.classList.remove("mback", "mapfront"); Object.values(WIN_EL).forEach(x => $(x).classList.remove("on", "under", "linked")); return; }
  const mob = L.filter(w => w.k === "mob").pop();
  const k = m.k, fill = () => { if (WINS !== L) return; if (mob && (mob.id !== S.selectedId || k === "mob")){ S.selectedId = mob.id; mobPicked(); } else winDraw(); winPlace(); };
  if (!later || $(WIN_EL[k]).classList.contains("on")) return fill();
  $(WIN_EL[k]).classList.add("busy"); winPlace(); afterPaint(fill);   // clicked: the window opens at once with a turning circle, what is in it comes right after
}
/* fn once the browser has shown what is on the page now */
const afterPaint = fn => requestAnimationFrame(() => setTimeout(fn));
/* another monster was picked: only its window changes, not the tiles and lists (the suggested set and the Gear page do calculate with it) */
function mobPicked(){
  if (S.gearView !== "current" || $("pageGear").classList.contains("on")) return renderAll();
  listSel(); renderInspector(); winDraw(); save(); afterPaint(() => { if (MDRAWER) renderKillGoals(); });
}
/* now = also without the map data (it could not be loaded) */
function winDraw(now){
  $("mobDrawer").classList.remove("busy");
  for (const [k, html] of [["item", itemHtml], ["map", mapHtml]]){
    const w = WINS.filter(q => q.k === k).pop(), box = $(WIN_EL[k]); if (!w) continue;
    if (k === "item"){ loadDrops(); if (DROPS.st === "loading"){ box.classList.add("busy"); continue; } }   // loadDrops draws it
    if (k === "map" && !mapData.ok && now !== true){ box.classList.add("busy"); mapData().then(() => { winDraw(true); winPlace(); }); continue; }
    box.classList.remove("busy"); const el = box.firstElementChild, h = html(w.id); if (!h && window.__win && WINS.length === 1){ __win("none"); return; } if (el._h !== h){ el.innerHTML = h; el._h = h; }
  }
}
function winPlace(){
  if (!MDRAWER) return;
  const phone = innerWidth <= 900, zoom = +getComputedStyle(document.documentElement).zoom || 1, vis = winFit(WINS, (innerWidth - 16) / zoom - 32, phone), n = WINS.length, front = phone && WINS[n - 1].k === "map", back = $("winBack");
  Object.values(WIN_EL).forEach(id => { const el = $(id); el.classList.remove("on", "under", "linked"); el.inert = false; el.style.right = el.style.width = ""; });
  let right = 16;
  for (const [i, w] of vis){ const el = $(WIN_EL[WINS[i].k]); el.classList.add("on"); el.classList.toggle("linked", i > vis[0][0]); if (!phone){ el.style.right = right + "px"; el.style.width = w + "px"; } right += w + WIN_GAP; }
  if (front && n > 1 && WINS[n - 2].k !== "map"){ const u = $(WIN_EL[WINS[n - 2].k]); u.classList.add("on", "under"); u.inert = true; }   // phones: the map lies on top of the blurred window
  document.body.classList.toggle("mapfront", front); document.body.classList.toggle("mback", n > 1); document.body.classList.toggle("msolo", vis.length === 1);
  back.hidden = n < 2 || vis.length > 1;   // next to each other the line shows where a window came from
  winLink();
}
addEventListener("resize", winPlace);
/* windows next to each other: one line runs around the new window and the row it was opened from, so the two are one shape (like a tile and its top 5 list).
   A row further to the right (a drop in the middle of its line) gets its own ring and a line under its neighbours */
function winLink(){
  const sv = $("winLines"), c = sv.getBoundingClientRect(), n = v => +v.toFixed(2); let out = "";
  document.querySelectorAll("#mobWins .winsrc").forEach(e => e.classList.remove("winsrc"));
  WINS.forEach((w, i) => {
    const el = $(WIN_EL[w.k]); if (!i || !el.classList.contains("linked") || WINS.slice(i + 1).some(q => q.k === w.k)) return;
    const from = $(WIN_EL[WINS[i - 1].k]), src = [...from.querySelectorAll(w.k === "mob" ? "[data-jump]" : "a[href]")].find(e => w.k === "mob" ? e.dataset.jump === w.id : w.k === "item" ? e.dataset.item === w.id : e.href.endsWith("#maps/map-" + w.id));
    const b = el.getBoundingClientRect(), z = b.width / el.offsetWidth || 1, X = v => (v - c.left) / z, Y = v => (v - c.top) / z;
    const L = X(b.left) + 1, R = X(b.right) - 1, T = Y(b.top) + 1, B = Y(b.bottom) - 1, r = 15, box = (l, t, rt, bt, q) => `M${n(l + q)} ${n(t)}H${n(rt - q)}a${q} ${q} 0 0 1 ${q} ${q}V${n(bt - q)}a${q} ${q} 0 0 1 ${-q} ${q}H${n(l + q)}a${q} ${q} 0 0 1 ${-q} ${-q}V${n(t + q)}a${q} ${q} 0 0 1 ${q} ${-q}Z`;
    let d = box(L, T, R, B, r), fill = "";
    const s = src && src.getBoundingClientRect(), t = s && Y(s.top) + 1, bt = s && Y(s.bottom) - 1, sr = s && X(s.right) - 1, sl = s && X(s.left) + 1;
    if (s && s.width && t > T + r + 8 && bt < B - r - 8){   // in view: not scrolled away
      src.classList.add("winsrc");
      if (sl - R < 60){
        d = `M${n(L + r)} ${n(T)}H${n(R - r)}a${r} ${r} 0 0 1 ${r} ${r}V${n(t - 8)}a8 8 0 0 0 8 8H${n(sr - 9)}a9 9 0 0 1 9 9V${n(bt - 9)}a9 9 0 0 1 -9 9H${n(R + 8)}a8 8 0 0 0 -8 8V${n(B - r)}a${r} ${r} 0 0 1 ${-r} ${r}H${n(L + r)}a${r} ${r} 0 0 1 ${-r} ${-r}V${n(T + r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
        fill = `<path class="wlf" d="M${n(R - 1)} ${n(t - 8)}H${n(R)}a8 8 0 0 0 8 8H${n(sl + 1)}V${n(bt)}H${n(R + 8)}a8 8 0 0 0 -8 8H${n(R - 1)}Z"/>`;
      } else d += box(sl, t, sr, bt, 7) + `M${n(R)} ${n(bt + 4)}H${n(sl + 8)}a4 4 0 0 0 4 -4`;
    }
    out += `${fill}<path class="wll" d="${d}"/>`;
  });
  sv.innerHTML = out;
}
{ let raf = 0; const again = () => { if (!raf && WINS.length > 1) raf = requestAnimationFrame(() => { raf = 0; if (WINS.length > 1) winLink(); }); };
  document.addEventListener("scroll", ev => { if (ev.target.closest && ev.target.closest("#mobWins")) again(); }, true);
  const ro = new ResizeObserver(again); document.querySelectorAll("#mobWins .panel").forEach(p => ro.observe(p)); }   // pictures that load or "+N more" move the rows
const winBack = () => winShow(WINS.slice(0, -1));

/* the mouse on Items or Maps: their data starts loading, so it is often there by the click */
document.addEventListener("pointerover", ev => { const b = ev.target.closest && ev.target.closest("[data-listtab]"); if (b) b.dataset.listtab === "drops" ? loadDrops() : b.dataset.listtab === "maps" && mapData(); });
document.addEventListener("click", ev => {   // capture: before the row or tile a link lies in
  const q = s => ev.target.closest && ev.target.closest(s); let b;
  if (q("#winBack") || (q("#mobShade") && document.body.classList.contains("mapfront") && WINS.length > 1)){ ev.stopPropagation(); winBack(); return; }
  if (b = q("[data-listtab]")){ if (S.listTab !== b.dataset.listtab){ S.listTab = b.dataset.listtab; save(); listSoon(); } return; }
  if (b = q("[data-dcat]")){ const L = listState(); L.cat = L.cat === +b.dataset.dcat ? -1 : +b.dataset.dcat; renderList(); return; }
  if ($("dlPop") && !q("#dlPop,#dlPlus")) icClose();
  if (COL_DRAG || q(".thdrag")){ ev.stopPropagation(); return; }
  if (q("#dlPlus")){ if ($("dlPop")) icClose(); else icMenu(); return; }
  if (b = q("[data-dcol]")){ icPick(b.dataset.dcol); return; }
  if (q("[data-dcolreset]")){ S.dlCols = undefined; S.dlW = {...S.dlW, s:undefined, w:undefined}; DLS.f = Object.fromEntries(Object.entries(DLS.f).filter(([k]) => !k.startsWith("h_"))); if (IC_X.some(c => c[0] === DLS.sort)) Object.assign(DLS, {sort:"lv", dir:1}); save(); icClose(); renderList(); return; }
  if (b = q("[data-dhas]")){ const k = "h_" + b.dataset.dhas; DLS.f = {...DLS.f, [k]:!DLS.f[k]}; renderList(); return; }
  if (q("[data-dprice]")){ ev.stopPropagation(); $("fPanel").classList.add("open"); const i = $("fPrice"); i.focus(); return; }
  if (b = q("[data-dsort]")){ const L = listState(), k = b.dataset.dsort; L.dir = L.sort === k ? -L.dir : ["name", "lv", "spd", "job"].includes(k) ? 1 : -1; L.sort = k; renderList(); return; }
  if (b = q("#tbody tr[data-item]")){ winOpen("item", b.dataset.item); return; }
  if (q(".rch")){ S.rcShut = !S.rcShut; save(); renderList(); document.querySelector(".rch").focus({preventScroll:true}); return; }
  if (b = q("#tbody tr[data-map]")){ winOpen("map", b.dataset.map); return; }
  if ((b = q("#glanceBox [data-map]")) && !q("[data-jump]")){ ev.stopPropagation(); winOpen("map", b.dataset.map); return; }   // the map tiles and their top 5
  // map links, and links to an item (data-item), open our own window (ctrl or middle click: in a new tab)
  if (window.__win && (b = q("a[href]:not([target],[href^='#'],[data-item])"))) b.target = "_top";
  b = q(":is(#pageCalc,#pageGear) a[data-item],#pageCalc a[href^='#maps/map-']");
  if (!b || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
  const id = b.dataset.item || b.href.split("-").pop(), k = b.dataset.item ? "item" : "map";
  if (k === "map" ? !mapName(id) : !dropItems().has(+id)) return;
  ev.preventDefault(); ev.stopPropagation(); winOpen(k, id, b);
}, true);
document.addEventListener("keydown", ev => { const r = ev.key === "Enter" && ev.target.closest("#tbody tr:is([data-item],[data-map])"); if (r) r.click(); });
