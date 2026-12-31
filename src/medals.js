/* ---------- medals: achievements for using the site well, with up to four ranks ----------
   MEDALS: k = key, n = name, d = what to do for the next rank, at = Bronze, Silver, Gold, Diamond (only one goal = one Gold medal, or Diamond with top), x = extra line in the window, ext = about another tool, below the line, steps = every rank is its own task (val = how many are done in a row), ev = counted from events (medalAdd), val = worked out from what is saved.
   Every goal must be possible in the game (and on the site: 86 monsters): 3 characters per account, level cap 100, 7 pieces with an overall + two-handed weapon (so an overall counts as 2).
   Kept apart from the character (S), so a new character, a reset or a sync conflict never touches them. Logged in: the login Worker (/medals) merges the
   medals of all your devices and counts the players who came in through your invite link. Test: test/medals_test.js */
const MEDALS = [
  {k:"day", n:"Regular", d:n => `Visit the site on ${n} days`, at:[3, 10, 30, 100], ev:1, c:"#3b82f6", i:"x.xx.x|.xxxx.|xxxxxx|xxxxxx|.xxxx.|x.xx.x"},
  {k:"use", n:"Up to date", steps:1, d:n => ["Update the stats of a character you added", "Update the gear of your character", "Look up a monster with the search bar", "Add 3 tiles of your own to At a glance"][n - 1], at:[1, 2, 3, 4],
    val:() => { const d = MED.ev.use || [], i = ["stat", "gear", "mob", "tile"].findIndex(k => !d.includes(k) && !(k === "tile" && ownTiles() > 2)); return i < 0 ? 4 : i; }, c:"#0d9488", i:".xxx.x|x..xxx|x..xxx|x.....|x....x|.xxxx."},
  {k:"gear", n:"Fully equipped", d:n => `Wear ${n} pieces of equipment (overall = 2)`, at:[3, 5, 7, 8], val:() => { const G = S.charImported && S.gear || {}, on = k => G[k] && G[k].name ? 1 : 0; return SLOTS.reduce((n, [k]) => n + on(k), 0) + (on("overall") && !on("top") && !on("bottom") ? 1 : 0); }, c:"#64748b", i:"....xx|...xxx|x.xxx.|.xxx..|.xx...|x..x.."},
  {k:"climb", n:"Climber", d:n => `Gain ${n} ${n > 1 ? "levels" : "level"} in total on your saved characters`, at:[1, 5, 15, 30], val:() => medalChars().reduce((n, L) => n + (L.length ? Math.max(...L) - Math.min(...L) : 0), 0), c:"#16a34a", i:"..xx..|.xxxx.|xxxxxx|..xx..|..xx..|..xx.."},
  {k:"alts", n:"Full roster", d:n => `Save ${n} ${n > 1 ? "different characters" : "character"}`, at:[1, 2, 3], val:() => medalChars().length, c:"#9333ea", i:"..xx..|..xx..|......|.xxxx.|xxxxxx|xxxxxx"},
  {k:"share", n:"Town crier", d:n => `Share your invite link on ${n} ${n > 1 ? "days" : "day"}`, at:[1, 3, 7, 15], ev:1, c:"#ea580c", i:"....xx|..xxxx|xxxxxx|xxxxxx|..xxxx|.x..xx"},
  {k:"invite", n:"Party leader", d:n => `Get ${n} new ${n > 1 ? "players" : "player"} to log in through your invite link`, at:[1, 3, 5, 10], val:() => MED.inv || 0, c:"#db2777", i:"..xx..|..xx..|xxxxxx|xxxxxx|..xx..|..xx.."},
  {k:"idea", n:"Bright idea", d:n => `Send ${n} ${n > 1 ? "suggestions or problem reports" : "suggestion or problem report"} (accepted = 2)`, at:[1, 3, 5, 10], val:() => ["idea", "ok"].reduce((n, k) => n + (MED.ev[k] || []).length, 0), c:"#ca8a04", i:".xxxx.|xxxxxx|xxxxxx|.xxxx.|......|.xxxx."},
  {k:"login", n:"Linked up", d:() => "Log in with Discord", at:[1], val:() => window.__dcIn && __dcIn() ? 1 : 0, c:"#5865f2", i:".x..x.|xxxxxx|x.xx.x|xxxxxx|xx..xx|......"},
  {k:"tabs", n:"Explorer", d:() => "Use all 4 tabs: Home, Gear, Characters and Tools", at:[4], ev:1, c:"#0891b2", i:"xx..xx|xx..xx|......|......|xx..xx|xx..xx"},
  {k:"level", n:"High level", d:n => `Reach level ${n}, read by a scan of your stat window`, at:[30, 50, 70, 90], val:() => Math.max(0, ...(MED.ev.level || []).map(Number)), c:"#dc2626", i:"x.xx.x|x.xx.x|xxxxxx|xxxxxx|......|xxxxxx",
    x:"A level you type or change yourself doesn't count."},
  {k:"fame", n:"Famous", d:n => `Reach ${n} fame with a saved character`, at:[5, 15, 50, 100], val:() => Math.max(0, ...ownSnaps().map(s => +s.fame || 0)), c:"#e11d48", i:".x..x.|xxxxxx|xxxxxx|.xxxx.|..xx..|......"},
  {k:"mobs", n:"Monster scholar", d:n => `Open the details of ${n} different monsters`, at:[5, 20, 40, 75], ev:1, c:"#65a30d", i:".xxxx.|xxxxxx|x.xx.x|xxxxxx|.xxxx.|.x..x."},
  {k:"diary", n:"Bookkeeper", d:n => `Save a change to your character on ${n} days`, at:[2, 5, 15, 40], ev:1, c:"#92400e", i:"xxxxxx|......|xxxx..|......|xxxxxx|xxxx.."},
  {k:"shop", n:"Smart shopper", d:n => `Look at your best possible upgrades on ${n} ${n > 1 ? "days" : "day"}`, at:[1, 3, 7, 15], ev:1, c:"#c026d3", i:"..xx..|.x..x.|xxxxxx|xxxxxx|xxxxxx|xxxxxx"},
  {k:"tour", n:"Tour guide", d:() => "Finish the site tour (start it from Help)", at:[1], ev:1, c:"#2563eb", i:"xxxxx.|xxxxxx|xxxxx.|x.....|x.....|x....."},
  {k:"frame", n:"Show-off", d:n => `Earn ${n} different medals`, at:[3, 7, 12, 16], val:() => MEDALS.filter(m => m.k !== "frame" && medalRank(m.k)).length, c:"#9333ea", i:"xxxxxx|x....x|x....x|x....x|x....x|xxxxxx"},
  // other tools, below the line. ClassicRank's API tells about a character; 86Hub and Maple Classic Tracker have nothing public about a player, so those two count opening them from here
  {k:"rank", ext:1, n:"On the charts", d:() => "Have your character on ClassicRank", at:[1], ev:1, c:"#dc2626", i:"..xx..|..xx..|xxxx..|xxxxxx|xxxxxx|xxxxxx",
    x:`Not on it yet? Register at <a href="https://classicrank.com/update" target="_blank" rel="noopener">classicrank.com</a> with Discord and a screenshot of your Character Info.`},
  {k:"top", ext:1, steps:1, n:"Top of the charts", d:n => `Reach the top ${fmt(CR_TOP[n - 1])} of your world on ClassicRank`, at:[1, 2, 3, 4], ev:1, c:"#ea580c", i:"..xx..|.xxxx.|xx..xx|..xx..|.xxxx.|xx..xx"},
  {k:"claim", ext:1, n:"That's me", d:() => "Claim your character on ClassicRank", at:[1], ev:1, c:"#5865f2", i:".....x|....xx|x..xx.|xxxx..|.xx...|......"},
  {k:"hub", ext:1, n:"Guild mate", d:n => `Open 86Hub from this site on ${n} ${n > 1 ? "days" : "day"}`, at:[1, 3, 7, 15], ev:1, c:"#ca8a04", i:"x.xx.x|xxxxxx|xxxxxx|xx..xx|xx..xx|xx..xx",
    x:`For running or finding a guild: <a href="https://86hub.app/" target="_blank" rel="noopener">86hub.app</a>`},
  {k:"mct", ext:1, n:"Time keeper", d:n => `Open Maple Classic Tracker from this site on ${n} ${n > 1 ? "days" : "day"}`, at:[1, 3, 7, 15], ev:1, c:"#16a34a", i:".xxxx.|xx.xxx|xx.xxx|xx...x|xxxxxx|.xxxx.",
    x:`Your EXP and mesos per hour: <a href="https://mapleclassictracker.app/" target="_blank" rel="noopener">mapleclassictracker.app</a>`},
  // last in the list so the others keep their ribbon shape; shown at the end of the site's own medals. Goals from 151 scanned characters: about Lv 30, 45, 63 and the best few
  {k:"score", n:"Powerhouse", d:n => `Reach a gear score of ${fmt(n)}, read by a scan of your stat window`, at:[2500, 10000, 20000, 30000], val:() => Math.max(0, ...(MED.ev.score || []).map(Number)), c:"#4f46e5", i:"...xx.|..xx..|.xxxx.|..xx..|.xx...|.x....",
    x:"Stats you type or change yourself don't count."},
  // only the login Worker knows who really paid (MED.banner.paid), and it takes a medal back that a device made up itself
  {k:"kofi", top:1, n:"Supporter", d:() => "Support Damage Check on Ko-fi", at:[1], val:() => MED.banner && MED.banner.paid ? 1 : 0, c:"#0ea5e9", i:"x.x.x.|......|xxxxx.|xxxxxx|xxxxxx|.xxx.."}];
