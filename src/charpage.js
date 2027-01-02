/* ================= CHARACTER PAGES (#char/<world>/<name>) AND MY PROFILE (#profile) =================
   After a stat window scan, and again after the equipment, the character goes to the auth Worker (/scan: name, world, level, job, stats, equipment, gear score). Logged in with Discord = the
   scan claims it. The Worker decides who may see what (CHARS_PUBLIC in auth/worker.js). Pictures come from ClassicRank. */
const cpKey = () => { const m = location.hash.match(/^#char\/(windia|zenith)\/([A-Za-z0-9]{3,12})$/); return location.hash === "#profile" ? {me:true} : m ? {world:m[1], name:m[2]} : null; };
const cpLink = c => `#char/${c.world}/${c.name}`, cpId = c => c.world + "/" + c.name.toLowerCase();
/* ---- sending: S.scanOf = the character whose stat window was scanned here, so typed-in characters are never sent ---- */
const charBody = (s, c, score) => ({...c, level:s.scan || null, job:s.job, score, scoreV:GS_V, st:s.st, fame:s.fame, exp:s.exp && s.exp.lv === s.scan ? s.exp.pct : undefined, build:s.build && buildName(s.build), skill:s.skill, skillLv:s.skillLv,
  gear:Object.fromEntries(Object.entries(s.gear || {}).map(([k, g]) => [k, {name:g.name, sub:g.sub, plus:g.plus, slots:g.slots, st:g.st}]))});   // s = a save of the history
async function charSend(withGear){
  if (!window.__dcPost || window.__newUser || !S.charImported || !/^[A-Za-z0-9]{3,12}$/.test(S.charName || "")) return;
  const c = {world:cozyWorld(), name:S.charName}; if (S.scanOf !== cpId(c)) return;
  const s = {...snapNow(""), scan:S.statWin && S.statWin.scan}, at = S.level; let n = null;   // the level of the scan, also in the gear score. Not known: the Worker keeps the one it has
  if (s.scan) try { S.level = s.scan; n = gearScore().n; } finally { S.level = at; }
  try {
    const b = charBody(s, c, n), r = await window.__dcPost("/scan", {...b, equip:withGear, gear:withGear ? b.gear : undefined});
    if (r.ok && !r.saved && window.__dcIn()) toast(`${esc(c.name)} is already claimed by another Discord account, so its page wasn't changed.`);
    if (r.ok){ CLM.set(cpId(c), !r.saved && window.__dcIn() || !!r.claimed); if (r.claimed && !$("cbClaim").hidden) toast(`✓ ${esc(c.name)} is claimed, it's yours now`); renderCharHead(); renderHistory(); }
    if (cpKey()){ CP.key = null; renderCharPage(); }
    if (r.ok) styleSend(true);
  } catch(e){}
}
/* without a login: which style goes with the character you scanned, for the numbers on the admin page (an account sends its own, auth.js). Only when it changed, or after a scan */
async function styleSend(again){
  if (!window.__dcPost || window.__dcIn() || window.__newUser || window.__win || window.__party || !S.scanOf) return;
  try {
    const style = localStorage.getItem("msacc-style") || "1", k = S.scanOf + " " + style, [world, name] = S.scanOf.split("/"); if (!again && localStorage.getItem("msacc-stylesent") === k) return;
    if ((await window.__dcPost("/style", {world, name, style})).ok) localStorage.setItem("msacc-stylesent", k);
  } catch(e){}
}
setTimeout(styleSend, 5000);   // after the login and the style of the season are known
document.addEventListener("click", ev => { if (ev.target.closest(".dbgstyle [data-st]")) setTimeout(styleSend, 0); });
document.addEventListener("click", ev => {
  if (ev.target.closest("#impApply,#impNext") && window.__scanDebug && impReady()){
    const c = IMPW.nmWorld; if (c && charKey(c.name) === charKey($("impName").value)) crWorld(c.world, c.name);   // before the values are applied (nameKnown)
    setTimeout(() => { S.scanOf = S.charName ? cpId({world:cozyWorld(), name:S.charName}) : null; save(); charSend(); }, 0); }   // after the values are applied
  else if (ev.target.closest("#impFinish")){ const gear = IMPW.only !== "stat"; setTimeout(() => { charSend(gear); if (gear) equipSend(); }, 0); }
}, true);
/* characters from before there were pages come from the Worker without a gear score (fillChars): the formula is here, so My Profile fills it in */
async function cpScores(mine){
  const L = mine.filter(c => c.score == null && c.level && !c.fault && c.lvBy !== "cr"); if (!L.length) return;
  const n = window.__scanScores(L.map(({st = {}, ...c}) => ({...st, job:c.job, level:c.level, attackMin:st.atkMin, attackMax:st.atkMax, critDamage:st.critDmg, accuracy:st.acc, gear:c.gear}))); L.forEach((c, i) => c.score = n[i]);
  try { await window.__dcPost("/score", {chars:L.map(c => ({world:c.world, name:c.name, t:c.t, score:c.score, scoreV:GS_V}))}); } catch(e){}
}
/* ---- what others may see: the claimer picks per part, the Worker leaves the rest out ---- */
/* ---- UNCLAIMED: nobody claimed this character, so what we show of it was looked up on another site, typed in, or scanned without a login (Niels, 30 Dec). Under the EXP bar of your own character it
   opens the window that claims it (claimModal), and so does the label at your own (saved) characters; at somebody else's it is only a label ---- */
const CLM = new Map(), CLM_ASK = new Set(), CLM_BACK = "dc_claim_v1"; let clmT = 0, clmFor = "";   // clmFor: the character of the open window · CLM: "world/name" → claimed, null = no answer (yet)
const clmCur = name => !!S.charImported && charKey(S.charName) === charKey(name), clmSave = name => HIST.snaps.filter(s => charKey(s.name) === charKey(name)).reduce((a, b) => a && a.t > b.t ? a : b, null);
const clmTag = name => name && (clmCur(name) || clmSave(name)) ? ` <button type="button" class="uncl" data-clmgo="${esc(name)}" data-tip="<b>Claim this character</b><br>Share a screenshot of your stat window to show that it is yours. Click to see how.">UNCLAIMED</button>` : ` <span class="uncl" data-tip="<b>Unclaimed</b><br>Nobody has shown yet that this character is theirs. A character is claimed with a scan of its stat window, logged in with Discord.">UNCLAIMED</span>`;
function unclaimed(name){   // asked once per visit, all names on the page in one request
  if (!window.__dcGet || window.__newUser && !window.__inPart || !frName(name || "")) return false;
  const k = cpId({world:cozyWorld(), name}); if (!CLM.has(k)){ CLM.set(k, null); CLM_ASK.add(k); clearTimeout(clmT); clmT = setTimeout(clmLoad, 300); }
  return CLM.get(k) === false;
}
async function clmLoad(){
  const L = [...CLM_ASK].slice(0, 200); L.forEach(k => CLM_ASK.delete(k)); if (CLM_ASK.size) clmT = setTimeout(clmLoad, 300);
  for (const w of ["windia", "zenith"]){ const N = L.filter(k => k.startsWith(w)).map(k => k.split("/")[1]); if (!N.length) continue;
    try { const r = await window.__dcGet(`/chars?world=${w}&names=${N.join(",")}`); if (!r.ok) continue; const yes = new Set(r.chars.filter(c => c.claimed).map(cpId)); N.forEach(n => CLM.set(w + "/" + n, yes.has(w + "/" + n))); } catch(e){} }
  renderAll(); renderHistory(); claimBack();
}
const clmOwn = () => !!S.charImported && unclaimed(S.charName);
function claimHead(after){   // under the EXP bar and gear score (renderCharHead)
  let e = $("cbClaim"); if (!e){ e = document.createElement("button"); e.type = "button"; e.id = "cbClaim"; e.className = "cbclaim"; e.dataset.tip = "<b>Claim this character</b><br>Share a screenshot of your stat window to show that it is yours. Click to see how."; e.innerHTML = "<b>UNCLAIMED</b> <span>Claim it with a stat window screenshot</span>"; after.insertAdjacentElement("afterend", e); }
  e.hidden = !clmOwn();
}
function claimOpen(name = S.charName){
  clmFor = name; const inn = window.__dcIn(), done = S.scanOf === cpId({world:cozyWorld(), name}), phone = matchMedia("(max-width:900px)").matches, share = !phone && !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  const opt = (k, ico, t, x) => `<button type="button" class="btn clmopt" data-clm="${k}"><span aria-hidden="true">${ico}</span><span><b>${t}</b><small>${x}</small></span></button>`;
  $("clmWho").textContent = name;
  $("clmBody").innerHTML = `<p>Nobody has claimed this character yet. ${done ? "You already scanned its stat window here, so only the last step is left." : "Show your stat window once and it is yours."}</p>
    <ol class="gsteps"><li class="${inn ? "done" : ""}">Log in with Discord</li>${done ? `<li>Claim it</li>` : `<li>Open <b>CHARACTER STAT</b> in the game and click <b>DETAIL ▸</b>, so both halves show</li><li>Share that window in one of the ways below and check the numbers</li>`}</ol>
    <div class="clmopts">${!inn ? `<button type="button" class="btn primary" data-clmlogin="1" data-dcgo="1">Log in with Discord</button>` : done ? `<button type="button" class="btn primary" data-clm="now">Claim ${esc(name)}</button>`
      : phone ? opt("open", "🖼", "Add my stat window", "A screenshot from your gallery, or your camera")
      : (share ? opt("share", "🖥", "Share my Maple screen", "Pick the MapleStory window, we read it by itself") : "") + opt("open", "📋", "Paste a screenshot", "Windows + Shift + S in the game, then Ctrl + V here") + opt("file", "📁", "Open a screenshot", "Pick a picture you saved")}</div>
    <p class="note">Claimed? Then only your scans change its page. Others can see its stats and equipment there, and you choose on My Profile what to hide.</p>`;
  $("claimModal").classList.add("open");
}
function claimBack(){   // back from the Discord login, or from the block on Quester: the window opens (again)
  let on, who; try { [on, who] = (sessionStorage.getItem(CLM_BACK) || "").split(" "); } catch(e){} if (!on || window.__win) return;
  if (window.__dcSync && !window.__dcSync.settled() && Date.now() - on < 60e3) return void setTimeout(claimBack, 300);   // your saved characters first: loading those starts the page again
  sessionStorage.removeItem(CLM_BACK); const name = who || S.charName; if ((clmCur(name) || clmSave(name)) && unclaimed(name) && Date.now() - on < 6e5) claimOpen(name);
}
addEventListener("load", () => setTimeout(() => { renderCharHead(); renderHistory(); }, 0));   // the first drawing comes before the page can ask the Worker (auth.js)
const claimKeep = (name = "") => { try { sessionStorage.setItem(CLM_BACK, Date.now() + " " + name); } catch(e){} };
document.addEventListener("click", async ev => {
  if (ev.target.closest("#cbClaim")) return claimOpen();
  const tag = ev.target.closest("[data-clmgo]"); if (tag) return claimOpen(tag.dataset.clmgo);
  if (ev.target.closest("[data-clmlogin]")) return claimKeep(clmFor);
  const b = ev.target.closest("[data-clm]"); if (!b) return; const k = b.dataset.clm;
  if (!clmCur(clmFor)) histUse(clmSave(clmFor).id);   // a saved character: the scan and the claim are for the one in use
  if (k === "now"){ b.disabled = true; await charSend(); b.disabled = false; if (clmOwn()) toast("Couldn't claim it. Try again in a moment."); else $("claimModal").classList.remove("open"); return; }
  $("claimModal").classList.remove("open"); openUpdate("stat"); const go = () => k === "share" ? liveStart("stat") : k === "file" && $("impFile").click();
  if (k !== "open" && scanTutNew()) scanTut(go); else go();
});
const CP_PARTS = [["score", "Gear score"], ["stats", "Stats"], ["gear", "Equipment"], ["exp", "EXP"], ["build", "Build and attack"], ["fame", "Fame"], ["levels", "Level and stats over time"], ["posts", "Posts on Maple Leaf"]];
/* the tooltips of the items scanned in this import, as one picture through the relay to the admin page (Ranking), like the stat window */
let EQ_SENT = 0;
async function equipSend(){
  if (window.__newUser || !scanUploadOn() || S.scanOf !== cpId({world:cozyWorld(), name:S.charName || ""})) return;
  const L = SLOTS.map(s => s[0]).filter(k => S.gear[k] && IMGS[k] && IMGS[k].src && IMGS[k].t >= (IMPW.from || S.charImported)).map(k => ({slot:k, ...S.gear[k], ...IMGS[k]})), t = Math.max(...L.map(x => x.t));
  if (!L.length || t <= EQ_SENT) return; EQ_SENT = t;
  const data = {source:"equip-scan", discord:dbgUser(), auto:true, form:{name:S.charName}, items:L.map(x => ({slot:x.slot, name:x.name, plus:x.plus, stats:Object.entries({...x.st, ...x.ex}).filter(e => e[1]).map(e => e.join(" ")).join(", ")}))};
  try {
    const P = await Promise.all(L.map(x => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = x.src; })));
    const n = Math.min(4, P.length), w = Math.max(...P.map(i => i.width)), rows = []; for (let i = 0; i < P.length; i += n) rows.push(P.slice(i, i + n));
    const c = document.createElement("canvas"), x = c.getContext("2d"), hs = rows.map(r => Math.max(...r.map(i => i.height))); c.width = n * (w + 8) - 8; c.height = hs.reduce((a, h) => a + h + 8, -8);
    rows.forEach((r, j) => r.forEach((im, i) => x.drawImage(im, i * (w + 8), hs.slice(0, j).reduce((a, h) => a + h + 8, 0))));
    const s = document.createElement("canvas"), k = Math.min(1, 640 / Math.max(c.width, c.height)); s.width = c.width * k; s.height = c.height * k; s.getContext("2d").drawImage(c, 0, 0, s.width, s.height);
    const jpg = (v, q) => v.toDataURL("image/jpeg", q).split(",")[1];
    await fetch(DBG_RELAY, {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({data, photos:[jpg(c, .92)], thumb:jpg(s, .8)})});
  } catch(e){ EQ_SENT = 0; }
}
/* ---- "Scan gear" on 86Hub: ?from=86hub&name=xEris&world=Windia, read in auth.js. Discord login first, then the import with that world and name filled in.
   The name in the link only fills the box: whose character it is comes from the login ---- */
{ const K = "dc_86hub_v1", get = () => { try { return JSON.parse(sessionStorage.getItem(K)); } catch(e){ return null; } }, drop = () => sessionStorage.removeItem(K), end = Date.now() + 8000;
  const go = () => { const h = get(); if (!h || window.__newUser) return;
    if (window.__dcIn && !window.__dcIn()){ $("hubWho").textContent = h.name || "your character"; $("hubModal").classList.add("open"); return; }
    if (window.__dcSync && !window.__dcSync.settled() && Date.now() < end) return void setTimeout(go, 200);   // your saved characters first: loading those starts the page again
    drop(); if (h.world){ S.cozyWorld = h.world; save(); renderAll(); }
    FROM_WELCOME = !hasChar(); $("btnNewScan").click(); IMPW.hub = h.name;
    $("impHub").innerHTML = `<b>86Hub</b> asks for the gear score of ${h.name ? `<b>${esc(h.name)}</b>` : "your character"}${h.world ? ` (${h.world === "zenith" ? "Zenith" : "Windia"})` : ""}. Scan your stat window, then your equipment.`; };
  addEventListener("load", () => setTimeout(go, 0));
  $("hubModal").addEventListener("click", ev => { if (ev.target.closest("[data-close]")) drop(); }); }
