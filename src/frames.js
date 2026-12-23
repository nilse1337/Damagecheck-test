/* ---------- borders around the character block: won with medals, worn through the medals window ----------
   Own pixel art, drawn from shapes: every piece is a list of [material, points] in art pixels, turned into pixels with a dark edge, light and shade (framePic).
   0,0 = the corner or the middle of the rail; crest and base are mirrored left to right, corner and side are flipped for the other sides.
   Materials: m = metal or wood, g and h = the two gem or flower colours. A circle = "c x y r". Everything lies outside the block or on its empty edge
   and never catches a click. FRAMES: need = [medal, rank] that unlocks it;
   only a medal (no rank) = it grows with that medal: Bronze the rail and corners, Silver also the sides and the bottom, Gold also the crest */
const FR_ = {
  star:(x, y) => ["m", `${x},${y - 3} ${x + 1},${y - 1} ${x + 3},${y} ${x + 1},${y + 1} ${x},${y + 3} ${x - 1},${y + 1} ${x - 3},${y} ${x - 1},${y - 1}`]};
const FR_C1 = [["m", "0,-2 12,-2 7,3 3,7 -2,12 -2,0"], ["m", "-7,-7 1,-4 4,0 0,4 -4,1"], ["g", "-3,-3 2,0 0,2"]],
  FR_C2 = [["m", "10,-2 17,-8 16,-1"], ["m", "-2,10 -8,17 -1,16"], ...FR_C1, ["h", "4,-1 9,-1 5,2"], ["h", "-1,4 -1,9 2,5"]],
  FR_C3 = [["m", "6,-3 9,-14 21,-17 14,-10 16,-4 22,-1 6,1"], ["h", "10,-5 12,-11 16,-14 12,-9 13,-4"], ["m", "-3,6 -8,10 -8,21 -5,15 -1,22 1,6"], ...FR_C1],
  FR_S1 = [["m", "-6,0 0,-9 4,0 0,9"], ["g", "-3,0 0,-5 2,0 0,5"]],
  FR_S2 = [["m", "-7,-13 1,-9 1,-4 -3,-6"], ["m", "-7,13 1,9 1,4 -3,6"], ...FR_S1];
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
const frameHex = (c, to, p) => "#" + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - p) + parseInt(to.slice(i, i + 2), 16) * p).toString(16).padStart(2, "0")).join("");
/* one piece as SVG: placed with its 0,0 on the spot (style left/top/right/bottom from the caller), sized in --fp per art pixel */
function framePic(f, part, fx, fy){
  const mid = part === "crest" || part === "base", P = [];
  f[part].forEach(([m, d]) => { const c = d[0] === "c" ? d.split(" ").slice(1).map(Number) : null, pts = c ? null : d.split(" ").map(p => p.split(",").map(Number));
    const has = c ? (x, y) => (x - c[0]) ** 2 + (y - c[1]) ** 2 <= c[2] ** 2 : (x, y) => { let r = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) r = !r; return r; };
    P.push({m, has:mid ? (x, y) => has(Math.abs(x), y) : has}); });
  const W = mid ? 56 : 24, H = 36, at = (x, y) => { x = (x + .5) * (fx ? -1 : 1); y = (y + .5) * (fy ? -1 : 1); for (let i = P.length - 1; i >= 0; i--) if (P[i].has(x, y)) return i + 1; return 0; };
  const G = new Map(), g = (x, y) => { const k = x * 100 + y; if (!G.has(k)) G.set(k, at(x, y)); return G.get(k); }, D = {}; let x0 = 99, x1 = -99, y0 = 99, y1 = -99;
  for (let y = -H; y < H; y++) for (let x = -W; x < W; x++){
    const i = g(x, y); let c;
    if (!i){ if (!(g(x + 1, y) || g(x - 1, y) || g(x, y + 1) || g(x, y - 1))) continue; c = "#1c1428"; }
    else { const b = f.c[P[i - 1].m], up = g(x, y - 1) !== i || g(x - 1, y) !== i, dn = g(x, y + 1) !== i || g(x + 1, y) !== i; c = up && !dn ? frameHex(b, "#ffffff", .5) : dn ? frameHex(b, "#1c1428", .42) : b; }
    D[c] = (D[c] || "") + `M${x} ${y}h1v1h-1z`; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  return `<svg class="fr-${part}${fx ? " fx" : ""}${fy ? " fy" : ""}" viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" shape-rendering="crispEdges" style="width:calc(${x1 - x0}*var(--fp));height:calc(${y1 - y0}*var(--fp));margin:calc(${y0}*var(--fp)) 0 0 calc(${x0}*var(--fp))">${Object.entries(D).map(([c, d]) => `<path fill="${c}" d="${d}"/>`).join("")}</svg>`;
}
const FRAME_HTML = {}, frameOf = k => FRAMES.find(f => f.k === k);
// how far a border is won: 0 = not yet, 3 = everything on it
const frameStep = f => { const r = medalRank(f.need[0]); return f.need[1] ? (r >= f.need[1] ? 3 : 0) : Math.min(3, r); };
function frameHtml(k, step){
  const f = frameOf(k); if (!f || !step) return "";
  return FRAME_HTML[k + step] = FRAME_HTML[k + step] || `<span class="cbframe" aria-hidden="true" style="--fm:${f.c.m};--fl:${frameHex(f.c.m, "#ffffff", .5)};--fd:${frameHex(f.c.m, "#1c1428", .42)}"><i></i>${step > 1 ? framePic(f, "side") + framePic(f, "side", 1) : ""}${framePic(f, "corner")}${framePic(f, "corner", 1)}${framePic(f, "corner", 0, 1)}${framePic(f, "corner", 1, 1)}${step > 1 ? framePic(f, "base") : ""}${step > 2 ? framePic(f, "crest") : ""}</span>`;
}
