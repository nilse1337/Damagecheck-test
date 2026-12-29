/* ---------- the two ad spots beside the page (computer only) and the page where someone asks for one (#advertise) ----------
   Ads, prices and requests live in the login Worker (/spots, /spotask), managed on the admin page (Ads), where each side also has its switch
   (spot-left / spot-right in __siteOff). A spot that is on without an ad shows where to get one. Narrower than SPOT_MQ: nothing is shown or loaded. */
const SPOT_MQ = matchMedia("(min-width:1700px)"), SPOT_KEY = "dc_spots_v1", SPOT_TURN = 8000, SPOT_API = "https://damagecheck-auth.damagecheck.workers.dev/spot/";
const SPOT = {d:null, t:0, at:{left:0, right:0}, key:"", pic:null, mine:null};
try { SPOT.d = JSON.parse(localStorage.getItem(SPOT_KEY)); } catch(e){}   // what was there last time, so the page doesn't move while loading
const SPOT_SHUT = "dc_spots_shut_v1"; let spotShut = {}; try { spotShut = JSON.parse(localStorage.getItem(SPOT_SHUT)) || {}; } catch(e){}   // closed with the cross, or both with "Turn off ads": {left: the day}, gone on this device for the rest of that day
const spotOff = () => window.__siteOff || SPOT.d && SPOT.d.off || [], spotOn = side => !!SPOT.d && !spotOff().includes("spot-" + side) && spotShut[side] !== new Date().toDateString();
const spotHost = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch(e){ return ""; } };
async function spotLoad(){
  if (!window.__dcGet || Date.now() - SPOT.t < 3e5) return; SPOT.t = Date.now();
  try { const r = await __dcGet("/spots"); if (r.ok){ SPOT.d = {ads:r.ads, price:r.price, off:r.off}; localStorage.setItem(SPOT_KEY, JSON.stringify(SPOT.d)); } } catch(e){}
  spotDraw(); if (location.hash === "#advertise") advPrice();
}
function spotDraw(){
  const wide = SPOT_MQ.matches, now = Date.now(), L = s => SPOT.d.ads.filter(a => a.side === s && a.til > now), sides = wide ? ["left", "right"].filter(spotOn) : [];
  const key = sides.map(s => s + ":" + L(s).map(a => a.id + (SPOT.at[s] % L(s).length))).join("|"); if (key === SPOT.key) return; SPOT.key = key;
  const root = document.documentElement, was = root.classList.contains("spots"); root.classList.toggle("spots", !!sides.length); if (was !== !!sides.length) try { deckFit(); } catch(e){}
  for (const s of ["left", "right"]){
    let el = document.querySelector(".spot." + s); if (!sides.includes(s)){ if (el) el.remove(); continue; }
    if (!el){ el = document.createElement("aside"); el.className = "spot " + s; el.setAttribute("aria-label", "Advertisement"); document.body.appendChild(el); }
    const ads = L(s), a = ads[SPOT.at[s] % ads.length];
    el.innerHTML = `<div class="sptop"><span>Ad</span><button type="button" class="linkbtn" data-spx="left right">Turn off ads</button><button type="button" class="spx" data-spx="${s}" title="Close ad" aria-label="Close ad"></button></div>` + (a ? `<a class="spbox" href="${esc(a.link)}" target="_blank" rel="sponsored noopener" title="${esc(a.name)} · ${esc(spotHost(a.link))}"><img src="${SPOT_API + a.id}" alt="${esc(a.name)}"></a><p><a href="#advertise">Advertise here</a></p>`
      : `<a class="spbox free" href="#advertise"><b>Your ad here</b><span>Show your guild, tool or channel to MapleStory Classic players</span><i>See how</i></a>`);
  }
}
setInterval(() => {
  if (document.hidden || window.__win || !SPOT_MQ.matches) return; spotLoad(); if (!SPOT.d) return;
  if (Date.now() - (SPOT.turned || 0) >= SPOT_TURN && !document.querySelector(".spot:is(:hover,:focus-within),.modal.open")){ SPOT.turned = Date.now(); SPOT.at.left++; SPOT.at.right++; }
  spotDraw();
}, 1000);
document.addEventListener("click", ev => { const b = ev.target.closest("[data-spx]"); if (!b) return; for (const s of b.dataset.spx.split(" ")) spotShut[s] = new Date().toDateString(); try { localStorage.setItem(SPOT_SHUT, JSON.stringify(spotShut)); } catch(e){} spotDraw(); });
SPOT_MQ.addEventListener("change", () => SPOT.d && spotDraw()); if (SPOT.d) spotDraw();

