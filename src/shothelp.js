/* ---------- the ? on every window that takes a screenshot: how to make one with Windows+Shift+S ----------
   [data-shot] = a ? button: "stat", "gear" or "buddy" (what to capture), "imp" = the step the import window is on. PC only: on phones the ? is hidden, there you pick a picture */
const SHOT_ROWS = (cls, rows) => rows.map(([k, v]) => `<p class="${cls}"><i>${k}</i><span>${v}</span></p>`).join("");
const SHOT_WIN = (title, body, cls = "") => `<div class="shw ${cls}"><div class="sht">${title}<i>✕</i></div>${body}</div>`;
/* pic(sel): the window as it looks in the game, drawn here; sel = the box you drag, placed around what belongs in the screenshot */
const SHOT = {
  stat:{tab:"Stat window", open:"In MapleStory, open <b>CHARACTER STAT</b> and click <b>DETAIL ▸</b>, so the right half is open too.", drag:"the whole window, both halves", paste:"Your stats are read by themselves.",
    pic:sel => `<div class="shg shstat">${SHOT_WIN("CHARACTER STAT", SHOT_ROWS("p", [["NAME", "Your name"], ["JOB", "THIEF"], ["LEVEL", "17"], ["HP", "598/598"], ["MP", "473/482"], ["EXP.", "7110 (64%)"]]) + SHOT_ROWS("g", [["STR", "12"], ["DEX", "10"], ["INT", "4"], ["LUK", "80"]]) + `<div class="shf">ABILITY POINT <b>DETAIL ▸</b></div>`)}<div class="shw shr">${SHOT_ROWS("b", [["ATTACK", "31 - 86"], ["WEAPON DEF.", "37"], ["MAGIC", "2"], ["MAGIC DEF.", "1"], ["ACCURACY", "50"], ["EVASION", "44"], ["CRIT. RATE", "6%"], ["SPEED", "100%"]])}<div class="shf"></div></div>${sel}</div>`},
  gear:{tab:"Item", open:"In MapleStory, open <b>EQUIPMENT INVENTORY</b> and rest your mouse on an item, so its info box shows. <b>Leave the mouse there</b> during step 2.", drag:"the whole info box, down to its last line", paste:"One item per screenshot. Do the same for your next item.",
    pic:sel => `<div class="shg shgear">${SHOT_WIN("EQUIPMENT INVENTORY", `<div class="sheq">${["", "brown apprentice hat", "", "blue moon", "blue justice cape", "blue wizard robe", "", "wooden wand", "work gloves", "", "", ""].map(n => `<u>${n ? iconImg(itemIconId(n), "") : ""}</u>`).join("")}</div>`)}<div class="shtip"><b>Blue Justice Cape (+4)</b><div><u>${iconImg(itemIconId("blue justice cape"), "")}</u><span>REQ LEV : 35<s>REQ STR : 0<br>REQ DEX : 0<br>REQ INT : 0</s></span></div><hr><span>· Type: Cape<br>· INT: +3<br>· Weapon Def.: +16<br>· Accuracy: +6</span>${sel}</div><span class="shcur">➤</span></div>`},
  cinfo:{tab:"Character info", open:"In MapleStory, <b>double-click your character</b>. The <b>CHARACTER INFO</b> window opens.", drag:"the whole window", paste:"Your picture, level, job and fame are read by themselves.",
    pic:sel => `<div class="shg">${SHOT_WIN("CHARACTER INFO", `<div class="shci"><u>🧍</u><div>${SHOT_ROWS("p", [["LEVEL", "17"], ["JOB", "Rogue"], ["FAME", "0"], ["GUILD", "-"]])}</div></div><div class="shf">Your name</div>`)}${sel}</div>`},
  buddy:{tab:"Friends", open:"In MapleStory, open <b>Maple Social</b> on the tab <b>Buddy</b>.", drag:"the whole window", paste:`More friends than fit? Scroll down in the game and take the next one, ${FR_PICS} at most.`,
    pic:sel => `<div class="shg">${SHOT_WIN("MAPLE SOCIAL", `<div class="shtab">Buddy</div><div class="shbl">${[["Your name", "Rogue", 17], ["Slimey", "Cleric", 42], ["Snailo", "Hunter", 38], ["Friend 4", "Page", 51], ["Piggles", "Fighter", 46]].map(r => `<p><span>${r.join("</span><span>")}</span></p>`).join("")}</div>`)}${sel}</div>`}};
