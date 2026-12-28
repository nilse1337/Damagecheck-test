// map/forgotten-hollow-map/ : one clickable map of the whole Forgotten Hollow area, made by pages.js. Picture: ../hollow.webp, Niels' drawing mirrored
// (left and right are then the same as in the game), with its names and roads taken out: those are drawn here, on a field of 2000 x 1550.
// A new map in the area: a line in NODES and ROADS. The checks in test/pages_test.js compare the roads with the portals in the game (MAP_LINKS).
const NODES = [   // [map id, x, y, number on the dot, name plate [x, y, width, height]]
  ["010006001", 1672, 183, "", [1605, 93, 285, 49]],
  ["010006003", 1440, 153, "", [1304, 56, 277, 48]],
  ["010006002", 1204, 180, "", [1050, 92, 230, 47]],
  ["010006000", 1449, 321, "", [1300, 374, 244, 48]],
  ["010006070", 1155, 348, "", [996, 266, 328, 49]],
  ["010006010", 1596, 386, "I"],
  ["010006020", 1723, 503, "II"],
  ["010006030", 1737, 649, "III"],
  ["010006022", 1569, 515, "", [1315, 437, 318, 49]],
  ["010006072", 1219, 510, "", [942, 488, 248, 49]],
  ["010006071", 1358, 639, "", [980, 616, 356, 49]],
  ["010006031", 1577, 649, "", [1430, 679, 260, 49]],
  ["010006040", 1793, 770, "I"],
  ["010006050", 1847, 897, "II"],
  ["010006060", 1880, 1047, "III"],
  ["010002071", 1881, 1175, "", [1669, 1156, 181, 48]],
  ["010005054", 1334, 785, "", [1212, 820, 244, 49]],
  ["010006080", 935, 397, "", [659, 321, 272, 49]],
  ["010006090", 870, 510, "I"],
  ["010006100", 858, 639, "II"],
  ["010006110", 803, 750, "III"],
  ["010006121", 625, 640, "", [543, 561, 289, 48]],
  ["010006122", 451, 577, "", [339, 496, 197, 49]],
  ["010006120", 654, 774, "I"],
  ["010006130", 501, 807, "II"],
  ["010006140", 336, 866, "III"],
  ["010006141", 150, 795, "I"],
  ["010006142", 150, 535, "II"],
  ["010006150", 298, 1000, "", [348, 976, 239, 49]],
  ["010006152", 131, 1048, "", [40, 1081, 190, 49]],
  ["010006160", 428, 1114, "", [234, 1153, 292, 49]],
  ["010006161", 639, 1121, "", [563, 1156, 249, 48]],
  ["010006162", 914, 960, "", [770, 878, 259, 49]],
];
const PLATES = [["Primeval Forest", 1735, 399, 225, 47], ["Forgotten Entrance", 1522, 825, 267, 49], ["Perilous Descent", 606, 448, 234, 49], ["Decayed Tunnel", 392, 848, 226, 49], ["Rotting Shaft", 219, 643, 196, 49]];
const ROADS = [   // [from, to, a hidden portal in at least one direction, the two control points of the curve]
  ["010006000", "010006001", 0, 1505, 271, 1568, 226],
  ["010006000", "010006003", 1, 1442, 223, 1447, 259],
  ["010006000", "010006002", 0, 1367, 302, 1268, 251],
  ["010006000", "010006010", 0, 1518, 334, 1538, 341],
  ["010006000", "010006070", 0, 1359, 359, 1253, 371],
  ["010006010", "010006020", 0, 1663, 410, 1693, 442],
  ["010006020", "010006030", 0, 1750, 556, 1756, 591],
  ["010006020", "010006022", 1, 1661, 535, 1621, 532],
  ["010006030", "010006031", 1, 1682, 677, 1633, 677],
  ["010006030", "010006040", 0, 1779, 723, 1762, 690],
  ["010006040", "010006050", 0, 1833, 833, 1830, 825],
  ["010006050", "010006060", 0, 1871, 978, 1868, 968],
  ["010006060", "010002071", 1, 1879, 1169, 1879, 991],
  ["010006022", "010006071", 0, 1528, 574, 1458, 630],
  ["010006072", "010006071", 1, 1251, 557, 1239, 574],
  ["010006070", "010006072", 0, 1204, 396, 1222, 449],
  ["010006071", "010005054", 1, 1335, 699, 1331, 711],
  ["010006070", "010006080", 0, 1078, 386, 991, 398],
  ["010006080", "010006090", 1, 894, 437, 888, 443],
  ["010006090", "010006100", 0, 877, 583, 879, 565],
  ["010006100", "010006110", 0, 848, 706, 848, 704],
  ["010006110", "010006120", 0, 756, 791, 711, 800],
  ["010006120", "010006121", 1, 616, 728, 614, 687],
  ["010006121", "010006122", 1, 569, 639, 514, 625],
  ["010006120", "010006130", 1, 592, 799, 567, 804],
  ["010006130", "010006140", 0, 425, 819, 393, 834],
  ["010006140", "010006141", 1, 271, 884, 200, 866],
  ["010006141", "010006142", 0, 174, 702, 173, 620],
  ["010006140", "010006150", 0, 297, 912, 289, 946],
  ["010006150", "010006152", 1, 250, 1034, 209, 1053],
  ["010006150", "010006160", 1, 321, 1055, 368, 1099],
  ["010006160", "010006161", 1, 498, 1155, 580, 1148],
  ["010006161", "010006162", 1, 757, 1087, 845, 1027],
];const QUEST = [["080004000", "Down and Down"], ["", "Deep Burrow"], ["080004200", "Crossroads of Corruption"], ["080004300", "The Tricolor Halls"], ["080004400", "The Dimlit Path"],   // no id = not in our map data
  ["", "Lightless Hollow"], ["080004500", "The Abandoned House"], ["080004600", "Zelya’s Home"], ["080004800", "The Hidden Hollow"], ["080004700", "Road’s End"]];
