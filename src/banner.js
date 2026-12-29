/* ---------- the custom banner of a Ko-fi supporter: a border around the character block, made by Claude from a wish or a picture (login Worker: /banner) ----------
   The window (#bannerModal; the address #banner only works on the test site, Niels) asks for the wish, waits (first for an owner's approval, then for Claude), and shows the result; one banner and two redesigns. Finished ones join the Secret borders
   (bannerReg) and are only there for their owner. Test: test/banner_test.js */
const BAN = {from:/^https:\/\/([\w-]+\.)?ko-fi\.com\//.test(document.referrer), t:0, at:0, pic:null, snd:null, cam:0, demo:false}, BAN_KEY = "dc_banner_v1", BAN_API = "https://damagecheck-auth.damagecheck.workers.dev/banner/pic/";
let banMem = {}; try { banMem = JSON.parse(localStorage.getItem(BAN_KEY)) || {}; } catch(e){}   // kofi = when you opened Ko-fi here, told = which windows opened by themselves
const banKeep = o => { Object.assign(banMem, o); try { localStorage.setItem(BAN_KEY, JSON.stringify(banMem)); } catch(e){} };
const banIn = () => BAN.demo || !!(window.__dcIn && __dcIn()), banOn = () => !!window.__siteOff && !__siteOff.includes("banner");
// your finished banners as borders: mya, myb, myc
function bannerReg(){
  const L = (MED.banner || {}).list || [], my = f => /^my[abc]$/.test(f.k || f), S1 = FRAME_SETS[FRAME_SETS.length - 1][1];
  for (const A of [FRAMES, FRAME_SECRET, S1]) for (let i = A.length; i--;) if (my(A[i])) A.splice(i, 1);
  L.forEach((b, i) => { FRAMES.push({k:b.k, n:i ? `Your banner ${i + 1}` : "Your banner", img:b.img, url:BAN_API + b.id + "/"}); FRAME_SECRET.push(b.k); S1.push(b.k); });
}
function bannerSet(b){ MED.banner = b; try { localStorage.setItem(MEDAL_KEY, JSON.stringify(MED)); } catch(e){} bannerReg(); medalCheck(); medalDraw(); bannerDraw(); }
async function bannerLoad(){ if (BAN.demo || !banIn()) return; BAN.t = Date.now(); try { const r = await __dcGet("/banner"); if (r.ok) bannerSet(r.banner); } catch(e){} }
// the button on My Profile and at the borders
function bannerBtn(){ const b = MED.banner; if (!b || !b.can || !banIn()) return ""; const s = b.last && b.last.state;
  return `<button type="button" class="btn" data-banner>${s === "busy" ? "Your banner is being made…" : s === "ask" ? "Your request is waiting for approval" : b.list.length ? b.left ? `Redesign your banner (${b.left} left)` : "Your custom banner" : "Get your custom banner 🎁"}</button>`; }
const banReq = () => { const b = MED.banner; return !!b && b.can && b.open && !b.last && banIn() && banOn(); };   // you may ask and never did
// and with the Secret borders in the medals window
const bannerAsk = () => { const h = bannerBtn(); return h && `<div class="fcard"${glow("banner")}><b class="fname">Secret</b><div class="banreq"><span>🎁</span><b>Your own custom banner</b><small>A thank-you for your support on Ko-fi</small>${h}</div></div>`; };

/* ---- the Ko-fi window: before you pay, whether you are logged in (Niels). Who is and got nothing can look for the payment ---- */
function kofiIn(){
  const inn = banIn(), paid = !!(MED.banner && MED.banner.paid);
  if (inn && !paid && !BAN.code && $("kofiModal").classList.contains("open")){ BAN.code = "…"; __dcPost("/banner", {op:"code"}).then(r => { BAN.code = r.ok ? r.code : "-"; kofiIn(); }, () => { BAN.code = "-"; }); }
  const h = inn ? paid ? `✓ Thank you for your support!<button type="button" class="btn small" data-banner>See your rewards</button>` : /^DC/.test(BAN.code) ? `✓ You're logged in with Discord. Put your code in the message when you donate, so we know it's you:<span class="kofcode"><code>${BAN.code}</code><button type="button" class="btn small primary" data-bancode>Copy</button></span><small>We keep your Ko-fi address as an unreadable code, so your next donation counts by itself.</small>` : "✓ You're logged in with Discord, so you can receive your rewards." : `Make sure you're logged in with Discord to receive your rewards.<button type="button" class="btn small primary" data-dcgo="1">Log in with Discord</button>`, box = $("kofiIn");
  $("kofiLost").hidden = !inn || paid; if (box.dataset.h !== h){ box.dataset.h = h; box.innerHTML = h; box.classList.toggle("in", inn); }
}

/* ---- the window ---- */
function bannerShow(){ BAN.at = Date.now(); BAN.from = false; WELCOME_PEEK = true; $("welcome").classList.remove("on"); $("bannerModal").classList.add("open"); bannerDraw(); bannerLoad(); }
const banCard = b => { const on = MED.frame === b.k; return `<div class="fcard${on ? " on" : ""}"><button type="button" class="fwear" data-frame="${b.k}" data-banwear="${b.k}" aria-pressed="${on}"><span class="fbox" style="--pic:${frameSky(b.k)}">${frameHtml(b.k)}</span><b>${frameOf(b.k).n}</b><small>${on ? "Selected" : "Click to wear"}</small></button></div>`; };
const canPush = () => !window.__inPart && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && Notification.permission !== "denied";
function bannerDraw(){
  const box = $("banBody"); if (!$("bannerModal").classList.contains("open")) return;
  const b = MED.banner, inn = banIn(), l = b && b.last || {}, wait = l.state === "ask", busy = wait || l.state === "busy", has = b && b.list.length;
  let h, title = "Thank you for your support! ☕";
  if (!inn) h = `<p>Everyone who supports Damage Check on Ko-fi gets a banner made just for them: a border around your character that nobody else has.</p><p>Log in with Discord first, so we can save it to your account.</p><button type="button" class="btn primary" data-dcgo="1">Log in with Discord</button>`;
  else if (!b) h = `<p class="note">Loading…</p>`;
  else if (!b.can && b.wait){ title = "Looking for your payment…";
    h = `<p>We don't see a payment with this address yet. Ko-fi can take a few minutes to tell us. You can leave this window open: it goes on by itself.</p><button type="button" class="btn" data-banmail>Use another address</button><p class="note">Still nothing after ten minutes, or did you pay before 30 December 2026? Then send us a message with Contact at the bottom of the page.</p>`; }
  else if (!b.can){ title = "Get your custom banner";
    h = `<p>Everyone who supports Damage Check on Ko-fi gets a banner made just for them. Just paid? Fill in the e-mail address you used on Ko-fi, so we can find your support.</p>
      <form id="banMail"><label>E-mail address on Ko-fi<input class="txt" name="mail" type="email" maxlength="200" required autocomplete="email"></label><button class="btn primary">Find my support</button></form><p class="note">We only use the address to look up your support and don't save it.</p><p class="note">Not a supporter yet? <button type="button" class="linkbtn" data-bankofi>Support us on Ko-fi</button></p>`; }
  else {
    if (busy) title = wait ? "We got your request!" : "Your banner is being made"; else if (has) title = l.state === "done" ? "Your custom banner is ready!" : "Your custom banner";
    const form = b.left && !busy ? !b.open ? `<p>New banners are paused for a moment. Please come back later.</p>` : `${has ? `<h4>Want something else?</h4><p>You can ask for ${b.left} more ${b.left > 1 ? "redesigns" : "redesign"}. You keep the banners you already have.</p>` : `<p>You've earned your own custom banner: a border around your character that nobody else has. Tell us how it should look, upload a picture for inspiration, or do both. After this one you can still ask for two redesigns.</p>`}
      <form id="banForm"><label>Character name<input class="txt" name="name" maxlength="20" required autocomplete="off"></label>${has ? `<label>What would you like?<select class="txt" name="redo"><option value="1">Change my last banner</option><option value="">A completely new banner</option></select></label>` : ""}<label>${has ? "Your comments or suggestions" : "Describe your banner"}<textarea class="txt" name="wish" maxlength="300" rows="3" placeholder="For example: ${has ? "more cherry blossom, and a bigger shrine in the middle" : "a snowy night with Jr. Yetis and blue crystals"}"></textarea></label><label>Picture (optional)<input name="pic" type="file" accept="image/png,image/jpeg,image/webp"></label><div id="banPic" role="status"></div><div class="banbtns"><button class="btn primary">${has ? "Request redesign" : "Send my request"}</button>${has ? "" : `<button type="button" class="btn" data-close="bannerModal">Maybe later</button>`}</div></form>${has ? "" : `<p class="note">You choose if and when. Later you find it with your medals, under the Secret borders.</p>`}
      <p class="note">We look at every request first. Then Claude, an AI, makes your banner from MapleStory artwork, in the spirit of your wish. Nudity, racism, hate symbols (also mirrored or hidden) and pictures of real people are refused.</p>` : "";
    h = (busy ? `<p>${wait ? "We look at every request first. After a yes, making your banner usually takes less than an hour." : "Approved! This usually takes less than an hour."} You can keep this window open or close it: we let you know with a sound and a notice on the site.</p>${canPush() ? banMem.push ? `<p>✓ This device also gets a notification when it's ready.</p>` : `<button type="button" class="btn primary" data-banpush>Notify me on this device</button>` : ""}` : "")
      + (l.state === "no" ? `<p class="banno">We couldn't make your last wish${l.why ? ": " + esc(l.why) : ""}. It doesn't count, so please try another one.</p>` : l.state === "late" ? `<p class="banno">Something went wrong while making your banner. That try doesn't count. Please send your wish again.</p>` : "")
      + (has ? `<div class="fgrid">${b.list.map(banCard).join("")}</div>` : "") + form + (!b.left && !busy ? `<p class="note">You have used your banner and both redesigns.</p>` : "");
  }
  $("banTitle").textContent = title; if (box.dataset.h !== h){ box.dataset.h = h; box.innerHTML = h; BAN.pic = null; const n = box.querySelector("[name=name]"); if (n) n.value = S.charName || ""; }
}
// smaller here, at most 1000 pixels, so nothing else in the file (place, camera) goes along
async function banPic(f){
  const el = $("banPic"); BAN.pic = null; el.innerHTML = ""; if (!f) return; let im; try { im = await createImageBitmap(f); } catch(e){ el.innerHTML = `<p class="banno">This file can't be read as a picture. Use a PNG or JPG.</p>`; return; }
  const c = document.createElement("canvas"), x = c.getContext("2d"), k = Math.min(1, 1000 / Math.max(im.width, im.height)); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); BAN.pic = c.toDataURL("image/jpeg", .8); el.innerHTML = `<img src="${BAN.pic}" alt="Your picture">`;
}
const BAN_ERR = {"not logged in":"Log in with Discord first.", "too many":"That was a lot of tries. Please come back later.", busy:"You already sent a request. One at a time.", "none left":"You have used your banner and both redesigns.", closed:"New banners are paused for a moment. Please come back later.",
  "bad address":"That doesn't look like an e-mail address."};
