/* The pictures that make themselves: mlCard(canvas, post) draws a post as a picture of 1280x720. A place from the game (../borders/*-sky.webp), the character of ClassicRank standing in it,
   and what happened in big outlined letters. CARD[kind] draws the text; a new kind of post needs a line there and one in ML_SCENES (and mlLine in src/auth/worker.js: the sentence).
   Everything on it is at least 44 high: on a phone the picture is about a quarter of its size. Test: src/test/mapleleaf_test.js */
"use strict";
const MLW = 1280, MLH = 720, ML_FACE = "Fredoka, system-ui, sans-serif";
const ML_LEAF = "M12 1.5l1.900 3.700 2.400-1.100-.9 5 2.700-2.500.7 1.700 2.900-.5-1.100 3.200 2 1.100-4.900 3.900.6 2-5.500-.8.2 4.800h-2l.2-4.800-5.500.8.6-2L1.400 12.100l2-1.100L2.300 7.800l2.900.5.7-1.700 2.700 2.500-.9-5 2.400 1.100z";
const ML_SCENES = {level: ["garden", "bronze", "opal", "lith"], grind: ["perion", "sapphire", "gold", "tiger", "hollow"], guild: ["silver", "lith", "cherry"], gear: ["orange", "brilliant", "bronze"], medal: ["silver", "clock", "opal"], quest: ["ellinia", "orange", "garden"], party: ["pinkbean", "lith", "clock"], drop: ["tiger", "emerald", "sea"], scroll: ["cherry", "ellinia", "gold"]};
const ML_MEDALS = {day: "Regular", use: "Up to date", gear: "Fully equipped", climb: "Climber", alts: "Full roster", share: "Town crier", invite: "Party leader", idea: "Bright idea", login: "Linked up", tabs: "Explorer", level: "High level", fame: "Famous", mobs: "Monster scholar", diary: "Bookkeeper", shop: "Smart shopper", tour: "Tour guide", frame: "Show-off", rank: "On the charts", top: "Top of the charts", claim: "That's me", hub: "Guild mate", mct: "Time keeper", score: "Powerhouse"};
const ML_RANKS = ["", "Bronze", "Silver", "Gold", "Diamond"], ML_METAL = ["", ["#f3b27a", "#9a5426"], ["#f2f6fa", "#8493a5"], ["#ffe37a", "#c98a12"], ["#c9f6ff", "#3f9fc4"]];
const mlNum = n => Math.round(n).toLocaleString("en-US"), mlShort = n => n >= 1e9 ? +(n / 1e9).toFixed(2) + "B" : n >= 1e6 ? +(n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + "M" : n >= 1e5 ? Math.round(n / 1e3) + "K" : mlNum(n);
const mlTime = m => { const h = Math.floor(m / 60), r = Math.round(m % 60); return h ? `${h} hour${h === 1 ? "" : "s"}${r ? ` ${r} min` : ""}` : `${r} minutes`; };
const mlAva = c => `https://classicrank.com/api/avatar/${c.world}/${encodeURIComponent(c.name)}`;
const mlImgs = new Map(), mlImg = src => { if (!mlImgs.has(src)) mlImgs.set(src, new Promise(ok => { const i = new Image(); i.crossOrigin = "anonymous"; i.referrerPolicy = "no-referrer"; i.onload = () => ok(i); i.onerror = () => { mlImgs.delete(src); ok(null); }; i.src = src; })); return mlImgs.get(src); };

// the guild's emblem out of 86Hub's two sheets, as in guildArt (src/guild.js)
async function mlEmblem(mark){
  const M = (mark || []).map(Number); if (M.length !== 4 || !M.every(v => v > 0)) return null;
  const [frames, symbols] = await Promise.all(["frames", "symbols"].map(n => mlImg(`https://86hub.app/emblems/${n}.png`))), c = Object.assign(document.createElement("canvas"), {width: 17, height: 17}), g = c.getContext("2d");
  let y = 0, at = -1; for (const [from, n] of [[2000, 21], [3000, 7], [4000, 22], [5000, 36], [9000, 27]]){ if (M[2] >= from && M[2] < from + n) at = y + M[2] - from; y += n; }
  if (frames && M[0] >= 1000 && M[0] < 1030) g.drawImage(frames, (M[1] - 1) * 17, (M[0] - 1000) * 17, 17, 17, 0, 0, 17, 17);
  if (symbols && at >= 0 && M[2] !== 9022) g.drawImage(symbols, (M[3] - 1) * 17, at * 17, 17, 17, 0, 0, 17, 17);
  return frames || symbols ? c : null;
}
function mlPen(g){
  const font = (px, w = 600) => g.font = `${w} ${px}px ${ML_FACE}`;
  const P = {g,
    // outlined letters that shrink until they fit. Gives the width
    text(s, x, y, px, {w = 700, fill = "#fff", edge = "#1b1d2b", max = 760, align = "left", thick = .17} = {}){
      s = String(s); font(px, w); while (g.measureText(s).width > max && px > 40) font(px -= 2, w);
      g.textAlign = align; g.lineJoin = "round"; g.lineWidth = px * thick * 2; g.strokeStyle = edge; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); return g.measureText(s).width; },
    gold(y, px){ const c = g.createLinearGradient(0, y - px * .75, 0, y); c.addColorStop(0, "#fff7c2"); c.addColorStop(.5, "#ffd84d"); c.addColorStop(1, "#ff9d1f"); return c; },
    // the see-through dark window of the game
    plate(x, y, w, h){ g.beginPath(); g.roundRect(x, y, w, h, 18); g.fillStyle = "rgba(16,20,40,.74)"; g.fill(); g.lineWidth = 3; g.strokeStyle = "rgba(255,255,255,.34)"; g.stroke(); },
    // rows of name and number on one plate
    rows(R, x, y, w = 760){ const h = 74; P.plate(x, y, w, R.length * h + 22);
      R.forEach(([n, v], i) => { const b = y + 11 + i * h + 52; g.lineJoin = "round"; font(46, 500); g.textAlign = "left"; g.fillStyle = "#c8d2ea"; g.fillText(n, x + 30, b); font(50, 600); g.textAlign = "right"; g.fillStyle = "#fff"; g.fillText(v, x + w - 30, b); }); return y + R.length * h + 22; },
    pic(i, x, y, size){ if (!i) return; const w = i.naturalWidth || i.width, h = i.naturalHeight || i.height, k = Math.min(size / w, size / h), s = k >= 1 ? Math.floor(k * 2) / 2 : k; g.imageSmoothingEnabled = k < 1; g.drawImage(i, Math.round(x + (size - w * s) / 2), Math.round(y + (size - h * s) / 2), w * s, h * s); g.imageSmoothingEnabled = false; },
    slot(x, y, s){ P.plate(x, y, s, s); },
    lines(s, px, max){ font(px, 700); const L = [""]; for (const w of String(s).split(" ")){ const t = (L[L.length - 1] + " " + w).trim(); if (g.measureText(t).width > max && L[L.length - 1]) L.push(w); else L[L.length - 1] = t; } return L; }};
  return P;
}
const ML_X = 472;   // where the text starts, right of the character
const CARD = {
  level(P, d){ P.text("Level up!", ML_X, 218, 104, {fill: P.gold(218, 104)}); const w = P.text(d.lv, ML_X, 500, 300, {thick: .09}); if (d.lv - d.from > 1) P.text(`from ${d.from}`, ML_X + w + 40, 500, 60, {w: 600, max: 330}); },
  async grind(P, d, icons){
    const R = [d.exp && ["EXP", "+" + mlNum(d.exp)], d.mesos && ["Mesos", "+" + mlNum(d.mesos)], d.lv > d.from && ["Level", `${d.from} to ${d.lv}`]].filter(Boolean), D = (d.drops || []).slice(0, 5), h = 150 + (R.length ? R.length * 74 + 44 : 0) + (D.length ? 142 : 0);
    let y = Math.max(40, (MLH - 40 - h) / 2); P.text("Grind done", ML_X, y + 56, 60, {w: 600, fill: "#ffd84d"}); P.text(mlTime(d.min), ML_X, y + 150, 100); y += 176;
    if (R.length) y = P.rows(R, ML_X, y) + 18;
    D.forEach((x, i) => { const at = ML_X + i * 154, more = i === 4 && d.drops.length > 5; P.slot(at, y, 130); if (more) P.text("+" + (d.drops.length - 4), at + 65, y + 84, 56, {w: 600, align: "center"}); else { if (icons[i]) P.pic(icons[i], at + 14, y + 14, 102); else P.text(x.item[0], at + 65, y + 84, 56, {w: 600, align: "center"}); if (x.n > 1) P.text(mlShort(x.n), at + 122, y + 122, 44, {w: 600, align: "right", max: 110}); } }); },
  async guild(P, d, icons, art){ const L = P.lines(d.guild, 104, 760).slice(0, 2); if (art){ P.slot(ML_X, 96, 234); P.g.drawImage(art, ML_X + 32, 128, 170, 170); } P.text(art ? "Joined" : "Joined the guild", art ? ML_X + 270 : ML_X, art ? 240 : 250, 84, {w: 600, fill: "#ffd84d", max: 480}); L.forEach((s, i) => P.text(s, ML_X, (L.length > 1 ? 440 : 470) + i * 120, 112)); },
  gear(P, d){ P.text("New best gear score", ML_X, 230, 72, {w: 600, fill: "#ffd84d"}); P.text(mlNum(d.score), ML_X, 420, 200, {thick: .11}); if (d.from) P.rows([["Up from " + mlNum(d.from), "+" + mlNum(d.score - d.from)]], ML_X, 480); },
  medal(P, d){ const M = d.got.slice(0, 3), g = P.g; let y = 380 - M.length * 95; P.text(d.got.length > 1 ? "New medals" : "New medal", ML_X, y, 72, {w: 600, fill: "#ffd84d"}); y += 46;
    M.forEach(([k, r]) => { const [a, b] = ML_METAL[r] || ML_METAL[1], cx = ML_X + 78, cy = y + 76; P.plate(ML_X, y, 760, 152); g.fillStyle = "#c9372c"; g.beginPath(); g.moveTo(cx - 34, y + 14); g.lineTo(cx + 34, y + 14); g.lineTo(cx + 12, cy); g.lineTo(cx - 12, cy); g.fill(); const c = g.createLinearGradient(0, cy - 30, 0, cy + 60); c.addColorStop(0, a); c.addColorStop(1, b); g.beginPath(); g.arc(cx, cy + 14, 44, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 6; g.strokeStyle = "#1b1d2b"; g.stroke();
      g.save(); g.translate(cx - 30, cy - 17); g.scale(2.5, 2.5); g.fillStyle = "rgba(27,29,43,.55)"; g.fill(new Path2D(ML_LEAF)); g.restore(); P.text(ML_MEDALS[k] || "Medal", ML_X + 160, y + 70, 58, {w: 600, max: 570}); P.text(ML_RANKS[r] || "", ML_X + 160, y + 128, 46, {w: 500, fill: a}); y += 172; });
    if (d.got.length > 3) P.text(`and ${d.got.length - 3} more`, ML_X, y + 34, 46, {w: 600}); },
  quest(P, d){ const w = P.text(d.n, ML_X, 420, 300, {thick: .09}); P.text("quests finished", ML_X, 540, 92, {fill: P.gold(540, 92)}); },
  party(P, d){ const L = P.lines(d.what, 100, 760).slice(0, 2); P.text("Party found", ML_X, 230, 72, {w: 600, fill: "#ffd84d"}); L.forEach((s, i) => P.text(s, ML_X, 370 + i * 116, 108)); if (d.n) P.text(`with ${d.n} players`, ML_X, 370 + L.length * 116 - 16, 64, {w: 600}); },
  drop(P, d, icons){ const L = P.lines(d.item, 88, 760).slice(0, 2), g = P.g; const c = g.createRadialGradient(ML_X + 125, 200, 20, ML_X + 125, 200, 240); c.addColorStop(0, "rgba(255,226,120,.95)"); c.addColorStop(1, "rgba(255,226,120,0)"); g.fillStyle = c; g.fillRect(ML_X - 115, 0, 480, 440); const o = icons[0] ? 290 : 0; if (o){ P.slot(ML_X, 75, 250); P.pic(icons[0], ML_X + 25, 100, 200); } P.text("Got a drop!", ML_X + o, 225, 84, {fill: P.gold(225, 84), max: 480}); L.forEach((s, i) => P.text(s, ML_X, 440 + i * 100, 92)); if (d.from) P.text(`from ${d.from}`, ML_X, 440 + L.length * 100 - 16, 60, {w: 600}); },
  scroll(P, d, icons){ const L = P.lines(d.item, 80, 480).slice(0, 2); const o = icons[0] ? 290 : 0; if (o){ P.slot(ML_X, 75, 250); P.pic(icons[0], ML_X + 25, 100, 200); } L.forEach((s, i) => P.text(s, ML_X + o, (L.length > 1 ? 180 : 225) + i * 96, 84, {max: 480}));
    let y = 360; const n = d.of || 0; if (n){ const w = Math.min(84, (760 - (n - 1) * 12) / n), g = P.g; for (let i = 0; i < n; i++){ g.beginPath(); g.roundRect(ML_X + i * (w + 12), y, w, 34, 12); g.fillStyle = i < (d.ok || 0) ? P.gold(y + 34, 40) : "rgba(16,20,40,.74)"; g.fill(); g.lineWidth = 5; g.strokeStyle = "#1b1d2b"; g.stroke(); } y += 40; }
    if (n){ P.text(`${d.ok || 0} of ${n} scrolls worked`, ML_X, y + 72, 64, {w: 600}); y += 92; } if (d.scroll){ P.text(d.scroll, ML_X, y + 58, 50, {w: 600, fill: "#c8d2ea"}); y += 74; } if (d.stats) P.text(d.stats, ML_X, y + 72, 66, {fill: P.gold(y + 72, 66)}); }
};
const mlDrawn = p => !!CARD[p.kind];
async function mlCard(c, p){
  const d = p.data; let h = 0; for (const x of p.name + p.kind + (d.item || d.lv || d.guild || d.score || d.what || d.min || d.n || "")) h = Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0;
  const S = ML_SCENES[p.kind], ids = d.drops ? d.drops.slice(0, 5).map(x => x.id) : [d.id];
  const [sky, me, art, ...icons] = await Promise.all([mlImg(`../borders/${S[h % S.length]}-sky.webp`), mlImg(mlAva(p)), d.mark ? mlEmblem(d.mark) : null, ...ids.map(i => i ? mlImg(`../icons/${i}.png`) : null), document.fonts.load(`700 60px Fredoka`), document.fonts.load(`500 60px Fredoka`)]);
  const g = c.getContext("2d"); c.width = MLW; c.height = MLH; g.imageSmoothingEnabled = false;
  g.fillStyle = "#3f6fb5"; g.fillRect(0, 0, MLW, MLH); if (sky) g.drawImage(sky, (h >>> 5) % (sky.naturalWidth - MLW / 2), 0, MLW / 2, MLH / 2, 0, 0, MLW, MLH);
  const cx = 246, feet = 640;
  if (p.kind === "level"){ const l = g.createLinearGradient(cx - 170, 0, cx + 170, 0); l.addColorStop(0, "rgba(255,240,170,0)"); l.addColorStop(.5, "rgba(255,246,200,.85)"); l.addColorStop(1, "rgba(255,240,170,0)"); g.fillStyle = l; g.fillRect(cx - 170, 0, 340, feet); }
  g.fillStyle = "rgba(10,14,30,.42)"; g.beginPath(); g.ellipse(cx, feet, 104, 20, 0, 0, 7); g.fill();
  if (me) g.drawImage(me, cx - 50 * 5, feet - 88 * 5, 480, 480);   // feet at 88 of 96
  const P = mlPen(g); await CARD[p.kind](P, d, icons, art);
  P.text(p.name, cx, 700, 50, {w: 600, align: "center", max: 420});
  g.save(); g.translate(MLW - 316, 658); g.scale(1.700, 1.700); g.lineJoin = "round"; g.lineWidth = 5; g.strokeStyle = "#1b1d2b"; const leaf = new Path2D(ML_LEAF); g.stroke(leaf); g.fillStyle = "#f0523d"; g.fill(leaf); g.restore(); P.text("maple-leaf.it", MLW - 266, 694, 40, {w: 600, max: 250});
}
