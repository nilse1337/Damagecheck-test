// A stat window with its right half closed (DETAIL not clicked) is refused, an open one isn't; the explanation before a scan opens once; the reminder for the one closed scan of 27 Dec.
// Needs a closed and an open scan from the debug repo. Run: node src/test/statshut_test.js <damagecheck-debug clone> [build folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),DBG=process.argv[2],B=process.argv[3]||R,OUT=process.argv[4];
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',jpg:'image/jpeg',woff2:'font/woff2',wasm:'application/wasm'};
const pic=k=>{ const d=path.join(DBG,'reports',k), f=fs.readdirSync(d).find(f=>/^photo-1\./.test(f)); return path.join(d,f); };
const SHUT=pic('2026-12-27_01-03-28_115EXPS601671748341'), OPEN=pic('2026-12-24_18-33-26_mercuryxcx');
(async()=>{const b=await chromium.launch();
 const page=async(o,init)=>{ const c=await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:OUT?2:1,...o});
  await c.route('**/*',r=>{const u=new URL(r.request().url()); if(u.hostname!=='damagecheck.it') return r.abort();
   const f=u.pathname==='/'?'/index.html':u.pathname, p=[B+f,R+f].find(p=>fs.existsSync(p)); return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  if(init) await c.addInitScript(init);
  const p=await c.newPage(); p.on('pageerror',e=>{ console.log('ERR',e.message); process.exitCode=1; }); await p.goto('https://damagecheck.it/'); await p.waitForTimeout(1500); return p; };
 const isOpen=(p,id)=>p.evaluate(i=>document.getElementById(i).classList.contains('open'),id);
 const shot=async(p,n)=>{ if(OUT){ await p.waitForTimeout(700); await p.screenshot({path:`${OUT}/${n}.png`}); } };
 // PC: a new scan opens the explanation once
 let p=await page(); await p.click('#welcomeTry'); await p.waitForTimeout(500);
 await p.click('#btnNewScan'); await p.waitForTimeout(400); assert(await isOpen(p,'shotModal'),'explanation opens'); assert.equal(await p.locator('#shotBody .shgame').count(),4); await shot(p,'uitleg-pc');
 await p.click('[data-scantutok]'); assert(!await isOpen(p,'shotModal')); assert(await isOpen(p,'impModal'));
 await p.click('#impModal .mhead [data-close]'); await p.click('#btnNewScan'); await p.waitForTimeout(400); assert(!await isOpen(p,'shotModal'),'only once');
 // again from the ?
 await p.locator('.scopt.paste > .shotq').click(); await p.click('#shotBody [data-scantut]'); assert.equal(await p.locator('#shotBody .shgame').count(),4); await p.click('[data-scantutok]');
 // the paste box: closed is refused, open goes through
 await p.click('.scopt.paste .btn'); await p.setInputFiles('[data-qfile=stat]',SHUT); await p.waitForSelector('.qslot.bad',{timeout:20000}); assert.match(await p.innerText('.qslot.bad'),/right half is closed/); await shot(p,'screenshot-dicht');
 assert.match(await p.innerText('.statwarn'),/closed/); await p.click('[data-swclose]'); await p.waitForTimeout(6000); if(await p.locator('.statwarn').count()) await p.click('[data-swclose]');
 await p.click('#impNext'); assert.match(await p.innerText('#impCheck'),/DETAIL/); assert(await p.locator('#impResult').isVisible(),'not saved');
 await p.setInputFiles('[data-qfile=stat]',OPEN); await p.waitForSelector('.qslot.ok',{timeout:20000}); assert.equal(await p.locator('.statwarn').count(),0); assert(!/closed/.test(await p.innerText('#impStatus')));
 // the shared screen: a canvas in place of the game window, first closed, then open
 p=await page({},()=>{ localStorage.setItem('dc_scantut_v1','1'); });
 await p.click('#welcomeTry'); await p.waitForTimeout(500); await p.click('#btnNewScan');
 await p.exposeFunction('__pic',n=>'data:image/jpeg;base64,'+fs.readFileSync(n==='shut'?SHUT:OPEN).toString('base64'));
 await p.evaluate(async()=>{ const c=document.createElement('canvas'); c.width=2560; c.height=1440; const x=c.getContext('2d'); let im;
  window.__put=async n=>{ const i=new Image(); i.src=await window.__pic(n); await i.decode(); im=i; }; await window.__put('shut'); setInterval(()=>{ x.fillRect(0,0,2560,1440); x.drawImage(im,0,0); },100);
  navigator.mediaDevices.getDisplayMedia=async()=>c.captureStream(10); });
 await p.click('[data-livestat]'); await p.waitForSelector('#impLive .impwarn',{timeout:20000}); assert.match(await p.innerText('#impLive .impwarn'),/DETAIL/); await shot(p,'live-dicht');
 await p.waitForTimeout(2500); assert(!await p.locator('#impResult').isVisible(),'closed is never accepted');
 await p.evaluate(()=>window.__put('open')); await p.waitForSelector('#impResult',{state:'visible',timeout:20000});
 // the reminder: only for that scan, gone after a new one
 for(const [name,t,want] of [['115EXPS601671748341',Date.UTC(2026,11,27,0,3),1],['115EXPS601671748341',Date.UTC(2026,11,28),0],['Mushy',Date.UTC(2026,11,27,0,3),0]]){
  p=await page({},`if(!localStorage.getItem('dc_scantut_v1')){ localStorage.setItem('dc_scantut_v1','1'); localStorage.setItem('__KEY__',${JSON.stringify(JSON.stringify({charName:name,charImported:t,level:51}))}); }`.replace('__KEY__',await p.evaluate(()=>Object.keys(localStorage).find(k=>/"charName"|"gear"/.test(localStorage.getItem(k)||'')&&/"level"/.test(localStorage.getItem(k))))));
  assert.equal(await p.locator('#remindCalc [data-update=stat]').count(),want,name+t); if(want){ await shot(p,'reminder'); await p.click('#remindCalc [data-update=stat]'); assert(await isOpen(p,'impModal')); } }
 // phone: only when you pick a picture
 p=await page({viewport:{width:390,height:800},isMobile:true,hasTouch:true}); await p.evaluate(()=>document.getElementById('btnNewScan').click()); await p.waitForTimeout(500); assert(!await isOpen(p,'shotModal'));
 await p.locator('label:has([data-mphoto=stat])').first().click(); assert(await isOpen(p,'shotModal')); await shot(p,'uitleg-telefoon');
 const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('[data-scantutok]')]); assert(fc);
 console.log('closed stat window ok'); await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
