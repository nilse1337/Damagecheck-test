// The first tiles of a new visitor ask "What do you want to do?": nine different choices, a pick becomes the tile and stays, and whoever has a row or a character keeps their own. Run after a build: node src/test/tileask_test.js [site folder] [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=process.argv[2]||R,OUT=process.argv[3],K='msacc-fire-ice-v4';
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch();
 const open=async(vp,S)=>{const c=await b.newContext({viewport:vp,deviceScaleFactor:OUT?2:1,...(vp.width<900?{isMobile:true,hasTouch:true}:{})});
  await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!=='damagecheck.it')return r.abort();   // nothing leaves this test
   const f=u.pathname==='/'?'/index.html':u.pathname,p=[B+f,R+f].find(x=>fs.existsSync(x));return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  if(S)await c.addInitScript(([k,s])=>{if(!localStorage.getItem(k))localStorage.setItem(k,s)},[K,JSON.stringify(S)]);
  c.setDefaultTimeout(8000);const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await p.goto('https://damagecheck.it/');await p.waitForSelector('#summary .tile',{state:'attached'});return p;};
 const asks=p=>p.locator('#summary [data-ask]').count(),tiles=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)).tiles,K);
 const fresh=async(name,vp)=>{const p=await open(vp);await p.click('#welcomeClose');assert.equal(await asks(p),3,name);assert(await p.isDisabled('#tileReset'));
  const L=await p.$$eval('#summary [data-tileask]',e=>e.map(x=>x.dataset.tileask));assert.equal(L.length,9);assert.equal(new Set(L).size,9);
  const cut=await p.$$eval('#summary [data-ask]',e=>e.flatMap(t=>[t,...t.querySelectorAll('.lbl,.task button,.task b')]).filter(x=>x.scrollWidth>x.clientWidth+1&&x.clientWidth||x.scrollHeight>x.clientHeight+2&&x.clientHeight).map(x=>x.className+x.innerText));assert.deepEqual(cut,[],name+': text cut off');
  if(OUT){await p.locator('#glanceBox').scrollIntoViewIfNeeded();await p.waitForTimeout(700);await p.screenshot({path:`${OUT}/${name}.png`});}
  // every choice of a tile works, in its own place
  for(const [i,k] of [[0,'dmg'],[1,'mesos'],[2,'upg']]){await p.click(`[data-tid=ask${i}] [data-tileask=${k}]`);assert.equal(await asks(p),2-i);const t=(await p.evaluate(()=>[...document.querySelectorAll('#summary .tile:not(.tadd)')].map(x=>x.innerText)))[i];assert(!/What do you want|didn't load/.test(t),t);}
  if(OUT){await p.waitForTimeout(700);await p.screenshot({path:`${OUT}/${name}_na.png`});}
  const was=await tiles(p);await p.reload();await p.waitForSelector('#summary .tile',{state:'attached'});assert.deepEqual(await tiles(p),was);assert.equal(await asks(p),0);assert.equal(was.length,3);
  assert(!p.errs.length,p.errs.join());console.log(name,'ok');await p.context().close();};
 const rest=async()=>{ // the other choices, "Something else", and an example character while the questions are open
  const p=await open({width:1500,height:900});await p.click('#welcomeTry');await p.waitForTimeout(1500);assert.equal(await asks(p),3,'a character first: the questions stay');
  for(const [i,k] of [[0,'boss'],[1,'one'],[2,'lvl']])await p.click(`[data-tid=ask${i}] [data-tileask=${k}]`);
  assert.deepEqual((await tiles(p)).map(t=>t.k||t),['boss','train','lvl']);
  const kinds=async()=>(await tiles(p)).map(t=>t.k||t),del=n=>p.evaluate(n=>document.querySelectorAll('#summary [data-tiledel]')[n].click(),n);
  assert(await p.isDisabled('#tileReset'),'this is the saved layout');await del(0);assert.deepEqual(await kinds(),['train','lvl']);
  await p.reload();await p.waitForSelector('#summary .tile',{state:'attached'});await p.click('#tileReset');assert.deepEqual(await kinds(),['boss','train','lvl'],'Reset = the three you picked');assert(await p.isDisabled('#tileReset'));
  await p.click('#tileBack');assert.deepEqual(await kinds(),['train','lvl'],'Restore = the row from before the reset');await p.click('#tileReset');assert.deepEqual(await kinds(),['boss','train','lvl'],'every time');
  await p.click('#navGear');await p.click('#btnSettings');if(OUT)await p.screenshot({path:`${OUT}/settings.png`});await p.click('#btnTilePref');await p.waitForTimeout(500);assert.equal(await asks(p),3,'Settings = the questions again');assert(await p.isVisible('#summary'));
  for(const [i,k] of [[0,'dmg'],[1,'mesos'],[2,'guild']])await p.click(`[data-tid=ask${i}] [data-tileask=${k}]`);await del(1);await p.click('#tileReset');assert.deepEqual(await kinds(),['dmg','train','guild'],'and the new three are the saved ones');
  const q=await open({width:1500,height:900});await q.click('#welcomeClose');await q.click('[data-tid=ask0] .tamore');assert.equal(await q.locator('.tpcard:not(:disabled)').count(),await q.locator('.tpcard').count(),'everything can be chosen');
  await q.click('[data-tilekind=exph]');assert.equal((await tiles(q))[0],'train');for(const [i,k] of [[1,'exphr'],[2,'guild']])await q.click(`[data-tid=ask${i}] [data-tileask=${k}]`);assert.equal(await asks(q),0);
  assert(!p.errs.length&&!q.errs.length,p.errs+q.errs);console.log('other choices ok');};
 const own=async()=>{for(const S of [{tiles:['acc','train','weak','dmg']},{tiles:['dmg',{id:'abc',k:'boss'},'train','weak','acc'],tileMoved:1,charImported:1},{charImported:1}]){
  const p=await open({width:1500,height:900},S);await p.waitForTimeout(500);assert.equal(await asks(p),0);const t=await tiles(p);assert.deepEqual(t,S.tiles||['acc','train','weak','dmg']);
  if(S.charImported){await p.click('#tileReset');assert.equal(await asks(p),3);await p.click('[data-tid=ask0] [data-tileask=boss]');await p.click('#tileBack');assert.deepEqual(await tiles(p),t,'Restore = the row from before the reset');await p.click('#tileReset');assert.equal(await asks(p),3,'nothing saved yet: asks again');}assert(!p.errs.length,p.errs.join());}console.log('existing rows ok');};
 await Promise.all([fresh('pc',{width:1500,height:900}),fresh('pc1001',{width:1001,height:800}),fresh('pc1250',{width:1250,height:800}),fresh('pc1366',{width:1366,height:768}),fresh('phone',{width:390,height:844}),fresh('phone320',{width:320,height:640}),rest(),own()]);
 await b.close();})().catch(e=>{console.error(e);process.exit(1)});