const shotBtn = k => `<button type="button" class="shotq" data-shot="${k}" title="How to take a screenshot" aria-label="How to take a screenshot">?</button>`;
const shotKeys = (...k) => `<div class="shk">${k.map(x => `<kbd>${x}</kbd>`).join("<em>+</em>")}</div>`;
/* what can be pasted where you are now: the other kinds would end up in the wrong place */
function shotKinds(k){
  if (k === "buddy") return [k];
  if (!$("impModal").classList.contains("open")) return ["stat", "gear"];
  return IMPW.only ? [IMPW.only] : ["stat", "cinfo", "gear"];
}
function shotNow(k){ if (k !== "imp") return k; if (IMPW.only) return IMPW.only; const s = IMPW.step; return s === "gear" ? "gear" : /^cinfo/.test(s) ? "cinfo" : IMPW.qview ? qTarget() : "stat"; }
function shotDraw(k, L){
  $("shotTitle").textContent = "✂ How to take a screenshot";
  const x = SHOT[k], step = (n, t, d, pic) => `<li><div class="shs" aria-hidden="true">${pic}</div><div class="shx"><span class="wn">${n}</span><div><b>${t}</b><p>${d}</p></div></div></li>`;
  $("shotBody").innerHTML = (L.length > 1 ? `<div class="shtabs" role="group" aria-label="What do you want to capture?">${L.map(i => `<button type="button" class="btn small${i === k ? " primary" : ""}" aria-pressed="${i === k}" data-shottab="${i}">${SHOT[i].tab}</button>`).join("")}</div>` : "")
    + `<ol class="shsteps">${step(1, "Open it in the game", x.open, x.pic(""))}
      ${step(2, "Press Windows + Shift + S", "Hold down <kbd>Windows</kbd> and <kbd>Shift</kbd>, then press <kbd>S</kbd>. Your screen turns darker and a small bar shows at the top. Pick the rectangle in it.", `<div class="shbar"><i class="on">▭</i><i>◌</i><i>❐</i><i>🖵</i><i>✕</i></div>${shotKeys("⊞ Windows", "⇧ Shift", "S")}`)}
      ${step(3, "Drag a box around it", `Press the left mouse button at <b class="shab">A</b>, keep it down, move to <b class="shab">B</b> and let go. Capture ${x.drag}.`, x.pic(`<div class="shsel"><b class="shab">A</b><b class="shab">B</b></div>`))}
      ${step(4, "Paste it here", `Come back to this page and press <kbd>Ctrl</kbd> + <kbd>V</kbd>. Windows already copied your screenshot, you don't have to save it. ${x.paste}`, `${shotKeys("Ctrl", "V")}<div class="shok">✓ Pasted</div>`)}</ol>
    <div class="shtips"><b>Doesn't work?</b><ul>
      ${k === "gear" ? "<li><b>The info box is gone:</b> keep the mouse still on the item while you press the keys. Once the screen is darker, the picture stands still and you can move.</li>" : ""}
      <li><b>The keys do nothing:</b> open the Windows Start menu, type <b>Snipping Tool</b>, open it and click <b>New</b>.</li>
      <li><b>Pasting does nothing:</b> click once on an empty part of this page and press <kbd>Ctrl</kbd> + <kbd>V</kbd> again.</li>
      <li><b>It can't be read:</b> make sure nothing covers the window and no edge is cut off.${k === "stat" ? ' <button type="button" class="btn small" data-scantut="1">See right and wrong</button>' : ""}</li></ul></div>`;
}
document.addEventListener("click", ev => {
  const b = ev.target.closest("[data-shot],[data-shottab]"); if (!b) return; ev.preventDefault(); ev.stopPropagation();   // the box under the ? doesn't get the click
  const k = b.dataset.shottab || shotNow(b.dataset.shot), M = $("shotModal"); shotDraw(k, shotKinds(k));
  if (b.dataset.shottab){ $("shotBody").querySelector(`[data-shottab="${k}"]`).focus(); return; }
  closeStarPop(); M.classList.add("open"); M.scrollTop = 0; setTimeout(() => M.querySelector("[data-close]").focus(), 30);
}, true);
// a screenshot pasted while the explanation is open goes to the window (or page) under it
document.addEventListener("paste", ev => { if ([...((ev.clipboardData || {}).items || [])].some(i => /^image\//.test(i.type))) $("shotModal").classList.remove("open"); }, true);
/* ---------- before the first stat window scan: how the window has to be on the screen, right and wrong (Niels, 27 Dec). Opens by itself once per browser ---------- */
const SCANTUT_KEY = "dc_scantut_v1";
function scanTut(next){   // next: what the last button goes on with
  try { localStorage.setItem(SCANTUT_KEY, "1"); } catch(e){}
  const gau = (n, v, c, p) => `<span class="shgau" style="--c:${c};--p:${p}%">${n}<s>[${v}]</s><i></i></span>`;   // the game's two rows at the bottom, after Niels's screenshot of 28 Dec
  const bar = `<div class="shui"><div><span class="shchat"><b>Party</b></span><u class="g">✉</u><u>👕</u><u>👜</u><u>📊</u><u>📒</u><u class="r">⏏</u><u class="r">⬆</u></div>
    <div class="shlow"><span class="shlv">LV.<i>1</i><i>7</i></span><span class="shwho">Thief<br>Your name</span>${gau("HP", "598/598", "#d8231f", 100)}${gau("MP", "473/482", "#2f9be8", 98)}${gau("EXP.", "64.12%", "#a9cf1f", 64)}<span class="shbtn r">CASH SHOP</span><span class="shbtn">MENU</span><span class="shbtn">SHORT CUT</span></div></div>`;
  const card = (cls, ok, t, d) => `<li><div class="shs shgame ${cls}" aria-hidden="true">${bar}${SHOT.stat.pic("")}</div><div class="shx"><span class="shmark ${ok ? "yes" : "no"}">${ok ? "✓" : "✕"}</span><div><b>${t}</b><p>${d}</p></div></div></li>`;
  $("shotTitle").textContent = "📷 Before you scan";
  $("shotBody").innerHTML = `<ol class="shsteps">
      ${card("", true, "Right: everything in view", "Both halves of <b>CHARACTER STAT</b> are open and nothing covers them.")}
      ${card("shut", false, "Wrong: the right half is closed", "Click <b>DETAIL ▸</b> in the window. Your attack, magic and accuracy are in that half.")}
      ${card("low", false, "Wrong: over the bar at the bottom", "Drag the window up, so it doesn't cover the bar with your level, HP, MP and EXP.")}
      ${card("cut", false, "Wrong: partly off the screen", "Drag the window to the middle, so every edge is on your screen.")}</ol>
    <div class="shgo"><button type="button" class="btn primary" data-scantutok="1">Got it</button></div>`;
  const M = $("shotModal"), ok = M.querySelector("[data-scantutok]"); ok.onclick = () => { M.classList.remove("open"); if (next) next(); };
  M.classList.add("open"); M.scrollTop = 0; setTimeout(() => ok.focus({preventScroll:true}), 30);
}
const scanTutNew = () => { try { return !localStorage.getItem(SCANTUT_KEY); } catch(e){ return false; } };
document.addEventListener("click", ev => {
  if (ev.target.closest("[data-scantut]")) return scanTut();
  if (ev.target.closest("#shotModal")) return;
  setTimeout(() => { if (scanTutNew() && !matchMedia("(max-width:900px)").matches && $("impModal").classList.contains("open") && IMPW.only !== "gear" && !IMPW.lvl && IMPW.step === "stat" && !LIVE.stream && $("impResult").style.display === "none") scanTut(); }, 0);
});
// phones: only when you go for a picture of the stat window (typing it in needs no explanation)
document.addEventListener("click", ev => { const l = ev.target.closest("label"), i = l && l.querySelector('[data-mphoto="stat"]'); if (!i || !scanTutNew()) return; ev.preventDefault(); ev.stopPropagation(); scanTut(() => i.click()); }, true);
/* ---------- before the phone's camera scan: hold it straight, what the coloured lines mean, what comes next (Niels, 28 Dec). Opens on every "Try it" ----------
   kind: "stat", "cinfo" or "gear"; the colours and words are the ones of statCam and gearCam in gear.js */
function camTut(kind, next){
  const gear = kind === "gear", what = gear ? "the item's info box" : kind === "cinfo" ? "the CHARACTER INFO window" : "the CHARACTER STAT window", pic = SHOT[kind].pic("");
  const cam = (cls, c = "") => `<div class="shcam ${cls}" style="--c:${c}">${pic}</div>`, mark = ok => `<span class="shmark ${ok ? "" : "no"}">${ok ? "✓" : "✕"}</span>`;
  const col = (c, t, d) => `<span class="shcol"><i style="--c:${c}"></i><span><b>${t}</b> ${d}</span></span>`, W = "#fff", O = "#f97316", G = "#22c55e", R = "#ef4444";
  const step = (n, t, d, p) => `<li><div class="shs" aria-hidden="true">${p}</div><div class="shx"><span class="wn">${n}</span><div><b>${t}</b><p>${d}</p></div></div></li>`;
  $("shotTitle").textContent = "📱 How to scan with your phone";
  $("shotBody").innerHTML = `<ol class="shsteps shphone ${kind}">
      ${step(1, "Hold your phone straight in front of it", `${gear ? "In the game, rest your mouse on an item so its info box shows." : kind === "cinfo" ? "In the game, double-click your character." : "In the game, open <b>CHARACTER STAT</b> and click <b>DETAIL ▸</b>."} Then hold your phone flat in front of ${what}, as straight as you can. From an angle, numbers are easily misread.`,
        `<div class="shpair"><div>${cam("ph")}${mark(1)}</div><div>${cam("ph tilt")}${mark(0)}</div></div>`)}
      ${step(2, "Watch the colour of the lines", gear
        ? col(W, "White:", "still looking. Get the whole info box inside the outline.") + col(O, "Orange:", "found. Hold still.") + col(G, "Green:", "the photos are taken by themselves. Don't move yet.")
        : col(W, "White:", "still looking. Get the whole window inside the outline.") + col(R, "Red:", "something is off. The text at the top says what to do.") + col(G, "Green:", `found. Hold still, the photo${kind === "cinfo" ? " is" : "s are"} taken by ${kind === "cinfo" ? "itself" : "themselves"}.`),
        `<div class="shpair">${[W, gear ? O : R, G].map(c => cam("ln", c)).join("")}</div>`)}
      ${gear ? step(3, "Wait for ✓ Scanned, then the next item", "Scan all your items like this and tap <b>Continue</b>. Your items are read then, and you check every one before it is added.", `<div class="shscd"><i>✓</i><b>Scanned</b></div>`)
        : step(3, "Put your phone down and check", kind === "cinfo" ? "You see the photo first. Accept it and your level, job and fame are read." : "Your stats are read right away. Check every value, the scanner still makes mistakes.", `<div class="shscd"><i>✓</i><b>${kind === "cinfo" ? "Got it!" : "Reading… 100%"}</b></div>`)}</ol>
    <div class="shgo"><button type="button" class="btn primary" data-camtutok="1">📱 Start scanning</button></div>`;
  const M = $("shotModal"), ok = M.querySelector("[data-camtutok]"); ok.onclick = () => { M.classList.remove("open"); next(); };
  M.classList.add("open"); M.scrollTop = 0; setTimeout(() => ok.focus({preventScroll:true}), 30);
}
