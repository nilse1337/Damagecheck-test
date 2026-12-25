// Debug view (admin page > View site as new user): starts as a new visitor, leaves your own saved data and login alone, only opens from the admin page.
// Against the built index.html in the repo root; run: node src/test/newuser_test.js pc|tel [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),B=R, OUT=process.argv[3];   // OUT: folder for screenshots
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch();
for(const [n,o] of [['pc',{viewport:{width:1500,height:900}}],['tel',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]].filter(x=>x[0]===process.argv[2])){
 const c=await b.newContext({...o,deviceScaleFactor:2}); const auth=[];
 await c.route('**/*',r=>{const u=new URL(r.request().url());
  if(u.hostname==='damagecheck.it'){let f=u.pathname==='/'?'/index.html':u.pathname; let p=B+f; if(!fs.existsSync(p))p=R+f; return fs.existsSync(p)?r.fulfill({body:fs.readFileSync(p),contentType:mime[p.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});}
  if(u.hostname.startsWith('damagecheck-auth')){auth.push(u.pathname+' '+(r.request().headers().authorization||'')); const j=u.pathname==='/me'?{ok:true,admin:!c.noadm,user:{id:'11111',name:'Niels',avatar:''}}:{ok:true,users:[],bans:[]}; return r.fulfill({json:j,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});}
  auth.push(u.hostname); return r.abort();});
 const own=await c.newPage(); own.on('pageerror',e=>console.log(n,'ERR',e.message));
 await own.goto('https://damagecheck.it/admin.html');
 const real={'msacc-style':'6',dc_auth_v1:JSON.stringify({token:'REAL',user:{id:'11111',name:'Niels',avatar:''}}),mine:'x'};
 await own.evaluate(r=>{for(const k in r)localStorage.setItem(k,r[k]);localStorage.setItem('dc_admin_v1','T')},real);
 const snap=()=>own.evaluate(()=>JSON.stringify(Object.entries(localStorage).sort()));
 const before=await snap();
 // address alone: ignored
 await own.reload(); await own.waitForSelector('[data-newuser]'); await own.waitForTimeout(500);
 if(OUT) await own.screenshot({path:`${OUT}/${n}-admin.png`});
 auth.length=0;
 const [d]=await Promise.all([c.waitForEvent('page'),own.click('[data-newuser]')]);
 d.on('pageerror',e=>console.log(n,'ERR debug',e.message));
 await d.waitForSelector('#welcome.on',{timeout:15000}); await d.waitForTimeout(2500);
 assert.equal(new URL(d.url()).search,''); assert(await d.locator('#newUserBar').isVisible());
 if(OUT) await d.screenshot({path:`${OUT}/${n}-welkom.png`});
 assert(!auth.some(x=>/REAL/.test(x)),auth.join()); assert(!auth.includes('gc.zgo.at'));
 const u0=d.url(); await d.locator('[data-dcgo]').first().click(); await d.waitForTimeout(700); assert.equal(d.url(),u0);
 console.log(n,'toast',await d.locator('#toast').innerText());
 await d.click('#welcomeTry'); await d.waitForTimeout(4000); if(OUT) await d.screenshot({path:`${OUT}/${n}-voorbeeld.png`});
 assert.equal(await snap(),before);
 await d.reload(); await d.waitForTimeout(1500); assert(await d.locator('#newUserBar').isVisible()); assert(!await d.locator('#welcome.on').count(),'keeps char after reload');
 await d.click('[data-nu=again]'); await d.waitForSelector('#welcome.on'); await d.waitForTimeout(500);
 await d.click('[data-nu=exit]'); await d.waitForTimeout(2500); assert.equal(await d.locator('#newUserBar').count(),0);
 assert.equal(await d.evaluate(()=>localStorage.getItem('mine')),'x'); assert(auth.some(x=>/REAL/.test(x)));
 // no button used: the address does nothing
 const p1=await c.newPage(); await p1.goto('https://damagecheck.it/?newuser=1'); await p1.waitForTimeout(1000); assert.equal(await p1.locator('#newUserBar').count(),0); await p1.close();
 // not an admin: no button
 c.noadm=1; await own.goto('https://damagecheck.it/admin.html'); await own.waitForTimeout(700); assert.equal(await own.locator('[data-newuser]').count(),0);
 console.log(n,'ok',[...new Set(auth)].join(' | '));
}
await b.close()})().catch(e=>{console.error(e);process.exit(1)});
