// node src/test/friends_test.js [a real screenshot as png] : reading the buddy list (a window drawn here with the measures and letters of the real one), sorting, jobs
// Real screenshots hold other players' names, so they don't belong in this repository
const fs = require("fs"), assert = require("assert"), rd = f => fs.readFileSync(__dirname + "/../" + f, "utf8"), ocr = rd("ocr.js"), fr = rd("friends.js"), tess = rd("tess.js");
const StatOCR = new Function(ocr + ";return StatOCR")(), FONT = new Function("return " + ocr.match(/const NAME_FONT = (\{.*?\});/)[1])();
const {frSorted, frJob, frAlike} = new Function(rd("jobs.js") + ";" + tess.match(/function editDist[\s\S]*?\nconst normTxt.*/)[0] + ";const FR = {seed:1};" + fr.match(/const frMix = [\s\S]*?\n}/)[0] + ";" + fr.match(/const FR_JOBS = [\s\S]*?\n}/)[0] + ";" + fr.match(/const frAlike = .*/)[0] + ";return {frSorted, frJob, frAlike}")();
function win(rows, o = {}){   // the window at (40, 30) in a noisy game, blown up s times; o.cut = pixels the list is scrolled
  const s = o.s || 1, w = 400, h = 430, X = 43, Y = 73, P = new Uint32Array(w * h); for (let i = 0; i < P.length; i++) P[i] = 0xff000000 | (Math.imul(i + 1, 2654435761) >>> 9 & 0xbfbfbf);
  const box = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) P[(Y + y) * w + X + x] = c; }, C = (r, g, b) => (0xff000000 | b << 16 | g << 8 | r) >>> 0;
  const text = (t, x, y, c, y1 = 999) => { for (const ch of t){ if (!FONT[ch]){ x += 4; continue; } const [r0, r] = FONT[ch], R = r.split("|"); R.forEach((l, j) => [...l].forEach((q, i) => { if (q === "#" && y + r0 + j <= y1) P[(Y + y + r0 + j) * w + X + x + i] = c; })); x += Math.max(...R.map(l => l.length)) + 1; } };
  box(-1, -40, 306, 300, C(245, 246, 247)); box(8, -20, 78, -1, o.tab === false ? C(189, 189, 189) : C(255, 133, 161)); box(0, 0, 305, 0, C(172, 0, 0)); box(0, 1, 305, 1, C(196, 0, 0)); box(0, 2, 305, 2, C(203, 0, 0));
  box(5, 13, 285, 39, C(74, 131, 188)); text("55", 245, 21, 0xffffffff); box(258, 20, 258, 30, 0xffffffff); text("60", 261, 21, 0xffffffff); box(5, 65, 283, 81, C(205, 217, 227)); box(6, 82, 282, 270, 0xffffffff); box(5, 271, 301, 284, C(225, 231, 237));
  box(290, 13, 302, 262, C(231, 231, 231)); if (o.end) box(290, 230, 302, 249, C(85, 136, 170)); else box(290, 27, 302, 50, C(85, 136, 170));
  rows.forEach(([n, j, l, off], i) => { const y = 90 + i * 18 - (o.cut || 0), c = off ? C(170, 170, 170) : 0xff000000; if (y > 270) return; text(n, 28, y, c, 270); text(j, 127, y, c, 270); text(String(l), 229, y, c, 270); });
  const D = new Uint32Array(w * h * s * s); for (let y = 0; y < h * s; y++) for (let x = 0; x < w * s; x++) D[y * w * s + x] = P[Math.floor(y / s) * w + Math.floor(x / s)];
  return {width:w * s, height:h * s, data:new Uint8ClampedArray(D.buffer)};
}
const R = [["Thranduil", "Bandit", 75], ["Tijgertje123", "Assassin", 101], ["xArwen", "Spearman", 47, 1], ["Spitfire", "Rogue", 23, 1], ["BowGuy77", "Hunter", 38], ["Mage", "Cleric", 200], ["Zed", "Beginner", 8, 1], ["KnightOfNi", "Page", 46], ["Jyqg", "Fighter", 91], ["Quill", "Crossbowman", 60], ["Hidden", "Bandit", 11]];
for (const s of [1, 2, 3]){ const r = StatOCR.buddies(win(R, {s})); assert.deepEqual(r.rows.map(x => [x.name, x.lv]), R.slice(0, 10).map(x => [x[0], x[2]]), "scale " + s); assert.deepEqual(r.rows.map(x => frJob(x.job)), ["bandit", "assassin", "spearman", "thief", "hunter", "cleric", "beginner", "page", "fighter", "crossbowman"]); assert.equal(r.total, 55); assert.equal(r.more, true); }
for (let cut = 0; cut < 18; cut++){ const n = StatOCR.buddies(win(R, {cut})).rows.map(x => x.name); assert(n.length >= 9 && n.every(x => R.some(y => y[0] === x)), "a row that is partly in view is never misread: " + cut + " " + n); }
assert.equal(StatOCR.buddies(win(R, {end:1})).more, false); assert.deepEqual(StatOCR.buddies(win(R, {tab:false})), {tab:false}); assert.equal(StatOCR.buddies({width:400, height:50, data:win(R).data.slice(0, 400 * 50 * 4)}), null);
assert.equal(frJob("Wizard Ice Lightning"), "ilwizard"); assert.equal(frJob("WizardFirePoison"), "fpwizard"); assert.equal(frJob("Xqzw"), null); assert.deepEqual(frAlike("Iris"), ["lris"]);
const F = [{name:"bob", job:"cleric", lv:30}, {name:"Al", job:"bandit", lv:50}, {name:"Cy", job:"ilwizard", lv:40}], by = k => frSorted(F, k).map(f => f.name).join();
assert.equal(by("az"), "Al,bob,Cy"); assert.equal(by("za"), "Cy,bob,Al"); assert.equal(by("lvd"), "Al,Cy,bob"); assert.equal(by("lva"), "bob,Cy,Al"); assert.equal(by("job"), "Cy,bob,Al"); assert.equal(by("mix").length, 9);
console.log("friends ok");
if (process.argv[2]){ const b = require("child_process").execFileSync("python3", ["-c", "import sys\nfrom PIL import Image\ni=Image.open(sys.argv[1]).convert('RGBA');sys.stdout.buffer.write(i.width.to_bytes(4,'little')+i.height.to_bytes(4,'little')+i.tobytes())", process.argv[2]], {maxBuffer:1e9});
  const r = StatOCR.buddies({width:b.readUInt32LE(0), height:b.readUInt32LE(4), data:new Uint8ClampedArray(b.buffer.slice(b.byteOffset + 8, b.byteOffset + b.length))}); console.log(r && r.rows ? {...r, rows:r.rows.map(x => `${x.name} · ${frJob(x.job)} · ${x.lv}`)} : r); }
