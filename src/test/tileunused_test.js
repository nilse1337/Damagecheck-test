// The yellow ! on the + and on the choices behind it that were never on your page: not on tiles in use. A choice loses it for good after a mouse over (phones: a tap), the + once no choice has one. Run after a build: node src/test/tileunused_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3],K='msacc-fire-ice-v4';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch();
 const open=async(vp,S)=>{const c=await b.newContext({viewport:vp,deviceScaleFactor:OUT?2:1,...(vp.width<900?{isMobile:true,hasTouch:true}:{})});
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  if(S)await c.addInitScript(([k,s])=>{if(!localStorage.getItem(k))localStorage.setItem(k,s)},[K,JSON.stringify(S)]);
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await p.goto('https://damagecheck.it/');await p.waitForSelector('#summary .tile',{state:'attached'});
  if(await p.isVisible('#welcomeClose'))await p.click('#welcomeClose');return p;};
 const cards=p=>p.$$eval('.tpcard.unused',e=>e.map(x=>x.dataset.tilekind)),plus=p=>p.locator('#summary .tadd.unused').count();
 for(const [n,vp,light] of [['pc',{width:1500,height:900}],['pc_licht',{width:1500,height:900},1],['phone',{width:390,height:844}]]){
  const p=await open(vp,{tiles:['acc','train',{id:'abc',k:'boss'}],tileOff:['weak','dmg'],tileMoved:1,charImported:1,...(light?{theme:'light'}:{})}),tel=n==='phone';
  const shot=async x=>{if(OUT){await p.waitForTimeout(700);await p.screenshot({path:`${OUT}/${n}_${x}.png`});}},add=p.locator('#summary .tadd[data-tileadd=r]:not(.txtra)'),at=l=>l.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
  assert.equal(await p.locator('#summary .tile.unused:not(.tadd)').count(),0,n+': not on tiles in use');assert(await plus(p),n+': on the +');await at(add);await shot('plus');
  if(!tel){await add.hover();assert(await plus(p),n+': stays on the + after a mouse over');}
  if(tel)await add.tap();else await add.click();
  const L=await cards(p);assert(L.includes('mesos')&&L.includes('dmg'),n);for(const k of ['acc','exph','boss'])assert(!L.includes(k),n+': in use '+k);
  await p.mouse.move(0,0);await shot('lijst');assert(!/Now:/.test(await p.innerText('#tpList')));const em=await p.$$eval('#tpList .itic',e=>e.filter(x=>!x.querySelector('img')).length);assert.equal(em,0,n+': a picture everywhere');const cut=await p.$$eval('.tpcard small,.tpcard b',e=>e.filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.innerText));assert.deepEqual(cut,[]);const c=p.locator('.tpcard[data-tilekind=mesos]');await at(c);if(tel)await c.tap();else await c.hover();
  assert(!(await cards(p)).includes('mesos'),n+': gone after a mouse over');
  await p.reload();await p.waitForSelector('#summary .tadd',{state:'attached'});assert(await plus(p),n+': still on the +');
  await at(add);if(tel)await add.tap();else await add.click();const M=await cards(p);assert(!M.includes('mesos')&&M.includes('lvl'),n+': stays away');
  // every choice seen: the + loses it too, and gets it back for a kind of tile we add later
  for(const k of M){const e=p.locator(`.tpcard[data-tilekind="${k}"]`);assert(await plus(p),n+': on the + until the last one, '+k);await e.dispatchEvent('mouseover');}
  assert.deepEqual(await cards(p),[]);assert.equal(await plus(p),0,n+': gone with the last one');
  const again=async()=>{await p.reload();await p.waitForSelector('#summary .tadd',{state:'attached'});};await again();assert.equal(await plus(p),0,n+': stays away');
  await p.evaluate(()=>{const k='dc_tused_v1';localStorage.setItem(k,JSON.stringify(JSON.parse(localStorage.getItem(k)).filter(x=>x!=='lvl')))});await again();
  assert(await plus(p),n+': a new kind shows on the +');
  assert(!p.errs.length,p.errs.join());console.log(n,'ok');await p.context().close();}
 await b.close();})().catch(e=>{console.error(e);process.exit(1)});
