/* ---------- mobile scanner: PaddleOCR (PP-OCRv5 text recognition, English characters) on ONNX Runtime Web ----------
   Phone photos of a screen (tilt, glare, moiré) are read much better by this than by Tesseract. Only loaded when the
   mobile scanner starts (≈11 MB the first time, then cached by the browser), with a progress circle while it loads.
   It answers the same calls as Tesseract (TESS.main), so every reader in tess.js / charinfo.js works unchanged:
   one line (psm 7/8/13) is read directly; a block (psm 6) is cut into lines first by the empty rows between them. */
const PADDLE = {state:"off", ready:null, sess:null, dict:null, pct:0};
const PADDLE_BASE = (() => { try { return new URL("ocr/paddle/", document.baseURI).href; } catch(e){ return "ocr/paddle/"; } })();
const PADDLE_FILES = [["ort.wasm.min.js", 54e3], ["ort-wasm-simd-threaded.wasm", 14.85e6], ["ort-wasm-simd-threaded.mjs", 25e3], ["rec_en.onnx", 7.79e6], ["rec_en_dict.txt", 1.5e3]];
/* phones and tablets (touch, no mouse) use the mobile scanner */
function ocrMobile(){ try { return !!window.OCR_FORCE_PADDLE || matchMedia("(pointer:coarse) and (hover:none)").matches; } catch(e){ return false; } }
function paddleProgress(p, msg){
  PADDLE.pct = p; let el = document.getElementById("pdLoad");
  if (p >= 1){ if (el){ el.classList.add("done"); setTimeout(() => el.remove(), 400); } return; }
  if (!el){ el = document.createElement("div"); el.id = "pdLoad"; el.setAttribute("role", "status");
    el.innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" class="bg"/><circle cx="22" cy="22" r="19" class="fg"/></svg><div><b>Loading scanner…</b><small>only the first time</small></div><span class="pct"></span>`;
    document.body.appendChild(el); }
  // an open <dialog> sits in the browser's top layer: show the circle inside it so it isn't covered
  { const dl = [...document.querySelectorAll("dialog[open]")].pop(); const host = dl || document.body; if (el.parentNode !== host) host.appendChild(el); }
  const c = 2 * Math.PI * 19; el.querySelector(".fg").style.strokeDasharray = `${c * p} ${c}`;
  el.querySelector(".pct").textContent = Math.round(p * 100) + "%"; if (msg) el.querySelector("small").textContent = msg;
}
async function paddleFetch(name, done, total, onBytes){
  const r = await fetch(PADDLE_BASE + name); if (!r.ok) throw new Error(name + " " + r.status);
  if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); onBytes(b.byteLength); return b; }
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;){ const {done: end, value} = await rd.read(); if (end) break; parts.push(value); n += value.length; onBytes(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts){ out.set(p, o); o += p.length; } return out.buffer;
}
function paddleStart(){
  if (PADDLE.ready) return PADDLE.ready;
  PADDLE.state = "loading";
  const total = PADDLE_FILES.reduce((a, f) => a + f[1], 0); let got = 0;
  const tick = n => { got += n; paddleProgress(Math.min(0.98, got / total)); };
  paddleProgress(0.01);
  PADDLE.ready = (async () => {
    if (!window.ort){
      const js = await paddleFetch("ort.wasm.min.js", 0, total, tick);
      await new Promise((ok, no) => { const s = document.createElement("script"); s.src = URL.createObjectURL(new Blob([js], {type:"text/javascript"})); s.onload = ok; s.onerror = () => no(new Error("ort script")); document.head.appendChild(s); });
    }
    const ort = window.ort;
    ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
    ort.env.wasm.wasmPaths = PADDLE_BASE;
    ort.env.wasm.wasmBinary = await paddleFetch("ort-wasm-simd-threaded.wasm", 0, total, tick);
    tick(25e3);
    const model = await paddleFetch("rec_en.onnx", 0, total, tick);
    PADDLE.dict = new TextDecoder().decode(await paddleFetch("rec_en_dict.txt", 0, total, tick)).split("\n");
    PADDLE.sess = await ort.InferenceSession.create(model, {executionProviders:["wasm"], graphOptimizationLevel:"all"});
    PADDLE.state = "ready"; paddleProgress(1); return true;
  })().catch(e => { PADDLE.state = "fail"; PADDLE.err = String(e && e.message || e); console.warn("mobile scanner:", PADDLE.err);
    const el = document.getElementById("pdLoad"); if (el){ el.querySelector("b").textContent = "Scanner couldn't load"; el.querySelector("small").textContent = "check your connection"; setTimeout(() => el.remove(), 4000); }
    PADDLE.ready = null; throw e; });
  return PADDLE.ready;
}
/* one text line (canvas) → text: height 48, normalised to [-1, 1], CTC-decoded with the English dictionary */
async function paddleLine(c, wl){
  const H = 48, W = Math.max(16, Math.min(1600, Math.round(c.width * H / Math.max(1, c.height))));
  const t = document.createElement("canvas"); t.width = W; t.height = H; const x = t.getContext("2d", {willReadFrequently:true});
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, W, H);
  const d = x.getImageData(0, 0, W, H).data, f = new Float32Array(3 * H * W), P = H * W;
  for (let i = 0, q = 0; q < P; q++, i += 4){ f[q] = d[i] / 127.5 - 1; f[P + q] = d[i + 1] / 127.5 - 1; f[2 * P + q] = d[i + 2] / 127.5 - 1; }
  const ort = window.ort, inp = new ort.Tensor("float32", f, [1, 3, H, W]);
  const out = await PADDLE.sess.run({[PADDLE.sess.inputNames[0]]: inp}), o = out[PADDLE.sess.outputNames[0]];
  const [, T, C] = o.dims, v = o.data; let s = "", prev = 0;
  for (let i = 0; i < T; i++){ let bi = 0, bv = -1; for (let k = 0; k < C; k++){ const z = v[i * C + k]; if (z > bv){ bv = z; bi = k; } }
    if (bi !== prev && bi !== 0){ const ch = PADDLE.dict[bi] || ""; if (!wl || wl.includes(ch)) s += ch; } prev = bi; }
  return s.replace(/\s+/g, " ").trim();
}
/* a block → its text lines, top to bottom, cut where a row has (almost) no ink */
function paddleRows(c, o){
  const W = c.width, H = c.height, d = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data;
  let bgSum = 0; for (let i = 0; i < d.length; i += 4 * 97) bgSum += d[i] + d[i + 1] + d[i + 2]; const lightBg = bgSum / (Math.ceil(d.length / (4 * 97)) * 3) > 128;
  const INK = new Uint8Array(W * H); for (let i = 0, j = 0; j < W * H; i += 4, j++){ const l = (d[i] + d[i + 1] + d[i + 2]) / 3; INK[j] = lightBg ? l < 110 : l > 145; }
  // a tooltip mask: the edges of the see-through box, the item picture's frame and the stat window behind it are long
  // upright strokes that tie every line to the next one ("Type: … Weapon Def." as one row). Drop ink that runs down
  // much further than any letter (more than ~3 lines)
  if (o && o.vrun){ const mx = Math.max(40, Math.round(H * o.vrun));
    for (let X = 0; X < W; X++){ let s = -1; for (let y = 0; y <= H; y++){ if (y < H && INK[y * W + X]){ if (s < 0) s = y; } else if (s >= 0){ if (y - s > mx) for (let q = s; q < y; q++) INK[q * W + X] = 0; s = -1; } } } }
  // rows of text inside a box; columns that are ink almost all the way down (a frame edge, a scrollbar, a line) don't count
  // a tooltip: specks along the box edge (the game, the stat window behind it) are not a line of text; a row needs more ink
  const onMin = o && o.on || 0.004;
  const rowsIn = (x0, x1, y0, y1, raise) => {
    const h = y1 - y0, colOn = new Uint8Array(W); for (let X = x0; X < x1; X++){ let n = 0; for (let y = y0; y < y1; y++) n += INK[y * W + X]; colOn[X] = n > h * 0.45 ? 0 : 1; }
    const cnt = new Uint32Array(h); for (let y = y0; y < y1; y++){ let n = 0; for (let X = x0; X < x1; X++) if (colOn[X]) n += INK[y * W + X]; cnt[y - y0] = n; }
    // raise: the gaps between the lines aren't empty (broken window edges, specks of the game down the sides of a see-through
    // tooltip): a row needs clearly more ink than the gaps (the quietest quarter of the rows)
    let need = 2; if (raise){ const srt = Array.from(cnt).sort((a, b) => a - b); need = Math.max(need, srt[srt.length >> 2] * 1.5 + 4); }
    const on = new Uint8Array(h); for (let y = 0; y < h; y++) on[y] = cnt[y] / (x1 - x0) > onMin && cnt[y] >= need;
    const rows = []; let s = -1; for (let y = 0; y <= h; y++){ if (y < h && on[y]){ if (s < 0) s = y; } else if (s >= 0){ if (y - s >= 4) rows.push([y0 + s, y0 + y]); s = -1; } }
    // the ink's left and right edge in each row
    // the row's text: runs of ink split by wide gaps (stray marks at the window edge, the game behind it); keep the run with the most ink
    return rows.map(([a, b]) => { const hh = b - a, col = new Uint32Array(x1 - x0); for (let y = a; y < b; y++) for (let X = x0; X < x1; X++) if (colOn[X] && INK[y * W + X]) col[X - x0]++;
      const runs = []; let rs = -1, gp = 0, sum = 0; for (let i = 0; i <= col.length; i++){ if (i < col.length && col[i]){ if (rs < 0){ rs = i; sum = 0; } sum += col[i]; gp = 0; } else if (rs >= 0){ gp++; if (gp > hh * 2.2 || i === col.length){ runs.push([x0 + rs, x0 + i - gp + 1, sum]); rs = -1; gp = 0; } } }
      const best = runs.sort((p, q) => q[2] - p[2])[0]; return best ? [a, b, best[0], best[1]] : [a, b, 0, 0]; }).filter(r => r[3] > r[2]);
  };
  const tidy = (rows, med) => { const out = []; for (const r of rows){ const p = out[out.length - 1], h = r[1] - r[0];
      // only tiny pieces (the dot of an i, a speck right under a line) join the line next to them; real lines stay apart
      if (p && h < med * 0.35 && r[0] - p[1] < med * 0.2){ p[1] = r[1]; p[2] = Math.min(p[2], r[2]); p[3] = Math.max(p[3], r[3]); } else out.push(r.slice()); }
    return out; };
  let rows = rowsIn(0, W, 0, H);
  const medOf = rs => { const hs = rs.map(r => r[1] - r[0]).sort((a, b) => a - b); return hs[hs.length >> 1] || 0; };
  let med = medOf(rows);
  // the whole picture came out as a few tall rows (no gap between the lines was empty): find them again with a raised ink level
  if ((o && o.raise) || med > H * 0.08){ const r2 = rowsIn(0, W, 0, H, true), m2 = medOf(r2); if (r2.length > rows.length && m2 < med){ rows = r2; med = m2; } }
  // a row much taller than a line holds more than one: an item picture with the REQ lines beside it, two lines tied together by a
  // stray stroke. Split it into column blocks (separated by empty columns) and find the lines in each block on its own.
  const out = [];
  for (const r of rows){
    const [a, b] = r; if (b - a <= med * 1.6){ out.push(r); continue; }
    const h = b - a, cnt = new Uint32Array(W); for (let X = 0; X < W; X++){ let n = 0; for (let y = a; y < b; y++) n += INK[y * W + X]; cnt[X] = n; }
    const blocks = []; let s = -1, gap = 0, gapNeed = Math.max(6, med * 0.7);
    for (let X = 0; X <= W; X++){ const ink = X < W && cnt[X] > 0 && cnt[X] < h * 0.85;
      if (ink){ if (s < 0) s = X; gap = 0; } else if (s >= 0){ gap++; if (gap >= gapNeed || X === W){ blocks.push([s, X - gap + 1]); s = -1; gap = 0; } } }
    const sub = [];
    for (const [x0, x1] of blocks){ if (x1 - x0 < med * 0.8) continue; for (const q of rowsIn(x0, x1, a, b)) sub.push(q); }
    // keep the pieces that look like lines of text (a picture stays one tall piece)
    const good = sub.filter(q => q[1] - q[0] <= med * 1.6 && q[1] - q[0] >= med * 0.4);
    // pieces that all sit side by side at one height were one line after all (a tall name line: "Blue Calas (M) (+3)")
    const oneLine = good.length >= 2 && good.every(q => Math.min(q[1], good[0][1]) - Math.max(q[0], good[0][0]) > Math.min(q[1] - q[0], good[0][1] - good[0][0]) * 0.5);
    if (oneLine) out.push(r); else if (good.length >= 2) good.sort((p, q) => p[0] - q[0] || p[2] - q[2]).forEach(q => out.push(q)); else out.push(r);
  }
  // pieces side by side on the same line (a label and its value, words) are one line again
  out.sort((p, q) => p[2] - q[2]); const lines = [];
  for (const q of out){ const hq = q[1] - q[0];
    const m = lines.find(L => { const ov = Math.min(L[1], q[1]) - Math.max(L[0], q[0]), hl = L[1] - L[0]; return ov > Math.min(hl, hq) * 0.5 && q[2] - L[3] < Math.max(hl, hq) * 2.5 && Math.max(hl, hq) < Math.min(hl, hq) * 1.8; });
    if (m){ m[0] = Math.min(m[0], q[0]); m[1] = Math.max(m[1], q[1]); m[2] = Math.min(m[2], q[2]); m[3] = Math.max(m[3], q[3]); } else lines.push(q.slice()); }
  med = medOf(lines);
  return tidy(lines.sort((p, q) => p[0] - q[0] || p[2] - q[2]), med).filter(r => r[1] - r[0] >= Math.max(8, med * 0.45));
}
async function paddleText(c, psm, wl){
  if (psm === 7 || psm === 8 || psm === 13) return paddleLine(c, wl);
  const lines = [];
  for (const [a, b, l, rr] of paddleRows(c)){
    const pad = Math.round((b - a) * 0.25), y0 = Math.max(0, a - pad), y1 = Math.min(c.height, b + pad), x0 = Math.max(0, l - (b - a)), x1 = Math.min(c.width, rr + (b - a));
    const r = document.createElement("canvas"); r.width = x1 - x0; r.height = y1 - y0; r.getContext("2d").drawImage(c, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
    const t = await paddleLine(r, wl); if (t) lines.push(t);
  }
  return lines.join("\n");
}
/* an item tooltip in a phone photo: the line positions come from the cleaned-up mask (white/orange text only), the
   text itself is read from the photo — the network reads real pixels much better than a black-and-white mask */
/* the stat lines of a tooltip are evenly spaced (Type, STR, DEX… Remaining Enhancements): find that spacing in the rows
   that were found, then put a line on every step of it — a line the mask lost (pale text over a bright game) is read
   anyway, and specks between the lines (other players, the game behind the see-through box) are dropped. Above the first
   stat line (the name, REQ lines, job names) the rows stay as they were found. */
function tipGrid(rows, H, noUp){
  if (!window.__noGrid && rows.length >= 4){
    const hs = rows.map(r => r[1] - r[0]).sort((a, b) => a - b), mh = hs[hs.length >> 1];
    const cand = rows.filter(r => { const h = r[1] - r[0]; return h >= mh * 0.55 && h <= mh * 1.5; }), ctr = r => (r[0] + r[1]) / 2;
    let best = null;
    for (let i = 0; i < cand.length; i++) for (let j = i + 1; j < cand.length; j++){
      const d = ctr(cand[j]) - ctr(cand[i]);
      for (let n = 1; n <= 4; n++){ const p = d / n; if (p < mh * 1.15 || p > mh * 2.6) continue;
        const o = ctr(cand[i]), hit = cand.filter(r => { const t = (ctr(r) - o) / p; return Math.abs(t - Math.round(t)) < 0.16; });
        // most rows on the grid, and they should run on (a grid that only catches every other row is too fine)
        const ks = [...new Set(hit.map(r => Math.round((ctr(r) - o) / p)))], span = Math.max(...ks) - Math.min(...ks) + 1, sc = ks.length - 0.35 * (span - ks.length);
        if (ks.length >= 4 && (!best || sc > best.sc)) best = {sc, p, o, hit, k0:Math.min(...ks), k1:Math.max(...ks)}; } }
    if (best){
      const {p, o, hit} = best, x0s = hit.map(r => r[2]).sort((a, b) => a - b), X0 = x0s[x0s.length >> 1], X1 = Math.max(...hit.map(r => r[3]));
      const th = hit.map(r => r[1] - r[0]).sort((a, b) => a - b)[hit.length >> 1];
      let k1 = best.k1; while (o + (k1 + 1) * p + th / 2 < H && k1 - best.k1 < 2) k1++;   // a line or two under the last one found
      // and upwards: where the lines above were lost in one big blob (a bright game behind the box glued them together)
      // or not found at all, the grid goes on up — it stops at a real line of another size (the job names, the REQ block)
      let k0 = best.k0;
      while (!noUp && best.k0 - k0 < 4){ const c = o + (k0 - 1) * p; if (c - th / 2 < 0) break;
        const there = rows.filter(r => r[0] < c + th / 2 && r[1] > c - th / 2);
        if (there.some(r => r[1] - r[0] <= mh * 1.5)) break; k0--; }
      const top = o + k0 * p - p * 0.5, out = rows.filter(r => ctr(r) < top && r[1] - r[0] <= mh * 2.5);
      const used = new Set();
      for (let k = k0; k <= k1; k++){ const c = o + k * p; let r = hit.find(q => Math.abs(ctr(q) - c) < p * 0.16);
        // off the grid but a real, somewhat taller line there (the item name): read that one, not an empty step
        if (!r) r = rows.filter(q => !used.has(q) && !hit.includes(q) && Math.abs(ctr(q) - c) < p * 0.5 && q[1] - q[0] >= th * 1.15 && q[1] - q[0] <= th * 1.7 && q[3] - q[2] > (X1 - X0) * 0.3).sort((a, b) => Math.abs(ctr(a) - c) - Math.abs(ctr(b) - c))[0];
        if (r && used.has(r)) continue; if (r) used.add(r);
        out.push(r ? r.slice() : [Math.round(c - th / 2), Math.round(c + th / 2), X0, X1]); }
      return out;
    }
  }
  return rows;
}
async function paddleTip(src, mask, o){
  const k = mask.width / src.width, md = mask.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, mask.width, mask.height).data, MW = mask.width;
  const lines = [], rows = tipGrid(paddleRows(mask, o), mask.height, o && o.raise); window.__pdLast = {mask, rows, src};
  for (const [a, b, x0, x1] of rows){
    if (x1 <= x0) continue;
    const h = b - a, pad = h * 0.3;
    // little room on the right: the stat window behind the box shows through right after a value ("Magic Def.: +7" over
    // the window's "151" was read "+751"); the mask has only the tooltip's own white text, so its right edge is the line's end
    const sx = Math.max(0, (x0 - h * 0.4) / k), sy = Math.max(0, (a - pad) / k), sw = Math.min(src.width - sx, (x1 - x0 + h * 0.6) / k), sh = Math.min(src.height - sy, (h + 2 * pad) / k);
    if (sw < 4 || sh < 4) continue;
    const r = document.createElement("canvas"); r.width = Math.max(1, Math.round(sw * 4)); r.height = Math.max(1, Math.round(sh * 4));
    const rx = r.getContext("2d"); rx.imageSmoothingQuality = "high"; rx.drawImage(src, sx, sy, sw, sh, 0, 0, r.width, r.height);
    const t = await paddleLine(r); if (t) lines.push(t.replace(/^[·•*+\-\s]+/, ""));
  }
  return lines.join("\n");
}
/* the Tesseract call format: {png, psm, wl} → {ok, text} */
/* single stat cells (psm 7/8/13: short numbers like "76" or "52 - 70") are read much better by the game-trained
   Tesseract model than by PaddleOCR, which drops digits on such short lines — that one runs next to it, loaded the first
   time a cell is read (the item tooltips stay with PaddleOCR) */
