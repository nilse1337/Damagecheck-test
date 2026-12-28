// Update your stat window, Skill buff: every party buff for every job, plus the buffs of the job itself, and taking them off. Run after a build: node src/test/partybuffs_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3];
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
const HTML=fs.readFileSync('/tmp/index.full.html','utf8').replace('\nfunction gearScore(','\nwindow.__ev=s=>eval(s);$&');   // the unminified build, with a way into the page's own functions
const OWN={beginner:'Nimble Feet',fighter:'Precise Strikes,Sword Mastery,Iron Body,Weapon Booster,Nimble Feet',spearman:'Precise Strikes,Iron Body,Iron Will,Weapon Booster,Nimble Feet',cleric:'Magic Guard,Magic Armor,Invincible,Nimble Feet',ilwizard:'Magic Guard,Magic Armor,Nimble Feet',
 hunter:'Focus,Weapon Booster,Soul Arrow,Nimble Feet',assassin:'Nimble Body,Weapon Booster,Dark Sight,Nimble Feet','':'Nimble Feet'};
(async()=>{const b=await chromium.launch(),errs=[];
 const open=async o=>{const c=await b.newContext({deviceScaleFactor:2,...o});
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));if(!p)return r.fulfill({status:404,body:''});
   let body=fs.readFileSync(p);if(f==='/index.html')body=HTML;r.fulfill({body,contentType:mime[p.split('.').pop()]||'application/octet-stream'});});
  await c.addInitScript(()=>localStorage.setItem('dc_scantut_v1','1'));
  const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('https://damagecheck.it/');await p.click('#welcomeTry');await p.waitForTimeout(1200);return p;};
 // the scan window as after a scan with these values
 const show=async(p,job,v={},all=true)=>{await p.evaluate(([job,v,all])=>window.__ev(`$("impModal").classList.add("open");statShow({values:${JSON.stringify({level:60,str:40,dex:40,int:40,luk:40,attackMin:300,attackMax:600,magic:200,accuracy:120,...v})}},document.createElement("canvas"));
   if(${JSON.stringify(job)}&&![...$("impCls").options].some(o=>o.value===${JSON.stringify(job)}))$("impCls").add(new Option("x",${JSON.stringify(job)}));$("impCls").value=${JSON.stringify(job)};IMP_BUFFS=null;renderImpBuffs();if(!IMP_BUFFS.open){IMP_BUFFS.open=true;renderImpBuffs();}IMP_BUFFS.tab="skill";IMP_BUFFS.all=${all};renderImpBuffs();`),[job,v,all]);};
 const names=p=>p.$$eval('#impBuffs .impbuflist b',L=>L.map(e=>e.textContent)),take=(p,job)=>p.evaluate(j=>__buffs.take({level:60,str:40,dex:40,int:40,luk:40,attackMin:300,attackMax:600,magic:200,accuracy:120},j),job);
 const p=await open({viewport:{width:1500,height:1000}});
 for(const j in OWN){await show(p,j);assert.deepEqual(await p.$$eval('#impBuffs .itgh',L=>L.map(e=>e.textContent)),['Party buffs','Your own skills']);
  assert.equal((await names(p)).join(),'Rage,Meditation,Haste,Bless,'+OWN[j],j);assert.equal(await p.evaluate(()=>{const i=[...document.querySelectorAll('#impBuffs .itic')];return i.filter(x=>!x.querySelector('img')).length;}),0,'pictures '+j);}
 // Rage on a magician, Meditation on a warrior: both come off
 await show(p,'cleric');await p.click('[data-impbuff=rage]');let v=await take(p,'cleric');assert(v.attackMax<600&&v.magic===200,JSON.stringify(v));
 await show(p,'fighter');await p.click('[data-impbuff=meditation]');v=await take(p,'fighter');assert(v.attackMax===600&&v.magic===175,JSON.stringify(v));
 // read from the window: a party buff of another job is recognised, with its level
 await show(p,'fighter',{magicBuff:14});assert.equal(await p.inputValue('[data-implv=meditation]'),'10');
 await show(p,'cleric',{wdefBuff:-40});assert.equal(await p.inputValue('[data-implv=rage]'),'30');
 // Bless and most own skills change no saved number
 await show(p,'spearman');await p.click('[data-impbuff=bless]');await p.click('[data-impbuff=booster]');v=await take(p,'spearman');assert(v.attackMax===600&&v.magic===200&&v.accuracy===120);assert.match(await p.innerText('.impbufsum'),/doesn't change/);
 // 4 at first, plus what is picked; the double arrow shows the rest and folds it again
 await show(p,'spearman',{},false);assert.equal((await names(p)).join(),'Rage,Meditation,Haste,Bless');assert.match(await p.innerText('[data-impbufmore]'),/5 more/);await p.click('[data-impbuff=rage]');await p.waitForTimeout(400);if(OUT){await p.addStyleTag({content:'#toast{display:none!important}'});await p.locator('#impBuffs').screenshot({path:OUT+'/pc-dicht.png'});}
 await p.click('[data-impbufmore]');await p.waitForTimeout(700);assert.equal((await names(p)).length,9);assert(await p.evaluate(()=>{const r=document.querySelector('[data-impbuff=buff_precise]').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),'scrolled to the next one');
 await p.click('[data-impbuff=booster]');assert.equal((await names(p)).length,9,'stays open');await p.click('[data-impbufmore]');assert.equal((await names(p)).join(),'Rage,Meditation,Haste,Bless,Weapon Booster','picked ones stay');
 await p.click('[data-impbuftab=event]');await p.click('[data-impbuftab=skill]');await p.click('[data-impbufmore]');await p.waitForTimeout(700);if(OUT)await p.addStyleTag({content:'#toast{display:none!important}'});if(OUT)await p.locator('#impBuffs').screenshot({path:OUT+'/pc.png'});
 const m=await open({viewport:{width:390,height:844},isMobile:true,hasTouch:true});await show(m,'cleric',{magicBuff:25},false);await m.waitForTimeout(400);
 assert(await m.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'fits the phone');if(OUT)await m.addStyleTag({content:'#toast{display:none!important}'});if(OUT)await m.locator('#impBuffs').screenshot({path:OUT+'/telefoon.png'});
 assert.deepEqual(errs,[]);console.log('ok');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
