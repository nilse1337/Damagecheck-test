// Windows that fold out: the double arrow at the bottom folds them up (animated), and the line between Potions and Buffs can be dragged. Run after a build: node src/test/foldwin_test.js [site folder] [screenshot folder]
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
 const corner=p=>p.evaluate(()=>{const c=document.querySelector('#charbar').getBoundingClientRect(),n=document.querySelector('#btnMore').getBoundingClientRect();return n.top-c.top<30&&c.right-n.right<30;});
 // folds up in steps, not at once, and is gone at the end
 const fold=async(p,box,rest=0)=>{const h=await H(p,box);await p.click(box+'>.ttclosew button');await p.waitForTimeout(150);const mid=await H(p,box);await p.waitForTimeout(500);const end=await H(p,box);
  assert(mid<h&&mid>end,`${box}: ${h} ${mid} ${end}`);assert(end<=rest,`${box} closed: ${end}`);assert.equal(await p.locator('.folding').count(),0);};
 for(const [vw,mouse] of [[1500,1],[1300,1],[1000,1]]){   // from 1366 px the page is 110%
  const p=await open({viewport:{width:vw,height:1000}},{moreOpen:true,cbFold:{char:false,atk:false}});
  await pic(p,'#charbar','pc-alles-'+vw);
  {
   await p.$eval('#potDrag',e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(150);
   const a=await W(p,'.mpots'),d=await p.locator('#potDrag').boundingBox(),x=d.x+d.width/2,y=d.y+d.height/2;
   await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+60,y);await p.mouse.move(x+120,y,{steps:4});const l=await p.locator('#potDrag').boundingBox();
   assert(Math.abs(l.x-d.x-120)<2,`the line stays under the mouse: ${l.x-d.x}`);await p.mouse.up();await p.waitForTimeout(100);await pic(p,'#charbar','pc-gesleept-'+vw);
   const w=await W(p,'.mpots');assert(w-a>100);await p.reload();await p.waitForTimeout(1200);assert(Math.abs(await W(p,'.mpots')-w)<2,'the width is kept');
   await p.focus('#potDrag');await p.keyboard.press('ArrowLeft');assert(await W(p,'.mpots')<w);await p.dblclick('#potDrag');assert(Math.abs(await W(p,'.mpots')-a)<2,'back to half and half');
   const e=await p.locator('#potDrag').boundingBox(),z=e.y+e.height/2;await p.mouse.move(e.x+9,z);await p.mouse.down();await p.mouse.move(5,z);await p.mouse.up();assert(await W(p,'.mpots')>200,'never too narrow');
  }
  assert(await p.isDisabled('[data-cbfold=char]'),'the boxes stay open on pc');assert(!await p.isVisible('#cb-char .ttclose'));await fold(p,'#more');assert(!await p.isVisible('#cbGroups'),'the whole editor closes');
  assert(await corner(p),'the button is in the top right corner');await pic(p,'#charbar','pc-dicht-'+vw);
  await p.reload();await p.waitForTimeout(1200);assert.equal(await p.isVisible('#more'),false,'stays closed');await p.click('#btnMore');assert(await H(p,'#more')>200,'opens again');await p.context().close();}
 let p=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true},{cbFold:{char:false,atk:true}});
 await p.click('#btnMore');for(const s of ['.mpots','.mbuffs'])await p.click(s+' > h4');await p.waitForTimeout(500);assert(!await p.isVisible('#potDrag'));await pic(p,'#charbar','telefoon');
 await fold(p,'.mpots',70);await fold(p,'.mbuffs',70);await fold(p,'#cb-char');await fold(p,'#more');assert(await p.isVisible('#btnMore'));assert(!await p.isVisible('#cbGroups'),'the whole editor closes');
 await p.click('#tbody tr');await p.waitForTimeout(600);const m=await p.locator('.mfoldbtn:visible').count();if(m){await p.locator('.mfoldbtn:visible').click();await p.waitForTimeout(500);await fold(p,'.mfold');}else console.log('monster page: no fold seen');
 p=await open({viewport:{width:1500,height:1000}},{moreOpen:true});await p.addStyleTag({content:'.medpop,.sitefoot,.kofi,#kofi,.savechar,[class*=kofi]{display:none!important}'});await p.waitForTimeout(300);await p.hover('#potDrag');await pic(p,'#charbar','venster');
 await p.evaluate(()=>[...document.querySelectorAll('.sitefoot button,.sitefoot a')].find(e=>/Help/.test(e.textContent)).click());await p.waitForTimeout(400);await p.click('.hmore>summary');await fold(p,'.hmore',60);
 p=await open({viewport:{width:800,height:1000}},{});{assert(await corner(p),'corner, narrow');}await pic(p,'#charbar','smal-dicht');await p.click('#btnMore');await p.waitForTimeout(600);assert(!await p.isVisible('#cb-char'),'folded on a small screen');await p.click('[data-cbfold=char]');assert(await p.isVisible('#cb-char'));await pic(p,'#charbar','smal-open');
 await p.setViewportSize({width:1500,height:1000});await p.waitForTimeout(300);assert(await p.isVisible('#cb-atk'),'wider: everything open');
 // animations off: closes at once
 p=await open({viewport:{width:1500,height:1000},reducedMotion:'reduce'},{moreOpen:true});await p.click('#more>.ttclosew button');await p.waitForTimeout(60);assert(!await p.isVisible('#more'));
 assert.deepEqual(errs,[]);console.log('ok');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
