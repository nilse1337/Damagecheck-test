/* ---------- statrec: the phone stat-window reader built around a trained model (Niels 23 Dec: "train it like a real model")
   1. statFit: find the CHARACTER STAT window by fitting its fixed layout (STAT_TPL, the window never changes shape, only
      size and angle) to the coloured label columns: a coarse search over size and place, then the 4 corners moved one by
      one (perspective) until the labels sit on pink / khaki / blue and the value fields on light grey.
   2. statStrips: every value field cut out straight (perspective undone), grey, 32 px tall.
   3. statRecRead: the stat-cell model (ocr/statrec.onnx, a small CRNN trained on the debug scans, src/train/statrec/)
      reads every strip in one go on ONNX Runtime Web (the same runtime as the PaddleOCR reader). ---------- */
// value fields in layout units (736 × 556, the clean window at 2.03× game pixels); label rows come from STAT_TPL
const SR_FIELDS = (() => { const f = {}, P = ["name","job","level","hp","mp","exp","fame"], K = ["str","dex","int","luk"],
    B = ["attack","wdef","magic","mdef","accuracy","evasion","critRate","critDamage","speed","jump"];
  P.forEach((k, i) => { const t = STAT_TPL.pink[i]; f[k] = [113, t[1] - 1, 357, t[3] + 1]; });
  K.forEach((k, i) => { const t = STAT_TPL.kh[i]; f[k] = [113, t[1] - 1, 300, t[3] + 1]; });
  B.forEach((k, i) => { const t = STAT_TPL.blue[i]; f[k] = [511, t[1] - 1, 724, t[3] + 1]; });
  const j = f.job; f.job1 = [j[0], j[1], j[2], j[1] + 31]; f.job2 = [j[0], j[1] + 28, 300, j[3]]; delete f.job;
  return f; })();
const SR_BLUE = ["attack","wdef","magic","mdef","accuracy","evasion","critRate","critDamage","speed","jump"];
// colour class of a pixel: 1 pink label, 2 khaki label, 3 blue label, 4 light value field, 0 anything else
function srClassMap(c, W){
  const k = W / c.width, w = Math.max(1, Math.round(c.width * k)), h = Math.max(1, Math.round(c.height * k));
  const t = document.createElement("canvas"); t.width = w; t.height = h; const x = t.getContext("2d", {willReadFrequently:true});
  x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h);
  const lum = new Uint8Array(w * h); for (let p = 0, i = 0; p < w * h; p++, i += 4) lum[p] = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) | 0;
  const hs = new Uint32Array(256); lum.forEach(v => hs[v]++); let acc = 0, p95 = 255; for (let v = 255; v >= 0; v--){ acc += hs[v]; if (acc >= w * h * 0.05){ p95 = v; break; } }
  const light = Math.max(120, p95 * 0.78);
  for (let p = 0, i = 0; p < w * h; p++, i += 4){ const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    let hue = 0; if (mx > mn){ hue = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; hue *= 60; if (hue < 0) hue += 360; }
    let cl = 0;
    if (sat > 0.22 && mx > 70 && (hue >= 300 || hue < 8)) cl = 1;
    else if (sat > 0.16 && mx > 90 && hue >= 42 && hue < 80) cl = 2;
    else if (sat > 0.2 && mx > 70 && hue >= 185 && hue < 235) cl = 3;
    else if (lum[p] >= light && sat < 0.2) cl = 4;
    m[p] = cl; }
  // the screen's dot pattern (moiré) gives scattered pink / khaki specks: keep a class only where most of its 3×3 block agrees
  const m2 = new Uint8Array(w * h), cnt = new Uint8Array(6);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++){ cnt.fill(0);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) cnt[m[(y + dy) * w + x + dx]]++;
    const v = m[y * w + x]; m2[y * w + x] = v && cnt[v] >= 5 ? v : 0; }
  return {m:m2, w, h, k};
}
// integral image of one class
function srIntegral(M, cl){ const {m, w, h} = M, I = new Int32Array((w + 1) * (h + 1));   // (class 5: any label colour)
  for (let y = 0; y < h; y++){ let row = 0; for (let x = 0; x < w; x++){ const v = m[y * w + x]; row += (cl === 5 ? v >= 1 && v <= 3 : v === cl) ? 1 : 0; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } } return I; }