/* ---------- #advertise ---------- */
const ADV_DATE = t => new Date(t).toLocaleDateString("en-GB", {day:"numeric", month:"long", year:"numeric"});
const advState = a => a.state === "new" ? "Waiting for our answer" : a.state === "yes" ? "Approved. How to pay is in your inbox" : a.state === "no" ? "Not approved. The reason is in your inbox" : a.state === "on" && a.til > Date.now() ? `Online until ${ADV_DATE(a.til)}` : `Ended on ${ADV_DATE(a.til)}`;
function advPrice(){
  const p = SPOT.d && SPOT.d.price, el = $("advPrice"); if (!el || !p) return;
  el.innerHTML = Object.entries(p).map(([w, v]) => `<div><dt>${w} week${w > 1 ? "s" : ""}</dt><dd>$${v}</dd></div>`).join("");
  document.querySelectorAll("#advForm [name=weeks]").forEach(r => { r.nextElementSibling.textContent = `${r.value} week${r.value > 1 ? "s" : ""} · $${p[r.value]}`; });
}
function renderAdvertise(){
  const inn = !!(window.__dcIn && __dcIn()), box = $("advBody"); if (box.dataset.k !== String(inn)){ box.dataset.k = inn; SPOT.pic = null;
    box.innerHTML = `<section class="panel advcard"><h3>What you get</h3>
        <p>One of two spots beside the page, on every page of Damage Check. Up to 3 ads share a spot and take turns, ${SPOT_TURN / 1000} seconds each. Ads show on computers with a wide screen, not on phones. A visitor can close an ad for the rest of the day.</p>
        <dl><div id="advPrice"></div><div><div><dt>Your picture</dt><dd>160 × 600 pixels or bigger, PNG or JPG</dd></div><div><dt>Visitors</dt><dd>about 1,900 per 30 days</dd></div></div></dl></section>
      <section class="panel advcard"><h3>Ask for a spot</h3>
        <p>${inn ? "Send" : "Log in with Discord, then send"} your picture and link. We look at every ad first, and you only pay after a yes.</p>
        ${inn ? `<form id="advForm"><label>Name<input class="txt" name="name" maxlength="60" required placeholder="Your guild, tool or channel"></label><label>Link<input class="txt" name="link" type="url" maxlength="300" required pattern="https://.+" title="A link that starts with https://" placeholder="https://"></label>
          <fieldset><legend>How long</legend><label><input type="radio" name="weeks" value="1"><span>1 week</span></label><label><input type="radio" name="weeks" value="4" checked><span>4 weeks</span></label></fieldset>
          <label>Picture<input name="pic" type="file" accept="image/png,image/jpeg" required></label><div id="advPic" role="status"></div><button class="btn primary">Send request</button></form><div id="advMine"></div>` : `<button type="button" class="btn primary" data-dcgo="1">Log in with Discord</button>`}
        <p class="note">Questions? <button type="button" class="linkbtn" data-sfpop="sfContact">Contact us</button></p></section>`; }
  advPrice(); if (!SPOT.d || !SPOT.d.price){ SPOT.t = 0; spotLoad(); } if (inn) advMine();
}
async function advMine(){
  let r = {}; try { r = await __dcGet("/spotask"); } catch(e){} const el = $("advMine"); if (!r.ok || !el) return;
  el.innerHTML = r.ads.length ? `<h4>Your requests</h4><ul>${r.ads.map(a => `<li><b>${esc(a.name)}</b><span>${a.weeks} week${a.weeks > 1 ? "s" : ""}</span><span>${esc(advState(a))}</span></li>`).join("")}</ul>` : "";
}
/* the picture becomes 320 x 1200 here (twice the size it is shown at); another shape is cut to fit, and you see the result before sending */
async function advPic(f){
  const el = $("advPic"), no = t => { SPOT.pic = null; el.innerHTML = `<p class="advno">${t}</p>`; }; if (!f){ SPOT.pic = null; el.innerHTML = ""; return; }
  let im; try { im = await createImageBitmap(f); } catch(e){ return no("This file can't be read as a picture. Use a PNG or JPG."); }
  if (im.width < 160 || im.height < 600) return no(`This picture is ${im.width} × ${im.height} pixels. It has to be 160 × 600 or bigger.`);
  const c = document.createElement("canvas"), x = c.getContext("2d"), k = Math.max(320 / im.width, 1200 / im.height), w = im.width * k, h = im.height * k; c.width = 320; c.height = 1200; x.imageSmoothingQuality = "high";
  x.fillStyle = "#fff"; x.fillRect(0, 0, 320, 1200); x.drawImage(im, (320 - w) / 2, (1200 - h) / 2, w, h); SPOT.pic = c.toDataURL("image/jpeg", .88);
  el.innerHTML = `<img src="${SPOT.pic}" alt="Your ad"><p class="note">${w > 330 || h > 1240 ? "Your picture has another shape, so its edges are cut off. " : ""}This is how it will look.</p>`;
}
document.addEventListener("change", ev => { if (ev.target.matches("#advForm [name=pic]")) advPic(ev.target.files[0]); });
document.addEventListener("submit", async ev => {
  const f = ev.target; if (f.id !== "advForm") return; ev.preventDefault(); if (!SPOT.pic) return toast("Pick a picture of 160 × 600 pixels or bigger first."); const b = f.querySelector(".btn.primary"), v = n => f.elements[n].value.trim(); b.disabled = true;
  let r = {}; try { r = await __dcPost("/spotask", {name:v("name"), link:v("link"), weeks:+v("weeks"), pic:SPOT.pic}); } catch(e){} b.disabled = false;
  if (!r.ok) return toast(r.error === "too many" ? "You already have 3 open requests. Wait for our answer first." : r.error === "not logged in" ? "Log in with Discord first." : r.error === "bad link" ? "Use a link that starts with https://" : "Not sent. Try again in a moment.");
  waNote({kind:"contact", type:"idea", note:`Ad request: ${v("name")} · ${v("weeks")} week(s) · ${v("link")}`, discord:typeof dbgUser === "function" ? dbgUser() : undefined});
  f.reset(); SPOT.pic = null; $("advPic").innerHTML = ""; toast("✓ Request sent. The answer comes in your inbox, behind your Discord picture."); advMine();
});