// one worker per model: "mscwp" (phone-trained, the value cells) and "mscw" for the name, whose letters the phone model
// (trained on one character's cells) turns into digits ("Thranduil" → "1hr304uyil")
const PD = {};
const pdModel = m => m || window.__pdModel || "mscwp";
function pdTessWorker(m){
  const k = pdModel(m), s = PD[k] = PD[k] || {tess:null, w:null, ok:false};
  if (s.tess) return s.tess;
  s.tess = new Promise((ok, no) => {
    let w; try { w = s.w = new Worker(OCR_BASE + "tworker.js?m=" + k); } catch(e){ return no(e); }
    const wait = new Map(); let n = 0;
    const call = msg => new Promise((a, b) => { const id = ++n; wait.set(id, {a, b}); w.postMessage(Object.assign({id}, msg)); });
    w.onmessage = e => { const p = wait.get(e.data.id); if (p){ wait.delete(e.data.id); e.data.ok ? p.a(e.data) : p.b(new Error(e.data.err)); } };
    w.onerror = e => { const err = new Error("worker: " + (e.message || "failed")); wait.forEach(p => p.b(err)); wait.clear(); no(err); };
    call({init:true}).then(() => { s.ok = true; ok(call); }, no); setTimeout(() => no(new Error("worker timeout")), 60000);
  }).catch(e => { s.tess = null; throw e; });
  return s.tess;
}
async function paddleMain(d){
  if (d.psm === 7 || d.psm === 8 || d.psm === 13){ let tm = 0;
    // a reader that hangs (starting up, or on one cell) would block every read after it: give up after a few seconds,
    // start a fresh one, and read this cell with PaddleOCR instead
    const s = () => PD[pdModel(d.model)] || {};
    try { return await Promise.race([pdTessWorker(d.model).then(call => call(d)), new Promise((_, no) => { tm = setTimeout(() => no(new Error("stuck")), s().ok ? 5000 : 15000); })]); }
    catch(e){ if (e && e.message === "stuck"){ const st = s(); try { st.w && st.w.terminate(); } catch(x){} st.w = null; st.tess = null; st.ok = false; } }
    finally { clearTimeout(tm); } }
  const bmp = await createImageBitmap(new Blob([d.png], {type:"image/png"}));
  const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height; c.getContext("2d").drawImage(bmp, 0, 0);
  return {ok:true, text: await paddleText(c, d.psm || 6, d.wl || "")};
}
window.__pd = {rows: (c, o) => paddleRows(c, o), line: (c, wl) => paddleLine(c, wl), tip: (s, m, o) => paddleTip(s, m, o), start: () => paddleStart()};
