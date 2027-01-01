/* ---------- optional "Log in with Discord": your character + character history saved to your account, so phone and computer share them ----------
   Not logged in = everything stays in this browser only, exactly as before. Logged in = after a change the site saves a copy
   to the damagecheck-auth Worker (Cloudflare D1) and loads the newest copy when you open the site on another device.
   On damagecheck.it, party-finder.it, the test site and localhost (the auth Worker's CORS allows exactly these). */
(() => {
  const AUTH_API = "https://damagecheck-auth.damagecheck.workers.dev";
  const on = /^((www\.)?damagecheck|party-finder)\.it$/i.test(location.hostname) || /github\.io$/i.test(location.hostname) && /damagecheck-test/i.test(location.pathname) || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  if (!on) return;
  const TOK_KEY = "dc_auth_v1", META_KEY = "dc_sync_v1";
  const UI_ONLY = ["tab", "search", "moreOpen", "potW", "edW", "dlCols", "dlW", "cbFold", "rcShut", "topCollapsed", "topList", "sort", "region", "status", "elFilter", "selectedId", "tileAt", "rnd"];   // per device, not synced
  const MAX_SEND = 1.4e6, PUSH_WAIT = 30e3;
  const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch(e){ return d; } };
  let auth = rd(TOK_KEY, null);          // {token, user:{id,name,avatar}}
  let meta = rd(META_KEY, {});           // {base: cloud "updated" this device last saw, sig: hash of what it holds, gone:[deleted snapshot ids], t: last local change}
  const keep = () => { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch(e){} };
  let busy = false, state = "", pushT = 0, applying = false, lastPull = 0, newer = null;

  /* ---- coming back from Discord: #dcauth=<token> ---- */
  const hm = location.hash.match(/^#dcauth=([\w-]+)/);
  if (hm || meta.adopt){   // logged in from the page Advertise, the window of the custom banner or Ko-fi: back to it, also when your saved character makes the page load again
    let adv = null; try { adv = sessionStorage.getItem("dc_adv_v1"); sessionStorage.removeItem("dc_adv_v1"); } catch(e){}
    if (hm) history.replaceState(null, "", location.pathname + location.search + (adv === "#advertise" ? adv : "")); if (adv === "#banner" || adv === "#kofi"){ WELCOME_PEEK = true; setTimeout(() => adv === "#kofi" ? document.querySelector(".sf-kofi").click() : bannerShow(), 0); }
  }
  if (hm){
    if (hm[1] !== "cancel"){ auth = {token: hm[1], user: null}; meta = {first: 1, gone: meta.gone || []}; save1(); keep(); }
  }
  // came in through a player's invite link: kept until you log in; it only counts for a new account (medals.js sends it, the Worker checks)
  { const q = new URLSearchParams(location.search), c = q.get("invite");
    if (c !== null){ q.delete("invite"); history.replaceState(null, "", location.pathname + (String(q) ? "?" + q : "") + location.hash); if (/^[\w-]{11}$/.test(c) && !auth) try { localStorage.setItem("dc_invite_v1", c); } catch(e){} } }
  // "Scan gear" on 86Hub: kept while you log in with Discord (charpage.js opens the import)
  { const q = new URLSearchParams(location.search);
    if (q.get("from") === "86hub"){ const n = q.get("name") || "", w = (q.get("world") || "").toLowerCase(); ["from", "name", "world"].forEach(k => q.delete(k)); history.replaceState(null, "", location.pathname + (String(q) ? "?" + q : "") + location.hash);
      try { sessionStorage.setItem("dc_86hub_v1", JSON.stringify({name: /^[A-Za-z0-9]{3,12}$/.test(n) ? n : "", world: /^(windia|zenith)$/.test(w) ? w : ""})); } catch(e){} } }
  function save1(){ try { if (auth) localStorage.setItem(TOK_KEY, JSON.stringify(auth)); else localStorage.removeItem(TOK_KEY); } catch(e){} }

  const api = async (path, method = "GET", body) => {
    const r = await fetch(AUTH_API + path, {method, headers: Object.assign({"Authorization": "Bearer " + auth.token}, body ? {"Content-Type": "application/json"} : {}), body: body ? JSON.stringify(body) : undefined});
    const j = await r.json().catch(() => ({ok: false, error: "bad answer"}));
    if (r.status === 401){ auth = null; save1(); draw(); throw new Error("logged out"); }
    j.status = r.status; return j;
  };

  /* ---- what gets saved: the character state (minus per-device view settings) and the whole history ---- */
  const hash = s => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + s.length.toString(36); };
  function local(){
    const st = JSON.parse(JSON.stringify(S)); UI_ONLY.forEach(k => delete st[k]);
    const h = typeof HIST !== "undefined" ? JSON.parse(JSON.stringify(HIST)) : {snaps: [], pics: {}};
    return {v: 1, S: st, H: h, gone: (meta.gone || []).slice(-500), t: meta.t || 0};
  }
  const sigOf = d => hash(JSON.stringify({S: d.S, H: d.H}));
  // too big for one save: leave out the pictures of the oldest snapshots (they stay on this device)
  function shrink(d){
    let s = JSON.stringify(d); if (s.length <= MAX_SEND) return d;
    const c = JSON.parse(s), cur = c.S.charPic ? (c.H.snaps.find(x => x.id === c.S.curSnap) || {}).pic : null;
    for (const sn of c.H.snaps){ if (sn.pic && sn.pic !== cur && c.H.pics[sn.pic]){ delete c.H.pics[sn.pic]; if (JSON.stringify(c).length <= MAX_SEND) return c; } }
    return c;
  }
  // both sides changed: keep every snapshot from both (except deleted ones), the newest character wins
  function merge(a, b){
    const gone = new Set([...(a.gone || []), ...(b.gone || [])]), by = {};
    [a, b].forEach(d => (d.H && d.H.snaps || []).forEach(s => { if (!gone.has(s.id) && (!by[s.id] || (s.t || 0) > (by[s.id].t || 0))) by[s.id] = s; }));
    const snaps = Object.values(by).sort((x, y) => (x.t || 0) - (y.t || 0)).slice(-200), used = new Set(snaps.map(s => s.pic)), pics = {};
    [a, b].forEach(d => { const p = d.H && d.H.pics || {}; for (const k in p) if (used.has(k)) pics[k] = p[k]; });
    const [old, nw] = (a.t || 0) >= (b.t || 0) ? [b, a] : [a, b];
    const st = Object.assign({}, nw.S);
    if (old.S && old.S.histFav && typeof old.S.histFav === "object" && !Array.isArray(old.S.histFav)) st.histFav = Object.assign({}, old.S.histFav, st.histFav || {});
    if (st.histFav && !Array.isArray(st.histFav)) gone.forEach(id => delete st.histFav[id]);
    if (st.histShut) gone.forEach(id => delete st.histShut[id]);
    return {v: 1, S: st, H: {snaps, pics}, gone: [...gone].slice(-500), t: Math.max(a.t || 0, b.t || 0)};
  }
  function winKeep(){ try { const to = $("bannerModal").classList.contains("open") ? "#banner" : $("kofiModal").classList.contains("open") ? "#kofi" : location.hash; if (to === "#banner" || to === "#kofi" || to === "#advertise") sessionStorage.setItem("dc_adv_v1", to); } catch(e){} }
  // put data on this device and start again with it
  function apply(d, base){
    if (applying) return; applying = true; if (base) meta.base = base;
    const st = Object.assign({}, d.S); UI_ONLY.forEach(k => { if (k in S) st[k] = S[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(st)); localStorage.setItem(HIST_KEY, JSON.stringify(d.H || {snaps: [], pics: {}})); } catch(e){}
    meta.gone = d.gone || meta.gone || []; meta.t = d.t || 0; meta.sig = sigOf(d); meta.adopt = 1; keep();
    window.__resetting = true; location.reload();
  }

  /* ---- talk to the Worker ---- */
  const myStyle = () => { try { return "?style=" + (localStorage.getItem("msacc-style") || "1"); } catch(e){ return ""; } };   // which style you use, for the admin page
  // nothing going on here right now (no window, scan or typing open), so the page may load the other device's data by itself
  function quiet(){ if (document.hidden) return false;
    // a phone scan for your computer (QR code) is starting or running here: a reload would throw the scan away
    if (/^#remote=/.test(location.hash)) return false; try { const r = JSON.parse(localStorage.getItem("mf_remote_v1") || "null"); if (r && Date.now() - r.t < 1800e3) return false; } catch(e){} if (document.querySelector(".modal.open, .gcam, .dcmenu.open")) return false;
    const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false; try { if (typeof LIVE !== "undefined" && LIVE.stream) return false; } catch(e){} return true; }
  // the other open sessions follow: every 45 s a tiny check (only the save time) and a load when the account has something newer
  setInterval(async () => { if (window.__win || !auth || busy || pushT || document.hidden || !quiet()) return;
    try { const me = await api("/me" + myStyle()); setMe(me); if (me.ok && me.updated && me.updated !== meta.base && !busy) pull("tick"); } catch(e){} }, 45e3);
  // the other device's newer data: a small bar with Load (the account menu has the same button)
  function offer(r){
    newer = r; state = "newer"; draw();
    if (document.querySelector(".dcnewer")) return;
    const d = document.createElement("div"); d.className = "updtoast dcnewer";
    d.innerHTML = `<span class="ui">🔄</span><div><b>Newer data from your other device</b><small>Load it here? What you see now is saved to your history first.</small></div><button class="btn primary small" data-dcload>Load</button><button class="updx" title="Later" aria-label="Close">✕</button>`;
    document.body.appendChild(d); requestAnimationFrame(() => d.classList.add("on"));
    d.querySelector("[data-dcload]").onclick = () => { d.remove(); if (newer) loadKeep(newer.data, newer.updated); };
    d.querySelector(".updx").onclick = () => { d.classList.remove("on"); setTimeout(() => d.remove(), 300); };
  }
  // snapshots the other device made: into this device's history without reloading the page
  function addSnaps(m){
    if (typeof HIST === "undefined" || !m.H) return;
    const have = new Set(HIST.snaps.map(x => x.id)), add = (m.H.snaps || []).filter(x => !have.has(x.id)); if (!add.length) return;
    add.forEach(x => { HIST.snaps.push(x); if (x.pic && m.H.pics && m.H.pics[x.pic] && !HIST.pics[x.pic]) HIST.pics[x.pic] = m.H.pics[x.pic]; });
    HIST.snaps.sort((x, y) => (x.t || 0) - (y.t || 0));
    applying = true; try { localStorage.setItem(HIST_KEY, JSON.stringify(HIST)); } catch(e){} applying = false;
    meta.sig = sigOf(local()); keep();
    try { if (typeof renderHistory === "function") renderHistory(); } catch(e){}
  }
  // load the other device's data, but keep what this device shows now in the history
  function loadKeep(data, base){
    try { if (typeof histSnapshot === "function" && typeof hasChar === "function" && hasChar()) histSnapshot("Saved before loading from your other device"); } catch(e){}
    const m = merge(local(), data); m.S = data.S; m.t = Math.max(m.t || 0, data.t || 0); apply(m, base);
  }
  // the phone scan via the QR code: the phone saves to the account at once, the computer loads it when the phone says it's done
  window.__dcSync = {
    on: () => !!auth, pull: () => pull(),
    settled: () => !auth || state === "ok" && !busy && !applying,   // this device holds the newest save of the account
    pushNow: async () => { if (!auth) return false; for (let i = 0; busy && i < 40; i++) await new Promise(r => setTimeout(r, 250)); meta.t = Date.now(); keep(); await push(true, local()); return state === "ok"; },
    loadNow: async () => { if (!auth) return false; for (let i = 0; busy && i < 40; i++) await new Promise(r => setTimeout(r, 250));
      const r = await api("/data"); if (!r.ok || !r.data) return false; loadKeep(r.data, r.updated); return true; }
  };
  // something was loaded into this device by hand (the phone scan via the QR code): it is the newest character now
  /* ---- suggestions: sent along to the admin page; once accepted, one thank-you here. This browser keeps the ids it got back, a logged-in account works on every device ---- */
  const SUGG_KEY = "dc_sugg_v1", sugg = async (path, body) => (await fetch(AUTH_API + path, {method: "POST", headers: Object.assign({"Content-Type": "application/json"}, auth ? {"Authorization": "Bearer " + auth.token} : {}), body: JSON.stringify(body)})).json();
  const suggIds = L => { try { localStorage.setItem(SUGG_KEY, JSON.stringify(L.slice(-20))); } catch(e){} };
  window.__dcPost = sugg; window.__dcIn = () => !!auth;   // for medals.js and charpage.js
  window.__dcGet = async path => (await fetch(AUTH_API + path, {headers: auth ? {"Authorization": "Bearer " + auth.token} : {}})).json();
  if (window.__win) return;   // a frame on another page: may ask things, never saves or loads your character
  window.__dcSuggest = async o => { try { const r = await sugg("/suggest", o); if (r.ok){ suggIds([...rd(SUGG_KEY, []), r.id]); medalAdd("idea", r.id); } } catch(e){} };
  // about 3 seconds of falling paper, over everything but not in the way of a click; not for people who asked for less motion
  function confetti(){
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    const box = document.createElement("div"), C = ["#ff4d6d", "#ffd84d", "#4dd97a", "#4da6ff", "#c77dff", "#ff9f43"], R = (a, b) => a + Math.random() * (b - a);
    box.setAttribute("aria-hidden", "true"); box.style.cssText = "position:fixed;inset:0;z-index:10060;pointer-events:none;overflow:hidden";
    document.body.appendChild(box);
    for (let i = 0; i < 90; i++){
      const p = document.createElement("i"), w = R(6, 11), x = R(-60, 60), turn = R(-900, 900); box.appendChild(p);
      p.style.cssText = `position:absolute;top:-20px;left:${R(0, 100)}%;width:${w}px;height:${w * (i % 3 ? 1.6 : 1)}px;background:${C[i % C.length]};border-radius:${i % 3 ? 2 : 50}${i % 3 ? "px" : "%"}`;
      p.animate([{transform: "none", opacity: 1}, {opacity: 1, offset: .8}, {transform: `translate(${x}px,${innerHeight + 40}px) rotate3d(1,.6,.4,${turn}deg)`, opacity: 0}], {duration: R(1800, 2800), delay: R(0, 500), easing: "cubic-bezier(.25,.5,.6,1)", fill: "both"});
    }
    setTimeout(() => box.remove(), 3500);
  }
  /* ---- inbox: the conversation with an admin about your suggestion (only for a logged-in account) ---- */
  let unread = 0, called = MED.call;   // called: a new border waits on My Profile (medals.js)
  window.__dcMark = () => { if (called !== MED.call){ called = MED.call; draw(); } };
  const setUnread = n => { if ((n = n || 0) !== unread){ unread = n; draw(); } };
  const setMe = me => { if (auth && me.ok){ if (!!auth.admin !== !!me.admin){ auth.admin = !!me.admin; save1(); draw(); } setUnread(me.unread); setBuds(me.buds); } };   // admin only shows the link in the menu: the Worker checks every admin call itself
  /* ---- buddy requests from Maple Leaf and the Your friends tile: a bubble at the Discord icon (../buddybell.js, loaded when there is one) ---- */
  let asks = 0;
  const bell = f => window.buddyBell ? f() : document.head.appendChild(Object.assign(document.createElement("script"), {src: "buddybell.js", onload: f}));
  const setBuds = b => { const n = b ? b.asks.length : 0; if (n !== asks){ asks = n; draw(); }
    if (b && (n || b.yes.length) || window.buddyBell) bell(() => buddyBell(b, {at: () => wrap, add: window.__party ? null : frTile, left: k => { asks = k; draw(); }})); };
  const talkDraft = {};   // answers being typed, by suggestion: closing the window doesn't lose them
  async function inboxOpen(){
    $("inList").innerHTML = '<p class="note">Loading…</p>'; $("inboxModal").classList.add("open"); setTimeout(() => $("inboxModal").querySelector("[data-close]").focus(), 30); await inboxLoad();
  }
  async function inboxLoad(){
    const box = $("inList");
    try {
      const r = await api("/inbox", "POST", {}); if (!r.ok) throw 0; const last = Math.max(0, ...r.talks.flatMap(k => k.letters.filter(l => l.fresh).map(l => l.id)));
      const line = (us, t, msg, fresh, pic) => `<div class="inl${us ? " us" : ""}"><small><b>${us ? "Damage Check" : "You"}</b> · ${esc(ago(t))}${fresh ? ' · <b class="inew">New</b>' : ""}</small>${esc(msg)}${pic ? `<img src="data:image/jpeg;base64,${esc(pic)}" alt="Your ad" width="80" height="300">` : ""}</div>`;
      box.innerHTML = r.talks.map(k => `<article class="inmsg">${k.spot ? `<span class="inst${/yes|on/.test(k.spot.state) ? "" : " no"}">Ad · ${esc(advState(k.spot).replace(/\. .*/, ""))}</span>` : k.status === "new" ? "" : `<span class="inst${k.status === "accepted" ? "" : " no"}">${k.kofi ? "✓ Donation approved" : k.ad || k.api ? (k.status === "accepted" ? "✓ " : "") + (k.ad ? "Ad" : "API key") + (k.status === "accepted" ? " approved" : " not approved") : k.status === "accepted" ? "✓ Suggestion accepted" : "Suggestion declined"}</span>`}${k.kofi ? "" : line(0, k.t, k.msg + (k.spot ? `\n$${k.spot.price}` : ""), 0, k.spot && k.spot.pic)}${k.letters.map(l => line(l.admin, l.t, l.msg, l.fresh)).join("")}
        ${k.kofi ? `<button type="button" class="btn primary" data-banner>Get your custom banner 🎁</button>` : `<form class="inform" data-talk="${esc(k.id)}"><textarea class="txt" rows="1" maxlength="2000" required placeholder="Write back…" aria-label="Write back">${esc(talkDraft[k.id] || "")}</textarea><button class="btn primary small">Send</button></form>`}</article>`).join("")
        || '<p class="note" style="margin:0">No messages yet. When we answer a suggestion you sent while logged in, you find the answer here.</p>';
      if (!last || (await api("/inbox", "POST", {seen: last})).ok) setUnread(0);
    } catch(e){ if (box.querySelector(".inmsg")) return; box.innerHTML = '<p class="note" style="margin:0">Couldn\'t load your messages. Try again in a moment.</p>'; }
  }
  $("inList").addEventListener("input", ev => { talkDraft[ev.target.closest("form").dataset.talk] = ev.target.value; });
  $("inList").addEventListener("submit", async ev => { ev.preventDefault(); const f = ev.target, to = f.dataset.talk, msg = f.querySelector("textarea").value.trim(), b = f.querySelector("button"); if (!msg) return;
    b.disabled = true; let r = {}; try { r = await api("/inbox", "POST", {to, msg}); } catch(e){}
    if (r.ok){ delete talkDraft[to]; toast("Message sent"); return inboxLoad(); }
    b.disabled = false; toast(r.error === "too many" ? "That's a lot of messages. Try again in an hour." : "Not sent. Try again in a moment."); });
  /* ---- "Ask for help" under the inbox: goes to Telegram through the Worker, behind Cloudflare's spam filter (Turnstile), which is only loaded once this is opened ---- */
  let tsJs = null, tsId = null;
  const tsLoad = () => tsJs = tsJs || new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.onload = ok; s.onerror = () => { tsJs = null; s.remove(); no(); }; document.head.appendChild(s); });
  const tsDraw = (at, sitekey, ready) => turnstile.render(at, {sitekey, size: "flexible", theme: document.body.classList.contains("lt") ? "light" : "dark", callback: () => ready(true), "expired-callback": () => ready(false), "error-callback": () => ready(false)});
  window.__dcTs = {load: tsLoad, draw: tsDraw};   // also for a report in the party finder
  $("helpAsk").onclick = async () => {
    const box = $("helpBox"), open = box.hidden; box.hidden = !open; $("helpAsk").setAttribute("aria-expanded", open); if (!open) return;
    if (!box.firstChild){
      box.innerHTML = `<form><p class="note">Your message goes straight to the maker of Damage Check. The answer comes here, in your inbox.</p><textarea class="txt" maxlength="2000" required placeholder="What do you need help with?" aria-label="What do you need help with?"></textarea><div id="helpTs"></div><button class="btn primary" disabled>Send</button></form>${foldEnd("#helpAsk", "ask for help")}`;
      box.querySelector("form").onsubmit = helpSend; }
    box.querySelector("textarea").focus(); if (tsId !== null) return;
    const say = t => { $("helpTs").innerHTML = `<p class="note" role="status">${t}</p>`; }, ready = on => { box.querySelector("form .btn").disabled = !on; }; say("Loading the spam filter…");
    try { const r = await api("/help", "POST", {}); if (!r.ok) throw 0; await tsLoad(); if (tsId !== null) return; $("helpTs").innerHTML = "";
      tsId = tsDraw("#helpTs", r.sitekey, ready);
    } catch(e){ say("Asking for help doesn't work right now. Close this and try again in a moment."); }
  };
  async function helpSend(ev){ ev.preventDefault(); const T = ev.target.querySelector("textarea"), b = ev.target.querySelector(".btn"), msg = T.value.trim(); if (!msg) return;
    b.disabled = true; let r = {}; try { r = await api("/help", "POST", {msg, token: turnstile.getResponse(tsId)}); } catch(e){}
    turnstile.reset(tsId);   // a proof works once; the new one switches Send on again
    if (r.ok){ T.value = ""; $("helpAsk").click(); }
    toast(r.ok ? "Message sent. The answer comes here, in your inbox." : r.error === "too many" ? "That's a lot of messages. Try again in an hour." : r.error === "spam filter" ? "The spam filter stopped this. Try again." : "Not sent. Try again in a moment."); }
  let thankT = 0;
  const thankBox = window.__dcThank = (n, letter, bug) => {
    const w = bug ? "problem report" : "suggestion";
    const d = document.createElement("div"); d.className = "updtoast dcthank"; d.setAttribute("role", "status");
    d.innerHTML = `<span class="ui">🎉</span><div><b>Your ${w}${n > 1 ? "s were" : " was"} accepted!</b><small>The Damage Check admins would like to thank you for your help by submitting ${n > 1 ? `your ${w}s` : `a ${w}`}!${letter ? " We also wrote you a message." : ""}</small></div>${letter ? '<button class="btn small" data-inbox>Read it</button>' : ""}<button class="updx" aria-label="Close">✕</button>`;
    document.body.appendChild(d); return d; };
  async function thank(){
    const ids = rd(SUGG_KEY, []), free = () => !document.hidden && !document.querySelector(".modal.open,#welcome.on,#tour.on,.gcam,.updtoast,.annpop");
    if (!auth && !ids.length || Date.now() - thankT < 5 * 60e3 || !free() || !annOwn("thanks")) return;
    thankT = Date.now();
    try {
      const r = await sugg("/thanks", {ids}), L = r.ok && r.thanks || []; if (!L.length) return;
      if (!free()){ thankT = 0; return; }   // something opened meanwhile: at the next look
      const d = thankBox(L.length, r.letter, r.bug); requestAnimationFrame(() => d.classList.add("on"));
      const bye = () => { d.classList.remove("on"); setTimeout(() => d.remove(), 300); }; d.querySelector(".updx").onclick = bye;
      if (r.letter) d.querySelector("[data-inbox]").onclick = () => { bye(); inboxOpen(); };
      confetti(); L.forEach(id => medalAdd("ok", id)); suggIds(ids.filter(i => !L.includes(i))); await sugg("/thanks", {seen: L});
    } catch(e){}
  }
  setTimeout(thank, 4000); setInterval(thank, 30e3); document.addEventListener("visibilitychange", thank);
  window.__dcTouch = () => { meta.t = Date.now(); keep(); };
  async function pull(auto){
    if (!auth || busy) return; busy = true; state = "sync"; draw(); lastPull = Date.now();
    try {
      if (!auth.user){ const me = await api("/me"); if (me.ok){ auth.user = me.user; save1(); } }
      const r = await api("/data" + myStyle()); if (!r.ok) throw new Error(r.error);
      const mine = local(), dirty = sigOf(mine) !== meta.sig, hasChar = !!(S.charImported || S.charTemplate || (mine.H.snaps || []).length);
      const first = meta.first; if (first){ delete meta.first; keep(); }
      if (!r.data){ busy = false; await push(true); return; }                              // nothing saved yet: save this device
      if (first){                                                                           // first login on this device
        busy = false; winKeep();
        if (!hasChar) return apply(r.data, r.updated);
        const m = merge(mine, r.data); meta.base = r.updated; keep(); await push(true, m); return apply(m);
      }
      if (r.updated === meta.base){ busy = false; if (dirty) await push(true); else { state = "ok"; draw(); } return; }
      // never reload the page by itself (two open devices kept reloading each other): newer data from the other device is
      // offered with a Load button; when this device's character is the newest, only the other device's history is added
      if (!dirty){ busy = false; return quiet() && auto ? apply(r.data, r.updated) : offer(r); }   // nothing changed here: follow the other device (when you're not busy on this page)
      const m = merge(mine, r.data); busy = false;
      if ((mine.t || 0) < (r.data.t || 0)) return offer({data: m, updated: r.updated});   // the other device's character is newer
      meta.base = r.updated; keep(); await push(true, m); addSnaps(m); return;
    } catch(e){ state = "err"; } busy = false; draw();
  }
  async function push(now, data){
    clearTimeout(pushT); pushT = 0;
    if (!auth) return;
    if (newer && !data) return;   // the other device's newer data is waiting to be loaded: don't save over it
    if (busy || !now){ pushT = setTimeout(() => push(true), busy ? 5e3 : PUSH_WAIT); return; }
    const d = data || local(), sig = sigOf(d);
    if (!data && sig === meta.sig && meta.base){ state = "ok"; draw(); return; }
    busy = true; state = "sync"; draw();
    try {
      let r = await api("/data", "PUT", {data: shrink(d), base: meta.base || 0});
      if (r.status === 409 && r.data){                                                      // another device saved in between
        const m = merge(d, r.data), otherNewer = (d.t || 0) < (r.data.t || 0); r = await api("/data", "PUT", {data: shrink(m), base: r.updated});
        if (r.ok){ meta.base = r.updated; meta.sig = sigOf(m); keep(); busy = false; if (otherNewer) return offer({data: m, updated: r.updated}); addSnaps(m); state = "ok"; return draw(); }
      }
      if (!r.ok) throw new Error(r.error);
      meta.base = r.updated; meta.sig = sig; keep(); state = "ok"; newer = null;
    } catch(e){ state = "err"; }
    busy = false; draw();
  }

  /* ---- notice every change the site saves (character or history), then save a copy after a short wait ---- */
  let ids = new Set((typeof HIST !== "undefined" ? HIST.snaps : []).map(s => s.id));
  const set0 = Storage.prototype.setItem;
  Storage.prototype.setItem = function(k, v){
    set0.call(this, k, v);
    if (applying || this !== localStorage || (k !== KEY && k !== HIST_KEY)) return;
    if (k === HIST_KEY && typeof HIST !== "undefined"){
      const now = new Set(HIST.snaps.map(s => s.id)); ids.forEach(id => { if (!now.has(id)) (meta.gone = meta.gone || []).push(id); }); ids = now;
    }
    if (!auth) return;
    clearTimeout(seenT); seenT = setTimeout(seen, 800);
  };
  // did the saved content really change (not just the view)? then it counts as a change on this device
  let seenSig = "", seenT = 0;
  function seen(){
    const sig = sigOf(local()); if (sig === seenSig) return; seenSig = sig;
    if (sig === meta.sig) return;
    meta.t = Date.now(); if (meta.gone && meta.gone.length > 500) meta.gone = meta.gone.slice(-500); keep();
    if (!pushT && !busy) pushT = setTimeout(() => push(true), PUSH_WAIT);
  }
  document.addEventListener("visibilitychange", () => {
    if (!auth) return;
    if (document.hidden){ if (pushT) push(true); }                                        // leaving: save what's waiting now
    else if (Date.now() - lastPull > 60e3 && !pushT) pull("visible");
  });

  /* ---- the round button at the top right, and its menu ---- */
  const css = document.createElement("style");
  css.textContent = `.dcwrap{position:relative;display:flex;align-items:center}
.dcbtn{width:34px;height:34px;padding:0;border-radius:50%;overflow:hidden;display:grid;place-items:center;border:2px solid var(--line);background:var(--panel2,#222);cursor:pointer;position:relative}
.dcbtn img{width:100%;height:100%;object-fit:cover;display:block}
.dcbtn.dcout{background:#5865f2;border-color:#5865f2;color:#fff}.dcbtn.dcout svg{width:20px;height:20px}
.dcbtn.sync{border-color:#5865f2}.dcbtn.err{border-color:#ef4444}
.dcbtn.dcinb{overflow:visible;margin-left:auto;flex:0 0 auto;color:var(--text)}.dcinb svg{width:18px;height:18px}.dcnum{position:absolute;right:-6px;top:-6px;min-width:18px;height:18px;padding:0 4px;box-sizing:border-box;border-radius:9px;background:#dc2626;color:#fff;font:700 11px/18px system-ui,sans-serif;text-align:center;pointer-events:none}
.dcbtn .dot{position:absolute;right:0;bottom:0;width:9px;height:9px;border-radius:50%;background:#f59e0b;border:2px solid var(--bg)}
.dclogin{display:flex;align-items:center;gap:6px;background:#5865f2;border-color:#5865f2;color:#fff}
.dclogin svg{width:18px;height:18px;flex:0 0 auto}
body > header > .dcwrap{margin-left:8px}
@media (max-width:700px){body > header > :is(.dcwrap,.bgbtn){order:1}body > header > .dcwrap{margin-left:auto}}
@media (min-width:701px) and (max-width:760px){body > header:has(.bgbtn:not([hidden])){column-gap:5px!important}header:has(.bgbtn:not([hidden])) > .dcwrap{margin-left:0}header:has(.bgbtn:not([hidden])) > .hbtns{gap:3px!important}}
.bgbtn{flex:none;color:var(--text)}.bgbtn[hidden]{display:none}.bgbtn svg{width:18px;height:18px}.bgview .bgbtn svg{transform:rotate(180deg)}
body.bgview > :is(main,.sitefoot,.sfgap,#liteBar,.dbgstyle,.totop,.spot),body.bgview > :is(main,.sitefoot,.sfgap,#liteBar,.dbgstyle,.totop,.spot) *{visibility:hidden!important}
@media (max-width:1400px) and (min-width:901px){#btnSettings .lbltxt{display:none}}
.dcmenu{position:fixed;right:12px;top:60px;z-index:1000;width:max-content;max-width:min(300px,calc(100vw - 24px));background:var(--popbg,#131824);border:1px solid var(--line);border-radius:12px;padding:14px;box-shadow:0 10px 30px rgba(0,0,0,.45);display:none}
.dcmenu.open{display:block}
.dcmenu .dchead{display:flex;align-items:center;gap:10px;margin-bottom:10px}
.dcmenu .dchead img{width:44px;height:44px;border-radius:50%}
.dcmenu .dchead b{display:block;font-size:15px}.dcmenu .dchead small{color:var(--muted,#999)}
.dcmenu .dcst{font-size:13px;margin:0 0 10px}.dcmenu .dcst.err{color:#ef4444}
.dcmenu .dcrow{display:flex;gap:8px;flex-wrap:wrap}.dcmenu [data-dc="profile"],.dcmenu [data-dc="medals"]{position:relative}
.dcmenu .note{font-size:12px;color:var(--muted,#999);margin:10px 0 0;line-height:1.4}
.dcmenu .dcdel{background:none;border:0;padding:0;margin-top:8px;color:var(--muted,#999);font-size:12px;text-decoration:underline;cursor:pointer}
.dcmenu .dcdel.sure{color:#ef4444;font-weight:700}
#welcome .dcwel{margin:22px 0 0;font-size:14px;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap}#welcome .dcwel .btn{font-size:14px;padding:8px 14px}#welcome .dcwel[hidden]{display:none}`;
  document.head.appendChild(css);
  const DC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.3 4.4A19.6 19.6 0 0 0 15.4 3l-.6 1.3a18 18 0 0 0-5.6 0L8.6 3a19.5 19.5 0 0 0-4.9 1.5C.6 9.1-.3 13.6.1 18a19.7 19.7 0 0 0 6 3l1.3-2.1a12.7 12.7 0 0 1-2-1l.5-.4a14 14 0 0 0 12.1 0l.5.4c-.6.4-1.3.7-2 1L17.8 21a19.6 19.6 0 0 0 6-3c.5-5.1-.8-9.6-3.5-13.6ZM8 15.3c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4s1-2.4 2.2-2.4 2.2 1.1 2.2 2.4-1 2.4-2.2 2.4Z"/></svg>';
  const wrap = document.createElement("div"); wrap.className = "dcwrap";
  const hdr = document.querySelector("body > header"); if (!hdr) return;
  hdr.appendChild(wrap);
  // admins: hide everything under the header, to look at the background; another page brings it back
  const bgBtn = document.createElement("button"); bgBtn.type = "button"; bgBtn.className = "dcbtn bgbtn"; bgBtn.hidden = true; hdr.appendChild(bgBtn);
  bgBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 9 7 7 7-7"/></svg>';
  const bgView = on => { document.body.classList.toggle("bgview", on); bgBtn.title = on ? "Show the menus again" : "Hide the menus to see the background"; bgBtn.setAttribute("aria-label", bgBtn.title); };
  bgView(false); bgBtn.onclick = () => bgView(!document.body.classList.contains("bgview"));
  addEventListener("hashchange", () => bgView(false)); hdr.addEventListener("click", ev => { if (ev.target.closest(".nav a,.title")) bgView(false); });
  // the menu lives on the page itself (not in the header), so nothing on the page can cover it
  const menu = document.createElement("div"); menu.className = "dcmenu"; document.body.appendChild(menu);
  const place = () => { if (!menuOpen) return; const r = wrap.getBoundingClientRect(); menu.style.top = Math.round(r.bottom + 8) + "px"; menu.style.right = Math.max(12, Math.round(innerWidth - r.right)) + "px"; };
  addEventListener("resize", place); addEventListener("scroll", place, {passive: true});
  let menuOpen = false, delSure = false;
  function draw(){ if (window.__partySync) __partySync();
    const u = auth && auth.user;
    bgBtn.hidden = !(auth && auth.admin); if (bgBtn.hidden) bgView(false);
    window.mfDiscord = u ? {id: u.id, name: u.name} : null;   // the scanner's debug reports say who sent them
    document.querySelectorAll(".dcwel").forEach(x => x.hidden = !!auth);
    if (!auth){
      wrap.innerHTML = `<button type="button" class="dcbtn dcout" data-dc="menu" title="Log in with Discord (optional): your character on every device">${DC}</button>${called ? '<i class="dcnum">1</i>' : ""}`;
      menu.innerHTML = `<b>Save your character to your account</b>
        <p class="note" style="margin-top:6px">Optional. Log in with Discord and your character and character history are saved, so you can open them on your phone and your computer without scanning again. They also get a public page. You choose what others see there on My Profile.</p>
        <p class="note">We only get your Discord name and picture (no e-mail, no password). Not logged in? Everything keeps working, and your history stays in this browser only.</p>
        <div class="dcrow" style="margin-top:10px"><button type="button" class="btn dclogin" data-dc="go">${DC} Continue with Discord</button><button type="button" class="btn" data-dc="profile">Medals and borders${called ? '<i class="dcnum">1</i>' : ""}</button></div>`;
      return show();
    }
    const st = state === "sync" ? "Saving…" : state === "err" ? "Couldn't reach the server — will try again." : state === "newer" ? "Your other device saved newer data." : meta.base ? `Saved · ${ago(meta.base)}` : "Not saved yet";
    wrap.innerHTML = `<button type="button" class="dcbtn${state === "sync" ? " sync" : state === "err" ? " err" : ""}" data-dc="menu" title="${u ? esc(u.name) + " — your account" : "Your account"}${unread ? `, ${unread} new in your inbox` : ""}${asks ? `, ${asks} buddy request${asks > 1 ? "s" : ""}` : ""}${called ? ", a new border on My Profile" : ""}">${u ? `<img src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer">` : DC}${state === "newer" ? '<span class="dot"></span>' : ""}</button>${unread + asks + !!called ? `<i class="dcnum">${unread + asks + !!called}</i>` : ""}`;
    menu.innerHTML = `
        <div class="dchead">${u ? `<img src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer">` : ""}<span><b>${u ? esc(u.name) : "Logged in"}</b><small>Logged in with Discord</small></span><button type="button" class="dcbtn dcinb" data-dc="inbox" title="Inbox" aria-label="Inbox${unread ? `, ${unread} new` : ""}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>${unread ? `<i class="dcnum">${unread}</i>` : ""}</button></div>
        <p class="dcst${state === "err" ? " err" : ""}">${st}</p>
        <div class="dcrow">${asks ? `<button type="button" class="btn primary" data-dc="buds">${asks} buddy request${asks > 1 ? "s" : ""}</button>` : ""}<button type="button" class="btn primary" data-dc="profile">My Profile</button>${state === "newer" ? '<button type="button" class="btn primary" data-dc="load">Load newer data</button>' : '<button type="button" class="btn" data-dc="sync">Sync now</button>'}<button type="button" class="btn" data-dc="medals">Medals and invites${called ? '<i class="dcnum">1</i>' : ""}</button>${auth.admin ? '<button type="button" class="btn" data-dc="admin">Admin Panel</button>' : ""}<button type="button" class="btn" data-dc="out">Log out</button></div>
        <p class="note">Your character and character history are saved to your account and loaded on every device you log in on. Your characters have a public page: choose what others see on My Profile.</p>
        <button type="button" class="dcdel${delSure ? " sure" : ""}" data-dc="del">${delSure ? "Sure? Click again to delete everything saved online" : "Delete my saved data"}</button>`;
    show();
  }
  function show(){ menu.classList.toggle("open", menuOpen); place(); }
  const login = () => { if (window.__newUser) return toast("Logging in is off in Debug view.");   // it would mix the test character into your real account
    winKeep();
    location.href = AUTH_API + "/login?return=" + encodeURIComponent(location.origin + location.pathname + location.search); };
  /* ---- damagecheck.it and party-finder.it are one platform (Niels, 31 Dec): a link to the other one takes your login along (hop.html). Logged out it is a plain link ---- */
  const PFS = "https://party-finder.it", DCS = "https://damagecheck.it", THERE = /^\/(quester|maple-leaf|monster|item|map|api|stats|privacy|terms|admin\.html)(\/|$)/;   // THERE: as in partysite/worker.js
  document.addEventListener("click", async ev => {
    const a = ev.target.closest && ev.target.closest("a[href]"); if (!a || !auth || ev.defaultPrevented || ev.button || ev.ctrlKey || ev.metaKey || ev.shiftKey || a.target === "_blank" || !/^(damagecheck|party-finder)\.it$/.test(location.hostname)) return;
    const u = new URL(a.href), here = location.origin; let to = "";
    if (here === DCS) to = u.origin === PFS || u.origin === DCS && /^\/party-finder\/?$/.test(u.pathname) && !window.__party ? PFS + u.pathname.replace(/^\/party-finder\/?$/, "/") : "";
    else if (u.origin === DCS || u.origin === PFS && THERE.test(u.pathname)) to = DCS + u.pathname;
    if (!to) return; ev.preventDefault(); to = new URL(to + u.search + u.hash); let r = {};
    try { r = await Promise.race([(async () => { if (pushT) await push(true); return api("/hop", "POST"); })(), new Promise(ok => setTimeout(ok, 4000, {}))]); } catch(e){}
    location.href = r.ok ? to.origin + "/hop.html#" + r.code + to.pathname + to.search + to.hash : to.href;
  });
  const onClick = async ev => {
    const b = ev.target.closest("[data-dc]"); if (!b) return; ev.stopPropagation();
    const a = b.dataset.dc;
    if (a === "menu"){ menuOpen = !menuOpen; delSure = false; draw(); return; }
    if (a === "go"){ login(); return; }
    if (a === "admin"){ location.href = location.hostname === "party-finder.it" ? "https://damagecheck.it/admin.html" : "admin.html"; return; }
    if (a === "profile"){ menuOpen = false; draw(); location.hash = "#profile"; return; }
    if (a === "buds"){ menuOpen = false; draw(); buddyBell.open(); return; }
    if (a === "inbox"){ menuOpen = false; draw(); inboxOpen(); return; }
    if (a === "medals"){ menuOpen = false; draw(); medalOpen(); return; }
    if (a === "sync"){ await push(true); if (state === "ok") pull(); return; }
    if (a === "load" && newer){ menuOpen = false; apply(newer.data, newer.updated); return; }
    if (a === "out"){ if (pushT) await push(true); try { await api("/logout", "POST"); } catch(e){} auth = null; unread = 0; setBuds(null); meta = {gone: meta.gone || []}; save1(); keep(); menuOpen = false; state = ""; draw(); renderCharPage(); return; }
    if (a === "del"){
      if (!delSure){ delSure = true; draw(); return; }
      try { const r = await api("/account", "DELETE"); if (!r.ok) throw 0; } catch(e){ state = "err"; draw(); return; }
      auth = null; unread = 0; setBuds(null); meta = {}; save1(); keep(); menuOpen = false; delSure = false; state = "";
      draw(); renderCharPage(); if (typeof toast === "function") toast("Your saved data is deleted. Everything on this device stays."); return;
    }
  };
  wrap.addEventListener("click", onClick); menu.addEventListener("click", onClick);
  // the welcome screen of a new device: load what you saved on another device straight away
  const wc = document.querySelector("#welcome .wcard");
  if (wc && !auth){ const p = document.createElement("p"); p.className = "dcwel"; p.innerHTML = `Saved your character on another device? <button type="button" class="btn dclogin" data-dcgo="1">${DC} Log in with Discord</button>`; wc.appendChild(p); }
  document.addEventListener("click", ev => { if (ev.target.closest("[data-dcgo]")) login(); });
  document.addEventListener("click", ev => { if (menuOpen && !wrap.contains(ev.target) && !menu.contains(ev.target)){ menuOpen = false; delSure = false; draw(); } });
  draw(); renderCharPage();   // opened on a character page: the login is known now

  if (auth){
    api("/me" + myStyle()).then(setMe).catch(() => {});
    if (meta.adopt){ delete meta.adopt; keep(); lastPull = Date.now(); state = "ok"; draw(); setTimeout(seen, 1500); }   // just loaded: only what the site adds on start-up (e.g. an automatic snapshot) is saved back
    else { seenSig = sigOf(local()); pull("load"); }
  }
})();
