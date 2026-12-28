// Gear & Upgrades: a click on the name of an item or a scroll opens its window on that page; going to another page closes it.
// Needs the readable build that build.py leaves behind (/tmp/index.full.html): node src/test/gearlinks_test.js [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const R=path.join(__dirname,'../..'),OUT=process.argv[2];
const html=fs.readFileSync('/tmp/index.full.html','utf8').replace("\nfunction gearScore(","\nwindow.__ev = c => eval(c);$&");
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2',css:'text/css'};
(async()=>{const b=await chromium.launch();for(const w of [1500,390]){const c=await b.newContext({viewport:{width:w,height:900},hasTouch:w<900,isMobile:w<900});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();
  if(u.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
  const p=[R+u.pathname].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load/.test(m.text()))errs.push(m.text())});
 await p.goto('https://damagecheck.it/#gear');await p.waitForTimeout(2500);const ev=s=>p.evaluate(s=>window.__ev(s),s);
 await ev('dropItems();0');await p.waitForTimeout(1500);   // drops.json comes in
 const missing=await ev(`[...ITEMS.filter(i=>!i.off).map(i=>i.name),...SCROLLS,...STAR_LIST.map(s=>s[0])].filter(k=>!itemLink(k,'x').startsWith('<a')).map(k=>k.target?k.target+' '+k.stat+' '+k.grade:k)`);
 console.log('without a link',missing);assert.equal(missing.length,0);
 assert.equal(await ev(`ITEMS.filter(i=>!i.off).filter(i=>{const x=dropItems().get(DIX.ids.get(pnorm(i.name)));return pnorm(x.it?x.it.name:x.name)!==pnorm(i.name)}).length+SCROLLS.filter(s=>dropItems().get(DIX.ids.get(s)).sc!==s).length`),0);
 // items nothing confirms: not in the list, not advised for any job, a scan still knows them
 assert.deepEqual(await ev(`(()=>{const o=ITEMS.filter(i=>i.off);return [o.length===UNSEEN.size,o.filter(i=>itemLink(i.name,'x').startsWith('<a')||[...dropItems().values()].some(x=>x.name===i.name)||['warrior','magician','bowman','thief'].some(c=>usable(i,c))).map(i=>i.name)]})()`),[true,[]]);
 const g=(sub,st,slots,name='')=>({name,sub,st,slots});
 await ev(`(()=>{setJob('ilwizard');Object.assign(S.char,{str:6,dex:9,int:235,luk:46,atkMin:43,atkMax:58,magic:293,critRate:9,critDmg:124});S.level=48;S.baseAcc=126;S.charImported=Date.now();S.charTemplate=0;S.charName='Tester';S.tour='done';S.importDone=true;S.gearShow='useful';
  const it=ITEMS.find(i=>i.sub===4&&i.slots===5&&usable(i,'magician'))||ITEMS.find(i=>i.sub===4&&i.slots>=5);
  S.gear=${JSON.stringify({weapon:g(17,{matk:58},4),hat:g(0,{int:1},3),overall:g(2,{int:3},5),cape:g(6,{},3),earrings:g(8,{int:1},3)})};S.gear.gloves={name:it.name,sub:4,st:{...it.st},slots:1,plus:0};const em=ITEMS.find(i=>i.name==='Emerald Earrings');S.gear.earrings={name:em.name,sub:em.sub,st:{...em.st},slots:1,plus:0};S.statRef={t:Date.now(),base:{str:4,dex:4,int:230,luk:40},gear:gearSums()};save();})()`);
 await p.reload();await p.waitForTimeout(3000);await ev(`(()=>{document.querySelectorAll('.modal.open,.welcome').forEach(m=>m.classList.remove('open'));renderAll()})()`);
 const links=await p.$$eval('#scrollList .urow .utitle a.itlink',L=>L.map(a=>a.closest('b').textContent));console.log(links);
 assert.ok(await p.$$eval('#scrollList .ufacts a.itlink',L=>L.length)>2);
 // everything to buy for one slot is one row, a new one of what you wear is in that stack
 const stacks=await ev(`(()=>{S.altOpen={gloves:true,earrings:true};renderAll();return [...document.querySelectorAll('#scrollList .urow')].map(r=>[r.querySelector('[data-rgrade]')?.dataset.rgrade.split(':')[0],r.querySelector('.utitle b').textContent,[...r.querySelectorAll('.ualt .sname>b')].map(b=>b.textContent),[...r.querySelectorAll('.upct')].map(e=>parseFloat(e.textContent))])})()`);
 console.log(JSON.stringify(stacks));const buys=stacks.filter(r=>r[0]&&!r[1].startsWith('Scroll your'));assert.equal(new Set(buys.map(r=>r[0])).size,buys.length);
 for(const [slot,n] of [['gloves','Buy a new '+await ev('S.gear.gloves.name')],['earrings','Buy a new Emerald Earrings']]){const r=buys.find(r=>r[0]===slot);assert.ok(r[2].includes(n),slot);assert.deepEqual(r[3],[...r[3]].sort((a,b)=>b-a));}
 const wins=()=>ev(`WINS.map(w=>w.k).join()`),title=()=>p.textContent('#itemDrawer h2'),shot=n=>OUT&&p.screenshot({path:`${OUT}/${n}_${w}.png`});
 const shown=s=>p.$eval(s,e=>{const r=e.getBoundingClientRect(),x=document.elementFromPoint(r.left+r.width/2,Math.min(innerHeight-5,r.top+60));return e.contains(x)});
 const a=p.locator('#scrollList .ualt b:has(.whytip) a.itlink').first(),name=await a.textContent();
 await a.scrollIntoViewIfNeeded();await shot('list');const y=await p.evaluate(()=>scrollY);
 await a.click();await p.waitForTimeout(600);assert.equal(await title(),name);assert.ok(await shown('#itemDrawer'));assert.equal(await p.evaluate(()=>location.hash),'#gear');await shot('item');
 await ev('renderAll()');assert.equal(await wins(),'item');   // prices that arrive don't close it
 if(await p.locator('#itemDrawer [data-jump]').count()){await p.locator('#itemDrawer [data-jump]').first().click();await p.waitForTimeout(600);assert.equal(await wins(),'item,mob');assert.ok(await shown('#mobDrawer'));assert.equal((await p.textContent('#insp h2')).trim(),await ev(`BYID.get(S.selectedId).name`));await shot('mob');await p.keyboard.press('Escape');}
 await p.waitForTimeout(400);await p.keyboard.press('Escape');await p.waitForTimeout(500);assert.equal(await wins(),'');assert.equal(await p.evaluate(()=>scrollY),y);
 const s=p.locator('#scrollList .ufacts a.itlink').first(),st=await s.textContent();await s.click();await p.waitForTimeout(500);assert.match(await title(),/Scroll/);console.log(st,'->',await title());await shot('scroll');
 await p.locator('.mdclose:visible,#itemDrawer [data-mclose]:visible').first().click();await p.waitForTimeout(400);assert.equal(await wins(),'');
 await ev(`S.gearShow='set';S.setOpen=true;renderAll()`);const q=p.locator('#setList .bname a.itlink').last(),qn=await q.textContent();await q.click();await p.waitForTimeout(500);assert.equal(await title(),qn);await shot('set');
 // a worn item says how to update it, right above the paste box; an empty slot and the edit form don't
 const upd=async(slot,edit)=>{await ev(`S.gearSel='${slot}';S.gearEdit=${edit?`'${slot}'`:null};renderGear();0`);return p.locator('#gearSlots .gupd').count()};
 assert.deepEqual([await upd('hat'),await upd('shoes'),await upd('hat',true),await upd('hat')],[1,0,0,1]);
 assert.ok(await p.evaluate(()=>{const d=document.querySelector('#gpPaste').getBoundingClientRect().top-document.querySelector('.gupd').getBoundingClientRect().bottom;return d>=0&&d<40}));
 await p.evaluate(()=>{location.hash='#calc'});await p.waitForTimeout(600);assert.equal(await wins(),'');assert.ok(await p.isVisible('#layoutMain > .list'));
 await p.evaluate(()=>{location.hash='#drops/item-'+document.querySelector('#setList a.itlink').dataset.item});await p.waitForTimeout(600);assert.equal(await wins(),'item');
 // Update all gear, above Clear all gear, opens the same window as Update gear in the reminder and clears nothing
 await p.evaluate(()=>{location.hash='#gear'});await p.waitForTimeout(600);
 const worn=await ev('JSON.stringify(S.gear)'),ub=p.locator('.gtool2 [data-update=gear]'),bx=await ub.boundingBox(),cx=await p.locator('#gearClear').boundingBox();assert.ok(bx.y+bx.height<=cx.y&&bx.width===cx.width);
 await ub.click();await p.waitForTimeout(400);assert.ok(await p.isVisible('#impModal.open'));assert.match(await p.textContent('#impTitle'),/Update your gear/);await shot('update');
 await p.click('#impModal .mhead [data-close]');assert.equal(await ev('JSON.stringify(S.gear)'),worn);
 console.log('errs',errs);assert.equal(errs.length,0);await c.close();}
 await b.close();console.log('OK');})().catch(e=>{console.error(e);process.exit(1)});
