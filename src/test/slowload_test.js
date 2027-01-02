// The precise reader still loading when the stat window is read: the double check waits for it, and leaves what you changed meanwhile alone.
// Also: the mouse pointer hanging into the name field, and a job name in a faded red. Needs the debug repo.
// Run: node src/test/slowload_test.js <damagecheck-debug clone> [build folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),DBG=process.argv[2],B=process.argv[3]||R;
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2',wasm:'application/wasm',mjs:'text/javascript'};
(async()=>{const b=await chromium.launch();
 const page=async slow=>{ const c=await b.newContext({viewport:{width:1440,height:900}});
  await c.route('**/*',async r=>{const u=new URL(r.request().url()); if(u.hostname!=='damagecheck.it') return r.abort(); if(u.pathname.endsWith('tworker.js')) await new Promise(f=>setTimeout(f,slow));
   const f=u.pathname==='/'?'/index.html':u.pathname, p=[B+f,R+f].find(p=>fs.existsSync(p)); return p?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});});
  await c.addInitScript(()=>localStorage.setItem('dc_scantut_v1','1'));
  const p=await c.newPage(); p.on('pageerror',e=>{ console.log('ERR',e.message); process.exitCode=1; }); await p.goto('https://damagecheck.it/'); await p.waitForTimeout(1500);
  await p.click('#welcomeTry'); await p.waitForTimeout(400); await p.click('#btnNewScan'); return p; };
 const scan=async(p,k)=>{ await p.evaluate(async d=>{const i=new Image();i.src=d;await i.decode();window.__statFromImage(i,i.naturalWidth,i.naturalHeight)},'data:image/png;base64,'+fs.readFileSync(path.join(DBG,'reports',k,'photo-1.png')).toString('base64')); };
 const val=(p,s)=>p.inputValue(s), status=p=>p.textContent('#impStatus');
 await Promise.all([(async()=>{ const p=await page(6e3); await scan(p,'2027-01-02_01-18-34_Tyly'); assert.match(await status(p),/double-checking/); assert.notEqual(await p.evaluate(()=>window.__tess.state()),'ready');
   await p.waitForFunction(()=>/double-checked/.test(document.querySelector('#impStatus').textContent),null,{timeout:60000}); assert.equal(await val(p,'#impName'),'Tyty'); })(),
  (async()=>{ const p=await page(6e3); await scan(p,'2027-01-02_01-18-34_Tyly'); await p.fill('[data-imp=accuracy]','170'); await p.waitForFunction(()=>window.__tess.state()==='ready',null,{timeout:60000}); await p.waitForTimeout(6000); assert.equal(await val(p,'[data-imp=accuracy]'),'170'); })(),
  (async()=>{ const p=await page(6e4); await scan(p,'2027-01-01_01-46-46_BriloW'); assert.equal(await val(p,'#impName'),'Brilo'); assert.equal(await val(p,'#impCls'),'spearman'); })()]);
 await b.close(); if(!process.exitCode) console.log('ok'); })().catch(e=>{ console.error(e); process.exit(1); });
