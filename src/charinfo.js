/* ---------- CHARACTER INFO window (double-click your character): level, job, fame, name and a cut-out of your character ---------- */
// at the game's own size the LEVEL / JOB / FAME / GUILD labels are 67×14 px, 19 px apart; everything else is measured from the LEVEL label
function findCharInfo(f){
  const W = f.width, H = f.height, px = f.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data;
  const pink = o => Math.abs(px[o]-203) < 30 && Math.abs(px[o+1]-79) < 30 && Math.abs(px[o+2]-130) < 30;
  const runs = [];
  for (let y = 0; y < H; y += 1){
    let x = 0;
    while (x < W){
      if (!pink((y*W + x)*4)){ x += 3; continue; }
      let a = x; while (a > 0 && pink((y*W + a - 1)*4)) a--;
      let z = x;   // white letters inside the label break the pink: allow short gaps
      for (;;){ let k = 1; while (k <= 12 && z + k < W && !pink((y*W + z + k)*4)) k++; if (k > 12 || z + k >= W) break; z += k; }
      if (z - a + 1 >= 40) runs.push({y, a, z});
      x = z + 3;
    }
  }
  // stack the runs into boxes (same left edge, next rows)
  const boxes = [];
  for (const r of runs){
    const b = boxes.find(b => Math.abs(b.a - r.a) <= 3 && Math.abs(b.z - r.z) <= 3 && r.y - b.y1 <= 3);
    if (b){ b.y1 = r.y; } else boxes.push({a:r.a, z:r.z, y0:r.y, y1:r.y});
  }
  const good = boxes.filter(b => b.y1 - b.y0 >= 8);
  for (const b of good){
    const w = b.z - b.a + 1, h = b.y1 - b.y0 + 1;
    const nx = good.filter(o => o !== b && Math.abs(o.a - b.a) <= 6 && o.y0 > b.y0 && o.y0 - b.y0 < 70).sort((p, q) => p.y0 - q.y0)[0];
    if (!nx) continue;
    const g = nx.y0 - b.y0; let sc = g / 19;   // label spacing gives the size
    const f3 = good.find(o => Math.abs(o.a - b.a) <= 6 && Math.abs(o.y0 - (b.y0 + 2*g)) <= 4); if (f3) sc = (f3.y0 - b.y0) / 38;
    if (Math.abs(w / sc - 67) > 9 || h / sc < 9 || h / sc > 18) continue;
    if (!good.some(o => Math.abs(o.a - b.a) <= 6 && Math.abs(o.y0 - (b.y0 + 2*g)) <= 3*sc)) continue;   // FAME under JOB
    if (good.some(o => Math.abs(o.a - b.a) <= 6 && Math.abs(o.z - b.z) <= 6 && Math.abs(o.y0 - (b.y0 - g)) <= 3*sc)) continue;       // must be the top one (LEVEL)
    // the light grey picture panel to the left
    let hit = 0, n = 0;
    for (const [dx, dy] of [[-100,10],[-100,40],[-20,40],[-20,60],[-110,70],[-15,10]]){ const x = Math.round(b.a + dx*sc), y = Math.round(b.y0 + dy*sc); if (x < 0 || y >= H) continue; n++;
      const o = (y*W + x)*4; if (Math.abs(px[o]-225) + Math.abs(px[o+1]-223) + Math.abs(px[o+2]-213) < 45) hit++; }
    if (n < 4 || hit < 3) continue;
    return {lx:b.a, ly:b.y0, sc, W, H, px};
  }
  return null;
}
// cut-out of the character: the picture panel without its background, name plate and guild emblem
/* only the outline is cut: whatever lies inside the character (dark eyes, background-coloured clothes) is kept.
   fg = 1 for character pixels; returns fg with every hole that the outside can't reach filled in */
