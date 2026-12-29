/* ================= THE PARTY FINDER =================
   party-finder/ is this whole site on another address (party-finder/index.html loads it and sets window.__party): the same header, styles, character and pages. Only Home is different:
   under the character stands this instead of the tiles and lists, and style 1 is green. What it looks like is in party-finder/party.css.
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
          <div class="seg" id="pf-kind" role="group" aria-label="What for"><button type="button" data-k="pq">Party quest</button><button type="button" data-k="map">Training map</button></div>
          <div class="pf-f" id="pf-mapQ" style="margin-top:12px" hidden><label for="pf-q">Map or monster</label><input class="txt" id="pf-q" type="search" autocomplete="off" placeholder="Wild Boar"></div>
          <div class="pf-pick" id="pf-pick" role="radiogroup" aria-label="Party quest or map" style="margin-top:12px"></div>
        </div>
        <label class="pf-ck" id="pf-reqBox"><input type="checkbox" id="pf-req" aria-controls="pf-more">Set my own requirements</label>
        <div class="pf-more" id="pf-more" hidden>
          <div class="pf-two"><div class="pf-f"><label for="pf-lvMin">Level from</label><input class="txt" id="pf-lvMin" type="number" min="1" max="200" inputmode="numeric"></div><div class="pf-f"><label for="pf-lvMax">Level to</label><input class="txt" id="pf-lvMax" type="number" min="1" max="200" inputmode="numeric"></div></div>
          <fieldset><legend>Jobs</legend><p class="pf-muted">Tick none to welcome everyone.</p><div class="pf-jobs" id="pf-jobs"></div></fieldset>
          <div class="pf-two"><div class="pf-f" id="pf-sizeBox"><label for="pf-size">Players</label><select id="pf-size"><option>2</option><option>3</option><option selected>4</option><option>5</option><option>6</option></select></div><div class="pf-f"><label for="pf-score">Least gear score</label><input class="txt" id="pf-score" type="number" min="0" inputmode="numeric" placeholder="None"></div></div>
          <div class="pf-two" style="grid-template-columns:96px minmax(0,1fr)"><div class="pf-f"><label for="pf-ch">Channel</label><input class="txt" id="pf-ch" type="number" min="1" max="60" inputmode="numeric" placeholder="Any"></div><div class="pf-f"><label for="pf-at">Start</label><input class="txt" id="pf-at" type="datetime-local" aria-describedby="pf-atH"></div></div>
          <p class="pf-muted" id="pf-atH">Leave Start empty to begin as soon as you can.</p>
          <div class="pf-f"><label for="pf-note">Note</label><input class="txt" id="pf-note" maxlength="120" placeholder="Two runs, bring potions"></div>
          <div><label class="pf-ck"><input type="checkbox" id="pf-ask">I approve everyone who wants in</label><label class="pf-ck"><input type="checkbox" id="pf-voice">With voice chat</label></div>
        </div>
        <label class="pf-ck" id="pf-dmBox" hidden><input type="checkbox" id="pf-dm" checked>Message me on Discord when it’s ready</label>
        <p class="pf-err" id="pf-err" role="alert"></p>
        <div class="pf-acts"><button class="btn primary" id="pf-send" style="flex:1"></button><button type="button" class="btn" id="pf-cancel" hidden>Cancel</button></div>
        <p class="pf-muted" id="pf-how"></p>
      </form>
    </section>
  </div>
  <div>
    <div class="pf-top"><h2 id="pf-count">Open parties</h2>
      <label class="pf-ck" id="pf-fitBox"><input type="checkbox" id="pf-fit">Only ones I can join</label>
      <div class="seg" id="pf-show" role="group" aria-label="Show"><button type="button" data-s="">All</button><button type="button" data-s="pq">Party quests</button><button type="button" data-s="map">Maps</button></div></div>
    <p class="pf-err" id="pf-lerr" role="alert" style="margin-bottom:12px"></p>
    <div class="pf-list" id="pf-list" aria-live="polite"><div class="panel pf-skel"></div><div class="panel pf-skel"></div></div>
    <section class="panel pf-bot" id="pf-bot" hidden><h2>Party finder on your Discord server</h2>
      <ol><li>Add the bot to a server you manage.</li><li>Type <code>/party setup</code> and pick a channel. New parties are posted there, with a Join button.</li><li>Everyone can use <code>/party queue</code> to find a party without leaving Discord.</li></ol>
      <a class="btn" id="pf-botAdd" target="_blank" rel="noopener">Add to Discord</a></section>
  </div>
</div>`);
{ const b = document.querySelector("header .pxbrand"), t = b.nextElementSibling; t.textContent = "MS Classic Party Finder"; t.parentNode.setAttribute("aria-label", "party-finder, a part of damagecheck.it: home"); document.querySelector("header .logo").title = "MS Classic Party Finder";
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

let D = null, chars = null, admin = false, P = null, failed = false, editing = false, busy = false, seen = null;
let world = WN[S.cozyWorld] ? S.cozyWorld : "windia", kind = "pq", what = "", show = "", link = null;
{ const m = location.hash.match(/^#(windia|zenith)(?:\/([\w-]{8}))?$/); if (m){ S.cozyWorld = world = m[1]; link = m[2]; } }
const mineHere = () => (chars || []).filter(c => c.world === world && ["scan", "admin"].includes(c.lvBy) && !c.fault), me = () => { const L = mineHere(); return L.find(c => c.name === ($("char") || {}).value) || L[0] || null; };
const title = p => p.kind === "pq" ? (D.pq[p.what] || {}).name || "Party quest" : (D.maps[p.what] || ["Map"])[0], pic = p => `<img class="pf-pic" src="maps/small/${p.kind === "pq" ? (D.pq[p.what] || {}).pic : p.what}.webp" alt="" loading="lazy">`;
const who = (id) => ((D.maps[id] || [])[1] || []).map(m => `${m[1]} (${m[2]})`).join(", ");
const need = p => { const c = p.kind === "pq" && !p.ch ? (D.pq[p.what] || {ch: {}}).ch[world] : null; return [p.lv[1] < 200 ? `Level ${p.lv[0]} to ${p.lv[1]}` : `Level ${p.lv[0]} and up`, p.jobs.length && p.jobs.length < 15 ? p.jobs.map(jobN).join(", ") : "", p.sc ? `gear score ${p.sc.toLocaleString("en-US")} or more` : "", p.ch ? `channel ${p.ch}` : c ? `channel ${c}` : "", p.voice ? "voice chat" : ""].filter(Boolean).join(", ") + "."; };
const when = t => new Date(t).toLocaleString("en-GB", {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}), clock = t => new Date(t).toLocaleTimeString("en-GB", {hour: "2-digit", minute: "2-digit"});
const why = (p, c) => !c ? "" : c.level < p.lv[0] ? `Needs level ${p.lv[0]}` : c.level > p.lv[1] ? `Up to level ${p.lv[1]}` : p.jobs.length && !p.jobs.includes(base(c.job)) ? "Looking for other jobs" : p.sc && !(c.score >= p.sc && !(c.hide || []).includes("score")) ? `Needs gear score ${p.sc.toLocaleString("en-US")}` : "";
const man = (m, extra = "") => `<li class="${cls(m.job)}"><div><b>${esc(m.n)}${m.me ? " (you)" : ""}</b><span>Level ${+m.lv} ${esc(jobN(m.job))}</span></div>${extra}</li>`;

/* ---------- the left side: looking, or your party ---------- */
function drawPick(){
  seg("kind", b => b.dataset.k === kind); $("mapQ").hidden = kind !== "map"; if (!D) return;
  const c = me(), q = $("q").value.trim().toLowerCase(), lvOf = L => L.reduce((a, m) => a + m[2], 0) / L.length; let L;
  if (kind === "pq") L = Object.entries(D.pq).map(([k, p]) => [k, p.name, `Level ${p.lv} and up, ${p.min < p.size ? `${p.min} or ${p.size}` : p.size} players. ${p.at}, channel ${p.ch[world]}.`, p.pic]);
  else { L = Object.entries(D.maps).filter(([, [n, ms]]) => !q || (n + " " + ms.map(m => m[1]).join(" ")).toLowerCase().includes(q)); if (c && !q) L.sort((a, b) => Math.abs(lvOf(a[1][1]) - c.level) - Math.abs(lvOf(b[1][1]) - c.level));
    const on = L.find(x => x[0] === what); L = [...(on ? [on] : []), ...L.filter(x => x !== on)].slice(0, 5).map(([k, [n]]) => [k, n, who(k), k]); }
  if (!L.some(x => x[0] === what)) what = kind === "pq" ? L[0][0] : "";
  $("pick").innerHTML = L.map(([k, n, t, img]) => `<label class="pf-opt"><input type="radio" name="what" value="${k}" ${k === what ? "checked" : ""}><img class="pf-pic" src="maps/small/${img}.webp" alt=""><span><b>${esc(n)}</b><small>${esc(t)}</small></span></label>`).join("") || `<p class="pf-muted">No map or monster with that name.</p>`;
}
function drawForm(){
  const c = me(), inn = !!token(), own = $("req").checked || editing, L = mineHere(), old = $("char") && $("char").value;
  $("charBox").innerHTML = editing || !inn ? "" : !chars ? `<p class="pf-muted">Loading your characters</p>` : L.length ? `<label for="pf-char">Character</label><select id="pf-char">${L.map(x => `<option value="${esc(x.name)}" ${x.name === old ? "selected" : ""}>${esc(x.name)}, level ${+x.level} ${esc(jobN(x.job))}</option>`).join("")}</select>`
    : `<p>No scanned character in ${WN[world]} yet. Scan your stat window and it appears here.</p><p><button type="button" class="btn" data-scan>Scan a character</button></p>`;
  $("charBox").hidden = !$("charBox").innerHTML; $("what").hidden = $("reqBox").hidden = editing; $("more").hidden = !own; $("sizeBox").hidden = kind === "pq"; $("cancel").hidden = !editing; $("formT").textContent = editing ? "Change your party" : "Find a party"; $("dmBox").hidden = editing || !inn || !(P && P.bot);
  $("send").textContent = !inn ? "Log in with Discord" : editing ? "Save" : own ? "Make party" : "Queue"; $("send").disabled = busy || inn && !editing && !c;
  $("how").textContent = editing ? "Whoever is in your party stays in it." : !inn ? "Your Discord login on Damage Check works here too." : own ? "Your party is listed for everyone, and players who queue for it are added when they fit." : kind === "map" ? "You join a party that suits you, with players at most 10 levels away. None yet? Then the next ones are added to yours." : "You join a party that suits you. None yet? Then the next players are added to yours.";
}
function drawMine(){
  const p = P && P.mine, el = $("mine"); el.hidden = !p; $("find").hidden = !!p && !editing; if (!p || !D){ el._h = ""; return; }
  const free = p.size - p.mem.length, st = p.asked ? "The leader has your request. This page tells you when they say yes." : p.full ? `Ready! ${p.lead ? "Invite" : `${esc(p.mem[0].n)} invites`} everyone in the game${p.ch ? ` on channel ${p.ch}` : ""}.` : `Looking for ${free} more, until ${clock(p.til)}.`;
  const h = `<h2>${p.asked ? "You asked to join" : "Your party"}</h2><button type="button" class="pf-opt" data-pmap aria-haspopup="dialog">${pic(p)}<span><b>${esc(title(p))}</b><small>${esc(need(p))}</small><em>${p.lead ? "Change the map" : "See the map"}</em></span></button><p class="pf-state${p.full ? " pf-ready" : ""}">${st}</p>${p.at ? `<p>Starts ${when(p.at)}.</p>` : ""}${p.note ? `<p class="pf-note">${esc(p.note)}</p>` : ""}
    <ul class="pf-slots">${p.mem.map((m, i) => man(m, `${i ? "" : `<small class="pf-muted">Leader</small>`}${m.me ? "" : `<button type="button" class="btn small" data-copy="${esc(m.n)}">Copy name</button>`}${p.lead && !m.me ? `<button type="button" class="btn small" data-op="kick" data-n="${esc(m.n)}">Remove</button>` : ""}`)).join("")}${p.full ? "" : `<li class="pf-free">${free} ${free === 1 ? "place" : "places"} free</li>`}</ul>
    ${p.ask.length ? `<h3>Wants to join</h3><ul class="pf-slots">${p.ask.map(m => man(m, `<button type="button" class="btn primary small" data-op="yes" data-n="${esc(m.n)}">Let in</button><button type="button" class="btn small" data-op="kick" data-n="${esc(m.n)}">No</button>`)).join("")}</ul>` : ""}
    <p class="pf-err" id="pf-merr" role="alert"></p><div class="pf-acts">${p.lead && !p.full && p.mem.length >= p.min ? `<button type="button" class="btn primary" data-op="go">Start with ${p.mem.length}</button>` : ""}${p.lead && p.full && free ? `<button type="button" class="btn primary" data-op="open">Find another player</button>` : ""}
    ${p.lead && !p.full ? `<button type="button" class="btn" data-edit>Change</button><button type="button" class="btn" data-op="keep">Look 2 hours longer</button>` : ""}${p.full || p.asked ? "" : `<button type="button" class="btn" data-copy="${esc(location.origin + location.pathname + "#" + world + "/" + p.id)}">Copy link</button>`}<button type="button" class="btn" data-op="leave">${p.asked ? "Never mind" : "Leave"}</button></div>`;
  if (el._h !== h) el.innerHTML = el._h = h;
}
/* ---------- the right side: every open party ---------- */
function drawList(){
  seg("show", b => b.dataset.s === show);
  const c = me(), el = $("list"); $("fitBox").hidden = !c; if (failed && !P){ el._h = ""; el.innerHTML = `<div class="panel"><h3>The parties didn't load</h3><p class="pf-muted">Trying again in a few seconds.</p></div>`; return; } if (!P || !D) return;
  const all = P.list.filter(p => !show || p.kind === show), L = all.filter(p => !(c && $("fit").checked) || !why(p, c)).sort((a, b) => (b.id === link) - (a.id === link) || !!(c && why(a, c)) - !!(c && why(b, c)) || (a.at || 0) - (b.at || 0) || b.mem.length / b.size - a.mem.length / a.size || a.t - b.t), taken = !!P.mine;
  $("count").textContent = P.list.length ? `Open parties in ${WN[world]} (${P.list.length})` : `Open parties in ${WN[world]}`;
  const h = L.map(p => { const no = why(p, c); return `<article class="panel pf-party${p.id === link ? " pf-hit" : ""}">${pic(p)}<div class="pf-body"><div><h3>${esc(title(p))}</h3><p class="pf-muted">${esc(need(p))}${p.at ? ` Starts ${when(p.at)}.` : ""}</p></div>${p.note ? `<p class="pf-note">${esc(p.note)}</p>` : ""}
      <ul class="pf-slots">${p.mem.map(m => man(m)).join("")}${`<li class="pf-free">Free</li>`.repeat(p.size - p.mem.length)}</ul></div>
      <div class="pf-act">${no ? `<p class="pf-muted">${no}</p>` : taken ? "" : `<button type="button" class="btn primary" data-join="${p.id}">${p.auto ? "Join" : "Ask to join"}</button>`}${admin ? `<button type="button" class="btn" data-close="${p.id}">Take away</button>` : ""}</div></article>`; }).join("")
    || `<div class="panel"><h3>${P.list.length ? "Nothing here with these filters" : "No open parties right now"}</h3><p class="pf-muted">${P.list.length ? "Show all of them, or queue for what you want to do." : taken ? "Yours is shown on this page. New ones appear here by themselves." : "Queue for something and you're the first. The next players are added to your party."}</p></div>`;
  if (el._h !== h) el.innerHTML = el._h = h;
}
const draw = () => { if (document.activeElement !== $("char")) drawForm(); drawMine(); drawList(); $("bot").hidden = !(P && P.bot); if (P && P.bot) $("botAdd").href = "https://discord.com/oauth2/authorize?client_id=" + encodeURIComponent(P.bot); };

