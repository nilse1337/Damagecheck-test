/* ================= AT A GLANCE: YOUR GUILD (86Hub, then ClassicRank) =================
   Four tiles and the shield next to your character, for the character that is on the page now (Niels, 25 Dec: another character can be in another guild).
   First our own Worker (POST /guild {v: 2, world, name} in auth/worker.js, which holds the 86Hub key), with your Discord login:
   {st: "login" = not logged in | "link" = this Discord account is in no guild on 86Hub | "none" = it is, but this character isn't | "ok",
    guild: null | {id, name, world, url, mark, master, n: members, me: the character, rank: its in-game rank, joined, left: this month (null = not shared),
      lv: level you need, desc, news: the last line of the guild history, paid: true | false | "exempt" | "off" = no monthly fee or not your character
      | null = 86Hub doesn't say, fee: mesos a month, reset: day the next fee period starts (both only with a monthly fee), mem: [[name, level, job, rank]]},
    mark = the emblem: [frame, its colour, symbol, its colour] in Classic World's numbers (none = null),
    guilds: names of all guilds your Discord account is in (for the Cherry blossom border),
    open: [{id, name, url, mark, n, lv: level you need, jobs: classes it takes (none = all), desc}] = guilds of your world that take members}.
   No guild there: ClassicRank through our Worker too (GET /char; its guild field needs the key), which gives cr: {name, mark} | null = no guild | undefined = no answer. Both asked once an hour per character */
