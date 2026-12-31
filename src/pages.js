// node pages.js <out> : pages Google can read, next to the app: a list and one page each in <out>/monster/, <out>/item/ and <out>/map/ (maps/ holds the pictures), training/, 404.html, pages.css and sitemap.xml.
// Run by build.py. Same data as the app. Check: test/pages_test.js
// shortcut: the drops are those of the last build, run it in drops.yml when that gets too old
const fs = require("fs"), path = require("path"), H = require("./hollow.js"), rd = f => fs.readFileSync(path.join(__dirname, f), "utf8");
const SITE = "https://damagecheck.it/", OUT = process.argv[2];
const from = f => [path.join(__dirname, "..", f), "/home/claude/damagecheck-test/" + f].find(p => fs.existsSync(p));   // build.py runs in a copy of src/
const cut = (f, a, b) => { const t = rd(f), i = t.indexOf(a), j = t.indexOf(b, i); if (i < 0 || j < 0) throw new Error(`${f}: ${a}`); return t.slice(i, j) + "\n"; };
const js = s => JSON.stringify(s), reqs = JSON.parse(rd("reqs.json")), items = JSON.parse(rd("items.json")).map(i => [...i, reqs[i[0]] || ""])
  .concat(rd("extra_items.txt").trim().split(";").map(r => { const f = r.split("|"); return [f[0], ...f.slice(1, 6).map(Number), f[6], f[7]]; }));
const el = {addEventListener(){}}, A = new Function("window", "document", "localStorage", [rd("raw.js"), rd("logic.js"), rd("mapspawns.js"), rd("spawns.js"),
  cut("gear.js", "const ITEMS_RAW", "const defaultWeapon").replace("/*__ITEMS__*/[]", js(items)).replace("/*__SCROLLS__*/[]", rd("scrolls.json")), cut("sets.js", "const SC_T", "\n"), cut("sets.js", "const SC_S", "\n"), cut("stars.js", "const STAR_LIST", "];") + "];",
  cut("droplist.js", "const USE_FX", "const DROP_COL"), cut("droplist.js", "const STAT_LBL", "/* the drops turned"), cut("droplist.js", "function dropIndex", "const DIX"), cut("droplist.js", "const MAP_AREAS", "\n"), cut("droplist.js", "function mapNear", "function nearCard"),
  "return {RAW, parseEl, intAccFor, MOB_MAPS, MAP_NAMES, DROP_CATS, dropCat, dropSort, dropMerge, MOB_SPAWNS, MAP_NPCS, NPC_MAPS, ITEMS, SUBTYPES, SUB_TO_SLOT, REQ_KEYS, REQ_LBL, SCROLLS, JOB_BIT, SC_T, SC_S, STAR_LIST, USE_FX, STAT_LBL, stText, dropIndex, MAP_AREAS, mapNear, MAP_LINKS}"].join("\n"))({...el, requestIdleCallback(){}}, el, {getItem: () => null});
const {RAW, parseEl, intAccFor, MOB_MAPS, MAP_NAMES, DROP_CATS, dropCat, dropSort} = A;
const read = f => JSON.parse(fs.readFileSync(from(f), "utf8")).m, DROPS = A.dropMerge(read("drops.json"), read("mctdrops.json")), PICS = path.dirname(from("mobs/pic/2.png")), MAPDIR = path.dirname(from("maps/000000040.webp"));

