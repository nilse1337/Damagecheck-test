// The scan notice on top of the game: opens with the share, says read / not read, closes with the scan; stopping keeps the window with the gear that was read. The shared screen is faked with a canvas.
// Against the built index.html in the repo root; run: node src/test/scanpop_test.js [a real full-screen screenshot with an item tooltip] [screenshot folder] [build folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),SHOT=process.argv[2],OUT=process.argv[3],B=process.argv[4]||R;
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2',wasm:'application/wasm'};
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1500,height:900},deviceScaleFactor:2});
 await c.route('**/*',r=>{const u=new URL(r.request().url()); if(u.hostname!=='damagecheck.it') return r.abort();
  const f=u.pathname==='/'?'/index.html':u.pathname, p=[B+f,R+f].find(p=>fs.existsSync(p)); return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
 const p=await c.newPage(); p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto('https://damagecheck.it/'); await p.click('#welcomeTry'); await p.waitForTimeout(1500);
 await p.evaluate(()=>{ Object.assign(__mfGear.S(),{charImported:false,charTemplate:false});   // the example character has a random job: take gear of any job
  const cv=window.cv=document.createElement('canvas'); cv.width=1300; cv.height=900; const x=cv.getContext('2d');
  window.map=()=>{ x.fillStyle='rgb(150,190,120)'; x.fillRect(0,0,cv.width,cv.height); };
  window.junk=()=>{ map(); x.fillStyle='rgb(20,28,60)'; x.fillRect(300,200,237,244); x.fillStyle='#fff'; x.fillRect(306,328,224,1); x.fillStyle='rgb(255,102,0)'; for(let i=0;i<6;i++) x.fillRect(310,343+16*i,3,3); };   // a tooltip without letters
  map(); setInterval(()=>{ x.fillStyle='#'+(Date.now()%2?'000':'111'); x.fillRect(0,0,1,1); },100);
  window.shares=0; navigator.mediaDevices.getDisplayMedia=async()=>{ if(window.deny) throw new Error('closed'); window.shares++; return window.st=cv.captureStream(10); }; });
 const say=()=>p.evaluate(()=>{ const w=documentPictureInPicture.window, m=w&&w.document.getElementById('m'); return m?m.className+'|'+m.textContent:null; });
 const until=async re=>{ for(let i=0;i<300;i++){ const s=await say(); if(re.test(String(s))) return s; await p.waitForTimeout(100); } assert.fail(re+' never came: '+await say()); };
 await p.evaluate(()=>{ const b=document.createElement('button'); b.dataset.update='gear'; document.body.append(b); b.click(); b.remove(); });
 await p.evaluate(()=>window.deny=1); await p.click('[data-liveupdgear]'); await p.waitForTimeout(800); assert.equal(await say(),null,'picker closed: no pop-up left');
 await p.evaluate(()=>window.deny=0); await p.click('[data-liveupdgear]'); await until(/^\|Hover an item/); await p.getByText("Can't see the scan pop-up").waitFor({timeout:5000});
 await p.evaluate(()=>junk()); console.log(await until(/^bad\|/));
 await p.evaluate(()=>map()); await p.waitForFunction(()=>__mf.LIVE.last==='',null,{timeout:20000}); await p.evaluate(()=>junk()); await p.waitForFunction(()=>__mf.LIVE.last!=='',null,{timeout:20000}); await until(/^bad\|/);   // hovering it again tries again
 const shot=async n=>{ if(OUT){ const q=c.pages().find(x=>x!==p); if(q) await q.screenshot({path:`${OUT}/${n}.png`}); await p.screenshot({path:`${OUT}/${n}-page.png`}); } };
 await shot('bad');
 if(SHOT){ await p.evaluate(async d=>{ const i=new Image(); i.src=d; await i.decode(); cv.width=i.width; cv.height=i.height; window.item=()=>cv.getContext('2d').drawImage(i,0,0); item();
   window.said=[]; const m=documentPictureInPicture.window.document.getElementById('m'); new MutationObserver(()=>said.push(m.className+'|'+m.textContent)).observe(m,{childList:true}); },'data:image/png;base64,'+fs.readFileSync(SHOT).toString('base64'));
  const one=await until(/^ok\|.*Scanned 1×/); console.log(one); await shot('ok');
  await p.evaluate(()=>{ const x=cv.getContext('2d'); window.wind=setInterval(()=>{ x.fillStyle=`hsl(${Math.random()*360} 60% 50%)`; for(let i=0;i<40;i++) x.fillRect(Math.random()*cv.width,cv.height-40,30,30); },150); }); await p.waitForTimeout(2500); assert.equal(await say(),one,'the stats stay in view'); assert.equal((await p.evaluate(()=>said)).length,1,'one change, no flashing: '+await p.evaluate(()=>said.join()));
  const n=await p.evaluate(()=>{ clearInterval(wind); map(); return __mf.LIVE.n; }); await p.waitForFunction(()=>__mf.LIVE.cur===null); await p.evaluate(()=>item()); const two=await until(/Item already scanned/); console.log(two); await shot('already'); assert.equal(await p.evaluate(()=>__mf.LIVE.n),n,'a certain item is not read again');
  await p.evaluate(()=>{ map(); __mf.LIVE.tipDone=[]; }); await p.waitForFunction(()=>__mf.LIVE.cur===null); await p.evaluate(()=>{ __mf.LIVE.last=''; item(); }); await until(/Item already scanned.*Scanned 2×/); }   // read again with the same stats
 await p.evaluate(()=>documentPictureInPicture.window.close()); await p.locator('[data-pipopen]:visible').first().waitFor(); await shot('closed'); await p.locator('[data-pipopen]:visible').first().click(); await until(/^\|Hover/);
 await p.evaluate(()=>st.getVideoTracks()[0].dispatchEvent(new Event('ended'))); await p.waitForTimeout(500); assert.equal(await say(),null,'closes with the scan');
 // updating the gear: stopping the share (button on the page or the browser's own) leaves the window as it is; Looks good stops the share by itself; with nothing read it asks to share again
 const open=()=>p.evaluate(()=>{ map(); const b=document.createElement('button'); b.dataset.update='gear'; document.body.append(b); b.click(); b.remove(); });
 const share=async()=>{ await p.click('#impLive [data-liveupdgear]'); await p.waitForFunction(()=>__mf.LIVE.stream&&__mf.LIVE.timer); };
 const end=async()=>{ await p.evaluate(()=>st.getVideoTracks()[0].dispatchEvent(new Event('ended'))); assert.equal(await p.evaluate(()=>!!__mf.LIVE.stream),false); };
 const good=p.locator('#impGear [data-impgo="done"]'), again=p.locator('#impLive [data-liveupdgear]:visible');
 await open(); await share(); await end(); await again.waitFor(); assert.equal(await good.count(),0,'nothing read: share again');
 await share(); await p.evaluate(()=>{ __mfGear.S().gear.hat={sub:100,name:'Hat A',st:{def:5},slots:7}; __mf.IMPW.slots.hat=1; __mfGear.renderImp(); }); await good.waitFor();
 const rows=()=>p.locator('#impGear .impitems').innerText(), was=await rows(); await end(); await shot('stopped');
 assert.equal(await rows(),was,'the items stay'); assert.equal(await again.count(),0,'not back to the first step');
 const on=()=>p.evaluate(()=>!!__mf.LIVE.stream);
 await p.click('#impGear [data-liveupdgear]'); await p.waitForFunction(()=>__mf.LIVE.stream&&__mf.LIVE.timer); assert.equal(await rows(),was,'sharing again keeps the items');
 await good.click(); assert.equal(await on(),false,'Looks good stops the sharing'); await p.locator('#impFinish').waitFor(); await shot('looksgood');
 await p.click('#impSumGear [data-impgo="gear"]'); assert.equal(await rows(),was,'Change: the items are still there'); await good.click(); await p.click('#impFinish'); assert.equal(await p.evaluate(()=>__mfGear.S().gear.hat.name),'Hat A'); assert.equal(await p.locator('#impModal.open').count(),0);
 await open(); await again.waitFor(); assert.equal(await good.count(),0,'the next update starts at sharing');
 console.log('scan pop-up ok'); await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
