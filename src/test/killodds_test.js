// node src/test/killodds_test.js : the chance to kill is worked out right (against fights played out), and more damage never needs more hits
const fs = require("fs"), assert = require("assert"), D = __dirname + "/../", L = fs.readFileSync(D + "logic.js", "utf8"), P = fs.readFileSync(D + "page2.html", "utf8");
const cut = (s, a, b) => s.slice(s.indexOf(a), s.indexOf(b, s.indexOf(a)));
const S = {weakMul:1.25, strongMul:0.75, level:0, char:{}};
const T = new Function("S", "potSum", fs.readFileSync(D + "raw.js", "utf8") + "\n" + cut(L, "const ELEMENTS", "/* ---------- SKILLS") + cut(L, "function hitChance", "function exactAccFor") + cut(L, "function levelScale", "/* ---------- STATE") + cut(P, "function koScaled", "function dmgCurve")
  + ";return {RAW, parseEl, hitChance, damageVs, killOdds, hitsFor, koScaled, koStepF, koFloorF}")(S, () => 0);
const within = (d, n) => { const od = T.killOdds(d); let c = 0; for (let i = 1; i <= n; i++) c += od(i); return c; };
// against fights played out with the browser's own random numbers
const dm = (hp, lo, hi, c, cm, hitP, lines) => ({hp, lo, hi, c, cm, hitP, lines, best:1});
for (const d of [dm(3520, 640, 753, .07, 1.239, .65, 1), dm(115, 20, 40, .3, 1.5, .8, 1), dm(12535, 500, 900, .2, 1.4, .5, 2), dm(9328, 300, 310, 0, 1, 1, 1), dm(60, 1, 9, .1, 2, .9, 3), dm(28000, 1200, 1300, .05, 1.2, .9, 1)]){
  const N = 100000, cnt = new Array(100).fill(0);
  for (let t = 0; t < N; t++){ let hp = d.hp, n = 0; while (hp > 0 && n < 99){ n++; for (let l = 0; l < d.lines; l++) if (Math.random() < d.hitP){ let v = d.lo + Math.random() * (d.hi - d.lo); if (Math.random() < d.c) v *= d.cm; hp -= Math.trunc(v); } } cnt[n]++; }
  let c = 0, off = 0; for (let n = 1; n < 99; n++){ c += cnt[n] / N; off = Math.max(off, Math.abs(c - within(d, n))); }
  assert(off < 0.01, `${d.hp} HP: ${(off * 100).toFixed(2)} points off`); console.log(d.hp + " HP: at most " + (off * 100).toFixed(2) + " points from the played out fights");
}
// every monster for three characters: the graph of the damage window never goes up again
let charts = 0;
for (const [lv, acc, critRate, critDmg, rr] of [[46, 131, 7, 123.9, {min:1008.5, max:1187, at:{hits:1}, sk:{el:"ice"}, type:"magic"}], [40, 85, 15, 130, {min:260, max:520, at:{hits:2}, sk:{}, type:"phys"}], [50, 110, 5, 120, {min:700, max:1500, at:{hits:1}, sk:{}, type:"phys"}]]){
  S.level = lv; S.char = {critRate, critDmg};
  for (const [, name, level, avoid,,, el, hp, pdef, mdef] of T.RAW){
    const h = T.hitChance(lv, acc, level, avoid, "mscw"), d = h > 0 && T.damageVs({level, hp, pdef, mdef, el:T.parseEl(el)}, rr, h), n = d && d.ko;
    if (!d || !Number.isFinite(n) || n > 40 || !(d.hi > 0)) continue;
    charts++; const a = Math.min(T.koFloorF(d, n) * 0.75, 0.7), far = T.koStepF(d, Math.max(1, n - 3)), b = Math.max(1.25, Number.isFinite(far) ? far * 1.12 : 1.6);
    for (let i = 0, p = Infinity; i <= 48; i++){ const k = Math.min(T.koScaled(d, a + (b - a) * i / 48), Math.max(40, n + 1));   // the graph stops at 40 hits (above that the site counts in averages)
      assert(k <= p, `${name}: ${p} hits, then ${k} with more damage`); p = k; }
    assert(T.hitsFor(d, 0.99) === null || T.hitsFor(d, 0.99) >= n, name);
  }
}
console.log(charts + " graphs, none goes up"); console.log("ok");
