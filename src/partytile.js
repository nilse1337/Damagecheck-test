/* ================= AT A GLANCE: PARTY FINDER =================
   A tile for party-finder.it (party-finder/index.html; the Worker's part is in auth/worker.js): your own party, or else the open parties your character can join.
   An empty box filled by ptDraw, in the look of Your friends (.frbox). Asks GET /party?world= again after 2 minutes, only while the tile is there and the page is in view (one database row a time) */
const PT = {w:null, t:0, d:null, names:null};
const PT_BASE = {crusader:"fighter", whiteknight:"page", dragonknight:"spearman", fpmage:"fpwizard", ilmage:"ilwizard", priest:"cleric", ranger:"hunter", sniper:"crossbowman", hermit:"assassin", chiefbandit:"bandit"};
const ptW = () => PT.w === "zenith" ? "Zenith" : "Windia";
const ptFits = p => S.level >= p.lv[0] && S.level <= p.lv[1] && (!p.jobs.length || p.jobs.includes(PT_BASE[S.job] || S.job));
const ptOpen = d => d && d.list ? d.list.filter(p => !(d.queue || []).some(q => q.id === p.id)) : [];   // who waits alone in the player queue is no open party
const ptName = p => { const N = PT.names; return !p.what ? "Any party quest, map or boss" : !N ? "Party" : ((p.kind === "pq" ? (N.pq[p.what] || {}).name : p.kind === "boss" ? ((N.boss || {})[p.what] || [])[1] : (N.maps[p.what] || [])[0]) || "Party"); };
async function ptLoad(){
  const w = cozyWorld(); if (!window.__dcGet || document.hidden || PT.w === w && Date.now() - PT.t < 118e3) return; if (PT.w !== w) PT.d = null; Object.assign(PT, {w, t:Date.now()});
  const [d, N] = await Promise.all([__dcGet("/party?world=" + w).catch(() => null), PT.names || fetch("party-finder/data.json").then(r => r.ok ? r.json() : null).catch(() => null)]);
  if (PT.w !== w) return; PT.names = N; PT.d = d && d.ok ? d : "fail"; ptDraw();
}
function partyTile(t, at, plain){ setTimeout(ptDraw);
  return plain(t, at, "⚔️", "#2f9e6e", "Party finder", "", "", `<div class="dctl dmgx frbox ptbox"><div class="frtop"><span class="frn"></span></div><div class="xrows frows" tabindex="0" role="group" aria-label="Open parties"></div><a class="btn small">Find a party</a></div>`); }
const ptRow = (p, sub) => `<div class="g2"><span class="gl"><a href="party-finder/#${PT.w}/${p.id}" title="${esc(ptName(p))}">${esc(ptName(p))}</a></span><b>${p.mem.length} of ${p.size}</b><small class="gl">${sub}</small></div>`;
function ptDraw(){
  const B = document.querySelectorAll("#summary .ptbox"); if (!B.length) return; ptLoad();
  const d = PT.d, m = d && d.mine, L = ptOpen(d).filter(ptFits), n = p => p.size - p.mem.length;
  B.forEach(b => { const q = s => b.querySelector(s); q("a.btn").href = "party-finder/#" + cozyWorld(); q("a.btn").textContent = m ? "Open your party" : "Find a party";
    frPutHtml(q(".frn"), !d || d === "fail" ? "" : m ? m.quick && m.mem.length === 1 && !m.full ? "You are in the queue" : m.asked ? "You asked to join" : m.full ? "Your party is ready" : `Your party needs ${n(m)} more` : `<b>${L.length}</b> for your level and job`);
    frPutHtml(q(".frows"), !d ? "<p>Loading…</p>" : d === "fail" ? "<p>The party finder didn’t answer. It tries again by itself.</p>" : m ? ptRow(m, m.mem.map(x => `${esc(x.n)} Lv ${+x.lv}`).join(", "))
      : L.length ? L.map(p => ptRow(p, `Level ${+p.lv[0]} ${p.lv[1] < 200 ? "to " + +p.lv[1] : "and up"}`)).join("") : `<p>${ptOpen(d).length ? `${ptOpen(d).length} open in ${ptW()}, none for your level and job.` : `No open parties in ${ptW()}.`} Queue for a party quest or a map and others can join you.</p>`); });
}
const partyNow = () => { const d = PT.d; return !d || d === "fail" ? "" : d.mine ? "Your party" : `${ptOpen(d).filter(ptFits).length} open`; };
setInterval(ptDraw, 12e4); document.addEventListener("visibilitychange", () => { if (!document.hidden) ptDraw(); });
