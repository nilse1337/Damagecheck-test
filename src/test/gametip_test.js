// The game's item tooltip on the pictures in Most useful upgrades: stats with the suggested scrolls, without scrolls, scrolling what you wear, and that hovering shows it.
// Needs the readable build that build.py leaves behind (/tmp/index.full.html): node src/test/gametip_test.js [screenshot folder]
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('assert');
const R=path.join(__dirname,'../..'),OUT=process.argv[2];
const html=fs.readFileSync('/tmp/index.full.html','utf8').replace("\nfunction gearScore(","\nwindow.__ev = c => eval(c);$&");
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2',css:'text/css'};
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1500,height:950},deviceScaleFactor:OUT?2:1});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();
  if(u.pathname==='/')return r.fulfill({body:html,contentType:'text/html'});
  const p=[R+u.pathname].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
 const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load/.test(m.text()))errs.push(m.text())});
 await p.goto('https://damagecheck.it/#gear');await p.waitForTimeout(2500);const ev=s=>p.evaluate(s=>window.__ev(s),s);
 const lines=x=>ev(`(()=>{const d=document.createElement('div');d.innerHTML=gameTip(${x});return [d.querySelector('.mtn'),...d.querySelectorAll('.mtl,.mtd')].map(e=>e.textContent)})()`);
 const item=n=>`ITEMS.find(i=>i.name===${JSON.stringify(n)})`,sc=(t,s,r)=>`SCROLLS.find(s=>s.target==='${t}'&&s.stat==='${s}'&&s.rate===${r}&&!s.destroy)`;
 // the same lines as real screenshots of these items
 assert.deepEqual(await lines(`{kind:'item',it:${item('Sai')}}`),['Sai','Type: Dagger','Attack Speed: Very Fast','Weapon Attack: +67','Remaining Enhancements: 7']);
 assert.deepEqual(await lines(`{kind:'item',it:${item('Rower')},sc:{n:7,sc:${sc('Crossbow','Attack',60)}}}`),['Rower (+7)','Type: Crossbow','Attack Speed: Slow','Weapon Attack: +86 (72 +14)','Knockback Chance: 30%','Remaining Enhancements: 0']);
 assert.deepEqual(await lines(`{kind:'item',it:${item('Pansy Earrings')}}`),['Pansy Earrings','Type: Earrings','MaxMP: +5','Magic Def.: +35','Critical Damage: +3','Remaining Enhancements: 5']);
 assert.equal((await lines(`{kind:'item',it:${item('Blue Calas')}}`))[0],'Blue Calas (M)');
 assert.equal((await lines(`{kind:'item',it:${item('Mystic Shield')}}`)).pop(),'Gives a chance to block enemy attacks entirely.');
 // what you wear: its own numbers and its own +, a lower defence in red, the open slots scrolled
 await ev(`S.gear.earrings={name:'Emerald Earrings',sub:8,st:{int:6,critDamage:3},ex:{mdef:26},slots:2,plus:2}`);
 assert.deepEqual(await lines(`{kind:'scroll',slot:'earrings',sc:{n:2,sc:${sc('Earring','INT',60)}}}`),['Emerald Earrings (+4)','Type: Earrings','INT: +10 (0 +10)','Magic Def.: +26 (27 -1)','Critical Damage: +3 (2 +1)','Remaining Enhancements: 0']);
 assert.equal(await ev(`gameTip({kind:'stars',name:'Ilbi'})`),'');
 assert.equal(await ev(`ITEMS.filter(it=>!/mtip/.test(gameTip({kind:'item',it}))).length`),0);
 if(OUT){   // next to a real screenshot: emerald_earrings_p4
  await ev(`(()=>{S.gear.earrings={name:'Emerald Earrings',sub:8,st:{int:8,critDamage:3},ex:{mdef:28},slots:0,plus:4};const d=document.createElement('div');d.id='cmp';d.style.cssText='position:fixed;left:0;top:0;z-index:99999;zoom:.909091;background:#36c;width:500px;height:300px';d.innerHTML=gameTip({kind:'scroll',slot:'earrings'})+'<br>'+'';document.body.appendChild(d)})()`);
  await p.waitForTimeout(500);await p.screenshot({path:OUT+'/cmp.png',clip:{x:0,y:0,width:240,height:228}});await ev(`document.getElementById('cmp').remove()`);}
 const g=(name,st,slots)=>({name,st,slots,plus:0});
 await ev(`(()=>{setJob('ilwizard');Object.assign(S.char,{str:6,dex:9,int:235,luk:46,atkMin:43,atkMax:58,magic:293,critRate:9,critDmg:124});S.level=48;S.baseAcc=126;S.charImported=Date.now();S.charTemplate=0;S.charName='Tester';S.tour='done';S.importDone=true;S.gearShow='useful';
  S.gear=${JSON.stringify({weapon:g('Ice Wand',{watk:22,matk:52},4),hat:g('Brown Guiltian',{int:4},7),earrings:g('Emerald Earrings',{critDamage:2},5)})};
  for(const k in S.gear)S.gear[k].sub=ITEMS.find(i=>i.name===S.gear[k].name).sub;S.statRef={t:Date.now(),base:{str:4,dex:4,int:230,luk:40},gear:gearSums()};save();})()`);
 await p.reload();await p.waitForTimeout(3000);await ev(`(()=>{document.querySelectorAll('.modal.open,.welcome').forEach(m=>m.classList.remove('open'));renderAll()})()`);
 const hover=async i=>{await p.mouse.move(5,5);await p.waitForTimeout(400);const u=p.locator('#scrollList .urow>.uic').nth(i);await u.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));await p.waitForTimeout(300);await u.hover();await p.waitForTimeout(400);
  return p.evaluate(()=>{const t=document.querySelector('.ftip.mt.on');if(!t)return null;const r=t.getBoundingClientRect();return {h:r.height,w:r.width,inside:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,text:t.innerText}})};
 const n=await p.locator('#scrollList .urow').count();assert.ok(n>=4);
 for(let i=0;i<n;i++){const t=await hover(i);assert.ok(t&&t.inside,'row '+i+' '+JSON.stringify(t));if(OUT&&i<4)await p.screenshot({path:`${OUT}/pc${i}.png`});}
 assert.match((await hover(0)).text,/Remaining Enhancements: 0/);
 // scrolls off: the bare item with all its slots
 await p.evaluate(()=>document.querySelector('[data-uscroll="0"]').click());await p.waitForTimeout(500);const t=await hover(0);assert.doesNotMatch(t.text,/\(\+\d/);assert.doesNotMatch(t.text,/Enhancements: 0/);
 if(OUT)await p.screenshot({path:OUT+'/noscroll.png'});
 // smaller upgrades for a slot, and a style that colours and frames every other tooltip
 await p.evaluate(()=>document.querySelector('[data-uscroll="1"]').click());await p.waitForTimeout(400);await p.evaluate(()=>document.querySelector('[data-ualt]').click());await p.waitForTimeout(400);
 assert.ok(await p.locator('.ualt [data-tip^="<div class=\\"mtip"]').count());
 const cls=await p.evaluate(()=>{const c=document.body.className;document.body.className=c.replace(/\bst\d+/g,'')+' st5 day';return c});const o=await hover(1);assert.equal(o.w,236);assert.equal((o.h-143)%16,0);
 assert.equal(await p.evaluate(()=>getComputedStyle(document.querySelector('.mtip .mtl i')).color+getComputedStyle(document.querySelector('.ftip')).backgroundColor),'rgb(255, 255, 255)rgba(0, 0, 0, 0)');
 if(OUT)await p.screenshot({path:OUT+'/st5.png'});await p.evaluate(c=>document.body.className=c,cls);
 // phone: press and hold the picture
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(500);await p.mouse.move(5,5);await p.waitForTimeout(400);
 const box=await p.evaluate(()=>new Promise(done=>{const u=document.querySelector('#scrollList .urow>.uic');u.scrollIntoView({block:'center',behavior:'instant'});setTimeout(()=>{const r=u.getBoundingClientRect(),t=new Touch({identifier:1,target:u,clientX:r.left+9,clientY:r.top+9});u.dispatchEvent(new TouchEvent('touchstart',{touches:[t],bubbles:true}));
  setTimeout(()=>{const q=document.querySelector('.ftip.mt.on');if(!q)return done(null);const b=q.getBoundingClientRect();done({l:b.left,r:b.right,t:b.top,b:b.bottom})},900)},300)}));
 assert.ok(box&&box.l>=0&&box.r<=390&&box.t>=0&&box.b<=844,JSON.stringify(box));if(OUT)await p.screenshot({path:OUT+'/phone.png'});
 console.log('errs',errs);assert.equal(errs.length,0);await b.close();console.log('OK');})().catch(e=>{console.error(e);process.exit(1)});