const GUILD = {k:null, t:0, d:null, st:"idle", mine:[]}, guildKey = () => crKey() && crKey() + (window.__dcIn && __dcIn() ? "+" : ""), HUB_GUILDS = "https://86hub.app/#/guilds";
async function guildCR(k, cls){
  const now = Date.now(); let K = {}; try { K = JSON.parse(localStorage.getItem("dc_crguild_v1") || "{}") || {}; } catch(e){}
  if (K[k] && now - K[k].t < 36e5) return K[k].g;
  const [w, n] = k.split("/"); let g;
  try {
    const r = await fetch(`${CR_HIST.replace("/levels", "/char")}?world=${w}&name=${encodeURIComponent(n)}`); if (!r.ok) return;
    const d = (await r.json()).char, f = d && String(d.family || "").toLowerCase(), x = d && d.guild;
    // another class: the name was misread and this is someone else
    g = !x || !x.name || ["warrior", "magician", "bowman", "thief"].includes(f) && cls !== "beginner" && f !== cls ? null : x;
  } catch(e){ return; }
  K[k] = {t:now, g}; try { localStorage.setItem("dc_crguild_v1", JSON.stringify(Object.fromEntries(Object.entries(K).filter(([, v]) => now - v.t < 36e5)))); } catch(e){}
  return g;
}
async function guildLoad(){
  if (!window.__dcPost) return;   // auth.js isn't there yet
  const k = guildKey(); if (GUILD.k === k && Date.now() - GUILD.t < 36e5) return;
  Object.assign(GUILD, {k, t:Date.now(), d:null, st:k ? "loading" : "none"}); if (!k) return;
  const ck = crKey(), [world, name] = ck.split("/"), cls = S.char.cls;
  let d = null; try { d = await __dcPost("/guild", {v:2, world, name}); } catch(e){}
  if (!d || !d.ok) d = {st:"fail", guild:null, open:[]}; else GUILD.mine = d.guilds || [];
  if (GUILD.k === k && !d.guild) d.cr = await guildCR(ck, cls);
  if (GUILD.k !== k) return; GUILD.d = d; GUILD.st = "ok"; guildHead(); renderSoon();
}
document.addEventListener("click", ev => { if (ev.target.closest("[data-guildagain]")){ GUILD.k = null; try { localStorage.removeItem("dc_crguild_v1"); } catch(e){} renderAll(); } });
/* where you stand: your place by level (the same level = the same place), the average, and the members closest to your level */
function guildRank(mem, name, lv){
  const me = name.toLowerCase(), R = mem.filter(m => m[0].toLowerCase() !== me), L = R.filter(m => m[1] > 0);
  return {place:L.filter(m => m[1] > lv).length + 1, avg:Math.round((L.reduce((a, m) => a + m[1], 0) + lv) / (L.length + 1)), job:Object.entries(L.reduce((a, m) => (a[m[2]] = (a[m[2]] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1])[0], near:L.sort((a, b) => Math.abs(a[1] - lv) - Math.abs(b[1] - lv) || b[1] - a[1]).slice(0, 5)};
}
/* you between the others: your place in your own job, how many share your rank, and the first one above you */
function guildMe(mem, name, lv){
  const me = mem.find(m => m[0].toLowerCase() === name.toLowerCase()) || [], R = mem.filter(m => m !== me), J = R.filter(m => m[2] === me[2]);
  return {job:me[2], jobN:J.length + 1, jobPlace:J.filter(m => m[1] > lv).length + 1, sameRank:R.filter(m => m[3] === me[3]).length, up:R.filter(m => m[1] > lv).sort((a, b) => a[1] - b[1])[0]};
}
const GUILD_CLS = {warrior:"Swordsman", magician:"Magician", bowman:"Archer", thief:"Rogue", beginner:"Beginner"};   // 86Hub's names
const guildOpen = (L, lv, cls) => L.filter(g => !(g.lv > lv) && (!(g.jobs || []).length || g.jobs.includes(GUILD_CLS[cls]))).sort((a, b) => (b.lv || 0) - (a.lv || 0) || b.n - a.n).slice(0, 8);
const GUILD_LBL = {guild:["🛡️", "#2f7fd6", "Your guild"], gme:["🎖️", "#7a4fc4", "You in your guild"], mates:["🤝", "#0f9f8f", "Guild mates near you"], gjoin:["🚩", "#c2571a", "Guilds you can join"], rivals:["⚔️", "#b3363f", "Rival guilds"]};
/* the emblem: a symbol on a frame, cut from 86Hub's two sheets of Classic World emblems (17 px a picture, a column per colour), so it looks as on 86Hub, and the colour
   of the shield behind it (Niels, 24 Dec: a colour of the emblem itself). The most present real colour wins; an emblem without one gives its most used grey.
   Until the sheets are in, or without them: GUILD_TINT */
const GUILD_TINT = [159, 176, 200], GART = {};
function guildTint(px){
  const N = {}, H = {}; let best = null, grey = null;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200){ const k = [px[i], px[i + 1], px[i + 2]].join(); N[k] = (N[k] || 0) + 1; }
  const L = Object.entries(N).map(([k, n]) => { const c = k.split(",").map(Number), hi = Math.max(...c), d = hi - Math.min(...c), [r, g, b] = c;
    return {c, n, hi, d, w:n * d * hi, h:d && Math.round((hi === r ? (g - b) / d + 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) % 6}; });
  L.filter(x => x.d > 60).forEach(x => { const o = H[x.h] = H[x.h] || {w:0, top:x}; o.w += x.w; if (x.w > o.top.w) o.top = x; if (!best || o.w > best.w) best = o; });
  L.forEach(x => { if (!grey || (x.hi > 60 ? x.n : 0) > (grey.hi > 60 ? grey.n : 0)) grey = x; });
  const c = best ? best.top.c : grey ? grey.c : GUILD_TINT, up = Math.max(0, 110 - Math.max(...c)); return Math.min(...c) > 225 ? [235, 235, 235] : c.map(v => v + up);   // never too dark or too white to see the folds
}
const guildSheet = n => GART[n] = GART[n] || new Promise(ok => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `https://86hub.app/emblems/${n}.png`; });
function guildArt(x){
  const M = (x.mark || []).map(Number), k = M.join(); if (GART[k]) return GART[k];
  const a = {L:[], tint:GUILD_TINT}; if (M.length !== 4 || !M.every(v => v > 0)) return a; GART[k] = a;
  const row = [[2000, 21], [3000, 7], [4000, 22], [5000, 36], [9000, 27]]; let y = 0, at = -1; for (const [from, n] of row){ if (M[2] >= from && M[2] < from + n) at = y + M[2] - from; y += n; }
  if (at >= 0 && M[2] !== 9022) a.L.push(["symbols", (M[3] - 1) * 17, at * 17]); if (M[0] >= 1000 && M[0] < 1030) a.L.push(["frames", (M[1] - 1) * 17, (M[0] - 1000) * 17]);   // 9022 and 1030 = none
  a.ok = Promise.all(a.L.map(([n]) => guildSheet(n))).then(I => {
    if (!I.some(Boolean)) a.L = []; else try {
      const g = Object.assign(document.createElement("canvas"), {width:17, height:17}).getContext("2d");
      for (let n = I.length; n--;) if (I[n]) g.drawImage(I[n], a.L[n][1], a.L[n][2], 17, 17, 0, 0, 17, 17);
      a.tint = guildTint(g.getImageData(0, 0, 17, 17).data); } catch (e) {}
    guildHead(); renderSoon(); });
  return a;
}
const guildPic = x => { const a = guildArt(x); return a.L.length ? `<span class="gemb" style="background-image:${a.L.map(([n]) => `url(https://86hub.app/emblems/${n}.png)`).join()};background-position:${a.L.map(([, x, y]) => `-${x}px -${y}px`).join()}"></span>` : ""; };   // symbol on top of the frame
/* the shield's edge: its nicks come from the colour, so every colour has its own damage and a guild always the same (Niels, 24 Dec) */
function guildRim(c){
  let z = c[0] << 16 | c[1] << 8 | c[2]; const rnd = (a, b) => { z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return a + (b - a) * ((t ^ t >>> 14) >>> 0) / 4294967296; }, f = (...p) => "L" + p.map(v => v.toFixed(1)).join(" ");
  const side = (x, d, Y) => Y.map(y => { const k = rnd(1.4, 2.8); return f(x, y - d * rnd(1, 2.6)) + f(x + d * k, y) + f(x, y + d * rnd(1, 2.6)); }).join("");
  const tail = (x0, y0, x1, y1) => { const t = rnd(.3, .7), n = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / n, uy = (y1 - y0) / n, w = rnd(1.2, 2.6), k = rnd(1.8, 3.2), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t; return f(x - ux * w, y - uy * w) + f(x + uy * k, y - ux * k) + f(x + ux * w, y + uy * w); };
  const hi = rnd(17, 29), lo = rnd(34, 46), swap = rnd(0, 1) < .5, more = rnd(0, 1) < .5, end = rnd(0, 3);   // one nick on each side at its own height, sometimes a third, and one or two at the point
  const l = swap ? [lo] : [hi], r = swap ? [hi] : [lo]; if (more) swap ? l.unshift(hi > 23 ? hi - 8 : hi + 7) : r.push(hi > 23 ? hi - 8 : hi + 7);
  return `M.4-2${side(.4, 1, l)}L.4 49.500C.4 64 10.400 75 26 81.500${end < 2 ? tail(26, 81.5, 41, 88) : ""}L41 88${end > 1 ? tail(41, 88, 57, 80.5) : ""}L57 80.500C73 73 81.600 62 81.600 50${side(81.6, -1, r)}V-2`;
}
/* the shield: [height in %, how light, how solid]; it fades out towards the top, glows low on the rim and is deeper of colour in the dark parts */
function guildShield(c){
  const hi = Math.max(...c), mix = k => c.map(v => Math.round(k > 1 ? v + (255 - v) * (k - 1) : hi * k * (v / hi) ** (2.6 - 1.6 * k))), id = {r:[[2, .68, 0], [25, .68, .55], [49, .68, 1], [60, .83, 1], [72, 1, 1], [85, .81, 1], [93, .7, 1]], b:[[2, .57, 0], [13, .57, .37], [25, .57, .68], [38, .57, .88], [49, .57, 1], [71, .65, 1], [91, .42, 1]], o:[[6, 1.5, 0], [38, 1.5, .4], [60, 1.5, .6], [87, 1.6, 1]], l:[[16, 1.6, 0], [41, 1.6, .35], [54, 1.6, .9], [65, 1.6, 0]]};
  const rim = guildRim(c), inn = "M6-2v52c.5 12 11 20 22 25.500l13 6 13-6c12-5.500 22-14.500 22-26.500V-2z";
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 82 89'><defs>${Object.entries(id).map(([i, S]) => `<linearGradient id='${i}' gradientUnits='userSpaceOnUse' x1='0' x2='0' y1='-1' y2='88'>${S.map(([y, k, o]) => `<stop offset='${y}%' stop-color='rgb(${mix(k)})' stop-opacity='${o}'/>`).join("")}</linearGradient>`).join("")}</defs><path fill='url(#r)' fill-rule='evenodd' d='${rim}z${inn}'/><path fill='none' stroke='url(#o)' stroke-width='.8' d='${rim}'/><path fill='url(#b)' d='${inn}'/><path fill='url(#l)' d='M5.500 0h1v56h-1zM75.500 0h1v56h-1z'/></svg>`).replace(/'/g, "%27")}")`;
}
/* frames with a background of their own; the others are see-through for a quarter or more, and get white at 50% behind them instead of dark grey, never past the edge of the emblem (Niels, 25 Dec) */
const GUILD_FULL = [1000, 1003, 1010, 1011, 1014, 1016, 1019, 1020, 1021, 1022, 1024, 1025, 1026, 1027, 1028];
const guildBan = g => `<span class="gban${GUILD_FULL.includes(+(g.mark || [])[0]) ? "" : " gopen"}" style='background-image:${guildShield(guildArt(g).tint)}'><i>${guildPic(g) || "🛡️"}</i></span>`;   // hangs from the top edge (Niels, 23 Dec)
const guildPaid = g => g.paid === true ? `<i class="up">✓ Paid</i>` : g.paid === "exempt" ? "Exempt" : g.paid === false ? "Not yet" : `<a class="gctl" href="https://86hub.app/" target="_blank" rel="noopener">Check on 86Hub</a>`;
/* no guild: only the outline of the shield, like an empty medal place, with a plus (Niels, 25 Dec) */
const guildNone = plus => `<svg class="gban gnone" viewBox="0 0 82 89" aria-hidden="true"><path d="M1.500 0v50C1.500 63.500 11 74 26.500 80.500L41 87l14.500-6.500C71 74 80.500 63.500 80.500 50V0"/><path d="M24 13.500h34l5.500 5.500v33L58 57.500H24L18.500 52V19z"/>${plus ? `<path class="gnp" d="M41 27.500v16M33 35.500h16"/>` : ""}</svg>`;
/* the same guild left of the character. No guild found: the way to the guilds on 86Hub. Nothing at all without a character, or when a source didn't answer */
function guildHead(){
  const box = $("cbGuild"); if (!box) return; guildLoad();
  const d = GUILD.k && GUILD.k === guildKey() ? GUILD.d : null, g = d && (d.guild || d.cr), sure = d && d.st !== "fail" && d.cr === null;
  const h = GUILD.st === "loading" ? `${guildNone()}<div class="cgn"><span>Looking for your guild…</span></div>`
    : g ? `${guildBan(g)}<div class="cgn"><b>${esc(g.name)}</b>${g.rank ? `<span><b class="cgr">${esc(g.rank)}</b> ${fmt(g.n)}&nbsp;members</span>` : ""}${g.desc ? `<p class="cgm" title="Guild message: ${esc(g.desc)}">${esc(g.desc)}</p>` : ""}</div>`
    : sure ? `<a class="cgfind" href="${HUB_GUILDS}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">${guildNone(1)}</a><div class="cgn"><b>No guild yet</b><span class="cgt">Find or register your guild at <a href="${HUB_GUILDS}" target="_blank" rel="noopener">86Hub</a>.</span><button type="button" class="btn small" data-guildprev>Preview</button></div>` : "";
  box.hidden = !h; if (box.dataset.v !== h){ box.dataset.v = h; box.innerHTML = h; }
}
/* Preview (Niels, 25 Dec): a made-up emblem on the shield for 15 seconds. Shield, emblem and the red letters are one picture, so the letters can't be taken off on their own,
   and any change to this part of the page from outside takes the whole picture away. Every click gives another symbol and starts the 15 seconds again */
const GPREV = {n:0, sym:0, off:null};
async function guildPreview(){
  const box = $("cbGuild"), my = ++GPREV.n, rnd = (a, n) => a + Math.floor(Math.random() * n); let sym; do { const [from, n] = [[2000, 21], [3000, 7], [4000, 22], [5000, 36]][rnd(0, 4)]; sym = rnd(from, n); } while (sym === GPREV.sym);
  GPREV.sym = sym; const mark = [rnd(1000, 30), rnd(1, 16), sym, rnd(1, 16)], a = guildArt({mark});
  const sh = new Image(), [F, Y] = await Promise.all([guildSheet("frames"), guildSheet("symbols"), a.ok]); sh.src = guildShield(a.tint).slice(5, -2); try { await sh.decode(); await document.fonts.load("900 60px Nunito"); } catch(e){}
  const at = box.querySelector("canvas,.gnone"); if (!F || !Y || !at || my !== GPREV.n) return;   // a newer click goes first
  const c = Object.assign(document.createElement("canvas"), {width:304, height:328, className:"gban"}), g = c.getContext("2d"); c.setAttribute("role", "img"); c.setAttribute("aria-label", "Preview of a guild emblem");
  g.drawImage(sh, 0, 0, 304, 328); g.imageSmoothingEnabled = false; g.fillStyle = GUILD_FULL.includes(mark[0]) ? "#191919" : "rgba(255,255,255,.5)"; g.fillRect(84, 63, 136, 136);
  a.L.slice().reverse().forEach(([n, x, y]) => g.drawImage(n === "frames" ? F : Y, x, y, 17, 17, 84, 63, 136, 136));
  g.translate(152, 135); g.rotate(-.5); Object.assign(g, {font:"900 58px Nunito, sans-serif", textAlign:"center", textBaseline:"middle", lineJoin:"round", lineWidth:9, strokeStyle:"#fff", fillStyle:"#e01020"}); g.strokeText("PREVIEW", 0, 0); g.fillText("PREVIEW", 0, 0);
  if (GPREV.off) GPREV.off(); at.replaceWith(c);
  const o = new MutationObserver(() => end()), t = setTimeout(() => end(), 15e3), end = () => { GPREV.off(); GPREV.off = null; box.dataset.v = ""; guildHead(); };
  GPREV.off = () => { o.disconnect(); clearTimeout(t); };
  o.observe(box, {childList:true, subtree:true, attributes:true, characterData:true});
}
document.addEventListener("click", ev => { if (ev.target.closest("[data-guildprev]")) guildPreview(); });
setTimeout(guildHead);   // auth.js, which knows if you are logged in, starts after the first render
/* Rival guilds: the top 5 guilds of your world and your own, by the average gear score of the members scanned here (POST /rivals {world}, format in auth/worker.js). Asked once an hour per world */
const RIVALS = {w:null, t:0, d:null};
async function rivalsLoad(){
  const w = cozyWorld(); if (!window.__dcPost || RIVALS.w === w && Date.now() - RIVALS.t < 36e5) return;
  Object.assign(RIVALS, {w, t:Date.now(), d:null}); let d = null; try { d = await __dcPost("/rivals", {world:w}); } catch(e){}
  if (RIVALS.w === w){ RIVALS.d = d && d.ok ? d : {fail:1}; renderSoon(); }
}
function rivalRows(L, more, name){   // the top 5, filled up with guilds without a score, plus your own guild when it isn't among them; own = your guild if it has a place
  const R = [...L.map((g, i) => ({...g, place:i + 1})), ...more].map(g => ({...g, you:!!name && g.name.toLowerCase() === name.toLowerCase()})), i = R.findIndex(g => g.you);
  return {own:i >= 0 && i < L.length ? R[i] : null, rows:R.filter((g, k) => k < 5 || k === i)};
}
function rivalTile(out){
  rivalsLoad(); const d = RIVALS.d, D = GUILD.d, my = D && (D.guild || D.cr); if (!d) return out("—", "Comparing the guilds…");
  if (d.fail) return out("—", "The guild scores didn't load. Try again later.");
  const {own, rows} = rivalRows(d.guilds, d.more || [], my && my.name), all = d.guilds.length, s = all === 1 ? "" : "s";
  return out(own ? `#${own.place} <span class="vunit">of ${all} guild${s}</span>` : all ? `${all} <span class="vunit">guild${s} with a score</span>` : "No scores yet",
    own ? `Average gear score · ${own.n} of ${fmt(own.of)} members scanned` : !my ? "The guilds on 86Hub by average gear score." : D.guild ? `Nobody in ${esc(my.name)} has a gear score here yet.` : `${esc(my.name)} isn't on 86Hub, so it has no place here.`,
    rows.length ? `<div class="xrows">${rows.map(g => `<div${g.you ? ' class="gyou"' : ""}><span class="gl">${g.place ? g.place + "." : "–"} ${guildPic(g)} <a href="${esc(g.url)}" target="_blank" rel="noopener">${esc(g.name)}</a> <small>${g.n ? `${g.n} scanned` : ""}</small></span>${g.place ? `<b title="Average gear score">${fmt(g.avg)}</b>` : "<small>No score yet</small>"}</div>`).join("")}</div>` : "");
}
function guildTile(t, at, plain){
  guildLoad(); const [ico, col, lbl] = GUILD_LBL[t.k], out = (v, s, x) => plain(t, at, ico, col, lbl, v, s, x), d = GUILD.d, g = d && d.guild, hub = `<a class="gctl" href="https://86hub.app/" target="_blank" rel="noopener">86Hub</a>`;
  if (t.k === "rivals") return rivalTile(out);
  if (!d) return out("—", {none:"Scan your character first: this needs your name.", loading:"Looking you up on 86Hub…"}[GUILD.st] || "");
  if (d.st === "fail") return out("—", "86Hub didn't answer. Try again later.");
  const row = (l, v) => `<div><span class="gl">${l}</span><b>${v}</b></div>`;
  if (t.k === "gjoin"){
    const L = guildOpen(d.open || [], S.level, jobOf().cls), n = L.length, i = (GTIP[t.id] || 0) % (n || 1); if (!n) return out("—", `No guild on ${hub} takes your level and job now.`);
    return out(`${n} <span class="vunit">guild${n === 1 ? "" : "s"} for level ${S.level}</span>`, `Guild <span class="gtn">${i + 1}</span> of ${n} · Source: ${hub}`, `<div class="gtips">${L.map((x, k) => `<div class="gtip${k === i ? " on" : ""}" aria-hidden="${k !== i}"><div class="ghubrow">${guildPic(x)}<span><b><a class="gctl" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a></b><small>${fmt(x.n)} members · ${x.lv > 1 ? `Level ${x.lv}+` : "Any level"}</small></span></div><p class="gdesc">${esc(x.desc || "")}</p></div>`).join("")}</div>` + gtipNav(t.id, L, i, "guild"));
  }
  if (d.st === "none" && d.cr === undefined) return out("—", "We couldn't look up the guild now. Try again later.");
  // not logged in, but ClassicRank knows the guild: only the login is missing (Niels, 25 Dec: a player who was on 86Hub thought he still had to register)
  const dcIn = `<button type="button" class="btn primary small" data-dcgo>Log in with Discord</button>`;
  if (d.st === "login" && d.cr) return plain(t, at, guildBan(d.cr), col, lbl, `<span class="gname">${esc(d.cr.name)}</span>`, `Log in here with Discord to see your rank, the members and more from ${hub}.`, `<div class="gopts dctl gctl">${dcIn}</div>`);
  if (d.st === "none" || d.st === "link" && d.cr) return plain(t, at, d.cr ? guildBan(d.cr) : ico, col, lbl, d.cr ? `<span class="gname">${esc(d.cr.name)}</span>` : "No guild yet", d.cr ? `${hub} doesn't list ${esc(S.charName)} as a member, so there is no more to show.` : `We can't find ${esc(S.charName)} in a guild.`,
    `<div class="gopts dctl gctl"><a class="btn primary small" href="${HUB_GUILDS}" target="_blank" rel="noopener">${d.cr ? "Guilds on 86Hub" : "Find a guild on 86Hub"}</a><button type="button" class="btn small" data-guildagain>Check again</button></div>`);
  if (d.st !== "ok"){ const inn = d.st === "link";   // what is left to do before this tile works
    return out(inn ? "Set up this tile" : "Log in to see your guild", inn ? "We can't find your Discord account in a guild on 86Hub. New there? It can take 20 minutes." : "Already on 86Hub? Then logging in here is all you need to do.", `<ol class="gsteps"><li class="${inn ? "done" : ""}">Log in here with Discord</li><li>Register on ${hub} with the same Discord account</li><li>Add your character there and join your guild; keep your name visible on their leaderboards</li></ol>
      <div class="gopts dctl gctl">${inn ? `<a class="btn primary small" href="https://86hub.app/" target="_blank" rel="noopener">Open 86Hub</a><button type="button" class="btn small" data-guildagain>Check again</button>` : dcIn}</div>`); }
  const myLv = scanLv();
  const R = guildRank(g.mem, g.me, myLv);
  if (t.k === "mates") return out(esc(g.name), `Closest to your level ${myLv} · Source: ${hub}`, R.near.length ? `<div class="xrows">${R.near.map(m => row(`${esc(m[0])} <small>${esc(m[2])}</small>`, `Lv ${m[1]}`)).join("")}</div>` : "");
  const cell = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
  if (t.k === "gme"){
    const Y = guildMe(g.mem, g.me, myLv), dif = myLv - R.avg, up = Y.up;
    return plain(t, at, guildBan(g), col, lbl, `<span class="gname">${esc(g.rank)}</span>`, `<b class="grank">${esc(g.me)}</b> · Lv ${myLv} · ${esc(g.name)}`,
      `<div class="gcells">${cell("Your place by level", `${R.place} <small>of ${fmt(g.n)}</small>`)}${cell("Versus average", dif ? `${Math.abs(dif)} level${Math.abs(dif) === 1 ? "" : "s"} ${dif > 0 ? "above" : "below"}` : "The same level")}${cell(`As ${esc(Y.job)}`, Y.jobN > 1 ? `${Y.jobPlace} <small>of ${Y.jobN} by level</small>` : "Only you")}${cell("Also your rank", Y.sameRank || "Nobody")}</div>
      <div class="xrows">${up ? row(`Next to pass: ${esc(up[0])}`, `Lv ${up[1]}`) : row("Highest level in the guild", "You")}${g.paid === "off" ? "" : row(`Paid<span class="gtm"> this month</span> <small>${[g.fee && g.paid !== "exempt" ? fmtMz(g.fee) : "", g.reset ? `next ${new Date(g.reset + "T12:00").toLocaleDateString("en-GB", {day:"numeric", month:"short"})}` : ""].filter(Boolean).join(" · ")}</small>`, guildPaid(g))}</div>`);
  }
  return plain(t, at, guildBan(g), col, lbl, `<span class="gname">${esc(g.name)}</span>`, `<b class="grank">${esc(g.rank)}</b> · ${esc(g.world)}`,
    `<div class="gcells g3">${cell("Master", esc(g.master))}${cell("Members", `${fmt(g.n)}${g.joined == null ? "" : ` <i class="up">+${fmt(g.joined)}</i> <i class="down">−${fmt(g.left)}</i>`}`)}${cell("Avg. level", R.avg)}${cell("Your place", `${R.place} <small>of ${fmt(g.n)}</small>`)}${cell("Most played", R.job ? `${esc(R.job[0].replace("Ice/Lightning", "I/L").replace("Fire/Poison", "F/P"))} <small>${R.job[1]}×</small>` : "—")}${cell("Takes from", g.lv > 1 ? `Lv ${g.lv}` : "Any level")}</div>
    ${g.desc ? `<p class="gdesc">${esc(g.desc)}</p>` : ""}<div class="xrows">${g.news ? `<div><span class="gl" title="${esc(g.news)}">📜 ${esc(g.news)}</span>${g.paid === "off" ? "" : `<b><small>Paid<span class="gtm"> this month</span></small> ${guildPaid(g)}</b>`}</div>` : g.paid === "off" ? "" : row("Paid this month", guildPaid(g))}</div>`);
}
const guildNow = t => { if (t.k === "rivals") return ""; const d = GUILD.d, g = d && d.guild; if (GUILD.k !== guildKey() || !d) return ""; return t.k === "gjoin" ? `${guildOpen(d.open || [], S.level, jobOf().cls).length || ""}` : g ? t.k === "gme" ? g.rank : g.name : ""; };
