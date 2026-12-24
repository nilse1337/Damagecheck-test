/* ---------- borders around the character block: won with medals, worn through the medals window ----------
   Nearly all (img) are pictures of the game itself, put together by scripts/build_borders.py: [width, height, lift] of the part on top, then [width, height, drop] of the one below.
   Rotten Mushroom (not on maplestory.io) and Cherry blossom are own pixel art, drawn from shapes: every piece is a list of [material, points] in art pixels, turned into flat pixels with a dark line around it (framePic): no light or dark edges (Niels), light and shade are pieces of their own. Two pixels to a unit.
   0,0 = the corner or the middle of the rail; crest and base are mirrored left to right (not a piece with a 1 behind it), corner and side are flipped for the other sides.
   Materials: the letters = the colours in c. A circle = "c x y r", an oval = "c x y rx ry". Capitals (W, K, R, or one in c) get no dark line of their own. rail = the four sides (FR_RAILS). side and base may be left out. Everything lies outside the block or on its empty edge
   and never catches a click. You choose which one to unlock: one for every 7 achievements (medals.js) */
// a piece moved to x,y, made s times as big and turned (0 = up)
const FR_AT = (x, y, s, turn = 0) => (m, d) => { const c = Math.cos(turn * Math.PI / 180) * s, n = Math.sin(turn * Math.PI / 180) * s, at = (a, b) => [x + a * c - b * n, y + a * n + b * c];
  if (d[0] !== "c") return [m, d.split(" ").map(p => at(...p.split(",").map(Number)).join(",")).join(" ")];
  const [, a, b, r, q] = d.split(" ").map(Number); return [m, `c ${at(a, b).join(" ")} ${r * s} ${(q || r) * s}`]; };
// pieces that are not mirrored
const FR_SOLO = L => L.map(([m, d]) => [m, d, 1]);
// the two undead ones: z = cap, x = body, X = light on it
const FR_DEAD = [["u", "-16,-22 14,-22 15,-13 -14,-14"], ["x", "-11,-17 -5,-22 4,-23 10,-19 12,-13 13,-6 12,0 8,3 -11,3 -16,0 -18,-6 -16,-12"], ["X", "c -8 -8 5.5 3.6"], ["z", "-20,-25 -18,-28 -9,-32 -2,-35 5,-35 10,-32 14,-26 19,-22 20,-17 18,-13 13,-12 11,-18 5,-22 -5,-23 -12,-20 -15,-15 -18,-18"]];
/* ---- the shiny ones, after the example Niels sent: a thin gleaming rail (the example's look goes before the flat colours above), leaves and curls on the corners, one small emblem on top ---- */
// a leaf (or crystal, or feather) h long, pointing up. t = its colours: the leaf, light side, dark side, gleam
const frLeaf = (x, y, h, turn = 0, t = "aBDW", w = h * .3) => [[t[0], [0, 0, .7, .13, 1, .36, .84, .48, .98, .57, .52, .82, 0, 1, -.55, .8, -1, .55, -.84, .46, -1, .34, -.7, .12]], [t[1], [0, .08, 0, .9, -.4, .77, -.74, .53, -.6, .45, -.74, .33, -.45, .14]], [t[2], [.16, .05, .6, .17, .82, .37, .6, .5, .3, .4, .3, .72, .12, .78]], [t[3], [-.4, .7, -.14, .78, -.2, .52, -.5, .46]]]
  .map(([m, p]) => FR_AT(x, y, 1, turn)(m, p.reduce((s, v, i) => i % 2 ? `${s},${-v * h}` : `${s} ${v * w}`, "").trim()));
