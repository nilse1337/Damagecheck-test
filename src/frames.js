/* ---------- borders around the character block: won with medals, worn through the medals window ----------
   The bosses and the places (img) are pictures of the game itself, put together by scripts/build_borders.py: [width, height, lift] of the part on top, then [width, height, drop] of the one below.
   The rest is own pixel art, drawn from shapes: every piece is a list of [material, points] in art pixels, turned into flat pixels with a dark line around it (framePic): no light or dark edges (Niels), light and shade are pieces of their own. Two pixels to a unit.
   0,0 = the corner or the middle of the rail; crest and base are mirrored left to right (not a piece with a 1 behind it), corner and side are flipped for the other sides.
   Materials: the letters = the colours in c. A circle = "c x y r", an oval = "c x y rx ry". Capitals (W, K, R, or one in c) get no dark line of their own. rail = the four sides (FR_RAILS). side and base may be left out. Everything lies outside the block or on its empty edge
   and never catches a click. You choose which one to unlock: one for every 7 achievements (medals.js) */
// a piece moved to x,y, made s times as big and turned (0 = up)
const FR_AT = (x, y, s, turn = 0) => (m, d) => { const c = Math.cos(turn * Math.PI / 180) * s, n = Math.sin(turn * Math.PI / 180) * s, at = (a, b) => [x + a * c - b * n, y + a * n + b * c];
  if (d[0] !== "c") return [m, d.split(" ").map(p => at(...p.split(",").map(Number)).join(",")).join(" ")];
  const [, a, b, r, q] = d.split(" ").map(Number); return [m, `c ${at(a, b).join(" ")} ${r * s} ${(q || r) * s}`]; };
const FR_HEART = (x, y, s, m) => [m, [[0, 5], [-5, 0], [-6, -3], [-3, -5], [0, -3], [3, -5], [6, -3], [5, 0]].map(([a, b]) => `${x + a * s},${y + b * s}`).join(" ")];
// pieces that are not mirrored
const FR_SOLO = L => L.map(([m, d]) => [m, d, 1]);
// a whole mushroom looking at you: o = cap, u = under the cap, w = body, L = light on it
const FR_SHROOM = [["u", "-16,-20 13,-20 14,-13 -14,-13"], ["w", "-11,-18 -5,-22 4,-22 10,-18 12,-12 13,-6 12,0 8,3 -11,3 -16,0 -18,-6 -16,-11"], ["L", "c -7 -5 6 3.8"], ["o", "-19,-24 -17,-28 -11,-31 -4,-34 3,-34 8,-32 12,-27 17,-23 19,-18 17,-13 12,-12 11,-18 4,-23 -7,-23 -13,-20 -14,-15 -17,-17"]];
// the two undead ones: z = cap, x = body, X = light on it
const FR_DEAD = [["u", "-16,-22 14,-22 15,-13 -14,-14"], ["x", "-11,-17 -5,-22 4,-23 10,-19 12,-13 13,-6 12,0 8,3 -11,3 -16,0 -18,-6 -16,-12"], ["X", "c -8 -8 5.5 3.6"], ["z", "-20,-25 -18,-28 -9,-32 -2,-35 5,-35 10,-32 14,-26 19,-22 20,-17 18,-13 13,-12 11,-18 5,-22 -5,-23 -12,-20 -15,-15 -18,-18"]];
const FR_MOUTH = (x, y) => ["K", `${x},${y} ${x + 1},${y} ${x + 1},${y + 1} ${x + 2},${y + 1} ${x + 3},${y} ${x + 4},${y} ${x + 5},${y + 1} ${x + 5},${y} ${x + 6},${y} ${x + 6},${y + 2} ${x + 4},${y + 2} ${x + 3},${y + 1} ${x + 2},${y + 2} ${x},${y + 2}`];
const FR_GLIT = (x, y, s = 1, m = "g") => [[m, `${x},${y - 4 * s} ${x + s},${y - s} ${x + 4 * s},${y} ${x + s},${y + s} ${x},${y + 4 * s} ${x - s},${y + s} ${x - 4 * s},${y} ${x - s},${y - s}`], ["W", `c ${x} ${y} ${.9 * s}`]];
/* ---- the shiny ones, after the example Niels sent: a thin gleaming rail (the example's look goes before the flat colours above), leaves and curls on the corners, one small emblem on top ---- */
// a leaf (or crystal, or feather) h long, pointing up. t = its colours: the leaf, light side, dark side, gleam
const frLeaf = (x, y, h, turn = 0, t = "aBDW", w = h * .3) => [[t[0], [0, 0, .7, .13, 1, .36, .84, .48, .98, .57, .52, .82, 0, 1, -.55, .8, -1, .55, -.84, .46, -1, .34, -.7, .12]], [t[1], [0, .08, 0, .9, -.4, .77, -.74, .53, -.6, .45, -.74, .33, -.45, .14]], [t[2], [.16, .05, .6, .17, .82, .37, .6, .5, .3, .4, .3, .72, .12, .78]], [t[3], [-.4, .7, -.14, .78, -.2, .52, -.5, .46]]]
  .map(([m, p]) => FR_AT(x, y, 1, turn)(m, p.reduce((s, v, i) => i % 2 ? `${s},${-v * h}` : `${s} ${v * w}`, "").trim()));
// leaves fanned out from x,y: [turn, length, colours] each
const frFan = (x, y, L) => L.flatMap(([a, h, t]) => frLeaf(x + 2 * Math.sin(a * Math.PI / 180), y - 2 * Math.cos(a * Math.PI / 180), h, a, t));
// a curl or bud: t = colour, light, dark
const frBud = (x, y, r, t = "aBD") => [[t[0], `c ${x} ${y} ${r}`], [t[1], `c ${x - r * .15} ${y - r * .2} ${r * .72}`], [t[2], `c ${x + r * .1} ${y + r * .1} ${r * .5}`], [t[1], `c ${x} ${y} ${r * .22}`]];
// a wide curl like a fern or a wave: a thick ring that opens to one side
const frCurl = (x, y, r, turn = 0, t = "aBD", s = 1) => { const arc = (a, b, R, q, n = 14) => { const P = []; for (let i = 0; i <= n; i++) P.push([R(i / n), a + (b - a) * i / n]); for (let i = n; i >= 0; i--) P.push([R(i / n) - q(i / n), a + (b - a) * i / n]); return P.map(([k, g]) => `${k * Math.sin(g) * s},${-k * Math.cos(g)}`).join(" "); };
  const R = u => r * (1 - .62 * u), q = u => r * (.2 + .34 * Math.sin(Math.PI * Math.min(1, u * .8 + .12)));
  return [[t[0], arc(-2.2, 4.6, R, q)], [t[1], arc(-1.9, 3.2, u => R(u) - r * .07, u => q(u) * .36)], [t[2], arc(-1.7, 3.4, u => R(u) - q(u) * .72, u => q(u) * .24)]].map(([m, d]) => FR_AT(x, y, 1, turn)(m, d)); };
