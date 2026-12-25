// node pages.js <out> : pages Google can read, next to the app: <out>/monsters/index.html, <out>/monsters/<name>/index.html and <out>/sitemap.xml.
// Run by build.py. Same numbers as the app (raw.js, logic.js, mapspawns.js). Check: test/pages_test.js
// shortcut: the drops are those of the last build, run it in drops.yml when that gets too old
const fs = require("fs"), path = require("path"), rd = f => fs.readFileSync(path.join(__dirname, f), "utf8");
const SITE = "https://damagecheck.it/", OUT = process.argv[2];
const from = f => [path.join(__dirname, "..", f), "/home/claude/damagecheck-test/" + f].find(p => fs.existsSync(p));   // build.py runs in a copy of src/
const el = {addEventListener(){}}, {RAW, parseEl, intAccFor, MOB_MAPS, MAP_NAMES, DROP_CATS, dropCat, dropSort} = new Function("window", "document", "localStorage",
  `${rd("raw.js")}\n${rd("logic.js")}\n${rd("mapspawns.js")}\nreturn {RAW, parseEl, intAccFor, MOB_MAPS, MAP_NAMES, DROP_CATS, dropCat, dropSort}`)({...el, requestIdleCallback(){}}, el, {getItem: () => null});
const DROPS = JSON.parse(fs.readFileSync(from("drops.json"), "utf8")).m, PICS = path.dirname(from("mobs/pic/2.png"));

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
@font-face{font-family:Nunito;font-weight:600 800;font-display:swap;src:url(@/fonts/nunito.woff2) format("woff2")}
@font-face{font-family:Fredoka;font-weight:600 700;font-display:swap;src:url(@/fonts/fredoka.woff2) format("woff2")}
@font-face{font-family:"Press Start 2P";font-display:swap;src:url(@/fonts/press-start-2p.woff2) format("woff2")}
*{box-sizing:border-box}html,body{overflow-x:clip}body{margin:0;background:var(--bg);color:var(--text);font:600 16px/1.55 var(--body)}
a{color:var(--link);text-underline-offset:3px}a:focus-visible{outline:2px solid var(--accent);outline-offset:3px;border-radius:4px}
.top,main,.foot{max-width:920px;margin:0 auto;padding:0 20px}.top{display:flex;flex-wrap:wrap;align-items:center;gap:8px 24px;padding-block:18px}.top a{color:var(--text);text-decoration:none}.top a:hover{color:var(--link)}
.brand{font:400 13px/1.4 var(--brand);margin-right:auto}.brand i{font-style:normal;color:var(--link)}
main{padding-block:20px 32px}h1,h2{font-family:var(--head);font-weight:600;line-height:1.2;overflow-wrap:break-word;min-width:0}h1{font-size:clamp(30px,6vw,42px);margin:0 0 10px}h2{font-size:22px;margin:40px 0 12px}p{margin:0 0 14px;max-width:65ch}
.who{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:center}.who img{image-rendering:pixelated;max-width:min(34vw,240px);max-height:200px;width:auto;height:auto}
.go{display:inline-block;margin-top:6px;padding:11px 18px;border-radius:10px;background:var(--accent);color:var(--on);font-weight:800;text-decoration:none}.go:hover{background:var(--link);color:var(--bg)}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:1px;margin:28px 0 0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--line)}dl div{background:var(--panel);padding:12px 14px}dt{font-size:14px;color:var(--muted)}dd{margin:0;font-size:20px;font-weight:800;font-variant-numeric:tabular-nums}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:9px 12px;border-bottom:1px solid var(--line)}th{font-size:14px;color:var(--muted);font-weight:700}th:first-child,td:first-child{text-align:left;padding-left:0}
ul{margin:0;padding:0;list-style:none;columns:2 280px;column-gap:32px}li{padding:5px 0;break-inside:avoid}li small,.muted{color:var(--muted);font-size:14px}h3{font-size:16px;margin:18px 0 4px}
.near{display:flex;flex-wrap:wrap;gap:8px 24px;margin-top:40px}.foot{padding-block:20px 40px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
@media (max-width:520px){.wide{display:none}th,td{padding-inline:3px;font-size:14px}.top{column-gap:14px}.brand{font-size:10px}}`;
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
<style>${CSS.replaceAll("@/", rel)}</style>
</head>
<body>
<header class="top"><a class="brand" href="${rel}">damagecheck<i>.it</i></a><a href="${rel}">Calculator</a><a href="${rel}monsters/">Monsters</a></header>
<main>
${body}
</main>
<footer class="foot">Monster, map and drop data: <a href="https://meowdb.com" rel="noopener">NiaDB</a>. Free fan-made tool, not affiliated with Nexon. MapleStory and its images belong to Nexon.</footer>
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
  return page("../../", `monsters/${m.slug}/`, title, desc, m.pic ? `mobs/pic/${m.n}.png` : "og.png", `<div class="who"><div><h1>${esc(m.name)}</h1>
<p>${esc(m.name)} is a level ${m.level} ${kind} in MapleStory Classic World, found ${/Island/.test(m.region) ? "on" : "in"} ${esc(m.region)}. You need ${accText(m)} to hit it every time.${el || " It has no elemental weakness."}</p>
<a class="go" href="../../">Check your own hit chance and damage</a></div>${m.pic ? `<img src="../../mobs/pic/${m.n}.png" alt="${esc(m.name)} in MapleStory Classic World">` : ""}</div>
<dl>${[["Level", m.level], ["HP", m.hp], ["EXP", m.exp], ["Avoid", m.avoid], ["Physical defense", m.pdef], ["Magic defense", m.mdef]].map(([k, v]) => `<div><dt>${k}</dt><dd>${fmt(v)}</dd></div>`).join("")}</dl>
<h2>Accuracy needed for ${esc(m.name)}</h2>
${m.avoid ? `<div class="scroll"><table><thead><tr><th scope="col">Your level</th><th scope="col">Hits half the time</th><th scope="col">Always hits</th></tr></thead><tbody>
${lvs.map(l => `<tr><td>${l}${l === m.level ? " or higher" : ""}</td><td>${m.acc(l, .5)}</td><td>${m.acc(l, 1)}</td></tr>`).join("\n")}
</tbody></table></div>` : `<p>${esc(m.name)} has 0 avoid, so every attack hits, whatever your accuracy is.</p>`}
${m.maps.length ? `<h2>Where to find ${esc(m.name)}</h2>
<ul>${m.maps.map(([id, n]) => `<li>${esc(MAP_NAMES[id][0])} <small>${esc(MAP_NAMES[id][1])}, ${n} spawn${n === 1 ? "" : "s"}</small></li>`).join("")}</ul>` : ""}
${cats.length ? `<h2>${esc(m.name)} drops</h2>
<p class="muted">Drops confirmed by players on <a href="https://meowdb.com/msclassic/monsters/${m.n}" rel="noopener">NiaDB</a>.</p>
${cats.map(([n, L]) => `<h3>${n}</h3><ul>${L.map(r => `<li>${esc(r[2])}</li>`).join("")}</ul>`).join("\n")}` : ""}
<nav class="near" aria-label="Other monsters">${near.map(q => `<a href="../${q.slug}/">${esc(q.name)} (level ${q.level})</a>`).join("")}<a href="../">All monsters</a></nav>`);
}
const listPage = () => page("../", "monsters/", "All monsters: level, HP, EXP and accuracy needed | MapleStory Classic World", `All ${MOBS.length} monsters in MapleStory Classic World by level, with HP, EXP, avoid and the accuracy you need to hit them every time.`, "og.png", `<h1>MapleStory Classic World monsters</h1>
<p>All ${MOBS.length} monsters by level. The last column is the accuracy you need to hit every time at the monster's own level. Pick one for its maps, drops and weaknesses.</p>
<a class="go" href="../">Check your own hit chance and damage</a>
<h2>Monsters by level</h2>
<div class="scroll"><table><thead><tr><th scope="col">Monster</th><th scope="col">Level</th><th scope="col">HP</th><th scope="col">EXP</th><th scope="col" class="wide">Avoid</th><th scope="col">Accuracy</th></tr></thead><tbody>
${MOBS.map(m => `<tr><td><a href="${m.slug}/">${esc(m.name)}</a></td><td>${m.level}</td><td>${fmt(m.hp)}</td><td>${fmt(m.exp)}</td><td class="wide">${m.avoid}</td><td>${m.acc(m.level, 1)}</td></tr>`).join("\n")}
</tbody></table></div>`);

if (OUT){
  const dir = path.join(OUT, "monsters"), put = (d, s) => { fs.mkdirSync(d, {recursive:true}); fs.writeFileSync(path.join(d, "index.html"), s); };
  fs.rmSync(dir, {recursive:true, force:true}); put(dir, listPage()); MOBS.forEach((m, i) => put(path.join(dir, m.slug), mobPage(m, i)));
  fs.writeFileSync(path.join(OUT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["", "monsters/", ...MOBS.map(m => `monsters/${m.slug}/`)].map(u => `  <url><loc>${SITE}${u}</loc></url>`).join("\n")}\n</urlset>\n`);
  console.log("pages", MOBS.length + 1);
}
module.exports = {MOBS, mobPage, listPage};
