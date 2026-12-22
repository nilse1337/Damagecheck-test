/* ================= "Show more info" under the Damage per hit tile =================
   Left the numbers in full (normal hit, crit, whole attack), right what makes them or how the chosen monster takes them,
   below that the monsters to choose from. x comes from renderSummary: {m, d, k, o, elB, sk, crC, crD, all, koOf, dOf, tip} */
let DMI = {q:"", f:"near", more:false};   // search text, filter, every monster shown (not saved)
const DMI_FIRST = 12;
const dmiFilters = x => [["near", "Near my level"], ["one", "One hit to kill"], ...(x.sk.el ? [["weak", `Weak to ${x.sk.el}`]] : []), ["boss", "Bosses"], ["all", "All monsters"]];
const dmiKo = (x, e) => { const n = x.koOf(e).n; return e.hit > 0.005 && Number.isFinite(n) ? n : null; };
function dmiMobs(x){
  const q = DMI.q.trim().toLowerCase(), f = dmiFilters(x).some(a => a[0] === DMI.f) ? DMI.f : "near", base = x.all.filter(e => S.showSpecial || !isSpecialMob(e));
  let L = q ? base.filter(e => e.name.toLowerCase().includes(q)) : f === "near" ? base.filter(e => !e.isBoss && Math.abs(e.level - S.level) <= 10) : f === "one" ? base.filter(e => dmiKo(x, e) === 1) : f === "weak" ? base.filter(e => elMult(x.sk, e) > 1) : f === "boss" ? base.filter(e => e.isBoss) : base;
  const far = e => Math.abs(e.level - S.level);
  L = [...L].sort(f === "all" && !q ? (a, b) => a.level - b.level : (a, b) => far(a) - far(b) || b.level - a.level);
  const card = e => { const d = x.dOf(e, x.o), n = dmiKo(x, e), on = x.m && x.m.id === e.id;
    return `<button type="button" class="dmcard${on ? " on" : ""}" data-dmpick="${esc(e.id)}" aria-pressed="${!!on}"><span class="mppic">${mobPic(e)}</span><span class="dmn"><b>${esc(e.name)}</b><small>Lv ${e.level}${monsterWeak(e).map(([k]) => ` <i style="--ec:${WKC[k]}">${k}</i>`).join("")}</small></span>
      <span class="dms"><span><small>Average</small><b>${fmt(Math.round((d.lo + d.hi) / 2))}</b></span><span><small>Hit rate</small><b>${Math.round(e.hit * 100)}%</b></span><span><small>To kill</small><b>${n ? `${fmt(n)} hit${n === 1 ? "" : "s"}` : "—"}</b></span></span></button>`; };
  const shown = DMI.more ? L : L.slice(0, DMI_FIRST);
  return L.length ? `<div class="dmgrid">${shown.map(card).join("")}</div>${L.length > shown.length ? `<button type="button" class="btn dmmore" data-dmmore="1">Show all ${L.length} ▾</button>` : ""}` : `<div class="note" style="padding:12px">${q ? `No monster matches “${esc(DMI.q.trim())}”.` : "No monster here. Try another filter."}</div>`;
}
function dmiPanel(x, key){
  const {m, d, k, sk, crC, crD} = x, kf = m ? d.k : k ? S.weakMul : 1, cm = crD / 100, n = RR.at.hits, lo = RR.min * kf, hi = RR.max * kf, V = v => fmt(clampDmg(v));
  const mid = (a, b) => fmt(Math.round((clampDmg(a) + clampDmg(b)) / 2)), av = (clampDmg(lo) + clampDmg(hi)) / 2 * (1 + crC / 100 * (cm - 1));
  const tr = (l, s, a, b, c) => `<tr><th scope="row">${l}${s ? `<small>${s}</small>` : ""}</th><td class="low">${a}</td><td>${b}</td><td class="high">${c}</td></tr>`, many = v => fmt(clampDmg(v) * n);
  const nums = `<div class="dmbox"><h4>Your damage${m ? ` on ${esc(m.name)}` : k ? ` on monsters weak to ${k}` : " before defense"}</h4><table class="dmtab"><thead><tr><th></th><th>Lowest</th><th>Average</th><th>Highest</th></tr></thead><tbody>
      ${tr("Normal hit", "", V(lo), mid(lo, hi), V(hi))}${crC > 0 && crD > 100 ? tr("Critical hit", `${crC}% of your hits`, V(lo * cm), mid(lo * cm, hi * cm), V(hi * cm)) : ""}${n > 1 ? tr("Whole attack", `${n} hits, no crits`, many(lo), fmt(Math.round((clampDmg(lo) + clampDmg(hi)) / 2 * n)), many(hi)) : ""}
    </tbody></table><p>Average with crits counted: <b>${fmt(Math.round(av))}</b> per hit${n > 1 ? `, <b>${fmt(Math.round(av * n))}</b> per attack` : ""}</p></div>`;
  const row = (l, v, s) => `<div><span>${l}</span><b>${v}</b>${s ? `<small>${s}</small>` : ""}</div>`, pc = v => `${v > 1 ? "+" : "−"}${Math.abs(Math.round((v - 1) * 100))}%`;
  let side;
  if (m){ const ko = dmiKo(x, m), od = m.hit > 0.005 ? killOdds(d) : null, P = []; if (od){ let c = 0; for (let i = 1; i <= 99 && P.length < 4; i++){ c += od(i); if (c >= 0.01) P.push([i, c]); if (c > 0.995) break; } }
    side = `<div class="dmbox"><h4><span class="mppic">${mobPic(m)}</span><span>${esc(m.name)}<small>Lv ${m.level}${m.isBoss ? " · boss" : ""}</small></span><button type="button" class="btn small" data-jump="${esc(m.id)}">View mob</button><button type="button" class="btn small" data-dmobx="1" title="Back to your damage without a monster">✕ Clear</button></h4><div class="dmfacts">
      ${row("HP", fmt(m.hp))}${row("Hit rate", `${Math.round(m.hit * 100)}%`)}${row(sk.type === "magic" ? "Magic defense" : "Defense", d.def, d.defF < 0.995 ? `${pc(d.defF)} damage` : "")}${row("Level", d.ls < 0.995 ? pc(d.ls) : "no effect", d.ls < 0.995 ? "it is above your level" : "")}${row("Element", d.em === 0 ? "immune" : d.em === 1 ? "no effect" : pc(d.em))}${row("Hits to kill", ko ? fmt(ko) : "—")}</div>
      ${P.length ? `<p class="dmodds">Dead within ${P.map(([i, c]) => `<span>${i} hit${i === 1 ? "" : "s"} <b>${c > 0.995 ? 100 : Math.min(99, Math.round(c * 100))}%</b></span>`).join("")}</p>` : m.hit > 0.005 ? "" : "<p>You can't hit it yet. The damage is what a hit would do.</p>"}</div>`; }
  else side = `<div class="dmbox"><h4>${skIcon(S.skill)}<span>${esc(sk.name)}<small>Lv ${RR.at.lv}</small></span></h4><div class="dmfacts">
      ${row("Skill damage", `${Math.round(RR.at.S * 100)}%`, n > 1 ? "per hit" : "")}${row("Hits per attack", n)}${row("Crit rate", `${crC}%`)}${row("Crit damage", `${crD}%`)}</div><p>Choose a monster below to see what its defense, level and element do to your damage, and how many hits it takes.</p></div>`;
  window.__dmiMobs = () => dmiMobs(x);
  return `<div class="tthead dmhead"><button class="ttfold" data-ttfold="${key}" title="Hide this">▴</button><b data-ttfold="${key}" style="cursor:pointer">💥 Damage per hit</b>${x.elB}</div><div class="dminfo"><div class="dmtop">${nums}${side}</div>
    <div class="dmbar"><b>Choose a monster</b><input type="search" id="dmSearch" class="txt" placeholder="Search monster…" aria-label="Search monster" autocomplete="off" value="${esc(DMI.q)}"><span class="dmchips">${dmiFilters(x).map(([v, l]) => `<button type="button" data-dmf="${v}" aria-pressed="${!DMI.q && DMI.f === v}" class="${!DMI.q && DMI.f === v ? "on" : ""}">${l}</button>`).join("")}</span></div><div id="dmMobs">${dmiMobs(x)}</div></div>`;
}
{ const list = () => { const b = $("dmMobs"); if (b && window.__dmiMobs) b.innerHTML = window.__dmiMobs(); document.querySelectorAll("[data-dmf]").forEach(c => { const on = !DMI.q && c.dataset.dmf === DMI.f; c.classList.toggle("on", on); c.setAttribute("aria-pressed", on); }); };
  document.addEventListener("input", ev => { if (ev.target.id !== "dmSearch") return; DMI.q = ev.target.value; DMI.more = false; list(); });
  document.addEventListener("keydown", ev => { if (ev.target.id === "dmSearch" && ev.key === "Enter"){ ev.preventDefault(); const f = document.querySelector("#dmMobs [data-dmpick]"); if (f && DMI.q.trim()) f.click(); } });
  document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-dmf],[data-dmmore],[data-dmpick]"); if (!b) return; ev.stopPropagation();
    if (b.dataset.dmpick){ const T = S.dmgT = {...(S.dmgT || {})}, id = b.dataset.dmpick, y = b.getBoundingClientRect().top; if (T.mob === id) delete T.mob; else T.mob = id; renderAll();
      const e = document.querySelector(`#dmMobs [data-dmpick="${CSS.escape(id)}"]`); if (e){ scrollBy({top:e.getBoundingClientRect().top - y, behavior:"instant"}); e.focus({preventScroll:true}); } return; }   // the card you clicked stays under your finger
    if (b.dataset.dmf){ DMI.f = b.dataset.dmf; DMI.q = ""; DMI.more = false; if ($("dmSearch")) $("dmSearch").value = ""; } else DMI.more = true; list(); }, true); }
