// The 3rd job damage tile: the right skills per job, the sums, picking a skill and a level, and nothing sticks out. Run after a build: node src/test/thirdtile_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3],K='msacc-fire-ice-v4';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
const CH={hunter:[{job:'hunter',cls:'bowman',str:60,dex:260,int:4,luk:4,atkMin:700,atkMax:1300,critRate:5,critDmg:120},'arrow-bomb'],
 fpwizard:[{job:'fpwizard',cls:'magician',str:4,dex:4,int:260,luk:60,atkMin:20,atkMax:40,magic:330,critRate:5,critDmg:120},'fire-arrow'],
 warrior:[{job:'warrior',cls:'warrior',str:120,dex:40,int:4,luk:4,atkMin:200,atkMax:400,critRate:5,critDmg:120},'power-strike'],
 beginner:[{job:'beginner',cls:'beginner',str:30,dex:20,int:4,luk:4,atkMin:20,atkMax:40,critRate:5,critDmg:120},'basic']};
(async()=>{const b=await chromium.launch();
 const run=async(w,job,theme,fn)=>{const c=await b.newContext({viewport:{width:w,height:900},deviceScaleFactor:OUT?2:1,...(w<900?{isMobile:true,hasTouch:true}:{})});c.setDefaultTimeout(8000);
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();   // nothing leaves this test
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  await c.addInitScript(([k,s])=>{if(!localStorage.getItem(k))localStorage.setItem(k,s);},[K,JSON.stringify({level:50,baseAcc:115,char:CH[job][0],skill:CH[job][1],skillLv:20,charImported:true,tiles:['dmg',{id:'t3',k:'third'},{id:'h1',k:'hit'}],tileOff:['acc','weak','train'],tileMoved:1,theme})]);
  const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto('https://damagecheck.it/');const T=p.locator('#summary [data-tid=t3]');await T.waitFor();await p.waitForTimeout(700);
  const get=()=>T.evaluate(t=>({txt:t.innerText,sel:[...t.querySelectorAll('select')].map(s=>s.value),names:[...t.querySelectorAll('select')].slice(0,3).filter((_,i)=>i!==1).map(s=>[...s.options].map(o=>o.text)),avg:[...t.querySelectorAll('.dval')].map(x=>+x.textContent.replace(/,/g,'')),
   wide:[...t.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect(),q=t.getBoundingClientRect();return r.width&&(r.right>q.right+1||r.bottom>q.bottom+1)}).length}));
  const pick=async(i,v)=>{await T.locator('select').nth(i).selectOption(v);await p.waitForTimeout(250);return get();};
  let g=await get();if(job!=='beginner'){assert.equal(g.sel.length,2);assert.equal(g.wide,0);assert(!/per attack/.test(g.txt));   // comparing is off until you press the button
   if(OUT)await T.screenshot({path:`${OUT}/${job}-${w}-${theme}-solo.png`});await T.locator('[data-tjc]').click();await p.waitForTimeout(w<900?600:300);g=await get();}
  assert(!/didn't load/.test(g.txt),g.txt);assert.equal(g.wide,0,w+' '+job+': something sticks out');await fn(g,pick,p,get);
  if(OUT)await T.screenshot({path:`${OUT}/${job}-${w}-${theme}.png`});assert(!errs.length,errs.join());console.log(w,job,theme,'ok',(await get()).avg.join(' / '));await c.close();};
 const hunter=async(g,pick,p,get)=>{
  assert.deepEqual(g.names[0].sort(),['Arrow Rain','Inferno','Strafe']);assert.deepEqual(g.names[1].sort(),['Arrow Blow','Arrow Bomb','Double Shot']);
  assert.deepEqual(g.sel,['strafe-r','30','arrow-bomb','20']);   // the strongest 3rd job skill at its highest level, next to your own attack at your level
  assert.deepEqual(g.avg,[4000,1080]);assert.match(g.txt,/270% more than Arrow Bomb/);   // 1000 on average: 4 x 100% and 108%
  g=await pick(1,'15');assert.equal(g.avg[0],3300);   // level 15: 3 x 110%
  g=await pick(0,'inferno');assert.deepEqual([g.sel[1],g.avg[0]],['30',1750]);
  g=await pick(2,'arrow-blow');assert.deepEqual([g.sel[3],g.avg[1]],['20',2400]);assert.match(g.txt,/27% less than Arrow Blow/);
  await p.reload();await p.waitForTimeout(900);assert.deepEqual((await get()).sel,['inferno','30','arrow-blow','20']);
  const x=p.locator('#summary [data-tid=t3] [data-tjc]');await x.click();await p.waitForTimeout(300);assert.deepEqual((await get()).sel,['inferno','30']);   // off again
  await x.click();await p.waitForTimeout(300);assert.deepEqual((await get()).sel,['inferno','30','arrow-blow','20']);};   // kept
 const mage=async g=>{assert.deepEqual(g.names[0].sort(),['Element Composition','Explosion']);assert.deepEqual(g.names[1].sort(),['Energy Bolt','Fire Arrow','Magic Claw','Poison Breath']);
  assert(g.avg[0]>g.avg[1]);assert.equal(g.sel[0],'element-composition-fp');};
 const first=async g=>{assert.equal(g.names[0].length,6);assert.deepEqual(g.names[1].sort(),['Power Strike','Slash Blast']);};   // before the 2nd job: every line of the class
 await Promise.all([run(1500,'hunter','dark',hunter),run(1010,'hunter','light',hunter),run(390,'hunter','dark',hunter),run(1500,'fpwizard','light',mage)]);
 await Promise.all([run(1500,'warrior','dark',first),run(390,'fpwizard','light',mage),run(1500,'beginner','dark',async g=>assert.match(g.txt,/pick your class/))]);
 await b.close();})().catch(e=>{console.error(e);process.exit(1)});
