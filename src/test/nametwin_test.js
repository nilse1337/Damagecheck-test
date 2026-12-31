// Names at the stat check: I and l to choose from, ClassicRank decides when just one character fits, a name you chose stays, and the question when the window is partly outside the picture.
// Needs the debug repo. Run: node src/test/nametwin_test.js <damagecheck-debug clone> [build folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),DBG=process.argv[2],B=process.argv[3]||R,OUT=process.argv[4];
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',jpg:'image/jpeg',woff2:'font/woff2',wasm:'application/wasm',mjs:'text/javascript'};
const pic=k=>{ const d=path.join(DBG,'reports',k), f=fs.readdirSync(d).find(f=>/^photo-1\./.test(f)); return path.join(d,f); };
const CR=[['EricIsHere',68,'Magician'],['ImGod',10,'Beginner'],['lmGod',91,'Magician'],['NachoPeak',91,'Thief'],['KooriSalad',87,'Magician']];
(async()=>{const b=await chromium.launch();
 const page=async(cr=CR,o)=>{ const c=await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:OUT?2:1,...o});
  await c.route('**/*',r=>{const u=new URL(r.request().url());
   if(u.hostname==='classicrank.com'&&u.searchParams.get('names')){ const q=u.searchParams.get('names').split(','); return r.fulfill({json:{data:cr.filter(x=>q.includes(x[0].toLowerCase())).filter(x=>!u.searchParams.get('world')||u.searchParams.get('world')===(x[3]||'windia')).map(([name,level,family,world='windia'])=>({world,name,level,family}))},headers:{'access-control-allow-origin':'*'}}); }
   const one=u.hostname==='classicrank.com'&&u.pathname.match(/^\/api\/v1\/characters\/(\w+)$/), x=one&&cr.find(x=>x[0].toLowerCase()===one[1].toLowerCase()), w=x&&(x[3]||'windia');
   if(one) return x&&(u.searchParams.get('world')||w)===w?r.fulfill({json:{data:{world:w,name:x[0],level:x[1],family:x[2],job:x[2]}},headers:{'access-control-allow-origin':'*'}}):r.fulfill({status:404,json:{},headers:{'access-control-allow-origin':'*'}});
   if(u.hostname!=='damagecheck.it') return r.abort();
   const f=u.pathname==='/'?'/index.html':u.pathname, p=[B+f,R+f].find(p=>fs.existsSync(p)); return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  await c.addInitScript(()=>localStorage.setItem('dc_scantut_v1','1'));
  const p=await c.newPage(); p.on('pageerror',e=>{ console.log('ERR',e.message); process.exitCode=1; }); await p.goto('https://damagecheck.it/'); await p.waitForTimeout(1500);
  await p.click('#welcomeTry'); await p.waitForTimeout(400); await p.click('#btnNewScan'); await p.evaluate(()=>window.__tess.start()); await p.waitForFunction(()=>window.__tess.state()==='ready',null,{timeout:90000}); return p; };
 const scan=async(p,k)=>{ if(!await p.locator('[data-qfile=stat]').count()) await p.click('.scopt.paste .btn'); await p.setInputFiles('[data-qfile=stat]',pic(k)); await p.waitForSelector('.qslot.ok',{timeout:60000}); };
 const name=p=>p.inputValue('#impName'), is=(p,n)=>p.waitForFunction(n=>document.querySelector('#impName').value===n,n,{timeout:60000}), dbl=p=>p.waitForFunction(()=>/double-checked/.test(document.querySelector('#impStatus').textContent),null,{timeout:60000});
 // one character fits: its spelling, and still yours to change
 let p=await page(); await scan(p,'2026-12-28_16-21-34_EriclsHere'); await is(p,'EricIsHere'); await dbl(p); await is(p,'EricIsHere'); assert.match(await p.innerText('#impNmOk'),/on ClassicRank, Lv 68/i); assert.equal(await p.locator('.twin [aria-pressed=true]').innerText(),'I');
 if(OUT){ await p.locator('#impTwin').scrollIntoViewIfNeeded(); await p.waitForTimeout(800); await p.screenshot({path:OUT+'/keuze.png'}); }
 await p.click('.twin button:text-is("l")'); assert.equal(await name(p),'EriclsHere'); await p.waitForTimeout(1500); assert.equal(await name(p),'EriclsHere'); assert.equal(await p.locator('.twin [aria-pressed=true]').innerText(),'l');
 // two exist, the level decides
 p=await page(); await scan(p,'2026-12-27_18-04-27_ImGod'); await is(p,'lmGod');
 // not on ClassicRank: as read, you choose; a badly read name is found among what the readers saw
 p=await page([]); await scan(p,'2026-12-28_16-21-34_EriclsHere'); await dbl(p); assert.equal(await name(p),'EriclsHere'); assert.equal(await p.locator('.twin').count(),1);
 p=await page(); await scan(p,'2026-12-25_02-08-27_hlscnoPeak'); await is(p,'NachoPeak'); assert.equal(await p.locator('.gcask').count(),0,'whole window: no question');
 // from Zenith while the world stands on Windia (the default): found, and the world follows once you go on; an earlier save goes along
 const world=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('msacc-fire-ice-v4')).cozyWorld||'windia');
 p=await page([['NachoPeak',91,'Thief','zenith']]); await scan(p,'2026-12-25_02-08-27_hlscnoPeak'); await is(p,'NachoPeak'); await p.waitForFunction(()=>/Lv 91, Zenith/.test(document.querySelector('#impNmOk').textContent)); assert.equal(await world(p),'windia','not before you go on');
 await p.click('#impNext'); await p.waitForFunction(()=>JSON.parse(localStorage.getItem('msacc-fire-ice-v4')).cozyWorld==='zenith'); if(OUT) await p.screenshot({path:OUT+'/zenith-scan.png'});
 // typed on a phone, with Windia picked
 p=await page([['Zeni',50,'Thief','zenith']],{viewport:{width:390,height:844},isMobile:true,hasTouch:true}); await p.click('[data-impman=stat]'); await p.fill('#manName','zeni'); await p.click('[data-man=find]'); await p.waitForSelector('.crfound'); assert.match(await p.innerText('.crfound'),/Zeni/); assert.equal(await p.inputValue('[data-imp=level]'),'50'); assert.equal(await world(p),'zenith'); if(OUT) await p.screenshot({path:OUT+'/zenith-naam.png'});
 // other game font, and an older save with the wrong letter doesn't win from ClassicRank
 p=await page(); await p.evaluate(()=>localStorage.setItem('msacc-history-v1',JSON.stringify({pics:{},snaps:[{id:'x',name:'KooriSaIad',world:'windia',lv:87,t:Date.now(),st:{},gear:{}}]}))); await p.reload(); await p.waitForTimeout(1500);
 await p.click('#btnNewScan'); await p.evaluate(()=>window.__tess.start()); await p.waitForFunction(()=>window.__tess.state()==='ready',null,{timeout:90000});
 await scan(p,'2026-12-30_23-23-02_KooriSaIad'); await is(p,'KooriSalad');
 // the top is outside the picture: Yes = go on and type the name, No = another scan
 p=await page([],{viewport:{width:390,height:844},isMobile:true,hasTouch:true}); const add=()=>p.setInputFiles('[data-mphoto=stat]',pic('2026-12-24_16-47-13_THIEF'));
 await add(); await p.waitForSelector('.gcask',{timeout:90000}); assert.match(await p.innerText('.gcask'),/Stat window outside screen[^]*top[^]*Want to continue\?/); if(OUT) await p.screenshot({path:OUT+'/buiten-beeld.png'});
 await p.click('[data-out="1"]'); assert.equal(await name(p),''); assert(await p.locator('#impResult').isVisible());
 p=await page([],{viewport:{width:390,height:844},isMobile:true,hasTouch:true}); await add(); await p.waitForSelector('.gcask',{timeout:90000}); await p.click('[data-out=""]'); assert(!await p.locator('#impResult').isVisible()); assert(await p.locator('[data-mphoto=stat]').count(),'choose again');
 await b.close(); if(!process.exitCode) console.log('ok'); })().catch(e=>{ console.error(e); process.exit(1); });