// a maple leaf of five leaves on a stem
const frMaple = (x, y, h, turn = 0, t = "aBDW") => [[-98, .52], [98, .52], [-50, .82], [50, .82], [0, 1]].flatMap(([a, k]) => frLeaf(0, 0, h * k, a, t, h * k * .29)).concat([[t[2], `${-h * .03},0 ${h * .03},0 ${h * .05},${h * .3} ${-h * .05},${h * .3}`]]).map(([m, d]) => FR_AT(x, y, 1, turn)(m, d));
// a wing growing to the right from 0,0: w = feathers, S = shade
const frWing = (x, y, s, turn = 0) => [[-1, 25, 86], [-4, 30, 74], [-7, 32, 62], [-10, 31, 49]].flatMap(([b, h, a]) => [["w", `-3.4,0 3.4,0 4.2,${-h * .55} 3.6,${-h * .84} 1,${-h} -1.6,${-h * .93} -3.4,${-h * .7}`], ["S", `1.4,0 3.4,0 4.2,${-h * .55} 3.6,${-h * .84} 1.6,${-h * .95} 2.2,${-h * .6}`]].map(([m, d]) => FR_AT(3, b, 1, a)(m, d)))
  .concat([["w", "-1,1 -1,-15 4,-20 10,-20 14,-16 15,-10 13,-4 8,1"], ["S", "2,.6 8,.6 12.6,-4 14.4,-10 11.6,-6 7,-3"]]).map(([m, d]) => FR_AT(x, y, s, turn)(m, d));
// a cloud
const frPuff = (x, y, s, t = "wS") => [[t[0], -6, 0, 4], [t[0], 6, .4, 3.6], [t[0], 0, -3, 5.4], [t[1], 1, 1.6, 4], [t[1], -5, 1.6, 2.4], [t[1], 6, 1.8, 2]].map(([m, a, b, r]) => [m, `c ${x + a * s} ${y + b * s} ${r * s} ${r * s * .8}`]);
/* the cut stones, about 26 high round 0,0. a = the stone and its line, A = middle, B = light, D = dark; s, S = the metal round it */
const FR_CUT = {
  round:[["s", "c 0 0 14"], ["S", "c -.7 -.7 12.8"], ["a", "c 0 0 11.6"], ["D", "c .6 .8 10.4"], ["A", "c -1 -1.2 9.4"], ["B", "c -2.4 -3 5.6"], ["W", "c -4 -4.6 2.6 2.2"], ["B", "1,8.6 5,7 8,3 8.6,4.6 6,8 2,9.8"]],
  opal:[["s", "c 0 0 14"], ["W", "c -.7 -.7 12.8"], ["a", "c 0 0 11.4"], ["V", "c 0 0 10.4"], ["P", "-2,-10 4,-9.4 9,-5 10,1 8,6 4,9 2,4 5,-1 2,-6"], ["O", "1,-10 6,-8.4 9,-4.4 6,-5 3,-7"], ["Y", "3,6 7,5 4,9 0,10 -2,8"], ["G", "-10,-1 -6,-3 -1,-1 0,4 -3,8 -7,7 -10,3"], ["A", "-8,-6 -2,-7 1,-3 -4,-2 -9,-1"], ["W", "c -4.4 -5 3 2.6"], ["W", "c 5 5.6 1"]],
  tall:[["a", "0,-18 8.6,-9 8.6,5 0,15 -8.6,5 -8.6,-9"], ["A", "-7.8,-8.4 -3,-7 -3,8 0,13.6 -7.8,4.6"], ["B", "-3,-7 3,-7 3,8 0,13 -3,8"], ["D", "3,-7 7.8,-8.4 7.8,4.6 0,13.6 3,8"], ["B", "0,-17 -7.6,-9.2 -3,-7.6"], ["W", "0,-17 .6,-7.6 -3,-7.6"], ["A", "0,-17 7.6,-9.2 .6,-7.6"], ["W", "-7.8,-8.6 -3,-7.4 7.8,-8.6 7.8,-7.8 3,-6.6 -3,-6.6 -7.8,-7.8"], ["W", "-6.6,-5 -5,-4.6 -5,3 -6.6,1"], ["W", "-1.8,-5 -.6,-5 -1.4,4"]],
  octa:[["a", "0,-15 13,-2 0,15 -13,-2"], ["B", "0,-14 -12,-2.4 -5,-2.4"], ["W", "0,-14 1,-2.4 -5,-2.4"], ["A", "0,-14 6,-2.4 1,-2.4"], ["D", "0,-14 12,-2.4 6,-2.4"], ["A", "-12,-1.6 -5,-1.6 0,13.6"], ["B", "-5,-1.6 5,-1.6 0,13.6"], ["D", "5,-1.6 12,-1.6 0,13.6"], ["W", "-12.4,-2.4 12.4,-2.4 12.4,-1.6 -12.4,-1.6"], ["W", "-3,0 -1,0 -1,7"]],
  step:[["a", "-6,-14 6,-14 11,-9 11,6 0,14 -11,6 -11,-9"], ["B", "-5.6,-13 5.6,-13 3.6,-8 -3.6,-8"], ["A", "-6.4,-13 -10,-9 -10,5.4 -6,4 -6,-6 -4,-8"], ["D", "6.4,-13 10,-9 10,5.4 6,4 6,-6 4,-8"], ["D", "-10,6 -6,4.4 0,8 6,4.4 10,6 0,13"], ["A", "-9,6.6 -6,5 0,8.6 0,12.4"], ["B", "-4,-7 4,-7 5,-5 5,3 0,6.6 -5,3 -5,-5"], ["A", "0,-7 4,-7 5,-5 5,3 0,6.6"], ["W", "-5.6,-12.4 -1,-12.4 -4,-8.6"], ["W", "-9.4,-8 -7.4,-9.6 -7.4,-1 -9.4,1"], ["W", "-3.6,-5.6 -1.6,-5.6 -3.6,-1"]],
  octo:[["s", "c 0 0 14"], ["S", "c -.7 -.7 12.8"], ["a", "-4.6,-11 4.6,-11 11,-4.6 11,4.6 4.6,11 -4.6,11 -11,4.6 -11,-4.6"], ["B", "-4,-10.4 4,-10.4 3,-6 -3,-6"], ["W", "-4.8,-10 -10,-4.8 -6,-3 -3,-6"], ["A", "4.8,-10 10,-4.8 6,-3 3,-6"], ["B", "-10.4,-4 -10.4,4 -6,3 -6,-3"], ["D", "10.4,-4 10.4,4 6,3 6,-3"], ["A", "-10,4.8 -4.8,10 -3,6 -6,3"], ["D", "10,4.8 4.8,10 3,6 6,3"], ["D", "-4,10.4 4,10.4 3,6 -3,6"], ["A", "-3,-6 3,-6 6,-3 6,3 3,6 -3,6 -6,3 -6,-3"], ["B", "-3,-6 3,-6 -6,3 -6,-3"], ["W", "-3,-4.6 0,-4.6 -4.6,0 -4.6,-3"]],
  brill:[["a", "-8,-12 8,-12 14,-5 0,14 -14,-5"], ["W", "-7.6,-11.2 -3,-11.2 -5.6,-5.4 -12.6,-5.4"], ["B", "-3,-11.2 3,-11.2 5.4,-5.4 -5.4,-5.4"], ["D", "3,-11.2 7.6,-11.2 12.6,-5.4 5.6,-5.4"], ["A", "3.6,-11.2 7.4,-11.2 5.8,-6.4"], ["B", "-12.6,-4.6 -5.6,-4.6 -.6,12"], ["A", "-5.4,-4.6 5.4,-4.6 0,12.6"], ["D", "5.6,-4.6 12.6,-4.6 .6,12"], ["W", "-4.6,-3.8 -2,-3.8 -1,5"], ["W", "-10,-4 -8,-4 -4,3"]]};
