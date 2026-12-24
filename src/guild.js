/* ================= AT A GLANCE: YOUR GUILD (86Hub) =================
   Three tiles from one answer of our own Worker (POST /guild {world, name} in auth/worker.js, which holds the 86Hub key). Your guild is found with the
   Discord account of your login here, never with a name or id from the page: only you see what isn't public (paid).
   {st: "login" = not logged in | "link" = this Discord account is in no guild on 86Hub | "ok",
    guild: null | {id, name, world, url, emblem, master, n: members, me: your character there, lv0: its level there, rank: its in-game rank, joined, left: this
      month (null = not shared), lv: level you need, desc, news: the last line of the guild history, paid: true | false | "exempt" | "off" = no monthly fee
      | null = 86Hub doesn't say, mem: [[name, level, job, rank]]},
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
const GUILD_CLS = {warrior:"Swordsman", magician:"Magician", bowman:"Archer", thief:"Rogue", beginner:"Beginner"};   // 86Hub's names
const guildOpen = (L, lv, cls) => L.filter(g => !(g.lv > lv) && (!(g.jobs || []).length || g.jobs.includes(GUILD_CLS[cls]))).sort((a, b) => (b.lv || 0) - (a.lv || 0) || b.n - a.n).slice(0, 8);
const GUILD_LBL = {guild:["🛡️", "#2f7fd6", "Your guild"], mates:["🤝", "#0f9f8f", "Guild mates near you"], gjoin:["🚩", "#c2571a", "Guilds you can join"]};
const guildPic = x => { const L = (x.emblem || []).filter(u => /^https:\/\/maplestory\.io\/[\w./]+$/.test(u)); return L.length ? `<span class="gemb" style="background-image:${L.map(u => `url(${u})`).join()}"></span>` : ""; };   // sign on top of the background
const guildBan = g => `<span class="gban"><i>${guildPic(g) || "🛡️"}</i></span>`;   // the emblem on a banner that hangs from the top edge (Niels, 23 Dec)
const guildPaid = g => g.paid === true ? `<i class="up">✓ Paid</i>` : g.paid === "exempt" ? "Exempt" : g.paid === false ? "Not yet" : `<a class="gctl" href="https://86hub.app/" target="_blank" rel="noopener">Check on 86Hub</a>`;
/* the same guild along the top of the character block; nothing at all without a login or a guild */
function guildHead(){
  const box = $("cbGuild"); if (!box) return; const inn = window.__dcIn && __dcIn(); if (inn) guildLoad();
  const g = inn && GUILD.k === guildKey() && GUILD.d && GUILD.d.guild, col = (c, l, v) => `<div class="${c}"><small>${l}</small>${v}</div>`;
  const h = !g ? "" : `${guildBan(g)}<div class="cgn"><b>${esc(g.name)}</b><span><b class="cgr">${esc(g.rank)}</b> ${fmt(g.n)} members</span></div>${g.paid === "off" ? "" : col("cgp", "Paid this month", `<b>${guildPaid(g)}</b>`)}${g.desc ? col("cgm", "Guild message", `<p title="${esc(g.desc)}">${esc(g.desc)}</p>`) : ""}`;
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
    return out("Set up this tile", inn ? "We can't find your Discord account in a guild on 86Hub. New there? It can take 20 minutes." : "Log in to see your own guild here.", `<ol class="gsteps"><li class="${inn ? "done" : ""}">Log in here with Discord</li><li>Register on ${hub} with the same Discord account</li><li>Add your character there and join your guild</li></ol>
      <div class="gopts dctl gctl">${inn ? `<a class="btn primary small" href="https://86hub.app/" target="_blank" rel="noopener">Open 86Hub</a><button type="button" class="btn small" data-guildagain>Check again</button>` : `<button type="button" class="btn primary small" data-dcgo>Log in with Discord</button>`}</div>`); }
  const mine = g.me.toLowerCase() === (S.charName || "").toLowerCase(), myLv = mine ? S.level : g.lv0;   // your guild can be the one of another character of yours
  const R = guildRank(g.mem, g.me, myLv);
  if (t.k === "mates") return out(esc(g.name), `Closest to ${mine ? "your" : `${esc(g.me)}'s`} level ${myLv} · Source: ${hub}`, R.near.length ? `<div class="xrows">${R.near.map(m => row(`${esc(m[0])} <small>${esc(m[2])}</small>`, `Lv ${m[1]}`)).join("")}</div>` : "");
  const cell = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
  return plain(t, at, guildBan(g), col, lbl, `<span class="gname">${esc(g.name)}</span>`, `<b class="grank">${esc(g.rank)}</b> · ${esc(g.world)}${mine ? "" : ` · ${esc(g.me)}`}`,
    `<div class="gcells">${cell("Guild Master", esc(g.master))}${cell("Members", `${fmt(g.n)}${g.joined == null ? "" : ` <i class="up">+${fmt(g.joined)}</i> <i class="down">−${fmt(g.left)}</i>`}`)}${cell("Your place by level", `${R.place} <small>of ${fmt(g.n)}</small>`)}${cell("Average level", R.avg)}${cell("Most played", R.job ? `${esc(R.job[0])} <small>${R.job[1]}×</small>` : "—")}${cell("Takes members from", g.lv > 1 ? `Lv ${g.lv}` : "Any level")}</div>
    ${g.desc ? `<p class="gdesc">${esc(g.desc)}</p>` : ""}<div class="xrows">${g.news ? `<div><span class="gl" title="${esc(g.news)}">📜 ${esc(g.news)}</span></div>` : ""}${g.paid === "off" ? "" : row("Paid this month", guildPaid(g))}</div>`);
}
const guildNow = t => { const d = GUILD.d, g = d && d.guild; if (GUILD.k !== guildKey() || !d) return ""; return t.k === "gjoin" ? `${guildOpen(d.open || [], S.level, jobOf().cls).length || ""}` : g ? g.name : ""; };
