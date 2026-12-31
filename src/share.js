/* ---------- the address bar shows what is open on the Monsters page: the list with its search and filters, and the windows, oldest first.
   #maps/map-010001010/mob-7?q=slime&cat=2 : whoever opens that address sees the same (the numbers are for their own character) ---------- */
const SHARE_RE = /^#(monsters|maps|drops)((?:\/(?:mob|item|map)-\d+)*)(?:\?(.*))?$/;
const shareRead = hash => { const m = SHARE_RE.exec(hash); return m && {tab:m[1] === "monsters" ? "mobs" : m[1], wins:m[2].split("/").slice(1).map(w => { const [k, id] = w.split("-"); return {k, id:k === "mob" ? "m" + id : id}; }), p:new URLSearchParams(m[3] || "")}; };
function shareWrite(tab, wins, p){
  const w = wins.filter(x => /^m?\d+$/.test(x.id)).map(x => `/${x.k}-${x.id.replace("m", "")}`).join("");   // own monsters exist only here
  return tab === "mobs" && !w && !String(p) ? "" : `#${tab === "mobs" ? "monsters" : tab}${w}${String(p) && "?" + p}`;
}
/* the monster list's settings: [name in the address, key in S, default, allowed values] */
const SHARE_S = [["region", "region", "all", () => [...$("fRegion").options].map(o => o.value)], ["status", "status", "all", () => [...$("fStatus").options].map(o => o.value)], ["el", "elFilter", "all", () => ELEMENT_FILTERS.map(e => e[0])],
  ["sort", "sort", "level:1", () => ["name", "level", "hp", "avoid", "hit", "missing", "ko", "exp", "eph", "mesos", "map"].flatMap(k => [k + ":1", k + ":-1"])]];
