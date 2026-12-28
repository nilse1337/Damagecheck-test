// Windows that fold out: the double arrow at the bottom folds them up (animated), the dots between boxes can be dragged, and the three buttons under the character open their window. Run after a build: node src/test/foldwin_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3],K='msacc-fire-ice-v4';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch(),errs=[];
 const open=async(o,set)=>{const c=await b.newContext({deviceScaleFactor:2,...o});c.setDefaultTimeout(8000);
  await c.route('**/*',async r=>{const u=new URL(r.request().url());
   if(u.hostname!=='damagecheck.it')return r.abort();
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('https://damagecheck.it/');await p.click('#welcomeTry');await p.waitForTimeout(1500);
  await p.evaluate(([k,set])=>{const S=JSON.parse(localStorage.getItem(k));Object.assign(S,{charTemplate:false,charImported:true,charName:'Test',tour:'done',statWin:null,skill:'fire-arrow',...set});S.char={...S.char,cls:'magician',job:'fpwizard'};window.onbeforeunload=null;localStorage.setItem('T',JSON.stringify(S));},[K,set]);
  await c.addInitScript(k=>{const t=localStorage.getItem('T');if(t){localStorage.setItem(k,t);localStorage.removeItem('T');}},K);await c.addInitScript(()=>addEventListener('DOMContentLoaded',()=>document.documentElement.classList.remove('lite')));await p.reload();await p.waitForTimeout(1500);return p;};
 const W=(p,s)=>p.$eval(s,e=>e.getBoundingClientRect().width),H=(p,s)=>p.$eval(s,e=>e.offsetHeight),pic=async(p,s,n)=>{if(OUT)await p.locator(s).screenshot({path:OUT+'/'+n+'.png'});};
 const ed=async(p,k)=>{await p.click(`.edb[data-ed=${k}]`,{position:{x:24,y:14}});await p.waitForTimeout(600);},heights=(p,box)=>p.evaluate(s=>{const e=document.querySelector(s),L=window.__hs=[],f=()=>{L.push(e.offsetHeight);L.length<90&&requestAnimationFrame(f);};f();},box);
 // folds up in steps, not at once, and is gone at the end
 const fold=async(p,box,rest=0)=>{const h=await H(p,box);await heights(p,box);await p.click(box==='#edWin'?'#edWin .edin>.ttclosew button':box+'>.ttclosew button');await p.waitForTimeout(650);const end=await H(p,box),mid=await p.evaluate(()=>window.__hs);
  assert(mid.some(x=>x<h&&x>end),`${box}: ${h} ${mid} ${end}`);assert(end<=rest,`${box} closed: ${end}`);assert.equal(await p.locator('.folding').count(),0);};
 for(const [vw,mouse] of [[1500,1],[1300,1],[1000,1]]){   // from 1366 px the page is 110%
  const p=await open({viewport:{width:vw,height:1000}},{});
  assert.equal(await p.locator('.edb:visible').count(),3,'the three buttons always stand there');assert(!await p.isVisible('#edWin'));await pic(p,'#charbar','pc-dicht-'+vw);
  // only the tops of the buttons, no arrows; the one under the mouse rises until its second line shows, also with the mouse at its lowest edge
  assert(!/want to edit/.test(await p.innerText('#charbar')));assert.equal(await p.locator('#edBox .ttclose:visible').count(),0);const top=await H(p,'#edBox');
  {const e=p.locator('.edb[data-ed=pots]'),y=async()=>(await e.boundingBox()).y,op=()=>e.locator('small').evaluate(x=>+getComputedStyle(x).opacity),b=await e.boundingBox(),y0=b.y;assert.equal(await op(),0);
   await p.mouse.move(b.x+90,b.y+b.height-20);await p.waitForTimeout(500);const y1=await y();assert(y0-y1>14,'rises');assert.equal(await op(),1);await pic(p,'#charbar','pc-muis-'+vw);await p.waitForTimeout(400);assert.equal(await y(),y1,'stays up');await p.mouse.move(5,5);await p.waitForTimeout(400);assert.equal(await y(),y0);}
  // a click: the window flows out, joined to its button by one line
  await heights(p,'#edWin');await p.click('.edb[data-ed=char]');await p.waitForTimeout(700);{const h=await H(p,'#edWin'),L=await p.evaluate(()=>window.__hs);assert(L.some(x=>x>0&&x<h),`flows out: ${L}`);}
  assert.equal(await p.locator('#edBox>.ttsvg').count(),1);await pic(p,'#charbar','pc-begin-'+vw);
  // the dots between Character and Attack (and Stats, when the three stand next to each other)
  for(const [l,r] of [...(vw>1180?[['.mstats','.cg-char']]:[]),['.cg-char','.cg-atk']]){const d=await p.locator(r+'>.potdrag').boundingBox(),x=d.x+9,y=d.y+d.height/2,w=await W(p,l),w2=await W(p,r);
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-50,y,{steps:4});await p.mouse.up();assert(Math.abs(w-50-await W(p,l))<2&&Math.abs(w2+50-await W(p,r))<2,l+r);}
  assert.equal(await p.isVisible('.cg-char>.potdrag'),vw>1180);await pic(p,'#charbar','pc-verdeeld-'+vw);
  if(vw>1180){await p.dblclick('.cg-atk>.potdrag');assert(Math.abs(await W(p,'.mstats')-await W(p,'.cg-atk'))<2,'equal again');assert.equal(await p.evaluate(()=>String(getSelection())),'','no text selected');}
  await p.hover('[data-cbfold=atk]');await p.waitForTimeout(1300);assert(/Pick the skill you attack with/.test(await p.textContent('.ftip.on')),'what Attack does');if(OUT)await p.screenshot({path:OUT+'/pc-tip-'+vw+'.png'});await p.mouse.move(5,5);await p.waitForTimeout(400);
  await p.reload();await p.waitForTimeout(1200);assert(!await p.isVisible('#edWin'),'starts closed');
  // another button: the same window goes over to that part
  for(const [k,on,off] of [['pots','.mpots','.mbuffs,#cbGroups'],['buffs','.mbuffs','.mpots,#cbGroups'],['char','#cbGroups','.mpots,.mbuffs']]){await ed(p,k);assert(await p.isVisible(on),k);assert.equal(await p.locator(off).filter({visible:true}).count(),0,k);assert.equal(await p.getAttribute(`.edb[data-ed=${k}]`,'aria-expanded'),'true');assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await pic(p,'#charbar','pc-'+k+'-'+vw);}
  assert(await p.isDisabled('[data-cbfold=char]'),'the boxes stay open on pc');assert(!await p.isVisible('#cb-char .ttclose'));await fold(p,'#edWin');assert(!await p.isVisible('#cbGroups'));assert.equal(await p.locator('#edBox>.ttsvg').count(),0,'the line goes too');await p.waitForTimeout(300);assert.equal(await H(p,'#edBox'),top,'only the tops again');
  await ed(p,'pots');await ed(p,'pots');assert(!await p.isVisible('#edWin'),'the button itself closes too');
  // the page itself never scrolls: not on opening (also on a low screen), not on closing from the bottom
  await p.setViewportSize({width:vw,height:700});for(const k of ['char','pots','buffs'])for(const go of [`.edb[data-ed=${k}]`,'[data-edclose]']){
   await p.evaluate(c=>scrollTo({top:c?edWin.getBoundingClientRect().bottom+scrollY-250:0,behavior:'instant'}),go==='[data-edclose]');await p.waitForTimeout(150);
   const L=await p.evaluate(async s=>{const L=[scrollY];document.querySelector(s).click();for(const t0=performance.now();performance.now()-t0<600;){await new Promise(requestAnimationFrame);L.push(scrollY);}return L;},go);assert(L.every(y=>y===L[0]),k+go+' scrolls '+L);}
  if(vw>1050)assert(await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return r('#cbMedals').left-r('.cb-who').right<30;}),'the medals stand beside the character');await p.context().close();}
 let p=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true},{cbFold:{char:false,atk:true}});
 for(const k of ['pots','buffs','char']){await ed(p,k);await pic(p,'#charbar','telefoon-'+k);}assert(!await p.isVisible('.potdrag'));
 await fold(p,'#cb-char');await fold(p,'#edWin');assert(await p.isVisible('#edBtns'));
 await p.click('#tbody tr');await p.waitForTimeout(600);const m=await p.locator('.mfoldbtn:visible').count();if(m){await p.locator('.mfoldbtn:visible').click();await p.waitForTimeout(500);await fold(p,'.mfold');}else console.log('monster page: no fold seen');
 p=await open({viewport:{width:1500,height:1000}},{});
 await p.evaluate(()=>[...document.querySelectorAll('.sitefoot button,.sitefoot a')].find(e=>/Help/.test(e.textContent)).click());await p.waitForTimeout(400);await p.click('.hmore>summary');await fold(p,'.hmore',60);
 p=await open({viewport:{width:800,height:1000}},{});await pic(p,'#charbar','smal-dicht');await ed(p,'char');assert(!await p.isVisible('#cb-char'),'folded on a small screen');await p.click('[data-cbfold=char]');assert(await p.isVisible('#cb-char'));await pic(p,'#charbar','smal-open');
 await p.setViewportSize({width:1500,height:1000});await p.waitForTimeout(300);assert(await p.isVisible('#cb-atk'),'wider: everything open');
 // animations off: closes at once
 p=await open({viewport:{width:1500,height:1000},reducedMotion:'reduce'},{});await p.click('.edb[data-ed=pots]',{position:{x:24,y:14}});assert(await p.isVisible('.mpots'));await p.click('#edWin .edin>.ttclosew button');await p.waitForTimeout(60);assert(!await p.isVisible('#edWin'));
 assert.deepEqual(errs,[]);console.log('ok');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