const frGem = (cut, x, y, s = 1) => FR_SOLO(FR_CUT[cut].map(([m, d]) => FR_AT(x, y, s)(m, d)));
const FR_FAN = [[44, 11], [-134, 11], [8, 15], [-98, 15], [-45, 22]];   // the leaves of a corner, small ones first
// a corner: leaves, and a bud where each rail starts. big, small = colours of the leaves, bud = of the buds
const frCorner = (big = "aBDW", small = big, bud = big, L = FR_FAN) => [...frFan(0, 0, L.map(([a, h], i) => [a, h, i > 1 ? big : small])), ...frBud(8, -.6, 3.4, bud), ...frBud(-.6, 8, 3.4, bud), ...frBud(-.6, -.6, 3.6, bud)];
// a jewel: its stone between leaves or wings (e), c = the colours of the stone, y Y O = the second leaf
const frJewel = (k, n, cut, e, c, more = {}) => { const s2 = more.y ? "yYOW" : "aBDW";
  return {k, n, rail:["shine", {s:c.a, S:c.b, D:c.d}], c:{A:c.a, B:c.b, D:c.d, s:c.a, S:c.b, ...c, ...more},
    corner:frCorner("aBDW", s2, "aBD"),
    crest:[...(e === "wings" ? frWing(11, -1, .82) : frFan(9, 0, e.map(([a, h, t]) => [a, h, t ? s2 : "aBDW"]))), ...frGem(cut, 0, cut === "tall" ? -14 : -12.5, 1.12)]}; };
