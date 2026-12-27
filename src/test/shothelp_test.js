// The ? on the windows that take a screenshot opens the explanation for the right kind of window, and a paste goes to the window under it.
// Against the built index.html; run: node src/test/shothelp_test.js [screenshot folder] [build folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),OUT=process.argv[2],B=process.argv[3]||R;
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2',wasm:'application/wasm'};
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:OUT?2:1});
 await c.route('**/*',r=>{const u=new URL(r.request().url()); if(u.hostname!=='damagecheck.it') return r.abort();
  const f=u.pathname==='/'?'/index.html':u.pathname, p=[B+f,R+f].find(p=>fs.existsSync(p)); return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
 await c.addInitScript(()=>localStorage.setItem('dc_scantut_v1','1'));   // the explanation before a scan: statshut_test.js
 const p=await c.newPage(); p.on('pageerror',e=>{ console.log('ERR',e.message); process.exitCode=1; });
 await p.goto('https://damagecheck.it/'); await p.click('#welcomeTry'); await p.waitForTimeout(1500);
 const isOpen=id=>p.evaluate(i=>document.getElementById(i).classList.contains('open'),id), tabs=()=>p.$$eval('#shotBody [data-shottab]',e=>e.map(x=>x.dataset.shottab+(x.getAttribute('aria-pressed')==='true'?'*':'')).join());
 const shot=async n=>{ if(OUT){ await p.waitForTimeout(2600); await p.screenshot({path:`${OUT}/${n}.png`}); } };
 const help=async(sel,want)=>{ await p.locator(sel).first().click(); assert(await isOpen('shotModal'),sel); assert.equal(await tabs(),want,sel); assert.equal(await p.locator('#shotBody .shsteps > li').count(),4); };
 const paste=()=>p.evaluate(async()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=40; const f=new File([await new Promise(r=>cv.toBlob(r))],'a.png',{type:'image/png'}), d=new DataTransfer(); d.items.add(f); document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true})); });
 // the scan box on the Time to level up tile, if it is in the row
 const tile=p.locator('.lvup .shotq:visible'); if(await tile.count()){ await shot('tile'); await help('.lvup .shotq:visible','stat*,gear'); await p.keyboard.press('Escape'); }
 // a new scan: the kind follows the step, other tabs can be chosen
 await p.evaluate(()=>{ const x=document.createElement('button'); x.dataset.update='stat'; document.body.append(x); x.click(); x.remove(); });
 assert(await isOpen('impModal')); await help('#impTitle + .shotq',''); await shot('stat');
 await p.keyboard.press('Escape'); assert(!await isOpen('shotModal')); assert(await isOpen('impModal'),'Esc closes only the explanation');
 await p.click('#impModal .mhead [data-close]');
 // a new character: on the box Paste Screenshots and on each box behind it; the box itself doesn't get the click
 await p.click('#btnNewScan'); await p.waitForTimeout(500); await shot('import1'); await help('.scopt.paste > .shotq','stat*,cinfo,gear'); await p.keyboard.press('Escape'); assert.equal(await p.locator('.qopt').count(),0,'the box did not open');
 await p.click('.scopt.paste .btn'); await shot('import2'); await help('[data-qslot=gear] > .shotq','stat,cinfo,gear*'); await p.keyboard.press('Escape'); await help('[data-qslot=stat] > .shotq','stat*,cinfo,gear'); await p.keyboard.press('Escape'); assert.equal(await p.locator('.qslot.sel').count(),0);
 await p.click('#impModal .mhead [data-close]');
 await p.evaluate(()=>location.hash='#gear'); await p.waitForTimeout(500);
 // the ? sits in the top right corner of "Paste an item tooltip", at every width
 for(const w of [500,701,761,900,1001,1250,1366,1440]){ await p.setViewportSize({width:w,height:900}); const d=await p.evaluate(()=>{ const a=document.querySelector('#gpPaste > .shotq').getBoundingClientRect(), l=document.querySelector('#gpPaste .gpleft').getBoundingClientRect(); return [a.width,l.right-a.right,a.top-l.top]; }); assert(d[0]>20&&d[1]>2&&d[1]<12&&d[2]>2&&d[2]<12,w+': '+d); }
 await shot('gearpage'); await help('#gpPaste > .shotq','stat,gear*'); await shot('gear'); await p.click('[data-shottab=stat]'); assert.equal(await tabs(),'stat*,gear');
 await paste(); await p.waitForTimeout(300); assert(!await isOpen('shotModal'),'a paste closes the explanation'); await p.waitForFunction(()=>document.getElementById('gearMsg').textContent.trim(),null,{timeout:20000});
 await p.evaluate(()=>{ location.hash='#calc'; document.getElementById('friendModal').classList.add('open'); }); await help('#frTitle + .shotq',''); await shot('buddy');
 await paste(); await p.waitForTimeout(200); assert(await isOpen('friendModal')&&!await isOpen('shotModal'));
 await p.keyboard.press('Escape'); await p.setViewportSize({width:390,height:800}); await p.evaluate(()=>document.getElementById('impModal').classList.add('open')); assert(!await p.locator('#impTitle + .shotq').isVisible(),'not on a phone');
 console.log('screenshot help ok'); await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
