/* ---------- announcements: notices the owner makes on the admin page (Announcements), and the switches of the ones the site makes itself ----------
   The list comes from /announcements (auth/worker.js); /online says when it changed (window.__annT). For whom and when is decided here. Of an own one,
   title, text and button go into the look Claude made (html + css). That stands in a frame where no script can run; the link and the close button are ours. */
const ANN = {t:null, list:null, up:null, scan:false, now:new Set(), seen:{}}, ANN_KEY = "dc_ann_v1";
try { ANN.seen = JSON.parse(localStorage.getItem(ANN_KEY)) || {}; } catch(e){}
const ANN_LOOK = {w:360, html:`<div class="box"><b>{{title}}</b><p>{{text}}</p><span class="btn">{{button}}</span></div>`,   // as long as Claude hasn't made one
  css:`.box{padding:18px 44px 18px 20px;border-radius:16px;border:2px solid #4f83dc;background:#1e3f7d;color:#fff}b{font:700 19px/1.25 Fredoka,sans-serif}p{margin:6px 0 0;font:600 15px/1.45 Nunito,sans-serif}.btn{display:inline-block;margin-top:12px;padding:7px 16px;border-radius:9px;background:#fff;color:#1e3f7d;font:800 14px Nunito,sans-serif}`};
async function annLoad(){
  if (!window.__dcGet || window.__annT === undefined || window.__annT === ANN.t) return;
  const t = ANN.t = window.__annT; try { const r = await __dcGet("/announcements"); if (r.ok) ANN.list = r.list; else ANN.t = null; } catch(e){ if (ANN.t === t) ANN.t = null; }
}
// is this one on, for you, now?
function annFor(a){
  const now = Date.now(), inn = !!(window.__dcIn && __dcIn()), char = !!S.charImported, lv = scanLv(), phone = matchMedia("(max-width:900px)").matches;
  return a.on && !(a.from > now) && !(a.to && a.to < now) && (a.dev === "all" || (a.dev === "phone") === phone)
    && {all:true, in:inn, out:!inn, new:!char, char, admin:inn && !!MED.admin}[a.who]
    && (!a.cls.length || char && a.cls.includes(S.char.cls)) && (!a.lvMin && !a.lvMax || char && lv >= (a.lvMin || 1) && lv <= (a.lvMax || 200));
}
// one of the site's own: on until the list says otherwise; it waits for the list the first seconds, and goes on without it when the server can't be reached
const annOwn = k => { const a = (ANN.list || []).find(x => x.id === k); return ANN.list ? !a || annFor(a) : performance.now() > 10000; };
const annDue = a => a.freq === "visit" ? !ANN.now.has(a.id) : a.freq === "day" ? new Date(ANN.seen[a.id] || 0).toDateString() !== new Date().toDateString() : !ANN.seen[a.id];
const annFill = (html, a) => html.replace(/\{\{(title|text|button)\}\}/g, (_, k) => esc(k === "button" && !a.link ? "" : a[k] || "").replace(/\n/g, "<br>"));
function annDoc(a){
  const L = a.look || ANN_LOOK, fonts = [...document.querySelectorAll("style")].flatMap(s => s.textContent.match(/@font-face\{[^}]*\}/g) || []).join("");
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src ${location.origin} https://maplestory.io data:;font-src ${location.origin};style-src 'unsafe-inline'"><style>${fonts}*{box-sizing:border-box}html{background:none}body{margin:0;overflow:hidden;font-family:Nunito,sans-serif}.btn:empty{display:none!important}@media (prefers-reduced-motion:reduce){*{animation:none!important}}
${L.css}</style>${annFill(L.html, a)}`;
}
// put it on the page; done = called when it is gone
function annBox(a, done){
  const d = document.createElement("div"), f = document.createElement("iframe"), w = (a.look || ANN_LOOK).w; d.className = "annpop"; d.dataset.pos = a.pos; d.setAttribute("role", "status");
  f.setAttribute("sandbox", "allow-same-origin"); f.tabIndex = -1; f.setAttribute("aria-hidden", "true"); f.style.width = `min(${w}px,100vw - 28px)`;
  const fit = () => { const b = f.contentDocument && f.contentDocument.body; if (b) f.style.height = Math.ceil(b.getBoundingClientRect().height) + "px"; };
  let t = 0; const off = () => { clearTimeout(t); removeEventListener("resize", fit); d.classList.remove("on"); setTimeout(() => { d.remove(); done(); }, 350); };
  f.onload = () => { fit(); f.contentDocument.fonts.ready.then(fit); d.classList.add("on"); if (a.secs) t = setTimeout(off, a.secs * 1000); }; addEventListener("resize", fit);
  d.innerHTML = `<span class="annsr">${esc(a.title)}. ${esc(a.text)}</span>${a.link ? `<a class="annhit" href="${esc(a.link)}"${a.link[0] === "#" ? "" : ` target="_blank" rel="noopener"`} aria-label="${esc(a.button || a.title)}"></a>` : ""}<button type="button" class="annx" aria-label="Close">✕</button>`;
  d.querySelector(".annx").onclick = off; if (a.link) d.querySelector(".annhit").addEventListener("click", off);
  f.srcdoc = annDoc(a); d.prepend(f);
  const hd = document.querySelector("body > header"); d.style.setProperty("--top", Math.max(0, hd ? hd.getBoundingClientRect().bottom : 0) + 14 + "px"); document.body.appendChild(d); return d;
}
function annTick(){
  annLoad(); if (!ANN.list || ANN.up || document.hidden || document.querySelector(".modal.open,#welcome.on,#tour.on,.gcam,.eggov,.medpop,.updtoast")) return;
  const a = ANN.list.find(a => a.title && (a.at !== "scan" || ANN.scan) && annFor(a) && annDue(a)); if (!a) return;
  ANN.now.add(a.id); ANN.seen[a.id] = Date.now(); try { localStorage.setItem(ANN_KEY, JSON.stringify(ANN.seen)); } catch(e){}
  ANN.up = annBox(a, () => { ANN.up = null; });
}
setInterval(annTick, 1000);
/* the preview on the admin page: this page in a frame as a Debug view, with only that notice; a click on a medal or border does what it does for a visitor. id = one of the site's own, or a = an own one */
if (window.__newUser) window.__annPreview = a => {
  clearInterval(medalLoop); updShown = true; ANN.up = true; WELCOME_PEEK = true; $("welcome").classList.remove("on"); document.querySelectorAll("#newUserBar,.medpop,.updtoast,.annpop").forEach(e => e.remove());
  $("medalModal").classList.remove("open");
  const on = d => { d.classList.add("on"); return d; }, card = (c, k, has) => { const d = on(medalCard(c)); d.onclick = () => { d.remove(); MED = {...MED, ...has}; medalGo(k); }; };   // has: what the visitor with this notice has
  if (a.id === "xmas") card({won:"xmas"}, "b-xmas", {ev:{...MED.ev, border:["xmas"]}}); else if (a.id === "border") card({pick:1}, "pick", {got:{...MED.got, level:[1, 1, 1, 1], use:[1, 1, 1, 1]}}); else if (a.id === "medal") card({L:["day"], r:1}, "day");
  else if (a.id === "thanks") on(window.__dcThank(1, true)); else if (a.id === "update") showUpdate(); else if (a.id === "banner"){ BAN.demo = true; MED.banner = {can:true, open:true, left:3, last:null, list:[]}; bannerShow(); } else annBox({...a, secs:0}, () => {});
};
