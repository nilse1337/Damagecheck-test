/* The pictures that make themselves: mlCard(canvas, post) draws a post as a square picture of 1080x1080, as on Instagram (Niels): a place from the game (../borders/*-sky.webp), the character of ClassicRank
   standing in it, the name and what happened, the map, the numbers and at most three pictures (map, items). Everything else is in the part of the post that folds out (more in app.js).
   CARD[kind] = {say, map, facts, pics}. mlCard gives back where everything stands ([what, x, y, w, h]), so app.js can lay links over it; a new kind of post needs a line there and one in ML_SCENES (and mlLine in src/auth/worker.js). The smallest letters are 46 high: on a phone the picture is about a third of its size.
   Test: src/test/mapleleaf_test.js */
"use strict";
const MLW = 1080, MLH = 1080, ML_FACE = "Onest, system-ui, sans-serif";
const ML_LEAF = "M12 1.5l1.900 3.700 2.400-1.100-.9 5 2.700-2.500.7 1.700 2.900-.5-1.100 3.200 2 1.100-4.900 3.900.6 2-5.500-.8.2 4.800h-2l.2-4.800-5.500.8.6-2L1.400 12.100l2-1.100L2.300 7.800l2.900.5.7-1.700 2.700 2.500-.9-5 2.400 1.100z";
const ML_SCENES = {level: ["garden", "bronze", "opal", "lith"], grind: ["perion", "sapphire", "gold", "tiger", "hollow"], guild: ["silver", "lith", "cherry"], gear: ["orange", "brilliant", "bronze"], medal: ["silver", "clock", "opal"], quest: ["ellinia", "orange", "garden"], party: ["pinkbean", "lith", "clock"], drop: ["tiger", "emerald", "sea"], scroll: ["cherry", "ellinia", "gold"]};
const ML_MEDALS = {day: "Regular", use: "Up to date", gear: "Fully equipped", climb: "Climber", alts: "Full roster", share: "Town crier", invite: "Party leader", idea: "Bright idea", login: "Linked up", tabs: "Explorer", level: "High level", fame: "Famous", mobs: "Monster scholar", diary: "Bookkeeper", shop: "Smart shopper", tour: "Tour guide", frame: "Show-off", rank: "On the charts", top: "Top of the charts", claim: "That's me", hub: "Guild mate", mct: "Time keeper", score: "Powerhouse", kofi: "Supporter"};
const ML_RANKS = ["", "Bronze", "Silver", "Gold", "Diamond"], ML_METAL = ["", ["#f3b27a", "#9a5426"], ["#f2f6fa", "#8493a5"], ["#ffe37a", "#c98a12"], ["#c9f6ff", "#3f9fc4"]];
const mlNum = n => Math.round(n).toLocaleString("en-US"), mlShort = n => n >= 1e9 ? +(n / 1e9).toFixed(2) + "B" : n >= 1e6 ? +(n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + "M" : n >= 1e5 ? Math.round(n / 1e3) + "K" : mlNum(n);
const mlTime = m => { const h = Math.floor(m / 60), r = Math.round(m % 60); return h && r ? `${h} h ${r} min` : h ? `${h} hour${h === 1 ? "" : "s"}` : `${r} minutes`; };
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
const many = (n, w) => `${mlNum(n)} ${w}${n === 1 ? "" : "s"}`, itemPic = x => x && x.id ? {src: `../icons/${x.id}.png`, to: ["item", x.id]} : null;
const CARD = {
  level: d => ({say: `reached level ${d.lv}`, facts: d.lv - d.from > 1 ? [`From level ${d.from}`] : []}),
  grind: d => ({say: `trained for ${mlTime(d.min)}`, map: d.map, facts: [d.exp && `+${mlShort(d.exp)} EXP`, d.mesos && `+${mlShort(d.mesos)} mesos`, d.lv > d.from && `Level ${d.lv}`].filter(Boolean), pics: [d.mid && {src: `../maps/small/${d.mid}.webp`, to: ["map", d.mid], wide: 1}, ...(d.drops || []).map(itemPic)].filter(Boolean)}),
  guild: d => ({say: `joined ${d.guild}`, facts: ["New guild"]}),
  gear: d => ({say: `reached gear score ${mlNum(d.score)}`, facts: ["New best", ...(d.from ? [`+${mlNum(d.score - d.from)}`] : [])]}),
  medal: d => ({say: d.got.length === 1 ? `earned ${ML_MEDALS[d.got[0][0]] || "a medal"}` : `earned ${d.got.length} medals`, facts: d.got.length === 1 ? [`${ML_RANKS[d.got[0][1]] || ""} medal`.trim()] : d.got.slice(0, 2).map(([k]) => ML_MEDALS[k] || "Medal")}),
  quest: d => ({say: `finished ${many(d.n, "quest")}`, facts: []}),
  party: d => ({say: `found a party for ${d.what}`, facts: d.n ? [`${d.n} players`] : []}),
  drop: d => ({say: `got ${d.item}`, facts: d.from ? [`Dropped by ${d.from}`] : ["New drop"], pics: [itemPic(d)].filter(Boolean)}),
  scroll: d => ({say: `scrolled ${d.item}`, facts: [d.of && `${d.ok || 0} of ${d.of} worked`, d.stats].filter(Boolean), pics: [itemPic(d)].filter(Boolean)})
};
/* the daily news (kind "news", scripts/build_news.py): several pictures in one post. A picture = {t: title, by: where the numbers come from, rows: [[picture, name, number, small line, where it leads]]};
   only what is known for that day. The players stand on a podium, the rest is a list of five */
const mlDate = (d, plus = 0) => new Date(Date.parse(d) + plus * 864e5).toLocaleDateString("en-GB", {day: "numeric", month: "long", timeZone: "UTC"}), mlPct = n => n ? `${n > 0 ? "+" : "−"}${Math.abs(n)}%` : "";
const mlPages = d => { const it = ([n, id, p, sold, up]) => [`../icons/${id}.png`, n, `${mlShort(p)} mesos`, up, sold, ["item", id]]; return [
  d.rise && {t: "Biggest price rises", by: "Cozy Markets, Windia", rows: d.rise.map(it).map(([a, n, p, up, , to]) => [a, n, mlPct(up), p, to])},
  d.players && {t: "Climbed the most", by: "ClassicRank, from level 50", podium: 1, rows: d.players.map(([n, w, lv, was, job]) => [mlAva({world: w, name: n}), n, `+${lv - was} levels`, `${was} to ${lv}`, ["char", w + "/" + n], job])},
  d.maps && {t: "Most trained on", by: `Maple Classic Tracker, ${mlDate(d.week).replace(mlDate(d.week, 6).replace(/\d+/, ""), "")} to ${mlDate(d.week, 6)}`, wide: 1, rows: d.maps.filter(m => m[2]).map(([id, n, name, street]) => [`../maps/small/${id}.webp`, name, `${mlNum(n)} players`, street, ["map", id]])},
  d.items && {t: "Most sold in a week", by: "Cozy Markets, Windia", rows: d.items.map(it).map(([a, n, p, up, sold, to]) => [a, n, `${mlNum(sold)} sold`, up ? `${p}, ${mlPct(up)}` : p, to])}].filter(x => x && x.rows.length); };
async function mlPaper(c, p, mark, n){
  const P = mlPages(p.data)[n || 0], day = Date.parse(p.data.day) / 864e5, S = ["lith", "silver", "ellinia", "orange", "pinkbean", "garden", "cherry"], X = 88, spots = [], [sky, ...pics] = await Promise.all([mlImg(`../borders/${S[(day + n * 2) % S.length]}-sky.webp`), ...P.rows.map(r => mlImg(r[0])), document.fonts.load("700 60px Onest")]); pics.pop();
  const g = c.getContext("2d"); c.width = MLW; c.height = MLH; g.imageSmoothingEnabled = false; g.fillStyle = "#33507a"; g.fillRect(0, 0, MLW, MLH); if (sky) g.drawImage(sky, (day * 37 + n * 90) % (sky.naturalWidth - 360), 0, 360, 360, 0, 0, MLW, MLH);
  const text = (t, x, y, px, w, color, max, right) => { g.font = `${w} ${px}px ${ML_FACE}`; while (max && g.measureText(t).width > max && px > 36) g.font = `${w} ${px -= 2}px ${ML_FACE}`; if (max && g.measureText(t).width > max){ while (g.measureText(t + "…").width > max) t = t.slice(0, -1); t = t.trimEnd() + "…"; } g.textAlign = right || "left"; g.fillStyle = color; g.fillText(t, x, y); };
  const soft = "rgba(255,255,255,.8)", gold = "#ffd97a";
  if (P.podium){ const k = g.createLinearGradient(0, 0, 0, MLH); [[0, .82], [.24, .6], [.36, 0], [1, 0]].forEach(([a, o]) => k.addColorStop(a, `rgba(14,20,32,${o})`)); g.fillStyle = k; } else g.fillStyle = "rgba(14,20,32,.8)"; g.fillRect(0, 0, MLW, MLH);
  text(`Daily news, ${mlDate(p.data.day)}`, X, 84, 44, 600, gold); text(P.t, X, 166, 80, 700, "#fff", MLW - 2 * X); text(P.by, X, 222, 42, 500, soft, MLW - 2 * X);
  if (P.podium) [0, 1].forEach(top => [[0, 540, 640], [1, 200, 720], [2, 880, 780]].forEach(([i, x, y]) => { const r = P.rows[i]; if (!r) return; const w = 316;   // the first in the middle; first the characters, then the blocks, so no wing covers a name
    if (!top){ if (pics[i]) g.drawImage(pics[i], x - 50 * 4, y - 88 * 4, 384, 384); return; }
    g.fillStyle = "rgba(14,20,32,.86)"; g.beginPath(); g.roundRect(x - w / 2, y, w, MLH - y + 40, [24, 24, 0, 0]); g.fill(); spots.push([r[4], x - w / 2, y - 270, w, 270 + MLH - y - 70, r[1]]);
    text(r[1], x, y + 62, 46, 650, "#fff", w - 24, "center"); text(r[2], x, y + 124, 50, 700, gold, w - 24, "center"); text(r[3], x, y + 178, 42, 500, soft, w - 24, "center"); }));
  else P.rows.forEach((r, i) => { const y = 256 + i * 148, im = pics[i], w = P.wide ? 200 : 128, end = MLW - X; g.fillStyle = "rgba(255,255,255,.1)"; g.beginPath(); g.roundRect(X, y, w, 128, 22); g.fill();
    if (im && P.wide){ const k = Math.max(w / im.naturalWidth, 128 / im.naturalHeight), a = w / k, b = 128 / k; g.save(); g.beginPath(); g.roundRect(X, y, w, 128, 22); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(im, (im.naturalWidth - a) / 2, (im.naturalHeight - b) / 2, a, b, X, y, w, 128); g.restore(); g.imageSmoothingEnabled = false; }
    else if (im){ const k = Math.min(3, 104 / im.naturalWidth, 104 / im.naturalHeight), z = k >= 1 ? Math.floor(k * 2) / 2 : k, a = im.naturalWidth * z, b = im.naturalHeight * z; g.drawImage(im, Math.round(X + (w - a) / 2), Math.round(y + (128 - b) / 2), a, b); }
    const x = X + w + 28; text(r[1], x, y + 56, 48, 650, "#fff", end - x); text(r[2], x, y + 112, 46, 700, gold); if (r[3]) text(r[3], end, y + 112, 42, 500, soft, end - x - g.measureText(r[2]).width - 60, "right"); spots.push([r[4], X - 8, y - 6, MLW - 2 * X + 16, 140, r[1]]); });
  if (mark) mlMark(g); return spots;
}
const mlMark = g => { g.font = `600 30px ${ML_FACE}`; g.textAlign = "right"; g.fillStyle = "rgba(255,255,255,.85)"; g.fillText("maple-leaf.it", MLW - 28, 44); const w = g.measureText("maple-leaf.it").width; g.save(); g.translate(MLW - 28 - w - 40, 18); g.scale(1.300, 1.300); g.fillStyle = "#ff6a55"; g.fill(new Path2D(ML_LEAF)); g.restore(); };
const mlDrawn = p => !!CARD[p.kind] || p.kind === "news", mlSay = p => p.kind === "news" ? `has the news of ${mlDate(p.data.day)}` : CARD[p.kind] ? CARD[p.kind](p.data).say : "";
function mlMedal(g, x, y, s, r){ const [a, b] = ML_METAL[r] || ML_METAL[1], cx = x + s / 2, cy = y + s * .6; g.fillStyle = "#c9372c"; g.beginPath(); g.moveTo(cx - s * .24, y + s * .06); g.lineTo(cx + s * .24, y + s * .06); g.lineTo(cx + s * .1, cy); g.lineTo(cx - s * .1, cy); g.fill(); const c = g.createLinearGradient(0, cy - s * .3, 0, cy + s * .3); c.addColorStop(0, a); c.addColorStop(1, b); g.beginPath(); g.arc(cx, cy, s * .3, 0, 7); g.fillStyle = c; g.fill();
  g.save(); g.translate(cx - s * .19, cy - s * .19); g.scale(s * .38 / 24, s * .38 / 24); g.fillStyle = "rgba(20,24,40,.5)"; g.fill(new Path2D(ML_LEAF)); g.restore(); }
async function mlCard(c, p, mark, n = 0){   // mark: with the logo, for a picture that is saved; n: which picture of the news
  if (p.kind === "news") return mlPaper(c, p, mark, n);
  const d = p.data, C = CARD[p.kind](d), S = ML_SCENES[p.kind]; let h = 0; for (const x of p.name + p.kind + C.say) h = Math.imul(h ^ x.charCodeAt(0), 16777619) >>> 0;
  const urls = (C.pics || []).slice(0, 3), [sky, me, art, ...icons] = await Promise.all([mlImg(`../borders/${S[h % S.length]}-sky.webp`), mlImg(mlAva(p)), d.mark ? mlEmblem(d.mark) : null, ...urls.map(u => mlImg(u.src)), document.fonts.load("700 60px Onest")]); icons.pop();
  const g = c.getContext("2d"); c.width = MLW; c.height = MLH; g.imageSmoothingEnabled = false;
  g.fillStyle = "#33507a"; g.fillRect(0, 0, MLW, MLH); if (sky) g.drawImage(sky, (h >>> 5) % (sky.naturalWidth - 360), 0, 360, 360, 0, 0, MLW, MLH);   // 360 high: three times
  const dim = g.createLinearGradient(0, 520, 0, 760); dim.addColorStop(0, "rgba(14,20,32,0)"); dim.addColorStop(1, "rgba(14,20,32,.84)"); g.fillStyle = dim; g.fillRect(0, 0, MLW, MLH);
  const art0 = d.mark || p.kind === "medal" || icons.some(Boolean), cx = art0 ? 400 : 540, fy = 660;   // the character: left of the pictures, else in the middle
  if (p.kind === "level"){ const l = g.createLinearGradient(cx - 220, 0, cx + 220, 0); l.addColorStop(0, "rgba(255,240,170,0)"); l.addColorStop(.5, "rgba(255,246,200,.7)"); l.addColorStop(1, "rgba(255,240,170,0)"); g.fillStyle = l; g.fillRect(cx - 220, 0, 440, fy); }
  g.fillStyle = "rgba(8,12,24,.45)"; g.beginPath(); g.ellipse(cx, fy, 114, 18, 0, 0, 7); g.fill(); if (me) g.drawImage(me, cx - 50 * 6, fy - 88 * 6, 576, 576);   // feet at 88 of 96
  // the items, right: whole steps of their own size stay sharp
  const spots = [], slots = [...icons.map((i, n) => i && Object.assign((x, y, s) => { if (urls[n].wide){ const k = Math.min(i.naturalWidth, i.naturalHeight); g.save(); g.beginPath(); g.roundRect(x, y, s, s, 28); g.clip(); g.fillStyle = "#dfe8f2"; g.fillRect(x, y, s, s); g.imageSmoothingEnabled = true; g.drawImage(i, (i.naturalWidth - k) / 2, (i.naturalHeight - k) / 2, k, k, x, y, s, s); g.restore(); return; } const w = i.naturalWidth, t = i.naturalHeight, k = Math.min((s - 40) / w, (s - 40) / t), z = k >= 1 ? Math.floor(k * 2) / 2 : k; g.imageSmoothingEnabled = k < 1; g.drawImage(i, Math.round(x + (s - w * z) / 2), Math.round(y + (s - t * z) / 2), w * z, t * z); g.imageSmoothingEnabled = false; }, {to: urls[n].to})).filter(Boolean),
    ...(art ? [(x, y, s) => g.drawImage(art, x + (s - 153) / 2, y + (s - 153) / 2, 153, 153)] : []), ...(p.kind === "medal" ? d.got.slice(0, 3).map(([, r]) => (x, y, s) => mlMedal(g, x, y, s, r)) : [])], s = 188, left = MLW - 48 - s;
  slots.forEach((f, i) => { const x = left, y = 372 - slots.length * (s + 20) / 2 + i * (s + 20); g.beginPath(); g.roundRect(x, y, s, s, 28); g.fillStyle = "rgba(14,20,32,.5)"; g.fill(); f(x, y, s); spots.push([f.to || ["say"], x, y, s, s]); });
  // the text: name, what happened (smaller until it fits, else on two lines), the numbers
  const X = 52, max = MLW - 2 * X, font = (px, w) => g.font = `${w} ${px}px ${ML_FACE}`, fit = (t, w, from, to) => { let px = from; font(px, w); while (g.measureText(t).width > max && px > to) font(px -= 2, w); return px; }, cut = t => { if (g.measureText(t).width <= max) return t; while (t && g.measureText(t + "…").width > max) t = t.slice(0, -1); return t.trimEnd() + "…"; };
  g.textAlign = "left"; let L = [C.say]; const px = fit(C.say, 700, 88, 64); if (g.measureText(C.say).width > max){ L = [""]; for (const w of C.say.split(" ")){ const t = (L[L.length - 1] + " " + w).trim(); if (g.measureText(t).width > max && L[L.length - 1] && L.length < 2) L.push(w); else L[L.length - 1] = t; } }
  const facts = C.facts.length, full = 58 + L.length * (px + 10) + (C.map ? 62 : 0) + (facts ? 66 : 0); let y = MLH - 36 - full + 46;
  fit(p.name, 600, 52, 50); g.fillStyle = "rgba(255,255,255,.82)"; g.fillText(p.name, X, y); spots.push([["me"], cx - 170, 170, 340, 500], [["me"], X - 10, y - 46, g.measureText(p.name).width + 20, 60]); y += 12; font(px, 700); g.fillStyle = "#fff"; L.forEach(t => { y += px + 6; g.fillText(cut(t), X, y); spots.push([["say"], X - 10, y - px * .8, Math.min(max, g.measureText(t).width) + 20, px + 4]); });
  if (C.map){ y += 62; font(50, 600); const t = cut(C.map), w = g.measureText(t).width; g.fillText(t, X, y); if (d.mid){ g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(X, y + 9, w, 3); spots.push([["map", d.mid], X - 10, y - 46, w + 20, 62]); } }
  y += 70;
  let x = X; C.facts.forEach((t, i) => { font(50, 500); const w = g.measureText(t).width; if (i && x + w > X + max) return; g.fillStyle = i ? "rgba(255,255,255,.82)" : "#ffd97a"; g.fillText(cut(t), x, y); x += w + 40; });
  if (mark) mlMark(g);
  return spots;
}
