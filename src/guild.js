/* ================= AT A GLANCE: YOUR GUILD (86Hub) =================
   Four tiles from one answer of our own Worker (POST /guild {world, name} in auth/worker.js, which holds the 86Hub key). Your guild is found with the
   Discord account of your login here, never with a name or id from the page: only you see what isn't public (paid).
   {st: "login" = not logged in | "link" = this Discord account is in no guild on 86Hub | "ok",
    guild: null | {id, name, world, url, emblem, master, n: members, me: your character there, lv0: its level there, rank: its in-game rank, joined, left: this
      month (null = not shared), lv: level you need, desc, news: the last line of the guild history, paid: true | false | "exempt" | "off" = no monthly fee
      | null = 86Hub doesn't say, fee: mesos a month, reset: day the next fee period starts (both only with a monthly fee), mem: [[name, level, job, rank]]},
    emblem = [picture of the sign, picture behind it] (none = [])
    open: [{id, name, url, emblem, n, lv: level you need, jobs: classes it takes (none = all), desc}] = guilds of your world that take members}.
   Asked once an hour per character */
const GUILD = {k:null, t:0, d:null, st:"idle"}, guildKey = () => crKey() && crKey() + (window.__dcIn && __dcIn() ? "+" : "");
function guildLoad(){
  const k = guildKey(); if (GUILD.k === k && Date.now() - GUILD.t < 36e5) return;
  Object.assign(GUILD, {k, t:Date.now(), d:null, st:k ? "loading" : "none"}); if (!k) return;
  const [world, name] = crKey().split("/"), done = d => { if (GUILD.k !== k) return; GUILD.d = d; GUILD.st = d ? "ok" : "fail"; renderSoon(); };
  (window.__dcPost ? __dcPost("/guild", {world, name}) : Promise.reject()).then(d => done(d && d.ok ? d : null)).catch(() => done(null));
}
document.addEventListener("click", ev => { if (ev.target.closest("[data-guildagain]")){ GUILD.k = null; renderAll(); } });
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
const GUILD_LBL = {guild:["🛡️", "#2f7fd6", "Your guild"], gme:["🎖️", "#7a4fc4", "You in your guild"], mates:["🤝", "#0f9f8f", "Guild mates near you"], gjoin:["🚩", "#c2571a", "Guilds you can join"]};
/* the emblem: its two pictures on each other, on whole pixels like 86Hub does, and the colour of the shield behind it (Niels, 24 Dec: a colour of the emblem itself).
   The most present real colour wins; an emblem without one gives its most used grey. Until the pictures are in, or without them: GUILD_TINT.
   ?c: reading pixels needs an answer of its own, the browser may keep one for the page's background-image that can't be read */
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
function guildArt(x){
  const L = (x.emblem || []).filter(u => /^https:\/\/maplestory\.io\/[\w./]+$/.test(u)), k = L.join(); if (GART[k]) return GART[k];
  const a = GART[k] = {L, at:L.map(() => "center"), tint:GUILD_TINT}; if (!k) return a;
  Promise.all(L.map(u => new Promise(ok => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u + "?c"; }))).then(I => {
    const g = Object.assign(document.createElement("canvas"), {width:17, height:17}).getContext("2d");
    I.map((i, n) => [i, n]).reverse().forEach(([i, n]) => { if (!i) return; const p = [Math.floor((17 - i.width) / 2), Math.floor((17 - i.height) / 2)]; a.at[n] = p.map(v => v + "px").join(" "); g.drawImage(i, ...p); });
    if (I.some(Boolean)) try { a.tint = guildTint(g.getImageData(0, 0, 17, 17).data); } catch (e) {}
    guildHead(); renderSoon(); });
  return a;
}
const guildPic = x => { const a = guildArt(x); return a.L.length ? `<span class="gemb" style="background-image:${a.L.map(u => `url(${u})`).join()};background-position:${a.at.join()}"></span>` : ""; };   // sign on top of the background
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
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 82 89'><defs>${Object.entries(id).map(([i, S]) => `<linearGradient id='${i}' gradientUnits='userSpaceOnUse' x1='0' x2='0' y1='-1' y2='88'>${S.map(([y, k, o]) => `<stop offset='${y}%' stop-color='rgb(${mix(k)})' stop-opacity='${o}'/>`).join("")}</linearGradient>`).join("")}</defs><path fill='url(#r)' fill-rule='evenodd' d='${rim}z${inn}'/><path fill='none' stroke='url(#o)' stroke-width='.8' d='${rim}'/><path fill='url(#b)' d='${inn}'/><path fill='url(#l)' d='M5.500 0h1v56h-1zM75.500 0h1v56h-1z'/><path fill='#191919' stroke='#b4b7bd' stroke-width='2.200' d='M24 13.500h34l5.500 5.500v33L58 57.500H24L18.500 52V19z'/></svg>`).replace(/'/g, "%27")}")`;
}
const guildBan = g => `<span class="gban" style='background-image:${guildShield(guildArt(g).tint)}'><i>${guildPic(g) || "🛡️"}</i></span>`;   // hangs from the top edge (Niels, 23 Dec)
const guildPaid = g => g.paid === true ? `<i class="up">✓ Paid</i>` : g.paid === "exempt" ? "Exempt" : g.paid === false ? "Not yet" : `<a class="gctl" href="https://86hub.app/" target="_blank" rel="noopener">Check on 86Hub</a>`;
/* the same guild left of the character; nothing at all without a login or a guild */
function guildHead(){
  const box = $("cbGuild"); if (!box) return; const inn = window.__dcIn && __dcIn(); if (inn) guildLoad();
  const g = inn && GUILD.k === guildKey() && GUILD.d && GUILD.d.guild;
  const h = !g ? "" : `${guildBan(g)}<div class="cgn"><b>${esc(g.name)}</b><span><b class="cgr">${esc(g.rank)}</b> ${fmt(g.n)}&nbsp;members</span>${g.desc ? `<p class="cgm" title="Guild message: ${esc(g.desc)}">${esc(g.desc)}</p>` : ""}</div>`;
  box.hidden = !h; if (box.dataset.v !== h){ box.dataset.v = h; box.innerHTML = h; }
}
setTimeout(guildHead);   // auth.js, which knows if you are logged in, starts after the first render
function guildTile(t, at, plain){
  guildLoad(); const [ico, col, lbl] = GUILD_LBL[t.k], out = (v, s, x) => plain(t, at, ico, col, lbl, v, s, x), d = GUILD.d, g = d && d.guild, hub = `<a class="gctl" href="https://86hub.app/" target="_blank" rel="noopener">86Hub</a>`;
  if (!d) return out("—", {none:"Scan your character first: this needs your name.", loading:"Looking you up on 86Hub…"}[GUILD.st] || "86Hub didn't answer. Try again later.");
  const row = (l, v) => `<div><span class="gl">${l}</span><b>${v}</b></div>`;
  if (t.k === "gjoin"){
    const L = guildOpen(d.open || [], S.level, jobOf().cls), n = L.length, i = (GTIP[t.id] || 0) % (n || 1); if (!n) return out("—", `No guild on ${hub} takes your level and job now.`);
    return out(`${n} <span class="vunit">guild${n === 1 ? "" : "s"} for level ${S.level}</span>`, `Guild <span class="gtn">${i + 1}</span> of ${n} · Source: ${hub}`, `<div class="gtips">${L.map((x, k) => `<div class="gtip${k === i ? " on" : ""}" aria-hidden="${k !== i}"><div class="ghubrow">${guildPic(x)}<span><b><a class="gctl" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a></b><small>${fmt(x.n)} members · ${x.lv > 1 ? `Level ${x.lv}+` : "Any level"}</small></span></div><p class="gdesc">${esc(x.desc || "")}</p></div>`).join("")}</div>` + gtipNav(t.id, L, i, "guild"));
  }
  if (d.st !== "ok"){ const inn = d.st === "link";   // what is left to do before this tile works
    return out("Set up this tile", inn ? "We can't find your Discord account in a guild on 86Hub. New there? It can take 20 minutes." : "Log in to see your own guild here.", `<ol class="gsteps"><li class="${inn ? "done" : ""}">Log in here with Discord</li><li>Register on ${hub} with the same Discord account</li><li>Add your character there and join your guild; keep your name visible on their leaderboards</li></ol>
      <div class="gopts dctl gctl">${inn ? `<a class="btn primary small" href="https://86hub.app/" target="_blank" rel="noopener">Open 86Hub</a><button type="button" class="btn small" data-guildagain>Check again</button>` : `<button type="button" class="btn primary small" data-dcgo>Log in with Discord</button>`}</div>`); }
  const mine = g.me.toLowerCase() === (S.charName || "").toLowerCase(), myLv = mine ? S.level : g.lv0;   // your guild can be the one of another character of yours
  const R = guildRank(g.mem, g.me, myLv);
  if (t.k === "mates") return out(esc(g.name), `Closest to ${mine ? "your" : `${esc(g.me)}'s`} level ${myLv} · Source: ${hub}`, R.near.length ? `<div class="xrows">${R.near.map(m => row(`${esc(m[0])} <small>${esc(m[2])}</small>`, `Lv ${m[1]}`)).join("")}</div>` : "");
  const cell = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
  if (t.k === "gme"){
    const Y = guildMe(g.mem, g.me, myLv), dif = myLv - R.avg, up = Y.up;
    return plain(t, at, guildBan(g), col, lbl, `<span class="gname">${esc(g.rank)}</span>`, `<b class="grank">${esc(g.me)}</b> · Lv ${myLv} · ${esc(g.name)}`,
      `<div class="gcells">${cell("Your place by level", `${R.place} <small>of ${fmt(g.n)}</small>`)}${cell("Versus average", dif ? `${Math.abs(dif)} level${Math.abs(dif) === 1 ? "" : "s"} ${dif > 0 ? "above" : "below"}` : "The same level")}${cell(`As ${esc(Y.job)}`, Y.jobN > 1 ? `${Y.jobPlace} <small>of ${Y.jobN} by level</small>` : "Only you")}${cell("Also your rank", Y.sameRank || "Nobody")}</div>
      <div class="xrows">${up ? row(`Next to pass: ${esc(up[0])}`, `Lv ${up[1]}`) : row("Highest level in the guild", "You")}${g.paid === "off" ? "" : row(`Paid<span class="gtm"> this month</span> <small>${[g.fee && g.paid !== "exempt" ? fmtMz(g.fee) : "", g.reset ? `next ${new Date(g.reset + "T12:00").toLocaleDateString("en-GB", {day:"numeric", month:"short"})}` : ""].filter(Boolean).join(" · ")}</small>`, guildPaid(g))}</div>`);
  }
  return plain(t, at, guildBan(g), col, lbl, `<span class="gname">${esc(g.name)}</span>`, `<b class="grank">${esc(g.rank)}</b> · ${esc(g.world)}${mine ? "" : ` · ${esc(g.me)}`}`,
    `<div class="gcells g3">${cell("Master", esc(g.master))}${cell("Members", `${fmt(g.n)}${g.joined == null ? "" : ` <i class="up">+${fmt(g.joined)}</i> <i class="down">−${fmt(g.left)}</i>`}`)}${cell("Avg. level", R.avg)}${cell("Your place", `${R.place} <small>of ${fmt(g.n)}</small>`)}${cell("Most played", R.job ? `${esc(R.job[0].replace("Ice/Lightning", "I/L").replace("Fire/Poison", "F/P"))} <small>${R.job[1]}×</small>` : "—")}${cell("Takes from", g.lv > 1 ? `Lv ${g.lv}` : "Any level")}</div>
    ${g.desc ? `<p class="gdesc">${esc(g.desc)}</p>` : ""}<div class="xrows">${g.news ? `<div><span class="gl" title="${esc(g.news)}">📜 ${esc(g.news)}</span>${g.paid === "off" ? "" : `<b><small>Paid<span class="gtm"> this month</span></small> ${guildPaid(g)}</b>`}</div>` : g.paid === "off" ? "" : row("Paid this month", guildPaid(g))}</div>`);
}
const guildNow = t => { const d = GUILD.d, g = d && d.guild; if (GUILD.k !== guildKey() || !d) return ""; return t.k === "gjoin" ? `${guildOpen(d.open || [], S.level, jobOf().cls).length || ""}` : g ? t.k === "gme" ? g.rank : g.name : ""; };