const EXITS = {"010002071":"To Ellinia", "010005054":"To Sleepywood"}, NEW = ["010006141", "010006142"], URL = "map/forgotten-hollow-map/";

const CSS = `:root{--plate:#131824;--ink:#f4f6fb;--case:#1a1008;--road:#ffe6ad;--lit:#f59e0b;--dot:#ffc42e;--dotink:#3a2405;--town:#3b9bff;--exit:#35d3e8;--fresh:#a9e34b;--quest:#c9a0ff;--shade:#05070bb3}
main,.top{max-width:1397px}main{padding-top:0}h1{font-size:30px;margin:0}.lead{max-width:none;margin-bottom:12px}.hol{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:20px;align-items:start}
.view{overflow:auto;overscroll-behavior-x:contain}.view svg{display:block;width:100%;height:auto;max-height:calc(100vh - 24px)}
.view text{font:600 27px var(--head);fill:var(--ink);text-anchor:middle;dominant-baseline:central}.view .title{font-size:58px;fill:var(--dotink)}.view .num{font-size:19px;fill:var(--dotink)}.view .say{font-size:29px}.view .small{font-size:23px}.view .l{text-anchor:start}.view .r{text-anchor:end}
.plate{fill:var(--plate);stroke:var(--c,var(--lit));stroke-width:3}.case{fill:none;stroke:var(--case);stroke-width:26;stroke-linecap:round}.road{fill:none;stroke:var(--road);stroke-width:14;stroke-linecap:round}.dash{stroke-dasharray:7 21;stroke-width:12}
.n{--c:var(--dot);cursor:pointer}.town{--c:var(--town)}.exit{--c:var(--exit)}.fresh{--c:var(--fresh)}.quest{--c:var(--quest)}
.dot{fill:var(--c);stroke:var(--case);stroke-width:6}.halo{fill:none;stroke:var(--ink);stroke-width:7;opacity:0}.tag{fill:var(--fresh)}.view .tagt{font-size:20px;fill:var(--dotink)}
.n:hover .plate,.n.on .plate{fill:var(--c)}.n:hover .plate+text,.n.on .plate+text{fill:var(--dotink)}.n:hover .halo,.n.on .halo,.n:focus-visible .halo{opacity:1}.n:focus-visible{outline:none}.n:focus-visible .halo{stroke:var(--lit)}
.road.on{stroke:var(--lit)}.pick :is(.n,.grp):not(.hit){filter:brightness(.4)}.pick .n.hit .dot{stroke:var(--ink)}
.side{position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto;border:1px solid var(--line);border-radius:14px;background:var(--panel);padding:16px}
.side h2{margin:0 0 4px;font-size:22px}.side h3{margin:16px 0 6px}.side ul{columns:auto}.side li{padding:0}.side p{margin:0 0 10px;font-size:15px}
.row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;min-height:44px;padding:3px 8px;border-radius:8px;color:var(--text);text-decoration:none}a.row:hover{background:var(--line)}.row.on{background:var(--accent);color:var(--on)}.row.on small{color:var(--on)}.row img{max-width:44px;max-height:36px;margin:auto;image-rendering:pixelated}
.shot{display:block;margin:10px 0;border-radius:10px;overflow:hidden;background:var(--plate)}.shot img{display:block;width:100%;height:170px;object-fit:cover}
.ways{display:flex;flex-wrap:wrap;gap:8px}.ways a{padding:9px 12px;border:1px solid var(--line);border-radius:8px;color:var(--text);text-decoration:none}.ways a:hover{border-color:var(--accent)}.ways+.go{margin-top:16px}.ways small{display:block;color:var(--muted)}
.bar{display:flex;justify-content:space-between;gap:12px;margin-bottom:8px}.bar a{padding:4px 0}.clear{display:inline-block;padding:4px 0}
.card+.card{margin-top:32px}.js .card,.js .side.open .mobs,.nojs{display:none}.js .card.on{display:block;margin:0}html:not(.js) .bar,.side:not(.lit) .clear{display:none}.card h2:focus{outline:none}
@media (max-width:900px){.hol{grid-template-columns:minmax(0,1fr)}.view{max-height:78svh;margin-inline:-20px}.view svg{width:1150px;max-height:none}.side{position:static;max-height:none}
.hol:has(.side.open){padding-bottom:56svh}.js .side.open{position:fixed;inset:auto 0 0;z-index:5;max-height:56svh;border-radius:16px 16px 0 0;box-shadow:0 -10px 40px var(--shade)}.js .side.open .bar{position:sticky;top:-16px;margin:-16px -16px 8px;padding:10px 16px;background:var(--panel);z-index:1}.shot img{height:130px}}
@media (prefers-reduced-motion:no-preference){.halo{transition:opacity .15s}}`;