// a cherry blossom r big: five notched petals round a yellow heart
const frBlossom = (x, y, r, turn = 0) => [...[144, 216, 72, 288, 0].flatMap(a => [["p", "0,0 .36,-.24 .5,-.6 .36,-.92 .14,-1.02 0,-.88 -.14,-1.02 -.36,-.92 -.5,-.6 -.36,-.24"], ["P", "-.06,-.34 -.02,-.8 -.16,-.9 -.32,-.82 -.42,-.58 -.3,-.36"], ["Q", ".1,-.2 .3,-.28 .44,-.58 .34,-.84 .3,-.52"], ["E", "-.05,0 -.03,-.44 .03,-.44 .05,0"]].map(([m, d]) => FR_AT(0, 0, r, a)(m, d))), ["E", `c 0 0 ${r * .19}`], ["y", `c 0 0 ${r * .14}`]].map(([m, d]) => FR_AT(x, y, 1, turn)(m, d));
/* the monsters, whole, looking at you. Q = shade on the body, P and I = shade and light on the cap */
const FR_SHADE = [["Q", "7,-17 10,-17 11.6,-12 12.4,-6 11.4,-1 7.6,2.2 -6,2.2 2,0 7,-5 8,-11"], ["P", "-17,-19 -13,-23 -7,-26 4,-26 10,-22 16,-15 14,-13.4 11.6,-18 4.6,-22.4 -6,-23 -12.6,-20 -14.6,-16"], ["I", "-14.5,-27 -10,-30 -4,-33 1,-33 -4,-31 -10,-28 -15,-24"]];
const FR_MOB = {
  slime:[["a", "3,-29 4,-33 7,-35 12,-35 15,-33 17,-28 18,-18 20,-9 23,-7 23,-5 19,-7 17,-17 16,-27 14,-32 11,-33.5 8,-33.5 6,-32 5,-28"], ["g", "c 23 -7 3"], ["W", "c 22 -8 1"], ["g", "4,-31 6,-27 10,-22 15,-19 19,-12 18,-4 12,2 6,3 -7,3 -15,-1 -19,-7 -18,-14 -14,-19 -4,-22 1,-26"], ["G", "4,-27 8,-20 14,-15 15,-8 12,-2 5,0 -8,0 -14,-4 -16,-10 -13,-16 -4,-19 1,-23"], ["D", "3,-21 6,-15 4,-6 -4,-3 -11,-5 -13,-10 -10,-15 -3,-17"], ["L", "c 2 -.6 8 1.4"], ["W", "c 12 -15 3.2 2.8"], ["W", "c 13 -8 1.4"],
    ["K", "c -11 -12 3"], ["Y", "-12,-14 -11,-14 -11,-12 -9,-12 -9,-11 -11,-11 -11,-9 -12,-9 -12,-11 -14,-11 -14,-12 -12,-12"], ["K", "c 3 -11 3"], ["Y", "2,-13 3,-13 3,-11 5,-11 5,-10 3,-10 3,-8 2,-8 2,-10 0,-10 0,-11 2,-11"], ["K", "-7,-9 -6,-9 -6,-8 -3,-8 -3,-9 -2,-9 -2,-8 -3,-7 -6,-7 -7,-8"]],
  orange:[...FR_SHROOM, ...FR_SHADE, ["Y", "c 5 -29 4.2 2.8"], ["Y", "c -10 -29 2.4 1.6"], ["Y", "c -16 -24 1.8 2.2"], ["Y", "c 14.5 -22 2.4 2"], ["Y", "c 15 -15 1.6"], ["Y", "c -5 -25.4 2 1.2"], ["K", "c -8 -14 1.7"], ["K", "c 4 -14 1.7"], FR_MOUTH(-5, -13)],
  horny:[["d", "-14,-19 12,-17 12,-12 -14,-12"], ["w", "9,-11 17,-8 16,-5 9,-6"], ["w", "-10,-10 -17,-8 -16,-5 -10,-6"], ["w", "-11,-17 -6,-20 6,-19 11,-14 13,-6 11,1 7,3 -8,3 -12,1 -14,-6"], ["Q", "6,-16 9.6,-14 12,-6 10.4,.4 7,2.2 -6,2.2 2,0 7,-6"], ["L", "c -3 -3 6 3.4"], ["h", "-16,-25 -15,-32 -9,-28"], ["h", "-9,-29 -7,-35 -2,-32"], ["h", "8,-31 13,-34 13,-26"], ["h", "13,-26 19,-28 18,-19"], ["h", "-19,-22 -16,-26 -10,-29 -4,-34 4,-35 10,-31 16,-23 19,-19 17,-15 0,-17 -16,-19"],
    ["P", "5,-33 9,-30 15,-23 17,-19.5 9,-19 3,-22 8,-25"], ["I", "-14,-25.6 -9,-28 -3,-33 1,-33.6 -4,-29 -9,-26"], ["d", "-7,-25 -3,-32 1,-24 -3,-26"], ["d", "4,-21 8,-28 12,-19 8,-22"], ["i", "-20,-22 -16,-25 -6,-25 2,-22 9,-18 16,-18 20,-20 19,-14 9,-14 0,-18 -10,-19 -14,-14 -19,-17"], ["J", "-17,-17 -13.6,-20 -9,-20.6 1,-19.6 10,-15.6 18.4,-16.6 18,-14.6 9,-14.6 0,-18.6 -10,-19.6 -14,-15"],
    ["K", "c -7 -13 1.3 2"], ["K", "c 1 -13 1.3 2"], ["K", "-5,-11 -4,-11 -4,-10 -2,-10 -2,-11 -1,-11 -1,-8 -2,-7 -4,-7 -5,-8"], ["F", "-4,-9 -2,-9 -2,-8 -4,-8"]],
  rotten:[["b", "c -15 -29 2.4 5"], ["b", "c -10 -32 2.6 4.4"], ["b", "c -4 -33.6 3 3.4"], ...FR_DEAD, ...FR_SHADE, ["b", "c -10.5 -30.5 2.4 2.4"], ["b", "c -15 -27 2 2.2"], ["g", "8,-26 12,-28 13,-25 16,-24 18,-21 16,-16 14,-14 13,-17 14,-20 11,-20 10,-23"], ["N", "c 7 -5 2.4 4"], ["N", "c 3 -8.5 1.4"], ["N", "c -13 -4 2 1.6"],
    ["t", "-8,-31 1,-31 0,-25 -1,-23 -3,-15 -12,-15 -9,-20 -9,-25"], ["R", "-6,-29 -1,-29 -1,-28 -3,-28 -4,-26 -2,-26 -3,-24 -5,-24 -5,-22 -3,-22 -4,-20 -6,-20 -7,-17 -8,-17 -7,-21 -9,-19 -9,-20 -6,-23 -6,-25 -4,-26 -6,-26 -5,-28"], ["K", "c 4 -15 2.4"], ["E", "c 4.4 -15 1.5"], ["O", "-4,-14 -1,-14 -1,-11 -4,-11"]],
  zombie:[...FR_DEAD, ...FR_SHADE, ["T", "4,-32.6 9,-30.6 11,-27 8,-29 6,-28 5,-30 2,-31"], ["t", "-8,-31 1,-31 -3,-15 -12,-15"], ["R", "-6,-29 -1,-29 -1,-28 -3,-28 -4,-26 -2,-26 -3,-24 -5,-24 -5,-22 -3,-22 -4,-20 -6,-20 -7,-17 -8,-17 -7,-21 -9,-19 -9,-20 -6,-23 -6,-25 -4,-26 -6,-26 -5,-28"], ["K", "c 4 -15 2.4"], ["E", "c 4.4 -15 1.5"], ["K", "-2,-13 0,-13 0,-12 -2,-12"]]};