function fillHoles(fg, w, h){
  const out = new Uint8Array(w * h), st = [];
  for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
  while (st.length){ const i = st.pop(); if (out[i] || fg[i]) continue; out[i] = 1; const x = i % w;
    if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (i >= w) st.push(i - w); if (i < (h - 1) * w) st.push(i + w); }
  const r = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) r[i] = out[i] ? 0 : 1; return r;
}
function charInfoPic(ci){
  const {lx, ly, sc, W, H, px} = ci, R = v => Math.round(v);
  const x0 = Math.max(0, R(lx - 120*sc)), x1 = Math.min(W - 1, R(lx - 8*sc)), y0 = Math.max(0, R(ly - 29*sc)), y1 = Math.min(H - 1, R(ly + 71*sc));
  const w = x1 - x0 + 1, h = y1 - y0 + 1, bg = new Uint8Array(w*h);
  const isBg = (x, y) => { const o = ((y0+y)*W + x0 + x)*4, r = px[o], g = px[o+1], b = px[o+2];
    if (Math.abs(r-225) + Math.abs(g-223) + Math.abs(b-213) < 30) return true;
    if (y < 11*sc && Math.min(r, g, b) > 228 && Math.max(r, g, b) - Math.min(r, g, b) < 14) return true;   // the light band on top
    return false; };
  const emb = (x, y) => x0 + x > lx - 44*sc && y0 + y < ly + 8*sc;   // guild emblem corner
  // flood the background in from the edges
  const st = [];
  for (let x = 0; x < w; x++){ st.push(x, 0, x, h-1); } for (let y = 0; y < h; y++){ st.push(0, y, w-1, y); }
  while (st.length){ const y = st.pop(), x = st.pop(); if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = y*w + x; if (bg[i]) continue;
    if (!isBg(x, y) && !emb(x, y)) continue; bg[i] = 1; st.push(x+1, y, x-1, y, x, y+1, x, y-1); }
  // keep the character: the biggest blob and whatever touches its box (pets, glow); drop frame lines and specks
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (emb(x, y)) bg[y*w + x] = 1;
  const lab = new Int32Array(w*h), comps = [];
  for (let i = 0; i < w*h; i++){ if (bg[i] || lab[i]) continue; const id = comps.length + 1, q = [i]; lab[i] = id; let n = 0, x0c = w, y0c = h, x1c = -1, y1c = -1;
    while (q.length){ const j = q.pop(), x = j % w, y = (j / w) | 0; n++; if (x < x0c) x0c = x; if (x > x1c) x1c = x; if (y < y0c) y0c = y; if (y > y1c) y1c = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){ const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const k = yy*w + xx; if (!bg[k] && !lab[k]){ lab[k] = id; q.push(k); } } }
    comps.push({id, n, x0:x0c, y0:y0c, x1:x1c, y1:y1c}); }
  if (!comps.length) return null;
  const main = comps.reduce((a, b) => b.n > a.n ? b : a), m = 3*sc, keep = new Set([main.id]);
  for (const c of comps) if (c.n >= 3 && c.x1 >= main.x0 - m && c.x0 <= main.x1 + m && c.y1 >= main.y0 - m && c.y0 <= main.y1 + m && (c.x1 - c.x0) < w*0.8) keep.add(c.id);
  for (let i = 0; i < w*h; i++) if (!bg[i] && !keep.has(lab[i])) bg[i] = 1;
  let ax = w, ay = h, bx = -1, by = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!bg[y*w + x]){ if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; }
  if (bx < 0) return null;
  // soften nothing: drop leftover background-coloured edge pixels (from a stretched window) once
  const near = (x, y) => { const o = ((y0+y)*W + x0 + x)*4; return Math.abs(px[o]-225) + Math.abs(px[o+1]-223) + Math.abs(px[o+2]-213) < 70; };
  const drop = [];
  for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++){ const i = y*w + x; if (bg[i] || !near(x, y)) continue;
    if ((x > 0 && bg[i-1]) || (x < w-1 && bg[i+1]) || (y > 0 && bg[i-w]) || (y < h-1 && bg[i+w])) drop.push(i); }
  drop.forEach(i => { bg[i] = 1; });
  { const fg = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) fg[i] = bg[i] ? 0 : 1; const fill = fillHoles(fg, w, h); for (let i = 0; i < w * h; i++) if (fill[i]) bg[i] = 0; }
  const cw = bx - ax + 1, ch = by - ay + 1;
  const c = document.createElement("canvas"); c.width = cw; c.height = ch; const x = c.getContext("2d"), id = x.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) for (let xx = 0; xx < cw; xx++){ const i = (ay + y)*w + ax + xx, o = ((y0 + ay + y)*W + x0 + ax + xx)*4, q = (y*cw + xx)*4;
    if (bg[i]) continue; id.data[q] = px[o]; id.data[q+1] = px[o+1]; id.data[q+2] = px[o+2]; id.data[q+3] = 255; }
  x.putImageData(id, 0, 0);
  // back to the game's own size: whole-number zoom → every Nth pixel (stays crisp); in-between zoom → smooth
  const iz = Math.round(sc), crisp = Math.abs(sc - iz) < 0.12;
  const nw = Math.max(1, Math.round(cw / (crisp ? iz : sc))), nh = Math.max(1, Math.round(ch / (crisp ? iz : sc)));
  // a square picture with some room around, the character standing at the bottom (like the game shows it)
  const side = Math.max(96, nw + 12, nh + 10), o = document.createElement("canvas"); o.width = side; o.height = side;
  const ox = o.getContext("2d"); ox.imageSmoothingEnabled = !crisp; ox.imageSmoothingQuality = "high";
  ox.drawImage(c, 0, 0, cw, ch, Math.round((side - nw) / 2), side - nh - 4, nw, nh);
  return o.toDataURL("image/png");
}
// the words in the window, with the precise scanner
async function readCharInfo(f, ci){
  const {lx, ly, sc} = ci, R = v => Math.round(v);
  // each field shrunk/grown back to the game's own size, then read at 3×
  const cut = (x0, y0, x1, y1, inv) => { const w = R(x1 - x0), h = R(y1 - y0), nw = R(w / sc), nh = R(h / sc), c = document.createElement("canvas"); c.width = nw + 8; c.height = nh + 8;
    const x = c.getContext("2d"); x.fillStyle = inv ? "#000" : "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(f, R(x0), R(y0), w, h, 4, 4, nw, nh); return c; };
  const sz = 3;
  const out = {};
  if (TESS.state !== "ready") return out;
  const lvl = await tessText(cut(lx + 71*sc, ly, lx + 150*sc, ly + 14*sc), {scale:sz, invert:false, psm:7, wl:"0123456789"});
  const job = await tessText(cut(lx + 71*sc, ly + 19*sc, lx + 181*sc, ly + 33*sc), {scale:sz, invert:false, psm:7});
  const fame = await tessText(cut(lx + 71*sc, ly + 38*sc, lx + 145*sc, ly + 52*sc), {scale:sz, invert:false, psm:7, wl:"-0123456789"});
  const name = await tessText(cut(lx - 117*sc, ly + 74*sc, lx - 12*sc, ly + 89*sc), {scale:sz, invert:true, psm:7, wl:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"});
  const n = t => { const m = (t || "").match(/-?\d+/); return m ? +m[0] : undefined; };
  out.level = n(lvl); out.fame = n(fame); out.jobText = (job || "").trim(); out.name = (name || "").replace(/[^A-Za-z0-9]/g, "");
  // "Wizard (Fire,Poi..." → fpwizard: compare with the start of every job's name
  const norm = t => t.toLowerCase().replace(/[^a-z]/g, ""), jt = norm(out.jobText.replace(/\.+$/, ""));
  let best = null;
  for (const [k, j] of Object.entries(JOBS)){ const lab = norm(j.label.replace(/\s*\((3rd|1st job)\)/i, "")); if (!lab || jt.length < 3) continue;
    const s = simil(jt, lab.slice(0, jt.length)); if (s >= 0.75 && (!best || s > best.s || (s === best.s && lab.length < best.len))) best = {k, s, len:lab.length}; }
  if (best) out.job = best.k;
  return out;
}
/* ---------- CHARACTER INFO in a phone photo: tilted, tinted, with lines from the screen across it ----------
   Found by its pink LEVEL / JOB / FAME (/ GUILD) labels: same width, evenly stacked, 19 game pixels apart. */
function photoCharInfoFind(c0){
  const dk = photoDeskew(c0), c = dk.c, W = c.width, H = c.height, px = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data;
  const pink = o => { const r = px[o], g = px[o + 1], b = px[o + 2]; return r > 140 && r - g > 55 && r - b > 25; };
  const minW = Math.max(16, W * 0.03), gapT = Math.max(6, W * 0.03), runs = [];
  for (let y = 0; y < H; y++){
    let st = -1, gap = 0;
    for (let x = 0; x <= W; x++){
      const on = x < W && pink((y * W + x) * 4);
      if (on){ if (st < 0) st = x; gap = 0; }
      else if (st >= 0 && (++gap > gapT || x === W)){ const len = x - gap - st; if (len >= minW) runs.push({y, a:st, z:x - gap}); st = -1; gap = 0; }
    }
  }
  const boxes = [];
  for (const r of runs){ const b = boxes.find(b => Math.abs(b.a - r.a) <= gapT && Math.abs(b.z - r.z) <= gapT * 1.5 && r.y - b.y1 <= 3);
    if (b){ b.y1 = r.y; b.as.push(r.a); b.zs.push(r.z); } else boxes.push({a:r.a, z:r.z, y0:r.y, y1:r.y, as:[r.a], zs:[r.z]}); }
  const med = a => a.slice().sort((p, q) => p - q)[a.length >> 1];
  const good = boxes.filter(b => b.y1 - b.y0 >= 6).map(b => ({a:med(b.as), z:med(b.zs), y0:b.y0, y1:b.y1, w:med(b.zs) - med(b.as), h:b.y1 - b.y0 + 1}));
  // an evenly spaced stack of 3–4 labels of the same size; the top one is LEVEL
  if (window.__cifDbg) window.__cifDbg.good = good.map(b => [b.a, b.z, b.y0, b.y1]);
  let best = null;
  for (const b of good){
    const col = good.filter(o => Math.abs(o.a - b.a) < b.w * 0.15 && Math.abs(o.w - b.w) < b.w * 0.15 && o.y0 >= b.y0).sort((p, q) => p.y0 - q.y0);
    if (col.length < 3 || col[0] !== b) continue;
    const s = col[1].y0 - col[0].y0; if (s < 8) continue;
    let n = 1; for (let i = 1; i < col.length && i < 8; i++){ if (Math.abs(col[i].y0 - col[0].y0 - i * s) < s * 0.15) n++; else break; }
    if (n < 3 || n > 4) continue;   // the CHARACTER STAT window has a longer stack (LEVEL, HP, MP, EXP, FAME): not this one
    if (good.some(o => o !== b && Math.abs(o.a - b.a) < b.w * 0.15 && Math.abs(o.y0 - (b.y0 - s)) < s * 0.2 && Math.abs(o.w - b.w) < b.w * 0.15)) continue;   // must be the top of its stack
    // anchor: the two wide pink buttons (CITIZENSHIP, ITEM) right above, or the light picture panel to the left
    const btns = good.filter(o => o.y1 < b.y0 && o.y0 > b.y0 - s * 2.6 && o.w > b.w * 1.05 && o.a > b.a - b.w * 0.2 && o.a < b.a + b.w * 2.6).length;
    let light = 0, tot = 0; const scv = s / 19;
    for (const [dx, dy] of [[-100, 10], [-100, 40], [-20, 40], [-20, 60], [-110, 70], [-60, 0]]){ const x = Math.round(b.a + dx * scv), y = Math.round(b.y0 + dy * scv); if (x < 0 || y < 0 || x >= W || y >= H) continue; tot++;
      const o = (y * W + x) * 4, r0 = px[o], g0 = px[o + 1], b0 = px[o + 2]; if (Math.min(r0, g0, b0) > 150 && Math.max(r0, g0, b0) - Math.min(r0, g0, b0) < 55) light++; }
    // the right way up: the CITIZENSHIP / ITEM buttons sit ABOVE the labels (upside down they'd be under them), and the
    // light picture panel is to the LEFT of the labels (upside down it's on the right)
    const btnsBelow = good.filter(o => o.y0 > b.y0 + s * 3.5 && o.y0 < b.y0 + s * 6.5 && o.w > b.w * 1.05).length;
    let lightR = 0; for (const [dx, dy] of [[-100, 10], [-100, 40], [-20, 40], [-20, 60], [-110, 70], [-60, 0]]){ const x = Math.round(b.z - dx * scv), y = Math.round(b.y1 - dy * scv); if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const o = (y * W + x) * 4, r0 = px[o], g0 = px[o + 1], b0 = px[o + 2]; if (Math.min(r0, g0, b0) > 150 && Math.max(r0, g0, b0) - Math.min(r0, g0, b0) < 55) lightR++; }
    if (btnsBelow > btns || (btnsBelow >= 2 && lightR > light)) continue;   // this is the window upside down
    // the picture panel's border runs straight down right beside the labels, on the LEFT when the window is the right way
    // up; on the other side the value rows are cut by lines between them, so no column stays dark all the way down
    { const lum = (X, y) => { const q = (y * W + X) * 4; return 0.3 * px[q] + 0.59 * px[q + 1] + 0.11 * px[q + 2]; };
      const yA = b.y0, yB = col[n - 1].y1, lineAt = (from, to) => { let best = 0; for (let X = Math.min(from, to); X <= Math.max(from, to); X++){ if (X < 3 || X >= W - 3) continue;
          let k = 0, t = 0; for (let y = yA; y <= yB; y++){ t++; if (lum(X, y) < Math.min(lum(X - 3, y), lum(X + 3, y)) - 12) k++; } best = Math.max(best, t ? k / t : 0); } return best; };
      const L = lineAt(Math.round(b.a - 16 * scv), Math.round(b.a - 2 * scv)), R = lineAt(Math.round(b.z + 2 * scv), Math.round(b.z + 16 * scv));
      if (window.__cifDbg) (window.__cifDbg.lr = window.__cifDbg.lr || []).push([b.a, b.y0, +L.toFixed(2), +R.toFixed(2)]);
      if (R > 0.4 && R > L + 0.2) continue; var panelL = L > 0.4 && L > R + 0.2; }
    if (btns < 2 && (!((tot >= 4 && light >= 3) || (panelL && light >= 2)) || btnsBelow >= 2)) continue;
    const sc = s / 19;
    if (Math.abs(b.w / sc - 67) > 14 || b.h / sc < 8 || b.h / sc > 19) continue;   // LEVEL label: 67×14 at the game's own size
    if (!best || n > best.n) best = {n, lx:b.a, ly:b.y0, sc, cells:col.slice(0, n).map(o => [1, o.a, o.y0, o.z, o.y1])};
  }
  if (!best) return {good:false, canvas:c, ang:dk.ang};
  const {lx, ly, sc} = best;
  const box = {x:Math.max(0, lx - 135 * sc), y:Math.max(0, ly - 48 * sc), w:0, h:0};
  box.w = Math.min(W, lx + 190 * sc) - box.x; box.h = Math.min(H, ly + 100 * sc) - box.y;
  const edge = lx - 122 * sc < 0 || ly - 30 * sc < 0 || ly + 90 * sc > H;
  return {good:!edge, near:true, edge, canvas:c, ang:dk.ang, lx, ly, sc, box, W, H, cells:best.cells};
}
// the character, cut out of the picture panel. The panel's own background colour is measured at its edges (a photo
// tints it), lines from the screen are softened first, and everything that looks like that background is taken away
window.__ci = c => photoCharInfo(c); window.__cif = c => photoCharInfoFind(c);
async function photoCharInfo(c0){
  const f = photoCharInfoFind(c0); if (!f.good && !f.near) return null; if (!f.lx) return null;
  const {lx, ly, sc, canvas:c} = f, W = c.width, H = c.height, R = v => Math.round(v);
  const x0 = Math.max(0, R(lx - 118 * sc)), x1 = Math.min(W - 1, R(lx - 10 * sc)), y0 = Math.max(0, R(ly - 26 * sc)), y1 = Math.min(H - 1, R(ly + 70 * sc));
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  // a softened copy to decide what is background (screen lines become an even tint), a lightly softened one for the colours
  const soft = (r) => { const t = document.createElement("canvas"); t.width = w; t.height = h; const tx = t.getContext("2d", {willReadFrequently:true}); tx.filter = `blur(${r}px)`; tx.drawImage(c, x0, y0, w, h, 0, 0, w, h); return tx.getImageData(0, 0, w, h).data; };
  const S = soft(Math.max(1, sc * 0.7)), C = soft(Math.max(0.5, sc * 0.35));
  // background colour: the median of a band along the left, right and lower-left edges of the panel
  const samp = [];
  const band = Math.max(2, R(sc * 3));
  for (let y = R(h * 0.2); y < h * 0.75; y += 2){ for (let x = 0; x < band; x++) samp.push(y * w + x); for (let x = w - band; x < w; x++) samp.push(y * w + x); }
  const ch = k => { const a = samp.map(i => S[i * 4 + k]).sort((p, q) => p - q); return a[a.length >> 1]; };
  const bg = [ch(0), ch(1), ch(2)];
  const dev = Math.sqrt(samp.reduce((s, i) => s + (S[i * 4] - bg[0]) ** 2 + (S[i * 4 + 1] - bg[1]) ** 2 + (S[i * 4 + 2] - bg[2]) ** 2, 0) / samp.length);
  const T = Math.max(34, Math.min(70, dev * 2.6 + 18));
  const isBg = (x, y) => { const o = (y * w + x) * 4, d = Math.abs(S[o] - bg[0]) + Math.abs(S[o + 1] - bg[1]) + Math.abs(S[o + 2] - bg[2]);
    if (d < T) return true;
    const l = S[o] + S[o + 1] + S[o + 2]; if (y < 12 * sc && l > (bg[0] + bg[1] + bg[2]) + 20 && Math.max(S[o], S[o + 1], S[o + 2]) - Math.min(S[o], S[o + 1], S[o + 2]) < 30) return true;   // the light band on top
    return false; };
  const emb = (x, y) => x0 + x > lx - 46 * sc && y0 + y < ly + 9 * sc;   // the guild emblem corner
  const B = new Uint8Array(w * h), st = [];
  for (let x = 0; x < w; x++) st.push(x, 0, x, h - 1); for (let y = 0; y < h; y++) st.push(0, y, w - 1, y);
  while (st.length){ const y = st.pop(), x = st.pop(); if (x < 0 || y < 0 || x >= w || y >= h) continue; const i = y * w + x; if (B[i]) continue; if (!isBg(x, y) && !emb(x, y)) continue; B[i] = 1; st.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (emb(x, y)) B[y * w + x] = 1;
  // thin leftovers (a screen line along an edge) go: open the shape once
  const r = Math.max(1, R(sc * 0.45)), E = new Uint8Array(w * h), D = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ let all = 1; for (let d = -r; d <= r && all; d++){ const a = x + d, b2 = y + d; if (a < 0 || a >= w || B[y * w + a] || b2 < 0 || b2 >= h || B[b2 * w + x]) all = 0; } E[y * w + x] = all; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ let any = 0; for (let d = -r; d <= r && !any; d++){ const a = x + d, b2 = y + d; if ((a >= 0 && a < w && E[y * w + a]) || (b2 >= 0 && b2 < h && E[b2 * w + x])) any = 1; } D[y * w + x] = any; }
  // keep the biggest blob (the character) and whatever touches its box (pet, glow)
  const lab = new Int32Array(w * h), comps = [];
  for (let i = 0; i < w * h; i++){ if (!D[i] || lab[i]) continue; const id = comps.length + 1, q = [i]; lab[i] = id; let n = 0, ax = w, ay = h, bx = -1, by = -1;
    while (q.length){ const j = q.pop(), x = j % w, y = (j / w) | 0; n++; if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y;
      for (const k of [j - 1, j + 1, j - w, j + w]) if (k >= 0 && k < w * h && D[k] && !lab[k] && !(k === j - 1 && x === 0) && !(k === j + 1 && x === w - 1)){ lab[k] = id; q.push(k); } }
    comps.push({id, n, ax, ay, bx, by}); }
  if (!comps.length) return null;
  const main = comps.reduce((a, b) => b.n > a.n ? b : a), m = 3 * sc, keep = new Set([main.id]);
  for (const k of comps) if (k.n >= 6 * sc * sc && k.bx >= main.ax - m && k.ax <= main.bx + m && k.by >= main.ay - m && k.ay <= main.by + m && (k.bx - k.ax) < w * 0.8) keep.add(k.id);
  let ax = w, ay = h, bx = -1, by = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++){ const i = y * w + x; if (D[i] && keep.has(lab[i])){ if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; } }
  if (bx < 0) return null;
  const KEEP = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) KEEP[i] = D[i] && keep.has(lab[i]) ? 1 : 0;
  const FG = fillHoles(KEEP, w, h);   // nothing inside the character is cut away, only around its outline
  const cw = bx - ax + 1, chh = by - ay + 1, cut = document.createElement("canvas"); cut.width = cw; cut.height = chh;
  const cx = cut.getContext("2d"), id = cx.createImageData(cw, chh);
  for (let y = 0; y < chh; y++) for (let x = 0; x < cw; x++){ const i = (ay + y) * w + ax + x, q = (y * cw + x) * 4; if (!FG[i]) continue; id.data[q] = C[i * 4]; id.data[q + 1] = C[i * 4 + 1]; id.data[q + 2] = C[i * 4 + 2]; id.data[q + 3] = 255; }
  cx.putImageData(id, 0, 0);
  // back to about the game's own size, smoothly (this also hides what's left of the screen lines)
  const nw = Math.max(1, R(cw / sc)), nh = Math.max(1, R(chh / sc)), side = Math.max(96, nw + 12, nh + 10), o = document.createElement("canvas"); o.width = side; o.height = side;
  const ox = o.getContext("2d"); ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = "high"; ox.drawImage(cut, 0, 0, cw, chh, R((side - nw) / 2), side - nh - 4, nw, nh);
  let txt = {}; try { txt = await readCharInfo(c, {lx, ly, sc}); } catch(e){}
  // a photo: the level, fame and name again the photo way (softened, then black/white by the field's own threshold)
  const field = async (fx0, fy0, fx1, fy1, wl, light) => {
    const fw = R(fx1 - fx0), fh = R(fy1 - fy0), U = Math.max(1, Math.min(3, 44 / Math.max(8, fh))), ow = R(fw * U), oh = R(fh * U);
    const t = document.createElement("canvas"); t.width = ow; t.height = oh; const tx = t.getContext("2d", {willReadFrequently:true});
    tx.imageSmoothingQuality = "high"; tx.filter = `blur(${Math.max(0.6, sc * 0.35 * U)}px)`; tx.drawImage(c, R(fx0), R(fy0), fw, fh, 0, 0, ow, oh);
    const d = tx.getImageData(0, 0, ow, oh), D = d.data, hist = new Array(256).fill(0), L = new Uint8Array(ow * oh);
    for (let i = 0, q = 0; q < ow * oh; q++, i += 4){ const l = (0.3 * D[i] + 0.59 * D[i + 1] + 0.11 * D[i + 2]) | 0; L[q] = l; hist[l]++; }
    let sum = 0; for (let k = 0; k < 256; k++) sum += k * hist[k];
    let sB = 0, wB = 0, bv = 0, th = 128; for (let k = 0; k < 256; k++){ wB += hist[k]; if (!wB) continue; const wF = ow * oh - wB; if (!wF) break; sB += k * hist[k]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > bv){ bv = v; th = k; } }
    const o = document.createElement("canvas"), pad = 12; o.width = ow + 2 * pad; o.height = oh + 2 * pad; const ox = o.getContext("2d"); ox.fillStyle = "#fff"; ox.fillRect(0, 0, o.width, o.height);
    const od = ox.createImageData(ow, oh); for (let q = 0; q < ow * oh; q++){ const ink = light ? L[q] > th : L[q] < th; od.data[q * 4] = od.data[q * 4 + 1] = od.data[q * 4 + 2] = ink ? 0 : 255; od.data[q * 4 + 3] = 255; }
    ox.putImageData(od, pad, pad); o.__u = U;
    return ((await tessText(o, {scale:Math.max(0.8, 52 / (oh || 1)) * U, invert:false, psm:7, wl})) || "").trim(); };
  try {
    const num = t => { const m = (t || "").match(/-?\d+/); return m ? +m[0] : undefined; };
    if (txt.level === undefined) txt.level = num(await field(lx + 71 * sc, ly + 1 * sc, lx + 150 * sc, ly + 14 * sc, "0123456789"));
    if (txt.fame === undefined) txt.fame = num(await field(lx + 71 * sc, ly + 39 * sc, lx + 145 * sc, ly + 52 * sc, "-0123456789"));
    if (!txt.name || txt.name.length < 3){ const nm = (await field(lx - 117 * sc, ly + 75 * sc, lx - 12 * sc, ly + 89 * sc, "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789", true)).replace(/[^A-Za-z0-9]/g, ""); if (nm.length >= 3) txt.name = nm; }
    if (txt.level !== undefined && (txt.level < 1 || txt.level > 200)) delete txt.level;
  } catch(e){}
  return Object.assign({pic:o.toDataURL("image/png"), box:f.box, canvas:c}, txt);
}