const srFrac = (I, w, h, x0, y0, x1, y1) => { x0 = Math.max(0, Math.min(w, Math.round(x0))); x1 = Math.max(0, Math.min(w, Math.round(x1))); y0 = Math.max(0, Math.min(h, Math.round(y0))); y1 = Math.max(0, Math.min(h, Math.round(y1)));
  const a = (x1 - x0) * (y1 - y0); if (a <= 0) return 0; const W = w + 1; return (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / a; };
// rectangles that must show their colour (+) or must not (−), in layout units
const SR_RECTS = (() => { const R = [], ins = (r, f) => { const dx = (r[2] - r[0]) * f, dy = (r[3] - r[1]) * f; return [r[0] + dx, r[1] + dy, r[2] - dx, r[3] - dy]; };
  [["pink", 1], ["kh", 2], ["blue", 3]].forEach(([g, cl]) => STAT_TPL[g].forEach((t, i, a) => { R.push({r:[t[0] + 4, t[1] + 3, t[2] - 4, t[3] - 3], cl, w:1});
    R.push({r:[t[0] - 9, t[1] + 4, t[0] - 3, t[3] - 4], cl:5, w:-0.7}, {r:[t[2] + 3, t[1] + 4, t[2] + 8, t[3] - 4], cl:5, w:-0.7});   // just left and right of a label: no label colour
  }));
  // a value field is never label-coloured (this pins the columns sideways)
  for (const [k, f] of Object.entries(SR_FIELDS)) if (k !== "job2") R.push({r:ins(f, 0.1), cl:5, w:-0.5});
  return R; })();
// the fine fit also needs the rows exact: the light gaps between labels, and nothing label-coloured above / below a column
const SR_FINE = SR_RECTS.concat(...[["pink", 1], ["kh", 2], ["blue", 3]].map(([g, cl]) => { const a = STAT_TPL[g], R = [];
  const f = a[0], l = a[a.length - 1]; R.push({r:[f[0] + 12, f[1] - 9, f[2] - 12, f[1] - 3], cl:5, w:-0.8}, {r:[l[0] + 12, l[3] + 3, l[2] - 12, l[3] + 9], cl:5, w:-0.8});
  return R; }));
// the coarse search (a small copy, where the thin sides of a label are a pixel wide and blur away): the labels, the value
// fields, and a wide band above and below every column so the rows can't be squeezed or stretched to fit
const SR_COARSE = SR_RECTS.filter(q => q.w !== -0.7).concat(...[["pink", 1], ["kh", 2], ["blue", 3]].map(([g]) => { const a = STAT_TPL[g], f = a[0], l = a[a.length - 1];
  return [{r:[f[0] + 12, f[1] - 15, f[2] - 12, f[1] - 3], cl:5, w:-1.5}, {r:[l[0] + 12, l[3] + 3, l[2] - 12, l[3] + 15], cl:5, w:-1.5}]; }));
// the coarse search only needs the three label columns and their value columns
function srScoreAxis(Is, w, h, sx, sy, tx, ty, rects){ let s = 0, n = 0;
  for (const q of rects){ const r = q.r, f = srFrac(Is[q.cl], w, h, tx + r[0] * sx, ty + r[1] * sy, tx + r[2] * sx, ty + r[3] * sy); s += q.w > 0 ? q.w * f : q.w * f; n += Math.abs(q.w); }
  return s / n; }
// a homography from the layout's 4 corners to 4 picture points
function srHomog(src, dst){
  const A = [], B = []; for (let i = 0; i < 4; i++){ const [x, y] = src[i], [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v); }
  const n = 8, M = A.map((r, i) => r.concat([B[i]]));
  for (let c = 0; c < n; c++){ let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-12) return null; for (let r = 0; r < n; r++) if (r !== c){ const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } }
  const h = M.map((r, i) => r[n] / r[i]); h.push(1); return h; }
const srMap = (H, x, y) => { const z = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z]; };
const SR_CORN = [[0, 0], [736, 0], [736, 556], [0, 556]];
// sampled score for a perspective fit (points spread over every rectangle)
function srScoreH(M, H, rects){ const {m, w, h} = M; let s = 0, n = 0;
  for (const q of rects){ const r = q.r; let hit = 0, tot = 0;
    for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++){ const [x, y] = srMap(H, r[0] + (r[2] - r[0]) * (a + 0.5) / 5, r[1] + (r[3] - r[1]) * (b + 0.5) / 3);
      const xi = Math.round(x), yi = Math.round(y); tot++; if (xi >= 0 && yi >= 0 && xi < w && yi < h){ const v = m[yi * w + xi]; if (q.cl === 5 ? v >= 1 && v <= 3 : v === q.cl) hit++; } }
    s += q.w * hit / tot; n += Math.abs(q.w); }
  return s / n; }