// a curl or bud: t = colour, light, dark
const frBud = (x, y, r, t = "aBD") => [[t[0], `c ${x} ${y} ${r}`], [t[1], `c ${x - r * .15} ${y - r * .2} ${r * .72}`], [t[2], `c ${x + r * .1} ${y + r * .1} ${r * .5}`], [t[1], `c ${x} ${y} ${r * .22}`]];
// a cloud
const frPuff = (x, y, s, t = "wS") => [[t[0], -6, 0, 4], [t[0], 6, .4, 3.6], [t[0], 0, -3, 5.4], [t[1], 1, 1.6, 4], [t[1], -5, 1.6, 2.4], [t[1], 6, 1.8, 2]].map(([m, a, b, r]) => [m, `c ${x + a * s} ${y + b * s} ${r * s} ${r * s * .8}`]);
// a cherry blossom r big: five notched petals round a yellow heart
const frBlossom = (x, y, r, turn = 0) => [...[144, 216, 72, 288, 0].flatMap(a => [["p", "0,0 .36,-.24 .5,-.6 .36,-.92 .14,-1.02 0,-.88 -.14,-1.02 -.36,-.92 -.5,-.6 -.36,-.24"], ["P", "-.06,-.34 -.02,-.8 -.16,-.9 -.32,-.82 -.42,-.58 -.3,-.36"], ["Q", ".1,-.2 .3,-.28 .44,-.58 .34,-.84 .3,-.52"], ["E", "-.05,0 -.03,-.44 .03,-.44 .05,0"]].map(([m, d]) => FR_AT(0, 0, r, a)(m, d))), ["E", `c 0 0 ${r * .19}`], ["y", `c 0 0 ${r * .14}`]].map(([m, d]) => FR_AT(x, y, 1, turn)(m, d));
/* the monster, whole, looking at you. Q = shade on the body, P and I = shade and light on the cap */
const FR_SHADE = [["Q", "7,-17 10,-17 11.6,-12 12.4,-6 11.4,-1 7.6,2.2 -6,2.2 2,0 7,-5 8,-11"], ["P", "-17,-19 -13,-23 -7,-26 4,-26 10,-22 16,-15 14,-13.4 11.6,-18 4.6,-22.4 -6,-23 -12.6,-20 -14.6,-16"], ["I", "-14.5,-27 -10,-30 -4,-33 1,-33 -4,-31 -10,-28 -15,-24"]];
const FR_MOB = {
  rotten:[["b", "c -15 -29 2.4 5"], ["b", "c -10 -32 2.6 4.4"], ["b", "c -4 -33.6 3 3.4"], ...FR_DEAD, ...FR_SHADE, ["b", "c -10.5 -30.5 2.4 2.4"], ["b", "c -15 -27 2 2.2"], ["g", "8,-26 12,-28 13,-25 16,-24 18,-21 16,-16 14,-14 13,-17 14,-20 11,-20 10,-23"], ["N", "c 7 -5 2.4 4"], ["N", "c 3 -8.5 1.4"], ["N", "c -13 -4 2 1.6"],
    ["t", "-8,-31 1,-31 0,-25 -1,-23 -3,-15 -12,-15 -9,-20 -9,-25"], ["R", "-6,-29 -1,-29 -1,-28 -3,-28 -4,-26 -2,-26 -3,-24 -5,-24 -5,-22 -3,-22 -4,-20 -6,-20 -7,-17 -8,-17 -7,-21 -9,-19 -9,-20 -6,-23 -6,-25 -4,-26 -6,-26 -5,-28"], ["K", "c 4 -15 2.4"], ["E", "c 4.4 -15 1.5"], ["O", "-4,-14 -1,-14 -1,-11 -4,-11"]]
};
// the monster in the middle with a small one on each side
const FR_TRIO = k => [...FR_MOB[k].map(([m, d]) => FR_AT(35, .4, .56)(m, d)), ...FR_SOLO(FR_MOB[k])];
const FR_CAP = [["w", "c 2 2 6.4"], ["o", "7,-7 8,-3 -3,8 -7,7 -11,3 -12,-4 -9,-9 -4,-12 3,-11"], ["P", "6.4,-6 7,-3 -3,7 -6.4,6 -4,3 3,-4"], ["I", "-10,-4 -8,-8 -4,-10.6 -2,-10 -6,-7 -9,-2"]];
const FRAMES = [
  {k:"bronze", n:"Maple leaf", img:[256, 95, 10]},
  {k:"silver", n:"Silver wings", img:[222, 96, 11]},
  {k:"gold", n:"Golden crown", img:[266, 84, 11]},
  {k:"diamond", n:"Diamond king", img:[230, 81, 12]},
  {k:"garden", n:"Henesys", img:[276, 113, 10]},
  {k:"sea", n:"Aqua Road", img:[234, 82, 8]},
  {k:"clock", n:"Ludibrium clock", img:[230, 91, 6]},
  {k:"bat", n:"Balrog", img:[162, 94, 10]},
  /* the Slime and four mushrooms */
  {k:"slime", n:"Slime", img:[256, 98, 10]},
  {k:"orange", n:"Orange Mushroom", img:[276, 116, 10]},
  {k:"horny", n:"Horny Mushroom", img:[300, 104, 10]},
  {k:"rotten", n:"Rotten Mushroom", rail:["moss", {s:"#4c6468", S:"#7a969a", D:"#2c4044", d:"#2c4044", g:"#3f9a7c", G:"#a0e040", E:"#1f5a50"}], c:{m:"#2f7f80", z:"#4aa8a4", o:"#4aa8a4", P:"#2b7376", I:"#8fd6cf", x:"#e2e2ec", w:"#e2e2ec", Q:"#a6a4b8", u:"#6b6066", t:"#e2dcc0", b:"#f0e7d6", g:"#a4ea2c", X:"#ffffff", N:"#9a9aa2", E:"#c4ecf5", O:"#d8602a", B:"#c4b8a4"},
    corner:[["b", "c 12 -7 3 5"], ["B", "13,-10 14.4,-7 13.4,-3 12,-3"], ["b", "c 18 -5 2.6 3.6"], ["b", "c -7 12 5 3"], ["B", "-10,13 -7,14.4 -3,13.4 -3,12"], ["b", "c -5 18 3.6 2.6"], ...FR_CAP, ["N", "c 5 3 1.4"], ["g", "0,-12 4,-10 3,-6 1,-4 0,-7 -2,-6 -2,-10"], ["g", "-12,1 -8,1 -6,4 -9,4 -10,6 -12,3"]],
    side:[["b", "c -8 -7 4.4 2.8"], ["b", "c -9 0 4.8 2.8"], ["b", "c -8 7 4.4 2.8"], ["B", "-11,-5.6 -5,-5.6 -5,-4.6 -9,-4.6"], ["B", "-12,1.4 -5,1.4 -5,2.4 -10,2.4"], ["B", "-11,8.4 -5,8.4 -5,9.4 -9,9.4"], ["t", "-4,-11 3,-11 2,-4 3,3 2,10 -4,10 -3,2"], ["R", "-2,-7 2,-7 2,-6 0,-5 1,-4 1,-3 0,-2 1,-1 1,0 0,1 1,2 1,6 0,6 0,2 -1,1 -1,0 0,-1 -1,-2 -1,-3 0,-4"]],
    crest:[["b", "c 23 -4 2 3"], ["b", "c 47 -4 2 3.4"], ["b", "c 51 -2 1.8 2.6"], ...FR_TRIO("rotten")],
    base:[["g", "14,-3 34,-3 33,6 31,7 30,2 26,2 25,11 22,12 21,3 18,3 17,7 15,7"], ["g", "c 23.5 15 1.6"], ["z", "0,-3 13,-3 12,3 0,3"], ["t", "0,-3 5,-3 4,4 5,14 0,15"], ...FR_SOLO([["R", "-3,0 3,0 3,1 1,1 1,3 3,3 3,4 1,4 0,6 3,7 3,8 0,8 0,12 -1,12 -1,8 -3,8 -3,7 -1,6 -1,4 -3,4 -3,3 0,3 0,1 -3,1"]])]},
  {k:"zombie", n:"Zombie Mushroom", img:[248, 116, 8]},
  {k:"pinkbean", n:"Pink Bean", img:[268, 96, 6, 152, 50, 4]},
  /* the towns of Victoria Island (Henesys = garden, above) */
  {k:"lith", n:"Lith Harbor", img:[290, 120, 7]},
  {k:"ellinia", n:"Ellinia", img:[246, 126, 10]},
  {k:"perion", n:"Perion", img:[210, 92, 8]},
  {k:"kerning", n:"Kerning City", img:[222, 96, 8]},
  {k:"sleepy", n:"Sleepywood", img:[278, 119, 10]},
  {k:"cherry", n:"Cherry blossom", rail:["shine", {s:"#ec6a9c", S:"#ffc8dc", D:"#b4386c"}], c:{m:"#ec6a9c", p:"#ff9cc0", P:"#ffc6da", Q:"#e05a90", H:"#fff0f6", E:"#c02c68", y:"#ffd23a", w:"#ffe8f0", S:"#f8b8d0", t:"#a8603c", T:"#d8946a", M:"#6e3420"},
    corner:[["t", "12,-3 13,0 4,2 2,4 1,13 -3,12 -3,4 0,-1 4,-3"], ["T", "11,-2 3,-1 -1,4 -1.6,11 -2.4,11 -2,3 1,-1.6 4,-2.4"], ...frPuff(17, -5, .8), ...frPuff(-6, 17, .8), ...frLeaf(8, -5, 7, 30, "pPQH"), ...frLeaf(-5, 9, 7, -120, "pPQH"), ...frBud(11, -6, 3.2, "pPQ"), ...frBud(-6, 11, 3.2, "pPQ"), ...frBlossom(-3.6, -3.6, 9.6, -45)],
    crest:[...frLeaf(39, -11, 7, 60, "pPQH"), ...frLeaf(46, -18, 6, 100, "pPQH"), ...frLeaf(28, -20, 6, 20, "pPQH"), ...frPuff(33, -2, .9), ...frPuff(23, -4, 1.3), ...FR_SOLO(frBlossom(0, -15, 19))]},
  {k:"zakum", n:"Zakum", front:1, img:[222, 131, -1, 134, 36, 1]},
  {k:"hollow", n:"Forgotten Hollow", img:[240, 96, 10]},
  // the jewels of the game, in the order of the game
  {k:"garnet", n:"Garnet", img:[238, 60, 12]},
  {k:"amethyst", n:"Amethyst", img:[238, 69, 8]},
  {k:"aqua", n:"Aquamarine", img:[238, 60, 12]},
  {k:"emerald", n:"Emerald", img:[238, 66, 12]},
  {k:"opal", n:"Opal", img:[238, 60, 10]},
  {k:"sapphire", n:"Sapphire", img:[238, 54, 20]},
  {k:"topaz", n:"Topaz", img:[238, 57, 12]},
  {k:"brilliant", n:"Diamond", img:[238, 60, 12]},
  {k:"black", n:"Black Crystal", img:[238, 87, 10]}];
