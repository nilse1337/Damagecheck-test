/* ---------- the better scanner: Tesseract text recognition with our own MSCW model (≈4 MB with the engine, downloaded once, then cached) ---------- */
const TESS = {w:null, state:"off", n:0, wait:new Map(), ready:null, err:"", main:null, mode:""};
const OCR_BASE = (() => { try { return new URL("ocr/", document.baseURI).href; } catch(e){ return "ocr/"; } })();
function tessStart(){
  if (TESS.ready) return TESS.ready;
  TESS.state = "loading";
  // phones / tablets: the mobile scanner (PaddleOCR) answers the same calls instead of Tesseract
  if (typeof ocrMobile === "function" && ocrMobile()){
    TESS.mode = "paddle";
    TESS.ready = paddleStart().then(() => { TESS.main = paddleMain; TESS.state = "ready"; try { renderLive(); } catch(e){} return true; },
      e => { TESS.state = "fail"; TESS.err = String(e && e.message || e); TESS.ready = null; try { renderLive(); } catch(x){} return false; });
    return TESS.ready;
  }
  const viaWorker = () => new Promise((ok, no) => {
    let w; try { w = new Worker(OCR_BASE + "tworker.js"); } catch(e){ return no(e); }
    TESS.w = w; TESS.mode = "worker";
    w.onmessage = e => { const p = TESS.wait.get(e.data.id); if (p){ TESS.wait.delete(e.data.id); e.data.ok ? p.ok(e.data) : p.no(new Error(e.data.err)); } };
    w.onerror = e => { const err = new Error("worker: " + (e.message || "failed")); TESS.wait.forEach(p => p.no(err)); TESS.wait.clear(); no(err); };
    tessCall({init:true}).then(ok, no);
    setTimeout(() => no(new Error("worker timeout")), 60000);
  });
  // no background worker allowed here (some embedded pages): run it on the page itself
  const viaPage = async () => {
    TESS.mode = "page"; if (TESS.w){ try { TESS.w.terminate(); } catch(e){} TESS.w = null; }
    let simd = false; try { simd = WebAssembly.validate(new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11])); } catch(e){}
    const core = simd ? "tesseract-core-simd-lstm" : "tesseract-core-lstm";
    await new Promise((ok, no) => { const sc = document.createElement("script"); sc.src = OCR_BASE + core + ".js"; sc.onload = ok; sc.onerror = () => no(new Error("script")); document.head.appendChild(sc); });
    const M = await TesseractCore({locateFile: f => OCR_BASE + (f.endsWith(".wasm") ? core + ".wasm" : f)});
    let lang = "mscw", r = null;
    for (const u of [OCR_BASE + "mscw.traineddata", "https://damagecheck.it/ocr/mscw.traineddata"]){ try { r = await fetch(u); if (r.ok) break; r = null; } catch(e){ r = null; } }
    if (!r){ lang = "eng"; try { r = await fetch(OCR_BASE + "eng.traineddata"); if (!r.ok) r = null; } catch(e){} if (!r) r = await fetch("https://damagecheck.it/ocr/eng.traineddata"); }
    M.FS.writeFile(lang + ".traineddata", new Uint8Array(await r.arrayBuffer()));
    const api = new M.TessBaseAPI(); if (api.Init(null, lang) !== 0) throw new Error("init");
    api.SetVariable("user_defined_dpi", "300");
    TESS.main = d => { api.SetPageSegMode(d.psm || 6); api.SetVariable("tessedit_char_whitelist", d.wl || ""); M.FS.writeFile("/input", d.png); api.SetImageFile();
      const text = api.GetUTF8Text(); api.Clear(); return {ok:true, text}; };
  };
  TESS.ready = viaWorker().catch(e => { TESS.err = String(e.message || e); return viaPage(); })
    .then(() => { TESS.state = "ready"; try { renderLive(); } catch(e){} return true; },
          e => { TESS.state = "fail"; TESS.err += " / " + String(e && e.message || e); console.warn("precise scanner unavailable:", TESS.err); try { renderLive(); } catch(x){} return false; });
  return TESS.ready;
}
function tessCall(msg){
  if (TESS.main) return Promise.resolve().then(() => TESS.main(msg));
  return new Promise((ok, no) => { const id = ++TESS.n; TESS.wait.set(id, {ok, no}); TESS.w.postMessage(Object.assign({id}, msg)); });
}
/* canvas → grey picture with dark text on light, scaled so letters are ~3× the game's size */
function tessPrep(c, scale, invert){
  const w = Math.round(c.width * scale), h = Math.round(c.height * scale);
  const u = document.createElement("canvas"); u.width = w; u.height = h;
  const x = u.getContext("2d", {willReadFrequently:true}); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, w, h);
  const id = x.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4){ let l = 0.3*d[i] + 0.59*d[i+1] + 0.11*d[i+2]; if (invert) l = 255 - l; d[i] = d[i+1] = d[i+2] = l; d[i+3] = 255; }
  x.putImageData(id, 0, 0);
  return u;
}
async function tessText(c, {scale = 3, invert = true, psm = 6, wl = "", model = ""} = {}){
  if (TESS.state !== "ready") return null;
  scale = scale / (c.__u || 1);   // the picture was already blown up
  scale = Math.min(scale, Math.sqrt(1.6e6 / Math.max(1, c.width * c.height)));   // keep it quick: at most ~1.6 MP
  const u = tessPrep(c, scale, invert);
  // PNG bytes right away (toDataURL): canvas.toBlob waits for the browser to be idle, which can cost a second per cell
  const png = (() => { const b = atob(u.toDataURL("image/png").split(",")[1]), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; })();
  const t0 = performance.now();
  const r = await Promise.race([tessCall(model ? {png, psm, wl, model} : {png, psm, wl}), new Promise((_, no) => setTimeout(() => no(new Error("slow")), TESS.mode === "paddle" ? 20000 : 6000))]);
  if (window.__tessLog) window.__tessLog.push({png, psm, wl, text: r.text || "", cell: TESS.cellK, ms: Math.round(performance.now() - t0)});   // test hook: what was read, and from which picture
  return r.text || "";
}
/* fuzzy text matching */
function editDist(a, b){ const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let prev = Array.from({length:n+1}, (_, j) => j);
  for (let i = 1; i <= m; i++){ const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j-1] + 1, prev[j-1] + (a[i-1] === b[j-1] ? 0 : 1)); prev = cur; } return prev[n]; }
