/* ---------- phone layout helpers: a foldable character editor, a slim sticky header ---------- */
(function(){
  const MQ = matchMedia("(max-width:900px)");
  const isM = () => MQ.matches;

  /* phones: the page shows in one go. Wait until the data is in and drawn and the pictures on the first screens are there, then call show (page2.html has a 4 s limit) */
  if (window.__phone1) window.__bootWait = show => {
    let still = 0;
    const pics = () => [...document.querySelectorAll("main img")].some(i => !i.complete && !i.closest(".mobpic.spr") && i.offsetParent && i.getBoundingClientRect().top < innerHeight * 1.5);
    const t = setInterval(() => {
      const busy = RS_T || dataBusy() || (document.fonts && document.fonts.status === "loading") || pics();
      still = busy ? 0 : still + 1;
      if (still >= 4 || !document.documentElement.classList.contains("boot")){ clearInterval(t); show(); }
    }, 40);
  };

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

  MQ.addEventListener("change", hdr);
  addEventListener("resize", hdr);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(hdr, 0)); else setTimeout(hdr, 0);
  setTimeout(hdr, 800);
})();
