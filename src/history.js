/* ---------- Character history: a snapshot after every import / update, kept apart from the character so a reset can keep it ---------- */
const HIST_KEY = "msacc-history-v1";
let HIST = {snaps:[], pics:{}};
try { const h = JSON.parse(localStorage.getItem(HIST_KEY) || "null"); if (h && Array.isArray(h.snaps)) HIST = Object.assign({pics:{}}, h); } catch(e){}
{ const seen = new Set(); HIST.snaps.forEach(x => { if (seen.has(x.id)) x.id += Math.random().toString(36).slice(2, 6); seen.add(x.id); }); }   // older versions could give two snapshots the same id
function histSave(){ setTimeout(medalCheck, 0); try { localStorage.setItem(HIST_KEY, JSON.stringify(HIST)); } catch(e){
  // too big: drop the oldest pictures that no snapshot of the last 60 uses, then the oldest snapshots
  HIST.snaps = HIST.snaps.slice(-60); const used = new Set(HIST.snaps.map(s => s.pic)); for (const k in HIST.pics) if (!used.has(k)) delete HIST.pics[k];
  try { localStorage.setItem(HIST_KEY, JSON.stringify(HIST)); } catch(e2){} } }
const picKey = d => { let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d.charCodeAt(i)) | 0; return "p" + (h >>> 0).toString(36) + d.length.toString(36); };
/* a scanned name starts with a capital (Niels, 25 Dec), also when the game shows a small letter, unless you wrote yours with a small one (26 Dec); finding a character never looks at capitals (charKey) */
const nameCap = n => { if (!n) return n; const own = [S.charName, ...HIST.snaps.map(s => s.name).reverse()].find(k => charKey(k) === charKey(n)), twin = !own && HIST.snaps.map(s => s.name).reverse().find(k => k && twinKey(k) === twinKey(n)); if (twin) return twin;   // I and l: as you chose before
  return (own ? own.trim()[0] : n[0].toUpperCase()) + n.slice(1); };
/* the name as you typed it; only other capitals = the same character, so its saves get the new spelling too */
function nameSet(n){
  if (n && charKey(n) === charKey(S.charName)){ HIST.snaps.forEach(s => { if (charKey(s.name) === charKey(n)) s.name = n; }); histSave(); }
  S.charName = n; S.charLook = null;
}
const charKey = n => (n || "").trim().toLowerCase() || "?";
const hasChar = () => !!(S.charImported || S.charTemplate);   // a scanned character or a random template
/* one slot per character: name + job line (a character keeps its name and its job line; 1st job joins the line it grew into) */
const JOB_LINE = {crusader:"fighter", whiteknight:"page", dragonknight:"spearman", fpmage:"fpwizard", ilmage:"ilwizard", priest:"cleric", ranger:"hunter", sniper:"crossbowman", hermit:"assassin", chiefbandit:"bandit"};
function rawKey(s){ const j = JOBS[s.job]; const line = !j ? (s.job || "") : (j.sub ? (JOB_LINE[s.job] || s.job) : j.cls); return charKey(s.name) + "|" + line; }
/* the highest level a character can reach from lv in ms of playing — generous, so a fast player is never split up
   (hours per level: < 10: 3 min · < 30: 12 min · < 50: 30 min · < 70: 1 h · 70+: 2 h), plus one level of slack */
