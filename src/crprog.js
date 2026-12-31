/* ================= YOUR PROGRESS: YOUR LEVEL OVER TIME =================
   A small graph of [{t: ms, lv}], one point per scan, for the Your progress tile. */
const crDay = (t, y) => new Date(t).toLocaleDateString("en-GB", y ? {day:"numeric", month:"short", year:"numeric"} : {day:"numeric", month:"short"});
/* only the last scan of each day; days in between where nothing changed stay out of the way of the line but keep their hover */
function lvDays(P){ const D = new Map(); [...P].sort((a, b) => a.t - b.t).forEach(p => D.set(new Date(p.t).toDateString(), p)); return [...D.values()]; }
function lvChart(P){
  const D = lvDays(P); if (D.length < 2) return "";
  const W = 300, H = 118, L = 30, R = 10, T = 12, B = 20, t0 = D[0].t, t1 = D[D.length - 1].t, lo = Math.min(...D.map(p => p.lv)), hi = Math.max(...D.map(p => p.lv)), a = lo === hi ? lo - 1 : lo, b = lo === hi ? hi + 1 : hi;
  const X = t => +(L + (t - t0) / (t1 - t0) * (W - L - R)).toFixed(1), Y = v => +(T + (b - v) / (b - a) * (H - T - B)).toFixed(1);
  const line = D.map((p, i) => `${i ? "L" : "M"}${X(p.t)} ${Y(p.lv)}`).join(""), end = D[D.length - 1], base = H - B;
  const ys = lo === hi ? [lo] : b - a >= 4 ? [a, Math.round((a + b) / 2), b] : [a, b], mid = new Date((t0 + t1) / 2).getTime(), days = (t1 - t0) / 864e5;
  const xs = [[t0, "start"], ...(days >= 4 ? [[mid, "middle"]] : []), [t1, "end"]];
  // every day gets a strip as wide as half the way to its neighbours, so you don't have to hit the dot
  const hit = D.map((p, i) => { const x = X(p.t), l = i ? (X(D[i - 1].t) + x) / 2 : L - 6, r = i < D.length - 1 ? (X(D[i + 1].t) + x) / 2 : W, d = i ? p.lv - D[i - 1].lv : 0, y = Y(p.lv), up = y + 18 > base;   // the level under the dot (Niels, 28 Dec), above it where the dates are in the way; the line leaves room for it
    return `<g class="lvh" data-tip="${esc(`<b>Level ${p.lv}</b>${d ? ` (${d > 0 ? "+" : "−"}${Math.abs(d)})` : ""}<br>${crDay(p.t, true)}`)}"><rect x="${l}" y="0" width="${Math.max(1, r - l).toFixed(1)}" height="${H}"/><path d="M${x} ${T}V${up ? y - 21 : y}${up ? "" : `M${x} ${Math.min(base, y + 20)}V${base}`}"/><circle cx="${x}" cy="${y}" r="4"/><text x="${x}" y="${y + (up ? -9 : 17)}" text-anchor="middle">${p.lv}</text></g>`; }).join("");
  return `<div class="lvc gctl"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Level ${D[0].lv} on ${crDay(t0, true)}, level ${end.lv} on ${crDay(t1, true)}`)}">
    ${ys.map(v => `<line class="g" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join("")}
    ${xs.map(([t, an]) => `<text x="${an === "end" ? W - 2 : X(t)}" y="${H - 4}" text-anchor="${an}">${crDay(t)}</text>`).join("")}
    <path class="a" d="${line}L${X(t1)} ${base}L${X(t0)} ${base}Z"/><path class="l" d="${line}"/><circle class="e" cx="${X(t1)}" cy="${Y(end.lv)}" r="4"/>${hit}</svg></div>`;
}
/* ClassicRank (classicrank.com/developer): anyone may ask for one character from the page itself: its level now, when it got that level and
   when it was last seen. Every level before that comes from our own Worker (/levels in src/auth/worker.js), which holds the key for their history.
   Kept in S.crLv["world/name"] = {L:[[when it got the level, level], …], seen}. Asked at most every 6 hours, and only while the tile is on the page.
   The link to ClassicRank stands in About & credits (Niels, 22 Dec) */
const CR_API = "https://classicrank.com/api/v1/characters/", CR_HIST = "https://damagecheck-auth.damagecheck.workers.dev/levels", CR_ASKED = {}, CR_WAIT = 6 * 3600e3;
/* A name exists in only one of the two worlds, so ClassicRank is asked without a world and its answer says which one it is. crWorld: the world at the top follows that */
async function crWhere(name){   // the world of a name, or null: not there, or another class than yours (then it's someone else)
  const r = await fetch(`${CR_API}${encodeURIComponent(name)}?fields=name,family`, {referrerPolicy:"no-referrer", signal:AbortSignal.timeout(8000)}).then(r => r.ok ? r.json() : null).catch(() => null), d = r && r.data, f = d && String(d.family || "").toLowerCase();
  return d && !(S.charImported && ["warrior", "magician", "bowman", "thief"].includes(f) && S.char.cls !== "beginner" && f !== S.char.cls) ? d.world : null;
}
function crWorld(w, name){
  const old = cozyWorld(); if (!WORLD_ICON[w] || w === old) return;
  S.cozyWorld = w; HIST.snaps.forEach(s => { if (s.world && charKey(s.name) === charKey(name)) s.world = w; }); HCH = null; histSave();   // its saves go along, else it would be a second character
  if (S.scanOf === cpId({world:old, name})) S.scanOf = cpId({world:w, name});
  save(); renderAll(); toast(`🌍 ${esc(name)} is in ${worldName()}, so your world is now ${worldName()}`);
}
/* the character you have open, once per visit and again when you open another one: the site goes to its world by itself (Niels, 31 Dec). Not on the party finder with a link to a world's parties */
let crWorldOf = window.__party && /^#(windia|zenith)/.test(location.hash) ? charKey(S.charName) : "";
setInterval(async () => {
  const k = charKey(S.charName); if (k === crWorldOf || !S.charImported || !/^[a-z0-9]{3,12}$/.test(k) || !crFree()) return;
  crWorldOf = k; const w = await crWhere(k); if (!w || w === cozyWorld() || k !== charKey(S.charName)) return;
  crWorld(w, S.charName); if (window.__dcIn && window.__dcIn()) charSend(true);   // its page moves along (saveScan in auth/worker.js)
}, 1500);
const crKey = () => S.charTemplate && !S.charImported || !/^[A-Za-z0-9]{3,12}$/.test(S.charName || "") ? null : cozyWorld() + "/" + S.charName.toLowerCase();
function crLvAdd(k, d, old){   // old = the levels before this one · true = something new
  const lv = +d.level, seen = Date.parse(d.last_checked), up = Date.parse(d.level_updated) || seen; if (!(lv >= 1 && lv <= 200) || !(seen > 0)) return false;
  const all = S.crLv = S.crLv || {}, had = all[k], by = new Map();   // per level the first time it was seen
  [...(had ? had.L : []), ...(old || []), [Math.min(up, seen), lv]].forEach(([t, l]) => { if (t > 0 && l <= lv && !(by.get(l) <= t)) by.set(l, t); });
  const c = {L:[...by].map(([l, t]) => [t, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(-220), seen:Math.max(seen, had ? had.seen : 0)};
  if (had && JSON.stringify(had) === JSON.stringify(c)) return false;
  all[k] = c; const ks = Object.keys(all); if (ks.length > 12) delete all[ks.filter(x => x !== k).sort((a, b) => all[a].seen - all[b].seen)[0]];
  return true;
}
async function crLvLoad(){
  const k = crKey(); if (!k || Date.now() - (CR_ASKED[k] || 0) < CR_WAIT) return; CR_ASKED[k] = Date.now();
  const at = (() => { try { return JSON.parse(localStorage.getItem("dc_crlv_v1") || "{}") || {}; } catch(e){ return {}; } })();
  if (Date.now() - (at[k] || 0) < CR_WAIT) return;
  const [w, n] = k.split("/"), cls = S.char.cls;
  try {
    const r = await fetch(`${CR_API}${encodeURIComponent(n)}?fields=name,level,family,last_checked,level_updated,overall_rank,claimed`, {referrerPolicy:"no-referrer"}); if (!r.ok && r.status !== 404) return;
    try { localStorage.setItem("dc_crlv_v1", JSON.stringify({[k]:Date.now()})); } catch(e){}
    if (!r.ok) return; const d = (await r.json()).data, f = d && String(d.family || "").toLowerCase();
    if (!d || ["warrior", "magician", "bowman", "thief"].includes(f) && cls !== "beginner" && f !== cls) return;   // another class: the name was misread and this is someone else
    medalCR(d);
    const put = old => { if (crLvAdd(k, d, old)){ save(); if (crKey() === k) renderAll(); } }; put();
    // the levels before now: the first time for a character this takes a few seconds
    for (let i = 0; i < 4 && crKey() === k; i++){
      const h = await fetch(`${CR_HIST}?world=${d.world || w}&name=${encodeURIComponent(n)}`);
      if (h.status === 429){ await new Promise(r => setTimeout(r, 65e3)); continue; }   // too many characters at once: a minute later again
      const j = h.ok ? await h.json() : null; if (j && j.ok && Array.isArray(j.levels)) put(j.levels.map(x => [+x[0], +x[1]])); break; }
  } catch(e){}
}
/* the levels of your character: your own saves + ClassicRank. A level never goes down, so a point under an earlier one is a misread and stays out */
function lvPoints(){
  const k = curKey(), P = HIST.snaps.filter(s => skey(s) === k && lvOf(s) > 0).map(s => ({t:s.t, lv:lvOf(s)})), c = S.crLv && S.crLv[crKey()];
  if (c && c.L.length){ c.L.forEach(([t, lv]) => P.push({t, lv})); P.push({t:c.seen, lv:c.L[c.L.length - 1][1]}); }
  let top = 0; return P.sort((a, b) => a.t - b.t || a.lv - b.lv).filter(p => p.lv >= top && (top = p.lv));
}
/* what the Your progress tile shows: {svg, gain, sub} or null when there is only one day yet */
function lvProgress(){
  crLvLoad(); const P = lvPoints(), D = lvDays(P), svg = lvChart(P);
  if (!svg) return {lv:D.length ? D[0].lv : null};
  const a = D[0], b = D[D.length - 1]; return {svg, gain:b.lv - a.lv, sub:`${b.lv > a.lv ? `Level <b>${a.lv}</b> → <b>${b.lv}</b>` : `Level <b>${b.lv}</b>`} since ${crDay(a.t)}`};
}
/* Once a day (Niels, 23 Dec) every saved character gets its level, job, fame and picture from ClassicRank. Stats and gear stay as you scanned
   them: ClassicRank doesn't know your stats or scrolls. Another level, job or fame is its own row in the history, and the next days update that same row */
const CR_DAY = "dc_crday_v1", CR_WHY = "Updated from ClassicRank";
const crFree = () => !window.__win && !(window.__siteOff || []).includes("crdaily") && !document.hidden && !document.querySelector(".modal.open, .gcam") && (!window.__dcSync || window.__dcSync.settled());   // not during a scan, and never before a newer save of your other device is in
let crDayBusy = false;
async function crAsk(names){ const r = await fetch(`${CR_API.slice(0, -1)}?names=${names.join(",")}&fields=name,level,job,fame,last_checked,overall_rank,claimed`, {referrerPolicy:"no-referrer"}); return r.ok ? (await r.json()).data : null; }
async function crDaily(){
  const day = new Date().toDateString(); if (crDayBusy || !crFree() || localStorage.getItem(CR_DAY) === day) return;
  const names = [...new Set([...HIST.snaps.map(s => s.name), S.charImported ? S.charName : ""].map(charKey))].filter(n => /^[a-z0-9]{3,12}$/.test(n)); if (!names.length) return;
  crDayBusy = true;
  try {
    const rows = [];
    for (let i = 0; i < names.length; i += 20){   // 20 names a request is what they allow without a key
      if (i) await new Promise(r => setTimeout(r, 1100));
      const L = await crAsk(names.slice(i, i + 20)); if (!L) return;
      rows.push(...L); }
    if (rows.length) medalAdd("rank", 1);
    for (const d of rows) d.pic = await crAvatar(d.name, d.world, true);
    if (!crFree()) return;
    localStorage.setItem(CR_DAY, day);
    if (rows.filter(crRefresh).length){ histSave(); save(); renderAll(); renderHistory(); }
    rows.forEach(medalCR);
  } catch(e){} finally { crDayBusy = false; }
}
const crPics = () => { const used = new Set(HIST.snaps.map(s => s.pic)); for (const k in HIST.pics) if (!used.has(k)) delete HIST.pics[k]; };   // pictures no save uses any more
function crRefresh(d){   // true = something changed
  const {chains, map} = histChains(), now = {name:d.name, lv:+d.level, t:Date.now()};
  const fits = (a, t) => now.lv >= (a.lv || 0) && sameCharLater({name:a.name, lv:a.lv, job:a.job, t}, Object.assign(now, {job:crJob(d.job) || a.job}));   // same class, no lower level, not faster than possible: else the name was misread and this is someone else
  const since = c => Math.min(...HIST.snaps.filter(s => map[s.id] === c.key && s.lv === c.last.lv).map(s => s.t));   // when it got this level, not when it was last saved
  const ch = chains.filter(c => fits(c.last, since(c))).sort((a, b) => b.last.t - a.last.t)[0], base = ch && ch.last, t0 = base ? since(ch) : S.charImported;
  const cur = !!S.charImported && charKey(S.charName) === charKey(d.name) && (!ch || curKey() === ch.key);
  if (!base && !cur) return false;
  const old = cur ? snapNow(CR_WHY) : JSON.parse(JSON.stringify(base)); if (cur && (!fits(old, t0) || now.lv < S.level)) return false;   // the highest level leads: Maple Classic Tracker may already show a higher one than your save (Niels, 27 Dec)
  const job = crJob(d.job) || old.job, fame = d.fame != null && Date.parse(d.last_checked) > (base ? base.t : S.charImported) ? d.fame : old.fame, pic = d.pic ? picKey(d.pic) : old.pic;
  const same = old.lv === now.lv && old.job === job && old.fame === fame; if (same && old.pic === pic) return false;
  if (d.pic) HIST.pics[pic] = d.pic;
  if (same){ if (cur) S.charPic = d.pic; if (base) base.pic = pic; crPics(); return true; }   // only another picture: into the save you have, not a new one (Niels, 27 Dec)
  if (cur){
    mctAgain(); if (job !== S.char.job){ setJob(job); if (S.statWin) Object.assign(S.statWin, {job, cls:S.char.cls}); }
    applyCinfo({pic:d.pic, level:now.lv, fame});
    if (old.lv !== now.lv || old.job !== job) toast(`🔄 ${esc(d.name)} is now Lv ${now.lv}${old.job !== job ? ` · ${esc(JOBS[job].label)}` : ""} (from ClassicRank)`);
  }
  if (base){   // the same id on every device, so a synced history gets one row and not one per device
    const sn = Object.assign(cur ? snapNow(CR_WHY) : old, {id:base.cr ? base.id : "cr" + base.id, cr:1, t:now.t, why:CR_WHY, lv:now.lv, job, fame, pic}); delete sn.auto;
    HIST.snaps = [...HIST.snaps.filter(s => s.id !== sn.id), sn].slice(-200); if (cur) S.curSnap = sn.id;
    crPics();
  }
  return true;
}
setTimeout(crDaily, 8e3); setInterval(crDaily, 60e3);
/* Next to Maple Classic Tracker, ClassicRank is asked how far the character you have open is: every hour
   on top of the daily round while you are logged in, and by anyone with a click on the EXP bar (Niels, 26 Dec). Only a higher level is taken */
const CR_LV = 3600e3; let crLvName = "", crLvT = 0, expAskT = 0;
async function crLevel(click){   // true = ClassicRank answered
  const name = charKey(S.charName), w = cozyWorld(), k = w + "/" + name;
  if (crDayBusy || !crFree() || !S.charImported || mctTries() || !/^[a-z0-9]{3,12}$/.test(name) || !click && (!(window.__dcIn && window.__dcIn()) || localStorage.getItem(CR_DAY) !== new Date().toDateString())) return;
  if (mctBusy || mctFree() && Date.now() >= mctNext) return;   // the tracker is asked first, the highest level leads (Niels, 27 Dec)
  if (!click && k === crLvName && Date.now() - crLvT < CR_LV) return;
  crLvName = k; crLvT = Date.now(); crDayBusy = true;
  try {
    const d = (await crAsk([name]) || []).find(x => charKey(x.name) === name); if (!d || !(+d.level > mctReal().level)) return true;   // what the tracker said by name may not be saved, so a save waits for ClassicRank to say it too
    d.pic = await crAvatar(d.name, d.world, true);
    if (crFree() && !mctTries() && k === cozyWorld() + "/" + charKey(S.charName) && +d.level > mctReal().level && crRefresh(d)){ histSave(); save(); renderAll(); renderHistory(); }
    return true;
  } catch(e){} finally { crDayBusy = false; }
}
setInterval(() => crLevel(), 20e3);
async function expAsk(){   // a click on the EXP bar
  if (mctTries()) return toast(`You are trying out Lv ${S.level}. Set it back to Lv ${S.statWin.level} to refresh.`);
  if (Date.now() - expAskT < 60e3) return toast("Checked less than a minute ago.");
  expAskT = Date.now(); toast("Checking your level and EXP…");
  const who = S.charName, now = () => [S.level, S.exp, S.expPct].join(), was = now(); mctAsked = ""; mctNext = 0;
  await mctTick(); const ok = await crLevel(true); if (who !== S.charName) return;
  toast(now() !== was ? `🔄 ${esc(who)} is now Lv ${S.level}${Number.isFinite(S.expPct) && expFits() ? ` · ${S.expPct}%` : ""}` : ok || mctAsked || mctMem || mctSeen >= expAskT ? `✓ Nothing newer found for ${esc(who)}.` : "Couldn't check right now. Try again later.");
}
/* While you track on Maple Classic Tracker with the same Discord login, your level and EXP here follow along (Niels, 26 Dec). Asked through our own Worker
   (/tracker), only for the character you have open here. Only what you see yourself: S.statWin.scan stays, so pages, rankings and partners keep the scanned level */
const MCT_ON = 60e3, MCT_OFF = 180e3;   // how often while you track, and while you don't
var mctNext = 0, mctBusy = false, mctUp = 0, mctDirty = false, mctSeen = 0;   // mctSeen = when it last said you are tracking this character
const mctFree = () => !(window.__siteOff || []).includes("mctexp") && !document.hidden && !window.__newUser && !!S.charImported && !!window.__dcIn && window.__dcIn() && window.__dcSync.settled() && !document.querySelector(".modal.open, .gcam");
async function mctTick(){
  if (mctMem && Date.now() - mctMem.t > 20 * 3600e3){ mctDrop(); mctAsked = ""; renderAll(); }
  if (mctBusy || Date.now() < mctNext || !mctFree()) return;
  mctBusy = true; let wait = MCT_OFF; const name = charKey(S.charName), ask = name !== mctAsked || Date.now() - mctAskT > MCT_NAME;
  try { const d = await window.__dcGet("/tracker" + (ask ? "?name=" + encodeURIComponent(name) : "")); if (d.last !== undefined && name === charKey(S.charName) && mctFree()){ mctAsked = name; mctAskT = Date.now(); mctMemo(name, d.last); mctLast(d.last); }
    if (d.ok && d.playing) wait = MCT_ON; if (d.ok && d.playing && mctFree()) mctApply(d); } catch(e){}
  mctNext = Date.now() + wait; mctBusy = false;
}
function mctApply(d){
  const lv = d.level;
  if (charKey(d.name) !== charKey(S.charName) || !(d.at > S.charImported) || mctTries() || !(lv >= S.level && lv <= 200)) return;
  mctSeen = Date.now();
  if (lv > S.level + 1 && mctUp !== lv){ mctUp = lv; return; }   // several levels at once: only when the next answer says the same, one could be misread
  mctDrop();
  const up = lv > S.level, e = Number.isFinite(d.pct) && d.pct >= 0 && d.pct < 100 ? {lv, pct:d.pct, n:d.exp === null ? undefined : d.exp} : null;
  if (up){ expSet(null); applyCinfo({level:lv}); }
  if (e && (e.pct !== S.expPct || e.n !== S.exp)){ expSet(e); mctDirty = true; }
  if (up){ mctSave(); histAuto(); save(); renderAll(); renderHistory(); toast(`🔄 ${esc(S.charName)} is now Lv ${lv} (from Maple Classic Tracker)`); } else renderCharHead();
}
/* Not tracking: how far this character was when the tracker last read it, asked by its name when you open the page and every half hour. Its maker allows keeping
   that for a day at most, so it is only shown: it never goes into a save. Only this browser remembers the last answer, for 20 hours, so the EXP bar is there
   at once and stays when asking fails (Niels, 29 Dec: mctMemo, mctKept). mctMem = what it is laid over; saves and snapshots (mctReal) get the values under it */
const MCT_NAME = 30 * 60e3, mctTries = () => !!S.statWin && S.level !== S.statWin.level;   // you are trying out another level
var mctMem = null, mctAsked = "", mctAskT = 0;   // var: a snapshot can be made before this line has run
function mctReal(){   // a value you changed since then is your own
  const m = mctMem, sw = S.statWin, now = {level:S.level, exp:S.exp, expPct:S.expPct, expOf:S.expOf}; if (!m || m.s !== S) return {...now, statWin:sw};
  return {...(S.exp === m.exp && S.expPct === m.expPct && S.expOf === m.expOf ? m.old : now), level:S.level === m.level ? m.old.level : S.level, statWin:sw && sw.level === m.level ? {...sw, level:m.old.swLevel} : sw};
}
function mctDrop(){
  const m = mctMem; if (!m || m.s !== S) return;
  const {level, exp, expPct, expOf, statWin} = mctReal(); mctMem = null; delete S.toJSON;
  S.level = level; if (statWin) S.statWin.level = statWin.level; for (const [k, v] of Object.entries({exp, expPct, expOf})) if (v === undefined) delete S[k]; else S[k] = v;
}
function mctAgain(){ mctDrop(); mctAsked = ""; mctNext = 0; }   // a scan or another character: ask anew
function mctMemo(name, c){   // c: remember this answer, null = forget it; gives what is remembered
  let m = {}; try { m = JSON.parse(localStorage.getItem("dc_mct_v1")) || {}; } catch(e){}
  for (const k in m) if (Date.now() - m[k].t > 20 * 3600e3) delete m[k];
  if (c) m[name] = {t:Date.now(), c}; else if (c === null) delete m[name];
  try { localStorage.setItem("dc_mct_v1", JSON.stringify(m)); } catch(e){}
  return m[name];
}
function mctKept(){
  const k = mctMemo(charKey(S.charName)); if (k && k.t > S.charImported && !window.__newUser && window.__dcIn && window.__dcIn()) mctLast(k.c, k.t);
}
function mctLast(c, t = Date.now()){
  const had = mctMem; mctDrop(); const pct = c && Number.isFinite(c.pct) && c.pct >= 0 && c.pct < 100 ? c.pct : null, sn = HIST.snaps.find(x => x.id === S.curSnap), since = Math.min(S.charImported, sn ? sn.t : Infinity);
  // it doesn't say when it was read, so only what is further than you are here; and not further than anyone can get in that time, then it is someone else
  const up = c && c.level > S.level && c.level <= Math.min(200, maxLevelAfter(S.level, Date.now() - since)), on = c && c.level === S.level && pct !== null && !(expFits() && S.expPct >= pct);
  if ((up || on) && !mctTries()){
    const old = {level:S.level, exp:S.exp, expPct:S.expPct, expOf:S.expOf, swLevel:S.statWin && S.statWin.level};
    S.level = c.level; if (S.statWin) S.statWin.level = c.level; expSet(pct === null ? null : {lv:c.level, pct, n:c.exp === null ? undefined : c.exp});
    if (up) crLvT = 0;   // ask ClassicRank now: its answer goes into the history
    mctMem = {s:S, t, old, level:S.level, exp:S.exp, expPct:S.expPct, expOf:S.expOf};
    Object.defineProperty(S, "toJSON", {configurable:true, value(){ const {swLevel, ...r} = mctReal(); return {...S, ...r}; }});   // every save goes through JSON
  }
  if (had || mctMem) renderAll();
}
/* EXP alone is saved when you leave the page: every save goes to your account, and your other open devices load it again */
function mctSave(){ if (mctDirty){ mctDirty = false; save(); } }
document.addEventListener("visibilitychange", () => { if (document.hidden) mctSave(); else mctTick(); }); addEventListener("pagehide", mctSave);
setTimeout(mctKept); setInterval(mctTick, 10e3);