/* ---------- news: in the tab's title, and as a notification when this page isn't in front ---------- */
function news(){
  const p = P.mine, now = p && {id: p.id, what: p.what, n: p.mem.length, full: !!p.full, asked: !!p.asked, ask: p.ask.length}, old = seen; seen = now; document.title = p ? p.full ? "Ready! Your party" : `${p.mem.length}/${p.size} in your party` : "Party finder for MapleStory Classic World";
  if (!old || !D) return; const say = !p ? "You are no longer in the party. It ended, or the leader closed it." : p.id !== old.id ? "" : p.full && !old.full ? "Your party is ready: " + p.mem.map(m => m.n).join(", ") : old.asked && !p.asked ? "You are in!" : p.ask.length > old.ask ? `${p.ask[p.ask.length - 1].n} wants to join` : p.mem.length > old.n ? `${p.mem[p.mem.length - 1].n} joined your party` : p.what !== old.what ? "Your party goes to another place now" : "";
  if (say && document.hidden && window.Notification && Notification.permission === "granted") try { const n = new Notification(p ? title(p) : "Party finder", {body: say, tag: "party"}); n.onclick = () => { focus(); n.close(); }; } catch (e) {}
}
let turn = 0;
async function load(){ const w = world, t = ++turn; let r = null; try { r = await api("/party?world=" + w); } catch (e) {} if (w !== world || t !== turn) return; failed = !(r && r.ok);
  if (!failed){ P = r; news(); if (!P.mine || !P.mine.lead || P.mine.full) editing = false; } draw(); }
