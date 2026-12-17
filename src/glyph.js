/* Glyph matcher: reads a black-on-white value strip (the stat window's numbers) by comparing every character with pictures
   of the game's own digits, brackets, "/", "-", "+" and "%". The pictures (GLYPH_DATA) were learned from the phone test
   photos and debug reports (src/train/glyph/glyph.py): per character up to 24 typical shapes on an 8×12 grid, plus its
   height, width and where it sits on the line. Characters that touch are split where the two halves match best. */
const GLYPH = (function(){
  const GW = 8, GH = 12, SS = 4, PEN = 6;
  const GLYPH_DATA = "/*__GLYPHS__*/";
  let T = null;
  function load(){
    if (T) return T;
    T = GLYPH_DATA.split(";").filter(Boolean).map(r => { const p = r.split("|"), v = new Float32Array(GW * GH + 3);
      for (let i = 0; i < GW * GH; i++) v[i] = +p[4][i] / 9; v[GW * GH] = +p[1]; v[GW * GH + 1] = +p[2]; v[GW * GH + 2] = +p[3]; return {ch:p[0], v}; });
    return T;
  }
  function feats(m, W, a, b, Hd, t){
    let y0 = -1, y1 = -1; const H = m.length / W;
    for (let y = 0; y < H; y++){ let on = false; for (let x = a; x <= b; x++) if (m[y * W + x]){ on = true; break; } if (on){ if (y0 < 0) y0 = y; y1 = y; } }
    if (y0 < 0) return null;
    const w = b - a + 1, h = y1 - y0 + 1, v = new Float32Array(GW * GH + 3);
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++){ let s = 0;
      for (let sy = 0; sy < SS; sy++){ const yy = y0 + Math.floor((gy + (sy + 0.5) / SS) * h / GH);
        for (let sx = 0; sx < SS; sx++){ const xx = a + Math.floor((gx + (sx + 0.5) / SS) * w / GW); s += m[yy * W + xx]; } }
      v[gy * GW + gx] = s / (SS * SS); }
    v[GW * GH] = h / Hd * 3; v[GW * GH + 1] = w / Hd * 3; v[GW * GH + 2] = ((y0 + y1) / 2 - t) / Hd * 3;
    return v;
  }
  function nn(f){ let bd = Infinity, bc = ""; for (const t of load()){ let d = 0; for (let i = 0; i < f.length; i++){ const e = t.v[i] - f[i]; d += e * e; if (d >= bd) break; } if (d < bd){ bd = d; bc = t.ch; } } return [bc, bd]; }
  // what each value field can look like (whole string) and which characters it can have
  const FMT = {hp:[/^\d{1,5}\/\d{1,5}$/, "0123456789/"], mp:[/^\d{1,5}\/\d{1,5}$/, "0123456789/"], attack:[/^\d{1,4}-\d{1,4}$/, "0123456789-"],
    exp:[/^\d{1,10}(\(\d{1,2}%?\)?)?$/, "0123456789()%"], critRate:[/^\d{1,3}%$/, "0123456789%"], critDamage:[/^\d{3}%$/, "0123456789%"], speed:[/^\d{3}%$/, "0123456789%"], jump:[/^\d{3}%$/, "0123456789%"]};
  for (const k of ["str","dex","int","luk"]) FMT[k] = [/^\d{1,3}(\(\d{0,3}(\+\d{0,3}\)?)?)?$/, "0123456789()+"];
  for (const k of ["level","fame","wdef","magic","mdef","accuracy","evasion"]) FMT[k] = [/^\d{1,5}(\([+-]\d{0,3}\)?)?$/, "0123456789()+-"];
  function dists(f){ const o = {}; for (const t of load()){ let d = 0; for (let i = 0; i < f.length; i++){ const e = t.v[i] - f[i]; d += e * e; } if (!(t.ch in o) || d < o[t.ch]) o[t.ch] = d; } return o; }
  /* m: Uint8Array of 0/1 (1 = ink), W wide. Returns the text and each character's distance to its picture (lower = surer).
     With a field name the read must also look like that field ("1550/1550", "100%"): the best fitting characters win, and
     a stray blob at either end (a speck, the edge of the label) may be left out */
  function readMask(m, W, field){
    const H = m.length / W, col = new Uint16Array(W);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) col[x] += m[y * W + x];
    const runs = []; for (let x = 0; x < W;){ if (col[x]){ const a = x; while (x < W && col[x]) x++; runs.push([a, x - 1]); } else x++; }
    if (!runs.length) return {text:"", d:[]};
    const ext = [], tops = [];
    for (const [a, b] of runs){ let y0 = -1, y1 = -1; for (let y = 0; y < H; y++){ let on = false; for (let x = a; x <= b; x++) if (m[y * W + x]){ on = true; break; } if (on){ if (y0 < 0) y0 = y; y1 = y; } } ext.push(y1 - y0 + 1); tops.push(y0); }
    const Hd = Math.max(...ext), ts = tops.slice().sort((p, q) => p - q), n = ts.length, t = (ts[(n - 1) >> 1] + ts[n >> 1]) / 2;
    let text = ""; const ds = [], pcs = [];
    for (const [a0, b0] of runs){
      const memo = new Map();
      const best = (a, b, dep) => { const key = a * 100000 + b; if (memo.has(key)) return memo.get(key);
        const f = feats(m, W, a, b, Hd, t); let res;
        if (!f) res = [0, "", [], []]; else { const [ch, d] = nn(f); res = [d, ch, [d], [f]];
          if (dep < 3 && b - a + 1 > Hd * 0.7) for (let x = a + Math.floor(Hd * 0.25); x <= b - Math.floor(Hd * 0.25); x++){
            const l = best(a, x, dep + 1), r = best(x + 1, b, dep + 1), tot = l[0] + r[0] + PEN;
            if (tot < res[0]) res = [tot, l[1] + r[1], l[2].concat(r[2]), l[3].concat(r[3])]; } }
        memo.set(key, res); return res; };
      const r = best(a0, b0, 0); text += r[1]; ds.push(...r[2]); pcs.push(...r[3]);
    }
    const F = field && FMT[field];
    if (!F || F[0].test(text)) return {text, d:ds};
    // beam over the characters this field can have; a blob at either end may be dropped (at a cost)
    const SKIP = 14, D = pcs.map(dists), B = 300; let beam = [{s:"", c:0, d:[], lead:true}];
    for (let i = 0; i < D.length; i++){ const nb = [];
      for (const p of beam){
        if (p.lead || i >= D.length - 2) nb.push({s:p.s, c:p.c + SKIP, d:p.d, lead:p.lead, tail:!p.lead});
        if (p.tail) continue;
        for (const ch of F[1]) if (D[i][ch] !== undefined) nb.push({s:p.s + ch, c:p.c + D[i][ch], d:p.d.concat(D[i][ch]), lead:false}); }
      nb.sort((x, y) => x.c - y.c); beam = nb.slice(0, B); }
    const ok = beam.find(p => F[0].test(p.s));
    return ok ? {text:ok.s, d:ok.d, fit:true} : {text, d:ds};
  }
  function read(c, field){
    const W = c.width, H = c.height, d = c.getContext("2d", {willReadFrequently:true}).getImageData(0, 0, W, H).data, m = new Uint8Array(W * H);
    for (let p = 0, i = 0; p < W * H; p++, i += 4) m[p] = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2] < 128 ? 1 : 0;
    return readMask(m, W, field);
  }
  return {read, readMask, feats, size:() => load().length, setTemplates: a => { T = a; }};
})();
window.__glyph = GLYPH;   // test hook
