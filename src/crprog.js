/* ================= YOUR PROGRESS: YOUR LEVEL OVER TIME =================
   A small graph of [{t: ms, lv}], one point per scan, for the Your progress tile. */
const crDay = (t, y) => new Date(t).toLocaleDateString("en-GB", y ? {day:"numeric", month:"short", year:"numeric"} : {day:"numeric", month:"short"});
/* only the last scan of each day; days in between where nothing changed stay out of the way of the line but keep their hover */
function lvDays(P){ const D = new Map(); [...P].sort((a, b) => a.t - b.t).forEach(p => D.set(new Date(p.t).toDateString(), p)); return [...D.values()]; }
function lvChart(P){
  const D = lvDays(P); if (D.length < 2) return "";
  const W = 300, H = 118, L = 30, R = 10, T = 12, B = 20, t0 = D[0].t, t1 = D[D.length - 1].t, lo = Math.min(...D.map(p => p.lv)), hi = Math.max(...D.map(p => p.lv)), a = lo === hi ? lo - 1 : lo, b = lo === hi ? hi + 1 : hi;
  const X = t => +(L + (t - t0) / (t1 - t0) * (W - L - R)).toFixed(1), Y = v => +(T + (b - v) / (b - a) * (H - T - B)).toFixed(1);
  const line = D.map((p, i) => `${i ? "L" : "M"}${X(p.t)} ${Y(p.lv)}`).join(""), end = D[D.length - 1], base = H - B;
  const ys = lo === hi ? [lo] : b - a >= 4 ? [a, Math.round((a + b) / 2), b] : [a, b], mid = new Date((t0 + t1) / 2).getTime(), days = (t1 - t0) / 864e5;
  const xs = [[t0, "start"], ...(days >= 4 ? [[mid, "middle"]] : []), [t1, "end"]];
  // every day gets a strip as wide as half the way to its neighbours, so you don't have to hit the dot
  const hit = D.map((p, i) => { const x = X(p.t), l = i ? (X(D[i - 1].t) + x) / 2 : L - 6, r = i < D.length - 1 ? (X(D[i + 1].t) + x) / 2 : W, d = i ? p.lv - D[i - 1].lv : 0;
    return `<g class="lvh" data-tip="${esc(`<b>Level ${p.lv}</b>${d ? ` (${d > 0 ? "+" : "−"}${Math.abs(d)})` : ""}<br>${crDay(p.t, true)}`)}"><rect x="${l}" y="0" width="${Math.max(1, r - l).toFixed(1)}" height="${H}"/><line x1="${x}" x2="${x}" y1="${T}" y2="${base}"/><circle cx="${x}" cy="${Y(p.lv)}" r="4"/></g>`; }).join("");
  return `<div class="lvc gctl"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Level ${D[0].lv} on ${crDay(t0, true)}, level ${end.lv} on ${crDay(t1, true)}`)}">
    ${ys.map(v => `<line class="g" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join("")}
    ${xs.map(([t, an]) => `<text x="${an === "end" ? W - 2 : X(t)}" y="${H - 4}" text-anchor="${an}">${crDay(t)}</text>`).join("")}
    <path class="a" d="${line}L${X(t1)} ${base}L${X(t0)} ${base}Z"/><path class="l" d="${line}"/><circle class="e" cx="${X(t1)}" cy="${Y(end.lv)}" r="4"/>${hit}</svg></div>`;
}
/* ClassicRank (classicrank.com/developer): anyone may ask for one character from the page itself: its level now, when it got that level and
   when it was last seen. Every level before that comes from our own Worker (/levels in src/auth/worker.js), which holds the key for their history.
   Kept in S.crLv["world/name"] = {L:[[when it got the level, level], …], seen}. Asked at most every 6 hours, and only while the tile is on the page.
   Their rule: a visible link next to the numbers */
const CR_API = "https://classicrank.com/api/v1/characters/", CR_HIST = "https://damagecheck-auth.damagecheck.workers.dev/levels", CR_ASKED = {}, CR_WAIT = 6 * 3600e3;
const crKey = () => S.charTemplate && !S.charImported || !/^[A-Za-z0-9]{3,12}$/.test(S.charName || "") ? null : cozyWorld() + "/" + S.charName.toLowerCase();
function crLvAdd(k, d, old){   // old = the levels before this one · true = something new
  const lv = +d.level, seen = Date.parse(d.last_checked), up = Date.parse(d.level_updated) || seen; if (!(lv >= 1 && lv <= 200) || !(seen > 0)) return false;
  const all = S.crLv = S.crLv || {}, had = all[k], by = new Map();   // per level the first time it was seen
  [...(had ? had.L : []), ...(old || []), [Math.min(up, seen), lv]].forEach(([t, l]) => { if (t > 0 && l <= lv && !(by.get(l) <= t)) by.set(l, t); });
  const c = {L:[...by].map(([l, t]) => [t, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(-220), seen:Math.max(seen, had ? had.seen : 0)};
  if (had && JSON.stringify(had) === JSON.stringify(c)) return false;
  all[k] = c; const ks = Object.keys(all); if (ks.length > 12) delete all[ks.filter(x => x !== k).sort((a, b) => all[a].seen - all[b].seen)[0]];
  return true;
}
async function crLvLoad(){
  const k = crKey(); if (!k || Date.now() - (CR_ASKED[k] || 0) < CR_WAIT) return; CR_ASKED[k] = Date.now();
  const at = (() => { try { return JSON.parse(localStorage.getItem("dc_crlv_v1") || "{}") || {}; } catch(e){ return {}; } })();
  if (Date.now() - (at[k] || 0) < CR_WAIT) return;
  const [w, n] = k.split("/"), cls = S.char.cls;
  try {
    const r = await fetch(`${CR_API}${encodeURIComponent(n)}?world=${w}&fields=level,family,last_checked,level_updated`, {referrerPolicy:"no-referrer"}); if (!r.ok && r.status !== 404) return;
    try { localStorage.setItem("dc_crlv_v1", JSON.stringify({[k]:Date.now()})); } catch(e){}
    if (!r.ok) return; const d = (await r.json()).data, f = d && String(d.family || "").toLowerCase();
    if (!d || ["warrior", "magician", "bowman", "thief"].includes(f) && cls !== "beginner" && f !== cls) return;   // another class: the name was misread and this is someone else
    const put = old => { if (crLvAdd(k, d, old)){ save(); if (crKey() === k) renderAll(); } }; put();
    // the levels before now: the first time for a character this takes a few seconds
    for (let i = 0; i < 4 && crKey() === k; i++){
      const h = await fetch(`${CR_HIST}?world=${w}&name=${encodeURIComponent(n)}`);
      if (h.status === 429){ await new Promise(r => setTimeout(r, 65e3)); continue; }   // too many characters at once: a minute later again
      const j = h.ok ? await h.json() : null; if (j && j.ok && Array.isArray(j.levels)) put(j.levels.map(x => [+x[0], +x[1]])); break; }
  } catch(e){}
}
/* the levels of your character: your own saves + ClassicRank. A level never goes down, so a point under an earlier one is a misread and stays out */
function lvPoints(){
  const k = curKey(), P = HIST.snaps.filter(s => skey(s) === k && s.lv > 0).map(s => ({t:s.t, lv:s.lv})), c = S.crLv && S.crLv[crKey()];
  if (c && c.L.length){ c.L.forEach(([t, lv]) => P.push({t, lv})); P.push({t:c.seen, lv:c.L[c.L.length - 1][1]}); }
  let top = 0; return {P:P.sort((a, b) => a.t - b.t || a.lv - b.lv).filter(p => p.lv >= top && (top = p.lv)), cr:!!(c && c.L.length)};
}
const crCredit = () => `<a class="lvcr gctl" href="https://classicrank.com" target="_blank" rel="noopener">Levels from ClassicRank and your own scans</a>`;
/* what the Your progress tile shows: {gain, sub, html} or null when there is only one day yet */
function lvProgress(){
  crLvLoad(); const {P, cr} = lvPoints(), D = lvDays(P), svg = lvChart(P), credit = cr ? crCredit() : "";
  if (!svg) return {credit, lv:D.length ? D[0].lv : null};
  const a = D[0], b = D[D.length - 1]; return {svg, credit, gain:b.lv - a.lv, sub:`${b.lv > a.lv ? `Level <b>${a.lv}</b> → <b>${b.lv}</b>` : `Level <b>${b.lv}</b>`} since ${crDay(a.t)}`};
}