async function act(b, err){
  if (busy) return; busy = true; $("err").textContent = $("lerr").textContent = ""; const c = me(); if (window.Notification && Notification.permission === "default" && ["queue", "make", "join"].includes(b.op)) Notification.requestPermission().catch(() => {});   // the browser asks once; without it the title still tells
  let r = {}; try { r = await api("/party", {world, name: c && c.name, dm: !!(P && P.bot) && $("dm").checked, ...b}); } catch (e) {} busy = false; turn++;
  if (r.ok){ P = r; editing = false; if (["queue", "make", "join"].includes(b.op)) seen = null; news(); draw(); if (["queue", "make", "join"].includes(b.op)) $("mine").scrollIntoView({block: "nearest"}); return true; }
  draw(); const el = $(err) || $("lerr"); el.textContent = r.st === 401 ? "Log in again first." : r.error || "That didn't work. Try again in a moment.";
}
const login = () => location.href = W + "/login?return=" + encodeURIComponent(location.origin + location.pathname);
const num = id => +$(id).value || null, conf = () => ({lvMin: num("lvMin"), lvMax: num("lvMax"), jobs: [...document.querySelectorAll("#pf-jobs :checked")].map(x => x.value), size: +$("size").value, score: num("score"), ch: num("ch"), at: $("at").value ? new Date($("at").value).getTime() : null, note: $("note").value, voice: $("voice").checked, auto: !$("ask").checked});
$("jobs").innerHTML = Object.entries(JOBS).map(([k, n]) => `<label class="pf-ck"><input type="checkbox" value="${k}">${n}</label>`).join("");
$("form").addEventListener("submit", ev => { ev.preventDefault(); if (!token()) return login(); if (editing) return act({op: "edit", ...conf()}, "err"); if (!what){ $("err").textContent = "Pick a map first."; return; } act($("req").checked ? {op: "make", kind, what, ...conf()} : {op: "queue", kind, what}, "err"); });
$("form").addEventListener("change", ev => { if (ev.target.name === "what") what = ev.target.value; if (ev.target.id === "pf-char") drawPick(); drawForm(); drawList(); });
$("q").addEventListener("input", drawPick); $("fit").addEventListener("change", drawList);
box.addEventListener("click", async ev => { const b = ev.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.k){ kind = d.k; what = ""; drawPick(); drawForm(); } else if (d.s !== undefined){ show = d.s; drawList(); }
  else if ("pmap" in d) mapOpen();
  else if ("scan" in d){ $$("btnNewScan").click(); }
  else if (d.join){ if (!token()) return login(); if (!me()){ $("lerr").textContent = `You need a scanned character in ${WN[world]} first. Press New scan at the top.`; return; } act({op: "join", id: d.join}, "lerr"); }
  else if (d.close) act({op: "close", id: d.close}, "lerr"); else if (d.op) act({op: d.op, n: d.n}, "merr");
  else if (d.copy){ const t = b.textContent; try { await navigator.clipboard.writeText(d.copy); b.textContent = "Copied"; } catch (e) { b.textContent = "Couldn't copy"; } setTimeout(() => b.textContent = t, 1500); }
  else if ("edit" in d){ const p = P.mine, two = n => String(n).padStart(2, "0"), t = p.at && new Date(p.at); editing = true; kind = p.kind; what = p.what; $("lvMin").value = p.lv[0]; $("lvMax").value = p.lv[1]; $("size").value = p.size; $("score").value = p.sc || ""; $("ch").value = p.ch || ""; $("note").value = p.note; $("voice").checked = p.voice; $("ask").checked = !p.auto;
    $("at").value = t ? `${t.getFullYear()}-${two(t.getMonth() + 1)}-${two(t.getDate())}T${two(t.getHours())}:${two(t.getMinutes())}` : ""; document.querySelectorAll("#pf-jobs input").forEach(x => x.checked = p.jobs.includes(x.value)); draw(); $("find").scrollIntoView({block: "nearest"}); }
  else if (b.id === "pf-cancel"){ editing = false; draw(); } });