/* runs in the browser: the address says what is open (#primeval-forest-i = a map, #mob-57 = where a monster lives) */
function hollowRun(){
  const $ = s => [...document.querySelectorAll(s)], root = document.documentElement, side = $(".side")[0], view = $(".view")[0], svg = $(".view svg")[0], cards = $(".card");
  let mob = "", last = null; root.classList.add("js"); cards.forEach(c => { c.dataset.id = c.id; c.removeAttribute("id"); });   // no id: the page must not jump to it
  const small = () => matchMedia("(max-width:900px)").matches, mid = n => { const r = n.getBoundingClientRect(), v = view.getBoundingClientRect(); view.scrollBy(r.left + r.width / 2 - v.left - v.width / 2, r.top + r.height / 2 - v.top - v.height / 2); };
  function go(first){
    const h = decodeURIComponent(location.hash.slice(1)), card = cards.find(c => c.dataset.id === h); if (/^mob-/.test(h)) mob = h.slice(4); else if (!card) mob = "";
    cards.forEach(c => c.classList.toggle("on", c === card)); side.classList.toggle("open", !!card); side.classList.toggle("lit", !!mob); side.scrollTop = 0;
    $(".row[data-mob]").forEach(a => a.classList.toggle("on", a.dataset.mob === mob)); svg.classList.toggle("pick", !!mob);
    let at = null; $(".n").forEach(n => { const on = !!card && n.dataset.id === h; n.classList.toggle("on", on); if (on) at = n; n.classList.toggle("hit", n.dataset.mobs.split(" ").includes(mob)); });
    $(".grp").forEach(g => g.classList.toggle("hit", $(".n.hit").some(n => n.getAttribute("aria-label").startsWith(g.dataset.of))));
    $(".road[data-ends]").forEach(r => r.classList.toggle("on", !!card && r.dataset.ends.split(" ").includes(h)));
    if (at){ last = at; if (small()){ mid(at.querySelector(".dot")); scrollBy(0, at.querySelector(".dot").getBoundingClientRect().top - innerHeight * .22); } if (!first) card.querySelector("h2").focus({preventScroll:true}); }
    else if (mob && small()){ const hit = svg.querySelector(".hit .dot"); if (hit) mid(hit); view.scrollIntoView({block:"start"}); }
    else if (last && !first){ last.focus({preventScroll:true}); last = null; }
    if (first && !at && !mob) mid(svg.querySelector(".start .dot"));
  }
  addEventListener("hashchange", () => go()); addEventListener("keydown", e => { if (e.key === "Escape" && side.classList.contains("open")) location.hash = mob ? "mob-" + mob : "all"; });
  $(".back").forEach(a => a.addEventListener("click", e => { if (mob){ e.preventDefault(); location.hash = "mob-" + mob; } }));   // back to the monster you were looking for
  go(true);
}

