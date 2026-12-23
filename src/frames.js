/* ---------- borders around the character block: won with medals, worn through the medals window ----------
   Own pixel art, drawn from shapes: every piece is a list of [material, points] in art pixels, turned into pixels with a dark edge, light and shade (framePic).
   0,0 = the corner or the middle of the rail; crest and base are mirrored left to right, corner and side are flipped for the other sides.
   Materials: m = metal or wood, g and h = the two gem or flower colours. A circle = "c x y r", an oval = "c x y rx ry". Materials in capitals are flat: no edge, light or shade. Everything lies outside the block or on its empty edge
   and never catches a click. FRAMES: need = [medal, rank] that unlocks it;
   only a medal (no rank) = it grows with that medal: Bronze the rail and corners, Silver also the sides and the bottom, Gold also the crest.
   steps = another look (own name, colours and pieces) for every step: the first as soon as the medal has any progress, then one per rank */
const FR_ = {
  star:(x, y) => ["m", `${x},${y - 3} ${x + 1},${y - 1} ${x + 3},${y} ${x + 1},${y + 1} ${x},${y + 3} ${x - 1},${y + 1} ${x - 3},${y} ${x - 1},${y - 1}`]};
const FR_C1 = [["m", "0,-2 12,-2 7,3 3,7 -2,12 -2,0"], ["m", "-7,-7 1,-4 4,0 0,4 -4,1"], ["g", "-3,-3 2,0 0,2"]],
  FR_C2 = [["m", "10,-2 17,-8 16,-1"], ["m", "-2,10 -8,17 -1,16"], ...FR_C1, ["h", "4,-1 9,-1 5,2"], ["h", "-1,4 -1,9 2,5"]],
  FR_C3 = [["m", "6,-3 9,-14 21,-17 14,-10 16,-4 22,-1 6,1"], ["h", "10,-5 12,-11 16,-14 12,-9 13,-4"], ["m", "-3,6 -8,10 -8,21 -5,15 -1,22 1,6"], ...FR_C1],
  FR_S1 = [["m", "-6,0 0,-9 4,0 0,9"], ["g", "-3,0 0,-5 2,0 0,5"]],
  FR_S2 = [["m", "-7,-13 1,-9 1,-4 -3,-6"], ["m", "-7,13 1,9 1,4 -3,6"], ...FR_S1];
/* the mushroom family: a monster with its feet on x,y in size s. On the crest it is mirrored, so only the right half of the one in the middle counts */
const FR_P = (x, y, s) => (m, d) => [m, d[0] === "c" ? (([, a, b, r, q]) => `c ${x + a * s} ${y + b * s} ${r * s} ${(q || r) * s}`)(d.split(" ").map((v, i) => i ? +v : v)) : d.split(" ").map(p => { const [a, b] = p.split(",").map(Number); return `${x + a * s},${y + b * s}`; }).join(" ")];
const FR_EYES = (P, y, dx = 4.5) => [P("K", `c ${-dx} ${y} 1.7`), P("K", `c ${dx} ${y} 1.7`)];
function frBubbling(x, y, s){ const P = FR_P(x, y, s);
  return [P("K", "-.6,-26 .6,-26 .6,-20 -.6,-20"), P("p", "c 0 -28 3"), P("b", "0,-24 3,-19 8,-16 13,-12 15,-7 12,-2 6,0 -6,0 -12,-2 -15,-7 -13,-12 -8,-16 -3,-19"), P("p", "c 8.5 -10 3 2.4"),
    ...[-5, 5].flatMap(e => [P("K", `c ${e} -7 2.7`), P("W", `c ${e} -7 1.6`)])]; }
