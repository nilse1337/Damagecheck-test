/* ---------- open on your phone: everything goes into the link itself (no server), shown as a QR code ---------- */
const SYNC_MAX = 2100;   // bytes after compression: still fits one QR code (largest size, low error correction)
const b64u = buf => { let s = ""; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const ub64u = str => { const s = atob(str.replace(/-/g, "+").replace(/_/g, "/")); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
async function zipStr(txt){ const cs = new CompressionStream("deflate-raw"); const w = cs.writable.getWriter(); w.write(new TextEncoder().encode(txt)); w.close(); return new Response(cs.readable).arrayBuffer(); }
async function unzipStr(bytes){ const ds = new DecompressionStream("deflate-raw"); const w = ds.writable.getWriter(); w.write(bytes); w.close(); return new Response(ds.readable).text(); }

/* what goes along: your character, gear and settings, plus as many recent history snapshots as fit */
async function syncPayload(){
  // leave out pictures and other big blobs (screenshots, character pictures): they don't fit in a QR code
  const slim = (o, d) => { if (!o || typeof o !== "object" || d > 6) return o; if (Array.isArray(o)) return o.map(x => slim(x, d + 1)); const r = {};
    for (const k in o){ const x = o[k]; if (typeof x === "string" && (x.length > 600 || /^data:|^blob:/.test(x))) continue; r[k] = slim(x, d + 1); } return r; };
  const st = slim(JSON.parse(JSON.stringify(S)), 0); delete st.histFav;
  const snaps = (typeof HIST !== "undefined" ? HIST.snaps : []).slice().reverse().map(s => slim(s, 0));
  // the character picture goes along as a tiny copy (it's pixel art, so it still looks right blown up)
  let pic = S.charPic ? await tinyPic(S.charPic, 1100).catch(() => "") : "";
  let take = snaps.length, buf, total = snaps.length;
  for (;;){
    const body = JSON.stringify(Object.assign({v:1, S:st, H:snaps.slice(0, take).reverse(), fav:S.histFav || []}, pic ? {pic} : {}));
    buf = await zipStr(body);
    if (buf.byteLength <= SYNC_MAX) break;
    if (take === 0){ if (pic){ pic = ""; take = snaps.length; continue; } break; }
    take = take > 8 ? Math.floor(take * .7) : take - 1;
  }
  if (buf.byteLength > 2900) throw new Error("your data is too big for one QR code");
  return {url: location.origin + location.pathname + "#sync=" + b64u(buf), snaps:take, total, bytes:buf.byteLength, pic:!!pic};
}
/* shrink a picture (data URL) until its data URL is at most maxLen characters: trim empty edges, then smaller and smaller */
function tinyPic(src, maxLen){
  return new Promise((res, rej) => {
    const im = new Image(); im.onerror = rej;
    im.onload = () => {
      const W = im.naturalWidth, H = im.naturalHeight, c0 = document.createElement("canvas"); c0.width = W; c0.height = H;
      const x0 = c0.getContext("2d", {willReadFrequently:true}); x0.drawImage(im, 0, 0);
      // trim: transparent edges, or edges the colour of the corner (the window background)
      const d = x0.getImageData(0, 0, W, H).data, bg = [d[0], d[1], d[2], d[3]], same = i => d[i + 3] < 20 || (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) < 30);
      let t = H, b = 0, l = W, r = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!same((y * W + x) * 4)){ if (y < t) t = y; if (y > b) b = y; if (x < l) l = x; if (x > r) r = x; }
      if (r <= l || b <= t){ t = 0; l = 0; r = W - 1; b = H - 1; }
      const cw = r - l + 1, ch = b - t + 1;
      for (const h of [64, 52, 44, 36, 30, 24, 20]){
        const k = Math.min(1, h / ch), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(cw * k)); c.height = Math.max(1, Math.round(ch * k));
        const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(c0, l, t, cw, ch, 0, 0, c.width, c.height);
        for (const [type, q] of [["image/webp", .6], ["image/webp", .4], ["image/png"], ["image/jpeg", .5]]){
          const u = c.toDataURL(type, q); if (u.startsWith("data:" + type) && u.length <= maxLen) return res(u);
        }
      }
      res("");
    };
    im.src = src;
  });
}
function qrSvg(text){
  const q = new QRLib(-1, 1); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 4; let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" class="qrsvg"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
async function openSync(){
  { const t = $("syncTitle"); if (t) t.textContent = "📱 Open on your phone"; }
  const box = $("syncBody"); $("syncModal").classList.add("open"); box.innerHTML = `<p class="note">Making your code…</p>`;
  try {
    const p = await syncPayload();
    box.innerHTML = `<div class="qrwrap">${qrSvg(p.url)}</div>
      <ol class="syncsteps"><li>Open the camera on your phone and point it at the code.</li><li>Tap the link that pops up. damagecheck.it opens with ${esc(S.charName || "your character")} loaded.</li></ol>
      <p class="note">Comes along: your character, stats, gear and settings${p.total ? `, and ${p.snaps === p.total ? `all ${p.total}` : `the latest ${p.snaps} of ${p.total}`} history snapshot${p.total > 1 ? "s" : ""}` : ""}. ${p.pic ? "Your character picture comes along as a small copy. Screenshots stay on this computer." : "Screenshots and character pictures stay on this computer."} Nothing is uploaded: everything is inside the code itself.</p>
      <div class="syncact"><button class="btn small" id="syncCopy">🔗 Copy link instead</button><span class="note" id="syncMsg"></span></div>`;
    $("syncCopy").onclick = async () => { try { await navigator.clipboard.writeText(p.url); $("syncMsg").textContent = "✓ Copied. Send it to yourself to open it on your phone."; } catch(e){ $("syncMsg").textContent = "Couldn't copy here."; } };
  } catch(e){ box.innerHTML = typeof CompressionStream === "undefined" ? `<p class="note">This browser can't make the code. Try Chrome, Edge, Firefox or Safari.</p>` : `<p class="note">Couldn't make the code (${esc(e && e.message || "unknown error")}).</p>`; }
}
document.addEventListener("click", ev => { if (ev.target.closest("[data-phonesync]")) { ev.preventDefault(); openSync(); } });

/* arriving on the phone: ask, then load it */
(async () => {
  const m = location.hash.match(/^#sync=([A-Za-z0-9_-]+)/); if (!m) return;
  let data = null; try { data = JSON.parse(await unzipStr(ub64u(m[1]))); } catch(e){}
  history.replaceState(null, "", location.pathname + location.search);
  if (!data || !data.S) return;
  const name = data.S.charName || (data.S.charTemplate ? "the example character" : "your character");
  const box = $("syncBody"); $("syncModal").classList.add("open");
  box.innerHTML = `<p><b>Load ${esc(name)} from your other device?</b></p><p class="note">This replaces the character, gear and settings on this device. ${data.H && data.H.length ? `${data.H.length} history snapshot${data.H.length > 1 ? "s are" : " is"} added to your history here.` : ""}</p>
    <div class="syncact"><button class="btn primary" id="syncYes">Load it</button><button class="btn" data-close="syncModal">Not now</button></div>`;
  $("syncYes").onclick = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.assign({}, data.S, {histFav:data.fav || data.S.histFav || []}, data.pic ? {charPic:data.pic} : {})));
      if (data.H && data.H.length && typeof HIST !== "undefined"){ const have = new Set(HIST.snaps.map(s => s.id)); data.H.forEach(s => { if (!have.has(s.id)) HIST.snaps.push(s); }); HIST.snaps.sort((a, b) => (a.t || 0) - (b.t || 0)); histSave(); }
    } catch(e){}
    location.reload();
  };
})();
window.__syncPayload = syncPayload; window.__tinyPic = tinyPic;