async function bannerPost(x){ let r = {}; try { r = await __dcPost("/banner", x); } catch(e){} if (!r.ok) toast(BAN_ERR[r.error] || "Not sent. Try again in a moment."); else if (r.banner) bannerSet(r.banner); return r; }
async function bannerPush(){
  if (await Notification.requestPermission() !== "granted") return toast("Notifications are off for this site in your browser."), bannerDraw();
  try { const k = await bannerPost({op:"key"}); if (!k.ok) return; await navigator.serviceWorker.register("sw.js"); const reg = await navigator.serviceWorker.ready, s = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:k.key});
    if ((await bannerPost({op:"push", to:s.endpoint})).ok){ banKeep({push:1}); toast("✓ You get a notification when your banner is ready."); bannerDraw(); } } catch(e){ toast("This browser can't get notifications. The notice on the site still comes."); }
}
document.addEventListener("submit", async ev => {
  const f = ev.target; if (f.id !== "banForm" && f.id !== "banMail") return; ev.preventDefault(); const b = f.querySelector(".btn.primary");
  if (f.id === "banForm"){ const wish = f.elements.wish.value.trim(); if (wish.length < 5 && !BAN.pic) return toast("Describe your banner or pick a picture first."); banSound(); b.disabled = true; const r = await bannerPost({op:"ask", name:f.elements.name.value, redo:!!(f.elements.redo && f.elements.redo.value), wish, pic:BAN.pic}); if (r.ok && canPush() && Notification.permission === "granted" && !banMem.push) bannerPush(); }
  else { b.disabled = true; await bannerPost({op:"mail", mail:f.elements.mail.value}); }
  b.disabled = false; });