function maxLevelAfter(lv, ms){
  let h = ms / 3600e3, l = lv;
  while (l < 200){ const cost = l < 10 ? 0.05 : l < 30 ? 0.2 : l < 50 ? 0.5 : l < 70 ? 1 : 2; if (h < cost) break; h -= cost; l++; }
  return l + 1;
}
/* can snapshot b be the same character later on than a? same name, level never goes down, job only moves forward in its line */
function sameCharLater(a, b){
  if (charKey(a.name) !== charKey(b.name)) return false;
  // a name exists once per world: same name (capitals don't count) = same character, whatever the levels say (Niels, 25 Dec). No world known (saves before 25 Dec): taken as the same one
  const one = /^[a-z0-9]{3,12}$/.test(charKey(a.name)) && !(a.world && b.world && a.world !== b.world);
  if (!one && (b.lv || 0) < (a.lv || 0)) return false;
  if (!one && !b.cr && (b.lv || 0) > maxLevelAfter(a.lv || 1, Math.max(0, (b.t || 0) - (a.t || 0)))) return false;   // can't level that fast (b.cr = ClassicRank said so, crRefresh checked it)
  const ja = JOBS[a.job], jb = JOBS[b.job]; if (!ja || !jb) return a.job === b.job;
  if (ja.cls === "beginner") return true;                                  // beginner → any job
  if (ja.cls !== jb.cls) return false;
  if (!ja.sub) return true;                                                // 1st job → 1st job or its 2nd/3rd job
  return !!jb.sub && (JOB_LINE[a.job] || a.job) === (JOB_LINE[b.job] || b.job);   // 2nd/3rd job stays in its line
}
/* one slot per real character: walk the snapshots in time order, each joins the newest chain it can follow */
let HCH = null;
function histChains(){
  const sig = HIST.snaps.length + ":" + HIST.snaps.reduce((t, s) => t + s.t + (s.lv || 0) + s.id.length, 0) + ":" + HIST.snaps.map(s => s.id).join(",");
  if (HCH && HCH.sig === sig) return HCH;
  const order = [...HIST.snaps].sort((a, b) => a.t - b.t || HIST.snaps.indexOf(a) - HIST.snaps.indexOf(b)), chains = [], map = {};
  for (const s of order){
    const ch = chains.filter(c => sameCharLater(c.last, s)).sort((x, y) => y.last.t - x.last.t)[0];
    if (ch){ ch.last = s; map[s.id] = ch.key; } else { const c = {key:"c:" + s.id, last:s}; chains.push(c); map[s.id] = c.key; }
  }
  return (HCH = {sig, chains, map});
}
function skey(s){
  const {chains, map} = histChains();
  if (s.id && map[s.id]) return map[s.id];
  // not saved yet (your current character): the chain of the loaded snapshot if it still fits, else the newest that fits
  const ld = HIST.snaps.find(x => x.id === S.curSnap);
  if (ld && map[ld.id]){ const c = chains.find(c => c.key === map[ld.id]); if (c && (c.last.id === ld.id ? sameCharLater(ld, s) : sameCharLater(ld, s) && charKey(ld.name) === charKey(s.name))) return c.key; }
  const fit = chains.filter(c => sameCharLater(c.last, s)).sort((x, y) => y.last.t - x.last.t)[0];
  return fit ? fit.key : "new:" + rawKey(s);
}
const curKey = () => skey({name:S.charName, world:S.cozyWorld, job:S.char.job, lv:S.level});
/* EXP belongs to one character at one level: it goes along in the snapshots and is gone when it isn't known */
const expFits = () => !S.expOf || S.expOf === S.level;
function expSet(e){ delete S.expPct; delete S.exp; delete S.expOf; if (e && e.lv === S.level){ S.expPct = e.pct; if (Number.isFinite(e.n)){ S.exp = e.n; S.expOf = e.lv; } } }
/* the current character as a snapshot (not saved) — also used to see if anything changed since the loaded one */
function snapNow(why){
  const c = S.char, gear = {}, R = mctReal();   // R: without what may not be saved (crprog.js)
  for (const [k, g] of Object.entries(S.gear || {})) if (g) gear[k] = JSON.parse(JSON.stringify(g));
  let pic = ""; if (S.charPic){ pic = picKey(S.charPic); HIST.pics[pic] = S.charPic; }
  const snap = {id:Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t:Date.now(), why:why || "", name:S.charName || "", world:S.cozyWorld, pic, lv:R.level, scan:R.statWin ? R.statWin.scan === undefined ? R.statWin.level : R.statWin.scan : null, job:c.job, fame:S.fame,
    st:{str:c.str, dex:c.dex, int:c.int, luk:c.luk, acc:S.baseAcc, atkMin:c.atkMin, atkMax:c.atkMax, magic:c.magic, critRate:c.critRate, critDmg:c.critDmg}, gear, builds:S.builds ? JSON.parse(JSON.stringify(S.builds)) : null, buildPick:S.buildPick ? {...S.buildPick} : null, build:curBuildLabel(), skill:S.skill, skillLv:S.skillLv};
  if (Number.isFinite(R.expPct) && (!R.expOf || R.expOf === R.level)) snap.exp = {pct:R.expPct, n:R.exp, lv:R.level};
  return snap;
}
/* the level of a save as far as it's real: from a scan or from ClassicRank, not typed. null = only typed. Saves from before 25 Dec don't say, so those count */
const lvOf = s => s.cr || s.scan === undefined ? s.lv : s.scan;
const buildName = b => b === "DEX daggers" ? "LUK bandit" : b;   // older saves used another name
/* what makes a save different from another. The order of the fields and a new picture of the same character don't count */
const sigSort = v => !v || typeof v !== "object" ? v : Array.isArray(v) ? v.map(sigSort) : Object.fromEntries(Object.keys(v).sort().filter(k => v[k] != null).map(k => [k, sigSort(v[k])]));
const snapSig = s => JSON.stringify(sigSort([s.lv, s.job, s.fame, s.st, s.gear, s.build || null]));
/* the build in use right now (picked or detected), as its label — e.g. "STR bandit" */
function curBuildLabel(){ try { const cb = currentBuild(); if (!cb) return null; const it = BUILDS[cb.gk].list.find(x => x.k === cb.k); return it ? it.l : null; } catch(e){ return null; } }
/* is there something to save? "new" = this character has no slot yet, "changed" = it differs from its loaded snapshot */
function histDirty(){
  if (!hasChar()) return null;
  const now = snapNow(""), k = skey(now);
  if (!HIST.snaps.some(x => skey(x) === k)) return "new";
  const ld = HIST.snaps.find(x => x.id === S.curSnap && skey(x) === k) || [...HIST.snaps].reverse().find(x => skey(x) === k);
  return ld && snapSig(ld) === snapSig(now) && (!now.pic || now.pic === ld.pic) ? null : "changed";
}
// you deleted the character that's loaded now (all its rows): the automatic save must not put it straight back (it did, so
// a random template couldn't be removed). Saving it yourself, or another character, lifts this
const isCurKey = k => { try { return hasChar() && skey(snapNow("")) === k; } catch(e){ return false; } };
function noAutoIfGone(wasCur, k){ try { if (wasCur && !HIST.snaps.some(s => skey(s) === k)) S.histNoAuto = skey(snapNow("")); } catch(e){} }
function histSnapshot(why, force){
  if (force && why !== "Saved automatically") S.histNoAuto = null;
  if (!hasChar()) return null;
  const snap = snapNow(why);
  // nothing changed since the last snapshot of this character: just move its time
  const prev = [...HIST.snaps].reverse().find(s => skey(s) === skey(snap));
  medalUse(prev, snap);
  const sig = snapSig;
  if (!force && prev && sig(prev) === sig(snap)){ prev.t = snap.t; prev.scan = snap.scan; if (snap.pic) prev.pic = snap.pic; if (snap.exp) prev.exp = snap.exp; histSave(); S.curSlot = skey(snap); S.curSnap = prev.id; return prev; }
  HIST.snaps.push(snap); if (HIST.snaps.length > 200) HIST.snaps.shift(); histSave(); S.curSlot = skey(snap); S.curSnap = snap.id; return snap;
}
/* the automatic save. Nothing changed: no new save, it goes together with the last one. Small changes close together update the same save; put back what it was = that save is gone again */
function histAuto(){
  const snap = snapNow("Saved automatically"), k = skey(snap), L = HIST.snaps.filter(s => skey(s) === k).reverse(), [prev, before] = L, is = s => !!s && snapSig(s) === snapSig(snap);
  medalUse(prev, snap);
  const recent = !!prev && prev.auto && Date.now() - prev.t < 15 * 60e3, back = recent && !(S.histFav && S.histFav[prev.id]) && is(before) ? before : null;
  let to = is(prev) ? prev : back || L.find(s => s.id === S.curSnap && is(s));
  if (to){ if (snap.pic) to.pic = snap.pic; if (snap.exp) to.exp = snap.exp; if (to === back) HIST.snaps = HIST.snaps.filter(s => s !== prev); }
  else if (recent) to = Object.assign(prev, snap, {id:prev.id, auto:true});
  else { to = histSnapshot("Saved automatically", true); to.auto = true; }
  histSave(); S.curSlot = skey(to); S.curSnap = to.id;
}
/* make a saved character (snapshot) the one every page uses */
function histUse(id){
  const sn = HIST.snaps.find(x => x.id === id); if (!sn) return;
  mctAgain(); const c = S.char, st = sn.st || {};
  { const was = HIST.snaps.find(x => x.id === S.curSnap); if (was && was.name === S.charName && was.lv === S.level && S.expOf === S.level){ was.exp = {pct:S.expPct, n:S.exp, lv:S.level}; histSave(); } }   // the EXP of the one you leave (saves from before EXP was kept)
  S.charName = sn.name || ""; S.charPic = sn.pic && HIST.pics[sn.pic] || null; S.charLook = null;
  if (JOBS[sn.job]) setJob(sn.job);
  ["str","dex","int","luk","atkMin","atkMax","magic","critRate","critDmg"].forEach(k => { if (st[k] !== undefined) c[k] = st[k]; });
  S.level = sn.lv; expSet(sn.exp); S.baseAcc = st.acc; if (sn.fame != null) S.fame = sn.fame;
  S.statWin = {level:sn.lv, scan:sn.scan, levelSrc:"stat", acc:st.acc, accSrc:"stat", cls:c.cls, job:c.job};
  forgetGearScan();   // the pictures are of what you wore on the last scan
  S.gear = {}; S.gearOff = JSON.parse(JSON.stringify(sn.gearOff || {}));
  for (const [k, g] of Object.entries(sn.gear || {})){ const it = g.sub === undefined && g.name ? ITEMS.find(i => i.name === g.name) : null; S.gear[k] = Object.assign({}, g, it ? {sub:it.sub} : {}); }
  S.builds = sn.builds ? JSON.parse(JSON.stringify(sn.builds)) : {}; S.buildPick = {...(sn.buildPick || {})}; delete S.buildTpl;
  delete S.skLvs; if (sn.skill) S.skill = sn.skill; if (sn.skillLv) S.skillLv = sn.skillLv;
  S.charImported = S.charImported || Date.now(); S.importDone = true; S.gearAt = sn.t;
  { const G = gearSums(), base = {}; MAINST.forEach(k => base[k] = st[k] != null ? st[k] - G[k] : null); S.statRef = {t: Date.now(), base, gear: G}; } S.gearLv = sn.lv; S.histChar = skey(sn);
  S.histChar = S.curSlot = skey(sn); S.curSnap = sn.id;
  save(); mctKept(); renderAll(); renderHistory();
  try { toast(`✓ Switched to ${sn.name || "this character"} · Lv ${sn.lv} on every page`); } catch(e){}
}
// the one below it in the list (or above it, when it was the last one)
function histNextIn(sel, key, v){ const L = [...document.querySelectorAll(sel)].map(x => x.dataset[key]).filter((x, i, A) => A.indexOf(x) === i), i = L.indexOf(v); return i < 0 ? null : L[i + 1] || L[i - 1] || null; }
function histForget(name){ const k = charKey(name); HIST.snaps = HIST.snaps.filter(s => charKey(s.name) !== k); const used = new Set(HIST.snaps.map(s => s.pic)); for (const p in HIST.pics) if (!used.has(p)) delete HIST.pics[p]; histSave(); }
function histClear(){ HIST = {snaps:[], pics:{}}; histSave(); }
const HST = [["str","STR"],["dex","DEX"],["int","INT"],["luk","LUK"],["acc","ACC"],["magic","Magic"],["critRate","Crit rate"],["critDmg","Crit dmg"]];
const dayKey = d => `d${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const dayShut = k => { const v = (S.histShut || {})[histDayKey(k)]; return v == null ? k !== dayKey(new Date()) : !!v; };   // only today starts open (Niels); S.histShut keeps what you changed: 1 = folded, 0 = open
const histDayKey = k => (S.histView === "list" ? "" : S.histChar) + "|" + k;   // each character folds its own days
function renderHistory(){
  const box = $("histBody"); if (!box) return;
  const names = [...new Set([...HIST.snaps].sort((a, b) => a.t - b.t).map(s => skey(s)))];
  const head = (t, sub, more) => `<div class="sechead" data-c="char"><b>${t}</b><span class="sh-sub">${sub}</span></div>${more || ""}`;
  if (!HIST.snaps.length){ box.innerHTML = head("Character history", "every import and update is saved here") + `<section class="panel hempty"><div style="font-size:34px">📜</div><b>No history yet</b><div class="note">Every time you import or update your stats or gear, a snapshot is saved here — with the date, your stats, your gear and a picture of your character.</div>${hasChar() ? `<button class="btn primary" data-histsave="1" style="margin-top:12px">💾 Save current character to history</button>` : `<button class="btn primary" data-newscan="1" style="margin-top:12px">➕ New scan</button>`}</section>`; return; }
  const flat = S.histView === "list";   // "list" = one list of every row · default = a slot per character
  const all = [...HIST.snaps].sort((a, b) => b.t - a.t || HIST.snaps.indexOf(b) - HIST.snaps.indexOf(a));
  if (!S.histChar || !names.includes(S.histChar)) S.histChar = names.includes(curKey()) ? curKey() : names[names.length - 1];
  const latestOf = n => all.find(s => skey(s) === n);
  const phone = matchMedia("(max-width:900px)").matches, adv = S.histDetail === "advanced" && !phone;   // phones: always Simple, no switch (Niels); a tap on a row still opens everything
  const viewSw = `<div class="hopts">${phone ? "" : `<div class="seg" title="How much each row shows">${[["simple","Simple"],["advanced","Advanced"]].map(([k, l]) => `<button data-histdetail="${k}" class="${(adv ? 'advanced' : 'simple') === k ? 'on' : ''}">${l}</button>`).join("")}</div>`}<div class="seg">${[["slots","Per character"],["list","One list"]].map(([k, l]) => `<button data-histview="${k}" class="${(flat ? 'list' : 'slots') === k ? 'on' : ''}">${l}</button>`).join("")}</div></div>`;
  const picOf = s => { const p = s.pic && HIST.pics[s.pic]; return `<div class="hpict">${p ? `<img src="${p}" alt="">` : '<span aria-hidden="true">🧍</span>'}</div>`; }, jobN = s => esc((JOBS[s.job] || {}).label || s.job || "—");
  const arr = (d, l, p) => `<button type="button" class="hcarr ${l}" data-histgo="${d}" aria-label="Show the character on the ${l}"><svg viewBox="0 0 24 60" aria-hidden="true"><path d="${p}"/></svg></button>`;
  const chars = flat ? '' : `<div class="hcar ${names.length > 1 ? "ov" : ""}">${arr(-1, "left", "M19 6 5 30l14 24")}<div class="hcslide">${histOrder(names).map(n => { const isCur = n === curKey(), ld = isCur && HIST.snaps.find(x => x.id === S.curSnap && skey(x) === n), l = ld || latestOf(n), cnt = all.filter(s => skey(s) === n).length;
    return `<div class="panel hchr ${n === S.histChar ? 'on' : ''}" data-histchar="${esc(n)}" role="button" tabindex="0">${picOf(l)}<div><h3>${esc(l.name || "Unnamed")}</h3>${unclaimed(l.name) ? clmTag(l.name) : ""}<p><b>Lv ${l.lv}</b> · ${jobN(l)}</p>${l.build ? `<p>${esc(buildName(l.build))}</p>` : ''}</div>
      <button type="button" class="hdel" data-histslotdel="${esc(n)}" title="Delete this character and all its saves" aria-label="Delete this character and all its saves">✕</button>
      <div class="hcfoot"><span>${cnt} save${cnt === 1 ? '' : 's'}</span>${isCur ? '<span class="hin">● Selected</span>' : `<button type="button" class="btn husebtn" data-histuse="${l.id}" title="Use ${esc(l.name || 'this character')} on every page">⇄ Switch</button>`}</div></div>`; }).join("")}</div>${arr(1, "right", "M5 6l14 24L5 54")}</div>`;
  const favOf = s => !!(S.histFav && S.histFav[s.id]);
  const list = (flat ? all : all.filter(s => skey(s) === S.histChar));   // always newest first (Niels), a favourite ★ keeps its place in time
  const prevOf = s => list.slice(list.indexOf(s) + 1).find(x => skey(x) === skey(s));
  const fmtT = t => new Date(t).toLocaleTimeString("en-GB", {hour:"2-digit", minute:"2-digit"});
  const dayOf = t => { const d = new Date(t), y = new Date(); y.setDate(y.getDate() - 1); const w = d.toDateString() === new Date().toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString("en-GB", {weekday:"long"});
    return `<b>${w}</b> ${d.toLocaleDateString("en-GB", {day:"numeric", month:"short", year:"numeric"})}`; };
  const loadedSn = HIST.snaps.find(x => x.id === S.curSnap);
  const dlt = d => d ? `<small class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${fmt(d)}</small>` : '';
  const rows = list.map((s, i) => {
    const prev = prevOf(s), ref = loadedSn && loadedSn.id !== s.id ? loadedSn : null, fold = (S.histShut || {})[s.id], shut = fold === 1, full = adv || fold === 2, now = s.id === S.curSnap;
    const dOf = k => ref && ref.st[k] != null ? s.st[k] - ref.st[k] : 0, lvD = ref ? s.lv - ref.lv : 0;
    const main = histMain(s), row = ([k, l]) => s.st[k] == null ? '' : `<div class="${k === main ? 'main' : ''}"><dt>${l}</dt><dd>${dlt(dOf(k))}${s.st[k]}${/^crit/.test(k) ? '%' : ''}</dd></div>`;
    const stats = (s.st.atkMax ? `<div class="hrng" title="Attack range (stat window)"><span>Attack range</span><b>${fmt(s.st.atkMin || 0)}–${fmt(s.st.atkMax)}</b>${dlt(dOf("atkMax"))}</div>` : '')
      + [HST.slice(0, 4), HST.slice(4)].map(g => `<dl>${g.map(row).join("")}</dl>`).join("");
    const changed = prev ? Object.keys(s.gear || {}).filter(k => !prev.gear[k] || prev.gear[k].name !== s.gear[k].name || JSON.stringify(prev.gear[k].st) !== JSON.stringify(s.gear[k].st)) : [];
    const bChg = s.build && prev && prev.build && buildName(prev.build) !== buildName(s.build);
    return `<div class="cb-grp hsv ${shut ? 'shut' : ''} ${now ? 'now' : ''}">
      <div class="gh" data-histfold="${s.id}" role="button" tabindex="0" aria-expanded="${!shut}">
        <button type="button" class="hfav ${favOf(s) ? 'on' : ''}" data-histfav="${s.id}" aria-pressed="${favOf(s)}" title="${favOf(s) ? 'Remove from favourites' : 'Mark as favourite'}">★</button>
        <div class="hsh">${flat ? `<b>${esc(s.name || "Unnamed")}</b>` : ''}<b>Lv ${s.lv}${lvD ? `<i class="${lvD > 0 ? 'up' : 'down'}">${lvD > 0 ? '+' : ''}${lvD}</i>` : ''}</b>${i ? '' : '<em class="hnewest">Newest</em>'}<span>${jobN(s)}${s.fame != null ? ` · Fame ${s.fame}` : ''}</span>${s.build ? `<span class="hbuild ${bChg ? 'chg' : ''}" title="${bChg ? esc(`Build changed: ${buildName(prev.build)} → ${buildName(s.build)}`) : 'Build'}">${esc(buildName(s.build))}${bChg ? ' <i>changed</i>' : ''}</span>` : ''}<span class="hdate">${fmtT(s.t)}${s.why ? ' · ' + esc(s.why) : ''}</span></div>
        ${now ? '<span class="hin">● Selected</span>' : `<button type="button" class="btn husebtn" data-histuse="${s.id}" title="Use this character on every page">⇄ Use<span class="hth"> this</span></button>`}
        <button type="button" class="hdel" data-histdel2="${s.id}" title="Delete this snapshot" aria-label="Delete this snapshot">✕</button>
        <svg class="gchev" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.4 8.3 12 14.9l6.6-6.6 1.9 1.9L12 18.7l-8.5-8.5z"/></svg>
      </div>
      ${full ? histPanels(s, ref, prev) + foldEnd(`[data-histfold='${s.id}']`, "this save") : `<div class="hsb" data-histopen="${s.id}" title="Show the details">${picOf(s)}<div class="hst">${stats}</div>${histIcons(s, changed)}</div>`}
    </div>`; });
  // a block per day; its heading folds it (S.histShut: 1 = folded, goes along with the account)
  const days = new Map(); list.forEach((s, i) => { const d = new Date(s.t), k = dayKey(d); if (!days.has(k)) days.set(k, {t:s.t, rows:[]}); days.get(k).rows.push(rows[i]); });
  const blocks = [...days].map(([k, d]) => { const n = d.rows.length, shut = dayShut(k);
    return `<div class="hdayg ${shut ? 'shut' : ''}"><h4><button type="button" class="hday" data-histday="${k}" aria-expanded="${!shut}">${dayOf(d.t)}<i></i><span>${n} save${n === 1 ? '' : 's'}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.4 8.3 12 14.9l6.6-6.6 1.9 1.9L12 18.7l-8.5-8.5z"/></svg></button></h4>${d.rows.join("")}${n > 1 ? foldEnd(`[data-histday=${k}]`, "this day") : ''}</div>`; }).join("");
  const shown = latestOf(S.histChar), saves = `<section class="panel hsaves">${blocks}</section>`;
  // where the picked card was on the screen, so it slides to the middle from there
  const row0 = histRow(), c0 = row0 && [...row0.children].find(c => c.dataset.histchar === S.histChar), from = c0 && !c0.classList.contains("on") ? c0.offsetLeft - row0.scrollLeft : null, hot = row0 && row0.parentElement.matches(":hover,.hot");
  box.innerHTML = flat ? head("Character history", "every save of all your characters, newest first, click a bar to fold it", viewSw) + saves
    : head("Your characters", "pick one to see its saves, switch to use it on every page") + chars + head(`Saves of ${esc(shown.name || "Unnamed")}`, "newest first, click a bar to fold it", viewSw) + saves;
  const row = histRow(); if (!row || !row.clientWidth) return;   // not on this page now: done when it opens
  const c = row.querySelector(".on"); if (from == null) histMid(); else { row.scrollLeft = c.offsetLeft - from; histMid(true); }
  if (hot){ row.parentElement.classList.add("hot"); addEventListener("pointermove", () => row.parentElement.classList.remove("hot"), {once:true}); }   // the mouse is still on the new row
}
/* your characters: a carousel (Niels). The picked character is always in the middle, the others go round; the arrows (mouse) or a swipe (touch) pick the next one */
const histRow = () => document.querySelector("#histBody .hcslide");
const histOrder = L => { const n = L.length, i = L.indexOf(S.histChar) - (n >> 1) + n; return L.map((_, j) => L[(i + j) % n]); };
function histMid(slide){ const r = histRow(), c = r && r.querySelector(".on"); if (!c || !r.clientWidth) return;
  r.scrollTo({left:c.offsetLeft - (r.clientWidth - c.offsetWidth) / 2, behavior:slide && !document.documentElement.classList.contains("lite") && !matchMedia("(prefers-reduced-motion:reduce)").matches ? "smooth" : "instant"}); }
