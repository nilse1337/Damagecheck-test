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
function shareSync(){
  if (SHARE_WAIT || location.hash && location.hash !== "#calc" && !SHARE_RE.test(location.hash)) return;   // another page, or a login or phone link
  const p = new URLSearchParams(), L = listState(), put = (k, v, d) => { if (v !== undefined && v !== "" && v !== d) p.set(k, v); };
  put("q", (L ? L.q : S.search).trim());
  if (L){ put("cat", L.cat, -1); put("sort", L.sort, "lv"); put("dir", L.dir, 1); for (const k in L.f || {}) if (L.f[k]) put("f." + k, k === "el" && L.f[k] === "mine" && ["fire", "ice", "holy"].includes(RR.sk.el) ? RR.sk.el : L.f[k]); }
  else {
    for (const [n, k, d] of SHARE_S) put(n, k === "elFilter" && S[k] === "mine" ? {fire:"fw", ice:"iw", holy:"hw"}[RR.sk.el] || "mine" : S[k], d);
    if ((S.exclude || []).length){ p.set("ex", S.exclude.join(" ")); if (S.exMode === "show") p.set("only", 1); }
    if (S.showSpecial) p.set("special", 1);
  }
  const h = shareWrite(L ? S.listTab : "mobs", WINS, p);
  if (h !== location.hash) try { history.replaceState(null, "", location.pathname + location.search + h); } catch(e){}
}
/* draws the page for the address it has now */
function shareGo(){
  const x = shareRead(location.hash); if (!x){ renderAll(); return; }
  WELCOME_PEEK = true; S.listTab = x.tab;
  const p = x.p, L = listState(), q = (p.get("q") || "").slice(0, 60), pick = (v, all, d) => all.includes(v) ? v : d;
  if (L){
    Object.assign(L, {q, cat:/^\d$/.test(p.get("cat")) ? +p.get("cat") : -1, sort:pick(p.get("sort"), ["name", "lv", "mobs", "n", "exp", "price"], "lv"), dir:p.get("dir") === "-1" ? -1 : 1});
    if (L.f){ L.f = {}; document.querySelectorAll("#fPanel [data-mf]").forEach(e => { const k = e.dataset.mf, v = p.get("f." + k) || ""; if (/^\w{1,10}$/.test(v)) L.f[k] = e.type === "checkbox" ? true : /^\d+$/.test(v) ? +v : v; }); }
  } else {
    S.search = q; for (const [n, k, d, all] of SHARE_S) S[k] = pick(p.get(n), all(), d);
    S.exclude = (p.get("ex") || "").split(" ").filter(k => EXCLUDES.some(e => e[0] === k)); S.exMode = p.get("only") ? "show" : "hide"; S.showSpecial = !!p.get("special");
  }
  WINS = []; SHARE_WAIT = true; renderAll(); SHARE_WAIT = false;
  winShow(x.wins.filter(w => w.k === "mob" ? BYID.has(w.id) : w.k === "item" || mapName(w.id)));
}
let SHARE_WAIT = true;   // not before the address was read
