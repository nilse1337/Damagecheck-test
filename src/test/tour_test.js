// The ? at the top: a choice of two tours, and every step of both lights up a visible part with the card on the screen. Run after a build: node src/test/tour_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3],K='msacc-fire-ice-v4';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch();
 const run=async(name,vp,char)=>{const c=await b.newContext({viewport:vp,...(vp.width<900?{isMobile:true,hasTouch:true}:{})});
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();   // nothing leaves this test
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  c.setDefaultTimeout(8000);const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('https://damagecheck.it/');await p.click(char?'#welcomeTry':'#welcomeTour');await p.waitForTimeout(char?2500:300);
  if(char){await p.click('[data-listtab=maps]');await p.click('#btnHelp');}
  await p.waitForSelector('#helpModal.open');if(OUT)await p.screenshot({path:`${OUT}/${name}_keuze.png`});
  const st=()=>p.evaluate(k=>{const S=JSON.parse(localStorage.getItem(k));return JSON.stringify([S.cbFold,!!S.moreOpen,S.listTab,S.topList||null]);},K),was=await st(),seen={};
  for(const kind of ['short','full']){
   if(!await p.isVisible('#helpModal'))await p.click('#btnHelp');
   const said=parseInt(await p.innerText(`[data-help="tour:${kind}"] em`));await p.click(`[data-help="tour:${kind}"]`);
   for(let i=1;;i++){await p.waitForTimeout(450);const q=await p.evaluate(()=>{const r=e=>e.getBoundingClientRect().toJSON(),c=r(document.getElementById('tourCard')),s=document.getElementById('tourSpot');return {t:document.getElementById('tourTitle').innerText,step:document.getElementById('tourStep').innerText,next:document.getElementById('tourNext').innerText,c,s:s.hidden?null:r(s),filt:document.getElementById('fPanel').offsetHeight>0,H:innerHeight,W:innerWidth};});
    if(OUT)await p.screenshot({path:`${OUT}/${name}_${kind}_${String(i).padStart(2,'0')}.png`});
    const w=`${name} ${kind} ${i} ${q.t}`;assert(q.s,w+': nothing lit up');assert(q.c.top>=0&&q.c.bottom<=q.H+1&&q.c.left>=0&&q.c.right<=q.W+1,w+': card off the screen');assert(q.s.bottom<=q.c.top+1,w+': card over the part');
    assert.equal(q.filt,/filters$/.test(q.t),w+': filter window');if(q.next.startsWith('Done')){assert.equal(i,said,w+': number of steps');seen[kind]=i;await p.click('#tourNext');break;}await p.click('#tourNext');}
   await p.waitForTimeout(300);assert(await p.isVisible('#pageCalc'));assert.equal(await st(),was,name+': the page is not as it was before the tour');}
  assert(!errs.length,errs.join());console.log(name,'ok',seen);await c.close();};
 await Promise.all([run('pc',{width:1500,height:900},1),run('pc-new',{width:1366,height:700},0),run('phone',{width:390,height:844},1),run('tablet',{width:820,height:1100},1)]);
 await b.close();})().catch(e=>{console.error(e);process.exit(1)});