// the monster in the middle with a small one on each side
const FR_TRIO = k => [...FR_MOB[k].map(([m, d]) => FR_AT(35, .4, .56)(m, d)), ...FR_SOLO(FR_MOB[k])];
const FR_CAP = [["w", "c 2 2 6.4"], ["o", "7,-7 8,-3 -3,8 -7,7 -11,3 -12,-4 -9,-9 -4,-12 3,-11"], ["P", "6.4,-6 7,-3 -3,7 -6.4,6 -4,3 3,-4"], ["I", "-10,-4 -8,-8 -4,-10.6 -2,-10 -6,-7 -9,-2"]];
const FRAMES = [
  {k:"bronze", n:"Maple leaf", rail:["shine", {s:"#e07a1c", S:"#ffc75a", D:"#a8480e"}], c:{a:"#ee4a1c", B:"#ff8038", D:"#b8260e", W:"#ffb878", y:"#ee9a1e", Y:"#ffd052", O:"#b8600e", H:"#fff0a0"},
    corner:[...frFan(0, 0, [[40, 9, "yYOH"], [-130, 9, "yYOH"]]), ...frLeaf(13, -3, 10, 28, "aBDW"), ...frLeaf(-3, 13, 10, -118, "aBDW"), ...frMaple(-1.4, -1.4, 17, -45), ...frBud(8, -.6, 3, "yYO"), ...frBud(-.6, 8, 3, "yYO")],
    crest:[...frFan(9, 0, [[86, 24, "yYOH"], [70, 25, "yYOH"], [50, 22, "yYOH"], [100, 14, "yYOH"]]), ...FR_SOLO(frMaple(0, -8, 27))]},
  {k:"silver", n:"Silver wings", rail:["shine", {s:"#9db4dc", S:"#eef5ff", D:"#5f7ab0"}], c:{a:"#c3d3f0", B:"#f2f7ff", D:"#8aa2d0", W:"#ffffff", w:"#eef3ff", S:"#a9bce4", m:"#aebbd6", H:"#f4f8ff", M:"#7484a8", g:"#3f86dc", G:"#8fd0ff", C:"#d8f2ff", r:"#e0281c", X:"#ff6a48", E:"#a01410"},
    corner:frCorner("aBDW", "aBDW", "gGD"),
    crest:[...frWing(11, -2, 1.02), ["m", "0,-34 5,-31 13,-31 14,-30 13.6,-14 10,-5 4,1 0,3"], ["H", "0,-33 5,-30 13,-30 12.8,-28.6 4.6,-28.6 0,-31.4"], ["M", "13,-28 12.6,-14 9.4,-6 3.6,0 0,2 0,.4 3,-1.4 8,-7 11,-14.6 11.4,-28"], ["g", "0,-29 4,-27 10,-27 10,-14.6 7.4,-8 3,-2.6 0,-1"], ["G", "0,-27.6 3.6,-25.8 8.6,-25.8 8.6,-14.6 6.4,-9 2.6,-4 0,-2.6"], ["C", "-8.4,-25.6 -3.6,-25.6 0,-27.4 0,-15 -8.4,-15", 1], ["C", "0,-15 6.4,-15 6,-9 2.6,-4.4 0,-3", 1], ...FR_SOLO(frMaple(0, -11.4, 9.4, 0, "RXER"))]},
  {k:"gold", n:"Golden crown", rail:["shine", {s:"#f2a80e", S:"#ffe886", D:"#b8640a"}], c:{y:"#f6b418", Y:"#ffe26a", O:"#c4700c", H:"#fffbd0", v:"#b01c24", V:"#e04a3c", a:"#d8341c", B:"#ff8450", D:"#8c1410", W:"#ffe8d0"},
    corner:[...frFan(0, 0, [[34, 8, "yYOH"], [-124, 8, "yYOH"]]), ...frCurl(12, -7, 5.4, 60, "yYO", -1), ...frCurl(-7, 12, 5.4, -150, "yYO"), ...frFan(-2, -2, [[-45, 17, "yYOH"]]), ...frCurl(-5, -5, 8, -45, "yYO"), ...frBud(6, -.4, 3, "yYO"), ...frBud(-.4, 6, 3, "yYO")],
    base:[...frCurl(9, 3, 5, 150, "yYO"), ...frLeaf(12, 2, 14, 96, "yYOH"), ...FR_SOLO(frBud(0, 1, 3.6, "aBD"))],
    crest:[...frFan(14, 0, [[84, 22, "yYOH"], [66, 24, "aBDW"], [46, 20, "yYOH"], [96, 13, "aBDW"]]), ["v", "0,-22 6,-20 13,-19 14,-8 0,-8"], ["V", "3,-19 7,-18.6 6,-10 3,-10"], ["y", "0,-27 2,-26 6,-16 9,-14 13,-18 16,-23 18,-24 18,-22 16,-6 0,-6"], ["Y", "0,-25 1.4,-24 5,-15 5,-9 0,-9"], ["O", "11,-13.6 16.6,-21 15,-8 9,-8"], ["H", "-2.4,-19 -1,-23 -1,-12 -3,-11", 1], ["y", "0,-8 17,-9 17,1 0,3"], ["Y", "0,-7 16.4,-8 16.4,-6 0,-5"], ["O", "0,.6 16.4,-1 16.4,.4 0,2"], ["y", "c 0 -29 3.6"], ["Y", "c 0 -29.4 2.6"], ["H", "-2,-31 -.4,-31 -.4,-29.4 -2,-29.4", 1], ["y", "c 18 -25.4 3"], ["Y", "c 17.8 -25.8 2.2"], ["a", "0,-7.6 3.4,-3 0,1.6"], ["B", "0,-6.4 2.4,-3 0,-2.6"], ["D", "0,0 2.2,-2.4 0,-2.4"], ["a", "8,-3.2 9.8,-5.4 11.6,-3.2 9.8,-1"], ["B", "8.8,-3.4 9.8,-4.6 9.8,-3.4"]]},
  {k:"diamond", n:"Diamond king", rail:["shine", {s:"#36c0e8", S:"#c8f8ff", D:"#1580b4"}], c:{a:"#6fdcf4", B:"#c9f8ff", D:"#2a9cc8", W:"#ffffff", w:"#eef6ff", S:"#a9c4ea", y:"#f2b32a", Y:"#ffe88a", O:"#b8700e", b:"#2f9ed8", C:"#1a68b0"},
    corner:[...frFan(0, 0, FR_FAN.map(([a, h]) => [a, h, "aBDW"])), ["y", "9,-4 11,-1 9,2 3,2 1,4 2,9 -1,11 -4,9 -3,3 0,-1 3,-3"], ["Y", "8.6,-3 9.6,-1 3,0 -1,4 -1.6,9 -3,8.6 -2,3 1,0 4,-2"], ...frBud(-.6, -.6, 3.6, "yYO")],
    crest:[...frWing(15, -2, .96), ["b", "0,-14 5,-13 15,-17 15,-6 0,-6"], ["a", "3,-8 5,-16 8,-12 13,-15 17,-24 18.6,-24 17,-6 3,-6"], ["B", "4,-9 5.4,-14 8,-10.6 12,-12 16.6,-21 14,-9"], ["y", "0,-8 17,-9 17,1 0,3"], ["C", "0,-5.6 16,-6.6 16,-1.4 0,.4"], ["b", "3,-5 14,-5.8 14,-2.4 3,-1"], ["Y", "0,-7.4 16.4,-8.4 16.4,-7.6 0,-6.6"], ["y", "c 18 -25.4 2.6"], ["B", "c 18 -25.6 1.8"], ["y", "c 9.6 -19 2.2"], ["W", "c 9.6 -19.2 1.3"], ["y", "9,-17 10.2,-17 10.2,-12 9,-12"], ...frLeaf(0, -6, 23, 0, "aBDW", 6.6).map(p => [...p, 1]), ["y", "c 0 -30.6 3.2"], ["B", "c 0 -30.8 2.3"], ["W", "-1.6,-32.4 0,-32.4 0,-31 -1.6,-31", 1], ["y", "0,-6.6 3.6,-3 0,2"], ["Y", "0,-5 2,-3 0,-1"], ...FR_GLIT(28, -31, .7, "W"), ...FR_GLIT(51, -21, .6, "W")]},
  {k:"garden", n:"Henesys", img:[276, 113, 10]},
  {k:"sea", n:"Aqua Road", img:[234, 82, 8]},
  {k:"clock", n:"Ludibrium clock", img:[230, 91, 6]},
  {k:"bat", n:"Balrog", img:[162, 94, 10]},
  /* the Slime and four mushrooms: the whole border in the monster's colours, made of what makes it that monster */
  {k:"slime", n:"Slime", rail:["grass", {d:"#7a5a34", s:"#a07c4a", S:"#c8a468", g:"#3cb83c", G:"#a8f060", E:"#1c7a38"}], c:{m:"#1c9a58", g:"#7cf03c", a:"#3aa82a", t:"#1fae66", y:"#c9b04a", G:"#38d416", D:"#22b010", Y:"#ffee2a", L:"#c8ff8a", T:"#5fdc9a"},
    corner:[["y", "8,-3 12,-5 21,-6 17,-1 11,1"], ["t", "6,-5 11,-9 24,-11 20,-5 12,-3"], ["T", "11,-8 21,-9.6 17,-8 12,-7"], ["y", "-3,8 -5,12 -6,21 -1,17 1,11"], ["t", "-5,6 -9,11 -11,24 -5,20 -3,12"], ["T", "-8,11 -9.6,21 -8,17 -7,12"], ["g", "-15,-15 -4,-12 5,-9 9,-2 8,4 4,8 -2,9 -9,5 -12,-4"], ["G", "c -1 -1 6.6"], ["D", "c 1 1 4"], ["W", "c -5 -5 1.9"], ["W", "c 3.5 -4.5 .9"]],
    side:[["y", "1,-10 -5,-9 -10,-11 -6,-7 1,-6"], ["t", "1,-15 -7,-15 -12,-12 -5,-9 1,-10"], ["T", "-1,-14 -7,-14 -9.6,-12 -4,-13"], ["g", "-3,-6 -1,-1 3,3 3,9 0,12 -7,12 -11,8 -9,3 -5,0"], ["G", "c -4 7 5 3.8"], ["D", "c -3 7 3 2.4"], ["W", "c -7 5 1.3"], ["K", "c -1 7 1"], ["K", "c -5 8 1"]],
    crest:[...FR_TRIO("slime").slice(0, 1), ["y", "22,-1 28,2 40,3 50,2 54,-2"], ["t", "18,-3 26,-5 48,-6 56,-5 50,0 38,2 26,1"], ["T", "24,-3.6 48,-4.6 53,-4 40,-2.6"], ...FR_TRIO("slime").slice(1).map(([m, d, o]) => o ? [m, d, o] : FR_AT(0, -3, 1)(m, d))],
    base:[["y", "16,0 24,4 32,4 38,-1"], ["t", "13,-3 40,-3 34,1 24,2 16,1"], ["T", "17,-1.6 35,-1.6 30,-.4 20,-.2"], ["g", "0,-3 14,-3 12,1 11,6 9,7 8,3 5,3 4,10 2,13 0,13"], ["G", "0,-1 10,-1 7,1 3,2 2,9 0,10"], ["W", "c 0 2 1.4"], ["g", "c 9 11 1.6"], ["g", "c 27 9 1.8"]]},
  {k:"orange", n:"Orange Mushroom", rail:["grass", {d:"#8e5a30", s:"#b9824a", S:"#dcae74", g:"#5aae30", G:"#a8e050", E:"#347a24"}], c:{m:"#c9762c", o:"#ff9016", P:"#dd5f08", I:"#ffbe5c", w:"#f3ead2", Q:"#cfc09c", u:"#8d8266", l:"#4fae3a", V:"#8fe05a", Y:"#ffe21a", L:"#fffaf0", p:"#ff9ec4"},
    corner:[["l", "9,-3 9,-7 12,-5 13,-10 16,-6 19,-10 20,-5 24,-6 22,-1 9,1"], ["V", "11,-2 13,-7 15,-3 18,-7 19,-3 21,-3 20,-1 11,-1"], ["l", "-3,9 -7,9 -5,12 -10,13 -6,16 -10,19 -5,20 -6,24 -1,22 1,9"], ["V", "-2,11 -7,13 -3,15 -7,18 -3,19 -3,21 -1,20 -1,11"], ...FR_CAP, ["Y", "c -5 -5 3"], ["Y", "c 2.5 -7.5 1.8"], ["Y", "c -7.5 2.5 1.8"]],
    side:[["l", "1,-16 -3,-15 -8,-17 -6,-13 -11,-12 -7,-9 1,-8"], ["V", "0,-14 -6,-14 -4,-12 -8,-11 0,-10"], ["l", "1,16 -3,15 -8,17 -6,13 -11,12 -7,9 1,8"], ["V", "0,14 -6,14 -4,12 -8,11 0,10"], ...FR_MOB.orange.map(([m, d]) => FR_AT(-3, 8, .46)(m, d))],
    crest:[["l", "18,-2 19,-7 22,-4 24,-9 26,-4 30,-6 30,-1"], ["l", "42,-2 44,-8 47,-4 51,-7 52,1 42,1"], ["V", "44,-2 45,-5 47,-2 50,-4 50,-1"], ...FR_TRIO("orange")],
    base:[["l", "11,-3 34,-3 31,3 28,1 26,7 23,2 20,8 17,2 14,4"], ["V", "13,-1.6 31,-1.6 28,-.4 25,2 22,0 19,3 17,0"], ["o", "0,-3 13,-3 15,1 12,5 7,3 0,3"], ["P", "0,1 13,0 12,4 7,2 0,2"], ["w", "0,3 7,3 8,8 5,12 0,13"], ["Y", "c 0 -.6 3.4 1.6"], ["Y", "c 10 0 1.7"]]},
  {k:"horny", n:"Horny Mushroom", rail:["rock", {s:"#6c86a4", S:"#a4bcd4", D:"#445a78", d:"#445a78"}], c:{m:"#58799a", h:"#6d93b3", P:"#44678a", I:"#9cc0d8", d:"#34526f", i:"#d3e6f2", J:"#93b4cc", w:"#e9dfc0", Q:"#bcae88", L:"#fffaf0", F:"#ff9d9d"},
    corner:[["h", "8,-3 11,-12 15,-3"], ["P", "11.6,-9 14,-3.6 11.6,-3.6"], ["h", "16,-2 21,-10 23,0 16,1"], ["h", "-3,8 -12,11 -3,15"], ["P", "-9,11.6 -3.6,14 -3.6,11.6"], ["h", "-2,16 -10,21 0,23 1,16"], ["h", "-17,-17 -2,-11 -11,-2"], ["I", "-14,-14 -5,-10.4 -9,-9"], ["h", "0,-9 4,-18 8,-7"], ["P", "4.4,-14 7,-7 4.4,-7"], ["h", "-9,0 -18,4 -7,8"], ["P", "-14,4.4 -7,7 -7,4.4"], ["i", "c -1 -1 9"], ["J", "c 0 0 7.4"], ["h", "c -1 -1 6.4"], ["P", "c 0 0 5"], ["h", "c -1.4 -1.4 4.4"], ["I", "c -2.6 -2.6 1.8"]],
    side:[["h", "0,-15 -11,-14 -2,-7"], ["P", "-1,-9 -7,-13 -1,-13"], ["h", "0,15 -11,14 -2,7"], ["h", "-3,-5 -14,0 -3,5"], ["P", "-4,4 -11,.4 -4,.4"], ["h", "c -2 0 5 7"], ["I", "c -3 -2 2.4 3.4"], ["i", "0,-9 3,-6 3,6 0,9 -1,0"]],
    crest:[["h", "44,-2 51,-10 52,1"], ["h", "19,-2 24,-9 27,-1"], ...FR_TRIO("horny")],
    base:[["h", "26,0 34,8 20,2"], ["h", "15,1 22,13 9,3"], ["P", "15,3 20,10 13,4"], ["h", "6,3 8,16 0,8"], ["h", "c 0 2 10 6"], ["P", "0,5 8,4 5,7 0,7.6"], ["i", "0,-3 18,-3 12,1 0,2"], ["J", "0,.4 13,-.6 11,.4 0,1.4"]]},
  {k:"rotten", n:"Rotten Mushroom", rail:["moss", {s:"#4c6468", S:"#7a969a", D:"#2c4044", d:"#2c4044", g:"#3f9a7c", G:"#a0e040", E:"#1f5a50"}], c:{m:"#2f7f80", z:"#4aa8a4", o:"#4aa8a4", P:"#2b7376", I:"#8fd6cf", x:"#e2e2ec", w:"#e2e2ec", Q:"#a6a4b8", u:"#6b6066", t:"#e2dcc0", b:"#f0e7d6", g:"#a4ea2c", X:"#ffffff", N:"#9a9aa2", E:"#c4ecf5", O:"#d8602a", B:"#c4b8a4"},
    corner:[["b", "c 12 -7 3 5"], ["B", "13,-10 14.4,-7 13.4,-3 12,-3"], ["b", "c 18 -5 2.6 3.6"], ["b", "c -7 12 5 3"], ["B", "-10,13 -7,14.4 -3,13.4 -3,12"], ["b", "c -5 18 3.6 2.6"], ...FR_CAP, ["N", "c 5 3 1.4"], ["g", "0,-12 4,-10 3,-6 1,-4 0,-7 -2,-6 -2,-10"], ["g", "-12,1 -8,1 -6,4 -9,4 -10,6 -12,3"]],
    side:[["b", "c -8 -7 4.4 2.8"], ["b", "c -9 0 4.8 2.8"], ["b", "c -8 7 4.4 2.8"], ["B", "-11,-5.6 -5,-5.6 -5,-4.6 -9,-4.6"], ["B", "-12,1.4 -5,1.4 -5,2.4 -10,2.4"], ["B", "-11,8.4 -5,8.4 -5,9.4 -9,9.4"], ["t", "-4,-11 3,-11 2,-4 3,3 2,10 -4,10 -3,2"], ["R", "-2,-7 2,-7 2,-6 0,-5 1,-4 1,-3 0,-2 1,-1 1,0 0,1 1,2 1,6 0,6 0,2 -1,1 -1,0 0,-1 -1,-2 -1,-3 0,-4"]],
    crest:[["b", "c 23 -4 2 3"], ["b", "c 47 -4 2 3.4"], ["b", "c 51 -2 1.8 2.6"], ...FR_TRIO("rotten")],
    base:[["g", "14,-3 34,-3 33,6 31,7 30,2 26,2 25,11 22,12 21,3 18,3 17,7 15,7"], ["g", "c 23.5 15 1.6"], ["z", "0,-3 13,-3 12,3 0,3"], ["t", "0,-3 5,-3 4,4 5,14 0,15"], ...FR_SOLO([["R", "-3,0 3,0 3,1 1,1 1,3 3,3 3,4 1,4 0,6 3,7 3,8 0,8 0,12 -1,12 -1,8 -3,8 -3,7 -1,6 -1,4 -3,4 -3,3 0,3 0,1 -3,1"]])]},
  {k:"zombie", n:"Zombie Mushroom", rail:["grass", {d:"#4c4038", s:"#74665a", S:"#988a7a", g:"#6a7a3c", G:"#98a85a", E:"#444f28"}], c:{m:"#7d6455", z:"#a58a79", o:"#a58a79", P:"#6f5648", I:"#cdb7a8", T:"#5b463c", x:"#ececf4", w:"#ececf4", Q:"#aeacc0", u:"#6b6472", t:"#ffe13a", X:"#ffffff", E:"#8fd0f0", y:"#d9b71c"},
    corner:[["t", "12,-13 18,-14 19,1 13,2"], ["R", "14,-10 17,-10 17,-9 15,-8 17,-7 17,-6 14,-5 16,-4 16,-2 15,-2 15,-4 14,-4 14,-6 16,-7 14,-8"], ...FR_CAP, ["T", "0,-10 4,-9 5,-6 2,-7 0,-8"], ["T", "-10,0 -8,1 -7,4 -9,4"]],
    side:[...FR_MOB.zombie.slice(1, 4).map(([m, d]) => FR_AT(-3, -6, .46)(m, d)), ...FR_MOB.zombie.slice(4, 6).map(([m, d]) => FR_AT(-3, -6, .46)(m, d)), ["K", "c -5 -12 .9"], ["K", "c -1 -12 .9"], ["t", "-4,-6 3,-6 3,12 -4,12"], ["R", "-2,-3 2,-3 2,-2 0,-1 2,0 2,1 0,2 2,3 2,4 0,5 1,6 1,9 0,9 0,6 -1,5 -1,4 1,3 -1,2 -1,1 1,0 -1,-1"]],
    crest:[["t", "20,-10 25,-11 26,-1 21,0"], ["R", "22,-8 24,-8 24,-7 23,-6 24,-5 24,-3 23,-3 23,-5 22,-6"], ["t", "46,-10 51,-9 50,1 45,0"], ["R", "47,-8 49,-8 49,-7 48,-6 49,-5 48,-3 47,-3 48,-5 47,-6"], ...FR_TRIO("zombie")],
    base:[["x", "c 21 2 5 4"], ["z", "13,-3 29,-3 27,1 21,2 15,1"], ["P", "14,-1 28,-1 26,.6 21,1.4 16,.6"], ["t", "0,-3 5,-3 5,15 0,15"], ...FR_SOLO([["R", "-3,0 3,0 3,1 1,1 1,3 3,3 3,4 1,4 0,6 3,7 3,8 0,8 0,12 -1,12 -1,8 -3,8 -3,7 -1,6 -1,4 -3,4 -3,3 0,3 0,1 -3,1"]])]},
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
  frJewel("garnet", "Garnet", "round", [[88, 27, 1], [70, 25], [48, 20, 1], [104, 13]], {a:"#d81a22", b:"#ff5a50", d:"#7c0a14"}, {y:"#f08a1c", Y:"#ffd052", O:"#b0480c"}),
  frJewel("amethyst", "Amethyst", "tall", [[80, 25], [58, 24], [34, 22], [94, 13, 1]], {a:"#cc1ec0", b:"#ff86f4", d:"#6e0a78"}, {y:"#f0a020", Y:"#ffd86a", O:"#b05c0c"}),
  frJewel("aqua", "Aquamarine", "octa", [[84, 32], [66, 32], [44, 24], [100, 16, 1]], {a:"#2a8cec", b:"#94d6ff", d:"#0f4ca4"}, {y:"#f0a020", Y:"#ffd86a", O:"#b05c0c"}),
  frJewel("emerald", "Emerald", "step", [[80, 27], [56, 20], [100, 14, 1]], {a:"#1cac58", b:"#7cf0a4", d:"#0a6234"}, {y:"#c0a02c", Y:"#f0dc7a", O:"#7c6410"}),
  frJewel("opal", "Opal", "opal", [[86, 30], [66, 27, 1], [44, 20], [104, 15, 1]], {a:"#eadcf4", b:"#ffffff", d:"#b8a0d0", s:"#f4ecfa", A:"#7ee8e0"}, {y:"#f6c4e4", Y:"#ffecf8", O:"#d08ac0", P:"#ff8ad0", V:"#c08cf0", G:"#8af0b0"}),
  frJewel("sapphire", "Sapphire", "octo", "wings", {a:"#1c4cd8", b:"#7ab0ff", d:"#0c2280", s:"#a8c4f0", S:"#e4f0ff"}, {w:"#eef4ff"}),
  frJewel("topaz", "Topaz", "brill", [[86, 28], [66, 26], [44, 20], [102, 14]], {a:"#f8b010", b:"#fff08a", d:"#b8680a"}),
  frJewel("brilliant", "Diamond", "brill", "wings", {a:"#b4d4f8", b:"#f0f9ff", d:"#6a90d0"}, {w:"#f4f8ff", S:"#a9bce4", y:"#f2b32a", Y:"#ffe88a", O:"#b8700e"}),
  frJewel("black", "Black Crystal", "tall", [[84, 36], [68, 34], [50, 29], [30, 24], [100, 22]], {a:"#6a5c86", b:"#b8a8d4", d:"#33284a"})];
