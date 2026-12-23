/* ---------- medals: achievements for using the site well, each with four ranks ----------
   MEDALS: k = key, n = name, d = what to do for the next rank, at = Bronze, Silver, Gold, Diamond, ev = counted from events (medalAdd), val = worked out from what is saved.
   Kept apart from the character (S), so a new character, a reset or a sync conflict never touches them. Logged in: the login Worker (/medals) merges the
   medals of all your devices and counts the players who came in through your invite link. Test: test/medals_test.js */
const MEDALS = [
  {k:"day", n:"Regular", d:n => `Visit the site on ${n} days`, at:[3, 10, 30, 100], ev:1, c:"#3b82f6", i:"M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 15l2 2 4-4"},
  {k:"fresh", n:"Up to date", d:n => `Import or update your character on ${n} ${n > 1 ? "days" : "day"}`, at:[1, 5, 15, 40], ev:1, c:"#0d9488", i:"M20 11a8 8 0 0 0-14.500-4L3 9.500M3 4v5.500h5.500M4 13a8 8 0 0 0 14.500 4l2.500-2.500M21 20v-5.500h-5.500"},
  {k:"gear", n:"Fully equipped", d:n => `Have ${n} pieces of equipment on your character`, at:[3, 5, 7, 8], val:() => S.charImported ? Object.values(S.gear || {}).filter(g => g && g.name).length : 0, c:"#64748b", i:"M12 3l8 3v5c0 5-3.500 8.500-8 10-4.500-1.500-8-5-8-10V6z"},
  {k:"climb", n:"Climber", d:n => `Gain ${n} ${n > 1 ? "levels" : "level"} since you first saved a character`, at:[1, 5, 15, 30], val:() => Math.max(0, ...medalChars().map(L => Math.max(...L) - Math.min(...L))), c:"#16a34a", i:"M4 18l6-6 4 4 7-8M15 8h6v6"},
  {k:"alts", n:"Full roster", d:n => `Save ${n} different characters`, at:[2, 3, 5, 8], val:() => medalChars().length, c:"#9333ea", i:"M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 3.500a4 4 0 0 1 0 7M18 14.500c2.500.8 4 3.200 4 6.500"},
  {k:"share", n:"Town crier", d:n => `Share the site on ${n} ${n > 1 ? "days" : "day"}`, at:[1, 3, 7, 15], ev:1, c:"#ea580c", i:"M3 10v4h4l9 5V5l-9 5zM19.500 9a4 4 0 0 1 0 6M7 14l1.500 6H11l-1-5"},
  {k:"invite", n:"Party leader", d:n => `Get ${n} new ${n > 1 ? "players" : "player"} to log in through your invite link`, at:[1, 3, 5, 10], val:() => MED.inv || 0, c:"#db2777", i:"M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21c0-4 3-7 7-7 1.500 0 3 .4 4 1.200M18 14v7M14.500 17.500h7"},
  {k:"idea", n:"Bright idea", d:n => `Send ${n} ${n > 1 ? "suggestions" : "suggestion"}`, at:[1, 3, 5, 10], ev:1, c:"#ca8a04", i:"M9 18h6M10 21h4M8.500 15C6.500 13.500 5.500 11.500 5.500 9.500a6.500 6.500 0 0 1 13 0c0 2-1 4-3 5.500z"},
  {k:"ok", n:"Town hero", d:n => `Get ${n} ${n > 1 ? "suggestions" : "suggestion"} accepted`, at:[1, 2, 4, 8], ev:1, c:"#dc2626", i:"M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3.100L6.400 20l1.200-6.200L3 9.500l6.300-.8z"},
  {k:"bug", n:"Bug hunter", d:n => `Report ${n} ${n > 1 ? "problems" : "problem"}`, at:[1, 3, 5, 10], ev:1, c:"#65a30d", i:"M8 9a4 4 0 0 1 8 0M7 9h10v5a5 5 0 0 1-10 0zM12 9v10M3 12h4M17 12h4M4 6l3 3M20 6l-3 3M4.500 19L8 16.500M19.500 19L16 16.500"}];
