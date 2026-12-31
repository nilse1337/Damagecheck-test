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
const BOSS = {"080004500":"800035"};   // Darkwood, the boss of The Road Home (map 80004500 on maplestory.io, MCW 3.1); not in MOB_MAPS, or the party quest would count as a training map
const EXITS = {"010002071":"To Ellinia", "010005054":"To Sleepywood"}, NEW = ["010006141", "010006142"], URL = "map/forgotten-hollow-map/";

/* the main site's own look: colours and moving background of the style the visitor picked there, taken from page2.html and style2.js so it can't run behind */
const LOOK = (() => {
  const fs = require("fs"), rd = f => fs.readFileSync(require("path").join(__dirname, f), "utf8"), page = rd("page2.html"), up = t => t.replace(/(["(])((?:forest|kclouds|kerning|xmas\w+|ny\w+)\.webp|fonts\/)/g, "$1../../$2");
  const want = /^(?:html |html\[?body |html body(?:\.[\w.]+)? |body(?:\.[\w.]+)? (?:> )?|)(?:header\b|body > header|\.sitefoot|\.sf-(?:row|brand|links|legal|kofi)|\.sf(?:gap|s)\b|\.logo|\.title\b|\.nav\b|\.btn\b|\.hbtns|\.helpbtn|:is\(header\b|\.mhome|#xlights)|^html\.lite #xlights|^html:not\(\.lite\) \.sfgap|#st[6-9](?:bg|snow|aurora)|\.st2cloud|\.gnd\b|^(?:body\.(?:light|st\d+(?:\.(?:light|day|lt|ny))*))$/, isRoot = b => /^\s*--(?:bg|r):/.test(b);
  const rules = t => { let out = "", i = 0; for (;;){ const a = t.indexOf("{", i); if (a < 0) return out; let d = 1, j = a + 1; for (; d; j++) d += t[j] === "{" ? 1 : t[j] === "}" ? -1 : 0;
    const sel = t.slice(i, a).split(";").pop().trim(), body = t.slice(a + 1, j - 1); i = j;
    if (/^@media/.test(sel)){ const q = rules(body); if (q) out += `${sel}{${q}}\n`; } else if (/^@keyframes (?:st\d|xtw)/.test(sel) || (sel === "@font-face" && /Chakra/.test(body)) || (sel === ":root" && isRoot(body)) || (sel[0] !== "@" && sel.split(",").some(q => want.test(q.trim())))) out += `${sel}{${body}}\n`; } };
  const css = [...page.matchAll(/<style>([\s\S]*?)<\/style>/g)].map(m => rules(m[1].replace(/\/\*[\s\S]*?\*\//g, ""))).join(""), lite = page.slice(page.indexOf("(function(){ try {\n  var q = location.search.match(/[?&]lite="), page.indexOf("/* the page is built by script"));
  if (!/#st9bg/.test(css) || !/body\.light\{/.test(css) || !lite.startsWith("(function")) throw new Error("hollow.js: page2.html changed, look at LOOK");
  /* its top bar and footer: without what belongs to your character there (world, Reset data, login, online count). A button that opens a window goes to the site and opens it there (dc-open in page2.html) */
  const cut = (a, b) => { const i = page.indexOf(a), j = page.indexOf(b, i); if (i < 0 || j < 0) throw new Error("hollow.js: page2.html changed, no " + a); return page.slice(i, j + b.length); };
  const link = t => t.replace(/ data-tip="[^"]*"/g, "").replace(/href="(#|(?:monster|item|map|api|privacy|terms)\/)/g, 'href="../../$1');
  const head = link(cut("<header>", "</header>")).replace("<header>", '<header class="hc1">').replace(/<small class="onl"[\s\S]*?<\/small>/, "").replace(/<div class="hgear"[\s\S]*?\n/, "").replace(/<div class="worldsel"[\s\S]*?\n/, "").replace(/<button class="btn resetbtn"[\s\S]*?\n/, "").replace(/<h1 class="title">([\s\S]*?)<\/h1>/, '<div class="title">$1</div>');
  const foot = link(cut('<i class="sfgap"', "</footer>")), lights = cut("(() => { if (!xmasOn()) return;\n  const hd", "\n})();");
  return {css:up(css), lite, js:up(rd("style2.js")) + "\n" + lights, head, foot};
})();

const CSS = `:root{--plate:#131824;--ink:#f4f6fb;--case:#1a1008;--road:#ffe6ad;--lit:#f59e0b;--dot:#ffc42e;--dotink:#3a2405;--veil:#04070c80;--town:#3b9bff;--exit:#35d3e8;--fresh:#a9e34b;--quest:#c9a0ff;--shade:#05070bb3}
body{--link:var(--accent);--on:#1a1204;min-height:100vh;position:relative}body.lt{--on:#fff}body.light:not([class*="st"]){--link:#92500a;--on:#1a1204}.dbgstyle{display:none}body{display:flex;flex-direction:column}main{flex:1 0 auto;width:100%;max-width:1397px;position:relative;z-index:1}h1,.lead{text-shadow:0 0 12px var(--bg),0 0 4px var(--bg)}
body > header,.sitefoot{width:100%;font:14px/1.45 var(--body)}.btn{font:600 13px var(--body);color:inherit}@media (max-width:700px){body > header .hbtns{justify-content:flex-end}}
@media (min-width:1366px) and (pointer:fine){body > header,.sitefoot,.sfgap{zoom:1.1;--pageW:1234px}}   /* the main site is 10% bigger there */
.win{position:fixed;inset:0;z-index:50;background:var(--veil);display:grid;place-items:center}.win[hidden]{display:none}.win iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:none;color-scheme:light;opacity:0}.win.ready{background:none}.win.ready iframe{opacity:1}.win p{margin:0;padding:12px 18px;border-radius:10px;background:var(--panel);color:var(--text)}.win.ready p{display:none}
@media (min-width:901px){html:not(.lite) body.blur>:is(main,header,.sitefoot){filter:blur(3px)}}body.blur{overflow:hidden}
main{padding-top:32px}h1{font-size:30px;margin:0}.lead{max-width:none;margin-bottom:12px}.hol{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:20px;align-items:start}
.view,.side{border:1px solid var(--line);border-radius:14px;background:var(--panel);padding:16px}.view{overflow:auto;overscroll-behavior-x:contain}.view svg{display:block;width:100%;height:auto;max-height:calc(100vh - var(--headH,0px) - var(--footH,0px) - 82px)}
.view text{font:600 27px var(--head);fill:var(--ink);text-anchor:middle;dominant-baseline:central}.view .mapname{font-size:58px;fill:var(--dotink)}.sign rect{fill:transparent}.sign:hover text{fill:#8a4b00}.sign:focus-visible{outline:none}.sign:focus-visible rect{stroke:var(--lit);stroke-width:7}.view .num{font-size:19px;fill:var(--dotink)}.view .say{font-size:29px}.view .small{font-size:23px}.view .l{text-anchor:start}.view .r{text-anchor:end}
.plate{fill:var(--plate);stroke:var(--c,var(--lit));stroke-width:3}.case{fill:none;stroke:var(--case);stroke-width:26;stroke-linecap:round}.road{fill:none;stroke:var(--road);stroke-width:14;stroke-linecap:round}.dash{stroke-dasharray:7 21;stroke-width:12}
.n{--c:var(--dot);cursor:pointer}.town{--c:var(--town)}.exit{--c:var(--exit)}.fresh{--c:var(--fresh)}.quest{--c:var(--quest)}
.dot{fill:var(--c);stroke:var(--case);stroke-width:6}.halo{fill:none;stroke:var(--ink);stroke-width:7;opacity:0}.tag{fill:var(--fresh)}.view .tagt{font-size:20px;fill:var(--dotink)}
.n:hover .plate,.n.on .plate{fill:var(--c)}.n:hover .plate+text,.n.on .plate+text{fill:var(--dotink)}.n:hover .halo,.n.on .halo,.n:focus-visible .halo{opacity:1}.n:focus-visible{outline:none}.n:focus-visible .halo{stroke:var(--lit)}
.road.on{stroke:var(--lit)}.pick :is(.n,.grp):not(.hit){filter:brightness(.4)}.pick .n.hit .dot{stroke:var(--ink)}
.side{position:sticky;top:calc(var(--headH,0px) + 12px);max-height:calc(100vh - var(--headH,0px) - var(--footH,0px) - 24px);overflow:auto}
.side h2{margin:0 0 4px;font-size:22px}.side h3{margin:16px 0 6px}.side ul{columns:auto}.side li{padding:0}.side p{margin:0 0 10px;font-size:15px}
.row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;min-height:44px;padding:3px 8px;border-radius:8px;color:var(--text);text-decoration:none}a.row:hover{background:var(--line)}.row.on{background:var(--accent);color:var(--on)}.row.on small{color:var(--on)}.row img{max-width:44px;max-height:36px;margin:auto;image-rendering:pixelated}
.shot{display:block;margin:10px 0;border-radius:10px;overflow:hidden;background:var(--plate)}.shot img{display:block;width:100%;height:170px;object-fit:cover}
.ways{display:flex;flex-wrap:wrap;gap:8px}.ways a{padding:9px 12px;border:1px solid var(--line);border-radius:8px;color:var(--text);text-decoration:none}.ways a:hover,.near a:hover{border-color:var(--accent)}.near{gap:12px;margin-top:24px}.near a{padding:11px 18px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--text);font-weight:700;text-decoration:none}.ways+.go{margin-top:16px}.ways small{display:block;color:var(--muted)}
.bar{display:flex;justify-content:space-between;gap:12px;margin-bottom:8px}.bar a{padding:4px 0}.clear{display:inline-block;padding:4px 0}
.card+.card{margin-top:32px}.js .card,.js .side.open .mobs,.nojs{display:none}.js .card.on{display:block;margin:0}html:not(.js) .bar,.side:not(.lit) .clear{display:none}.card h2:focus{outline:none}
@media (max-width:900px){.hol{grid-template-columns:minmax(0,1fr)}.view{max-height:78svh;margin-inline:-20px;border-inline:0;border-radius:0}.view svg{width:1150px;max-height:none}.side{position:static;max-height:none}
.hol:has(.side.open){padding-bottom:56svh}.js .side.open{position:fixed;inset:auto 0 var(--footH,0px);z-index:5;max-height:56svh;border-radius:16px 16px 0 0;box-shadow:0 -10px 40px var(--shade)}.js .side.open .bar{position:sticky;top:-16px;margin:-16px -16px 8px;padding:10px 16px;background:var(--panel);z-index:1}.shot img{height:130px}}
@media (prefers-reduced-motion:no-preference){.halo{transition:opacity .15s}}`;

/* runs in the browser: the address says what is open (#primeval-forest-i = a map, #find-57 = where a monster lives, #mob-57 or #primeval-forest-i/mob-57 = the same with its window).
   The window is the main site itself in a frame, showing nothing but its monster window: always the same, with the visitor's own character */
function hollowRun(){
  const $ = s => [...document.querySelectorAll(s)], root = document.documentElement, side = $(".side")[0], view = $(".view")[0], svg = $(".view svg")[0], cards = $(".card");
  let mob = "", last = null; root.classList.add("js"); cards.forEach(c => { c.dataset.id = c.id; c.removeAttribute("id"); });   // no id: the page must not jump to it
  const small = () => matchMedia("(max-width:900px)").matches, mid = n => { const r = n.getBoundingClientRect(), v = view.getBoundingClientRect(); view.scrollBy(r.left + r.width / 2 - v.left - v.width / 2, r.top + r.height / 2 - v.top - v.height / 2); };
  const box = $(".win")[0]; let fr = null, open = false;
  const back = () => { if (open) location.replace("#" + location.hash.slice(1).replace(/\/mob-\d+$/, "").replace(/^mob-/, "find-")); };   // the window closed: what was under it
  const inside = () => {   // hide the rest of the site in the frame; what lies on top of it (the window, its pop-ups) stays
    const d = fr.contentDocument, st = d.createElement("style"), bg = e => { e.style.setProperty("background", "transparent", "important"); e.style.setProperty("color-scheme", "light", "important"); };
    st.textContent = `body>:is(header,footer,#liteBar,.sfgap,.dbgstyle,#testBar,#testBar+a,#toTop,.skiplink,#st6bg,#st7bg,#st8bg,#st9bg,#st9snow,#st9aurora,.st2cloud){display:none!important}body>main,body>main :not(#mobWins,#mobWins *,#mobShade,.mdclose,.mdclose *){visibility:hidden!important}#mobShade,.mdclose,#mobWins{visibility:visible}html{overflow:hidden!important;scrollbar-gutter:auto!important}`;
    d.head.appendChild(st); bg(d.body); bg(d.documentElement); new fr.contentWindow.MutationObserver(() => bg(d.documentElement)).observe(d.documentElement, {attributes:true, attributeFilter:["style"]});
    let was = false; const see = () => { const on = d.body.classList.contains("mdrawer"); if (on === was) return; was = on; box.classList.toggle("ready", on); if (on) fr.focus(); else back(); };
    new fr.contentWindow.MutationObserver(see).observe(d.body, {attributes:true, attributeFilter:["class"]}); see();
  };
  const to = hash => { const l = fr.contentWindow.location; l.replace(l.pathname + hash); };   // the whole path: a bare # would be read from this page
  function win(id){
    if (!id){ if (open){ open = false; box.hidden = true; document.body.classList.remove("blur"); if (fr && box.classList.contains("ready") && fr.contentDocument.body.classList.contains("mdrawer")) to("#monsters"); box.classList.remove("ready"); } return; }
    open = true; box.hidden = false; document.body.classList.add("blur"); const at = "#monsters/mob-" + id;
    if (fr && fr.contentDocument && fr.contentDocument.body.dataset.on) to(at);
    else if (!fr){ fr = document.createElement("iframe"); fr.title = "Monster"; fr.src = "../../" + at; fr.addEventListener("load", () => { fr.contentDocument.body.dataset.on = 1; inside(); }); box.appendChild(fr); }
  }
  addEventListener("themed", () => { if (fr){ fr.remove(); fr = null; } });   // it still has the old Dark / Light
  box.addEventListener("click", back);
  document.addEventListener("click", e => { const a = e.target.closest("a[data-mob]"); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); const c = a.closest(".card"); location.hash = (c ? c.dataset.id + "/" : "") + "mob-" + a.dataset.mob; });
  const show = id => { svg.classList.toggle("pick", !!id); $(".n").forEach(n => n.classList.toggle("hit", n.dataset.mobs.split(" ").includes(id))); $(".grp").forEach(g => g.classList.toggle("hit", $(".n.hit").some(n => n.getAttribute("aria-label").startsWith(g.dataset.of)))); };
  $(".mobs .row").forEach(a => { a.addEventListener("mouseenter", () => show(a.dataset.mob)); a.addEventListener("mouseleave", () => show(mob)); });
  function go(first){
    const H = decodeURIComponent(location.hash.slice(1)), w = /^(?:(.+)\/)?mob-(\d+)$/.exec(H), h = w ? w[1] || "" : H, card = cards.find(c => c.dataset.id === h), find = w && !w[1] ? w[2] : (/^find-(\d+)$/.exec(h) || [])[1]; if (find) mob = find; else if (!card) mob = "";
    win(w && $(`.row[data-mob="${w[2]}"]`).length ? w[2] : "");
    cards.forEach(c => c.classList.toggle("on", c === card)); side.classList.toggle("open", !!card); side.classList.toggle("lit", !!mob); side.scrollTop = 0;
    $(".mobs .row").forEach(a => a.classList.toggle("on", a.dataset.mob === mob)); show(mob);
    let at = null; $(".n").forEach(n => { const on = !!card && n.dataset.id === h; n.classList.toggle("on", on); if (on) at = n; });
    $(".road[data-ends]").forEach(r => r.classList.toggle("on", !!card && r.dataset.ends.split(" ").includes(h)));
    if (at){ last = at; if (small()){ mid(at.querySelector(".dot")); scrollBy(0, at.querySelector(".dot").getBoundingClientRect().top - innerHeight * .22); } if (!first && !open) card.querySelector("h2").focus({preventScroll:true}); }
    else if (mob && small()){ const hit = svg.querySelector(".hit .dot"); if (hit) mid(hit); view.scrollIntoView({block:"start"}); }
    else if (last && !first && !open){ last.focus({preventScroll:true}); last = null; }
    if (first && !at && !mob) mid(svg.querySelector(".start .dot"));
  }
  addEventListener("hashchange", () => go()); addEventListener("keydown", e => { if (e.key === "Escape" && open) back(); else if (e.key === "Escape" && side.classList.contains("open")) location.hash = mob ? "find-" + mob : "all"; });
  $(".back").forEach(a => a.addEventListener("click", e => { if (mob){ e.preventDefault(); location.hash = "find-" + mob; } }));   // back to the monster you were looking for
  go(true);
}

/* c = what pages.js knows: page, esc, slug, MOBS, MAPS (by id), npcs (by id), MAP_NAMES */
function hollowPage(c){
  const {esc} = c, info = id => { const x = c.MAPS.get(id) || {mobs:[], npcs:[], title:c.name(id)}; return BOSS[id] ? {...x, mobs:[[c.MOBS.find(m => m.n === BOSS[id]), 1]]} : x; }, mname = m => m.name.replace(/ \(.*\)$/, ""), sl = (id, n) => c.slug(n || info(id).title);
  const lvl = x => { const l = x.mobs.map(q => q[0].level); return l.length ? `Level ${Math.min(...l)}${Math.max(...l) > Math.min(...l) ? ` to ${Math.max(...l)}` : ""}` : "No monsters"; };
  const plate = ([x, y, w, h], t) => `<rect class="plate" x="${x}" y="${y}" width="${w}" height="${h}" rx="11"/><text x="${x + w / 2}" y="${y + h / 2 + 1}">${esc(t)}</text>`;
  const dot = (id, name, x, y, num, box, cls) => { const m = info(id); return `<a class="n ${cls}" href="#${sl(id, name)}" data-id="${sl(id, name)}" data-mobs="${m.mobs.map(q => q[0].n).join(" ")}" aria-label="${esc(name)}, ${lvl(m).toLowerCase()}">${box ? plate(box, EXITS[id] || name) : ""}<circle class="halo" cx="${x}" cy="${y}" r="30"/><circle class="dot" cx="${x}" cy="${y}" r="21"/>${num ? `<text class="num" x="${x}" y="${y + 1}">${num}</text>` : ""}</a>`; };
  const at = Object.fromEntries(NODES.map(n => [n[0], n])), road = (d, ends, dash) => `<path class="case" d="${d}"/><path class="road${dash ? " dash" : ""}" data-ends="${ends.join(" ")}" d="${d}"/>`;
  const qx = i => 153 + 188.2 * i, qy = i => i % 2 ? 1398 : 1381, near = {};
  for (const [a, b, dash] of ROADS){ (near[a] = near[a] || []).push([b, dash]); (near[b] = near[b] || []).push([a, dash]); }
  const tag = (x, y) => `<rect class="tag" x="${x}" y="${y}" width="70" height="32" rx="8"/><text class="tagt" x="${x + 35}" y="${y + 17}">New</text>`;
  const svg = `<svg viewBox="0 0 2000 1550" role="group" aria-label="Map of Forgotten Hollow"><image href="../../hollow.webp" width="2000" height="1550"/>
<a class="sign" href="#all" aria-label="Forgotten Hollow: back to the overview"><rect x="50" y="36" width="620" height="206"/><text class="mapname" x="363" y="144">Forgotten Hollow</text></a>
${ROADS.map(([a, b, dash, ...p]) => road(`M${at[a][1]} ${at[a][2]}C${p.join(" ")} ${at[b][1]} ${at[b][2]}`, [sl(a), sl(b)], dash)).join("\n")}
${QUEST.slice(1).map((q, i) => road(`M${qx(i)} ${qy(i)}L${qx(i + 1)} ${qy(i + 1)}`, [sl(...QUEST[i]), sl(...q)])).join("\n")}
${PLATES.map(([t, ...b]) => `<g class="grp" data-of="${esc(t)}" style="--c:var(--${t === "Rotting Shaft" ? "fresh" : "dot"})">${plate(b, t)}</g>`).join("")}${tag(282, 606)}
${NODES.map(([id, x, y, num, box]) => dot(id, info(id).map || info(id).title, x, y, num, box, [EXITS[id] ? "exit" : NEW.includes(id) ? "fresh" : info(id).mobs.length ? "" : "town", id === "010006000" ? "start" : ""].join(" ").trim())).join("\n")}
<text class="say l" x="75" y="1305">The Road Home: party quest from The Faded Threshold</text>${tag(816, 1289)}
<path class="road dash" d="M1258 1306H1335"/><text class="small r" x="1925" y="1306">Dotted line: portal is hidden in at least one direction</text>
${QUEST.map(([id, name], i) => { const w = name.split(" "), k = Math.ceil(w.length / 2); return dot(id, name, qx(i), qy(i), "", null, "quest").replace("</a>", `${BOSS[id] ? `<image href="../../mobs/pic/${BOSS[id]}.png" x="${qx(i) + 16}" y="${qy(i) - 61}" width="62" height="62"/>` : ""}<text class="small" x="${qx(i)}" y="1459">${esc(w.slice(0, k).join(" "))}</text><text class="small" x="${qx(i)}" y="1486">${esc(w.slice(k).join(" "))}</text></a>`); }).join("\n")}
</svg>`;
  const pic = m => m.pic ? `<img src="../../mobs/pic/${m.n}.png" alt="" loading="lazy">` : "<span></span>";
  const card = (id, name, ways) => { const x = info(id), t = EXITS[id];
    return `<section class="card" id="${sl(id, name)}"><div class="bar"><a class="back" href="#all">Close</a></div><h2 tabindex="-1">${esc(name)}</h2>
<p class="muted">${id ? `${esc(x.street)}. ${lvl(x)}.` : "We have no picture or details of this map yet."}${t ? ` This is the way ${t.toLowerCase().replace(/ (\w)/, (q, l) => " " + l.toUpperCase())}.` : ""}</p>
${x.pic ? `<a class="shot" href="../${x.slug}/"><img src="../../maps/${id}.webp" alt="Map of ${esc(name)}" loading="lazy"></a>` : ""}
${x.mobs.length ? `<h3>Monsters</h3><ul>${x.mobs.map(([m, n]) => `<li><a class="row" data-mob="${m.n}" href="../../monster/${m.slug}/">${pic(m)}<span>${esc(mname(m))}</span><small>Lv ${m.level}, ${m.boss ? "boss" : n + "×"}</small></a></li>`).join("")}</ul>` : ""}
${x.npcs.length ? `<h3>NPCs</h3><ul>${c.npcs(id).map(([k, n]) => `<li><span class="row"><img src="../../maps/npc/${k}.webp" alt="" loading="lazy"><span>${esc(n)}</span></span></li>`).join("")}</ul>` : ""}
<h3>Connected maps</h3><div class="ways">${ways.map(([k, n, dash]) => `<a href="#${sl(k, n)}">${esc(n)}${dash ? "<small>Hidden portal</small>" : ""}</a>`).join("")}</div>
${x.slug ? `<a class="go" href="../../#maps/map-${id}">Open current map</a>` : ""}</section>`; };
  const nm = id => info(id).map || info(id).title, mobs = c.MOBS.filter(m => [...NODES, ...QUEST].some(n => !EXITS[n[0]] && info(n[0]).mobs.some(q => q[0] === m)));
  const quest = (i, j) => QUEST[j] ? [[...QUEST[j], 0]] : [];
  return c.page("../../", URL, "Forgotten Hollow map: all maps, monsters and hidden portals | MapleStory Classic World", "Clickable map of Forgotten Hollow in MapleStory Classic World: every map from Primeval Forest to Rotting Shaft with its monsters, NPCs, hidden portals and the way to Ellinia and Sleepywood.", "hollow.webp", `<h1>Forgotten Hollow map</h1>
<p class="lead">Click a map to see its monsters, NPCs and exits, or a monster to see where it lives and what you do to it.</p>
<div class="hol"><div class="view">${svg}</div>
<aside class="side" aria-label="Details"><div class="mobs"><h2>Find a monster</h2><a class="clear" href="#all">Show all maps</a>
<ul>${mobs.map(m => `<li><a class="row" data-mob="${m.n}" href="../../monster/${m.slug}/">${pic(m)}<span>${esc(mname(m))}</span><small>Lv ${m.level}${m.boss ? ", boss" : ""}</small></a></li>`).join("")}</ul></div>
${NODES.map(([id]) => card(id, nm(id), near[id].map(([k, d]) => [k, nm(k), d]))).join("\n")}
${QUEST.map(([id, n], i) => card(id, n, [...(i ? [] : [["010006003", nm("010006003"), 0]]), ...quest(i, i - 1), ...quest(i, i + 1)])).join("\n")}</aside></div>
<nav class="near" aria-label="More"><a href="../">All maps</a><a href="../../monster/">All monsters</a></nav>
<script>{ let t = ""; try { t = JSON.parse(localStorage.getItem("msacc-fire-ice-v4")).theme; } catch(e){}   // Dark or Light as chosen on the main site, see syncLightInv in page2.html
  const b = document.body, on = () => { const L = t === "light", d = /\\bst[2-6]\\b/.test(b.className); for (const [k, v] of [["light", L && !d], ["day", L && d], ["lt", L && !/\\bst[789]\\b/.test(b.className)]]) if (b.classList.contains(k) !== v) b.classList.toggle(k, v); };
  new MutationObserver(on).observe(b, {attributes:true, attributeFilter:["class"]});
  document.addEventListener("DOMContentLoaded", () => {   // the footer comes after this script
  const T = document.querySelector("[data-theme-tog]"), lbl = () => { on(); T.textContent = t === "light" ? "🌙 Dark" : "☀ Light"; }; lbl();
  T.addEventListener("click", () => { t = t === "light" ? "dark" : "light"; const K = "msacc-fire-ice-v4"; try { localStorage.setItem(K, JSON.stringify({...JSON.parse(localStorage.getItem(K)), theme:t})); } catch(e){} lbl(); dispatchEvent(new Event("themed")); });
  const bars = () => { const st = document.documentElement.style, H = document.querySelector("body > header"), n = H.querySelector(".nav"), h = H.getBoundingClientRect().height, hide = innerWidth <= 900 && n.offsetTop > 40 ? n.offsetTop - 6 : 0;   // as hdr() in mobile.js: on phones only the tabs stay
    st.setProperty("--hdrHide", hide + "px"); st.setProperty("--headH", h - hide + "px"); st.setProperty("--footH", document.querySelector(".sitefoot").getBoundingClientRect().height + "px"); };
  const ro = new ResizeObserver(bars); ro.observe(document.querySelector("body > header")); ro.observe(document.querySelector(".sitefoot")); bars();
  document.addEventListener("click", e => { const x = e.target.closest(".logo,.title,.hbtns button,.sf-links button:not([data-theme-tog])"); if (!x) return;
    if (x.matches("button")) try { sessionStorage.setItem("dc-open", x.id ? "#" + x.id : x.dataset.cfopen ? 'footer [data-cfopen="' + x.dataset.cfopen + '"]' : 'footer [data-sfpop="' + x.dataset.sfpop + '"]'); } catch(e){} location.href = "../../"; }); }); }
${LOOK.js}</script>`).replace("</main>", () => `</main>\n<div class="win" hidden role="dialog" aria-label="Monster"><p>Loading…</p></div>
<script>(${hollowRun})()</script>`).replace(/<header class="top">.*<\/header>/, () => LOOK.head).replace(/<footer class="foot">.*<\/footer>/, () => LOOK.foot).replace("</head>", () => `<style>${LOOK.css}${CSS}</style>\n<script>${LOOK.lite}</script>\n</head>`);
}
module.exports = {hollowPage, URL, NODES, ROADS, EXITS};