const CR_TOP = [10000, 5000, 1000, 100];
const MEDAL_RANKS = ["Bronze", "Silver", "Gold", "Diamond"], MEDAL_KEY = "dc_medals_v1", medalOf = k => MEDALS.find(m => m.k === k);
// ev: what happened, per medal a list of days or ids (so two devices can be added up without counting double) · got: when each rank was reached
// call: a border notice flew to the All borders button on My Profile, which glows (and your account button has a 1) until you chose a border ("pick") or saw the one you got (b-<key>) · picked: how many border choices you were told about
// called: the button was clicked, so it stops glowing (a border you can still choose keeps the 1)
// row: the five places next to the character once you arranged them yourself (null = the newest five) · inv, code, admin: from the login Worker
let MED = {ev:{}, got:{}, row:null, rowT:0};
try { MED = Object.assign(MED, JSON.parse(localStorage.getItem(MEDAL_KEY) || "{}")); } catch(e){}
// what an admin changed for this account (admin.html): min / max = ranks given or held back per medal, give = borders unlocked for them. Kept apart: got stays what you earned yourself
const medalFix = w => (MED.fix || {})[w] || {}, frameGiven = () => (MED.fix || {}).give || [];
const medalDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const medalRank = k => medalOf(k) ? Math.min(medalFix("max")[k] ?? 9, Math.max((MED.got[k] || []).length, medalFix("min")[k] || 0)) : 0, medalTier = (m, r) => m.at.length > 1 ? r : m.top ? 4 : 3, medalName = (m, r) => MEDAL_RANKS[medalTier(m, r) - 1], medalVal = m => m.ev ? (MED.ev[m.k] || []).length : m.val();
// your saves, without the random example characters · their levels, per character
function ownSnaps(){ const fake = new Set(HIST.snaps.filter(s => s.why === "Random character").map(skey)); return HIST.snaps.filter(s => s.name && +s.lv && !fake.has(skey(s))); }
function medalChars(){ const by = {}; ownSnaps().forEach(s => { const L = by[charKey(s.name)] = by[charKey(s.name)] || []; if (lvOf(s)) L.push(+lvOf(s)); }); return Object.values(by); }
// what ClassicRank says about a character: only counts when it's one you saved, at about that level (else a name was typed or read wrong)
function medalCR(d){
  if (!ownSnaps().some(s => charKey(s.name) === charKey(d.name) && Math.abs(s.lv - d.level) <= 5)) return;
  CR_TOP.forEach(n => { if (d.overall_rank > 0 && d.overall_rank <= n) medalAdd("top", n); }); if (d.claimed) medalAdd("claim", 1);
}
let medalT = 0, medalQ = [];
// new since you last opened the window, and what glows in it now: medals by key, borders as b-<key>
let medalNew = new Set(), medalGlow = new Set();
const glow = k => medalGlow.has(k) ? ` data-glow="${k}"` : "";
// Christmas (24 to 26 December): whoever scans or registers gets the Christmas border, with a wish (frameWon). A new account is known by the Worker
const xmasNow = () => { const d = new Date(); return d.getMonth() === 11 && d.getDate() > 23 && d.getDate() < 27; };
function xmasGift(){ medalAdd("border", "xmas"); medalAdd("xmas", "won"); }
function medalSave(){ try { localStorage.setItem(MEDAL_KEY, JSON.stringify(MED)); } catch(e){} clearTimeout(medalT); medalT = setTimeout(medalSync, 3000); }
function medalAdd(k, id){ id = String(id || medalDay()); const L = MED.ev[k] = MED.ev[k] || []; if (L.includes(id)) return; L.push(id); if (L.length > 100) L.shift(); medalSave(); medalCheck(); }
const ownTiles = () => (S.tiles || []).filter(t => t && t.id && t.k !== "ask").length;
// a save of your own character (a = the save before it): scanned again, or changed by hand
function medalUse(a, b){
  if (!S.charImported) return;
  if (a && snapSig(a) !== snapSig(b)) medalAdd("diary");
  const stats = s => [s.lv, s.st.str, s.st.dex, s.st.int, s.st.luk].join(), did = w => new RegExp(`^(${w}|Character) updated`).test(b.why);
  if (did("Stats") || a && stats(a) !== stats(b)) medalAdd("use", "stat");
  if (did("Gear") || a && Object.keys(a.gear || {}).length && JSON.stringify(a.gear) !== JSON.stringify(b.gear)) medalAdd("use", "gear");
}
// a scan of the stat window was taken over (High level): only the level as the scan read it, and only when your base stats fit it
// read = 0: typed, -1: a scan that didn't get the level
function medalLevel(v, job, read){ if (read && xmasNow()) xmasGift(); if (read > 0 && v.level === read && !statSanity(v, job).some(x => x.k === "level")) medalAdd("level", read); }
// Powerhouse: ask before the scan is applied (raw = the scan itself, v = what is being saved), and only for a scan without a single doubtful number
const medalScoreOk = (v, job, raw) => ["str", "dex", "int", "luk", "attackMin", "attackMax", "magic", "accuracy", "critRate", "critDamage"].every(k => v[k] === raw[k]) && !statSanity(v, job).length;
function medalScore(){ const n = gearScore().n; if (n > medalVal(medalOf("score"))) medalAdd("score", n); }
// any new rank? A rank you have never goes away again
function medalCheck(){
  let any = false;
  MEDALS.forEach(m => { const v = medalVal(m), r = m.at.filter(a => v >= a).length, had = (MED.got[m.k] || []).length, was = medalRank(m.k); if (r <= had) return;
    any = true; MED.got[m.k] = [...(MED.got[m.k] || []), ...Array(r - had).fill(Date.now())]; if (medalRank(m.k) <= was) return;   // an admin already gave this rank, or holds it back
    medalNew.add(m.k); medalQ = [...medalQ.filter(q => q !== m.k), m.k];
    if (MED.row && !MED.row.includes(m.k) && MED.row.includes(null)) medalPlace(m.k, MED.row.indexOf(null)); });
  if (any){ medalSave(); medalDraw(); medalCheck(); }   // again: a new medal counts for Show-off
}
async function medalSync(){   // in a frame (?win) it only reads: what counts as seen or won there was never shown
  if (!window.__dcPost || !window.__dcIn()) return;
  const sent = JSON.stringify(MED); let by = null; try { by = localStorage.getItem("dc_invite_v1"); } catch(e){}
  try { const r = await __dcPost("/medals", window.__win ? {} : {ev:MED.ev, got:MED.got, row:MED.row, frame:MED.frame, rowT:MED.rowT, by}); if (!r.ok) return;
    if (by) localStorage.removeItem("dc_invite_v1");
    if (r.xmas) setTimeout(xmasGift, 0);
    // changed something meanwhile (a border put on)? Then yours stays, and that save syncs again
    MED = {...MED, ...(JSON.stringify(MED) === sent ? r.medals : {}), fix:r.fix, code:r.code, inv:r.invited, admin:!!r.admin, mitrandir:!!r.mitrandir, inakula:!!r.inakula, banner:r.banner}; bannerReg(); bannerDraw(); medalCheck(); if (JSON.stringify(MED) === sent) return;
    try { localStorage.setItem(MEDAL_KEY, JSON.stringify(MED)); } catch(e){} medalCheck(); medalDraw(); } catch(e){}
}

