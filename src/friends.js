/* ================= AT A GLANCE: YOUR FRIENDS =================
   Your in-game buddy list as a tile (Niels, 25 Dec): sort, add someone from Damagecheck, or scan the list. The window behind "Scan buddy list" reads the MAPLE SOCIAL window with the
   tab Buddy open (StatOCR.buddies in ocr.js) from the shared screen, while you scroll, or from at most 4 screenshots, and shows everybody's level over time.
   S.friends = {world: [{n: name, j: job key, t: when last seen in the list, h: [[ms, level], …] one point per level}]}: saved with your own data (and your Discord login), only you see it.
   What Damagecheck knows about them comes from their page: GET /chars?world=&names=&levels=1 (auth/worker.js); someone without a page shows what the buddy list said.
   The tile is an empty box in the tile row (friendTile), filled by frDraw, so a tile that is drawn again never takes the cursor out of a search box */
const FR_MAX = 200, FR_PICS = 4, FRD = {k:null, t:0, fail:false, by:new Map()};
const FR = {pics:0, busy:false, msg:"", live:false, own:false, seen:new Set(), total:null, open:null, add:false, q:"", res:null, seed:1};
const FR_SORT = [["lvd", "Level ↓"], ["lva", "Level ↑"], ["az", "Name A-Z"], ["za", "Name Z-A"], ["job", "Per job"], ["mix", "Mixed"]];
const frName = n => /^[A-Za-z0-9]{3,12}$/.test(n), frKey = n => n.toLowerCase();
const frList = (w = cozyWorld()) => { const L = (S.friends || {})[w]; return Array.isArray(L) ? L.filter(f => f && frName(f.n) && Array.isArray(f.h)) : []; };
const frSave = (L, w = cozyWorld()) => { S.friends = {...(S.friends || {}), [w]:L.slice(0, FR_MAX)}; save(); frDraw(); };
/* add or update: rows = [{name, job: key, lv}] · gives how many are new. A lower level than before is a misread or someone else's name: it doesn't count */
function frPut(rows, w){
  const L = frList(w), by = new Map(L.map(f => [frKey(f.n), f])), now = Date.now(); let n = 0, ch = false;
  for (const r of rows){ let f = by.get(frKey(r.name)); if (!f){ if (L.length >= FR_MAX) continue; f = {n:r.name, h:[]}; L.push(f); by.set(frKey(r.name), f); n++; ch = true; }
    if (r.job && f.j !== r.job){ f.j = r.job; ch = true; } const top = f.h.length ? f.h[f.h.length - 1][1] : 0; if (r.lv > top){ f.h = [...f.h, [now, r.lv]].slice(-60); ch = true; }
    if (now - (f.t || 0) > 36e5){ f.t = now; ch = true; } }
  if (ch) frSave(L, w); return n;
}
async function frLoad(){
  const L = frList(), w = cozyWorld(), k = [w, ...L.map(f => f.n)].join(); if (!L.length || !window.__dcGet || FRD.k === k && Date.now() - FRD.t < 6e5) return;
  Object.assign(FRD, {k, t:Date.now()}); let d = null; try { d = await __dcGet(`/chars?world=${w}&names=${L.map(f => f.n).join(",")}&levels=1`); } catch(e){}
  if (FRD.k !== k) return; FRD.fail = !(d && d.ok); if (!FRD.fail) FRD.by = new Map(d.chars.map(c => [c.world + "/" + frKey(c.name), c])); frDraw();
}
/* everyone as shown: what the page and the buddy list say together. P = the level over time */
function frRows(){
  return frList().map(f => { const c = FRD.by.get(cozyWorld() + "/" + frKey(f.n)), by = new Map(); [...f.h, ...(c ? [...(c.levels || []), [c.t, c.level]] : [])].forEach(([t, l]) => { if (l > 0 && !(by.get(l) <= t)) by.set(l, t); });
    let top = 0; const P = [...by].map(([lv, t]) => ({t, lv})).sort((a, b) => a.t - b.t || a.lv - b.lv).filter(p => p.lv > top && (top = p.lv)), seen = Math.max(f.t || 0, c ? c.t : 0); if (P.length && seen > P[P.length - 1].t) P.push({t:seen, lv:top});
    return {name:c ? c.name : f.n, job:c && (c.t > (f.t || 0) || !f.j) ? c.job : f.j, lv:top, score:c ? c.score : null, page:c || null, P, seen}; });
}
const frMix = n => { let h = FR.seed; for (const c of n) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function frSorted(R, by){
  const az = (a, b) => a.name.localeCompare(b.name, "en", {sensitivity:"base"}), J = Object.keys(JOBS), at = r => { const i = J.indexOf(r.job); return i < 0 ? 999 : i; };
  return [...R].sort(by === "az" ? az : by === "za" ? (a, b) => az(b, a) : by === "lva" ? (a, b) => a.lv - b.lv || az(a, b) : by === "job" ? (a, b) => at(a) - at(b) || b.lv - a.lv || az(a, b) : by === "mix" ? (a, b) => frMix(a.name) - frMix(b.name) : (a, b) => b.lv - a.lv || az(a, b));
}
const frJobLbl = j => ((JOBS[j] || {}).label || "").replace(/ \((1st job|3rd)\)$/, "");
const frSeen = p => p.lvBy === "cr" ? "Level from ClassicRank" : "Last scan on Damagecheck: " + crDay(p.t, true);
const frLine = (r, big) => { const gain = r.P.length ? r.lv - r.P[0].lv : 0, nm = r.page ? `<a href="${cpLink(r.page)}">${esc(r.name)}</a>${r.page.claimed ? "" : clmTag(r.name)}` : esc(r.name);
  if (!big) return `<div data-frshow="${esc(r.name)}" title="${esc([frJobLbl(r.job), r.score != null && "Gear score " + fmt(r.score), r.page ? frSeen(r.page) : "From your buddy list: " + crDay(r.seen, true)].filter(Boolean).join(" · "))}"><span class="gl">${nm} <small>${esc(frJobLbl(r.job))}</small></span><b>${gain ? `<i class="up">+${gain}</i> ` : ""}Lv ${r.lv || "?"}</b></div>`;
  return `<div class="g2" data-frshow="${esc(r.name)}" title="${r.page ? frSeen(r.page) : "From your buddy list: " + crDay(r.seen, true)}"><span class="gl">${nm}</span><b>Lv ${r.lv || "?"}</b><small>${esc(frJobLbl(r.job))}${r.score != null ? ` · Gear ${fmt(r.score)}` : ""}</small><small>${gain ? `<i class="up">+${gain}</i> since ${crDay(r.P[0].t)}` : !r.page ? "No page yet" : ""}</small></div>`; };

/* ---------- the tile ---------- */
function friendTile(t, at, plain){ setTimeout(frDraw);
  return plain(t, at, "👥", "#d9578f", "Your friends", "", "", `<div class="dctl dmgx frbox"><div class="frtop"><span class="frn"></span><label class="gsel"><select data-frsort="1" aria-label="Sort your friends">${FR_SORT.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label><button type="button" class="btn small" data-fradd="1" aria-expanded="false">＋ Add friend</button></div>
    <div class="fradd"><div><input class="txt" data-frq="1" placeholder="Name on Damagecheck" aria-label="Search a character on Damagecheck" maxlength="12" autocomplete="off" autocapitalize="off" spellcheck="false"></div></div>
    <div class="xrows frows" tabindex="0" role="group" aria-label="Your friends"></div><button type="button" class="btn small frscanb" data-fropen="1">📷 Scan buddy list</button></div>`); }
const frPutHtml = (el, h) => { if (el && el._h !== h){ el._h = h; el.innerHTML = h; } };
function frDraw(){
  const B = document.querySelectorAll("#summary .frbox:not(.ptbox,.scbox)"), win = $("friendModal").classList.contains("open"); if (!B.length && !win) return; frLoad();
  const R = frRows(), n = R.length;
  B.forEach(b => { const q = s => b.querySelector(s), Q = q("[data-frq]"), s = q("[data-frsort]"); b.classList.toggle("adding", FR.add); b.classList.toggle("none", !n && !FR.add); q("[data-fradd]").setAttribute("aria-expanded", FR.add); q("[data-fradd]").textContent = FR.add ? "✕ Close" : "＋ Add friend"; q(".fradd").inert = !FR.add;
    if (Q.value !== FR.q) Q.value = FR.q; s.value = S.frSort || "lvd";
    frPutHtml(q(".frn"), `<b>${n}</b>`);
    const L = frSorted(R, S.frSort), have = new Set(R.map(r => frKey(r.name)));
    frPutHtml(q(".frows"), FR.add ? !FR.q ? `<p>Type a name. You can pick from every character on Damagecheck.</p>` : !FR.res ? `<p>Searching…</p>` : FR.res === "fail" ? `<p>The search didn't answer. Try again later.</p>` : !FR.res.length ? `<p>This character has no scan on Damagecheck yet.</p>`
        : FR.res.map(c => { const on = have.has(frKey(c.name)); return `<button type="button" data-frpick="${esc(c.name)}" ${on ? "disabled" : ""}><span class="gl">${esc(c.name)}${c.claimed ? "" : clmTag()} <small>${esc(frJobLbl(c.job))}</small></span><b>${on ? "✓ Added" : `Lv ${+c.level} ＋`}</b></button>`; }).join("")
      : !n ? `<p>Scan the buddy list of your game, or add someone who has a character on Damagecheck.</p>` : L.map(r => frLine(r)).join("")); });
  if (win) frWin(R);
}
/* new buddies from a request (buddybell.js leaves them in dc_newbuds, also on Maple Leaf and Quester) come on this list by themselves. Only once this device has the newest save: loading that later would lose them */
function frNew(){
  if (window.__win) return; const has = k => { try { return localStorage.getItem(k); } catch(e){} }; if (!has("dc_newbuds") && !has("dc_addfriends")) return;
  if (window.__dcSync && !__dcSync.settled()) return void setTimeout(frNew, 2e3);
  let L = []; try { L = JSON.parse(has("dc_newbuds")) || []; } catch(e){} const add = has("dc_addfriends"); localStorage.removeItem("dc_newbuds"); localStorage.removeItem("dc_addfriends");
  L.forEach(p => frName(p.name) && /^(windia|zenith)$/.test(p.world) && frPut([{name:p.name, job:JOBS[p.job] ? p.job : null, lv:+p.level || 0}], p.world)); if (add) frTile();
}
// "Click to add +" in the bubble: the tile at the end of the row, in view. From the other sites it comes in as #add-friends
function frTile(){
  if (!$("pageCalc").classList.contains("on")) location.hash = "#calc"; if (!tilesOn().some(x => x.k === "friends")){ if (tileCount() >= TILE_MAX) return toast(`Your row is full (${TILE_MAX} tiles). Remove a tile first`); TPICK = {}; tileSet({k:"friends"}); S.tileAt = deckEnds()[1]; renderAll(); }
  const el = document.querySelector("#summary .frbox:not(.ptbox,.scbox)"); if (el) el.closest(".tile").scrollIntoView({block:"center", behavior:"smooth"});
}
const frWant = () => { if (location.hash === "#add-friends" && !window.__win){ history.replaceState(null, "", location.pathname + location.search); try { localStorage.setItem("dc_addfriends", 1); } catch(e){} setTimeout(frNew); } };
frWant(); setTimeout(frNew, 1500); addEventListener("hashchange", frWant); addEventListener("buddybell", frNew); addEventListener("storage", ev => { if (ev.key === "dc_newbuds") frNew(); });
const friendNow = () => { const n = frList().length; return n ? `${n} friend${n === 1 ? "" : "s"}` : ""; };
let frT = 0;
function frSearch(v){
  FR.q = v.replace(/[^A-Za-z0-9]/g, ""); FR.res = null; frDraw(); clearTimeout(frT); const q = FR.q, w = cozyWorld(); if (!q) return;
  frT = setTimeout(async () => { let d = null; try { d = await __dcGet(`/chars?world=${w}&q=${q}`); } catch(e){} if (FR.q !== q) return; FR.res = d && d.ok ? d.chars : "fail"; frDraw(); }, 250);
}

/* ---------- the window: scanning, and everybody with their level over time ---------- */
function frOpen(name){ Object.assign(FR, {pics:0, busy:false, msg:"", total:null, open:name || null}); FR.seen.clear(); $("friendModal").classList.add("open"); frDraw(); if (name){ const el = $("frAll").querySelector(".open"); if (el) el.scrollIntoView({block:"center"}); } }
function frWin(R){
  const share = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) && !matchMedia("(max-width:900px)").matches, left = FR_PICS - FR.pics, n = FR.seen.size;
  frPutHtml($("frScan"), `<div class="gearbox split lvscan frscan${share ? "" : " one"}">${share ? `<button type="button" data-frshare="1"><span class="qico">${FR.live ? "⏹" : "🖥"}</span>${FR.live ? "Stop" : "Share screen"}</button><div class="frpaste"><span class="qico">📋</span><span><kbd>Ctrl</kbd>+<kbd>V</kbd></span></div>` : ""}<label class="${left ? "" : "off"}"><span class="qico">${share ? "📁" : "🖼"}</span>${share ? "Open files" : "Add screenshots"}<input type="file" accept="image/*" multiple hidden id="frFile" ${left ? "" : "disabled"}></label></div>
    <p class="note">Open Maple Social in the game, on the tab Buddy. ${share ? "Share your screen and scroll down, or use" : "Use"} at most ${FR_PICS} screenshots${FR.pics ? ` (${FR.pics} used)` : ""}.</p>`);
  frPutHtml($("frMsg"), (n && FR.total ? `<div class="xbar"><i style="width:${Math.min(100, n / FR.total * 100)}%"></i><span>${n} of ${FR.total} friends read</span></div>` : "") + (FR.busy ? "Reading the names…" : esc(FR.msg)));
  frPutHtml($("frAll"), R.length ? `<h4>Your friends (${R.length})</h4><p class="note">Click a friend to see the level over time.</p><div class="xrows">${frSorted(R, S.frSort).map(r => { const on = FR.open === r.name;
    return `<div class="frone${on ? " open" : ""}">${frLine(r, true)}<button type="button" class="frx" data-frdel="${esc(r.name)}" title="Remove ${esc(r.name)}" aria-label="Remove ${esc(r.name)}">✕</button>${on ? lvChart(r.P) || `<p class="note">Level ${r.lv || "?"} for now. The graph starts at the next level.</p>` : ""}</div>`; }).join("")}</div>` : "");
}
/* the job as the game writes it → our key. The list is narrow and a letter can be misread, so the closest one counts */
const FR_JOBS = {swordman:"warrior", swordsman:"warrior", archer:"bowman", rogue:"thief", wizardfp:"fpwizard", wizardil:"ilwizard", fpwizard:"fpwizard", ilwizard:"ilwizard", fpmage:"fpmage", ilmage:"ilmage"};
function frJob(t){
  t = normTxt(t); if (t.length < 3) return null; let best = null, bs = .6;
  for (const [n, k] of [...Object.entries(FR_JOBS), ...Object.keys(JOBS).map(k => [normTxt(JOBS[k].label.replace(/ \((1st job|3rd)\)$/, "")), k])]){ const s = simil(t, n); if (s > bs){ bs = s; best = k; } } return best;
}
/* what one picture gave: → the list. FR.seen = everyone read since the window opened, so nobody counts twice */
function frTake(r){ const rows = r.rows.map(x => ({name:x.name, job:frJob(x.job), lv:x.lv})), fresh = rows.filter(x => !FR.seen.has(frKey(x.name))); if (r.total) FR.total = r.total; fresh.forEach(x => FR.seen.add(frKey(x.name))); if (fresh.length){ frPut(rows); frSpell(fresh.map(x => x.name)); } }
/* I and l look the same in the game's font. A name with one of them that ClassicRank doesn't know, while it does know the other spelling, gets that spelling */
const frAlike = n => [...n].flatMap((c, i) => c === "I" || c === "l" ? [n.slice(0, i) + (c === "I" ? "l" : "I") + n.slice(i + 1)] : []);
async function frSpell(names){
  const ask = async L => { const out = new Set(); for (let i = 0; i < L.length; i += 20){ await new Promise(r => setTimeout(r, 1100)); const r = await fetch(`${CR_API.slice(0, -1)}?names=${L.slice(i, i + 20).join(",")}&fields=name`, {referrerPolicy:"no-referrer", signal:AbortSignal.timeout(8000)}); if (!r.ok) throw 0; (await r.json()).data.forEach(d => out.add(frKey(d.name))); } return out; }, w = cozyWorld();   // 20 names a request is what they allow without a key
  try { const L = names.filter(n => frAlike(n).length), hit = L.length ? await ask(L) : null, miss = hit ? L.filter(n => !hit.has(frKey(n))) : []; if (!miss.length) return;
    const alt = await ask(miss.flatMap(frAlike)), to = new Map(miss.map(n => [frKey(n), frAlike(n).find(a => alt.has(frKey(a)))]).filter(x => x[1])); if (!to.size || cozyWorld() !== w) return;
    const have = new Set(frList().map(f => frKey(f.n))); frSave(frList().flatMap(f => { const a = to.get(frKey(f.n)); if (!a) return [f]; FR.seen.add(frKey(a)); FR.seen.delete(frKey(f.n)); return have.has(frKey(a)) ? [] : [{...f, n:a}]; })); } catch(e){}
}
async function frFiles(files){
  files = [...files].filter(f => f && /^image\//.test(f.type)); if (!files.length || FR.busy) return;
  const use = files.slice(0, FR_PICS - FR.pics), over = files.length - use.length; if (!use.length){ FR.msg = `That were all ${FR_PICS} screenshots.`; frDraw(); return; }
  if (typeof StatOCR === "undefined"){ FR.msg = "The reader is still loading. Try again in a moment."; frDraw(); return; }
  FR.busy = true; FR.pics += use.length; frDraw(); await new Promise(r => setTimeout(r, 30)); const was = frList().length; let read = 0, tab = 0, none = 0, blur = 0;
  for (const f of use) try { const b = await createImageBitmap(f), c = document.createElement("canvas"); c.width = b.width; c.height = b.height; const x = c.getContext("2d", {willReadFrequently:true}); x.drawImage(b, 0, 0);
    const r = StatOCR.buddies(x.getImageData(0, 0, c.width, c.height)); if (!r) none++; else if (!r.rows) tab++; else if (!r.rows.length) blur++; else { read += r.rows.length; frTake(r); } } catch(e){ console.warn("friends:", e); none++; }
  const k = frList().length - was; FR.busy = false;
  FR.msg = [read ? `✓ ${k ? `${k} new friend${k === 1 ? "" : "s"} added.` : "Everyone in it is on your list, levels are up to date."}` : "", FR.total > FR.seen.size && FR.pics < FR_PICS && read ? "Scroll down in the game for a next screenshot." : "",
    none ? "No Maple Social window found: keep the whole window in the screenshot." : "", tab ? "Open the tab Buddy first." : "", blur ? "The names are too blurry: take the screenshot at the game's own size, not zoomed." : "", over ? `Only ${FR_PICS} screenshots fit, ${over} left out.` : ""].filter(Boolean).join(" "); frDraw();
}
/* one frame of the shared screen (liveTick in gear.js), about twice a second */
let frAt = 0;
function friendTick(c){
  if (!FR.live || Date.now() - frAt < 450 || typeof StatOCR === "undefined") return;
  try { const r = StatOCR.buddies(c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, c.width, c.height)); if (r && r.rows) frTake(r); const n = FR.seen.size;
    if (r && r.rows && FR.total && n >= FR.total){ frStop(); FR.msg = `✓ That's everyone: ${n} friends.`; }
    else FR.msg = !r ? n ? "I don't see the buddy list any more. Open Maple Social in the game to go on." : "Open Maple Social in the game." : !r.rows ? "Open the tab Buddy in Maple Social." : !n ? "I see the window, but can't read the names. Play at the game's own size, not zoomed."
      : r.more ? "Got these. Now scroll down in the game, I'll read the next ones." : FR.total ? "This is the end of the list, but some were skipped. Scroll slowly back up." : "✓ This is the end of the list. You can stop sharing."; frDraw(); } catch(e){ console.warn("friends:", e); }
  frAt = Date.now();
}
async function frShare(){
  if (FR.live) return frStop(); FR.own = !LIVE.stream; await liveStart("friends"); if (!LIVE.stream) return;   // picker closed: nothing changes
  FR.live = true; if (!$("friendModal").classList.contains("open")) return frStop();
  FR.msg = "Open Maple Social in the game."; LIVE.stream.getVideoTracks()[0].addEventListener("ended", () => { if (FR.live) frStop(); }); frDraw();
}
function frStop(){ if (!FR.live) return; FR.live = false; FR.msg = ""; if (LIVE.mode === "friends") LIVE.mode = "idle"; if (FR.own && LIVE.stream) liveStop(); frDraw(); }
new MutationObserver(() => { if (!$("friendModal").classList.contains("open")) frStop(); }).observe($("friendModal"), {attributes:true, attributeFilter:["class"]});   // however the window closes, the reading stops
document.addEventListener("input", ev => { const t = ev.target; if (t.dataset.frq) frSearch(t.value); });
document.addEventListener("change", ev => { const t = ev.target; if (t.id === "frFile"){ const L = [...t.files]; t.value = ""; frFiles(L); } else if (t.dataset.frsort){ S.frSort = t.value; FR.seed = Math.random() * 1e9 | 0; save(); frDraw(); } });
document.addEventListener("keydown", ev => { if (ev.key === "Escape" && FR.add && ev.target.dataset && ev.target.dataset.frq){ FR.add = false; frDraw(); } });
document.addEventListener("click", ev => { const q = s => ev.target.closest(s); let b;
  if (q("[data-fropen]")) frOpen(); else if (q("[data-frshare]")) frShare();
  else if (b = q("[data-fradd]")){ FR.add = !FR.add; FR.q = ""; FR.res = null; frDraw(); if (FR.add) b.closest(".frbox").querySelector("[data-frq]").focus({preventScroll:true}); }
  else if (b = q("[data-frpick]")){ const c = Array.isArray(FR.res) && FR.res.find(x => x.name === b.dataset.frpick); if (c){ if (frList().length >= FR_MAX) toast(`Your list is full (${FR_MAX})`); else { frPut([{name:c.name, job:c.job, lv:c.level}]); toast(`✓ ${esc(c.name)} is on your friends tile`); if (window.__dcIn && __dcIn()) __dcPost("/social", {op:"bud", world:c.world, name:c.name, on:true}).then(r => { if (r.ok && (r.asked || r.who && r.who.rel === "sent")) toast(`✓ ${esc(c.name)} is on your friends tile and gets a friend request`); else if (r.ok && r.who && r.who.rel === "bud") toast(`✓ You and ${esc(c.name)} are buddies now`); }).catch(() => {}); } } }
  else if (b = q("[data-frdel]")){ frSave(frList().filter(f => frKey(f.n) !== frKey(b.dataset.frdel))); }
  else if (q(".frbox a, #friendModal a")) $("friendModal").classList.remove("open");
  else if (b = q("[data-frshow]")){ if (b.closest("#friendModal")){ FR.open = FR.open === b.dataset.frshow ? null : b.dataset.frshow; frDraw(); } else frOpen(b.dataset.frshow); } });
["dragover", "dragleave", "drop"].forEach(t => document.addEventListener(t, ev => { const b = ev.target.closest && ev.target.closest(".frscan"); if (!b) return; ev.preventDefault(); b.classList.toggle("over", t === "dragover"); if (t === "drop") frFiles(ev.dataTransfer.files); }));
