// Gear of another job is refused or turned off, older gear can be picked, names that differ in capitals are one character, an alt gets no pictures of the other.
// Needs the readable build that build.py leaves behind (/tmp/index.full.html): node src/test/geargate_test.js [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const R=path.join(__dirname,'../..'),OUT=process.argv[2];
const html=fs.readFileSync('/tmp/index.full.html','utf8').replace("\nfunction gearScore(","\nwindow.__ev = c => eval(c);$&");
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2',css:'text/css'};
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1500,height:950},deviceScaleFactor:2});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();
  if(u.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
  const p=[R+u.pathname].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(/cleanAllGear/.test(m.text()))errs.push(m.text())});
 await p.goto('https://damagecheck.it/');await p.waitForTimeout(2500);const ev=s=>p.evaluate(s=>window.__ev(s),s);
 const items=await ev(`(()=>{const f=(sub,b)=>ITEMS.filter(i=>i.sub===sub&&i.job===b&&i.lv<=40&&i.lv>=15).slice(-2).map(i=>i.name);return {th:f(0,8),mh:f(0,2),ts:f(5,8),ms:f(5,2),ch:ITEMS.filter(i=>i.sub===8&&!i.job)[3].name}})()`);console.log(items);
 const g=(name,sub)=>({name,sub,st:{int:2},slots:3}),now=Date.now();
 const sn=(id,name,lv,job,gear,ago)=>({id,t:now-ago*36e5,why:'x',name,lv,job,st:{str:6,dex:9,int:235,luk:46,acc:126,atkMin:43,atkMax:58,magic:293,critRate:9,critDmg:124},gear});
 const H={pics:{},snaps:[sn('a1','AngelsResist',46,'ilwizard',{hat:g(items.mh[0],0),shoes:g(items.ts[0],5)},50),sn('a2','angelsResist',48,'ilwizard',{hat:g(items.mh[1],0)},49.9),sn('a3','AngelsResist',47,'ilwizard',{earrings:g(items.ch,8)},49),sn('t1','ThiefAlt',50,'assassin',{hat:g(items.th[0],0),shoes:g(items.ts[0],5)},40)]};
 await ev(`(()=>{const c=ITEMS; setJob('ilwizard');Object.assign(S.char,{str:6,dex:9,int:235,luk:46,atkMin:43,atkMax:58,magic:293,critRate:9,critDmg:124});S.level=48;S.baseAcc=126;S.charImported=Date.now();S.charTemplate=0;S.charName='angelsResist';S.tour='done';S.importDone=true;S.gear=${JSON.stringify({hat:g(items.th[0],0),shoes:g(items.ts[0],5),earrings:g(items.ch,8),weapon:{name:'',sub:22,st:{watk:20},slots:0}})};S.statRef={t:Date.now(),base:{str:4,dex:4,int:230,luk:40},gear:gearSums()};S.gearOff=undefined;HIST=${JSON.stringify(H)};IMGS={hat:{icon:'data:x',src:'data:x',t:1}};localStorage.setItem(IMG_KEY,JSON.stringify(IMGS));histSave();save();})()`);
 await p.reload();await p.waitForTimeout(3000);
 let st=await ev(`({g:Object.keys(S.gear),off:Object.keys(S.gearOff),imgs:Object.keys(IMGS),acc:S.baseAcc,int:S.char.int,h:HIST.snaps.map(s=>[s.id,Object.keys(s.gear),Object.keys(s.gearOff||{})]),keys:[...new Set(HIST.snaps.map(skey))].length,cur:curKey()===skey(HIST.snaps[0]),old:oldGear('hat').map(x=>x[1].name)})`);console.log(JSON.stringify(st));
 assert.deepEqual(st.g,['earrings']);assert.deepEqual(st.off.sort(),['hat','shoes','weapon']);assert.equal(st.imgs.length,0);assert.equal(st.acc,126);assert.equal(st.int,235);
 assert.equal(st.keys,2);assert.ok(st.cur);assert.equal(st.old.length,2);assert.deepEqual(st.h[0],['a1',['hat'],['shoes']]);assert.deepEqual(st.h[3][1],['hat','shoes']);
 // refused
 assert.equal(await ev(`placeGear(${JSON.stringify(g(items.ts[0],5))})`),null);assert.match(await p.textContent('#toast'),/Not added/);
 assert.equal(await ev(`placeGear({name:'',sub:22,st:{watk:9},slots:1})`),null);
 // window + older gear
 await p.evaluate(()=>location.hash='#gear');await p.waitForTimeout(1200);
 await ev(`(()=>{document.querySelectorAll('.modal.open').forEach(m=>m.classList.remove('open'));S.gearSel='hat';renderAll()})()`);await p.waitForTimeout(5000);
 const box=p.locator('#gearSlots');await box.scrollIntoViewIfNeeded();if(OUT){await p.addStyleTag({content:'footer,.support,#kofi,[class*=kofi]{display:none!important}'});await box.screenshot({path:OUT+'/off.png'});}
 await p.click('[data-gold="hat|0"]');await p.waitForTimeout(500);
 st=await ev(`({hat:S.gear.hat&&S.gear.hat.name,off:Object.keys(S.gearOff),int:S.char.int,acc:S.baseAcc})`);console.log(st);assert.equal(st.hat,items.mh[1]);assert.equal(st.int,235);
 // switching to the alt: no pictures or scan memory left; misread job comes back
 await ev(`(()=>{IMGS.hat={icon:'x',t:1};saveImgs();LIVE.inv={hat:{name:'a'}};LIVE.picked={hat:1};histUse('t1')})()`);
 assert.deepEqual(await ev(`[Object.keys(IMGS),LIVE.inv,LIVE.picked,Object.keys(S.gear)]`),[[],null,null,['hat','shoes']]);
 // world rule
 assert.ok(await ev(`!sameCharLater({name:'Abc',lv:50,job:'cleric',t:1,world:'windia'},{name:'abc',lv:20,job:'cleric',t:2,world:'zenith'})&&sameCharLater({name:'Abc',lv:50,job:'cleric',t:1},{name:'aBc',lv:20,job:'cleric',t:2,world:'zenith'})&&!sameCharLater({name:'Abc',lv:50,job:'cleric',t:1},{name:'abc',lv:51,job:'assassin',t:9e9})`));
 await p.evaluate(()=>location.hash='#history');await p.waitForTimeout(1500);
 // job misread, then right again: the gear comes back
 await ev(`(()=>{setJob('cleric');cleanMyGear()})()`);assert.deepEqual(await ev(`Object.keys(S.gear)`),[]);await ev(`(()=>{setJob('assassin');cleanMyGear()})()`);assert.deepEqual(await ev(`Object.keys(S.gear).sort()`),['hat','shoes']);
 console.log('errs',errs);assert.equal(errs.length,0);await b.close();console.log('OK');})().catch(e=>{console.error(e);process.exit(1)});