function histPick(k){ histUser = false; clearTimeout(histT); S.histChar = k; save(); renderHistory(); }
let histT = 0, histTouch = false, histUser = false;   // histUser: moved by hand, so not by our own slide
["touchstart", "touchend", "touchcancel"].forEach(t => document.addEventListener(t, ev => { histTouch = ev.touches.length > 0; if (histRow() && histRow().contains(ev.target)) histUser = true; if (!histTouch) histSettle(); }, {passive:true}));
// the row stands still after a swipe: the card nearest to the middle is the picked one
document.addEventListener("wheel", ev => { if (ev.target.closest(".hcslide")) histUser = true; }, {passive:true});
function histSettle(){ clearTimeout(histT); if (!histUser) return; histT = setTimeout(() => { const r = histRow(); if (histTouch || !r || !r.clientWidth) return;
  const off = c => Math.abs(c.offsetLeft + c.offsetWidth / 2 - r.scrollLeft - r.clientWidth / 2), c = [...r.children].reduce((a, b) => off(b) < off(a) ? b : a);
  if (c.dataset.histchar !== S.histChar) histPick(c.dataset.histchar); else if (off(c) > 2) histMid(true); }, 140); }
document.addEventListener("scroll", ev => { if (ev.target === histRow()) histSettle(); }, {capture:true, passive:true});
addEventListener("resize", () => histMid());
document.addEventListener("click", ev => {
  const hu0 = ev.target.closest("[data-histuse]"); if (hu0){ histUse(hu0.dataset.histuse); return; }
  const hg = ev.target.closest("[data-histgo]"); if (hg){ const d = hg.dataset.histgo, L = [...histRow().children].map(c => c.dataset.histchar), n = L.length; histPick(L[(L.indexOf(S.histChar) + +d + n) % n]); if (!ev.detail) document.querySelector(`[data-histgo="${d}"]`).focus({preventScroll:true}); return; }
  const hv = ev.target.closest("[data-histview]"); if (hv){ S.histView = hv.dataset.histview; save(); renderHistory(); return; }
  const hd2 = ev.target.closest("[data-histdetail]"); if (hd2){ S.histDetail = hd2.dataset.histdetail; save(); renderHistory(); return; }
  const hp = ev.target.closest("[data-histpanel]"); if (hp){ const [id, k] = hp.dataset.histpanel.split(":"); S.histPanels = S.histPanels || {}; const o = S.histPanels[id] = S.histPanels[id] || {}; o[k] = !o[k]; save(); renderHistory(); return; }
  const hsd = ev.target.closest("[data-histslotdel]"); if (hsd){   // two clicks: ✕ → "Delete all N?" → the whole character is gone
    const k = hsd.dataset.histslotdel, n = HIST.snaps.filter(s => skey(s) === k).length;
    if (!hsd.classList.contains("sure")){ document.querySelectorAll("[data-histslotdel].sure").forEach(x => { x.classList.remove("sure"); x.textContent = "✕"; }); hsd.classList.add("sure"); hsd.innerHTML = `✕ Delete ${n === 1 ? 'it' : 'all ' + n}?`; clearTimeout(hsd._t); hsd._t = setTimeout(() => { hsd.classList.remove("sure"); hsd.textContent = "✕"; }, 3500); return; }
    const nextK = histNextIn("[data-histchar]", "histchar", k);   // the character tab next to it, taken over when this one was selected
    const wasCur = isCurKey(k), ids = new Set(HIST.snaps.filter(s => skey(s) === k).map(s => s.id)); HIST.snaps = HIST.snaps.filter(s => !ids.has(s.id)); [S.histFav, S.histShut].forEach(m => m && ids.forEach(id => delete m[id]));
    const used = new Set(HIST.snaps.map(s => s.pic)); for (const p in HIST.pics) if (!used.has(p)) delete HIST.pics[p];
    noAutoIfGone(wasCur, k); histSave(); S.histChar = null; save();
    if (wasCur && nextK){ const all = HIST.snaps.filter(s => skey(s) === nextK).sort((x, y) => (y.t || 0) - (x.t || 0)); if (all[0]) return histUse(all[0].id); }
    renderHistory(); try { renderSaveSlot(); } catch(e){} return; }
  const hf = ev.target.closest("[data-histfav]"); if (hf){ S.histFav = S.histFav || {}; if (S.histFav[hf.dataset.histfav]) delete S.histFav[hf.dataset.histfav]; else S.histFav[hf.dataset.histfav] = 1; save(); renderHistory(); return; }
  const hx = ev.target.closest("[data-histdel2]"); if (hx){   // two clicks: ✕ → "✕ Delete?" → gone
    if (!hx.classList.contains("sure")){ document.querySelectorAll("[data-histdel2].sure").forEach(x => { x.classList.remove("sure"); x.textContent = "✕"; }); hx.classList.add("sure"); hx.textContent = "✕ Delete?"; clearTimeout(hx._t); hx._t = setTimeout(() => { hx.classList.remove("sure"); hx.textContent = "✕"; }, 3500); return; }
    const id = hx.dataset.histdel2, dk = HIST.snaps.find(s => s.id === id), dkk = dk && skey(dk), wasCur = dk && isCurKey(dkk), sel = id === S.curSnap, nextId = sel ? histNextIn("[data-histdel2]", "histdel2", id) : null; HIST.snaps = HIST.snaps.filter(s => s.id !== id); if (dk) noAutoIfGone(wasCur, dkk); [S.histFav, S.histShut].forEach(m => m && delete m[id]); histSave(); save();
    if (nextId && HIST.snaps.some(s => s.id === nextId)) return histUse(nextId);   // the selected save is gone: the save below it is selected
    renderHistory(); try { renderSaveSlot(); } catch(e){} return; }
  const hy = ev.target.closest("[data-histday]"); if (hy){ const k = histDayKey(hy.dataset.histday), shut = hy.closest(".hdayg").classList.toggle("shut"); S.histShut = S.histShut || {}; if (shut === (hy.dataset.histday !== dayKey(new Date()))) delete S.histShut[k]; else S.histShut[k] = shut ? 1 : 0; hy.setAttribute("aria-expanded", !shut); save(); return; }
  const hc = ev.target.closest("[data-histchar]"); if (hc){ histPick(hc.dataset.histchar); return; }
  // a save: its bar folds it to one line (1), a click on its stats opens the details (2); unfolding shows it in the picked view again
  const ho = ev.target.closest("[data-histopen]"); if (ho){ (S.histShut = S.histShut || {})[ho.dataset.histopen] = 2; save(); renderHistory(); return; }
  const hl = ev.target.closest("[data-histfold]"); if (hl){ const id = hl.dataset.histfold, m = S.histShut = S.histShut || {};
    if (m[id] !== 1){ m[id] = 1; hl.parentElement.classList.add("shut"); hl.setAttribute("aria-expanded", false); }
    else { delete m[id]; renderHistory(); document.querySelector(`[data-histfold="${id}"]`).focus({preventScroll:true}); }
    save(); return; }
  const hu = ev.target.closest("[data-histuse]"); if (hu){ histUse(hu.dataset.histuse); return; }
  const hs = ev.target.closest("[data-histsave]"); if (hs){ const sn = histSnapshot("Saved by hand", true); if (sn) S.histChar = skey(sn); save(); renderHistory(); return; }
  const hd = ev.target.closest("[data-histdel]"); if (hd){ HIST.snaps = HIST.snaps.filter(s => s.id !== hd.dataset.histdel); histSave(); renderHistory(); return; }
});

