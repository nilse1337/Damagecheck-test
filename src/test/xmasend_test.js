// Every 1 December the Christmas style comes back (once by itself, whoever switches away stays away). 1 January, 10:00 on the visitor's own clock: the Christmas style (button 7) and the lights are gone and style 1 is on, also on a page that is open at that moment; another style stays. Run after a build: node src/test/xmasend_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.resolve(process.argv[2]||path.join(__dirname,'../..')),OUT=process.argv[3];
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch();
 const open=async(tz,time,style,file='')=>{const c=await b.newContext({viewport:{width:1500,height:900},timezoneId:tz}),errs=[];
  await c.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(R,u.pathname==='/'?'index.html':u.pathname); if(u.hostname!=='damagecheck.it')return r.abort();   // nothing leaves this test
   return fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:mime[f.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  if(style)await c.addInitScript(s=>{if(!localStorage.getItem('msacc-xmas26')){localStorage.setItem('msacc-xmas26','1');localStorage.setItem('msacc-ny26','1');localStorage.setItem('msacc-style',s);}},style);
  const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message)); await p.clock.install({time:new Date(time)}); await p.goto('https://damagecheck.it/'+file); await p.waitForTimeout(800); return {p,c,errs};};
 const look=p=>p.evaluate(()=>({style:document.querySelector('.dbgstyle .on').textContent,seven:!!document.querySelector('.dbgstyle [data-st="9"]'),lights:document.querySelectorAll('#xlights .b').length>0,snow:!!document.getElementById('st9bg')||document.body.classList.contains('st9'),saved:localStorage.getItem('msacc-style')}));
 const gone=s=>({style:s==='10'?'8':s,seven:false,lights:false,snow:false,saved:s});
 // open at the moment itself, in three time zones (10:00 there, as UTC)
 for(const [tz,at] of [['Europe/Amsterdam','2027-01-01T09:00:00Z'],['America/Los_Angeles','2027-01-01T18:00:00Z'],['Asia/Tokyo','2027-01-01T01:00:00Z']]){
  const {p,c,errs}=await open(tz,new Date(+new Date(at)-5*60e3),'9'); let l=await look(p); assert.deepEqual([l.style,l.seven,l.lights],['7',true,true],tz+' before');
  if(OUT)await p.screenshot({path:`${OUT}/voor.png`});
  await p.clock.runFor(7*60e3); await p.waitForTimeout(300); assert.deepEqual(await look(p),gone('1'),tz+' after'); if(OUT)await p.screenshot({path:`${OUT}/na.png`});
  await p.reload(); await p.waitForTimeout(500); assert.deepEqual(await look(p),gone('1'),tz+' reload'); assert(!errs.length,errs.join()); await c.close();}
 // opened later: on Christmas and on another style
 for(const [s,w] of [['9','1'],['6','4'],['10','10']]){const {p,c,errs}=await open('Europe/Amsterdam','2027-01-03T12:00:00Z',s),l=await look(p),g=gone(w); if(s==='6')g.saved='6'; assert.deepEqual(l,g,'later '+s); assert(!errs.length,errs.join()); await c.close();}
 // next years: gone in November, back by itself on 1 December 2027 for someone who had it in 2026 or chose another style, switching away holds, New Year once by itself from 30 December, Christmas gone again on 1 January 2028
 for(const s of ['9','6']){const {p,c,errs}=await open('Europe/Amsterdam','2027-11-30T22:00:00Z',s),at=async t=>{await p.clock.setSystemTime(new Date(t));await p.reload();await p.waitForTimeout(500);return look(p);}; assert.equal((await look(p)).seven,false,'November');
  let l=await at('2027-12-01T08:00:00Z'); assert.deepEqual([l.style,l.seven,l.lights,l.saved],['7',true,true,'9'],'December 2027 '+s);
  if(s==='6'){await p.evaluate(()=>document.querySelector('.dbgstyle [data-st="6"]').click()); assert.equal((await at('2027-12-20T08:00:00Z')).saved,'6'); }
  l=await at('2028-01-01T08:59:00Z'); assert.deepEqual([l.style,l.seven,l.saved],['9',true,'12'],'New Year 2028 '+s); if(s==='6')await p.evaluate(()=>document.querySelector('.dbgstyle [data-st="6"]').click());
  assert.deepEqual(await at('2028-01-01T09:01:00Z'),s==='6'?{...gone('4'),saved:'6'}:{style:'9',seven:false,lights:false,snow:true,saved:'12'},'January 2028 '+s);
  if(s==='9')assert.deepEqual(await at('2028-01-08T09:00:00Z'),gone('1'),'after New Year 2028'); assert(!errs.length,errs.join()); await c.close();}
 // the start of New Year, 30 December 7:00 on everyone's own clock: before it nothing changes, after it a new visitor and whoever had another style start on it, once
 for(const [tz,at] of [['Europe/Amsterdam','2026-12-30T06:00:00Z'],['America/Los_Angeles','2026-12-30T15:00:00Z'],['Asia/Tokyo','2026-12-29T22:00:00Z']]){const {p,c,errs}=await open(tz,new Date(+new Date(at)-2*60e3)),go=async m=>{await p.clock.setSystemTime(new Date(+new Date(at)+m*60e3));await p.reload();await p.waitForTimeout(500);return (await look(p)).style;},pick=n=>p.evaluate(n=>document.querySelector(`.dbgstyle [data-st="${n}"]`).click(),n);
  assert.equal((await look(p)).style,'7',tz+' new visitor before New Year'); if(tz[0]==='A')await pick('6'); assert.equal(await go(-1),tz[0]==='A'?'4':'7'); assert.equal(await go(1),'9',tz+' New Year by itself'); await pick('7'); assert.equal(await go(5),'5','switching away holds'); assert(!errs.length,errs.join()); await c.close();}
 // New Year (button 9): only 30 December 7:00 until 7 January 10:00; other layers than Christmas; whoever still has it afterwards goes to style 1, also on an open page
 for(const [t,s,on] of [['2026-12-29T12:00:00Z','12',0],['2026-12-30T05:55:00Z','12',0],['2026-12-30T06:05:00Z','12',1],['2027-01-07T08:55:00Z','12',1],['2027-01-07T09:05:00Z','12',0],['2027-01-02T12:00:00Z','6',1]]){const {p,c,errs}=await open('Europe/Amsterdam',t,s);
  const ny=()=>p.evaluate(()=>({b:!document.querySelector('.dbgstyle [data-st="12"]').hidden,on:document.body.classList.contains('ny'),town:!!document.querySelector('#st9bg .nytown'),saved:localStorage.getItem('msacc-style')})),want=(b,o)=>({b:!!b,on:!!o,town:!!o,saved:o?'12':s==='12'?'1':s});
  await p.evaluate(()=>document.documentElement.classList.remove('lite')); if(on&&s==='12')await p.evaluate(()=>document.querySelector('.dbgstyle [data-st="12"]').click()); assert.deepEqual(await ny(),want(on,on&&s==='12'),'New Year '+t+' '+s);
  if(t.includes('05:55')){await p.clock.runFor(7*60e3);assert((await ny()).b,'New Year begins on an open page');}
  if(t.includes('08:55')){await p.clock.runFor(7*60e3);assert.deepEqual(await ny(),want(0,0),'New Year over');}
  if(t.includes('06:05')){const at=()=>p.evaluate(()=>{const r=q=>document.querySelector(q).getBoundingClientRect();return {town:r('.nytown').bottom-innerHeight,ben:r('.nyben').top,under:r('.nyunder').bottom-innerHeight};}); await p.evaluate(()=>dispatchEvent(new Event('scroll'))); await p.clock.runFor(200); let a=await at(); assert(Math.abs(a.town)<2&&a.ben>=0,'the whole city at the top of the page');
   await p.evaluate(()=>{const d=document.createElement('div');d.style.height='9000px';document.querySelector('main').append(d);scrollTo(0,1e6);dispatchEvent(new Event('scroll'));}); await p.clock.runFor(400); await p.waitForTimeout(200); await p.clock.runFor(200); a=await at(); assert(a.town<-900&&a.under>=0,'a longer page has ground all the way down');
   // the animals stand somewhere else every time; the monkey and the cat on a rope never as far from the middle as each other
   const pets=()=>p.evaluate(()=>[...document.querySelectorAll('.nyunder .nyp')].map(e=>[e.className,...['--k','--x','--y'].map(v=>+e.style.getPropertyValue(v))])),l1=await pets();
   await p.evaluate(()=>{document.querySelector('.dbgstyle [data-st="9"]').click();document.querySelector('.dbgstyle [data-st="12"]').click();});const l2=await pets();assert(l1.length>60&&l1.length===l2.length&&l1.join()!==l2.join(),'animals moved');
   for(const l of [l1,l2])for(const f of [n=>n<1920,n=>n>=1920]){const [m,c]=[0,1].map(k=>l.find(e=>e[0].includes(' b')&&e[1]===k&&f(e[3])));assert(m[2]*c[2]<0&&Math.abs(Math.abs(m[2])-Math.abs(c[2]))>100&&m[3]!==c[3],'ropes not mirrored');}
   await p.evaluate(()=>document.querySelector('.dbgstyle [data-st="9"]').click());assert(await p.evaluate(()=>!document.querySelector('.nytown')&&!!document.querySelector('#st9bg .town')&&document.querySelectorAll('#st9bg,#st9aurora,#st9snow').length===3),'Christmas again');}
  assert(!errs.length,errs.join()); await c.close();}
 // the admin page: only the lights
 {const {p,c}=await open('Europe/Amsterdam','2027-01-01T08:55:00Z',null,'admin.html'),n=()=>p.locator('#lights .b').count(); assert(await n()>0); await p.clock.runFor(7*60e3); assert.equal(await n(),0); await c.close();}
 await b.close(); console.log('ok');})().catch(e=>{console.error(e);process.exit(1);});
