/* ================= AT A GLANCE: QUESTER =================
   The quests you still have to do on Quester (damagecheck.it/quester, same browser storage: "quester.v1"), what is in your quest log first. Never synced or picked a quest there = the tile sends you there first.
   Names, NPCs, what a quest asks and gives: Quester's own data/quester.json. The dots are those of About your job (geartiles.js). Only the live site and quester-proef/ on test share storage with this page */
const QUESTER = /(damagecheck|party-finder)\.it$/.test(location.hostname) ? "quester/" : "quester-proef/", QT_MAX = 10;
const QUESTS = {d:null, st:"idle"};
function loadQuests(){
  if (QUESTS.st !== "idle") return; QUESTS.st = "loading";
  fetch(QUESTER + "data/quester.json", {cache:"no-cache"}).then(r => r.ok ? r.json() : null).then(d => { if (d && Array.isArray(d.quests)) QUESTS.d = {...d, by:new Map(d.quests.map(q => [q.id, q]))}; }).catch(() => {}).then(() => { QUESTS.st = QUESTS.d ? "ok" : "none"; renderSoon(); });
}
/* what Quester keeps: null = not set up yet, else the ids still to do, the quest log first */
function questerIds(raw){
  let s; try { s = JSON.parse(raw); } catch(e){}
  if (!s || typeof s !== "object") return null;
  const arr = x => Array.isArray(x) ? x : [], done = new Set(arr(s.done)), log = arr(s.profile?.log), sel = arr(s.selected);
  return s.profile?.syncedAt || sel.length || done.size ? [...new Set([...log.filter(id => sel.includes(id)), ...sel])].filter(id => !done.has(id)) : null;
}
const questerRaw = () => { try { return localStorage.getItem("quester.v1"); } catch(e){ return null; } };
const myQuests = () => { const L = questerIds(questerRaw()); if (L && L.length) loadQuests(); return L; };
{ let was = questerRaw(); const look = () => { const r = questerRaw(); if (r !== was){ was = r; renderSoon(); } };   // back from Quester, or changed there in another tab
  for (const ev of ["pageshow", "storage", "focus"]) addEventListener(ev, look); }
function questTile(t, at, plain){
  const all = myQuests(), out = (v, s, x) => plain(t, at, "📜", "#b7791f", "Quester", v, s, x), go = (hash, txt) => `<div class="qgo"><a class="btn gctl" href="${QUESTER}${hash}">${txt}</a></div>`;
  if (!all) return out("Not set up yet", "Tell Quester once which quests you are doing. After that they show up here.", go("", "Set up on Quester →"));
  if (!all.length) return out("No quests picked", "Pick the quests you want to do on Quester.", go("#quests", "Pick quests →"));
  if (!QUESTS.d) return out(`${fmt(all.length)} <span class="vunit">to do</span>`, QUESTS.st === "none" ? "The quest list didn't load." : "Loading quests…", go("#route", "Open my route →"));
  const D = QUESTS.d, known = all.map(id => D.by.get(id)).filter(Boolean), L = known.slice(0, QT_MAX), n = L.length, i = (GTIP[t.id] || 0) % (n || 1);
  if (!n) return out("No quests picked", "Pick the quests you want to do on Quester.", go("#quests", "Pick quests →"));
  const img = (src, c) => `<img class="${c}" src="${esc(src)}" loading="lazy" alt="" onerror="this.remove()">`, chip = (h, x) => `<span class="qrw">${h}${x}</span>`, cnt = c => c > 1 ? `${fmt(c)}× ` : "";
  const one = (q, k) => { const npc = D.npcs[q.npc], place = D.maps[npc?.maps?.[0]]?.n || "";
    const todo = q.need.map(x => `${cnt(x.c)}${esc(x.nm)}`).join(", ") || (q.end ? `Talk to ${esc(q.end)}` : "");
    const R = [q.exp && chip("<b>EXP</b>", fmt(q.exp)), q.meso && chip('<i class="kxi meso" aria-hidden="true"></i>', `${fmt(q.meso)} mesos`), q.fame && chip("<b>Fame</b>", `+${q.fame}`), ...q.get.map(([id, c]) => chip(img(`icons/${+id}.png`, "qit"), cnt(c) + esc(D.items[id] || "Item")))].filter(Boolean);
    return `<div class="gtip quest${k === i ? " on" : ""}" aria-hidden="${k !== i}"><b><a class="gctl" href="${QUESTER}#route">${esc(q.name)}</a></b>
      <div class="qnpc">${npc ? img(`maps/npc/${+npc.id}.webp`, "qface") : ""}<span><b>${esc(q.npc || "No NPC")}</b><small>${q.lv > 1 ? `Lv ${q.lv}${place ? " · " : ""}` : ""}${esc(place)}</small></span></div>${todo ? `<p class="qtodo">${todo}</p>` : ""}<div class="qrws">${R.join("")}</div></div>`; };
  return out(`${fmt(known.length)} <span class="vunit">to do</span>`, `Quest <span class="gtn">${i + 1}</span> of ${n}${known.length > n ? ` · <a class="gctl" href="${QUESTER}#route">See all ${fmt(known.length)}</a>` : ""}`,
    `<div class="gtips">${L.map(one).join("")}</div>` + gtipNav(t.id, L, i, "quest") + go("#route", "Open my route →"));
}
