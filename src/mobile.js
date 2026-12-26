/* ---------- phone layout helpers: shorter lists with "show more", a foldable character editor, a slim sticky header ---------- */
(function(){
  const MQ = matchMedia("(max-width:900px)");
  const isM = () => MQ.matches;

  /* phones: the page shows in one go. Wait until the data is in and drawn and the pictures on the first screens are there, then call show (page2.html has a 4 s limit) */
  if (window.__phone1) window.__bootWait = show => {
    let still = 0;
    const pics = () => [...document.querySelectorAll("main img")].some(i => !i.complete && !i.closest(".mobpic.spr") && i.offsetParent && i.getBoundingClientRect().top < innerHeight * 1.5);
    const t = setInterval(() => {
      const busy = RS_T || dataBusy() || !(MOBSPR.d || MOBSPR.off) || (document.fonts && document.fonts.status === "loading") || pics();
      still = busy ? 0 : still + 1;
      if (still >= 4 || !document.documentElement.classList.contains("boot")){ clearInterval(t); show(); }
    }, 40);
  };

  /* long lists: the first half, the rest follows while scrolling (computers only: phones show every row at once, adding rows blinked) */
  const LISTS = [
    {box:"tbody", item:":is(tr[data-id],tr[data-item],tr[data-map])", first:15, step:15, what:"monsters", table:true, auto:true, half:true, all:true},
  ];
  const shown = {};
  function page(L){
    const box = document.getElementById(L.box); if (!box) return;
    box.querySelectorAll(":scope > .mmore").forEach(e => e.remove());
    const items = [...box.querySelectorAll(":scope > " + L.item)];
    const first = L.half ? Math.max(L.first, Math.ceil(items.length / 2)) : L.first;
    const lim = shown[L.box] || first;
    const on = !isM() && L.all, rest = items.length - lim, fade = on && rest > 0 && !!L.auto;
    // mf1..mf3: the last three shown rows fade out while more is coming
    items.forEach((e, i) => { e.classList.toggle("mhid", on && i >= lim); for (let k = 1; k <= 3; k++) e.classList.toggle("mf" + k, fade && i === lim - k); });
    const wrap = box.closest(".tablewrap"); if (wrap) wrap.classList.toggle("hasmore", on && rest > 0 && !!L.auto);
    if (!on || rest <= 0) return;
    const n = Math.min(rest, L.step), lbl = `Show ${n === rest ? "all " : ""}${n} more ${L.what} ▾`;
    const btn = `<button type="button" class="btn mmorebtn" data-mmore="${L.box}">${lbl}<small>${items.length - rest} of ${items.length} shown</small></button>`;
    box.insertAdjacentHTML("beforeend", L.table ? `<tr class="mmore"><td colspan="99">${btn}</td></tr>` : `<div class="mmore">${btn}</div>`);
    // the monster list loads the next ones by itself when you scroll to its end
    if (L.auto && "IntersectionObserver" in window){
      const m = box.querySelector(":scope > .mmore");
      if (!L.io) L.io = new IntersectionObserver(es => { if (es.some(x => x.isIntersecting)) more(L); }, {rootMargin:"0px 0px 600px 0px"});
      L.io.disconnect(); L.io.observe(m);
    }
  }
  function more(L){ const box = document.getElementById(L.box), n = box ? box.querySelectorAll(":scope > " + L.item).length : 0;
    const first = L.half ? Math.max(L.first, Math.ceil(n / 2)) : L.first; shown[L.box] = (shown[L.box] || first) + L.step; busy.add(L.box); page(L); setTimeout(() => busy.delete(L.box), 0); }
  const busy = new Set();
  function watch(L){
    const box = document.getElementById(L.box); if (!box || box.__mw) return; box.__mw = true;
    new MutationObserver(() => { if (busy.has(L.box)) return; busy.add(L.box); try { page(L); } finally { setTimeout(() => busy.delete(L.box), 0); } }).observe(box, {childList:true});
    page(L);
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-mmore]"); if (!b) return;
    const L = LISTS.find(x => x.box === b.dataset.mmore); if (!L) return;
    more(L);
  });
  // a new search / filter starts the monster list short again
  document.addEventListener("input", e => { if (e.target.closest("#inSearch, .toolbar, #filterPanel")) delete shown.tbody; }, true);

  /* character editor folds away on phones once a character is loaded: the card on top already shows level, job and ACC */
  function cbButton(){
    const a = document.querySelector("#charbar .cb-actions"); if (!a || a.querySelector(".cbedit")) return;
    a.insertAdjacentHTML("afterbegin", `<button type="button" class="btn small cbedit" aria-expanded="false">✎ Edit character &amp; buffs <span>▾</span></button>`);
  }
  function cbSync(){ const b = document.querySelector("#charbar .cbedit"); if (!b) return; const on = document.body.classList.contains("cbopen"); b.setAttribute("aria-expanded", on); b.querySelector("span").textContent = on ? "▴" : "▾"; b.firstChild.textContent = on ? "✎ Close editor " : "✎ Edit character & buffs "; }
  document.addEventListener("click", e => {
    if (!e.target.closest("#charbar .cbedit")) return;
    // one editor on phones: level / ACC / job / skill and the stats, potions and buffs open together
    const on = !document.body.classList.contains("cbopen"); document.body.classList.toggle("cbopen", on);
    try { const S = window.__mf.getS(); if (!!S.moreOpen !== on){ S.moreOpen = on; window.__mf.renderAll(); } } catch(x){}
    cbSync();
    if (document.body.classList.contains("cbopen")){ const g = document.querySelector("#charbar .cb-groups"); if (g) setTimeout(() => g.scrollIntoView({behavior:"smooth", block:"start"}), 30); }
  });

  /* sticky header: on phones only the page tabs stay on screen, the rest scrolls away */
  function hdr(){
    const h = document.querySelector("body > header, header"), n = h && h.querySelector(".nav"); if (!h || !n) return;
    // measure everything first, then set: in turns, every one of them made the browser lay out the whole page again
    const f = document.querySelector("body > .sitefoot"), top = n.offsetTop, nh = n.offsetHeight, fh = f && f.offsetHeight, st = document.documentElement.style;
    st.setProperty("--hdrHide", isM() && top > 40 ? top - 6 + "px" : "0px");
    st.setProperty("--navH", isM() ? (nh + 12) + "px" : "0px");
    if (f) st.setProperty("--footH", fh + "px");
  }


  /* top-5 options (priority, hits to kill) */
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-ttopts]"); if (!b) return;
    window.TTOPTS = !window.TTOPTS; const o = b.parentElement.querySelector(".ttopts"); if (o) o.classList.toggle("open", window.TTOPTS);
    b.setAttribute("aria-expanded", !!window.TTOPTS); const sp = b.querySelector(":scope > span"); if (sp) sp.textContent = window.TTOPTS ? "▴" : "▾";
  });

  /* fold-outs in the monster page */
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-mfold]"); if (!b) return;
    const k = b.dataset.mfold, box = b.parentElement.querySelector(`[data-mfoldbox="${k}"]`); if (!box) return;
    const on = !box.classList.contains("open"); box.classList.toggle("open", on); if (k === "acc") window.MFOLD_ACC = on;
    b.firstChild.textContent = on ? "Fewer accuracy numbers ▴" : "More accuracy numbers ▾";
    if (on) setTimeout(() => box.scrollIntoView({behavior:"smooth", block:"nearest"}), 30);
  });

  /* phone editor: tap a folded section's title to open it */
  document.addEventListener("click", e => {
    if (!isM()) return;
    const h = e.target.closest("#more .mgfold > h4"); if (!h || e.target.closest("button:not(h4 *), a")) { if (!h) return; }
    const box = h.closest(".mgfold"); box.classList.toggle("gopen");
    if (box.classList.contains("gopen")) setTimeout(() => box.scrollIntoView({behavior:"smooth", block:"nearest"}), 30);
  });

  /* pc: Potions & food box height follows the Stats / Buffs boxes (+ a bit), the rest scrolls */
  function potH(){
    const m = document.getElementById("more"); if (!m) return;
    if (isM()){ m.style.removeProperty("--potH"); return; }
    const a = m.querySelector(".mstats"), b = m.querySelector(".mbuffs"); if (!m.offsetParent) return;   // Stats can stand up beside Character (cbPlace)
    const nat = el => { if (!el) return 0; const a0 = el.style.alignSelf; el.style.alignSelf = "start"; const v = el.offsetHeight; el.style.alignSelf = a0; return v; };
    m.style.setProperty("--potH", Math.max(nat(a) + 60, nat(b) + 60, 290) + "px");
  }
  new MutationObserver(() => requestAnimationFrame(potH)).observe(document.body, {attributes:true, attributeFilter:["class"]});
  addEventListener("resize", potH); document.addEventListener("click", () => setTimeout(potH, 30));
  new ResizeObserver(() => requestAnimationFrame(potH)).observe(document.querySelector("#more .mbuffs"));   // dragging the line next to it

  function all(){ potH(); LISTS.forEach(watch); LISTS.forEach(page); cbButton(); cbSync(); hdr(); }
  MQ.addEventListener("change", all);
  addEventListener("resize", hdr);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(all, 0)); else setTimeout(all, 0);
  setTimeout(all, 800);
})();