const simil = (a, b) => 1 - editDist(a, b) / Math.max(a.length, b.length, 1);
const normTxt = t => t.toLowerCase().replace(/[^a-z0-9']/g, "");
// an item name with junk after it (a misread "(M)": "EronCotton shortslwl"): also try the line cut to about the name's length
const nameSimil = (l, n) => { let s = simil(l, n); if (n.length >= 6 && l.length > n.length && l.length - n.length <= 5)
  for (let k = n.length - 2; k < l.length; k++){ const t = simil(l.slice(0, k), n) - 0.02 * (l.length - k); if (t > s) s = t; } return s; };
/* "+86 (73 +13)" read as "+8613+13)": a stat on an item is never that big (HP/MP aside), so keep the leading digits that fit */
const tipCap = (k, v) => { if (k === "hp" || k === "mp" || !Number.isFinite(v) || Math.abs(v) < 400) return v; let s = String(Math.abs(v)); while (s.length > 1 && +s > 300) s = s.slice(0, -1); return Math.sign(v) * +s; };
const TIP_LABELS = [["str","str"],["dex","dex"],["int","int"],["luk","luk"],["hp","hp"],["mp","mp"],["weaponattack","watk"],["magicattack","matk"],["weapondef","wdef"],["magicdef","mdef"],
  ["accuracy","acc"],["avoidability","avoid"],["evasion","avoid"],["maxhp","hp"],["maxmp","mp"],["speed","speed"],["jump","jump"],["criticalrate","critRate"],["criticaldamage","critDamage"],["remainingenhancements","slots"],["numberofupgradesavailable","slots"],["type","type"],["attackspeed","atkSpeed"]];
let ITEM_NORM = null;
/* read an item tooltip: {name, plus, values:{type, str, …, slots}} */
/* "Weapon Def.: +25 (24 +1)" or "+17 (18 -1)": the first number is the stat; the bracket is the item's own number and
   what scrolls added or took off. It only double-checks: when it adds up the stat is sure, when it doesn't the stat is
   marked so the read isn't trusted (the stat itself stays the first number) */
function tipBracket(rest, v, k, out){
  const br = (rest || "").match(/\(\s*(\d{1,4})\s*([+\-\u2212\u2013])\s*(\d{1,4})/); if (!br) return;
  const sum = br[2] === "+" ? +br[1] + +br[3] : +br[1] - +br[3];
  if (sum === v){ (out.ok = out.ok || {})[k] = true; (out.base = out.base || {})[k] = +br[1]; } else (out.bad = out.bad || {})[k] = sum;
}
/* the "(" of the bracket lost, or read as a 0, so the stat and the bracket run together: "INT: +8 (0 +8)" → "+800+8O",
   "+28 (27 +1)" → "+2827+1". Split the digits where stat = base ± scrolls (the bracket must add up, or it's left alone) */
function tipGlued(rest){
  if (/\(/.test(rest || "")) return null;
  const g = (rest || "").replace(/\s/g, "").replace(/[Oo](?=\d)/g, "0").match(/^[^0-9]*?[+#*]?(\d{2,7})([+\-\u2212\u2013])(\d{1,4})/); if (!g) return null;
  const D = g[1], S = +g[3], add = g[2] === "+";
  for (let i = 1; i < D.length; i++) for (const skip of [1, 0]){ const T = D.slice(0, i), B = D.slice(i + skip);
    if (!B || (T.length > 1 && T[0] === "0") || (B.length > 1 && B[0] === "0")) continue;
    if (+T === (add ? +B + S : +B - S) && +T > 0) return {v:+T, base:+B}; }
  return null;
}
/* "Weapon Def.: +17 (18 -1)" over the stat window's "299" reads "Weapon Def2+17(18-1)": a number with no sign right before
   the "+N" is the window behind (the tooltip always writes the sign), so it's dropped */
const tipJunk = rest => { const j = (rest || "").match(/^([^0-9(+#*\-]*?)\d{1,3}\s*([+#*]\s*\d.*)$/); return j ? j[1] + j[2] : rest; };
function parseTipText(text){
  const out = {values:{}, name:"", plus:undefined, lines:[]};
  const L = text.split(/\n+/).map(s => s.trim()).filter(Boolean); out.lines = L;
  if (!ITEM_NORM) ITEM_NORM = ITEMS.map(it => [normTxt(it.name), it.name]);
  const types = Object.keys(TYPE_TO_SUB);
  let reqSeen = false, best = null, linePlus;
  for (const raw of L){
    const line = raw.replace(/^[^A-Za-z0-9]+/, "");
    const ns = line.replace(/\s/g, "");
    { const rq = ns.match(/RE[QG@O0]?.?(LEV|LE|STR|DEX|INT|LUK|FAM)[^0-9]{0,4}(\d{1,3})/i);   // REQ LEV : 50 → out.req.lv = 50
      if (rq){ const kk = {LEV:"lv", LE:"lv", STR:"str", DEX:"dex", INT:"int", LUK:"luk", FAM:"fam"}[rq[1].toUpperCase()]; out.req = out.req || {}; if (kk && out.req[kk] === undefined) out.req[kk] = +rq[2]; } }
    if (/^RE.?(LE|ST|DE|IN|LU|FA|PO)/i.test(ns) || (best && /RE[QG@O0](LEV|STR|DEX|INT|LUK|FAM)/i.test(ns))){ reqSeen = true; continue; }   // REQ LEV / REQ STR … (often read as REG, RE@; in a photo with junk in front)
    if (/^(Type|Typ|Tyoe|Tyne|Tvpe|Tyge)[:;.]/i.test(ns) || /^[A-Za-z]{3,6}[:;.]/.test(ns) && simil(normTxt(ns.split(/[:;.]/)[0]), "type") >= 0.75) reqSeen = true;   // "tlype.Bottom"
    if ((ns.match(/BEGIN|WARRI|MAGIC|BOW|BOU|THIEF|PIRAT/gi) || []).length >= 3) reqSeen = true;   // the job line comes after the name (and REQ) lines
    // the item's name (above the REQ lines): "Blue Arten (+3)"
    if (!reqSeen){
      // "(+4)"; on a phone the thin "+" is often lost: "Emerald arrn(4)" — a bare "(4)" closing the name line counts too
      let pm = line.match(/\(\s*[+#*t]\s*(\d{1,2})\s*\)?/) || line.match(/[A-Za-z]{2}\s*\(\s*(\d{1,2})\s*\)\s*$/);
      // a bracket lost ("Blue Justice Cape +4)"), or both and the 1 read as a letter: "BluelcarusCape+i" (+1)
      if (!pm){ const q = line.match(/[A-Za-z]{3}\s*\+\s*(\d{1,2}|[il|!])\s*\)?\s*$/); if (q) pm = [q[0], /^\d/.test(q[1]) ? q[1] : "1"]; } const nm = normTxt(line.replace(/\(.*$/, ""));
      if (pm && +pm[1] <= 15 && nm.length >= 3 && linePlus === undefined) linePlus = +pm[1];
      if (nm.length >= 3) for (const [n, name] of ITEM_NORM){ if (n.length - nm.length > 4 || nm.length - n.length > 5) continue; const s = nameSimil(nm, n); if (s >= 0.8 && (!best || s > best.s)) best = {s, name, plus: pm ? +pm[1] : undefined}; }
      continue;
    }
    const m = line.match(/^(STR|DEX|INT|LUK|HP|MP)\s*[:;.,]?\s*(\d{1,4}\s*\(.*)$/)   // ": +" both lost, the bracket still there: "INT5(2+3)"
      || line.match(/^([A-Za-z][A-Za-z .\-]{1,30}?)\s*[:;.,'’`!|]*\s*([+#*\-]\s*\d.*)$/) || line.match(/^([A-Za-z][A-Za-z .'\-]{1,30}?)\s*[:;.,]?\s*[:;]\s*(.*)$/)
      || line.match(/([A-Za-z][A-Za-z .\-]{1,30}?)\s*[:;.,'’`!|]*\s*([+#]\s*\d.*)$/)   // a photo: junk in front of the label ("“A” INT: +4")
      || line.match(/^([A-Za-z][A-Za-z ]{3,30}?)\s*[.,]\s*([A-Za-z0-9].*)$/);   // ":" read as "." ("tlype.Bottom", "Remaining Enhancerents.7")
    if (!m) continue;
    const lab = normTxt(m[1]); let bk = null, bs = 0;
    for (const [n, k] of TIP_LABELS){ const s = simil(lab, n); if (s > bs){ bs = s; bk = k; } }
    if (!bk || bs < (lab.length <= 3 ? 0.99 : 0.72)) continue;
    const rest = bk === "type" ? m[2] : tipJunk(m[2]);
    if (bk === "type"){ const t = normTxt(rest); let tb = null, ts = 0; for (const ty of types){ const s = simil(t, normTxt(ty)); if (s > ts){ ts = s; tb = ty; } } if (tb && ts >= 0.66) out.values.type = tb; continue; }
    if (bk === "atkSpeed") continue;
    const nm = rest.replace(/[Oo](?=\d|\b)/g, "0").match(/^[^0-9(]*?([+#*\-])?\s*(\d{1,4})/);   // the first number is the item's total; "(83 +14)" is base + scrolls
    if (!nm) continue;
    let v = +nm[2]; if (nm[1] === "-") v = -v; v = tipCap(bk, v);
    const gl = tipGlued(rest); if (gl && nm[1] !== "-"){ v = gl.v; if (out.values[bk] === undefined){ out.values[bk] = v; (out.ok = out.ok || {})[bk] = true; (out.base = out.base || {})[bk] = gl.base; } continue; }
    if (out.values[bk] === undefined){ out.values[bk] = v; tipBracket(rest, v, bk, out); }
    // "Remaining Enhancements" is the tooltip's last stat line: what's read below it is the stat window behind ("MAGIC DEF1")
    if (bk === "slots") break;
  }
  if (best){ out.name = best.name; out.plus = best.plus; }
  if (out.plus === undefined && linePlus !== undefined) out.plus = linePlus;   // the name itself wasn't caught, its (+N) was
  return out;
}
async function tessTip(c, pitch){
  const est = 16 * Math.max(0.6, c.width / 260);   // text size guessed from the tooltip's width
  const one = async p => {
    let cc = c;
    if (p >= 40){   // a zoomed-in game (big, blocky letters): shrink to the game's own size first, smoothly, then read at 3×
      const k = 16 / p, n = document.createElement("canvas"); n.width = Math.round(c.width * k); n.height = Math.round(c.height * k);
      const nx = n.getContext("2d"); nx.imageSmoothingEnabled = true; nx.imageSmoothingQuality = "high"; nx.drawImage(c, 0, 0, n.width, n.height); cc = n; p = 16; }
    const t = await tessText(cc, {scale:Math.max(0.8, Math.min(5, 48 / p)), invert:true, psm:6});
    return t == null ? null : parseTipText(t);
  };
  const score = r => r ? (r.values.type ? 5 : 0) + Object.keys(r.values).length + (r.name ? 3 : 0) : -1;
  let r = await one(pitch || est);
  if ((!r || !r.values.type) && pitch && Math.abs(pitch - est) / est > 0.25){ const r2 = await one(est); if (score(r2) > score(r)) r = r2; }   // the line spacing was misread: try the other size
  return r;
}
/* the tooltip's see-through navy box in a photo: dark, and more blue than green whatever shows through it. The biggest
   connected patch of that (text and the item picture inside it bridged over) is the tooltip → its outline */
function tipRegion(src){
  const W0 = src.width || src.naturalWidth, H0 = src.height || src.naturalHeight; if (!W0 || !H0) return null;
  const gw = 160, k = gw / W0, gh = Math.max(8, Math.round(H0 * k));
  const c = document.createElement("canvas"); c.width = gw; c.height = gh; const x = c.getContext("2d", {willReadFrequently:true});
  x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, gw, gh);
  const d = x.getImageData(0, 0, gw, gh).data, m = new Uint8Array(gw * gh), wt = new Uint8Array(gw * gh);
  for (let i = 0, p = 0; p < gw * gh; p++, i += 4){ const r = d[i], g = d[i + 1], b = d[i + 2], l = 0.3 * r + 0.59 * g + 0.11 * b;
    if (l < 125 && b >= g + 8 && b >= r - 15) m[p] = 1; else if (Math.min(r, g, b) > 170 && Math.max(r, g, b) - Math.min(r, g, b) < 60) wt[p] = 1; }
  // bridge text lines and the picture: a cell counts when it has navy within 2 cells
  const dl = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let X = 0; X < gw; X++){ let on = 0; for (let dy = -2; dy <= 2 && !on; dy++) for (let dx = -2; dx <= 2; dx++){ const yy = y + dy, xx = X + dx; if (yy >= 0 && yy < gh && xx >= 0 && xx < gw && m[yy * gw + xx]){ on = 1; break; } } dl[y * gw + X] = on; }
  const seen = new Uint8Array(gw * gh); let best = null;
  for (let i = 0; i < gw * gh; i++){
    if (!dl[i] || seen[i]) continue;
    const st = [i]; seen[i] = 1; let n = 0, raw = 0, ax = gw, ay = gh, bx = 0, by = 0;
    while (st.length){ const p = st.pop(), X = p % gw, y = (p / gw) | 0; n++; raw += m[p] + wt[p] * 0.6; if (X < ax) ax = X; if (X > bx) bx = X; if (y < ay) ay = y; if (y > by) by = y;
      for (const q of [p - 1, p + 1, p - gw, p + gw]) if (q >= 0 && q < gw * gh && dl[q] && !seen[q] && !(q === p - 1 && X === 0) && !(q === p + 1 && X === gw - 1)){ seen[q] = 1; st.push(q); } }
    const bw = bx - ax + 1, bh = by - ay + 1;
    if (bw < gw * 0.18 || bh < gh * 0.12) continue;
    const fill = raw / (bw * bh); if (fill < 0.4) continue;
    if (!best || n * fill > best.n * best.fill) best = {n, fill, ax, ay, bx, by};
  }
  if (!best) return null;
  // trim edges that are mostly not the box
  const fr = (x0, y0, x1, y1) => { let a = 0, t = 0; for (let y = y0; y <= y1; y++) for (let X = x0; X <= x1; X++){ t++; a += m[y * gw + X] || wt[y * gw + X]; } return t ? a / t : 0; };
  let {ax, ay, bx, by} = best;
  while (bx - ax > 10 && fr(ax, ay, ax, by) < 0.3) ax++; while (bx - ax > 10 && fr(bx, ay, bx, by) < 0.3) bx--;
  while (by - ay > 8 && fr(ax, ay, bx, ay) < 0.3) ay++; while (by - ay > 8 && fr(ax, by, bx, by) < 0.3) by--;
  // the tooltip is see-through: over a light part of the game its bottom lines don't look navy, so keep going down while
  // rows still hold some of the box (navy or white text), with a little slack for the gaps between lines
  { const lim = Math.min(gh - 1, by + Math.round((by - ay) * 0.35)); let y = by + 1, miss = 0;
    // …but not into a solid light panel under it (the stat window's white value cells): letters are only a few cells wide
    const panel = y => { let run = 0, best = 0; for (let X = ax; X <= bx; X++){ run = wt[y * gw + X] ? run + 1 : 0; if (run > best) best = run; } return best > (bx - ax + 1) * 0.25; };
    while (y <= lim){ if (panel(y)) break; if (fr(ax, y, bx, y) >= 0.12){ by = y; miss = 0; } else if (++miss > 3) break; y++; } }
  const mg = 1.5;
  return {x:Math.max(0, (ax - mg) / k), y:Math.max(0, (ay - mg) / k), w:Math.min(W0, (bx - ax + 1 + 2 * mg) / k), h:Math.min(H0, (by - ay + 1 + 2 * mg) / k)};
}
/* the item camera's look: the tooltip box in a small picture of the guide box, tightened to the navy box itself (its top
   and bottom are the first / last rows that are mostly navy) */
function tipBox(c){
  const b = tipRegion(c); if (!b) return null;
  const W = c.width, d = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, c.height).data, x0 = Math.round(b.x + b.w * 0.1), x1 = Math.round(b.x + b.w * 0.9);
  const navy = y => { let n = 0; for (let X = x0; X < x1; X++){ const i = (y * W + X) * 4, r = d[i], g = d[i + 1], bb = d[i + 2]; if (0.3 * r + 0.59 * g + 0.11 * bb < 125 && bb >= g + 8 && bb >= r - 15) n++; } return n / Math.max(1, x1 - x0); };
  let y0 = Math.round(b.y), y1 = Math.min(c.height - 1, Math.round(b.y + b.h)); while (y0 < y1 && navy(y0) < 0.45) y0++; while (y1 > y0 && navy(y1) < 0.3) y1--;
  if (y1 - y0 > b.w * 0.4){ b.y = y0; b.h = y1 - y0 + 1; }
  return b;
}
/* the item tooltip's own corner points (Niels, 12 Dec), so it can be straightened like the stat window:
   - the white line under the job bar: fitted along its length (it may be tilted), its ends give the width and the
     horizontal direction; in a clean tooltip it runs 223 px, 129 px down
   - top left: the light-blue dot before the item name (111 px above the line, 5 px right of its left end)
   - bottom left: the last orange bullet of the stat lines (on the same x as the dot, 16 px apart)
   - right: the end of the white line (or the end of the job bar, about as far right, when the line's end is lost)
   The four corners: left = the dot / bullets, top = the top of the dot, bottom = the bottom of the last bullet,
   right = the line's end; always a parallelogram (affine: line ends + dot), so the right side is parallel to the left.
   ln: {y, x, n} the line run tipQuality found. Returns {tl, tr, bl, br, dot, bul, lineL, lineR, A (layout→picture), h} or null */
function tipCorners(c, ln){
  if (!ln) return null;
  const W = c.width, H = c.height, d = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data;
  const Lm = (X, y) => { X = Math.round(X); y = Math.round(y); if (X < 0 || y < 0 || X >= W || y >= H) return 0; const i = (y * W + X) * 4; return 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; };
  const px = (X, y) => { X = Math.round(X); y = Math.round(y); if (X < 0 || y < 0 || X >= W || y >= H) return null; const i = (y * W + X) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const s0 = ln.n / 223, r = Math.max(2, Math.round(s0 * 2));
  // 1) the line: per column the row (near the run) that is most "a thin light line", then a straight fit
  const lc = (X, y) => Lm(X, y) - (Lm(X, y - r) + Lm(X, y + r)) / 2;
  const pts = []; for (let X = ln.x; X < ln.x + ln.n; X += Math.max(1, Math.round(s0))){ let by = -1, bv = 18; for (let y = ln.y - 3 * r; y <= ln.y + 3 * r; y++){ const v = lc(X, y); if (v > bv){ bv = v; by = y; } } if (by >= 0) pts.push([X, by]); }
  if (pts.length < 10) return null;
  const fit = P => { let n = P.length, sx = 0, sy = 0, sxx = 0, sxy = 0; for (const [x, y] of P){ sx += x; sy += y; sxx += x * x; sxy += x * y; } const b = (n * sxy - sx * sy) / Math.max(1e-6, n * sxx - sx * sx); return [(sy - b * sx) / n, b]; };
  let [a0, b0] = fit(pts); const res = pts.filter(([x, y]) => Math.abs(y - (a0 + b0 * x)) <= 1.5); if (res.length >= 10) [a0, b0] = fit(res);
  const onL = X => a0 + b0 * X;
  // walk out from the run's ends while the fitted line stays a light line (a gap of a few px is fine)
  const walk = (X, dir) => { let last = X, gap = 0; for (let x = X; x >= 0 && x < W; x += dir){ let ok = false; for (let dy = -1; dy <= 1 && !ok; dy++) ok = lc(x, onL(x) + dy) > 18 && Lm(x, onL(x) + dy) > 120; if (ok){ last = x; gap = 0; } else if (++gap > Math.max(3, s0 * 3)) break; } return last; };
  const xL = walk(ln.x, -1), xR = walk(ln.x + ln.n - 1, 1);
  const ux = 1 / Math.hypot(1, b0), uy = b0 * ux;           // along the line (to the right)
  let lineL = [xL, onL(xL)], lineR = [xR, onL(xR)], s = Math.hypot(lineR[0] - lineL[0], lineR[1] - lineL[1]) / 223;
  const nx = -uy, ny = ux;                                  // across (down)
  const at = (P, a, b, k) => [P[0] + (ux * a + nx * b) * k, P[1] + (uy * a + ny * b) * k];
  // 2) the dot before the name: the light-blue blob nearest to where it should be
  const blob = (C, R, test) => { let n = 0, sx = 0, sy = 0; for (let y = Math.round(C[1] - R); y <= C[1] + R; y++) for (let x = Math.round(C[0] - R); x <= C[0] + R; x++){ const q = px(x, y); if (q && test(q)){ n++; sx += x; sy += y; } } return n >= 2 ? {n, p:[sx / n, sy / n]} : null; };
  const cyan = ([R, G, B]) => B > 160 && B - R > 45 && G > 110 && G - R > 20;
  let dot = blob(at(lineL, 5, -111, s), 9 * s, cyan); if (dot) dot = blob(dot.p, 4 * s, cyan) || dot;
  // the scale from the dot: when the line's right end was lost (or ran on), its length doesn't match → the job bar's end
  let est = false;
  if (dot){ const sd = Math.abs((dot.p[0] - lineL[0]) * nx + (dot.p[1] - lineL[1]) * ny) / 111;
    if (Math.abs(s / sd - 1) > 0.08){
      // the job labels: dark boxes with orange / grey text, 6–19 px above the line; their last light pixel along that row
      let end = -1; for (let a = 260; a > 150; a -= 0.5){ let lit = 0; for (let b = -17; b <= -8; b += 1.5){ const q = px(...at(lineL, a, b, sd)); if (q && Math.max(...q) > 150) lit++; } if (lit >= 2){ end = a; break; } }
      s = sd; lineR = at(lineL, end > 200 && end < 240 ? end + 1 : 223, 0, s); est = end <= 200 || end >= 240; } }
  // 3) the bullets down the left: orange specks, 16 px apart; the last one in an unbroken run is the bottom
  // (over the stat window behind the see-through tooltip they turn pink, B ≈ 150: Mystic Shield Magic Def lost, 12 Dec)
  const orange = ([R, G, B]) => R > 170 && G > 60 && G < 210 && B < 170 && R - B > 80;
  let bul = null; for (let k = 0; k < 14; k++){ const e = blob(at(lineL, 5.5, 12 + 16 * k, s), 4 * s, orange); if (e) bul = e; else if (k > 0 && bul && k * 16 > 0) { if (!blob(at(lineL, 5.5, 12 + 16 * (k + 1), s), 4 * s, orange)) break; } }
  if (!dot || !bul) return {lineL, lineR, dot:dot && dot.p, bul:bul && bul.p, s};
  // layout → picture: lineL = (0,0), lineR = (223,0), dot = (5, −111), from the three points exactly
  const D = [lineR[0] - lineL[0], lineR[1] - lineL[1]], E = [dot.p[0] - lineL[0], dot.p[1] - lineL[1]];
  // P(x,y) = lineL + x*ex + y*ey with ex = D/223 and ey from the dot: E = 5*ex + (−111)*ey
  const ex = [D[0] / 223, D[1] / 223], ey = [(E[0] - 5 * ex[0]) / -111, (E[1] - 5 * ex[1]) / -111];
  const A = (x, y) => [lineL[0] + x * ex[0] + y * ey[0], lineL[1] + x * ex[1] + y * ey[1]];
  // the bullet in layout units (its y), back through the inverse of [ex ey]
  const det = ex[0] * ey[1] - ex[1] * ey[0], bx = bul.p[0] - lineL[0], by = bul.p[1] - lineL[1], bY = (ex[0] * by - ex[1] * bx) / det;
  const top = -113, bot = bY + 2.5, left = 2.5, right = 223;
  return {tl:A(left, top), tr:A(right, top), bl:A(left, bot), br:A(right, bot), dot:dot.p, bul:bul.p, lineL, lineR, A, s, est, h:bot - top};
}
/* the tooltip cut out straight: the corners' parallelogram (with pad layout px around it) onto a rectangle, `k` px per tooltip px */
function tipStraight(c, C, k, pad){
  pad = pad == null ? 10 : pad; k = k || 2;
  const L0 = 2.5 - pad, T0 = -113 - pad, w = Math.round((223 - 2.5 + 2 * pad) * k), h = Math.round((C.h + 2 * pad) * k);
  const o = document.createElement("canvas"); o.width = w; o.height = h; const x = o.getContext("2d");
  const p0 = C.A(L0, T0), p1 = C.A(L0 + 1, T0), p2 = C.A(L0, T0 + 1);
  // canvas transform: layout px → picture is affine; we want output px → picture, inverted onto the drawImage
  const a = (p1[0] - p0[0]) / k, b = (p1[1] - p0[1]) / k, cc = (p2[0] - p0[0]) / k, dd = (p2[1] - p0[1]) / k, det = a * dd - b * cc;
  const ia = dd / det, ib = -b / det, ic = -cc / det, id = a / det;
  x.setTransform(ia, ib, ic, id, -(ia * p0[0] + ic * p0[1]), -(ib * p0[0] + id * p0[1]));
  x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0);
  return o;
}
/* a camera photo of a tooltip, straightened when its corner points are found (else null) */
function tipStraightPhoto(c, k){
  const s = shrinkCanvas(c, 0, 0, c.width, c.height, 560), b = tipBox(s), q = tipQuality(s, b, {noEdge:true});
  const C = q.ln ? tipCorners(s, q.ln) : null; if (!C || !C.tl) return null;
  const f = c.width / s.width, A = C.A, CC = Object.assign({}, C, {A:(x, y) => { const p = A(x, y); return [p[0] * f, p[1] * f]; }});
  return tipStraight(c, CC, k || 3);
}
/* is this really a whole, sharp item tooltip? (so the camera only takes its photos then — not of half a tooltip coming
   into view, a blurry one while the phone moves, or a dark keyboard). On the box scaled to the tooltip's own 235 px width:
   - whole: the box keeps clear of the picture's edges, and is as tall as a tooltip with a few stat lines
   - a tooltip: mostly navy, with the thin light line under the job bar (about 110–150 px down, across the box)
   - sharp: that line is crisp (a blurry picture smears it out) and the letters have hard edges (variance of the Laplacian)
   Returns {ok, why, sharp, line, navy}. o.noEdge: the picture is already the cut-out (the photos taken). */
function tipQuality(c, b, o){
  if (!b) return {ok:false, why:"none"};
  const W0 = c.width, H0 = c.height, m = Math.max(2, W0 * 0.012), d0 = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W0, H0).data;
  const L0 = new Float32Array(W0 * H0), gr = new Uint8Array(W0 * H0); for (let i = 0, q = 0; q < W0 * H0; q++, i += 4){ L0[q] = 0.3 * d0[i] + 0.59 * d0[i + 1] + 0.11 * d0[i + 2]; gr[q] = Math.max(d0[i], d0[i + 1], d0[i + 2]) - Math.min(d0[i], d0[i + 1], d0[i + 2]) < 70; }   // gr: greyish (the line is white, the job labels orange)
  // the line under the job bar (in a clean tooltip: 129 px down, from x 6 to 229 of 235): the longest run of a row that is
  // clearly lighter than 2 px above and below it. It gives the tooltip's real left, width and top — the navy box found
  // around it can run on into dark game parts next to it
  let ln = null; const yA = Math.max(3, Math.round(b.y)), yB = Math.min(H0 - 3, Math.round(b.y + b.h * 0.85));
  for (let y = yA; y < yB; y++){ let run = 0, st = -1, gap = 0, bs = 0, bL = 0;
    for (let X = Math.max(0, Math.round(b.x - b.w * 0.1)); X < Math.min(W0, b.x + b.w * 1.1); X++){ const i = y * W0 + X, v = L0[i];
      if (v > 130 && gr[i] && v - L0[i - 2 * W0] > 25 && v - L0[i + 2 * W0] > 25){ if (st < 0) st = X; run = X - st + 1; gap = 0; if (run > bs){ bs = run; bL = st; } }
      else if (st >= 0 && ++gap > 4){ st = -1; run = 0; gap = 0; } }
    if (bs > (ln ? ln.n : Math.max(b.w * 0.3, 40))) ln = {y, x:bL, n:bs}; }   // b can be too wide (the stat window or a light panel next to it): the dot and bullets check it
  if (!ln) return {ok:false, why:"line"};
  const u = ln.n / 223; b = {x:ln.x - 6 * u, y:ln.y - 129 * u, w:235 * u, h:b.y + b.h - (ln.y - 129 * u)};
  if (!(o && o.noEdge) && (b.x < m || b.y < m || b.x + b.w > W0 - m || b.y + b.h > H0 - m)) return {ok:false, why:"edge", line:ln.n / W0};
  if (b.h < b.w * 0.68 || b.h > b.w * 2.3) return {ok:false, why:"shape"};
  const w = 235, h = Math.max(8, Math.round(b.h * w / b.w)), t = document.createElement("canvas"); t.width = w; t.height = h;
  const x = t.getContext("2d", {willReadFrequently:true}); x.imageSmoothingQuality = "high"; x.drawImage(c, b.x, b.y, b.w, b.h, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data, L = new Float32Array(w * h); let nv = 0;
  for (let i = 0, q = 0; q < w * h; q++, i += 4){ const r = d[i], g = d[i + 1], bb = d[i + 2]; L[q] = 0.3 * r + 0.59 * g + 0.11 * bb; if (L[q] < 125 && bb >= g + 8 && bb >= r - 15) nv++; }
  const navy = nv / (w * h);
  let s = 0, s2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let X = 1; X < w - 1; X++){ const i = y * w + X, l = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w]; s += l; s2 += l * l; n++; }
  const sharp = n ? s2 / n - (s / n) * (s / n) : 0;
  const why = navy < 0.3 ? "navy" : sharp < (window.__tipSharp || 850) ? "blur" : "";
  return {ok:!why, why, sharp:Math.round(sharp), navy:+navy.toFixed(2), box:b, ln};
}
/* an item tooltip in a phone-camera picture: the tooltip is see-through, so instead of finding its box, keep only its
   text — white letters clearly brighter than what's right around them, and the orange item name — as black on white */
function photoTipMask(src){
  // a small tooltip is blown up, a big photo shrunk: the text ends up about the same size
  const k = Math.max(0.4, Math.min(3, 900 / src.width)), W = Math.max(1, Math.round(src.width * k)), H = Math.max(1, Math.round(src.height * k));
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d", {willReadFrequently:true});
  x.filter = "blur(1px)"; x.drawImage(src, 0, 0, W, H); x.filter = "none";
  const d = x.getImageData(0, 0, W, H), D = d.data, L = new Float32Array(W * H);
  for (let i = 0, q = 0; q < W * H; q++, i += 4) L[q] = 0.3 * D[i] + 0.59 * D[i + 1] + 0.11 * D[i + 2];
  const I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++){ let s = 0; for (let X = 0; X < W; X++){ s += L[y * W + X]; I[(y + 1) * (W + 1) + X + 1] = I[y * (W + 1) + X + 1] + s; } }
  const R = Math.max(6, Math.round(W * 0.022));
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++){
    const q = y * W + X, i = q * 4, r = D[i], g = D[i + 1], b = D[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const x0 = Math.max(0, X - R), x1 = Math.min(W, X + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(H, y + R + 1);
    const m = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    const white = L[q] > 130 && L[q] - m > 35 && mx - mn < 70, orange = r > 190 && g > 100 && g < 215 && b < 140 && r - b > 90;
    D[i] = D[i + 1] = D[i + 2] = white || orange ? 0 : 255; D[i + 3] = 255;
  }
  x.putImageData(d, 0, 0); return c;
}
/* the stat lines of a tooltip in a photo: there's junk around every line ("oe } «Weapon Dat: #20"), so the label is
   looked for anywhere in the line (fuzzy), then the first number after it is the value */
const PHOTO_LABELS = [["weapondef","wdef"],["magicdef","mdef"],["weaponattack","watk"],["magicattack","matk"],["accuracy","acc"],["avoidability","avoid"],["evasion","avoid"],["maxhp","hp"],["maxmp","mp"],
  ["criticalrate","critRate"],["criticaldamage","critDamage"],["damage","critDamage"],["remainingenhancements","slots"],["enhancements","slots"],["numberofupgradesavailable","slots"],
  ["speed","speed"],["jump","jump"]];
const PHOTO_SHORT = {STR:"str", DEX:"dex", INT:"int", LUK:"luk", HP:"hp", MP:"mp"};
function photoTipLines(lines){
  const out = {};
  // the stats come after the "Type:" line; never from the REQ lines above it
  const ti = lines.findIndex(l => /T[yv][pnoge]e?\W{0,3}\s*[A-Za-z]{3}/.test(l));
  for (const raw of ti >= 0 ? lines.slice(ti) : lines){
    if (/RE[QG@O0]?\s*\.?\s*(LEV|STR|DEX|INT|LUK|FAM)/i.test(raw)) continue;
    if (!/\d/.test(raw) && !/t[yv]p/i.test(raw)) continue;
    // the type: "Type: Shietd" → Shield
    const tm = raw.match(/T[yv][pnoge]e?\W{0,3}\s*([A-Za-z][A-Za-z\- ]{2,30})/);
    if (tm && out.type === undefined){ const t = normTxt(tm[1]); let tb = null, ts = 0;
      for (const ty of Object.keys(TYPE_TO_SUB)){ const n = normTxt(ty); const s2 = Math.max(simil(t, n), simil(t.slice(0, n.length), n)); if (s2 > ts){ ts = s2; tb = ty; } }
      if (tb && ts >= 0.66){ out.type = tb; continue; } }
    let best = null;
    // short labels must be a word of their own in capitals: "+ + INT #8 (0 +3)"
    for (const m of raw.matchAll(/\b(STR|DEX|INT|LUK|HP|MP)\b/g)){ const k = PHOTO_SHORT[m[1]]; best = {k, sim:1, at:m.index + m[0].length}; break; }
    if (!best){
      const letters = [], pos = []; for (let i = 0; i < raw.length; i++) if (/[A-Za-z]/.test(raw[i])){ letters.push(raw[i].toLowerCase()); pos.push(i); }
      const L = letters.join("");
      for (const [n, k] of PHOTO_LABELS){
        for (let len = n.length - 1; len <= n.length + 1; len++) for (let i = 0; i + len <= L.length; i++){
          const sc = simil(L.substr(i, len), n); if (sc >= 0.72 && (!best || sc > best.sim)) best = {k, sim:sc, at:pos[i + len - 1] + 1}; } }
    }
    if (!best || out[best.k] !== undefined) continue;
    const rest = tipJunk(raw.slice(best.at).replace(/[Oo](?=\d)/g, "0")), nm = rest.match(/^[^0-9(]*?([+#*\-])?\s*(\d{1,4})/);
    if (!nm) continue;
    let v = +nm[2]; if (nm[1] === "-") v = -v;
    // "+19 (10 +9)" / "+17 (18 -1)": the first number is the stat; the bracket only checks it
    v = tipCap(best.k, v); out[best.k] = v;
    const chk = {}; tipBracket(rest, v, best.k, chk); if (chk.ok) Object.defineProperty(out, "__base", {value:Object.assign(out.__base || {}, chk.base), enumerable:false, writable:true, configurable:true});
    if (chk.bad) Object.defineProperty(out, "__bad", {value:Object.assign(out.__bad || {}, chk.bad), enumerable:false, writable:true, configurable:true});
    if (best.k === "slots") break;   // the last stat line of the tooltip; below it is the stat window behind
  }
  return out;
}
async function photoTip(src0){
  if (TESS.state !== "ready") return null;
  // only what's inside the blue see-through box counts: cut the photo to it first
  let src = src0, box = null; try { box = tipRegion(src0); } catch(e){}
  if (box && box.w * box.h < (src0.width || src0.naturalWidth) * (src0.height || src0.naturalHeight) * 0.92){
    const c = document.createElement("canvas"); c.width = Math.round(box.w); c.height = Math.round(box.h); c.getContext("2d").drawImage(src0, box.x, box.y, box.w, box.h, 0, 0, c.width, c.height); src = c; }
  const m = photoTipMask(src); if (window.__tessDbg) window.__tessDbg.tip = m.toDataURL();
  const t = TESS.mode === "paddle" ? await paddleTip(src, m) : await tessText(m, {scale:0.8, invert:false, psm:6});
  if (t == null) return null;
  const tipRead = t => { const r = parseTipText(t);
    const ph = photoTipLines(r.lines); for (const [k, val] of Object.entries(ph)) if (r.values[k] === undefined){ r.values[k] = val; if (ph.__bad && ph.__bad[k] !== undefined) (r.bad = r.bad || {})[k] = ph.__bad[k]; if (ph.__base && ph.__base[k] !== undefined){ (r.ok = r.ok || {})[k] = true; (r.base = r.base || {})[k] = ph.__base[k]; } }
    r.raw = t; return r; };
  let r = tipRead(t);
  // no name or no last line (Remaining Enhancements): the lines were probably tied together (the box edge, the item
  // picture's frame, specks of the stat window behind it). Find the lines again without those and keep the better read
  if (TESS.mode === "paddle" && (!r.name || r.values.slots === undefined)){
    const t2 = await paddleTip(src, m, {vrun:0.07, on:0.02});
    if (t2 != null){ const r2 = tipRead(t2), sc = q => (q.name ? 3 : 0) + (q.values.slots !== undefined ? 1 : 0) + Object.keys(q.values).length * 0.1;
      if (sc(r2) > sc(r)) r = r2; }
    // still no last line: the gaps between the lines hold ink too (specks of the game, a broken window edge) — find the
    // lines where a row has clearly more ink than the quietest rows
    if (r.values.slots === undefined){ const t3 = await paddleTip(src, m, {raise:true});
      if (t3 != null){ const r3 = tipRead(t3), sc = q => (q.name ? 3 : 0) + (q.values.slots !== undefined ? 1 : 0) + Object.keys(q.values).length * 0.1;
        if (sc(r3) > sc(r)) r = r3; } } }
  // the name was read but not the "Type:" line: the item list knows the type
  if (r.name && !r.values.type){ const it = ITEMS.find(i => i.name === r.name); const ty = it && Object.keys(TYPE_TO_SUB).find(k => TYPE_TO_SUB[k] === it.sub); if (ty) r.values.type = ty; }
  r.crop = src !== src0 ? src : null; r.box = box; return r;
}
/* the CHARACTER STAT window: every value cell read on its own (dark text on light) */
const STAT_NUMS = ["level","fame","wdef","magic","mdef","accuracy","evasion","critRate","critDamage","speed","jump"];
function statCellVals(k, t, out){
  { const tk = (t || "").trim().split(/\s+/); if (tk.length > 1 && !/^\(/.test(tk[1]) && tk.slice(1).every(x => x.replace(/\D/g, "").length <= 1) && tk[0].replace(/\D/g, "").length >= 2) t = tk[0]; }   // "161 1": a stray speck after the number
  t = (t || "").replace(/\s+/g, ""); const nums = (t.match(/\d+/g) || []).map(Number);
  // a buff or debuff shows in another colour behind the number: "342 (+25)", "21 (-3)". The first number is what you have
  // now (it counts); the bracket is kept apart, it never becomes the value
  if (STAT_NUMS.includes(k)){
    // the thin brackets of a buff often get lost: "342 (+25)" read as "342425" or "342(25" — a number no window can show.
    // Split it where a sensible value is followed by what's left of "(+": the value, and the buff behind it
    const MAXV = {level:200, fame:30000, wdef:2000, magic:2000, mdef:2000, accuracy:999, evasion:999, critRate:100, critDamage:400, speed:140, jump:123};
    // The first number already holds the buff, so the buff is never bigger than it: "36450" is 364 (+50) with the "(+" lost,
    // not 36 (+450) (xEris 18-45)
    if (nums[0] !== undefined && nums[0] > MAXV[k] && /^\d{4,}/.test(t)){ const d = t.match(/^\d+/)[0];
      for (let i = Math.min(4, d.length - 2); i >= 1; i--){ const v = +d.slice(0, i), rest = d.slice(i);
        if (v <= MAXV[k] && (v >= 10 || MAXV[k] <= 100) && /^[4+]/.test(rest) && rest.length >= 2 && rest.length <= 4 && +rest.slice(1) <= v){ out[k] = v; out[k + "Buff"] = +rest.slice(1); return; } }
      // no "4" left of the "(+": the biggest sensible value, the rest (2–3 digits, no leading 0, not more than it) the buff
      for (let i = Math.min(4, d.length - 2); i >= 2; i--){ const v = +d.slice(0, i), rest = d.slice(i);
        if (v <= MAXV[k] && v >= 10 && rest.length >= 2 && rest.length <= 3 && rest[0] !== "0" && +rest <= v){ out[k] = v; out[k + "Buff"] = +rest; return; } } }
    if (nums[0] !== undefined) out[k] = k === "fame" && /^-\d/.test(t) ? -nums[0] : nums[0]; const bf = t.match(/^\d+%?\(([+\-])(\d+)%?\)?/); if (bf) out[k + "Buff"] = (bf[1] === "-" ? -1 : 1) * +bf[2]; return; }
  if (["str","dex","int","luk"].includes(k)){
    // the "(" read as a 1 ("5 (4+1)" → "5104+1)"): the 1 where total = base + bonus is the bracket
    { const z = t.match(/^(\d+)\+(\d+)\)?$/); if (z) for (let i = 1; i < z[1].length - 1; i++) if (z[1][i] === "1"){ const tot = +z[1].slice(0, i), bs = +z[1].slice(i + 1), bo = +z[2];
      if (tot === bs + bo && bo > 0){ out[k] = tot; out[k+"Base"] = bs; out[k+"Bonus"] = bo; return; } } }
    const m = t.match(/^(\d+)(?:\((\d+)[+\-](\d+)\)?)?/); if (m){ out[k] = +m[1]; if (m[2] !== undefined){ out[k+"Base"] = +m[2]; out[k+"Bonus"] = +m[3]; } } return; }
  if (k === "hp" && nums.length >= 2){ out.hp = nums[0]; out.maxHp = nums[1]; }
  if (k === "mp" && nums.length >= 2){ out.mp = nums[0]; out.maxMp = nums[1]; }
  if (k === "attack" && nums.length >= 2){ out.attackMin = nums[0]; out.attackMax = nums[1]; }
  if (k === "exp" && nums.length){ out.exp = nums[0]; if (nums.length > 1) out.expPct = nums[1]; }
}
const CELL_KEYS = {hp:["hp","maxHp"], mp:["mp","maxMp"], attack:["attackMin","attackMax"], exp:["exp"], str:["str"], dex:["dex"], int:["int"], luk:["luk"]};
function jobFromText(t){   // "MAGICIAN / WIZARD-FIRE/POISON" → fpwizard
  const lines = (t || "").toUpperCase().split(/\n+/).map(x => x.replace(/[^A-Z\/\- ]/g, "").trim()).filter(Boolean);
  if (!lines.length) return null;
  const all = lines.join(" "), norm = x => x.replace(/[^A-Z]/g, "");
  let best = null;
  // 1st job: the second line is the class's own beginner name (THIEF / ROGUE, WARRIOR / SWORDSMAN, BOWMAN / ARCHER)
  const first = {ROGUE:"thief", SWORDSMAN:"warrior", ARCHER:"bowman"};
  for (const ln of lines) for (const [w, k] of Object.entries(first)) if (simil(norm(ln), w) >= 0.75) return k;
  for (const [k, j] of Object.entries(JOBS)){
    if (!j.sub || (j.third && !THIRD_OUT)) continue;
    for (const ln of lines){ const s = simil(norm(ln), norm(j.sub)); if (s >= 0.7 && (!best || s > best.s)) best = {k, s}; }
  }
  if (best) return best.k;
  // blurry photo: the class line (MAGICIAN, WARRIOR…) narrows it down, then the closest sub-job line wins at a lower bar
  const clsW = {BEGINNER:"beginner", WARRIOR:"warrior", MAGICIAN:"magician", BOWMAN:"bowman", THIEF:"thief"};
  // (the class line read badly too, "MAGCPN": the closest class at 0.6 or more; then a sub-job far closer than the
  // class's other sub-jobs is taken even at a low bar: "UAZAO-FFE/FCASOT" is 0.38 like WIZARD-FIRE/POISON, 0.17 like ICE/LIGHTNING)
  let cls = null, clsS = 0, clsLn = -1; lines.forEach((ln, li) => { for (const [w, k] of Object.entries(clsW)){ const s = simil(norm(ln), w); if (s >= 0.6 && s >= clsS){ cls = k; clsS = s; clsLn = li; } } });
  if (cls){
    const sc = {};
    for (const [k, j] of Object.entries(JOBS)){ if (!j.sub || j.cls !== cls || (j.third && !THIRD_OUT)) continue;
      lines.forEach((ln, li) => { if (li === clsLn || simil(norm(ln), Object.keys(clsW).find(w => clsW[w] === cls)) >= 0.75) return; const s2 = simil(norm(ln), norm(j.sub)); if (!(sc[k] >= s2)) sc[k] = s2; }); }
    // a 1st job's own beginner name on the second line, read badly ("THIEF / FOUE"): it competes like a sub-job
    const firstW = {thief:"ROGUE", warrior:"SWORDSMAN", bowman:"ARCHER"}[cls];
    if (firstW) lines.forEach((ln, li) => { if (li === clsLn) return; const s2 = simil(norm(ln), firstW); if (!(sc[cls] >= s2)) sc[cls] = s2; });
    const r = Object.entries(sc).sort((a, b) => b[1] - a[1]);
    if (r.length && (r[0][1] >= 0.45 || (r[0][1] >= 0.3 && r[0][1] - (r[1] ? r[1][1] : 0) >= 0.15))) return r[0][0];
  }
  // only the class line (1st job / beginner)
  const cl = {BEGINNER:"beginner", WARRIOR:"warrior", MAGICIAN:"magician", BOWMAN:"bowman", THIEF:"thief"};
  // (a beginner's window shows BEGINNER twice; a 1st job shows its class on both lines too)
  for (const [w, k] of Object.entries(cl)) if (lines.every(ln => simil(norm(ln), w) >= 0.75)) return k;
  return null;
}
/* a buffed ATTACK (Rage, an attack potion) shows red in the stat window: most of the text's ink in that cell is red */
function inkRed(c, x0, y0, x1, y1){
  x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0)); const w = Math.min(c.width, Math.round(x1)) - x0, h = Math.min(c.height, Math.round(y1)) - y0; if (w < 4 || h < 4) return false;
  const d = c.getContext("2d", {willReadFrequently:true}).getImageData(x0, y0, w, h).data; let ink = 0, red = 0;
  for (let i = 0; i < d.length; i += 4){ const r = d[i], g = d[i + 1], b = d[i + 2];
    if (r >= 110 && r - g >= 50 && r - b >= 40){ red++; ink++; } else if (r * 0.3 + g * 0.59 + b * 0.11 < 110) ink++; }
  return ink >= 15 && red / ink >= 0.4;
}
async function tessStat(c, res){
  if (TESS.state !== "ready" || !res || !res.cells) return null;
  const out = {}, txt = {};
  // soft (blurred, stretched) capture: the cell also holds the label's edge (read as "1") and the ↑ buttons (read as "00"),
  // so cut it down to the first run of dark text, up to a gap wider than the line is tall
  const trim = r => { if (!res.soft) return r; const w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1; if (w < 8 || h < 6) return r;
    const d = c.getContext("2d", {willReadFrequently:true}).getImageData(r.x0, r.y0, w, h).data, col = [];
    for (let x = 0; x < w; x++){ let n = 0; for (let y = 0; y < h; y++){ const i = (y * w + x) * 4; if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 110) n++; } col.push(x >= 2 && n > 0 && n < h * 0.9); }
    let a = col.indexOf(true); if (a < 0) return r; let b = a, gap = 0;
    for (let x = a; x < w; x++){ if (col[x]){ b = x; gap = 0; } else if (++gap > h * 0.6) break; }
    const m = Math.round(h * 0.15); return {x0:r.x0 + Math.max(0, a - m), x1:r.x0 + Math.min(w - 1, b + m), y0:r.y0, y1:r.y1}; };
  const cut = (r0, src) => { const r = trim(r0), pad = 1, w = r.x1 - r.x0 + 1 + pad*2, h = r.y1 - r.y0 + 1; const o = document.createElement("canvas"); o.width = w + 8; o.height = h + 8;
    const x = o.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, o.width, o.height); x.drawImage(src || c, r.x0 - pad, r.y0, w, h, 4, 4, w, h); return o; };
  const lh = Object.entries(res.cells).filter(([k]) => k !== "job").map(([, r]) => r.y1 - r.y0 + 1).sort((a, b) => a - b), mh = lh[lh.length >> 1] || 14;
  const sc = Math.max(1.5, Math.min(6, 40 / mh));   // ~40 px tall lines read best
  const NUMWL = "0123456789()+-/%";
  for (const [k, r] of Object.entries(res.cells)){
    try {
      if (k === "job") txt.job = ((await tessText(cut(r), {scale:sc, invert:false, psm:6, wl:"ABCDEFGHIJKLMNOPQRSTUVWXYZ/- "})) || "").trim();
      else txt[k] = ((await tessText(cut(r), {scale:sc, invert:false, psm:7, wl: k === "name" ? "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789" : NUMWL})) || "").trim();
    } catch(e){}
  }
  for (const [k, t] of Object.entries(txt)) if (k !== "name" && k !== "job") statCellVals(k, t, out);
  // red cells (statDeRed turned them grey): the bracket "(+68)" behind the value reads better in its own red, so the buffs come from the first picture
  if (res.c0 && res.redCells) for (const k of res.redCells){ const r = res.cells[k]; if (!r) continue; const o = {};
    try { statCellVals(k, ((await tessText(cut(r, res.c0), {scale:sc, invert:false, psm:7, wl:NUMWL})) || "").trim(), o); } catch(e){}
    if (o[k + "Buff"] !== undefined) out[k + "Buff"] = o[k + "Buff"]; else delete out[k + "Buff"]; }
  try { const a = res.cells.attack; if ((res.redCells || []).includes("attack") || (a && inkRed(c, a.x0, a.y0, a.x1 + 1, a.y1 + 1))) out.attackRed = true; } catch(e){}
  // soft capture: the name read at a few sizes, with and without the trim; the read closest to all the others wins
  if (res.soft && res.cells.name && typeof nameMedoid === "function"){ const R = [], r = res.cells.name, NWL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    for (const [f, tr] of [[1,1],[0.7,1],[1.35,1],[1,0],[0.7,0],[1.35,0]]){
      try { res.soft = !!tr; const o = cut(r); res.soft = true; const t = ((await tessText(o, {scale:Math.max(1, sc * f), invert:false, psm:7, wl:NWL})) || "").replace(/[^A-Za-z0-9]/g, ""); if (t.length >= 2) R.push(t); } catch(e){ res.soft = true; } }
    if (R.length) txt.name = nameMedoid(R); }
  // where the two readers disagree, read that cell once more at another size: the majority wins
  const third = {}, soft = {}, pv = res.values || {};
  for (const [k, r] of Object.entries(res.cells)){
    if (k === "name" || k === "job") continue;
    const keys = CELL_KEYS[k] || [k];
    if (keys.every(q => pv[q] === out[q])) continue;
    if (!res.soft && keys.every(q => pv[q] !== undefined) && k !== "int" && k !== "str" && k !== "dex" && k !== "luk") continue;   // only when the pixel read is missing a value
    try { statCellVals(k, (await tessText(cut(r), {scale:sc * 1.35, invert:false, psm:7, wl:NUMWL})) || "", third); } catch(e){}
    if (res.soft){   // soft capture: one more size, then the value most reads agree on (the pixel read counts as one)
      const fourth = {}; try { statCellVals(k, (await tessText(cut(r), {scale:Math.max(1, sc * 0.7), invert:false, psm:7, wl:NUMWL})) || "", fourth); } catch(e){}
      for (const q of keys){ const n = {}; [pv, out, third, fourth].forEach(src => { const x = src[q]; if (x !== undefined) n[x] = (n[x] || 0) + 1; });
        // a tie between the pixel read and a read with extra 1s ("1" vs "11"): the pixel reader drops thin 1s on a soft capture
        const thin = x => pv[q] !== undefined && x !== String(pv[q]) && x.replace(/1/g, "") === String(pv[q]).replace(/1/g, "") && x.length > String(pv[q]).length;
        const best = Object.entries(n).sort((x, y) => y[1] - x[1] || thin(y[0]) - thin(x[0]))[0];
        if (best && best[1] >= 2 && +best[0] !== pv[q] && (thin(best[0]) || !Object.entries(n).some(([v, m]) => m === best[1] && v !== best[0]))){
          const src = [out, third, fourth].find(o => o[q] === +best[0]); soft[q] = src; } }
    }
  }
  let name = (txt.name || "").replace(/[^A-Za-z0-9]/g, "");
  try { if (res.cells.name) name = nameCaseFix(c, res.cells.name, name, res.nameL); } catch(e){}
  return {values:out, third, soft, name, job:jobFromText(txt.job), txt};
}
/* Tesseract (mscw) reads a small letter at the start of a name as a capital or drops it ("xEris" → "IEris", "KEris",
   "Eris"). The letters' own heights tell: a glyph that starts well below the capitals' top is a small letter (a c e m
   n o r s u v w x z), so a capital or digit there is wrong. Fix it from the shape (X→x, S→s…) or the pixel reader's letter
   for that glyph; a glyph Tesseract skipped at either end gets the pixel reader's letter when that is a fitting one. */
function nameCaseFix(c, R, t, pixL){
  const W = R.x1 - R.x0 + 1, H = R.y1 - R.y0 + 1; if (W < 8 || H < 6 || !t) return t;
  const g = c.getContext("2d", {willReadFrequently:true}).getImageData(R.x0, R.y0, W, H).data;
  const ink = (x, y) => { const o = (y * W + x) * 4, l = (g[o] + g[o+1] + g[o+2]) / 3, sat = Math.max(g[o], g[o+1], g[o+2]) - Math.min(g[o], g[o+1], g[o+2]); return l < 140 && sat < 45; };
  const cols = []; for (let x = 0; x < W; x++){ let n = 0; for (let y = 0; y < H; y++) n += ink(x, y); cols.push(n); }
  const segs = []; let st = -1; cols.forEach((n, i) => { if (n && st < 0) st = i; if (!n && st >= 0){ segs.push([st, i - 1]); st = -1; } }); if (st >= 0) segs.push([st, W - 1]);
  const gl = segs.map(([a, b]) => { let y0 = 1e9, y1 = -1; for (let x = a; x <= b; x++) for (let y = 0; y < H; y++) if (ink(x, y)){ if (y < y0) y0 = y; if (y > y1) y1 = y; } return {a, b, y0, y1}; })
    .filter(q => q.y1 - q.y0 >= 3);
  if (gl.length < 2 || gl.length > 16) return t;
  const top = Math.min(...gl.map(q => q.y0)), bs = gl.map(q => q.y1).sort((a, b) => a - b), base = bs[bs.length >> 1], capH = base - top + 1;
  if (capH < 6) return t;
  const short = gl.map(q => (q.y0 - top) / capH > 0.18 && Math.abs(q.y1 - base) <= Math.max(1, capH * 0.1));
  const SMALL = "acemnorsuvwxz", TALL = /[A-Z0-9bdfhkl]/, LOWER = {X:"x", K:"x", C:"c", O:"o", "0":"o", S:"s", "5":"s", V:"v", W:"w", Z:"z", U:"u", T:"r"};
  const pl = pixL && pixL.length === gl.length ? pixL.map(q => q.ch) : null;
  const clash = (ch, i) => (short[i] && TALL.test(ch)) || (!short[i] && SMALL.includes(ch));
  const fix = (ch, i) => { if (!short[i] || !TALL.test(ch)) return ch; if (LOWER[ch]) return LOWER[ch]; return pl && SMALL.includes(pl[i]) ? pl[i] : ch; };
  if (t.length === gl.length) return [...t].map(fix).join("");
  if (t.length === gl.length - 1 && pl){   // one glyph skipped: the first or the last one?
    const n = off => [...t].filter((ch, i) => clash(ch, i + off)).length;
    const off = n(1) < n(0) ? 1 : n(0) < n(1) ? 0 : -1, miss = off === 1 ? 0 : gl.length - 1;
    if (off >= 0 && pl[miss] && /[A-Za-z0-9]/.test(pl[miss]) && !clash(pl[miss], miss)){ const s2 = [...t].map((ch, i) => fix(ch, i + off)).join(""); return off ? pl[miss] + s2 : s2 + pl[miss]; }
  }
  return t;
}
/* pixel reader + Tesseract → one answer per field. The pixel reader is exact on clean windows; Tesseract wins on blurry ones. */
function mergeStat(res, tv){
  if (!tv) return res;
  const a = res.values || {}, b = tv.values || {}, v = Object.assign({}, a);
  const sane = {level:[1,200], fame:[-999,30000], wdef:[0,2000], magic:[0,2000], mdef:[0,2000], accuracy:[0,999], evasion:[0,999], critRate:[0,100], critDamage:[100,400], speed:[100,140], jump:[100,123], attackMin:[1,9999], attackMax:[1,9999]};
  const ok = (k, x, src) => { if (x === undefined || x === null || !Number.isFinite(x)) return false; const r = sane[k]; if (r && (x < r[0] || x > r[1])) return false;
    if (["str","dex","int","luk"].includes(k)){ const bs = src[k+"Base"], bo = src[k+"Bonus"]; if (bs !== undefined && bo !== undefined && bs + bo !== x) return false; if (x < 4 || x > 999) return false; }
    if (k === "hp" && src.maxHp !== undefined && x > src.maxHp) return false; if (k === "mp" && src.maxMp !== undefined && x > src.maxMp) return false;
    if (k === "attackMin" && src.attackMax !== undefined && x > src.attackMax) return false;
    return true; };
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const c3 = tv.third || {};
  for (const k of keys){
    if (/Base$|Bonus$/.test(k)) continue;
    const okA = ok(k, a[k], a), okB = ok(k, b[k], b), okC = ok(k, c3[k], c3);
    const take = src => { v[k] = src[k]; if (src[k+"Base"] !== undefined){ v[k+"Base"] = src[k+"Base"]; v[k+"Bonus"] = src[k+"Bonus"]; } };
    if (okA && okB && a[k] === b[k]) continue;
    if (k === "fame" && okA && a[k] < 0 && (b[k] === -a[k] || (c3[k] === -a[k]))) continue;   // Tesseract drops the minus of "-12"; the pixel reader sees it
    if (res.soft && tv.soft && tv.soft[k] && ok(k, tv.soft[k][k], tv.soft[k])){ take(tv.soft[k]); continue; }   // soft capture: what most reads agree on
    if (okA) continue;                                   // otherwise the pixel read, if it passes the checks
    if (["str","dex","int","luk"].includes(k) && a[k] !== undefined && b[k+"Base"] === undefined && c3[k+"Base"] === undefined) continue;   // no (base+bonus) to back Tesseract up
    if (okB) take(b); else if (okC) take(c3);
  }
  if (b.attackRed) v.attackRed = true;   // (a flag, not a number: the loop above skips it)
  if (v.attackMin !== undefined && v.attackMax !== undefined && v.attackMin > v.attackMax){ if (ok("attackMin", b.attackMin, b) && ok("attackMax", b.attackMax, b)){ v.attackMin = b.attackMin; v.attackMax = b.attackMax; } }
  // the pixel reader splits a wide "m" into "rn" ("Liam" → "Liarn"): Tesseract's "m" wins there
  const rnM = !res.nameN && res.name && tv.name && res.name !== tv.name && res.name.replace(/rn/g, "m") === tv.name.replace(/rn/g, "m");
  const name = (rnM || res.nameD === undefined || res.nameD > 0.25) && tv.name && tv.name.length >= 2 ? tv.name : (res.name || tv.name || "");
  return Object.assign({}, res, {values:v, name, tess:true, tessJob:tv.job || null});
}
/* ---------- photos of a screen (phone camera): the pixel reader can't match its exact pixels there, so find the
   coloured label boxes by colour, then read the value next to each label with Tesseract on a cleaned-up black/white cut ---------- */
/* a photo is often a bit tilted: find the angle where the coloured label boxes make the sharpest rows and columns, and turn it straight */
function photoDeskew(c){
  const sc = Math.min(1, 420 / Math.max(c.width, c.height)), w = Math.max(1, Math.round(c.width * sc)), h = Math.max(1, Math.round(c.height * sc));
  const t = document.createElement("canvas"); t.width = w; t.height = h; const tx = t.getContext("2d", {willReadFrequently:true}); tx.drawImage(c, 0, 0, w, h);
  const d = tx.getImageData(0, 0, w, h).data, pts = []; let seed = 12345; const jit = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) - 0.5;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4){
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if ((r > 150 && r - g > 70 && r - b > 40) || (b > r + 12 && b > g && r < 175 && b - r < 90) || (g > 130 && r - b > 40 && g - b > 35 && Math.abs(r - g) < 45)) pts.push(x - w / 2 + jit(), y - h / 2 + jit());   // a little jitter: on a 45° angle the pixel grid would line up and fake a sharp row
  }
  if (pts.length < 400) return {c, ang:0};
  const L = Math.ceil(Math.hypot(w, h)) + 2, by = new Float32Array(L), bx = new Float32Array(L);
  const score = a => { const cs = Math.cos(a), sn = Math.sin(a); by.fill(0); bx.fill(0);
    for (let i = 0; i < pts.length; i += 2){ const x = pts[i], y = pts[i + 1]; by[(y * cs - x * sn + L / 2) | 0]++; bx[(x * cs + y * sn + L / 2) | 0]++; }
    let s = 0; for (let i = 1; i < L; i++){ const dy = by[i] - by[i - 1], dx = bx[i] - bx[i - 1]; s += dy * dy + dx * dx; } return s; };
  let best = 0, bs = -1;
  for (let deg = -48; deg <= 48; deg += 1){ const s = score(deg * Math.PI / 180); if (s > bs){ bs = s; best = deg; } }
  for (let deg = best - 1; deg <= best + 1; deg += 0.1){ const s = score(deg * Math.PI / 180); if (s > bs){ bs = s; best = deg; } }
  if (Math.abs(best) < 0.4) return {c, ang:0};
  const a = best * Math.PI / 180, cs = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
  const o = document.createElement("canvas"); o.width = Math.round(c.width * cs + c.height * sn); o.height = Math.round(c.width * sn + c.height * cs);
  const ox = o.getContext("2d", {willReadFrequently:true}); ox.fillStyle = "#777"; ox.fillRect(0, 0, o.width, o.height);
  ox.imageSmoothingQuality = "high"; ox.translate(o.width / 2, o.height / 2); ox.rotate(-a); ox.drawImage(c, -c.width / 2, -c.height / 2);
  return {c:o, ang:best};
}
function photoCells(c0){
  const dk = photoDeskew(c0), c = dk.c;
  const W = c.width, H = c.height, d = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data;
  const cls = new Uint8Array(W * H);   // 1 pink, 2 khaki, 3 blue
  for (let i = 0, p = 0; p < W * H; p++, i += 4){
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (r > 150 && r - g > 70 && r - b > 40) cls[p] = 1;
    else if ((g > 130 || (g > 95 && g - b > 55)) && r - b > 40 && g - b > 35 && Math.abs(r - g) < 45) cls[p] = 2;   // (or a dim olive one in a dark photo: 142,108,47)
    else if (b > r + 12 && b > g && r < 175 && b - r < 105) cls[p] = 3;   // a clean screenshot's label is (90,136,182): b - r = 92
    // (a phone camera that makes colours vivid turns it into (64,136,229): b - r = 165, still a mid blue with green between red and blue)
    else if (b > 200 && r < 110 && g > r + 40 && b - g > 60 && b - g < 130) cls[p] = 3;
  }
  const minW = Math.max(16, W * 0.025), out = [];
  for (const k of [1, 2, 3]){
    const runs = [];
    for (let y = 0; y < H; y++){
      let best = null, st = -1, gap = 0;
      for (let x = 0; x <= W; x++){
        const on = x < W && cls[y * W + x] === k;
        if (on){ if (st < 0) st = x; gap = 0; }
        else if (st >= 0 && ++gap > Math.max(7, W * 0.01)){ const len = x - gap - st; if (len >= minW && (!best || len > best[1] - best[0])) best = [st, x - gap]; st = -1; gap = 0; }
      }
      runs.push(best);
    }
    let y0 = -1;
    for (let y = 0; y <= H; y++){
      const on = y < H && runs[y];
      if (on && y0 < 0) y0 = y;
      if (!on && y0 >= 0){
        const h = y - y0;
        if (h >= Math.max(8, H * 0.01)){
          const xs0 = [], xs1 = []; for (let q = y0; q < y; q++){ xs0.push(runs[q][0]); xs1.push(runs[q][1]); }
          xs0.sort((a, b) => a - b); xs1.sort((a, b) => a - b);
          out.push({k, x0:xs0[xs0.length >> 1], x1:xs1[xs1.length >> 1], y0, y1:y - 1});
        }
        y0 = -1;
      }
    }
  }
  // labels of one kind line up in a column: keep the biggest group with the same left edge
  if (window.__cellsDbg){ window.__cellsDbg.out = out.map(b => [b.k, b.x0, b.x1, b.y0, b.y1]); const n = [0,0,0,0]; cls.forEach(v => n[v]++); window.__cellsDbg.n = n; window.__cellsDbg.WH = [W, H, dk.ang]; const mc = document.createElement('canvas'); mc.width = W; mc.height = H; const mx = mc.getContext('2d'), id = mx.createImageData(W, H); const col4 = [[255,255,255],[255,0,150],[200,200,0],[0,90,255]]; cls.forEach((v, i) => { const cc = col4[v]; id.data[i*4] = cc[0]; id.data[i*4+1] = cc[1]; id.data[i*4+2] = cc[2]; id.data[i*4+3] = 255; }); mx.putImageData(id, 0, 0); window.__cellsDbg.mask = mc.toDataURL(); }
  const col = k => { const L = out.filter(b => b.k === k); if (!L.length) return [];
    const ref = L.map(b => b.x0).sort((a, b) => a - b)[L.length >> 1], w = L.map(b => b.x1 - b.x0).sort((a, b) => a - b)[L.length >> 1];
    return L.filter(b => Math.abs(b.x0 - ref) < w * 0.25).sort((a, b) => a.y0 - b.y0); };
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const colX = L => L.length ? {x0:med(L.map(b => b.x0)), x1:med(L.map(b => b.x1))} : null;
  // the columns by how they sit together: the pink NAME…FAME column straight above the khaki STR…LUK one (same left edge),
  // the blue column to the right at the same height. Pink-looking specks elsewhere (a photo tints things) can't win that way.
  const clusters = (k, byRight) => { const L = out.filter(b => b.k === k).sort((a, b) => a.x0 - b.x0), C = [];
    for (const b of L){ const w = b.x1 - b.x0, c = C.find(c => Math.abs(c.ref - b.x0) < Math.max(6, w * 0.25) && Math.abs(c.w - w) < Math.max(8, w * 0.35)); if (c){ c.b.push(b); } else C.push({ref:b.x0, w, b:[b]}); }
    // labels that run together (thin, tinted gaps between them) make one tall box: it counts for as many labels as fit in it
    const nIn = b => k === 3 ? 1 : Math.min(7, Math.max(1, Math.round((b.y1 - b.y0 + (b.x1 - b.x0) * 0.06) / ((b.x1 - b.x0) * 0.38))));
    const R = C.map(c => ({x0:med(c.b.map(b => b.x0)), x1:med(c.b.map(b => b.x1)), y0:Math.min(...c.b.map(b => b.y0)), y1:Math.max(...c.b.map(b => b.y1)), n:c.b.reduce((a, b) => a + nIn(b), 0)}));
    // big labels close to the camera: the white label text splits a row's colour run wider than the gap allowed, so the
    // run found starts after the text and the left ends scatter. The right ends still line up: when nothing fits the
    // usual way, group by those too; the left end is then the furthest left but one (one stray run can't stretch it)
    if (!byRight) return R;
    const Q = []; for (const b of L.slice().sort((a, b) => a.x1 - b.x1)){ const w = b.x1 - b.x0, q = Q.find(q => Math.abs(q.ref - b.x1) < Math.max(8, q.w * 0.2)); if (q){ q.b.push(b); q.w = Math.max(q.w, w); } else Q.push({ref:b.x1, w, b:[b]}); }
    for (const q of Q){ if (q.b.length < 3) continue; const xs = q.b.map(b => b.x0).sort((a, b) => a - b), x0 = xs[q.b.length >= 5 ? 1 : 0], x1 = med(q.b.map(b => b.x1));
      const c = {x0, x1, y0:Math.min(...q.b.map(b => b.y0)), y1:Math.max(...q.b.map(b => b.y1)), n:q.b.reduce((a, b) => a + nIn({x0, x1, y0:b.y0, y1:b.y1}), 0)};
      const i = R.findIndex(r => Math.abs(r.x0 - x0) < 6 && Math.abs(r.x1 - x1) < 6); if (i < 0) R.push(c); else if (R[i].n < c.n) R[i] = c; }
    return R; };
  let pick = null;
  for (const byRight of [false, true]){ if (pick) break; const P = clusters(1, byRight).filter(c => c.n >= 2), K = clusters(2, byRight).filter(c => c.n >= 2), Bc = clusters(3, byRight).filter(c => c.n >= 3);
    for (const p of P) for (const k of K){ const pw = p.x1 - p.x0; if (Math.abs(p.x0 - k.x0) > pw * 0.4 || k.y0 < p.y1 - pw * 0.1 || k.y0 - p.y1 > pw * 0.6) continue;
      const bl = Bc.filter(b => b.x0 > p.x0 + pw * 0.8 && b.y1 > p.y0 && b.y0 < k.y1).sort((a, b) => b.n - a.n)[0];
      const sc2 = p.n + k.n + (bl ? bl.n : 0) - Math.abs(p.x0 - k.x0) / pw * 3;
      if (!pick || sc2 > pick.sc) pick = {sc:sc2, p, k, bl}; } }
  if (window.__cellsDbg) window.__cellsDbg.pick = pick;
  const xP = pick ? {x0:pick.p.x0, x1:pick.p.x1} : colX(col(1));
  let xB = pick && pick.bl ? {x0:pick.bl.x0, x1:pick.bl.x1} : colX(col(3));
  // a blue label is about 1.36× as wide as a pink one: a bluish screen pattern next to it mustn't stretch the column
  if (xB && xP){ const pw = xP.x1 - xP.x0; if (xB.x1 - xB.x0 > pw * 1.6) xB = {x0:xB.x0, x1:xB.x0 + Math.round(pw * 1.38)}; }
  // the STR…LUK labels sit straight under NAME…FAME, same left edge: with a warm-tinted screen the light background can look
  // "khaki" too, so take the khaki boxes that line up with the pink column (and are narrow like a label)
  let xK = pick ? {x0:pick.k.x0, x1:Math.min(pick.k.x1, pick.p.x0 + (pick.p.x1 - pick.p.x0) * 1.15)} : null;
  if (!xK && xP){ const pw = xP.x1 - xP.x0, Kb = out.filter(b => b.k === 2 && Math.abs(b.x0 - xP.x0) < pw * 0.35);
    if (Kb.length >= 2) xK = {x0:med(Kb.map(b => b.x0)), x1:Math.min(med(Kb.map(b => b.x1)), xP.x0 + pw * 1.15)}; }
  if (!xK) xK = colX(col(2));
  // how much of each row is this colour (inside the column) → prefix sums
  const prof = (k, X) => { if (!X) return null; const a = Math.round(X.x0 + (X.x1 - X.x0) * 0.08), z = Math.round(X.x1 - (X.x1 - X.x0) * 0.08), n = Math.max(1, z - a), f = new Float64Array(H + 1);
    for (let y = 0; y < H; y++){ let s = 0; for (let x = a; x < z; x++) if (cls[y * W + x] === k) s++; f[y + 1] = f[y] + s / n; } return f; };
  const fP = prof(1, xP), fK = prof(2, xK), fB = prof(3, xB);
  // fit a comb of label boxes onto the profile: inside the boxes much colour, in the thin gaps between them little.
  // the row pitch is whatever comb fits best over all three columns together (a half or double pitch puts gaps inside boxes)
  const mean = (F, a, z) => { a = Math.max(0, Math.min(H, Math.round(a))); z = Math.max(0, Math.min(H, Math.round(z))); return z > a ? (F[z] - F[a]) / (z - a) : 0; };
  const fitAt = (F, offs, pp) => { let best = null; const g = pp * 0.17, st = Math.max(1, pp / 60);
    for (let s = -pp; s < H; s += st){
      let sc = 0;
      for (const [o, hf] of offs){ const y0 = s + o * pp, y1 = y0 + hf * pp - g; if (y1 > H + 2 || y0 < -2){ sc -= 1; continue; }
        sc += mean(F, y0 + g * 0.3, y1 - g * 0.3) - 0.6 * (mean(F, y0 - g * 0.9, y0 - g * 0.15) + mean(F, y1 + g * 0.15, y1 + g * 0.9)) / 2; }
      if (!best || sc > best.sc) best = {sc, s, pp};
    }
    return best; };
  const fit = (F, offs, p0) => { let best = null; for (let pp = p0 * 0.94; pp <= p0 * 1.06; pp += Math.max(0.25, p0 * 0.004)){ const r = fitAt(F, offs, pp); if (!best || r.sc > best.sc) best = r; } return best; };
  const oB = Array.from({length:10}, (_, i) => [i, 1]), oK = Array.from({length:4}, (_, i) => [i, 1]);
  const oP = [[0, 1], [1, 1.6], [2.6, 1], [3.6, 1], [4.6, 1], [5.6, 1], [6.6, 1]];
  let pitch = 0, bestT = -1e9;
  for (let pp = Math.max(8, H * 0.02); pp <= H * 0.12; pp *= 1.015){
    let t = 0; if (fB) t += fitAt(fB, oB, pp).sc; if (fK) t += fitAt(fK, oK, pp).sc; if (fP) t += fitAt(fP, oP, pp).sc;
    if (t > bestT){ bestT = t; pitch = pp; } }
  if (!pitch) return {pink:[], kh:[], blue:[], canvas:c, ang:dk.ang};
  const lab = (X, k, list) => list.map(([y0, y1]) => ({k, x0:X.x0, x1:X.x1, y0:Math.round(y0), y1:Math.round(y1)}));
  let B = [], K = [], P = [];
  const mk = (r, offs) => offs.map(([o, hf]) => [r.s + o * r.pp, r.s + o * r.pp + hf * r.pp - r.pp * 0.17]);
  let rB = fB && fit(fB, oB, pitch), rK = fK && fit(fK, oK, pitch), rP = fP && fit(fP, oP, pitch);
  // the DETAIL panel hangs at a fixed place next to the stat window: ATTACK starts about 1.9 rows under NAME,
  // and JUMP lines up with LUK. A pale blue column can slip a row: put it back where the layout says
  if (rB && rP){ const want = rP.s + 1.9 * rP.pp, off = Math.round((want - rB.s) / rB.pp); if (off && Math.abs(want - (rB.s + off * rB.pp)) < rB.pp * 0.35) rB = Object.assign({}, rB, {s:rB.s + off * rB.pp}); }
  if (rB) B = lab(xB, 3, mk(rB, oB));
  if (rP) P = lab(xP, 1, mk(rP, oP));
  if (rK){
    // a washed-out STR label can make the comb slip one row down: STR sits about 8 rows under NAME
    if (rP){ const want = rP.s + 7.95 * rP.pp; if (Math.abs(rK.s - rK.pp - want) < Math.abs(rK.s - want) * 0.6){ rK = Object.assign({}, rK, {s:rK.s - rK.pp}); } }
    K = lab(xK, 2, mk(rK, oK));
  }
  const res = {pink:P, kh:K, kh2:null, blue:B, pitch:(rB || rK || rP || {pp:pitch}).pp, canvas:c, ang:dk.ang, q:{b:rB ? rB.sc / 10 : 0, k:rK ? rK.sc / 4 : 0, p:rP ? rP.sc / 7 : 0}};
  if (!window.__noTpl) statTemplateFit(res);
  return res;
}
/* the stat window never changes shape, only size (the camera nearer or further): every label box comes from one fixed
   layout, moved and scaled as a whole onto the columns that were found (least squares; a box far off is left out and
   the fit done again). Measured on a clean 736 px wide screenshot */
const STAT_TPL = (() => { const P = [65, 101, 158, 194, 230, 265, 301].map((y, i) => [16, y, 111, i === 1 ? y + 51 : y + 30]);
  const K = [349, 385, 421, 457].map(y => [16, y, 111, y + 30]), B = Array.from({length:10}, (_, i) => [388, 135 + 36 * i, 509, 165 + 36 * i]);
  return {pink:P, kh:K, blue:B}; })();
// the outline of the stat window with its DETAIL panel, in the same units (the camera guide's shape)
const STAT_SHAPE = [[0, 0], [368, 0], [368, 113], [736, 113], [736, 556], [0, 556]];
function statTemplateFit(L){
  // the rows (top and bottom of every label) are found reliably; the labels' left and right ends less so. So: the height
  // scale and place from the rows, a column whose rows don't fit the rest is left out (a slipped or wrong column); the
  // width scale from where the pink and the blue column start (a phone held a little tilted squeezes one way more)
  const cols = [["pink", 7, 1], ["kh", 4, 2], ["blue", 10, 3]].filter(([g, n]) => L[g].length === n);
  if (cols.length < 2) return;   // one column alone doesn't pin the layout down
  const fitY = cs => { const ps = []; for (const [g] of cs) L[g].forEach((b, i) => { const t = STAT_TPL[g][i]; ps.push([t[1], b.y0], [t[3], b.y1]); });
    const n = ps.length, mt = ps.reduce((a, p) => a + p[0], 0) / n, md = ps.reduce((a, p) => a + p[1], 0) / n; let num = 0, den = 0;
    for (const p of ps){ num += (p[0] - mt) * (p[1] - md); den += (p[0] - mt) ** 2; } const k = den ? num / den : 0; return {k, t:md - k * mt}; };
  const colErr = (f, g) => { const e = L[g].map((b, i) => Math.abs(f.k * STAT_TPL[g][i][1] + f.t - b.y0)).sort((a, b) => a - b); return e[e.length >> 1]; };
  let use = cols, fy = fitY(use);
  if (use.length === 3){ const errs = use.map(([g]) => colErr(fy, g)), worst = errs.indexOf(Math.max(...errs));
    if (errs[worst] > 36 * fy.k * 0.3){ use = use.filter((_, i) => i !== worst); fy = fitY(use); } }
  if (!(fy.k > 0) || use.some(([g]) => colErr(fy, g) > 36 * fy.k * 0.3)) return;   // nothing fits well: keep what was found
  const good = new Set(use.map(c => c[0]));
  const med = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
  // (the labels' right ends, where the colour meets the value field, are sharper than their left ends)
  const left = good.has("pink") ? med(L.pink.map(b => b.x1)) : good.has("kh") ? med(L.kh.map(b => b.x1)) : null, right = good.has("blue") ? med(L.blue.map(b => b.x1)) : null;
  let kx = fy.k, tx;
  if (left !== null && right !== null){ kx = (right - left) / (509 - 111); if (!(kx > fy.k * 0.8 && kx < fy.k * 1.2)) kx = fy.k; tx = left - kx * 111; }
  else tx = left !== null ? left - kx * 111 : right - kx * 509;
  // the layout's boxes: what the camera's debug view draws. For reading, a column that was found well keeps its own boxes
  // (a photo at a slight angle isn't perfectly even, and the reader is tuned on those); a column that was off or missing
  // takes the layout's boxes
  const box = (t, kk, sx, ox) => ({k:kk, x0:Math.round(sx * t[0] + ox), y0:Math.round(fy.k * t[1] + fy.t), x1:Math.round(sx * t[2] + ox), y1:Math.round(fy.k * t[3] + fy.t)});
  const groups = [["pink", 1], ["kh", 2], ["blue", 3]];
  for (const [g, kk] of groups) if (!good.has(g)) L[g] = STAT_TPL[g].map(t => box(t, kk, kx, tx));
  // what's drawn: the window's exact proportions, one scale for width and height, placed on the labels' right ends
  const ex = []; if (left !== null) ex.push(left - fy.k * 111); if (right !== null) ex.push(right - fy.k * 509);
  const ux = ex.reduce((a, b) => a + b, 0) / ex.length, tb = {};
  for (const [g, kk] of groups) tb[g] = STAT_TPL[g].map(t => box(t, kk, fy.k, ux));
  L.tplBoxes = tb; L.tplShape = STAT_SHAPE.map(([x, y]) => [fy.k * x + ux, fy.k * y + fy.t]);
  L.tpl = {kx, ky:fy.k, tx, ty:fy.t}; L.tplGood = [...good];
  try { statAnchors(L); } catch(e){}
}
/* three fixed marks of the window (Niels): the ✕ at the right of the CHARACTER STAT title, the yellow-green DETAIL button
   next to ABILITY POINT, and the small yellow-green ◂ button bottom right of the DETAIL panel. Each is looked for near where
   the layout says it is; found marks confirm it's really the window, and three of them give the window's tilt and
   perspective (an affine map), so its outline and boxes are drawn on the window even when the phone is at an angle */
const STAT_ANCHORS = [{x:343.5, y:23.5, w:20, h:20, c:"cy"}, {x:290.5, y:529.5, w:86, h:28, c:"yg"}, {x:702.5, y:532.5, w:22, h:18, c:"yg"}];
function statAnchors(L){
  const c = L.canvas, T = L.tpl; if (!c || !T) return;
  const W = c.width, H = c.height, x = c.getContext("2d", {willReadFrequently:true}), R = 36 * T.ky * 1.1, found = [];
  for (const a of STAT_ANCHORS){
    const px = T.kx * a.x + T.tx, py = T.ky * a.y + T.ty, x0 = Math.max(0, Math.round(px - R - a.w * T.kx / 2)), y0 = Math.max(0, Math.round(py - R - a.h * T.ky / 2));
    const x1 = Math.min(W, Math.round(px + R + a.w * T.kx / 2)), y1 = Math.min(H, Math.round(py + R + a.h * T.ky / 2)), w = x1 - x0, h = y1 - y0;
    if (w < 4 || h < 4){ found.push(null); continue; }
    const d = x.getImageData(x0, y0, w, h).data, m = new Uint8Array(w * h);
    for (let i = 0, q = 0; q < w * h; q++, i += 4){ const r = d[i], g = d[i + 1], b = d[i + 2];
      m[q] = a.c === "yg" ? (g > 100 && g - b > 55 && r > g * 0.55 && r < g * 1.25) : (b > 110 && b - r > 45 && b >= g - 10); }
    // the blob of that colour closest to where it should be, of about the right size
    const want = a.w * a.h * T.kx * T.ky, seen = new Uint8Array(w * h); let best = null;
    for (let i = 0; i < w * h; i++){ if (!m[i] || seen[i]) continue;
      const st = [i]; seen[i] = 1; let n = 0, sx = 0, sy = 0, ax = w, ay = h, bx = 0, by = 0;
      while (st.length){ const p = st.pop(), X = p % w, Y = (p / w) | 0; n++; sx += X; sy += Y; if (X < ax) ax = X; if (X > bx) bx = X; if (Y < ay) ay = Y; if (Y > by) by = Y;
        if (X > 0 && m[p - 1] && !seen[p - 1]){ seen[p - 1] = 1; st.push(p - 1); } if (X < w - 1 && m[p + 1] && !seen[p + 1]){ seen[p + 1] = 1; st.push(p + 1); }
        if (Y > 0 && m[p - w] && !seen[p - w]){ seen[p - w] = 1; st.push(p - w); } if (Y < h - 1 && m[p + w] && !seen[p + w]){ seen[p + w] = 1; st.push(p + w); } }
      const bw = bx - ax + 1, bh = by - ay + 1, area = bw * bh;
      if (area < want * 0.3 || area > want * 2.6 || n < area * 0.3) continue;
      const ar = (bw / bh) / (a.w / a.h); if (ar < 0.55 || ar > 1.8) continue;
      const cx = x0 + (ax + bx) / 2, cy = y0 + (ay + by) / 2, dist = Math.hypot(cx - px, cy - py);
      if (!best || dist < best.dist) best = {x:cx, y:cy, dist}; }
    found.push(best);
  }
  L.anchors = found; L.anchorN = found.filter(Boolean).length;
  if (L.anchorN === 3){
    // the affine map from the layout to the photo through the three marks (solved exactly: 3 points, 6 unknowns)
    const [p, q, r] = STAT_ANCHORS, [P, Q, Rr] = found;
    const det = (q.x - p.x) * (r.y - p.y) - (r.x - p.x) * (q.y - p.y); if (Math.abs(det) < 1e-6) return;
    const sol = (u0, u1, u2) => { const a = ((u1 - u0) * (r.y - p.y) - (u2 - u0) * (q.y - p.y)) / det, b = ((u2 - u0) * (q.x - p.x) - (u1 - u0) * (r.x - p.x)) / det; return [a, b, u0 - a * p.x - b * p.y]; };
    const AX = sol(P.x, Q.x, Rr.x), AY = sol(P.y, Q.y, Rr.y), map = (X, Y) => [AX[0] * X + AX[1] * Y + AX[2], AY[0] * X + AY[1] * Y + AY[2]];
    // only when it's a sensible map (no mirror, no wild squeeze) and agrees with the rows the labels gave
    const sx = Math.hypot(AX[0], AY[0]), sy = Math.hypot(AX[1], AY[1]);
    if (AX[0] * AY[1] - AX[1] * AY[0] <= 0 || sx / sy < 0.7 || sx / sy > 1.4 || Math.abs(sy / T.ky - 1) > 0.25) return;
    // and it has to land on the labels that were found well (a mark found a little off tilts everything)
    let err = 0, n = 0;
    for (const g of L.tplGood || []) L[g].forEach((b, i) => { const t = STAT_TPL[g][i], [ex, ey] = map((t[0] + t[2]) / 2, (t[1] + t[3]) / 2); err += Math.hypot(ex - (b.x0 + b.x1) / 2, ey - (b.y0 + b.y1) / 2); n++; });
    if (!n || err / n > 36 * T.ky * 0.3) return;
    L.affine = {AX, AY};
    L.tplShape = STAT_SHAPE.map(([X, Y]) => map(X, Y));
    const tb = {}; for (const [g, kk] of [["pink", 1], ["kh", 2], ["blue", 3]]) tb[g] = STAT_TPL[g].map(t => { const [a0, b0] = map(t[0], t[1]), [a1, b1] = map(t[2], t[3]); return {k:kk, x0:Math.round(Math.min(a0, a1)), y0:Math.round(Math.min(b0, b1)), x1:Math.round(Math.max(a0, a1)), y1:Math.round(Math.max(b0, b1))}; });
    L.tplBoxes = tb;
  }
}
/* the stat window's outline on the (straightened) photo, from the label columns: a little margin around the labels,
   the values right of the blue column included */
function photoBox(L){
  const c = L.canvas, all = [...L.pink, ...L.kh, ...L.blue]; if (!all.length) return {x:0, y:0, w:c.width, h:c.height};
  const bl = L.blue.length ? L.blue[0] : null, x0 = Math.max(0, Math.min(...all.map(b => b.x0)) - L.pitch * 0.4), y0 = Math.max(0, Math.min(...all.map(b => b.y0)) - L.pitch * 1.3);
  const x1 = Math.min(c.width, (bl ? bl.x1 + (bl.x1 - bl.x0) * 1.5 : Math.max(...all.map(b => b.x1)) + L.pitch * 4)), y1 = Math.min(c.height, Math.max(...all.map(b => b.y1)) + L.pitch * 1.2);
  return {x:x0, y:y0, w:x1 - x0, h:y1 - y0};
}
// the stat window alone, to show back after reading: the straightened photo cut on the window's corners, else the box around
// the labels (turned upright when the photo was tilted)
function statWinCut(L, c){
  const w = L.canvas; if (L.warped && w && w.__S){ const S = w.__S, m = (w.__M - 4) * S; return photoBoxCut(w, {x:m, y:m, w:(736 + 8) * S, h:(556 + 8) * S}); }
  return photoBoxCut(L.ang ? L.canvas || c : c, photoBox(L));
}
function photoBoxCut(c, r){ const o = document.createElement("canvas"); o.width = Math.max(1, Math.round(r.w)); o.height = Math.max(1, Math.round(r.h)); o.getContext("2d").drawImage(c, r.x, r.y, r.w, r.h, 0, 0, o.width, o.height); return o; }
/* is a whole stat window in this camera frame? all three label columns found clearly (pink, khaki, blue) and not cut off at an edge */
// a phone that doesn't correct its colours (dark room, warm game map) tints the light window orange, and then nothing has its
// own label colour any more: make the lightest tenth of red, green and blue equally light, so the window is white again
function evenWhite(c){
  const o = photoBoxCut(c, {x:0, y:0, w:c.width, h:c.height}), x = o.getContext("2d"), id = x.getImageData(0, 0, o.width, o.height), d = id.data;
  const top = [0, 1, 2].map(k => { const h = new Uint32Array(256); for (let i = k; i < d.length; i += 4) h[d[i]]++; let s = 0, v = 255; while (v > 1 && (s += h[v]) < d.length / 40) v--; return v; }), m = Math.max(...top);
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * m / top[k];
  x.putImageData(id, 0, 0); return o;
}
/* the window as the trained model sees it (statLoc, statrec.js): turned, from the side, tinted or partly out of focus. straight(): cut out head-on.
   Without the model (not loaded): photoWindow, by the colours of the labels */
async function statWindow(c){
  const at = await statLoc(c); if (!at || at.ok < 0.5) return photoWindow(c);
  const xs = at.corners.map(p => p[0]), ys = at.corners.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  const why = statWhy(at, c.width, c.height), box = {x:Math.max(0, x0), y:Math.max(0, y0)}; box.w = Math.min(c.width, x1) - box.x; box.h = Math.min(c.height, y1) - box.y;
  const cell = (k, r) => { const a = srMap(at.H, r[0], r[1]), b = srMap(at.H, r[2], r[3]); return [k, ...a, ...b].map(Math.round); };
  const lab = [["pink", 1], ["kh", 2], ["blue", 3]].flatMap(([g, k]) => STAT_TPL[g].map(t => [k, t]));
  return {at, why, good:!why, near:true, canvas:c, box, ol:box, shape:STAT_SHAPE.map(([x, y]) => srMap(at.H, x, y)), ang:0,
    straight:() => { const o = straightOn(evenWhite(c), (x, y) => srMap(at.H, x, y), Math.hypot(at.corners[1][0] - at.corners[0][0], at.corners[1][1] - at.corners[0][1]) / 736 * 1.5); o.__fit = true; return o; },
    cells:[...lab.map(([k, t]) => cell(k, t)), ...lab.map(([k, t]) => cell(4, [t[2] + 2, t[1], t[2] + 2 + (t[2] - t[0]) * (k === 3 ? 1.65 : 2.5), t[3]]))]};
}
// the label colours all clear, or the layout fits and at least two of the window's fixed marks are where it says (a
// camera at an angle or a washed-out screen pales the labels, the marks are still there)
function cellsGood(L){
  const q = L.q || {}, full = L.pink.length === 7 && L.kh.length === 4 && L.blue.length === 10;
  return full && ((q.b > 0.3 && q.k > 0.2 && q.p > 0.45 && q.b + q.k + q.p > 1.55) || (L.tplShape && L.anchorN >= 2 && q.b + q.k + q.p > 0.9 && Math.max(q.b, q.k, q.p) > 0.4));
}
// a picture statWindow cut out straight, where the labels' colours stay unclear: every label is where the layout says
function layoutCells(c){
  const S = c.__S, at = (g, k) => STAT_TPL[g].map(t => { const [x0, y0, x1, y1] = t.map(v => Math.round((v + c.__M) * S)); return {k, x0, y0, x1, y1}; });
  return {pink:at("pink", 1), kh:at("kh", 2), blue:at("blue", 3), pitch:36 * S, canvas:c, ang:0, q:{b:1, k:1, p:1}};
}
function photoWindow(c){
  const L = photoCells(c);
  const good = cellsGood(L);
  const box = good ? photoBox(L) : null, cv = L.canvas || c;
  const edge = good && (Math.min(...L.blue.map(b => b.y0)) < 2 || Math.max(...L.kh.map(b => b.y1), ...L.blue.map(b => b.y1)) > cv.height - 3 || Math.min(...L.pink.map(b => b.x0)) < 2);
  // for the camera's debug view: the value field right of every label (kind 4) and the window's outline, also while
  // only part of the window is found
  // (drawn from the fixed layout when it could be fitted: the window's real shape, only bigger or smaller)
  // nothing is drawn until the layout fits: loose boxes from half a window only confuse
  const T = L.tplBoxes ? Object.assign({}, L, L.tplBoxes) : {pink:[], kh:[], blue:[]};
  const lab = [...T.pink, ...T.kh, ...T.blue], vals = lab.map(b => { const w = b.x1 - b.x0; return [4, b.x1 + 2, b.y0, b.x1 + 2 + w * (b.k === 3 ? 1.65 : 2.5), b.y1]; });
  const ol = L.tplBoxes ? photoBox(T) : box;
  return {good:good && !edge, near:good, edge, canvas:cv, box, ol, shape:L.tplShape || null, ang:L.ang, cells:[...lab.map(b => [b.k, b.x0, b.y0, b.x1, b.y1]), ...vals]};
}
/* the NAME value strip as a plain grey picture (no black/white step), contrast stretched: dark text on white */
function nameGray(c, b, pitch, right, pad){
  const lw = Math.max(b.x1 - b.x0, Math.round(pitch * 2.45)), x0 = b.x1 + Math.round(lw * 0.06), x1 = Math.min(right - 4, c.width - 2, b.x1 + Math.round(lw * 1.9));
  const y0 = b.y0 + 2, w = Math.max(8, x1 - x0), h = Math.max(4, b.y1 - b.y0 - 3);
  const o = document.createElement("canvas"); o.width = w + 2 * pad; o.height = h + 2 * pad; const g = o.getContext("2d", {willReadFrequently:true});
  g.fillStyle = "#fff"; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, x0, y0, w, h, pad, pad, w, h);
  const id = g.getImageData(0, 0, o.width, o.height), d = id.data, n = d.length >> 2, l = new Float32Array(n);
  for (let q = 0, i = 0; q < n; q++, i += 4) l[q] = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
  const st = Array.from(l).sort((a, z) => a - z), lo = st[Math.floor(n * 0.02)], hi = st[Math.floor(n * 0.7)];   // the text is the darkest few %, the field most of it
  for (let q = 0, i = 0; q < n; q++, i += 4) d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, (l[q] - lo) / (hi - lo + 1) * 255));
  g.putImageData(id, 0, 0); return o;
}
/* several reads of one name → one answer: the most common length, then per position the most common letter */
function voteName(reads){
  if (!reads.length) return "";
  const lc = {}; reads.forEach(r => lc[r.length] = (lc[r.length] || 0) + 1);
  const len = +Object.entries(lc).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0], same = reads.filter(r => r.length === len);
  let out = "";
  for (let i = 0; i < len; i++){ const c = {}; same.forEach(r => c[r[i]] = (c[r[i]] || 0) + 1); out += Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; }
  return out;
}
/* Gaussian blur of a brightness array in place (rows, then columns; the edges repeat) */
function gaussLum(g, w, h, sig){
  const r = Math.max(1, Math.ceil(sig * 2.5)), k = new Float32Array(2 * r + 1); let ks = 0;
  for (let i = -r; i <= r; i++){ k[i + r] = Math.exp(-(i * i) / (2 * sig * sig)); ks += k[i + r]; } for (let i = 0; i < k.length; i++) k[i] /= ks;
  const t = new Float32Array(Math.max(w, h));
  for (let y = 0; y < h; y++){ const o = y * w; for (let x = 0; x < w; x++){ let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * g[o + Math.min(w - 1, Math.max(0, x + i))]; t[x] = v; } for (let x = 0; x < w; x++) g[o + x] = t[x]; }
  for (let x = 0; x < w; x++){ for (let y = 0; y < h; y++){ let v = 0; for (let i = -r; i <= r; i++) v += k[i + r] * g[Math.min(h - 1, Math.max(0, y + i)) * w + x]; t[y] = v; } for (let y = 0; y < h; y++) g[y * w + x] = t[y]; }
}
/* perspective: a phone at an angle makes the window a trapezoid. Every line in the stat window is straight and its layout
   never changes, so the label boxes that were found (and the window's fixed marks) tell where the layout landed: a
   homography (8 numbers) from the layout to the photo, least squares over all those points. The photo is then warped back
   to the layout's own straight, square shape and read again, as if taken head-on (Niels) */
function statHomography(L){
  const T = L.tpl; if (!T) return null;
  const P = [];   // [X, Y (layout), x, y (photo), weight]
  for (const [g, n] of [["pink", 7], ["kh", 4], ["blue", 10]]){ if (L[g].length !== n) continue;
    // the label's middle and the middles of its top and bottom edge: the rows are found well, the label's left and right
    // ends less so (an end cut short or run long moves the middle only half as much)
    L[g].forEach((b, i) => { const t = STAT_TPL[g][i], X = (t[0] + t[2]) / 2, x = (b.x0 + b.x1) / 2; P.push([X, (t[1] + t[3]) / 2, x, (b.y0 + b.y1) / 2, 1], [X, t[1], x, b.y0, 1], [X, t[3], x, b.y1, 1]); }); }
  (L.anchors || []).forEach((a, i) => { if (a) P.push([STAT_ANCHORS[i].x, STAT_ANCHORS[i].y, a.x, a.y, 3]); });
  const cols = ["pink", "kh", "blue"].filter((g, i) => L[g].length === [7, 4, 10][i]).length;
  if (cols < 2 || !L.blue.length || L.blue.length !== 10 || P.length < 9){ L.hWhy = "few"; return null; }   // the detail panel's column is needed to see the slant across
  // normalised: layout /736, photo /its size, so the sums stay well conditioned
  const sx = 1 / 736, sp = 1 / Math.max(L.canvas.width, L.canvas.height);
  const fit = pts => { const A = Array.from({length:8}, () => new Float64Array(9));
    for (const [X0, Y0, x0, y0, w] of pts){ const X = X0 * sx, Y = Y0 * sx, x = x0 * sp, y = y0 * sp;
      for (const [r, v] of [[[X, Y, 1, 0, 0, 0, -X * x, -Y * x], x], [[0, 0, 0, X, Y, 1, -X * y, -Y * y], y]])
        for (let i = 0; i < 8; i++){ for (let j = 0; j < 8; j++) A[i][j] += w * r[i] * r[j]; A[i][8] += w * r[i] * v; } }
    for (let i = 0; i < 8; i++){ let m = i; for (let k = i + 1; k < 8; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; [A[i], A[m]] = [A[m], A[i]];
      if (Math.abs(A[i][i]) < 1e-12) return null; for (let k = 0; k < 8; k++){ if (k === i) continue; const f = A[k][i] / A[i][i]; for (let j = i; j < 9; j++) A[k][j] -= f * A[i][j]; } }
    const h = Array.from({length:8}, (_, i) => A[i][8] / A[i][i]);
    return (X0, Y0) => { const X = X0 * sx, Y = Y0 * sx, d = h[6] * X + h[7] * Y + 1; return [(h[0] * X + h[1] * Y + h[2]) / d / sp, (h[3] * X + h[4] * Y + h[5]) / d / sp]; }; };
  let pts = P, map = fit(pts); if (!map) return null;
  // once more without the points that land far off (a label box cut a bit short)
  const res = q => { const [x, y] = map(q[0], q[1]); return Math.hypot(x - q[2], y - q[3]); };
  const rs = pts.map(res).sort((a, b) => a - b), med = rs[rs.length >> 1] || 0;
  pts = P.filter(q => res(q) <= Math.max(2, med * 3)); if (pts.length >= 9) map = fit(pts) || map;
  // a sensible picture only: the window's corners in order (no fold), and the size close to what the labels said
  const cn = [[0, 0], [736, 0], [736, 556], [0, 556]].map(([X, Y]) => map(X, Y));
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
  if (![0, 1, 2, 3].every(i => cross(cn[i], cn[(i + 1) % 4], cn[(i + 2) % 4]) > 0)){ L.hWhy = "fold"; return null; }
  const wTop = Math.hypot(cn[1][0] - cn[0][0], cn[1][1] - cn[0][1]), hL = Math.hypot(cn[3][0] - cn[0][0], cn[3][1] - cn[0][1]);
  if (wTop / 736 / T.ky < 0.6 || wTop / 736 / T.ky > 1.7 || hL / 556 / T.ky < 0.6 || hL / 556 / T.ky > 1.7){ L.hWhy = "size " + (wTop / 736 / T.ky).toFixed(2) + " " + (hL / 556 / T.ky).toFixed(2); return null; }
  const err = pts.reduce((t, q) => t + res(q), 0) / pts.length; if (err > 36 * T.ky * 0.35){ L.hWhy = "err " + err.toFixed(1); return null; }
  // how far from a plain rectangle it is (top vs bottom width, left vs right height)
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), key = Math.max(Math.abs(d(cn[0], cn[1]) / d(cn[3], cn[2]) - 1), Math.abs(d(cn[0], cn[3]) / d(cn[1], cn[2]) - 1));
  return {map, err, key};
}
// Niels's corner points (12 Dec): the inner side of the blue border lines. Top-left and bottom-left of the stat window,
// bottom-right of the DETAIL panel (below the arrow) and the panel's top-right; the layout box 736x556 runs corner to corner.
// Each border edge is found again in the photo: across the edge the brightness must follow the game's frame (white line,
// blue line, then the light inside), slid along the edge's normal until it fits best. Lines through those points meet
// in the corners; the corners give the perspective exactly (4 points), or with 3 points the 4th as a parallelogram
// (no perspective). Profiles: clean screenshot, game pixels -2..3 across the edge (inside positive), step 1/4.
const STAT_EDGES = [
  {n:"left", ax:"x", e:20, d:1, a:[30, 280], p:[132,194,255,221,186,152,117,148,178,208,239,239,239,239,239,239,239,239,239,239,239]},
  {n:"top", ax:"y", e:16, d:1, a:[30, 160], p:[132,194,255,221,186,152,117,131,145,159,173,169,164,159,154,180,205,230,255,255,255]},
  {n:"bottom", ax:"y", e:290, d:-1, a:[30, 370], skip:[190, 212], p:[230,217,204,182,160,138,116,130,143,157,170,170,170,170,170,172,173,175,177,173,169]},
  {n:"right", ax:"x", e:382, d:-1, a:[86, 285], p:[129,192,254,219,185,150,115,145,175,205,235,235,235,235,235,235,235,235,235,235,235]},
  {n:"dtop", ax:"y", e:74, d:1, a:[212, 370], p:[137,196,255,220,185,150,115,147,179,211,243,243,243,243,243,243,243,243,243,243,243]}];
const CLK = [736 / 362, 556 / 274];   // layout units per game pixel
function statCorners(L, H, R){
  const c = L.canvas, W = c.width, Hh = c.height, d = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, Hh).data;
  const lum = (x, y) => { if (x < 0 || y < 0 || x >= W - 1 || y >= Hh - 1) return NaN; const ix = x | 0, iy = y | 0, ax = x - ix, ay = y - iy, i = (iy * W + ix) * 4;
    const v = j => d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114; return (v(i) * (1 - ax) + v(i + 4) * ax) * (1 - ay) + (v(i + W * 4) * (1 - ax) + v(i + W * 4 + 4) * ax) * ay; };
  const toPh = (gx, gy) => H.map((gx - 20) * CLK[0], (gy - 16) * CLK[1]);
  const lines = {}; R = R || window.__cornR || 50; L.__allPts = {};
  for (const E of STAT_EDGES){
    const tp = E.p, tm = tp.reduce((a, b) => a + b) / tp.length, tv = tp.map(v => v - tm), tn = Math.sqrt(tv.reduce((a, b) => a + b * b, 0));
    const step = Math.max(2, Math.round((E.a[1] - E.a[0]) / 40)), as = [];
    for (let a = E.a[0]; a <= E.a[1]; a += step) if (!(E.skip && a >= E.skip[0] && a <= E.skip[1])) as.push(a);
    // per sample: how well the frame's profile fits at each shift along the normal (-R..R game pixels, step 1/4)
    const K = Math.round(2 * R / 0.25) + 1, nc = as.map(a => { const prof = [];
      for (let u = -R - 2; u <= R + 3 + 1e-6; u += 0.25){ const g = E.e + E.d * u, [x, y] = E.ax === "x" ? toPh(g, a) : toPh(a, g); prof.push(lum(x, y)); }
      const r = new Float32Array(K).fill(-1);
      for (let k = 0; k < K && k + tp.length <= prof.length; k++){ let m = 0, ok = true; for (let j = 0; j < tp.length; j++){ const v = prof[k + j]; if (v !== v){ ok = false; break; } m += v; } if (!ok) continue;
        m /= tp.length; let num = 0, den = 0; for (let j = 0; j < tp.length; j++){ const v = prof[k + j] - m; num += v * tv[j]; den += v * v; }
        r[k] = den > 0 ? num / Math.sqrt(den) / tn : -1; }
      return r; });
    // the edge is a straight line: the best pair of shifts at its two ends, summed over all samples (one noisy sample
    // cannot pull it; moire and blur only lower the score evenly)
    const n = as.length, f = as.map(a => (a - as[0]) / Math.max(1, as[n - 1] - as[0])); let best = -1e9, b0 = 0, b1 = 0;
    for (let k0 = 0; k0 < K; k0 += 2) for (let k1 = 0; k1 < K; k1 += 2){ let t = 0; for (let i = 0; i < n; i++) t += nc[i][Math.round(k0 + (k1 - k0) * f[i])]; if (t > best){ best = t; b0 = k0; b1 = k1; } }
    for (let k0 = Math.max(0, b0 - 2); k0 <= Math.min(K - 1, b0 + 2); k0++) for (let k1 = Math.max(0, b1 - 2); k1 <= Math.min(K - 1, b1 + 2); k1++){ let t = 0; for (let i = 0; i < n; i++) t += nc[i][Math.round(k0 + (k1 - k0) * f[i])]; if (t > best){ best = t; b0 = k0; b1 = k1; } }
    const sh = i => (b0 + (b1 - b0) * f[i]) * 0.25 - R, pts = as.map((a, i) => { const g = E.e + E.d * sh(i); return E.ax === "x" ? toPh(g, a) : toPh(a, g); });
    L.__allPts[E.n] = pts; const score = best / n;
    const [p0, p1] = [pts[0], pts[n - 1]], nx = -(p1[1] - p0[1]), ny = p1[0] - p0[0], ln = Math.hypot(nx, ny) || 1;
    const l = {nx:nx / ln, ny:ny / ln, c:(nx * p0[0] + ny * p0[1]) / ln, n, res:+score.toFixed(3), found:n};
    if (score >= (window.__cornMin || 0.35)) lines[E.n] = l; else (L.badLines = L.badLines || []).push(E.n); }
  const meet = (a, b) => { if (!a || !b) return null; const det = a.nx * b.ny - a.ny * b.nx; if (Math.abs(det) < 1e-6) return null; return [(a.c * b.ny - a.ny * b.c) / det, (a.nx * b.c - a.c * b.nx) / det]; };
  const C = {tl:meet(lines.left, lines.top), tr:meet(lines.top, lines.right), bl:meet(lines.left, lines.bottom), br:meet(lines.right, lines.bottom), dtr:meet(lines.right, lines.dtop)};
  return {lines, C};
}
// a map from 4 (or 3, then affine) layout points onto photo points, solved exactly
function mapFromPts(src, dst){
  if (src.length === 3){ const [p, q, r] = src, det = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]); if (Math.abs(det) < 1e-9) return null;
    const sol = k => { const u0 = dst[0][k], u1 = dst[1][k], u2 = dst[2][k], a = ((u1 - u0) * (r[1] - p[1]) - (u2 - u0) * (q[1] - p[1])) / det, b = ((u2 - u0) * (q[0] - p[0]) - (u1 - u0) * (r[0] - p[0])) / det; return [a, b, u0 - a * p[0] - b * p[1]]; };
    const X = sol(0), Y = sol(1); return (x, y) => [X[0] * x + X[1] * y + X[2], Y[0] * x + Y[1] * y + Y[2]]; }
  const A = []; src.forEach(([X, Y], i) => { const [x, y] = dst[i]; A.push([X, Y, 1, 0, 0, 0, -X * x, -Y * x, x], [0, 0, 0, X, Y, 1, -X * y, -Y * y, y]); });
  for (let i = 0; i < 8; i++){ let m = i; for (let k = i + 1; k < 8; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; [A[i], A[m]] = [A[m], A[i]];
    if (Math.abs(A[i][i]) < 1e-12) return null; for (let k = 0; k < 8; k++){ if (k === i) continue; const f = A[k][i] / A[i][i]; for (let j = i; j < 9; j++) A[k][j] -= f * A[i][j]; } }
  const h = A.map((r, i) => r[8] / r[i]); return (X, Y) => { const w = h[6] * X + h[7] * Y + 1; return [(h[0] * X + h[1] * Y + h[2]) / w, (h[3] * X + h[4] * Y + h[5]) / w]; };
}
// the corner map: "4" = the four corners (perspective), "3" = three corners + the 4th as a parallelogram
function statCornerMap(L, H, mode){
  const DT = (74 - 16) * CLK[1], build = C => {
    if (mode === "3") return C.tl && C.bl && C.br ? mapFromPts([[0, 0], [0, 556], [736, 556]], [C.tl, C.bl, C.br]) : null;
    if (mode === "4") return C.tl && C.bl && C.br && C.tr ? mapFromPts([[0, 0], [0, 556], [736, 556], [736, 0]], [C.tl, C.bl, C.br, C.tr]) : null;
    return C.tl && C.bl && C.br && C.dtr ? mapFromPts([[0, 0], [0, 556], [736, 556], [736, DT]], [C.tl, C.bl, C.br, C.dtr]) : null; };
  // wide search around the label fit first, then once more close around the corners that gave
  let r = statCorners(L, H, window.__cornR || 50), m1 = build(r.C);
  if (m1 && !window.__cornOne){ const r2 = statCorners(L, {map:m1}, 6), m2 = build(r2.C); if (m2) r = r2; }
  const C = r.C; L.corners = r;
  let map = null;
  if (mode === "3"){ if (C.tl && C.bl && C.br) map = mapFromPts([[0, 0], [0, 556], [736, 556]], [C.tl, C.bl, C.br]); }
  // Niels's 4th point: where the stat window's top line and the DETAIL panel's right line meet (in perspective)
  else if (mode === "4" && C.tl && C.bl && C.br && C.tr) map = mapFromPts([[0, 0], [0, 556], [736, 556], [736, 0]], [C.tl, C.bl, C.br, C.tr]);
  else if (C.tl && C.bl && C.br && C.dtr) map = mapFromPts([[0, 0], [0, 556], [736, 556], [736, DT]], [C.tl, C.bl, C.br, C.dtr]);
  if (!map) return null;
  // sane: the corners it gives are near where the label fit put them (a found line on the wrong edge would throw it far off)
  const off = [[0, 0], [0, 556], [736, 556], [736, 0]].map(([X, Y]) => { const a = map(X, Y), b = H.map(X, Y); return Math.hypot(a[0] - b[0], a[1] - b[1]); });
  if (Math.max(...off) > 36 * L.tpl.ky * (window.__cornOff || 2.5)){ L.hWhy = "corners off"; return null; }
  return map;
}
// the photo warped to the layout, head-on: S photo pixels per layout unit, with a margin around the window
function statWarp(L){
  const H = statHomography(L); if (!H) return null;
  // straightened on the window's corners (Niels's 4 points); "lab" = the label fit itself (older try, worse)
  const mode = window.__warpMode || "4", cm = mode === "lab" ? null : statCornerMap(L, H, mode); if (mode !== "lab" && !cm) return null;
  if (cm) H.map = cm;
  const out = straightOn(L.canvas, H.map, L.tpl.ky * (window.__warpK || 1.5));
  out.__quad = [[0,0],[736,0],[736,556],[0,556]].map(q => H.map(q[0], q[1])); out.__corners = L.corners && L.corners.C; out.__warpErr = H.err; out.__key = H.key; return out;
}
// the stat window cut out straight: map takes a place in the layout (736 × 556) to the picture, k = how big
function straightOn(src, map, k){
  const sw = src.width, sh = src.height, S = Math.max(0.8, Math.min(3.6, k)), M = 30;
  const W = Math.round((736 + 2 * M) * S), Ht = Math.round((562 + 2 * M) * S);
  const sd = src.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, sw, sh).data;
  const out = document.createElement("canvas"); out.width = W; out.height = Ht; const ox = out.getContext("2d"), od = ox.createImageData(W, Ht), o = od.data;
  for (let y = 0; y < Ht; y++){ const Y = y / S - M;
    for (let x = 0; x < W; x++){ const [fx, fy] = map(x / S - M, Y), p = (y * W + x) * 4;
      if (fx < 0 || fy < 0 || fx >= sw - 1 || fy >= sh - 1){ o[p] = o[p + 1] = o[p + 2] = 128; o[p + 3] = 255; continue; }
      const ix = fx | 0, iy = fy | 0, ax = fx - ix, ay = fy - iy, i00 = (iy * sw + ix) * 4, i10 = i00 + 4, i01 = i00 + sw * 4, i11 = i01 + 4;
      for (let k = 0; k < 3; k++) o[p + k] = (sd[i00 + k] * (1 - ax) + sd[i10 + k] * ax) * (1 - ay) + (sd[i01 + k] * (1 - ax) + sd[i11 + k] * ax) * ay;
      o[p + 3] = 255; } }
  ox.putImageData(od, 0, 0); out.__S = S; out.__M = M; return out;
}
/* the phone's stat reader: the cell reader below, and next to it the stat model (statrec.js) on the same photo; the model's
   sure reads win (42 debug phone photos: see src/train/statrec/score.py) */
async function photoStat(c, opt){
  opt = opt || {};
  const useRec = !opt.strips && !opt.only && typeof statRecRead === "function" && !window.__statRecOff && (window.__statRecOn || ocrMobile());
  if (!useRec) return photoStatCells(c, opt);
  if (!c.__fit){ const w = await statWindow(c); if (w.straight) c = w.straight(); }   // the photo itself: head-on first
  // the cell reader takes seconds a photo on a phone (Niels, 29 Dec): it only reads what the model leaves open, statRecMerge takes the model's read of the rest anyway
  const rec = await statRecRead(c).catch(() => null);
  return statRecMerge(await photoStatCells(c, Object.assign({skip:statRecSure(rec)}, opt)), rec);
}
async function photoStatCells(c, opt){
  opt = opt || {};
  if (TESS.state !== "ready"){ try { await tessStart(); } catch(e){ return null; } }
  let L = photoCells(c); if (c.__fit && !cellsGood(L)) L = layoutCells(c); if (L.pink.length + L.kh.length + L.blue.length < 6) return null;
  // taken at an angle: straighten the perspective on the window's 4 corners first, then find the labels again on the
  // head-on picture (53 test photos: 1051 values read against 1045 without, 38 perfect against 34). Off: window.__warp = 0
  if (opt.warp !== false && window.__warp !== 0 && L.tpl){ try { const wc = statWarp(L); if (wc){ const L2 = photoCells(wc), n = q => q.pink.length + q.kh.length + q.blue.length;
    if (n(L2) >= n(L) && L2.blue.length === 10){ L = L2; L.warped = true; } } } catch(e){} }
  c = L.canvas || c;   // the straightened photo
  const right = L.blue.length ? Math.min(...L.blue.map(b => b.x0)) : c.width;
  const names = {pink:["name","job","level","hp","mp","exp","fame"], kh:["str","dex","int","luk"], blue:["attack","wdef","magic","mdef","accuracy","evasion","critRate","critDamage","speed","jump"]};
  // the JOB label is two lines high: the tallest pink box after NAME
  const cells = {};
  for (const grp of ["pink", "kh", "blue"]){
    const boxes = L[grp], nm = names[grp].slice(0, boxes.length);
    boxes.forEach((b, i) => { if (nm[i]) cells[nm[i]] = b; });
  }
  const g = c.getContext("2d", {willReadFrequently:true});
  // value strip: right of the label; stop before the other window / the +/- buttons
  // where the value is: the strip right of the label, up to the other window, the window's edge or the +/- buttons
  const stripOf = (b, k) => {
    // label width: at least what the row pitch says (a label cut off by the picture's edge measures too short)
    const lw = Math.max(b.x1 - b.x0, Math.round(L.pitch * (b.k === 3 ? 3.3 : 2.45))), h = b.y1 - b.y0 + 1; let x0 = b.x1 + Math.round(lw * 0.06);
    const lim = b.k === 3 ? c.width : right;
    // the DETAIL panel is empty to the right of its values: a wide strip there (a pale label can look narrower than it is)
    const x1 = Math.min(lim - 4, b.x1 + Math.round(lw * (b.k === 3 ? 1.6 : k === "name" || k === "job" || k === "exp" ? 1.9 : ["str","dex","int","luk"].includes(k) ? 1.72 : 1.55)));
    const yy0 = b.y0 + 2, hh0 = h - 4;
    // a warm-tinted value field (246,180,132) can pass for pink and stretch the pink column into the values: the strip
    // then starts after the first digit ("17" → "7", "7110" → "110"). Start after the last column that is really pink.
    if (b.k === 1){ const a = Math.round(b.x0 + (b.x1 - b.x0) * 0.75), n = b.x1 - a + 1;
      if (n > 3 && hh0 > 4){ const d = g.getImageData(a, yy0, n, hh0).data; let seen = 0, stop = -1;
        for (let x = 0; x < n; x++){ let m = 0; for (let y = 0; y < hh0; y++){ const o = (y * n + x) * 4; if (d[o] - d[o + 1] > 110 && d[o] - d[o + 2] > 60) m++; }
          if (m > hh0 * 0.6) seen++; else if (seen >= 3 && m < hh0 * 0.3){ stop = x; break; } }
        if (stop >= 0 && a + stop < b.x1 - 4) x0 = a + stop + Math.round(lw * 0.06); } }
    // a pale label can reach further than it was measured: start the strip where the label's colour really stops
    let xs = x0;
    if (b.k === 3 || b.k === 2){ const g0 = c.getContext("2d", {willReadFrequently:true}), dd0 = g0.getImageData(x0, yy0, Math.max(1, Math.min(lw, x1 - x0)), Math.max(1, hh0)).data, cw0 = Math.max(1, Math.min(lw, x1 - x0));
      // (blue: a camera that makes the light value field cyan-ish, (231,243,243), mustn't count as label: b − r > 30)
      const lab = (r, g, bb) => b.k === 3 ? bb - r > 30 && bb >= g : b.k === 1 ? r - g > 45 && r - bb > 15 : (g - bb > 25 && r - bb > 25 && g - bb > r - g + 10);   // khaki is more yellow than orange: a warm-tinted value field (252,193,149) isn't label
      for (let x = 0; x < cw0; x++){ let n = 0; for (let y = 0; y < hh0; y++){ const o = (y * cw0 + x) * 4; if (lab(dd0[o], dd0[o + 1], dd0[o + 2])) n++; } if (n < hh0 * 0.45) break; xs = x0 + x + 2; } }
    let w0 = Math.max(10, x1 - xs);
    // stop where the window ends: a run of mostly dark columns (the photo's background past the window's edge)
    { const g1 = c.getContext("2d", {willReadFrequently:true}), dd1 = g1.getImageData(xs, yy0, w0, Math.max(1, hh0)).data; let dark = 0;
      for (let x = 0; x < w0; x++){ let n = 0; for (let y = 0; y < hh0; y++){ const o = (y * w0 + x) * 4; if (dd1[o] + dd1[o + 1] + dd1[o + 2] < 200) n++; }
        if (n > hh0 * 0.7){ if (++dark > Math.max(6, hh0 * 1.5)){ w0 = Math.max(10, x - dark); break; } } else dark = 0; } }
    return {xs, yy0, w0, hh0, h};
  };
  // the value strip in grey, 32 px tall: what the stat-cell model (statrec, ocr/statrec.onnx) reads
  const grayStrip = (b, k) => { const {xs, yy0, w0, hh0} = stripOf(b, k), py = Math.round(hh0 * 0.12), y0 = Math.max(0, yy0 - py), hh = Math.min(c.height - y0, hh0 + py * 2);
    const H = 32, W = Math.max(8, Math.min(512, Math.round(w0 * H / Math.max(1, hh)))), o = document.createElement("canvas"); o.width = W; o.height = H;
    const ox = o.getContext("2d", {willReadFrequently:true}); ox.imageSmoothingQuality = "high"; ox.drawImage(c, xs, y0, w0, hh, 0, 0, W, H); return o; };
  const cut = (b, k, blurPx, thAdj, down) => {
    const {xs, yy0, w0: w00, hh0, h} = stripOf(b, k); let w0 = w00;
    // a small window in the picture: blow the strip up smoothly first, so the black/white step below doesn't make blocky digits
    // and a very big one (a close-up photo) smoothly down: the screen's dot pattern melts away at that size
    const U = hh0 < 36 ? Math.min(3, 40 / Math.max(8, hh0)) : down && hh0 > 44 ? 36 / hh0 : 1, w = Math.round(w0 * U), hh = Math.round(hh0 * U);
    // soften first: a photo of a screen has a fine dot pattern (the screen's pixels) that would turn into noise
    const bl = document.createElement("canvas"); bl.width = w; bl.height = hh; const bx = bl.getContext("2d", {willReadFrequently:true});
    const bp0 = blurPx !== undefined ? blurPx : k === "name" || k === "job" ? 1 : L.ang ? 1 : Math.max(1, Math.round(h / 28));   // a turned photo is already a bit soft
    // (the softening is done here on the numbers, not with a canvas blur filter: that one is sometimes very slow on phones)
    const sig = U > 1 ? Math.round(bp0 * U * 0.6 * 10) / 10 : U < 1 ? Math.max(0.6, Math.round(bp0 * U * 10) / 10) : bp0;
    bx.imageSmoothingQuality = "high"; bx.drawImage(c, xs, yy0, w0, hh0, 0, 0, w, hh);
    const id = bx.getImageData(0, 0, w, hh), dd = id.data;
    // Otsu threshold on brightness: text is the darker part
    const hist = new Array(256).fill(0), lum = new Uint8Array(w * hh);
    { const g = new Float32Array(w * hh); for (let i = 0, p = 0; p < w * hh; p++, i += 4) g[p] = 0.3 * dd[i] + 0.59 * dd[i + 1] + 0.11 * dd[i + 2];
      if (sig > 0.05) gaussLum(g, w, hh, sig);
      for (let p = 0; p < w * hh; p++){ const l = Math.max(0, Math.min(255, g[p])) | 0; lum[p] = l; hist[l]++; } }
    let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sB = 0, wB = 0, best = 0, th = 128; for (let t = 0; t < 256; t++){ wB += hist[t]; if (!wB) continue; const wF = w * hh - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > best){ best = v; th = t; } }
    const o = document.createElement("canvas"), pad = 12; o.width = w + pad * 2; o.height = hh + pad * 2;
    const ox = o.getContext("2d"); ox.fillStyle = "#fff"; ox.fillRect(0, 0, o.width, o.height);
    const od = ox.createImageData(w, hh);
    if (thAdj) th += thAdj;
    // a number stands on its own at the left: after a wide empty gap there's only junk (a dark smear or glare at the right
    // end, the +/- buttons) that would be read as more digits ("2" → "223", "6%" → "65%"). Blank it from that gap on.
    let wEnd = w;
    if (k !== "name" && k !== "job"){ const ink = new Uint16Array(w); for (let p = 0; p < w * hh; p++) if (lum[p] < th) ink[p % w]++;
      const on = hh * 0.1, tall = hh * 0.25; let x = 0, run = 0, real = false, gapAt = -1;
      for (; x < w; x++){ if (ink[x] >= on){ if (ink[x] >= tall) real = true; run = 0; } else if (real && ++run > hh * 1.1){ gapAt = x - run + 1; break; } }
      if (gapAt > 0) wEnd = gapAt + Math.round(hh * 0.2); }
    // the label's own right edge can come along as a bar from top to bottom at the very left ("|289/1480" → "1289"):
    // a digit is never as tall as the whole strip, so blank full-height columns there (SeizureVi 14-32)
    let wSt = 0;
    { const ink = new Uint16Array(w); for (let p = 0; p < w * hh; p++) if (lum[p] < th) ink[p % w]++;
      let x = 0; while (x < w && x < 3 && ink[x] < hh * 0.9) x++;   // it touches the strip's left end; a 1 stands clear of it
      if (x < 3 && ink[x] >= hh * 0.9){ while (x < w && ink[x] >= hh * 0.3) x++; if (x < hh * 0.4) wSt = x + 1; } }
    for (let p = 0; p < w * hh; p++){ const v = lum[p] < th && p % w < wEnd && p % w >= wSt ? 0 : 255; od.data[p * 4] = od.data[p * 4 + 1] = od.data[p * 4 + 2] = v; od.data[p * 4 + 3] = 255; }
    ox.putImageData(od, pad, pad); o.__u = U; if (window.__tessDbg) window.__tessDbg[k] = o.toDataURL(); return o;
  };
  if (opt.strips) return {strips:Object.entries(cells).filter(([k]) => k !== "job").map(([k, b]) => ({k, c:grayStrip(b, k)})), warped:!!L.warped, n:Object.keys(cells).length};
  const out = {}, txt = {}, NUMWL = "0123456789()+-/%";
  const sc = Math.max(0.6, Math.min(3, 52 / Math.max(10, L.pitch * 0.83)));
  for (const [k, b] of Object.entries(cells)){
    if (opt.only && k !== opt.only || opt.skip && opt.skip.has(k)) continue;   // e.g. only the name again (the ↻ button)
    TESS.cellK = k;   // test hook: which cell the next reads belong to
    try {
      if (k === "job") txt.job = ((await tessText(cut(b, k), {scale:sc, invert:false, psm:6, wl:"ABCDEFGHIJKLMNOPQRSTUVWXYZ/- "})) || "").trim();
      else if (k === "name"){
        // names are the hardest (small letters like j/i/l blur together): read it several ways and let them vote per letter
        const NWL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", reads = [];
        for (const [bp, ta, s2] of opt.fast ? [[1, 0, 1], [0, 0, 1], [1, 0, 1.4]] : [[1, 0, 1], [0, 0, 1], [2, 0, 1], [1, -15, 1], [1, 15, 1], [1, 0, 1.4], [0, -10, 0.8]]){
          try { const t = ((await tessText(cut(b, k, bp, ta), {scale:sc * s2, invert:false, psm:7, wl:NWL, model:"mscw"})) || "").replace(/[^A-Za-z0-9]/g, ""); if (t.length >= 2) reads.push(t); } catch(e){}
        }
        // phone (PaddleOCR): the black/white strip turns this pixel font's "Th" into "1"/"11" and "an" into "04"/"30".
        // Paddle was trained on ordinary pictures: the plain grey strip, contrast stretched, reads those letters right
        // ("Thranduil" 8 of 12 debug photos against 2). It reads "j" as "i" more often, so it only joins the vote: the read
        // closest to all others (medoid) of the clean ones (no digit before a letter), 2 grey reads added → 22 of 23
        if (TESS.mode === "paddle"){
          const grey = [];
          for (const pad of [0, 8]){ try { const t = ((await paddleLine(nameGray(c, b, L.pitch, right, pad), NWL)) || "").replace(/[^A-Za-z0-9]/g, ""); if (t.length >= 2){ reads.push(t); grey.push(t); } } catch(e){} }
          const cl = reads.filter(r => r.length >= 3 && /[A-Za-z]/.test(r) && !/[0-9][A-Za-z]/.test(r));
          // both grey reads the same and that read the most common one: it wins over the medoid (nameGreyPick, gear.js)
          txt.nameReads = reads; txt.nameGrey = grey; txt.name = nameGreyPick(reads, grey, 2) || (cl.length ? nameMedoid(cl) : voteName(reads));
        } else { txt.nameReads = reads; txt.name = voteName(reads); }
      }
      else {
        // read it normally; a photo makes digits bold (5 looks like 6), so STR…LUK whose total doesn't match its
        // (base+bonus) get more reads: without softening and slightly bolder. A fully read bracket then sets the total.
        const four = ["str","dex","int","luk"].includes(k), reads = [];
        const okFour = o => o[k] !== undefined && o[k + "Base"] !== undefined && o[k + "Base"] + o[k + "Bonus"] === o[k];
        // only the characters this field can have: a slanted pixel 7 is no longer read as "/" where no "/" can be
        const WLK = k === "hp" || k === "mp" ? "0123456789/" : k === "attack" ? "0123456789-" : ["critRate","critDamage","speed","jump"].includes(k) ? "0123456789%" : k === "exp" ? "0123456789()%." : ["str","dex","int","luk"].includes(k) ? "0123456789()+" : "0123456789";
        const rd = async (bp, ta, psm, sm, dn) => { let t = ""; try { t = ((await tessText(cut(b, k, bp, ta, dn), {scale:sc * (sm || 1), invert:false, psm:psm || 7, wl:WLK})) || "").trim(); } catch(e){}
          const o = {}; statCellVals(k, t, o); const r = {t, o}; reads.push(r); return r; };
        const r0 = await rd();
        let pick = r0;
        if (four && !okFour(r0.o)){
          for (const [bp, ta] of [[0, 0], [0, -12], [undefined, 18]]){ const r = await rd(bp, ta); if (okFour(r.o)){ pick = r; break; } }
          if (!okFour(pick.o)){   // nothing adds up: a complete "(a+b)" in any read decides
            const full = reads.map(r => (r.t.match(/\((\d{1,3})\+(\d{1,3})\)/) || null)).find(Boolean);
            if (full){ const bs = +full[1], bo = +full[2]; pick = {t:`${bs + bo}(${bs}+${bo})`, o:{[k]:bs + bo, [k + "Base"]:bs, [k + "Bonus"]:bo}}; }
            else {   // no bracket complete either: the total most reads agree on
              const n = {}; reads.forEach(r => { if (r.o[k] !== undefined) n[r.o[k]] = (n[r.o[k]] || 0) + 1; });
              const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; if (top && top[1] >= 2) pick = reads.find(r => r.o[k] === +top[0]); }
          }
        } else if (!four && !(opt.fast && Object.keys(r0.o).length && r0.t.replace(/\D/g, "").length > 2)){
          // a dropped digit ("21" read as "2"): a read without softening that only adds digits at the end wins
          const dg = r => r.t.replace(/\D/g, ""), d0 = dg(r0);
          const alts = [await rd(0, 0)];
          if (d0.length <= 2) alts.push(await rd(undefined, 0, 7, 1.7), await rd(undefined, 0, 13, 1.3));   // short numbers: a narrow 1 or 7 gets dropped easily
          // a close-up photo: also read it shrunk (the screen's dots melt away); a clean read there replaces a short one
          if (b.y1 - b.y0 > 48 && !opt.fast) for (const [bp, ta] of [[undefined, 0], [0, -30], [1, -45]]){ const rs = await rd(bp, ta, 7, 1, true); const ds = dg(rs);
            if (Object.keys(rs.o).length && ds.length >= d0.length && ds !== d0 && !/[^0-9%\-\s()+\/]/.test(rs.t) && !/\/$|-$/.test(rs.t.trim())){ alts.push(rs, rs); break; } }
          // a read that only adds digits at the end (or anything when the first read had none) wins; more agreeing reads first
          const cands = alts.filter(r => Object.keys(r.o).length && (!Object.keys(r0.o).length || (dg(r).length === d0.length + 1 && dg(r).startsWith(d0))));
          if (cands.length){ const n = {}; cands.forEach(r => n[dg(r)] = (n[dg(r)] || 0) + 1); const best = cands.sort((a, b) => n[dg(b)] - n[dg(a)])[0];
            // an extra digit only when two other reads agree on it, and more reads than agree with the first one ("7%" read
            // five times, "79%" once in the shrunk close-up read (counted twice), stays 7)
            const n0 = reads.filter(r => Object.keys(r.o).length && dg(r) === d0).length;
            if (!Object.keys(r0.o).length || (n[dg(best)] >= 2 && n[dg(best)] > n0)) pick = best; }
        }
        // glyph matching (glyph.js) as one more vote: it compares every character with pictures of the game's own digits, so it
        // goes wrong in other places than Tesseract. It never decides alone: its value wins only together with another read
        // that saw the same, and only when that pair outvotes the reads behind the current pick. Off: window.__glyph = 0
        if (typeof GLYPH !== "undefined" && window.__glyphOff !== 1){ try {
          const gr = GLYPH.read(cut(b, k), k), go = {}; statCellVals(k, gr.text, go); txt.glyph = txt.glyph || {}; txt.glyph[k] = gr.text;
          const sig = o => (CELL_KEYS[k] || [k]).map(q => o[q]).join(",") + (four ? "|" + o[k + "Base"] + "+" + o[k + "Bonus"] : "");
          const gs = sig(go), ps = sig(pick.o);
          if (Object.keys(go).length && gs !== ps && !/undefined/.test(gs.split("|")[0])){
            const same = reads.filter(r => sig(r.o) === gs), forPick = reads.filter(r => sig(r.o) === ps).length;
            // STR…LUK: a glyph read whose total is base + bonus beats a pick that doesn't add up
            if (four && !okFour(pick.o) && okFour(go)) pick = {t:gr.text, o:go};
            else if (same.length && same.length + 1 > forPick) pick = same[0];
          }
        } catch(e){} }
        // HP/MP: a read with more now than max ("1099/1016") loses to another read of the cell that fits ("1099/1816"),
        // if that one doesn't lose digits off the current value (most agreeing reads first)
        if (k === "hp" || k === "mp"){ const mk = k === "hp" ? "maxHp" : "maxMp", cur = pick.o[k], mx = pick.o[mk];
          if (cur !== undefined && mx !== undefined && cur > mx){ const ok = reads.filter(r => r.o[k] !== undefined && r.o[mk] !== undefined && r.o[k] <= r.o[mk] && String(r.o[k]).length >= String(cur).length - 1);
            if (ok.length){ const n = {}; ok.forEach(r => n[r.o[k] + "/" + r.o[mk]] = (n[r.o[k] + "/" + r.o[mk]] || 0) + 1); pick = ok.sort((a, b) => n[b.o[k] + "/" + b.o[mk]] - n[a.o[k] + "/" + a.o[mk]])[0]; } } }
        txt[k] = pick.t; Object.assign(out, pick.o); (txt.reads = txt.reads || {})[k] = reads.map(r => r.t);
      }
    } catch(e){}
  }
  // the STR…LUK column counted from its bottom instead (a washed-out top label): keep whichever reads more consistent values
  if (L.kh2 && !opt.only){
    const good = o => ["str","dex","int","luk"].filter(k => o[k] !== undefined && o[k+"Base"] !== undefined && o[k+"Base"] + o[k+"Bonus"] === o[k]).length;
    const alt = {};
    if (!opt.fast || good(out) < 4) for (const [i, k] of ["str","dex","int","luk"].entries()){ TESS.cellK = k; try { statCellVals(k, ((await tessText(cut(L.kh2[i], k), {scale:sc, invert:false, psm:7, wl:NUMWL})) || "").trim(), alt); } catch(e){} }
    if (good(alt) > good(out)) for (const k of ["str","dex","int","luk"]){ for (const q of [k, k+"Base", k+"Bonus"]) { if (alt[q] !== undefined) out[q] = alt[q]; else delete out[q]; } }
  }
  // sanity: str/dex/int/luk must equal base + bonus when both were read
  // (the bracket is often cut off at the end, e.g. "385(343+4": then the total in front is right and the bonus is the rest)
  for (const k of ["str","dex","int","luk"]){ const bs = out[k+"Base"], bo = out[k+"Bonus"];
    if (bs !== undefined && bo !== undefined && out[k] !== bs + bo){
      if (out[k] >= 4 && out[k] <= 999 && out[k] >= bs) out[k+"Bonus"] = out[k] - bs;
      else if (bs + bo >= 4) out[k] = bs + bo; } }
  if (out.attackMin > out.attackMax) delete out.attackMin, delete out.attackMax;
  if (out.maxHp !== undefined && out.hp > out.maxHp) out.hp = out.maxHp;
  if (out.maxMp !== undefined && out.mp > out.maxMp) out.mp = out.maxMp;
  // a "%" read as a 5 ("100%" → 1005): too big for that field, and without the last digit it fits
  for (const [k, z] of [["speed", 140], ["jump", 123], ["critRate", 100], ["critDamage", 400]]){ const v = out[k]; if (v > z && v % 10 === 5 && Math.floor(v / 10) <= z) out[k] = Math.floor(v / 10); }
  const rng = {level:[1,200], magic:[0,2000], wdef:[0,3000], mdef:[0,3000], accuracy:[0,999], evasion:[0,999], critRate:[0,100], critDamage:[100,400], speed:[100,140], jump:[100,123]};
  for (const [k, [a, z]] of Object.entries(rng)) if (out[k] !== undefined && (out[k] < a || out[k] > z)) delete out[k];
  // a red ATTACK (weapon attack buff): the ink right of the ATTACK label
  try { const b = cells.attack; if (b && !opt.only){ const lw = Math.max(b.x1 - b.x0, Math.round(L.pitch * 2.45)); if (inkRed(c, b.x1 + lw * 0.08, b.y0, b.x1 + lw * 2.2, b.y1 + 1)) out.attackRed = true; } } catch(e){}
  return {values:out, name:(txt.name || "").replace(/[^A-Za-z0-9]/g, ""), job:jobFromText(txt.job), txt, cells, canvas:statWinCut(L, c), ang:L.ang};
}
window.__tessStat = {read:(...a) => tessStat(...a), merge:(...a) => mergeStat(...a)};   // test hook: the PC double-check (Tesseract over the stat window) and its merge
window.__tess = {corners: c => { const L = photoCells(c), H = statHomography(L); if (!H) return {why:L.hWhy}; const r = statCorners(L, H, window.__cornR || 50); const off = {}; const want = {tl:[0,0], tr:[736,0], bl:[0,556], br:[736,556], dtr:[736,(74-16)*CLK[1]]}; for (const k in r.C) if (r.C[k]){ const b = H.map(...want[k]); off[k] = +Math.hypot(r.C[k][0]-b[0], r.C[k][1]-b[1]).toFixed(1); } const ln = {}; for (const k in r.lines) ln[k] = {found:r.lines[k].found, res:+r.lines[k].res.toFixed(2)}; return {off, ln, unit:36 * L.tpl.ky, bad:L.badLines, pts:L.__allPts, C:r.C}; }, region: c => tipRegion(c), tipq: c => { const b = tipBox(c); const q = tipQuality(c, b); return Object.assign({b, cor:q.ln ? tipCorners(c, q.ln) : null}, q); }, straight: (c, C, k) => tipStraight(c, C, k), sphoto: (c, k) => tipStraightPhoto(c, k), win: c => statWindow(c), warp: c => { const L = photoCells(c); const w = statWarp(L); return {w, why:L.hWhy, n:[L.pink.length, L.kh.length, L.blue.length], anchors:L.anchorN, ky:L.tpl && L.tpl.ky}; }, tip: c => photoTip(c), parse: t => { const r = parseTipText(t); const ph = photoTipLines(r.lines); for (const [k, val] of Object.entries(ph)) if (r.values[k] === undefined){ r.values[k] = val; if (ph.__base && ph.__base[k] !== undefined){ (r.ok = r.ok || {})[k] = true; (r.base = r.base || {})[k] = ph.__base[k]; } } return r; }, photo: c => photoStat(c), photoO: (c, o) => photoStat(c, o), cut: null, cells: c => photoCells(c), start: () => tessStart(), text: (c, o) => tessText(c, o), state: () => TESS.state, inkRed: (c, a, b, x, y) => inkRed(c, a, b, x, y)};
/* ---------- the status bar at the bottom of the game (PC scans): "LV. 53 | Spearman / xEris | HP[2360/2360] MP[929/929]
   EXP 105,570[12.67%]". It shows the name, HP, MP and EXP again in another font, so it double-checks the stat window.
   Found by its HP (red) and MP (blue) gauges: the MP gauge's left end minus the HP gauge's left end (P) sets the scale,
   everything else sits at a fixed place from there ---------- */
function statBarCut(src, W, H){   // the bottom quarter of the whole picture, kept for the double-check
  try { const y0 = Math.floor(H * 0.75), c = document.createElement("canvas"); c.width = W; c.height = H - y0;
    c.getContext("2d", {willReadFrequently:true}).drawImage(src, 0, y0, W, H - y0, 0, 0, W, H - y0); return c; } catch(e){ return null; }
}
function statBarFind(c){
  const W = c.width, H = c.height, d = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data;
  const red = i => d[i] > 150 && d[i + 1] < 80 && d[i + 2] < 80 && d[i] - d[i + 1] > 110;
  const blue = i => d[i + 2] > 150 && d[i] < 90 && d[i + 1] > 70 && d[i + 2] - d[i] > 100;
  const runs = (y, f) => { const o = []; let a = -1; for (let x = 0; x <= W; x++){ const on = x < W && f((y * W + x) * 4); if (on && a < 0) a = x; if (!on && a >= 0){ o.push([a, x - 1]); a = -1; } } return o; };
  let best = null;
  for (let y = 0; y < H; y++){
    const R = runs(y, red).filter(r => r[1] - r[0] >= W * 0.01), B = runs(y, blue).filter(r => r[1] - r[0] >= W * 0.01);
    for (const r of R) for (const b of B){ const P = b[0] - r[0];
      if (P < W * 0.03 || P > W * 0.25 || r[1] > b[0]) continue;   // the MP gauge starts right after the HP gauge
      if (!best || (best.r === r[0] && best.b === b[0] ? false : b[1] - b[0] + r[1] - r[0] > best.len)) best = {y, r:r[0], b:b[0], P, len:b[1] - b[0] + r[1] - r[0]}; } }
  if (!best) return null;
  // the gauge's height: rows above and below that still have red at its left end
  let t = best.y, u = best.y; const at = (x, y) => (y * W + x) * 4, x2 = best.r + 2;
  while (t > 0 && red(at(x2, t - 1))) t--; while (u < H - 1 && red(at(x2, u + 1))) u++;
  return Object.assign(best, {top:t, bot:u, gh:u - t + 1});
}
async function statBarRead(c){
  if (!c || TESS.state !== "ready") return null;
  const g = statBarFind(c); if (!g || g.gh < 4) return null;
  // sizes from P (the gauge's red can fade at its edges, its height is less sure): the text line sits right above the gauges
  const P = g.P, th = Math.max(6, Math.round(P * 0.16)), ty = Math.max(0, g.top - Math.round(P * 0.025) - th);
  const sc = Math.max(1, Math.min(6, 40 / (P * 0.09))), out = {}, txt = {};
  // cut out, blown up smoothly, light text on the dark bar → black on white (Otsu); rows that are ink almost all the way
  // across (the gauge's frame) are wiped, and the square brackets (thin, taller than the digits) become gaps
  const cut = (x0, x1, y0, h, brackets) => { x0 = Math.max(0, Math.round(x0)); x1 = Math.min(c.width - 1, Math.round(x1)); h = Math.min(h, c.height - y0); const w0 = x1 - x0 + 1; if (w0 < 6 || h < 4) return null;
    const w = Math.round(w0 * sc), hh = Math.round(h * sc), o = document.createElement("canvas"); o.width = w; o.height = hh; const x = o.getContext("2d", {willReadFrequently:true});
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(c, x0, y0, w0, h, 0, 0, w, hh);
    const id = x.getImageData(0, 0, w, hh), d = id.data, L = new Uint8Array(w * hh), hist = new Array(256).fill(0);
    for (let p = 0; p < w * hh; p++){ const l = Math.round(0.3 * d[p * 4] + 0.59 * d[p * 4 + 1] + 0.11 * d[p * 4 + 2]); L[p] = l; hist[l]++; }
    let sum = 0; for (let t = 0; t < 256; t++) sum += t * hist[t]; let sB = 0, wB = 0, bv = 0, T = 128;
    for (let t = 0; t < 256; t++){ wB += hist[t]; if (!wB) continue; const wF = w * hh - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF); if (v > bv){ bv = v; T = t; } }
    const m = new Uint8Array(w * hh); for (let p = 0; p < w * hh; p++) m[p] = L[p] > T ? 1 : 0;
    for (let y = 0; y < hh; y++){ let n = 0; for (let xx = 0; xx < w; xx++) n += m[y * w + xx]; if (n > w * 0.5) for (let xx = 0; xx < w; xx++) m[y * w + xx] = 0; }
    if (brackets){ const runs = []; for (let xx = 0; xx < w;){ let on = 0; for (let y = 0; y < hh; y++) on |= m[y * w + xx]; if (!on){ xx++; continue; } const a = xx; let y0 = hh, y1 = -1;
        for (; xx < w; xx++){ let any = false; for (let y = 0; y < hh; y++) if (m[y * w + xx]){ any = true; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (!any) break; } runs.push([a, xx - 1, y0, y1]); }
      const hs = runs.map(r => r[3] - r[2] + 1).sort((p, q) => p - q), med = hs[hs.length >> 1] || 0;
      for (const [a, b, y0, y1] of runs) if (y1 - y0 + 1 > med * 1.12 && b - a + 1 < med * 0.45) for (let y = 0; y < hh; y++) for (let xx = a; xx <= b; xx++) m[y * w + xx] = 0; }
    const pad = Math.round(6 * sc), q = document.createElement("canvas"); q.width = w + pad * 2; q.height = hh + pad * 2; const qx = q.getContext("2d"); qx.fillStyle = "#fff"; qx.fillRect(0, 0, q.width, q.height);
    for (let p = 0; p < w * hh; p++){ const v = m[p] ? 0 : 255; d[p * 4] = d[p * 4 + 1] = d[p * 4 + 2] = v; d[p * 4 + 3] = 255; }
    qx.putImageData(id, pad, pad); q.__u = sc; return q; };
  const rd = async (o, wl, psm) => o ? ((await tessText(o, {scale:sc, invert:false, psm:psm || 7, wl})) || "").trim() : "";
  const NUM = "0123456789/,.%";
  // Tesseract reads this font's "[", "]" and "/" badly (as 1s, or not at all). So the text is cut into its characters
  // (ink runs) first: "[a/b]" → the outer brackets go, the slash (a narrow top, ink moving left going down) splits it, and
  // each number is read on its own. EXP "a,bbb[c.dd%]": the last run is "]", the "[" (stem left, its top and bottom
  // stroke only to the right) splits it
  const blobs = q => { const w = q.width, h = q.height, d = q.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, w, h).data, ink = (x, y) => d[(y * w + x) * 4] < 128, R = [];
    for (let x = 0; x < w;){ let on = false; for (let y = 0; y < h; y++) if (ink(x, y)){ on = true; break; } if (!on){ x++; continue; }
      const a = x; let y0 = h, y1 = -1; for (; x < w; x++){ let any = false; for (let y = 0; y < h; y++) if (ink(x, y)){ any = true; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (!any) break; }
      const b = x - 1, row = y => { const xs = []; for (let xx = a; xx <= b; xx++) if (ink(xx, y)) xs.push(xx); return xs; };
      // the ink of the top and bottom rows (a band of 15% of the height)
      const band = (from, to) => { let xs = []; for (let y = from; y <= to; y++) xs = xs.concat(row(y)); return xs; }, bh = Math.max(1, Math.round((y1 - y0 + 1) * 0.15));
      R.push({a, b, y0, y1, top:band(y0, y0 + bh - 1), bot:band(y1 - bh + 1, y1)}); }
    const hs = R.map(r => r.y1 - r.y0 + 1).sort((p, q) => p - q), H = hs[hs.length >> 1] || 1;
    for (const r of R){ const w = r.b - r.a + 1, mean = xs => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length), span = xs => xs.length ? Math.max(...xs) - Math.min(...xs) + 1 : 0;
      r.slash = r.y1 - r.y0 + 1 > H * 0.72 && mean(r.top) - mean(r.bot) > w * 0.3 && span(r.top) < w * 0.6 && span(r.bot) < w * 0.6;
      // "[": a stem down its left side; top and bottom reach right of it, the middle doesn't
      { const mid = []; for (let y = Math.round(r.y0 + (r.y1 - r.y0) * 0.35); y <= Math.round(r.y0 + (r.y1 - r.y0) * 0.65); y++) for (let xx = r.a; xx <= r.b; xx++) if (ink(xx, y)) mid.push(xx);
        r.open = r.y1 - r.y0 + 1 > H * 0.85 && w < H * 0.6 && span(mid) <= Math.max(2, w * 0.6) && mean(mid) < r.a + w * 0.5 && Math.max(...r.top, 0) > Math.max(...mid, 0) + 1 && Math.max(...r.bot, 0) > Math.max(...mid, 0) + 1; } }
    return R; };
  const part = (q, a, b) => { if (b < a) return null; const pad = 8, o = document.createElement("canvas"); o.width = b - a + 1 + pad * 2; o.height = q.height; const x = o.getContext("2d");
    x.fillStyle = "#fff"; x.fillRect(0, 0, o.width, o.height); x.drawImage(q, a, 0, b - a + 1, q.height, pad, 0, b - a + 1, q.height); o.__u = q.__u; return o; };
  const pairRead = async q => { if (!q) return ""; const R = blobs(q); if (R.length < 5) return rd(q, NUM);
    const s = R.findIndex((r, i) => i > 1 && i < R.length - 2 && r.slash); if (s < 0) return rd(q, NUM);
    const L = await rd(part(q, R[1].a, R[s - 1].b), "0123456789"), Rt = await rd(part(q, R[s + 1].a, R[R.length - 2].b), "0123456789"); return L + "/" + Rt; };
  const expRead = async q => { if (!q) return ""; const R = blobs(q); if (R.length < 5) return rd(q, NUM);
    if (R[0].open) return "[" + await rd(part(q, R[1].a, R[R.length - 2].b), "0123456789.%") + "]";   // only "[80.54%]"
    const o = R.findIndex((r, i) => i > 0 && i < R.length - 2 && r.open); if (o < 0) return rd(q, NUM);
    const L = await rd(part(q, R[0].a, R[o - 1].b), "0123456789,"), Rt = await rd(part(q, R[o + 1].a, R[R.length - 2].b), "0123456789.%"); return L + "[" + Rt + "]"; };
  try { txt.hp = await pairRead(cut(g.r + 0.16 * P, g.b - 0.03 * P, ty, th, false)); } catch(e){}
  try { txt.mp = await pairRead(cut(g.b + 0.18 * P, g.b + 0.97 * P, ty, th, false)); } catch(e){}
  try { txt.exp = await expRead(cut(g.b + 1.28 * P, g.b + 2.1 * P, ty, th, false)); } catch(e){}
  try { const NWL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", R = [];
    for (const k of [1, 0.75, 1.3]){ const o = cut(g.r - 1.32 * P, g.r - 0.1 * P, Math.max(0, g.top - Math.round(P * 0.03)), th, false);
      const t = o ? ((await tessText(o, {scale:sc * k, invert:false, psm:7, wl:NWL})) || "").replace(/[^A-Za-z0-9]/g, "") : ""; if (t.length >= 2) R.push(t); }
    // a read with more digits than letters or "EXP" in it is the EXP text, not a name (the bar's layout can differ: habers 27 Dec)
    R.splice(0, R.length, ...R.filter(t => !/EXP/i.test(t) && (t.match(/\d/g) || []).length <= (t.match(/[A-Za-z]/g) || []).length));
    txt.nameReads = R; if (R.length) txt.name = typeof nameMedoid === "function" ? nameMedoid(R) : R[0]; } catch(e){}
  const pair = t => { const m = (t || "").replace(/[,.]/g, "").match(/(\d{1,6})\s*\/\s*(\d{1,6})/); return m ? [+m[1], +m[2]] : null; };
  const hp = pair(txt.hp), mp = pair(txt.mp);
  // the "[" in front can come out as a 1 ("12360/2360"): a current value bigger than the max loses that 1
  const fix = p => { if (p && p[0] > p[1] && String(p[0]).startsWith("1") && +String(p[0]).slice(1) <= p[1]) p[0] = +String(p[0]).slice(1); return p && p[0] <= p[1] ? p : null; };
  if (fix(hp)){ out.hp = hp[0]; out.maxHp = hp[1]; }
  if (fix(mp)){ out.mp = mp[0]; out.maxMp = mp[1]; }
  { const m = (txt.exp || "").match(/^(\d{1,3}(?:,\d{3})*|\d+)\[(\d{1,2})[.,]?\d*%?\]$/) || (txt.exp || "").match(/^\D*(\d{1,3}(?:[,.]\d{3})*|\d+)\s*[\[(1l]?\s*(\d{1,2})(?:[.,]\d+)?\s*%/); if (m){ out.exp = +m[1].replace(/[,.]/g, ""); out.expPct = +m[2]; } else if (/^\[\d{1,2}[.,]\d\d/.test(txt.exp || "")) out.expPct = parseInt(txt.exp.slice(1), 10); }
  const boxes = {name:[g.r - 1.32 * P, g.r - 0.1 * P, Math.max(0, g.top - Math.round(P * 0.03)), th], hp:[g.r + 0.16 * P, g.b - 0.03 * P, ty, th], mp:[g.b + 0.18 * P, g.b + 0.97 * P, ty, th], exp:[g.b + 1.28 * P, g.b + 2.1 * P, ty, th]};
  return {values:out, name:txt.name || "", txt, g, boxes};
}
/* the bar against the stat window. The bar's font reads less cleanly (its brackets come out as 1s, a "/" gets lost), so it
   mostly checks: each reading the stat window had (merged, pixel reader, Tesseract) is looked for in the bar's digits, and
   the one the bar shows wins ("2360/2360" in "123602360"). Where the stat window has nothing, a clean bar read fills it in.
   The name: the stat window's reading closest to the bar's name reads wins */
function statBarMerge(m, res, tv, bar, c){
  if (!bar || !m) return m; const v = Object.assign({}, m.values), w = bar.values || {}, used = [], T = bar.txt || {};
  const srcs = [m.values, (res && res.values) || {}, (tv && tv.values) || {}], dg = t => (t || "").replace(/\D/g, "");
  // how far a reading is from the closest stretch of the bar's digits (edits; 0 = it's in there as it is)
  const near = (D, p) => { let prev = new Array(D.length + 1).fill(0); for (let i = 1; i <= p.length; i++){ const cur = [i];
      for (let j = 1; j <= D.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (p[i - 1] === D[j - 1] ? 0 : 1)); prev = cur; } return Math.min(...prev); };
  const check = (keys, txt, pat) => { const D = dg(txt); if (!D) return;
    const cand = srcs.filter(o => keys.every(k => o[k] !== undefined)), dist = o => keys.every(k => w[k] === o[k]) ? -1 : near(D, pat(o));
    const cur = keys.every(k => v[k] !== undefined) ? dist(v) : 99; let best = null, bd = cur;
    for (const o of cand){ const d = dist(o); if (d < bd && d <= 0){ bd = d; best = o; } }   // only a reading that is in the bar exactly
    if (best){ keys.forEach(k => v[k] = best[k]); used.push(...keys); }
    else if (cur === 99 && keys.every(k => w[k] !== undefined)){ keys.forEach(k => v[k] = w[k]); used.push(...keys); } };
  check(["hp", "maxHp"], T.hp, o => String(o.hp) + String(o.maxHp));
  check(["mp", "maxMp"], T.mp, o => String(o.mp) + String(o.maxMp));
  check(["exp", "expPct"], T.exp, o => String(o.exp));
  if (v.hp > v.maxHp) v.hp = v.maxHp; if (v.mp > v.maxMp) v.mp = v.maxMp;
  let name = m.name; const R = (T.nameReads || []).filter(Boolean);
  if (R.length && res && res.nameN && name === res.name){}   // the stat window's name was read letter-exact at the font's own size: the bar can't beat that
  else if (R.length){ const cand = [...new Set([m.name, res && res.name, tv && tv.name].filter(x => x && x.length >= 2))];
    const cost = x => R.reduce((s, r) => s + editDist(x, r), 0) / R.length;
    const best = cand.sort((p, q) => cost(p) - cost(q))[0];
    if (best && best !== name && cost(best) < cost(name || "") && cost(best) <= 1.5){ name = best; used.push("name"); }
    else if (bar.name && (!name || (cost(best || "") > 1.5 && R.filter(r => r === bar.name).length >= 2))){
      // none of the stat window's readings is close to what the bar says twice or more: the bar's name, with each letter's
      // small/capital taken from the letter heights in the stat window ("XXLiebeXx" → "xXLiebeXx")
      let nb = bar.name; try { if (c && res && res.cells && res.cells.name) nb = nameCaseFix(c, res.cells.name, nb, res.nameL) || nb; } catch(e){}
      name = nb; used.push("name"); } }
  return Object.assign({}, m, {values:v, name, bar:{values:w, name:bar.name, txt:T, used}});
}
/* one picture of the bar read, for the debug report: the bar blown up with a box round each piece that was read, and under
   it what came out of each (name, HP, MP, EXP) */
function statBarPic(c, bar){
  if (!c || !bar || !bar.g) return null; const g = bar.g, P = g.P;
  const x0 = Math.max(0, Math.round(g.r - 1.6 * P)), x1 = Math.min(c.width, Math.round(g.b + 2.25 * P)), y0 = Math.max(0, Math.round(g.top - 0.32 * P)), y1 = Math.min(c.height, Math.round(g.bot + 0.12 * P));
  if (x1 - x0 < 10 || y1 - y0 < 4) return null;
  const S = Math.max(1, Math.min(4, 1600 / (x1 - x0))), W = Math.round((x1 - x0) * S), Hb = Math.round((y1 - y0) * S), fs = Math.max(16, Math.round(W / 60)), o = document.createElement("canvas");
  o.width = W; o.height = Hb + fs * 3.4; const x = o.getContext("2d"); x.fillStyle = "#141822"; x.fillRect(0, 0, o.width, o.height);
  x.imageSmoothingEnabled = false; x.drawImage(c, x0, y0, x1 - x0, y1 - y0, 0, 0, W, Hb);
  const col = {name:"#ffd700", hp:"#ff6e6e", mp:"#6eb4ff", exp:"#8ce678"}, v = bar.values || {}, T = bar.txt || {};
  const said = {name:bar.name || "–", hp:v.hp !== undefined ? v.hp + "/" + v.maxHp : "– (" + (T.hp || "") + ")", mp:v.mp !== undefined ? v.mp + "/" + v.maxMp : "– (" + (T.mp || "") + ")", exp:v.exp !== undefined ? v.exp + " (" + v.expPct + "%)" : v.expPct !== undefined ? v.expPct + "%" : "– (" + (T.exp || "") + ")"};
  x.lineWidth = Math.max(2, S); x.font = `bold ${fs}px sans-serif`;
  ["name", "hp", "mp", "exp"].forEach((k, i) => { const b = (bar.boxes || {})[k]; x.strokeStyle = col[k];
    if (b) x.strokeRect((b[0] - x0) * S, (b[2] - y0) * S, (b[1] - b[0]) * S, b[3] * S);
    const tx = 12 + i * (W - 12) / 4; x.fillStyle = col[k]; x.fillText(k === "name" ? "NAME" : k.toUpperCase(), tx, Hb + fs * 1.3); x.fillStyle = "#fff"; x.fillText(String(said[k]).slice(0, 24), tx, Hb + fs * 2.7); });
  return o;
}
window.__statBar = {pic: (c, b) => statBarPic(c, b), find: c => statBarFind(c), read: c => statBarRead(c), cut: statBarCut, merge: statBarMerge};
