// No two training tiles with the same title: a filter that makes a tile the same as another one opens that one, also when their Hits to kill differ. Run after a build: node src/test/tiledup_test.js [site folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,K='msacc-fire-ice-v4';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch(),X=(id,g,hk)=>({id,k:'train',g,hk});
 const run=async(w,name,tiles,std,open,click,want,titles)=>{const c=await b.newContext({viewport:{width:w,height:900},...(w<900?{isMobile:true,hasTouch:true}:{})});c.setDefaultTimeout(8000);
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();   // nothing leaves this test
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  await c.addInitScript(([k,s])=>localStorage.setItem(k,s),[K,JSON.stringify({level:50,baseAcc:115,char:{job:'hunter',str:60,dex:260,int:4,luk:4,atkMin:700,atkMax:1300,critRate:5,critDmg:120},skill:'arrow-bomb',skillLv:20,charImported:true,tiles,tileOff:['acc','weak','dmg','train'].filter(k=>!tiles.includes(k)),tileMoved:1,...std})]);
  const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('https://damagecheck.it/');await p.waitForTimeout(1200);
  const T=()=>p.$$eval('#summary .tile:not(.tadd) .lbl',E=>E.map(e=>e.textContent.replace(/[^\w -]/g,'').trim()));
  if(open){await p.locator(`#summary [data-tid=${open}] [data-ttfold]`).first().click();await p.waitForTimeout(700);await p.evaluate(s=>document.querySelector('#topTrain '+s).click(),click);await p.waitForTimeout(900);
   assert.equal(await p.locator('#summary .tile.open').getAttribute('data-tid'),want,name+': the open tile');}
  const t=await T();assert.equal(t.length,titles.length,name+': '+t);titles.forEach((x,i)=>assert(t[i].includes(x),name+': '+t));assert.equal(new Set(t).size,t.length,name+': '+t);
  assert(!errs.length,errs.join());console.log(w,name,'ok');await c.close();};
 const hit='Best EXP per hit',mob='Best EXP per mob',one='Best one-hit kill';
 for(const w of [1500,390]){
  await run(w,'own to own',[X('a','exph',2),X('b','exp',0)],{},'b','[data-xtgoal=exph]','a',[hit,mob]);
  await run(w,'own to standard',['train',X('b','exp',0)],{hitsKill:3},'b','[data-xtgoal=exph]','train',[hit,mob]);
  await run(w,'standard to own',['train',X('a','exph',2)],{trainGoal:'exp'},'train','[data-tgoal=exph]','a',[mob,hit]);
  await run(w,'one hit, standard',['train',X('o','exp',1)],{},'train','[data-hk="1"]','o',[hit,one]);
  await run(w,'one hit to any',[X('a','exp',2),X('o','exp',1)],{},'o','[data-xhk="0"]','a',[mob,one]);
  await run(w,'to one that is not there',['train',X('b','exp',0)],{},'b','[data-xtgoal=mesos]','b',[hit,'Best mesos per hour']);
  await run(w,'saved doubles go',[X('a','exph',2),X('b','exph',0)],{},null,null,null,[hit]);
 }
 await b.close();})().catch(e=>{console.error(e);process.exit(1)});