/* ---- the page ---- */
const CP = {key:null, st:"", c:null, mine:[], lv:"", st1:[], fold:false};   // st1: the stats of its scans, the last of each day
async function cpLoad(k, key){
  const now = () => CP.key === key;
  try {
    const mine = window.__dcIn() ? await window.__dcGet("/chars?mine=1") : null; if (!now()) return;
    CP.mine = mine && mine.ok ? mine.chars : [];
    if (!window.__newUser){ cpScores(CP.mine); const c = {world:cozyWorld(), name:S.charName || ""}; if (S.charImported && !S.scanOf && CP.mine.some(m => cpId(m) === cpId(c))){ S.scanOf = cpId(c); save(); } }   // yours: equipment you scan from now on goes to its page
    if (k.me){ if (mine && !mine.ok) throw 0; CP.c = CP.mine.find(c => charKey(c.name) === charKey(S.charName)) || CP.mine[0] || null; }
    else { CP.c = CP.mine.find(c => cpId(c) === cpId(k)) || null; if (!CP.c){ const r = await window.__dcGet(`/chars?world=${k.world}&name=${k.name}`); if (!now()) return; if (!r.ok) throw 0; CP.c = r.char; } }
    CP.st = "ok";
  } catch(e){ if (now()) CP.st = "err"; }
  if (!now()) return; renderCharPage();
  const c = CP.c; if (!c || c.hide.includes("levels") && !c.mine) return;
  if (c.mine || !c.hide.includes("stats")) try { const j = await window.__dcGet(`/chars?world=${c.world}&name=${c.name}&stats=1`); if (!now()) return;
    if (j.ok && j.stats){ CP.st1 = lvDays([...j.stats.map(([t, st]) => ({t, st})), ...(c.st && c.lvBy !== "cr" && !c.fault ? [{t:c.t, st:c.st}] : [])]); renderCharPage(); } } catch(e){}
  try { const j = await (await fetch(`${CR_HIST}?world=${c.world}&name=${c.name}`)).json(); if (!now() || !j.ok) return;
    CP.lv = lvChart([...j.levels.map(x => ({t:+x[0], lv:+x[1]})).filter(p => p.lv <= c.level), {t:c.t, lv:c.level}]); renderCharPage(); } catch(e){}
}
const cpPic = c => `<div class="hpict"><img src="https://classicrank.com/api/avatar/${c.world}/${encodeURIComponent(c.name)}" alt="" referrerpolicy="no-referrer" onerror="this.replaceWith('🧍')"></div>`;
/* a stat over time under its number, only when it changed: the same days as in the tip */
function cpLine(k){
  const P = CP.st1.filter(p => Number.isFinite(p.st[k])), V = P.map(p => p.st[k]), lo = Math.min(...V), hi = Math.max(...V), a = P[0], b = P[P.length - 1]; if (P.length < 2 || lo === hi) return "";
  return `<svg viewBox="0 0 100 22" preserveAspectRatio="none" role="img" aria-label="${a.st[k]} on ${crDay(a.t, true)}, ${b.st[k]} on ${crDay(b.t, true)}" data-tip="${esc(P.slice(-10).map(p => `${crDay(p.t)}: <b>${fmt(p.st[k])}</b>`).join("<br>"))}"><path d="${P.map((p, i) => `${i ? "L" : "M"}${((p.t - a.t) / (b.t - a.t) * 100).toFixed(1)} ${(20 - (p.st[k] - lo) / (hi - lo) * 18).toFixed(1)}`).join("")}"/></svg>`;
}
/* your medals, the same for all your characters and without a login too: this is the only place with the buttons to the medals window: one opens it at the medals, one at the borders (Niels, 26 Dec) */
const cpMedals = () => { const W = medalWon(); return cpHead("Medals", `${W.length} of ${MEDALS.length} earned`, "glance") + `<section class="panel cpsec" id="profMedals">${W.length ? `<div class="cpmed">${W.map(k => { const m = medalOf(k), r = medalRank(k); return `<div title="${esc(m.d(m.at[r - 1]))}">${medalPic(k)}<b>${m.n}</b><span class="mrk r${medalTier(m, r)}">${medalName(m, r)}</span></div>`; }).join("")}</div>` : `<p class="note">No medals yet. You earn them as your character grows and by using the site.</p>`}<button type="button" class="btn" data-medals="all">All medals</button> <button type="button" class="btn mall${MED.call && !MED.called ? " call" : ""}" data-medals="borders">All borders${framePicks() ? " 🎁" : ""}</button> ${bannerBtn()}</section>`; };
const cpHead = (t, sub, c) => `<div class="sechead" data-c="${c || "char"}"><b>${t}</b><span class="sh-sub">${sub || ""}</span></div>`;
const cpEmpty = (ico, t, x, btn) => `<section class="panel hempty"><div style="font-size:34px">${ico}</div><b>${t}</b><div class="note">${x}</div>${btn || ""}</section>`;
const cpGo = () => window.__dcIn() ? `<button type="button" class="btn primary" data-newscan="1">Scan my stat window</button>` : `<button type="button" class="btn primary" data-dcgo="1">Log in with Discord</button>`;
function renderCharPage(){
  const k = cpKey(), box = $("charBody"); if (!k || !box || !window.__dcGet) return;
  const key = (window.__dcIn() ? "in:" : "out:") + (k.me ? "me" : cpId(k));
  if (CP.key !== key){ Object.assign(CP, {key, st:"load", c:null, mine:[], lv:"", st1:[]}); if (!(k.me && !window.__dcIn())) cpLoad(k, key); else CP.st = "ok"; }
  const c = CP.c;
  let h;
  if (CP.st === "load") h = cpEmpty("⏳", "Loading…", "");
  else if (CP.st === "err") h = cpEmpty("📡", "Couldn't reach the server", "Try again in a moment.", `<button type="button" class="btn" data-cpagain="1">Try again</button>`);
  else if (!c && k.me) h = cpHead("My profile") + cpEmpty("🪪", window.__dcIn() ? "No characters claimed yet" : "Your character gets its own page",
    window.__dcIn() ? "Scan the stat window of your character while you are logged in. That claims it, and its page shows up here." : "Log in with Discord and scan the stat window of your character. That claims it, and its page shows up here.", cpGo());
  else if (!c) h = cpHead(esc(k.name)) + cpEmpty("🔍", `There is no page for ${esc(k.name)} here`, "A character gets its page once its stat window is scanned on Damagecheck.");
  else {
    const off = p => c.hide.includes(p), gone = p => off(p) && !c.mine, mark = p => off(p) ? "hidden for others" : "";   // gone: not for you
    const J = JOBS[c.job] || {label:c.job}, gear = {...c.gear}, items = (cleanGear(gear, J.cls, c.level), Object.keys(gear).length), s = {st:c.st, gear, job:c.job}, sk = c.skill && SKILLS.find(x => x.k === c.skill), pc = c.exp;
    const facts = [["Gear score", c.score != null ? fmt(c.score) : null], ["Build", c.build], ["Main attack", sk ? sk.name + (c.skillLv ? ` · Lv ${c.skillLv}` : "") : null], ["Fame", c.fame], ["Last scan", c.lvBy === "cr" ? null : crDay(c.t, true)]].filter(x => x[1] != null && x[1] !== "");
    h = (c.mine && CP.mine.length > 1 ? cpHead("My characters", "pick one to see its page") + `<div class="hchars">${CP.mine.map(m => `<a class="panel hchr ${cpId(m) === cpId(c) ? "on" : ""}" href="${cpLink(m)}">${cpPic(m)}<div><h3>${esc(m.name)}</h3><p><b>Lv ${m.level || "?"}</b> · ${esc((JOBS[m.job] || {}).label || m.job)}</p></div></a>`).join("")}</div>` : "")
      + cpHead(c.mine ? "My profile" : "Character")
      + `<section class="panel cphead">${cpPic(c)}<div class="cpwho"><h2>${esc(c.name)}</h2><p><b>Lv ${c.level || "?"}</b>${c.lvBy === "cr" ? ` <small title="Never scanned here, so this is the level on ClassicRank">(ClassicRank)</small>` : ""} · ${esc(J.label)} · <img src="${WORLD_ICON[c.world]}" alt=""> ${c.world === "zenith" ? "Zenith" : "Windia"}</p>
          ${pc != null ? `<div class="expbar"><b>EXP.</b><span class="ebx"><i style="width:${pc}%"></i></span><span>[${pc}%]</span></div>` : ""}
          ${c.claimed ? `<span class="hin">${c.mine ? "✓ Yours" : "✓ Claimed"}</span>` : clmTag(c.world === cozyWorld() && c.name)}</div>
        <dl class="cpfacts">${facts.map(([l, v]) => `<div><dt>${l}</dt><dd>${esc(String(v))}</dd></div>`).join("")}</dl>
        ${c.mine ? `<details class="cpact cpshow"${CP.fold ? " open" : ""}><summary><b>What others see</b>${c.hide.length ? `${c.hide.length} of ${CP_PARTS.length} parts hidden` : "everything"}</summary><p class="note">Tap a part to hide or show it. You always see everything.</p><div>${CP_PARTS.map(([p, l]) => `<button type="button" class="btn small" data-cphide="${p}" aria-pressed="${!off(p)}">${off(p) ? "🚫" : "👁"} ${l}</button>`).join("")}</div>${foldEnd(".cpshow>summary", "this part")}</details>` : ""}
        ${c.mine && (c.fault || !c.level) ? `<div class="cpact" role="status"><p><b class="bad">▲ This scan doesn't count</b> ${esc(c.fault || "The level wasn't read")}. Others don't see this character until you scan your stat window again.</p><button type="button" class="btn primary" data-newscan="1">Scan again</button></div>` : ""}
        ${c.mine || c.can ? `<div class="cpact"><p>${c.open ? "Everyone with the link can see this page." : "This page isn't public yet."}</p>${c.open ? `<button type="button" class="btn" data-cpcopy="${cpLink(c)}">Copy link</button>` : ""}${c.can ? `<button type="button" class="btn" data-cprelease="${cpId(c)}" data-tip="<b>Release</b><br>Lets go of this character, so it is no longer linked to ${c.mine ? "your" : "its"} account. For a character that isn't ${c.mine ? "yours" : "theirs"}, for example after a misread name.<br>Its equipment goes off its page, and another Discord account can claim it. You are asked to confirm first.">Release</button>` : ""}</div>` : ""}</section>`
      + (c.mine ? cpMedals() : "")
      + (gone("stats") && !CP.lv ? "" : cpHead(gone("stats") ? "Level over time" : CP.lv ? "Level and stats over time" : "Stats", [off("stats") && c.mine ? "stats hidden for others" : "", off("levels") && c.mine ? "over time hidden for others" : "", CP.st1.length > 1 && !gone("stats") ? `stats since ${crDay(CP.st1[0].t, true)}` : ""].filter(x => x).join(" · ") || (gone("stats") ? "" : "from the stat window"))
        + `<section class="panel cpsec cpover${CP.lv ? " cpboth" : ""}">${CP.lv}${gone("stats") ? "" : histStats(s, CP.st1.length > 1 ? CP.st1[0] : null, cpLine)}</section>`)
      + (!c.claimed || gone("gear") ? "" : cpHead("Equipment", mark("gear") || `${items} item${items === 1 ? "" : "s"}`) + `<section class="panel cpsec">${items ? histEquip(s) : `<div class="note">No equipment scanned yet.</div>`}</section>`);
  }
  if (k.me && !(CP.st === "ok" && c)) h += cpMedals();
  if (box.dataset.h !== h){ box.dataset.h = h; box.innerHTML = h; }
}
document.addEventListener("click", async ev => {
  if (ev.target.closest("[data-cpagain]")){ CP.key = null; renderCharPage(); return; }
  const cp = ev.target.closest("[data-cpcopy]"); if (cp){ try { await navigator.clipboard.writeText(location.origin + location.pathname + cp.dataset.cpcopy); toast("✓ Link copied"); } catch(e){ location.hash = cp.dataset.cpcopy; toast("Copy the link from the address bar"); } return; }
  const hb = ev.target.closest("[data-cphide]"); if (hb){ const c = CP.c, p = hb.dataset.cphide; if (hb.disabled) return; document.querySelectorAll("[data-cphide]").forEach(b => b.disabled = true);
    try { const r = await window.__dcPost("/hide", {world:c.world, name:c.name, hide:c.hide.includes(p) ? c.hide.filter(x => x !== p) : [...c.hide, p]}); if (!r.ok) throw 0; c.hide = r.hide; } catch(e){ toast("Couldn't save that. Try again in a moment."); }
    $("charBody").dataset.h = ""; renderCharPage(); const f = document.querySelector(`[data-cphide="${p}"]`); if (f) f.focus({preventScroll:true}); return; }
  const rl = ev.target.closest("[data-cprelease]"); if (rl){ $("relOk").dataset.id = rl.dataset.cprelease; $("relWho").textContent = CP.c.name; $("releaseModal").classList.add("open"); return; }
  if (!ev.target.closest("#relOk")) return;
  $("releaseModal").classList.remove("open"); const [world, name] = $("relOk").dataset.id.split("/");
  try { const r = await window.__dcPost("/unclaim", {world, name}); if (!r.ok) throw 0; if (S.scanOf === world + "/" + name){ S.scanOf = null; save(); } CLM.set(world + "/" + name, false); renderCharHead(); renderHistory(); toast("✓ Released: another account can claim it now"); CP.key = null; renderCharPage(); } catch(e){ toast("Couldn't release it. Try again in a moment."); }
});
document.addEventListener("toggle", ev => { if (ev.target.matches(".cpshow")) CP.fold = ev.target.open; }, true);   // stays open while you hide parts