/* c = what pages.js knows: page, esc, slug, MOBS, MAPS (by id), npcs (by id), MAP_NAMES */
function hollowPage(c){
  const {esc} = c, info = id => c.MAPS.get(id) || {mobs:[], npcs:[], title:c.name(id)}, sl = (id, n) => c.slug(n || info(id).title);
  const lvl = x => { const l = x.mobs.map(q => q[0].level); return l.length ? `Level ${Math.min(...l)}${Math.max(...l) > Math.min(...l) ? ` to ${Math.max(...l)}` : ""}` : "No monsters"; };
  const plate = ([x, y, w, h], t) => `<rect class="plate" x="${x}" y="${y}" width="${w}" height="${h}" rx="11"/><text x="${x + w / 2}" y="${y + h / 2 + 1}">${esc(t)}</text>`;
  const dot = (id, name, x, y, num, box, cls) => { const m = info(id); return `<a class="n ${cls}" href="#${sl(id, name)}" data-id="${sl(id, name)}" data-mobs="${m.mobs.map(q => q[0].n).join(" ")}" aria-label="${esc(name)}, ${lvl(m).toLowerCase()}">${box ? plate(box, EXITS[id] || name) : ""}<circle class="halo" cx="${x}" cy="${y}" r="30"/><circle class="dot" cx="${x}" cy="${y}" r="21"/>${num ? `<text class="num" x="${x}" y="${y + 1}">${num}</text>` : ""}</a>`; };
  const at = Object.fromEntries(NODES.map(n => [n[0], n])), road = (d, ends, dash) => `<path class="case" d="${d}"/><path class="road${dash ? " dash" : ""}" data-ends="${ends.join(" ")}" d="${d}"/>`;
  const qx = i => 153 + 188.2 * i, qy = i => i % 2 ? 1398 : 1381, near = {};
  for (const [a, b, dash] of ROADS){ (near[a] = near[a] || []).push([b, dash]); (near[b] = near[b] || []).push([a, dash]); }
  const tag = (x, y) => `<rect class="tag" x="${x}" y="${y}" width="70" height="32" rx="8"/><text class="tagt" x="${x + 35}" y="${y + 17}">New</text>`;
  const svg = `<svg viewBox="0 0 2000 1550" role="group" aria-label="Map of Forgotten Hollow"><image href="../../hollow.webp" width="2000" height="1550"/>
<text class="title" x="363" y="144" aria-hidden="true">Forgotten Hollow</text>
${ROADS.map(([a, b, dash, ...p]) => road(`M${at[a][1]} ${at[a][2]}C${p.join(" ")} ${at[b][1]} ${at[b][2]}`, [sl(a), sl(b)], dash)).join("\n")}
${QUEST.slice(1).map((q, i) => road(`M${qx(i)} ${qy(i)}L${qx(i + 1)} ${qy(i + 1)}`, [sl(...QUEST[i]), sl(...q)])).join("\n")}
${PLATES.map(([t, ...b]) => `<g class="grp" data-of="${esc(t)}" style="--c:var(--${t === "Rotting Shaft" ? "fresh" : "dot"})">${plate(b, t)}</g>`).join("")}${tag(282, 606)}
${NODES.map(([id, x, y, num, box]) => dot(id, info(id).map || info(id).title, x, y, num, box, [EXITS[id] ? "exit" : NEW.includes(id) ? "fresh" : info(id).mobs.length ? "" : "town", id === "010006000" ? "start" : ""].join(" ").trim())).join("\n")}
<text class="say l" x="75" y="1305">The Road Home: party quest from The Faded Threshold</text>${tag(816, 1289)}
<path class="road dash" d="M1258 1306H1335"/><text class="small r" x="1925" y="1306">Dotted line: portal is hidden in at least one direction</text>
${QUEST.map(([id, name], i) => { const w = name.split(" "), k = Math.ceil(w.length / 2); return dot(id, name, qx(i), qy(i), "", null, "quest").replace("</a>", `<text class="small" x="${qx(i)}" y="1459">${esc(w.slice(0, k).join(" "))}</text><text class="small" x="${qx(i)}" y="1486">${esc(w.slice(k).join(" "))}</text></a>`); }).join("\n")}
</svg>`;
  const pic = m => m.pic ? `<img src="../../mobs/pic/${m.n}.png" alt="" loading="lazy">` : "<span></span>";
  const card = (id, name, ways) => { const x = info(id), t = EXITS[id];
    return `<section class="card" id="${sl(id, name)}"><div class="bar"><a class="back" href="#all">Close</a></div><h2 tabindex="-1">${esc(name)}</h2>
<p class="muted">${id ? `${esc(x.street)}. ${lvl(x)}.` : "We have no picture or details of this map yet."}${t ? ` This is the way ${t.toLowerCase().replace(/ (\w)/, (q, l) => " " + l.toUpperCase())}.` : ""}</p>
${x.pic ? `<a class="shot" href="../${x.slug}/"><img src="../../maps/${id}.webp" alt="Map of ${esc(name)}" loading="lazy"></a>` : ""}
${x.mobs.length ? `<h3>Monsters</h3><ul>${x.mobs.map(([m, n]) => `<li><a class="row" href="../../monster/${m.slug}/">${pic(m)}<span>${esc(m.name)}</span><small>Lv ${m.level}, ${n}×</small></a></li>`).join("")}</ul>` : ""}
${x.npcs.length ? `<h3>NPCs</h3><ul>${c.npcs(id).map(([k, n]) => `<li><span class="row"><img src="../../maps/npc/${k}.webp" alt="" loading="lazy"><span>${esc(n)}</span></span></li>`).join("")}</ul>` : ""}
<h3>Connected maps</h3><div class="ways">${ways.map(([k, n, dash]) => `<a href="#${sl(k, n)}">${esc(n)}${dash ? "<small>Hidden portal</small>" : ""}</a>`).join("")}</div>
${x.slug ? `<a class="go" href="../../#maps/map-${id}">Open in Damage Check</a>` : ""}</section>`; };
  const nm = id => info(id).map || info(id).title, mobs = c.MOBS.filter(m => NODES.some(n => !EXITS[n[0]] && info(n[0]).mobs.some(q => q[0] === m)));
  const quest = (i, j) => QUEST[j] ? [[...QUEST[j], 0]] : [];
  return c.page("../../", URL, "Forgotten Hollow map: all maps, monsters and hidden portals | MapleStory Classic World", "Clickable map of Forgotten Hollow in MapleStory Classic World: every map from Primeval Forest to Rotting Shaft with its monsters, NPCs, hidden portals and the way to Ellinia and Sleepywood.", "hollow.webp", `<h1>Forgotten Hollow map</h1>
<p class="lead">Click a map to see its monsters, NPCs and exits, or pick a monster to see where it lives.</p>
<div class="hol"><div class="view">${svg}</div>
<aside class="side" aria-label="Details"><div class="mobs"><h2>Find a monster</h2><a class="clear" href="#all">Show all maps</a>
<ul>${mobs.map(m => `<li><a class="row" data-mob="${m.n}" href="#mob-${m.n}">${pic(m)}<span>${esc(m.name)}</span><small>Lv ${m.level}</small></a></li>`).join("")}</ul></div>
${NODES.map(([id]) => card(id, nm(id), near[id].map(([k, d]) => [k, nm(k), d]))).join("\n")}
${QUEST.map(([id, n], i) => card(id, n, [...(i ? [] : [["010006003", nm("010006003"), 0]]), ...quest(i, i - 1), ...quest(i, i + 1)])).join("\n")}</aside></div>
<nav class="near" aria-label="More"><a href="../">All maps</a><a href="../../monster/">All monsters</a></nav>
<script>(${hollowRun})()</script>`).replace("</head>", `<style>${CSS}</style>\n</head>`);
}
module.exports = {hollowPage, URL, NODES, ROADS, EXITS};