const MEDAL_RANKS = ["Bronze", "Silver", "Gold", "Diamond"], MEDAL_KEY = "dc_medals_v1", medalOf = k => MEDALS.find(m => m.k === k);
// ev: what happened, per medal a list of days or ids (so two devices can be added up without counting double) · got: when each rank was reached
// row: the five places next to the character once you arranged them yourself (null = the newest five) · inv, code: from the login Worker
let MED = {ev:{}, got:{}, row:null, rowT:0};
try { MED = Object.assign(MED, JSON.parse(localStorage.getItem(MEDAL_KEY) || "{}")); } catch(e){}
const medalDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const medalRank = k => (MED.got[k] || []).length, medalVal = m => m.ev ? (MED.ev[m.k] || []).length : m.val();
// levels per saved character, without the random example ones
function medalChars(){ const by = {}, fake = new Set(HIST.snaps.filter(s => s.why === "Random character").map(skey));
  HIST.snaps.forEach(s => { if (s.name && +s.lv && !fake.has(skey(s))) (by[charKey(s.name)] = by[charKey(s.name)] || []).push(+s.lv); }); return Object.values(by); }
let medalT = 0, medalQ = [];
function medalSave(){ try { localStorage.setItem(MEDAL_KEY, JSON.stringify(MED)); } catch(e){} clearTimeout(medalT); medalT = setTimeout(medalSync, 3000); }
function medalAdd(k, id){ id = String(id || medalDay()); const L = MED.ev[k] = MED.ev[k] || []; if (L.includes(id)) return; L.push(id); if (L.length > 100) L.shift(); medalSave(); medalCheck(); }
// any new rank? A rank you have never goes away again
function medalCheck(){
  let any = false;
  MEDALS.forEach(m => { const v = medalVal(m), r = m.at.filter(a => v >= a).length, had = medalRank(m.k); if (r <= had) return;
    any = true; MED.got[m.k] = [...(MED.got[m.k] || []), ...Array(r - had).fill(Date.now())]; medalQ = [...medalQ.filter(q => q !== m.k), m.k];
    if (MED.row && !MED.row.includes(m.k) && MED.row.includes(null)) medalPlace(m.k, MED.row.indexOf(null)); });
  if (any){ medalSave(); medalDraw(); }
}
async function medalSync(){
  if (!window.__dcPost || !window.__dcIn()) return;
  let by = null; try { by = localStorage.getItem("dc_invite_v1"); } catch(e){}
  try { const r = await __dcPost("/medals", {ev:MED.ev, got:MED.got, row:MED.row, rowT:MED.rowT, by}); if (!r.ok) return;
    if (by) localStorage.removeItem("dc_invite_v1");
    const now = JSON.stringify(MED); MED = {...MED, ...r.medals, code:r.code, inv:r.invited}; if (JSON.stringify(MED) === now) return;
    try { localStorage.setItem(MEDAL_KEY, JSON.stringify(MED)); } catch(e){} medalCheck(); medalDraw(); } catch(e){}
}

/* ---- pictures: five ribbon shapes, open (dashed) or filled in the colour of the rank, with the medal's sign and one stone per rank ---- */
const MEDAL_SHAPES = [
  ["M10 2h11l7 15h-9zM38 2H27l-7 15h9z", "M24 15a18 18 0 1 0 0 36 18 18 0 0 0 0-36z", 33],                                                              // medal on a ribbon
  ["M14 30L8 52l9-4 5 6 4-20zM34 30l6 22-9-4-5 6-4-20z", "M24 3l5 4 6-1 2 6 6 3-1 6 4 5-4 5 1 6-6 3-2 6-6-1-5 4-5-4-6 1-2-6-6-3 1-6-4-5 4-5-1-6 6-3 2-6 6 1z", 26],   // rosette
  ["M6 2h36v9H6z", "M7 13h34v17c0 11-8 18-17 22C15 48 7 41 7 30z", 30],                                                                               // shield
  ["M15 2h18v18H15z", "M24 13l6 10 12 1-7 10 3 12-14-4-14 4 3-12-7-10 12-1z", 31],                                                                    // star
  ["M5 2h38v7H5z", "M9 8h30v44l-15-8-15 8z", 25]];                                                                                                    // banner
function medalSvg(shape, k, rank){
  const [tail, body, y] = MEDAL_SHAPES[shape % 5], m = medalOf(k), s = shape % 5 === 3 ? .72 : .92;
  return `<svg class="mdl${m && rank ? " r" + rank : " open"}" viewBox="0 0 48 64" aria-hidden="true"${m ? ` style="--mr:${m.c}"` : ""}><path class="mt" d="${tail}"/><path class="mb" d="${body}"/>${m ? `<path class="mi" transform="translate(${24 - 12 * s} ${y - 12 * s}) scale(${s})" d="${m.i}"/>` : ""}${m && rank ? Array.from({length:rank}, (_, i) => `<path class="mp" d="M${24 + (i - (rank - 1) / 2) * 8} 56l3 3.500-3 3.500-3-3.500z"/>`).join("") : ""}</svg>`;
}
const medalPic = (k, rank = medalRank(k)) => medalSvg(MEDALS.findIndex(m => m.k === k), k, rank);

