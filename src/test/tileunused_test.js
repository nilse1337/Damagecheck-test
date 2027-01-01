// The yellow ! on tiles you have not used yet: on every tile but the questions, gone for good after a mouse over (phones: a tap). Run after a build: node src/test/tileunused_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3],K='msacc-fire-ice-v4';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch();
 const open=async(vp,S)=>{const c=await b.newContext({viewport:vp,deviceScaleFactor:OUT?2:1,...(vp.width<900?{isMobile:true,hasTouch:true}:{})});
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  if(S)await c.addInitScript(([k,s])=>{if(!localStorage.getItem(k))localStorage.setItem(k,s)},[K,JSON.stringify(S)]);
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await p.goto('https://damagecheck.it/');await p.waitForSelector('#summary .tile',{state:'attached'});
  if(await p.isVisible('#welcomeClose'))await p.click('#welcomeClose');return p;};
 const marks=p=>p.$$eval('#summary .tile.unused',e=>e.map(x=>x.dataset.tid).sort());
 for(const [n,vp] of [['pc',{width:1500,height:900}],['phone',{width:390,height:844}]]){
  const p=await open(vp,{tiles:['acc','train','weak','dmg',{id:'abc',k:'boss'}],tileMoved:1,charImported:1}),tel=n==='phone';
  const all=await marks(p);assert.deepEqual(all,['abc','acc','dmg','train'],n);
  await p.locator('#glanceBox').scrollIntoViewIfNeeded();
  if(OUT){await p.waitForTimeout(900);await p.screenshot({path:`${OUT}/${n}.png`});}
  const t=p.locator('#summary .tile[data-tid=acc] .lbl');await t.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));if(tel)await t.tap({force:true});else await t.hover({force:true});
  assert.deepEqual(await marks(p),['abc','dmg','train'],n+': only this one goes');
  if(OUT&&!tel){await p.waitForTimeout(400);await p.screenshot({path:`${OUT}/${n}_na.png`});}
  await p.reload();await p.waitForSelector('#summary .tile.unused',{state:'attached'});assert(!(await marks(p)).includes('acc'),n+': stays away');
  assert(!p.errs.length,p.errs.join());console.log(n,'ok');await p.context().close();}
 const q=await open({width:1500,height:900});assert.deepEqual(await marks(q),[],'not on the questions');console.log('new visitor ok');
 await b.close();})().catch(e=>{console.error(e);process.exit(1)});
