/* ================= AT A GLANCE: 3RD JOB DAMAGE =================
   What a 3rd job skill would do with the stats you have now, and if you want next to a 1st or 2nd job skill (Niels, 31 Dec 2026). 3rd job isn't out yet: its numbers are the skill texts of the closed test.
   Options on the tile: a, al = the 3rd job skill and its level, b, bl = the other one (data-gopt in geartiles.js), c = compare with it (off until you press the button). Average per attack, all its hits together, before defense and without crits */
const TJ_LOW = new Set(Object.values(JOBS).filter(j => !j.third).flatMap(j => j.tags));   // the skill groups of the 1st and 2nd job
function tjSkills(){   // [3rd job, 1st and 2nd job]: of your own job line, before the 2nd job of every line of your class
  const {job, cls} = S.char, T = Object.entries(JOBS).filter(([k, j]) => j.third && j.cls === cls && (!JOBS[job].sub || k === job || JOB_LINE[k] === job)).flatMap(x => x[1].tags);
  const L = SKILLS.filter(s => s.cls === cls && T.includes(s.job)); return [L.filter(s => !TJ_LOW.has(s.job)), L.filter(s => TJ_LOW.has(s.job))];
}
function tjDmg(sk, lv){ const r = rawRange(sk, lv), n = r.at.hits, lo = clampDmg(r.min) * n, hi = clampDmg(r.max) * n; return {sk, lv:r.at.lv, n, lo, hi, avg:Math.round((lo + hi) / 2)}; }
function tjPick(t){
  const [A, B] = tjSkills(); if (!A.length) return null;
  const one = (L, k, lv, lvOf, d) => { const s = L.find(x => x.k === k) || d || L.map(x => tjDmg(x, lvOf(x))).sort((x, y) => y.avg - x.avg)[0].sk; return tjDmg(s, lv || lvOf(s)); };   // nothing picked: the strongest
  return {A, B, a:one(A, t.a, t.al, s => s.max), b:one(B, t.b, t.bl, s => skillLvOf(s.k), B.find(s => s.k === S.skill))};
}
function thirdTile(t, at, plain){
  const P = tjPick(t), out = (sub, ex) => plain(t, at, "🔮", "#6d4fd8", "3rd job damage", "", sub, ex); if (!P) return out("Scan or pick your class first. Then this tile knows your 3rd job skills.");
  const row = (d, L, k, what) => { const G = [...new Set(L.map(s => s.job))], o = (v, on, n) => `<option value="${v}" ${on ? "selected" : ""}>${n}</option>`;
    return `<div class="tjr">${skIcon(d.sk.k)}<div><label class="gsel"><select data-gopt="${t.id}:${k}" aria-label="${what}">${G.map(g => `<optgroup label="${g === "1st" ? "1st job" : g}">${L.filter(s => s.job === g).map(s => o(s.k, s === d.sk, esc(s.name))).join("")}</optgroup>`).join("")}</select></label>
      <label class="gsel"><select data-gopt="${t.id}:${k}l" aria-label="Level of ${esc(d.sk.name)}">${Array.from({length:d.sk.max}, (_, i) => o(i + 1, i + 1 === d.lv, `Lv ${i + 1}${d.n > 1 ? ` · ${skillAt(d.sk, i + 1).hits} hits` : ""}`)).join("")}</select></label></div>
      <p><b class="dval">${fmt(d.avg)}</b><span>${fmt(d.lo)}–${fmt(d.hi)}</span><span>${d.sk.tg ? "several mobs" : "one mob"}</span></p></div>`; };
  const {a, b} = P, r = b.avg ? Math.round((a.avg / b.avg - 1) * 100) : 0;
  return out(SOON_TAG, `<div class="dctl dmgx tjbox${t.c ? "" : " solo"}"><div class="dcard">${row(a, P.A, "a", "3rd job skill")}${t.c ? row(b, P.B, "b", "Compare with") : ""}</div>${t.c ? `<p class="tjsum"><span>${r ? `<b class="${r > 0 ? "up" : "down"}">${fmt(Math.abs(r))}% ${r > 0 ? "more" : "less"}</b> than ${esc(b.sk.name)}` : `As much as ${esc(b.sk.name)}`} per attack</span><button type="button" class="dmobx" data-tjc="${t.id}" title="Stop comparing" aria-label="Stop comparing">✕</button></p>` : `<div class="dsw"><button type="button" class="dmob" data-tjc="${t.id}"><b>+ Compare with 1st or 2nd job</b></button></div>`}</div>`);
}
const thirdNow = t => { const P = tjPick(t); return P ? `${P.a.sk.name} ${fmt(P.a.avg)}` : ""; };
document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-tjc]"), t = b && tileLive(tileById(b.dataset.tjc)); if (!t) return; ev.stopPropagation(); if (t.c) delete t.c; else t.c = 1; renderAll(); }, true);