/* ---- the five places next to the character (computer) and the button to the medals window (everywhere) ---- */
const medalWon = () => MEDALS.filter(m => medalRank(m.k)).map(m => m.k).sort((a, b) => Math.max(...MED.got[b]) - Math.max(...MED.got[a]));
const medalRow = () => { const L = (MED.row || medalWon()).slice(0, 5).map(k => medalRank(k) ? k : null); while (L.length < 5) L.push(null); return L; };
function medalSetRow(L){ MED.row = L; MED.rowT = Date.now(); medalSave(); medalDraw(); }
function medalPlace(k, at){ const L = medalRow().map(x => x === k ? null : x); L[at] = k; medalSetRow(L); }
function medalMove(from, to){ const L = medalRow(); if (to < 0 || to > 4 || from === to) return; const [x] = L.splice(from, 1); L.splice(to, 0, x); medalSetRow(L); }
function medalOff(at){ const L = medalRow(); if (!L[at]) return; L[at] = null; medalSetRow(L); toast("Medal taken off. Click the open ribbon to pick another one."); }
function medalDraw(){
  const box = $("cbMedals"); if (!box) return;
  const h = medalRow().map((k, i) => { const m = medalOf(k), r = medalRank(k), t = m ? `${MEDAL_RANKS[r - 1]} medal: ${m.n}. Drag to move, right-click to take it off` : "Open ribbon: click to pick a medal";
      return `<button type="button" class="mslot" data-mslot="${i}" draggable="${!!m}" title="${t}" aria-label="${t}">${medalSvg(i, k, r)}</button>`; }).join("")
    + `<button type="button" class="btn small mall" data-medals>Medals ${medalWon().length}/${MEDALS.length}</button>`;
  if (box.dataset.v !== h){ const f = document.activeElement && document.activeElement.dataset.mslot; box.dataset.v = h; box.innerHTML = h; if (f) box.children[f].focus(); }
  if ($("medalModal").classList.contains("open")) medalWindow();
}
{ const box = $("cbMedals"); let from = null;
  const at = ev => { const b = ev.target.closest && ev.target.closest("[data-mslot]"); return b ? +b.dataset.mslot : null; };
  const mark = i => box.querySelectorAll(".mslot").forEach((b, j) => b.classList.toggle("over", j === i));
  box.addEventListener("dragstart", ev => { from = at(ev); ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", ""); });
  box.addEventListener("dragover", ev => { const i = at(ev); if (from === null || i === null) return; ev.preventDefault(); mark(i); });
  box.addEventListener("drop", ev => { const i = at(ev); if (from === null || i === null) return; ev.preventDefault(); medalMove(from, i); });
  box.addEventListener("dragend", () => { from = null; mark(-1); });
  box.addEventListener("contextmenu", ev => { const i = at(ev); if (i === null) return; ev.preventDefault(); medalOff(i); });
  box.addEventListener("keydown", ev => { const i = at(ev); if (i === null) return;   // the same with the keyboard
    if (ev.key === "Delete" || ev.key === "Backspace"){ ev.preventDefault(); medalOff(i); }
    const to = ev.key === "ArrowLeft" ? i - 1 : ev.key === "ArrowRight" ? i + 1 : -1; if (to >= 0 && to < 5){ ev.preventDefault(); if (medalRow()[i]) medalMove(i, to); box.children[to].focus(); } });
  box.addEventListener("click", ev => { const i = at(ev); if (i !== null) medalOpen(i); }); }

/* ---- the window: every medal with its rank and the next goal, and the link to invite players ---- */
let medalAt = null;   // the place you clicked: a medal you pick goes there
function medalOpen(at){ medalAt = Number.isInteger(at) ? at : null; $("medalModal").classList.add("open"); medalWindow(); }
const medalLink = () => location.origin + location.pathname + (MED.code && window.__dcIn && __dcIn() ? "?invite=" + MED.code : "");
function medalWindow(){
  const row = medalRow(), inn = window.__dcIn && __dcIn();
  $("medalBody").innerHTML = `<div class="minv"><div><b>Invite a player</b><small>${inn ? `${MED.inv || 0} new ${MED.inv === 1 ? "player" : "players"} logged in through your link so far.` : "Log in with Discord to get your own link. Then new players who log in through it count for you."}</small></div>
      <input readonly value="${esc(medalLink())}" aria-label="Link to share"><button type="button" class="btn primary" data-mshare>${navigator.share && matchMedia("(hover:none)").matches ? "Share" : "Copy link"}</button></div>
    ${medalAt !== null ? `<p class="note mpick">Pick the medal for place ${medalAt + 1} next to your character.</p>` : ""}
    <div class="mgrid">${MEDALS.map(m => { const r = medalRank(m.k), v = medalVal(m), next = m.at[r], on = row.includes(m.k);
      return `<div class="mcard${r ? "" : " no"}">${medalPic(m.k)}<div><b>${m.n}</b>${r ? `<span class="mrk r${r}">${MEDAL_RANKS[r - 1]}</span>` : ""}<small>${next ? `${m.d(next)} for ${MEDAL_RANKS[r]}` : "Highest rank reached"}</small>
        ${next ? `<div class="mbar" role="progressbar" aria-valuenow="${Math.min(v, next)}" aria-valuemax="${next}" aria-label="${m.n}"><i style="transform:scaleX(${Math.min(1, v / next)})"></i></div><small class="mnum">${Math.min(v, next)} / ${next}</small>` : ""}
        ${r ? `<button type="button" class="btn small mput" data-mput="${m.k}">${on && medalAt === null ? "Take off" : "Show next to character"}</button>` : ""}</div></div>`; }).join("")}</div>
    ${MED.row ? `<button type="button" class="btn small mauto" data-mauto>Show my newest five again</button>` : ""}
    <p class="note">${inn ? "Your medals are saved with your account." : "Your medals are kept in this browser. Log in with Discord to keep them on every device."}</p>`;
}
$("medalBody").addEventListener("click", async ev => {
  const p = ev.target.closest("[data-mput]");
  if (p){ const k = p.dataset.mput, L = medalRow(), i = L.indexOf(k);
    if (medalAt !== null){ medalPlace(k, medalAt); $("medalModal").classList.remove("open"); }
    else if (i >= 0){ L[i] = null; medalSetRow(L); } else medalPlace(k, L.includes(null) ? L.indexOf(null) : 4);
    return; }
  if (ev.target.closest("[data-mauto]")){ medalSetRow(null); return; }
  if (ev.target.closest("[data-mshare]")){ const url = medalLink();
    try { if (navigator.share && matchMedia("(hover:none)").matches) await navigator.share({title:"MS Classic Damage Check", url}); else { await navigator.clipboard.writeText(url); toast("✓ Link copied. Thanks for sharing!"); } medalAdd("share"); }
    catch(e){ if (e.name !== "AbortError"){ const f = $("medalBody").querySelector("input"); f.focus(); f.select(); toast("Couldn't copy by itself. The link is selected, copy it by hand."); } } }
});
document.addEventListener("click", ev => { if (ev.target.closest("[data-medals]")) medalOpen(); });

/* ---- a new rank: a card at the top left under the bar (computer), a small pill (phone). One at a time, never over a window; three or more at once become one ---- */
let medalUp = null;
function medalPop(){
  const phone = matchMedia("(max-width:900px)").matches;
  if (!medalQ.length || medalUp || document.hidden || document.querySelector(".modal.open,#welcome.on,#tour.on,.gcam,.eggov" + (phone ? ",.updtoast" : ""))) return;
  const L = medalQ.length > 2 ? medalQ.splice(0) : [medalQ.shift()], k = L[L.length - 1], r = medalRank(k), m = medalOf(k), many = L.length > 1;
  const d = medalUp = document.createElement("button"); d.type = "button"; d.className = "medpop"; d.setAttribute("role", "status");
  d.innerHTML = `${medalPic(k)}<span><b>${many ? `${L.length} new medals!` : phone ? `${m.n}: ${MEDAL_RANKS[r - 1]}` : `${MEDAL_RANKS[r - 1]} medal!`}</b>${phone ? "" : `<small>${many ? L.map(x => medalOf(x).n).join(", ") : `${m.n}: ${m.d(m.at[r - 1]).replace(/^./, c => c.toLowerCase())}`}</small>`}</span>`;
  const hd = document.querySelector("body > header"); d.style.top = Math.max(0, hd ? hd.getBoundingClientRect().bottom : 0) + (phone ? 6 : 14) + "px";
  document.body.appendChild(d); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("on")));
  const off = () => { d.classList.remove("on"); setTimeout(() => { d.remove(); medalUp = null; }, 350); }, t = setTimeout(off, phone ? 3500 : 7000);
  d.onclick = () => { clearTimeout(t); off(); medalOpen(); };
}
// after auth.js has started (it comes last in the build)
setTimeout(() => { medalAdd("day"); medalCheck(); medalDraw(); medalSync(); setInterval(medalPop, 1000); }, 0);
