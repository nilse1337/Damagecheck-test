/* ================= "Show more info" under the Damage per hit tile =================
   Two views: "All monsters" = your damage per hit on every monster in one list, "One monster" = the same list small on the left
   and everything about the chosen monster on the right (phones: only the chosen one). Both share search, order, level and filter.
   x comes from renderSummary: {m, d, k, o, sk, crC, crD, all, koOf, dOf} */
let DMI = {v:"all", q:"", s:"name", f:"all", lo:"", hi:"", more:false, st:0};   // view, search, order, filter, level from / to, every row on phones, list position (not saved)
const DMI_FIRST = 12;
const DMI_SORT = [["name", "Name A–Z"], ["lvup", "Level, low to high"], ["lvdn", "Level, high to low"], ["dmg", "Most damage"], ["ko", "Fewest hits to kill"]];
const dmiFilters = x => [["all", "All kinds"], ["near", "Near my level"], ["one", "One hit to kill"], ...(x.sk.el ? [["weak", `Weak to ${x.sk.el}`]] : []), ["boss", "Bosses"]];
const dmiKo = (x, e) => { const n = x.koOf(e).n; return e.hit > 0.005 && Number.isFinite(n) ? n : null; };
const dmiHit = () => DMI.rr.at.hits > 1 ? "attack" : "hit", dmiHits = n => `${fmt(n)} ${dmiHit()}${n === 1 ? "" : "s"}`;   // a skill of several hits kills per attack
function dmiMobs(x){
  const q = DMI.q.trim().toLowerCase(), f = dmiFilters(x).some(a => a[0] === DMI.f) ? DMI.f : "all", lo = +DMI.lo || 0, hi = +DMI.hi || 999;
  const ok = e => (S.showSpecial || !isSpecialMob(e)) && e.level >= lo && e.level <= hi && (!q || e.name.toLowerCase().includes(q))
    && (f === "near" ? Math.abs(e.level - S.level) <= 10 : f === "one" ? dmiKo(x, e) === 1 : f === "weak" ? elMult(x.sk, e) > 1 : f === "boss" ? e.isBoss : true);
  const nm = (a, b) => a.e.name.localeCompare(b.e.name), by = {name:nm, lvup:(a, b) => a.e.level - b.e.level, lvdn:(a, b) => b.e.level - a.e.level, dmg:(a, b) => b.av - a.av, ko:(a, b) => (a.n || Infinity) === (b.n || Infinity) ? 0 : (a.n || Infinity) - (b.n || Infinity)}[DMI.s];
  const L = x.all.filter(ok).map(e => { const d = x.dOf(e, x.o); return {e, d, n:dmiKo(x, e), av:Math.round((d.lo + d.hi) / 2)}; }).sort((a, b) => by(a, b) || nm(a, b));
  if (!L.length) return `<p class="dmnone">No monster matches. Try another name, level or kind.</p>`;
  const row = ({e, d, n, av}) => { const on = !!x.m && x.m.id === e.id;
    return `<button type="button" class="dmrow${on ? " on" : ""}" data-dmpick="${esc(e.id)}" aria-pressed="${on}"><span class="mppic">${mobPic(e)}</span><span class="dmn"><b>${esc(e.name)}</b><small>Lv ${e.level}${e.isBoss ? " · boss" : ""}</small></span><span class="dmw low">${fmt(d.lo)}</span><span class="avg">${fmt(av)}</span><span class="dmw high">${fmt(d.hi)}</span><span class="dmw">${Math.round(e.hit * 100)}%</span><span>${n ? dmiHits(n) : "can't hit"}</span></button>`; };
  const cut = innerWidth <= 900 && !DMI.more && L.length > DMI_FIRST;
  return `<div class="dmrow dmcols" aria-hidden="true"><span></span><span>Monster</span><span class="dmw">Lowest</span><span>Average</span><span class="dmw">Highest</span><span class="dmw">Hit rate</span><span>To kill</span></div>${(cut ? L.slice(0, DMI_FIRST) : L).map(row).join("")}${cut ? `<button type="button" class="btn dmmore" data-dmmore="1">Show all ${L.length} ▾</button>` : ""}`;
}
function dmiPanel(x, key){
  const RR = DMI.rr = x.rr;   // the attack picked on the tile
  const {m, d, k, sk, crC, crD} = x, kf = m ? d.k : k ? S.weakMul : 1, cm = crD / 100, n = RR.at.hits, lo = RR.min * kf, hi = RR.max * kf;
  const pc = v => `${v > 1 ? "+" : "−"}${Math.abs(Math.round((v - 1) * 100))}%`, fact = (l, v, s) => `<div><dt>${l}</dt><dd>${v}${s ? ` <small>${s}</small>` : ""}</dd></div>`;
  const nums = (l, f, h) => { const a = clampDmg(lo * f) * h, b = clampDmg(hi * f) * h; return `<tr><th scope="row">${l}</th><td class="low">${fmt(a)}</td><td>${fmt(Math.round((a + b) / 2))}</td><td class="high">${fmt(b)}</td></tr>`; };
  const box = (h, L) => L.length ? `<div class="dmsec"><h5>${h}</h5><dl class="dmfacts">${L.join("")}</dl></div>` : "";
  let more;
  if (m){ const ko = dmiKo(x, m), el = sk.el || k, avg = (clampDmg(lo) + clampDmg(hi)) / 2 * n, share = Math.min(1, avg / m.hp); let less = "";
    if (ko > 1 && ko <= 99){ const od = killOdds(d); let c = 0; for (let i = 1; i < ko; i++){ c += od(i); if (c >= 0.01) less = `${Math.min(99, Math.round(c * 100))}% chance in ${i}`; } }
    // its HP as a bar: the bright part is what one average hit takes off, the lines are the next hits
    const bar = `<div class="dmhp"><div><b>${ko ? `${dmiHits(ko)} to kill` : "You can't hit it yet"}</b>${less ? `<small>${less}</small>` : ""}<span>${fmt(m.hp)} HP</span></div><i style="--s:${(share * 100).toFixed(2)}%" class="${share > 0.04 && share < 1 ? "ticks" : ""}" role="img" aria-label="An average ${dmiHit()} takes ${Math.round(share * 100)}% of its HP"></i><small>An average ${dmiHit()}${n > 1 ? ` (${n} hits)` : ""} takes ${share >= 0.01 ? Math.round(share * 100) : "less than 1"}% of its HP</small></div>`;
    const W = monsterWeak(m), mp = m.isCustom ? null : mobMap(m), xr = mp && mapExpRate(mp), me = mobMesos(m), D = m.isCustom ? null : mobDrops(m); if (!m.isCustom) loadDrops();
    const fight = [fact("Hit rate", `${Math.round(m.hit * 100)}%`), fact("Its defense", d.defF < 0.995 ? pc(d.defF) : "no effect", d.defF < 0.995 ? "damage" : ""), ...(d.ls < 0.995 ? [fact("Its level is above yours", pc(d.ls), "damage")] : []),
      ...(d.em !== 1 && d.em < 1 ? [fact(d.em ? `Resists ${el}` : `Immune to ${el}`, d.em ? pc(d.em) : "no", "damage")] : []), fact("Weak to", W.length ? W.map(([w]) => `<span class="dmwk" style="--ec:${WKC[w]}">${w}</span>`).join(" ") : "nothing", d.em > 1 ? `${pc(d.em)} for you` : "")];
    const gain = [fact("EXP", fmt(m.exp), ko > 1 ? `${fmt(Math.round(m.exp / ko))} per ${dmiHit()}` : ""), ...(me && me.avg > 0 ? [fact("Mesos per kill", `~${fmt(Math.round(me.avg))}`)] : []),
      ...(mp ? [fact("Best map", mapUrl(mp) ? `<a href="${mapUrl(mp)}" target="_blank" rel="noopener">${esc(mp.map)}</a>` : esc(mp.map))] : []), ...(xr ? [fact("EXP per hour there", fmt(xr.exp), xr.own ? EXPR_CLS[xr.own] : "average")] : [])];
    more = bar + `<div class="dmsecs">${box("Your hits on it", fight)}${box("What it gives", gain)}</div>`
      + (D && D.length ? `<div class="dmsec dmdrops"><h5>Drops</h5><div>${dropSort(D.filter(q => q[1]).slice(0, 14)).map(([iid, ico, name, t]) => `<a data-item="${+iid}" href="${itemUrl(name, iid)[0]}" target="_blank" rel="noopener" aria-label="${esc(name)}" data-tip="${esc(`<b>${esc(name)}</b><br>${DROP_CATS[dropCat([iid, ico, name, t])]}${itemLv(iid) ? ` · ${itemLv(iid)}` : ""}`)}"><img src="https://cdn.meowdb.com/icons/${esc(ico)}.png" referrerpolicy="no-referrer" loading="lazy" alt="" onerror="this.parentNode.remove()"></a>`).join("")}</div></div>` : ""); }
  else more = `<div class="dmsecs">${box("Your skill", [fact("Skill damage", `${Math.round(RR.at.S * 100)}%`, n > 1 ? `per hit, ${n} hits` : ""), ...(crC > 0 && crD > 100 ? [fact("Crits", `${crC}%`, `of your hits, for ${crD}% damage`)] : [])])}</div><p>Choose a monster to see your damage on it, how many hits it takes and what it gives.</p>`;
  window.__dmiMobs = () => dmiMobs(x);
  const one = DMI.v === "one", pick = (id, L, cur, lbl) => `<select id="${id}" class="sel" aria-label="${lbl}">${L.map(([v, l]) => `<option value="${v}" ${v === cur ? "selected" : ""}>${l}</option>`).join("")}</select>`, lv = (k, l) => `<input type="number" class="txt" data-dmlv="${k}" min="1" max="200" inputmode="numeric" placeholder="${l}" aria-label="Level ${l}" value="${esc(DMI[k])}">`;
  const list = `<section class="dmpick"><div class="dmbar"><input type="search" id="dmSearch" class="txt" placeholder="Search monster…" aria-label="Search monster" autocomplete="off" value="${esc(DMI.q)}">${pick("dmSort", DMI_SORT, DMI.s, "Order")}${pick("dmFilter", dmiFilters(x), DMI.f, "Which monsters")}<span class="dmlv">Level ${lv("lo", "from")} – ${lv("hi", "to")}</span></div><div id="dmMobs">${dmiMobs(x)}</div></section>`;
  const head = `<div class="tthead dmhead"><button class="ttfold" data-ttfold="${key}" title="Hide this">▴</button><b data-ttfold="${key}" style="cursor:pointer">💥 Damage per hit</b></div><div class="dminfo"><div class="dmtabs" role="tablist">${[["all", "All monsters", "M4 5.5h14M4 9h14M4 12.5h14"], ["one", "One monster", "M9.5 1.5v15M4 5.5h3M4 9h3M4 12.5h3M12.5 5h5.5v3.5h-5.5zM12.5 12.5H18"]].map(([v, l, d]) => `<button type="button" role="tab" data-dmv="${v}" aria-selected="${v === DMI.v}" class="${v === DMI.v ? "on" : ""}"><svg viewBox="0 0 22 18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="1" y="1.5" width="20" height="15" rx="2.5"/><path d="${d}"/></svg>${l}</button>`).join("")}</div><button type="button" class="dmskl" data-dmsk="1" aria-haspopup="listbox" title="Pick another attack">${skIcon(x.skk)}${esc(sk.name)} <span aria-hidden="true">▾</span></button>`;
  if (!one) return `${head}<div class="dmall">${list}</div></div>`;
  return `${head}<div class="dmone${m ? " has" : ""}">${list}
    <section class="dmres"><div class="dmhd">${m ? `<button type="button" class="dmopen" data-jump="${esc(m.id)}" title="Open ${esc(m.name)}'s page" aria-label="Open ${esc(m.name)}'s page"><span class="mppic">${mobPic(m)}</span></button>` : skIcon(x.skk)}<h4>${esc(m ? m.name : sk.name)}<small>${m ? `Lv ${m.level}${m.isBoss ? " · boss" : ""}${m.isUndead ? " · undead" : ""}` : `Lv ${RR.at.lv} · ${k ? `on monsters weak to ${k}, ` : ""}before a monster's defense`}</small></h4>${m ? `<button type="button" class="btn small" data-jump="${esc(m.id)}">View mob</button><button type="button" class="btn small" data-dmobx="1" title="Back to your damage without a monster">✕ Clear</button>` : ""}</div>
      <table class="dmtab"><thead><tr><th></th><th>Lowest</th><th>Average</th><th>Highest</th></tr></thead><tbody>${nums("Hit", 1, 1)}${crC > 0 && crD > 100 ? nums("Crit", cm, 1) : ""}${n > 1 ? nums(`All ${n} hits`, 1, n) : ""}</tbody></table>
      ${more}</section></div></div>`;
}
{ const list = () => { DMI.more = false; const b = $("dmMobs"); if (b && window.__dmiMobs){ b.innerHTML = window.__dmiMobs(); b.scrollTop = DMI.st = 0; } };
  const draw = () => { renderAll(); const b = $("dmMobs"); if (b) b.scrollTop = DMI.st; };
  document.addEventListener("scroll", ev => { if (ev.target.id === "dmMobs" && ev.target.isConnected) DMI.st = ev.target.scrollTop; }, true);
  document.addEventListener("input", ev => { const t = ev.target; if (t.id === "dmSearch") DMI.q = t.value; else if (t.dataset && t.dataset.dmlv) DMI[t.dataset.dmlv] = t.value; else return; list(); });
  document.addEventListener("change", ev => { const t = ev.target; if (t.id === "dmFilter") DMI.f = t.value; else if (t.id === "dmSort") DMI.s = t.value; else return; list(); });
  document.addEventListener("keydown", ev => { if (ev.target.id === "dmSearch" && ev.key === "Enter"){ ev.preventDefault(); const f = document.querySelector("#dmMobs [data-dmpick]"); if (f && DMI.q.trim()) f.click(); } });
  document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-dmmore],[data-dmpick],[data-dmv]"); if (!b) return; ev.stopPropagation();
    if (b.dataset.dmmore){ const y = scrollY; DMI.more = true; $("dmMobs").innerHTML = window.__dmiMobs(); scrollTo({top:y, behavior:"instant"}); return; }
    if (b.dataset.dmv) DMI.v = b.dataset.dmv; else { const id = b.dataset.dmpick, T = S.dmgT = {...(S.dmgT || {})}; if (DMI.v === "one" && T.mob === id) delete T.mob; else T.mob = id; DMI.v = "one"; }
    const st = DMI.st; draw(); DMI.st = st; const p = document.querySelector(".dminfo"), h = document.querySelector("body > header"), top = (h ? Math.max(0, h.getBoundingClientRect().bottom) : 0) + 10;
    if (p && p.getBoundingClientRect().top < top) scrollBy({top:p.getBoundingClientRect().top - top, behavior:"instant"}); }, true); }   // chosen far down the list: the result comes into view
/* the attacks to choose from: a list with their icons that unfolds from the icon on the tile (or the button in the panel). It changes your attack on the whole site: pickSkill() in page2.html */
function dmSkClose(){ const M = $("dmSkMenu"); if (M) M.remove(); }
{ const open = b => { const was = $("dmSkMenu"); dmSkClose(); if (was && was._by === b) return;
    const L = skillsForJob(), cur = S.skill, M = document.createElement("div"); M.id = "dmSkMenu"; M._by = b; M.setAttribute("role", "listbox"); M.setAttribute("aria-label", "Attack");
    M.innerHTML = L.map(k => `<button type="button" role="option" data-dmskk="${k.k}" aria-selected="${k.k === cur}" class="${k.k === cur ? "on" : ""}">${skIcon(k.k)}<span>${esc(k.name)}<small>Lv ${skillLvOf(k.k)}</small></span></button>`).join("");
    document.body.appendChild(M); const r = b.getBoundingClientRect(), h = M.offsetHeight, w = M.offsetWidth, below = innerHeight - r.bottom - 12;
    M.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px"; M.style.top = (h <= below || below > r.top ? Math.min(r.bottom + 8, Math.max(8, innerHeight - h - 8)) : Math.max(8, r.top - h - 8)) + "px";
    const on = M.querySelector(".on"); if (on){ on.scrollIntoView({block:"nearest"}); on.focus({preventScroll:true}); } };
  document.addEventListener("click", ev => { const b = ev.target.closest && ev.target.closest("[data-dmsk]"); if (b){ ev.stopPropagation(); open(b); } }, true);
  document.addEventListener("pointerdown", ev => { if ($("dmSkMenu") && !ev.target.closest("#dmSkMenu,[data-dmsk]")) dmSkClose(); }, true);
  document.addEventListener("scroll", ev => { const M = $("dmSkMenu"); if (M && ev.target !== M) dmSkClose(); }, true); addEventListener("resize", dmSkClose);
  document.addEventListener("keydown", ev => { const M = $("dmSkMenu"); if (!M) return; if (ev.key === "Escape"){ const b = M._by; dmSkClose(); b.focus(); } else if (ev.key === "ArrowDown" || ev.key === "ArrowUp"){ ev.preventDefault(); const B = [...M.children], i = B.indexOf(document.activeElement); B[(i + (ev.key === "ArrowDown" ? 1 : -1) + B.length) % B.length].focus(); } }); }