function statFit(c, opt){
  opt = opt || {};
  // 1) coarse: size, aspect and place, axis-aligned, on a small copy
  const M1 = srClassMap(c, 160), I1 = [null, 1, 2, 3, 4, 5].map(cl => cl && srIntegral(M1, cl));
  let best = {s:-9};
  const smin = M1.w * 0.3 / 736, m0 = 0.15, m1 = 0.6, smax = M1.w * 1.08 / 736;
  for (let sx = smin; sx <= smax; sx *= 1.05) for (const a of [0.88, 0.94, 1, 1.06, 1.12]){ const sy = sx * a;
    for (let ty = -556 * sy * m0; ty <= M1.h - 556 * sy * m1; ty += 2) for (let tx = -736 * sx * m0; tx <= M1.w - 736 * sx * m1; tx += 2){
      const s = srScoreAxis(I1, M1.w, M1.h, sx, sy, tx, ty, SR_COARSE); if (s > best.s) best = {s, sx, sy, tx, ty}; } }
  // finer, with every label, gap and field
  { const b0 = best; best = {s:-9};
    for (let sx = b0.sx * 0.94; sx <= b0.sx * 1.06; sx *= 1.01) for (let a = 0.96; a <= 1.04; a += 0.02){ const sy = sx * (b0.sy / b0.sx) * a;
      for (let ty = b0.ty - 4; ty <= b0.ty + 4; ty += 0.5) for (let tx = b0.tx - 4; tx <= b0.tx + 4; tx += 0.5){
        const s = srScoreAxis(I1, M1.w, M1.h, sx, sy, tx, ty, SR_COARSE); if (s > best.s) best = {s, sx, sy, tx, ty}; } } }
  if (!(best.s > 0.1)) return null;
  if (opt.coarse){ const k = 1 / M1.k, P0 = SR_CORN.map(([x, y]) => [(best.tx + x * best.sx) * k, (best.ty + y * best.sy) * k]); return {H:srHomog(SR_CORN, P0), corners:P0, score:best.s, coarse:best.s}; }
  // 2) the same, exact, on a bigger copy (rows and gaps show there)
  const M2 = srClassMap(c, Math.min(c.width, 360)), f = M2.w / M1.w, I2 = [null, 1, 2, 3, 4, 5].map(cl => cl && srIntegral(M2, cl));
  { const b0 = {sx:best.sx * f, sy:best.sy * f, tx:best.tx * f, ty:best.ty * f}; let b1 = {s:-9};
    for (let sx = b0.sx * 0.97; sx <= b0.sx * 1.03; sx *= 1.005) for (let a = 0.97; a <= 1.031; a += 0.01){ const sy = sx * (b0.sy / b0.sx) * a;
      for (let ty = b0.ty - f * 1.5; ty <= b0.ty + f * 1.5; ty += 1) for (let tx = b0.tx - f * 1.5; tx <= b0.tx + f * 1.5; tx += 1){
        const s = srScoreAxis(I2, M2.w, M2.h, sx, sy, tx, ty, SR_FINE); if (s > b1.s) b1 = {s, sx, sy, tx, ty}; } }
    best = {s:best.s, sx:b1.sx / f, sy:b1.sy / f, tx:b1.tx / f, ty:b1.ty / f}; }
  // 3) perspective: move each corner while the score goes up
  // (each pixel a corner moves away from the straight fit costs a little: a flat score mustn't let the corners wander)
  const P0 = SR_CORN.map(([x, y]) => [(best.tx + x * best.sx) * f, (best.ty + y * best.sy) * f]), Wd = 736 * best.sx * f;
  const reg = Q => Q.reduce((a, q, i) => a + Math.hypot(q[0] - P0[i][0], q[1] - P0[i][1]), 0) / Wd * 0.25;
  let P = P0.map(p => p.slice()), H = srHomog(SR_CORN, P), cur = srScoreH(M2, H, SR_FINE);
  for (let step = 1; step >= 0.25; step /= 2){ let moved = true, it = 0;
    while (moved && it++ < 12){ moved = false;
      for (let i = 0; i < 4; i++) for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]){ const Q = P.map(p => p.slice()); Q[i][0] += dx * step; Q[i][1] += dy * step;
        const H2 = srHomog(SR_CORN, Q); if (!H2) continue; const s2 = srScoreH(M2, H2, SR_FINE) - reg(Q); if (s2 > cur + 1e-4){ P = Q; H = H2; cur = s2; moved = true; } } } }
  // 4) each column on its own, sideways: on some photos the DETAIL panel (blue) or a column sits a few units off the
  //    straight fit (12 Dec photos: the blue values were cut 20-30 units too far right). The label's own sides decide
  const colDx = {};
  for (const [g, cl] of [["pink", 1], ["kh", 2], ["blue", 3]]){ let bd = 0, bs = -9;
    for (let dx = -30; dx <= 30; dx += 1){ let s = 0;
      for (const t of STAT_TPL[g]){ const ys = [t[1] + (t[3] - t[1]) * 0.3, t[1] + (t[3] - t[1]) * 0.7];
        for (const y of ys){ const hit = (x, c5) => { const [u, v] = srMap(H, x + dx, y), xi = Math.round(u), yi = Math.round(v); if (xi < 0 || yi < 0 || xi >= M2.w || yi >= M2.h) return 0; const q = M2.m[yi * M2.w + xi]; return c5 ? (q >= 1 && q <= 3 ? 1 : 0) : (q === cl ? 1 : 0); };
          for (let x = t[0] + 4; x <= t[2] - 4; x += 6) s += hit(x, false) / 16;
          for (let x = t[2] + 3; x <= t[2] + 15; x += 3) s -= hit(x, true) * 0.25;
          for (let x = t[0] - 15; x <= t[0] - 3; x += 3) s -= hit(x, true) * 0.25; } }
      s -= Math.abs(dx) * 0.004 * STAT_TPL[g].length; if (s > bs){ bs = s; bd = dx; } }
    colDx[g] = bd; }
  colDx.kh = colDx.pink;   // khaki sits in the same panel as pink, and its pale labels can vanish in the colour map: it follows pink
  const k = 1 / M2.k; P = P.map(([x, y]) => [x * k, y * k]);
  return {H:srHomog(SR_CORN, P), corners:P, score:cur, coarse:best.s, colDx};
}
// every value field cut out straight: grey, 32 px tall, the text about 22 px
function statStrips(c, fit){
  const g = c.getContext("2d", {willReadFrequently:true}), D = g.getImageData(0, 0, c.width, c.height).data, W0 = c.width, H0 = c.height, out = {};
  const col = k => ["str","dex","int","luk"].includes(k) ? "kh" : SR_BLUE.includes(k) ? "blue" : "pink";
  for (const [k, r0] of Object.entries(SR_FIELDS)){
    const d = (fit.colDx && fit.colDx[col(k)]) || 0, r = [r0[0] + d, r0[1], r0[2] + d, r0[3]];
    const hh = 32, ww = Math.max(8, Math.round((r[2] - r[0]) / (r[3] - r[1]) * hh)), o = document.createElement("canvas"); o.width = ww; o.height = hh;
    const ox = o.getContext("2d"), id = ox.createImageData(ww, hh), od = id.data;
    // pixel size in the picture of one strip pixel: average a few picture pixels when the photo is much bigger (no moiré)
    const [ax, ay] = srMap(fit.H, r[0], r[1]), [bx, by] = srMap(fit.H, r[0], r[3]), sc = Math.hypot(bx - ax, by - ay) / hh, ss = sc > 1.6 ? 2 : 1;
    for (let v = 0; v < hh; v++) for (let u = 0; u < ww; u++){ let acc = 0, n = 0;
      for (let a = 0; a < ss; a++) for (let b = 0; b < ss; b++){
        const [x, y] = srMap(fit.H, r[0] + (u + (a + 0.5) / ss) * (r[2] - r[0]) / ww, r[1] + (v + (b + 0.5) / ss) * (r[3] - r[1]) / hh);
        const x0 = Math.floor(x - 0.5), y0 = Math.floor(y - 0.5), fx = x - 0.5 - x0, fy = y - 0.5 - y0;
        const px = (xx, yy) => { xx = Math.max(0, Math.min(W0 - 1, xx)); yy = Math.max(0, Math.min(H0 - 1, yy)); const i = (yy * W0 + xx) * 4; return D[i] * 0.3 + D[i + 1] * 0.59 + D[i + 2] * 0.11; };
        acc += (px(x0, y0) * (1 - fx) + px(x0 + 1, y0) * fx) * (1 - fy) + (px(x0, y0 + 1) * (1 - fx) + px(x0 + 1, y0 + 1) * fx) * fy; n++; }
      const l = acc / n, i = (v * ww + u) * 4; od[i] = od[i + 1] = od[i + 2] = l; od[i + 3] = 255; }
    ox.putImageData(id, 0, 0); out[k] = o; }
  return out;
}
/* can this photo be read at all? "bright" (the numbers washed out), "blur" or null (fine, or the window wasn't found). Measured on the
   value strips, so size and tilt don't matter: the paper's brightness, how dark the ink is on it, how hard the letters' edges are.
   Limits from 124 debug photos (24 Dec): the blurry ones score up to 0.46, the 42 hand-checked readable ones from 0.6 */
