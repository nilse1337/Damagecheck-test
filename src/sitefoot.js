/* The footer of Damage Check for maple-leaf/: build.py puts the footer and its styles out of page2.html in here, so it is always the same one.
   A page loads ../sitefoot.js and calls siteFoot({dark: () => is it dark now, flip: () => the other mode}); it gives back a function that writes the text of the Light/Dark button again.
   The page sets the colours --bg --text --muted --accent --line on .sitefoot. A button that opens a window goes to the main site and opens it there (dc-open in page2.html). --footH is its height */
function siteFoot(mode){
  document.head.insertAdjacentHTML("beforeend", "<style>" + "/*__CSS__*/" + "</style>"); document.body.insertAdjacentHTML("beforeend", "/*__HTML__*/");
  const foot = document.querySelector("body > .sitefoot"), root = document.documentElement.style, T = foot.querySelector("[data-theme-tog]"), label = () => { const d = mode.dark(); T.textContent = d ? "☀ Light" : "🌙 Dark"; T.setAttribute("aria-label", `Switch to the ${d ? "light" : "dark"} version`); };
  label(); new ResizeObserver(() => root.setProperty("--footH", foot.getBoundingClientRect().height + "px")).observe(foot);
  foot.addEventListener("click", e => { const x = e.target.closest("button"); if (x === T){ mode.flip(); label(); } else if (x){ try { sessionStorage.setItem("dc-open", x.id ? "#" + x.id : x.dataset.cfopen ? `footer [data-cfopen="${x.dataset.cfopen}"]` : `footer [data-sfpop="${x.dataset.sfpop}"]`); } catch (err) {} location.href = "../"; } });
  // the bar under Ko-fi: how much of the costs of this month is paid
  fetch("https://damagecheck-auth.damagecheck.workers.dev/online").then(r => r.json()).then(d => { if (!d.goal) return; const k = foot.querySelector(".sf-kofi"), M = n => (n > 999 ? +n.toPrecision(3) : n || 0).toLocaleString("en", {style: "currency", currency: d.cur || "EUR", maximumFractionDigits: 0}); root.setProperty("--cost", Math.min(100, (d.got || 0) / d.goal * 100) + "%"); k.title = `${M(d.got)} of ${M(d.goal)} of the website costs this month`; k.lastElementChild.hidden = false; }).catch(() => {});
  return label;
}