function frShroom(x, y, s, kind){ const P = FR_P(x, y, s), top = "-17,-12 -18,-16 -14,-22 -7,-28 0,-30 7,-28 14,-22 18,-16 17,-12 11,-13 0,-15 -11,-13";
  const w = {r:"v", z:"x"}[kind] || "w";
  return [P(w, "c 0 -7.5 11.5 8"), P("u", "c 0 -13 13 4"), P(w, "c 0 -11 8.5 5"),
    ...(kind === "h" ? [[-13, -21, -17, -27, -8, -26], [-6, -27, -6, -34, 1, -28], [6, -27, 6, -34, -1, -28], [13, -21, 17, -27, 8, -26]].map(a => P("h", `${a[0]},${a[1]} ${a[2]},${a[3]} ${a[4]},${a[5]}`)) : []),
    P(kind, top), ...({o:["c 0 -25 5 3", "c 11 -18 3 2.4", "c -11 -18 3 2.4"].map(d => P("y", d)),
      h:[P("h", "-9,-19 -7,-26 -3,-20"), P("h", "9,-19 7,-26 3,-20"), P("i", "-17,-12 -18,-15 -10,-17 0,-18 10,-17 18,-15 17,-12 11,-13 0,-15 -11,-13")],
      r:[P("s", "c 5 -24 3.4 2.4"), P("s", "c -8 -20 2.6 2"), P("s", "c 13 -17 2 1.6"), P("r", "-15,-13 -11,-13 -12,-6 -14,-6"), P("r", "8,-14 12,-14 11,-8 9,-8")],
      z:[P("s", "c -9 -21 3 2"), P("s", "c 10 -20 3 1.6")]})[kind],
    ...FR_EYES(P, -9, kind === "z" ? 6 : 4.5), ...(kind === "r" ? [P("G", "c -4.5 -9 .8"), P("G", "c 4.5 -9 .8"), P("K", "-2,-5 2,-5 1,-3 -1,-3")] : [P("K", "-2,-6 2,-6 1,-5 -1,-5")]),
    ...(kind === "z" ? [P("t", "-3.4,-23 3.4,-23 3.4,-8 -3.4,-8"), P("R", "-1.6,-21 1.6,-21 1.6,-19.5 -1.6,-19.5"), P("R", "-.7,-19 .7,-19 .7,-9 -.7,-9"), P("R", "-1.8,-16 1.8,-16 1.8,-14.5 -1.8,-14.5"), P("R", "-1.8,-12 1.8,-12 1.8,-10.5 -1.8,-10.5")] : [])]; }