function statFault(c, w){   // w: the window as the camera just found it (photoWindow): its value fields, without the slow statFit
  const nums = (c, fit) => Object.entries(statStrips(c, fit)).filter(([k]) => k !== "name" && k !== "job1" && k !== "job2").map(q => q[1]);
  let S = w && w.at ? nums(w.canvas, w.at) : w && w.cells.filter(q => q[0] === 4).slice(2).map(([, x0, y0, x1, y1]) => { const o = document.createElement("canvas"), h = Math.max(1, y1 - y0); o.width = Math.max(8, Math.round((x1 - x0) / h * 32)); o.height = 32;
    const g = o.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(w.canvas, x0, y0, x1 - x0, h, 0, 0, o.width, 32); return o; });
  if (!S || !S.length){ let fit = null; try { fit = statFit(c); } catch(e){} if (!fit || !(fit.score > 0)) return null;
    S = nums(c, fit); }
  const paper = [], ink = [], edge = [], pct = (a, q) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * q)];
  for (const s of S){
    const W = s.width, w = Math.min(W, 130), d = s.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, s.height).data, v = [], g = [];
    for (let y = 4; y < 28; y++) for (let x = 2; x < w; x++){ const i = (y * W + x) * 4; v.push(d[i]); if (x + 2 < w) g.push(Math.abs(d[i + 8] - d[i])); }
    const hi = pct(v, 0.9), con = hi - pct(v, 0.02); paper.push(hi); ink.push(con); edge.push(pct(g, 0.98) / Math.max(15, con)); }
  const f = pct(paper, 0.5) >= 243 && pct(ink, 0.5) < 40 ? "bright" : pct(edge, 0.75) < 0.48 ? "blur" : null;
  return f && w && !w.at && w.cells.length ? statFault(c) : f;   // the camera's fields can sit a bit off on a tilted window: only the exact fit turns a photo down
}
/* where the window lies, by a trained model (ocr/paddle/statloc.onnx, src/train/statrec/loc.py; Niels 29 Dec: learn from the bad photos themselves,
   no rules): turned, seen from the side, partly out of focus. For 64 × 64 spots of the picture it says "this is the window, at this place of its
   layout"; the perspective is laid through all those spots (weighted least squares, the ones far off dropped). Once more on the part around the
   window, for the exact rows. {H: layout → picture, corners, ok: which part of the spots agrees} or null */