/* your own search settings per list stay on this device until you clear them. What a link brings along (LINKED) is only looked at, never stored over them */
const LISTS_KEY = "msacc-lists-v1", MOB_KEEP = ["search", "region", "status", "elFilter", "sort", "exclude", "exMode", "showSpecial"], LIST_KEEP = ["cat", "sort", "dir", "f"];
let LINKED = false;
const listsNow = () => { const g = (o, K) => Object.fromEntries(K.map(k => [k, o[k]])); return {mobs:g(S, MOB_KEEP), maps:g(MLS, LIST_KEEP), drops:g(DLS, LIST_KEEP)}; };
const listsKeep = () => { if (!LINKED && !window.__resetting) try { localStorage.setItem(LISTS_KEY, JSON.stringify(listsNow())); } catch(e){} };
function listsOwn(){
  let o = null; try { o = JSON.parse(localStorage.getItem(LISTS_KEY)); } catch(e){}
  if (!o){ listsKeep(); return; }   // first visit since this exists: what is set now
  for (const [L, k] of [[S, "mobs"], [MLS, "maps"], [DLS, "drops"]]) Object.assign(L, o[k]);
}
const linkNote = () => LINKED ? ' · filters from a link, <a href="#" data-ownf="1" style="color:var(--accent)">back to my own</a>' : "";
function shareSync(){
  if (SHARE_WAIT || location.hash && location.hash !== "#calc" && !SHARE_RE.test(location.hash)) return;   // another page, or a login or phone link
  const p = new URLSearchParams(), L = listState(), put = (k, v, d) => { if (v !== undefined && v !== "" && v !== d) p.set(k, v); };
  put("q", (L ? L.q : S.search).trim());
  if (L){ put("cat", L.cat, -1); put("sort", L.sort, "lv"); put("dir", L.dir, 1); for (const k in L.f || {}) if (L.f[k]) put("f." + k, k === "job" && L.f[k] === "me" && JOB_BIT[S.char.cls] ? S.char.cls : k === "el" && L.f[k] === "mine" && ["fire", "ice", "holy"].includes(RR.sk.el) ? RR.sk.el : L.f[k]); }
  else {
    for (const [n, k, d] of SHARE_S) put(n, k === "elFilter" && S[k] === "mine" ? {fire:"fw", ice:"iw", holy:"hw"}[RR.sk.el] || "mine" : S[k], d);
    if ((S.exclude || []).length){ p.set("ex", S.exclude.join(" ")); if (S.exMode === "show") p.set("only", 1); }
    if (S.showSpecial) p.set("special", 1);
  }
  const h = shareWrite(L ? S.listTab : "mobs", WINS, p);
  if (h !== location.hash) try { history.replaceState(null, "", location.pathname + location.search + h); } catch(e){}
  listsKeep(); try { sessionStorage.setItem("msacc-hash", (LINKED ? 1 : 0) + location.hash); } catch(e){}   // after a refresh: was this address your own?
}
/* draws the page for the address it has now */
function shareGo(){
  if (/^#(feedback|contact)$/.test(location.hash)){   // a link from outside (Ko-fi, the privacy page): straight to the suggestion or contact form, no welcome window; the address is free again after
    const q = location.hash === "#contact" ? '.sitefoot [data-sfpop="sfContact"]:not([data-cfopen])' : '[data-cfopen="idea"]';
    history.replaceState(null, "", location.pathname + location.search); WELCOME_PEEK = true; document.querySelector(q).click(); }
  if (/^#banner\b/.test(location.hash) && !/(damagecheck|party-finder)\.it$/.test(location.hostname)){ history.replaceState(null, "", location.pathname + location.search); setTimeout(bannerShow, 0); WELCOME_PEEK = true; }   // only on the test site (Niels): on the real one the window has no address
  const x = shareRead(location.hash); NPC_LIT = x && x.p.get("npc") || ""; if (x) x.p.delete("npc"); let was = ""; try { was = sessionStorage.getItem("msacc-hash") || ""; } catch(e){}
  LINKED = false; listsOwn(); LINKED = !!x && !!String(x.p) && was !== "0" + location.hash;
  if (!x){ renderAll(); return; }
  WELCOME_PEEK = true; S.listTab = x.tab;
  const p = x.p, L = listState(), q = (p.get("q") || "").slice(0, 60), pick = (v, all, d) => all.includes(v) ? v : d;
  if (!LINKED){ if (L) L.q = q; else if (q) S.search = q; }
  else if (L){
    Object.assign(L, {q, cat:/^\d\d?$/.test(p.get("cat")) ? +p.get("cat") : -1, sort:pick(p.get("sort"), ["name", "lv", "mobs", "n", "exp", "price", ...(L === DLS ? IC_X.map(c => c[0]) : [])], "lv"), dir:p.get("dir") === "-1" ? -1 : 1});
    if (L.f){ L.f = {}; fEls("[data-mf]").forEach(e => { const k = e.dataset.mf, v = p.get("f." + k) || ""; if (/^\w{1,12}$/.test(v)) L.f[k] = e.type === "checkbox" ? true : /^\d+$/.test(v) ? +v : v; }); if (L === DLS) for (const [k] of IC_X) if (p.get("f.h_" + k)) L.f["h_" + k] = true; }
  } else {
    S.search = q; for (const [n, k, d, all] of SHARE_S) S[k] = pick(p.get(n), all(), d);
    S.exclude = (p.get("ex") || "").split(" ").filter(k => EXCLUDES.some(e => e[0] === k)); S.exMode = p.get("only") ? "show" : "hide"; S.showSpecial = !!p.get("special");
  }
  WINS = []; SHARE_WAIT = true; renderAll(); SHARE_WAIT = false;
  const W = x.wins.filter(w => w.k === "mob" ? BYID.has(w.id) : w.k === "item" || mapName(w.id)); if (window.__win && x.wins.length && !W.length) __win("none"); winShow(W);
}
let NPC_LIT = "";   // #maps/map-…?npc=<id>: this NPC lights up on its map
let SHARE_WAIT = true;   // not before the address was read
