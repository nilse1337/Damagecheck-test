// The EQUIP window learns from finished scans (like mscwp for the stat window).
//   node src/train/equip/learn.js <damagecheck-debug clone> [out=equip_icons.json at the repo root]
// Reads every reports/*/data.json with source "equip-learn" (sent by the test site when a PC scan ends with Apply: for each
// slot whose item was hovered, the slot picture's features + the item's name). Builds equip_icons.json {v, n, items:{name:[feat]}}
// (up to 4 different pictures per item, newest first) and scores it: every sample is named once with the MeowDB / maplestory
// icons only (old) and once with the learned pictures of the OTHER reports added (new). Ship rule: the file is written
// only when new >= old (exit code 2 = not written).
const fs = require("fs"), path = require("path");
const DBG = process.argv[2]; if (!DBG){ console.error("usage: node learn.js <debug clone> [out]"); process.exit(1); }
const ROOT = path.resolve(__dirname, "../../.."), OUT = process.argv[3] || path.join(ROOT, "equip_icons.json");
const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function decodeFeat(s){ const i = s.indexOf(":"), f = [];
  for (let k = i + 1; k < s.length;){ if (s[k] === "."){ for (let n = A.indexOf(s[k+1]); n > 0; n--) f.push(null); k += 2; continue; }
    const v = (A.indexOf(s[k]) << 6) | A.indexOf(s[k+1]); f.push([(v >> 8) * 17, ((v >> 4) & 15) * 17, (v & 15) * 17]); k += 2; }
  while (f.length < 256) f.push(null); return {f, ar: +s.slice(0, i) / 100}; }
function featDist(a, b){ let s = 0, n = 0;   // same as gear.js
  for (let i = 0; i < a.f.length; i++){ const p = a.f[i], q = b.f[i]; if (!p && !q) continue; n++; if (!p || !q){ s += 1; continue; }
    s += Math.min(1, (Math.abs(p[0]-q[0]) + Math.abs(p[1]-q[1]) + Math.abs(p[2]-q[2])) / 300); }
  return n ? s / n + Math.abs(Math.log(a.ar / b.ar)) * 0.3 : 9; }
const SUB_TO_SLOT = sub => sub >= 9 ? "weapon" : ["hat","top","overall","bottom","gloves","shoes","cape","shield","earrings"][sub];
const ITEMS = JSON.parse(fs.readFileSync(path.join(ROOT, "src/items.json"))).map(([name, sub]) => ({name, slot:SUB_TO_SLOT(sub)}));
const ICONS = JSON.parse(fs.readFileSync(path.join(ROOT, "src/mscw_icons.json")));
const meow = n => { const id = ICONS.k[n.toLowerCase()]; return id && ICONS.f[id] ? decodeFeat(ICONS.f[id]) : null; };
// every learned pair, oldest report first
const samples = [];
const walk = d => { for (const e of fs.readdirSync(d, {withFileTypes:true})){ const p = path.join(d, e.name);
  if (e.isDirectory()) walk(p); else if (e.name === "data.json"){ try { const j = JSON.parse(fs.readFileSync(p));
    if (j.source === "equip-learn" && Array.isArray(j.equip)) for (const q of j.equip) if (q && q.name && q.f && q.slot && ITEMS.some(i => i.name === q.name)) samples.push({rep:p, when:j.received || j.when || "", slot:q.slot, name:q.name, f:q.f}); } catch(e){} } } };
walk(path.join(DBG, "reports")); samples.sort((a, b) => a.when < b.when ? -1 : 1);
if (!samples.length){ console.log("no equip-learn reports yet"); process.exit(2); }
// name one sample: the slot's items, MeowDB picture (and the learned pictures from other reports when `learn`)
function guess(s, learn){ const want = s.slot === "top" ? ["top", "overall"] : [s.slot], fe = decodeFeat(s.f); let best = null;
  for (const it of ITEMS){ if (!want.includes(it.slot)) continue; const m = meow(it.name); let d = m ? featDist(fe, m) : 9;
    if (learn) for (const o of samples) if (o.rep !== s.rep && o.name === it.name) d = Math.min(d, featDist(fe, decodeFeat(o.f)) * 0.8);
    if (d < 9 && (!best || d < best.d)) best = {d, name:it.name}; }
  return best && best.d <= 0.85 ? best.name : null; }
let old = 0, nw = 0; for (const s of samples){ old += guess(s, false) === s.name; nw += guess(s, true) === s.name; }
const reps = new Set(samples.map(s => s.rep)).size;
console.log(`samples ${samples.length} (from ${reps} scans, ${new Set(samples.map(s => s.name)).size} items)  named right: old ${old}/${samples.length}  new ${nw}/${samples.length}`);
if (nw < old){ console.log("not better: equip_icons.json NOT written"); process.exit(2); }
const items = {}; for (const s of samples.slice().reverse()){ const k = s.name.toLowerCase(), a = items[k] = items[k] || []; if (a.length < 4 && !a.includes(s.f)) a.push(s.f); }
fs.writeFileSync(OUT, JSON.stringify({v:1, n:samples.length, made:new Date().toISOString(), items}));
console.log("written " + OUT + " (" + Object.keys(items).length + " items)");