/* ---- pictures: pixel art like the game's own item icons, 18 x 23 pixels. Five ribbon shapes (t = ribbon, b = medal, last = row above the 6 x 6 sign);
   the dark edge, light and shade are worked out from the shape. Open (no medal) = only a dashed edge; not won yet = dimmed ---- */
const MEDAL_SHAPES = [
  ["..ttt......ttt..|..tttt....tttt..|...tttt..tttt...|....tttttttt....|.....tttttt.....|......bbbb......|....bbbbbbbb....|...bbbbbbbbbb...|...bbbbbbbbbb...|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|...bbbbbbbbbb...|...bbbbbbbbbb...|....bbbbbbbb....|......bbbb......", 7],   // medal on a ribbon
  ["....bbb..bbb....|...bbbbbbbbbb...|.bbbbbbbbbbbbbb.|.bbbbbbbbbbbbbb.|..bbbbbbbbbbbb..|.bbbbbbbbbbbbbb.|.bbbbbbbbbbbbbb.|.bbbbbbbbbbbbbb.|..bbbbbbbbbbbb..|.bbbbbbbbbbbbbb.|.bbbbbbbbbbbbbb.|...bbbbbbbbbb...|....bbb..bbb....|...tttt..tttt...|...tttt..tttt...|..tttt....tttt..|..tt.t....t.tt..", 2],   // rosette
  [".tttttttttttttt.|.tttttttttttttt.|.tttttttttttttt.|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|...bbbbbbbbbb...|....bbbbbbbb....|.....bbbbbb.....|......bbbb......|.......bb.......", 4],   // shield
  [".....tttttt.....|.....tttttt.....|.....tttttt.....|.......bb.......|......bbbb......|.....bbbbbb.....|bbbbbbbbbbbbbbbb|bbbbbbbbbbbbbbbb|.bbbbbbbbbbbbbb.|..bbbbbbbbbbbb..|...bbbbbbbbbb...|...bbbbbbbbbb...|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|.bbbbb....bbbbb.|.bbb........bbb.", 6],   // star
  ["tttttttttttttttt|tttttttttttttttt|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbbbbbbbbb..|..bbbbb..bbbbb..|..bbbb....bbbb..|..bb........bb..", 4]]   // banner
  .map(([g, y]) => [g.split("|"), y]);
