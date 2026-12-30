// STR, DEX, INT and LUK are found by their green labels, right under the pink ones: an Omok board next to the stat window (a column of squares in about that colour) must not be taken for them (Niels, 30 Dec).
// Needs the debug repo. Run: node src/test/omok_test.js <damagecheck-debug clone> [build folder]
const {chromium} = require("playwright"), assert = require("assert"), fs = require("fs"), path = require("path");
const R = path.join(__dirname, "../.."), B = process.argv[3] || R, d = path.join(process.argv[2], "reports/2026-12-24_18-33-26_mercuryxcx"), PIC = path.join(d, fs.readdirSync(d).find(f => /^photo-1\./.test(f)));
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.route("**/*", r => { const u = new URL(r.request().url()), f = path.join(B, u.pathname === "/" ? "index.html" : u.pathname); return u.hostname === "damagecheck.it" && /^\/($|scan\.js)/.test(u.pathname) ? r.fulfill({body: fs.readFileSync(f), contentType: /js$/.test(f) ? "text/javascript" : "text/html"}) : r.abort(); });
  await p.goto("https://damagecheck.it/"); await p.waitForFunction(() => { try { return !!StatOCR; } catch (e) { return false; } });
  const [plain, board] = await p.evaluate(async src => { const i = new Image(); i.src = src; await i.decode();
    return [0, 1].map(on => { const c = document.createElement("canvas"), x = c.getContext("2d"), W = 600; c.width = i.naturalWidth + W; c.height = Math.max(i.naturalHeight, 700); x.fillStyle = "#345"; x.fillRect(0, 0, c.width, c.height);
      if (on) for (let r = 0; r < 14; r++) for (let k = 0; k < 7; k++){ x.fillStyle = "#c8c850"; x.fillRect(20 + k * 80, 10 + r * 48, 78, 46); }
      x.drawImage(i, W, 0); const v = window.__statLive.read(c, c.width, c.height).res.values; return [v.str, v.dex, v.int, v.luk]; }); }, "data:image/png;base64," + fs.readFileSync(PIC).toString("base64"));
  assert(plain.every(v => v > 3), "read without a board: " + plain); assert.deepEqual(board, plain, "the board changes nothing");
  console.log("omok board ok", plain.join(" ")); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
