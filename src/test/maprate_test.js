// A map's EXP and mesos per hour only stand for the monsters that bring in much of it: Red Snail never gets Deep Valley I's number, no monster loses its number. Run after a build: node src/test/maprate_test.js [site folder] [folder for screenshots]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3],K='msacc-fire-ice-v4';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
const mage=(magic,int)=>({job:'fpwizard',str:4,dex:4,luk:40,int,magic,critRate:7,critDmg:122}),hunt={job:'hunter',str:60,dex:260,int:4,luk:4,atkMin:700,atkMax:1300,critRate:5,critDmg:120};
const WHO=[['mage50',50,115,mage(238,262),'fire-arrow'],['mage30',30,69,mage(144,156),'fire-arrow'],['hunter50',50,115,hunt,'arrow-bomb'],['mage12',12,28,{...mage(58,62),job:'magician'},'energy-bolt'],['mage50 poor ACC',50,14,mage(238,262),'fire-arrow']];
(async()=>{const b=await chromium.launch(),num=t=>+t.replace(/\D/g,'');
 const open=async S=>{const c=await b.newContext({viewport:{width:1500,height:1000},deviceScaleFactor:OUT?2:1});
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();   // nothing leaves this test
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  if(S)await c.addInitScript(([k,s])=>localStorage.setItem(k,s),[K,JSON.stringify(S)]);
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));const got=p.waitForResponse(/exprates/);await p.goto('https://damagecheck.it/');await got;await p.waitForTimeout(900);return p;};
 const one=async([n,level,baseAcc,char,skill],g,hk)=>{const p=await open({level,baseAcc,char,skill,skillLv:20,trainGoal:g,hitsKill:hk,charImported:true,tiles:['train']});
  await p.locator('#summary [data-tid=train]').getByText('Show more info').click();await p.waitForTimeout(900);
  const L=await p.$$eval('#topTrain .ttrow',(E,g)=>E.map(e=>({n:e.querySelector('.ttnm').innerText,v:e.querySelector(g==='mesos'?'.ttmph b':'.ttxr b').innerText,by:e.querySelector(g==='mesos'?'.ttmph small':'.ttxr small').innerText.replace(/\s+/g,' ')})),g);
  console.log(`${n} ${g}${hk?' '+hk+' hit':''}: `+L.map(x=>`${x.n} ${x.v}${/Lv/.test(x.by)?' ('+x.by.match(/Lv \d+/)[0]+')':''}`).join(' | '));
  if(OUT)await p.locator('#glanceBox').screenshot({path:`${OUT}/${n}-${g}-${hk}.png`});
  assert(L.length&&L.every(x=>num(x.v)>0),'every monster has a number');
  const est=L.map(x=>x.v[0]==='~');assert(est.every((e,i)=>e||!est[i-1]),'estimates come after tracked maps');
  L.forEach((x,i)=>{if(i&&est[i]&&est[i-1])assert(num(x.v)<=num(L[i-1].v),'estimates from high to low');if(x.n==='Red Snail')assert(est[i]&&num(x.v)<30000,'Red Snail: '+x.v);});
  assert(!p.errs.length,p.errs.join());await p.context().close();};
 const J=WHO.flatMap(w=>['mesos','exphr'].flatMap(g=>[0,1].map(h=>()=>one(w,g,h))));
 J.push(async()=>{const p=await open();await p.click('#welcomeClose');await p.click('[data-tileask=mesos]');await p.waitForTimeout(900);const t=await p.locator('#summary .tile',{hasText:'Best mesos per hour'}).innerText();
  console.log('question tile, no character: '+t.replace(/\s+/g,' ').slice(0,110));assert(/mesos \/ hr/i.test(t)&&!/Red Snail/.test(t.split(/next up/i)[0]),t);if(OUT)await p.locator('#glanceBox').screenshot({path:OUT+'/ask.png'});assert(!p.errs.length,p.errs.join());});
 await Promise.all([0,1,2,3].map(async()=>{while(J.length)await J.shift()();}));
 await b.close();console.log('ok');})().catch(e=>{console.error(e);process.exit(1);});
