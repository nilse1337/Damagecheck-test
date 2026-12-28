// Most useful upgrades: Sorting on Fixed keeps the rows in place when a scroll % changes, Auto sorts again; the Chaos choice only uses Chaos scrolls; equal for the goal = most damage first. The selected monster changes nothing. Best possible upgrades follows the goal.
// Needs the readable build that build.py leaves behind (/tmp/index.full.html): node src/test/sorting_test.js [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const R=path.join(__dirname,'../..'),OUT=process.argv[2];
const html=fs.readFileSync('/tmp/index.full.html','utf8').replace("\nfunction gearScore(","\nwindow.__ev = c => eval(c);$&");
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2',css:'text/css'};
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1500,height:950}});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();
  if(u.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
  const p=[R+u.pathname].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load/.test(m.text()))errs.push(m.text())});
 await p.goto('https://damagecheck.it/#gear');await p.waitForTimeout(2500);const ev=s=>p.evaluate(s=>window.__ev(s),s);
 const g=(sub,st,slots)=>({name:'',sub,st,slots});
 await ev(`(()=>{setJob('ilwizard');Object.assign(S.char,{str:6,dex:9,int:235,luk:46,atkMin:43,atkMax:58,magic:293,critRate:9,critDmg:124});S.level=48;S.baseAcc=126;S.charImported=Date.now();S.charTemplate=0;S.charName='Tester';S.tour='done';S.importDone=true;S.gearShow='useful';
  S.gear=${JSON.stringify({weapon:g(17,{matk:58},4),hat:g(0,{int:1},3),overall:g(2,{int:3},5),gloves:g(4,{},4),cape:g(6,{},3),earrings:g(8,{int:1},3)})};S.statRef={t:Date.now(),base:{str:4,dex:4,int:230,luk:40},gear:gearSums()};save();})()`);
 await p.reload();await p.waitForTimeout(3000);await ev(`(()=>{document.querySelectorAll('.modal.open,.welcome').forEach(m=>m.classList.remove('open'));renderAll()})()`);
 const rows=()=>p.$$eval('#scrollList .urow',L=>L.map(r=>[r.querySelector('[data-rgrade]')?.dataset.rgrade.split(':')[0]||'stars',parseFloat(r.querySelector('.upct').textContent.replace('−','-')),r.querySelector('.ufacts').textContent]));
 const click=s=>p.evaluate(s=>document.querySelector(s).click(),s),order=L=>L.map(x=>x[0]);
 const pick=async(slot,v)=>{await click(`#scrollList [data-rgrade="${slot}:${v}"]`);await p.waitForTimeout(400);return rows()};
 const start=await rows();console.log(start);const last=[...start].reverse().find(x=>x[0]!=='stars')[0],top=start[0][0];assert.ok(start.length>=4);
 let L=await pick(last,-10);assert.match(L.find(x=>x[0]===last)[2],/Chaos 10%/);assert.match(await p.textContent('#scrollList'),/can destroy the item/);
 L=await pick(last,10);assert.doesNotMatch(L.find(x=>x[0]===last)[2],/Chaos/);await pick(last,60);
 // item · scrolls · total: adds up, a minus is red (bad) and a plus green (ok)
 const split=(raw,g)=>ev(`splitLine({kind:"item",sc:{},raw:${raw},g:${g}})`);
 assert.match(await split(-0.0123,0.0482),/"bad">item −1\.2%.*"ok">scrolls \+6\.0%.*"ok">total \+4\.8%/);assert.match(await split(0.0364,0.0848),/item \+3\.6%.*scrolls \+4\.9%.*total \+8\.5%/);
 const sorted=L=>L.every((x,i)=>!i||L[i-1][1]>=x[1]-0.05);
 // Auto: sorted by gain after a change
 L=await pick(top,100);assert.ok(sorted(L));const autoOrder=order(L);await pick(top,60);
 // Fixed: same place, also after more changes and a reload
 await click('[data-usort="1"]');const o=order(await rows());assert.deepEqual(o,order(start));
 assert.notDeepEqual(autoOrder,o,'the change has to move a row on Auto, otherwise this tests nothing');
 assert.deepEqual(order(await pick(top,100)),o);assert.deepEqual(order(await pick(last,-10)),o);
 for(const s of new Set(o)){assert.deepEqual(order(await pick(s,10)),o)}
 for(const s of new Set(o)){assert.deepEqual(order(await pick(s,100)),o)}
 await p.reload();await p.waitForTimeout(3000);assert.deepEqual(order(await rows()),o);
 if(OUT){await ev(`document.querySelectorAll('.modal.open,.welcome').forEach(m=>m.classList.remove('open'))`);await pick(last,-10);for(const w of [1500,1366,1250,1050,1001,901,820,761,701,700,390]){await p.setViewportSize({width:w,height:950});await p.waitForTimeout(500);await p.locator('#scrColP').screenshot({path:`${OUT}/sort_${w}.png`});}}
 // the monster you selected changes nothing in either list, also not one you can't hit
 for(const show of ['useful','set']){const seen=[];for(const id of ['EVAL.reduce((a,b)=>b.level>a.level?b:a).id','EVAL.reduce((a,b)=>b.level<a.level?b:a).id','(EVAL.find(e=>e.el.fire<0)||EVAL[9]).id']){
   await ev(`S.gearShow='${show}';WHY_OPEN=true;S.selectedId=${id};renderAll()`);seen.push(await p.evaluate(()=>['setList','scrollList','colSetHead','colScrHead'].map(i=>document.getElementById(i).innerHTML).join('')));}
  assert.ok(seen[0].length>2000);assert.equal(seen[1],seen[0],show);assert.equal(seen[2],seen[0],show);}
 await ev(`S.gearShow='useful';renderAll()`);
 // the explanation of the set is folded in again after a reload, also when it was left open
 await ev(`S.gearShow='set';S.whyOpen=true;renderAll();save()`);await p.reload();await p.waitForTimeout(3000);assert.ok(await p.$('#setList .setwhy.closed'));
 await click('#setList [data-whytog]');assert.ok(!await p.$('#setList .setwhy.closed'));await ev(`S.gearShow='useful';renderAll()`);
 // Auto again: sorted again
 await click('[data-usort="0"]');await p.waitForTimeout(400);assert.ok(sorted(await rows()));
 assert.equal(await ev(`SCROLLS.filter(s=>s.destroy).length`),32);
 // equal M.ATK for the goal Magic Attack: the glove with the most damage first (Blue Arten INT +4, not Dark Arten INT +2 LUK +2)
 const gloves=n=>ev(`(()=>{setJob('fpmage');Object.assign(S.char,{int:400,luk:46,magic:500});S.level=80;S.usefulGoal='attack';S.usefulRowGrade={};S.gear={weapon:{name:'',sub:17,st:{matk:90},slots:0},gloves:{name:'${n}',sub:4,st:{int:4,critRate:2,matk:8},slots:0}};renderAll();
  return stackBuys(usefulList(computeSets(),20)).filter(x=>x.slot==='gloves').flatMap(x=>[x,...x.alts||[]]).map(x=>x.name)})()`);
 assert.deepEqual(await gloves('Blue Arten'),['Blue Arten','Dark Arten','Red Arten']);assert.equal((await gloves('Work Gloves'))[0],'Blue Arten');
 // the same for W.ATK: a warrior gets the glove with STR/W.ATK that hits hardest, and an axe with the W.ATK of your sword is offered because it hits harder
 const war=(slot,it)=>ev(`(()=>{setJob('fighter');S.statRef=null;Object.assign(S.char,{str:320,dex:100,int:4,luk:4,atkMin:240,atkMax:400});S.level=80;S.usefulGoal='attack';S.usefulRowGrade={};S.gear={weapon:{name:'',sub:12,st:{watk:60},slots:0}};S.gear.${slot}=${JSON.stringify(it)};renderAll();
  const L=stackBuys(usefulList(computeSets(),20)).filter(x=>x.slot==='${slot}'&&x.kind==='item').flatMap(x=>[x,...x.alts||[]]);return L.map(x=>[x.name,x.m,x.g])})()`);
 let w=await war('gloves',{name:'Work Gloves',sub:4,st:{critRate:1},slots:0});assert.ok(w.length>2&&w.every((x,i)=>!i||w[i-1][1]>x[1]||w[i-1][1]===x[1]&&w[i-1][2]>=x[2]),JSON.stringify(w));
 w=await war('weapon',{name:'Lion’s Fang',sub:12,st:{watk:73},slots:0});assert.equal(w[0][0],'The Rising');
 // Best possible upgrades follows the goal: for its own goal no other set gives more, the buttons work, the Perfect build tile stays on damage
 const goals=['damage','attack','accuracy','crit','main'],out=await ev(`(()=>{S.gear={weapon:{name:'',sub:17,st:{matk:90},slots:0},hat:{name:'',sub:0,st:{int:3},slots:2}};const T={};for(const g of ${JSON.stringify(goals)}){const R=computeSets(g),t={damage:R.withScrolls.pct,attack:0,accuracy:0,crit:0,main:0};
  for(const [k,v] of Object.entries(R.loadScrolled))if(v&&k!=='stars'){t.attack+=v.st.matk||0;if(k==='weapon')continue;t.accuracy+=(v.st.acc||0)+accFromStats(v.st);t.crit+=(v.st.critRate||0)+(v.st.critDamage||0)/2;t.main+=v.st.int||0;}T[g]=t;}return T})()`);
 console.log(out);for(const g of goals)for(const o of goals)assert.ok(out[g][g]>=out[o][g]-1e-6,g+' vs '+o);
 assert.ok(out.accuracy.accuracy>out.damage.accuracy);
 await ev(`S.gearShow='set';S.usefulGoal='damage';renderAll()`);const perf=await ev(`JSON.stringify(gPerfect(60).pc)`),list=()=>p.$eval('#setList',e=>e.textContent),dmg=await list();
 await click('#colSetHead [data-ugoal="accuracy"]');assert.notEqual(await list(),dmg);assert.equal(await p.$eval('#colSetHead .goalrow .on',e=>e.dataset.ugoal),'accuracy');assert.equal(await ev(`JSON.stringify(gPerfect(60).pc)`),perf);
 console.log('errs',errs);assert.equal(errs.length,0);await b.close();console.log('OK');})().catch(e=>{console.error(e);process.exit(1)});
