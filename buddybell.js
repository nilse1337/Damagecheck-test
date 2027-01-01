/* Buddy requests in a bubble at the Discord icon, on every site (Niels, 1 Jan 2027): who wants to be your buddy, with Accept and Decline, and for 5 seconds who said yes to you, with a button that adds the Your friends tile.
   Damage Check and the party finder load it from src/auth.js and give it what /me says; maple-leaf/ and Quester get it through dcwin.js and it asks /me itself (watch). The answer goes to POST /social {op: "bud"} (auth/worker.js, mlBell).
   buddyBell(buds, {at, add, left}): at() = the icon, add() = adds the tile here (without it the button goes to Damage Check), left(n) = so many requests are still open. A new buddy is left in dc_newbuds for the Your friends tile (friends.js).
   The cross only puts a request away for this tab; buddyBell.open() brings it back. The window event "buddybell" = you answered one */
(() => {
  const W = "https://damagecheck-auth.damagecheck.workers.dev", ROOT = new URL(".", document.currentScript.src).href, SHOW = 5000;
  const read = (k, s = localStorage) => { try { return JSON.parse(s.getItem(k)); } catch (e) { return null; } }, esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), token = () => (read("dc_auth_v1") || {}).token;
  const api = async (path, body) => { try { return await (await fetch(W + path, {method: body ? "POST" : "GET", headers: {Authorization: "Bearer " + token(), ...(body ? {"Content-Type": "application/json"} : {})}, body: body && JSON.stringify(body)})).json(); } catch (e) { return {ok: false}; } };
  const hasTile = () => ((read("msacc-fire-ice-v4") || {}).tiles || []).some(t => t && t.k === "friends"), later = () => read("dc_budlater", sessionStorage) || [];
  let buds = null, o = {}, box, now = null, T = 0, told = new Set();   // now = what the bubble shows: {k: "asks" | "yes" | "new", p: the person}

  function make(){
    document.head.insertAdjacentHTML("beforeend", `<style>.budbell{position:fixed;z-index:990;box-sizing:border-box;width:max-content;max-width:min(320px,calc(100vw - 24px));padding:12px 38px 12px 14px;border-radius:12px;background:#4752c4;color:#fff;font:500 14px/1.4 system-ui,sans-serif;text-align:left;box-shadow:0 8px 28px rgba(0,0,0,.45);transition:opacity .6s}
.budbell[hidden]{display:none}.budbell.bye{opacity:0}.budbell::before{content:"";position:absolute;width:12px;height:12px;background:inherit;rotate:45deg;left:var(--x,-99px);top:var(--y,-6px);margin-left:-6px}.budbell.off::before{display:none}
.budbell p{margin:0;color:inherit;font:inherit}.budbell b{font-weight:700;color:inherit}.budbell small{display:block;margin-top:2px;font-size:12px;color:#e3e6ff}.budbell div{display:flex;gap:8px;margin-top:10px}
.budbell div :is(button,a){font:600 14px/20px system-ui,sans-serif;padding:6px 14px;border-radius:8px;border:1px solid #fff;background:#fff;color:#333d9e;cursor:pointer;text-decoration:none}.budbell div .no{background:none;color:#fff}.budbell :is(button,a):disabled{opacity:.6}.budbell div :is(button,a):hover{background:#e3e6ff}.budbell div .no:hover{background:#333d9e}
.budbell .x{position:absolute;right:4px;top:4px;width:32px;height:32px;padding:0;border:0;border-radius:8px;background:none;color:#fff;font:16px/32px system-ui,sans-serif;text-align:center;cursor:pointer}.budbell :focus-visible{outline:2px solid #fff;outline-offset:2px}</style>`);
    box = document.createElement("div"); box.className = "budbell"; box.setAttribute("role", "status"); box.hidden = true; document.body.append(box);
    addEventListener("resize", place); addEventListener("scroll", place, {passive: true});
    box.addEventListener("pointerenter", stay); box.addEventListener("focusin", stay); box.addEventListener("pointerleave", fade); box.addEventListener("focusout", fade); box.addEventListener("click", click);
  }
  function place(){   // under the icon; beside it in a column on the left (Maple Leaf), above it in a bar at the bottom (phones there)
    if (!box || box.hidden) return; const a = o.at && o.at(), r = a && a.getBoundingClientRect(), {width: w, height: h} = box.getBoundingClientRect(), z = w / box.offsetWidth || 1, fit = (v, max) => Math.max(12, Math.min(v, max - 12)), see = r && r.width && r.bottom > 0 && r.top < innerHeight; box.classList.toggle("off", !see);
    const side = see && r.right < 120 && r.right + w + 24 < innerWidth, up = see && !side && r.bottom + h + 22 > innerHeight, x = side ? r.right + 10 : fit(see ? r.right - w : innerWidth, innerWidth - w), y = side ? fit(r.top + r.height / 2 - 24, innerHeight - h) : up ? r.top - h - 10 : see ? r.bottom + 10 : 12;
    box.style.left = x / z + "px"; box.style.top = y / z + "px"; /* z: Damage Check is 10% bigger on a big screen */ if (see){ box.style.setProperty("--x", side ? "0px" : Math.max(16, Math.min(r.left + r.width / 2 - x, w - 16)) / z + "px"); box.style.setProperty("--y", (side ? r.top + r.height / 2 - y - 6 : up ? h / z - 6 : -6) + "px"); }
  }
  const stay = () => { clearTimeout(T); box.classList.remove("bye"); };
  const fade = () => { if (!now || now.k === "asks" || box.matches(":hover") || box.contains(document.activeElement)) return; clearTimeout(T); T = setTimeout(() => { box.classList.add("bye"); T = setTimeout(next, 600, true); }, SHOW); };
  function next(done){
    if (now && now.k !== "asks" && !done) return;   // that one goes by itself
    const A = buds ? buds.asks.filter(p => !later().includes(p.pid)) : [], y = buds && buds.yes.find(p => !told.has(p.pid)), was = now;
    show(y ? {k: "yes", p: y} : A.length ? was && was.k === "asks" && A.find(p => p.pid === was.p.pid) ? was : {k: "asks", p: A[0]} : null);
  }
  function show(n){
    if (n && n === now) return place(); clearTimeout(T); now = n; if (!box){ if (!n) return; make(); } box.classList.remove("bye"); box.hidden = !n; if (!n) return; const {k, p} = n, name = `<b>${esc(p.name)}</b>`, tile = !hasTile();
    box.innerHTML = k === "asks" ? `<p>${name} wants to be your buddy<small>${[p.level && `Level ${+p.level}`, p.world === "zenith" ? "Zenith" : "Windia"].filter(Boolean).join(", ")}${buds.asks.length > 1 ? ` · ${buds.asks.length} requests` : ""}</small>${buds.fresh ? "<small>Accept also makes you a small Maple Leaf profile. Only buddies see its posts.</small>" : ""}</p><div><button type="button" data-yes>Accept</button><button type="button" class="no" data-no>Decline</button></div>`
      : `<p>${k === "yes" ? `${name} accepted your friend request. You are now buddies!` : `You and ${name} are now buddies!`}${tile ? " Check out the cool “Your friends” tile." : ""}</p>${tile ? `<div><a href="${location.hostname === "party-finder.it" ? "https://damagecheck.it/" : ROOT}#add-friends" data-tile>Click to add +</a></div>` : ""}`;
    box.insertAdjacentHTML("beforeend", `<button type="button" class="x" aria-label="Close">✕</button>`); place();
    if (k === "asks") return; fade(); if (k === "yes"){ told.add(p.pid); keep(p); api("/social", {op: "told", pid: p.pid}); }
  }
  const keep = p => { try { localStorage.setItem("dc_newbuds", JSON.stringify([...(read("dc_newbuds") || []), {world: p.world, name: p.name, job: p.job, level: p.level}])); } catch (e) {} dispatchEvent(new Event("buddybell")); };
  async function click(e){
    const b = e.target.closest("button,a"); if (!b) return; const {k, p} = now;
    if ("tile" in b.dataset){ if (o.add){ e.preventDefault(); o.add(); } return next(true); }
    if (b.className === "x"){ if (k === "asks") try { sessionStorage.setItem("dc_budlater", JSON.stringify([...later(), p.pid])); } catch (x) {} return next(true); }
    const on = "yes" in b.dataset, B = box.querySelectorAll("button"); B.forEach(x => x.disabled = true); const r = await api("/social", {op: "bud", pid: p.pid, on});
    if (!r.ok && r.error !== "not found"){ B.forEach(x => x.disabled = false); if (!box.querySelector("[data-bad]")) box.querySelector("p").insertAdjacentHTML("beforeend", "<small data-bad>That didn't work. Try again in a minute.</small>"); return place(); }
    buds.asks = buds.asks.filter(x => x.pid !== p.pid); if (o.left) o.left(buds.asks.length); if (on && r.ok){ show({k: "new", p}); keep(p); } else { next(true); dispatchEvent(new Event("buddybell")); }
  }
  window.buddyBell = (b, opt) => { buds = b; o = opt; if (!b && now) return show(null); next(); };
  buddyBell.open = () => { try { sessionStorage.removeItem("dc_budlater"); } catch (e) {} next(); };
  // Maple Leaf and Quester: with the login of Damage Check in this browser. Not while a tool stands in a frame on Maple Leaf: that one shows it
  const at = () => document.querySelector('#rail a[href="#buddies"]') || document.querySelector("[data-acct=menu],[data-acct=login]");
  buddyBell.look = async () => { if (document.hidden || document.body.classList.contains("intool")) return; const r = token() ? await api("/me") : {ok: true}; if (r.ok) buddyBell(r.buds || null, {at}); };
  buddyBell.watch = () => { buddyBell.look(); setInterval(buddyBell.look, 45e3); document.addEventListener("visibilitychange", buddyBell.look); };
})();