/* ---------- scan on your phone, get the result on the computer ----------
   The computer shows a QR code with a random code in it. The phone opens the site with that code, you do the whole
   scan there, and after the last check (Apply) only the data (no pictures) is sent back through ntfy.sh — a free relay —
   encrypted with a key that is only in the QR code, so the relay can't read it. The computer listens and loads it. */
const REMOTE_KEY = "mf_remote_v1", RELAY = "https://ntfy.sh/";
const rnd = n => b64u(crypto.getRandomValues(new Uint8Array(n)));
async function remoteKeys(code){
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("dmgchk:" + code)));
  const key = await crypto.subtle.importKey("raw", h, "AES-GCM", false, ["encrypt", "decrypt"]);
  return {topic:"dmgchk_" + b64u(h.slice(0, 12)), key};   // the topic is derived from the code, the code itself never goes to the relay
}
async function remoteSeal(code, obj){
  const {key} = await remoteKeys(code), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM", iv}, key, new Uint8Array(await zipStr(JSON.stringify(obj)))));
  const all = new Uint8Array(12 + ct.length); all.set(iv); all.set(ct, 12); return b64u(all);
}
async function remoteOpen(code, txt){
  const {key} = await remoteKeys(code), all = ub64u(txt.trim());
  const pt = await crypto.subtle.decrypt({name:"AES-GCM", iv:all.slice(0, 12)}, key, all.slice(12));
  return JSON.parse(await unzipStr(new Uint8Array(pt)));
}
/* the data that goes back: your character, stats, gear and builds — no pictures */
function remoteData(){
  const slim = (o, d) => { if (!o || typeof o !== "object" || d > 6) return o; if (Array.isArray(o)) return o.map(x => slim(x, d + 1)); const r = {};
    for (const k in o){ const x = o[k]; if (typeof x === "string" && (x.length > 600 || /^data:|^blob:/.test(x))) continue; r[k] = slim(x, d + 1); } return r; };
  const st = slim(JSON.parse(JSON.stringify(S)), 0); ["histFav", "charPic", "theme", "style", "pinned", "tour", "welcomeSeen"].forEach(k => delete st[k]);
  return {v:1, scan:true, S:st};
}
// computer: show the code and wait for the phone
function openRemote(){
  const code = rnd(18), url = location.origin + location.pathname + "#remote=" + code;
  const box = $("syncBody"); $("syncModal").classList.add("open");
  { const t = $("syncTitle"); if (t) t.textContent = "📱 Scan with your phone"; }
  box.innerHTML = `<div class="qrwrap">${qrSvg(url)}</div>
    <p class="note betanote"><span class="betatag">bèta</span> Scanning with your phone is still being tested — not everything is read well yet. Check every value on your phone before you press Apply.</p><ol class="syncsteps"><li>Point your phone's camera at the code and open the link.</li><li>Do the whole scan on your phone: stats, character, equipment and build — and check everything there.</li><li>When you press <b>Apply</b> on your phone, the result appears here by itself.</li></ol>
    <div class="remwait"><span class="livedot"></span> <span id="remState">Waiting for your phone…</span></div>
    <p class="note">Only data comes back (no pictures). It goes through ntfy.sh, a free relay, encrypted with a key that is only inside this code — the relay can't read it.</p>
    <div class="syncact"><button class="btn small" id="remCopy">🔗 Copy link instead</button><button class="btn small" data-close="syncModal">Close</button></div>`;
  $("remCopy").onclick = async () => { try { await navigator.clipboard.writeText(url); $("remState").textContent = "Link copied — open it on your phone. Waiting…"; } catch(e){} };
  remoteListen(code);
}
let REM_ES = null;
async function remoteListen(code){
  try { if (REM_ES) REM_ES.close(); } catch(e){}
  const {topic} = await remoteKeys(code);
  const es = new EventSource(RELAY + topic + "/sse?since=30m"); REM_ES = es;
  es.onmessage = async ev => {
    let msg = null; try { msg = JSON.parse(ev.data); } catch(e){ return; }
    if (!msg || msg.event !== "message" || !msg.message) return;
    if (msg.message === "hello"){ const s = $("remState"); if (s) s.textContent = "✓ Your phone is connected — scanning there…"; return; }
    let data = null; try { data = await remoteOpen(code, msg.message); } catch(e){ return; }
    if (!data || !data.S) return;
    es.close(); REM_ES = null;
    // the phone is done: logged in on this computer too → load the account's copy straight away (it has everything)
    if (data.cloud && window.__dcSync && window.__dcSync.on()){ const s = $("remState"); if (s) s.textContent = "✓ Your phone is done — loading…";
      try { if (await window.__dcSync.loadNow()) return; } catch(e){} }
    remoteArrived(data);
  };
  es.onerror = () => { const s = $("remState"); if (s && !/connected/.test(s.textContent)) s.textContent = "Waiting for your phone… (reconnecting)"; };
}
function remoteArrived(data){
  const name = data.S.charName || "your character", box = $("syncBody"); $("syncModal").classList.add("open"); { const t = $("syncTitle"); if (t) t.textContent = "📱 From your phone"; }
  const gear = Object.keys(data.S.gear || {}).length;
  box.innerHTML = `<p><b>✓ Your phone sent ${esc(name)}</b></p><p class="note">Lv ${esc(String(data.S.level || "?"))}${gear ? ` · ${gear} item${gear > 1 ? "s" : ""}` : ""}. Load it on this computer? Your current character is saved to your history first.</p>
    <div class="syncact"><button class="btn primary" id="remYes">Load it</button><button class="btn" data-close="syncModal">Not now</button></div>`;
  setTimeout(() => { const y = $("remYes"); if (y) y.click(); }, 600);   // no question: the phone is done, so load it straight away
  $("remYes").onclick = () => {
    // your current character always keeps its own place in the history (also when it didn't change)
    try { if (typeof hasChar === "function" && hasChar()) histSnapshot("Saved before loading from your phone"); } catch(e){}
    const keep = {}; ["theme", "style", "pinned", "tour", "welcomeSeen", "histFav", "histShut", "tiles", "tileMoved", "tileOff", "dmgT", "tileAt", "tileSaved", "tilePref", "friends"].forEach(k => { if (S[k] !== undefined) keep[k] = S[k]; });
    // the old character's picture and item screenshots don't belong to this one: the items show their own MeowDB pictures
    const norm = x => (x || "").toLowerCase(); if (S.charPic && norm(S.charName) === norm(data.S.charName)) keep.charPic = S.charPic;
    if (data.pic && !keep.charPic) keep.charPic = data.pic;   // the picture from the phone's photo (ClassicRank's replaces it below when there is one)
    try { localStorage.removeItem("msacc-gear-img-v1"); } catch(e){}
    try { localStorage.setItem(KEY, JSON.stringify(Object.assign({}, data.S, keep, {importDone:Date.now(), fromPhone:Date.now(), histChar:null}))); } catch(e){}
    try { sessionStorage.setItem("mf_newsnap", "From your phone"); } catch(e){}
    try { if (window.__dcTouch) window.__dcTouch(); } catch(e){}   // logged in: the phone's character is the newest, the cloud copy must not replace it
    const go = () => location.reload();
    if (data.pic && typeof crAvatar === "function" && data.S.charName){ crAvatar(data.S.charName).then(p => { if (p){ try { const st = JSON.parse(localStorage.getItem(KEY)); st.charPic = p; localStorage.setItem(KEY, JSON.stringify(st)); } catch(e){} } go(); }, go); setTimeout(go, 6000); }
    else go();
  };
}
document.addEventListener("click", ev => { if (ev.target.closest("[data-remotescan]")){ ev.preventDefault(); $("impModal").classList.remove("open"); openRemote(); } });
// phone: opened through the code → scan here, send the result at the end
let REMOTE = null; try { const r = JSON.parse(localStorage.getItem(REMOTE_KEY) || "null"); if (r && Date.now() - r.t < 3600e3) REMOTE = r; else localStorage.removeItem(REMOTE_KEY); } catch(e){}
async function remoteHash(onLoad){
  const m = location.hash.match(/^#remote=([A-Za-z0-9_-]{16,})/);
  if (m && document.hidden){ const go = () => { if (document.hidden) return; document.removeEventListener("visibilitychange", go); remoteHash(onLoad); }; document.addEventListener("visibilitychange", go); return; }
  if (m){ REMOTE = {code:m[1], t:Date.now(), start:1}; try { localStorage.setItem(REMOTE_KEY, JSON.stringify(REMOTE)); localStorage.removeItem("mf_scan_v1"); } catch(e){}
    history.replaceState(null, "", location.pathname + location.search);
    try { const {topic} = await remoteKeys(REMOTE.code); fetch(RELAY + topic, {method:"POST", body:"hello"}).catch(() => {}); } catch(e){}
    setTimeout(() => { const w = $("welcomeModal"); if (w) w.classList.remove("open"); const b = $("btnNewScan"); if (b) b.click();
      // straight to the live camera on the stat window (no scan menu first); the menu stays behind it as the fallback
      let n = 0; const cam = () => { const c = document.querySelector('[data-statcam="stat"]'); if (c){ c.click(); remoteStarted(); } else if (++n < 10) setTimeout(cam, 200); }; setTimeout(cam, 250); }, 700);
  } else if (REMOTE && onLoad){
    // the page loaded again before the scan could open (e.g. the account sync): open it now
    if (REMOTE.start) setTimeout(() => { const w = $("welcomeModal"); if (w) w.classList.remove("open"); const b = $("btnNewScan"); if (b && !$("impModal").classList.contains("open")) b.click();
      let n = 0; const cam = () => { const c = document.querySelector('[data-statcam="stat"]'); if (c){ c.click(); remoteStarted(); } else if (++n < 10) setTimeout(cam, 200); }; setTimeout(cam, 250); }, 900); }
}
remoteHash(true);
// the QR code opened in a tab that already had the site open: only the #remote= part changes, the page doesn't load again
addEventListener("hashchange", () => remoteHash(false));
function remoteStarted(){ if (REMOTE && REMOTE.start){ delete REMOTE.start; try { localStorage.setItem(REMOTE_KEY, JSON.stringify(REMOTE)); } catch(e){} } }
function remoteBanner(){
  if (!REMOTE || document.querySelector(".rembanner")) return;
  const d = document.createElement("div"); d.className = "rembanner";
  d.innerHTML = `<span>🖥 Scanning for your computer — when you press <b>Apply</b> at the end, it's sent there.</span><button type="button" data-remcancel="1" aria-label="Stop">✕</button>`;
  document.body.appendChild(d);
}
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-remcancel]")){ REMOTE = null; try { localStorage.removeItem(REMOTE_KEY); } catch(e){} const b = document.querySelector(".rembanner"); if (b) b.remove(); return; }
  if (REMOTE && ev.target.closest("#impFinish")) setTimeout(remoteSend, 700);   // the import is applied first, then its data goes
}, true);
async function remoteSend(tries){
  if (!REMOTE) return;
  const box = $("syncBody"); $("syncModal").classList.add("open"); { const t = $("syncTitle"); if (t) t.textContent = "🖥 To your computer"; } box.innerHTML = `<p><b>✓ Scanning done</b></p><p class="note">Account is updating…</p>`;
  try {
    // logged in with Discord: the phone saves to your account first, the computer then loads it from there (the message
    // below only says "done"; its copy of the character is the fallback for a computer that isn't logged in)
    let cloud = false; try { if (window.__dcSync && window.__dcSync.on()) cloud = await window.__dcSync.pushNow(); } catch(e){}
    const {topic} = await remoteKeys(REMOTE.code), base = Object.assign(remoteData(), cloud ? {cloud:1} : {}); let body = await remoteSeal(REMOTE.code, base);
    if (body.length > 4000) throw new Error("too big");
    // the character picture cut out of your photo goes along as a tiny copy when there's room (the computer uses
    // ClassicRank's picture when it has one, otherwise this one)
    if (S.charPic){ const room = Math.floor((3990 - body.length) / 1.4); if (room > 500){ try { const pic = await tinyPic(S.charPic, room); const b2 = await remoteSeal(REMOTE.code, Object.assign({}, base, {pic})); if (b2.length <= 4000) body = b2; } catch(e){} } }
    const r = await fetch(RELAY + topic, {method:"POST", body});
    if (!r.ok) throw new Error("relay " + r.status);
    box.innerHTML = `<p><b>✓ Scanning done</b></p><p class="note">Account updated. You can close this page now.</p><div class="syncact"><button class="btn" data-close="syncModal">OK</button></div>`;
    REMOTE = null; try { localStorage.removeItem(REMOTE_KEY); } catch(e){} const b = document.querySelector(".rembanner"); if (b) b.remove();
  } catch(e){
    box.innerHTML = `<p><b>Couldn't send it yet</b></p><p class="note">${esc(e && e.message || "no connection")}. Check your internet and try again.</p><div class="syncact"><button class="btn primary" id="remRetry">↻ Try again</button><button class="btn" data-close="syncModal">Later</button></div>`;
    $("remRetry").onclick = () => remoteSend((tries || 0) + 1);
  }
}
window.__remote = {seal:remoteSeal, open:remoteOpen, keys:remoteKeys, data:remoteData, openRemote, arrived:remoteArrived};
