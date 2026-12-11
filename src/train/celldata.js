// CHARACTER STAT window cells as the site gives them to Tesseract, at many resolutions, labelled with the real text
const { chromium } = require('playwright'); const fs = require('fs');
const OUT = '/home/claude/train/gt_cells'; fs.mkdirSync(OUT, {recursive: true});
const TRUTH = {
  '/stat_tij2.png': ["Tijgertje123","75","1534/1534","2803/2803","4423(0%)","22","5(4+1)","380(338+42)","50(49+1)","52-69","161","303","298","149","21","7%","123%","100%"],
  // held out for testing: '/stat_small.png': ["Rokusho","60","1079/1294","1055/2123","53969(4%)","105","4","302(277+25)","41(35+6)","47-62","262(+120)","260","377(+120)","131","22","7%","122%","106%","101%"],
  '/662ef11a-image.png': ["Thranduil","17","598/598","451/482","4832(43%)","0","12","10","4","80(79+1)","31-86","37","12(+10)","1","50","44","6%","120%","100%"]
};
const ed = (a, b) => { const m = a.length, n = b.length; let p = Array.from({length: n + 1}, (_, j) => j); for (let i = 1; i <= m; i++){ const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; };
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.route(/maplestory\.io|meowdb|classicrank|fonts\.g|ko-fi|ntfy|zgo/, r => r.abort());
  await p.goto('http://localhost:8765/'); await p.waitForTimeout(800); await p.evaluate(() => window.__tess.start());
  let n = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [f, truth] of Object.entries(TRUTH)){
    for (let k = 0; k < 22; k++){
      const s = k === 0 ? 1 : 0.75 + rnd() * 1.9, smooth = rnd() < 0.7, q = rnd() < 0.35 ? 0.55 + rnd() * 0.37 : 0;
      const calls = await p.evaluate(async ({f, s, smooth, q}) => {
        window.__tessLog = []; const im = new Image(); im.src = f; await im.decode();
        let c = document.createElement('canvas'); c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        const x = c.getContext('2d'); x.imageSmoothingEnabled = smooth; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
        if (q){ const u = c.toDataURL('image/jpeg', q); const j = new Image(); j.src = u; await j.decode(); x.drawImage(j, 0, 0); }
        try { await window.__tess.photo(c); } catch(e){}
        return window.__tessLog.filter(l => l.psm === 7).map(l => ({text: l.text.trim(), png: btoa(String.fromCharCode(...l.png))}));
      }, {f, s, smooth, q});
      for (const c of calls){
        const t = c.text.replace(/\s+/g, ''); if (!t) continue;
        let best = null, bd = 99; for (const g of truth){ const d = ed(t, g); if (d < bd){ bd = d; best = g; } }
        if (!best || bd > Math.max(1, Math.floor(best.length * 0.34))) continue;
        const name = `${OUT}/c${n.toString().padStart(5, '0')}`;
        fs.writeFileSync(name + '.png', Buffer.from(c.png, 'base64')); fs.writeFileSync(name + '.gt.txt', best + '\n'); n++;
      }
    }
  }
  console.log('cells', n); await b.close();
})();