document.addEventListener("keydown", ev => { if ((ev.key === "Enter" || ev.key === " ") && ev.target.matches("#histBody [role=button]")){ ev.preventDefault(); ev.target.click(); } });
/* ---------- history rows: Simple = item icons with stats on hover · Advanced = stats / equipment / info panels ---------- */
const histGearTip = (lab, g) => `<b>${esc(g.name || lab)}</b><br>${esc(lab)}${statLine(g.st) ? '<br>' + esc(statLine(g.st)) : ''}${g.slots != null ? `<br><span style="color:var(--muted)">${g.slots} upgrade slot${g.slots === 1 ? '' : 's'} left</span>` : ''}`;
const histGearIcon = (k, g) => { const lab = (SLOTS.find(x => x[0] === k) || [k, k, "•"]); const ic = g && g.name ? iconImg(itemIconId(g.name), "") : ""; return ic || `<span class="hgemo">${lab[2]}</span>`; };
function histIcons(s, changed){
  const gk = SLOTS.filter(([k]) => s.gear && s.gear[k]);
  if (!gk.length) return '';
  return `<div class="hicons">${gk.map(([k, lab]) => `<span class="hgi ${changed.includes(k) ? 'new' : ''}" data-tip="${esc(histGearTip(lab, s.gear[k]))}">${histGearIcon(k, s.gear[k])}</span>`).join("")}</div>`;
}
/* the stat tiles and the equipment cards of a save, also used by the character page (charpage.js) */
const histMain = s => ({warrior:"str", bowman:"dex", thief:"luk", magician:"int"})[(JOBS[s.job] || {}).cls] || null;
function histStats(s, ref, line = () => ""){   // line(key): a small graph under a stat
  const st = s.st || {}, main = histMain(s);
  const dv = k => { if (!ref || ref.st[k] == null || st[k] == null) return ''; const d = st[k] - ref.st[k]; return d ? `<small class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${fmt(d)}</small>` : ''; };
  const tile = (l, v, k, cls, g = k) => `<div class="kst ${cls || ''}"><span>${l}</span><b>${v}</b>${k ? dv(k) : ''}${line(g)}</div>`;
  return `<div class="kgrid hk">
      ${tile("Attack range", st.atkMax ? `${fmt(st.atkMin || 0)}<i>~</i>${fmt(st.atkMax)}` : "—", "atkMax", "wide rng")}
      ${tile("Accuracy", st.acc ?? "—", "acc")}${tile("Magic", st.magic ?? "—", "magic")}
      ${["str","dex","int","luk"].map(k => tile(k.toUpperCase(), st[k] ?? "—", k, k === main ? "main" : "")).join("")}
      ${tile("Crit rate", st.critRate != null ? st.critRate + "%" : "—", "", "", "critRate")}${tile("Crit dmg", st.critDmg != null ? st.critDmg + "%" : "—", "", "", "critDmg")}</div>`;
}
function histEquip(s, prev){
  const main = histMain(s);
  const items = SLOTS.filter(([k]) => s.gear && s.gear[k]), empty = SLOTS.filter(([k]) => !(s.gear && s.gear[k]) && !((k === 'top' || k === 'bottom') && s.gear && s.gear.overall) && !(k === 'overall' && s.gear && (s.gear.top || s.gear.bottom))).map(x => x[1]);   // an overall covers top + bottom
  const card = ([k, lab]) => { const g = s.gear[k], ch = prev && (!prev.gear[k] || prev.gear[k].name !== g.name);
    const chips = GSTATS.filter(([q]) => g.st && g.st[q]).map(([q, l]) => `<span class="gchip ${q === main ? 'mn' : ''}">${l} ${g.st[q] > 0 ? '+' : ''}${g.st[q]}</span>`).join("");
    return `<div class="heq ${ch ? 'new' : ''}"><div class="heqi">${histGearIcon(k, g)}</div><div class="heqt"><div class="heqn"><span class="heqs">${esc(lab)}</span>${ch ? '<span class="hnew">new</span>' : ''}${g.slots ? `<span class="heqsl" title="Upgrade slots left">${g.slots} slot${g.slots === 1 ? '' : 's'}</span>` : ''}</div><b>${esc(g.name || "—")}</b><div class="heqc">${chips || '<span class="dim">no attack stats</span>'}</div></div></div>`; };
  return `${items.length ? `<div class="heqg">${items.map(card).join("")}</div>` : '<div class="note">No gear in this snapshot.</div>'}${empty.length && items.length ? `<div class="heqe">Empty: ${empty.join(" · ")}</div>` : ''}`;
}
function histPanels(s, ref, prev){
  const J = JOBS[s.job], n = SLOTS.filter(([k]) => s.gear && s.gear[k]).length;
  const stats = `<div class="hpanel"><h5>📊 Stats</h5>${histStats(s, ref)}</div>`;
  const equip = `<div class="hpanel"><h5>🎒 Equipment <small>${n} item${n === 1 ? '' : 's'}</small></h5>${histEquip(s, prev)}</div>`;
  const p = s.pic && HIST.pics[s.pic], sk = s.skill ? (SKILLS.find(x => x.k === s.skill) || {}).name : null;
  const info = `<div class="hpanel"><h5>🪪 Character</h5><div class="hci"><div class="hpict">${p ? `<img src="${p}" alt="">` : '<span aria-hidden="true">🧍</span>'}</div><div class="hcit"><b>${esc(s.name || "Unnamed")}</b><span>Lv ${s.lv} · ${esc(J ? J.label : s.job || "—")}</span>${s.build ? `<span>${esc(buildName(s.build))}</span>` : ''}</div></div>
      <div class="hcil">${sk ? `<div><span>Skill</span><b>${esc(sk)}${s.skillLv ? ` · Lv ${s.skillLv}` : ''}</b></div>` : ''}${s.fame != null ? `<div><span>Fame</span><b>${s.fame}</b></div>` : ''}<div><span>Saved</span><b>${new Date(s.t).toLocaleString("en-GB", {day:"numeric", month:"short", hour:"2-digit", minute:"2-digit"})}</b></div>${s.why ? `<div><span>How</span><b>${esc(s.why)}</b></div>` : ''}</div></div>`;
  return `<div class="hpanels">${stats}${equip}${info}</div>`;
}
