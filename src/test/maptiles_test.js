// The tiles Best EXP per map and Best mesos per map: a top 5 of maps from high to low, the tile shows the first; a map opens its window, a monster on it its own. Run after a build: node src/test/maptiles_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3],K='msacc-fire-ice-v4';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
const mage=(magic,int)=>({job:'fpwizard',str:4,dex:4,luk:40,int,magic,critRate:7,critDmg:122}),hunt={job:'hunter',str:60,dex:260,int:4,luk:4,atkMin:700,atkMax:1300,critRate:5,critDmg:120},war={job:'fighter',str:220,dex:60,int:4,luk:4,atkMin:500,atkMax:1000,critRate:5,critDmg:120};
const WHO=[['mage50',50,115,mage(238,262),'fire-arrow'],['mage30',30,69,mage(144,156),'fire-arrow'],['hunter50',50,115,hunt,'arrow-bomb'],['war40',40,95,war,'power-strike'],['mage12',12,28,{...mage(58,62),job:'magician'},'energy-bolt']];
const num=t=>+t.replace(/\D/g,'');
(async()=>{const b=await chromium.launch();
 const run=async([n,level,baseAcc,char,skill],w)=>{const c=await b.newContext({viewport:{width:w,height:900},deviceScaleFactor:OUT?2:1,...(w<900?{isMobile:true,hasTouch:true}:{})});c.setDefaultTimeout(8000);
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();   // nothing leaves this test
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  await c.addInitScript(([k,s])=>localStorage.setItem(k,s),[K,JSON.stringify({level,baseAcc,char,skill,skillLv:20,charImported:true,tiles:[{id:'mx',k:'maps',g:'exp'},{id:'mm',k:'maps',g:'mesos'},'train','dmg'],tileOff:['acc','weak'],tileMoved:1})]);
  const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));const got=p.waitForResponse(/exprates/);await p.goto('https://damagecheck.it/');await got;await p.waitForTimeout(1200);
  for(const id of ['mx','mm']){const T=p.locator(`#summary [data-tid=${id}]`),name=await T.locator('.tvname').innerText(),val=num(await T.locator('.cvr.mn b').innerText());
   if(OUT&&id==='mx')await p.locator('#glanceBox').screenshot({path:`${OUT}/${n}-${w}-tiles.png`});
   await T.getByText('Show more info').click();await p.waitForTimeout(900);
   const L=await p.$$eval('#topTrain .ttrow',E=>E.map(e=>({m:e.querySelector('.ttnm').innerText,v:e.querySelector('.mpk b').innerText,far:/Lv/.test(e.querySelector('.mpk small').innerText),mobs:[...e.querySelectorAll('.ttmobs button span')].map(x=>x.innerText.trim().replace(/\s+/g,' ')).filter(Boolean).join(', ')})));
   console.log(`${n} ${w} ${id}: `+L.map(x=>`${x.m} ${x.v}${x.far?' (other level)':''} [${x.mobs}]`).join(' | '));
   assert(L.length>1&&L.length<=5,'rows: '+L.length);assert.equal(L[0].m,name);assert.equal(num(L[0].v),val);assert(L.every(x=>x.mobs&&num(x.v)>0));
   L.forEach((x,i)=>{if(i&&x.far===L[i-1].far)assert(num(x.v)<=num(L[i-1].v),'from high to low');});
   const cut=await p.$$eval('#topTrain .ttrow',E=>E.flatMap(r=>[r,...r.querySelectorAll('.ttmobs,.ttstat b')]).filter(x=>x.scrollWidth>x.clientWidth+1).map(x=>x.className));assert.deepEqual(cut,[],'cut off');
   if(OUT){await p.$$eval('.ttmobs .mobpic',E=>E.forEach(e=>{e.classList.remove('none');e.firstChild.onerror=null;e.firstChild.loading='eager';e.firstChild.src=`mobs/pic/${e.dataset.mob}.png`;}));await p.waitForTimeout(400);await p.locator('#glanceBox').screenshot({path:`${OUT}/${n}-${w}-${id}.png`});}   // the pictures come from maplestory.io, blocked here
   await p.locator('#topTrain .ttrow .ttmobs button').first().click();await p.waitForTimeout(300);assert.match(p.url(),/#monsters\/mob-\d+$/);await p.keyboard.press('Escape');await p.evaluate(()=>winShow([])).catch(()=>{});await p.goto('https://damagecheck.it/');await p.waitForTimeout(900);}
  await p.locator('#summary [data-tid=mx]').getByText('Show more info').click();await p.waitForTimeout(700);await p.locator('#topTrain .ttrow .ttrank').first().click();await p.waitForTimeout(300);assert.match(p.url(),/\/map-\d+$/,'row opens the map');
  assert(!errs.length,errs.join());await c.close();};
 for(const w of WHO)await run(w,1500);for(const w of [1001,820,701,390,320])await run(WHO[0],w);
 await b.close();console.log('ok');})().catch(e=>{console.error(e);process.exit(1);});