const FR_COL = {K:"#1c1428", W:"#ffffff", G:"#c8ff5a", R:"#b3202a", b:"#2f8fdc", p:"#bfe6ff", w:"#efe6cf", v:"#c9cdb0", x:"#cfcfdd", u:"#a89a80", o:"#f58a12", y:"#ffd92e", h:"#5b7f99", i:"#b4d2e2", r:"#76607f", s:"#8fae3c", z:"#8b7263", t:"#ffe13a", l:"#59b545"};
const FR_RAIL = w => ["m", `0,-3 ${w - 6},-3 ${w},1 0,3`], FR_LEAF = x => ["l", `${x},-2 ${x + 4},-8 ${x + 9},-7 ${x + 7},0`];
const FRAMES = [
  {k:"bronze", n:"Bronze crystal", need:["frame", 1], c:{m:"#c87a3a", g:"#8f56c9", h:"#6fc3e8"}, corner:FR_C1, side:FR_S1,
    crest:[["m", "0,-3 16,-3 22,1 0,3"], ["m", "11,-2 15,-10 17,-2"], ["m", "0,-15 5,-9 7,-2 0,2"], ["g", "0,-12 3,-7 0,-1"]], base:[["m", "0,-2 12,-2 7,3 3,4 0,8"], ["g", "0,-1 3,2 0,5"]]},
  {k:"silver", n:"Silver wings", need:["frame", 2], c:{m:"#9fb0c4", g:"#8f56c9", h:"#63bfe6"}, corner:FR_C2, side:FR_S2,
    crest:[["m", "0,-3 26,-3 34,1 0,3"], ["m", "9,-2 14,-11 28,-17 23,-10 30,-9 24,-5 28,-2"], ["h", "13,-3 16,-9 22,-12 19,-7 21,-4"], ["m", "0,-21 5,-14 8,-2 0,2"], ["g", "0,-17 3,-10 3,-5 0,0"], FR_.star(12, -18)],
    base:[["m", "0,-2 20,-2 12,2 14,7 7,4 0,10"], ["h", "8,0 13,0 9,2"], ["g", "0,-1 4,2 0,7"]]},
  {k:"gold", n:"Golden crown", need:["frame", 3], c:{m:"#eaaa21", g:"#9a55d6", h:"#5cc4ee"}, corner:FR_C3, side:FR_S2,
    crest:[["m", "0,-3 34,-3 42,1 0,3"], ["m", "14,-2 19,-13 37,-21 31,-13 39,-12 32,-7 37,-2"], ["h", "19,-4 22,-11 30,-15 26,-10 29,-5"], ["m", "8,-6 13,-19 14,-4"], ["m", "4,-12 7,-24 10,-8"], ["m", "0,-28 4,-18 0,-14"], ["m", "c 0 -9 9"], ["g", "c 0 -9 6"], FR_.star(16, -23)],
    base:[["m", "0,-2 28,-2 18,2 21,8 11,4 6,5 0,13"], ["h", "11,0 19,0 13,2"], ["g", "0,-1 5,2 0,9"]]},
  {k:"diamond", n:"Diamond king", need:["frame", 4], c:{m:"#58cfe6", g:"#f7c93c", h:"#c06bf0"}, corner:FR_C3, side:FR_S2,
    crest:[["m", "0,-3 42,-3 52,1 0,3"], ["m", "32,-3 39,-10 50,-13 44,-7 48,-2"], ["m", "14,-2 18,-15 36,-28 31,-18 41,-19 33,-11 38,-3"], ["h", "19,-4 22,-14 30,-21 26,-13 33,-14 28,-8 30,-4"], ["m", "7,-6 12,-24 15,-4"], ["h", "10,-9 12,-18 13,-7"], ["m", "0,-33 6,-20 8,-2 0,2"], ["g", "0,-28 4,-19 4,-12 0,-7"], ["g", "c 0 -3 3"], FR_.star(19, -29), FR_.star(43, -21)],
    base:[["m", "0,-2 36,-2 26,2 30,9 18,4 14,10 7,5 0,15"], ["h", "11,0 27,0 14,2"], ["g", "0,-1 5,3 0,11"]]},
  {k:"garden", n:"Henesys garden", need:["mobs"], c:{m:"#b06a2c", g:"#f06fb4", h:"#59b545"},
    corner:[["m", "0,-2 14,-2 8,3 3,8 -2,14 -2,0"], ["h", "5,-3 9,-8 15,-6 11,-1"], ["h", "-3,5 -8,9 -6,15 -1,11"], ["g", "c 0 0 6"], ["m", "c 0 0 2"]],
    side:[["h", "-6,-9 1,-7 1,-2 -3,-3"], ["h", "-6,9 1,7 1,2 -3,3"], ["g", "c -1 0 4"], ["m", "c -1 0 1.5"]],
    crest:[["m", "0,-3 34,-3 40,1 0,3"], ["m", "24,-14 26,-14 26,-2 24,-2"], ["h", "c 25 -13 5"], ["h", "c 25 -20 3.5"], ["m", "13,-9 20,-9 20,-7 13,-7"], ["m", "15,-11 17,-11 17,-2 15,-2"], ["h", "3,-2 12,-8 20,-3 12,1"], ["h", "32,-3 36,-8 41,-7 38,-1"], ["g", "2,-2 10,-15 13,-8 9,-2"], ["g", "0,-20 5,-11 4,-2 0,-1"], ["m", "c 0 -4 2"]],
    base:[["m", "0,-2 24,-2 18,2 8,4 0,4"], ["h", "4,1 14,3 9,8"], ["h", "15,-1 22,1 18,5"], ["g", "c 0 3 5"], ["m", "c 0 3 1.5"]]},
  {k:"sea", n:"Aqua Road", need:["diary"], c:{m:"#d9a441", g:"#f2766b", h:"#2e8fa3"},
    corner:[["m", "0,-2 13,-2 8,3 3,8 -2,13 -2,0"], ["m", "c 0 0 6.5"], ["h", "c 0 0 4"], ["m", "-5,-1 5,-1 5,1 -5,1"]],
    side:[["m", "-6,-10 1,-6 -3,-2"], ["m", "-6,10 1,6 -3,2"], ["m", "c -1 0 5"], ["h", "c -1 0 2.5"]],
    crest:[["h", "0,-26 4,-15 12,-11 26,-8 36,-2 0,2"], ["h", "31,-3 36,-16 41,-1"], ["g", "14,-9 11,-18 14,-20 16,-14 18,-21 21,-20 20,-13 25,-16 26,-13 20,-8"], ["m", "0,-3 38,-3 44,1 0,3"], ["m", "c 12 0 3.5"], ["m", "c 28 0 3.5"], ["m", "0,-9 5,-9 5,-7 1,-7 1,-2 0,-2"]],
    base:[["m", "0,-2 30,-2 24,2 0,3"], ["m", "20,1 32,3 27,5 30,8 22,6 18,3"], ["h", "0,1 18,1 10,7 0,10"], ["m", "4,3 7,3 6,6"], ["m", "11,2 14,2 12,5"]]},
  {k:"clock", n:"Ludibrium clock", need:["day"], c:{m:"#c9a05a", g:"#4fc3e8", h:"#8a6a45"},
    corner:[["m", "-5,-5 9,-5 9,4 4,4 4,9 -5,9"], ["h", "-3,-3 3,-3 3,3 -3,3"], ["g", "0,-3 3,0 0,3 -3,0"]],
    side:[["m", "-3,-9 3,-9 3,9 -3,9"], ["m", "c -2 0 5"], ["h", "c -2 0 2.5"]],
    crest:[...[[13, -14], [20, -17], [27, -14], [31, -7], [9, -7]].map(([x, y]) => ["m", `${x - 2},${y - 2} ${x + 2},${y - 2} ${x + 2},${y + 2} ${x - 2},${y + 2}`]), ["m", "c 20 -4 12"], ["h", "c 20 -4 7.5"], ["m", "c 20 -4 3"], ["m", "0,-4 40,-4 40,2 0,2"], ["h", "33,-2 37,-2 37,0 33,0"], ["m", "0,-15 10,-5 0,5"], ["g", "0,-10 5,-5 0,0"]],
    base:[...[[0, 13], [8, 10], [12, 3]].map(([x, y]) => ["m", `${x - 2},${y - 2} ${x + 2},${y - 2} ${x + 2},${y + 2} ${x - 2},${y + 2}`]), ["m", "c 0 1 11"], ["h", "c 0 1 7"], ["m", "c 0 1 4"], ["g", "c 0 1 2"], ["m", "0,-6 26,-6 26,2 13,2 13,-2 0,-2"]]},
  {k:"bat", n:"Balrog wings", need:["level"], c:{m:"#5d4a86", g:"#ee3b3b", h:"#d9cdb4"},
    corner:[["m", "-8,-10 3,-3 13,-2 7,3 3,7 -2,13 -3,3"], ["h", "3,-3 9,-9 8,-2"]],
    side:[["m", "-8,-10 0,-6 3,0 0,6 -8,10 -4,0"], ["g", "c -1 0 2"]],
    crest:[["m", "8,-2 14,-14 30,-30 34,-20 50,-19 44,-11 52,-4 40,-5 35,0 28,-5 22,0 17,-5"], ["h", "13,-3 28,-27 29,-26 17,-3"], ["h", "19,-3 34,-19 36,-18 23,-3"], ["m", "0,-3 24,-3 30,1 0,3"], ["h", "4,-9 7,-20 13,-26 11,-16 10,-6"], ["m", "0,-11 9,-10 7,-2 3,3 0,3"], ["g", "2,-7 7,-8 5,-5"], ["h", "2,-1 5,-1 3,4"]],
    base:[["m", "0,-2 24,-2 32,5 20,3 14,8 10,4 5,9 0,16"], ["g", "0,-2 5,2 0,8"]]}];
