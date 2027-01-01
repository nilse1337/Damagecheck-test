// The arrow beside the Discord button (admins only): hides everything under the header, another page brings it back.
// Against the built index.html in the repo root; run: node src/test/bgview_test.js [screenshot folder]
const {chromium}=require('playwright'),assert=require('assert'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'../..'),OUT=process.argv[2];
const mime={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',png:'image/png',woff2:'font/woff2'};
(async()=>{const b=await chromium.launch();
for(const [n,admin,style,o] of [['pc',true,'7',{viewport:{width:1500,height:900}}],['tel',true,'9',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}],['smal',true,'8',{viewport:{width:360,height:740},isMobile:true,hasTouch:true}],['geen-admin',false,'7',{viewport:{width:1500,height:900}}]]){
 const c=await b.newContext({...o,deviceScaleFactor:2}),user={id:'1',name:'Test',avatar:''};
 await c.addInitScript(([a,s,user])=>{localStorage.setItem('dc_auth_v1',JSON.stringify({token:'T',admin:a,user}));localStorage.setItem('msacc-lite','0');localStorage.setItem('msacc-ny','1');localStorage.setItem('msacc-style',s)},[admin,style,user]);
 await c.route('**/*',r=>{const u=new URL(r.request().url());
  if(u.hostname==='damagecheck.it'){const f=R+(u.pathname==='/'?'/index.html':u.pathname);return fs.existsSync(f)&&fs.statSync(f).isFile()?r.fulfill({body:fs.readFileSync(f),contentType:mime[f.split('.').pop()]||'application/octet-stream'}):r.fulfill({status:404,body:''});}
  if(u.hostname.startsWith('damagecheck-auth'))return r.fulfill({json:{ok:true,admin,user},headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'}});
  return r.abort();});
 const p=await c.newPage(); p.on('pageerror',e=>{throw e}); await p.goto('https://damagecheck.it/'); await p.waitForSelector('#welcome.on'); await p.click('#welcomeTry'); await p.waitForTimeout(3500);
 const B=p.locator('.bgbtn'), vis=s=>p.locator(s).first().evaluate(e=>getComputedStyle(e).visibility==='visible');
 if(!admin){assert(!await B.isVisible());console.log(n,'ok');await c.close();continue;}
 const d=await p.locator('.dcwrap').boundingBox(),a=await B.boundingBox(); assert(a.x>=d.x+d.width&&Math.abs(a.y+a.height/2-d.y-d.height/2)<2&&a.x+a.width<=o.viewport.width,JSON.stringify([d,a]));
 if(OUT) await p.screenshot({path:`${OUT}/${n}-open.png`});
 const h=await p.evaluate(()=>document.documentElement.scrollHeight);
 await B.click(); await p.waitForTimeout(300);
 for(const s of ['#pageCalc','#charbar','.sitefoot','.dbgstyle']) assert(!await vis(s),s);
 assert(await vis('body > header')); assert.equal(await p.evaluate(()=>document.documentElement.scrollHeight),h);
 if(OUT) await p.screenshot({path:`${OUT}/${n}-dicht.png`});
 await B.click(); assert(await vis('#charbar'));
 await B.click(); await p.click('#navGear'); await p.waitForTimeout(300); assert(await vis('#pageGear'));
 console.log(n,'ok'); await c.close();
}
await b.close()})().catch(e=>{console.error(e);process.exit(1)});
