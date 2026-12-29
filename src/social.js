/* ================= AT A GLANCE: SOCIAL =================
   What your buddies on maple-leaf.it did last (Niels, 29 Dec 2026), next to the Your friends tile, which is the in-game buddy list. The page is maple-leaf/, the call is POST /social {op: "feed"} in auth/worker.js.
   An empty box filled by scDraw, in the look of Your friends (.frbox). Asks again after 5 minutes, only while the tile is there and the page is in view */
const SC = {t:0, d:null, inn:null};
const scAgo = t => { const m = (Date.now() - t) / 6e4; return m < 60 ? `${Math.max(1, Math.floor(m))} min` : m < 1440 ? `${Math.floor(m / 60)} h` : `${Math.floor(m / 1440)} d`; };
async function scLoad(){
  const inn = !!(window.__dcIn && __dcIn()); if (SC.inn !== inn) Object.assign(SC, {inn, t:0, d:null}); if (!inn || document.hidden || Date.now() - SC.t < 298e3) return; SC.t = Date.now();
  let r = null; try { r = await __dcPost("/social", {op:"feed", who:"bud", n:8}); } catch(e){}
  if (SC.inn !== inn) return; SC.d = r && r.ok ? r.posts : r && r.error === "no profile" ? "new" : "fail"; scDraw();
}
function socialTile(t, at, plain){ setTimeout(scDraw);
  return plain(t, at, "🍁", "#d8432f", "Social", "", "", `<div class="dctl dmgx frbox scbox"><div class="xrows frows" tabindex="0" role="group" aria-label="What your buddies did last"></div><a class="btn small" href="maple-leaf/">Open Maple Leaf</a></div>`); }
const scRow = p => `<div class="g2"><span class="gl"><a href="maple-leaf/#post/${esc(p.id)}">${esc(p.name)}</a></span><small>${scAgo(p.t)}</small><small class="gl scl">${esc(p.line)}</small></div>`;
function scDraw(){
  const B = document.querySelectorAll("#summary .scbox"); if (!B.length) return; scLoad(); const d = SC.d;
  B.forEach(b => { const q = s => b.querySelector(s), no = SC.inn && d === "new"; frPutHtml(q("a.btn"), no ? "Make your profile" : "Open Maple Leaf");
    frPutHtml(q(".frows"), !SC.inn ? "<p>New levels, drops and grind sessions of your buddies. Log in with Discord to see them.</p>" : !d ? "<p>Loading…</p>" : no ? "<p>See the new levels, drops and grind sessions of your buddies, and share your own.</p>"
      : d === "fail" ? "<p>Maple Leaf didn’t answer. It tries again by itself.</p>" : d.length ? d.map(scRow).join("") : `<p>Your buddies haven’t posted yet. <a href="maple-leaf/#buddies">Find more buddies</a></p>`); });
}
const socialNow = () => Array.isArray(SC.d) && SC.d.length ? SC.d[0].name : "";
setInterval(scDraw, 3e5); document.addEventListener("visibilitychange", () => { if (!document.hidden) scDraw(); });