document.addEventListener("change", ev => { if (ev.target.matches("#banForm [name=pic]")) banPic(ev.target.files[0]); });
document.addEventListener("click", ev => {
  const w = ev.target.closest("[data-banwear]"); if (w){ frameSet(w.dataset.banwear); bannerDraw(); return; }
  if (ev.target.closest("[data-banmail]")){ MED.banner.wait = false; bannerDraw(); return; }
  if (ev.target.closest("[data-banpush]")) return void bannerPush();
  if (ev.target.closest("[data-bankofi]")){ $("bannerModal").classList.remove("open"); document.querySelector(".sf-kofi").click(); return; }
  if (ev.target.closest("[data-banner]")){ document.querySelectorAll("#medalModal,#kofiModal").forEach(m => m.classList.remove("open")); bannerShow(); }
  if (ev.target.closest("[data-bancode]")){ navigator.clipboard.writeText(BAN.code).then(() => toast("✓ Code copied. Paste it in the message on Ko-fi."), () => toast("Couldn't copy. Type the code over.")); return; }
  if (ev.target.closest(".sf-kofi,#kofiModal a")) banKeep({kofi:Date.now(), got:window.__kofiGot || 0}); });

/* ---- pling: two soft bells. Browsers only allow sound after a click, so sending your wish gets it ready ---- */
function banSound(play){
  try { const A = BAN.snd = BAN.snd || new AudioContext(); A.resume(); if (!play) return;
    [[1318.5, 0], [1975.5, .13]].forEach(([hz, at]) => { const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + .02 + at; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + .9); o.connect(g).connect(A.destination); o.start(t); o.stop(t + 1); }); } catch(e){}
}
/* ---- opens by itself, once: you support us (or just did, on Ko-fi), or your banner is being made and this device can get a notification. Never over another window ---- */
function bannerTick(){
  const b = MED.banner, now = Date.now(), inn = banIn(), busy = inn && b && b.last && ["ask", "busy"].includes(b.last.state), came = banMem.kofi && now - banMem.kofi < 864e5;
  kofiIn(); if (document.hidden || window.__inPart) return;
  if (inn && b && !b.can && $("bannerModal").classList.contains("open") && now - BAN.at < 36e5 && now - BAN.t > (now - BAN.at < 6e5 ? 1e4 : 6e4)) bannerLoad();   // straight from Ko-fi: its message to us can come later than you
  if ($("cbMedals").classList.contains("call") !== medalGlows()) medalDraw();
  if (inn && b && b.wait && !BAN.at) BAN.from = true;   // you closed the window while we were still looking for your payment: it is there again on your next visit
  if (BAN.from && banOn() && annOwn("banner") && !document.querySelector(".modal.open,#tour.on,.gcam")){ BAN.from = false; if (!(b && b.last)) return bannerShow(); }   // you come straight from Ko-fi: log in and find your payment. The Worker checks it, so this gives nothing away
  if (window.__newUser) return;
  if (inn && (busy || came && !(b && b.can)) && now - BAN.t > (busy && b.last.state === "ask" ? 12e4 : 3e4)) bannerLoad();
  if (!banOn() || !annOwn("banner") || document.querySelector(".modal.open,#welcome.on,#tour.on,.gcam,.eggov,.annpop,.medpop,.updtoast")) return;
  const why = inn && b && b.can ? !b.last && b.open ? "can" : busy && canPush() && !banMem.push ? "busy" + b.last.t : "" : came && window.__kofiGot > banMem.got ? "kofi" + banMem.kofi : "";
  if (why && !(banMem.told || []).includes(why)){ banKeep({told:[...(banMem.told || []), why].slice(-20)}); bannerShow(); }
}
bannerReg(); setInterval(bannerTick, 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden && MED.banner && MED.banner.last && ["ask", "busy"].includes(MED.banner.last.state)) bannerLoad(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.onmessage = e => { if (e.data === "banner") bannerShow(); };   // you clicked the notification