FRAMES.push({k:"shroom", n:"Mushroom parade", need:["mobs"], steps:[
  {n:"Bubbling", c:{m:"#3c86c9"}, corner:[["m", "0,-2 12,-2 7,3 3,7 -2,12 -2,0"], ["b", "c -1 -1 6"], ["p", "c -3 -3 2"], ["b", "c 9 -5 2.6"], ["b", "c -5 9 2.6"]],
    crest:[FR_RAIL(28), ["b", "c 21 -7 3.5"], ["p", "c 20 -8 1.2"], ["b", "c 26 -13 2.2"], ...frBubbling(0, 1, .95)]},
  {n:"Orange Mushroom", c:{m:"#d9822b"}, corner:[["m", "0,-2 13,-2 8,3 3,8 -2,13 -2,0"], ["l", "4,-3 8,-8 13,-6 10,-1"], ["o", "c 0 0 7"], ["y", "c -2 -2 2.4"], ["y", "c 3 3 1.6"]],
    base:[["m", "0,-2 20,-2 14,2 0,3"], ["l", "6,0 16,1 10,6"], ["o", "c 0 2 6 5"], ["y", "c 0 1 2"]],
    crest:[FR_RAIL(36), FR_LEAF(15), ...frBubbling(28, -1, .5), ...frShroom(0, 1, .95, "o")]},
  {n:"Horny Mushroom", c:{m:"#6d8ea8"}, corner:[["m", "0,-2 15,-2 9,3 3,9 -2,15 -2,0"], ["h", "6,-3 13,-10 13,-1"], ["h", "-3,6 -10,13 -1,13"], ["h", "-3,-3 -9,-9 3,-7 -7,3"], ["h", "c 0 0 7"], ["i", "c 0 0 3.6"]],
    side:[["h", "-7,-9 1,-6 1,-2"], ["h", "-7,9 1,6 1,2"], ["h", "-8,0 0,-4 0,4"], ["i", "c 0 0 2.5"]],
    base:[["m", "0,-2 26,-2 19,2 0,3"], ["h", "17,0 23,8 12,3"], ["h", "8,1 11,11 3,4"], ["h", "c 0 2 7 5"], ["i", "c 0 1 3 2"]],
    crest:[FR_RAIL(46), FR_LEAF(17), ...frBubbling(43, -1, .42), ...frShroom(29, 0, .52, "o"), ...frShroom(0, 1, .98, "h")]},
  {n:"Rotten Mushroom", c:{m:"#6b5a78"}, corner:[["m", "0,-2 15,-2 9,3 3,9 -2,15 -2,0"], ["s", "10,-3 15,-3 14,5 12,5"], ["s", "-3,8 -8,13 -6,18 -1,15"], ["r", "c 0 0 8"], ["s", "c -2 -3 2.6"], ["s", "c 3 2 2"]],
    side:[["r", "c -1 0 5 7"], ["s", "c -2 -2 2"], ["s", "c -1 9 2.4"], ["s", "c -1 -9 1.8"]],
    base:[["m", "0,-2 32,-2 25,2 0,3"], ["s", "3,1 27,0 26,7 23,7 22,3 18,3 17,11 14,11 13,4 9,4 8,8 5,8"], ["r", "c 0 2 7 6"], ["s", "c 0 0 2.6"]],
    crest:[FR_RAIL(54), ["s", "c 18 -24 1.8"], ["s", "c 22 -18 1.2"], ...frBubbling(51, -1, .3), ...frShroom(43, 0, .42, "o"), ...frShroom(28, 0, .56, "h"), ...frShroom(0, 1, 1.04, "r")]},
  {n:"Zombie Mushroom", c:{m:"#94785f"}, corner:[["m", "0,-2 18,-2 11,4 4,11 -2,18 -2,0"], ["t", "8,-7 13,-8 15,5 10,6"], ["R", "11,-5 12,-5 13,3 12,3"], ["t", "-7,8 -8,13 5,15 6,10"], ["R", "-5,11 -5,12 3,13 3,12"], ["z", "c 0 0 8"], ["s", "c -2 -2 3"], ["R", "c -2 -2 1.2"]],
    side:[["z", "c -2 0 5 8"], ["t", "-4,-7 1,-7 1,7 -4,7"], ["R", "-2,-5 -1,-5 -1,5 -2,5"], ["R", "-3,-2 0,-2 0,-1 -3,-1"]],
    base:[["m", "0,-2 38,-2 30,3 0,3"], ["t", "24,0 29,-1 30,9 25,10"], ["R", "26,2 28,2 28,7 27,7"], ["z", "c 15 2 7 5"], ["s", "c 15 1 2"], ["z", "c 0 3 9 7"], ["t", "-3,-3 3,-3 3,12 -3,12"], ["R", "0,-1 1,-1 1,10 0,10"], ["R", "0,2 2,2 2,3 0,3"], ["R", "0,6 2,6 2,7 0,7"]],
    crest:[FR_RAIL(56), ...frBubbling(51, -1, .34), ...frShroom(42, 0, .44, "o"), ...frShroom(17, -1, .5, "r"), ...frShroom(29, 0, .56, "h"), ...frShroom(0, 1, 1.1, "z")]}]});