function medalSvg(shape, k, rank){
  const [G, sy] = MEDAL_SHAPES[shape % 5], m = k && k.i ? k : medalOf(k), sign = m ? m.i.split("|") : null, D = {};
  const at = (x, y) => (G[y - 1] || "")[x - 1] || ".", px = (c, x, y) => { D[c] = (D[c] || "") + `M${x} ${y}h1v1h-1z`; };
  for (let y = 0; y < 19; y++) for (let x = 0; x < 18; x++){
    const p = at(x, y);
    if (p === "."){ if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => "tb".includes(at(x + i, y + j)))) if (m || (x + y) % 3) px("me", x, y); continue; }
    if (sign && (sign[y - 2 - sy] || "")[x - 6] === "x" && p === "b"){ px("mi", x, y); continue; }
    if (m) px(p + (at(x, y - 1) !== p || at(x - 1, y) !== p ? "l" : at(x, y + 1) !== p || at(x + 1, y) !== p ? "d" : "m"), x, y); else px("mf", x, y);
  }
  if (m) for (let i = 0; i < m.at.length; i++) [[1, 0, "bl"], [0, 1, "bl"], [1, 1, "bm"], [2, 1, "bd"], [1, 2, "bd"]].forEach(([a, b, c]) => { if (i < rank || c !== "bm") px(i < rank ? c : "bo", 9 - m.at.length * 2 + i * 4 + a, 20 + b); });   // one stone per rank; still to win = open
  return `<svg class="mdl${m ? ` r${rank ? medalTier(m, rank) : 1}${rank ? "" : " dim"}` : " open"}" viewBox="0 0 18 23" shape-rendering="crispEdges" aria-hidden="true"${m ? ` style="--mr:${m.c}"` : ""}>${Object.entries(D).map(([c, d]) => `<path class="${c}" d="${d}"/>`).join("")}</svg>`;
}
const medalPic = (k, rank = medalRank(k)) => medalSvg(MEDALS.findIndex(m => m.k === k), k, rank);

/* ---- the five places next to the character (computer); the buttons to the medals window are on My Profile (charpage.js) ---- */
const medalWon = () => MEDALS.filter(m => medalRank(m.k)).map(m => m.k).sort((a, b) => Math.max(0, ...MED.got[b] || []) - Math.max(0, ...MED.got[a] || []));
const medalRow = () => { const L = (MED.row || medalWon()).slice(0, 5).map(k => medalRank(k) ? k : null); while (L.length < 5) L.push(null); return L; };
// the border around the character block: MED.frame, saved and synced like the row. Every 7 achievements (each rank of each medal is one) you choose
// one to unlock; the choices are kept in MED.ev.border. Admins have them all. The secret ones can't be chosen, and you only see those you have (Niels): no word or number gives away that there are more. Christmas: register or scan at Christmas (kept in MED.ev.border too). Tiger: for whoever plays Tijgertje123. Sakura Castle and Horntail: for the account that scanned Mitrandir or iNakula (the Worker says so). Cherry blossom: for whoever plays AngelsResist (now or in
// the character history) or is in the guild EightySix on 86Hub (GUILD: found with the Discord login, guild.js)
// An admin can switch a border off (kept with the switches, read from /online): nobody can see or wear it then, and whoever had chosen it may choose another.
const frameOff = k => (window.__siteOff || []).includes("border-" + k);
const FRAME_SECRET = ["cherry", "xmas", "tiger", "sakura", "horntail"], FRAME_PER = 7, medalTotal = () => MEDALS.reduce((n, m) => n + medalRank(m.k), 0), frameOwn = () => (MED.ev.border || []).filter(k => !FRAME_SECRET.includes(k) && !frameOff(k)),
  framePlays = n => [S, ...HIST.snaps].some(x => (x.charName || x.name || "").toLowerCase() === n),
  frameSecret = () => framePlays("angelsresist") || typeof GUILD !== "undefined" && GUILD.mine.includes("EightySix"),
  frameHas = k => k.startsWith("my") ? !!frameOf(k) : !frameOff(k) && (!!MED.admin || frameGiven().includes(k) || (k === "cherry" ? frameSecret() : k === "tiger" ? framePlays("tijgertje123") : k === "sakura" ? !!MED.mitrandir : k === "horntail" ? !!MED.inakula : (MED.ev.border || []).includes(k)));