const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;"}[c])), fmt = n => n.toLocaleString("en-US");
const slug = n => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), and = L => L.length < 2 ? L.join("") : L.slice(0, -1).join(", ") + " and " + L[L.length - 1];
/* the copies the app hides too (job test, tutorial) get no page */
const MOBS = RAW.filter(r => !/\(alt\d*\)|job test|^tutorial /i.test(r[1])).map(([id, name, level, avoid, region, flags, code, hp, pdef, mdef, exp]) => {
  const e = parseEl(code), of = v => Object.keys(e).filter(k => e[k] === v), n = id.slice(1);
  return {n, name, slug:slug(name), level, avoid, region, boss:flags & 1, undead:flags & 2, hp, pdef, mdef, exp, weak:of(1), strong:of(-1), immune:of(-2), pic:fs.existsSync(`${PICS}/${n}.png`),
    maps:(MOB_MAPS[n] || []).filter(q => MAP_NAMES[q[0]]), drops:DROPS[n] || [], acc:(lv, rate) => intAccFor(lv, level, avoid, rate, "mscw")};
}).sort((a, b) => a.level - b.level || a.hp - b.hp);

const CSS = `:root{--bg:#0c0f15;--panel:#131824;--line:#252d3e;--text:#e8ebf2;--muted:#9aa3b5;--accent:#f59e0b;--on:#1a1204;--link:#fbbf24;--body:Nunito,system-ui,sans-serif;--head:Fredoka,system-ui,sans-serif;--brand:"Press Start 2P",monospace;color-scheme:dark light}
@media (prefers-color-scheme:light){:root{--bg:#f2f3f6;--panel:#fff;--line:#d2d7e1;--text:#151a24;--muted:#596275;--link:#92500a}}
@font-face{font-family:Nunito;font-weight:600 800;font-display:swap;src:url(fonts/nunito.woff2) format("woff2")}
@font-face{font-family:Fredoka;font-weight:600 700;font-display:swap;src:url(fonts/fredoka.woff2) format("woff2")}
@font-face{font-family:"Press Start 2P";font-display:swap;src:url(fonts/press-start-2p.woff2) format("woff2")}
*{box-sizing:border-box}html,body{overflow-x:clip}body{margin:0;background:var(--bg);color:var(--text);font:600 16px/1.55 var(--body)}
a{color:var(--link);text-underline-offset:3px}a:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}
.top,main,.foot{max-width:920px;margin:0 auto;padding:0 20px}.top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;padding-block:18px}.top a{color:var(--text);text-decoration:none}.top a:hover{color:var(--link)}
.brand{font:400 13px/1.4 var(--brand);margin-right:auto}.brand i{font-style:normal;color:var(--link)}
main{padding-block:20px 32px}h1,h2{font-family:var(--head);font-weight:600;line-height:1.2;overflow-wrap:break-word;min-width:0}h1{font-size:clamp(30px,6vw,42px);margin:0 0 10px}h2{font-size:22px;margin:40px 0 12px}p{margin:0 0 14px;max-width:65ch}
.who{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:center}.who img{image-rendering:pixelated;max-width:min(34vw,240px);max-height:200px;width:auto;height:auto}
.go{display:inline-block;margin-top:6px;padding:11px 18px;border-radius:10px;background:var(--accent);color:var(--on);font-weight:800;text-decoration:none}.go:hover{background:var(--link);color:var(--bg)}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:1px;margin:28px 0 0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--panel)}dl div{box-shadow:0 0 0 1px var(--line);padding:12px 14px}dt{font-size:14px;color:var(--muted)}dd{margin:0;font-size:20px;font-weight:800;font-variant-numeric:tabular-nums}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:9px 12px;border-bottom:1px solid var(--line)}th{font-size:14px;color:var(--muted);font-weight:700}td small{color:var(--muted);font-size:14px;white-space:nowrap}.tl{text-align:left}th:first-child,td:first-child{text-align:left;padding-left:0}
ul{margin:0;padding:0;list-style:none;columns:2 280px;column-gap:32px}li{padding:5px 0;break-inside:avoid}li small,.muted{color:var(--muted);font-size:14px}h3{font-size:16px;margin:18px 0 4px}
.map{display:block;max-width:100%;max-height:520px;width:auto;height:auto;margin-top:24px;border:1px solid var(--line);border-radius:12px}.near{display:flex;flex-wrap:wrap;gap:8px 24px;margin-top:40px}.foot{padding-block:20px 40px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
@media (max-width:520px){.wide{display:none}th,td{padding-inline:3px;font-size:14px}.top{column-gap:14px;font-size:14px}th.tl,td.tl{padding-left:12px}.brand{width:100%}}`;
/* where a page stands, for the line above the title in Google's results */
const LISTS = {monster:"Monsters", item:"Items", map:"Maps"}, crumbs = (url, body) => { const [k, one] = url.split("/"), L = [["Damage Check", SITE], ...(LISTS[k] ? [[LISTS[k], `${SITE}${k}/`]] : []), ...(one || !LISTS[k] ? [[/<h1>(.*?)<\/h1>/.exec(body)[1], SITE + url]] : [])];
  return `\n<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[${L.map(([n, u], i) => `{"@type":"ListItem","position":${i + 1},"name":${JSON.stringify(n.replace(/&#?\w+;/g, c => ({"&amp;":"&", "&quot;":'"', "&lt;":"", "&gt;":""}[c])))},"item":"${u}"}`).join(",")}]}</script>`; };
const page = (rel, url, title, desc, img, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="damagecheck.it">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}${img}">
<meta name="twitter:card" content="summary${img === "og.png" ? "_large_image" : ""}">
<link rel="stylesheet" href="${rel}pages.css">${crumbs(url, body)}
</head>
<body>
<header class="top"><a class="brand" href="${rel}">damagecheck<i>.it</i></a><a href="${rel}">Calculator</a><a href="${rel}training/">Training</a><a href="${rel}monster/">Monsters</a><a href="${rel}item/">Items</a><a href="${rel}map/">Maps</a></header>
<main>
${body}
</main>
<footer class="foot">More free tools: <a href="${rel}quester/">quest planner</a> and <a href="${rel}party-finder/">party finder</a>. Free fan-made tool, not affiliated with Nexon. MapleStory and its images belong to Nexon.</footer>
</body>
</html>
`;

const accText = m => m.avoid ? `${m.acc(m.level, 1)} accuracy at level ${m.level}` : "no accuracy at all";
function mobPage(m, i){
  const kind = [m.undead && "undead", m.boss ? "boss" : "monster"].filter(Boolean).join(" "), lvs = [15, 10, 5, 0].map(d => m.level - d).filter(l => l > 0);
  const title = `${m.name}: accuracy, HP, drops and maps | MapleStory Classic World`, sp = (l, w) => l.length ? ` ${w} ${and(l)}.` : "";
  const desc = `${m.name} (level ${m.level}) in MapleStory Classic World: ${fmt(m.hp)} HP, ${fmt(m.exp)} EXP. You need ${accText(m)} to hit it every time.${sp(m.weak, "Weak to")} See its maps and drops.`;
  const cats = DROP_CATS.map((n, c) => [n, dropSort(m.drops).filter(r => dropCat(r) === c)]).filter(q => q[1].length), near = [MOBS[i - 1], MOBS[i + 1]].filter(Boolean);
  const el = sp(m.weak, "It takes extra damage from") + sp(m.strong, "It resists") + sp(m.immune, "It is immune to") + (m.undead ? " Heal damages it." : "");
  return page("../../", `monster/${m.slug}/`, title, desc, m.pic ? `mobs/pic/${m.n}.png` : "og.png", `<div class="who"><div><h1>${esc(m.name)}</h1>
<p>${esc(m.name)} is a level ${m.level} ${kind} in MapleStory Classic World, found ${/Island/.test(m.region) ? "on" : "in"} ${esc(m.region)}. You need ${accText(m)} to hit it every time.${el || " It has no elemental weakness."}</p>
<a class="go" href="../../">Check your own hit chance and damage</a></div>${m.pic ? `<img src="../../mobs/pic/${m.n}.png" alt="${esc(m.name)} in MapleStory Classic World">` : ""}</div>
<dl>${[["Level", m.level], ["HP", m.hp], ["EXP", m.exp], ["Avoid", m.avoid], ["Physical defense", m.pdef], ["Magic defense", m.mdef]].map(([k, v]) => `<div><dt>${k}</dt><dd>${fmt(v)}</dd></div>`).join("")}</dl>
<h2>Accuracy needed for ${esc(m.name)}</h2>
${m.avoid ? `<div class="scroll"><table><thead><tr><th scope="col">Your level</th><th scope="col">Hits half the time</th><th scope="col">Always hits</th></tr></thead><tbody>
${lvs.map(l => `<tr><td>${l}${l === m.level ? " or higher" : ""}</td><td>${m.acc(l, .5)}</td><td>${m.acc(l, 1)}</td></tr>`).join("\n")}
</tbody></table></div>` : `<p>${esc(m.name)} has 0 avoid, so every attack hits, whatever your accuracy is.</p>`}
${m.maps.length ? `<h2>Where to find ${esc(m.name)}</h2>
<ul>${m.maps.map(([id, n]) => `<li>${mapLink(id)} <small>${esc(MAP_NAMES[id][1])}, ${spawns(n)}</small></li>`).join("")}</ul>` : ""}
${cats.length ? `<h2>${esc(m.name)} drops</h2>
<p class="muted">Drops confirmed by players.</p>
${cats.map(([n, L]) => `<h3>${n}</h3><ul>${L.map(r => `<li><a href="../../item/${slug(r[2])}/">${esc(r[2])}</a></li>`).join("")}</ul>`).join("\n")}` : ""}
<nav class="near" aria-label="Other monsters">${near.map(q => `<a href="../${q.slug}/">${esc(q.name)} (level ${q.level})</a>`).join("")}<a href="../">All monsters</a></nav>`);
}
const listPage = () => page("../", "monster/", "All monsters: level, HP, EXP and accuracy needed | MapleStory Classic World", `All ${MOBS.length} monsters in MapleStory Classic World by level, with HP, EXP, avoid and the accuracy you need to hit them every time.`, "og.png", `<h1>MapleStory Classic World monsters</h1>
<p>All ${MOBS.length} monsters by level. The last column is the accuracy you need to hit every time at the monster's own level. Pick one for its maps, drops and weaknesses.</p>
<a class="go" href="../">Check your own hit chance and damage</a>
<h2>Monsters by level</h2>
<div class="scroll"><table><thead><tr><th scope="col">Monster</th><th scope="col">Level</th><th scope="col">HP</th><th scope="col">EXP</th><th scope="col" class="wide">Avoid</th><th scope="col">Accuracy</th></tr></thead><tbody>
${MOBS.map(m => `<tr><td><a href="${m.slug}/">${esc(m.name)}</a></td><td>${m.level}</td><td>${fmt(m.hp)}</td><td>${fmt(m.exp)}</td><td class="wide">${m.avoid}</td><td>${m.acc(m.level, 1)}</td></tr>`).join("\n")}
</tbody></table></div>`);

/* ---- items: everything a monster drops; two ids with one name share a page ---- */
const key = n => n.toLowerCase().replace(/’/g, "'"), spawns = n => `${n} spawn${n === 1 ? "" : "s"}`, BYN = new Map(MOBS.map(m => [m.n, m]));
const EQ = new Map(A.ITEMS.map(i => [key(i.name), i])), SCR = new Map(A.SCROLLS.map(q => [key(`${A.SC_T[q.target] || q.target} ${A.SC_S[q.stat] || q.stat} Scroll: ${q.grade}`), q])), ITEMS = [];
for (const x of A.dropIndex(DROPS).values()){
  const mobs = x.by.map(q => BYN.get(q[0])).filter(Boolean), old = ITEMS.find(q => q.slug === slug(x.name)); if (!mobs.length) continue;
  if (old) old.mobs = [...new Set([...old.mobs, ...mobs])]; else ITEMS.push({name:x.name, slug:slug(x.name), cat:x.cat, ico:x.ico, mobs, it:EQ.get(key(x.name)), sc:SCR.get(key(x.name))});
}
ITEMS.sort((a, b) => a.cat - b.cat || (a.it ? a.it.lv : 0) - (b.it ? b.it.lv : 0) || a.name.localeCompare(b.name));
function itemFacts(x){
  const {it, sc} = x, star = A.STAR_LIST.find(q => q[0] === x.name), pet = /^Pet Equip (\w+) Scroll: (\w+)/.exec(x.name), K = [];
  if (it){
    const jobs = Object.entries(A.JOB_BIT).filter(([, b]) => b && it.job & b).map(([k]) => k[0].toUpperCase() + k.slice(1)), req = A.REQ_KEYS.map((k, i) => it.req[i] ? `${it.req[i]} ${A.REQ_LBL[i]}` : "").filter(Boolean);
    K.push(["Type", A.SUBTYPES[it.sub]], ["Level needed", it.lv || "Any"], ["Job", jobs.join(", ") || "All"]); if (req.length) K.push(["Stats needed", req.join(", ")]);
    A.STAT_LBL.forEach(([k, l]) => { if (it.st[k]) K.push([l, `${it.st[k] > 0 && A.SUB_TO_SLOT(it.sub) !== "weapon" ? "+" : ""}${it.st[k]}`]); });
    if (it.spd) K.push(["Attack speed", it.spd <= 3 ? "Faster" : it.spd <= 5 ? "Fast" : it.spd === 6 ? "Normal" : it.spd <= 8 ? "Slow" : "Slower"]); if (it.slots) K.push(["Upgrade slots", it.slots]);
  } else if (sc) K.push(["Effect", A.stText(sc.st)], ["Used on", sc.target], ["Success", sc.rate + "%"], ...(sc.destroy ? [["On failure", "Can destroy the item"]] : []));
  else if (pet) K.push(["Effect", `+${{Lesser:1, Intermediate:2, Greater:3}[pet[2]]} ${pet[1]}`], ["Success", {Lesser:100, Intermediate:60, Greater:10}[pet[2]] + "%"]);
  else if (star) K.push(["Attack", `${star[1]} W.ATK`]); else if (A.USE_FX[x.name]) K.push(["Effect", A.USE_FX[x.name]]);
  return K;
}
const some = (L, n = 3) => L.length > n ? `${L.slice(0, n).join(", ")} and ${L.length - n} more` : and(L);
const facts = K => K.length ? `<dl>${K.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : "";
const mobTable = (L, col) => `<div class="scroll"><table><thead><tr><th scope="col">Monster</th><th scope="col">Level</th><th scope="col">HP</th><th scope="col">${col ? "Spawns" : "EXP"}</th></tr></thead><tbody>
${L.map(([m, n]) => `<tr><td><a href="../../monster/${m.slug}/">${esc(m.name)}</a></td><td>${m.level}</td><td>${fmt(m.hp)}</td><td>${fmt(col ? n : m.exp)}</td></tr>`).join("\n")}
</tbody></table></div>`;
function itemPage(x){
  const K = itemFacts(x), kind = x.it ? A.SUBTYPES[x.it.sub].toLowerCase() + (x.it.lv ? `, level ${x.it.lv}` : "") : ["weapon", "armor", "scroll", "use item", "ore", "etc item", "setup item"][x.cat], M = new Map();
  for (const m of x.mobs) for (const [id, n] of m.maps){ const q = M.get(id) || [0, []]; q[0] += n; q[1].push(m.name); M.set(id, q); }
  const maps = [...M].sort((a, b) => b[1][0] - a[1][0]).slice(0, 12), names = x.mobs.map(m => m.name);
  return page("../../", `item/${x.slug}/`, `${x.name}: ${x.it || x.sc ? "stats and " : ""}which monsters drop it | MapleStory Classic World`, `${x.name} (${kind}) drops from ${some(names)} in MapleStory Classic World.${K.length ? ` ${K.filter(q => !/^(Type|Level needed)$/.test(q[0])).slice(0, 4).map(q => q.join(": ")).join(", ")}.` : ""}`, "og.png", `<div class="who"><div><h1>${esc(x.name)}</h1>
<p>${esc(x.name)} (${kind}) drops from ${esc(some(names))} in MapleStory Classic World.</p>
<a class="go" href="../../">Check your own hit chance and damage</a></div>${x.ico ? `<img src="../../icons/${esc(x.ico)}.png" width="96" referrerpolicy="no-referrer" alt="${esc(x.name)}" onerror="this.remove()">` : ""}</div>
${facts(K)}
<h2>Monsters that drop ${esc(x.name)}</h2>
${mobTable(x.mobs.map(m => [m]))}
${maps.length ? `<h2>Best maps to farm ${esc(x.name)}</h2>
<ul>${maps.map(([id, [n, who]]) => `<li>${mapLink(id)} <small>${spawns(n)} of ${esc(some(who, 2))}</small></li>`).join("")}</ul>` : ""}
<nav class="near" aria-label="More"><a href="../">All items</a></nav>`);
}

/* ---- maps: every map with monsters or NPCs. The same name twice: with its street, then with a number ---- */
const MAPS = [], MAPID = new Map();
for (const [id, [map, street]] of Object.entries({...A.NPC_MAPS, ...MAP_NAMES}).sort()){
  const mobs = MOBS.map(m => [m, (m.maps.find(q => q[0] === id) || [0, 0])[1]]).filter(q => q[1]).sort((a, b) => b[1] - a[1]), npcs = [...new Set((A.MAP_NPCS[id] || []).map(q => q[1]))]; if (!mobs.length && !npcs.length) continue;
  const x = {id, map, street, mobs, npcs, area:(A.MAP_AREAS.find(a => id.startsWith(a[2])) || ["Other places"])[0], d:A.MOB_SPAWNS[id], pic:fs.existsSync(`${MAPDIR}/${id}.webp`)}; MAPS.push(x); MAPID.set(id, x);
}
for (const x of MAPS){ const same = MAPS.filter(q => slug(q.map) === slug(x.map)), st = same.filter(q => q.street === x.street); x.title = x.map + (same.length > 1 ? ` (${x.street}${st.length > 1 ? ` ${st.indexOf(x) + 1}` : ""})` : ""); x.slug = slug(x.title); }
function mapLink(id, up = "../../map/"){ const x = MAPID.get(id), n = (MAP_NAMES[id] || A.NPC_MAPS[id])[0]; return x ? `<a href="${up}${x.slug}/">${esc(n)}</a>` : esc(n); }
function mapPage(x){
  const lv = x.mobs.map(q => q[0].level), n = x.mobs.reduce((t, q) => t + q[1], 0), rng = lv.length && (Math.min(...lv) === Math.max(...lv) ? `level ${lv[0]}` : `level ${Math.min(...lv)} to ${Math.max(...lv)}`), near = A.mapNear(x.id);
  const where = x.area === "Other places" ? x.street : `${x.street}, ${x.area}`, what = lv.length ? `${spawns(n)} of ${some(x.mobs.map(q => q[0].name))} (${rng})` : `no monsters`, npc = x.npcs.length ? ` NPCs: ${some(x.npcs, 4)}.` : "";
  return page("../../", `map/${x.slug}/`, `${x.title}: ${lv.length ? "monsters, spawns" : "NPCs"} and map | MapleStory Classic World`, `${x.title} in MapleStory Classic World (${where}): ${what}.${npc}`, x.pic ? `maps/${x.id}.webp` : "og.png", `<h1>${esc(x.title)}</h1>
<p>${esc(x.map)} is a map in MapleStory Classic World (${esc(where)}). It has ${esc(what)}.${esc(npc)}</p>
<a class="go" href="../../">Find your best map to train</a>
${x.pic ? `<img class="map" src="../../maps/${x.id}.webp"${x.d ? ` width="${x.d.w}" height="${x.d.h}"` : ""} alt="Map of ${esc(x.title)}">` : ""}
${lv.length ? `<h2>Monsters in ${esc(x.map)}</h2>
${mobTable(x.mobs, 1)}` : ""}
${x.npcs.length ? `<h2>NPCs in ${esc(x.map)}</h2>
<ul>${x.npcs.map(q => `<li>${esc(q)}</li>`).join("")}</ul>` : ""}
${near.length ? `<h2>Connected maps</h2>
<ul>${near.map(q => `<li>${mapLink(q[1], "../")}</li>`).join("")}</ul>` : ""}
<nav class="near" aria-label="More">${H.NODES.some(q => q[0] === x.id) ? `<a href="../../${H.URL}#${slug(x.title)}">See it on the Forgotten Hollow map</a>` : ""}<a href="../">All maps</a></nav>`);
}
/* the clickable map of the whole Forgotten Hollow area (hollow.js) */
const HOLLOW = H.hollowPage({page, esc, slug, MOBS, MAPS:MAPID, name:id => (MAP_NAMES[id] || A.NPC_MAPS[id] || [""])[0], npcs:id => [...new Map((A.MAP_NPCS[id] || []).map(q => [q[1], q])).values()]});
const group = (L, k, li) => [...new Set(L.map(k))].map(g => `<h2>${esc(g)}</h2>\n<ul>${L.filter(x => k(x) === g).map(li).join("")}</ul>`).join("\n");
const itemList = () => page("../", "item/", "All item drops and which monsters drop them | MapleStory Classic World", `All ${ITEMS.length} items that monsters drop in MapleStory Classic World: weapons, armor, scrolls, ores and more, with stats and who drops them.`, "og.png", `<h1>MapleStory Classic World item drops</h1>
<p>All ${ITEMS.length} items that monsters drop, by type and level. Pick one for its stats, the monsters that drop it and the best maps.</p>
${group(ITEMS, x => DROP_CATS[x.cat], x => `<li><a href="${x.slug}/">${esc(x.name)}</a>${x.it && x.it.lv ? ` <small>level ${x.it.lv}</small>` : ""}</li>`)}`);
const mapList = () => page("../", "map/", "All maps with their monsters and NPCs | MapleStory Classic World", `All ${MAPS.length} maps in MapleStory Classic World by area, with the monsters, spawns, NPCs and a picture of each map.`, "og.png", `<h1>MapleStory Classic World maps</h1>
<p>All ${MAPS.length} maps by area. Pick one for its picture, monsters, NPCs and the maps next to it.</p>
<a class="go" href="forgotten-hollow-map/">Open the Forgotten Hollow map</a>
${group([...MAPS].sort((a, b) => a.area.localeCompare(b.area) || a.title.localeCompare(b.title)), x => x.area, x => `<li><a href="${x.slug}/">${esc(x.title)}</a>${x.mobs.length ? ` <small>${esc(some(x.mobs.map(q => q[0].name), 2))}</small>` : ""}</li>`)}`);

/* the monsters that give the most EXP for the HP you have to take off, per ten levels: true for every job. Bosses and the party quest left out */
const BANDS = [[1, 10], [11, 20], [21, 30], [31, 40], [41, 50], [51, 60], [61, 200]], per = m => m.exp / m.hp * 1000, best = m => [...m.maps].sort((a, b) => b[1] - a[1])[0];
const training = () => page("../", "training/", "Best training spots by level (1 to 75) | MapleStory Classic World", "Where to train in MapleStory Classic World: per ten levels the monsters that give the most EXP for their HP, the accuracy you need and the map with the most of them.", "og.png", `<h1>Best training spots in MapleStory Classic World</h1>
<p>Per ten levels, the monsters that give the most EXP for the HP you have to take off, with the map where most of them spawn. Accuracy is what you need to hit every time at the monster's own level.</p>
<p>The best spot for you also depends on your damage: a monster you kill in one hit beats a better one that takes three. The calculator works that out for your own character.</p>
<a class="go" href="../">Find the best spot for your character</a>
${BANDS.map(([a, b]) => { const L = MOBS.filter(m => m.level >= a && m.level <= b && !m.boss && m.maps.length && best(m)[1] > 4).sort((x, y) => per(y) - per(x)).slice(0, 6); return `<h2>${b > 99 ? `Level ${a} and up` : `Level ${a} to ${b}`}</h2>
<div class="scroll"><table><thead><tr><th scope="col">Monster</th><th scope="col">Level</th><th scope="col">EXP per 1,000 HP</th><th scope="col">Accuracy</th><th scope="col" class="tl">Map with the most</th></tr></thead><tbody>
${L.map(m => `<tr><td><a href="../monster/${m.slug}/">${esc(m.name)}</a></td><td>${m.level}</td><td>${Math.round(per(m))}</td><td>${m.acc(m.level, 1)}</td><td class="tl">${mapLink(best(m)[0], "../map/")} <small>${spawns(best(m)[1])}</small></td></tr>`).join("\n")}
</tbody></table></div>`; }).join("\n")}
<nav class="near" aria-label="More"><a href="../monster/">All monsters</a><a href="../map/">All maps</a><a href="../party-finder/">Find people to train with</a></nav>`);
/* GitHub Pages shows this for every address that does not exist, however deep: so whole addresses */
const lost = () => page(SITE, "404.html", "Page not found | damagecheck.it", "This page does not exist.", "og.png", `<h1>This page doesn't exist</h1>
<p>The address may have changed. This is what we do have:</p>
<ul>${[["", "Damage and accuracy calculator"], ["training/", "Best training spots by level"], ["monster/", "All monsters"], ["item/", "All item drops"], ["map/", "All maps"], ["quester/", "Quest planner"], ["party-finder/", "Party finder"]].map(([u, n]) => `<li><a href="${SITE}${u}">${n}</a></li>`).join("")}</ul>`).replace(/<link rel="canonical".*\n/, "").replace("<head>", '<head>\n<meta name="robots" content="noindex">');

const PAGES = {monster:[listPage, MOBS, mobPage], item:[itemList, ITEMS, itemPage], map:[mapList, MAPS, mapPage]};
if (OUT){
  // the sitemap leaves out maps without monsters (Niels: not every map)
  const put = (d, s) => { fs.mkdirSync(d, {recursive:true}); fs.writeFileSync(path.join(d, "index.html"), s); }, urls = ["", "quester/", "party-finder/", "maple-leaf/", "training/", "api/"];
  for (const [k, [list, L, one]] of Object.entries(PAGES)){ const dir = path.join(OUT, k); fs.rmSync(dir, {recursive:true, force:true}); put(dir, list()); L.forEach((x, i) => put(path.join(dir, x.slug), one(x, i))); urls.push(k + "/", ...L.filter(x => k !== "map" || x.mobs.length).map(x => `${k}/${x.slug}/`)); }
  put(path.join(OUT, "training"), training()); fs.writeFileSync(path.join(OUT, "404.html"), lost()); put(path.join(OUT, H.URL), HOLLOW); urls.push(H.URL);
  fs.writeFileSync(path.join(OUT, "pages.css"), CSS);
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
  console.log("in the sitemap", urls.length);
}
module.exports = {PAGES, training, lost, HOLLOW, MAP_LINKS:A.MAP_LINKS};
