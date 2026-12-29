// The Potions & Buffs window: potions per class, Show all, no build block, the old extra accuracy no longer counts. Run after a build: node src/test/potions_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3],K='msacc-fire-ice-v4';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch(),errs=[];
 const open=async(o,set)=>{const c=await b.newContext({deviceScaleFactor:2,...o});c.setDefaultTimeout(8000);
  await c.route('**/*',async r=>{const u=new URL(r.request().url());
   if(u.hostname!=='damagecheck.it')return r.abort();
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('https://damagecheck.it/');await p.click('#welcomeTry');await p.waitForTimeout(1500);
  await p.evaluate(([k,set])=>{const S=JSON.parse(localStorage.getItem(k));Object.assign(S,{charTemplate:false,charImported:true,charName:'Test',tour:'done',pots:[],buffs:{},dmgBuffs:{},statWin:null,...set});S.char={...S.char,...set.char};window.onbeforeunload=null;localStorage.setItem('T',JSON.stringify(S));},[K,set]);
  await c.addInitScript(k=>{const t=localStorage.getItem('T');if(t){localStorage.setItem(k,t);localStorage.removeItem('T');}},K);await p.reload();await p.waitForTimeout(1500);return p;};
 const ed=async(p,k)=>{await p.click(`.edb[data-ed=${k}]`,{position:{x:24,y:14}});await p.waitForTimeout(500);};   // open the window of one of the three buttons
 const num=p=>p.evaluate(()=>document.querySelector('#skillInfo .gc:nth-child(2) dd').textContent+parseInt(document.querySelector('#charSum').lastChild.textContent)),names=(p,s)=>p.$$eval(s,L=>L.filter(e=>e.offsetParent).map(e=>e.textContent));
 // physical: attack, accuracy, crit, speed, evasion, defense; not magic
 let p=await open({viewport:{width:1500,height:1000}},{extraAcc:7,skill:'power-strike',char:{cls:'warrior',job:'fighter'}});
 const acc=await p.inputValue('#inAcc');assert((await num(p)).endsWith(acc),'the old extra accuracy no longer counts');
 assert.equal(await p.locator('#moreBuild,#inExtra').count(),0);assert.equal(await p.locator('.mpots .itic i,.mbuffs .itic i').count(),0,'every tile has its own picture');await ed(p,'pots');
 let g=(await names(p,'#potChips .itgh')).join();assert.equal(g,'Weapon attack,Accuracy,Critical rate,Critical damage,Speed,Evasion,Defense');
 if(OUT)await p.locator('#charbar').screenshot({path:OUT+'/pc-dicht.png'});
 await ed(p,'buffs');assert(!await p.isVisible('[data-buffall]'),'a big screen shows every buff at once');
 const all=(await names(p,'#moreBuffs .ittile')).join();for(const n of ['Rage','Meditation','Haste','Iron Body','Weapon Booster'])assert(all.includes(n),n);assert(!/Iron Will|Magic Guard|Soul/.test(all),all);
 const n0=await num(p);await p.click('[data-dbuff=haste]');assert.equal(await num(p),n0,'Haste changes no number');await p.click('[data-dbuff=rage]');assert.notEqual(await num(p),n0,'Rage counts');
 assert.equal(await p.textContent('.edb[data-ed=buffs] small'),'2 on');await ed(p,'pots');await p.click('[data-potev]');await p.evaluate(()=>window.__pics=[...document.querySelectorAll('#edWin .itic img')]);await p.click('[data-potadd=turkey]');assert(await p.evaluate(()=>__pics.length&&__pics.every(i=>i.isConnected)),'a click makes no picture again (they blinked)');assert.match(await p.textContent('.edb[data-ed=pots] small'),/Turkey/);
 await p.waitForTimeout(400);if(OUT)await p.locator('#charbar').screenshot({path:OUT+'/pc-open.png'});
 await ed(p,'buffs');
 await p.click('[data-buff=bless]');assert((await num(p)).endsWith(acc),'Bless gives no accuracy');
 // Sword Mastery: Fighter and Page with a sword (or no weapon known); switched off, not hidden, for the rest
 const swords=[['fighter','warrior',null,1],['page','warrior',12,1],['whiteknight','warrior',9,1],['fighter','warrior',10,0],['page','warrior',11,0],['warrior','warrior',9,0],['spearman','warrior',15,0],['hunter','bowman',19,0],['assassin','thief',22,0],['cleric','magician',17,0]],one=async([job,cls,sub,ok])=>{
  const p=await open({viewport:{width:1300,height:900}},{skill:'basic',buffs:{mastery:true},gear:sub?{weapon:{name:'x',sub}}:{},char:{cls,job}});const base=+await p.inputValue('#inAcc'),tot=await p.evaluate(()=>parseInt(document.querySelector('#charSum').lastChild.textContent));
  assert.equal(await p.locator('[data-buff=mastery]').count(),ok,job+sub);assert.equal(tot-base,ok?20:0,job+sub);assert.equal(await p.evaluate(k=>!!JSON.parse(localStorage.getItem(k)).buffs.mastery,K),!!ok,job+sub);await p.context().close();};
 for(let i=0;i<swords.length;i+=5)await Promise.all(swords.slice(i,i+5).map(one));
 // magician: magic, no weapon attack; Meditation from the party counts for a cleric
 p=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true},{skill:'holy-arrow',char:{cls:'magician',job:'cleric'}});
 await ed(p,'pots');
 g=(await names(p,'#potChips .itgh')).join();assert.equal(g,'Magic attack,Accuracy,Speed,Evasion,Defense');
 await ed(p,'buffs');assert.equal((await names(p,'#moreBuffs .ittile')).length,0);await p.click('[data-buffall]');const m0=await num(p);await p.click('[data-dbuff=meditation]');assert.notEqual(await num(p),m0);assert((await names(p,'#moreBuffs .ittile')).join().includes('Invincible'));
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'fits the phone');
 if(OUT)await p.locator('#edBox').screenshot({path:OUT+'/telefoon.png'});
 // Fire/Poison keeps its own Meditation tile, not a second one
 p=await open({viewport:{width:1500,height:1000}},{skill:'fire-arrow',theme:'light',char:{cls:'magician',job:'fpwizard'}});await ed(p,'buffs');assert.equal(await p.locator('[data-dbuff=meditation]').count(),1);
 if(OUT)await p.locator('#charbar').screenshot({path:OUT+'/pc-mage-licht.png'});
 assert.equal(await p.locator('[data-potadd=ham],[data-potadd=pie],[data-potadd=fullmoon]').count(),0,'not confirmed, so not in the list');
 assert.deepEqual(errs,[]);console.log('ok');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
