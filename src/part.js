/* ================= THE CHARACTER BLOCK ON QUESTER =================
   Quester shows this site in a frame as ../?win=char (its assets/dchead.js): only the character block, so it is always the same one with the same border, guild, medals and score.
   html.part and the copy of the storage it works on: the head of page2.html. Nothing can be changed here: a click goes to that part of the real site.
   It tells the page around it {h: height}, once it is ready and every time that changes */
if (window.__inPart){
  $("inName").readOnly = true; $("inName").tabIndex = -1; $("inName").title = "";
  addEventListener("click", ev => {
    const a = ev.target.closest("a[href]"), b = ev.target.closest("button,[role=button],.gscore"), ed = ev.target.closest(".edb"); if (a && a.target === "_blank") return;
    ev.preventDefault(); ev.stopImmediatePropagation(); if (!a && !b) return;
    if (ed) sessionStorage.setItem("dc-open", `.edb[data-ed=${ed.dataset.ed}]`);
    if (b && b.id === "cbClaim") claimKeep();
    top.location.href = a ? a.href : location.pathname + (b.matches(".mslot") ? "#profile" : b.matches(".gscore") ? "#gear" : "");
  }, true);
  for (const k of ["paste", "drop", "dragstart"]) addEventListener(k, ev => { ev.preventDefault(); ev.stopImmediatePropagation(); }, true);
  let h = 0; const tell = () => { const n = Math.ceil($("pageCalc").getBoundingClientRect().height); if (n !== h) __win({h: h = n}); };
  setTimeout(() => {   // the page is ready
    { const name = (parent.__dcHead || {}).name, L = HIST.snaps.filter(s => charKey(s.name) === name); if (name && charKey(S.charName) !== name && L.length) histUse(L.reduce((a, b) => (b.t || 0) > (a.t || 0) ? b : a).id); }   // Quester follows another character than the one open here
    tell(); new ResizeObserver(tell).observe($("pageCalc"));
  }, 0);
}