// a secret border you just got, or one an admin unlocked for you, and weren't told about yet
const frameWon = () => [...FRAME_SECRET, ...frameGiven()].find(k => annOwn(k === "xmas" ? "xmas" : k.startsWith("my") ? "banner" : "border") && !(MED.ev.told || []).includes(k) && !frameOff(k) && (k === "xmas" && !frameGiven().includes(k) ? MED.ev.xmas : (!MED.admin || k.startsWith("my")) && frameHas(k)));
const framePicks = () => MED.admin ? 0 : Math.min(FRAMES.filter(f => !FRAME_SECRET.includes(f.k) && !frameOff(f.k) && !frameHas(f.k)).length, Math.max(0, Math.floor(medalTotal() / FRAME_PER) - frameOwn().length));
function frameSet(k){ MED.frame = MED.frame === k ? null : k; MED.rowT = Date.now(); medalSave(); medalDraw(); }
// what you see behind it (scripts/build_skies.py); Sakura Castle and Horntail have their own in page2.html. Only a border you wear or look at loads it
const frameSky = k => k && !["sakura", "horntail"].includes(k) ? `url(${frameFile(k, "sky")})` : "none";
function frameDraw(){
  const v = frameOf(MED.frame) && frameHas(MED.frame) ? MED.frame : "", bar = $("charbar"); if ((bar.dataset.frame || "") === v) return;
  bar.dataset.frame = v; bar.querySelectorAll(":scope > .cbframe,:scope > .cbsea").forEach(e => e.remove());
  if (v) bar.insertAdjacentHTML("beforeend", frameHtml(v)); bar.classList.toggle("framed", !!v); bar.previousElementSibling.dataset.sky = v; bar.previousElementSibling.classList.toggle("onsky", !!v); bar.style.setProperty("--pic", frameSky(v)); frameFit();
}
// the heading stands on the border as close as the other headings stand on their block; the things on the border go beside its text, never on it
function frameFit(){
  const bar = $("charbar"), c = bar.querySelector(".fr-crest"), low = bar.querySelector(".fr-base"), hd = bar.previousElementSibling, box = e => e.getBoundingClientRect(), text = e => { const r = document.createRange(); r.selectNodeContents(e); return box(r); };
  bar.style.marginTop = bar.style.marginBottom = hd.style.marginTop = hd.style.paddingLeft = hd.style.paddingRight = ""; if (!c) return;
  c.style.left = c.style.transform = ""; if (low) low.style.left = ""; if (!box(c).height) return;   // no character yet, or another page
  let gap; const fp = parseFloat(getComputedStyle(c.parentNode).getPropertyValue("--fp")), px = (e, k) => parseFloat(getComputedStyle(e)[k]) || 0, B = box(bar), q = box(c), end = B.right - 20 * fp - q.width, right = () => Math.max(...[...hd.children].map(e => text(e).right)) + 12; gap = B.top - box(hd).bottom;
  if (right() > Math.max(end, q.left)) { hd.style.paddingRight = box(hd).right - end + 12 + "px"; if (fp > 1 && getComputedStyle(hd).textAlign === "center") hd.style.paddingLeft = hd.style.paddingRight; }   // too narrow: the text wraps, and stays in the middle when the style has it there
  const mid = frameOf(bar.dataset.frame).mid, room = q.left - box(hd).left; if (mid) hd.style.paddingLeft = "", hd.style.paddingRight = room > 330 ? box(hd).right - q.left + 12 + "px" : "";   // always in the middle: the text goes beside it, or above it
  const to = mid ? q.left : Math.max(q.left, right()), k = Math.min(1, 1 - (to - Math.max(end, q.left)) / q.width), fits = mid ? room > 330 : k > .7; if (fits) for (const e of [c, low]) if (e) e.style.left = `calc(50% + ${to - q.left}px)`;
  if (fits && k < 1){ c.style.transformOrigin = "0 100%"; c.style.transform = `scale(${k})`; }   // phone: a bit smaller, in proportion
  const top = box(hd).top; gap += fits ? (frameOf(bar.dataset.frame).hi || 10) * fp : B.top - q.top + 4;   // the ground
  for (let i = 0; i < 2; i++) bar.style.marginTop = px(bar, "marginTop") + gap - box(bar).top + box(hd).bottom + "px";   // twice: margins can fall together
  if (low) bar.style.marginBottom = Math.max(px(bar, "marginBottom"), box(low).bottom - box(bar).bottom + 8) + "px";
  const sky = box(bar).top - Math.min(top, box(c).top) + 36, more = Math.max(0, (fp > 1 ? 150 : 100) - sky);   // what you see behind it: at least this high, also above a small thing
  hd.style.setProperty("margin-top", px(hd, "marginTop") + Math.max(0, top - box(c).top) + 36 + more + "px", "important");
  bar.style.setProperty("--sky", sky + more + "px");
}
{ const o = new ResizeObserver(frameFit), bar = $("charbar"); for (const e of [bar, ...bar.previousElementSibling.children]) o.observe(e); }   // also when the block first shows, or the heading gets another font
let frameAsk = null;   // unlocking takes two clicks: a choice can't be taken back
const frameAt = {};    // the border each theme shows; starts at the one you wear, else the last one you have
// the achievement that starts again every time: counts all the others up to 7 and then lets you choose a border. No medal of its own, so it never counts itself
const FRAME_NEXT = {at:[FRAME_PER], c:"#be185d", i:"xxxxxx|x....x|x.xx.x|x.xx.x|x....x|xxxxxx"};
function frameNext(){
  const picks = framePicks(), n = picks ? FRAME_PER : medalTotal() % FRAME_PER;
  return `<div class="mcard"${picks && medalGlow.size ? ` data-glow="next"` : ""}>${medalSvg(2, FRAME_NEXT, picks ? 1 : 0)}<div>${picks ? `<button type="button" class="btn small primary" data-fall>Choose</button>` : ""}<b>New border</b><small>${picks ? `You can unlock ${picks > 1 ? picks + " borders" : "a border"} for your character` : `Earn ${FRAME_PER} achievements to choose a border. Each rank of a medal is one, then it starts again`}</small>
        <div class="mbar" role="progressbar" aria-valuenow="${n}" aria-valuemax="${FRAME_PER}" aria-label="New border"><i style="transform:scaleX(${n / FRAME_PER})"></i></div><small class="mnum">${n} / ${FRAME_PER}</small></div></div>`;
}
function frameCards(){
  const picks = framePicks();
  return `<h4 class="mext" id="frameTitle">Borders around your character</h4>${MED.admin ? `<p class="note">You're an admin: every border is unlocked. A border you turn off is gone for everyone until you turn it on again.</p>` : `<p class="note">Every ${FRAME_PER} achievements you choose one border to unlock, from any theme. Each rank of a medal is one achievement.</p>
    ${picks ? `<p><b>You can unlock ${picks} ${picks > 1 ? "borders" : "border"}. Choose below.</b></p>` : ""}`}
    <div class="fgrid">${FRAME_SETS.map(([name, all], t) => {
      const L = MED.admin ? all : all.filter(k => !frameOff(k) && (!FRAME_SECRET.includes(k) || frameHas(k))), fresh = L.findIndex(k => medalGlow.has("b-" + k)); if (!L.length) return "";
      if (!(t in frameAt)) frameAt[t] = fresh >= 0 ? fresh : L.includes(MED.frame) ? L.indexOf(MED.frame) : MED.admin ? 0 : Math.max(0, L.findLastIndex(frameHas));
      const at = Math.min(frameAt[t], L.length - 1), k = L[at], off = frameOff(k), left = off ? 0 : picks, f = frameOf(k), has = frameHas(k), on = has && MED.frame === k, ask = !has && left && frameAsk === k, go = (d, c, w) => `<button type="button" class="btn small" data-fgo="${t}:${(at + d + L.length) % L.length}" aria-label="${name}: ${w} border">${c}</button>`;
      return `<div class="fcard${has || left ? "" : " no"}${on || ask ? " on" : ""}"${glow("b-" + k)}><b class="fname">${name}</b><button type="button" class="fwear" ${has || left ? `data-frame="${k}"` : "disabled"}${has ? ` aria-pressed="${on}"` : ""}><span class="fbox" style="${has || left ? `--pic:${frameSky(k)};` : ""}${f.mid ? "margin-top:126px" : ""}">${frameHtml(k)}</span><b>${f.n}</b><small>${off ? "Turned off for everyone" : on ? "Selected" : has ? "Click to wear" : ask ? "Click again to unlock" : left ? "Click to unlock" : "Locked"}</small></button>
        ${L.length < 2 ? "" : `<div class="fnav">${go(-1, "‹", "previous")}<span class="fdots" aria-hidden="true">${L.map((x, i) => `<i class="${frameHas(x) ? "own" : ""}${i === at ? " at" : ""}"></i>`).join("")}</span><small>${at + 1} / ${L.length}</small>${go(1, "›", "next")}</div>`}${MED.admin && !k.startsWith("my") ? `<button type="button" class="btn small fredo" data-foff="${k}">${off ? "Turn on" : "Turn off"}</button>` : ""}</div>`; }).join("")}${bannerAsk()}</div>`;
}
function frameClick(k){
  if (frameHas(k)) return frameSet(k);
  if (!framePicks() || FRAME_SECRET.includes(k)) return;
  if (frameAsk !== k){ frameAsk = k; medalWindow(); $("medalBody").querySelector(`[data-frame="${k}"]`).focus({preventScroll:true}); return; }
  frameAsk = null; medalAdd("border", k); MED.frame = null; frameSet(k); toast(`${frameOf(k).n} unlocked!`);
}
function medalSetRow(L){ MED.row = L; MED.rowT = Date.now(); medalSave(); medalDraw(); }
function medalPlace(k, at){ const L = medalRow().map(x => x === k ? null : x); L[at] = k; medalSetRow(L); }
function medalMove(from, to){ const L = medalRow(); if (to < 0 || to > 4 || from === to) return; const [x] = L.splice(from, 1); L.splice(to, 0, x); medalSetRow(L); }
function medalOff(at){ const L = medalRow(); if (!L[at]) return; L[at] = null; medalSetRow(L); toast("Medal taken off. Click the open ribbon to pick another one."); }
// the medals next to your character glow: your own banner is ready, or you can ask for your first one
const medalGlows = () => /^b-my/.test(MED.call) && !MED.called || banReq();
function medalDraw(){
  frameDraw(); if (MED.call === "pick" && !framePicks()) MED.call = null;
  if (window.__dcMark) __dcMark();
  if ($("profMedals")) renderCharPage();
  const box = $("cbMedals"); if (!box) return;
  const h = medalRow().map((k, i) => { const m = medalOf(k), r = medalRank(k), t = m ? `${medalName(m, r)} medal: ${m.n}. Drag to move, right-click to take it off` : "Open ribbon: click to pick a medal";
      return `<button type="button" class="mslot" data-mslot="${i}" draggable="${!!m}" title="${t}" aria-label="${t}">${m ? medalPic(k) : medalSvg(4)}</button>`; }).join("");
  box.classList.toggle("call", medalGlows());
  if (box.dataset.v !== h){ const f = document.activeElement && document.activeElement.dataset.mslot; box.dataset.v = h; box.innerHTML = h; if (f) box.children[f].focus(); }
  if ($("medalModal").classList.contains("open")) medalWindow();
}
{ const box = $("cbMedals"); let from = null;
  const at = ev => { const b = ev.target.closest && ev.target.closest("[data-mslot]"); return b ? +b.dataset.mslot : null; };
  const mark = i => box.querySelectorAll(".mslot").forEach((b, j) => b.classList.toggle("over", j === i));
  box.addEventListener("dragstart", ev => { from = at(ev); ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", ""); });
  box.addEventListener("dragover", ev => { const i = at(ev); if (from === null || i === null) return; ev.preventDefault(); mark(i); });
  box.addEventListener("drop", ev => { const i = at(ev); if (from === null || i === null) return; ev.preventDefault(); medalMove(from, i); });
  box.addEventListener("dragend", () => { from = null; mark(-1); });
  box.addEventListener("contextmenu", ev => { const i = at(ev); if (i === null) return; ev.preventDefault(); medalOff(i); });
  box.addEventListener("keydown", ev => { const i = at(ev); if (i === null) return;   // the same with the keyboard
    if (ev.key === "Delete" || ev.key === "Backspace"){ ev.preventDefault(); medalOff(i); }
    const to = ev.key === "ArrowLeft" ? i - 1 : ev.key === "ArrowRight" ? i + 1 : -1; if (to >= 0 && to < 5){ ev.preventDefault(); if (medalRow()[i]) medalMove(i, to); box.children[to].focus(); } });
  box.addEventListener("click", ev => { const i = at(ev); if (box.classList.contains("call")) medalOpen(null, MED.call || "banner"); else if (i !== null) medalOpen(i); }); }

/* ---- the window: every medal with its rank and the next goal, and the link to invite players ---- */
let medalAt = null;   // the place you clicked: a medal you pick goes there
// what's new glows, and the window opens there (k = the one from the notice you clicked, "pick" = at the borders, "all" = at the top; a waiting border keeps waiting then)
function medalOpen(at, k){
  frameAsk = null; medalAt = Number.isInteger(at) ? at : null;
  if (medalAt === null && k !== "all"){ k = k || MED.call; if (k) medalNew.add(k); if (MED.call !== "pick") MED.call = null; MED.called = true; MED.picked = Math.floor(medalTotal() / FRAME_PER); medalSave(); medalDraw(); }
  medalGlow = medalNew; medalNew = new Set(); for (const t in frameAt) delete frameAt[t];
  $("medalModal").classList.add("open"); medalWindow();
  const g = medalAt === null && $("medalBody").querySelector(k ? `[data-glow="${k}"]` : "[data-glow]"); medalTo = g ? g.dataset.glow : "";
  if (k === "pick" || k === "banner" || medalTo.startsWith("b-")) $("frameTitle").scrollIntoView({block:"start"}); else $("medalModal").scrollTop = 0;
  medalGuide();
}
// two arrows show the way down to what glows, until it is on the screen (Niels, 28 Dec)
let medalTo = "";
function medalGuide(){
  const g = medalTo && $("medalBody").querySelector(`[data-glow="${medalTo}"]`), b = g && g.getBoundingClientRect(); if (!g || b.top + b.height / 2 < innerHeight) medalTo = "";
  $("medalGuide").hidden = !medalTo;
}
$("medalModal").addEventListener("scroll", () => { if (medalTo) medalGuide(); });
const medalLink = () => MED.code || !(window.__dcIn && __dcIn()) ? location.origin + location.pathname + (MED.code ? "?invite=" + MED.code : "") : "";   // your own; the Worker makes the code. Never logged in: the plain address, which counts for nobody (Niels, 26 Dec: always show a link)
async function medalShare(box, share){
  const url = medalLink();
  try { if (share) await navigator.share({title:"MS Classic Damage Check", url}); else { await navigator.clipboard.writeText(url); toast("✓ Link copied. Thanks for sharing!"); } medalAdd("share"); }
  catch(e){ if (e.name !== "AbortError"){ const f = box.querySelector("input"); f.style.display = "block"; f.focus(); f.select(); toast("Couldn't copy by itself. The link is selected, copy it by hand."); } }
}
function medalWindow(){
  const row = medalRow(), inn = window.__dcIn && __dcIn();
  $("medalInv").innerHTML = `<b>Invite link</b><input readonly value="${esc(medalLink())}" placeholder="Getting your link…" aria-label="Your invite link"><button type="button" class="btn small primary" data-mshare ${medalLink() ? "" : "disabled"}>${navigator.share && matchMedia("(hover:none)").matches ? "Share" : "Copy"}</button>`;
  $("medalBody").innerHTML = `
    ${medalAt !== null ? `<p class="note mpick">Pick the medal for place ${medalAt + 1} next to your character.</p>` : ""}
    ${[0, 1].map(x => `${x ? `${frameCards()}<h4 class="mext">Other tools</h4>` : ""}<div class="mgrid">${x ? "" : frameNext()}${MEDALS.filter(m => !m.ext === !x).map(m => { const r = medalRank(m.k), v = medalVal(m), next = m.at[r], on = row.includes(m.k);
      return `<div class="mcard${r ? "" : " no"}"${glow(m.k)}>${medalPic(m.k)}<div>${r ? `<button type="button" class="btn small mput${on ? " on" : ""}" data-mput="${m.k}" title="${on ? "Next to your character. Click to take it off" : "Show next to your character"}" aria-label="${m.n}: ${on ? "selected, take off" : "show next to your character"}">${on ? "Selected" : "+"}</button>` : ""}<b>${m.n}</b>${r ? `<span class="mrk r${medalTier(m, r)}">${medalName(m, r)}</span>` : ""}<small>${next ? m.d(next) + (m.at.length > 1 ? ` for ${MEDAL_RANKS[r]}` : "") : m.at.length > 1 ? "Highest rank reached" : m.d(m.at[0])}</small>${m.x ? `<small>${m.x}</small>` : ""}
        ${next > 1 && !m.steps ? `<div class="mbar" role="progressbar" aria-valuenow="${Math.min(v, next)}" aria-valuemax="${next}" aria-label="${m.n}"><i style="transform:scaleX(${Math.min(1, v / next)})"></i></div><small class="mnum">${Math.min(v, next)} / ${next}</small>` : ""}
        </div></div>`; }).join("")}</div>${x || inn ? "" : `<p class="mlog"><button type="button" class="btn small primary" data-dcgo>Log in with Discord to save your progress</button></p>`}`).join("")}
    ${MED.row ? `<button type="button" class="btn small mauto" data-mauto>Show my newest five again</button>` : ""}
    ${inn ? `<p class="note">Your medals are saved with your account.</p>` : ""}`;
}
$("medalModal").addEventListener("click", async ev => {
  const gl = ev.target.closest("[data-glow]"); if (gl){ medalGlow.delete(gl.dataset.glow); delete gl.dataset.glow; medalGuide(); }   // clicked: it has done its work
  const p = ev.target.closest("[data-mput]");
  if (p){ const k = p.dataset.mput, L = medalRow(), i = L.indexOf(k);
    if (i >= 0){ L[i] = null; medalSetRow(L); }
    else if (medalAt !== null){ medalPlace(k, medalAt); $("medalModal").classList.remove("open"); } else medalPlace(k, L.includes(null) ? L.indexOf(null) : 4);
    return; }
  const fr = ev.target.closest("[data-frame]"); if (fr && fr.closest("#medalBody")){ frameClick(fr.dataset.frame); return; }
  if (ev.target.closest("[data-fall]")){ $("frameTitle").scrollIntoView({block:"start"}); return; }
  const sw = ev.target.closest("[data-foff]");   // admins: a border on or off for everyone
  if (sw){ const k = sw.dataset.foff, on = frameOff(k), key = "border-" + k; sw.disabled = true;
    __dcPost("/admin/action", {action:"borderoff", border:k, on}).then(r => r.ok, () => false).then(ok => {
      if (ok) window.__siteOff = on ? window.__siteOff.filter(x => x !== key) : [...(window.__siteOff || []), key];
      toast(ok ? `${frameOf(k).n} is ${on ? "on" : "off"} for everyone.` : "Not saved. Try again."); frameDraw(); medalWindow(); }); return; }
  const nav = ev.target.closest("[data-fgo]");   // the next or previous border of a theme; the arrow keeps the keyboard focus
  if (nav){ const [t, i] = nav.dataset.fgo.split(":"), last = nav.matches(":last-child"); frameAt[t] = +i; frameAsk = null; medalWindow(); $("medalBody").querySelector(`[data-fgo^="${t}:"]`).parentNode.querySelector(last ? ".btn:last-child" : ".btn").focus({preventScroll:true}); return; }
  if (ev.target.closest("[data-mauto]")){ medalSetRow(null); return; }
  if (ev.target.closest("[data-mshare]")) medalShare($("medalInv"), navigator.share && matchMedia("(hover:none)").matches);
});
document.addEventListener("click", ev => { const m = ev.target.closest("[data-medals]"); if (m) medalOpen(null, m.dataset.medals === "all" ? "all" : MED.call || "pick");
  const a = ev.target.closest('a[href^="https://86hub.app"],a[href^="https://mapleclassictracker.app"]'); if (a) medalAdd(a.href.includes("86hub") ? "hub" : "mct"); });

/* ---- a new rank or border: a card at the top left under the bar (computer), a small pill (phone). One at a time, never over a window; three or more at once become one.
   A border notice flies to the All borders button on My Profile afterwards (from another page: to your account button, whose menu has Medals), so you see where to find it. Your own custom banner (own) flies to the medals next to your character when you see those, and plings ---- */
function medalFly(d, done, own){
  const box = e => e.getBoundingClientRect(), m = document.querySelector("#pageChar.on #profMedals .mall") || own && $("cbMedals").offsetHeight && $("cbMedals") || document.querySelector(".dcwrap .dcbtn"), b = m ? box(m) : {}, a = box(d), t = getComputedStyle(d).transform;
  if (!b.height || document.documentElement.classList.contains("lite") || matchMedia("(prefers-reduced-motion:reduce)").matches) return done();
  const x = b.left + b.width / 2 - a.left - a.width / 2, y = Math.max(0, Math.min(innerHeight, b.top + b.height / 2)) - a.top - a.height / 2,   // scrolled away: to that edge of the screen
    at = (x, y, s) => `translate(${x}px,${y}px) ${t === "none" ? "" : t} scale(${s})`;
  d.animate([{transform:at(0, 0, 1)}, {transform:at(x * .45, y * .45 + 50, .6), opacity:1, offset:.5}, {transform:at(x, y, .12), opacity:.5}], {duration:1000, easing:"ease-in-out", fill:"forwards"}).onfinish = done;
}
// the card itself, on the page but not visible yet: a secret border (won), borders to choose (pick) or medals (L)
function medalCard({won, pick, L = [], r = medalRank(L[L.length - 1])}){
  const phone = matchMedia("(max-width:900px)").matches, k = L[L.length - 1], m = medalOf(k), many = L.length > 1, own = won && won.startsWith("my"), d = document.createElement("div"); d.className = "medpop" + (won || pick ? " gift" : ""); d.setAttribute("role", "status");
  d.innerHTML = won ? `${frameOf(won).img ? `<img src="${frameFile(won, "top")}" alt="">` : ""}<span><b>${won === "xmas" ? "A heartfelt Merry Christmas from Damagecheck.IT" : own ? "Your custom banner is ready!" : "New border!"}</b><small>${own ? "It's with your secret borders." : `${won === "xmas" ? "Our gift: the" : "You unlocked the"} ${frameOf(won).n} border.`} Click to see it.</small></span>` : pick ? `${medalSvg(2, FRAME_NEXT, 1)}<span><b>New border!</b><small>You can choose ${pick > 1 ? pick + " borders" : "a border"} for your character. Click to choose.</small></span>` : `${medalPic(k)}<span><b>${many ? `${L.length} new medals!` : phone ? `${m.n}: ${medalName(m, r)}` : `${medalName(m, r)} medal!`}</b>${phone ? "" : `<small>${many ? L.map(x => medalOf(x).n).join(", ") : `${m.n}: ${m.d(m.at[r - 1]).replace(/^./, c => c.toLowerCase())}`}. Click to see ${many ? "them" : "it"}.</small>`}</span>`;
  d.insertAdjacentHTML("beforeend", `<button type="button" class="annhit" style="border:0;background:none;cursor:pointer" aria-label="See it"></button><button type="button" class="annx" aria-label="Close">✕</button>`);
  d.lastChild.onclick = ev => { ev.stopPropagation(); d.remove(); };
  const hd = document.querySelector("body > header"); d.style.top = Math.max(0, hd ? hd.getBoundingClientRect().bottom : 0) + (phone ? 6 : 14) + "px";
  document.body.appendChild(d); return d;
}
let medalUp = null, medalLoop = 0;
function medalPop(){ if (window.__win) return;
  const phone = matchMedia("(max-width:900px)").matches;
  const news = annOwn("medal") && medalQ.length, won = frameWon(), pick = !won && !news && annOwn("border") && framePicks() && Math.floor(medalTotal() / FRAME_PER) > (MED.picked || 0) ? framePicks() : 0, own = !!won && won.startsWith("my"); if (!news && !won && !pick || medalUp || document.hidden || document.querySelector(".modal.open,#welcome.on,#tour.on,.gcam,.eggov,.annpop".replace(".open", own ? ".open:not(#bannerModal)" : ".open") + (phone ? ",.updtoast" : ""))) return;
  const L = won ? ["b-" + won] : pick ? ["pick"] : medalQ.length > 2 ? medalQ.splice(0) : [medalQ.shift()], k = L[L.length - 1];
  if (won){ medalNew.add(k); medalAdd("told", won); if (own) banSound(true); }
  const d = medalUp = medalCard({won, pick, L}); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("on")));
  const off = () => { d.classList.remove("on"); setTimeout(() => { d.remove(); medalUp = null; }, 350); },
    land = () => { if (d.isConnected && d.classList.contains("on")){ d.remove(); medalUp = null; medalCall(k); } },
    t = setTimeout(won || pick ? () => medalFly(d, land, own) : off, phone && !won && !pick ? 3500 : 7000);
  d.onclick = () => { clearTimeout(t); off(); medalGo(k); };
  d.lastChild.onclick = ev => { ev.stopPropagation(); clearTimeout(t); off(); if (won || pick) medalCall(k); };   // closed = the same as leaving it alone: a new border still flashes on My Profile, and it isn't told again
}
// a click on a notice: to the medals on My Profile. A medal opens the window on it (Niels, 26 Dec); for a border the All borders button there flashes until you click it (Niels, 28 Dec)
function medalGo(k){ $("bannerModal").classList.remove("open"); const call = k === "pick" || k.startsWith("b-"); if (call) medalCall(k); location.hash = "#profile"; setTimeout(() => { const s = $("profMedals"); if (s) s.scrollIntoView({block:"center"}); if (!call) medalOpen(null, k); }, 60); }
function medalCall(k){ MED.call = k; MED.called = false; if (k === "pick") MED.picked = Math.floor(medalTotal() / FRAME_PER); medalSave(); medalDraw(); }
// after auth.js has started (it comes last in the build)
setTimeout(() => { medalAdd("day"); medalCheck(); medalDraw(); medalSync(); medalLoop = setInterval(() => { medalPop(); frameDraw(); }, 1000); }, 0);
