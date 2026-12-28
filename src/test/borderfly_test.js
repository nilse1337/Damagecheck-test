// The 7th achievement: the notice about a new border flies to the account button, which gets a 1; on My Profile it flies to the All borders button, which glows until you chose a border. A click on the notice of a medal opens the medals window on My Profile. Without a login. Run after a build: node src/test/borderfly_test.js [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),OUT=process.argv[2],KEY='dc_medals_v1';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch();
 await Promise.all([['pc',{viewport:{width:1500,height:900}}],['phone',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}],['away',{viewport:{width:1500,height:900}}],['awayphone',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}],['calm',{viewport:{width:1500,height:900},reducedMotion:'reduce'}],['click',{viewport:{width:1500,height:900}}],['clickphone',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]].map(async([name,opt])=>{
  const c=await b.newContext(opt),errs=[]; c.setDefaultTimeout(15000);
  await c.route('**/*',r=>{const u=new URL(r.request().url()),f=path.join(R,u.pathname==='/'?'index.html':u.pathname); if(u.hostname!=='damagecheck.it')return r.abort();   // nothing leaves this test
   return fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:mime[f.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  const p=await c.newPage(); p.on('pageerror',e=>errs.push(e.message)); await p.clock.install({time:new Date('2027-01-05T12:00:00')});   // not at Christmas: that gift has its own notice
  await p.goto('https://damagecheck.it/'); await p.click('#welcomeTry'); await p.waitForTimeout(1500);
  await p.evaluate(([k,few])=>{window.onbeforeunload=null;const S=JSON.parse(localStorage.getItem('msacc-fire-ice-v4'));S.tour='done';localStorage.setItem('T',JSON.stringify(S));localStorage.setItem('msacc-lite','0');   // with animations, also without a graphics card
   localStorage.setItem(k,JSON.stringify({ev:{tour:['1']},got:few?{}:{mobs:[1,2],shop:[3],frame:[4],share:[5],tabs:[6]},row:null,rowT:0}));},[KEY,name.startsWith('click')]);   // 6, and the tour is the 7th
  await c.addInitScript(()=>{const t=localStorage.getItem('T');if(t){localStorage.setItem('msacc-fire-ice-v4',t);localStorage.removeItem('T');}});
  if(name.startsWith('click')){await p.reload();const m=p.locator('.medpop.on');await m.waitFor({timeout:40000});await p.waitForTimeout(500);if(OUT)await p.screenshot({path:`${OUT}/${name}-1.png`});await m.click();
   await p.waitForSelector('#medalModal.open');await p.waitForTimeout(700);assert.equal(await p.evaluate(()=>location.hash),'#profile');assert(await p.isVisible('#medalModal'),'stays open');assert(await p.locator('#medalBody [data-glow]').count(),'the new medal glows');if(OUT)await p.screenshot({path:`${OUT}/${name}-2.png`});
   await p.click('[data-close=medalModal]');assert(await p.isVisible('#profMedals'));assert(!errs.length,errs.join());console.log(name,'ok');return c.close();}
  await p.reload(); const away=name.startsWith('away'),one=()=>p.evaluate(()=>{const n=document.querySelector('.dcwrap > .dcnum');return !!n&&n.textContent==='1'}); if(!away) await p.evaluate(()=>{location.hash='#profile'});
  const med=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),KEY),pop=p.locator('.medpop.gift'),btn=p.locator('#profMedals .mall');
  await pop.waitFor({state:'visible',timeout:40000}); assert.match(await pop.innerText(),/New border!/); assert(!(await med()).call,'glows only after the notice has landed'); if(OUT){await p.waitForTimeout(500);await p.screenshot({path:`${OUT}/${name}-1.png`});}
  if(name!=='calm') await p.waitForFunction(()=>{const d=document.querySelector('.medpop.gift');return d&&/scale|matrix/.test(getComputedStyle(d).transform)&&new DOMMatrix(getComputedStyle(d).transform).a<.7;},null,{polling:'raf'});   // on its way, getting smaller
  await p.waitForSelector('.dcwrap > .dcnum'); assert(await one()); assert.equal(await pop.count(),0); if(OUT) await p.screenshot({path:`${OUT}/${name}-2.png`});
  if(away){await p.click('.dcwrap .dcbtn');await p.click('.dcmenu [data-dc=profile]');}
  await p.reload(); await p.waitForSelector('#profMedals .mall.call'); await p.waitForTimeout(3000); assert.equal(await p.locator('.medpop.gift').count(),0,'told once');
  await p.click('[data-medals=all]'); await p.waitForSelector('#medalModal.open'); await p.waitForTimeout(400); assert(await p.evaluate(()=>document.querySelector('#medalBody .mcard').getBoundingClientRect().top>0&&document.getElementById('frameTitle').getBoundingClientRect().top>innerHeight*.6),'All medals opens at the medals'); assert.equal(await p.inputValue('#medalInv input'),'https://damagecheck.it/','a link without a login too'); assert.match(await p.innerText('#medalBody .mlog'),/save your progress/); if(OUT) await p.screenshot({path:`${OUT}/${name}-0.png`});
  await p.click('[data-close=medalModal]'); assert(await p.locator('.mall.call').count(),'the border still waits');
  await btn.click(); await p.waitForSelector('#medalModal.open'); await p.waitForTimeout(400); assert(await one(),'stays until you chose'); assert.equal(await p.locator('.mall.call').count(),0,'the button stops glowing after the click');
  const top=await p.evaluate(()=>document.getElementById('frameTitle').getBoundingClientRect().top); assert(top>-5&&top<300,'opens at the borders: '+top); if(OUT) await p.screenshot({path:`${OUT}/${name}-3.png`});
  const f=p.locator('#medalBody [data-frame]').first(),k=await f.getAttribute('data-frame'); await f.click(); await p.locator(`[data-frame="${k}"]`).click();
  assert.deepEqual([(await med()).frame,(await med()).ev.border],[k,[k]]); await p.click('[data-close=medalModal]'); await p.waitForTimeout(500);
  assert.equal(await p.locator('.mall.call').count(),0); assert(!await one()); await p.evaluate(()=>{location.hash=''}); await p.waitForSelector('#pageCalc.on'); assert(await p.locator('#charbar.framed').count()); if(OUT) await p.screenshot({path:`${OUT}/${name}-4.png`});
  assert(!errs.length,errs.join()); console.log(name,'ok'); await c.close();
 })); await b.close();})().catch(e=>{console.error(e);process.exit(1)});
