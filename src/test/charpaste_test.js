// Click on the character block, then Ctrl+V with a stat window: only the stats change. Run after a build: node src/test/charpaste_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3],IMG=fs.readFileSync(__dirname+'/../testimg/stat_liam_beginner.png','base64');
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2',wasm:'application/wasm'};
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1500,height:900},deviceScaleFactor:2});
 await c.route('**/*',r=>{const u=new URL(r.request().url()); if(u.hostname!=='damagecheck.it')return r.abort();   // nothing leaves this test
  const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x)); return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
 c.setDefaultTimeout(8000);const p=await c.newPage(),errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.goto('https://damagecheck.it/'); await p.click('#welcomeTry'); await p.waitForTimeout(3000);
 const K='msacc-fire-ice-v4',st=()=>p.evaluate(k=>{const S=JSON.parse(localStorage.getItem(k));return {lv:S.level,name:S.charName,gear:JSON.stringify(Object.entries({...S.gear,...S.gearOff}).sort()),buffs:JSON.stringify(S.buffs)};},K);
 // the example character as if it was scanned
 await p.evaluate(k=>{const S=JSON.parse(localStorage.getItem(k));Object.assign(S,{charImported:true,charTemplate:false,charName:'Liam',tour:'done',buffs:{bless:true}});window.onbeforeunload=null;localStorage.setItem('T',JSON.stringify(S));},K);
 await c.addInitScript(k=>{const t=localStorage.getItem('T');if(t){localStorage.setItem(k,t);localStorage.removeItem('T');}},K); await p.reload(); await p.waitForTimeout(3000);
 const sel=()=>p.evaluate(()=>document.getElementById('charbar').classList.contains('pasting')),paste=()=>p.evaluate(b64=>{const d=new DataTransfer();d.items.add(new File([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))],'s.png',{type:'image/png'}));document.body.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));},IMG);
 if(OUT) await p.screenshot({path:OUT+'/rust.png'});
 for(const q of ['#cbAva','#inName','#cbSub']){await p.click(q,{position:{x:4,y:4}});assert(await sel(),q);await p.click('.sechead[data-c=char] b');assert(!await sel(),'click elsewhere '+q);}
 await p.click('.cbedit');await p.click('[data-cbfold=char]');assert(!await sel(),'a bar only opens');
 // Stats stands left of the open box, is not the paste spot and can be changed
 await p.fill('.cb-top .mstats [data-char=str]','123');assert(!await sel(),'typing a stat');await p.click('[data-cbfold=char]');
 assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).char.str,K),123);
 // More stats & buffs shows Stats only where there is no room beside the character
 await p.click('[data-cbfold=atk]');assert(!await p.isVisible('.mstats'),'Attack leaves Stats closed');await p.click('[data-cbfold=atk]');
 await p.click('[data-cbfold=pot]');assert(!await p.isVisible('.mstats'),'no Stats below on a wide screen');assert(await p.isVisible('.mpots'));
 await p.setViewportSize({width:950,height:900});await p.waitForSelector('#more .mstats [data-update=stat]',{state:'visible'});await p.setViewportSize({width:1500,height:900});await p.waitForSelector('.mstats',{state:'hidden'});await p.click('.cbedit');
 await p.click('#cbAva',{position:{x:4,y:4}});if(OUT) await p.screenshot({path:OUT+'/gekozen.png'});
 const a=await st();await paste();await p.waitForSelector('#impModal.open');assert(!await sel());await p.waitForSelector('#impResult',{state:'visible',timeout:60000});await p.waitForTimeout(3000);
 if(OUT) await p.screenshot({path:OUT+'/gelezen.png'});
 console.log(await p.evaluate(()=>[...document.querySelectorAll('[data-imp],#impName,#impCls')].map(e=>(e.dataset.imp||e.id)+'='+e.value).join(' ')));
 assert.match(await p.inputValue('[data-imp=exp]'),/^\d+$/,'EXP read as a number'); await p.fill('[data-imp=exp]','5,500');   // the amount has its own field and can be corrected
 const go=await p.locator('#impNext').isVisible()?'#impNext':'#impApply';await p.click(go);await p.waitForSelector('#impModal.open',{state:'detached'});await p.waitForTimeout(500);
 const z=await st();console.log(go,a.lv,'->',z.lv,a.name,z.name,await p.locator('#toast').innerText());
 if(OUT) await p.screenshot({path:OUT+'/klaar.png'});
 assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem(k)).exp,K),5500);assert.match(await p.innerText('#cbExp'),/5,500/);
 assert.notEqual(z.lv,a.lv);assert.equal(z.gear,a.gear);assert.equal(z.buffs,a.buffs);assert(!errs.length,errs.join());
 console.log('charpaste ok');await b.close();})().catch(e=>{console.error(e);process.exit(1)});