const frameHex = (c, to, p) => "#" + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - p) + parseInt(to.slice(i, i + 2), 16) * p).toString(16).padStart(2, "0")).join("");
/* one piece as SVG: placed with its 0,0 on the spot (style left/top/right/bottom from the caller), sized in --fp per art pixel */
function framePic(f, part, fx, fy){
  const mid = part === "crest" || part === "base", P = [];
  f[part].forEach(([m, d]) => { const c = d[0] === "c" ? d.split(" ").slice(1).map(Number) : null, pts = c ? null : d.split(" ").map(p => p.split(",").map(Number));
    const has = c ? (x, y) => ((x - c[0]) / c[2]) ** 2 + ((y - c[1]) / (c[3] || c[2])) ** 2 <= 1 : (x, y) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) r = !r; return r; };
    P.push({m, has:mid ? (x, y) => has(Math.abs(x), y) : has}); });
  const W = mid ? 56 : 24, H = 36, at = (x, y) => { x = (x + .5) * (fx ? -1 : 1); y = (y + .5) * (fy ? -1 : 1); for (let i = P.length - 1; i >= 0; i--) if (P[i].has(x, y)) return i + 1; return 0; };
  const G = new Map(), g = (x, y) => { const k = x * 100 + y; if (!G.has(k)) G.set(k, at(x, y)); return G.get(k); }, D = {}; let x0 = 99, x1 = -99, y0 = 99, y1 = -99;
  for (let y = -H; y < H; y++) for (let x = -W; x < W; x++){
    const i = g(x, y); let c;
    if (!i){ if (!(g(x + 1, y) || g(x - 1, y) || g(x, y + 1) || g(x, y - 1))) continue; c = "#1c1428"; }
    else { const k = P[i - 1].m, b = f.c[k] || FR_COL[k], up = g(x, y - 1) !== i || g(x - 1, y) !== i, dn = g(x, y + 1) !== i || g(x + 1, y) !== i; c = k < "a" ? b : up && !dn ? frameHex(b, "#ffffff", .5) : dn ? frameHex(b, "#1c1428", .42) : b; }
    D[c] = (D[c] || "") + `M${x} ${y}h1v1h-1z`; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  return `<svg class="fr-${part}${fx ? " fx" : ""}${fy ? " fy" : ""}" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" shape-rendering="crispEdges" style="width:calc(${x1 - x0}*var(--fp));height:calc(${y1 - y0}*var(--fp));margin:calc(${y0}*var(--fp)) 0 0 calc(${x0}*var(--fp))">${Object.entries(D).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join("")}</svg>`;
}
const FRAME_HTML = {}, frameOf = k => FRAMES.find(f => f.k === k);
// how far a border is won: 0 = not yet, 3 (or the last of its steps) = everything on it. Admins have them all
const frameStep = f => { if (MED.admin) return f.steps ? f.steps.length : 3; const r = medalRank(f.need[0]); if (f.steps) return medalVal(medalOf(f.need[0])) ? r + 1 : 0; return f.need[1] ? (r >= f.need[1] ? 3 : 0) : Math.min(3, r); };
function frameHtml(k, step){
  const o = frameOf(k); if (!o || !step) return "";
  const f = o.steps ? o.steps[step - 1] : o, has = (part, n) => f[part] && (o.steps || step >= n);
  return FRAME_HTML[k + step] = FRAME_HTML[k + step] || `<span class="cbframe" aria-hidden="true" style="--fm:${f.c.m};--fl:${frameHex(f.c.m, "#ffffff", .5)};--fd:${frameHex(f.c.m, "#1c1428", .42)}"><i></i>${has("side", 2) ? framePic(f, "side") + framePic(f, "side", 1) : ""}${framePic(f, "corner")}${framePic(f, "corner", 1)}${framePic(f, "corner", 0, 1)}${framePic(f, "corner", 1, 1)}${has("base", 2) ? framePic(f, "base") : ""}${has("crest", 3) ? framePic(f, "crest") : ""}</span>`;
}
