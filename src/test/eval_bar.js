// PC status-bar test: reads the bottom bar of <siteDir>/pc/<file> (default full_tijg.png = scanner-tests/pc_shots/tijgertje_fullscreen_1922.png) at several sizes. node eval_bar.js [files] (KS=1,1.33 sizes)
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const DIR=''+(process.env.SITE||'/home/claude/acc-sim')+'',PORT=8780;
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const srv=http.createServer((q,r)=>{let f=path.join(DIR,decodeURIComponent(q.url.split('?')[0]));if(f.endsWith('/'))f+='index.html';fs.readFile(f,(e,d)=>{if(e){r.statusCode=404;r.end();}else{if(/\.m?js$/.test(f))r.setHeader('content-type','text/javascript');if(f.endsWith('.wasm'))r.setHeader('content-type','application/wasm');r.end(d);}});}).listen(PORT);
p.on('pageerror',e=>console.log('ERR',e.message));await p.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
await p.goto('http://localhost:'+PORT+'/');await p.waitForTimeout(800);await p.evaluate(()=>window.__tess.start());
for(let i=0;i<120&&await p.evaluate(()=>window.__tess.state())!=='ready';i++)await p.waitForTimeout(500);
for(const f of (process.argv[2]||'full_tijg.png').split(','))for(const k of (process.env.KS||'1,0.8,1.25,1.6,2.4').split(',').map(Number)){
 const r=await p.evaluate(async([src,k])=>{const bm=await createImageBitmap(await (await fetch(src)).blob());const c=document.createElement('canvas');c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(bm,0,0,c.width,c.height);
  const bar=window.__statBar.cut(c,c.width,c.height);const g=window.__statBar.find(bar);const t0=performance.now();window.__tessLog=[];const r=await window.__statBar.read(bar);const pngs=window.__tessLog.map(e=>{let s='';for(let i=0;i<e.png.length;i++)s+=String.fromCharCode(e.png[i]);return btoa(s);});window.__tessLog=null;return {pngs,g,ms:Math.round(performance.now()-t0),r:r&&{values:r.values,name:r.name,txt:r.txt}};},['/pc/'+f,k]);
 r.pngs.forEach((b,i)=>0);delete r.pngs;console.log(f,k,JSON.stringify(r));}
await b.close();srv.close();})();