/* the themes of the medals window: one card each, you click through its borders */
const FRAME_SETS = [["Crowns", "bronze silver gold diamond"], ["Jewels", "garnet amethyst aqua emerald opal sapphire topaz brilliant black"], ["Monsters", "slime orange horny rotten zombie"], ["Bosses", "bat zakum pinkbean"], ["Places", "lith garden ellinia perion kerning sleepy hollow sea clock"], ["Secret", "cherry"]].map(([n, k]) => [n, k.split(" ")]);
/* the four sides: a strip of platform like in the maps of the game, repeated along the block. Same drawing as above, outside = up; [top, sides, bottom], 24 wide */
const FR_STONES = [["s", "0,-4 7,-5 9,-1 7,2 0,2 -1,-1"], ["s", "9,-5 16,-4 17,-1 15,2 7,2 9,-1"], ["s", "16,-4 18,-5 23,-4 23,-1 24,2 15,2 17,-1"], ["S", "1,-3 6,-4 7,-3 6,-2 1,-2"], ["S", "10,-4 15,-3 15,-2 10,-2.5"], ["S", "18,-4 22,-3 22,-2 18,-2.5"], ["D", "0,1 7,1 7,2 0,2"], ["D", "10,1 15,1 15,2 8,2"], ["D", "17,1 23,1 23,2 16,2"]];
const FR_GROUND = [["d", "0,-3.5 24,-3.5 24,2 0,2"], ["s", "c 4 -1 2.6 1.8"], ["s", "c 11 .4 2 1.4"], ["s", "c 17 -1.4 3 1.8"], ["s", "c 22.4 .6 1.8 1.2"], ["S", "2.5,-2 5,-2 5,-1.5 2.5,-1.5"], ["S", "15,-2.5 18,-2.5 18,-2 15,-2"]];
const FR_GRASS = [["g", "0,-4 1,-6 2,-4.5 3.5,-6.5 5,-4.5 6.5,-5.5 8,-4 9.5,-6.5 11,-4.5 12.5,-6 14,-4.5 15.5,-5.5 17,-4 18.5,-6.5 20,-4.5 21.5,-6 23,-4.5 24,-4 24,-2 22,-.5 20.5,-2 18,0 16,-2 14,-1 12,-2 9.5,.5 8,-1.5 6,-.5 4,-2 2,0 0,-2"], ["G", "0,-4 1.5,-5 3,-4 4,-5.5 5.5,-4 8,-3.5 10,-5.5 11.5,-4 13,-5 15,-4 17,-3.5 19,-5.5 20.5,-4 22,-5 24,-4 24,-3 18,-3 16,-2.5 10,-3 6,-2.5 0,-3"], ["E", "2,-2 3,-2 2.5,-.5"], ["E", "9,-2 10.5,-2 9.5,0"], ["E", "18,-2 19,-2 18,-.5"]];
const FR_FALL = [["d", "0,-2 0,-3 3,-5 5,-3 8,-4 10,-3 13,-6 16,-3 19,-4 21,-3 24,-3 24,-2"]];   // loose rock under a platform
const FR_VINE = [["g", "c 5 -4 2.4 1.6"], ["G", "4,-5 6,-5 6,-4 4,-4"], ["g", "c 18 -4 2 1.4"], ["G", "17,-5 19,-5 19,-4 17,-4"]];
// a thin gleaming bar, the same all along; and wood with a vine on top, and a row of toy blocks
const FR_BAR = [["s", "0,-3.5 24,-3.5 24,1 0,1"], ["S", "0,-3 24,-3 24,-1.5 0,-1.5"], ["D", "0,0 24,0 24,1 0,1"]];
const FR_RAILS = {
  shine:[FR_BAR, FR_BAR, FR_BAR],
  grass:[[...FR_GROUND, ...FR_GRASS], [...FR_GROUND, ...FR_VINE], [...FR_FALL, ...FR_GROUND]],
  moss:[[...FR_STONES, ...FR_GRASS], [...FR_STONES, ...FR_VINE], [...FR_FALL, ...FR_STONES]],
  rock:[FR_STONES, FR_STONES, [...FR_FALL, ...FR_STONES]],
  icing:[[["s", "0,-4 12,-4 12,2 0,2"], ["s", "12,-4 24,-4 24,2 12,2"], ["D", "0,1 24,1 24,2 0,2"], ["g", "0,-6 24,-6 24,-2 22,-2 21,-.5 19,-.5 18,-2 15,-2 14,0 12,0 11,-2 8,-2 7,-1 5,-1 4,-2 0,-2"], ["G", "1,-5.5 23,-5.5 23,-4.5 1,-4.5"]], ...Array(2).fill([["s", "0,-4 12,-4 12,2 0,2"], ["s", "12,-4 24,-4 24,2 12,2"], ["S", "1,-3.5 11,-3.5 11,-2.5 1,-2.5"], ["S", "13,-3.5 23,-3.5 23,-2.5 13,-2.5"], ["D", "0,1 24,1 24,2 0,2"], ["E", "c 6 -.4 1.2"], ["E", "c 18 -.4 1.2"]])]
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
