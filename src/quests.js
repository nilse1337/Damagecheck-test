/* ================= AT A GLANCE: THE NEXT QUESTS =================
   The first level above yours at which a quest opens for your job; a dot for every quest of that level (the dots of About your job, geartiles.js).
   quests.json (scripts/fetch_quests.py, only quests that open by reaching a level): {t: time, q: [{id, n: name, lv, npc: [name, picture, map], self: 1 = starts by itself,
   job: [class] (none = everyone), from, to: dates of an event, exp, mesos, fame, tx: [rewards as text], it: [item], rnd: [[class, [item]]] = one of these at random, pick: the same, but you choose}]}
   item = [icon id, name, how many, class it is for]. Every quest links to its own page on NiaDB, which their reuse rules ask for */
const QUESTS = {d:null, st:"idle"};
function loadQuests(){
  if (QUESTS.st !== "idle") return; QUESTS.st = "loading";
  fetch("quests.json", {cache:"no-cache"}).then(r => r.ok ? r.json() : null).then(d => { QUESTS.d = d && Array.isArray(d.q) ? d.q : null; }).catch(() => {}).then(() => { QUESTS.st = QUESTS.d ? "ok" : "none"; renderSoon(); });
}
function nextQuests(Q, lv, cls, now){
  const L = Q.filter(q => q.lv > lv && (!q.job || q.job.includes(cls)) && !(q.from && now < Date.parse(q.from)) && !(q.to && now > Date.parse(q.to))), at = Math.min(...L.map(q => q.lv));
  return L.filter(q => q.lv === at);
}
const myQuests = () => { loadQuests(); return QUESTS.d ? nextQuests(QUESTS.d, S.level, jobOf().cls, Date.now()) : []; };
function questTile(t, at, plain){
  const L = myQuests(), n = L.length, i = (GTIP[t.id] || 0) % (n || 1), out = (v, s, x) => plain(t, at, "❗", "#b7791f", "Next quests", v, s, x);
  if (!n) return out("—", QUESTS.st === "none" ? "The quest list didn't load." : QUESTS.d ? "No new quests above your level." : "Loading quests…");
  const img = (src, c) => `<img class="${c}" src="${esc(src)}" referrerpolicy="no-referrer" loading="lazy" alt="" onerror="this.remove()">`, chip = (h, x, tip) => `<span class="qrw"${tip ? ` data-tip="${esc(tip)}"` : ""}>${h}${x}</span>`, ico = g => img(`https://cdn.meowdb.com/icons/${g[0]}.png`, "qit"), cnt = g => g[2] > 1 ? `${fmt(g[2])}× ` : "";
  const cls = jobOf().cls, mine = w => !w || !CLASSES[w.toLowerCase()] || w.toLowerCase() === cls;
  const some = (G, l) => (G || []).filter(g => mine(g[0])).map(g => chip(g[1].slice(0, 5).map(ico).join(""), `${g[1].length > 5 ? `+${g[1].length - 5} · ` : ""}${l}`, `<b>${l}</b><br>${g[1].map(x => cnt(x) + esc(x[1])).join("<br>")}`));
  const one = (q, k) => { const [npc, pic, place] = q.npc, R = [q.exp && chip("<b>EXP</b>", fmt(q.exp)), q.mesos && chip('<i class="kxi meso" aria-hidden="true"></i>', `${fmt(q.mesos)} mesos`), q.fame && chip("<b>Fame</b>", `+${q.fame}`),
      ...(q.it || []).filter(g => mine(g[3])).map(g => chip(ico(g), cnt(g) + esc(g[1]))), ...some(q.rnd, "one at random"), ...some(q.pick, "pick one"), ...(q.tx || []).map(x => chip("", esc(x)))].filter(Boolean);
    return `<div class="gtip quest${k === i ? " on" : ""}" aria-hidden="${k !== i}"><b><a class="gctl" href="https://meowdb.com/msclassic/quest-tracker/${+q.id}" target="_blank" rel="noopener" title="Open this quest on NiaDB">${esc(q.n)}</a></b>
      <div class="qnpc">${pic ? img("https://meowdb.com" + pic, "qface") : ""}<span><b>${esc(npc)}</b><small>${q.self ? "Starts by itself" + (place ? " · " : "") : ""}${esc(place)}</small></span></div><div class="qrws">${R.join("") || "<small>No reward listed</small>"}</div></div>`; };
  const d = L[0].lv - S.level;
  return out(`Lv ${L[0].lv} <span class="vunit">in ${d} level${d === 1 ? "" : "s"}</span>`, `Quest <span class="gtn">${i + 1}</span> of ${n} · Source: <a class="gctl" href="https://meowdb.com/msclassic/quest-tracker" target="_blank" rel="noopener">NiaDB</a>`,
    `<div class="gtips">${L.map(one).join("")}</div>${n > 1 ? `<div class="gopts dctl gctl"><button type="button" class="gnav" data-gtip="${t.id}:-1" aria-label="Previous quest">‹</button><span class="gdots">${L.map((_, k) => `<i class="${k === i ? "on" : ""}" data-gdot="${t.id}:${k}"></i>`).join("")}</span><button type="button" class="gnav" data-gtip="${t.id}:1" aria-label="Next quest">›</button></div>` : ""}`);
}