const STATLOC = {sess:null, ready:null};
function statLocStart(){
  return STATLOC.ready = STATLOC.ready || (async () => { await paddleStart(); const b = await (await fetch(PADDLE_BASE + "statloc.onnx")).arrayBuffer();
    STATLOC.sess = await window.ort.InferenceSession.create(b, {executionProviders:["wasm"], graphOptimizationLevel:"all"}); return true; })()
    .catch(e => { STATLOC.ready = null; console.warn("window model:", e && e.message || e); return false; });
}
// the perspective through points [x, y, u, v] by least squares (all about 1 in size)
function srHomogFit(P){
  const n = 8, A = Array.from({length:n}, () => new Float64Array(n + 1));
  for (const [x, y, u, v] of P) for (const r of [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]) for (let i = 0; i < n; i++) for (let j = 0; j <= n; j++) A[i][j] += r[i] * r[j];
  for (let c = 0; c < n; c++){ let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; if (Math.abs(A[c][c]) < 1e-9) return null;
    for (let r = 0; r < n; r++) if (r !== c){ const f = A[r][c] / A[c][c]; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k]; } }
  return [...A.map((r, i) => r[n] / r[i]), 1];
}
async function statLocOnce(c){   // → {H: layout → pixels of c, ok}
  const S = 256, k = Math.min(1, S / Math.max(c.width, c.height)), t = shrinkCanvas(c, 0, 0, c.width, c.height, S), d = t.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, t.width, t.height).data, f = new Float32Array(3 * S * S).fill(-1);
  for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) for (let q = 0; q < 3; q++) f[(q * S + y) * S + x] = d[(y * t.width + x) * 4 + q] / 127.5 - 1;
  const {y} = await STATLOC.sess.run({x:new window.ort.Tensor("float32", f, [1, 3, S, S])}), G = y.dims[3], o = y.data, N = G * G, all = [];
  for (let i = 0; i < N; i++) if (o[2 * N + i] > 0) all.push([o[i], o[N + i], (i % G + 0.5) / G, (((i / G) | 0) + 0.5) / G]);
  if (all.length < 40) return null;
  const err = (H, [x, y, u, v]) => { const [a, b] = srMap(H, x, y); return Math.hypot(a - u, b - v) * G; };
  let P = all, H = null; for (let n = 0; n < 6; n++){ H = srHomogFit(P); if (!H) return null; const e = all.map(p => err(H, p)), lim = Math.max(0.5, e.slice().sort((a, b) => a - b)[e.length >> 1] * 2.5); P = all.filter((p, i) => e[i] < lim); if (P.length < 30) return null; }
  const HH = srHomog(SR_CORN, SR_CORN.map(([X, Y]) => srMap(H, X / 736, Y / 556).map(v => v * S / k)));
  // how much of each side of the window is really there: a part behind something, or past the edge of the screen, is no window to the model
  const Q = SR_CORN.map(([X, Y]) => [X / 736, Y / 556]), I = srHomog(Q.map(([a, b]) => srMap(H, a, b)), Q), n = {l:[0, 0], r:[0, 0], t:[0, 0], b:[0, 0]};
  for (let i = 0; I && i < N; i++){ const [a, b] = srMap(I, (i % G + 0.5) / G, (((i / G) | 0) + 0.5) / G), at = o[2 * N + i] > 0; if (a < 0.03 || a > 0.97 || b < 0.05 || b > 0.95 || a > 0.47 && b < 0.26) continue;
    for (const [k, on] of [["l", a < 0.3], ["r", a > 0.7], ["t", b < 0.3], ["b", b > 0.7]]) if (on){ n[k][0] += at; n[k][1]++; } }
  return HH && {H:HH, ok:all.filter(p => err(H, p) < 1).length / all.length, seen:Object.fromEntries(Object.entries(n).map(([k, [a, b]]) => [k, b ? a / b : 1]))};
}
async function statLoc(c){
  if (!STATLOC.sess && !(await statLocStart())) return null;
  let r = await statLocOnce(c), corners = r && SR_CORN.map(([X, Y]) => srMap(r.H, X, Y));
  // a second look at the window cut out straight by the first: there it sees the rows exactly
  if (r){ const s = straightOn(c, (x, y) => srMap(r.H, x, y), 0.8), q = await statLocOnce(s); if (!q) return null;
    corners = SR_CORN.map(([X, Y]) => { const [u, v] = srMap(q.H, X, Y); return srMap(r.H, u / s.__S - s.__M, v / s.__S - s.__M); }); r = {H:srHomog(SR_CORN, corners), ok:q.ok, seen:q.seen}; }
  return r && r.H ? Object.assign(r, {corners}) : null;
}
/* why the window in this picture can't be read, from the 4 corners the model sees (also those outside the picture): [what is wrong, what to do] or null.
   Angles: a bit past the worst photos that still read well (163 real ones: sides 1.8, top/bottom 1.5, width 0.72, turned 29 degrees) */
