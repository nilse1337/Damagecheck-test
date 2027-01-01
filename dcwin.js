/* The windows of Damage Check (item, monster, map) over another page of the site, such as maple-leaf/ and Quester: the main site itself in a frame, showing nothing but those windows, with the
   visitor's own character. So they are always the same everywhere. The other half: ?win in page2.html, share.js and droplist.js.
   A page only loads this file: every link to #drops/item-<id>, #maps/map-<id> or #monsters/mob-<id> of the main site then opens here (ctrl or middle click: a new tab as before).
   #maps/map-<id>?npc=<npc id> lights up an NPC on its map. An item may also have its picture id.
   dcWin(hash, missing)  opens one from a script; missing() is called when Damage Check doesn't know it (a link opens in a new tab then)
   dcWin.look = () => ({theme:"light"|"dark", st:"<style number>"})  how it must look, both may be left out: then as on the main site */
(() => {
  const ROOT = new URL(".", document.currentScript.src).href, GAME = /^#(monsters\/mob|maps\/map|drops\/item)-\d+/;
  let box, fr, look = "", up = false, old = false, goal = "", miss = null, asked = "";
  const css = `.dcwin{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;overflow:hidden;color-scheme:light}.dcwin:not([open]){display:block;visibility:hidden;pointer-events:none}
.dcwin::backdrop{background:rgba(4,7,12,.5);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}.dcwin iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:none;color-scheme:light;opacity:0}.dcwin.on iframe{opacity:1}
.dcwin[open]:not(.on)::after{content:"";position:absolute;left:50%;top:50%;width:38px;height:38px;margin:-19px;box-sizing:border-box;border-radius:50%;border:4px solid rgba(255,255,255,.3);border-top-color:#fff;animation:dcwin .8s linear infinite}@keyframes dcwin{to{transform:rotate(1turn)}}
html:has(.dcwin[open]){overflow:hidden}`;
  const go = hash => { asked = hash; fr.contentWindow.location.replace(ROOT + look + hash); };
  function load(){   // also on mouse-over, so the window is often there by the click
    const q = "?" + new URLSearchParams({win:1, ...(dcWin.look ? dcWin.look() : {})}); if (fr && q === look && !old) return;
    if (!box){ document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`); box = document.createElement("dialog"); box.className = "dcwin"; box.setAttribute("aria-label", "Damage Check"); document.body.append(box);
      box.addEventListener("click", () => box.close()); box.addEventListener("close", () => { box.classList.remove("on"); goal = ""; if (up && asked) go("#monsters"); asked = ""; if (history.state && history.state.dcwin) history.back(); }); }
    if (fr) fr.remove(); look = q; up = old = false; fr = document.createElement("iframe"); fr.title = "Damage Check"; fr.src = ROOT + q; box.append(fr);
  }
  window.dcWin = (hash, missing) => { load(); miss = missing; goal = hash; if (!box.open){ box.showModal(); if (!(history.state && history.state.dcwin)) history.pushState({...history.state, dcwin:1}, ""); } if (up) go(goal); };
  addEventListener("popstate", () => { if (box && box.open && !(history.state && history.state.dcwin)) box.close(); });   // Back closes the window, not the page
  addEventListener("message", e => {
    if (!fr || e.source !== fr.contentWindow || e.origin !== new URL(ROOT).origin || !e.data) return; const m = e.data.dcwin;
    if (m === "ready"){ up = true; if (goal) go(goal); }
    else if (!box.open || !asked) return;
    else if (m === "open"){ box.classList.add("on"); fr.contentWindow.focus(); }
    else if (m === "shut" || m === "none"){ asked = ""; box.close(); if (m === "none" && miss) miss(); }
  });
  addEventListener("storage", e => { if (/^(msacc-|dc_)/.test(e.key || "msacc-")) old = true; });   // the character changed in another tab: a fresh frame next time
  const at = e => { const a = e.target.closest && e.target.closest("a[href]"); if (!a) return ""; const [u, h] = a.href.split("#"); return (u === ROOT || u === ROOT + "index.html") && GAME.test("#" + h) ? "#" + h : ""; };
  for (const k of ["pointerover", "focusin"]) document.addEventListener(k, e => { if (at(e)) load(); });
  document.addEventListener("click", e => { const h = at(e); if (!h || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); const u = e.target.closest("a[href]").href; dcWin(h, () => open(u, "_blank", "noopener")); });
})();
// buddy requests, on every page that has these windows
document.head.append(Object.assign(document.createElement("script"), {src: new URL("buddybell.js", document.currentScript.src).href, onload: () => buddyBell.watch()}));
// the stripe of the test site (deploy_test.sh) on the test copy of Quester. Here and not in quester-proef/, so a fresh copy of Quester keeps it; damagecheck.it has no such folder
if (location.pathname.includes("/quester-proef/")) document.body.insertAdjacentHTML("afterbegin", '<div id="testBar" style="position:fixed;top:0;left:0;right:0;z-index:2147483647;background:repeating-linear-gradient(45deg,#f59e0b 0 14px,#111 14px 28px);height:4px;pointer-events:none"></div>');