/* ---------- the map of your party in a window: all maps with what the site knows of them, and the leader's party moves there at once ---------- */
let at = null, look = "map"; const mbox = document.createElement("div"); mbox.className = "modal pf"; mbox.id = "pf-mapM"; mbox.setAttribute("role", "dialog"); mbox.setAttribute("aria-modal", "true"); mbox.setAttribute("aria-labelledby", "pf-mapT");
mbox.innerHTML = `<div class="panel pf-maps"><div class="mhead"><h3 id="pf-mapT"></h3><button type="button" class="btn small" data-x style="margin-left:auto">✕ Close</button></div>
  <div class="pf-mtop"><input class="txt" id="pf-mq" type="search" autocomplete="off" placeholder="Search a map, town or monster" aria-label="Search a map, town or monster"><div class="seg" id="pf-look" role="group" aria-label="Show"><button type="button" data-l="map">Maps</button><button type="button" data-l="pq">Party quests</button></div></div>
  <div class="pf-mcols"><div class="pf-mlist" id="pf-mlist"></div><div class="pf-minfo dwin" id="pf-minfo" aria-live="polite"></div></div></div>`; document.body.appendChild(mbox);
const shut = () => mbox.classList.remove("open");
function mapOpen(){ const p = P && P.mine; if (!p || !D) return; look = p.kind; at = p.what; $("mq").value = ""; $("mapT").textContent = p.lead ? "Where does your party go?" : "Where your party goes"; mbox.classList.add("open"); mbox.classList.remove("pf-one"); drawMaps(); if (p.lead && matchMedia("(pointer:fine)").matches) $("mq").focus(); mapData().then(mapInfo); }
function drawMaps(){
  const q = $("mq").value.trim().toLowerCase(), lv = (P.mine.mem.find(m => m.me) || P.mine.mem[0]).lv; seg("look", b => b.dataset.l === look); let L;
  if (look === "pq") L = Object.entries(D.pq).filter(([, p]) => p.name.toLowerCase().includes(q)).map(([k, p]) => ({k, n:p.name, img:p.pic, t:`Level ${p.lv} and up, ${p.size} players`}));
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
  if (q("[data-use]")){ if (await act({op:"what", kind:D.pq[at] ? "pq" : "map", what:at}, "uerr")) shut(); return; }
  if (b = q("[data-jump],a[href]")){ ev.preventDefault(); ev.stopImmediatePropagation(); const id = b.dataset.jump, e = id && BYID.get(id), k = (b.getAttribute("href") || "").split("map-")[1]; if (e){ look = "map"; $("mq").value = e.name; mbox.classList.remove("pf-one"); drawMaps(); } else if (D.maps[k]){ at = k; drawMaps(); $("minfo").scrollTop = 0; } } }, true);

