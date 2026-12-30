/* ================= THE PARTY FINDER =================
   party-finder/ is this whole site on another address (party-finder/index.html loads it and sets window.__party): the same header, styles, character and pages. Only Home is different:
   under the character stands this instead of the tiles and lists, and style 1 is green. What it looks like is in party-finder/party.css.
   A party is looking for players, then complete, then playing (the leader pressed Start), and ends by itself.
   Everything that counts is decided in the Worker (block "the party finder" in src/auth/worker.js); this shows it and asks again every 20 seconds. data.json comes from scripts/build_party.js. Test: src/test/party_test.js */
if (window.__party) {
$("charbar").insertAdjacentHTML("afterend", `<div class="pf pf-cols" id="pf" data-c="party">
  <div class="pf-side">
    <section class="panel pf-mine" id="pf-mine" aria-live="polite" hidden></section>
    <section class="panel" id="pf-find">
      <form id="pf-form" novalidate>
        <h2 id="pf-formT">Find a party</h2>
        <div class="pf-f" id="pf-charBox"></div>
        <div id="pf-what">
          <div class="seg" id="pf-kind" role="group" aria-label="What for"><button type="button" data-k="any">Anywhere</button><button type="button" data-k="pq">Party quest</button><button type="button" data-k="map">Training map</button><button type="button" data-k="boss">Boss</button></div>
          <div class="pf-f" id="pf-mapQ" style="margin-top:12px" hidden><label for="pf-q">Map or monster</label><input class="txt" id="pf-q" type="search" autocomplete="off" placeholder="Wild Boar"></div>
          <div class="pf-pick" id="pf-pick" role="radiogroup" aria-label="Party quest or map" style="margin-top:12px"></div>
          <div id="pf-runs" style="margin-top:12px" hidden></div>
        </div>
        <label class="pf-ck" id="pf-dmBox" hidden><input type="checkbox" id="pf-dm" checked>Message me on Discord when it’s ready</label>
        <p class="pf-err" id="pf-err" role="alert"></p>
        <div class="pf-acts"><button class="btn primary" id="pf-send" style="flex:1"></button><button type="button" class="btn" id="pf-make" style="flex:1">Make a party…</button></div>
        <p class="pf-muted" id="pf-how"></p>
      </form>
    </section>
    <section class="panel pf-bot" id="pf-bot" hidden><div class="mhead"><h2>Discord</h2><button type="button" class="btn small" id="pf-botX" aria-label="Close Discord" style="margin-left:auto">✕</button></div>
      <div class="seg" id="pf-botTab" role="group" aria-label="Discord"><button type="button" data-b="0" class="on" aria-pressed="true">Add the bot</button><button type="button" data-b="1" aria-pressed="false">Players</button><button type="button" data-b="2" aria-pressed="false">Server</button></div>
      <div data-bp="0"><ol><li>Press Invite to Discord and log in.</li><li>Pick your server and press Authorize. You need the Manage Server permission there.</li><li>Within a minute the bot posts a <b>Start setup</b> button in your server. Only the owner of the server can use it.</li></ol><a class="btn primary" id="pf-botAdd" target="_blank" rel="noopener">Invite to Discord</a></div>
      <dl data-bp="1" hidden><dt>/queue</dt><dd>Sign up for anywhere, a map, a party quest or a boss. The bot tags you there when a party suits you</dd><dt>/party make</dt><dd>Make a party: pick the map, players, levels and jobs</dd><dt>/party list</dt><dd>Open parties that suit you</dd><dt>/party status, /party leave</dt><dd>See or leave your party</dd><dt>/alerts add</dt><dd>A direct message about new parties, per job, map, party quest or boss</dd><dt>/alerts list</dt><dd>See and remove your alerts</dd></dl>
      <dl data-bp="2" hidden><dt>/setup</dt><dd>For the server owner: where the bot works, and the channel it runs for you, with a Create party button and a private chat per party</dd><dt>/server-alerts add</dt><dd>Post new parties in a channel, per world, job, map, party quest or boss, with a role to ping</dd><dt>/server-alerts frequency</dt><dd>Set how many seconds there are at least between two messages</dd><dt>/server-alerts list</dt><dd>See and remove them</dd></dl></section>
    <button type="button" class="btn" id="pf-botOpen" style="width:100%" hidden>Discord bot</button>
  </div>
  <div>
    <div class="pf-top"><div class="seg" id="pf-tab" role="group" aria-label="Which parties"><button type="button" data-t="open"></button><button type="button" data-t="active"></button><button type="button" data-t="queue"></button></div>
      <label class="pf-ck" id="pf-fitBox"><input type="checkbox" id="pf-fit">Only ones I can join</label>
      <div class="seg" id="pf-show" role="group" aria-label="Show"><button type="button" data-s="">All</button><button type="button" data-s="pq">Party quests</button><button type="button" data-s="map">Maps</button><button type="button" data-s="boss">Bosses</button></div></div>
    <p class="pf-err" id="pf-lerr" role="alert" style="margin-bottom:12px"></p>
    <div id="pf-own" aria-live="polite"></div>
    <div class="pf-list" id="pf-list" aria-live="polite"><div class="panel pf-skel"></div><div class="panel pf-skel"></div></div>
  </div>
</div>`);
{ const b = document.querySelector("header .pxbrand"), t = b.nextElementSibling; t.textContent = "MS Classic Party Finder"; t.parentNode.setAttribute("aria-label", "party-finder, a part of damagecheck.it: home");
  // the red sticker over the name, with the corner at the end peeling off
  b.insertAdjacentHTML("beforeend", `<svg class="pf-stick" viewBox="0 0 170 34" aria-hidden="true"><defs><linearGradient id="pfS" x2="0" y2="1"><stop stop-color="#f0473f"/><stop offset="1" stop-color="#c81e24"/></linearGradient><linearGradient id="pfB" x1="1" y1="1" x2=".25" y2=".1"><stop stop-color="#b9a9a2"/><stop offset=".3" stop-color="#fffaf5"/><stop offset="1" stop-color="#d9cbc4"/></linearGradient></defs>
    <path d="M4 5H160L132 31H4Q1 31 1 28V8Q1 5 4 5Z" fill="url(#pfS)"/><text x="7" y="23.5">party-finder</text><path d="M160 5Q143 13 132 31Q134 14 141 3Q150 1 160 5Z" fill="#000" opacity=".35" transform="translate(-3 2)"/><path d="M160 5Q143 13 132 31Q130 15 139 4Q149 0 160 5Z" fill="url(#pfB)"/></svg>`); }
const W = "https://damagecheck-auth.damagecheck.workers.dev", $$ = $, box = $("pf");
(($, seg) => {
const token = () => { try { return (JSON.parse(localStorage.getItem("dc_auth_v1")) || {}).token; } catch(e){} }, WN = {windia: "Windia", zenith: "Zenith"};
const api = async (path, body) => { const r = await fetch(W + path, {method: body ? "POST" : "GET", headers: {...(token() ? {Authorization: "Bearer " + token()} : {}), ...(body ? {"Content-Type": "application/json"} : {})}, body: body && JSON.stringify(body)}); return {st: r.status, ...await r.json()}; };
const JOBS = {beginner: "Beginner", warrior: "Warrior", fighter: "Fighter", page: "Page", spearman: "Spearman", magician: "Magician", fpwizard: "F/P Wizard", ilwizard: "I/L Wizard", cleric: "Cleric", bowman: "Bowman", hunter: "Hunter", crossbowman: "Crossbowman", thief: "Thief", assassin: "Assassin", bandit: "Bandit"};
const THIRD = {crusader: ["Crusader", "fighter"], whiteknight: ["White Knight", "page"], dragonknight: ["Dragon Knight", "spearman"], fpmage: ["F/P Mage", "fpwizard"], ilmage: ["I/L Mage", "ilwizard"], priest: ["Priest", "cleric"], ranger: ["Ranger", "hunter"], sniper: ["Sniper", "crossbowman"], hermit: ["Hermit", "assassin"], chiefbandit: ["Chief Bandit", "bandit"]};
const base = j => THIRD[j] ? THIRD[j][1] : j, jobN = j => THIRD[j] ? THIRD[j][0] : JOBS[j] || j, cls = j => { const i = Object.keys(JOBS).indexOf(base(j)); return i < 1 ? "beginner" : i < 5 ? "warrior" : i < 9 ? "magician" : i < 12 ? "bowman" : "thief"; };

let D = null, chars = null, admin = false, P = null, failed = false, busy = false, seen = null;
let world = WN[S.cozyWorld] ? S.cozyWorld : "windia", kind = "any", what = "", show = "", tab = "open", link = null;
{ const m = location.hash.match(/^#(windia|zenith)(?:\/([\w-]{8}))?$/); if (m){ S.cozyWorld = world = m[1]; link = m[2]; } }
// the level of your character: the newest in its history here, wherever it came from (Niels, 29 Dec); the one you see above when Maple Classic Tracker knows a higher one that may not be saved (mctMem)
const lvNow = c => { const k = charKey(c.name), L = HIST.snaps.filter(s => charKey(s.name) === k && (!s.world || s.world === c.world)), s = L.reduce((a, b) => !a || b.t >= a.t ? b : a, null); return mctMem && mctMem.s === S && charKey(S.charName) === k ? mctMem.level : s && s.lv || c.level; };
const mineHere = () => (chars || []).filter(c => c.world === world && ["scan", "admin"].includes(c.lvBy) && !c.fault).map(c => ({...c, level: lvNow(c)})), me = () => { const L = mineHere(); return L.find(c => c.name === ($("char") || {}).value) || L[0] || null; };
const queued = p => !!p && !!p.quick && p.mem.length === 1 && !p.full && !p.on && !p.asked;   // = pQ in the Worker: alone in the player queue
const title = p => !p.what ? "Any party quest, map or boss" : p.kind === "pq" ? (D.pq[p.what] || {}).name || "Party quest" : p.kind === "boss" ? (D.boss[p.what] || [0, "Boss"])[1] : (D.maps[p.what] || ["Map"])[0], pic = p => !p.what ? `<span class="pf-pic pf-any" aria-hidden="true">⚔️</span>` : `<img class="pf-pic" src="maps/small/${p.kind === "pq" ? (D.pq[p.what] || {}).pic : p.what}.webp" alt="" loading="lazy">`;
const spot = p => p.kind === "boss" ? (D.maps[p.what] || [""])[0] : "";   // spot: the map of a boss
const lfTags = p => (p.left || []).length && !p.full ? `<p class="pf-lf"><b>Looking for:</b>${p.left.map(j => `<span class="lf-${j}">${JOBS[j]}</span>`).join("")}</p>` : "";   // the jobs that free places are kept for (pLeft in the Worker)
const who = (id) => ((D.maps[id] || [])[1] || []).map(m => `${m[1]} (${m[2]})`).join(", ");
const need = p => { const c = p.kind === "pq" && !p.ch ? (D.pq[p.what] || {ch: {}}).ch[world] : null; return [spot(p) && `At ${spot(p)}`, p.lv[1] < D.cap ? `Level ${p.lv[0]} to ${p.lv[1]}` : `Level ${p.lv[0]} and up`, p.jobs.length && p.jobs.length < 15 ? p.jobs.map(jobN).join(", ") : "", p.sc ? `gear score ${p.sc.toLocaleString("en-US")} or more` : "", ...(p.run || []).map(x => RUN[x][0].toLowerCase()), p.ch ? `channel ${p.ch}` : c ? `channel ${c}` : "", p.voice ? "voice chat" : "", p.auto ? "" : "the leader approves who joins"].filter(Boolean).join(", ") + "."; };
const RUN = {rush: ["Rush", "Run after run, as fast as you can"], bonus: ["Bonus", "Play the bonus stage too"]}, runBox = (L, head) => `<fieldset><legend>${head} <small class="pf-muted">Tick none when either is fine</small></legend><div class="pf-runs">${Object.entries(RUN).map(([k, [n, t]]) => `<label class="pf-ck"><input type="checkbox" name="run" value="${k}" ${(L || []).includes(k) ? "checked" : ""}><span>${n}<small class="pf-muted">${t}</small></span></label>`).join("")}</div></fieldset>`, runs = el => [...el.querySelectorAll("[name=run]:checked")].map(x => x.value);
const when = t => new Date(t).toLocaleString("en-GB", {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}), clock = t => new Date(t).toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"});
const why = (p, c) => !c ? "" : c.level < p.lv[0] ? `Needs level ${p.lv[0]}` : c.level > p.lv[1] ? `Up to level ${p.lv[1]}` : (p.left || []).length && !p.left.includes(base(c.job)) && p.left.length >= p.size - p.mem.length ? `Looking for ${[...new Set(p.left)].map(j => JOBS[j]).join(", ")}` : p.jobs.length && !p.jobs.includes(base(c.job)) && !(p.left || []).includes(base(c.job)) ? "Looking for other jobs" : p.sc && !(c.score >= p.sc && !(c.hide || []).includes("score")) ? `Needs gear score ${p.sc.toLocaleString("en-US")}` : "";
// what keeps somebody in the queue from your party; and the button to invite them
const whyQ = (p, q) => { const m = q.mem[0]; return why(p, {level: m.lv, job: m.job, score: m.sc}) || (q.what && (q.kind !== p.kind || q.what !== p.what) ? `Wants ${title(q)}` : (p.run || []).length && (q.run || []).length && !p.run.every(x => q.run.includes(x)) ? `Wants ${q.run.map(x => RUN[x][0].toLowerCase()).join(" and ")}` : ""); };
const canInv = () => { const p = P && P.mine; return !!p && p.lead && !p.full && !queued(p); };
const qRow = q => { const m = q.mem[0], p = P.mine, no = canInv() ? whyQ(p, q) : "", i = canInv() && p.inv.find(i => i.n === m.n), run = (q.run || []).map(x => RUN[x][0].toLowerCase()).join(", ");
  return man(m, `<div class="pf-want"><span>${esc(title(q))}${run ? ` (${run})` : ""}</span><small class="pf-muted">${m.sc ? `Gear score ${m.sc.toLocaleString("en-US")}, ` : ""}waiting since ${clock(q.t)}${no && !no.startsWith("Wants") ? ". " + no : ""}</small></div>${q === p ? `<span class="pf-own">You</span>` : canInv() ? i ? `<span class="pf-own">${i.no ? "Said no" : "Invited"}</span>` : `<button type="button" class="btn small${no ? "" : " primary"}" data-inv="${esc(m.n)}">Invite</button>` : (!p || queued(p)) && q.what && me() && !why(q, me()) ? `<button type="button" class="btn small" data-join="${q.id}">Team up</button>` : ""}`); };
// the name of a party: what its leader wrote, in the biggest letters, with where it goes under it (Niels); without that where it goes
const headOf = (p, lock) => { const where = `${lock ? `<span title="Closed party: the leader approves who joins">🔒</span> ` : ""}${esc(title(p))}`; return p.note ? `<h3 class="pf-name">${esc(p.note)}</h3><p class="pf-where">${where}</p>` : `<h3 class="pf-name">${where}</h3>`; };
const slots = p => { const inv = canInv() && p === P.mine; return Array.from({length: p.size - p.mem.length}, (_, i) => { const j = (p.left || [])[i], n = j ? JOBS[j] : "Free"; return `<li class="pf-free${j ? ` pf-kept lf-${j}` : ""}">${inv ? `<button type="button" data-pick="${j || ""}" title="Invite somebody from the player queue">＋ ${n}</button>` : n}</li>`; }).join(""); };   // a place that is kept for a job says so
// what admins decided: a red flag = flagged more than once and they agreed, a white one = flagged others for the wrong reasons
const mark = m => [[1, "🚩", "Flagged by party leaders, and an admin agreed"], [2, "🏳️", "Flagged other players for the wrong reasons"]].filter(x => m.mark & x[0]).map(([, i, t]) => ` <span class="pf-mark" role="img" tabindex="0" aria-label="${t}" data-tip="${t}">${i}</span>`).join("");
const man = (m, extra = "", over = "", who = "") => `<li class="${cls(m.job)}"${who}><div><b>${esc(m.n)}${m.me ? " (you)" : ""}${mark(m)}</b><span>Level ${+m.lv} ${esc(jobN(m.job))}</span>${over}</div>${extra}</li>`;

/* ---------- the left side: looking, or waiting in the queue. In a party it is gone: everything of your party stands in one card ---------- */
function drawPick(){
  seg("kind", b => b.dataset.k === kind); $("mapQ").hidden = kind !== "map"; if (!D) return;
  $("runs").hidden = kind !== "pq"; if (!$("runs").innerHTML) $("runs").innerHTML = runBox([], "Kind of run");
  if (kind === "any"){ what = ""; $("pick").innerHTML = `<p class="pf-muted">Parties that suit you can invite you, wherever they go. Pick a party quest, a map or a boss to be matched with who wants the same.</p>`; return; }
  const c = me(), q = $("q").value.trim().toLowerCase(), lvOf = L => L.reduce((a, m) => a + m[2], 0) / L.length; let L;
  if (kind === "pq") L = Object.entries(D.pq).map(([k, p]) => [k, p.name, `Level ${p.lv} and up, ${p.min < p.size ? `${p.min} or ${p.size}` : p.size} players. ${p.at}, channel ${p.ch[world]}.`, p.pic]);
  else if (kind === "boss") L = Object.entries(D.boss).sort((a, b) => a[1][2] - b[1][2]).map(([k, [, n, lv]]) => [k, n, `Level ${lv}. ${D.maps[k][0]}`, k]);
  else { L = Object.entries(D.maps).filter(([, [n, ms]]) => !q || (n + " " + ms.map(m => m[1]).join(" ")).toLowerCase().includes(q)); if (c && !q) L.sort((a, b) => Math.abs(lvOf(a[1][1]) - c.level) - Math.abs(lvOf(b[1][1]) - c.level));
    const on = L.find(x => x[0] === what); L = (on && L.indexOf(on) > 4 ? [on, ...L] : L).slice(0, 5).map(([k, [n]]) => [k, n, who(k), k]); }
  if (!L.some(x => x[0] === what)) what = kind === "pq" ? L[0][0] : "";
  $("pick").innerHTML = L.map(([k, n, t, img]) => `<label class="pf-opt"><input type="radio" name="what" value="${k}" ${k === what ? "checked" : ""}><img class="pf-pic" src="maps/small/${img}.webp" alt=""><span><b>${esc(n)}</b><small>${esc(t)}</small></span>${kind === "pq" ? "" : `<span class="pf-msp"><button type="button" data-sel="${k}" tabindex="-1"><i>Select</i></button><button type="button" data-mi="${k}" aria-label="Map info of ${esc(n)}"><i>Map info</i></button></span>`}</label>`).join("") || `<p class="pf-muted">No map or monster with that name.</p>`;
}
function drawForm(){
  const c = me(), inn = !!token(), L = mineHere(), old = $("char") && $("char").value;
  $("charBox").innerHTML = !inn ? "" : !chars ? `<p class="pf-muted">Loading your characters</p>` : L.length ? `<label for="pf-char">Character</label><select id="pf-char">${L.map(x => `<option value="${esc(x.name)}" ${x.name === old ? "selected" : ""}>${esc(x.name)}, level ${+x.level} ${esc(jobN(x.job))}</option>`).join("")}</select>`
    : `<p>No scanned character in ${WN[world]} yet. Scan your stat window and it appears here.</p><p><button type="button" class="btn" data-scan>Scan a character</button></p>`;
  $("charBox").hidden = !$("charBox").innerHTML; $("dmBox").hidden = !inn || !(P && P.bot); $("make").hidden = !inn || kind === "any";
  $("send").textContent = !inn ? "Log in with Discord" : "Queue"; $("send").disabled = busy || inn && !c; $("make").disabled = busy || !c;
  $("how").textContent = !inn ? "Your Discord login on Damage Check works here too." : kind === "any" ? "Invites appear on this page." : `Queue: you join a party that suits you${kind === "map" ? ", with players at most 10 levels away" : ""}, or wait in the player queue. Make a party: you set who can join.`;
}
// the last 15 minutes of a playing party (anyone in it may answer), of a search and of the queue: go on or not
const ending = p => Date.now() > p.til - ASK && (p.on || p.lead) && !p.asked, still = p => p.on && p.full ? ["Is your party still active?", "Without an answer it closes at", "Extend for 2 more hours"] : queued(p) ? ["Do you want to stay in the queue?", "Without an answer you leave it at", "Stay for 2 more hours"] : ["Still looking for players?", "Without an answer your party closes at", "Look for 2 more hours"];
const endBox = p => { const [head, end, go] = still(p); return ending(p) ? `<div class="pf-state pf-ready">${head} ${end} ${clock(p.til)}.<div class="pf-acts" style="margin-top:8px"><button type="button" class="btn primary small" data-op="keep">${go}</button></div></div>` : ""; };
function drawMine(){
  const p = P && P.mine, el = $("mine"), q = queued(p); el.hidden = !q; box.classList.toggle("pf-solo", !!p && !q); if (!q || !D){ el.innerHTML = el._h = ""; return; }
  const h = `<h2>You're in the queue</h2>
    ${endBox(p)}<ul class="pf-slots">${man(p.mem[0])}</ul><p class="pf-state">${esc(title(p))}${(p.run || []).length ? ` (${p.run.map(x => RUN[x][0].toLowerCase()).join(", ")})` : ""}. Waiting until ${clock(p.til)}.</p><p class="pf-err" id="pf-merr" role="alert"></p><div class="pf-acts"><button type="button" class="btn" data-op="leave">Leave the queue</button></div>`; if (el._h !== h) el.innerHTML = el._h = h;
}
/* ---------- your own party with all there is to know and to do, on top, and every open party ---------- */
const facts = p => { const c = p.kind === "pq" && !p.ch ? (D.pq[p.what] || {ch: {}}).ch[world] : null; return [spot(p) && ["Map", spot(p)], ["Level", p.lv[1] < D.cap ? `${p.lv[0]} to ${p.lv[1]}` : `${p.lv[0]} and up`], ["Channel", p.ch || c || "Any"], p.sc && ["Gear score", `${p.sc.toLocaleString("en-US")} or more`], (p.run || []).length && ["Kind of run", p.run.map(x => RUN[x][0]).join(", ")], p.voice && ["Voice chat", "Yes"], ["Joining", p.auto ? "Open to who fits" : "Leader approves"], p.at && !p.on && ["Starts", when(p.at)], ["Jobs", p.jobs.length && p.jobs.length < 15 ? p.jobs.map(jobN).join(", ") : "Everyone"]].filter(Boolean); };
function ownCard(p){
  const free = p.size - p.mem.length, play = p.on && p.full, by = esc(p.mem[0].n), who = n => `${n} ${n === 1 ? "player" : "players"}`, st = p.asked ? "The leader has your request. This page tells you when they say yes." : play ? `Playing since ${clock(p.on)}. Ends at ${clock(p.til - ASK)}, unless you extend it.` : p.full ? p.lead ? "Your party is complete. Invite everyone in the game, then press Start." : `The party is complete. ${by} invites you in the game and starts.` : `Looking for ${who(free)} until ${clock(p.til)}.`;
  const lead = p.lead && !p.asked, B = (cls, x, txt) => `<button type="button" class="btn${cls}" ${x}>${txt}</button>`;
  const b = (x, txt) => `<button type="button" class="btn small" ${x}>${txt}</button>`, inv = lead ? p.inv : [], names = no => esc(inv.filter(i => !!i.no === no).map(i => i.n).join(", "));
  return `<article class="panel pf-party pf-you">${pic(p)}<div class="pf-body"><div><p class="pf-own">${p.asked ? "You asked to join" : play ? "Your party is active" : "Your party"}</p>${headOf(p, !p.auto)}<dl class="pf-facts">${facts(p).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(String(v))}</dd></div>`).join("")}</dl>${lfTags(p)}${p.msg ? `<p class="pf-note"><b>Party instructions:</b> ${esc(p.msg)}</p>` : ""}</div>
      <ul class="pf-slots">${p.mem.map((m, i) => man(m, `<span class="pf-foot"><small class="pf-muted">${i ? "Member" : "Leader"}</small>${m.me ? "" : `<button type="button" data-copy="${esc(m.n)}">Copy name</button>`}</span>`, lead && !m.me ? `<span class="pf-split"><button type="button" data-rep="${esc(m.n)}" aria-label="Flag ${esc(m.n)}">🚩 Flag</button><button type="button" data-op="kick" data-n="${esc(m.n)}" aria-label="Kick ${esc(m.n)}">✕ Kick</button></span>` : "", ` data-who="${esc(m.n)}"${lead && !m.me ? "" : ' tabindex="0"'}`)).join("")}${p.full ? "" : slots(p)}</ul>${p.seek && !p.full || inv.length ? `<p class="pf-muted">${p.seek && !p.full ? "Searching: who suits is invited by itself, also players who queue later. " : ""}${names(false) ? `Invited: ${names(false)}. ` : ""}${names(true) ? `Said no: ${names(true)}.` : ""}</p>` : ""}${lead && (p.went || []).length ? `<p class="pf-muted pf-away">Not in your party any more: ${p.went.map(m => b(`data-char="${esc(m.n)}" aria-haspopup="dialog"`, esc(m.n))).join(" ")}</p>` : ""}
      <div class="pf-ctl">${endBox(p)}<p class="pf-state${p.full ? " pf-ready" : ""}">${st}</p>${p.vc ? `<a class="btn primary" href="${esc(p.vc)}" target="_blank" rel="noopener noreferrer">🔊 Join the voice chat</a>` : ""}<div class="pf-acts">${lead && !play ? B(" primary", "data-start", p.on ? `Go on with ${p.mem.length}` : "Start") : ""}${canInv() ? B(p.seek ? "" : " primary", `data-seek="${p.seek ? "" : 1}"`, p.seek ? "Stop searching" : "Search players") : ""}${lead && play ? B("", `data-op="open" ${free ? 'title="Your party stays together and new players can join again"' : 'disabled title="Your party has no free place"'}`, "Back in queue") : ""}${lead ? B("", "data-edit", "Change requirements") : ""}${p.asked ? "" : B("", 'data-pmap aria-haspopup="dialog"', lead ? "Change the map" : "See the map")}${p.full || p.asked ? "" : B("", `data-copy="${esc(location.origin + location.pathname + "#" + world + "/" + p.id)}"`, "Copy invite link")}${lead && p.on ? B("", "data-stop", "Stop the party") + B("", 'data-stop="new"', "Make a new party") : ""}${B("", 'data-op="leave"', p.asked ? "Never mind" : "Leave")}</div><p class="pf-err" id="pf-merr" role="alert"></p></div></div>
      <div class="pf-act">${admin && !lead ? b(`data-close="${p.id}"`, "Take away") : ""}</div></article>`;
}
let had = "";
function drawOwn(){   // your own party with its buttons always stands on top of the list, on every tab (Niels); a new one opens the open parties
  const p = P.mine && !queued(P.mine) ? P.mine : null, k = p ? p.id + !!p.asked : "", o = $("own"), h = p ? ownCard(p) : ""; if (k && k !== had) tab = "open"; had = k; if (o._h !== h) o.innerHTML = o._h = h;
}
function drawList(){
  seg("show", b => b.dataset.s === show);
  const c = me(), el = $("list"); if (failed && !P){ el._h = ""; el.innerHTML = `<div class="panel"><h3>The parties didn't load</h3><p class="pf-muted">Trying again in a few seconds.</p></div>`; return; } if (!P || !D) return; drawOwn();
  const Q = P.queue || [], act = tab === "active", own = queued(P.mine) ? null : P.mine, of = L => L.filter(p => !own || p.id !== own.id), opened = of(P.list.filter(p => !Q.some(q => q.id === p.id))), active = of(P.active || []), src = act ? active : opened, all = src.filter(p => !show || p.kind === show), taken = !!own, rest = src.length > 0; $("fitBox").hidden = !c || tab !== "open";
  const L = act ? all.sort((a, b) => (b.on || b.full) - (a.on || a.full)) : all.filter(p => !(c && $("fit").checked) || !why(p, c)).sort((a, b) => (b.id === link) - (a.id === link) || !!(c && why(a, c)) - !!(c && why(b, c)) || (a.at || 0) - (b.at || 0) || b.mem.length / b.size - a.mem.length / a.size || a.t - b.t);
  $("tab").children[0].textContent = `Open parties (${opened.length + (own && !own.full ? 1 : 0)})`; $("tab").children[1].textContent = `Active parties (${active.length + (own && own.full ? 1 : 0)})`; $("tab").children[2].textContent = `Player queue (${Q.length + (queued(P.mine) ? 1 : 0)})`; seg("tab", b => b.dataset.t === tab);
  if (tab === "queue"){ const R = [...(queued(P.mine) ? [P.mine] : []), ...Q.slice().sort((a, b) => a.t - b.t)].filter(q => !show || !q.what || q.kind === show), h = `<div class="panel">${R.length ? `<ul class="pf-slots pf-queue">${R.map(qRow).join("")}</ul>` : `<h3>Nobody in the queue in ${WN[world]} right now</h3><p class="pf-muted">Press Queue to stand here: party leaders can invite you. A map is optional.</p>`}</div>`; if (el._h !== h) el.innerHTML = el._h = h; return; }
  const h = L.map(p => { const no = why(p, c); return `<article class="panel pf-party${p.id === link ? " pf-hit" : ""}">${pic(p)}<div class="pf-body"><div>${headOf(p, !p.auto && !act)}<p class="pf-muted">${act ? p.on ? `Playing since ${clock(p.on)}${p.ch ? `, channel ${p.ch}` : ""}.` : "Complete, starts soon." : `${esc(need(p))}${p.on ? " Playing already." : p.at ? ` Starts ${when(p.at)}.` : ""}`}</p>${lfTags(p)}</div>
      <ul class="pf-slots">${p.mem.map(m => man(m)).join("")}${act ? "" : slots(p)}</ul></div>
      <div class="pf-act">${act ? "" : no ? `<p class="pf-muted">${no}</p>` : taken ? "" : `<button type="button" class="btn primary" data-join="${p.id}">${p.auto ? "Join" : "Ask to join"}</button>`}${admin ? `<button type="button" class="btn" data-close="${p.id}">Take away</button>` : ""}</div></article>`; }).join("")
    || `<div class="panel"><h3>${rest ? "Nothing here with these filters" : `No ${own ? "other " : ""}${act ? "active" : "open"} parties in ${WN[world]} right now`}</h3><p class="pf-muted">${rest ? "Show all of them, or queue for what you want to do." : act ? "A party moves here once it is complete, and stays until it stops." : own ? "New ones show up here by themselves." : "Queue for something and you're the first. The next players are added to your party."}</p></div>`;
  if (el._h !== h) el.innerHTML = el._h = h;
}
// who asks to join your party, and who invites you: cards under each other that fill the whole screen (Niels). "Answer later" (or the cross) puts them in the corner; the cross there takes them away until the page loads again; a new one fills the screen again
const stack = document.createElement("div"); stack.id = "pf-stack"; stack.className = "pf"; stack.setAttribute("aria-live", "polite"); document.body.appendChild(stack); let later = new Set(), gone = new Set(), asks = [];
function drawStack(){
  const p = P && D && P.mine, iv = P && D && (!p || queued(p)) && P.invites || [], card = (head, sub, yes, no) => `<div class="panel pf-card"><div><b>${head}</b><small>${sub}</small></div><div class="pf-acts"><button type="button" class="btn small primary" ${yes[0]}>${yes[1]}</button><button type="button" class="btn small" ${no}>Decline</button></div></div>`;
  let h = (p && p.lead && !p.asked ? p.ask : []).map(m => { const n = `data-n="${esc(m.n)}"`; return card(`${esc(m.n)}${mark(m)} wants to join your party`, `Level ${+m.lv} ${esc(jobN(m.job))}${m.sc ? `, gear score ${m.sc.toLocaleString("en-US")}` : ""}`, [`data-op="yes" ${n}`, "Accept"], `data-op="kick" ${n}`); }).join("")
    + iv.map(i => card(`${esc(i.mem[0].n)}${mark(i.mem[0])} invites you`, `${esc(title(i))}. ${esc(need(i))}${i.note ? `<br>${esc(i.note)}` : ""}<br>In it now: ${i.mem.map(m => `${esc(m.n)} (${+m.lv} ${esc(jobN(m.job))})`).join(", ")}`, [`data-op="accept" data-id="${i.id}"`, "Accept"], `data-op="decline" data-id="${i.id}"`)).join("");
  asks = [...(p && p.lead && !p.asked ? p.ask.map(m => "a" + p.id + m.n) : []), ...iv.map(i => "i" + i.id)]; later = new Set(asks.filter(k => later.has(k))); const full = asks.some(k => !later.has(k)); if (full && !stack.classList.contains("pf-full")) stack._h = ""; stack.classList.toggle("pf-full", full);
  gone = new Set(asks.filter(k => gone.has(k))); if (!full && gone.size === asks.length) h = "";
  if (stack._h !== h) stack.innerHTML = (stack._h = h) && `<button type="button" class="annx pf-shut" data-shut aria-label="Close">✕</button>${h}` + `<p class="pf-err" id="pf-serr" role="alert"></p><button type="button" class="btn pf-later" data-later>Answer later</button>`;
}
const putOff = () => { later = new Set(asks); drawStack(); };
addEventListener("keydown", ev => { if (ev.key === "Escape" && stack.classList.contains("pf-full")){ ev.stopImmediatePropagation(); putOff(); } }, true);
stack.addEventListener("click", ev => { if (ev.target.closest("[data-shut]") && !stack.classList.contains("pf-full")){ gone = new Set(asks); return drawStack(); } if (ev.target.closest("[data-later],[data-shut]")) return putOff(); const b = ev.target.closest("[data-op]"); if (b) act({op: b.dataset.op, n: b.dataset.n, id: b.dataset.id}, "serr"); });
/* ---------- the mini profile (Niels): the mouse on a player of your party (a tap on a phone) shows the character block in short, above the player so Flag and Kick stay free.
   What the player hid isn't in the answer of /chars. Asked once per player and level, only when somebody looks ---------- */
const wbox = document.createElement("div"), WHO = {}; let wn = ""; wbox.id = "pf-who"; wbox.className = "pf"; wbox.setAttribute("role", "tooltip"); document.body.appendChild(wbox);
// the block itself, also for the window of who went away. mem: in your party now, so the medals and the border too
function whoHtml(m, mem, again){
  const n = m.n, k = world + n + m.lv + !!mem, w = world; let d = WHO[k]; if (!d){ d = WHO[k] = {}; const get = (f, q) => q.then(r => { if (!r.ok) throw 0; d[f] = r; again(); }).catch(() => delete WHO[k]);   // no answer: asked again the next time
    get("c", api(`/chars?world=${w}&name=${n}`)); get("g", api(`/char?world=${w}&name=${n}`)); if (mem) get("m", api("/party", {world: w, op: "who", n})); }
  const c = d.c && d.c.char || {}, g = d.g && d.g.char && d.g.char.guild, f = d.m && frameOf(d.m.frame), x = c.level === m.lv && Number.isFinite(c.exp) ? c.exp : null;
  return `<div class="fbox${f ? " pf-fr" : ""}">${f ? frameHtml(f.k) : ""}<div class="hpict"><img src="https://classicrank.com/api/avatar/${w}/${encodeURIComponent(n)}" alt="" referrerpolicy="no-referrer" onerror="this.replaceWith('🧍')"></div><div><b>${esc(n)}</b>${g ? `<small>${guildPic(g)}${esc(g.name)}</small>` : ""}<span class="${cls(m.job)}">Level ${+m.lv} ${esc(jobN(m.job))}</span>
    ${x === null ? "" : `<div class="expbar"><b>EXP.</b><span class="ebx"><i style="width:${x}%"></i></span><span>[${x}%]</span></div>`}${c.score ? `<small>Gear score <b>${c.score.toLocaleString("en-US")}</b></small>` : ""}${d.m && d.m.row.some(([k]) => medalOf(k)) ? `<div class="pf-med">${d.m.row.filter(([k]) => medalOf(k)).map(([k, r]) => medalPic(k, r)).join("")}</div>` : ""}</div></div>`;
}
function whoShow(n){
  const li = n && document.querySelector(`.pf-you [data-who="${n}"]`), m = li && P && P.mine && P.mine.mem.find(m => m.n === n); wn = m ? n : ""; wbox.classList.toggle("on", !!m); if (!m) return;
  const h = whoHtml(m, true, () => { if (wn === n) whoShow(n); });
  if (wbox._h !== h) wbox.innerHTML = wbox._h = h;
  const a = li.getBoundingClientRect(), b = wbox.getBoundingClientRect(), up = a.top - b.height - 8; wbox.style.left = Math.max(8, Math.min(innerWidth - b.width - 8, a.left + (a.width - b.width) / 2)) + "px"; wbox.style.top = (up > 8 ? up : a.bottom + 8) + "px";
}
{ const at = ev => { const li = ev.target.closest && ev.target.closest(".pf-you [data-who]"); return li ? li.dataset.who : ""; }; let tap = false;   // opened with a finger: a mouse that lies still elsewhere doesn't close it
  addEventListener("pointerover", ev => { const n = at(ev); if (ev.pointerType === "mouse" && n !== wn && (n || !tap)){ tap = false; whoShow(n); } }); addEventListener("focusin", ev => { if (ev.target.matches(":focus-visible")) whoShow(at(ev)); });
  addEventListener("click", ev => { if (ev.pointerType !== "mouse") tap = true, whoShow(ev.target.closest("button") || at(ev) === wn ? "" : at(ev)); }); addEventListener("scroll", () => { if (wn) whoShow(wn); }, true); addEventListener("keydown", ev => { if (ev.key === "Escape") whoShow(""); }); }
// a new level while you are in the queue or a party: the others see it too
let lvSent = "";
async function lvSync(){
  const m = P && P.mine && [...P.mine.mem].find(m => m.me), c = m && mineHere().find(c => c.name === m.n), k = c && P.mine.id + c.level; if (!c || busy || c.level === m.lv || k === lvSent) return; lvSent = k;
  let r = null; const w = world; try { r = await api("/party", {world: w, op: "lv", name: c.name, lv: c.level}); } catch(e){} if (r && r.ok && w === world){ turn++; P = r; draw(); }
}
// what the bot can do, until you close it. On the test site also before there is a bot
let botShut = false; try { botShut = localStorage.getItem("partyfinder.discord") === "0"; } catch(e){}
for (const [id, to, v] of [["botX", "botOpen", "0"], ["botOpen", "botX", "1"]]) $(id).addEventListener("click", () => { botShut = v === "0"; try { localStorage.setItem("partyfinder.discord", v); } catch(e){} drawBot(); $(to).focus(); });
$("botTab").addEventListener("click", ev => { const b = ev.target.closest("[data-b]"); if (b){ seg("botTab", x => x === b); $("bot").querySelectorAll("[data-bp]").forEach(x => x.hidden = x.dataset.bp !== b.dataset.b); } });
function drawBot(){ const id = P && P.bot, a = $("botAdd"), no = !P || !id && /(^|\.)damagecheck\.it$/.test(location.hostname); $("bot").hidden = no || botShut; $("botOpen").hidden = no || !botShut;
  if (id) a.href = "https://discord.com/oauth2/authorize?client_id=" + encodeURIComponent(id); a.textContent = id ? "Invite to Discord" : "The bot is not online yet"; a.setAttribute("aria-disabled", !id); }
const draw = () => { drawStack(); lvSync(); if (document.activeElement !== $("char")) drawForm(); drawMine(); drawList(); if (wn) whoShow(wn); if (dkind === "pick") drawQ(); if (dkind === "char") drawChar(); drawBot(); if (waits()) watch(); };

/* ---------- news: in the tab's title, and as a notification when this page isn't in front ---------- */
function news(){
  const p = P.mine, iv = (P.invites || [])[0], now = !p ? {inv: (iv || {}).id} : {id: p.id, what: p.what, n: p.mem.length, full: !!p.full, on: p.on, asked: !!p.asked, ask: p.ask.length, q: queued(p), inv: (iv || {}).id}, old = seen; seen = now; document.title = now.inv ? "You are invited!" : p ? p.lead && p.ask.length ? `${p.ask[p.ask.length - 1].n} wants to join` : now.q ? "In the queue" : p.on && p.full ? "Your party is playing" : p.full ? "Complete! Your party" : `${p.mem.length}/${p.size} in your party` : "Party finder for MapleStory Classic World";
  windows(); if (!old || !D) return; const say = !p && old.id ? P.kicked ? "You were removed from the party" : "You are no longer in the party. It ended, or the leader closed it." : now.inv && now.inv !== old.inv ? `${iv.mem[0].n} invites you to a party` : !p ? "" : p.id !== old.id ? old.q ? "You are in a party now" : "" : p.on && !old.on ? "Your party starts now!" : p.full && !old.full ? "Your party is complete: " + p.mem.map(m => m.n).join(", ") : old.asked && !p.asked ? "You are in!" : p.ask.length > old.ask ? `${p.ask[p.ask.length - 1].n} wants to join` : p.mem.length > old.n ? `${p.mem[p.mem.length - 1].n} joined your party` : p.what !== old.what ? "Your party goes to another place now" : "";
  if (say && !document.hidden && !/ (wants to join|invites you to a party|removed from the party)$/.test(say)) toast(esc(say));
  if (say && document.hidden && window.Notification && Notification.permission === "granted") try { const n = new Notification(p ? title(p) : "Party finder", {body: say, tag: "party"}); n.onclick = () => { focus(); n.close(); }; } catch (e) {}
}
let turn = 0;
async function load(){ const w = world, t = ++turn; let r = null; try { r = await api("/party?world=" + w); } catch (e) {} if (w !== world || t !== turn) return; failed = !(r && r.ok);
  if (!failed){ P = r; news(); } draw(); }
async function act(b, err){
  if (busy) return; busy = true; $("err").textContent = $("lerr").textContent = ""; const c = me(); if (window.Notification && Notification.permission === "default" && ["queue", "make", "join"].includes(b.op)) Notification.requestPermission().catch(() => {});   // the browser asks once; without it the title still tells
  let r = {}; try { r = await api("/party", {world, name: c && c.name, lv: c && c.level, dm: !!(P && P.bot) && $("dm").checked, ...b}); } catch (e) {} busy = false; turn++;
  if (r.ok){ P = r; seen = null; news(); const q = queued(P.mine); if (["queue", "make", "join", "accept", "open"].includes(b.op)) tab = q ? "queue" : "open";   // in the queue: you see yourself stand there
    draw(); if (["queue", "make", "join"].includes(b.op)) $("tab").scrollIntoView({block: "nearest"}); return true; }
  draw(); const el = $(err) || $("lerr"); el.textContent = r.st === 401 ? "Log in again first." : r.error || "That didn't work. Try again in a moment.";
}
const pickOne = () => `Pick a ${kind === "boss" ? "boss" : "map"} first.`;
const login = () => location.href = W + "/login?return=" + encodeURIComponent(location.origin + location.pathname);
$("form").addEventListener("submit", ev => { ev.preventDefault(); if (!token()) return login(); if (!what && kind !== "any"){ $("err").textContent = pickOne(); return; } act({op: "queue", kind, what, run: kind === "pq" ? runs($("runs")) : []}, "err"); });
$("form").addEventListener("change", ev => { $("err").textContent = ""; if (ev.target.name === "what") what = ev.target.value; if (ev.target.id === "pf-char") drawPick(); drawForm(); drawList(); });
$("q").addEventListener("input", drawPick); $("fit").addEventListener("change", drawList);
box.addEventListener("click", async ev => { const b = ev.target.closest("button"); if (!b){ const li = ev.target.closest(".pf-you li"); if (li) li.classList.toggle("pf-tap"); return; }   // a phone has no mouse over: a tap on the player shows Flag and Kick
  const d = b.dataset;
  if (d.mi) return winOpen("map", d.mi, b); if (d.sel){ what = d.sel; $("err").textContent = ""; drawPick(); drawForm(); return drawList(); }   // the mouse on a map (Niels): left what there is to know, right the choice
  if (d.k){ kind = d.k; what = $("err").textContent = ""; drawPick(); drawForm(); } else if (d.s !== undefined){ show = d.s; drawList(); } else if (d.t){ tab = d.t; drawList(); }
  else if ("pmap" in d) mapOpen(); else if ("pick" in d) pickAsk(d.pick); else if (d.inv) act({op: "invite", n: d.inv}, "lerr"); else if ("seek" in d) act({op: "seek", on: !!d.seek}, "lerr");
  else if ("scan" in d){ $$("btnNewScan").click(); }
  else if (d.join){ if (!token()) return login(); if (!me()){ $("lerr").textContent = `You need a scanned character in ${WN[world]} first. Press New scan at the top.`; return; } act({op: "join", id: d.join}, "lerr"); }
  else if (d.close) act({op: "close", id: d.close}, "lerr"); else if (d.op) act({op: d.op, n: d.n, id: d.id}, $("mine").contains(b) || $("own").contains(b) ? "merr" : "lerr");
  else if (d.copy){ const t = b.textContent; try { await navigator.clipboard.writeText(d.copy); b.textContent = "Copied"; } catch (e) { b.textContent = "Couldn't copy"; } setTimeout(() => b.textContent = t, 1500); }
  else if (d.rep) reportAsk(d.rep); else if (d.char) charAsk(d.char); else if ("edit" in d) settings(P.mine); else if (b.id === "pf-make"){ if (!what){ $("err").textContent = pickOne(); return; } $("err").textContent = ""; settings(); }
  else if ("start" in d) startAsk(); else if ("stop" in d) stopAsk(d.stop); });

/* ---------- the windows: settings of a party, its start, and whether it still goes on ---------- */
const ASK = 9e5, GS_TIP = "<b>Gear score</b><br>One number for how strong a character is: the damage it does per second × its chance to hit, averaged over seven monsters from Snail to Wild Kargo.<br><br>It comes from the scanned stats and weapon and the best skill for the level, without potions or buffs, and is evened out per job: the same quality of gear gives every job about the same score.";   // ASK = PARTY_ASK in the Worker
const dbox = document.createElement("div"); dbox.className = "modal pf"; dbox.id = "pf-dlg"; dbox.setAttribute("role", "dialog"); dbox.setAttribute("aria-modal", "true"); dbox.setAttribute("aria-labelledby", "pf-dlgT"); document.body.appendChild(dbox);
let dkind = ""; const dshut = () => { dbox.classList.remove("open"); dkind = ""; };
function dlg(k, head, html, wide){ dkind = k; dbox.innerHTML = `<form class="panel${wide ? " pf-wide" : ""}" novalidate><div class="mhead"><h3 id="pf-dlgT">${head}</h3><button type="button" class="btn small" data-x style="margin-left:auto">✕ Close</button></div>${html}<p class="pf-err" id="pf-derr" role="alert"></p></form>`; dbox.classList.add("open"); }
const num = id => +$(id).value || null, two = n => String(n).padStart(2, "0"), local = t => { const d = new Date(t); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`; };
// the settings of the last party on this device, for the next one; not its planned start
function lastSet(){ try { return JSON.parse(localStorage.getItem("partyfinder.last")); } catch(e){ return null; } }
function settings(p){   // p = your party; without it: a new one for what is picked in the form
  const c = me(), k = p ? p.kind : kind, w = p ? p.what : what, pq = k === "pq" && D.pq[w], last = p ? null : lastSet(), v = p || {lv: [1, D.cap], jobs: [], size: 4, auto: false, note: "", msg: "", ...last, ...(pq && runs($("runs")).length ? {run: runs($("runs"))} : {})}, grp = [["Beginner", ["beginner"]], ["Warrior", ["warrior", "fighter", "page", "spearman"]], ["Magician", ["magician", "fpwizard", "ilwizard", "cleric"]], ["Bowman", ["bowman", "hunter", "crossbowman"]], ["Thief", ["thief", "assassin", "bandit"]]];
  dlg("set", p ? "Change your party" : "Make a party", `<p class="pf-muted">${esc(title({kind: k, what: w}))}${c && !p ? `, with ${esc(c.name)}` : ""}${last ? ". Filled in as last time." : ""}</p><div class="pf-sets">
    <section><h4>Who can join</h4><div class="pf-row"><div class="pf-f"><label for="pf-lvMin">Level from</label><input class="txt" id="pf-lvMin" type="number" min="${pq ? pq.lv : 1}" max="${D.cap}" inputmode="numeric" value="${Math.max(pq ? pq.lv : 1, v.lv[0])}"></div><div class="pf-f"><label for="pf-lvMax">Level to</label><input class="txt" id="pf-lvMax" type="number" min="1" max="${D.cap}" inputmode="numeric" value="${Math.max(pq ? pq.lv : 1, Math.min(D.cap, v.lv[1]))}"></div>
      ${pq ? "" : `<div class="pf-f"><label for="pf-size">Players</label><select id="pf-size">${[2, 3, 4, 5, 6].map(n => `<option ${n === v.size ? "selected" : ""} ${p && n < p.mem.length ? "disabled" : ""}>${n}</option>`).join("")}</select></div>`}<div class="pf-f"><label for="pf-score" style="white-space:nowrap">Gear score <span class="pf-q" tabindex="0" data-tip="${esc(GS_TIP)}" aria-label="What is gear score?">?</span></label><input class="txt" id="pf-score" type="number" min="0" inputmode="numeric" placeholder="Any" value="${v.sc || ""}"></div></div>
      <fieldset><legend>Jobs <button type="button" class="btn small" data-jobs="1">All</button> <button type="button" class="btn small" data-jobs="">Nothing</button> <small class="pf-muted">Tick none to welcome everyone</small></legend><div class="pf-jobs" id="pf-jobs">${grp.map(([, L]) => `<div>${L.map(j => `<label class="pf-ck"><input type="checkbox" value="${j}" ${v.jobs.includes(j) ? "checked" : ""}>${JOBS[j]}</label>`).join("")}</div>`).join("")}</div></fieldset>
      <fieldset><legend>Looking for: <small class="pf-muted">Drag a job to a place, or click it. That place is only for that job</small></legend><div class="pf-lf" id="pf-lf">${Object.keys(JOBS).map(j => `<button type="button" draggable="true" class="lf-${j}" data-tag="${j}">${JOBS[j]}</button>`).join("")}</div><ol class="pf-pl" id="pf-pl"></ol></fieldset>${pq ? runBox(v.run, "Kind of run") : ""}</section>
    <section><h4>How they join</h4><div class="pf-ways"><label class="pf-opt"><input type="radio" name="pf-auto" value="" ${v.auto ? "" : "checked"}><i>🔒</i><span><b>Closed party</b><small>You approve everyone who asks to join.</small></span></label><label class="pf-opt"><input type="radio" name="pf-auto" value="1" ${v.auto ? "checked" : ""}><i>🔓</i><span><b>Open party</b><small>Whoever fits is in at once, also from the queue.</small></span></label></div>
      <div class="pf-f"><label for="pf-vc">🔊 Voice chat invite</label><input class="txt" id="pf-vc" inputmode="url" maxlength="120" placeholder="https://discord.gg/…" value="${esc(v.vc || "")}" aria-describedby="pf-vcH"><p class="pf-muted" id="pf-vcH">Only players who are in your party see this link.</p></div>
      <label class="pf-ck"><input type="checkbox" id="pf-voice" ${v.voice ? "checked" : ""}>We use voice chat</label></section>
    <section><h4>Where and when</h4><div class="pf-row"><div class="pf-f"><label for="pf-ch">Channel</label><input class="txt" id="pf-ch" type="number" min="1" max="60" inputmode="numeric" placeholder="Any" value="${v.ch || ""}"></div><div class="pf-f" style="grid-column:span 2"><label for="pf-at">Planned start</label><input class="txt" id="pf-at" type="datetime-local" value="${v.at ? local(v.at) : ""}"></div></div><p class="pf-muted">Leave the start empty to begin as soon as you can.</p></section>
    <section><h4>Title and instructions</h4><div class="pf-f"><label for="pf-note">Title of your party</label><input class="txt" id="pf-note" maxlength="120" placeholder="Two runs, bring potions" value="${esc(v.note)}"></div><div class="pf-f"><label for="pf-msg">Party instructions</label><textarea class="txt" id="pf-msg" maxlength="200" rows="2" placeholder="Stand on the top left platform and jump">${esc(v.msg || "")}</textarea></div></section>
  </div>${p ? "" : `<div id="pf-ts" class="pf-ts"></div>`}<div class="pf-acts pf-end"><button type="button" class="btn" data-x>Cancel</button><button class="btn primary"${p ? "" : " disabled"}>${p ? "Save" : "Make party"}</button></div>`, true); if (!p) tsAsk("Making a party doesn't work right now. Try again in a moment.");
  dbox.querySelector(".panel").dataset.k = JSON.stringify(p ? {op: "edit"} : {op: "make", kind: k, what: w});
  const pl = v.pl || [], left = p ? p.left : pl, L = [...left]; plMem = p ? p.mem : [{n: c ? c.name : "You", job: c && c.job}]; plMax = pq ? pq.size : 6; plKept = pl.filter(j => { const i = L.indexOf(j); if (i < 0) return true; L.splice(i, 1); }); plOn = Array.from({length: 6}, (_, i) => left[i - plMem.length] || ""); drawPl();
}
// the places of the party you set up: who is in it already, and the job you keep each free place for. plKept: the jobs of places that are taken now, for when that player leaves
let plMem = [], plOn = [], plKept = [], plMax = 6, plDrag = null; const plSize = () => $("size") ? +$("size").value : plMax;
function drawPl(){ $("pl").innerHTML = plOn.slice(0, plMax).map((j, i) => { const m = plMem[i], off = i >= plSize(); return m ? `<li class="on"><b>${esc(m.n)}</b><small>${i ? "Member" : "Leader"}</small></li>` : `<li data-pl="${i}"${off ? ' class="off"' : ""}>${j && !off ? `<button type="button" draggable="true" class="lf-${j}" data-untag="${i}" aria-label="Take ${JOBS[j]} off place ${i + 1}">${JOBS[j]} <i aria-hidden="true">✕</i></button>` : `<small>${off ? "Closed" : "Any job"}</small>`}</li>`; }).join(""); }
function plSet(i, j){ if (i >= plSize()) $("size").value = i + 1; plOn[i] = j; drawPl(); }   // a job on a closed place opens it
dbox.addEventListener("dragstart", ev => { const b = ev.target.closest && ev.target.closest("[data-tag],[data-untag]"); if (!b) return; const from = b.dataset.untag; plDrag = {j: b.dataset.tag || plOn[from], from}; ev.dataTransfer.setData("text/plain", JOBS[plDrag.j]); $("pl").classList.add("drag"); });
dbox.addEventListener("dragend", () => { plDrag = null; if ($("pl")) $("pl").classList.remove("drag"); });
for (const k of ["dragover", "drop"]) dbox.addEventListener(k, ev => { const el = plDrag && ev.target.closest("[data-pl]"); dbox.querySelectorAll(".pf-pl .over").forEach(x => x.classList.remove("over")); if (!el) return; ev.preventDefault(); if (k === "dragover") return el.classList.add("over"); const i = +el.dataset.pl, {j, from} = plDrag; if (from) plOn[from] = i < plSize() ? plOn[i] : ""; plSet(i, j); });
dbox.addEventListener("click", ev => { const t = ev.target.closest("[data-tag]"), u = ev.target.closest("[data-untag]"); if (u) plSet(+u.dataset.untag, ""); if (t){ const i = plOn.findIndex((j, i) => i >= plMem.length && i < plMax && (!j || i >= plSize())); if (i >= 0) plSet(i, t.dataset.tag); } });
const conf = () => ({run: runs(dbox), lvMin: num("lvMin"), lvMax: num("lvMax"), jobs: [...document.querySelectorAll("#pf-jobs :checked")].map(x => x.value), pl: [...plKept, ...plOn.slice(plMem.length, plSize()).filter(Boolean)], size: $("size") ? +$("size").value : null, score: num("score"), ch: num("ch"), at: $("at").value ? new Date($("at").value).getTime() : null, note: $("note").value, msg: $("msg").value, vc: $("vc").value, voice: $("voice").checked, auto: !!dbox.querySelector("[name=pf-auto]:checked").value});
// a free place: everyone in the queue, first only who meets the requirements
let slotJ = "";   // the job of the place you clicked: who you invite there gets that place, whatever their job is (Niels)
function pickAsk(j){ slotJ = j; dlg("pick", j ? `Invite a player for the ${JOBS[j]} place` : "Invite a player", `<label class="pf-sw">Meets my requirements<input type="checkbox" role="switch" id="pf-meet" checked></label><ul class="pf-slots pf-queue" id="pf-qlist"></ul>`); drawQ(); }
function drawQ(){ const el = $("qlist"), p = P && P.mine; if (!canInv()) return dshut(); const Q = (P.queue || []).slice().sort((a, b) => a.t - b.t), L = $("meet").checked ? Q.filter(q => !whyQ(p, q) && (!slotJ || base(q.mem[0].job) === slotJ)) : Q;
  const h = L.map(qRow).join("") || `<li>${Q.length ? `Nobody in the queue meets your requirements. Switch it off to see all ${Q.length}.` : `Nobody in the queue in ${WN[world]} right now. Press Search players: then who queues later is invited by itself.`}</li>`; if (el._h !== h) el.innerHTML = el._h = h; }
dbox.addEventListener("change", ev => { if (ev.target.id === "pf-meet") drawQ(); if (ev.target.id === "pf-size") drawPl(); });
function startAsk(){ const p = P.mine; dlg("go", "Start your party", `<p>Everyone in your party gets this in a window: go to <b>${esc(title(p))}</b>, the channel and your message.${p.full ? "" : " The search stops: nobody can join any more, and your party moves to the active parties."}</p><div class="pf-f"><label for="pf-ch">Channel</label><input class="txt" id="pf-ch" type="number" min="1" max="60" inputmode="numeric" placeholder="Any" value="${p.ch || ""}"></div><div class="pf-f"><label for="pf-msg">Party instructions</label><textarea class="txt" id="pf-msg" maxlength="200" rows="3" placeholder="Stand on the top left platform and jump">${esc(p.msg || "")}</textarea></div><div class="pf-acts pf-end"><button class="btn primary">Start with ${p.mem.length}</button></div>`); }
function stopAsk(k){ dlg("stop", "Stop this party?", `<p>It ends for everyone in it.</p><div class="pf-acts pf-end"><button type="button" class="btn" data-x>Go on playing</button><button class="btn primary">${k ? "Stop, and make a new one" : "Stop the party"}</button></div>`); dbox.querySelector(".panel").dataset.k = k; }
// the leader flags a player: always with a reason, behind Cloudflare's spam filter, which is only loaded here. An admin judges it
let tsId = null, cwn = "";
// a name of who went away opens their character in a window, to invite them back; flagging is the small button there (Niels)
function charAsk(n){ cwn = n; dlg("char", "Was in your party", `<div id="pf-cw"></div>`); drawChar(); }
function drawChar(){
  const p = P.mine, m = p && (p.went || []).find(m => m.n === cwn), el = $("cw"); if (!m) return dshut();
  const i = p.inv.find(i => i.n === m.n), room = p.mem.length < p.size, h = `${whoHtml(m, false, () => { if (dkind === "char") drawChar(); })}${i || !room ? `<p class="pf-muted">${i ? i.no ? `${esc(m.n)} said no.` : `${esc(m.n)} is invited. They see it on this page.` : "Your party has no free place right now."}</p>` : ""}<div class="pf-acts pf-end"><button type="button" class="btn small" data-rep="${esc(m.n)}">Flag</button><button type="button" class="btn primary" data-inv="${esc(m.n)}" ${i || !room ? "disabled" : ""}>${i && !i.no ? "Invited" : "Invite"}</button></div>`;
  if (el._h !== h) el.innerHTML = el._h = h;
}
async function reportAsk(n){
  dlg("report", `Flag ${esc(n)}`, `<div class="pf-f"><label for="pf-why">Reason</label><textarea class="txt" id="pf-why" minlength="5" maxlength="1000" rows="4" placeholder="Tell what this player did, and when"></textarea></div><p class="pf-muted">An admin reads your reason and decides. ${esc(n)} doesn't see it. <b>Flag somebody falsely and you can be banned yourself.</b></p><div id="pf-ts" class="pf-ts"></div><div class="pf-acts pf-end"><button type="button" class="btn" data-x>Cancel</button><button class="btn primary" disabled>Flag player</button></div>`);
  dbox.querySelector(".panel").dataset.k = n; $("why").focus(); await tsAsk("Flagging doesn't work right now. Try again in a moment.");
}
// Cloudflare's spam filter in a window: its main button works once the filter says yes
async function tsAsk(no){
  const f = dbox.querySelector(".panel"), on = () => f.isConnected; tsId = null;
  try { const r = await api("/party", {world, op: "report"}); if (!r.ok) throw 0; await __dcTs.load(); if (on()) tsId = __dcTs.draw("#pf-ts", r.sitekey, ok => { if (on()) f.querySelector(".btn.primary").disabled = !ok; }); } catch(e){ if (on()) $("derr").textContent = no; }
}
async function reportSend(n){
  const why = $("why").value.trim(), b = dbox.querySelector(".btn.primary"); if (why.length < 5){ $("derr").textContent = "Write down the reason first."; $("why").focus(); return; }
  b.disabled = true; let r = {}; try { r = await api("/party", {world, op: "report", n, why, token: turnstile.getResponse(tsId)}); } catch(e){} if (r.ok){ toast("Player flagged. An admin looks at it."); return true; }
  if (dkind !== "report") return; turnstile.reset(tsId); $("derr").textContent = r.error || "Not sent. Try again in a moment.";   // a proof works once; the new one switches Send on again
}
async function setSend(b){
  const made = b.op === "make", ok = await act({...b, ...conf(), ...(made ? {token: turnstile.getResponse(tsId)} : {})}, "derr"); if (!ok && made && dkind === "set"){ dbox.querySelector(".btn.primary").disabled = true; turnstile.reset(tsId); } return ok;   // a proof works once
}
dbox.addEventListener("submit", async ev => { ev.preventDefault(); const k = dkind, f = dbox.querySelector(".panel").dataset.k, done = k === "set" ? await setSend(JSON.parse(f)) : k === "go" ? await act({op: "go", ch: num("ch"), msg: $("msg").value}, "derr") : k === "stop" ? await act({op: "close"}, "derr") : k === "still" ? await act({op: "keep"}, "derr") : k === "kicked" ? await act({op: "queue", ...JSON.parse(f)}, "derr") : k === "report" ? await reportSend(f) : k !== "pick";
  if (!done) return; if (k === "set" && P.mine) try { const {lv, jobs, pl, size, auto, note, msg, sc, ch, vc, voice, run} = P.mine; localStorage.setItem("partyfinder.last", JSON.stringify({lv, jobs, pl, size, auto, note, msg, sc, ch, vc, voice, run})); } catch(e){} dshut(); if (k === "go") $("own").scrollIntoView({block: "nearest"}); if (k === "stop" && f){ kind = "map"; what = ""; drawPick(); drawForm(); $("find").scrollIntoView({block: "nearest"}); } });
dbox.addEventListener("click", ev => { if (ev.target === dbox && !["set", "report"].includes(dkind) || ev.target.closest("[data-x]")) dshut(); const jb = ev.target.closest("[data-jobs]"); if (jb) document.querySelectorAll("#pf-jobs input").forEach(x => x.checked = !!jb.dataset.jobs); if (ev.target.closest("[data-halt]")) stopAsk(""); const i = ev.target.closest("[data-inv]"); if (i) act({op: "invite", n: i.dataset.inv, j: dkind === "pick" ? slotJ : ""}, "derr"); const f = ev.target.closest("[data-rep]"); if (f) reportAsk(f.dataset.rep); });
// what everyone gets to see by itself: where to go when the leader presses Start, and after two hours whether the party still goes on. Once per start and per two hours, on this device
function windows(){
  const p = P.mine, once = k => { const at = "partyfinder." + k[0]; try { if (localStorage.getItem(at) === k) return false; localStorage.setItem(at, k); } catch(e){} return true; };
  const K = P.kicked; if (dkind === "kicked" && p) dshut();
  if (K && D && !p && (!dkind || ["pick", "go", "went", "stop", "still"].includes(dkind)) && once("k" + K.t)){ dlg("kicked", "You were kicked from the party", `<div class="pf-go">${pic(K)}<div><b>${esc(title(K))}</b><p>Do you want to queue again for the same ${K.kind === "pq" ? "party quest" : K.kind === "boss" ? "boss" : "map"}?</p></div></div><div class="pf-acts pf-end"><button type="button" class="btn" data-x>No thanks</button><button class="btn primary">Queue again</button></div>`); dbox.querySelector(".panel").dataset.k = JSON.stringify({name: K.n, kind: K.kind, what: K.what, run: K.run}); }
  if (!p || p.asked){ if (["pick", "go", "went", "stop", "still"].includes(dkind)) dshut(); return; } if (!D || dkind && dkind !== "went" && dkind !== "still") return;
  if (ending(p)){ const [head, end, go] = still(p); if (once("s" + p.id + p.til)) dlg("still", head, `<p>${end} ${clock(p.til)}.</p><div class="pf-acts pf-end">${p.lead && !queued(p) ? `<button type="button" class="btn" data-halt>Stop the party</button>` : ""}<button class="btn primary">${go}</button></div>`); return; }
  if (dkind === "still") dshut(); if (!p.on || !p.full) return; const k = "g" + p.id + p.on; if (p.lead) once(k); else if (once(k)) dlg("went", "Your party starts now!", `<div class="pf-go">${pic(p)}<div><b>${esc(title(p))}</b><p>${spot(p) ? esc(spot(p)) + ". " : ""}${p.ch ? `Channel ${p.ch}` : p.kind === "pq" && D.pq[p.what] ? `Channel ${D.pq[p.what].ch[world]}` : "Any channel, ask your party"}</p></div></div>${p.msg ? `<p class="pf-say"><b>${esc(p.mem[0].n)}:</b> ${esc(p.msg)}</p>` : ""}${p.vc ? `<a class="btn primary pf-vc" href="${esc(p.vc)}" target="_blank" rel="noopener noreferrer">🔊 Join the voice chat</a>` : ""}<div class="pf-acts pf-end"><button class="btn${p.vc ? "" : " primary"}">On my way</button></div>`);
}

/* ---------- the map of your party in a window: all maps with what the site knows of them, and the leader's party moves there at once ---------- */
let at = null, look = "map"; const mbox = document.createElement("div"); mbox.className = "modal pf"; mbox.id = "pf-mapM"; mbox.setAttribute("role", "dialog"); mbox.setAttribute("aria-modal", "true"); mbox.setAttribute("aria-labelledby", "pf-mapT");
mbox.innerHTML = `<div class="panel pf-maps"><div class="mhead"><h3 id="pf-mapT"></h3><button type="button" class="btn small" data-x style="margin-left:auto">✕ Close</button></div>
  <div class="pf-mtop"><input class="txt" id="pf-mq" type="search" autocomplete="off" placeholder="Search a map, town or monster" aria-label="Search a map, town or monster"><div class="seg" id="pf-look" role="group" aria-label="Show"><button type="button" data-l="map">Maps</button><button type="button" data-l="pq">Party quests</button><button type="button" data-l="boss">Bosses</button></div></div>
  <div class="pf-mcols"><div class="pf-mlist" id="pf-mlist"></div><div class="pf-minfo dwin" id="pf-minfo" aria-live="polite"></div></div></div>`; document.body.appendChild(mbox); document.addEventListener("keydown", ev => { if (ev.key === "Escape") setTimeout(() => { if (!dbox.classList.contains("open")) dkind = ""; }); });
const shut = () => mbox.classList.remove("open");
function mapOpen(){ const p = P && P.mine; if (!p || !D) return; look = p.kind; at = p.what; $("mq").value = ""; $("mq").placeholder = p.kind === "boss" ? "Search a boss" : "Search a map, town or monster"; $("mapT").textContent = p.lead ? "Where does your party go?" : "Where your party goes"; mbox.classList.add("open"); mbox.classList.remove("pf-one"); drawMaps(); if (p.lead && matchMedia("(pointer:fine)").matches) $("mq").focus(); mapData().then(mapInfo); }
function drawMaps(){
  const q = $("mq").value.trim().toLowerCase(), lv = (P.mine.mem.find(m => m.me) || P.mine.mem[0]).lv; $("look").hidden = P.mine.kind === "boss"; if ($("look").hidden) look = "boss"; seg("look", b => b.dataset.l === look); let L;   // a boss party only goes to maps with a boss (Niels)
  if (look === "pq") L = Object.entries(D.pq).filter(([, p]) => p.name.toLowerCase().includes(q)).map(([k, p]) => ({k, n:p.name, img:p.pic, t:`Level ${p.lv} and up, ${p.size} players`}));
  else if (look === "boss") L = Object.entries(D.boss).filter(([, b]) => b[1].toLowerCase().includes(q)).sort((a, b) => a[1][2] - b[1][2]).map(([k, [, n, lv]]) => ({k, n, img:k, t:`Level ${lv}. ${D.maps[k][0]}`}));
  else L = Object.keys(D.maps).map(k => { const [n, street] = MAP_NAMES[k] || [D.maps[k][0], ""], m = mapMobs(k), tot = m.reduce((t, x) => t + x.n, 0), xr = mapExpRate({map:n, street, id:k}); return {k, n, street, m, tot, xr, lv:tot ? m.reduce((t, x) => t + x.n * x.e.level, 0) / tot : 999, img:k}; })
    .filter(r => !q || q.split(/\s+/).every(w => [r.n, r.street, mapArea(r.k), ...r.m.map(x => x.e.name)].some(t => t.toLowerCase().includes(w)))).sort((a, b) => q ? b.n.toLowerCase().startsWith(q) - a.n.toLowerCase().startsWith(q) || a.n.localeCompare(b.n) : (b.k === P.mine.what) - (a.k === P.mine.what) || Math.abs(a.lv - lv) - Math.abs(b.lv - lv))
    .map(r => { const l = r.m.map(x => x.e.level), lo = Math.min(...l), hi = Math.max(...l); return {...r, t:`${mapArea(r.k) || r.street}, ${r.tot} spawns${r.xr ? `, ${fmtMz(r.xr.exp)} EXP/hr` : ""}`, l:l.length ? `Lv ${lo === hi ? lo : `${lo}–${hi}`}` : "", who:r.m.slice(0, 3).map(x => x.e.name).join(", ") + (r.m.length > 3 ? ` +${r.m.length - 3}` : "")}; });
  $("mlist").innerHTML = L.map(r => `<button type="button" class="pf-opt${r.k === at ? " pf-on" : ""}" data-at="${r.k}" aria-pressed="${r.k === at}"><img class="pf-pic" src="maps/small/${r.img}.webp" alt="" loading="lazy"><span><b>${esc(r.n)}${r.k === P.mine.what ? ' <i class="pf-now">Now</i>' : ""}</b><small>${esc(r.t)}</small>${r.who ? `<small><i class="lvpill">${r.l}</i> ${esc(r.who)}</small>` : ""}</span></button>`).join("") || `<p class="pf-muted">Nothing found with that name.</p>`; mapInfo();
}
function mapInfo(){
  const el = $("minfo"), p = P && P.mine; if (!p || !at) return void (el.innerHTML = ""); const pq = D.pq[at];
  const use = `<div class="pf-use"><button type="button" class="btn pf-back" data-b>Back to the list</button>${!p.lead ? `<p class="pf-muted">Only the leader can change the map.</p>` : at === p.what ? `<p class="pf-muted">Your party goes here now.</p>` : `<button type="button" class="btn primary" data-use>Go here with your party</button>`}<p class="pf-err" id="pf-uerr" role="alert"></p></div>`;
  el.innerHTML = use + (pq ? `<h3>${esc(pq.name)}</h3><img class="pf-big" src="maps/small/${pq.pic}.webp" alt=""><p>Level ${pq.lv} and up, ${pq.min < pq.size ? `${pq.min} or ${pq.size}` : pq.size} players. Starts at ${esc(pq.at)}, channel ${pq.ch[world]}.</p>` : mapHtml(at));
}
$("mq").addEventListener("input", drawMaps);
// before the site's own clicks on monsters and maps: in this window they search and pick
addEventListener("click", async ev => { if (!mbox.contains(ev.target)) return; const q = s => ev.target.closest(s); let b;
  if (ev.target === mbox || q("[data-x]")) return shut(); if (q("[data-b]")) return mbox.classList.remove("pf-one");
  if (b = q("[data-l]")){ look = b.dataset.l; return drawMaps(); }
  if (b = q("[data-at]")){ at = b.dataset.at; mbox.classList.add("pf-one"); $("mlist").querySelectorAll("[data-at]").forEach(x => { x.classList.toggle("pf-on", x === b); x.setAttribute("aria-pressed", x === b); }); $("minfo").scrollTop = 0; return mapInfo(); }
  if (q("[data-use]")){ if (await act({op:"what", kind:D.pq[at] ? "pq" : look === "boss" && D.boss[at] ? "boss" : "map", what:at}, "uerr")) shut(); return; }
  if (b = q("[data-jump],a[href]")){ ev.preventDefault(); ev.stopImmediatePropagation(); const id = b.dataset.jump, e = id && BYID.get(id), k = (b.getAttribute("href") || "").split("map-")[1]; if (e){ if (P.mine.kind === "boss") return; look = "map"; $("mq").value = e.name; mbox.classList.remove("pf-one"); drawMaps(); } else if (P.mine.kind === "boss" ? D.boss[k] : D.maps[k]){ at = k; drawMaps(); $("minfo").scrollTop = 0; } } }, true);

/* ---------- together with the rest of the site: its login, world, scans and character ---------- */
let tok = token(), sent = "", name = S.charName;
const pickChar = () => { const o = $("char") && [...$("char").options].find(o => o.value === S.charName); if (o && !o.selected){ o.selected = true; drawPick(); draw(); } };
// scanned before you logged in: sent once more, so the scan becomes yours
function claim(){ const n = S.charImported && S.charName, k = world + "/" + n; if (n && S.scanOf === cpId({world, name:n}) && token() && chars && k !== sent && !chars.some(c => c.world === world && c.name === n)){ sent = k; charSend(); } }
async function loadChars(){ if (!token()) return; try { const c = await api("/chars?mine=1"); if (c.ok) chars = c.chars; } catch (e) {} if (!chars){ chars = []; $("err").textContent = "Your characters didn't load. Reload the page."; } drawPick(); draw(); pickChar(); claim(); }
{ const post = window.__dcPost; if (post) window.__dcPost = async (path, b) => { const r = await post(path, b); if (path === "/scan" && r.ok) loadChars(); return r; }; }
window.__partySync = () => { lvSync();   // after every change on the site (renderAll) and of the login (auth.js)
  const w = WN[S.cozyWorld] ? S.cozyWorld : "windia", t = token();
  if (w !== world){ world = w; P = null; seen = null; link = null; shut(); $("list")._h = ""; $("list").innerHTML = `<div class="panel pf-skel"></div>`; drawPick(); draw(); load(); claim(); }
  if (t !== tok){ tok = t; chars = null; admin = false; seen = null; shut(); load(); loadChars(); }
  if (S.charName !== name){ name = S.charName; pickChar(); claim(); } };
setInterval(() => { if (!watching && !document.hidden || P && P.mine && !waits()) load(); }, 20e3);
// who looks at the page, and who is in the queue or a party that isn't playing yet: the Worker answers as soon as something changes (at most 3 seconds later, also in a tab at the back), or after 25 seconds
let watching = false; const waits = () => !!(P && P.v && (!document.hidden || P.mine && !(P.mine.on && P.mine.full) && token())), rest = ms => new Promise(r => setTimeout(r, ms));
async function watch(){
  if (watching) return; watching = true;
  while (waits()){ const t = turn, w = world, t0 = Date.now(); let r = null; try { r = await api(`/party?world=${w}&wait=${P.v}`); } catch(e){}
    if (r && r.ok && w === world && t === turn){ P = r; failed = false; news(); draw(); } await rest(r && r.ok ? Math.max(0, 1500 - Date.now() + t0) : 10e3); }
  watching = false;
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
$$("navCalc").dataset.tip = "<b><i class=mhome></i> Home</b><br>Your character, and every party you can join."; drawPick(); draw(); load();
fetch("party-finder/data.json").then(r => r.json()).then(j => { D = j; if (P) windows(); drawPick(); draw(); }).catch(() => { $("err").textContent = "The maps didn't load. Reload the page."; });
if (token()){ loadChars(); api("/me").then(m => { if (m.ok){ admin = m.admin; draw(); } }).catch(() => {}); }
})(id => document.getElementById("pf-" + id), (id, on) => document.querySelectorAll(`#pf-${id} button`).forEach(b => { b.classList.toggle("on", on(b)); b.setAttribute("aria-pressed", on(b)); }));
}
