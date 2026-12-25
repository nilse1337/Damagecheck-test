/* ================= CHARACTER PAGES (#char/<world>/<name>) AND MY PROFILE (#profile) =================
   After a stat window scan, and again after the equipment, the character goes to the auth Worker (/scan: name, world, level, job, stats, equipment, gear score). Logged in with Discord = the
   scan claims it. The Worker decides who may see what (CHARS_PUBLIC in auth/worker.js). Pictures come from ClassicRank. */
const cpKey = () => { const m = location.hash.match(/^#char\/(windia|zenith)\/([A-Za-z0-9]{3,12})$/); return location.hash === "#profile" ? {me:true} : m ? {world:m[1], name:m[2]} : null; };
const cpLink = c => `#char/${c.world}/${c.name}`, cpId = c => c.world + "/" + c.name.toLowerCase();
/* ---- sending: S.scanOf = the character whose stat window was scanned here, so typed-in characters are never sent ---- */
const charBody = (s, c, score) => ({...c, level:s.lv, job:s.job, score, scoreV:GS_V, st:s.st, fame:s.fame, exp:s.exp && s.exp.pct, build:s.build && buildName(s.build), skill:s.skill, skillLv:s.skillLv,
  gear:Object.fromEntries(Object.entries(s.gear || {}).map(([k, g]) => [k, {name:g.name, sub:g.sub, plus:g.plus, slots:g.slots, st:g.st}]))});   // s = a save of the history
async function charSend(withGear){
  if (!window.__dcPost || window.__newUser || !S.charImported || !/^[A-Za-z0-9]{3,12}$/.test(S.charName || "")) return;
  const c = {world:cozyWorld(), name:S.charName}; if (S.scanOf !== cpId(c)) return;
  const s = snapNow("");
  try {
    const b = charBody(s, c, gearScore().n), r = await window.__dcPost("/scan", {...b, equip:withGear, gear:withGear ? b.gear : undefined});
    if (r.ok && !r.saved && window.__dcIn()) toast(`${esc(c.name)} is already claimed by another Discord account, so its page wasn't changed.`);
    if (cpKey()){ CP.key = null; renderCharPage(); }
  } catch(e){}
}
document.addEventListener("click", ev => {
  if (ev.target.closest("#impApply,#impNext") && window.__scanDebug && impReady()) setTimeout(() => { S.scanOf = S.charName ? cpId({world:cozyWorld(), name:S.charName}) : null; save(); charSend(); }, 0);   // after the values are applied
  else if (ev.target.closest("#impFinish")){ const gear = IMPW.only !== "stat"; setTimeout(() => { charSend(gear); if (gear) equipSend(); }, 0); }
}, true);
/* ---- characters you scanned while logged in before there were pages: claimed by themselves (the Worker says which names, oldScans), with the values of their newest save here.
   ClassicRank says which world. A name it doesn't know was misread, except the character you are using now ---- */
const CP_OLD = "dc_oldclaim_v1", cpMeId = () => (window.mfDiscord || {}).id;
let cpOldRun = null;
const claimOld = names => cpOldRun = cpOldRun || (async () => {   // how many became yours
  const L = names.map(n => ({n, s:[...HIST.snaps].reverse().find(s => charKey(s.name) === n && JOBS[s.job] && s.lv)})).filter(x => x.s), at = {}; let done = 0;
  for (const world of L.length ? ["windia", "zenith"] : []) for (let i = 0; i < L.length; i += 20){
    if (i || world === "zenith") await new Promise(r => setTimeout(r, 1100));   // 20 names a request, about one a second (their rules without a key)
    const r = await fetch(`${CR_API.slice(0, -1)}?names=${L.slice(i, i + 20).map(x => x.n).join(",")}&world=${world}&fields=name,level,family`, {referrerPolicy:"no-referrer"}); if (!r.ok) throw new Error("classicrank " + r.status);
    for (const d of (await r.json()).data){ const x = L.find(y => y.n === charKey(d.name)), f = String(d.family || "").toLowerCase(); if (!x || f && f !== "beginner" && x.s.job !== "beginner" && f !== JOBS[x.s.job].cls) continue;
      const off = Math.abs(d.level - x.s.lv); if (!at[x.n] || off < at[x.n].off) at[x.n] = {world, off}; } }
  for (const {n, s} of L){
    const cur = S.charImported && charKey(S.charName) === n, world = at[n] ? at[n].world : cur ? cozyWorld() : null; if (!world) continue;
    const st = s.st || {}, score = cur ? gearScore().n : (window.__scanScores([{job:s.job, level:s.lv, str:st.str, dex:st.dex, int:st.int, luk:st.luk, attackMin:st.atkMin, attackMax:st.atkMax, magic:st.magic, critRate:st.critRate, critDamage:st.critDmg, accuracy:st.acc, gear:s.gear || {}}]) || [])[0];
    const r = await window.__dcPost("/scan", {...charBody(s, {world, name:s.name}, score), old:1}); if (!r.ok) throw new Error(r.error);
    if (r.claimed){ done++; if (cur && world === cozyWorld()){ S.scanOf = world + "/" + n; save(); } } }
  return done;
})().finally(() => { cpOldRun = null; });
// once per account on this browser, without opening My Profile
{ let tries = 0; const iv = setInterval(async () => {
    if (++tries > 30 || window.__newUser || !window.__dcSync) return clearInterval(iv);
    const id = cpMeId(); if (!id || document.hidden || cpKey()) return;
    const ok = window.__dcSync.settled(); if (!ok && tries < 4) return;   // first the saves of your other devices
    clearInterval(iv); if (localStorage.getItem(CP_OLD) === id) return;
    try { const j = await window.__dcGet("/chars?mine=1"); if (!j.ok) return; const n = await claimOld(j.old); if (ok) localStorage.setItem(CP_OLD, id);
      if (n) toast(`✓ ${n === 1 ? "Your character has its own page" : n + " of your characters have their own page"} now: see My Profile`); } catch(e){} }, 5000); }
/* ---- what others may see: the claimer picks per part, the Worker leaves the rest out ---- */
const CP_PARTS = [["score", "Gear score"], ["stats", "Stats"], ["gear", "Equipment"], ["exp", "EXP"], ["build", "Build and attack"], ["fame", "Fame"], ["levels", "Level over time"]];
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
const CP = {key:null, st:"", c:null, mine:[], lv:""};
async function cpLoad(k, key){
  const now = () => CP.key === key;
  try {
    let mine = window.__dcIn() ? await window.__dcGet("/chars?mine=1") : null; if (!now()) return;
    if (mine && mine.ok && mine.old.length && k.me && !window.__newUser){ let n = 0; try { n = await claimOld(mine.old); } catch(e){} if (n) mine = await window.__dcGet("/chars?mine=1"); if (!now()) return; }
    CP.mine = mine && mine.ok ? mine.chars : [];
    if (k.me){ if (mine && !mine.ok) throw 0; CP.c = CP.mine.find(c => charKey(c.name) === charKey(S.charName)) || CP.mine[0] || null; }
    else { CP.c = CP.mine.find(c => cpId(c) === cpId(k)) || null; if (!CP.c){ const r = await window.__dcGet(`/chars?world=${k.world}&name=${k.name}`); if (!now()) return; if (!r.ok) throw 0; CP.c = r.char; } }
    CP.st = "ok";
  } catch(e){ if (now()) CP.st = "err"; }
  if (!now()) return; renderCharPage();
  const c = CP.c; if (!c || c.hide.includes("levels") && !c.mine) return;
  try { const j = await (await fetch(`${CR_HIST}?world=${c.world}&name=${c.name}`)).json(); if (!now() || !j.ok) return;
    CP.lv = lvChart([...j.levels.map(x => ({t:+x[0], lv:+x[1]})).filter(p => p.lv <= c.level), {t:c.t, lv:c.level}]); renderCharPage(); } catch(e){}
}
const cpPic = c => `<div class="hpict"><img src="https://classicrank.com/api/avatar/${c.world}/${encodeURIComponent(c.name)}" alt="" referrerpolicy="no-referrer" onerror="this.replaceWith('🧍')"></div>`;
const cpHead = (t, sub, c) => `<div class="sechead" data-c="${c || "char"}"><b>${t}</b><span class="sh-sub">${sub || ""}</span></div>`;
const cpEmpty = (ico, t, x, btn) => `<section class="panel hempty"><div style="font-size:34px">${ico}</div><b>${t}</b><div class="note">${x}</div>${btn || ""}</section>`;
const cpGo = () => window.__dcIn() ? `<button type="button" class="btn primary" data-newscan="1">Scan my stat window</button>` : `<button type="button" class="btn primary" data-dcgo="1">Log in with Discord</button>`;
function renderCharPage(){
  const k = cpKey(), box = $("charBody"); if (!k || !box || !window.__dcGet) return;
  const key = (window.__dcIn() ? "in:" : "out:") + (k.me ? "me" : cpId(k));
  if (CP.key !== key){ Object.assign(CP, {key, st:"load", c:null, mine:[], lv:""}); if (!(k.me && !window.__dcIn())) cpLoad(k, key); else CP.st = "ok"; }
  const c = CP.c;
  let h;
  if (CP.st === "load") h = cpEmpty("⏳", "Loading…", "");
  else if (CP.st === "err") h = cpEmpty("📡", "Couldn't reach the server", "Try again in a moment.", `<button type="button" class="btn" data-cpagain="1">Try again</button>`);
  else if (!c && k.me) h = cpHead("My profile") + cpEmpty("🪪", window.__dcIn() ? "No characters claimed yet" : "Your character gets its own page",
    window.__dcIn() ? "Scan the stat window of your character while you are logged in. That claims it, and its page shows up here." : "Log in with Discord and scan the stat window of your character. That claims it, and its page shows up here.", cpGo());
  else if (!c) h = cpHead(esc(k.name)) + cpEmpty("🔍", `There is no page for ${esc(k.name)} here`, "A character gets its page once its stat window is scanned on Damagecheck.");
  else {
    const off = p => c.hide.includes(p), gone = p => off(p) && !c.mine, mark = p => off(p) ? "hidden for others" : "";   // gone: not for you
    const J = JOBS[c.job] || {label:c.job}, gear = c.gear || {}, items = Object.keys(gear).length, s = {st:c.st, gear, job:c.job}, sk = c.skill && SKILLS.find(x => x.k === c.skill), pc = c.exp;
    const facts = [["Gear score", c.score != null ? fmt(c.score) : null], ["Build", c.build], ["Main attack", sk ? sk.name + (c.skillLv ? ` · Lv ${c.skillLv}` : "") : null], ["Fame", c.fame], ["Last scan", crDay(c.t, true)]].filter(x => x[1] != null && x[1] !== "");
    h = (c.mine && CP.mine.length > 1 ? cpHead("My characters", "pick one to see its page") + `<div class="hchars">${CP.mine.map(m => `<a class="panel hchr ${cpId(m) === cpId(c) ? "on" : ""}" href="${cpLink(m)}">${cpPic(m)}<div><h3>${esc(m.name)}</h3><p><b>Lv ${m.level}</b> · ${esc((JOBS[m.job] || {}).label || m.job)}</p></div></a>`).join("")}</div>` : "")
      + cpHead(c.mine ? "My profile" : "Character")
      + `<section class="panel cphead">${cpPic(c)}<div class="cpwho"><h2>${esc(c.name)}</h2><p><b>Lv ${c.level}</b> · ${esc(J.label)} · <img src="${WORLD_ICON[c.world]}" alt=""> ${c.world === "zenith" ? "Zenith" : "Windia"}</p>
          ${pc != null ? `<div class="expbar"><b>EXP.</b><span class="ebx"><i style="width:${pc}%"></i></span><span>[${pc}%]</span></div>` : ""}
          <span class="${c.claimed ? "hin" : "cpfree"}">${c.mine ? "✓ Yours" : c.claimed ? "✓ Claimed" : "Not claimed yet"}</span></div>
        <dl class="cpfacts">${facts.map(([l, v]) => `<div><dt>${l}</dt><dd>${esc(String(v))}</dd></div>`).join("")}</dl>
        ${c.mine ? `<div class="cpact cpshow"><p><b>What others see</b> Tap a part to hide or show it. You always see everything.</p><div>${CP_PARTS.map(([p, l]) => `<button type="button" class="btn small" data-cphide="${p}" aria-pressed="${!off(p)}">${off(p) ? "🚫" : "👁"} ${l}</button>`).join("")}</div></div>` : ""}
        ${c.mine || c.can ? `<div class="cpact"><p>${c.open ? "Everyone with the link can see this page." : "This page isn't public yet."}</p>${c.open ? `<button type="button" class="btn" data-cpcopy="${cpLink(c)}">Copy link</button>` : ""}${c.can ? `<button type="button" class="btn" data-cprelease="${cpId(c)}" title="For a character that isn't yours, for example after a misread name">Release</button>` : ""}</div>` : ""}</section>`
      + (gone("stats") ? "" : cpHead("Stats", mark("stats") || "from the stat window") + `<section class="panel cpsec">${histStats(s)}</section>`)
      + (!c.claimed || gone("gear") ? "" : cpHead("Equipment", mark("gear") || `${items} item${items === 1 ? "" : "s"}`) + `<section class="panel cpsec">${items ? histEquip(s) : `<div class="note">No equipment scanned yet.</div>`}</section>`)
      + (CP.lv ? cpHead("Level over time", mark("levels"), "glance") + `<section class="panel cpsec">${CP.lv}</section>` : "");
  }
  if (box.dataset.h !== h){ box.dataset.h = h; box.innerHTML = h; }
}
document.addEventListener("click", async ev => {
  if (ev.target.closest("[data-cpagain]")){ CP.key = null; renderCharPage(); return; }
  const cp = ev.target.closest("[data-cpcopy]"); if (cp){ try { await navigator.clipboard.writeText(location.origin + location.pathname + cp.dataset.cpcopy); toast("✓ Link copied"); } catch(e){ location.hash = cp.dataset.cpcopy; toast("Copy the link from the address bar"); } return; }
  const hb = ev.target.closest("[data-cphide]"); if (hb){ const c = CP.c, p = hb.dataset.cphide; if (hb.disabled) return; document.querySelectorAll("[data-cphide]").forEach(b => b.disabled = true);
    try { const r = await window.__dcPost("/hide", {world:c.world, name:c.name, hide:c.hide.includes(p) ? c.hide.filter(x => x !== p) : [...c.hide, p]}); if (!r.ok) throw 0; c.hide = r.hide; } catch(e){ toast("Couldn't save that. Try again in a moment."); }
    $("charBody").dataset.h = ""; renderCharPage(); const f = document.querySelector(`[data-cphide="${p}"]`); if (f) f.focus({preventScroll:true}); return; }
  const rl = ev.target.closest("[data-cprelease]"); if (!rl) return;
  if (!rl.classList.contains("sure")){ rl.classList.add("sure"); rl.textContent = "Release it?"; setTimeout(() => { if (rl.isConnected){ rl.classList.remove("sure"); rl.textContent = "Release"; } }, 3500); return; }   // two clicks, like the ✕ on Characters
  const [world, name] = rl.dataset.cprelease.split("/");
  try { const r = await window.__dcPost("/unclaim", {world, name}); if (!r.ok) throw 0; if (S.scanOf === world + "/" + name){ S.scanOf = null; save(); } toast("✓ Released: another account can claim it now"); CP.key = null; renderCharPage(); } catch(e){ toast("Couldn't release it. Try again in a moment."); }
});