/* the themes of the medals window: one card each, you click through its borders */
const FRAME_SETS = [["Crowns", "bronze silver gold diamond"], ["Jewels", "garnet amethyst aqua emerald opal sapphire topaz brilliant black"], ["Monsters", "slime orange horny rotten zombie"], ["Bosses", "bat zakum pinkbean"], ["Places", "lith garden ellinia perion kerning sleepy hollow sea clock"], ["Secret", "cherry"]].map(([n, k]) => [n, k.split(" ")]);
/* the four sides: a strip of platform like in the maps of the game, repeated along the block. Same drawing as above, outside = up; [top, sides, bottom], 24 wide */
const FR_STONES = [["s", "0,-4 7,-5 9,-1 7,2 0,2 -1,-1"], ["s", "9,-5 16,-4 17,-1 15,2 7,2 9,-1"], ["s", "16,-4 18,-5 23,-4 23,-1 24,2 15,2 17,-1"], ["S", "1,-3 6,-4 7,-3 6,-2 1,-2"], ["S", "10,-4 15,-3 15,-2 10,-2.5"], ["S", "18,-4 22,-3 22,-2 18,-2.5"], ["D", "0,1 7,1 7,2 0,2"], ["D", "10,1 15,1 15,2 8,2"], ["D", "17,1 23,1 23,2 16,2"]];
const FR_GRASS = [["g", "0,-4 1,-6 2,-4.5 3.5,-6.5 5,-4.5 6.5,-5.5 8,-4 9.5,-6.5 11,-4.5 12.5,-6 14,-4.5 15.5,-5.5 17,-4 18.5,-6.5 20,-4.5 21.5,-6 23,-4.5 24,-4 24,-2 22,-.5 20.5,-2 18,0 16,-2 14,-1 12,-2 9.5,.5 8,-1.5 6,-.5 4,-2 2,0 0,-2"], ["G", "0,-4 1.5,-5 3,-4 4,-5.5 5.5,-4 8,-3.5 10,-5.5 11.5,-4 13,-5 15,-4 17,-3.5 19,-5.5 20.5,-4 22,-5 24,-4 24,-3 18,-3 16,-2.5 10,-3 6,-2.5 0,-3"], ["E", "2,-2 3,-2 2.5,-.5"], ["E", "9,-2 10.5,-2 9.5,0"], ["E", "18,-2 19,-2 18,-.5"]];
const FR_FALL = [["d", "0,-2 0,-3 3,-5 5,-3 8,-4 10,-3 13,-6 16,-3 19,-4 21,-3 24,-3 24,-2"]];   // loose rock under a platform
const FR_VINE = [["g", "c 5 -4 2.4 1.6"], ["G", "4,-5 6,-5 6,-4 4,-4"], ["g", "c 18 -4 2 1.4"], ["G", "17,-5 19,-5 19,-4 17,-4"]];
// a thin gleaming bar, the same all along
const FR_BAR = [["s", "0,-3.5 24,-3.5 24,1 0,1"], ["S", "0,-3 24,-3 24,-1.5 0,-1.5"], ["D", "0,0 24,0 24,1 0,1"]];
const FR_RAILS = {
  shine:[FR_BAR, FR_BAR, FR_BAR],
  moss:[[...FR_STONES, ...FR_GRASS], [...FR_STONES, ...FR_VINE], [...FR_FALL, ...FR_STONES]],
};
function frameRail(f){
  const [kind, c] = f.rail, put = (i, side) => {   // side 0 top, 1 right, 2 bottom, 3 left
    const L = FR_RAILS[kind][i], t = {k:f.k, c, tile:1, crest:L};
    return `<b class="rl${side}" style="background-image:url(&quot;data:image/svg+xml,${encodeURIComponent(framePic(t, "crest", 0, 0, side))}&quot;)"></b>`; };
  return put(0, 0) + put(1, 1) + put(2, 2) + put(1, 3);
}
/* one piece as SVG: placed with its 0,0 on the spot (style left/top/right/bottom from the caller), sized in --fp per art pixel */
function framePic(f, part, fx, fy, side){
  if (!f[part]) return "";
  const mid = !f.tile && (part === "crest" || part === "base"), P = [];
  f[part].forEach(([m, d, solo]) => { const c = d[0] === "c" ? d.split(" ").slice(1).map(Number) : null, pts = c ? null : d.split(" ").map(p => p.split(",").map(Number));
    const has = c ? (x, y) => ((x - c[0]) / c[2]) ** 2 + ((y - c[1]) / (c[3] || c[2])) ** 2 <= 1 : (x, y) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) r = !r; return r; };
    const X = c ? [c[0] - c[2], c[0] + c[2]] : pts.map(p => p[0]), Y = c ? [c[1] - (c[3] || c[2]), c[1] + (c[3] || c[2])] : pts.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
    const inside = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && has(x, y);
    P.push({m, has:(x, y) => f.tile ? inside(x, y) || inside(x - 24, y) || inside(x + 24, y) : inside(mid && !solo ? Math.abs(x) : x, y)}); });
  const q = 2, W = (mid ? 56 : 25) * q, H = 36 * q, at = (x, y) => { x = (x + .5) / q * (fx ? -1 : 1); y = (y + .5) / q * (fy ? -1 : 1); for (let i = P.length - 1; i >= 0; i--) if (P[i].has(x, y)) return i + 1; return 0; };
  const G = new Map(), g = (x, y) => { const k = x * 1000 + y; if (!G.has(k)) G.set(k, at(x, y)); return G.get(k); }, D = {}; let x0 = 199, x1 = -199, y0 = 199, y1 = -199;
  let run = null; const put = () => { if (run) D[run.c] = (D[run.c] || "") + `M${run.x} ${run.y}h${run.n}v1h-${run.n}z`; run = null; };   // equal pixels next to each other = one bar
  for (let y = -H; y < H; y++) for (let x = -W; x < W; x++){
    const i = g(x, y); let c;
    if (!i){ if (!(g(x + 1, y) || g(x - 1, y) || g(x, y + 1) || g(x, y - 1))) continue; c = "#1c1428"; }
    else { const k = P[i - 1].m, b = f.c[k] || {W:"#ffffff", K:"#1c1428", R:"#b3202a"}[k], edge = n => n && n !== i && P[n - 1].m >= "a"; c = k >= "a" && (edge(g(x, y + 1)) || edge(g(x + 1, y))) ? "#1c1428" : b; }
    if (run && run.c === c && run.y === y && run.x + run.n === x) run.n++; else { put(); run = {c, x, y, n:1}; } x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  put();
  if (f.tile){ const [w, h] = side % 2 ? [18, 48] : [48, 18];   // a strip, turned to its side of the block
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges"><g transform="${["translate(0 14)", "matrix(0 1 -1 0 4 0)", "matrix(1 0 0 -1 0 4)", "matrix(0 1 1 0 14 0)"][side]}">${Object.entries(D).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join("")}</g></svg>`; }
  return `<svg class="fr-${part}${fx ? " fx" : ""}${fy ? " fy" : ""}" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" shape-rendering="crispEdges" style="width:calc(${(x1 - x0) / q}*var(--fp));height:calc(${(y1 - y0) / q}*var(--fp));margin:calc(${y0 / q}*var(--fp)) 0 0 calc(${x0 / q}*var(--fp))">${Object.entries(D).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join("")}</svg>`;
}
const FRAME_HTML = {}, frameOf = k => FRAMES.find(f => f.k === k);
function frameHtml(k){
  const f = frameOf(k); if (!f) return "";
  if (f.img){ const [w, h, up, bw, bh, drop] = f.img, u = x => `calc(${x / 2}*var(--fp))`, pic = (p, w, h, at) => `<img class="fr-${p === "top" ? "crest" : "base"}" src="borders/${k}-${p}.webp" alt="" style="width:${u(w)};height:${u(h)};margin-left:${u(-w / 2)};${at}">`,   // pictures of the game: the sides and corners as one border-image,
      T = pic("top", w, h, `bottom:calc(100% + ${u(up)})`) + (bw ? pic("base", bw, bh, `margin-top:${u(drop)}`) : ""), I = `<i style="border-image-source:url(borders/${k}.webp)"></i>`;   // the things on top and below as others, with their feet behind the ground (front: before it)
    return `<span class="cbframe" aria-hidden="true">${f.front ? I + T : T + I}</span>`; }
  return FRAME_HTML[k] = FRAME_HTML[k] || `<span class="cbframe" aria-hidden="true">${frameRail(f)}${framePic(f, "side")}${framePic(f, "side", 1)}${framePic(f, "corner")}${framePic(f, "corner", 1)}${framePic(f, "corner", 0, 1)}${framePic(f, "corner", 1, 1)}${framePic(f, "base")}${framePic(f, "crest")}</span>`;
}
