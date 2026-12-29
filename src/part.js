/* ================= THE CHARACTER BLOCK IN ANOTHER PAGE =================
   party-finder/ shows this site in a frame as ../?part=char: only the character block (picture, border, medals, stats to change) and everything that opens from it, such as the scan.
   So it is always the same block, with the visitor's own character. html.part (set in the head of page2.html) hides the rest. The page around it is on the same address and has window.dcPart(what):
     {h: height, open: a window needs the whole screen, name, world, theme, scheme, scanned: the shown values are from a scan} · "chars" after a scan was saved. That page sets --partTop here while a window has the whole screen
   and calls window.__part: world(w), theme(t), scan(), claim() = send this scan again, now that you are logged in */
if (window.__inPart){
  const tell = x => { try { parent.dcPart(x); } catch(e){} }, root = document.documentElement, bar = $("charbar"), row = document.createElement("div");
  WELCOME_PEEK = true; $("welcome").classList.remove("on"); row.className = "partrow"; row.innerHTML = `<a class="btn small" href="#profile">My Profile</a><a class="btn small" href="#history">Characters</a><a class="btn small" href="#gear">Gear</a>`; row.append($("btnNewScan")); bar.querySelector(".cempty .note").textContent = "Press Get started! to scan it."; $("pageCalc").prepend(row);
  // other pages of the site open for real, not in the frame. A scan that jumps to Gear by itself stays here
  const out = h => { top.location.href = location.pathname + h; };
  document.addEventListener("click", ev => { const a = ev.target.closest("a[href]"), h = a ? a.getAttribute("href") : ev.target.closest("[data-opengear]") ? "#gear" : ""; if (!h || a && (a.target === "_blank" || a.hasAttribute("download"))) return;
    if (/^(#|\?|(?!\w+:)[\w./])/.test(h) && !(ev.ctrlKey || ev.metaKey || ev.shiftKey)){ ev.preventDefault(); ev.stopPropagation(); if (h[0] === "#") h.length > 1 && out(h); else top.location.href = a.href; } }, true);
  addEventListener("hashchange", () => { const h = location.hash; if (!h || h === "#calc") return; history.replaceState(null, "", location.pathname + location.search); renderPage(); if (/^#(profile|char|history)/.test(h)) out(h); });
  // a window that covers everything gets the whole screen; the block stays where it is meanwhile
  const big = () => [...document.body.querySelectorAll(".modal.open,.gcam,.mpcrop,.mphelp,.piczoom,.tour.on"), ...document.body.children].some(e => { const s = getComputedStyle(e); if (s.position !== "fixed" || s.display === "none" || s.visibility === "hidden" || s.pointerEvents === "none") return false; const r = e.getBoundingClientRect(); return r.width >= innerWidth * .9 && r.height >= innerHeight * .9; });
  let old = "", wait = 0;
  const look = () => { wait = 0; const x = {h:Math.ceil($("pageCalc").getBoundingClientRect().height), open:big(), name:S.charImported ? S.charName || "" : "", world:cozyWorld(), theme:S.theme === "light" ? "light" : "dark", scheme:getComputedStyle(root).colorScheme, scanned:!!S.charImported && S.scanOf === cpId({world:cozyWorld(), name:S.charName || ""})}, k = JSON.stringify(x);
    if (k !== old){ old = k; tell(x); } };
  const soon = () => { if (!wait) wait = setTimeout(look, 30); };
  new ResizeObserver(soon).observe($("pageCalc")); new MutationObserver(soon).observe(root, {subtree:true, childList:true, attributes:true, attributeFilter:["class", "style", "hidden"]}); addEventListener("resize", soon); soon();
  { const post = window.__dcPost; if (post) window.__dcPost = async (path, b) => { const r = await post(path, b); if (path === "/scan" && r.ok) tell("chars"); return r; }; }
  window.__part = {world:w => { S.cozyWorld = w; renderAll(); }, theme:t => { S.theme = t; renderAll(); }, scan:() => $("btnNewScan").click(), claim:() => charSend()};
}