const statOut = (at, W, H) => { const xs = at.corners.map(p => p[0] / W), ys = at.corners.map(p => p[1] / H);   // the sides past the edge of the picture
  return [["left side", -Math.min(...xs), "to the left"], ["right side", Math.max(...xs) - 1, "to the right"], ["top", -Math.min(...ys), "up"], ["bottom", Math.max(...ys) - 1, "down"]].filter(s => s[1] > 0.05); };
function statWhy(at, W, H){
  const c = at.corners, d = (i, j) => Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1]), [l, r, t, b] = [d(0, 3), d(1, 2), d(0, 1), d(3, 2)];
  const out = statOut(at, W, H), has = s => out.some(o => o[0] === s);
  if (has("left side") && has("right side") || has("top") && has("bottom")) return ["Too close: the window doesn't fit in the box", "Move your phone back a little."];
  if (out.length) return [`The ${out.map(o => o[0]).join(" and ")} of the window ${out.length > 1 ? "are" : "is"} outside the box`, `Move your phone ${out.map(o => o[2]).join(" and ")}, or back a little.`];
  // whole windows: every side seen for 0.79 or more (104 photos), a quarter covered: mostly under 0.7
  const gone = [["l", "left side"], ["r", "right side"], ["t", "top"], ["b", "bottom"]].filter(([k]) => at.seen[k] < 0.78);
  if (gone.length) return [`Can't see the ${gone.map(g => g[1]).join(" and ")} of the window`, gone.length === 1 && gone[0][0] === "r" ? "Click DETAIL in the game to open it, and make sure nothing is in front of it." : "Move the window so all of it is on your screen, with nothing in front of it."];
  const bad = at.ok < 0.65, k = bad ? 1.4 : 2.1;   // hardly found: then a smaller angle is already the reason
  const side = l > r * k ? ["left", "right"] : r > l * k ? ["right", "left"] : null, high = t > b * k * 0.86 ? ["high", "down"] : b > t * k * 0.86 ? ["low", "up"] : null, wide = (t + b) / (l + r) / (736 / 556);
  if (side) return [`Too far to the ${side[0]} of the window`, `Move your phone to the ${side[1]}, straight in front of it.`];
  if (high) return [`Your phone is too ${high[0]}`, `Move it ${high[1]}, straight in front of the window.`];
  if (wide < 0.6 || wide > 1.7) return ["The angle is too steep", "Hold your phone flat, straight in front of the window."];
  if (Math.abs(Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0])) > (bad ? 0.5 : 0.7)) return ["The window is turned too far", "Turn your phone until the window is level."];
  return bad ? ["Can't see the whole window", "Hold your phone straight in front of it, with nothing covering it."] : null;
}
/* the stat-cell model: ocr/paddle/statrec.onnx, loaded once the mobile scanner's ONNX runtime is there */
const STATREC = {sess:null, ready:null, alpha:"0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ()+-/%.,' "};
function statRecStart(){
  if (STATREC.ready) return STATREC.ready;
  STATREC.ready = (async () => { await paddleStart(); const b = await (await fetch(PADDLE_BASE + "statrec.onnx")).arrayBuffer();
    STATREC.sess = await window.ort.InferenceSession.create(b, {executionProviders:["wasm"], graphOptimizationLevel:"all"}); return true; })()
    .catch(e => { STATREC.ready = null; console.warn("stat model:", e && e.message || e); return false; });
  return STATREC.ready;
}
// strips → text + how sure (the lowest letter probability), all fields in one run
async function statRecRun(strips){
  const ks = Object.keys(strips), H = 32, W = 256, f = new Float32Array(ks.length * H * W);
  ks.forEach((k, n) => { const c = strips[k], w = Math.min(W, c.width), d = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, c.width, H).data;
    const hist = new Uint32Array(256); for (let i = 0; i < d.length; i += 4) hist[d[i]]++;
    const pct = q => { let a = 0, t = q * c.width * H; for (let v = 0; v < 256; v++){ a += hist[v]; if (a >= t) return v; } return 255; };
    const lo = pct(0.02), hi = pct(0.98), sc = 1 / Math.max(8, hi - lo), o = n * H * W;
    let edge = 0; for (let y = 0; y < H; y++) for (let x = c.width - 3; x < c.width; x++) edge += d[(y * c.width + x) * 4]; edge /= 3 * H;
    const nv = v => Math.min(1, Math.max(0, (v - lo) * sc)) * 2 - 1, pad = nv(edge);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) f[o + y * W + x] = x < w ? nv(d[(y * c.width + x) * 4]) : pad; });
  const ort = window.ort, out = await STATREC.sess.run({x: new ort.Tensor("float32", f, [ks.length, 1, H, W])}), y = out.y, [B, T, C] = y.dims, v = y.data, res = {};
  for (let b = 0; b < B; b++){ let s = "", prev = 0, conf = 1;
    for (let t = 0; t < T; t++){ let bi = 0, bv = -1e9; const o = (b * T + t) * C; for (let k = 0; k < C; k++) if (v[o + k] > bv){ bv = v[o + k]; bi = k; }
      if (bi && bi !== prev){ s += STATREC.alpha[bi - 1]; conf = Math.min(conf, Math.exp(bv)); } prev = bi; }
    res[ks[b]] = {t:s, p:conf}; }
  return res;
}
// the whole stat window from one photo: {values, name, job, txt, p (per field), fit} or null
async function statRecRead(c){
  if (!(await statRecStart())) return null;
  let fit = await statLoc(c); if (fit) fit.score = fit.ok;
  else fit = statFit(c); if (!fit || fit.score < SR_FIT){ const f2 = statFit(evenWhite(c)); if (f2 && !(fit && fit.score >= f2.score)) fit = f2; }   // a tinted picture: the labels on evened colours
  if (!fit) return null;
  const R = await statRecRun(statStrips(c, fit)), values = {}, p = {}, txt = {}, tp = {};
  for (const [k, r] of Object.entries(R)){ txt[k] = r.t; tp[k] = r.p; if (k === "name" || k === "job1" || k === "job2") continue;
    const o = {}; statCellVals(k, r.t, o); for (const [kk, vv] of Object.entries(o)){ values[kk] = vv; p[kk] = r.p; } }
  const job = jobFromText([R.job1 && R.job1.t, R.job2 && R.job2.t].filter(Boolean).join("\n"));
  return {values, p, txt, tp, name:(R.name ? R.name.t : "").replace(/[^A-Za-z0-9]/g, ""), pName:R.name ? R.name.p : 0, job, pJob:Math.min(R.job1 ? R.job1.p : 0, R.job2 ? R.job2.p : 1), fit, fitScore:fit.score, fitCoarse:fit.coarse};
}
// the cell reader's result + the model's: a model read it is sure of wins; a less sure one only fills a gap (nothing read, or
// something impossible: a bracket that doesn't add up, HP above max). Name and job stay the cell reader's (a single name by
// the model isn't good enough, two photos that agree are: nameRecPick)
const SR_HI = 0.8, SR_LO = 0.3, SR_FIT = 0.14;
// the name the model read exactly alike in two photos or more: on the 12 scans of three photos always right, or no two alike (29 Dec: it does read
// the "j" of Tijgertje123, which the cell reader makes an "i")
function nameRecPick(names){ return names.find((n, i) => n && names.indexOf(n) !== i) || ""; }
// the fields where the merge below takes the model's read whatever the cell reader says
function statRecSure(r){
  if (!r || !r.fit.ok) return new Set();
  const v = r.values, ok = Object.keys(SR_FIELDS).filter(k => (CELL_KEYS[k] || [k]).every(q => v[q] === undefined ? /B(ase|onus)$/.test(q) : r.p[q] >= SR_LO) && !(v[k + "Base"] + v[k + "Bonus"] !== v[k] && v[k + "Base"] !== undefined));
  if (r.pName >= 0.6 && r.name.length >= 3) ok.push("name"); if (r.pJob >= 0.5 && r.job) ok.push("job");
  return new Set(ok);
}
function statRecMerge(old, r){
  if (!r || !r.values || !(r.fitScore >= SR_FIT)) return old;   // a poor layout fit: the strips may be cut in the wrong place
  const base = old || {values:{}, name:"", job:null, txt:{}, cells:{}, canvas:null, ang:0}, v = Object.assign({}, base.values), from = {};
  const odd = (v, k) => v[k] === undefined || (v[k + "Base"] !== undefined && v[k + "Bonus"] !== undefined && v[k + "Base"] + v[k + "Bonus"] !== v[k])
    || ((k === "hp" || k === "mp") && v["max" + k[0].toUpperCase() + k.slice(1)] !== undefined && v[k] > v["max" + k[0].toUpperCase() + k.slice(1)]);
  // the window model found the window: every number has its own field, and of about 800 numbers the model gave 0.3 or more one was wrong (45 bad photos)
  const at = r.fit.ok, hi = at ? SR_LO : SR_HI;
  for (const k of Object.keys(r.values)){ const p = r.p[k] || 0; if (p >= hi || (p >= SR_LO && odd(v, k) && !odd(r.values, k))){ v[k] = r.values[k]; from[k] = 1; } }
  // "385 (343+42)": when the model took the total, its bracket comes with it (or the old bracket goes)
  for (const k of ["str","dex","int","luk"]) if (from[k] && !from[k + "Base"]){ delete v[k + "Base"]; delete v[k + "Bonus"]; }
  // the model is sure of a number without a bracket: the other reader's "(+24)" behind it was a speck
  for (const k of SR_BLUE) if (from[k] && !from[k + "Buff"]) delete v[k + "Buff"];
  if (!old && Object.keys(v).length < 6) return null;
  return Object.assign({}, base, {values:v, name:at && r.pName >= 0.6 && r.name.length >= 3 ? r.name : base.name, job:at && r.pJob >= 0.5 && r.job || base.job || (r.pJob >= SR_LO ? r.job : null), nameRec:r.pName >= SR_LO && r.name.length >= 3 ? r.name : "", txt:Object.assign({}, base.txt, {statrec:r.txt}), recFrom:Object.keys(from), canvas:base.canvas || null});
}
window.__statRec = {loc: c => statLoc(c), run: s => statRecStart().then(() => statRecRun(s)), fault: (c, w) => statFault(c, w), win: c => statWindow(c), read: c => statRecRead(c), dbg: (c, sx, sy, tx, ty) => { const M1 = srClassMap(c, 160), I1 = [null, 1, 2, 3, 4, 5].map(cl => cl && srIntegral(M1, cl)); return [M1.w, M1.h, srScoreAxis(I1, M1.w, M1.h, sx, sy, tx, ty, SR_RECTS), SR_RECTS.map(q => +srFrac(I1[q.cl], M1.w, M1.h, tx + q.r[0] * sx, ty + q.r[1] * sy, tx + q.r[2] * sx, ty + q.r[3] * sy).toFixed(2))]; }, cmap: (c, w) => srClassMap(c, w), fit: (c, o) => statFit(c, o), strips: (c, f) => statStrips(c, f), fields: SR_FIELDS};