/* ---------- together with the rest of the site: its login, world, scans and character ---------- */
let tok = token(), sent = "", name = S.charName;
const pickChar = () => { const o = $("char") && [...$("char").options].find(o => o.value === S.charName); if (o && !o.selected){ o.selected = true; drawPick(); draw(); } };
// scanned before you logged in: sent once more, so the scan becomes yours
function claim(){ const n = S.charImported && S.charName, k = world + "/" + n; if (n && S.scanOf === cpId({world, name:n}) && token() && chars && k !== sent && !chars.some(c => c.world === world && c.name === n)){ sent = k; charSend(); } }
async function loadChars(){ if (!token()) return; try { const c = await api("/chars?mine=1"); if (c.ok) chars = c.chars; } catch (e) {} if (!chars){ chars = []; $("err").textContent = "Your characters didn't load. Reload the page."; } drawPick(); draw(); pickChar(); claim(); }
{ const post = window.__dcPost; if (post) window.__dcPost = async (path, b) => { const r = await post(path, b); if (path === "/scan" && r.ok) loadChars(); return r; }; }
window.__partySync = () => {   // after every change on the site (renderAll) and of the login (auth.js)
  const w = WN[S.cozyWorld] ? S.cozyWorld : "windia", t = token();
  if (w !== world){ world = w; P = null; seen = null; editing = false; link = null; shut(); $("list")._h = ""; $("list").innerHTML = `<div class="panel pf-skel"></div>`; drawPick(); draw(); load(); claim(); }
  if (t !== tok){ tok = t; chars = null; admin = false; seen = null; shut(); load(); loadChars(); }
  if (S.charName !== name){ name = S.charName; pickChar(); claim(); } };
setInterval(() => { if (!document.hidden || P && P.mine) load(); }, 20e3); document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
$$("navCalc").dataset.tip = "<b><i class=mhome></i> Home</b><br>Your character, and every party you can join."; drawPick(); draw(); load();
fetch("party-finder/data.json").then(r => r.json()).then(j => { D = j; drawPick(); draw(); }).catch(() => { $("err").textContent = "The maps didn't load. Reload the page."; });
if (token()){ loadChars(); api("/me").then(m => { if (m.ok){ admin = m.admin; draw(); } }).catch(() => {}); }
})(id => document.getElementById("pf-" + id), (id, on) => document.querySelectorAll(`#pf-${id} button`).forEach(b => { b.classList.toggle("on", on(b)); b.setAttribute("aria-pressed", on(b)); }));
}
